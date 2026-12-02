# Treinamento Helpdesk N1 — The Robbins

> Documento de treinamento para atendimento de primeiro nível (N1).  
> Objetivo: padronizar abertura, triagem, resolução inicial, escalonamento e conduta segura no HelpDesk The Robbins.

---

## 1. Processos e Ferramentas de Helpdesk

### 1.1 Operação da ferramenta ITSM (HelpDesk The Robbins)

**Abrir chamado**
- Acessar o sistema com e-mail e senha.
- Menu lateral: **Novo chamado**.
- Preencher: **título**, **serviço**, **unidade**, **tipo de problema** (dúvida/defeito) e **descrição**.
- Opcional: marcar usuários em **cópia**.
- Clicar em **Enviar**.

**Boas práticas no registro**
- Título claro: `[Sistema/Equipamento] + [sintoma] + [impacto]`.
- Descrição com fatos: o que aconteceu, quando começou, quem é afetado, mensagem de erro, o que já foi testado e se há contorno.
- Anexar/registrar evidências quando possível (prints, horário, mensagem de erro).

**Categorizar e priorizar**
- **Tipo de problema**: 
  - *Dúvida*: orientação, informação, treinamento.
  - *Defeito*: erro, falha, lentidão, indisponibilidade.
- **Prioridade**: definida automaticamente pela IA/regras (ALTA/MÉDIA/BAIXA). O atendente não altera manualmente.
- **Nível**: N1/N2/N3 classificado automaticamente; técnico/admin pode ajustar quando necessário.

**Atualizar e encerrar**
- Técnico registra ações na conversa do chamado.
- Ao concluir, marca **Marcar como concluído**: o chamado fica **Aguardando validação**.
- Solicitante valida: **Resolvido** (Concluído) ou **Não resolvido** (volta para Aberto com feedback).
- Encerrar/cancelar apenas conforme política da operação.

### 1.2 Gestão de SLA e filas

| Conceito | Significado | Exemplo |
|---|---|---|
| **Incidente** | Algo parou de funcionar ou falhou | E-mail fora do ar, impressora com erro, VPN sem conectar |
| **Requisição** | Pedido novo de serviço/acesso/recurso | Instalar software homologado, solicitar acesso padrão |
| **Primeira resposta** | Tempo até o primeiro contato útil | Confirmar recebimento, pedir evidências, orientar verificação |
| **Solução/Resolução** | Tempo até restaurar serviço ou atender pedido | Problema resolvido ou solicitação atendida |

**Regras operacionais**
- O assistente do sistema não promete SLA automático; seguir prazos definidos pela operação/equipe.
- Priorizar por impacto e urgência real: vários usuários, serviço crítico, risco de segurança ou perda de dados.
- Registrar toda interação no chamado para rastreabilidade.

### 1.3 Uso da Base de Conhecimento (KB)

**Antes de responder/escalar**
1. Pesquisar na KB por palavra-chave (erro, sistema, sintoma).
2. Seguir o script/procedimento validado.
3. Executar verificações iniciais permitidas ao N1.
4. Registrar no chamado: artigo consultado, testes feitos e resultado.

**Ao criar/atualizar artigo**
- Título objetivo e pesquisável.
- Sintoma, causa provável, passos de diagnóstico, resolução, quando escalar.
- Linguagem simples, sem expor dados sensíveis.
- Revisar periodicamente.

### 1.4 Critérios de escalonamento (N1 → N2/N3)

**Escalar para N2 quando:**
- Defeito persistente após verificações iniciais.
- Hardware com falha física, dano, cheiro de queimado, peça quebrada.
- Problema de rede/configuração avançada, servidor, backup, instalação complexa.
- Erro que exige acesso técnico ao equipamento, logs avançados ou intervenção presencial/remota especializada.

