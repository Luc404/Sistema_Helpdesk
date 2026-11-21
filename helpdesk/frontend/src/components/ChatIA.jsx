// ============================================
// CHAT DE DÚVIDAS COM IA
// ============================================
// Widget flutuante exibido em todas as telas internas (SidebarLayout).
// As mensagens ficam apenas no estado do componente: não são persistidas.
// O backend aplica autenticação, limites e autorização de contexto.

import { useEffect, useMemo, useRef, useState } from 'react';
import { iaService } from '../services/iaService';
import { extrairErro } from '../hooks/useRequisicao';

const MENSAGEM_INICIAL = {
  papel: 'assistant',
  conteudo:
    'Olá! Sou a Duda, assistente do HelpDesk. Posso conversar sobre chamados, status, prioridade, unidades, setores, técnicos, senha e também sobre o chat "Conversas". Pergunte o que você precisar.',
  sugestoes: [
    'Como abro um chamado?',
    'Meu chamado está parado, e agora?',
    'Não consigo entrar no sistema',
    'Por que a prioridade é baixa?',
  ],
  horario: 'agora',
};

const SUGESTOES_RAPIDAS = MENSAGEM_INICIAL.sugestoes;

const ROTULOS_MODELO = {
  'base-conhecimento': 'base de conhecimento',
  'contexto-do-chamado': 'contexto do chamado',
  regras: 'regras',
  'openai/gpt-oss-20b': 'Groq · IA ativa',
};

const horarioAtual = () =>
  new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });

