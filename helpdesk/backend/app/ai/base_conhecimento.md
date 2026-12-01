# Base de Conhecimento do HelpDesk

O HelpDesk The Robbins é um sistema de abertura e acompanhamento de chamados
de suporte. Usuários abrem chamados, técnicos atendem a fila e administradores
gerenciam unidades, setores e o acompanhamento em tempo real.

## Como abrir um chamado

1. Entre no sistema com seu e-mail e senha.
2. No menu lateral, clique em "Novo chamado".
3. Preencha o título, o serviço, a unidade, o tipo de problema e a descrição.
4. Se quiser, marque usuários em cópia para acompanharem o chamado.
5. Clique em "Enviar".

A prioridade não é escolhida pelo usuário nem pelo técnico. Ela é definida
automaticamente pela inteligência artificial a partir do título, da descrição,
do tipo de problema e do serviço selecionado.

## Dúvida ou defeito

- Dúvida: o usuário precisa de orientação, informação ou treinamento.
- Defeito: algo não funciona como deveria, como erro, lentidão ou falha.

Uma dúvida pode ter prioridade alta se estiver bloqueando uma atividade
crítica. O tipo de problema é apenas um dos sinais usados pela IA.

## Prioridades

- Alta: sistema, rede, servidor, banco ou e-mail corporativo parado; vários
  usuários afetados; risco de segurança ou perda de dados; atividade crítica
  bloqueada sem contorno.
- Média: um usuário ou poucos afetados com prejuízo relevante; defeito com
  contorno temporário; dúvida que bloqueia uma tarefa; prazo próximo.
- Baixa: dúvida simples, informação, treinamento, melhoria ou ajuste visual;
  não bloqueia o trabalho e não tem prazo crítico.

A prioridade e a justificativa da IA aparecem nos detalhes do chamado. Se a
IA estiver indisponível, o sistema usa regras de fallback e registra que a
classificação foi feita por regras.

## Status do chamado

- Aberto: chamado registrado e aguardando atendimento.
- Aguardando validação: o técnico marcou o chamado como concluído e o
  solicitante precisa confirmar a resolução.
- Concluído: o solicitante validou a conclusão; atendimento finalizado.
- Cancelado: chamado encerrado sem atendimento.

## Acompanhar meus chamados

No menu lateral, clique em "Meus chamados". A lista mostra os chamados que
você abriu e também aqueles em que você foi incluído em cópia. Clique em uma
linha para ver os detalhes.

## Usuários em cópia

Ao abrir um chamado, é possível marcar outros usuários para acompanharem.
Eles conseguem visualizar o chamado, mas não se tornam responsáveis por ele.

## Técnicos e fila de atendimento

Técnicos acessam "Chamados Técnico". A fila é ordenada com prioridade alta
primeiro e, dentro de cada prioridade, pelos chamados mais recentes. O técnico
pode alterar o status, mas não pode alterar a prioridade definida pela IA.

## Administradores

Administradores acessam o "Painel" para acompanhar os chamados em tempo real.
Também gerenciam unidades, setores, serviços e convites.

## Lotação e área de atuação dos técnicos

Ao convidar um funcionário como técnico, o administrador informa
obrigatoriamente a unidade, o setor e a área de atuação. A área de atuação é
o serviço no qual o técnico irá realizar seus atendimentos nos chamados.

Esses dados são gravados no cadastro do técnico e aparecem no perfil dele.
Quando o setor não é informado, o sistema usa "Suporte de TI" como padrão.
A unidade padrão dos cadastros sem informação é a "Matriz".

Técnicos enxergam a fila de chamados e podem alterar o status, mas não a
prioridade nem a lotação definida pelo administrador.

## Serviços

Os serviços cadastrados aparecem na tela inicial e no formulário "Novo
chamado". Cada chamado é vinculado a um serviço, que também representa a área
de atuação dos técnicos. Se não houver um serviço adequado, descreva o caso
no chamado para a equipe analisar.

## Unidades e setores

- Unidade: local físico relacionado ao usuário ou ao chamado, como a matriz
  ou uma filial.
- Setor: departamento do usuário, como Suporte de TI, Financeiro ou RH.

## Redefinir senha

1. Na tela de login, clique em "Esqueceu a senha?".
2. Informe seu e-mail.
3. Abra o link recebido por e-mail; ele abre a tela de redefinição em uma nova aba.
4. Defina uma nova senha com pelo menos 6 caracteres.

O token vale 120 minutos e é de uso único. Se expirar, gere outro na mesma
tela. A confirmação de envio é a mesma para e-mails cadastrados ou não, para
não revelar quais contas existem.

## O que o assistente virtual faz

O assistente ajuda a resolver dúvidas do dia a dia: como abrir e acompanhar
chamados, o que fazer quando algo não aparece ou dá erro, como agir quando o
chamado está parado, como funciona a prioridade e como recuperar o acesso. Ele
não altera chamados, não define prioridade manualmente e não executa ações.
Quando a resposta não estiver na base, ele orienta a usar "Conversas" ou abrir
um chamado.

## Não consigo acessar minha conta

