# Relatório de análise, pendências e preenchimento de ambiente

**Projeto:** HelpDesk The Robbins  
**Repositório:** `helpdesk/` (branch `feature/ia-prioridade-e-chat`)  
**Data:** 2026-11-20  
**Escopo:** análise completa de backend, frontend, configuração, documentação e deploy.

> Este relatório não reproduz valores secretos encontrados em arquivos `.env`. Quando uma variável está preenchida, ela aparece apenas como **preenchida**; quando está ausente ou vazia, aparece como **pendente**.

---

## 1. Resumo executivo

O sistema já possui a maior parte do produto implementada: chamados com prioridade híbrida (IA + regras), perfis `USUARIO`/`TECNICO`/`ADMIN`, convites, seed, painel administrativo em tempo real, assistente IA com fallback, recuperação de senha por e-mail, login Google com PKCE/state, chat interno com sala geral/grupos/contatos e WebSockets dedicados.

Ainda faltam, principalmente:

1. **Preencher credenciais reais de ambiente**: Google OAuth, SMTP e chave de IA.
2. **Rotacionar segredos**: `SECRET_KEY` ainda está com valor placeholder em `backend/.env:1`; `DATABASE_URL` em `backend/.env:4` contém credencial real de produção e já pode ter passado por histórico do Git.
3. **Corrigir falhas de segurança antes de produção**: técnico consegue alterar `role`/`status` de qualquer usuário; há IDOR na remoção de cópia de chamado; token de reset é impresso no log quando SMTP não está configurado; WebSockets não validam `Origin`.
4. **Corrigir configuração de deploy**: `backend/.env.example` continha `VITE_API_URL` no lugar errado e derrubava o backend com `extra_forbidden` — **já corrigido nesta entrega**; `backend/app/render.yaml:5-6` ainda está com caminho de `requirements.txt` errado e `--hostm` (typo de `--host`).
5. **Atualizar documentação**: `docs/CODIGO.md` e `docs/USO.md` estavam “pré-features novas” e foram atualizados nesta entrega; o PDF do pitch continua desatualizado quanto ao modelo de IA e não menciona OAuth/SMTP/conversas.
6. **Reforçar operação**: não há suíte automatizada de testes no repositório, rate limit da IA e conexões WebSocket são locais ao processo, e não há paginação real.

---

## 2. Estado atual do ambiente

### 2.1. Frontend — `.env` da raiz

Arquivo: `.env:1-5`

| Variável | Situação | Observação |
|---|---|---|
| `VITE_API_URL` | preenchida | `http://127.0.0.1:8000`. Precisa virar a URL pública da API no deploy. |

### 2.2. Backend — `backend/.env`

Arquivo: `backend/.env:1-19`

| Variável | Situação | Observação |
|---|---|---|
| `SECRET_KEY` | **preenchida com placeholder inseguro** | Trocar por `python -c "import secrets; print(secrets.token_urlsafe(32))"`. |
| `ALGORITHM` | preenchida | `HS256`. |
| `ACCESS_TOKEN_EXPIRE_MINUTES` | preenchida | `60`. |
| `DATABASE_URL` | preenchida | PostgreSQL/Neon com SSL. Não reproduzir o valor. Rotacionar se o segredo esteve em histórico remoto. |
| `AI_ENABLED` | preenchida | `True`. |
| `AI_API_KEY` | **vazia** | Sistema está em fallback por regras/base de conhecimento. |
| `AI_BASE_URL` | preenchida | Groq. |
| `AI_MODEL_PRIORIDADE` | preenchida | `openai/gpt-oss-20b`. |
| `AI_MODEL_CHAT` | preenchida | `openai/gpt-oss-20b`. |
| `AI_TIMEOUT_SECONDS` | preenchida | `12`. |
| `AI_MAX_TOKENS_*`, temperaturas e limites | preenchidos | Conferir tabela completa no item 6.4. |
| `FRONTEND_URL` | **ausente** | O padrão do código é `http://localhost:5173`. Obrigatório em produção para o link de reset. |
| `GOOGLE_*` | **ausentes** | Login Google desativado. |
| `SMTP_*` | **ausentes** | E-mail de recuperação cai no fallback de log. |
| `MASTER_KEY` / `ADMIN_EMAIL` | **ausentes** | Values padrão do código continuam ativos. |

