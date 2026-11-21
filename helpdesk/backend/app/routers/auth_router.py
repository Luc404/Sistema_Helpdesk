# ============================================
# ROUTER DE AUTENTICAÇÃO (endpoints /auth)
# ============================================
# Grupo de rotas responsável por:
#   - Cadastro (register)
#   - Login (gera tokens JWT e cookies usados nas demais rotas protegidas)
#   - Refresh e logout (renovação e revogação da sessão)
#   - Consulta do usuário logado (me)
#   - Recuperação de senha (forgot-password / reset-password)
#
# As docstrings de cada endpoint aparecem também no Swagger.

from urllib.parse import quote

from fastapi import APIRouter, Depends, HTTPException, Request, Response, status
from fastapi.responses import JSONResponse, RedirectResponse
from sqlalchemy.orm import Session

from app.config import settings
from app.database import get_db
from app.dependencies import get_current_user
from app.models.user import User, StatusEnum
from app.schemas.user_schema import (
    UserCreate,
    UserLogin,
    UserResponse,
    TokenResponse,
    MasterKeyLogin,
)
from app.security import criar_access_token, criar_refresh_token, decode_token
from app.schemas.password_reset_token_schema import (
    PasswordResetRequest,
    PasswordResetResponse,
    PasswordResetConfirm,
    PasswordResetTokenStatus,
)
from app.services import (
    user_service,
    password_reset_token_service,
    convidado_service,
    google_auth_service,
    rate_limit_service,
)
from app.services.google_auth_service import GoogleAuthError

router = APIRouter(prefix="/auth", tags=["Autenticação"])


def _limitar_tentativa(
    request: Request, acao: str, identificador: str, limite: int, janela_segundos: int
) -> None:
    ip = request.client.host if request.client else "desconhecido"
    chave = f"auth:{acao}:{ip}:{identificador}"

    if not rate_limit_service.verificar_e_registrar(chave, limite, janela_segundos):
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="Muitas tentativas. Aguarde alguns instantes.",
        )


def _definir_cookies_sessao(resposta: Response, usuario: User, access_token: str | None = None) -> str:
    access_token = access_token or criar_access_token(usuario)
    refresh_token = criar_refresh_token(usuario)

    resposta.set_cookie(
        settings.SESSION_COOKIE_NAME,
        access_token,
        max_age=settings.ACCESS_TOKEN_EXPIRE_MINUTES * 60,
        httponly=True,
        secure=settings.AUTH_COOKIE_SECURE,
        samesite=settings.SESSION_COOKIE_SAMESITE,
        path="/",
    )
    resposta.set_cookie(
        settings.REFRESH_COOKIE_NAME,
        refresh_token,
        max_age=settings.REFRESH_TOKEN_EXPIRE_MINUTES * 60,
        httponly=True,
        secure=settings.AUTH_COOKIE_SECURE,
        samesite=settings.SESSION_COOKIE_SAMESITE,
        path="/",
    )
    return access_token


def _limpar_cookies_sessao(resposta: Response) -> None:
    resposta.delete_cookie(
        settings.SESSION_COOKIE_NAME,
        path="/",
        httponly=True,
        secure=settings.AUTH_COOKIE_SECURE,
        samesite=settings.SESSION_COOKIE_SAMESITE,
    )
    resposta.delete_cookie(
        settings.REFRESH_COOKIE_NAME,
        path="/",
        httponly=True,
        secure=settings.AUTH_COOKIE_SECURE,
        samesite=settings.SESSION_COOKIE_SAMESITE,
    )


def _resposta_credenciais_invalidas() -> JSONResponse:
    resposta = JSONResponse(
        status_code=status.HTTP_401_UNAUTHORIZED,
        content={"detail": "Não foi possível validar as credenciais"},
        headers={"WWW-Authenticate": "Bearer"},
    )
    _limpar_cookies_sessao(resposta)
    return resposta


