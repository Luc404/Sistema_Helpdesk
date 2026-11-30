import { useCallback, useEffect, useState } from 'react';
import { Modal } from './Modal';
import { useAuth } from '../context/auth-context';
import { extrairErro } from '../hooks/useRequisicao';
import { ticketFluxoService } from '../services/ticketFluxoService';
import { abrirChatIA } from '../services/chatIA';
import {
  STATUS_LABEL,
  STATUS_COR,
  PRIORIDADE_LABEL,
  PRIORIDADE_COR,
  TIPOS_PROBLEMA,
  formatarDataHora,
} from '../constants/labels';

const rotuloTipo = (valor) =>
  TIPOS_PROBLEMA.find((item) => item.valor === valor)?.rotulo || valor;

const rotuloOrigemPrioridade = (origem) => {
  if (origem === 'IA') return 'Definida automaticamente pela IA';
  if (origem === 'HIBRIDA') return 'Definida pela IA com validação por regras';
  if (origem === 'REGRA') return 'Definida por regras (IA indisponível)';
  if (origem === 'MANUAL') return 'Definida manualmente';
  return null;
};

const Campo = ({ rotulo, children }) => (
  <div className="col-sm-6">
    <div className="text-muted small text-uppercase fw-bold">{rotulo}</div>
    <div>{children}</div>
  </div>
);

