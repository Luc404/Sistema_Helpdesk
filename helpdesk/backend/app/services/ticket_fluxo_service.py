from datetime import datetime, timezone

from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app.models.mensagem_ticket import MensagemTicket
from app.models.setor import Setor
from app.models.ticket import StatusEnum
from app.models.unidade import Unidade
from app.models.user import RoleEnum, User
from app.schemas.mensagem_ticket_schema import MensagemTicketCreate
from app.services import ai_service, ticket_service
from app.services.gestor_service import eh_gestor_do_cliente


def _valor_enum(valor):
    return valor.value if hasattr(valor, "value") else str(valor)


def _contexto_chamado(ticket) -> dict:
    return {
        "id": ticket.id,
        "titulo": ticket.titulo,
        "descricao": ticket.descricao,
        "status": _valor_enum(ticket.status),
        "prioridade": _valor_enum(ticket.prioridade),
        "prioridade_justificativa": ticket.prioridade_justificativa,
        "prioridade_origem": ticket.prioridade_origem,
        "tipo_problema": ticket.tipo_problema,
        "servico": ticket.servico.nome if ticket.servico else None,
        "unidade": ticket.unidade.nome if ticket.unidade else None,
        "tecnico": ticket.tecnico.nome if ticket.tecnico else None,
    }


def _contexto_usuario(db: Session, usuario: User) -> dict:
    unidade = db.get(Unidade, usuario.unidade_id) if usuario.unidade_id else None
    setor = db.get(Setor, usuario.setor_id) if usuario.setor_id else None
    return {
        "nome": usuario.nome,
        "role": _valor_enum(usuario.role),
        "unidade": unidade.nome if unidade else None,
        "setor": setor.nome if setor else None,
        "area_atuacao": getattr(usuario, "area_atuacao", None),
    }


def listar_mensagens(db: Session, ticket_id: int, usuario: User) -> list[MensagemTicket]:
    ticket_service.can_access(db, ticket_id, usuario)
    return (
        db.query(MensagemTicket)
        .filter(MensagemTicket.ticket_id == ticket_id)
        .order_by(MensagemTicket.data_envio.asc(), MensagemTicket.id.asc())
        .all()
    )


async def registrar_resposta_ia_inicial(db: Session, ticket, cliente: User):
    resultado = await ai_service.responder_chat(
        mensagem=f"{ticket.titulo}\n{ticket.descricao}",
        contexto_chamado=_contexto_chamado(ticket),
        contexto_usuario=_contexto_usuario(db, cliente),
    )

    ticket.resposta_ia = resultado.resposta
    db.add(
        MensagemTicket(
            ticket_id=ticket.id,
            autor_id=None,
            autor_nome="Assistente IA",
            autor_tipo="IA",
            conteudo=resultado.resposta,
        )
    )
    db.commit()
    db.refresh(ticket)
    return ticket


async def criar_mensagem(
    db: Session, ticket_id: int, usuario: User, dados: MensagemTicketCreate
) -> list[MensagemTicket]:
    ticket = ticket_service.can_access(db, ticket_id, usuario)
    autor_tipo = _valor_enum(usuario.role)
    mensagem = MensagemTicket(
        ticket_id=ticket.id,
        autor_id=usuario.id,
        autor_nome=usuario.nome,
        autor_tipo=autor_tipo,
        conteudo=dados.conteudo,
    )
    db.add(mensagem)
    db.commit()
    db.refresh(mensagem)

    criadas = [mensagem]

    if autor_tipo == RoleEnum.USUARIO.value and ticket.tipo_problema == "duvida":
        historico = [
            {
                "papel": "assistant" if item.autor_tipo == "IA" else "user",
                "conteudo": item.conteudo,
            }
            for item in (
                db.query(MensagemTicket)
                .filter(MensagemTicket.ticket_id == ticket.id)
                .order_by(MensagemTicket.id.desc())
                .limit(10)
                .all()
            )
        ]
        historico.reverse()

        resultado = await ai_service.responder_chat(
            mensagem=dados.conteudo,
            historico=historico,
            contexto_chamado=_contexto_chamado(ticket),
            contexto_usuario=_contexto_usuario(db, usuario),
        )

        ticket.resposta_ia = resultado.resposta
        resposta_ia = MensagemTicket(
            ticket_id=ticket.id,
            autor_id=None,
            autor_nome="Assistente IA",
            autor_tipo="IA",
            conteudo=resultado.resposta,
        )
        db.add(resposta_ia)
        db.commit()
        db.refresh(resposta_ia)
        criadas.append(resposta_ia)

    return criadas


def usuario_e_gestor_do_cliente(db: Session, ticket, usuario: User) -> bool:
    return eh_gestor_do_cliente(db, usuario, db.get(User, ticket.cliente_id))


def validar_resolucao(
    db: Session, ticket_id: int, usuario: User, validado: bool = True, feedback: str | None = None
):
    ticket = ticket_service.can_access(db, ticket_id, usuario)

    if ticket.status != StatusEnum.CONCLUIDO:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Só é possível validar um chamado concluído",
        )

    if ticket.cliente_id != usuario.id and usuario.role != RoleEnum.ADMIN:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Apenas o solicitante ou um administrador pode validar este chamado",
        )

    if not validado:
        ticket.resolucao_validada = False
        ticket.resolucao_validada_em = None
        ticket.validada_por_id = None
        ticket.status = StatusEnum.EM_ANDAMENTO
        ticket.feedback_resolucao = (feedback or "").strip() or None
        ticket.data_atualizacao = datetime.now(timezone.utc)
        db.commit()
        db.refresh(ticket)
        return ticket

    ticket.resolucao_validada = True
    ticket.resolucao_validada_em = datetime.now(timezone.utc)
    ticket.validada_por_id = usuario.id
    ticket.feedback_resolucao = (feedback or "").strip() or None
    ticket.data_atualizacao = datetime.now(timezone.utc)
    db.commit()
    db.refresh(ticket)
    return ticket


def aprovar_hardware(
    db: Session, ticket_id: int, usuario: User, aprovado: bool, justificativa: str | None
):
    ticket = ticket_service.can_access(db, ticket_id, usuario)

    if not ticket.requer_aprovacao_hardware:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Este chamado não exige aprovação de hardware",
        )

    if usuario.role != RoleEnum.ADMIN and not usuario_e_gestor_do_cliente(db, ticket, usuario):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Somente o gestor do setor ou um administrador pode aprovar",
        )

    ticket.aprovacao_hardware = "APROVADO" if aprovado else "REPROVADO"
    ticket.aprovacao_hardware_justificativa = (justificativa or "").strip() or None
    ticket.aprovado_por_id = usuario.id
    ticket.aprovado_em = datetime.now(timezone.utc)
    ticket.data_atualizacao = datetime.now(timezone.utc)
    db.commit()
    db.refresh(ticket)
    return ticket
