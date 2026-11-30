from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session

from app.database import get_db
from app.dependencies import get_current_user
from app.models.user import User
from app.schemas.mensagem_ticket_schema import (
    AprovacaoHardwareCreate,
    MensagemTicketCreate,
    MensagemTicketResponse,
    ValidacaoResolucaoCreate,
)
from app.schemas.ticket_schema import TicketResponse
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
