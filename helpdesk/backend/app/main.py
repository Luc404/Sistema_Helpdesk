# ============================================
# PONTO DE ENTRADA DA APLICAÇÃO (FastAPI)
# ============================================
# Cria a instância do app, configura CORS, registra todos os routers e
# prepara o banco no lifespan (sem efeito no import do módulo).
#
# Ordem de execução no startup (importante):
#   1. valida a SECRET_KEY;
#   2. Base.metadata.create_all()  -> cria as tabelas que ainda não existem;
#   3. aplica as migrações leves (colunas/índices);
#   4. executa o seed              -> garante a unidade "Matriz" e os serviços.
#
# O seed vem depois das migrações: ele consulta e grava nas tabelas.
#
# Para rodar em desenvolvimento:
#     uvicorn app.main:app --reload
# Documentação interativa: http://127.0.0.1:8000/docs

from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from sqlalchemy import inspect, text

from app.config import settings, validar_secret_key
from app.database import engine, Base, SessionLocal


# Importa os models para que o SQLAlchemy conheça todas as tabelas
# antes de executar o create_all abaixo.
from app.models import (
    servico,
    subservico,
    unidade,
    setor,
    ticket_copia,
    user,
    ticket,
    password_reset_token,
    convidado,
    mensagem_chat,
    mensagem_ticket,
    contato,
    grupo_conversa,
    tecnico_servico,
)

# Importa os routers de cada grupo de endpoints.
from app.routers.user_router import router as user_router
from app.routers.auth_router import router as auth_router
from app.routers.servico_router import router as servico_router
from app.routers.subservico_router import router as subservico_router
from app.routers.unidade_router import router as unidade_router
from app.routers.setor_router import router as setor_router
from app.routers.ticket_router import router as ticket_router
from app.routers.ticket_fluxo_router import router as ticket_fluxo_router
from app.routers.ticket_copia_router import router as ticket_copia_router
from app.routers.convidado_router import router as convidado_router
from app.routers.ai_router import router as ai_router
from app.routers.chat_router import router as chat_router
from app.routers.contato_router import router as contato_router
from app.routers.grupo_router import router as grupo_router
from app.routers.ws_router import router as ws_router

# Módulo de dados iniciais (cria a unidade "Matriz" se ela não existir).
from app.seed import executar_seed


def garantir_coluna_setor(db_engine) -> None:
    """Adiciona users.setor_id quando o banco já existia sem essa coluna.

    O create_all cria tabelas novas (como "setores"), mas NÃO altera uma
    tabela que já existe. Como o projeto ainda não usa Alembic, esta
    migração leve cobre justamente o caso de um banco antigo em que a
    tabela "users" foi criada antes do campo "setor_id".

    É idempotente: se a coluna já existir (banco novo), não faz nada.
    """
    inspetor = inspect(db_engine)

    # A tabela "users" ainda não existe na primeira subida? Então o
    # create_all já vai criá-la com a coluna — não há o que migrar.
    if "users" not in inspetor.get_table_names():
        return

    colunas = {coluna["name"] for coluna in inspetor.get_columns("users")}

    if "setor_id" in colunas:
        return

    with db_engine.begin() as conexao:
        conexao.execute(
            text("ALTER TABLE users ADD COLUMN setor_id INTEGER REFERENCES setores(id)")
        )


def garantir_colunas_lotacao_tecnico(db_engine) -> None:
    """Adiciona unidade, setor e área de atuação aos convites e usuários.

    O `create_all` não altera tabelas existentes. Esta migração leve é
    idempotente e cobre bancos criados antes da lotação do técnico pelo ADMIN.
    """
    inspetor = inspect(db_engine)
    tabelas_existentes = set(inspetor.get_table_names())

    definicoes = {
        "users": {
            "area_atuacao": "VARCHAR(120)",
        },
        "convidados": {
            "unidade_id": "INTEGER REFERENCES unidades(id)",
            "setor_id": "INTEGER REFERENCES setores(id)",
            "area_atuacao": "VARCHAR(120)",
        },
    }

    with db_engine.begin() as conexao:
        for tabela, colunas_necessarias in definicoes.items():
            if tabela not in tabelas_existentes:
                continue

            colunas_atuais = {
                coluna["name"] for coluna in inspetor.get_columns(tabela)
            }

            for nome, tipo in colunas_necessarias.items():
                if nome in colunas_atuais:
                    continue
                conexao.execute(
                    text(f"ALTER TABLE {tabela} ADD COLUMN {nome} {tipo}")
                )


