# ============================================
# ROUTER DE TICKETS (endpoints /tickets)
# ============================================
# Grupo de rotas responsável pelo uso de chamados (abrir, listar, editar...).
#
# Permissões / regras:
#   - Abrir (POST) e listar (GET) exigem usuário logado (token).
#   - Editar conteúdo (PUT) exige papel TÉCNICO.
#   - Excluir (DELETE): técnico ou o próprio dono do ticket.
#   - Visibilidade: técnico vê todos; usuário vê os próprios + os em cópia.
#
# As docstrings de cada endpoint aparecem também no Swagger.

from fastapi import APIRouter, Depends, HTTPException, Query, Response, status
from sqlalchemy.orm import Session

from app.database import get_db
from app.dependencies import get_current_user, require_roles
from app.models.servico import Servico
from app.models.subservico import Subservico
from app.models.ticket import StatusEnum
from app.models.unidade import Unidade
from app.models.user import User, RoleEnum
from app.schemas.ticket_schema import (
    TicketCreate,
    TicketUpdate,
    TicketResponse,
    TicketDetalheResponse,
)
from app.services import ai_service, ticket_service, ticket_fluxo_service
from app.websocket_manager import manager

router = APIRouter(prefix="/tickets", tags=["Tickets"])


# ----------------------------------------------------------
# ROTA: POST /tickets  ->  Abrir chamado
# ----------------------------------------------------------
@router.post("/", response_model=TicketResponse, status_code=status.HTTP_201_CREATED)
async def create_ticket(data: TicketCreate, db: Session = Depends(get_db),
                  current_user: User = Depends(get_current_user)):
    """
    FUNCIONALIDADE: Abre um novo chamado.
    Acesso: qualquer usuário logado (o autor é identificado pelo token).

    Body esperado (JSON):
        {
          "titulo": "Solicitar treinamento",
          "descricao": "Preciso de treinamento no sistema",
          "servico_id": 1,                    // obrigatório
          "unidade_id": 1,                    // obrigatório
          "tipo_problema": "duvida",          // "duvida" ou "defeito"
          "requer_aprovacao_hardware": false
        }

    IMPORTANTE: o campo cliente_id NÃO é enviado — o service usa o usuário
    autenticado (current_user) como cliente do chamado. A prioridade e o
    técnico responsável são definidos automaticamente pelo sistema.

    O que acontece por dentro:
      1. Confere se o serviço e a unidade existem.
      2. ai_service.classificar_prioridade define prioridade, nível N1/N2/N3,
         confiança e justificativa a partir do conteúdo do chamado.
      3. ticket_service.create_ticket monta o Ticket e seleciona o técnico
         mais apto com base nos serviços atribuídos pelo gestor.
      4. Se o nível for N1 e a IA tiver confiança suficiente, o chamado é
         respondido e concluído automaticamente, aguardando validação.

    Respostas:
      201 → ticket criado.
      401 → usuário não autenticado.
      404 → serviço ou unidade inexistente.
      422 → body inválido (campos obrigatórios ausentes).
    """
    servico = db.query(Servico).filter(Servico.id == data.servico_id).first()
    if not servico:
        raise HTTPException(status_code=404, detail="Serviço não encontrado")

    if data.subservico_id is not None:
        subservico = db.query(Subservico).filter(Subservico.id == data.subservico_id).first()
        if not subservico:
            raise HTTPException(status_code=404, detail="Subserviço não encontrado")
        if subservico.servico_id != servico.id:
            raise HTTPException(status_code=400, detail="Subserviço não pertence ao serviço")

    unidade = db.query(Unidade).filter(Unidade.id == data.unidade_id).first()
    if not unidade:
        raise HTTPException(status_code=404, detail="Unidade não encontrada")

    classificacao = await ai_service.classificar_prioridade(
        titulo=data.titulo,
        descricao=data.descricao,
        tipo_problema=data.tipo_problema,
        servico_nome=servico.nome,
        unidade_nome=unidade.nome,
    )

    ticket = ticket_service.create_ticket(db, data, current_user, classificacao)

    resolvido_automaticamente = False
    tentou_auto_resolver = False

    # N1 = solicitação padronizada que a IA consegue responder. A conclusão
    # só acontece com confiança suficiente e resposta confiável da base.
    pode_auto_resolver = (
        classificacao.nivel == ai_service.NIVEL_RESOLUCAO_AUTOMATICA
        and classificacao.nivel_confianca >= ai_service.CONFIANCA_MINIMA_NIVEL_N1
    )

    if pode_auto_resolver:
        tentou_auto_resolver = True
        try:
            ticket, resolvido_automaticamente = (
                await ticket_fluxo_service.registrar_resolucao_ia(
                    db, ticket, current_user
                )
            )
        except Exception as erro:
            print(f"[tickets] Falha ao resolver automaticamente o chamado N1: {erro}")

    if (
        not resolvido_automaticamente
        and not tentou_auto_resolver
        and data.tipo_problema == "duvida"
    ):
        try:
            ticket = await ticket_fluxo_service.registrar_resposta_ia_inicial(
                db, ticket, current_user
            )
        except Exception as erro:
            print(f"[tickets] Falha ao gerar resposta automática da IA: {erro}")

    # Avisa os painéis do ADMIN em tempo real (websocket /ws/tickets).
    await manager.broadcast_tickets(db)
    return ticket


