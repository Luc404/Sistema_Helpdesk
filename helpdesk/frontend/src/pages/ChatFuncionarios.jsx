import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';

import { ROLE_LABEL, rotaInicial, useAuth } from '../context/auth-context';
import { extrairErro, useRequisicao } from '../hooks/useRequisicao';
import { chatService } from '../services/chatService';
import { SidebarLayout } from './SidebarLayout';

const formatarHora = (valor) => {
  const data = new Date(valor);
  if (Number.isNaN(data.getTime())) return '';
  return data.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
};

const iniciais = (nome = '') =>
  nome
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((parte) => parte[0])
    .join('')
    .toUpperCase();

const ordenarMensagens = (mensagens) =>
  [...mensagens].sort((a, b) => {
    const dataA = new Date(a.data_envio).getTime();
    const dataB = new Date(b.data_envio).getTime();
    return dataA === dataB ? a.id - b.id : dataA - dataB;
  });

export const ChatFuncionarios = () => {
  const { usuario } = useAuth();
  const navigate = useNavigate();

  const carregarContatos = useCallback(() => chatService.listarContatos(), []);
  const carregarGrupos = useCallback(() => chatService.listarGrupos(), []);

  const contatosRequisicao = useRequisicao(carregarContatos);
  const gruposRequisicao = useRequisicao(carregarGrupos);

  const contatos = contatosRequisicao.dados || [];
  const grupos = gruposRequisicao.dados || [];

  const [grupoAtual, setGrupoAtual] = useState(null);
  const grupoId = grupoAtual?.id ?? null;

  const carregarHistorico = useCallback(async () => {
    if (grupoId) return chatService.listarMensagensGrupo(grupoId);
    return chatService.listar();
  }, [grupoId]);

  const historicoRequisicao = useRequisicao(carregarHistorico, [grupoId]);
  const [mensagensRecebidas, setMensagensRecebidas] = useState([]);

  const mensagens = useMemo(() => {
    const vistas = new Set();
    return ordenarMensagens(
      [...(historicoRequisicao.dados || []), ...mensagensRecebidas].filter((mensagem) => {
        if (vistas.has(mensagem.id)) return false;
        vistas.add(mensagem.id);
        return true;
      }),
    );
  }, [historicoRequisicao.dados, mensagensRecebidas]);

  const carregandoMensagens = historicoRequisicao.carregando;
  const erroMensagens = historicoRequisicao.erro;

  const [texto, setTexto] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [erroEnvio, setErroEnvio] = useState('');
  const [conectado, setConectado] = useState(false);
  const [acessoNegado, setAcessoNegado] = useState(false);

  const [emailContato, setEmailContato] = useState('');
  const [erroContato, setErroContato] = useState('');
  const [salvandoContato, setSalvandoContato] = useState(false);

  const [nomeGrupo, setNomeGrupo] = useState('');
  const [descricaoGrupo, setDescricaoGrupo] = useState('');
  const [emailsGrupo, setEmailsGrupo] = useState('');
  const [selecionados, setSelecionados] = useState([]);
  const [erroGrupo, setErroGrupo] = useState('');
  const [criandoGrupo, setCriandoGrupo] = useState(false);

  const [emailParticipante, setEmailParticipante] = useState('');
  const [erroParticipante, setErroParticipante] = useState('');
  const [adicionandoParticipante, setAdicionandoParticipante] = useState(false);

  const socketRef = useRef(null);
  const corpoRef = useRef(null);

  const adicionarMensagem = useCallback((mensagem) => {
    setMensagensRecebidas((anteriores) => {
      if (anteriores.some((item) => item.id === mensagem.id)) return anteriores;
      return [...anteriores, mensagem];
    });
  }, []);

  useEffect(() => {
    const corpo = corpoRef.current;
    if (corpo) corpo.scrollTop = corpo.scrollHeight;
  }, [mensagens.length]);

  useEffect(() => {
    let cancelado = false;
    let timer = null;
    let socket = null;
    let tentativas = 0;

    const conectar = () => {
      if (cancelado) return;

      socket = chatService.conectar(grupoId);
      socketRef.current = socket;

      socket.onopen = () => {
        if (cancelado) return;
        tentativas = 0;
        setAcessoNegado(false);
        setConectado(true);
      };

      socket.onmessage = (evento) => {
        try {
          const pacote = JSON.parse(evento.data);
          if (pacote.tipo !== 'mensagem' || !pacote.mensagem) return;

          const mensagemGrupo = grupoId ? pacote.grupo_id === grupoId : pacote.grupo_id == null;
          if (!mensagemGrupo) return;

          adicionarMensagem(pacote.mensagem);
        } catch {
          return;
        }
      };

      socket.onerror = () => {
        if (socket && socket.readyState !== WebSocket.CLOSED) socket.close();
      };

      socket.onclose = (evento) => {
        if (cancelado) return;

        setConectado(false);

        if (evento.code === 1008) {
          setAcessoNegado(true);
          return;
        }

        const espera = Math.min(30000, 1000 * 2 ** tentativas);
        tentativas += 1;
        timer = window.setTimeout(conectar, espera);
      };
    };

    conectar();

    return () => {
      cancelado = true;
      if (timer) window.clearTimeout(timer);
      if (socket && socket.readyState !== WebSocket.CLOSED) socket.close();
      socketRef.current = null;
    };
  }, [grupoId, adicionarMensagem]);

  const selecionarGrupo = (grupo) => {
    setGrupoAtual(grupo);
    setMensagensRecebidas([]);
    setTexto('');
    setErroEnvio('');
    setErroParticipante('');
    setEmailParticipante('');
  };

  const selecionarGeral = () => {
    setGrupoAtual(null);
    setMensagensRecebidas([]);
    setTexto('');
    setErroEnvio('');
    setErroParticipante('');
    setEmailParticipante('');
  };

  const enviarMensagem = async (evento) => {
    evento.preventDefault();
    const conteudo = texto.trim();
    if (!conteudo) return;

    setEnviando(true);
    setErroEnvio('');

    try {
      const mensagem = grupoId
        ? await chatService.enviarMensagemGrupo(grupoId, conteudo)
        : await chatService.enviar(conteudo);
      adicionarMensagem(mensagem);
      setTexto('');
    } catch (falha) {
      setErroEnvio(extrairErro(falha));
    } finally {
      setEnviando(false);
    }
  };

  const adicionarContato = async (evento) => {
    evento.preventDefault();
    const email = emailContato.trim();
    if (!email) return;

    setSalvandoContato(true);
    setErroContato('');

    try {
      await chatService.adicionarContato(email);
      setEmailContato('');
      contatosRequisicao.recarregar();
    } catch (falha) {
      setErroContato(extrairErro(falha));
    } finally {
      setSalvandoContato(false);
    }
  };

  const removerContato = async (contato) => {
    setErroContato('');
    try {
      await chatService.removerContato(contato.id);
      setSelecionados((anteriores) =>
        anteriores.filter((id) => id !== contato.contato_id),
      );
      contatosRequisicao.recarregar();
    } catch (falha) {
      setErroContato(extrairErro(falha));
    }
  };

  const alternarSelecao = (contatoId) => {
    setSelecionados((anteriores) =>
      anteriores.includes(contatoId)
        ? anteriores.filter((id) => id !== contatoId)
        : [...anteriores, contatoId],
    );
  };

  const criarGrupo = async (evento) => {
    evento.preventDefault();
    setErroGrupo('');

    if (!nomeGrupo.trim()) {
      setErroGrupo('Informe o nome do grupo.');
      return;
    }

    const emailsSelecionados = selecionados
      .map((id) => contatos.find((contato) => contato.contato_id === id)?.email)
      .filter(Boolean);
    const emailsDigitados = emailsGrupo
      .split(/[,;\s]+/)
      .map((email) => email.trim().toLowerCase())
      .filter(Boolean);
    const emails = [...new Set([...emailsSelecionados, ...emailsDigitados])];

    if (!emails.length) {
      setErroGrupo('Selecione contatos ou informe e-mails para criar o grupo.');
      return;
    }

    setCriandoGrupo(true);

    try {
      const grupo = await chatService.criarGrupo({
        nome: nomeGrupo.trim(),
        descricao: descricaoGrupo.trim() || undefined,
        emails,
      });
      setNomeGrupo('');
      setDescricaoGrupo('');
      setEmailsGrupo('');
      setSelecionados([]);
      gruposRequisicao.recarregar();
      selecionarGrupo(grupo);
    } catch (falha) {
      setErroGrupo(extrairErro(falha));
    } finally {
      setCriandoGrupo(false);
    }
  };

  const adicionarParticipante = async (evento) => {
    evento.preventDefault();
    if (!grupoId || !emailParticipante.trim()) return;

    setAdicionandoParticipante(true);
    setErroParticipante('');

    try {
      const atualizado = await chatService.adicionarParticipante(
        grupoId,
        emailParticipante.trim(),
      );
      setGrupoAtual(atualizado);
      setEmailParticipante('');
      gruposRequisicao.recarregar();
    } catch (falha) {
      setErroParticipante(extrairErro(falha));
    } finally {
      setAdicionandoParticipante(false);
    }
  };

  const sairDoGrupo = async () => {
    if (!grupoId) return;

    try {
      await chatService.sairGrupo(grupoId);
      selecionarGeral();
      gruposRequisicao.recarregar();
    } catch (falha) {
      setErroParticipante(extrairErro(falha));
    }
  };

  const sairDasConversas = () => {
    navigate(usuario ? rotaInicial(usuario.role, usuario.eh_gestor) : '/home');
  };

  const tituloConversa = grupoAtual ? grupoAtual.nome : 'Sala geral';
  const subtituloConversa = grupoAtual
    ? `${grupoAtual.participantes.length} participantes`
    : 'Usuários, técnicos e administradores';

  return (
    <SidebarLayout>
      <div className="d-flex flex-column gap-3">
        <div className="d-flex flex-column flex-sm-row justify-content-between align-items-sm-center gap-3">
          <div>
            <span className="bg-secondary text-white px-5 py-2 rounded-pill fw-bold fs-5">
              Conversas
            </span>
            <p className="text-muted small mb-0 mt-2">
              Converse com a equipe, organize grupos e gerencie seus contatos.
            </p>
          </div>
          <button
            type="button"
            className="btn btn-outline-secondary rounded-pill fw-bold px-4"
            onClick={sairDasConversas}
          >
            <i className="bi bi-box-arrow-right me-2"></i>
            Sair das conversas
          </button>
        </div>

        <div
          className="card border-0 shadow-sm overflow-hidden"
          style={{ height: 'calc(100vh - 13rem)', minHeight: '28rem' }}
        >
          <div className="row g-0 h-100">
            <aside
              className="col-12 col-lg-4 col-xl-3 border-end bg-white d-flex flex-column"
              style={{ height: '100%', minHeight: 0, overflow: 'hidden' }}
            >
              <div className="p-3 border-bottom">
                <button
                  type="button"
                  className={`btn rounded-pill w-100 fw-bold ${
                    !grupoAtual ? 'btn-secondary' : 'btn-outline-secondary'
                  }`}
                  onClick={selecionarGeral}
                >
                  <i className="bi bi-people me-2"></i>
                  Sala geral
                </button>
              </div>

              <div
                className="p-3 border-bottom d-flex flex-column"
                style={{ flex: '1 1 45%', minHeight: 0, overflowY: 'auto', overscrollBehavior: 'contain', WebkitOverflowScrolling: 'touch' }}
              >
                <div className="d-flex justify-content-between align-items-center mb-3">
                  <h6 className="fw-bold text-secondary mb-0">
                    <i className="bi bi-chat-square-text me-2"></i>
                    Grupos
                  </h6>
                  <span className="badge text-bg-secondary rounded-pill">{grupos.length}</span>
                </div>

                {gruposRequisicao.erro && (
                  <div className="alert alert-danger py-2 small" role="alert">
                    {extrairErro(gruposRequisicao.erro)}
                  </div>
                )}

                {grupos.length === 0 && (
                  <p className="text-muted small text-center py-2 mb-3">
                    Você ainda não participa de nenhum grupo.
                  </p>
                )}

                <div className="list-group list-group-flush mb-3">
                  {grupos.map((grupo) => (
                    <button
                      key={grupo.id}
                      type="button"
                      className={`list-group-item list-group-item-action rounded-3 mb-2 border-0 px-3 py-2 ${
                        grupoId === grupo.id ? 'active' : 'bg-light'
                      }`}
                      onClick={() => selecionarGrupo(grupo)}
                    >
                      <div className="d-flex align-items-center gap-2">
                        <i className="bi bi-people-fill"></i>
                        <span className="fw-semibold text-truncate">{grupo.nome}</span>
                      </div>
                      <small className={grupoId === grupo.id ? 'text-white-50' : 'text-muted'}>
                        {grupo.participantes.length} participantes
                      </small>
                    </button>
                  ))}
                </div>

                <form onSubmit={criarGrupo} className="bg-light rounded-3 p-3 border">
                  <div className="form-label small fw-bold text-secondary mb-2">
                    <i className="bi bi-plus-circle me-2"></i>
                    Criar novo grupo
                  </div>
                  <input
                    type="text"
                    className="form-control form-control-sm rounded-pill border-0 shadow-sm mb-2"
                    placeholder="Nome do grupo"
                    value={nomeGrupo}
                    onChange={(evento) => setNomeGrupo(evento.target.value)}
                    maxLength={100}
                  />
                  <input
                    type="text"
                    className="form-control form-control-sm rounded-pill border-0 shadow-sm mb-2"
                    placeholder="Descrição (opcional)"
                    value={descricaoGrupo}
                    onChange={(evento) => setDescricaoGrupo(evento.target.value)}
                    maxLength={255}
                  />
                  <textarea
                    className="form-control form-control-sm rounded-3 border-0 shadow-sm mb-2"
                    rows={2}
                    placeholder="E-mails separados por vírgula"
                    value={emailsGrupo}
                    onChange={(evento) => setEmailsGrupo(evento.target.value)}
                  />
                  <small className="text-muted d-block mb-2">
                    Ou marque contatos da lista abaixo.
                  </small>
                  {erroGrupo && (
                    <div className="alert alert-danger py-2 small" role="alert">
                      {erroGrupo}
                    </div>
                  )}
                  <button
                    type="submit"
                    disabled={criandoGrupo}
                    className="btn btn-secondary btn-sm rounded-pill w-100 fw-bold"
                  >
                    {criandoGrupo ? 'Criando...' : 'Criar grupo'}
                  </button>
                </form>
              </div>

              <div
                className="p-3 pb-4 border-top bg-white d-flex flex-column"
                style={{ flex: '1 1 55%', minHeight: 0, overflowY: 'auto', overscrollBehavior: 'contain', WebkitOverflowScrolling: 'touch' }}
              >
                <div className="d-flex justify-content-between align-items-center mb-3">
                  <h6 className="fw-bold text-secondary mb-0">
                    <i className="bi bi-person-lines-fill me-2"></i>
                    Contatos
                  </h6>
                  <span className="badge text-bg-secondary rounded-pill">{contatos.length}</span>
                </div>

                <form onSubmit={adicionarContato} className="input-group input-group-sm mb-2">
                  <input
                    type="email"
                    className="form-control rounded-pill-start border-0 bg-light shadow-none"
                    placeholder="E-mail do contato"
                    value={emailContato}
                    onChange={(evento) => setEmailContato(evento.target.value)}
                    required
                  />
                  <button
                    type="submit"
                    disabled={salvandoContato}
                    className="btn btn-secondary rounded-pill-end px-3"
                    title="Adicionar contato"
                  >
                    <i className="bi bi-person-plus"></i>
                  </button>
                </form>

                {erroContato && (
                  <div className="alert alert-danger py-2 small" role="alert">
                    {erroContato}
                  </div>
                )}

                {contatosRequisicao.erro && !erroContato && (
                  <div className="alert alert-danger py-2 small" role="alert">
                    {extrairErro(contatosRequisicao.erro)}
                  </div>
                )}

                {contatos.length === 0 && (
                  <p className="text-muted small text-center mb-0">
                    Nenhum contato adicionado ainda.
                  </p>
                )}

                {contatos.map((contato) => (
                  <div
                    key={contato.id}
                    className="d-flex align-items-center gap-2 bg-light rounded-3 p-2 mb-2"
                  >
                    <div
                      className="rounded-circle bg-secondary text-white d-flex align-items-center justify-content-center fw-bold flex-shrink-0"
                      style={{ width: '32px', height: '32px', fontSize: '0.7rem' }}
                    >
                      {iniciais(contato.apelido || contato.nome)}
                    </div>
                    <div className="flex-grow-1 overflow-hidden">
                      <div className="small fw-bold text-truncate">
                        {contato.apelido || contato.nome}
                      </div>
                      <div className="text-muted small text-truncate">{contato.email}</div>
                    </div>
                    <button
                      type="button"
                      className={`btn btn-sm rounded-pill px-2 ${
                        selecionados.includes(contato.contato_id)
                          ? 'btn-secondary'
                          : 'btn-outline-secondary'
                      }`}
                      title="Selecionar para novo grupo"
                      onClick={() => alternarSelecao(contato.contato_id)}
                    >
                      <i className="bi bi-plus-lg"></i>
                    </button>
                    <button
                      type="button"
                      className="btn btn-sm btn-outline-danger rounded-pill px-2"
                      title="Remover contato"
                      onClick={() => removerContato(contato)}
                    >
                      <i className="bi bi-x-lg"></i>
                    </button>
                  </div>
                ))}
              </div>
            </aside>

            <section
              className="col-12 col-lg-8 col-xl-9 d-flex flex-column bg-light"
              style={{ height: '100%', minHeight: 0, overflow: 'hidden' }}
            >
              <header className="p-3 border-bottom bg-white d-flex flex-column flex-sm-row justify-content-between align-items-sm-center gap-3">
                <div className="d-flex align-items-center gap-3">
                  <div
                    className="rounded-circle bg-secondary text-white d-flex align-items-center justify-content-center flex-shrink-0"
                    style={{ width: '44px', height: '44px', fontSize: '1.1rem' }}
                  >
                    <i className={grupoAtual ? 'bi bi-people-fill' : 'bi bi-chat-dots-fill'}></i>
                  </div>
                  <div>
                    <h5 className="fw-bold text-secondary mb-0">{tituloConversa}</h5>
                    <small className="text-muted">{subtituloConversa}</small>
                  </div>
                </div>

                <div className="d-flex align-items-center gap-2 flex-wrap">
                  <span className={`badge rounded-pill ${conectado ? 'text-bg-success' : acessoNegado ? 'text-bg-warning' : 'text-bg-secondary'}`}>
                    <i className={`bi ${conectado ? 'bi-wifi' : 'bi-wifi-off'} me-1`}></i>
                    {conectado ? 'ao vivo' : acessoNegado ? 'sem acesso' : 'reconectando'}
                  </span>
                  {grupoAtual && (
                    <>
                      <button
                        type="button"
                        className="btn btn-sm btn-outline-secondary rounded-pill fw-bold"
                        onClick={sairDoGrupo}
                      >
                        <i className="bi bi-door-open me-1"></i>
                        Sair do grupo
                      </button>
                      <details className="w-100">
                        <summary className="small text-secondary">Ver participantes</summary>
                        <div className="small mt-2">
                          {grupoAtual.participantes.map((participante) => (
                            <div key={participante.id} className="text-muted">
                              {participante.nome} · {ROLE_LABEL[participante.role] || participante.role}
                            </div>
                          ))}
                        </div>
                      </details>
                      <form onSubmit={adicionarParticipante} className="input-group input-group-sm w-100">
                        <input
                          type="email"
                          className="form-control rounded-pill-start border-0 bg-light shadow-none"
                          placeholder="Adicionar participante por e-mail"
                          value={emailParticipante}
                          onChange={(evento) => setEmailParticipante(evento.target.value)}
                          required
                        />
                        <button
                          type="submit"
                          disabled={adicionandoParticipante}
                          className="btn btn-secondary rounded-pill-end px-3"
                        >
                          <i className="bi bi-person-plus"></i>
                        </button>
                      </form>
                      {erroParticipante && (
                        <div className="alert alert-danger py-2 small w-100 mb-0" role="alert">
                          {erroParticipante}
                        </div>
                      )}
                    </>
                  )}
                </div>
              </header>

              <div
                ref={corpoRef}
                className="flex-grow-1 overflow-auto p-3 p-md-4"
                style={{ minHeight: 0, overscrollBehavior: 'contain', WebkitOverflowScrolling: 'touch' }}
              >
                {erroMensagens && (
                  <div className="alert alert-danger py-2 small" role="alert">
                    {erroMensagens}
                  </div>
                )}

                {carregandoMensagens && (
                  <div className="text-center text-muted py-5">
                    <div className="spinner-border text-secondary" role="status">
                      <span className="visually-hidden">Carregando...</span>
                    </div>
                  </div>
                )}

                {!carregandoMensagens && mensagens.length === 0 && (
                  <div className="text-center text-muted py-5">
                    <div className="fs-1 mb-2">
                      <i className="bi bi-chat-square-text"></i>
                    </div>
                    <p className="mb-0">Nenhuma mensagem ainda. Inicie a conversa!</p>
                  </div>
                )}

                {!carregandoMensagens &&
                  mensagens.map((mensagem) => {
                    const propria = mensagem.autor_id === usuario?.id;

                    return (
                      <div
                        key={`${mensagem.id}-${mensagem.grupo_id ?? 'geral'}`}
                        className={`d-flex mb-3 ${propria ? 'justify-content-end' : 'justify-content-start'}`}
                      >
                        <div
                          className={`rounded-4 px-3 py-2 shadow-sm ${
                            propria ? 'bg-secondary text-white' : 'bg-white border'
                          }`}
                          style={{ maxWidth: '78%' }}
                        >
                          <div className="d-flex justify-content-between align-items-center gap-3 mb-1">
                            <span className={`small fw-bold ${propria ? 'text-white' : 'text-primary'}`}>
                              {mensagem.autor_nome}
                              <span className={`badge ms-2 ${propria ? 'text-bg-light' : 'text-bg-secondary'}`}>
                                {ROLE_LABEL[mensagem.autor_role] || mensagem.autor_role}
                              </span>
                            </span>
                            <small className={propria ? 'text-white-50' : 'text-muted'}>
                              {formatarHora(mensagem.data_envio)}
                            </small>
                          </div>
                          <div style={{ whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>
                            {mensagem.conteudo}
                          </div>
                        </div>
                      </div>
                    );
                  })}
              </div>

              <form onSubmit={enviarMensagem} className="p-3 border-top bg-white">
                {erroEnvio && (
                  <div className="alert alert-danger py-2 small" role="alert">
                    {erroEnvio}
                  </div>
                )}
                <div className="input-group">
                  <textarea
                    className="form-control rounded-pill-start border-0 bg-light shadow-none px-3 py-2"
                    rows={1}
                    maxLength={2000}
                    placeholder={`Escreva para ${tituloConversa}...`}
                    value={texto}
                    onChange={(evento) => setTexto(evento.target.value)}
                    onKeyDown={(evento) => {
                      if (evento.key === 'Enter' && !evento.shiftKey) {
                        evento.preventDefault();
                        evento.currentTarget.form.requestSubmit();
                      }
                    }}
                  />
                  <button
                    type="submit"
                    disabled={enviando}
                    className="btn btn-secondary rounded-pill-end px-4 fw-bold"
                  >
                    {enviando ? (
                      <span className="spinner-border spinner-border-sm" aria-hidden="true"></span>
                    ) : (
                      <i className="bi bi-send-fill"></i>
                    )}
                  </button>
                </div>
                <small className="text-muted d-block mt-2">
                  Enter envia · Shift + Enter quebra linha · não compartilhe senhas.
                </small>
              </form>
            </section>
          </div>
        </div>
      </div>
    </SidebarLayout>
  );
};
