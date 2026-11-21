# Relatório de análise, correções e pendências externas

**Projeto:** HelpDesk The Robbins  
**Repositório:** `helpdesk/` (branch `feature/ia-prioridade-e-chat`)  
**Data:** 2026-11-20  
**Escopo:** backend, frontend, configuração, deploy, documentação e validações.

> Este relatório não reproduz valores secretos. Quando uma variável está preenchida, ela aparece apenas como **preenchida**; quando está ausente ou vazia, aparece como **pendente**.

---

## 1. Resumo executivo

Todas as pendências de código levantadas na análise anterior foram implementadas:

- **Backend:** B01 a B17.
- **Frontend:** F01 a F12.
- **Configuração/documentação:** templates de ambiente, blueprint de deploy, guia técnico, guia de uso e este relatório.
- **Qualidade:** lint, tipagem, build, testes automatizados do frontend e testes de integração isolados do backend.

Ainda existem pendências que dependem de acesso externo ou decisão operacional: credenciais reais de Google/SMTP/IA, rotação completa de segredos que passaram pelo histórico do Git, validação em PostgreSQL/Redis/render e regeneração opcional do PDF do pitch.

---

## 2. Estado atual do ambiente

### 2.1. Frontend — `.env` da raiz

| Variável | Situação | Observação |
|---|---|---|
| `VITE_API_URL` | preenchida localmente | Em produção, apontar para a URL pública da API. |

### 2.2. Backend — `backend/.env`

| Variável/grupo | Situação | Observação |
|---|---|---|
| `SECRET_KEY` | preenchida localmente | Valor placeholder foi substituído por chave aleatória no `.env` local. Se a chave antiga entrou no Git, a rotação histórica continua obrigatória. |
| `DATABASE_URL` | preenchida | PostgreSQL/Neon com SSL. Rotacionar credencial se esteve em histórico remoto. |
| `ADMIN_PASSWORD` | preenchida localmente | Usada pelo seed sem sobrescrever senha existente. |
| `MASTER_KEY` | vazia | Fluxo de chave mestre desativado por padrão. |
| `CORS_ORIGINS`, `WS_ALLOWED_ORIGINS` | preenchidas | Incluem origens locais e o domínio do frontend. |
| `SESSION_COOKIE_NAME`, `REFRESH_COOKIE_NAME`, `AUTH_COOKIE_SECURE`, `SESSION_COOKIE_SAMESITE`, `REFRESH_TOKEN_EXPIRE_MINUTES` | configuradas | Cookies HttpOnly usados pela sessão. |
| `REDIS_URL` | vazia | Rate limit usa fallback local em memória. |
| `AI_API_KEY` | vazia | Fallback local ativo. Preencher para IA generativa. |
| `GOOGLE_*` | vazias | Login Google desativado até configurar credenciais. |
| `SMTP_*` | vazias | Recuperação responde mensagem neutra sem criar token nem vazar falha. |
| `FRONTEND_URL` | preenchida localmente | Usada no link de reset e no retorno OAuth. |

---

## 3. Pendências de código — status final

### 3.1. Backend

| ID | Status | Correção implementada |
|---|---|---|
| B01 | resolvido | `user_router.py` reserva `role` e `status` para `ADMIN`, com `403` para técnico/usuário. |
| B02 | resolvido | Sessão em cookies HttpOnly, `/auth/refresh`, `/auth/logout`, `sessao_version` e revogação da versão antiga. Callback Google não expõe token na URL. |
| B03 | resolvido | `VITE_API_URL` movido para `.env.example` da raiz; `backend/.env.example` limpo; `extra="ignore"` aceita chaves locais não usadas. |
| B04 | resolvido | `render.yaml` criado na raiz com `rootDir: backend`, `pip install -r requirements.txt` e `--host 0.0.0.0`. Arquivo quebrado em `backend/app/render.yaml` removido. |
| B05 | resolvido | `email_service.py` falha internamente sem SMTP e nunca registra o token; a API mantém resposta neutra para não enumerar contas. |
| B06 | resolvido | Remoção de cópia filtra por `ticket_id` **e** `copia_id`; ticket/cópia fora de contexto retorna `404`. |
| B07 | resolvido | `MASTER_KEY` sem padrão útil; seed não ressincroniza senha do admin; admin criado com `ADMIN_PASSWORD`; logs sem credenciais. |
| B08 | resolvido | CORS lido de `CORS_ORIGINS` e `allow_credentials=True` apenas quando as origens não são `*`. |
| B09 | resolvido | WebSockets validam `Origin`, aceitam autenticação por cookie, revalidam permissão antes do broadcast e desconectam participantes ao sair do grupo. |
| B10 | resolvido | `rate_limit_service.py` usa Redis quando `REDIS_URL` está preenchido e faz fallback local em memória. IA usa esse serviço. |
| B11 | resolvido | Schemas de usuário usam `Field(min_length=settings.SENHA_MINIMO_CARACTERES)`. |
| B12 | resolvido | Schemas de ticket validam título, descrição e `Literal["duvida", "defeito"]`. |
| B13 | resolvido | Inicialização, migrações e seed movidos para `lifespan` do FastAPI. |
| B14 | resolvido | Seed só preenche `setor_id` quando ele é `None`. |
| B15 | resolvido | `UniqueConstraint(ticket_id, user_id)` + migração idempotente; duplicata retorna `409` e usuário inexistente retorna `404`. |
| B16 | resolvido | Token de reset via `flush` → envio → `commit`; falha de SMTP desfaz a transação. |
| B17 | resolvido | Logs do seed não expõem e-mail do administrador. |