# ----------------------------------------------------------
# ROTA: GET /tickets  ->  Listar chamados
# ----------------------------------------------------------
@router.get("/", response_model=list[TicketResponse])
async def list_tickets(response: Response, db: Session = Depends(get_db),
                   current_user: User = Depends(get_current_user),
                   pagina: int = Query(1, ge=1),
                   por_pagina: int = Query(10, ge=1, le=100),
                   status: StatusEnum | None = None):
    """
    FUNCIONALIDADE: Lista os chamados conforme o perfil do usuário logado.

    Regras de visibilidade (aplicadas em ticket_service.get_tickets):
      - TÉCNICO/ADMIN: recebe TODOS os chamados.
      - GESTOR: recebe chamados do(s) seu(s) setor(es) e os próprios.
      - USUÁRIO: recebe apenas os que abriu.

    Paginação: "pagina" (a partir de 1) e "por_pagina" (1 a 100).
    O filtro opcional "status" limita os resultados por etapa.
    O header X-Total-Count traz o total de Chamados visíveis.

    Respostas:
      200 → lista de tickets (array JSON fatiado).
      401 → usuário não autenticado.
    """
    response.headers["X-Total-Count"] = str(
        ticket_service.contar_tickets_visiveis(db, current_user, status)
    )
    return ticket_service.get_tickets(db, current_user, pagina, por_pagina, status)


@router.get("/resumo")
async def resumir_tickets(db: Session = Depends(get_db),
                          current_user: User = Depends(get_current_user)):
    """
    FUNCIONALIDADE: Resume os chamados visíveis para o usuário logado.

    Retorna {"total", "abertos", "em_andamento", "concluidos"} usando as
    mesmas regras de visibilidade de GET /tickets/.
    """
    return ticket_service.get_resumo(db, current_user)


# ----------------------------------------------------------
# ROTA: GET /tickets/detalhes  ->  Listar chamados com nomes
# ----------------------------------------------------------
# IMPORTANTE: esta rota precisa ser declarada ANTES de GET /tickets/{ticket_id}.
# O FastAPI compara as rotas na ordem de declaração; se "/detalhes" viesse
# depois, ele tentaria converter "detalhes" para int e retornaria 422.
@router.get("/detalhes", response_model=list[TicketDetalheResponse])
async def list_tickets_detalhe(response: Response, db: Session = Depends(get_db),
                                current_user: User = Depends(get_current_user),
                                pagina: int = Query(1, ge=1),
                                por_pagina: int = Query(10, ge=1, le=100),
                                status: StatusEnum | None = None):
    """
    FUNCIONALIDADE: Lista os chamados com os NOMOS de cliente, técnico,
    serviço e unidade já resolvidos (o /tickets comum devolve só ids).

    Mesmas regras de visibilidade de GET /tickets:
      - TÉCNICO: recebe TODOS os chamados.
      - USUÁRIO: recebe apenas os que abriu + os que está em cópia.

    Por que existe: as tabelas do frontend mostram "Nome do serviço",
    "Usuário" e "Unidade" em texto. Sem esta rota, o frontend precisaria
    baixar /servicos, /unidades e /users e cruzar os ids na mão.

    Paginação e header X-Total-Count seguem o padrão de GET /tickets/.

    Respostas:
       200 → lista de chamados com nomes (array JSON fatiado).
       401 → usuário não autenticado.
    """
    response.headers["X-Total-Count"] = str(
        ticket_service.contar_tickets_visiveis(db, current_user, status)
    )
    return ticket_service.get_tickets_detalhe(db, current_user, pagina, por_pagina, status)


