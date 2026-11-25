# Relatório de pendências

**Projeto:** HelpDesk The Robbins
**Repositório:** `helpdesk/` (branch `feature/ia-prioridade-e-chat`)
**Data:** 2026-11-21
**Status:** código, testes, documentação e dependências concluídos no commit `0511f75`. Restam apenas configuração e validação de ambiente externo.

> Este relatório não reproduz valores secretos. Variáveis preenchidas aparecem apenas como **preenchidas**; vazias ou ausentes aparecem como **pendentes**.

## 1. Pendências restantes

| ID | Pendência | O que falta | Conclusão quando... |
|---|---|---|---|
| P2 | SMTP | Preencher `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD`, `SMTP_FROM`, `SMTP_USE_TLS`/`SMTP_USE_SSL` e `FRONTEND_URL`. | O e-mail de redefinição chega, o link funciona e a resposta continua neutra para e-mail inexistente, sem token em log. |
| P3 | IA generativa (opcional) | Preencher `AI_API_KEY` para usar `openai/gpt-oss-20b`. Sem ela, o sistema opera em fallback por regras/base de conhecimento. | Teste com IA ligada e desligada confirma prioridade, justificativa e fallback corretos. |
| P4 | Rotação de segredos | Rotacionar `DATABASE_URL`, `SECRET_KEY` e qualquer credencial que já tenha entrado no histórico remoto. Configurar `MASTER_KEY` somente se o fluxo temporário de chave mestre for usado. | Nenhuma credencial antiga continua válida e o deploy usa apenas valores novos. |
| P5 | Banco de dados | Validar migrações, constraints e seed em PostgreSQL/Neon real, não apenas SQLite. | Tabelas/índices são criados; reiniciar o backend não duplica seed nem ressuscita senha do administrador. |
| P6 | Redis e escalabilidade | Definir `REDIS_URL` em produção. Se houver múltiplos workers, definir sticky sessions ou pub/sub para WebSockets. | Rate limit é compartilhado entre instâncias e conexões WebSocket permanecem estáveis. |
| P7 | Deploy e domínios | Definir `VITE_API_URL` no frontend e `CORS_ORIGINS`, `WS_ALLOWED_ORIGINS`, `FRONTEND_URL`, `AUTH_COOKIE_SECURE` e `SESSION_COOKIE_SAMESITE` no backend. Em sites distintos, usar `AUTH_COOKIE_SECURE=True` e `SESSION_COOKIE_SAMESITE=none`. | Login, refresh, logout, CORS e WebSockets funcionam nos domínios finais. |
| P8 | Aceite em staging | Executar os fluxos críticos no ambiente com credenciais reais: cadastro por convite, login com senha, reset de senha, chamados, Chat IA, WebSockets e logout. | Nenhum regression funcional nos fluxos acima; token antigo retorna `401` após logout/refresh. |

## 2. Ordem sugerida

1. P4 e P5: segredos e banco real.
2. P7 e P6: domínios, cookies, CORS e Redis.
3. P2 e P3: credenciais de provedores.
4. P8: aceite final em staging.

## 3. Situação consolidada

- Não há pendências de código: correções de backend, frontend, segurança, paginação, WebSockets e acessibilidade foram entregues.
- Login com Google foi removido; a sessão usa apenas e-mail/senha (ou chave mestre).
- Para frontend e API em sites distintos, `AUTH_COOKIE_SECURE=True` e
  `SESSION_COOKIE_SAMESITE=none` são obrigatórios; com `lax`, o navegador não
  envia o cookie e `/auth/me` responde `401`. O frontend também envia o token
  recebido no login no header Bearer como reforço.
- Lint, tipagem, testes, build, testes de integração isolados e `npm audit` passaram.
- O PDF do pitch e os documentos técnicos estão versionados.
- Nenhuma credencial secreta foi copiada para este relatório.