**Escalar para N3 quando:**
- Acesso privilegiado/restrito: administrador, servidor, pasta restrita, VPN privilegiada, credenciais especiais.
- Aprovação formal necessária (gestor/segurança/compliance).
- Mudança com risco alto ou fora do padrão do N1.

**O que incluir no escalonamento**
- ID do chamado, solicitante, unidade/setor, serviço.
- Resumo claro do problema.
- Impacto: quem está afetado, o que está bloqueado, há contorno?
- Horário de início e frequência.
- Evidências: prints, mensagens de erro, logs, códigos.
- Testes realizados pelo N1 e resultado de cada um.
- Hipótese inicial (se houver) e motivo do escalonamento.

---

## 2. Conhecimentos Técnicos Fundamentais

### 2.1 Gestão de acessos e identidade

| Situação | Ação N1 | Escalar quando |
|---|---|---|
| Esqueci senha | Orientar "Esqueceu a senha?" no login; token 120 min, uso único | E-mail não chega, conta não encontrada, erro persistente |
| Conta bloqueada/inativa | Confirmar e-mail correto; orientar contato com admin | Necessita reativação/desbloqueio administrativo |
| MFA não funciona | Conferir horário do celular, app atualizado, código correto | Trocou aparelho, perdeu MFA, precisa reset seguro |
| Permissão básica | Registrar solicitação por chamado com justificativa | Acesso privilegiado/restrito, AD/Entra/Google Workspace admin |

**Regras**
- Validar identidade antes de qualquer ação sensível.
- Nunca pedir ou aceitar senha por chat, e-mail ou telefone.
- Princípio do menor privilégio: conceder apenas o necessário.

### 2.2 Sistemas operacionais e pacote Office

**Windows/macOS — verificações básicas**
- Reiniciar aplicação/equipamento (quando adequado).
- Verificar atualizações pendentes e espaço em disco.
- Confirmar conexão de rede e login correto.
- Coletar: versão do SO, nome do equipamento, mensagem de erro.

**Microsoft 365 / Office**
- **Outlook**: login corporativo, conexão, caixa cheia, spam, regras, modo offline.
- **Teams**: permissões de microfone/câmera, cache, versão do app, teste web.
- **OneDrive**: status de sincronização, espaço, conta correta, conflitos.
- **Word/Excel/PowerPoint**: arquivo corrompido, modo protegido, suplementos, versão.

### 2.3 Redes e conectividade básica

**Checklist inicial**
- Wi-Fi ligado e rede correta? Cabo conectado?
- Testar outro site/app e outro dispositivo.
- Reiniciar adaptador/reiniciar equipamento (se autorizado).
- VPN: internet ativa, credenciais, servidor correto, cliente atualizado.

**Testes simples (registrar resultado)**
- `ipconfig` (Windows) / `ifconfig` ou `ip addr` (Linux/macOS): IP válido?
- `ping` gateway/DNS/site: há resposta?
- Limpar cache DNS/navegador quando aplicável.

**Escalar para N2**: falha em switch/roteador/rede corporativa, queda generalizada, DHCP/DNS interno, pacote/perda persistente.

### 2.4 Periféricos e hardware leve

| Periférico | Verificação N1 | Escalar N2 |
|---|---|---|
| Impressora | Energia, cabo/rede, papel, fila, impressora padrão, painel | Erro físico, atolamento recorrente, driver complexo, peça |
| Monitor | Cabo, entrada, energia, teste outra porta/cabo | Sem imagem persistente, dano físico |
| Teclado/mouse | USB/bluetooth, pilha/bateria, outra porta | Dano físico, falha persistente |
| Headset | Permissões, dispositivo padrão, porta/USB | Dano físico, não reconhecido após testes |

### 2.5 Sistemas internos da empresa

- **ERP/CRM/sistema próprio**: confirmar módulo, perfil, caminho do menu e ação executada.
- Registrar: mensagem de erro, horário, dados não sensíveis do registro afetado, impacto.
- Não executar alterações em produção sem autorização/processo.
- Para dúvidas de uso: orientar passo a passo ou encaminhar para treinamento/KB.

