from datetime import datetime
from typing import Literal, Optional

from pydantic import BaseModel, EmailStr, Field, field_validator


class ContatoCreate(BaseModel):
    email: EmailStr
    apelido: Optional[str] = Field(default=None, max_length=80)

    @field_validator("email")
    @classmethod
    def normalizar_email(cls, valor: EmailStr) -> str:
        return str(valor).strip().lower()

    @field_validator("apelido")
    @classmethod
    def normalizar_apelido(cls, valor: Optional[str]) -> Optional[str]:
        if valor is None:
            return None
        apelido = valor.strip()
        return apelido or None


class ContatoResponse(BaseModel):
    id: int
    contato_id: int
    nome: str
    email: str
    role: Literal["USUARIO", "TECNICO", "ADMIN"]
    apelido: Optional[str] = None
    data_criacao: datetime

    class Config:
        from_attributes = True


class ContatoRemovidoResponse(BaseModel):
    mensagem: str
