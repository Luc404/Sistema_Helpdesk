# ============================================
# SERVICE DE SUBSERVIÇO
# ============================================

from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app.models.servico import Servico
from app.models.subservico import Subservico
from app.schemas.subservico_schema import SubservicoCreate, SubservicoUpdate


def get_subservico(db: Session, subservico_id: int) -> Subservico:
    subservico = db.query(Subservico).filter(Subservico.id == subservico_id).first()
    if not subservico:
        raise HTTPException(status_code=404, detail="Subserviço não encontrado")
    return subservico


def get_subservicos(db: Session, servico_id: int | None = None) -> list[Subservico]:
    query = db.query(Subservico)
    if servico_id is not None:
        query = query.filter(Subservico.servico_id == servico_id)
    return query.order_by(Subservico.nome.asc()).all()


def create_subservico(db: Session, data: SubservicoCreate) -> Subservico:
    servico = db.query(Servico).filter(Servico.id == data.servico_id).first()
    if not servico:
        raise HTTPException(status_code=404, detail="Serviço não encontrado")

    subservico = Subservico(
        nome=data.nome.strip(),
        descricao=data.descricao.strip() if data.descricao else None,
        servico_id=data.servico_id,
    )
    db.add(subservico)
    db.commit()
    db.refresh(subservico)
    return subservico


def update_subservico(db: Session, subservico_id: int, data: SubservicoUpdate) -> Subservico:
    subservico = get_subservico(db, subservico_id)
    enviados = data.model_dump(exclude_unset=True)
    campos_limpaveis = data.campos_limpaveis

    for key, value in enviados.items():
        if value is None and key not in campos_limpaveis:
            continue
        if isinstance(value, str):
            value = value.strip() or (None if key in campos_limpaveis else value)
        setattr(subservico, key, value)

    db.commit()
    db.refresh(subservico)
    return subservico


def delete_subservico(db: Session, subservico_id: int) -> None:
    subservico = get_subservico(db, subservico_id)
    db.delete(subservico)
    db.commit()