---

## 3. Pendências críticas e de alto impacto

### 3.1. Backend

| ID | Severidade | Onde | Problema | Correção resumida |
|---|---|---|---|---|
| B01 | CRÍTICO | `backend/app/routers/user_router.py:36-37,161-178` | `TECNICO` pode alterar `role` e `status` de qualquer usuário, inclusive rebaixar `ADMIN`. | Reservar `role`/`status` exclusivamente para `ADMIN`. |
| B02 | CRÍTICO | `backend/app/config.py:14`, `backend/.env:1` | `SECRET_KEY` placeholder permite forjar JWT e cookie OAuth. | Gerar nova chave aleatória e reiniciar sessões. |
| B03 | CRÍTICO | `backend/.env.example` (corrigido), `backend/app/config.py:107-109` | `VITE_API_URL` no `.env` do backend quebrava a inicialização com `extra_forbidden`. | Linha removida do example; template `.env.example` criado na raiz para o frontend. |
| B04 | CRÍTICO | `backend/app/render.yaml:5-6` | Build de deploy quebrado: `requirements.txt` fora do caminho e `--hostm`. | Corrigir para `rootDir: backend`, `pip install -r requirements.txt`, `--host 0.0.0.0`. |
| B05 | ALTO | `backend/app/services/email_service.py:72-75` | Link de redefinição com token é impresso no log quando SMTP não está configurado. | Não logar token; falhar com `503` em produção. |
| B06 | ALTO | `backend/app/routers/ticket_copia_router.py:82-100`, `backend/app/services/ticket_copia_service.py:12-22,61-71` | IDOR: `DELETE /tickets/{id}/copias/{copia_id}` valida o ticket da URL, mas remove qualquer `copia_id`. | Filtrar a cópia por `ticket_id` **e** `copia_id`. |
| B07 | ALTO | `backend/app/config.py:45`, `backend/app/seed.py:191-236`, `backend/app/routers/auth_router.py:136-182` | `MASTER_KEY` padrão e seed ressincroniza a senha do admin a cada boot. | Remover/rotacionar chave mestre; criar admin só se não existir. |
| B08 | ALTO | `backend/app/main.py:258-270` | CORS fixo em código, com `allow_credentials=True`. | Ler origens de `CORS_ORIGINS` no ambiente. |
| B09 | ALTO | `backend/app/routers/ws_router.py:100-161`, `backend/app/websocket_manager.py:133-160` | WebSocket não valida `Origin`; participante removido de grupo continua recebendo broadcast até reconectar. | Validar Origem no handshake e revalidar membership antes de cada envio. |
| B10 | ALTO | `backend/app/routers/ai_router.py:28,42-58`, `backend/app/websocket_manager.py:30-35` | Rate limit e conexões em memória não funcionam com múltiplos workers. | Redis/pub-sub ou sticky sessions. |
| B11 | MÉDIO | `backend/app/schemas/user_schema.py:14-19,48-65` | `SENHA_MINIMO_CARACTERES` só é aplicado no reset, não no cadastro/edição. | Usar `Field(min_length=...)` nos schemas. |
| B12 | MÉDIO | `backend/app/schemas/ticket_schema.py:16-39` | `titulo`, `descricao` e `tipo_problema` sem restrição. | `Field(min_length/max_length)` e `Literal["duvida","defeito"]`. |
| B13 | MÉDIO | `backend/app/main.py:221-246` | `create_all()`, migrações e seed rodam no import do `main.py`. | Mover para `lifespan`/`startup`. |
| B14 | MÉDIO | `backend/app/seed.py:162-185,243-268` | Seed força `setor_id` de todos os técnicos para `Suporte de TI` a cada boot. | Só preencher quando `setor_id is None`. |
| B15 | MÉDIO | `backend/app/models/ticket_copia.py:14`, `backend/app/services/ticket_copia_service.py:31-58` | Cópias duplicadas e `user_id` inexistente não são validados. | `UniqueConstraint(ticket_id,user_id)` + validação com `409`. |
| B16 | MÉDIO | `backend/app/services/password_reset_token_service.py:144-167` | Token é commitado antes do envio do e-mail; se SMTP falha, token fica ativo. | Enviar dentro da transação ou invalidar em caso de falha. |
| B17 | BAIXO | `backend/app/seed.py:218,236` | Log imprime e-mail do admin. | Reduzir identificadores em produção. |

