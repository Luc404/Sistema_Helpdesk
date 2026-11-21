# Guia de instalação e uso

Este guia explica como preparar o ambiente, configurar banco, IA, Google OAuth
e SMTP, rodar o HelpDesk The Robbins e usar as funcionalidades no dia a dia.

O relatório completo de pendências e preenchimento de credenciais está em
`docs/RELATORIO_PENDENCIAS.md`.

## 1. Pré-requisitos

- Python 3.12 ou superior.
- Node.js 20 ou superior e npm.
- PostgreSQL (recomendado) ou SQLite para desenvolvimento.
- Uma chave de um provedor de IA compatível com a API da OpenAI (opcional).
- Credencial OAuth de um projeto no Google Cloud, se quiser login com Google.
- Conta de e-mail com senha de app ou credencial SMTP, se quiser enviar links
  de redefinição por e-mail.

Sem chave de IA o sistema funciona em modo de fallback:

- prioridade classificada por regras;
- chat respondendo com busca na base de conhecimento local.

## 2. Instalação do backend

```bash
cd backend
python -m venv venv
source venv/bin/activate        # Windows: venv\Scripts\activate
pip install -r requirements.txt
```

Crie o arquivo de ambiente:

```bash
cp .env.example .env
```

Edite `backend/.env` com os valores do seu ambiente.

### Variáveis principais

```env
SECRET_KEY=troque-por-uma-chave-aleatoria
ALGORITHM=HS256
ACCESS_TOKEN_EXPIRE_MINUTES=60

# PostgreSQL (produção)
DATABASE_URL=postgresql+psycopg2://usuario:senha@host:5432/helpdesk?sslmode=require

# Ou SQLite local (desenvolvimento)
# DATABASE_URL=sqlite:///./helpdesk.db

PASSWORD_RESET_EXPIRE_MINUTES=120
SENHA_MINIMO_CARACTERES=6

# URL pública do frontend, usada no link de redefinição e no retorno OAuth
FRONTEND_URL=http://localhost:5173

# Seed/admin
ADMIN_EMAIL=admin@empresa.com
ADMIN_PASSWORD=<SENHA_ALEATORIA_DO_ADMIN>
MASTER_KEY=

# Rede e sessão
FRONTEND_URL=http://localhost:5173
CORS_ORIGINS=http://localhost:5173,http://127.0.0.1:5173
WS_ALLOWED_ORIGINS=http://localhost:5173,http://127.0.0.1:5173
SESSION_COOKIE_NAME=helpdesk_access
REFRESH_COOKIE_NAME=helpdesk_refresh
AUTH_COOKIE_SECURE=False
SESSION_COOKIE_SAMESITE=lax
REFRESH_TOKEN_EXPIRE_MINUTES=10080
REDIS_URL=

# Google OAuth (opcional)
GOOGLE_CLIENT_ID=
GOOGLE_CLIENT_SECRET=
GOOGLE_REDIRECT_URI=http://127.0.0.1:8000/auth/google/callback
GOOGLE_ALLOWED_DOMAIN=empresa.com
GOOGLE_OAUTH_COOKIE_SECURE=False

# SMTP para envio de e-mail de recuperação
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=
SMTP_PASSWORD=
SMTP_FROM=
SMTP_USE_TLS=True
SMTP_USE_SSL=False
```

> Atenção: `VITE_API_URL` pertence ao `.env` da raiz, usado pelo Vite. Ele foi
> removido do `backend/.env.example` porque o `pydantic-settings` rejeita chaves
> extras e a API deixa de subir.

Para desenvolvimento local, use `http://localhost:8000` no `VITE_API_URL` para
que frontend e API estejam no mesmo host e os cookies com `SameSite=lax` sejam
enviados. Se frontend e API estiverem em sites diferentes, configure
`SESSION_COOKIE_SAMESITE=none` e `AUTH_COOKIE_SECURE=True`, sempre em HTTPS.

Para gerar uma `SECRET_KEY` segura:

```bash
python -c "import secrets; print(secrets.token_urlsafe(32))"
```