# ----------------------------------------------------------
# ROTA: POST /auth/register  ->  Cadastro de usuário
# ----------------------------------------------------------
@router.post("/register", response_model=UserResponse, status_code=status.HTTP_201_CREATED)
async def register(
    request: Request, user: UserCreate, db: Session = Depends(get_db)
):
    """
    FUNCIONALIDADE: Cadastra um novo usuário (equivalente a POST /users/).

    Body esperado (JSON):
        {
          "nome": "Lucas",
          "email": "lucas@teste.com",
          "senha": "123456",
          "data_nascimento": "1995-01-01"   // opcional
        }

    Unidade e setor NÃO vêm deste formulário: o ADMIN os define no convite.

    O que acontece por dentro:
      1. Valida o body com o schema UserCreate (e-mail obrigatório/válido).
      2. CONFERE O CONVITE: se existir um convite do ADMIN para este e-mail
         (tabela "convidados"), o usuário nasce com papel, unidade, setor e
         (quando técnico) área de atuação do convite. Sem convite ou com
         convite consumido, valem os padrões (USUARIO e unidade "Matriz").
      3. user_service.create_user verifica se o e-mail já existe.
      4. A senha é hasheada antes de ser salva.
      5. Só depois do sucesso o convite é consumido (apagado): se o cadastro
         falhar (ex.: 409 de e-mail duplicado), o convite não se perde.

    Respostas:
      201 → usuário criado (retorna os dados sem a senha).
      409 → e-mail já cadastrado.
      422 → body inválido (ex.: e-mail mal formatado).
    """
    _limitar_tentativa(request, "register", user.email, 5, 300)

    # Lê o convite SEM consumir: se a criação do usuário falhar (409), o
    # convite em aberto não pode ser descartado — o ADMIN ainda vai querer
    # que este funcionário consiga se cadastrar depois.
    convite = convidado_service.obter_convite_do_cadastro(db, user.email)
    role = convite.role if convite else None

    # Unidade, setor e área vêm do convite do ADMIN; o cadastro público não
    # envia esses campos, então não há conflito com a escolha do usuário.
    dados_cadastro = user.model_copy(
        update=convidado_service.criar_dados_cadastro(convite)
    )

    novo_usuario = user_service.create_user(db, dados_cadastro, role=role)

    # Cadastro concluído: agora sim o convite de uso único é consumido.
    convidado_service.consumir_convite(db, user.email)

    return novo_usuario


# ----------------------------------------------------------
# ROTA: POST /auth/login  ->  Login (obter token)
# ----------------------------------------------------------
@router.post("/login", response_model=TokenResponse)
async def login(
    request: Request, data: UserLogin, response: Response, db: Session = Depends(get_db)
):
    """
    FUNCIONALIDADE: Autentica o usuário e estabelece a sessão em cookies HttpOnly.

    Body esperado (JSON):
        { "email": "lucas@teste.com", "senha": "123456" }

    O que acontece por dentro:
      1. user_service.authenticate_user verifica e-mail e senha (hash).
      2. Se válido, gera access/refresh JWT com "sub" e "ver" (versão da sessão).
      3. Retorna o access_token no JSON e ambos nos cookies HttpOnly.

    Como usar o token:
      - Nas rotas protegidas, envie no header:
          Authorization: Bearer <access_token>
      - Ou deixe o navegador enviar o cookie de sessão automaticamente.

    Respostas:
      200 → { access_token, token_type, user } + cookies de sessão.
      401 → e-mail ou senha incorretos.
      403 → usuário inativo.
    """
    _limitar_tentativa(request, "login", data.email, 10, 300)

    user = user_service.authenticate_user(db, data.email, data.senha)
    # Os tokens guardam o id do usuário e a versão da sessão para revogação.
    token = _definir_cookies_sessao(response, user)
    return TokenResponse(access_token=token, user=user)


# ----------------------------------------------------------
# ROTA: POST /auth/master-key  ->  Login do administrador (chave mestre)
# ----------------------------------------------------------
@router.post("/master-key", response_model=TokenResponse)
async def login_master_key(
    request: Request, data: MasterKeyLogin, response: Response, db: Session = Depends(get_db)
):
    """
    FUNCIONALIDADE: Autentica a conta fixa de administrador usando a chave mestre.

    Body esperado (JSON):
        { "chave": "helpdesk-master-key-troque-em-producao" }

    O que acontece por dentro:
      1. Compara a chave digitada com settings.MASTER_KEY (se diferente -> 401).
       2. Busca a conta ADMIN fixa (settings.ADMIN_EMAIL, criada pelo seed).
      3. Se válida, gera tokens JWT, cookies de sessão e devolve o administrador.

    FLUXO TEMPORÁRIO: esta rota é a porta de entrada provisória do perfil
    ADMIN, enquanto não existe um primeiro acesso oficial (convite por
    e-mail + definição de senha). Quando o fluxo definitivo existir, esta
    rota e o botão "Chave mestre" no frontend devem ser removidos.

    Respostas:
      200 → { access_token, token_type, user }.
      400 → conta de administrador não existe (o seed não rodou).
      401 → chave mestre incorreta.
      403 → conta de administrador inativa.
    """
    _limitar_tentativa(request, "master-key", "admin", 5, 300)

    # A mesma mensagem para chave vazia/errada: não entregar pistas.
    if not data.chave.strip() or data.chave != settings.MASTER_KEY:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Chave mestre inválida",
            headers={"WWW-Authenticate": "Bearer"},
        )

    admin = db.query(User).filter(User.email == settings.ADMIN_EMAIL).first()

    # A conta é criada pelo seed na inicialização; só aparece 400 se o seed
    # falhou ou se a conta foi removida manualmente.
    if not admin:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Conta de administrador não configurada. Reinicie a API para recriá-la.",
        )

    if admin.status != StatusEnum.ATIVO:
        raise HTTPException(status_code=403, detail="Usuário inativo")

    token = _definir_cookies_sessao(response, admin)
    return TokenResponse(access_token=token, user=admin)