### 3.2. Frontend

| ID | Severidade | Onde | Problema | Correção resumida |
|---|---|---|---|---|
| F01 | ALTO | `frontend/src/pages/ChatFuncionarios.jsx:134-151`, `frontend/src/hooks/useChamadosTempoReal.js:47,78,88-101` | Reconexão fixa de 3 s sem backoff; token expirado gera tentativas infinitas. | Backoff exponencial, teto e tratamento do código `1008`. |
| F02 | ALTO | `frontend/src/services/api.ts:58-74`, `frontend/src/services/authStorage.ts:11-58` | Sessão em `localStorage` e redirect concorrente em 401. | Cookie HttpOnly no backend; guarda `redirecionando`. |
| F03 | ALTO | `frontend/src/services/api.ts:17-32`, `authService.ts:64-68`, `chatService.ts:50-60`, `erroApi.js:128-130` | URLsBase divergentes e mensagem fixa com `127.0.0.1`. | Centralizar `API_URL` derivado de `VITE_API_URL`. |
| F04 | MÉDIO | `frontend/src/hooks/useRequisicao.js:18-20,48,81`, `ChatFuncionarios.jsx:375-377,491-493` | `extrairErro()` é aplicado duas vezes e mascaram mensagens do backend. | Tornar `extrairErro` idempotente. |
| F05 | MÉDIO | `frontend/src/App.jsx:102-170` | Não existe rota `*`; URL inválida resulta em tela em branco. | Adicionar página/redo 404. |
| F06 | MÉDIO | `frontend/src/pages/SidebarLayout.jsx:284-290`, `frontend/src/components/ChatIA.jsx:65-73,100-156,165-169` | Chat IA remonta ao trocar ticket, status enganoso no catch, sem AbortController, `z-index` conflitante. | Manter instância, `setModoBasico(true)` no catch, abort e z-index maior. |
| F07 | MÉDIO | `frontend/src/pages/Home.jsx:12-16`, `MeusChamdadosUsuario.jsx:23-24,140-144`, `ChamadosTecnico.jsx:39-40,227-230` | Paginação/contadores são apenas visuais. | Paginação real no backend + endpoint agregado. |
| F08 | MÉDIO | `frontend/src/pages/Cadastro.jsx:11-13`, `frontend/src/services/authService.ts:112-118`, `frontend/src/pages/RedefinirSenha.jsx:24-45` | Comentários e mensagens desatualizados; `situacao.mensagem` ignorada. | Sincronizar textos e exibir mensagem de validade do token. |
| F09 | BAIXO | `index.html:15,32` | `lang="en"` e título `helpdesk`. | `pt-BR` e “HelpDesk The Robbins”. |
| F10 | BAIXO | `frontend/src/App.css:1-17` | Arquivo morto, não importado. | Remover. |
| F11 | BAIXO | `eslint.config.js:23-34`, `package.json:6-11,20-30` | Arquivos `.ts` não são lintados; não há `typecheck` nem testes. | Adicionar TypeScript/parser e scripts. |
| F12 | BAIXO | `frontend/src/components/Modal.jsx:22-43` | Sem focus trap, `aria-labelledby` e bloqueio de scroll. | Melhorar acessibilidade. |

---

## 4. Backend — detalhamento por área

### 4.1. Configuração

Arquivo base: `backend/app/config.py:11-113`.

Grupos existentes:

- JWT/autenticação: `SECRET_KEY`, `ALGORITHM`, `ACCESS_TOKEN_EXPIRE_MINUTES`.
- Banco: `DATABASE_URL`.
- Recuperação: `PASSWORD_RESET_EXPIRE_MINUTES`, `SENHA_MINIMO_CARACTERES`, `FRONTEND_URL`.
- Seed/admin: `MASTER_KEY`, `ADMIN_EMAIL`.
- Google: `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_REDIRECT_URI`, `GOOGLE_ALLOWED_DOMAIN`, `GOOGLE_OAUTH_COOKIE_SECURE`.
- SMTP: `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD`, `SMTP_FROM`, `SMTP_USE_TLS`, `SMTP_USE_SSL`.
- IA: `AI_ENABLED`, `AI_API_KEY`, `AI_BASE_URL`, modelos, timeouts, limites.