## 3. Configuração de IA, Google e e-mail

As variáveis de IA ficam em `backend/.env`.

```env
AI_ENABLED=True
AI_API_KEY=sua-chave
AI_BASE_URL=https://api.groq.com/openai/v1
AI_MODEL_PRIORIDADE=openai/gpt-oss-20b
AI_MODEL_CHAT=openai/gpt-oss-20b
AI_TIMEOUT_SECONDS=12
AI_MAX_TOKENS_PRIORIDADE=200
AI_MAX_TOKENS_CHAT=600
AI_TEMPERATURE=0.1
AI_CHAT_MAX_HISTORICO=10
AI_CHAT_MAX_CARACTERES=2000
AI_CHAT_MAX_POR_HORA=30
```

### Provedores compatíveis

O projeto usa o SDK `openai`, então qualquer endpoint compatível funciona.
Exemplos de `AI_BASE_URL`:

| Provedor | Exemplo de `AI_BASE_URL` |
|---|---|
| Groq | `https://api.groq.com/openai/v1` |
| OpenAI | `https://api.openai.com/v1` |
| Ollama local | `http://127.0.0.1:11434/v1` |
| Gemini (compatibilidade OpenAI) | `https://generativelanguage.googleapis.com/v1beta/openai/` |

Ajuste também o nome dos modelos conforme o provedor escolhido. A chave é
obtida no painel do próprio provedor.

Deixe `AI_API_KEY=` vazia para operar em modo de fallback. O placeholder antigo
foi removido do `.env.example`; se ele ainda existir no seu arquivo, apague-o
para não ativar chamadas reais por engano.

### Ollama local

1. Instale e inicie o Ollama.
2. Baixe um modelo, por exemplo:
   ```bash
   ollama pull llama3.1
   ```
3. Configure:
   ```env
   AI_BASE_URL=http://127.0.0.1:11434/v1
   AI_API_KEY=ollama
   AI_MODEL_PRIORIDADE=llama3.1
   AI_MODEL_CHAT=llama3.1
   ```

### Como saber se a IA está ativa

Com o backend rodando, faça login e acesse `GET /ai/status` no Swagger. O campo
`ia_configurada` indica se há chave e IA habilitada. No chat, o selo
“modo básico” aparece quando a IA generativa não está configurada.

### 3.1. Configurando o login com Google

1. No Google Cloud Console, crie/selecione um projeto.
2. Configure a tela de consentimento OAuth.
3. Crie uma credencial **ID do cliente OAuth → Aplicativo Web**.
4. Autorize as origens:
   - `http://localhost:5173`;
   - `http://127.0.0.1:5173`;
   - a URL pública do frontend em produção.
5. Autorize os URIs de redirecionamento:
   - `http://127.0.0.1:8000/auth/google/callback` no desenvolvimento;
   - `https://<DOMINIO_DA_API>/auth/google/callback` em produção.
6. Preencha no `backend/.env`:

```env
FRONTEND_URL=http://localhost:5173
GOOGLE_CLIENT_ID=<CLIENT_ID>
GOOGLE_CLIENT_SECRET=<CLIENT_SECRET>
GOOGLE_REDIRECT_URI=http://127.0.0.1:8000/auth/google/callback
GOOGLE_ALLOWED_DOMAIN=empresa.com
GOOGLE_OAUTH_COOKIE_SECURE=False
```

Em HTTPS, use `GOOGLE_OAUTH_COOKIE_SECURE=True` e a URL pública de
`GOOGLE_REDIRECT_URI`. `GOOGLE_ALLOWED_DOMAIN` pode ficar vazio para aceitar
qualquer conta Google.

Validação:

```bash
curl -sS http://127.0.0.1:8000/auth/google/status
```

O campo `disponivel` deve ser `true`. O fluxo usa `state` e PKCE S256.

### 3.2. Configurando o e-mail de recuperação

Para Gmail, ative a verificação em duas etapas e gere uma **senha de app**.
Use essa senha de app, nunca a senha normal da conta.

