import logging
import secrets
import threading
import time
from collections import defaultdict, deque

from app.config import settings

logger = logging.getLogger(__name__)

try:
    import redis
except ImportError:
    redis = None

_SCRIPT = """
local chave = KEYS[1]
local agora = tonumber(ARGV[1])
local janela = tonumber(ARGV[2])
local limite = tonumber(ARGV[3])
local membro = ARGV[4]
redis.call('ZREMRANGEBYSCORE', chave, '-inf', agora - janela)
if redis.call('ZCARD', chave) < limite then
    redis.call('ZADD', chave, agora, membro)
    redis.call('PEXPIRE', chave, math.ceil(janela * 1000))
    return 1
end
return 0
"""

_cliente = None
_local: dict[str, deque[float]] = defaultdict(deque)
_lock = threading.Lock()


def _cliente_redis():
    global _cliente

    if not settings.REDIS_URL.strip() or redis is None:
        return None

    if _cliente is None:
        _cliente = redis.from_url(settings.REDIS_URL, decode_responses=True)
        logger.info("[rate_limit] Usando Redis distribuído para os limites de requisição.")
    return _cliente


if not settings.REDIS_URL.strip():
    logger.warning(
        "[rate_limit] REDIS_URL vazio: usando modo LOCAL em memória "
        "(limite não distribuído entre instâncias)."
    )
elif redis is None:
    logger.warning(
        "[rate_limit] Pacote redis não instalado: usando modo LOCAL em memória "
        "(limite não distribuído entre instâncias)."
    )


def _chave_redis(chave: str) -> str:
    return f"rate_limit:{chave}"


def verificar_e_registrar(chave: str, limite: int, janela_segundos: int) -> bool:
    cliente = _cliente_redis()

    if cliente is not None:
        try:
            agora = time.time()
            permitido = cliente.eval(
                _SCRIPT,
                1,
                _chave_redis(chave),
                agora,
                janela_segundos,
                limite,
                f"{agora}:{secrets.token_hex(8)}",
            )
            return bool(permitido)
        except Exception as erro:
            logger.warning(
                "[rate_limit] Falha no Redis (%s): usando modo LOCAL em memória para esta requisição.",
                type(erro).__name__,
            )

    agora = time.monotonic()

    with _lock:
        marcas = _local[chave]
        while marcas and agora - marcas[0] >= janela_segundos:
            marcas.popleft()

        if len(marcas) >= limite:
            return False

        marcas.append(agora)
        return True


def resetar(chave: str) -> None:
    cliente = _cliente_redis()

    if cliente is not None:
        try:
            cliente.delete(_chave_redis(chave))
        except Exception as erro:
            logger.warning(
                "[rate_limit] Falha ao limpar chave no Redis (%s): chave removida apenas do modo LOCAL.",
                type(erro).__name__,
            )

    with _lock:
        _local.pop(chave, None)