1. Confira se o e-mail e a senha estão corretos.
2. Use a opção "Esqueceu a senha?" na tela de login.
3. Se o e-mail não for reconhecido, procure o administrador para conferir seu
   cadastro.
4. Nunca envie sua senha para o assistente ou para outra pessoa.

## Acompanhamento e prazos

O status do chamado é atualizado pelo técnico responsável em "Meus chamados" ou
na fila de atendimento. O sistema não define prazo de resolução automaticamente
e o assistente não pode prometer datas. Para urgência, descreva no chamado o
impacto real e quem está afetado.

## Conversas entre funcionários

No menu lateral, clique em "Conversas" para usar o chat interno da equipe.
Usuários, técnicos e administradores participam da mesma sala geral e podem
trocar mensagens em tempo real sem sair do HelpDesk.

O chat interno é para conversa e alinhamento rápido. Para registrar um problema
que precisa de atendimento, continue abrindo um chamado em "Novo chamado".
Não compartilhe senhas, tokens ou dados confidenciais nesse canal.

## Contato com o suporte

O canal principal é a abertura de um chamado em "Novo chamado". Descreva o
problema, o serviço, a unidade e o impacto para agilizar o atendimento. Para
alinhar algo rapidamente com a equipe, use também "Conversas" no menu lateral.

## Não consigo abrir um chamado

Confira se você está logado e se o menu "Novo chamado" aparece na sua sidebar.
O formulário precisa de título, serviço, unidade, tipo de problema (dúvida ou
defeito) e descrição. Se o serviço ou a unidade não aparecerem na lista, quem
pode cadastrar é o técnico (serviços) ou o administrador (unidades). Depois de
enviar, o chamado aparece em "Meus chamados". Se ainda der erro, use "Conversas"
e informe o que aconteceu; o assistente não envia chamados por você.

## Meu chamado está parado ou demorando

Abra "Meus chamados" e veja o status. "Aberto" significa que está aguardando
atendimento; "Aguardando validação" significa que o técnico marcou como
concluído e espera a sua confirmação. O sistema não define prazo automático de
resolução e o assistente não consegue mover chamados. Se passou tempo sem
mudança, use "Conversas" para alinhar com a equipe. Para casos críticos,
registre no chamado o impacto real e quantas pessoas estão afetadas.

## A prioridade está errada

A prioridade aparece nos detalhes do chamado junto com a justificativa. Ela é
automática: ninguém muda manualmente, nem escrevendo apenas "urgente". A IA
avalia título, descrição, tipo de problema e serviço. Se o impacto real for
maior do que o registrado, explique em "Conversas" ou registre uma nova
solicitação descrevendo o bloqueio, a abrangência e se existe contorno.

## Quem pode mudar o status

O técnico marca o chamado como concluído nos detalhes do chamado. Ele passa a
"Aguardando validação" e só vira "Concluído" quando o solicitante confirma a
resolução (ou volta para "Aberto" se o solicitante recusar). Usuário comum não
altera o status; apenas acompanha em "Meus chamados". Essa alteração não muda a
prioridade.

## Serviço, unidade ou setor não aparece

Serviços são cadastrados pelo técnico na tela "Serviços". Unidades e setores
são cadastrados pelo administrador no Painel. Se faltar uma opção no formulário
de chamado ou no convite, peça ao responsável para cadastrar. O cadastro
público de usuário não cria serviços, unidades nem setores.

## Não vejo o chamado de outra pessoa

Usuário comum enxerga somente os chamados que abriu e aqueles em que foi marcado
em cópia. Técnicos e administradores veem a fila completa. Se você precisa
acompanhar um caso de colega, peça para ser incluído em cópia ou procure a
equipe em "Conversas".

## Segurança e privacidade

- Nunca compartilhe sua senha.
- O assistente virtual não acessa dados de outros usuários.
- O assistente não altera chamados, prioridades, status ou permissões.
- Para qualquer ação no sistema, use as telas próprias do HelpDesk.

## Limitações do assistente virtual

O assistente responde dúvidas com base nesta base de conhecimento e, quando
autorizado, no contexto de um chamado do próprio usuário. Ele não substitui
o atendimento técnico. Se a resposta não estiver disponível, abra um chamado
para que a equipe possa analisar o caso.

## Perguntas rápidas

- "Prioridade alta": sistema parado, vários usuários afetados, risco de
  segurança ou perda de dados, atividade crítica sem contorno.
- "Prioridade média": impacto relevante em poucos usuários, defeito com
  contorno ou dúvida que bloqueia tarefa.
- "Prioridade baixa": informação, treinamento, melhoria ou ajuste visual sem
  bloqueio.
- "A palavra urgente": sozinha não altera a prioridade; é preciso descrever o
  impacto real.
- "Posso mudar a prioridade?": não. Ela é automática.
- "Posso mudar o status?": o técnico pode, pelo select da fila ou dos detalhes.
- "Prazo": o sistema não promete datas nem define SLA automático.
- "Cadastro": na tela de login, clique em "Registrar-se".
- "Esqueci a senha": use "Esqueceu a senha?" na tela de login.
- "Contato": abra um chamado em "Novo chamado".
