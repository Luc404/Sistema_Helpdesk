# HelpDesk The Robbins

Sistema de help desk para abertura, priorização, acompanhamento e resolução de
chamados de suporte. O projeto combina uma operação simples para o usuário com
controles de técnico e administrador, classificação automática de prioridade e
um assistente virtual para dúvidas recorrentes.

> **Proposta de valor:** menos triagem manual, prioridades consistentes,
> acompanhamento visível e suporte mais rápido para quem precisa de ajuda.

## Sumário

- [Visão geral](#visão-geral)
- [Problemáticas](#problemáticas)
- [Como o sistema resolve](#como-o-sistema-resolve)
- [Diferenciais do sistema](#diferenciais-do-sistema)
- [Funcionalidades por perfil](#funcionalidades-por-perfil)
- [Jornada de um chamado](#jornada-de-um-chamado)
- [Inteligência artificial](#inteligência-artificial)
- [Arquitetura e tecnologias](#arquitetura-e-tecnologias)
- [Segurança e privacidade](#segurança-e-privacidade)
- [Estrutura do repositório](#estrutura-do-repositório)
- [Como rodar](#como-rodar)
- [Configuração da IA](#configuração-da-ia)
- [Endpoints principais](#endpoints-principais)
- [Dados iniciais e primeiro acesso](#dados-iniciais-e-primeiro-acesso)
- [Validação](#validação)
- [Limitações e próximos passos](#limitações-e-próximos-passos)
- [Documentação e pitch](#documentação-e-pitch)

## Visão geral

O HelpDesk The Robbins foi pensado para cenários em que o suporte interno da
empresa recebe pedidos por vários canais e precisa organizar o atendimento sem
perder prazo, contexto ou prioridade.

O fluxo principal é:

1. O usuário abre um chamado com serviço, unidade, tipo de problema e descrição.
2. O backend classifica automaticamente a prioridade usando IA e regras.
3. O chamado entra na fila do técnico já ordenado por criticidade.
4. O técnico acompanha, atualiza o status e resolve.
5. O usuário acompanha o andamento e pode tirar dúvidas com o assistente.
6. O administrador acompanha a operação em tempo real.

O sistema tem três perfis:

| Perfil | Foco |
|---|---|
| `USUARIO` | Abrir chamados, acompanhar os próprios pedidos e cópias |
| `TECNICO` | Atender a fila, atualizar status e gerenciar serviços |
| `ADMIN` | Acompanhar a operação, unidades, setores e usuários |

## Problemáticas

### 1. Triagem manual e subjetiva

Quando a prioridade é escolhida por quem abre o chamado, tudo tende a virar
“urgente”. O resultado é uma fila sem critério, atraso em incidentes críticos e
desgaste entre usuários e suporte.

### 2. Falta de padronização

Cada pessoa descreve o problema de um jeito, escolhe um serviço diferente ou
esquece informações essenciais. O técnico precisa pedir complementos e o
atendimento começa atrasado.

### 3. Informação espalhada

Pedidos chegam por e-mail, mensagem, planilha e conversa informal. Sem um canal
único, o histórico se perde e ninguém sabe o que já foi respondido.

### 4. Falta de visibilidade

O usuário não sabe se o chamado foi recebido, quem está atendendo ou qual é o
status. O gestor não consegue enxergar volume, prioridade e andamento em tempo
real.

### 5. Retrabalho com dúvidas repetitivas

Grande parte do suporte é consumida por perguntas simples: como abrir um
chamado, o que significa cada status, como redefinir a senha ou onde encontrar
determinada informação.

### 6. Dificuldade de gestão

Sem dados organizados, o administrador não consegue identificar gargalos,
serviços mais demandados, unidades com mais problemas ou chamados críticos
parados.

### 7. Segurança e controle de acesso

Um sistema de suporte lida com dados internos. Sem autenticação, autorização e
regras claras de visibilidade, um usuário pode enxergar chamados que não são
dele.

### 8. IA sem governança

Usar IA de qualquer jeito traz riscos: respostas inventadas, prioridades
inconsistentes, dependência de um provedor externo e exposição de dados
sensíveis. A IA precisa de limites, auditoria e fallback.

## Como o sistema resolve

| Problemática | Como o HelpDesk resolve |
|---|---|
| Triagem subjetiva | Prioridade definida no backend por classificação híbrida (IA + regras), sem campo manual para o usuário |
| Falta de padronização | Formulário guiado com serviço, unidade, tipo de problema e descrição |
| Informação espalhada | Canal único de chamados com histórico, status e responsável |
| Falta de visibilidade | Lista por perfil, detalhes completos e painel administrativo em tempo real via WebSocket |
| Dúvidas repetitivas | Assistente virtual com base de conhecimento, fontes e contexto autorizado de chamado |
| Dificuldade de gestão | Gestão de unidades, setores, serviços e acompanhamento da operação |
| Segurança | JWT, perfis de acesso, visibilidade por chamado e validação no backend |
| IA sem governança | Regras como guarda-corpo, justificativa auditável, fallback local e chave somente no servidor |

### Prioridade consistente

A prioridade não é mais digitada pelo usuário. O backend recebe o chamado,
aplica regras de segurança e chama a IA. Se as regras detectarem um sinal
crítico, a IA não consegue rebaixar a prioridade. Se a IA falhar, o chamado
continua sendo criado com a classificação por regras.

Isso resolve três problemas de uma vez:

- reduz a manipulação de prioridade;
- mantém o atendimento disponível mesmo sem IA;
- deixa a decisão explicável por meio da justificativa e da confiança.

### Atendimento organizado

A fila do técnico é ordenada por prioridade (`ALTA` primeiro) e, dentro da mesma
prioridade, pelos chamados mais recentes. O técnico altera o status, mas não
altera a prioridade definida automaticamente. O usuário acompanha os chamados
que abriu e aqueles em que foi incluído em cópia.

### Suporte assistido

O assistente virtual responde dúvidas sobre o sistema com base em uma base de
conhecimento local. Quando a IA generativa está configurada, ele usa o modelo
para produzir uma resposta mais natural. Quando não está, o fallback busca os
trechos relevantes da base e ainda entrega uma orientação útil.

### Gestão e evolução

O administrador tem uma visão em tempo real da operação. A separação entre
routers, services, schemas e models permite evoluir o sistema sem misturar
regra de negócio com HTTP. As migrações leves permitem que bancos existentes
recebam novas colunas sem perder dados.

## Diferenciais do sistema

- **Classificação híbrida com guardrails:** IA para interpretar, regras para
  impedir decisões perigosas.
- **Auditoria da prioridade:** origem, confiança, justificativa e data ficam
  gravadas no chamado.
- **Funciona sem IA:** prioridade por regras e chat por busca na base de
  conhecimento.
- **IA com contexto seguro:** o chat só usa dados de chamado que o usuário
  pode acessar.
- **Respostas com fontes:** o chat mostra quais seções da base foram usadas.
- **Visão em tempo real:** administrador recebe atualizações por WebSocket.
- **Multi-perfil:** cada perfil vê apenas o que faz sentido para sua rotina.
- **Stack moderna e acessível:** FastAPI, React, PostgreSQL/SQLite e qualquer
  provedor compatível com a API da OpenAI.
- **Documentação:** guia técnico, guia de uso, README completo e pitch em PDF.

## Funcionalidades por perfil

### Usuário

- Cadastro, login e recuperação de senha.
- Abertura de chamado com título, descrição, serviço, unidade e tipo.
- Inclusão de usuários em cópia.
- Acompanhamento dos próprios chamados e das cópias.
- Visualização de status, prioridade, justificativa e andamento.
- Chat de dúvidas com sugestões iniciais e fontes.
- Botão “Perguntar à IA sobre este chamado” nos detalhes.

### Técnico

- Visualização de todos os chamados.
- Fila ordenada por prioridade.
- Atualização de status e responsável.
- Gestão do catálogo de serviços.
- Leitura da auditoria da prioridade.
- Uso do assistente virtual.

### Administrador

- Painel com acompanhamento em tempo real.
- Gestão de unidades.
- Gestão de setores.
- Gestão de usuários e convites.
- Visão global dos chamados.
- Uso do assistente virtual.

## Jornada de um chamado

```text
USUÁRIO
  │
  ├─ abre chamado (serviço, unidade, tipo, descrição, cópias)
  ▼
BACKEND
  │
  ├─ valida serviço e unidade
  ├─ aplica regras de prioridade
  ├─ consulta IA (se configurada)
  ├─ combina IA + regras
  ├─ grava prioridade e auditoria
  └─ notifica o painel via WebSocket
  ▼
TÉCNICO
  │
  ├─ vê o chamado na fila por prioridade
  ├─ assume e atualiza o status
  └─ conclui o atendimento
  ▼
USUÁRIO
  │
  ├─ acompanha o status
  ├─ consulta detalhes e justificativa
  └─ pode perguntar ao assistente sobre o chamado
```

Status disponíveis: `ABERTO`, `EM_ANDAMENTO`, `CONCLUIDO` e `CANCELADO`.

Prioridades disponíveis: `BAIXA`, `MEDIA` e `ALTA`.

## Inteligência artificial

### Qual agente/modelo é usado

O projeto **não usa um framework de agentes autônomos**. Ele faz chamadas
diretas a um modelo de linguagem por meio do SDK oficial `openai`, apontando
para um endpoint compatível.

Configuração padrão:

| Item | Valor padrão |
|---|---|
| Provedor | Groq (endpoint compatível com OpenAI) |
| `AI_BASE_URL` | `https://api.groq.com/openai/v1` |
| Modelo de prioridade | `openai/gpt-oss-20b` |
| Modelo de chat | `openai/gpt-oss-20b` |
| Timeout | 12 segundos |
| Fallback | Regras locais + base de conhecimento |

No ambiente atual, `AI_API_KEY` está vazia. Portanto, neste momento o sistema
opera em **modo de fallback**: prioridade por regras e chat por busca local. Ao
preencher a chave, o modelo configurado passa a ser usado.

O sistema também funciona com OpenAI, Gemini via compatibilidade, Ollama local,
OpenRouter e outros provedores compatíveis. Basta ajustar `AI_BASE_URL`,
`AI_MODEL_PRIORIDADE`, `AI_MODEL_CHAT` e `AI_API_KEY`.

### Prioridade automática

A classificação é feita em duas camadas:

1. **Regras locais** identificam sinais de segurança, indisponibilidade,
   abrangência, tipo de problema, serviço crítico e palavras de impacto.
2. **IA generativa** interpreta o texto e devolve prioridade, confiança e
   justificativa em JSON.

Depois, o backend combina os resultados:

- sinal crítico das regras não pode ser rebaixado pela IA;
- IA com baixa confiança perde para regras com evidência mais forte;
- se ambos concordam, a confiança é consolidada;
- se a IA falhar, o resultado das regras é usado.

A prioridade fica auditável com os campos:

- `prioridade`;
- `prioridade_origem` (`IA`, `HIBRIDA`, `REGRA` ou `MANUAL`);
- `prioridade_confianca`;
- `prioridade_justificativa`;
- `prioridade_classificada_em`.

### Chat assistente

O chat usa:

- base de conhecimento em `backend/app/ai/base_conhecimento.md`;
- busca por palavras e sinônimos;
- contexto autorizado de um chamado, quando enviado;
- histórico limitado da conversa;
- prompt com regras de escopo, privacidade e formato;
- fallback local quando a IA não está disponível;
- limite de 30 mensagens por hora por usuário.

O frontend exibe as fontes usadas na resposta, permite limpar a conversa e
mostra quando o chat está com o contexto de um chamado específico.

## Arquitetura e tecnologias

### Backend

- Python 3.12
- FastAPI
- SQLAlchemy
- Pydantic
- PostgreSQL (Neon) ou SQLite
- JWT com python-jose
- SDK `openai`
- WebSocket para atualizações em tempo real

Organização em camadas:

- `routers/`: recebem HTTP e aplicam autenticação/autorização.
- `schemas/`: validam entrada e saída.
- `services/`: concentram regras de negócio.
- `models/`: definem as tabelas.
- `ai_service.py`: integração com IA e fallback.

### Frontend

- React 19
- Vite
- React Router
- Axios
- Bootstrap 5 e Bootstrap Icons

Organização:

- `pages/`: telas por perfil.
- `components/`: componentes reutilizáveis, incluindo o chat.
- `services/`: comunicação com a API.
- `hooks/`: carregamento e tempo real.
- `context/`: autenticação e rotas iniciais.

### Banco de dados

Entidades principais:

- `users`: usuários e papéis.
- `tickets`: chamados e auditoria da prioridade.
- `ticket_copias`: usuários em cópia.
- `servicos`: catálogo de serviços.
- `unidades`: unidades físicas.
- `setores`: departamentos.
- `password_reset_tokens`: recuperação de senha.
- `convidados`: convites de cadastro.

O projeto usa `create_all` mais migrações leves idempotentes. Não há Alembic.
Toda coluna nova precisa de uma função de migração em `main.py`.

## Segurança e privacidade

- Senhas são armazenadas com hash.
- A sessão usa cookies HttpOnly com refresh e revogação por `sessao_version`;
  o token não fica em `localStorage`.
- Rotas protegidas validam o usuário no backend.
- Apenas administradores alteram `role` e `status` de usuários.
- Usuário comum vê apenas os próprios chamados e cópias.
- WebSockets validam origem e participação em grupo.
- Callback Google não expõe token na URL.
- O chat valida o acesso antes de usar o contexto de um chamado.
- A chave da IA fica somente no backend e nunca em variáveis `VITE_*`.
- Respostas do modelo são tratadas como texto puro no frontend.
- O prompt orienta o modelo a não pedir senha, token ou dado sensível.
- A IA não executa ações: apenas orienta.
- O histórico do **Chat IA** não é persistido; as **Conversas internas** são.

## Estrutura do repositório

```text
helpdesk/
├── backend/
│   ├── app/
│   │   ├── ai/                  # Base de conhecimento do chatbot
│   │   ├── models/              # Tabelas do SQLAlchemy
│   │   ├── routers/             # Endpoints FastAPI
│   │   ├── schemas/             # Validação de entrada/saída
│   │   ├── services/            # Regras de negócio, IA e rate limit
│   │   ├── config.py            # Configurações e variáveis de ambiente
│   │   ├── database.py          # Conexão e sessão do banco
│   │   ├── main.py              # Lifespan, CORS e migrações leves
│   │   └── seed.py              # Dados iniciais
│   ├── .env.example
│   └── requirements.txt
├── frontend/
│   └── src/
│       ├── components/          # Componentes reutilizáveis
│       ├── constants/           # Rótulos, cores e utilitários
│       ├── context/             # Autenticação
│       ├── hooks/               # Hooks de requisição e tempo real
│       ├── pages/               # Telas por perfil
│       ├── services/            # Comunicação com a API
│       └── **/*.test.*          # Testes Vitest
├── docs/
│   ├── CODIGO.md                # Documentação técnica
│   ├── USO.md                   # Guia de instalação e uso
│   ├── RELATORIO_PENDENCIAS.md  # Correções e pendências externas
│   └── pitch-helpdesk.pdf       # Apresentação para pitch
├── .env.example                 # Template do frontend
├── index.html
├── package.json
├── render.yaml                  # Blueprint de deploy da API
└── vite.config.js
```

## Como rodar

### Pré-requisitos

- Python 3.12 ou superior.
- Node.js 20 ou superior.
- PostgreSQL (recomendado) ou SQLite.
- Chave de IA de um provedor compatível (opcional).

### Backend

```bash
cd backend
python -m venv venv
source venv/bin/activate        # Windows: venv\Scripts\activate
pip install -r requirements.txt
cp .env.example .env            # ajuste banco e IA
uvicorn app.main:app --reload
```

- API: `http://127.0.0.1:8000`
- Swagger: `http://127.0.0.1:8000/docs`

### Frontend

Na raiz do projeto:

```bash
npm install
npm run dev
```

- Interface: `http://localhost:5173`

O arquivo `.env` da raiz deve conter:

```env
VITE_API_URL=http://localhost:8000
```

O frontend lê o `.env` da raiz. O backend lê `backend/.env`. Use o mesmo host
(`localhost`) no desenvolvimento para que os cookies `SameSite=lax` funcionem.
Em produção, se frontend e API estiverem em sites diferentes, use
`SESSION_COOKIE_SAMESITE=none` com `AUTH_COOKIE_SECURE=True` em HTTPS.

## Configuração da IA

A IA é opcional. Sem chave configurada, o sistema continua funcionando com
prioridade por regras e chat por busca na base de conhecimento.

Para ativar a IA generativa, preencha `backend/.env`:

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

Provedores compatíveis:

| Provedor | Exemplo de `AI_BASE_URL` |
|---|---|
| Groq | `https://api.groq.com/openai/v1` |
| OpenAI | `https://api.openai.com/v1` |
| Ollama local | `http://127.0.0.1:11434/v1` |
| Gemini via compatibilidade | `https://generativelanguage.googleapis.com/v1beta/openai/` |

Ajuste os modelos conforme o provedor escolhido. A chave nunca deve ser exposta
no frontend.

## Endpoints principais

| Método | Rota | Descrição |
|---|---|---|
| `POST` | `/auth/register` | Cadastro |
| `POST` | `/auth/login` | Login com e-mail e senha (cookies HttpOnly) |
| `POST` | `/auth/refresh` | Renova a sessão |
| `POST` | `/auth/logout` | Revoga a sessão e remove cookies |
| `GET` | `/auth/me` | Dados do usuário autenticado |
| `POST` | `/auth/forgot-password` | Solicita redefinição de senha |
| `POST` | `/auth/reset-password` | Redefine a senha com token |
| `POST` | `/tickets/` | Abre chamado e classifica prioridade |
| `GET` | `/tickets/` | Lista chamados visíveis |
| `GET` | `/tickets/detalhes` | Lista com nomes resolvidos |
| `GET` | `/tickets/resumo` | Contadores por status |
| `PUT` | `/tickets/{id}` | Atualiza status/técnico |
| `DELETE` | `/tickets/{id}` | Remove chamado permitido |
| `GET` | `/tickets/{id}/copias` | Lista usuários em cópia |
| `POST` | `/servicos/` | Cria serviço (técnico) |
| `GET` | `/unidades/` | Lista unidades |
| `GET` | `/setores/` | Lista setores |
| `GET` | `/ai/status` | Status da IA |
| `POST` | `/ai/chat` | Conversa com o assistente |
| `WS` | `/ws/tickets` | Atualizações em tempo real (admin) |
| `WS` | `/ws/chat` | Sala geral e grupos |

A documentação completa fica disponível no Swagger.

## Dados iniciais e primeiro acesso

O seed cria:

- unidade `Matriz`;
- setor `Suporte de TI`;
- administrador `ADMIN_EMAIL` com senha de `ADMIN_PASSWORD`, sem alterar a senha
  em boots seguintes;
- técnicos sem setor são lotados no setor `Suporte de TI`.

O catálogo de serviços começa vazio e pode ser cadastrado pelo técnico.

Configure `ADMIN_EMAIL`, `ADMIN_PASSWORD` e `SECRET_KEY` no `backend/.env`.
Mantenha `MASTER_KEY=` vazia: o login por chave mestre fica desativado nesse
caso e responde `503`.

## Validação

```bash
# Frontend
npm run lint
npm run typecheck
npm test
npm run build

# Backend
cd backend
source venv/bin/activate
python -m compileall -q app
```

Testes manuais recomendados:

- abrir chamado crítico e conferir prioridade `ALTA`;
- abrir chamado simples e conferir prioridade `BAIXA`;
- remover a chave da IA e confirmar fallback por regras;
- testar `/ai/chat` autenticado e sem token;
- pedir contexto de chamado de outro usuário e confirmar `403`;
- validar migração em um banco PostgreSQL existente.

## Limitações e próximos passos

Limitações atuais:

- sem `REDIS_URL`, rate limit e WebSockets ficam locais ao processo;
- o histórico do Chat IA não é persistido;
- a busca da base de conhecimento é por palavras, não por embeddings;
- Google, SMTP e IA generativa dependem de credenciais externas;
- a migração precisa ser validada no PostgreSQL/Neon de produção.

Próximos passos sugeridos:

- adicionar métricas e indicadores no painel administrativo;
- implementar SLA e prazos por serviço;
- persistir histórico do Chat IA com consentimento;
- avaliar busca semântica com embeddings;
- integrar notificações por e-mail ou mensageria;
- criar pipeline de deploy e monitoramento.

O status detalhado das correções e pendências externas está em
`docs/RELATORIO_PENDENCIAS.md`.

## Documentação e pitch

- [Documentação técnica do código](docs/CODIGO.md)
- [Guia de instalação e uso](docs/USO.md)
- [Pitch em PDF](docs/pitch-helpdesk.pdf)

## Licença

Projeto acadêmico desenvolvido para o sistema HelpDesk The Robbins.