```env
FRONTEND_URL=http://localhost:5173
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=<EMAIL_REMETENTE>
SMTP_PASSWORD=<SENHA_DE_APP>
SMTP_FROM=<REMETENTE>
SMTP_USE_TLS=True
SMTP_USE_SSL=False
```

Para provedores com SSL na porta 465, use `SMTP_PORT=465`,
`SMTP_USE_TLS=False` e `SMTP_USE_SSL=True`.

Sem SMTP configurado, `POST /auth/forgot-password` responde a mesma mensagem
neutra de sempre, sem criar token. A falha só aparece em log interno, sem
revelar se o e-mail está cadastrado.

## 4. Instalação do frontend

Na raiz do projeto:

```bash
npm install
```

Existe um template versionado `.env.example` na raiz. Copie-o se necessário:

```bash
cp .env.example .env
```

Ajuste o `.env` da raiz:

```env
VITE_API_URL=http://localhost:8000
```

Importante: o frontend lê o `.env` da raiz. O `backend/.env` é usado apenas pelo
FastAPI. Depois de alterar `VITE_API_URL`, reinicie `npm run dev` ou gere o
build novamente.

## 5. Executando o sistema

### Backend

```bash
cd backend
source venv/bin/activate
uvicorn app.main:app --reload
```

- API: `http://127.0.0.1:8000`
- Swagger: `http://127.0.0.1:8000/docs`

Na primeira subida, o sistema cria as tabelas que faltam, executa as migrações
leves e popula os dados iniciais.

### Frontend

Em outro terminal, na raiz:

```bash
npm run dev
```

- Interface: `http://localhost:5173`

## 6. Primeiro acesso

O seed cria o administrador na primeira inicialização:

- E-mail: valor de `ADMIN_EMAIL`.
- Senha: valor de `ADMIN_PASSWORD` no `backend/.env`.
- O seed não altera a senha em inicializações seguintes.

O botão “Chave mestre” fica desativado quando `MASTER_KEY` está vazia; nesse
caso a API responde `503`. Use login por senha ou Google.

Se `GOOGLE_*` estiver configurado, o botão “Entrar com Google” aparece no login
e no cadastro. A tela “Esqueceu a senha” envia somente e-mail e não mostra o
botão do Google.

Em produção, defina `ADMIN_PASSWORD` e `SECRET_KEY` com valores aleatórios e
mantenha `MASTER_KEY=` vazia.

## 7. Perfis e o que cada um faz

### Usuário

- Abre chamados.
- Acompanha os chamados que abriu e aqueles em que foi incluído em cópia.
- Conversa com o assistente virtual.

### Técnico

- Vê todos os chamados.
- Atualiza o status.
- Gerencia o catálogo de serviços.
- Não altera a prioridade definida pela IA.

### Administrador

- Acompanha os chamados em tempo real no painel.
- Gerencia unidades, setores e usuários.
- Pode usar o painel WebSocket.
- Cria convites definindo unidade, setor e área de atuação do técnico.

Todos os perfis autenticados podem usar **Conversas**: sala geral, grupos,
contatos e mensagens persistidas. O botão “Sair das conversas” retorna para a
tela inicial do perfil.

## 8. Abrindo um chamado

1. Entre com seu usuário.
2. No menu lateral, clique em “Novo chamado”.
3. Preencha:
   - título;
   - serviço;
   - unidade;
   - tipo de problema (dúvida ou defeito);
   - descrição;
   - usuários em cópia, se necessário.
4. Clique em “Enviar”.

Não existe campo de prioridade. Após o envio, o backend classifica o chamado e
grava:

- prioridade (`BAIXA`, `MEDIA` ou `ALTA`);
- se foi a IA que definiu;
- confiança da classificação;
- justificativa;
- origem (`IA`, `HIBRIDA` ou `REGRA`).

Se a IA estiver indisponível, o chamado é criado normalmente com a prioridade
de fallback. A abertura nunca falha por causa da IA.

### Como a prioridade é decidida

A IA considera título, descrição, tipo de problema, serviço e unidade:

- **ALTA:** parada crítica, vários usuários, segurança/perda de dados, atividade
  crítica bloqueada sem contorno.
