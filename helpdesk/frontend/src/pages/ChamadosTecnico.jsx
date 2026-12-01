import { useCallback, useMemo, useState } from 'react';
import { SidebarLayout } from './SidebarLayout';
import { DetalhesChamado } from '../components/DetalhesChamado';
import { useRequisicao } from '../hooks/useRequisicao';
import { chamadoService } from '../services/chamadoService';
import {
  STATUS_LABEL,
  STATUS_COR,
  STATUS_OPCOES,
  PRIORIDADE_LABEL,
  PRIORIDADE_COR,
  PRIORIDADE_PESO,
  NIVEL_LABEL,
  NIVEL_COR,
  NIVEL_DESCRICAO,
  formatarData,
} from '../constants/labels';

const rotuloAprovacao = {
  APROVADO: 'Hardware aprovado',
  REPROVADO: 'Hardware recusado',
};

export const ChamadosTecnico = () => {
  const [busca, setBusca] = useState('');
  const [chamadoDetalhe, setChamadoDetalhe] = useState(null);

  const carregarChamados = useCallback(async () => {
    const resultados = await Promise.all(
      STATUS_OPCOES.map((status) =>
        chamadoService.listarPaginado(1, 100, true, status),
      ),
    );
    return resultados.flatMap((resultado) => resultado.itens);
  }, []);

  const { dados: lista, carregando, erro, recarregar } = useRequisicao(carregarChamados);

  const chamados = useMemo(() => lista || [], [lista]);

  const chamadosFiltrados = useMemo(() => {
    const termo = busca.trim().toLowerCase();

    const filtrados = termo
      ? chamados.filter((chamado) =>
          [chamado.id, chamado.titulo, chamado.cliente_nome, chamado.tecnico_nome]
            .filter(Boolean)
            .some((valor) => String(valor).toLowerCase().includes(termo)),
        )
      : chamados;

    return [...filtrados].sort((a, b) => {
      const peso = (PRIORIDADE_PESO[b.prioridade] || 0) - (PRIORIDADE_PESO[a.prioridade] || 0);
      if (peso !== 0) return peso;
      return new Date(b.data_criacao) - new Date(a.data_criacao);
    });
  }, [chamados, busca]);

  const porStatus = useMemo(
    () =>
      Object.fromEntries(
        STATUS_OPCOES.map((status) => [
          status,
          chamadosFiltrados.filter((chamado) => chamado.status === status),
        ]),
      ),
    [chamadosFiltrados],
  );

  const totaisStatus = useMemo(
    () => Object.fromEntries(STATUS_OPCOES.map((status) => [status, chamados.filter((c) => c.status === status).length])),
    [chamados],
  );

  return (
    <SidebarLayout>
      <div className="page-shell">
        <div className="d-flex justify-content-between align-items-start flex-wrap gap-3 mb-3">
          <div>
            <span className="page-title-pill">Kanban de chamados</span>
            <p className="text-muted mt-2 mb-0">
              Visualização dos chamados por status. Para concluir um atendimento,
              abra o chamado e use o botão &quot;Marcar como concluído&quot;.
            </p>
          </div>
          <input
            type="search"
            className="form-control"
            placeholder="Buscar por ID, título, cliente ou técnico"
            value={busca}
            onChange={(evento) => setBusca(evento.target.value)}
            style={{ minWidth: '280px' }}
          />
        </div>

        <div className="row g-3 mb-4">
          {[
            { rotulo: 'Total', valor: chamados.length, cor: 'text-primary' },
            { rotulo: 'Abertos', valor: totaisStatus.ABERTO || 0, cor: 'text-warning' },
            { rotulo: 'Aguardando validação', valor: totaisStatus.EM_ANDAMENTO || 0, cor: 'text-info' },
            { rotulo: 'Concluídos', valor: totaisStatus.CONCLUIDO || 0, cor: 'text-success' },
          ].map((card) => (
            <div key={card.rotulo} className="col-6 col-xl-3">
              <div className="card border-0 shadow-sm h-100">
                <div className="card-body text-center">
                  <div className="small text-muted">{card.rotulo}</div>
                  <div className={`fs-3 fw-bold ${card.cor}`}>{card.valor}</div>
                </div>
              </div>
            </div>
          ))}
        </div>

        {carregando && <p className="text-center text-muted">Carregando chamados...</p>}

        {erro && (
          <div className="alert alert-danger py-2 small" role="alert">{erro}</div>
        )}

        <div className="row g-3">
          {STATUS_OPCOES.map((status) => (
          <div key={status} className="col-12 col-md-6 col-xl-3">
            <div className="card h-100 border-0 shadow-sm">
              <div className="card-header bg-white d-flex justify-content-between align-items-center">
                <span className="fw-bold">{STATUS_LABEL[status]}</span>
                <span className={`badge ${STATUS_COR[status]}`}>{porStatus[status].length}</span>
              </div>

              <div className="card-body p-2 d-flex flex-column gap-2" style={{ minHeight: 300 }}>
                {porStatus[status].map((chamado) => {
                  const origemIa = ['IA', 'HIBRIDA'].includes(chamado.prioridade_origem);

                  return (
                    <div
                      key={chamado.id}
                      className="card border-0 shadow-sm rounded-3"
                      style={{ cursor: 'pointer' }}
                      onClick={() => setChamadoDetalhe(chamado)}
                      title="Clique para ver detalhes e concluir o atendimento"
                    >
                      <div className="card-body p-3">
                        <div className="d-flex justify-content-between align-items-center gap-2">
                          <span className="badge text-bg-light">#{chamado.id}</span>
                          <div className="d-flex gap-1">
                            {chamado.nivel && (
                              <span
                                className={`badge ${NIVEL_COR[chamado.nivel] || 'text-bg-secondary'}`}
                                title={chamado.nivel_justificativa || NIVEL_DESCRICAO[chamado.nivel]}
                              >
                                {NIVEL_LABEL[chamado.nivel] || chamado.nivel}
                              </span>
                            )}
                            <span
                              className={`badge ${PRIORIDADE_COR[chamado.prioridade] || 'text-bg-secondary'}`}
                              title={chamado.prioridade_justificativa || undefined}
                            >
                              {PRIORIDADE_LABEL[chamado.prioridade] || chamado.prioridade}
                            </span>
                          </div>
                        </div>

                        <h6 className="fw-bold mt-2 mb-1">{chamado.titulo}</h6>
                        <small className="text-muted d-block text-truncate">{chamado.descricao}</small>

                        <div className="d-flex flex-wrap gap-1 mt-2">
                          {origemIa && (
                            <span className="badge text-bg-primary">
                              <i className="bi bi-stars me-1"></i>Prioridade IA
                            </span>
                          )}
                          {chamado.resolvido_pela_ia && (
                            <span className="badge text-bg-success">
                              <i className="bi bi-stars me-1"></i>Resolvido pela IA
                            </span>
                          )}
                          <span className={`badge ${chamado.tecnico_nome ? 'text-bg-info' : 'text-bg-secondary'}`}>
                            <i className="bi bi-person-badge me-1"></i>
                            {chamado.tecnico_nome || 'Sem técnico'}
                          </span>
                          {chamado.requer_aprovacao_hardware && (
                            <span
                              className={`badge ${
                                chamado.aprovacao_hardware === 'APROVADO'
                                  ? 'text-bg-success'
                                  : chamado.aprovacao_hardware === 'REPROVADO'
                                    ? 'text-bg-danger'
                                    : 'text-bg-warning'
                              }`}
                            >
                              {rotuloAprovacao[chamado.aprovacao_hardware] || 'Hardware pendente'}
                            </span>
                          )}
                          {chamado.resolucao_validada && (
                            <span className="badge text-bg-success">
                              <i className="bi bi-check2-circle me-1"></i>Resolução validada
                            </span>
                          )}
                        </div>

                        <div className="d-flex justify-content-between mt-3 small text-muted">
                          <span className="text-truncate" style={{ maxWidth: '60%' }}>
                            {chamado.cliente_nome}
                          </span>
                          <span>{formatarData(chamado.data_criacao)}</span>
                        </div>
                      </div>
                    </div>
                  );
                })}

                  {!carregando && porStatus[status].length === 0 && (
                    <p className="text-center text-muted small my-auto">Nenhum card aqui.</p>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>

        {chamadoDetalhe && (
          <DetalhesChamado
            chamado={chamadoDetalhe}
            onFechar={() => setChamadoDetalhe(null)}
            onAtualizado={recarregar}
          />
        )}
      </div>
    </SidebarLayout>
  );
};
