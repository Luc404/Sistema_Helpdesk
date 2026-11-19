from datetime import datetime
from typing import Literal

from pydantic import BaseModel, Field, field_validator


class MensagemChatCreate(BaseModel):
    conteudo: str = Field(min_length=1, max_length=2000)

    @field_validator("conteudo")
    @classmethod
    def normalizar_conteudo(cls, valor: str) -> str:
        conteudo = valor.strip()
        if not conteudo:
            raise ValueError("Mensagem não pode ser vazia")
        return conteudo


class MensagemChatResponse(BaseModel):
    id: int
    autor_id: int
    autor_nome: str
    autor_role: Literal["USUARIO", "TECNICO", "ADMIN"]
    conteudo: str
    data_envio: datetime

    class Config:
        from_attributes = True