- **MÉDIA:** um usuário ou poucos afetados, prejuízo relevante, contorno
  temporário, dúvida que bloqueia tarefa.
- **BAIXA:** dúvida simples, informação, treinamento, melhoria, sem bloqueio.

A classificação é híbrida: a IA interpreta o chamado, mas regras locais
funcionam como proteção. Se houver sinal explícito de segurança, perda de dados
ou indisponibilidade ampla, a prioridade não será rebaixada pela IA. Por isso,
um chamado pode aparecer com origem `HIBRIDA`.

## 9. Acompanhando chamados

- Usuário: menu “Meus chamados”.
- Técnico: menu “Chamados Técnico”.
- Administrador: menu “Painel”.

Clique em uma linha para abrir os detalhes. Nos detalhes aparecem a prioridade,
a justificativa da IA e a confiança da classificação.

A fila do técnico é ordenada com prioridade ALTA primeiro e, dentro de cada
prioridade, pelos chamados mais recentes.

## 10. Usando o chat de dúvidas

O chat pode ser aberto pelo botão flutuante no canto inferior direito de todas
as telas internas ou pela ilustração “Help Desk Support” na barra lateral.

1. Clique no botão flutuante ou na ilustração.
2. Digite a dúvida ou escolha uma sugestão.
3. Pressione Enter para enviar ou Shift+Enter para quebrar linha.

Para perguntar sobre um chamado específico, abra os detalhes dele e clique em
“Perguntar à IA sobre este chamado”. O chat abre com o contexto autorizado e
mostra o número do chamado no cabeçalho. Use o “X” ao lado do número para
remover esse contexto.

As respostas podem exibir as seções da base de conhecimento usadas como fonte.
O botão de seta no cabeçalho limpa a conversa atual.

O chat pode responder sobre:

- como abrir um chamado;
- significado dos status;
- como a prioridade é definida;
- unidades e setores;
- redefinição de senha;
- regras de segurança e privacidade.

Limitações:

- o chat não altera chamados, prioridades, status ou permissões;
- não acessa dados de outros usuários;
- não promete prazos nem substitui o atendimento técnico;
- o histórico fica apenas na tela e é perdido ao recarregar;
- há limite de mensagens por hora por usuário.

## 10.1. Conversas internas

Aba “Conversas” fica no menu lateral. A tela tem três áreas com scroll
independente: grupos, contatos e mensagens. Isso permite rolar a lista de
contatos ou de grupos sem arrastar o corpo da conversa, e vice-versa.

### Sala geral

- Clique em “Sala geral” para conversar com todos os usuários autenticados.
- As mensagens são persistidas no banco e carregadas ao entrar.

### Grupos

- Use “Criar novo grupo” para informar nome, descrição opcional e e-mails
  separados por vírgula.
- Também é possível marcar contatos da lista abaixo do formulário.
- Clique em um grupo na lateral para abrir a conversa.
- No cabeçalho é possível ver participantes, adicionar participante por e-mail
  e sair do grupo.
- Ao sair, a tela volta para a sala geral.

### Contatos

- Digite o e-mail de outro usuário e clique no ícone de adicionar.
- Cada contato pode ser selecionado para entrar em um novo grupo ou removido.
- Somente usuários já cadastrados podem ser adicionados como contato.
- Não é possível adicionar a si mesmo.

### WebSocket

A conversa usa `/ws/chat`. Para grupos, a conexão inclui `grupo_id` e o backend
valida participação. Indicador “ao vivo” significa que o WebSocket está
conectado; “reconectando” indica queda temporária.

Ao trocar de grupo, a tela reconecta ao canal correto e recarrega o histórico.
As mensagens daqui são diferentes do Chat IA: aqui há persistência no banco.

## 11. Recuperação de senha

1. Na tela de login, clique em “Esqueceu a senha?”.
2. Informe seu e-mail.
3. O backend gera um token e envia um link por e-mail via SMTP.
4. Abra o link recebido; ele leva a `/redefinir-senha?token=...`.
5. Cadastre uma nova senha com no mínimo `SENHA_MINIMO_CARACTERES`.

