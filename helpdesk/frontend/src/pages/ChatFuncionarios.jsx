import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { ROLE_LABEL, useAuth } from '../context/auth-context';
import { extrairErro, useRequisicao } from '../hooks/useRequisicao';
import { chatService } from '../services/chatService';

const formatarHora = (valor) => {
  const data = new Date(valor);
  if (Number.isNaN(data.getTime())) return '';
  return data.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
};

export const ChatFuncionarios = () => {
  const { usuario } = useAuth();
  const carregar = useCallback(() => chatService.listar(), []);
  const { dados, carregando, erro } = useRequisicao(carregar);

  const [mensagensRecebidas, setMensagensRecebidas] = useState([]);
  const [texto, setTexto] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [erroEnvio, setErroEnvio] = useState('');
  const [conectado, setConectado] = useState(false);

  const socketRef = useRef(null);
  const fimRef = useRef(null);

  const mensagens = useMemo(() => {
    const porId = new Map();

    for (const mensagem of [...(dados || []), ...mensagensRecebidas]) {
      porId.set(mensagem.id, mensagem);
    }

    return [...porId.values()].sort((a, b) => {
      const diferenca = new Date(a.data_envio) - new Date(b.data_envio);
      return diferenca || a.id - b.id;
    });
  }, [dados, mensagensRecebidas]);

  useEffect(() => {
    fimRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [mensagens]);

  useEffect(() => {
    let cancelado = false;
    let tentativa = null;

    const abrir = () => {
      const socket = chatService.conectar();
      if (!socket) return;

      socketRef.current = socket;

      socket.onopen = () => {
        if (!cancelado) setConectado(true);
      };

      socket.onmessage = (evento) => {
        try {
          const pacote = JSON.parse(evento.data);
          const mensagem = pacote?.mensagem;
          if (pacote?.tipo !== 'mensagem' || !mensagem?.id) return;

          setMensagensRecebidas((atuais) =>
            atuais.some((item) => item.id === mensagem.id)
              ? atuais
              : [...atuais, mensagem],
          );
        } catch {
          return;
        }
      };

      socket.onerror = () => socket.close();

      socket.onclose = () => {
        if (cancelado) return;
        setConectado(false);
        tentativa = window.setTimeout(abrir, 3000);
      };
    };

    abrir();

    return () => {
      cancelado = true;
      if (tentativa) window.clearTimeout(tentativa);
      socketRef.current?.close();
      socketRef.current = null;
    };
  }, []);

  const adicionarMensagem = useCallback((mensagem) => {
    setMensagensRecebidas((atuais) =>
      atuais.some((item) => item.id === mensagem.id)
        ? atuais
        : [...atuais, mensagem],
    );
  }, []);

  const enviar = async (evento) => {
    evento.preventDefault();

    const conteudo = texto.trim();
    if (!conteudo || enviando) return;

    setEnviando(true);
    setErroEnvio('');

    try {
      const mensagem = await chatService.enviar(conteudo);
      adicionarMensagem(mensagem);
      setTexto('');
    } catch (falha) {
      setErroEnvio(extrairErro(falha));
    } finally {
      setEnviando(false);
    }
  };

  return (
    <div className="container-fluid py-4">
        <div className="row justify-content-center">
          <div className="col-12 col-lg-10 col-xl-8">
            <div
              className="card shadow-sm border-0 overflow-hidden"
              style={{ height: 'calc(100vh - 12rem)', minHeight: '30rem' }}
            >
              <div className="card-header bg-dark text-white d-flex align-items-center justify-content-between gap-3">
                <div>
                  <h5 className="mb-0 d-flex align-items-center gap-2">
                    <i className="bi bi-chat-dots"></i>
                    Conversas
                  </h5>
                  <small className="text-white-50">
                    Sala geral · usuários, técnicos e administradores
                  </small>
                </div>
                <span
                  className={`badge ${
                    conectado ? 'text-bg-success' : 'text-bg-secondary'
                  }`}
                >
                  {conectado ? 'ao vivo' : 'reconectando'}
                </span>
              </div>

              <div className="card-body overflow-auto bg-light">
                {erro && (
                  <div className="alert alert-danger py-2 small" role="alert">
                    {erro}
                  </div>
                )}

                {carregando ? (
                  <div className="d-flex justify-content-center py-5">
                    <div className="spinner-border text-primary" role="status">
                      <span className="visually-hidden">Carregando...</span>
                    </div>
                  </div>
                ) : mensagens.length === 0 ? (
                  <div className="text-center text-muted py-5">
                    <i className="bi bi-chat-square-text d-block fs-1 mb-2"></i>
                    Nenhuma mensagem ainda. Comece a conversa!
                  </div>
                ) : (
                  mensagens.map((mensagem) => {
                    const propria = mensagem.autor_id === usuario?.id;

                    return (
                      <div
                        key={mensagem.id}
                        className={`d-flex mb-3 ${
                          propria ? 'justify-content-end' : 'justify-content-start'
                        }`}
                      >
                        <div
                          className={`rounded-4 px-3 py-2 shadow-sm ${
                            propria ? 'bg-primary text-white' : 'bg-white border'
                          }`}
                          style={{ maxWidth: '78%' }}
                        >
                          {!propria && (
                            <div className="small fw-bold text-primary mb-1">
                              {mensagem.autor_nome}{' '}
                              <span className="badge text-bg-light fw-normal">
                                {ROLE_LABEL[mensagem.autor_role] || mensagem.autor_role}
                              </span>
                            </div>
                          )}
                          <div style={{ whiteSpace: 'pre-wrap' }}>
                            {mensagem.conteudo}
                          </div>
                          <div
                            className={`small mt-1 ${
                              propria ? 'text-white-50' : 'text-muted'
                            }`}
                          >
                            {formatarHora(mensagem.data_envio)}
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
                <div ref={fimRef} />
              </div>

              <form className="card-footer bg-white border-top" onSubmit={enviar}>
                {erroEnvio && (
                  <div className="alert alert-danger py-2 small" role="alert">
                    {erroEnvio}
                  </div>
                )}
                <div className="input-group">
                  <textarea
                    className="form-control"
                    rows="1"
                    placeholder="Escreva uma mensagem para a equipe..."
                    value={texto}
                    onChange={(evento) => setTexto(evento.target.value)}
                    onKeyDown={(evento) => {
                      if (evento.key === 'Enter' && !evento.shiftKey) enviar(evento);
                    }}
                    disabled={enviando}
                    maxLength={2000}
                  />
                  <button
                    className="btn btn-primary px-3"
                    type="submit"
                    disabled={enviando || !texto.trim()}
                  >
                    <i className="bi bi-send-fill"></i>
                  </button>
                </div>
                <small className="text-muted">
                  Enter envia · Shift + Enter quebra linha · não compartilhe senhas
                  ou dados confidenciais.
                </small>
              </form>
            </div>
          </div>
        </div>
      </div>
  );
};