def garantir_coluna_sessao_version(db_engine) -> None:
    inspetor = inspect(db_engine)

    if "users" not in inspetor.get_table_names():
        return

    colunas = {coluna["name"] for coluna in inspetor.get_columns("users")}

    if "sessao_version" in colunas:
        return

    with db_engine.begin() as conexao:
        conexao.execute(
            text("ALTER TABLE users ADD COLUMN sessao_version INTEGER NOT NULL DEFAULT 0")
        )


def garantir_indice_unico_tecnico_servicos(db_engine) -> None:
    if "tecnico_servicos" not in inspect(db_engine).get_table_names():
        return
    with db_engine.begin() as conexao:
        duplicatas = conexao.execute(
            text(
                "SELECT 1 FROM tecnico_servicos "
                "GROUP BY user_id, servico_id HAVING COUNT(*) > 1 LIMIT 1"
            )
        ).first()
        if duplicatas:
            return
        indices = {
            i["name"]
            for i in inspect(db_engine).get_indexes("tecnico_servicos")
        }
        if "uq_tecnico_servicos_user_servico" not in indices:
            conexao.execute(
                text(
                    "CREATE UNIQUE INDEX IF NOT EXISTS uq_tecnico_servicos_user_servico "
                    "ON tecnico_servicos(user_id, servico_id)"
                )
            )


def garantir_indice_unico_ticket_copias(db_engine) -> None:
    if "ticket_copias" not in inspect(db_engine).get_table_names():
        return

    with db_engine.begin() as conexao:
        duplicatas = conexao.execute(
            text(
                "SELECT 1 FROM ticket_copias "
                "GROUP BY ticket_id, user_id HAVING COUNT(*) > 1 LIMIT 1"
            )
        ).first()

        if duplicatas:
            print(
                "[main] Índice único de ticket_copias ignorado: "
                "existem cópias duplicadas no banco."
            )
            return

        conexao.execute(
            text(
                "CREATE UNIQUE INDEX IF NOT EXISTS uq_ticket_copias_ticket_user "
                "ON ticket_copias (ticket_id, user_id)"
            )
        )


def garantir_colunas_prioridade_ia(db_engine) -> None:
    """Adiciona as colunas de auditoria da prioridade à tabela tickets.

    O create_all só cria tabelas novas; como o projeto ainda não usa
    Alembic, esta migração leve cobre bancos que já existiam antes da IA.
    É idempotente: no PostgreSQL usa IF NOT EXISTS e no SQLite confere as
    colunas pelo inspector (o SQLite não aceita IF NOT EXISTS em coluna).
    """
    inspetor = inspect(db_engine)

    if "tickets" not in inspetor.get_table_names():
        return

    colunas = {coluna["name"] for coluna in inspetor.get_columns("tickets")}

    if db_engine.dialect.name == "postgresql":
        definicoes = {
            "prioridade_ia": "BOOLEAN DEFAULT FALSE",
            "prioridade_confianca": "DOUBLE PRECISION",
            "prioridade_justificativa": "TEXT",
            "prioridade_origem": "VARCHAR(20)",
            "prioridade_classificada_em": "TIMESTAMPTZ",
        }

        with db_engine.begin() as conexao:
            for nome, tipo in definicoes.items():
                conexao.execute(
                    text(f"ALTER TABLE tickets ADD COLUMN IF NOT EXISTS {nome} {tipo}")
                )

        return

    definicoes_sqlite = {
        "prioridade_ia": "BOOLEAN DEFAULT 0",
        "prioridade_confianca": "REAL",
        "prioridade_justificativa": "TEXT",
        "prioridade_origem": "VARCHAR(20)",
        "prioridade_classificada_em": "DATETIME",
    }

    faltantes = {
        nome: tipo for nome, tipo in definicoes_sqlite.items() if nome not in colunas
    }

    if not faltantes:
        return

    with db_engine.begin() as conexao:
        for nome, tipo in faltantes.items():
            conexao.execute(text(f"ALTER TABLE tickets ADD COLUMN {nome} {tipo}"))


