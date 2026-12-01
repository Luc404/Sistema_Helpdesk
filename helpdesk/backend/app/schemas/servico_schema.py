# ============================================
# SCHEMAS DE SERVIÇO
# ============================================
# Definem o formato de entrada (Create/Update) e de saída (Response)
# dos serviços, e validam os dados antes de chegarem ao banco.
# O model correspondente está em app/models/servico.py.

from pydantic import BaseModel, Field
from typing import Optional
from app.schemas.partial import PartialUpdate


class ServicoCreate(BaseModel):
    """Dados para criar um novo serviço."""
    nome: str      # Nome do serviço (obrigatório)
    descricao: str # O que o serviço cobre (obrigatório)
    icone: Optional[str] = None  # Ícone opcional usado no frontend
    setor_id: Optional[int] = None  # Setor responsável (admin define; gestor usa o seu)
    tecnicos_ids: Optional[list[int]] = None  # Técnicos habilitados a atender o serviço


class ServicoResponse(BaseModel):
    """Formato retornado pela API para serviços."""
    id: int         # Identificador do serviço
    nome: str       # Nome do serviço
    descricao: str  # Descrição do serviço
    icone: Optional[str] = None  # Classe do Bootstrap Icons (ex.: "bi-easel")
    setor_id: Optional[int] = None
    tecnicos_ids: list[int] = Field(default_factory=list)  # Técnicos habilitados

    class Config:
        # Permite montar o schema a partir de um objeto do SQLAlchemy
        # (o model Servico) em vez de um dicionário.
        from_attributes = True


class ServicoUpdate(PartialUpdate):
    """Dados permitidos ao editar um serviço (update parcial seguro).

    Herda de PartialUpdate: string vazia é tratada como "não informado"
    e um payload totalmente vazio é recusado com erro 422.
    """
    nome: Optional[str] = None       # Novo nome (opcional)
    descricao: Optional[str] = None  # Nova descrição (opcional)
    icone: Optional[str] = None      # Novo ícone (opcional)
    setor_id: Optional[int] = None   # Novo setor responsável (opcional)
    tecnicos_ids: Optional[list[int]] = None  # Nova lista de técnicos ([] limpa tudo)

    # "icone" e "setor_id" podem ser APAGADOS: null aqui significa
    # "remover o valor atual" e não "não informado".
    campos_limpaveis = frozenset({"icone", "setor_id"})
