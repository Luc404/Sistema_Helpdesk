from datetime import datetime
from typing import Literal

from pydantic import BaseModel, Field, field_validator


class MensagemTicketCreate(BaseModel):
    conteudo: str = Field(min_length=1, max_length=4000)

    @field_validator("conteudo")
    @classmethod
    def normalizar_conteudo(cls, valor: str) -> str:
        conteudo = valor.strip()
        if not conteudo:
            raise ValueError("Mensagem não pode ser vazia")
        return conteudo


class MensagemTicketResponse(BaseModel):
    id: int
    ticket_id: int
    autor_id: int | None = None
    autor_nome: str
    autor_tipo: Literal["USUARIO", "TECNICO", "ADMIN", "IA", "SISTEMA"]
    conteudo: str
    data_envio: datetime

    class Config:
        from_attributes = True


class AprovacaoHardwareCreate(BaseModel):
    aprovado: bool
    justificativa: str | None = Field(default=None, max_length=2000)


class ValidacaoResolucaoCreate(BaseModel):
    validado: bool = True
    feedback: str | None = Field(default=None, max_length=2000)

    @field_validator("feedback")
    @classmethod
    def normalizar_feedback(cls, valor: str | None) -> str | None:
        if valor is None:
            return None
        feedback = valor.strip()
        return feedback or None


class AvaliacaoTecnicoCreate(BaseModel):
    """Avaliação (1 a 5 estrelas) do técnico após a conclusão do chamado."""

    nota: int = Field(ge=1, le=5)
    comentario: str | None = Field(default=None, max_length=2000)

    @field_validator("comentario")
    @classmethod
    def normalizar_comentario(cls, valor: str | None) -> str | None:
        if valor is None:
            return None
        comentario = valor.strip()
        return comentario or None
