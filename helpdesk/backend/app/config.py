# ============================================
# CONFIGURAÇÃO DO SISTEMA
# ============================================
# Carrega as variáveis de ambiente (arquivo .env) usadas pela aplicação.
# Com o pydantic-settings, basta criar o arquivo .env com as chaves abaixo
# que elas são lidas automaticamente.

from pydantic_settings import BaseSettings, SettingsConfigDict


SECRET_KEY_PLACEHOLDERS = frozenset(
    {
        "helpdesk-chave-super-secreta-troque-em-producao",
        "troque-por-uma-chave-aleatoria",
        "chave-super-secreta",
        "sua-chave-secreta",
        "sua-chave-secreta-aqui",
        "change-me",
        "changeme",
        "secret",
        "mysecretkey",
        "your-secret-key",
    }
)


class Settings(BaseSettings):
    # Chave secreta usada para assinar os tokens JWT. Obrigatória via ambiente.
    SECRET_KEY: str

    # Algoritmo de assinatura do JWT (HS256 = HMAC + SHA256).
    ALGORITHM: str = "HS256"

    # Tempo de validade do token de acesso em minutos.
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60

    # URL de conexão com o banco (o .env sobrescreve este padrão).
    DATABASE_URL: str = "sqlite:///./helpdesk.db"

    # Tempo de validade, em MINUTOS, do token gerado no fluxo
    # "esqueci minha senha". Passou disso, o token é considerado expirado
    # e a redefinição é recusada (app/services/password_reset_token_service.py).
    PASSWORD_RESET_EXPIRE_MINUTES: int = 120

    # Tamanho mínimo da senha aceito pelo fluxo de redefinição.
    # O mesmo valor é aplicado no cadastro e na troca de senha feita
    # pelo perfil técnico, para que a regra não mude de tela para tela.
    SENHA_MINIMO_CARACTERES: int = 6

    # Endereço do frontend usado para montar o link completo de
    # redefinição que aparece no e-mail ("{FRONTEND_URL}/redefinir-senha").
    FRONTEND_URL: str = "http://localhost:5173"

    # CHAVE MESTRE (FLUXO TEMPORÁRIO)
    # Chave secreta usada pelo botão "Chave mestre" do login (POST
    # /auth/master-key). Vazia desativa o fluxo (o endpoint responde 503).
    MASTER_KEY: str = ""
    ADMIN_PASSWORD: str = ""

    # E-mail da conta de administrador fixa criada pelo seed (app/seed.py).
    ADMIN_EMAIL: str = "admin@helpdesk.com"

    CORS_ORIGINS: str = "http://localhost:5173,http://127.0.0.1:5173"
    SESSION_COOKIE_NAME: str = "helpdesk_access"
    REFRESH_COOKIE_NAME: str = "helpdesk_refresh"
    AUTH_COOKIE_SECURE: bool = False
    SESSION_COOKIE_SAMESITE: str = "lax"
    REFRESH_TOKEN_EXPIRE_MINUTES: int = 60 * 24 * 7
    REDIS_URL: str = ""
    WS_ALLOWED_ORIGINS: str = ""

    GOOGLE_CLIENT_ID: str = ""
    GOOGLE_CLIENT_SECRET: str = ""
    GOOGLE_REDIRECT_URI: str = "http://127.0.0.1:8000/auth/google/callback"
    GOOGLE_ALLOWED_DOMAIN: str = ""
    GOOGLE_OAUTH_COOKIE_SECURE: bool = False

    SMTP_HOST: str = "smtp.gmail.com"
    SMTP_PORT: int = 587
    SMTP_USER: str = ""
    SMTP_PASSWORD: str = ""
    SMTP_FROM: str = ""
    SMTP_USE_TLS: bool = True
    SMTP_USE_SSL: bool = False

    # ============================================
    # INTELIGÊNCIA ARTIFICIAL (compatível com OpenAI)
    # ============================================
    # A IA é usada para classificar a prioridade dos chamados e responder
    # ao chatbot de dúvidas. A chave fica SOMENTE aqui no backend: nunca
    # use uma variável "VITE_*" para ela, pois tudo com esse prefixo vai
    # para o navegador.
    #
    # Com AI_ENABLED=True e AI_API_KEY vazia, o sistema continua
    # funcionando em modo de fallback (regras para prioridade e busca
    # simples na base de conhecimento para o chat).
    AI_ENABLED: bool = True
    AI_API_KEY: str = ""

    # Endereço compatível com a API da OpenAI. Exemplos:
    #   Groq:     https://api.groq.com/openai/v1
    #   OpenAI:   https://api.openai.com/v1
    #   Ollama:   http://127.0.0.1:11434/v1
    #   Gemini:   https://generativelanguage.googleapis.com/v1beta/openai/
    AI_BASE_URL: str = "https://api.groq.com/openai/v1"

    # Modelos do plano gratuito da Groq (OpenAI-compatible). O mesmo modelo
    # serve para classificar e conversar; troque se o provedor mudar.
    AI_MODEL_PRIORIDADE: str = "openai/gpt-oss-20b"
    AI_MODEL_CHAT: str = "openai/gpt-oss-20b"

    # Tempo máximo de espera pela resposta do provedor. Mantenha abaixo do
    # timeout do axios na abertura do chamado para o fallback agir antes.
    AI_TIMEOUT_SECONDS: float = 12.0

    # Limites de geração para controlar custo e latência.
    AI_MAX_TOKENS_PRIORIDADE: int = 200
    AI_MAX_TOKENS_CHAT: int = 600
    AI_TEMPERATURE: float = 0.1          # classificação: resposta estável
    AI_TEMPERATURE_CHAT: float = 0.5     # conversa: tom mais natural

    # Limites do chat.
    AI_CHAT_MAX_HISTORICO: int = 10          # últimas N mensagens enviadas ao modelo
    AI_CHAT_MAX_CARACTERES: int = 2000       # tamanho máximo de uma pergunta
    AI_CHAT_MAX_POR_HORA: int = 30           # limite simples por usuário

    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    @property
    def cors_origins(self) -> list[str]:
        return [origem.strip() for origem in self.CORS_ORIGINS.split(",") if origem.strip()]

    @property
    def ws_origins(self) -> list[str]:
        origens = self.WS_ALLOWED_ORIGINS.strip() or self.CORS_ORIGINS
        return [origem.strip() for origem in origens.split(",") if origem.strip()]


# Instância única de configuração, importada em toda a aplicação.
settings = Settings()


def validar_secret_key() -> None:
    valor = settings.SECRET_KEY.strip()
    if not valor or valor.casefold() in SECRET_KEY_PLACEHOLDERS:
        raise RuntimeError(
            "SECRET_KEY não configurada: defina um valor aleatório e secreto no ambiente."
        )