Pendências:

- `Settings.Config` em `config.py:107-109` deve virar `SettingsConfigDict(env_file=".env")`.
- `extra_forbidden` do pydantic-settings exige que nenhuma chave `VITE_*` exista no `.env` do backend.
- `CORS_ORIGINS` ainda não existe; hoje as origens estão em `main.py:258-262`.

### 4.2. Startup, tabelas e migrações

`backend/app/main.py:221-246` executa:

1. `Base.metadata.create_all()`.
2. Migrações leves:
   - `users.setor_id`;
   - lotação/área de técnico em `users` e `convidados`;
   - `users.google_sub` + índice único;
   - colunas de auditoria da IA em `tickets`;
   - valor `ADMIN` no enum PostgreSQL.
3. Seed idempotente.

Tabelas atualmente previstas nos models:

`users`, `tickets`, `ticket_copias`, `servicos`, `unidades`, `setores`, `password_reset_tokens`, `convidados`, `mensagens_chat`, `contatos`, `grupos_conversa`, `grupo_participantes`, `grupo_mensagens`.

Como não há Alembic, **`create_all()` cria tabelas novas, mas não altera colunas de tabelas já existentes**. Toda coluna nova exige migração leve em `main.py`.

### 4.3. Autenticação e autorização

Implementado:

- JWT HS256 (`security.py:40-83`).
- `get_current_user` valida assinatura, expiração, `sub` e status ativo (`dependencies.py:21-68`).
- `require_roles` (`dependencies.py:71-97`).
- Google OAuth com PKCE S256, `state` e cookie assinado (`google_auth_service.py:84-245`).
- Recuperação por token com mensagem neutra (`auth_router.py:267-330`).

Pendências: B01, B02, B07, B09 e ausência de refresh token/revogação de sessão.

### 4.4. Endpoints

Rotas HTTP implementadas: 37 caminhos no OpenAPI. Rotas ausentes na documentação anterior:

- `GET /`, `GET /ping` (`main.py:293,306`).
- `POST /auth/master-key` (`auth_router.py:136`).
- `GET /auth/google/status`, `/auth/google/login`, `/auth/google/callback` (`auth_router.py:185,190,212`).
- `GET /auth/reset-password/validar` (`auth_router.py:302`).
- `GET/POST /chat/mensagens` (`chat_router.py:14,22`).
- `GET/POST /contatos`, `DELETE /contatos/{id}` (`contato_router.py:17,25,34`).
- `GET/POST /chat/grupos`, `GET /chat/grupos/{id}`, `POST /chat/grupos/{id}/participantes`, `DELETE /chat/grupos/{id}/participantes/me`, `GET/POST /chat/grupos/{id}/mensagens` (`grupo_router.py:21-88`).
- WebSockets: `/ws/tickets` (`ws_router.py:32`) e `/ws/chat` (`ws_router.py:100`).

Nenhum endpoint chamado pelo frontend está ausente no backend.

### 4.5. Chat, grupos e contatos

- Chat global: `chat_service.py:7`, `chat_router.py:14-33`, mensagens persistidas em `mensagens_chat`, limite de 100 no histórico.
- Grupos: `grupo_service.py`, `grupo_router.py`, tabelas `grupos_conversa`, `grupo_participantes`, `grupo_mensagens`.
- Contatos: `contato_service.py`, `contato_router.py`, unicidade por par `usuario_id`/`contato_id`.
- Broadcast por `geral` ou `grupo:<id>` em `websocket_manager.py:104-163`.

Pendências:

- Revalidar membership antes de enviar para grupo.
- Desconectar participantes ao sair do grupo.
- Confirmar se o chat global deve ser público a todos os autenticados ou filtrado por unidade/setor.
- Considerar DM 1:1, apelido de contato e renomeação de grupo como evolution de produto.

### 4.6. IA

Estado real em `backend/.env:7-19`:

