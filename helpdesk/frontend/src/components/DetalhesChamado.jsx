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
  NIVEL_LABEL,
  NIVEL_COR,
  NIVEL_DESCRICAO,
  NIVEL_OPCOES,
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

const rotuloOrigemNivel = (origem) => {
  if (origem === 'IA') return 'Nível definido automaticamente pela IA';
  if (origem === 'HIBRIDA') return 'Nível definido pela IA com validação por regras';
  if (origem === 'REGRA') return 'Nível definido por regras (IA indisponível)';
  if (origem === 'MANUAL') return 'Nível ajustado manualmente';
  return null;
};

const Campo = ({ rotulo, children }) => (
  <div className="col-sm-6">
    <div className="text-muted small text-uppercase fw-bold">{rotulo}</div>
    <div>{children}</div>
  </div>
);

export const DetalhesChamado = ({ chamado: chamadoProp, onFechar, onAtualizado }) => {
  const { usuario } = useAuth();
  const [chamado, setChamado] = useState(chamadoProp);
  const [mensagens, setMensagens] = useState([]);
  const [carregandoMensagens, setCarregandoMensagens] = useState(false);
  const [textoMensagem, setTextoMensagem] = useState('');
  const [enviandoMensagem, setEnviandoMensagem] = useState(false);
  const [justificativa, setJustificativa] = useState('');
  const [erroAcao, setErroAcao] = useState('');
  const [mensagemAcao, setMensagemAcao] = useState('');
  const [nivelAtual, setNivelAtual] = useState(chamadoProp?.nivel || 'N2');
  const [salvandoNivel, setSalvandoNivel] = useState(false);
  const [feedbackValidacao, setFeedbackValidacao] = useState('');
  const [notaAvaliacao, setNotaAvaliacao] = useState(0);
  const [comentarioAvaliacao, setComentarioAvaliacao] = useState('');
  const [concluindo, setConcluindo] = useState(false);
  const [confirmandoConclusao, setConfirmandoConclusao] = useState(false);
  const [avaliando, setAvaliando] = useState(false);

  const ticketId = chamadoProp?.id ?? null;
  const [propAnterior, setPropAnterior] = useState(chamadoProp);

  if (chamadoProp !== propAnterior) {
    setPropAnterior(chamadoProp);
    setChamado(chamadoProp);
    setConfirmandoConclusao(false);
  }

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

  const [nivelTicketId, setNivelTicketId] = useState(chamadoProp?.id ?? null);

  if ((chamadoProp?.id ?? null) !== nivelTicketId) {
    setNivelTicketId(chamadoProp?.id ?? null);
    setNivelAtual(chamadoProp?.nivel || 'N2');
  }

  if (!chamado) return null;

  const origemPrioridade = rotuloOrigemPrioridade(chamado.prioridade_origem);
  const confianca = Number(chamado.prioridade_confianca);
  const confiancaTexto = Number.isFinite(confianca)
    ? `${Math.round(confianca * 100)}% de confiança`
    : null;
  const origemNivel = rotuloOrigemNivel(chamado.nivel_origem);
  const confiancaNivel = Number(chamado.nivel_confianca);
  const confiancaNivelTexto = Number.isFinite(confiancaNivel)
    ? `${Math.round(confiancaNivel * 100)}% de confiança`
    : null;

  const ehGestor =
    Boolean(chamado.cliente_setor_gerente_id) &&
    usuario?.id === chamado.cliente_setor_gerente_id;
  const aguardandoValidacao =
    chamado.status === 'EM_ANDAMENTO' && !chamado.resolucao_validada;
  const podeValidar =
    aguardandoValidacao &&
    (usuario?.role === 'ADMIN' || usuario?.id === chamado.cliente_id);
  const podeConcluir =
    (usuario?.role === 'TECNICO' || usuario?.role === 'ADMIN') &&
    chamado.status === 'ABERTO';
  const podeAvaliar =
    chamado.status === 'CONCLUIDO' &&
    !chamado.avaliacao_nota &&
    Boolean(chamado.tecnico_id) &&
    usuario?.id === chamado.cliente_id;
  const podeAprovar =
    chamado.requer_aprovacao_hardware &&
    !chamado.aprovacao_hardware &&
    (usuario?.role === 'ADMIN' || ehGestor);
  const podeEditarNivel = usuario?.role === 'TECNICO' || usuario?.role === 'ADMIN';

  const aplicarAtualizacao = (atualizado) => {
    setChamado((atual) => ({ ...atual, ...atualizado }));
  };

  const concluir = async () => {
    setErroAcao('');
    setMensagemAcao('');

    setConcluindo(true);
    try {
      const atualizado = await ticketFluxoService.concluirChamado(chamado.id);
      aplicarAtualizacao(atualizado);
      setMensagemAcao(
        'Chamado marcado como concluído. Aguardando a validação do solicitante.',
      );
      await carregarMensagens();
      if (onAtualizado) await onAtualizado();
    } catch (falha) {
      setErroAcao(extrairErro(falha));
    } finally {
      setConcluindo(false);
      setConfirmandoConclusao(false);
    }
  };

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
      const atualizado = await ticketFluxoService.validarResolucao(
        chamado.id,
        validado,
        feedback,
      );
      aplicarAtualizacao(atualizado);
      setMensagemAcao(
        validado
          ? 'Resolução validada com sucesso. O chamado foi concluído.'
          : 'Feedback enviado. O chamado voltou para aberto.',
      );
      setFeedbackValidacao('');
      if (onAtualizado) await onAtualizado();
    } catch (falha) {
      setErroAcao(extrairErro(falha));
    }
  };

  const avaliar = async (evento) => {
    evento.preventDefault();
    setErroAcao('');
    setMensagemAcao('');

    if (notaAvaliacao < 1) {
      setErroAcao('Escolha de 1 a 5 estrelas para avaliar o técnico.');
      return;
    }

    setAvaliando(true);
    try {
      const atualizado = await ticketFluxoService.avaliarTecnico(
        chamado.id,
        notaAvaliacao,
        comentarioAvaliacao,
      );
      aplicarAtualizacao(atualizado);
      setMensagemAcao('Avaliação registrada. Obrigado pelo feedback!');
      setComentarioAvaliacao('');
      if (onAtualizado) await onAtualizado();
    } catch (falha) {
      setErroAcao(extrairErro(falha));
    } finally {
      setAvaliando(false);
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

  const salvarNivel = async () => {
    setErroAcao('');
    setMensagemAcao('');

    if (nivelAtual === chamado.nivel) {
      setMensagemAcao('Selecione um nível diferente para salvar.');
      return;
    }

    setSalvandoNivel(true);
    try {
      const atualizado = await ticketFluxoService.atualizarNivel(chamado.id, nivelAtual);
      setNivelAtual(atualizado.nivel || nivelAtual);
      setMensagemAcao('Nível de atendimento atualizado com sucesso.');
      if (onAtualizado) await onAtualizado();
    } catch (falha) {
      setErroAcao(extrairErro(falha));
    } finally {
      setSalvandoNivel(false);
    }
  };

  return (
    <Modal titulo={`Chamado #${chamado.id}`} onFechar={onFechar}>
      <div className="row g-3">
        <div className="col-12">
          <div className="text-muted small text-uppercase fw-bold">Título</div>
          <div className="fw-bold fs-5">{chamado.titulo}</div>
        </div>

        <Campo rotulo="Serviço">
          {chamado.servico_nome}
          {chamado.subservico_nome ? ` / ${chamado.subservico_nome}` : ''}
        </Campo>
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

        <Campo rotulo="Nível de atendimento">
          {chamado.nivel ? (
            <span
              className={`badge ${NIVEL_COR[chamado.nivel] || 'text-bg-secondary'}`}
              title={NIVEL_DESCRICAO[chamado.nivel]}
            >
              {NIVEL_LABEL[chamado.nivel] || chamado.nivel} —{' '}
              {NIVEL_DESCRICAO[chamado.nivel] || 'Classificado pela IA'}
            </span>
          ) : (
            <span className="text-muted">Não classificado</span>
          )}
          {origemNivel && (
            <div className="small text-muted mt-1">
              {origemNivel}
              {confiancaNivelTexto ? ` — ${confiancaNivelTexto}` : ''}
            </div>
          )}
          {chamado.nivel_justificativa && (
            <div className="small fst-italic mt-1">{chamado.nivel_justificativa}</div>
          )}
          {chamado.resolvido_pela_ia && (
            <div className="small text-primary mt-1">
              <i className="bi bi-stars me-1"></i>
              Resolvido automaticamente pela IA (N1)
            </div>
          )}
          {podeEditarNivel && (
            <div className="d-flex gap-2 mt-2">
              <select
                className="form-select form-select-sm"
                value={nivelAtual}
                onChange={(evento) => setNivelAtual(evento.target.value)}
                disabled={salvandoNivel}
                aria-label="Nível de atendimento"
              >
                {NIVEL_OPCOES.map((opcao) => (
                  <option key={opcao} value={opcao}>
                    {opcao} — {NIVEL_DESCRICAO[opcao]}
                  </option>
                ))}
              </select>
              <button
                type="button"
                className="btn btn-outline-primary btn-sm text-nowrap"
                onClick={salvarNivel}
                disabled={salvandoNivel || nivelAtual === chamado.nivel}
              >
                {salvandoNivel ? 'Salvando...' : 'Salvar nível'}
              </button>
            </div>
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

        {podeConcluir && (
          <div className="col-12">
            {confirmandoConclusao ? (
              <div className="card border-success shadow-sm">
                <div className="card-header bg-success text-white d-flex align-items-center gap-2 py-2">
                  <i className="bi bi-patch-check-fill"></i>
                  <strong>Confirmar conclusão do chamado</strong>
                </div>
                <div className="card-body">
                  <p className="mb-2">
                    Você está prestes a marcar o chamado{' '}
                    <strong>
                      #{chamado.id} — {chamado.titulo}
                    </strong>{' '}
                    como concluído.
                  </p>

                  <div className="d-flex flex-wrap gap-2 mb-3">
                    <span className="badge text-bg-light border">
                      <i className="bi bi-person me-1"></i>
                      {chamado.cliente_nome}
                    </span>
                    <span
                      className={`badge ${PRIORIDADE_COR[chamado.prioridade] || 'text-bg-secondary'}`}
                    >
                      {PRIORIDADE_LABEL[chamado.prioridade] || chamado.prioridade}
                    </span>
                  </div>

                  <div className="alert alert-warning py-2 small d-flex gap-2 mb-3">
                    <i className="bi bi-info-circle-fill"></i>
                    <span>
                      O chamado ficará{' '}
                      <strong>aguardando a validação do solicitante</strong>. Se o
                      problema não foi resolvido, o solicitante poderá reabri-lo com
                      um feedback.
                    </span>
                  </div>

                  <div className="d-flex gap-2 justify-content-end flex-wrap">
                    <button
                      type="button"
                      className="btn btn-outline-secondary btn-sm"
                      onClick={() => setConfirmandoConclusao(false)}
                      disabled={concluindo}
                    >
                      Cancelar
                    </button>
                    <button
                      type="button"
                      className="btn btn-success btn-sm"
                      onClick={concluir}
                      disabled={concluindo}
                    >
                      <i className="bi bi-check2-circle me-1"></i>
                      {concluindo ? 'Concluindo...' : 'Sim, marcar como concluído'}
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              <div className="card border-0 shadow-sm">
                <div className="card-body d-flex justify-content-between align-items-center gap-3 flex-wrap">
                  <div className="d-flex align-items-center gap-3">
                    <div
                      className="rounded-circle bg-success-subtle text-success-emphasis d-flex align-items-center justify-content-center flex-shrink-0"
                      style={{ width: 44, height: 44 }}
                      aria-hidden="true"
                    >
                      <i className="bi bi-check2-circle fs-5"></i>
                    </div>
                    <div>
                      <strong className="d-block">Concluir atendimento</strong>
                      <span className="small text-muted">
                        Ao concluir, o chamado ficará aguardando a validação do
                        solicitante.
                      </span>
                    </div>
                  </div>
                  <button
                    type="button"
                    className="btn btn-success btn-sm text-nowrap"
                    onClick={() => setConfirmandoConclusao(true)}
                    disabled={concluindo}
                  >
                    <i className="bi bi-check2-circle me-1"></i>
                    Marcar como concluído
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {aguardandoValidacao && !podeValidar && (
          <div className="col-12">
            <div className="alert alert-info py-2 small mb-0">
              <i className="bi bi-hourglass-split me-1"></i>
              Aguardando a validação do solicitante.
            </div>
          </div>
        )}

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

        {chamado.status === 'CONCLUIDO' && (
          <div className="col-12">
            <div className="border rounded p-3 bg-light">
              <strong>
                <i className="bi bi-star me-1"></i>
                Avaliação do técnico
              </strong>

              {chamado.avaliacao_nota ? (
                <div className="mt-2">
                  <div className="fs-5 text-warning">
                    {[1, 2, 3, 4, 5].map((estrela) => (
                      <i
                        key={estrela}
                        className={`bi ${
                          estrela <= chamado.avaliacao_nota ? 'bi-star-fill' : 'bi-star'
                        } me-1`}
                      ></i>
                    ))}
                    <span className="fs-6 text-muted ms-1">
                      {chamado.avaliacao_nota}/5
                    </span>
                  </div>
                  {chamado.avaliacao_comentario && (
                    <div className="small mt-1">{chamado.avaliacao_comentario}</div>
                  )}
                </div>
              ) : podeAvaliar ? (
                <form className="mt-2" onSubmit={avaliar}>
                  <p className="small text-muted mb-2">
                    Como foi o atendimento de {chamado.tecnico_nome || 'seu técnico'}?
                  </p>
                  <div className="d-flex gap-1 mb-2" role="group" aria-label="Nota de 1 a 5 estrelas">
                    {[1, 2, 3, 4, 5].map((estrela) => (
                      <button
                        key={estrela}
                        type="button"
                        className="btn btn-link p-0 fs-4 text-warning"
                        onClick={() => setNotaAvaliacao(estrela)}
                        aria-label={`${estrela} estrela${estrela > 1 ? 's' : ''}`}
                      >
                        <i
                          className={`bi ${
                            estrela <= notaAvaliacao ? 'bi-star-fill' : 'bi-star'
                          }`}
                        ></i>
                      </button>
                    ))}
                  </div>
                  <textarea
                    className="form-control form-control-sm mb-2"
                    rows={2}
                    placeholder="Comentário (opcional)"
                    value={comentarioAvaliacao}
                    onChange={(evento) => setComentarioAvaliacao(evento.target.value)}
                  />
                  <button
                    type="submit"
                    className="btn btn-warning btn-sm"
                    disabled={avaliando || notaAvaliacao < 1}
                  >
                    {avaliando ? 'Enviando...' : 'Enviar avaliação'}
                  </button>
                </form>
              ) : (
                <p className="small text-muted mb-0 mt-1">
                  {chamado.tecnico_id
                    ? 'A avaliação é feita pelo solicitante.'
                    : 'Chamado resolvido sem técnico; não há avaliação.'}
                </p>
              )}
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
                      {mensagem.autor_tipo === 'IA' ? 'Central de dúvidas' : mensagem.autor_nome}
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
