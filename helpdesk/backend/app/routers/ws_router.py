# ============================================
# ROUTER WEBSOCKET (tempo real do ADMIN e do chat)
# ============================================
# Endpoints websocket que alimentam o painel do administrador e o chat.
#
# FLUXO:
#   1. O frontend conecta em "/ws/tickets?token=<jwt>" ou "/ws/chat?token=<jwt>".
#   2. A Origem é conferida, o token é validado (query ou cookie de sessão)
#      e a versão da sessão precisa casar com a do usuário no banco.
#   3. "/ws/tickets" é exclusivo de ADMIN; "/ws/chat" aceita qualquer usuário
#      ativo (com grupo_id, exige participação no grupo).
#   4. Conexões recusadas são fechadas com o código 1008.
#
# DIFERENÇA PARA AS ROTAS REST:
#   As rotas REST usam token no header Authorization; websocket não tem
#   header fácil de ler no navegador, então o token viaja na query string
#   ou no cookie HttpOnly definido no login.

from fastapi import APIRouter, Query, WebSocket, WebSocketDisconnect

from app.config import settings
from app.database import SessionLocal
from app.dependencies import validar_token_access
from app.models.user import RoleEnum
from app.services import grupo_service
from app.websocket_manager import chat_manager, manager

router = APIRouter()


async def _origem_autorizada(websocket: WebSocket) -> bool:
    origem = websocket.headers.get("origin")

    if not origem:
        return True

    permitidas = {item.rstrip("/") for item in settings.ws_origins}

    if origem.rstrip("/") in permitidas:
        return True

    await websocket.close(code=1008)
    return False


def _token_da_conexao(websocket: WebSocket, token: str | None) -> str | None:
    return token or websocket.cookies.get(settings.SESSION_COOKIE_NAME)


@router.websocket("/ws/tickets")
async def ws_tickets(websocket: WebSocket, token: str | None = Query(default=None)):
    """
    Canal de tempo real dos chamados (painel ADMIN).

    Caminho de acesso:
        ws://127.0.0.1:8000/ws/tickets?token=<token JWT do administrador>

    Protocolo (mensagens):
      - Servidor -> Cliente: uma lista JSON com TODOS os chamados
        (mesmo formato de GET /tickets/detalhes). O servidor envia uma
        mensagem a cada alteração de chamado.
      - Cliente -> Servidor: nada. O cliente pode simplesmente manter a
        conexão aberta; o recebimento é por push.

    Códigos de fechamento:
      - 1008 (policy violation): Origem, token, sessão ou papel inválidos.
    """
    if not await _origem_autorizada(websocket):
        return

    # Sessão própria do websocket (as dependências de rota não funcionam
    # em conexões websocket, então abrimos e fechamos a sessão aqui).
    db = SessionLocal()

    try:
        # A validação manual confere assinatura, expiração, "sub", "ver",
        # usuário ativo e o tipo de token (refresh não serve como access).
        admin = validar_token_access(_token_da_conexao(websocket, token), db)

        # Só o ADMIN acompanha todos os chamados: a conexão é recusada
        # para técnicos e usuários comuns (eles têm suas próprias telas).
        if not admin or admin.role != RoleEnum.ADMIN:
            await websocket.close(code=1008)
            return

        # Registra a conexão e já envia o estado atual da fila.
        await manager.connect(websocket)
        await manager.enviar_para(websocket, db)

        # Mantém a conexão viva ouvindo o cliente. Nada chega na prática;
        # o loop existe para detectar o fechamento do navegador.
        while True:
            await websocket.receive_text()

    except WebSocketDisconnect:
        # Fez logout ou fechou a aba: remove o painel da lista de ativos.
        manager.disconnect(websocket)
    except Exception:  # noqa: BLE001 - qualquer falha só encerra esta conexão
        manager.disconnect(websocket)
    finally:
        db.close()


@router.websocket("/ws/chat")
async def ws_chat(
    websocket: WebSocket,
    token: str | None = Query(default=None),
    grupo_id: int | None = Query(default=None),
):
    if not await _origem_autorizada(websocket):
        return

    db = SessionLocal()

    try:
        usuario = validar_token_access(_token_da_conexao(websocket, token), db)

        if not usuario:
            await websocket.close(code=1008)
            return

        if grupo_id is not None and not grupo_service.usuario_e_participante(
            db, usuario, grupo_id
        ):
            await websocket.close(code=1008)
            return

        await chat_manager.connect(websocket, grupo_id, usuario.id)

        while True:
            await websocket.receive_text()

    except WebSocketDisconnect:
        chat_manager.disconnect(websocket, grupo_id)
    except Exception:  # noqa: BLE001 - qualquer falha só encerra esta conexão
        chat_manager.disconnect(websocket, grupo_id)
    finally:
        db.close()