- `AI_ENABLED=True`;
- `AI_API_KEY=` vazia → fallback ativo;
- modelo `openai/gpt-oss-20b`;
- timeout `12`;
- `AI_MAX_TOKENS_CHAT=600`;
- `AI_CHAT_MAX_POR_HORA=30`.

Documentação antiga citava Llama 3.1/3.3, timeout 8 e 800 tokens; foi corrigida nesta entrega.

Pendências: chave real, rate limit distribuído, rótulo do modelo no widget do frontend e sincronização do PDF.

---

## 5. Frontend — detalhamento por área

### 5.1. Rotas e navegação

`frontend/src/App.jsx:102-170` cobre login, cadastro, recuperação, callback Google, home, chamados, admin, serviços e conversas. Falta rota `*` (F05).

### 5.2. Autenticação

- `authStorage.ts`: token e usuário em `localStorage`.
- `api.ts`: injeta `Bearer`, trata 401.
- `GoogleCallback.jsx:17-45`: lê `#access_token`, salva sessão, chama `/auth/me` e redireciona por perfil.
- `EsqueceuSenha.jsx`: apenas e-mail, sem bloco Google, conforme solicitado.

Pendências: F02, F03 e exibição de `situacao.mensagem` em `RedefinirSenha.jsx`.

### 5.3. Conversas

`frontend/src/pages/ChatFuncionarios.jsx` foi reestilizado e possui:

- `SidebarLayout`;
- botão “Sair das conversas”;
- sala geral, grupos e contatos;
- criação de grupo por e-mails/contatos;
- adição/remoção de contato;
- sair do grupo;
- três áreas de scroll independentes: grupos (`365`), contatos (`456`) e mensagens (`618`), todas com `min-height: 0` e `overscroll-behavior: contain`;
- WebSocket com reconexão.

Pendências: F01 (backoff), F04 (erro mascarado), F06 parcial (contexto do Chat IA).

### 5.4. Chat IA

`frontend/src/components/ChatIA.jsx`:

- mensagens em memória;
- Enter envia, Shift+Enter quebra linha;
- fontes das respostas;
- contexto opcional de chamado via `ticket_id`;
- nunca usa `dangerouslySetInnerHTML`.

Importante: **ChatIA é volátil; Conversas é persistido**. Documentações anteriores diziam genericamente que “o histórico do chat não é persistido”; isso foi corrigido nos docs nesta entrega.

---

## 6. Como preencher cada integração

### 6.1. Segredo JWT — obrigatório

```bash
python -c "import secrets; print(secrets.token_urlsafe(32))"
```

Em `backend/.env`, substituir apenas o valor da linha 1:

```env
SECRET_KEY=<COLOCAR_AQUI_O_VALOR_GERADO>
```

Depois:

- reiniciar o backend;
- todos os tokens antigos serão invalidos;
- cookies OAuth antigos também deixam de ser válidos.

### 6.2. Google OAuth

#### No Google Cloud Console

1. Criar/selecionar projeto.
2. Configurar a tela de consentimento OAuth.
3. Criar credencial **ID do cliente OAuth → Aplicativo Web**.
4. Autorizar origem JavaScript:
   - dev: `http://localhost:5173` e `http://127.0.0.1:5173`;
   - produção: `https://<DOMINIO_DO_FRONTEND>`.
5. Autorizar URI de redirecionamento:
   - dev: `http://127.0.0.1:8000/auth/google/callback`;
   - produção: `https://<DOMINIO_DA_API>/auth/google/callback`.
6. Copiar Client ID e Client Secret.

#### No `backend/.env`

Adicionar:

```env
FRONTEND_URL=http://localhost:5173
GOOGLE_CLIENT_ID=<CLIENT_ID_DO_GOOGLE>
GOOGLE_CLIENT_SECRET=<CLIENT_SECRET_DO_GOOGLE>
GOOGLE_REDIRECT_URI=http://127.0.0.1:8000/auth/google/callback
GOOGLE_ALLOWED_DOMAIN=empresa.com
GOOGLE_OAUTH_COOKIE_SECURE=False
```

Em produção:

```env
FRONTEND_URL=https://<DOMINIO_DO_FRONTEND>
GOOGLE_REDIRECT_URI=https://<DOMINIO_DA_API>/auth/google/callback
GOOGLE_OAUTH_COOKIE_SECURE=True
```

