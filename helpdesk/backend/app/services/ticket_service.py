# ============================================
# SERVICE DE TICKET (regras de negócio)
# ============================================
# Lógica de abertura, listagem, edição e remoção de chamados,
# incluindo as regras de visibilidade (quem pode ver qual ticket)
# e a criação das cópias (usuários em cópia).

from datetime import datetime, timezone
from sqlalchemy import func, or_
from sqlalchemy.orm import Session, aliased
from fastapi import HTTPException

from app.models.servico import Servico
from app.models.setor import Setor
from app.models.ticket import Ticket, StatusEnum
from app.models.unidade import Unidade
from app.models.user import User, RoleEnum, StatusEnum as UserStatusEnum
from app.models.ticket_copia import TicketCopia
from app.models.tecnico_servico import TecnicoServico
from app.schemas.ticket_schema import TicketCreate, TicketUpdate
from app.services.ai_service import ResultadoPrioridade
from app.services.gestor_service import eh_gestor_do_cliente, setores_gerenciados_ids


def get_ticket(db: Session, ticket_id: int) -> Ticket:
    """Busca um ticket pelo id; lança 404 se não existir."""
    ticket = db.query(Ticket).filter(Ticket.id == ticket_id).first()
    if not ticket:
        raise HTTPException(status_code=404, detail="Ticket Não Encontrado")
    return ticket


def query_visiveis(db: Session, current_user: User, status=None):
    """Monta a query de tickets que o usuário logado pode enxergar.

    Fica em uma função à parte para que `get_tickets` e `get_tickets_detalhe`
    apliquem exatamente a mesma regra de visibilidade, sem duplicar o código.

    Regras:
      - TÉCNICO e ADMIN: enxergam todos os chamados.
      - GESTOR: os chamados dos clientes dos setores que ele gerencia,
        além dos próprios e dos que está em cópia.
      - USUÁRIO: os que ele abriu + os que está em cópia.
    """
    query = db.query(Ticket)

    if current_user.role not in (RoleEnum.TECNICO, RoleEnum.ADMIN):
        ticket_ids_em_copia = [
            c.ticket_id
            for c in db.query(TicketCopia.ticket_id).filter(
                TicketCopia.user_id == current_user.id
            )
        ]

        filtros = [
            Ticket.cliente_id == current_user.id,
            Ticket.id.in_(ticket_ids_em_copia),
        ]

        setores_ids = setores_gerenciados_ids(db, current_user)
        if setores_ids:
            clientes_ids = [
                linha[0]
                for linha in db.query(User.id).filter(User.setor_id.in_(setores_ids)).all()
            ]
            if clientes_ids:
                filtros.append(Ticket.cliente_id.in_(clientes_ids))

        query = query.filter(or_(*filtros))

    if status is not None:
        query = query.filter(Ticket.status == status)

    return query


def _paginar(query, pagina: int | None, por_pagina: int | None):
    if pagina is None and por_pagina is None:
        return query

    pagina = max(pagina or 1, 1)
    por_pagina = por_pagina or 10
    return query.offset((pagina - 1) * por_pagina).limit(por_pagina)


def contar_tickets_visiveis(db: Session, current_user: User, status=None) -> int:
    return query_visiveis(db, current_user, status).count()


def get_resumo(db: Session, current_user: User) -> dict:
    query = query_visiveis(db, current_user)
    return {
        "total": query.count(),
        "abertos": query.filter(Ticket.status == StatusEnum.ABERTO).count(),
        "em_andamento": query.filter(Ticket.status == StatusEnum.EM_ANDAMENTO).count(),
        "concluidos": query.filter(Ticket.status == StatusEnum.CONCLUIDO).count(),
    }


def get_tickets(
    db: Session,
    current_user: User,
    pagina: int | None = None,
    por_pagina: int | None = None,
    status=None,
) -> list[Ticket]:
    """Lista os tickets visíveis; sem paginação devolve todos."""
    query = query_visiveis(db, current_user, status).order_by(Ticket.data_criacao.desc())
    return _paginar(query, pagina, por_pagina).all()