A resposta da API é neutra tanto para e-mail existente quanto inexistente, para
não revelar quais contas estão cadastradas. O token nunca é devolvido no corpo
da resposta.

O tempo de validade é configurado em `PASSWORD_RESET_EXPIRE_MINUTES` (padrão
120 minutos). O link usa `FRONTEND_URL`, portanto configure essa variável com a
URL pública do frontend em produção.

> Sem SMTP configurado, a solicitação mantém a resposta neutra e nenhum token é
> criado ou registrado em log. Configure SMTP e `FRONTEND_URL` para habilitar o
> envio.

## 12. Usando a API diretamente

### Login

```bash
curl -c cookies.txt -X POST http://127.0.0.1:8000/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"admin@empresa.com","senha":"SUA_SENHA"}'
```

O login define os cookies `helpdesk_access` e `helpdesk_refresh`. Use o mesmo
arquivo de cookies nas próximas chamadas. O campo `access_token` ainda volta no
corpo da resposta apenas para compatibilidade; o frontend não o guarda.

Se o token expirar:

```bash
curl -b cookies.txt -c cookies.txt -X POST http://127.0.0.1:8000/auth/refresh
```

Para encerrar a sessão:

```bash
curl -b cookies.txt -c cookies.txt -X POST http://127.0.0.1:8000/auth/logout
```

### Abrir chamado

```bash
curl -b cookies.txt -X POST http://127.0.0.1:8000/tickets/ \
  -H "Content-Type: application/json" \
  -d '{
    "titulo": "Servidor fora do ar",
    "descricao": "Todos os setores estão sem acesso ao sistema.",
    "servico_id": 1,
    "unidade_id": 1,
    "tipo_problema": "defeito",
    "copia_user_ids": []
  }'
```

Repare que `prioridade` não é enviada.

### Conversar com o assistente

```bash
curl -b cookies.txt -X POST http://127.0.0.1:8000/ai/chat \
  -H "Content-Type: application/json" \
  -d '{"mensagem":"Como abro um chamado?","historico":[]}'
```

Para incluir o contexto de um chamado autorizado:

```json
{
  "mensagem": "Qual o status do meu chamado?",
  "historico": [],
  "ticket_id": 12
}
```

### Conversas e integrações

```bash
curl -sS http://127.0.0.1:8000/auth/google/status

curl -sS -b cookies.txt \
  http://127.0.0.1:8000/chat/mensagens

curl -sS -b cookies.txt \
  -H 'Content-Type: application/json' \
  -X POST http://127.0.0.1:8000/chat/grupos \
  -d '{"nome":"Suporte","emails":["colega@empresa.com"]}'

curl -sS -b cookies.txt \
  -H 'Content-Type: application/json' \
  -X POST http://127.0.0.1:8000/contatos \
  -d '{"email":"colega@empresa.com"}'
```

## 13. Validação e build

```bash
# Frontend (raiz)
npm ci
npm run lint
npm run typecheck
npm test
npm run build

# Backend
cd backend
source venv/bin/activate
python -m pip check
PYTHONDONTWRITEBYTECODE=1 python -m compileall -q app
uvicorn app.main:app --reload
```

Checklist completo de validação e pendências:
`docs/RELATORIO_PENDENCIAS.md`.

## 14. Problemas comuns

### Erro de conexão com o banco

- Confira `DATABASE_URL` em `backend/.env`.
- No PostgreSQL, verifique usuário, senha, host, porta e `sslmode`.
- Execute o backend de dentro da pasta `backend/` para o `.env` correto ser lido.

### Coluna não existe após atualizar o código

O projeto não usa Alembic. As migrações leves ficam em `main.py` e rodam na
inicialização. Reinicie o backend para aplicá-las. Se necessário, confira as
colunas no banco:

```sql
SELECT column_name
FROM information_schema.columns
WHERE table_name = 'tickets';
```

### IA sempre em fallback

- Confira `AI_ENABLED=True`.
- Confira se `AI_API_KEY` está preenchida.
- Confira `AI_BASE_URL` e o nome dos modelos.
- Veja os logs do backend; falhas de IA são registradas com `[ai]`.
- Teste `GET /ai/status`.

