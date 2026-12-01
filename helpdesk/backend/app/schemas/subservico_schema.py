# ============================================
# SCHEMAS DE SUBSERVIÇO
# ============================================

from typing import Optional

from pydantic import BaseModel

from app.schemas.partial import PartialUpdate


class SubservicoCreate(BaseModel):
    nome: str
    descricao: Optional[str] = None
    servico_id: int


class SubservicoUpdate(PartialUpdate):
    nome: Optional[str] = None
    descricao: Optional[str] = None

    campos_limpaveis = frozenset({"descricao"})


class SubservicoResponse(BaseModel):
    id: int
    nome: str
    descricao: Optional[str] = None
    servico_id: int

    class Config:
        from_attributes = True
