import base64
import hashlib
import hmac
import json
import secrets
import time
from urllib.parse import urlencode

import httpx
from sqlalchemy.orm import Session

from app.config import settings
from app.models.user import StatusEnum, User
from app.schemas.user_schema import UserCreate
from app.services import convidado_service, user_service

AUTHORIZE_URL = "https://accounts.google.com/o/oauth2/v2/auth"
TOKEN_URL = "https://oauth2.googleapis.com/token"
USERINFO_URL = "https://openidconnect.googleapis.com/v1/userinfo"
COOKIE_NOME = "helpdesk_google_oauth"
DURACAO_COOKIE_SEGUNDOS = 600


class GoogleAuthError(Exception):
    pass


def configurado() -> bool:
    return bool(
        settings.GOOGLE_CLIENT_ID.strip()
        and settings.GOOGLE_CLIENT_SECRET.strip()
        and settings.GOOGLE_REDIRECT_URI.strip()
    )


def cookie_nome() -> str:
    return COOKIE_NOME


def duracao_cookie() -> int:
    return DURACAO_COOKIE_SEGUNDOS


def _b64url(codificar: bytes) -> str:
    return base64.urlsafe_b64encode(codificar).decode("ascii").rstrip("=")


def _b64url_decodificar(valor: str) -> bytes:
    return base64.urlsafe_b64decode(valor + "=" * (-len(valor) % 4))


def _assinatura(valor: str) -> str:
    return hmac.new(
        settings.SECRET_KEY.encode("utf-8"),
        valor.encode("utf-8"),
        hashlib.sha256,
    ).hexdigest()


def _assinar(valor: str) -> str:
    return f"{valor}.{_assinatura(valor)}"


def _validar_cookie(cookie: str | None) -> dict:
    if not cookie or "." not in cookie:
        raise GoogleAuthError("Sessão do Google expirou. Tente novamente.")

    valor, assinatura = cookie.rsplit(".", 1)

    if not hmac.compare_digest(assinatura, _assinatura(valor)):
        raise GoogleAuthError("Sessão do Google inválida. Tente novamente.")

    try:
        dados = json.loads(_b64url_decodificar(valor))
    except (ValueError, TypeError):
        raise GoogleAuthError("Sessão do Google inválida. Tente novamente.")

    if int(dados.get("exp", 0)) < int(time.time()):
        raise GoogleAuthError("Sessão do Google expirou. Tente novamente.")

    return dados


def iniciar_autorizacao() -> tuple[str, str]:
    if not configurado():
        raise GoogleAuthError("Login com Google não está configurado.")

    state = secrets.token_urlsafe(32)
    code_verifier = secrets.token_urlsafe(64)
    code_challenge = _b64url(
        hashlib.sha256(code_verifier.encode("ascii")).digest()
    )

    payload = {
        "state": state,
        "code_verifier": code_verifier,
        "exp": int(time.time()) + DURACAO_COOKIE_SEGUNDOS,
    }
    cookie = _assinar(_b64url(json.dumps(payload).encode("utf-8")))

    parametros = {
        "client_id": settings.GOOGLE_CLIENT_ID.strip(),
        "redirect_uri": settings.GOOGLE_REDIRECT_URI.strip(),
        "response_type": "code",
        "scope": "openid email profile",
        "state": state,
        "code_challenge": code_challenge,
        "code_challenge_method": "S256",
        "access_type": "online",
        "prompt": "select_account",
    }

    return f"{AUTHORIZE_URL}?{urlencode(parametros)}", cookie


async def _trocar_code_por_token(code: str, code_verifier: str) -> str:
    dados = {
        "client_id": settings.GOOGLE_CLIENT_ID.strip(),
        "client_secret": settings.GOOGLE_CLIENT_SECRET.strip(),
        "code": code,
        "grant_type": "authorization_code",
        "redirect_uri": settings.GOOGLE_REDIRECT_URI.strip(),
        "code_verifier": code_verifier,
    }

    try:
        async with httpx.AsyncClient(timeout=10.0) as cliente:
            resposta = await cliente.post(TOKEN_URL, data=dados)
    except httpx.HTTPError:
        raise GoogleAuthError("Não foi possível contatar o Google. Tente novamente.")

    if resposta.status_code >= 400:
        raise GoogleAuthError("O Google não confirmou o login. Tente novamente.")

    access_token = resposta.json().get("access_token")

    if not access_token:
        raise GoogleAuthError("O Google não devolveu um token válido.")

    return access_token


async def _buscar_perfil(access_token: str) -> dict:
    try:
        async with httpx.AsyncClient(timeout=10.0) as cliente:
            resposta = await cliente.get(
                USERINFO_URL,
                headers={"Authorization": f"Bearer {access_token}"},
            )
    except httpx.HTTPError:
        raise GoogleAuthError("Não foi possível ler seus dados no Google.")

    if resposta.status_code >= 400:
        raise GoogleAuthError("Não foi possível ler seus dados no Google.")

    return resposta.json()


def _sincronizar_usuario(
    db: Session,
    google_sub: str,
    email: str,
    nome: str,
) -> User:
    usuario = db.query(User).filter(User.google_sub == google_sub).first()

    if usuario is None:
        usuario = db.query(User).filter(User.email == email).first()

    if usuario is not None:
        if usuario.status != StatusEnum.ATIVO:
            raise GoogleAuthError("Usuário inativo")

        if usuario.google_sub and usuario.google_sub != google_sub:
            raise GoogleAuthError(
                "Este e-mail já está vinculado a outra conta do Google."
            )

        if not usuario.google_sub:
            usuario.google_sub = google_sub
            db.commit()
            db.refresh(usuario)

        return usuario

    convite = convidado_service.obter_convite_do_cadastro(db, email)
    dados = UserCreate(
        nome=(nome or "").strip() or email.split("@", 1)[0],
        email=email,
        senha=secrets.token_urlsafe(48),
    )
    dados = dados.model_copy(update=convidado_service.criar_dados_cadastro(convite))

    usuario = user_service.create_user(
        db,
        dados,
        role=convite.role if convite else None,
    )
    usuario.google_sub = google_sub
    db.commit()
    db.refresh(usuario)
    convidado_service.consumir_convite(db, email)
    return usuario


async def finalizar_autorizacao(
    db: Session,
    code: str | None,
    state: str | None,
    cookie: str | None,
) -> User:
    if not configurado():
        raise GoogleAuthError("Login com Google não está configurado.")

    if not code:
        raise GoogleAuthError("O Google não devolveu a autorização.")

    dados_sessao = _validar_cookie(cookie)

    if not state or not hmac.compare_digest(str(state), str(dados_sessao.get("state", ""))):
        raise GoogleAuthError("Sessão do Google inválida. Tente novamente.")

    access_token = await _trocar_code_por_token(code, str(dados_sessao.get("code_verifier", "")))
    perfil = await _buscar_perfil(access_token)

    google_sub = str(perfil.get("sub") or "").strip()
    email = str(perfil.get("email") or "").strip().lower()

    if not google_sub or not email:
        raise GoogleAuthError("O Google não confirmou seu e-mail.")

    if perfil.get("email_verified") is not True:
        raise GoogleAuthError("Use um e-mail do Google verificado.")

    dominio = settings.GOOGLE_ALLOWED_DOMAIN.strip().lower().lstrip("@")

    if dominio and not email.endswith(f"@{dominio}"):
        raise GoogleAuthError(f"Use um e-mail @ {dominio}.")

    return _sincronizar_usuario(
        db,
        google_sub,
        email,
        str(perfil.get("name") or ""),
    )
