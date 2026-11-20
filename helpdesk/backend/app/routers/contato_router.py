from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.database import get_db
from app.dependencies import get_current_user
from app.models.user import User
from app.schemas.contato_schema import (
    ContatoRemovidoResponse,
    ContatoResponse,
    ContatoCreate,
)
from app.services import contato_service

router = APIRouter(prefix="/contatos", tags=["Contatos"])


@router.get("", response_model=list[ContatoResponse])
async def listar_contatos(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return contato_service.listar_contatos(db, current_user)


@router.post("", response_model=ContatoResponse, status_code=201)
async def adicionar_contato(
    data: ContatoCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return contato_service.adicionar_contato(db, current_user, data)


@router.delete("/{contato_id}", response_model=ContatoRemovidoResponse)
async def remover_contato(
    contato_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return contato_service.remover_contato(db, current_user, contato_id)