def get_tickets_detalhe(
    db: Session,
    current_user: User,
    pagina: int | None = None,
    por_pagina: int | None = None,
    status=None,
) -> list[dict]:
    """Lista os tickets visíveis com NOMES resolvidos; sem paginação devolve todos.

    Usa o JOIN do SQLAlchemy para trazer os nomes em uma única consulta,
    evitando o problema de N+1 (uma requisição por chamado) no backend.
    """
    # JOIN 1x1 com as tabelas relacionadas.
    # "aliased" é obrigatório aqui: a tabela "users" aparece DUAS vezes no
    # SELECT (uma como cliente, outra como técnico). Sem o apelido, o SQL
    # ficaria ambíguo ("users.id") e o banco lançaria erro.
    cliente = aliased(User)
    tecnico = aliased(User)

    linhas = (
        query_visiveis(db, current_user, status)
        .join(cliente, Ticket.cliente_id == cliente.id)
        .join(Servico, Ticket.servico_id == Servico.id)
        .join(Unidade, Ticket.unidade_id == Unidade.id)
        .outerjoin(tecnico, Ticket.tecnico_id == tecnico.id)
        # O setor é do CLIENTE (quem abriu), não do chamado. O outerjoin
        # garante que clientes sem setor continuem aparecendo, com None.
        .outerjoin(Setor, cliente.setor_id == Setor.id)
        # "with_entities" define o que sai no SELECT. Sem ele, o .join()
        #iltraria as linhas mas devolveria só a entidade Ticket, e o
        # unpack "for t, cli, ... in linhas" quebraria.
        .with_entities(Ticket, cliente, Servico, Unidade, tecnico, Setor)
        .order_by(Ticket.data_criacao.desc())
    )

    linhas = _paginar(linhas, pagina, por_pagina).all()

    tickets = []

    # Cada linha vem do JOIN acima já com as entidades preenchidas.
    # Montamos um dicionário (e não o model Ticket) porque o schema
    # TicketDetalheResponse precisa dos campos "*_nome", que não existem
    # na tabela "tickets" — eles vêm do JOIN.
    for t, cli, servico, unidade, tec, setor_cli in linhas:
        tickets.append(
            {
                # Dados do chamado (tabela "tickets")
                "id": t.id,
                "titulo": t.titulo,
                "descricao": t.descricao,
                "status": t.status,
                "prioridade": t.prioridade,
                "prioridade_ia": t.prioridade_ia,
                "prioridade_confianca": t.prioridade_confianca,
                "prioridade_justificativa": t.prioridade_justificativa,
                "prioridade_origem": t.prioridade_origem,
                "prioridade_classificada_em": t.prioridade_classificada_em,
                "resposta_ia": t.resposta_ia,
                "resolucao_validada": t.resolucao_validada,
                "resolucao_validada_em": t.resolucao_validada_em,
                "validada_por_id": t.validada_por_id,
                "feedback_resolucao": t.feedback_resolucao,
                "requer_aprovacao_hardware": t.requer_aprovacao_hardware,
                "aprovacao_hardware": t.aprovacao_hardware,
                "aprovacao_hardware_justificativa": t.aprovacao_hardware_justificativa,
                "aprovado_por_id": t.aprovado_por_id,
                "aprovado_em": t.aprovado_em,
                "tipo_problema": t.tipo_problema,
                "data_criacao": t.data_criacao,
                "data_atualizacao": t.data_atualizacao,
                # Ids das relações (mantidos para o frontend montar links)
                "cliente_id": t.cliente_id,
                "tecnico_id": t.tecnico_id,
                "servico_id": t.servico_id,
                "unidade_id": t.unidade_id,
                # Nomes resolvidos pelo JOIN
                "cliente_nome": cli.nome,
                # outerjoin: cliente sem setor devolve None, não erro.
                "cliente_setor": setor_cli.nome if setor_cli else None,
                "cliente_setor_gerente_id": setor_cli.gerente_id if setor_cli else None,
                # outerjoin: chamado sem técnico devolve None, não erro.
                "tecnico_nome": tec.nome if tec else None,
                "servico_nome": servico.nome,
                "unidade_nome": unidade.nome,
            }
        )

    return tickets


def _selecionar_tecnico_automatico(db: Session, servico_id: int) -> int | None:
    """Seleciona o técnico mais apto para o serviço.

    Critério: técnico ATIVO habilitado no serviço, menor carga de chamados
    ABERTO/EM_ANDAMENTO; desempate por menor id.
    """
    carga = (
        db.query(Ticket.tecnico_id.label("tecnico_id"), func.count(Ticket.id).label("qtd"))
        .filter(Ticket.status.in_([StatusEnum.ABERTO, StatusEnum.EM_ANDAMENTO]))
        .filter(Ticket.tecnico_id.isnot(None))
        .group_by(Ticket.tecnico_id)
        .subquery()
    )

    candidato = (
        db.query(User.id)
        .join(TecnicoServico, TecnicoServico.user_id == User.id)
        .outerjoin(carga, carga.c.tecnico_id == User.id)
        .filter(TecnicoServico.servico_id == servico_id)
        .filter(User.role == RoleEnum.TECNICO)
        .filter(User.status == UserStatusEnum.ATIVO)
        .order_by(func.coalesce(carga.c.qtd, 0).asc(), User.id.asc())
        .first()
    )
    return candidato[0] if candidato else None