export const DetalhesChamado = ({ chamado, onFechar, onAtualizado }) => {
  const { usuario } = useAuth();
  const [mensagens, setMensagens] = useState([]);
  const [carregandoMensagens, setCarregandoMensagens] = useState(false);
  const [textoMensagem, setTextoMensagem] = useState('');
  const [enviandoMensagem, setEnviandoMensagem] = useState(false);
  const [justificativa, setJustificativa] = useState('');
  const [erroAcao, setErroAcao] = useState('');
  const [mensagemAcao, setMensagemAcao] = useState('');

  const ticketId = chamado?.id ?? null;

  const carregarMensagens = useCallback(async () => {
    if (!ticketId) return;

    setCarregandoMensagens(true);
    try {
      const itens = await ticketFluxoService.listarMensagens(ticketId);
      setMensagens(itens);
    } catch (falha) {
      setErroAcao(extrairErro(falha));
    } finally {
      setCarregandoMensagens(false);
    }
  }, [ticketId]);

  useEffect(() => {
    const temporizador = window.setTimeout(() => {
      carregarMensagens();
    }, 0);
    return () => window.clearTimeout(temporizador);
  }, [carregarMensagens]);

  if (!chamado) return null;

  const origemPrioridade = rotuloOrigemPrioridade(chamado.prioridade_origem);
  const confianca = Number(chamado.prioridade_confianca);
  const confiancaTexto = Number.isFinite(confianca)
    ? `${Math.round(confianca * 100)}% de confiança`
    : null;

  const ehGestor =
    Boolean(chamado.cliente_setor_gerente_id) &&
    usuario?.id === chamado.cliente_setor_gerente_id;
  const podeValidar =
    chamado.status === 'CONCLUIDO' &&
    !chamado.resolucao_validada &&
    (usuario?.role === 'ADMIN' || usuario?.id === chamado.cliente_id);
  const podeAprovar =
    chamado.requer_aprovacao_hardware &&
    !chamado.aprovacao_hardware &&
    (usuario?.role === 'ADMIN' || ehGestor);
  const [feedbackValidacao, setFeedbackValidacao] = useState('');

  const enviarMensagem = async (evento) => {
    evento.preventDefault();
    setErroAcao('');
    setMensagemAcao('');

    if (!textoMensagem.trim()) return;

    setEnviandoMensagem(true);
    try {
      const criadas = await ticketFluxoService.enviarMensagem(
        chamado.id,
        textoMensagem.trim(),
      );
      setMensagens((anteriores) => [...anteriores, ...criadas]);
      setTextoMensagem('');
      if (onAtualizado) await onAtualizado();
    } catch (falha) {
      setErroAcao(extrairErro(falha));
    } finally {
      setEnviandoMensagem(false);
    }
  };

  const validar = async (validado) => {
    setErroAcao('');
    setMensagemAcao('');

    const feedback = feedbackValidacao.trim();
    if (!validado && !feedback) {
      setErroAcao('Informe o feedback ao marcar que o chamado não foi resolvido.');
      return;
    }

    try {
      await ticketFluxoService.validarResolucao(chamado.id, validado, feedback);
      setMensagemAcao(
        validado
          ? 'Resolução validada com sucesso.'
          : 'Feedback enviado. O chamado voltou para em andamento.',
      );
      setFeedbackValidacao('');
      if (onAtualizado) await onAtualizado();
    } catch (falha) {
      setErroAcao(extrairErro(falha));
    }
  };

  const aprovar = async (aprovado) => {
    setErroAcao('');
    setMensagemAcao('');

    try {
      await ticketFluxoService.aprovarHardware(chamado.id, aprovado, justificativa);
      setMensagemAcao(
        aprovado ? 'Troca de hardware aprovada.' : 'Troca de hardware recusada.',
      );
      if (onAtualizado) await onAtualizado();
    } catch (falha) {
      setErroAcao(extrairErro(falha));
    }
  };

  return (
    <Modal titulo={`Chamado #${chamado.id}`} onFechar={onFechar}>
      <div className="row g-3">
        <div className="col-12">
          <div className="text-muted small text-uppercase fw-bold">Título</div>
          <div className="fw-bold fs-5">{chamado.titulo}</div>
        </div>

        <Campo rotulo="Serviço">{chamado.servico_nome}</Campo>
        <Campo rotulo="Cliente">{chamado.cliente_nome}</Campo>
        <Campo rotulo="Setor">{chamado.cliente_setor || '—'}</Campo>
        <Campo rotulo="Unidade">{chamado.unidade_nome}</Campo>
        <Campo rotulo="Técnico">{chamado.tecnico_nome || 'Não atribuído'}</Campo>
        <Campo rotulo="Tipo de problema">{rotuloTipo(chamado.tipo_problema)}</Campo>

        <Campo rotulo="Prioridade">
          <span className={`badge ${PRIORIDADE_COR[chamado.prioridade] || 'text-bg-secondary'}`}>
            {PRIORIDADE_LABEL[chamado.prioridade] || chamado.prioridade}
          </span>
          {origemPrioridade && (
            <div className="small text-muted mt-1">
              {origemPrioridade}
              {confiancaTexto ? ` — ${confiancaTexto}` : ''}
            </div>
          )}
          {chamado.prioridade_justificativa && (
            <div className="small fst-italic mt-1">{chamado.prioridade_justificativa}</div>
          )}
        </Campo>

        <Campo rotulo="Status">
          <span className={`badge ${STATUS_COR[chamado.status]}`}>
            {STATUS_LABEL[chamado.status] || chamado.status}
          </span>
          {chamado.resolucao_validada && (
            <div className="small text-success mt-1">Resolução validada</div>
          )}
        </Campo>

        <Campo rotulo="Aberto em">{formatarDataHora(chamado.data_criacao)}</Campo>
        <Campo rotulo="Última atualização">{formatarDataHora(chamado.data_atualizacao)}</Campo>

        <div className="col-12">
          <div className="text-muted small text-uppercase fw-bold">Descrição</div>
          <div className="border rounded p-2 bg-light">{chamado.descricao}</div>
        </div>

        {chamado.resposta_ia && (
          <div className="col-12">
            <div className="alert alert-primary py-2 small mb-0">
              <strong>
                <i className="bi bi-stars me-1"></i>
                Resposta automática da IA
              </strong>
              <div className="mt-1">{chamado.resposta_ia}</div>
            </div>
          </div>
        )}

        {chamado.feedback_resolucao && (
          <div className="col-12">
            <div className="alert alert-secondary py-2 small mb-0">
              <strong>Feedback da validação</strong>
              <div className="mt-1">{chamado.feedback_resolucao}</div>
            </div>
          </div>
        )}

        {chamado.requer_aprovacao_hardware && (
          <div className="col-12">
            <div className="border rounded p-3 bg-light">
              <div className="d-flex justify-content-between align-items-center gap-2">
                <strong>
                  <i className="bi bi-cpu me-1"></i>
                  Aprovação de hardware
                </strong>
                <span
                  className={`badge ${
                    chamado.aprovacao_hardware === 'APROVADO'
                      ? 'text-bg-success'
                      : chamado.aprovacao_hardware === 'REPROVADO'
                        ? 'text-bg-danger'
                        : 'text-bg-warning'
                  }`}
                >
                  {chamado.aprovacao_hardware || 'PENDENTE'}
                </span>
              </div>

              {chamado.aprovacao_hardware_justificativa && (
                <div className="small text-muted mt-2">
                  {chamado.aprovacao_hardware_justificativa}
                </div>
              )}

              {podeAprovar && (
                <div className="mt-3">
                  <input
                    className="form-control form-control-sm mb-2"
                    placeholder="Justificativa (opcional)"
                    value={justificativa}
                    onChange={(evento) => setJustificativa(evento.target.value)}
                  />
                  <div className="d-flex gap-2">
                    <button type="button" className="btn btn-success btn-sm" onClick={() => aprovar(true)}>
                      Aprovar troca
                    </button>
                    <button type="button" className="btn btn-outline-danger btn-sm" onClick={() => aprovar(false)}>
                      Recusar
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {podeValidar && (
          <div className="col-12">
            <div className="border rounded p-3 bg-light">
              <strong>Validação da resolução</strong>
              <p className="small text-muted mb-2">
                O técnico marcou como concluído. Confirme se foi resolvido e deixe um feedback.
              </p>
              <textarea
                className="form-control form-control-sm mb-2"
                rows={3}
                placeholder="Como foi a resolução? Se não resolveu, explique o que ainda falta."
                value={feedbackValidacao}
                onChange={(evento) => setFeedbackValidacao(evento.target.value)}
              />
              <div className="d-flex gap-2 flex-wrap">
                <button type="button" className="btn btn-success btn-sm" onClick={() => validar(true)}>
                  <i className="bi bi-check2-circle me-1"></i>
                  Resolvido
                </button>
                <button type="button" className="btn btn-outline-danger btn-sm" onClick={() => validar(false)}>
                  <i className="bi bi-x-circle me-1"></i>
                  Não resolvido
                </button>
              </div>
            </div>
          </div>
        )}

        {erroAcao && (
          <div className="col-12">
            <div className="alert alert-danger py-2 small mb-0" role="alert">
              {erroAcao}
            </div>
          </div>
        )}

        {mensagemAcao && (
          <div className="col-12">
            <div className="alert alert-success py-2 small mb-0" role="status">
              {mensagemAcao}
            </div>
          </div>
        )}

        <div className="col-12 border-top pt-3">
          <div className="d-flex justify-content-between align-items-center mb-2">
            <strong>
              <i className="bi bi-chat-left-text me-1"></i>
              Conversa do chamado
            </strong>
            <button
              type="button"
              className="btn btn-outline-primary btn-sm"
              onClick={() => {
                onFechar();
                abrirChatIA(chamado.id);
              }}
            >
              <i className="bi bi-stars me-1"></i>
              Perguntar à IA
            </button>
          </div>

          <div
            className="border rounded bg-light p-2 mb-2"
            style={{ maxHeight: 240, overflowY: 'auto' }}
          >
            {carregandoMensagens && (
              <p className="text-muted small text-center mb-0">Carregando mensagens...</p>
            )}

            {!carregandoMensagens && mensagens.length === 0 && (
              <p className="text-muted small text-center mb-0">
                Nenhuma mensagem ainda. Escreva a primeira abaixo.
              </p>
            )}

            {mensagens.map((mensagem) => {
              const propria = mensagem.autor_id === usuario?.id;
              return (
                <div
                  key={mensagem.id}
                  className={`d-flex mb-2 ${propria ? 'justify-content-end' : 'justify-content-start'}`}
                >
                  <div
                    className={`rounded-3 px-3 py-2 small ${
                      mensagem.autor_tipo === 'IA'
                        ? 'bg-primary text-white'
                        : propria
                          ? 'bg-secondary text-white'
                          : 'bg-white border'
                    }`}
                    style={{ maxWidth: '85%' }}
                  >
                    <div className="fw-bold mb-1">
                      {mensagem.autor_tipo === 'IA' ? 'Assistente IA' : mensagem.autor_nome}
                    </div>
                    <div>{mensagem.conteudo}</div>
                    <div className="mt-1 opacity-75" style={{ fontSize: '0.75rem' }}>
                      {formatarDataHora(mensagem.data_envio)}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          <form onSubmit={enviarMensagem} className="d-flex gap-2">
            <input
              className="form-control form-control-sm"
              placeholder="Escreva uma mensagem no chamado"
              value={textoMensagem}
              onChange={(evento) => setTextoMensagem(evento.target.value)}
            />
            <button
              type="submit"
              className="btn btn-secondary btn-sm rounded-pill px-3"
              disabled={enviandoMensagem || !textoMensagem.trim()}
            >
              {enviandoMensagem ? 'Enviando...' : 'Enviar'}
            </button>
          </form>
        </div>
      </div>
    </Modal>
  );
};