Reforços adicionais fechados na mesma rodada:

- Técnico não pode alterar e-mail/senha de outro usuário nem editar uma conta
  `ADMIN`; esses campos ficam restritos ao próprio usuário ou a um administrador.
- Troca de senha (perfil ou reset) incrementa `sessao_version`, revogando tokens
  de acesso/refresh antigos.
- `/auth/login`, `/auth/register`, `/auth/master-key`, `/auth/refresh` e
  `/auth/forgot-password` usam o mesmo serviço de rate limit da IA.
- `frontend/src/services/api.ts` só marca o redirecionamento quando ele de fato
  acontece, evitando travar a flag após um `401` na tela inicial.

### 3.2. Frontend

| ID | Status | Correção implementada |
|---|---|---|
| F01 | resolvido | Backoff exponencial com teto de 30 s, parada em `1008`, limpeza de timers/sockets e WebSockets sem token na query. |
| F02 | resolvido | `api.ts` envia credenciais, refresh único com guarda de redirect, `authStorage` não guarda token. |
| F03 | resolvido | `services/config.ts` centraliza `API_URL` e `WS_BASE`. |
| F04 | resolvido | `extrairErro()` idempotente e uso consistente nos fluxos de erro. |
| F05 | resolvido | Página `NaoEncontrado.jsx` e rota `*` no roteador. |
| F06 | resolvido | `ChatIA` mantém instância ao trocar ticket, usa `AbortController`, marca modo básico no catch e corrige `z-index`. |
| F07 | resolvido | Paginação real com `pagina`, `por_pagina`, filtro `status` e `X-Total-Count`; endpoint `GET /tickets/resumo`; telas consomem os novos contratos. |
| F08 | resolvido | Mensagens de cadastro/reset/cookies sincronizadas e `situacao.mensagem` exibida. |
| F09 | resolvido | `index.html` com `lang="pt-BR"` e título `HelpDesk The Robbins`. |
| F10 | resolvido | `frontend/src/App.css` removido. |
| F11 | resolvido | ESLint para TS/TSX, `tsconfig.json`, scripts `typecheck` e `test`, Vitest + Testing Library, 11 testes passando. |
| F12 | resolvido | `Modal.jsx` com `role="dialog"`, `aria-modal`, `aria-labelledby`, focus trap, Escape, lock de scroll e restauração de foco. |

---

## 4. Mudanças de contrato e operação

### 4.1. Autenticação

- Login emite cookies HttpOnly `helpdesk_access` e `helpdesk_refresh`.
- `access_token` continua no corpo da resposta apenas para compatibilidade; o frontend não o persiste.
- `POST /auth/refresh` renova a sessão usando o cookie de refresh.
- `POST /auth/logout` incrementa `sessao_version` e remove os cookies.
- Um JWT antigo deixa de ser aceito após refresh/logout, mesmo antes de expirar.

### 4.2. Listagem de chamados

- `GET /tickets/` e `GET /tickets/detalhes` aceitam:
  - `pagina` ≥ 1;
  - `por_pagina` de 1 a 100;
  - `status` opcional (`ABERTO`, `EM_ANDAMENTO`, `CONCLUIDO`, `CANCELADO`).
- O total filtrado é devolvido no header `X-Total-Count`.
- `GET /tickets/resumo` devolve `total`, `abertos`, `em_andamento` e `concluidos` usando as mesmas regras de visibilidade.

### 4.3. WebSockets

