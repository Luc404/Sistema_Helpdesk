# ============================================
# SEGURANÇA: HASH DE SENHA + TOKENS JWT
# ============================================
# Centraliza as funções de criptografia usadas por toda a aplicação:
#   - Hash de senha (passlib + bcrypt) para nunca guardar senhas em texto puro.
#   - Geração e validação de tokens JWT para autenticação.

from datetime import datetime, timedelta, timezone
from typing import TYPE_CHECKING

from jose import jwt, JWTError
from passlib.context import CryptContext

from app.config import settings

if TYPE_CHECKING:
    from app.models.user import User

# Contexto de hashing. "bcrypt" é o algoritmo usado, "auto" permite evoluir
# para algoritmos mais seguros no futuro sem quebrar hashes antigos.
pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")


def hash_password(senha: str) -> str:
    """Gera um hash seguro da senha antes de salvar no banco.

    O bcrypt gera um hash DIFERENTE a cada chamada (inclui um "salt"
    aleatório). Por isso dois usuários com a mesma senha têm hashes
    diferentes, e a comparação só é possível com verify_password.
    """
    return pwd_context.hash(senha)


def verify_password(senha: str, senha_hash: str) -> bool:
    """Compara a senha digitada com o hash salvo no banco.

    (parametro) senha: senha em texto puro, exatamente como o usuário digitou.
    (parametro) senha_hash: hash guardado na coluna User.senha.
    (retorno): True quando batem, False caso contrário.
    """
    return pwd_context.verify(senha, senha_hash)


def _dados_token(user: "User | int", tipo: str) -> dict:
    user_id = user if isinstance(user, int) else user.id
    return {
        "sub": str(user_id),
        "ver": int(getattr(user, "sessao_version", 0)),
        "tipo": tipo,
    }


def _expiracao(minutos: int) -> datetime:
    return datetime.now(timezone.utc) + timedelta(minutes=minutos)


def criar_access_token(
    user: "User | int",
    expires_delta: timedelta | None = None,
) -> str:
    to_encode = _dados_token(user, "access")
    to_encode["exp"] = datetime.now(timezone.utc) + (
        expires_delta if expires_delta else timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES)
    )
    return jwt.encode(to_encode, settings.SECRET_KEY, algorithm=settings.ALGORITHM)


def criar_refresh_token(user: "User | int") -> str:
    to_encode = _dados_token(user, "refresh")
    to_encode["exp"] = _expiracao(settings.REFRESH_TOKEN_EXPIRE_MINUTES)
    return jwt.encode(to_encode, settings.SECRET_KEY, algorithm=settings.ALGORITHM)


def decode_token(token: str, tipo: str = "access") -> dict | None:
    try:
        payload = jwt.decode(token, settings.SECRET_KEY, algorithms=[settings.ALGORITHM])
    except JWTError:
        return None

    if payload.get("tipo") != tipo:
        return None

    return payload


def create_access_token(data: dict, expires_delta: timedelta | None = None) -> str:
    """Cria um token de acesso compatível com chamadas antigas que passam um dict.

    (parametro) data: dados do token; "sub" identifica o usuário e "ver" a
                      versão da sessão (usa 0 quando não informado).
    (parametro) expires_delta: validade customizada; se ausente, vale
                               ACCESS_TOKEN_EXPIRE_MINUTES do config.
    (retorno): o token como string.
    """
    to_encode = data.copy()
    to_encode.setdefault("sub", str(to_encode.get("sub", "")))
    to_encode.setdefault("ver", 0)
    to_encode.setdefault("tipo", "access")
    to_encode["exp"] = datetime.now(timezone.utc) + (
        expires_delta if expires_delta else timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES)
    )
    return jwt.encode(to_encode, settings.SECRET_KEY, algorithm=settings.ALGORITHM)


def decode_access_token(token: str) -> dict | None:
    """Valida e decodifica um token de acesso assinado e não vencido.

    (parametro) token: string recebida no header Authorization, cookie ou query.
    (retorno): o payload do token, ou None se ele for inválido, estiver
               vencido ou for um refresh token.
    """
    return decode_token(token, "access")