def garantir_colunas_nivel_chamados(db_engine) -> None:
    """Adiciona as colunas do nível N1/N2/N3 à tabela tickets.

    Mesmo padrão das demais migrações leves: idempotente, com IF NOT EXISTS
    no PostgreSQL e checagem pelo inspector no SQLite.
    """
    inspetor = inspect(db_engine)

    if "tickets" not in inspetor.get_table_names():
        return

    colunas = {coluna["name"] for coluna in inspetor.get_columns("tickets")}

    if db_engine.dialect.name == "postgresql":
        definicoes = {
            "nivel": "VARCHAR(2)",
            "nivel_confianca": "DOUBLE PRECISION",
            "nivel_justificativa": "TEXT",
            "nivel_origem": "VARCHAR(20)",
            "nivel_classificado_em": "TIMESTAMPTZ",
            "resolvido_pela_ia": "BOOLEAN DEFAULT FALSE",
        }

        with db_engine.begin() as conexao:
            for nome, tipo in definicoes.items():
                conexao.execute(
                    text(f"ALTER TABLE tickets ADD COLUMN IF NOT EXISTS {nome} {tipo}")
                )

        return

    definicoes_sqlite = {
        "nivel": "VARCHAR(2)",
        "nivel_confianca": "REAL",
        "nivel_justificativa": "TEXT",
        "nivel_origem": "VARCHAR(20)",
        "nivel_classificado_em": "DATETIME",
        "resolvido_pela_ia": "BOOLEAN DEFAULT 0",
    }

    faltantes = {
        nome: tipo for nome, tipo in definicoes_sqlite.items() if nome not in colunas
    }

    if not faltantes:
        return

    with db_engine.begin() as conexao:
        for nome, tipo in faltantes.items():
            conexao.execute(text(f"ALTER TABLE tickets ADD COLUMN {nome} {tipo}"))


def garantir_coluna_gerente_setor(db_engine) -> None:
    inspetor = inspect(db_engine)

    if "setores" not in inspetor.get_table_names():
        return

    colunas = {coluna["name"] for coluna in inspetor.get_columns("setores")}

    if "gerente_id" in colunas:
        return

    with db_engine.begin() as conexao:
        conexao.execute(
            text("ALTER TABLE setores ADD COLUMN gerente_id INTEGER REFERENCES users(id)")
        )


def garantir_coluna_setor_servicos(db_engine) -> None:
    inspetor = inspect(db_engine)

    if "servicos" not in inspetor.get_table_names():
        return

    colunas = {coluna["name"] for coluna in inspetor.get_columns("servicos")}

    if "setor_id" in colunas:
        return

    with db_engine.begin() as conexao:
        conexao.execute(
            text("ALTER TABLE servicos ADD COLUMN setor_id INTEGER REFERENCES setores(id)")
        )


def garantir_colunas_fluxo_chamados(db_engine) -> None:
    inspetor = inspect(db_engine)

    if "tickets" not in inspetor.get_table_names():
        return

    colunas = {coluna["name"] for coluna in inspetor.get_columns("tickets")}

    if db_engine.dialect.name == "postgresql":
        definicoes = {
            "resposta_ia": "TEXT",
            "resolucao_validada": "BOOLEAN DEFAULT FALSE",
            "resolucao_validada_em": "TIMESTAMPTZ",
            "validada_por_id": "INTEGER REFERENCES users(id)",
            "feedback_resolucao": "TEXT",
            "requer_aprovacao_hardware": "BOOLEAN DEFAULT FALSE",
            "aprovacao_hardware": "VARCHAR(20)",
            "aprovacao_hardware_justificativa": "TEXT",
            "aprovado_por_id": "INTEGER REFERENCES users(id)",
            "aprovado_em": "TIMESTAMPTZ",
        }

        with db_engine.begin() as conexao:
            for nome, tipo in definicoes.items():
                conexao.execute(
                    text(f"ALTER TABLE tickets ADD COLUMN IF NOT EXISTS {nome} {tipo}")
                )

        return

    definicoes_sqlite = {
        "resposta_ia": "TEXT",
        "resolucao_validada": "BOOLEAN DEFAULT 0",
        "resolucao_validada_em": "DATETIME",
        "validada_por_id": "INTEGER REFERENCES users(id)",
        "feedback_resolucao": "TEXT",
        "requer_aprovacao_hardware": "BOOLEAN DEFAULT 0",
        "aprovacao_hardware": "VARCHAR(20)",
        "aprovacao_hardware_justificativa": "TEXT",
        "aprovado_por_id": "INTEGER REFERENCES users(id)",
        "aprovado_em": "DATETIME",
    }

    faltantes = {
        nome: tipo for nome, tipo in definicoes_sqlite.items() if nome not in colunas
    }

    if not faltantes:
        return

    with db_engine.begin() as conexao:
        for nome, tipo in faltantes.items():
            conexao.execute(text(f"ALTER TABLE tickets ADD COLUMN {nome} {tipo}"))


