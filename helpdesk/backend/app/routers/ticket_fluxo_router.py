from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session

from app.database import get_db
from app.dependencies import get_current_user, require_roles
from app.models.user import RoleEnum, User
from app.schemas.mensagem_ticket_schema import (
    AprovacaoHardwareCreate,
    AvaliacaoTecnicoCreate,
    MensagemTicketCreate,
    MensagemTicketResponse,
    ValidacaoResolucaoCreate,
)
from app.schemas.ticket_schema import NivelUpdate, TicketResponse
from app.services import ticket_fluxo_service
from app.websocket_manager import manager

router = APIRouter(prefix="/tickets", tags=["Fluxo de chamados"])


@router.get("/{ticket_id}/mensagens", response_model=list[MensagemTicketResponse])
async def listar_mensagens(
    ticket_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return ticket_fluxo_service.listar_mensagens(db, ticket_id, current_user)


@router.post(
    "/{ticket_id}/mensagens",
    response_model=list[MensagemTicketResponse],
    status_code=status.HTTP_201_CREATED,
)
async def enviar_mensagem(
    ticket_id: int,
    dados: MensagemTicketCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return await ticket_fluxo_service.criar_mensagem(db, ticket_id, current_user, dados)


@router.put(
    "/{ticket_id}/nivel",
    response_model=TicketResponse,
    dependencies=[Depends(require_roles(RoleEnum.TECNICO, RoleEnum.ADMIN))],
)
async def atualizar_nivel(
    ticket_id: int,
    dados: NivelUpdate,
    db: Session = Depends(get_db),
):
    """Corrige o nível N1/N2/N3 do chamado (técnico ou administrador)."""
    ticket = ticket_fluxo_service.definir_nivel(db, ticket_id, dados.nivel)
    await manager.broadcast_tickets(db)
    return ticket


@router.post(
    "/{ticket_id}/concluir",
    response_model=TicketResponse,
    dependencies=[Depends(require_roles(RoleEnum.TECNICO, RoleEnum.ADMIN))],
)
async def concluir_chamado(
    ticket_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Técnico marca o chamado como concluído, aguardando validação."""
    ticket = ticket_fluxo_service.concluir_chamado(db, ticket_id, current_user)
    await manager.broadcast_tickets(db)
    return ticket


@router.post("/{ticket_id}/validar-resolucao", response_model=TicketResponse)
async def validar_resolucao(
    ticket_id: int,
    dados: ValidacaoResolucaoCreate | None = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    payload = dados or ValidacaoResolucaoCreate()
    ticket = ticket_fluxo_service.validar_resolucao(
        db, ticket_id, current_user, payload.validado, payload.feedback
    )
    await manager.broadcast_tickets(db)
    return ticket


@router.post("/{ticket_id}/avaliar", response_model=TicketResponse)
async def avaliar_tecnico(
    ticket_id: int,
    dados: AvaliacaoTecnicoCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Solicitante avalia o técnico de 1 a 5 estrelas após a conclusão."""
    ticket = ticket_fluxo_service.avaliar_tecnico(
        db, ticket_id, current_user, dados.nota, dados.comentario
    )
    await manager.broadcast_tickets(db)
    return ticket


@router.post("/{ticket_id}/aprovar-hardware", response_model=TicketResponse)
async def aprovar_hardware(
    ticket_id: int,
    dados: AprovacaoHardwareCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    ticket = ticket_fluxo_service.aprovar_hardware(
        db, ticket_id, current_user, dados.aprovado, dados.justificativa
    )
    await manager.broadcast_tickets(db)
    return ticket
