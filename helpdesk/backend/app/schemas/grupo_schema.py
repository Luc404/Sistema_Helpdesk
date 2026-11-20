from datetime import datetime
from typing import Literal, Optional

from pydantic import BaseModel, EmailStr, Field, field_validator

from app.schemas.chat_schema import MensagemChatCreate


class GrupoCreate(BaseModel):
    nome: str = Field(min_length=2, max_length=100)
    descricao: Optional[str] = Field(default=None, max_length=255)
    emails: list[EmailStr] = Field(default_factory=list, max_length=50)

    @field_validator("nome")
    @classmethod
    def normalizar_nome(cls, valor: str) -> str:
        nome = valor.strip()
        if not nome:
            raise ValueError("Nome do grupo não pode ser vazio")
        return nome

    @field_validator("descricao")
    @classmethod
    def normalizar_descricao(cls, valor: Optional[str]) -> Optional[str]:
        if valor is None:
            return None
        descricao = valor.strip()
        return descricao or None

    @field_validator("emails")
    @classmethod
    def normalizar_emails(cls, valores: list[EmailStr]) -> list[str]:
        resultado = []
        vistos = set()

        for valor in valores:
            email = str(valor).strip().lower()
            if email and email not in vistos:
                vistos.add(email)
                resultado.append(email)

        return resultado


class ParticipanteEmail(BaseModel):
    email: EmailStr

    @field_validator("email")
    @classmethod
    def normalizar_email(cls, valor: EmailStr) -> str:
        return str(valor).strip().lower()


class ParticipanteResponse(BaseModel):
    id: int
    user_id: int
    nome: str
    email: str
    role: Literal["USUARIO", "TECNICO", "ADMIN"]

    class Config:
        from_attributes = True


class GrupoResponse(BaseModel):
    id: int
    nome: str
    descricao: Optional[str] = None
    criador_id: int
    criador_nome: str
    data_criacao: datetime
    participantes: list[ParticipanteResponse]

    class Config:
        from_attributes = True


class GrupoMensagemCreate(MensagemChatCreate):
    pass


class GrupoMensagemResponse(BaseModel):
    id: int
    grupo_id: int
    autor_id: int
    autor_nome: str
    autor_role: Literal["USUARIO", "TECNICO", "ADMIN"]
    conteudo: str
    data_envio: datetime

    class Config:
        from_attributes = True


class GrupoSaidaResponse(BaseModel):
    mensagem: str
    grupo_excluido: bool = False