def garantir_colunas_avaliacao_chamados(db_engine) -> None:
    """Adiciona as colunas de avaliação do atendimento à tabela tickets.

    Mesmo padrão das demais migrações leves: idempotente, com IF NOT EXISTS
    no PostgreSQL e checagem pelo inspector no SQLite.
    """
    inspetor = inspect(db_engine)

    if "tickets" not in inspetor.get_table_names():
        return

    colunas = {coluna["name"] for coluna in inspetor.get_columns("tickets")}

    if db_engine.dialect.name == "postgresql":
        definicoes = {
            "avaliacao_nota": "INTEGER",
            "avaliacao_comentario": "TEXT",
            "avaliacao_em": "TIMESTAMPTZ",
        }

        with db_engine.begin() as conexao:
            for nome, tipo in definicoes.items():
                conexao.execute(
                    text(f"ALTER TABLE tickets ADD COLUMN IF NOT EXISTS {nome} {tipo}")
                )

        return

    definicoes_sqlite = {
        "avaliacao_nota": "INTEGER",
        "avaliacao_comentario": "TEXT",
        "avaliacao_em": "DATETIME",
    }

    faltantes = {
        nome: tipo for nome, tipo in definicoes_sqlite.items() if nome not in colunas
    }

    if not faltantes:
        return

    with db_engine.begin() as conexao:
        for nome, tipo in faltantes.items():
            conexao.execute(text(f"ALTER TABLE tickets ADD COLUMN {nome} {tipo}"))




def garantir_coluna_subservico_tickets(db_engine) -> None:
    """Adiciona tickets.subservico_id quando o banco já existe sem ela."""
    inspetor = inspect(db_engine)
    if "tickets" not in inspetor.get_table_names():
        return

    colunas = {coluna["name"] for coluna in inspetor.get_columns("tickets")}
    if "subservico_id" in colunas:
        return

    if db_engine.dialect.name == "postgresql":
        ddl = (
            "ALTER TABLE tickets ADD COLUMN IF NOT EXISTS "
            "subservico_id INTEGER REFERENCES subservicos(id)"
        )
    else:
        ddl = "ALTER TABLE tickets ADD COLUMN subservico_id INTEGER REFERENCES subservicos(id)"

    with db_engine.begin() as conexao:
        conexao.execute(text(ddl))
def migrar_conclusoes_pendentes(db_engine) -> None:
    """Coloca chamados concluídos sem validação em "Aguardando validação".

    Antes desta versão, o técnico podia marcar um chamado como CONCLUIDO sem
    que o solicitante confirmasse. Agora CONCLUIDO só existe após a validação,
    então os registros antigos pendentes voltam para EM_ANDAMENTO.
    """
    inspetor = inspect(db_engine)

    if "tickets" not in inspetor.get_table_names():
        return

    if db_engine.dialect.name == "postgresql":
        condicao = "(resolucao_validada IS NULL OR resolucao_validada = FALSE)"
    else:
        condicao = "(resolucao_validada IS NULL OR resolucao_validada = 0)"

    with db_engine.begin() as conexao:
        conexao.execute(
            text(
                "UPDATE tickets SET status = 'EM_ANDAMENTO' "
                "WHERE status = 'CONCLUIDO' "
                f"AND {condicao}"
            )
        )


def garantir_role_admin(db_engine) -> None:
    """Adiciona o valor 'ADMIN' ao enum user_role do PostgreSQL.

    O projeto ainda não usa Alembic, e o create_all NÃO altera um enum que
    já existe. Num banco criado antes do perfil ADMIN, o tipo "user_role"
    só conhece USUARIO/TECNICO, o que faria o insert do usuário admin
    (app/seed.py) falhar.

    - PostgreSQL: ALTER TYPE ... ADD VALUE IF NOT EXISTS (idempotente).
    - SQLite: guarda enums como TEXT, então nada é necessário.
    """
    if db_engine.dialect.name != "postgresql":
        return

    try:
        with db_engine.begin() as conexao:
            conexao.execute(text("ALTER TYPE user_role ADD VALUE IF NOT EXISTS 'ADMIN'"))
    except Exception as erro:  # noqa: BLE001 - migração nunca deve derrubar a API
        print(f"[main] Falha ao adicionar o valor ADMIN ao enum user_role: {erro}")