def create_ticket(
    db: Session,
    data: TicketCreate,
    cliente: User,
    classificacao: ResultadoPrioridade,
) -> Ticket:
    """Abre um novo chamado.

    - O cliente é o usuário autenticado (não vem do body).
    - A prioridade vem da classificação automática (IA ou fallback).
    - Cria também os registros de cópia caso `copia_user_ids` seja enviado.
    """
    copia_ids = data.copia_user_ids or []

    if copia_ids:
        if len(set(copia_ids)) != len(copia_ids):
            raise HTTPException(status_code=409, detail="Usuário já está em cópia neste ticket")

        encontrados = db.query(User.id).filter(User.id.in_(copia_ids)).all()
        if len(encontrados) != len(set(copia_ids)):
            raise HTTPException(status_code=404, detail="Usuário não encontrado")

    tecnico_id = _selecionar_tecnico_automatico(db, data.servico_id)

    ticket = Ticket(
        titulo=data.titulo,
        descricao=data.descricao,
        prioridade=classificacao.prioridade,
        prioridade_ia=classificacao.origem in ("IA", "HIBRIDA"),
        prioridade_confianca=classificacao.confianca,
        prioridade_justificativa=classificacao.justificativa,
        prioridade_origem=classificacao.origem,
        prioridade_classificada_em=datetime.now(timezone.utc),
        cliente_id=cliente.id,
        tecnico_id=tecnico_id,
        servico_id=data.servico_id,
        unidade_id=data.unidade_id,
        tipo_problema=data.tipo_problema,
        requer_aprovacao_hardware=data.requer_aprovacao_hardware,
    )
    db.add(ticket)
    # flush() grava o INSERT sem fechar a transação: é o que faz o ticket.id
    # existir já neste ponto, permitindo que as cópias abaixo sejam criadas com ele.
    db.flush()

    # Um registro de cópia por id enviado. O acesso ao ticket já foi
    # garantido pelo router antes de chegar aqui.
    for user_id in copia_ids:
        db.add(TicketCopia(ticket_id=ticket.id, user_id=user_id))

    db.commit()
    db.refresh(ticket)
    return ticket


def update_ticket(db: Session, ticket_id: int, data: TicketUpdate) -> Ticket:
    """Edita apenas os campos enviados e atualiza data_atualizacao.

    O update é parcial: "exclude_unset=True" traz só o que o técnico
    enviou e o filtro "is not None" descarta nulos/vazios. Assim, um PUT
    com {"status": "EM_ANDAMENTO"} não apaga título, descrição ou técnico.
    """
    ticket = get_ticket(db, ticket_id)
    updates = {k: v for k, v in data.model_dump(exclude_unset=True).items() if v is not None}

    # A prioridade é definida automaticamente e não pode ser alterada
    # pelo PUT genérico, mesmo que um cliente antigo ainda a envie.
    updates.pop("prioridade", None)

    # setattr aplica cada chave (titulo, status, ...) direto no objeto.
    for key, value in updates.items():
        setattr(ticket, key, value)

    # Carimbo de última alteração, sempre atualizado nesta rota.
    ticket.data_atualizacao = datetime.now(timezone.utc)
    db.commit()
    db.refresh(ticket)
    return ticket


def delete_ticket(db: Session, ticket_id: int) -> None:
    """Remove um ticket (as cópias são removidas em cascata).

    A cascata vem do relationship "copias" com cascade="all, delete-orphan"
    definido em app/models/ticket.py — não é preciso apagar as cópias aqui.
    """
    ticket = get_ticket(db, ticket_id)
    db.delete(ticket)
    db.commit()


def can_access(db: Session, ticket_id: int, user: User) -> Ticket:
    """Verifica se o usuário pode acessar um ticket específico.

    - TÉCNICO e ADMIN: sempre podem.
    - GESTOR: pode acessar chamados dos clientes do seu setor.
    - USUÁRIO: apenas se abriu o ticket ou está em cópia (senão -> 403).
    """
    ticket = get_ticket(db, ticket_id)

    # Técnico e admin enxergam qualquer chamado da fila.
    if user.role in (RoleEnum.TECNICO, RoleEnum.ADMIN):
        return ticket

    cliente = db.get(User, ticket.cliente_id)
    if eh_gestor_do_cliente(db, user, cliente):
        return ticket

    # Para o usuário comum, basta estar na lista de cópias do ticket.
    is_copia = db.query(TicketCopia).filter(
        TicketCopia.ticket_id == ticket_id, TicketCopia.user_id == user.id
    ).first()

    # Não é dono e não está em cópia -> recusa o acesso.
    if ticket.cliente_id != user.id and not is_copia:
        raise HTTPException(status_code=403, detail="Você não tem acesso a este ticket")

    return ticket