- `GOOGLE_ALLOWED_DOMAIN` pode ficar vazio se qualquer conta Google puder entrar.
- `GOOGLE_OAUTH_COOKIE_SECURE` deve ser `True` sempre que a API estiver em HTTPS.

#### Validação

```bash
curl -sS http://127.0.0.1:8000/auth/google/status
```

Esperado com credenciais configuradas:

```json
{ "disponivel": true, "motivo": null }
```

Testar no navegador: botão Google em `Login.jsx` ou `Cadastro.jsx`, completar consentimento e confirmar retorno em `/auth/google/callback`.

### 6.3. SMTP / recuperação de senha

#### Obter credencial

Para Gmail:

1. Ativar verificação em duas etapas.
2. Gerar **Senha de app** em `myaccount.google.com/apppasswords`.
3. Usar essa senha de app, não a senha normal da conta.

#### No `backend/.env`

```env
FRONTEND_URL=http://localhost:5173
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=<EMAIL_REMETENTE>
SMTP_PASSWORD=<SENHA_DE_APP>
SMTP_FROM=<NOME_OU_EMAIL_REMETENTE>
SMTP_USE_TLS=True
SMTP_USE_SSL=False
```

Para provedores que usam SSL direto na 465:

```env
SMTP_PORT=465
SMTP_USE_TLS=False
SMTP_USE_SSL=True
```

#### Ajuste de código recomendado

Em `backend/app/services/email_service.py:72-75`, substituir o fallback de log:

```python
def enviar_redefinicao_senha(destinatario: str, link: str) -> None:
    if not configurado():
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Redefinição de senha indisponível no momento.",
        )
    ...
```

#### Validação

```bash
curl -sS -X POST http://127.0.0.1:8000/auth/forgot-password \
  -H 'Content-Type: application/json' \
  -d '{"email":"usuario@empresa.com"}'
```

Esperado: `200` com mensagem neutra e e-mail recebido. Em nenhum momento o token deve aparecer na resposta ou no log.

### 6.4. IA

```env
AI_ENABLED=True
AI_API_KEY=<CHAVE_REAL_DA_GROQ_OU_PROVEDOR>
AI_BASE_URL=https://api.groq.com/openai/v1
AI_MODEL_PRIORIDADE=openai/gpt-oss-20b
AI_MODEL_CHAT=openai/gpt-oss-20b
AI_TIMEOUT_SECONDS=12
AI_MAX_TOKENS_PRIORIDADE=200
AI_MAX_TOKENS_CHAT=600
AI_TEMPERATURE=0.1
AI_TEMPERATURE_CHAT=0.5
AI_CHAT_MAX_HISTORICO=10
AI_CHAT_MAX_CARACTERES=2000
AI_CHAT_MAX_POR_HORA=30
```

- Manter `AI_API_KEY=` vazia se quiser operar somente com fallback.
- Nunca usar `VITE_AI_API_KEY`: prefixo `VITE_*` expõe o valor ao navegador.
- O placeholder antigo de `AI_API_KEY` já foi removido de `backend/.env.example`; deixe a chave vazia no seu `.env` para operar em fallback.

Validação:

```bash
curl -sS -H "Authorization: Bearer $TOKEN" http://127.0.0.1:8000/ai/status
```

### 6.5. Banco e secrets

```env
DATABASE_URL=postgresql+psycopg2://usuario:senha@host:5432/helpdesk?sslmode=require
```

- Produção: PostgreSQL/Neon com SSL.
- Desenvolvimento: `sqlite:///./helpdesk.db`.
- Nunca versionar `.env`; confirmar com:

```bash
git check-ignore -v .env backend/.env
git ls-files | grep -E '(^|/)\.env$' || true
```

Se qualquer segredo real já entrou no Git, rotacioná-lo é obrigatório.

### 6.6. CORS

Adicionar em `backend/app/config.py`:

```python
CORS_ORIGINS: str = (
    "http://localhost:5173,http://127.0.0.1:5173"
)
```

Em `backend/.env`:

```env
CORS_ORIGINS=http://localhost:5173,http://127.0.0.1:5173,https://<DOMINIO_DO_FRONTEND>
```

Em `backend/app/main.py:258-262`:

