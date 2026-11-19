from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session

from app.database import get_db
from app.dependencies import get_current_user
from app.models.user import User
from app.schemas.chat_schema import MensagemChatCreate, MensagemChatResponse
from app.services import chat_service
from app.websocket_manager import chat_manager

router = APIRouter(prefix="/chat", tags=["Conversas"])


@router.get("/mensagens", response_model=list[MensagemChatResponse])
async def listar_mensagens(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return chat_service.listar_mensagens(db)


@router.post(
    "/mensagens",
    response_model=MensagemChatResponse,
    status_code=status.HTTP_201_CREATED,
)
async def enviar_mensagem(
    data: MensagemChatCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    mensagem = chat_service.criar_mensagem(db, current_user, data)
    await chat_manager.broadcast_mensagem(mensagem)
    return mensagem