@router.post("/refresh", response_model=TokenResponse)
async def refresh(request: Request, response: Response, db: Session = Depends(get_db)):
    _limitar_tentativa(request, "refresh", "sessao", 30, 300)

    payload = decode_token(request.cookies.get(settings.REFRESH_COOKIE_NAME, ""), "refresh")

    if payload is None or "sub" not in payload or "ver" not in payload:
        return _resposta_credenciais_invalidas()

    try:
        user_id = int(payload["sub"])
        versao = int(payload["ver"])
    except (TypeError, ValueError):
        return _resposta_credenciais_invalidas()

    usuario = db.query(User).filter(User.id == user_id, User.status == StatusEnum.ATIVO).first()

    if usuario is None or versao != usuario.sessao_version:
        return _resposta_credenciais_invalidas()

    token = _definir_cookies_sessao(response, usuario)
    return TokenResponse(access_token=token, user=usuario)


@router.post("/logout")
async def logout(request: Request, db: Session = Depends(get_db)):
    token = (
        request.cookies.get(settings.SESSION_COOKIE_NAME)
        or request.cookies.get(settings.REFRESH_COOKIE_NAME)
    )
    payload = None

    if token:
        payload = decode_token(token, "access") or decode_token(token, "refresh")

    if payload is not None and payload.get("sub") is not None:
        try:
            user_id = int(payload["sub"])
        except (TypeError, ValueError):
            user_id = None

        if user_id is not None:
            usuario = db.get(User, user_id)
            if usuario is not None:
                usuario.sessao_version = (usuario.sessao_version or 0) + 1
                db.commit()

    resposta = JSONResponse(content={"mensagem": "Sessão encerrada."})
    _limpar_cookies_sessao(resposta)
    return resposta


@router.get("/google/status")
async def google_status():
    return {"disponivel": google_auth_service.configurado()}


@router.get("/google/login")
async def google_login():
    if not google_auth_service.configurado():
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Login com Google não está configurado no servidor.",
        )

    url, cookie = google_auth_service.iniciar_autorizacao()
    resposta = RedirectResponse(url, status_code=status.HTTP_307_TEMPORARY_REDIRECT)
    resposta.set_cookie(
        google_auth_service.cookie_nome(),
        cookie,
        max_age=google_auth_service.duracao_cookie(),
        httponly=True,
        samesite="lax",
        secure=settings.GOOGLE_OAUTH_COOKIE_SECURE,
        path="/auth/google",
    )
    return resposta


@router.get("/google/callback")
async def google_callback(request: Request, db: Session = Depends(get_db)):
    destino = f"{settings.FRONTEND_URL.rstrip('/')}/auth/google/callback"

    def redirecionar(mensagem_erro: str | None = None):
        fragmento = (
            f"erro={quote(mensagem_erro, safe='')}"
            if mensagem_erro
            else "sucesso=1"
        )
        resposta = RedirectResponse(f"{destino}#{fragmento}", status_code=302)
        resposta.delete_cookie(google_auth_service.cookie_nome(), path="/auth/google")
        return resposta

    try:
        if request.query_params.get("error"):
            raise GoogleAuthError("Login com Google cancelado ou negado.")

        usuario = await google_auth_service.finalizar_autorizacao(
            db,
            request.query_params.get("code"),
            request.query_params.get("state"),
            request.cookies.get(google_auth_service.cookie_nome()),
        )
    except GoogleAuthError as erro:
        return redirecionar(mensagem_erro=str(erro))

    resposta = redirecionar()
    _definir_cookies_sessao(resposta, usuario)
    return resposta