```python
origins = [
    origem.strip()
    for origem in settings.CORS_ORIGINS.split(",")
    if origem.strip()
]
```

Nunca usar `allow_origins=["*"]` junto com `allow_credentials=True`.

### 6.7. Deploy Render

Arquivo atual quebrado: `backend/app/render.yaml:1-6`.

Mover/criar na raiz como `render.yaml`:

```yaml
services:
  - type: web
    name: Sistema_Helpdesk_API
    runtime: python
    rootDir: backend
    buildCommand: pip install -r requirements.txt
    startCommand: uvicorn app.main:app --host 0.0.0.0 --port $PORT
    healthCheckPath: /ping
    envVars:
      - key: SECRET_KEY
        sync: false
      - key: DATABASE_URL
        sync: false
      - key: FRONTEND_URL
        sync: false
      - key: GOOGLE_CLIENT_ID
        sync: false
      - key: GOOGLE_CLIENT_SECRET
        sync: false
      - key: GOOGLE_REDIRECT_URI
        sync: false
      - key: SMTP_HOST
        sync: false
      - key: SMTP_PORT
        sync: false
      - key: SMTP_USER
        sync: false
      - key: SMTP_PASSWORD
        sync: false
      - key: AI_API_KEY
        sync: false
```

No frontend (Netlify/Vercel), configurar `VITE_API_URL` com a URL pública da API e garantir proxy/upgrade para WebSocket.

### 6.8. Correções de código recomendadas

#### B01 — privilégios de usuário

`backend/app/routers/user_router.py:36-37,170-178`:

```python
CAMPOS_EXCLUSIVOS_DO_ADMIN = {"role", "status"}
PERFIS_QUE_EDITAM_USUARIOS = (RoleEnum.TECNICO, RoleEnum.ADMIN)

if (
    current_user.role != RoleEnum.ADMIN
    and (CAMPOS_EXCLUSIVOS_DO_ADMIN & user.model_dump(exclude_unset=True).keys())
):
    raise HTTPException(
        status_code=403,
        detail="Apenas administradores podem alterar role/status",
    )
```

#### B06 — IDOR em cópias

`backend/app/services/ticket_copia_service.py`:

```python
copia = db.query(TicketCopia).filter(
    TicketCopia.id == copia_id,
    TicketCopia.ticket_id == ticket_id,
).first()
if not copia:
    raise HTTPException(status_code=404, detail="Cópia não encontrada")
```

#### B11 — senha mínima

`backend/app/schemas/user_schema.py`:

```python
from pydantic import BaseModel, EmailStr, Field

class UserCreate(BaseModel):
    senha: str = Field(..., min_length=6)
```

Idealmente ler o valor de `settings.SENHA_MINIMO_CARACTERES`.

#### F04 — erro idempotente

`frontend/src/hooks/useRequisicao.js`:

```javascript
export function extrairErro(erro) {
  if (typeof erro === 'string') return erro;
  return erro?.response?.data?.detail || 'Não foi possível completar a operação.';
}
```

#### F05 — rota 404

`frontend/src/App.jsx`, antes de fechar `<Routes>`:

```jsx
<Route path="*" element={<Home />} />
```

Ou criar uma página `NaoEncontrado.jsx` dedicada.

#### F01 — backoff de WebSocket

`frontend/src/pages/ChatFuncionarios.jsx`:

```javascript
socket.onclose = (evento) => {
  setConectado(false);
  if (evento.code === 1008) return;
  const espera = Math.min(30000, 1000 * 2 ** tentativas++);
  timer = window.setTimeout(conectar, espera);
};
```

Aplicar o mesmo padrão em `useChamadosTempoReal.js`.

---

## 7. Checklist final por área

### Backend

- [ ] `SECRET_KEY` rotacionada.
- [ ] `DATABASE_URL` de produção com SSL e segredo rotacionado se necessário.
- [ ] `GOOGLE_*` preenchidos e `/auth/google/status` com `disponivel: true`.
- [ ] `SMTP_*` e `FRONTEND_URL` preenchidos; nenhum token em log.
- [ ] `AI_API_KEY` preenchida ou fallback explicitamente aceito.
- [ ] B01, B06, B08, B09 corrigidos.
- [x] `backend/.env.example` sem `VITE_API_URL` e sem placeholder de IA ativo.
- [x] `.env.example` criado na raiz para o frontend.
- [ ] `render.yaml` na raiz com `--host` e `--hostm` removido.
- [ ] Seed não ressincroniza senha do admin.
- [ ] Migrações leves validadas em PostgreSQL existente.

