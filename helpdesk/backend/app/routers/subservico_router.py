# ============================================
# ROUTER DE SUBSERVIÇOS (endpoints /subservicos)
# ============================================

from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session

from app.database import get_db
from app.dependencies import require_roles
from app.models.user import RoleEnum
from app.schemas.subservico_schema import (
    SubservicoCreate,
    SubservicoResponse,
    SubservicoUpdate,
)
from app.services import subservico_service

router = APIRouter(prefix="/subservicos", tags=["Subserviços"])


@router.get("/", response_model=list[SubservicoResponse])
async def list_subservicos(
    servico_id: int | None = None,
    db: Session = Depends(get_db),
):
    return subservico_service.get_subservicos(db, servico_id=servico_id)


@router.post(
    "/",
    response_model=SubservicoResponse,
    status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(require_roles(RoleEnum.ADMIN))],
)
async def create_subservico(data: SubservicoCreate, db: Session = Depends(get_db)):
    return subservico_service.create_subservico(db, data)


@router.put(
    "/{subservico_id}",
    response_model=SubservicoResponse,
    dependencies=[Depends(require_roles(RoleEnum.ADMIN))],
)
async def update_subservico(
    subservico_id: int,
    data: SubservicoUpdate,
    db: Session = Depends(get_db),
):
    return subservico_service.update_subservico(db, subservico_id, data)


@router.delete(
    "/{subservico_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    dependencies=[Depends(require_roles(RoleEnum.ADMIN))],
)
async def delete_subservico(subservico_id: int, db: Session = Depends(get_db)):
    subservico_service.delete_subservico(db, subservico_id)