# ----------------------------------------------------------
# ROTA: GET /tickets/{ticket_id}  ->  Detalhar chamado
# ----------------------------------------------------------
@router.get("/{ticket_id}", response_model=TicketResponse)
async def get_ticket(ticket_id: int, db: Session = Depends(get_db),
               current_user: User = Depends(get_current_user)):
    """
    FUNCIONALIDADE: Retorna um chamado específico.
    Acesso: usuário autenticado com permissão sobre o ticket
            (técnico sempre pode; usuário só os seus / cópias).

    Parâmetro de URL:
      - ticket_id (int): id do ticket.

    Respostas:
      200 → dados do ticket.
      401 → não autenticado.
      403 → usuário sem permissão sobre este ticket.
      404 → ticket não encontrado.
    """
    return ticket_service.can_access(db, ticket_id, current_user)


# ----------------------------------------------------------
# ROTA: PUT /tickets/{ticket_id}  ->  Editar chamado
# ----------------------------------------------------------
@router.put("/{ticket_id}", response_model=TicketResponse,
            dependencies=[Depends(require_roles(RoleEnum.TECNICO))])
async def update_ticket(ticket_id: int, data: TicketUpdate, db: Session = Depends(get_db)):
    """
    FUNCIONALIDADE: Edita um chamado (status, técnico, conteúdo).
    Acesso: somente TÉCNICO.

    A prioridade NÃO é editável: ela é definida automaticamente na abertura
    e o campo é removido do schema de update.

    Parâmetro de URL:
      - ticket_id (int): id do ticket a ser editado.

    Body esperado (JSON) — UPDATE PARCIAL:
      Envie somente o que deseja alterar, por exemplo:
        { "status": "EM_ANDAMENTO", "tecnico_id": 1 }

    Regras importantes:
      - Campos vazios/nulos NÃO sobrescrevem o valor atual.
      - O timestamp data_atualizacao é atualizado automaticamente.

    Respostas:
      200 → ticket atualizado.
      403 → usuário não é técnico.
      404 → ticket não encontrado.
      422 → body sem nenhum campo válido.
    """
    ticket = ticket_service.update_ticket(db, ticket_id, data)
    # Avisa os painéis do ADMIN em tempo real (websocket /ws/tickets).
    await manager.broadcast_tickets(db)
    return ticket


# ----------------------------------------------------------
# ROTA: DELETE /tickets/{ticket_id}  ->  Remover chamado
# ----------------------------------------------------------
@router.delete("/{ticket_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_ticket(ticket_id: int, db: Session = Depends(get_db),
                  current_user: User = Depends(get_current_user)):
    """
    FUNCIONALIDADE: Remove um chamado (as cópias são removidas em cascata).
    Acesso: técnico ou o próprio dono do ticket.

    Parâmetro de URL:
      - ticket_id (int): id do ticket a ser removido.

    Respostas:
      204 → removido com sucesso.
      401 → não autenticado.
      403 → usuário sem permissão sobre este ticket.
      404 → ticket não encontrado.
    """
    ticket_service.can_access(db, ticket_id, current_user)
    ticket_service.delete_ticket(db, ticket_id)
    # Avisa os painéis do ADMIN em tempo real (websocket /ws/tickets).
    await manager.broadcast_tickets(db)