### Frontend

- [ ] `VITE_API_URL` apontando para a API correta.
- [ ] Login por senha, Google e recuperação testados.
- [ ] Chat IA e Conversas testados com IA ligada e desligada.
- [ ] Sala geral, grupos, contatos e scrolls independentes validados.
- [ ] Backoff de WebSocket e tratamento de `1008`.
- [ ] Rota 404 adicionada.
- [ ] `index.html` com `lang="pt-BR"` e título correto.
- [ ] `npm run lint` e `npm run build` passando.

### Documentação

- [x] `docs/CODIGO.md` atualizado.
- [x] `docs/USO.md` atualizado.
- [x] `docs/RELATORIO_PENDENCIAS.md` criado.
- [ ] `README.md` sincronizado com o novo relatório (opcional, mas recomendado).
- [ ] PDF do pitch regenerado com modelo `gpt-oss-20b`, status `ABERTO` e novas features.

---

## 8. Comandos de validação

### Backend

```bash
cd backend
source venv/bin/activate
python -m pip check
PYTHONDONTWRITEBYTECODE=1 python -m compileall -q app
uvicorn app.main:app --reload
```

```bash
curl -sS http://127.0.0.1:8000/ping
curl -sS http://127.0.0.1:8000/auth/google/status
curl -sS -H "Authorization: Bearer $TOKEN" http://127.0.0.1:8000/auth/me
curl -sS -H "Authorization: Bearer $TOKEN" http://127.0.0.1:8000/ai/status
curl -sS -H "Authorization: Bearer $TOKEN" http://127.0.0.1:8000/chat/mensagens
curl -sS -H "Authorization: Bearer $TOKEN" http://127.0.0.1:8000/chat/grupos
curl -sS -H "Authorization: Bearer $TOKEN" http://127.0.0.1:8000/contatos
```

### Frontend

```bash
npm ci
npm run lint
npm run build
npm run preview
```

### WebSocket

```bash
npx wscat -c "ws://127.0.0.1:8000/ws/tickets?token=$TOKEN"
npx wscat -c "ws://127.0.0.1:8000/ws/chat?token=$TOKEN"
npx wscat -c "ws://127.0.0.1:8000/ws/chat?token=$TOKEN&grupo_id=1"
```

### Testes manuais obrigatórios

1. Técnico tenta alterar `role` de ADMIN → deve receber `403`.
2. `POST /auth/forgot-password` sem SMTP → nenhum token em log e resposta neutra.
3. Login Google com redirect URI exato e cookie `Secure` em HTTPS.
4. Criar contato, grupo, enviar mensagem e sair do grupo; WebSocket deve parar de entregar mensagens do grupo.
5. Abrir chamado crítico e simples com IA ligada/desligada.
6. Acessar URL inexistente no frontend → 404 amigável.
7. Reiniciar backend duas vezes contra o mesmo banco e confirmar que o seed não duplica nem ressuscita senha.

---

## 9. Ordem recomendada de execução

1. **Segredos e deploy**: `SECRET_KEY`, `DATABASE_URL`, Render, CORS.
2. **Segurança**: B01, B06, B09, fallback de e-mail.
3. **Credenciais de produto**: Google, SMTP, IA, `FRONTEND_URL`.
4. **Frontend**: backoff, erro idempotente, 404, i18n do HTML.
5. **Operação**: testes automatizados, paginação, Redis para rate limit/WebSocket.
6. **Documentação final**: README e PDF.

---

## 10. Limitações deste relatório

- Nenhuma credencial secreta foi copiada para este arquivo.
- O PDF `docs/pitch-helpdesk.pdf` foi analisado por OCR; a acentuação pode estar imperfeita, mas os pontos principais foram identificados.
- Não foram executados testes destrutivos contra o banco de produção.
- As correções listadas são recomendações; a implementação integral das pendências de código ainda deve ser feita em issues separadas, com testes.