@asynccontextmanager
async def lifespan(app: FastAPI):
    validar_secret_key()

    # Cria as tabelas no banco automaticamente (se ainda não existirem).
    # O create_all não altera tabelas já criadas: para mudanças de coluna
    # seria preciso um migration (Alembic), que o projeto ainda não usa.
    Base.metadata.create_all(bind=engine)

    garantir_coluna_setor(engine)
    garantir_colunas_lotacao_tecnico(engine)
    garantir_coluna_sessao_version(engine)
    garantir_indice_unico_tecnico_servicos(engine)
    garantir_indice_unico_ticket_copias(engine)
    garantir_colunas_prioridade_ia(engine)
    garantir_colunas_nivel_chamados(engine)
    garantir_coluna_gerente_setor(engine)
    garantir_coluna_setor_servicos(engine)
    garantir_colunas_fluxo_chamados(engine)
    garantir_colunas_avaliacao_chamados(engine)
    garantir_coluna_subservico_tickets(engine)
    migrar_conclusoes_pendentes(engine)
    garantir_role_admin(engine)

    # Popula os dados iniciais (unidade "Matriz", serviços padrão).
    # A função é idempotente, então pode rodar em toda inicialização.
    # Uma sessão própria é aberta aqui e fechada logo em seguida, porque
    # o seed acontece fora do ciclo de requisições do FastAPI.
    db_seed = SessionLocal()
    try:
        executar_seed(db_seed)
    finally:
        db_seed.close()

    yield


app = FastAPI(
    title="HelpDesk API",
    description="API para gerenciamento de chamados e suporte técnico",
    version="1.0.0",
    lifespan=lifespan,
)

origins = settings.cors_origins

app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,                     # Origens autorizadas
    allow_credentials="*" not in origins,      # "*" com credenciais é inválido
    allow_methods=["*"],                       # Permite todos os métodos HTTP
    allow_headers=["*"],                       # Permite todos os headers
)


@app.middleware("http")
async def verificar_master_key(request: Request, call_next):
    if (
        request.method == "POST"
        and request.url.path.rstrip("/") == "/auth/master-key"
        and not settings.MASTER_KEY.strip()
    ):
        return JSONResponse(
            status_code=503,
            content={"detail": "Login por chave mestre indisponível no momento."},
        )
    return await call_next(request)

# 5. Registra todos os routers na instância oficial do app.
app.include_router(user_router)
app.include_router(auth_router)
app.include_router(servico_router)
app.include_router(subservico_router)
app.include_router(unidade_router)
app.include_router(setor_router)
app.include_router(ticket_router)
app.include_router(ticket_fluxo_router)
app.include_router(ticket_copia_router)
app.include_router(convidado_router)
app.include_router(ai_router)
app.include_router(chat_router)
app.include_router(contato_router)
app.include_router(grupo_router)
# O websocket não tem prefixo: a rota "/ws/tickets" é declarada no próprio
# router (app/routers/ws_router.py).
app.include_router(ws_router)


# ----------------------------------------------------------
# ENDPOINT: GET /  ->  Verifica se a API está no ar
# ----------------------------------------------------------
@app.get("/")
def read_root():
    """Endpoint simples para verificar se a API está no ar.

    Respostas:
      200 → { "status": "API Helpdesk rodando perfeitamente!" }.
    """
    return {"status": "API Helpdesk rodando perfeitamente!"}


# ----------------------------------------------------------
# ENDPOINT: GET /ping  ->  Teste de comunicação com o frontend
# ----------------------------------------------------------
@app.get("/ping")
def ping():
    """Endpoint para testar comunicação com o Frontend.

    É mais leve que o GET / (não consulta o banco), então serve para
    checar rapidamente se a rede entre as duas partes está funcionando.

    Respostas:
      200 → { "mensagem": "pong" }.
    """
    return {"mensagem": "pong"}