### Chat retorna “modo básico”

Significa que a IA generativa não está configurada. O chat continua
respondendo com a base de conhecimento local. Preencha a chave para ativar o
modelo.

### Erro 401

Cookie de sessão ausente, inválido ou expirado. O frontend tenta
automaticamente `POST /auth/refresh`; se falhar, faça login novamente.

### Erro 403 no chat

O `ticket_id` enviado pertence a outro usuário ou você não tem acesso a ele.

### Erro 429 no chat

Limite de mensagens por hora atingido. Aguarde ou aumente
`AI_CHAT_MAX_POR_HORA`.

### CORS

As origens permitidas vêm de `CORS_ORIGINS` e `WS_ALLOWED_ORIGINS` no
`backend/.env`. Para usar outro endereço de frontend, inclua a origem nas duas
variáveis e reinicie a API.

### Login Google indisponível

- Confira `GET /auth/google/status`.
- Confira `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` e `GOOGLE_REDIRECT_URI`.
- A URI cadastrada no Google Cloud precisa ser idêntica à do `.env`.
- Em HTTPS, use `GOOGLE_OAUTH_COOKIE_SECURE=True`.
- Confira se `FRONTEND_URL` está com a URL pública do frontend.

### E-mail de redefinição não chega

- Confira `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER` e `SMTP_PASSWORD`.
- Use senha de app, não a senha normal da conta.
- Veja os logs do backend; falhas SMTP aparecem como `[email]`.
- Confira `FRONTEND_URL`: o link precisa apontar para o domínio do frontend.
- Sem SMTP, a API mantém resposta neutra e não envia; configure-o para habilitar.

### WebSocket não conecta

- Confira se o cookie `helpdesk_access` está válido e não expirou.
- A origem da página precisa estar em `WS_ALLOWED_ORIGINS`; origem inválida
  fecha com `1008`.
- O frontend usa o cookie; `?token=` existe apenas para compatibilidade/CLI.
- `/ws/tickets` aceita somente `ADMIN`.
- `/ws/chat` exige participação no grupo quando `grupo_id` é informado e para
  de entregar mensagens ao participante que saiu.
- Em deploy, o proxy precisa permitir upgrade de WebSocket.
- Com múltiplos workers, use Redis/pub-sub ou sticky sessions.

## 15. Deploy

### Backend

- Configure todas as variáveis de ambiente no painel do serviço.
- Use PostgreSQL com `sslmode=require`.
- Não envie `.env` para o repositório.
- Ajuste CORS para o domínio real do frontend.
- Configure `FRONTEND_URL`, `GOOGLE_REDIRECT_URI` e `GOOGLE_OAUTH_COOKIE_SECURE=True`.
- Configure SMTP ou desabilite/envie falha controlada no fluxo de recuperação.
- Use `GET /ping` como health check.
- Use o blueprint `render.yaml` da raiz: ele define `rootDir: backend`,
  `pip install -r requirements.txt`, `uvicorn app.main:app --host 0.0.0.0 --port $PORT`
  e health check em `/ping`.

### Frontend

- Configure `VITE_API_URL` com a URL pública do backend.
- Gere o build com `npm run build`.
- Garanta que o servidor de páginas sirva `index.html` para rotas SPA.
- Configure o proxy para upgrade de WebSocket.

## 16. Segurança e privacidade

- Nunca compartilhe a chave da IA.
- Nunca coloque a chave em variáveis `VITE_*`.
- Evite enviar dados pessoais desnecessários na descrição dos chamados.
- O chat exige autenticação e valida o acesso ao chamado antes de usar contexto.
- Respostas do modelo são tratadas como texto puro no frontend, sem HTML.
- Revise periodicamente a base de conhecimento para não incluir informações
  sensíveis.
- Rotacione qualquer segredo que já tenha entrado no histórico do Git.
- Use `git check-ignore -v .env backend/.env` para confirmar que os arquivos de
  ambiente continuam ignorados.