---

## 3. Atendimento ao Cliente e Soft Skills

### 3.1 Escuta ativa e triagem objetiva

Transformar relato vago em diagnóstico:

| Pergunta | Objetivo |
|---|---|
| O que você estava tentando fazer? | Entender a tarefa |
| O que aconteceu exatamente? | Sintoma real |
| Quando começou? Acontece sempre? | Frequência/recorrência |
| Quem mais é afetado? | Abrangência/impacto |
| Aparece alguma mensagem de erro? | Evidência técnica |
| O que já foi tentado? | Evitar retrabalho |
| Há contorno temporário? | Prioridade/continuidade |

### 3.2 Comunicação não técnica

- Usar linguagem simples e direta.
- Evitar jargão; se necessário, explicar.
- Confirmar entendimento: "Conseguiu realizar o passo? O que apareceu na tela?"
- Informar próximo passo e expectativa realista (sem prometer prazo não autorizado).

### 3.3 Gestão de conflitos e inteligência emocional

- Manter calma, tom profissional e empatia.
- Reconhecer o impacto: "Entendo que isso atrapalha seu trabalho."
- Focar em fatos e solução, não em culpa.
- Se usuário estiver agressivo: não revidar, manter registro objetivo, acionar supervisor conforme política.
- Não discutir por chat; registrar evidências no chamado.

---

## 4. Segurança da Informação e Conformidade

### 4.1 Prevenção contra engenharia social

- **Validar identidade** antes de reset de senha, desbloqueio, troca de MFA ou liberação de acesso.
- Desconfiar de pedidos urgentes, fora do canal oficial ou que peçam bypass de controles.
- Confirmar solicitante por canais/dados cadastrados conforme política.
- Em dúvida, não executar: registrar e escalar para segurança/gestão.

### 4.2 LGPD e boas práticas

- Coletar apenas dados necessários para o atendimento.
- Não expor dados pessoais/sensíveis em chat, print, e-mail ou gravação.
- Ao solicitar evidência, orientar ocultar dados sensíveis.
- Não compartilhar senha, token, chave, código MFA ou credencial.
- Registrar no chamado somente informações pertinentes e autorizadas.

### 4.3 Checklist rápido do atendente N1

- [ ] Validei a identidade quando necessário?
- [ ] Registrei o chamado com título, descrição, impacto e evidências?
- [ ] Consultei a KB antes de escalar?
- [ ] Não solicitei nem expus dados sensíveis?
- [ ] Informei próximo passo claramente?
- [ ] Escalonei com evidências completas quando necessário?

---

## 5. Matriz rápida N1 / N2 / N3

| Tipo de solicitação | Nível típico | Observação |
|---|---|---|
| Redefinir senha / orientação de login/MFA | N1 | Orientar; não executar ação sensível sem processo |
| Conta bloqueada/inativa | N1/N2 | Orientar; reativação depende de admin/processo |
| Dúvida de uso e-mail/ERP/VPN/Office | N1 | Configuração básica e passo a passo |
| Solicitar software homologado/acesso padrão | N1 | Registrar solicitação; instalação/acesso segue fluxo |
| Verificação inicial rede/impressora/periférico | N1 | Sem dano físico; escalar se persistir |
| Defeito persistente, hardware, rede complexa | N2 | Intervenção técnica |
| Acesso privilegiado/restrito, aprovação especial | N3 | Requer aprovação e controle |

---

## 6. Modelo de registro no chamado

```text
Solicitante:
Contato/Unidade/Setor:
Serviço:
Tipo: Dúvida / Defeito
Resumo:
Impacto (quem/quantos/bloqueio):
Início/Frequência:
Mensagem de erro:
Testes realizados pelo N1:
Resultado dos testes:
Contorno:
Evidências anexadas:
Próximo passo / Escalonamento:
```
