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

O assistente ajuda a resolver dúvidas do dia a dia e também orienta procedimentos
padrão de N1: abertura e acompanhamento de chamados, status e prioridade,
redefinição de senha, desbloqueio de conta, problemas de login/MFA, uso básico
de e-mail, ERP, VPN e pacote Office, solicitações padrão de acesso ou instalação
de softwares homologados, e verificações iniciais de rede, impressora ou
periféricos. Ele orienta passo a passo, mas não executa ações reais no sistema
(não cria conta, não redefine senha, não instala software, não altera chamados).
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

## Redefinição de senha, desbloqueio de conta e problemas de login/MFA

- Redefinição de senha: na tela de login, clique em "Esqueceu a senha?", informe seu e-mail, abra o link recebido (válido por 120 minutos, uso único) e defina uma nova senha com pelo menos 6 caracteres.
- Senha expirada ou esquecida: use o fluxo "Esqueceu a senha?". Não compartilhe senha com ninguém.
- Conta bloqueada ou inativa: confirme se o e-mail está correto e se a conta está ativa. Se estiver bloqueada/inativa, procure o administrador para reativação; o assistente não reativa contas.
- Erro de login: verifique Caps Lock, e-mail digitado, conexão com a internet e tente redefinir a senha. Se houver mensagem de conta inativa, contate o administrador.
- MFA/autenticação em dois fatores: confirme horário do celular, código correto e app autenticador atualizado. Se trocou de aparelho ou perdeu acesso ao MFA, abra um chamado ou procure o administrador para redefinição segura de MFA, com validação de identidade.
- O assistente orienta esses passos, mas não executa reset de senha, desbloqueio ou alteração de MFA.

## Dúvidas de uso e configurações básicas (e-mail, ERP, VPN, pacote Office)

- E-mail (Outlook/Office 365): verifique login, conexão, caixa cheia, pasta spam/lixo eletrônico e regras de encaminhamento. Para configurar, use as credenciais corporativas e o app oficial; em caso de erro persistente, registre chamado com print e horário.
- ERP (sistema interno): confirme login, perfil de acesso e módulo correto. Para dúvidas de uso, descreva a tela/campo e a ação desejada. Para erro do sistema, informe mensagem, horário e passos para reproduzir.
- VPN: confirme internet ativa, credenciais, servidor/endereço correto e app atualizado. Teste desconectar/conectar; se falhar, colete mensagem de erro e abra chamado.
- Pacote Office (Word, Excel, Teams, OneDrive): verifique se está logado com conta corporativa, atualização do app e conexão. Para Teams, confira microfone/câmera/permissões; para OneDrive, confira sincronização e espaço.
- O assistente pode orientar configuração básica; alterações de permissão, instalação não homologada ou falhas complexas devem virar chamado.

## Solicitações padrão de acesso ou instalação de softwares homologados

- Acesso padrão: descreva qual sistema/recurso precisa, motivo, unidade/setor e prazo. A solicitação deve ser feita por chamado para registro e aprovação quando necessário.
- Software homologado: verifique se o software está na lista aprovada pela empresa. Se estiver homologado, abra chamado solicitando instalação, informando nome do software, versão necessária e justificativa.
- Instalação: o assistente pode orientar como solicitar; a instalação efetiva é feita pela equipe de TI conforme política.
- Acesso privilegiado/restrito (administrador, pasta restrita, servidor, credenciais especiais) não é N1 automático: exige aprovação e atendimento humano (N3).
- Nunca compartilhe credenciais ou solicite bypass de segurança.

## Verificações iniciais de rede, impressora ou periféricos

- Rede/Wi-Fi: confirme se o Wi-Fi está ligado, se está na rede correta, teste outro site/app, reinicie o adaptador e, se possível, teste cabo. Em VPN, valide conexão antes.
- Impressora: verifique energia, cabos/rede, papel, fila de impressão, impressora padrão e mensagens no painel. Reinicie impressora e spooler se orientado pela TI.
- Periféricos (monitor, teclado, mouse, headset): confira conexões, portas USB, baterias, drivers e teste em outra porta/dispositivo.
- Se houver dano físico, cheiro de queimado, peça quebrada ou falha persistente após verificações básicas, abra chamado como defeito para atendimento técnico (N2).
- O assistente orienta verificações iniciais; não executa acesso remoto nem troca hardware.

## Treinamento: Processos e Ferramentas de Helpdesk

- Ferramenta ITSM: abrir chamado com título claro, descrição completa, serviço/unidade corretos e tipo de problema (dúvida/defeito). Acompanhar em "Meus chamados" e responder validações.
- Categorização e prioridade: a prioridade é automática (IA/regras). Descreva impacto real, pessoas afetadas, bloqueio e contorno. Não dependa de palavras como "urgente".
- Gestão de SLA e filas: o sistema não promete SLA automático no assistente; siga os prazos definidos pela operação. Incidente = algo parou/falhou; requisição = pedido novo/serviço.
- Base de Conhecimento (KB): antes de escalar, pesquise artigos/procedimentos, siga script de diagnóstico e registre o que foi testado.
- Critérios de escalonamento N1→N2/N3: escalar para N2 quando houver defeito técnico, hardware, rede complexa, erro persistente ou necessidade de intervenção. Escalar para N3 quando houver acesso privilegiado/restrito, aprovação especial ou responsabilidade administrativa. Sempre incluir evidências: prints, logs, horário, usuário afetado, testes feitos e resultado.

## Treinamento: Conhecimentos Técnicos Fundamentais

- Gestão de acessos e identidade: reset de senha, desbloqueio e MFA exigem validação de identidade. Permissões no AD/Entra ID/Google Workspace seguem política e aprovação; não conceder acesso sem registro.
- Sistemas operacionais e Office: suporte básico a Windows/macOS, Outlook, Teams, OneDrive e navegadores; coletar versão, mensagem de erro e passos reproduzidos.
- Redes e conectividade: diagnóstico inicial de Wi-Fi, cabo, VPN, DNS e testes simples (ipconfig/ifconfig, ping, teste de outro dispositivo). Registrar evidências antes de escalar.
- Periféricos e hardware leve: impressoras, monitores, headsets, teclado/mouse; verificar energia, conexão, driver e configuração padrão.
- Sistemas internos: para ERP/CRM/sistema próprio, registrar módulo, ação, mensagem de erro e impacto no negócio.

## Treinamento: Atendimento ao Cliente e Soft Skills

- Escuta ativa e triagem: transforme "não funciona" em fatos: o que aconteceu, quando começou, quem é afetado, mensagem de erro, o que já foi testado e se há contorno.
- Comunicação não técnica: explique em linguagem simples, confirme entendimento e informe próximo passo.
- Gestão de conflitos: mantenha calma, empatia e foco na solução; não discutir com usuário frustrado. Registre fatos objetivamente no chamado.

## Treinamento: Segurança da Informação e Conformidade

- Engenharia social: valide identidade antes de resetar senha, liberar acesso ou alterar MFA. Desconfie de urgência suspeita e pedidos por canais não oficiais.
- LGPD e dados sensíveis: não solicitar ou expor senha, token, dados pessoais desnecessários, prints com dados sensíveis ou gravações sem necessidade. Compartilhe apenas o mínimo necessário.
- Boas práticas: registrar atendimentos no chamado, seguir princípio do menor privilégio e reportar incidentes de segurança imediatamente.
