# ============================================
# DEPENDÊNCIAS DE AUTENTICAÇÃO E AUTORIZAÇÃO
# ============================================
# Fornece as dependências do FastAPI responsáveis por:
#   - Descobrir quem é o usuário logado (token no header Authorization ou cookie).
#   - Restringir acesso a determinados papéis (ex.: somente TÉCNICO).

from fastapi import Depends, HTTPException, Request, status
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from sqlalchemy.orm import Session

from app.config import settings
from app.database import get_db
from app.models.user import User, RoleEnum, StatusEnum
from app.security import decode_token
from app.services.gestor_service import eh_gestor

# Esquema HTTP Bearer: o cliente envia o token no header "Authorization: Bearer <token>".
# auto_error=False para tratarmos o erro manualmente (retornando 401 com mensagem própria).
bearer_scheme = HTTPBearer(auto_error=False)


def _erro_credenciais() -> HTTPException:
    cookie_vazio = (
        f"{settings.SESSION_COOKIE_NAME}=; Path=/; Max-Age=0; "
        "Expires=Thu, 01 Jan 1970 00:00:00 GMT; HttpOnly; "
        f"SameSite={settings.SESSION_COOKIE_SAMESITE}"
    )
    if settings.AUTH_COOKIE_SECURE:
        cookie_vazio += "; Secure"

    return HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Não foi possível validar as credenciais",
        headers={"WWW-Authenticate": "Bearer", "Set-Cookie": cookie_vazio},
    )


def validar_token_access(token: str | None, db: Session) -> User | None:
    if not token:
        return None

    payload = decode_token(token, "access")

    if payload is None or "sub" not in payload or "ver" not in payload:
        return None

    try:
        user_id = int(payload["sub"])
        versao = int(payload["ver"])
    except (TypeError, ValueError):
        return None

    user = db.query(User).filter(User.id == user_id, User.status == StatusEnum.ATIVO).first()

    if user is None or versao != user.sessao_version:
        return None

    return user


def get_current_user(
    request: Request,
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
    db: Session = Depends(get_db),
) -> User:
    """
    Dependência que retorna o usuário autenticado.
    Usada nos routers como: current_user: User = Depends(get_current_user).
    Lança 401 se não houver token válido no header/cookie ou se o usuário
    estiver inativo ou com a sessão revogada.
    """
    # O mesmo erro para token ausente, inválido, vencido, de refresh ou
    # usuário inexistente: mensagens diferentes ajudariam a sondar o sistema.
    token = credentials.credentials if credentials else request.cookies.get(settings.SESSION_COOKIE_NAME)
    user = validar_token_access(token, db)

    if user is None:
        raise _erro_credenciais()

    return user


def require_roles(*roles: RoleEnum):
    """
    Fábrica de dependência que restringe uma rota aos papéis informados.

    Exemplo de uso:
        dependencies=[Depends(require_roles(RoleEnum.TECNICO))]

    Retorna 403 se o usuário logado não tiver o papel exigido.
    """
    def checker(current_user: User = Depends(get_current_user)) -> User:
        """
        Função interna devolvida por require_roles. É ela que o FastAPI
        executa de verdade como dependência da rota, e roda depois do
        get_current_user (por isso já recebe o usuário logado pronto).
        """
        if current_user.role not in roles:
            # 403 = autenticado, mas sem permissão. O 401 ficaria para
            # "não está logado", que é tratado logo acima, no
            # get_current_user.
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Você não tem permissão para executar esta ação",
            )

        return current_user

    return checker


def require_gestor_ou_role(*roles: RoleEnum):
    """
    Fábrica de dependência para rotas permitidas a ADMIN/TECNICO e também
    ao gestor definido em Setor.gerente_id.
    """
    def checker(
        current_user: User = Depends(get_current_user),
        db: Session = Depends(get_db),
    ) -> User:
        if current_user.role in roles or eh_gestor(db, current_user):
            return current_user

        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Você não tem permissão para executar esta ação",
        )

    return checker
