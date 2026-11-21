from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.database import get_db
from app.dependencies import get_current_user
from app.models.user import User
from app.schemas.grupo_schema import (
    GrupoCreate,
    GrupoMensagemCreate,
    GrupoMensagemResponse,
    GrupoResponse,
    GrupoSaidaResponse,
    ParticipanteEmail,
)
from app.services import grupo_service
from app.websocket_manager import chat_manager


async def notificar_saida_grupo(usuario_id: int, grupo_id: int) -> None:
    await chat_manager.desconectar_grupo(usuario_id, grupo_id)

router = APIRouter(prefix="/chat/grupos", tags=["Conversas"])


@router.get("", response_model=list[GrupoResponse])
async def listar_grupos(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return grupo_service.listar_grupos(db, current_user)


@router.post("", response_model=GrupoResponse, status_code=201)
async def criar_grupo(
    data: GrupoCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return grupo_service.criar_grupo(db, current_user, data)


@router.get("/{grupo_id}", response_model=GrupoResponse)
async def obter_grupo(
    grupo_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return grupo_service.obter_grupo(db, current_user, grupo_id)


@router.post("/{grupo_id}/participantes", response_model=GrupoResponse)
async def adicionar_participante(
    grupo_id: int,
    data: ParticipanteEmail,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return grupo_service.adicionar_participante(db, current_user, grupo_id, data)


@router.delete("/{grupo_id}/participantes/me", response_model=GrupoSaidaResponse)
async def sair_do_grupo(
    grupo_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    resultado = grupo_service.sair_grupo(db, current_user, grupo_id)
    await notificar_saida_grupo(current_user.id, grupo_id)
    return resultado


@router.get("/{grupo_id}/mensagens", response_model=list[GrupoMensagemResponse])
async def listar_mensagens(
    grupo_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return grupo_service.listar_mensagens(db, current_user, grupo_id)


@router.post(
    "/{grupo_id}/mensagens",
    response_model=GrupoMensagemResponse,
    status_code=201,
)
async def enviar_mensagem(
    grupo_id: int,
    data: GrupoMensagemCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    mensagem = grupo_service.criar_mensagem(db, current_user, grupo_id, data)
    await chat_manager.broadcast_mensagem(mensagem, grupo_id=grupo_id)
    return mensagem
