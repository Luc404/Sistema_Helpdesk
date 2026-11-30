import { useCallback, useMemo, useState } from 'react';
import { SidebarLayout } from './SidebarLayout';
import { DetalhesChamado } from '../components/DetalhesChamado';
import { useAuth } from '../context/auth-context';
import { useRequisicao, extrairErro } from '../hooks/useRequisicao';
import { chamadoService } from '../services/chamadoService';
import {
  STATUS_LABEL,
  STATUS_COR,
  STATUS_OPCOES,
  STATUS_GRAFICO,
  PRIORIDADE_LABEL,
  PRIORIDADE_COR,
  PRIORIDADE_PESO,
  formatarData,
} from '../constants/labels';

const rotuloAprovacao = {
  APROVADO: 'Hardware aprovado',
  REPROVADO: 'Hardware recusado',
};

export const ChamadosTecnico = () => {
  const { usuario } = useAuth();
  const podeGerenciar = usuario?.role === 'TECNICO';
  const [busca, setBusca] = useState('');
  const [salvandoIds, setSalvandoIds] = useState([]);
  const [erroAcao, setErroAcao] = useState('');
  const [chamadoDetalhe, setChamadoDetalhe] = useState(null);
  const [arrastandoId, setArrastandoId] = useState(null);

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

  const graffiti = useMemo(() => {
    const total = chamados.length || 1;

    const resultado = STATUS_OPCOES.reduce(
      (acumulado, status) => {
        const quantidade = chamados.filter((chamado) => chamado.status === status).length;
        const inicio = (acumulado.fim / total) * 100;
        const novoFim = acumulado.fim + quantidade;
        const fim = (novoFim / total) * 100;

        return {
          fim: novoFim,
          partes: [...acumulado.partes, `${STATUS_GRAFICO[status]} ${inicio}% ${fim}%`],
        };
      },
      { fim: 0, partes: [] },
    );

    return `conic-gradient(${resultado.partes.join(', ')})`;
  }, [chamados]);

  const alterarStatus = async (chamado, novoStatus) => {
    if (!podeGerenciar || !chamado || chamado.status === novoStatus) return;

    setErroAcao('');
    setSalvandoIds((anteriores) => [...anteriores, chamado.id]);

    try {
      await chamadoService.atualizar(chamado.id, { status: novoStatus });
      await recarregar();
    } catch (falha) {
      setErroAcao(extrairErro(falha));
    } finally {
      setSalvandoIds((anteriores) => anteriores.filter((id) => id !== chamado.id));
      setArrastandoId(null);
    }
  };

  const aoSoltar = (evento, status) => {
    evento.preventDefault();
    if (!podeGerenciar) return;
    const id = Number(evento.dataTransfer.getData('text/plain') || arrastandoId);
    const chamado = chamados.find((item) => item.id === id);
    alterarStatus(chamado, status);
  };

  return (
    <SidebarLayout>
      <div className="page-shell">
        <div className="d-flex justify-content-between align-items-start flex-wrap gap-3 mb-3">
          <div>
            <span className="page-title-pill">Kanban de chamados</span>
            <p className="text-muted mt-2 mb-0">
              {podeGerenciar
                ? 'Arraste cards ou altere o status para acompanhar o atendimento.'
                : 'Visualização geral dos chamados. Somente técnicos podem movimentar o kanban.'}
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

        <div className="row g-3 mb-3 align-items-stretch">
          <div className="col-lg-4">
            <div className="card border-0 shadow-sm h-100">
              <div className="card-body d-flex align-items-center gap-3">
                <div className="rounded-circle border" style={{ width: 120, height: 120, background: graffiti }} aria-label="Gráfico de status dos chamados"></div>
                <div className="small">
                  {STATUS_OPCOES.map((status) => (
                    <div key={status} className="d-flex align-items-center gap-2 mb-1">
                      <span className="d-inline-block rounded-circle" style={{ width: 10, height: 10, background: STATUS_GRAFICO[status] }}></span>
                      <span>{STATUS_LABEL[status]}: {chamados.filter((c) => c.status === status).length}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
          <div className="col-lg-8">
            <div className="row g-3 h-100">
              {STATUS_OPCOES.map((status) => (
                <div key={status} className="col-sm-4">
                  <div className="card border-0 shadow-sm h-100">
                    <div className="card-body text-center">
                      <div className="small text-muted">{STATUS_LABEL[status]}</div>
                      <div className="fs-3 fw-bold">{chamados.filter((c) => c.status === status).length}</div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {carregando && <p className="text-center text-muted">Carregando chamados...</p>}

        {erro && (
          <div className="alert alert-danger py-2 small" role="alert">{erro}</div>
        )}

        {erroAcao && (
          <div className="alert alert-danger py-2 small" role="alert">{erroAcao}</div>
        )}

        <div className="row g-3">
          {STATUS_OPCOES.map((status) => (
          <div
            key={status}
            className="col-12 col-md-6 col-xl-3"
            onDragOver={(evento) => evento.preventDefault()}
            onDrop={(evento) => aoSoltar(evento, status)}
          >
            <div className="card h-100 border-0 shadow-sm">
              <div className="card-header bg-white d-flex justify-content-between align-items-center">
                <span className="fw-bold">
                  <span
                    className="d-inline-block rounded-circle me-2"
                    style={{
                      width: 10,
                      height: 10,
                      backgroundColor: STATUS_GRAFICO[status],
                    }}
                  />
                  {STATUS_LABEL[status]}
                </span>
                <span className={`badge ${STATUS_COR[status]}`}>{porStatus[status].length}</span>
              </div>

              <div className="card-body p-2 d-flex flex-column gap-2" style={{ minHeight: 300 }}>
                {porStatus[status].map((chamado) => {
                  const origemIa = ['IA', 'HIBRIDA'].includes(chamado.prioridade_origem);
                  const salvando = salvandoIds.includes(chamado.id);

                  return (
                    <div
                      key={chamado.id}
                      className="card border-0 shadow-sm rounded-3"
                      style={{ cursor: salvando ? 'wait' : podeGerenciar ? 'grab' : 'pointer', opacity: salvando ? 0.65 : 1 }}
                      draggable={podeGerenciar && !salvando}
                      onDragStart={(evento) => {
                        if (!podeGerenciar) return;
                        setArrastandoId(chamado.id);
                        evento.dataTransfer.setData('text/plain', String(chamado.id));
                      }}
                      onClick={() => setChamadoDetalhe(chamado)}
                      title={podeGerenciar ? 'Clique para detalhes ou arraste para outra coluna' : 'Clique para ver detalhes'}
                    >
                      <div className="card-body p-3">
                        <div className="d-flex justify-content-between align-items-center gap-2">
                          <span className="badge text-bg-light">#{chamado.id}</span>
                          <span
                            className={`badge ${PRIORIDADE_COR[chamado.prioridade] || 'text-bg-secondary'}`}
                            title={chamado.prioridade_justificativa || undefined}
                          >
                            {PRIORIDADE_LABEL[chamado.prioridade] || chamado.prioridade}
                          </span>
                        </div>

                        <h6 className="fw-bold mt-2 mb-1">{chamado.titulo}</h6>
                        <small className="text-muted d-block text-truncate">{chamado.descricao}</small>

                        <div className="d-flex flex-wrap gap-1 mt-2">
                          {origemIa && (
                            <span className="badge text-bg-primary">
                              <i className="bi bi-stars me-1"></i>Prioridade IA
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