# ----------------------------------------------------------
# ROTA: GET /auth/me  ->  Usuário logado
# ----------------------------------------------------------
@router.get("/me", response_model=UserResponse)
async def me(current_user: User = Depends(get_current_user)):
    """
    FUNCIONALIDADE: Retorna os dados do usuário que está logado.

    Proteção: exige token Bearer ou cookie de sessão válido (senão -> 401).

    O que acontece por dentro:
      - A dependência get_current_user decodifica o token do header
        Authorization ou do cookie, confere a versão da sessão, busca o
        usuário no banco e o injeta na função.

    Respostas:
      200 → dados do usuário autenticado.
      401 → token ausente/inválido/expirado ou usuário inativo.
    """
    return current_user


# ----------------------------------------------------------
# ROTA: POST /auth/forgot-password  ->  Solicitar redefinição
# ----------------------------------------------------------
@router.post("/forgot-password", response_model=PasswordResetResponse)
async def forgot_password(
    request: Request, data: PasswordResetRequest, db: Session = Depends(get_db)
):
    """
    FUNCIONALIDADE: Gera um token para redefinir a senha de um usuário (1ª etapa).

    Body esperado (JSON):
        { "email": "lucas@teste.com" }

    O que acontece por dentro:
      1. Apaga da tabela os tokens que já venceram (faxina).
      2. Procura um usuário ATIVO com esse e-mail.
      3. Se encontrar, revoga os tokens anteriores dele e cria um novo,
         válido por PASSWORD_RESET_EXPIRE_MINUTES minutos (padrão: 120).
      4. Envia o link de redefinição por e-mail, com token de uso único.

    SEGURANÇA (anti-enumeração de contas):
      A resposta é SEMPRE 200 com a mesma mensagem, exista o e-mail ou não.
      Antes, esta rota devolvia 404 para e-mails desconhecidos, o que
      permitia a um atacante descobrir quais contas estão cadastradas
      comparando 200 x 404. O token nunca sai na resposta da API.

    Respostas:
      200 → { mensagem }, inclusive quando o e-mail não existe ou o envio falha.
      422 → e-mail mal formatado.
      429 → limite de tentativas atingido.
    """
    _limitar_tentativa(request, "forgot-password", data.email, 5, 900)

    return password_reset_token_service.create_reset_token(db, data.email)


# ----------------------------------------------------------
# ROTA: GET /auth/reset-password/validar  ->  Conferir o token
# ----------------------------------------------------------
# ATENÇÃO À ORDEM: esta rota é declarada ANTES de qualquer rota com
# caminho variável em "/reset-password/...", senão o FastAPI tentaria
# interpretar "validar" como parâmetro.
@router.get("/reset-password/validar", response_model=PasswordResetTokenStatus)
async def validar_token_reset(token: str, db: Session = Depends(get_db)):
    """
    FUNCIONALIDADE: Informa se o token de redefinição ainda é válido.

    Serve para a tela /redefinir-senha avisar o usuário assim que ela abre
    (link vencido, já utilizado, nunca existiu), em vez de só descobrir
    o problema depois de ele digitar a senha nova.

    Query esperado (? na URL):
        ?token=abc123

    O que acontece por dentro:
      - Busca o token na tabela password_reset_tokens.
      - Confere se ele existe e se ainda não venceu o prazo.
      - NÃO apaga nada e NÃO exige login.

    Respostas:
      200 → { valido: true }  ou  { valido: false, mensagem: "..." }.
             Nunca devolve erro, nem para token inválido.
    """
    return password_reset_token_service.obter_situacao_token(db, token)


# ----------------------------------------------------------
# ROTA: POST /auth/reset-password  ->  Efetivar redefinição
# ----------------------------------------------------------
@router.post("/reset-password", response_model=UserResponse)
async def reset_password(data: PasswordResetConfirm, db: Session = Depends(get_db)):
    """
    FUNCIONALIDADE: Troca a senha usando o token recebido (2ª etapa).

    Body esperado (JSON):
        {
          "token": "token-gerado-no-forgot-password",
          "nova_senha": "novaSenha123"
        }

    O que acontece por dentro:
      1. Valida a força da senha nova (mínimo de SENHA_MINIMO_CARACTERES).
      2. Busca o token na tabela password_reset_tokens.
      3. Valida se o token existe e ainda não expirou.
      4. Gera o hash da nova senha e salva no usuário.
      5. Apaga o token (uso único — ele não pode ser reutilizado).

    Respostas:
      200 → usuário atualizado (senha trocada).
      400 → token inválido, expirado ou já utilizado.
      422 → senha em branco ou curta demais.
    """
    user = password_reset_token_service.reset_password(db, data.token, data.nova_senha)
    return user