export const ChatIA = ({
  aberto: abertoControlado,
  aoAlterarAberto,
  ticketId = null,
  aoLimparTicket,
}) => {
  const [abertoInterno, setAbertoInterno] = useState(false);
  const aberto = abertoControlado ?? abertoInterno;

  const alterarAberto = (valor) => {
    const proximo = typeof valor === 'function' ? valor(aberto) : valor;

    if (abertoControlado !== undefined) {
      aoAlterarAberto?.(proximo);
    } else {
      setAbertoInterno(proximo);
    }
  };
  const [mensagens, setMensagens] = useState([MENSAGEM_INICIAL]);
  const [texto, setTexto] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState('');
  const [modoBasico, setModoBasico] = useState(false);
  const [provedorIA, setProvedorIA] = useState('');
  const [ultimaPergunta, setUltimaPergunta] = useState('');

  const fimMensagensRef = useRef(null);
  const campoRef = useRef(null);
  const ticketRef = useRef(ticketId);
  const requisicaoRef = useRef(null);

  useEffect(() => {
    ticketRef.current = ticketId;
    requisicaoRef.current?.abort();
  }, [ticketId]);

  useEffect(() => {
    iaService
      .status()
      .then((status) => {
        setModoBasico(!status.ia_configurada);
        setProvedorIA(status.ia_configurada ? status.provedor : '');
      })
      .catch(() => {
        setModoBasico(true);
        setProvedorIA('');
      });
  }, []);

  useEffect(() => () => {
    const controlador = requisicaoRef.current;
    requisicaoRef.current = null;
    controlador?.abort();
  }, []);

  useEffect(() => {
    if (!aberto) return;
    fimMensagensRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [mensagens, aberto, enviando]);

  useEffect(() => {
    if (aberto) campoRef.current?.focus();
  }, [aberto]);

  useEffect(() => {
    const campo = campoRef.current;
    if (!campo) return;
    campo.style.height = 'auto';
    campo.style.height = `${Math.min(campo.scrollHeight, 110)}px`;
  }, [texto]);

  const sugestoes = useMemo(() => {
    if (mensagens.length === 1) return SUGESTOES_RAPIDAS;

    for (let indice = mensagens.length - 1; indice >= 0; indice -= 1) {
      const mensagem = mensagens[indice];
      if (mensagem.papel === 'assistant' && mensagem.sugestoes?.length) {
        return mensagem.sugestoes;
      }
    }

    return SUGESTOES_RAPIDAS;
  }, [mensagens]);

  const limparConversa = () => {
    setMensagens([MENSAGEM_INICIAL]);
    setTexto('');
    setErro('');
    setUltimaPergunta('');
  };

  const enviar = async (textoForcado, adicionarPergunta = true) => {
    const pergunta = (textoForcado ?? texto).trim();

    if (!pergunta || enviando) return;

    const historico = mensagens.map(({ papel, conteudo }) => ({ papel, conteudo }));

    if (adicionarPergunta) {
      setMensagens((anteriores) => [
        ...anteriores,
        { papel: 'user', conteudo: pergunta, horario: horarioAtual() },
      ]);
      setUltimaPergunta(pergunta);
    }

    setTexto('');
    setErro('');
    setEnviando(true);

    requisicaoRef.current?.abort();
    const controlador = new AbortController();
    requisicaoRef.current = controlador;

    try {
      const resposta = await iaService.chat(
        pergunta,
        historico,
        ticketRef.current ?? undefined,
        controlador.signal,
      );

      if (controlador.signal.aborted) return;

      setMensagens((anteriores) => [
        ...anteriores,
        {
          papel: 'assistant',
          conteudo: resposta.resposta,
          fontes: resposta.fontes,
          modelo: resposta.modelo,
          sugestoes: resposta.sugestoes,
          horario: horarioAtual(),
        },
      ]);
    } catch (falha) {
      if (controlador.signal.aborted) return;

      setModoBasico(true);
      setProvedorIA('');
      setErro(extrairErro(falha));
    } finally {
      if (requisicaoRef.current === controlador) {
        requisicaoRef.current = null;
        setEnviando(false);
      }
    }
  };

  const aoTeclar = (evento) => {
    if (evento.key === 'Enter' && !evento.shiftKey) {
      evento.preventDefault();
      enviar();
    }
  };

  return (
    <div
      className="position-fixed bottom-0 end-0 m-3 d-flex flex-column align-items-end"
      style={{ zIndex: 2000 }}
    >
      {aberto && (
        <div
          className="card shadow-lg mb-2 border-0 overflow-hidden"
          style={{ width: '390px', maxWidth: 'calc(100vw - 2rem)' }}
          role="dialog"
          aria-label="Assistente virtual"
        >
          <div
            className="d-flex justify-content-between align-items-center gap-2 py-2 px-3 text-white"
            style={{ background: 'linear-gradient(120deg, #6c757d, #343a40)' }}
          >
            <span className="fw-bold d-flex align-items-center gap-2">
              <span
                className="d-flex align-items-center justify-content-center rounded-circle bg-white text-secondary"
                style={{ width: '32px', height: '32px' }}
              >
                <i className="bi bi-robot"></i>
              </span>
              <span>
                Assistente IA
                <small className="d-block fw-normal" style={{ fontSize: '0.68rem', opacity: 0.85 }}>
                  HelpDesk The Robbins
                </small>
              </span>
            </span>

            <div className="d-flex flex-wrap align-items-center justify-content-end gap-2">
              {ticketId !== null && (
                <span className="badge text-bg-light d-inline-flex align-items-center gap-1" title="O assistente responderá usando apenas este chamado">
                  <i className="bi bi-ticket-perforated"></i>
                  #{ticketId}
                  {aoLimparTicket && (
                    <button
                      type="button"
                      className="btn-close ms-1"
                      style={{ fontSize: '0.45rem' }}
                      aria-label="Remover contexto do chamado"
                      onClick={aoLimparTicket}
                    ></button>
                  )}
                </span>
              )}
              {modoBasico && (
                <span className="badge text-bg-light" title="Respostas curadas pela base de conhecimento local">
                  modo básico
                </span>
              )}
              {!modoBasico && provedorIA && (
                <span className="badge text-bg-light" title={`Modelo: ${provedorIA}`}>
                  IA ativa
                </span>
              )}
              <button
                type="button"
                className="btn btn-sm btn-outline-light py-0 px-1"
                aria-label="Limpar conversa"
                title="Limpar conversa"
                onClick={limparConversa}
              >
                <i className="bi bi-arrow-counterclockwise"></i>
              </button>
              <button
                type="button"
                className="btn-close btn-close-white"
                aria-label="Fechar assistente"
                onClick={() => alterarAberto(false)}
              ></button>
            </div>
          </div>

          <div
            className="p-3"
            style={{ height: '56vh', maxHeight: '440px', overflowY: 'auto', backgroundColor: '#f8f9fa' }}
            aria-live="polite"
          >
            {mensagens.map((mensagem, indice) => (
              <div
                key={`${mensagem.papel}-${indice}`}
                className={`d-flex mb-3 gap-2 ${
                  mensagem.papel === 'user' ? 'flex-row-reverse' : ''
                }`}
              >
                <span
                  className={`flex-shrink-0 d-flex align-items-center justify-content-center rounded-circle ${
                    mensagem.papel === 'user' ? 'bg-secondary text-white' : 'bg-white border text-secondary'
                  }`}
                  style={{ width: '30px', height: '30px', fontSize: '0.85rem' }}
                >
                  <i className={`bi ${mensagem.papel === 'user' ? 'bi-person' : 'bi-robot'}`}></i>
                </span>

                <div style={{ maxWidth: '82%' }}>
                  <div
                    className={`p-2 px-3 small shadow-sm ${
                      mensagem.papel === 'user'
                        ? 'bg-secondary text-white'
                        : 'bg-white border text-dark'
                    }`}
                    style={{
                      borderRadius: mensagem.papel === 'user' ? '14px 14px 4px 14px' : '14px 14px 14px 4px',
                      whiteSpace: 'pre-wrap',
                      wordBreak: 'break-word',
                      lineHeight: 1.5,
                    }}
                  >
                    {mensagem.conteudo}
                    {mensagem.papel === 'assistant' && mensagem.fontes?.length > 0 && (
                      <div className="mt-2 pt-2 border-top d-flex flex-wrap gap-1" style={{ fontSize: '0.66rem' }}>
                        <span className="text-muted me-1">
                          <i className="bi bi-book me-1"></i>
                          Fontes:
                        </span>
                        {mensagem.fontes.map((fonte) => (
                          <span key={fonte} className="badge text-bg-light fw-normal">
                            {fonte}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                  <div
                    className={`text-muted mt-1 d-flex align-items-center gap-2 ${mensagem.papel === 'user' ? 'justify-content-end' : ''}`}
                    style={{ fontSize: '0.64rem' }}
                  >
                    <span>{mensagem.horario}</span>
                    {mensagem.papel === 'assistant' && mensagem.modelo && (
                      <>
                        <span>·</span>
                        <span title="Origem da resposta">
                          {ROTULOS_MODELO[mensagem.modelo] || mensagem.modelo}
                        </span>
                      </>
                    )}
                  </div>
                </div>
              </div>
            ))}

            {enviando && (
              <div className="d-flex gap-2 align-items-center text-muted small ms-4 mb-3">
                <span className="spinner-border spinner-border-sm" aria-hidden="true"></span>
                <span className="fst-italic">Pensando...</span>
              </div>
            )}

            {erro && (
              <div className="alert alert-danger py-2 px-3 small mb-2 d-flex justify-content-between align-items-center gap-2" role="alert">
                <span>{erro}</span>
                {ultimaPergunta && (
                  <button
                    type="button"
                    className="btn btn-sm btn-outline-danger rounded-pill fw-bold"
                    onClick={() => enviar(ultimaPergunta, false)}
                    disabled={enviando}
                  >
                    Tentar novamente
                  </button>
                )}
              </div>
            )}

            <div ref={fimMensagensRef} />
          </div>

          <div className="bg-white border-top p-2">
            <div className="d-flex flex-wrap align-items-center gap-1 mb-2">
              <span className="text-muted me-1" style={{ fontSize: '0.68rem' }}>
                <i className="bi bi-lightbulb me-1"></i>
                Sugestões
              </span>
              {sugestoes.map((sugestao) => (
                <button
                  key={sugestao}
                  type="button"
                  className="btn btn-outline-secondary btn-sm rounded-pill fw-normal"
                  style={{ fontSize: '0.7rem', padding: '0.15rem 0.6rem' }}
                  onClick={() => enviar(sugestao)}
                  disabled={enviando}
                >
                  {sugestao}
                </button>
              ))}
            </div>

            <form
              className="d-flex gap-2 align-items-end"
              onSubmit={(evento) => {
                evento.preventDefault();
                enviar();
              }}
            >
              <textarea
                ref={campoRef}
                className="form-control form-control-sm rounded-3"
                rows={1}
                placeholder="Escreva sua dúvida..."
                value={texto}
                onChange={(evento) => setTexto(evento.target.value)}
                onKeyDown={aoTeclar}
                maxLength={2000}
                disabled={enviando}
                aria-label="Mensagem para o assistente"
                style={{ resize: 'none', overflowY: 'auto' }}
              />
              <button
                type="submit"
                className="btn btn-secondary btn-sm rounded-circle flex-shrink-0 d-flex align-items-center justify-content-center"
                style={{ width: '34px', height: '34px' }}
                disabled={enviando || !texto.trim()}
                aria-label="Enviar mensagem"
              >
                <i className="bi bi-send"></i>
              </button>
            </form>

            <div className="text-muted text-center mt-1" style={{ fontSize: '0.66rem' }}>
              Enter envia · Shift+Enter quebra linha · Confirme informações importantes.
            </div>
          </div>
        </div>
      )}

      <button
        type="button"
        className="btn btn-secondary rounded-circle shadow-lg border border-2 border-white d-flex align-items-center justify-content-center"
        style={{ width: '58px', height: '58px' }}
        onClick={() => alterarAberto((valor) => !valor)}
        aria-label={aberto ? 'Fechar assistente' : 'Abrir assistente'}
        aria-expanded={aberto}
      >
        <i className={`bi ${aberto ? 'bi-x-lg' : 'bi-chat-dots-fill'} fs-4`}></i>
        {!aberto && (
          <span
            className="position-absolute top-0 start-100 translate-middle badge rounded-pill bg-danger"
            style={{ fontSize: '0.6rem' }}
          >
           IA
          </span>
        )}
      </button>
    </div>
  );
};