- `/ws/tickets` continua exclusivo de `ADMIN`.
- `/ws/chat` valida participação quando `grupo_id` é informado.
- Origem inválida é recusada com `1008`; origem ausente é aceita para clientes locais/CLI.
- Autenticação pode vir do cookie de sessão; `?token=` permanece como compatibilidade.

### 4.4. Deploy

- Usar `render.yaml` na raiz.
- Definir `SECRET_KEY`, `DATABASE_URL`, `FRONTEND_URL`, `CORS_ORIGINS`, `WS_ALLOWED_ORIGINS`, cookies, `ADMIN_PASSWORD`, Google, SMTP, IA e `REDIS_URL` no painel da plataforma.
- `VITE_API_URL` fica no frontend (Netlify/Vercel), nunca no backend.
- Se frontend e API estiverem em sites diferentes, usar
  `SESSION_COOKIE_SAMESITE=none` e `AUTH_COOKIE_SECURE=True`; em dev, manter o
  mesmo host (`localhost`) com `SameSite=lax`.

---

## 5. Validações executadas

### Frontend

```bash
npm install
npm run lint
npm run typecheck
npm test
npm run build
git diff --check
```

Resultado: lint OK, tipagem OK, 6 arquivos/11 testes OK, build OK, `npm audit` com `0 vulnerabilidades`.

### Backend

```bash
./backend/venv/bin/python -m compileall -q backend/app
```

Resultado: OK.

Testes isolados em `/tmp/opencode`, com `PYTHONPATH` apontando para `backend/`:

```bash
./backend/venv/bin/python /tmp/opencode/_auth_ws_rate_tests.py
./backend/venv/bin/python /tmp/opencode/smoke.py
```

Resultado:

- `_auth_ws_rate_tests.py`: 8 testes OK — cookies, refresh/logout, callback Google sem token, WebSocket com cookie, rejeição de origem inválida, rate limit e broadcast após saída do grupo.
- `smoke.py`: fluxo completo OK — paginação, `X-Total-Count`, resumo, permissões de usuário, IDOR/duplicata de cópia, resposta neutra sem SMTP, `503` sem chave mestre, validação de schemas e seed idempotente.

---

## 6. Pendências externas / operacionais

Estas não são falhas de código e exigem acesso ao provedor ou ao ambiente de deploy:

- [ ] Preencher `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_REDIRECT_URI` e `GOOGLE_ALLOWED_DOMAIN`.
- [ ] Preencher `SMTP_USER`, `SMTP_PASSWORD`, `SMTP_FROM` e validar o recebimento do e-mail de reset.
- [ ] Preencher `AI_API_KEY` se quiser IA generativa; sem ela o sistema opera em fallback por regras/base de conhecimento.
- [ ] Rotacionar qualquer segredo real que já tenha entrado no histórico do Git, especialmente `DATABASE_URL`.
- [ ] Validar migrações leves em um PostgreSQL existente, não apenas SQLite.
- [ ] Configurar `REDIS_URL` em produção para compartilhar o rate limit; WebSockets ainda exigem sticky sessions ou pub/sub se houver múltiplos workers.
- [ ] Regenerar `docs/pitch-helpdesk.pdf` se o PDF precisar refletir `gpt-oss-20b`, OAuth, SMTP, conversas e cookies.
- [ ] Nenhum: `npm audit` terminou com `0 vulnerabilidades` após `npm audit fix`.

---

## 7. Checklist manual de aceite

1. Técnico tenta alterar `role`/`status` → `403`.
2. `POST /auth/forgot-password` sem SMTP → resposta neutra, nenhum token criado e nenhum token em log.
3. Login Google com redirect URI exato e cookie `Secure` em HTTPS.
4. Abrir chamado com IA ligada e desligada → prioridade e auditoria corretas.
5. Criar contato, grupo, enviar mensagem e sair do grupo → broadcast para de chegar ao participante removido.
6. Abrir URL inexistente → 404 amigável.
7. Reiniciar backend duas vezes no mesmo banco → seed não duplica nem ressuscita senha.
8. Paginar e filtrar chamados por status → contadores e `X-Total-Count` coerentes.
9. Fazer logout e reutilizar token antigo → `401`.

---

## 8. Limitações conhecidas

- O Chat IA permanece volátil; as Conversas internas são persistidas.
- A busca na base de conhecimento é por palavras/sinônimos, não por embeddings.
- Sem Redis, rate limit e conexões WebSocket são locais ao processo.
- Nenhuma credencial secreta foi copiada para este relatório.
- Não foram executados testes destrutivos contra o banco de produção.
