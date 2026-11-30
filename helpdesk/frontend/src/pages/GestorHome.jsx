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

export const GestorHome = () => {
  const { usuario } = useAuth();
  const [busca, setBusca] = useState('');
  const [chamadoDetalhe, setChamadoDetalhe] = useState(null);
  const [erroAcao, setErroAcao] = useState('');
  const [salvandoIds, setSalvandoIds] = useState([]);

  const setoresIds = useMemo(
    () => new Set((usuario?.setores_gerenciados || []).map((setor) => setor.id)),
    [usuario],
  );

  const carregarChamados = useCallback(async () => {
    const resultados = await Promise.all(
      STATUS_OPCOES.map((status) => chamadoService.listarPaginado(1, 100, true, status)),
    );
    return resultados
      .flatMap((resultado) => resultado.itens)
      .filter((chamado) => setoresIds.has(chamado.cliente_setor_id) || chamado.cliente_setor_gerente_id === usuario?.id);
  }, [setoresIds, usuario?.id]);

  const { dados: lista, carregando, erro, recarregar } = useRequisicao(carregarChamados);
  const chamados = useMemo(() => lista || [], [lista]);

  const chamadosFiltrados = useMemo(() => {
    const termo = busca.trim().toLowerCase();
    const filtrados = termo
      ? chamados.filter((chamado) =>
          [chamado.id, chamado.titulo, chamado.cliente_nome, chamado.cliente_setor]
            .filter(Boolean)
            .some((valor) => String(valor).toLowerCase().includes(termo)),
        )
      : chamados;

    return [...filtrados].sort((a, b) => {
      const peso = (PRIORIDADE_PESO[b.prioridade] || 0) - (PRIORIDADE_PESO[a.prioridade] || 0);
      if (peso !== 0) return peso;
      return new Date(b.data_criacao) - new Date(a.data_criacao);
    });
  }, [busca, chamados]);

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

  const grafico = useMemo(() => {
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
    if (!chamado || chamado.status === novoStatus) return;
    setErroAcao('');
    setSalvandoIds((anteriores) => [...anteriores, chamado.id]);
    try {
      await chamadoService.atualizar(chamado.id, { status: novoStatus });
      await recarregar();
    } catch (falha) {
      setErroAcao(extrairErro(falha));
    } finally {
      setSalvandoIds((anteriores) => anteriores.filter((id) => id !== chamado.id));
    }
  };

  const pendentes = chamados.filter(
    (chamado) => chamado.requer_aprovacao_hardware && !chamado.aprovacao_hardware,
  );

  return (
    <SidebarLayout>
      <div className="page-shell">
        <div className="d-flex justify-content-between align-items-start flex-wrap gap-3 mb-4">
          <div>
            <span className="page-title-pill">Painel do Gestor</span>
            <p className="text-muted mt-2 mb-0">
              Setores: {(usuario?.setores_gerenciados || []).map((s) => s.nome).join(', ') || '—'}
            </p>
          </div>
          <div className="d-flex gap-2">
            <span className="badge text-bg-warning align-self-center">
              {pendentes.length} aprovação(ões) pendente(s)
            </span>
            <input
              type="search"
              className="form-control"
              placeholder="Buscar por chamado, cliente ou setor"
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
              style={{ minWidth: '280px' }}
            />
          </div>
        </div>

        <div className="row g-3 mb-4">
          <div className="col-lg-4">
            <div className="card border-0 shadow-sm h-100">
              <div className="card-body d-flex align-items-center gap-3">
                <div className="rounded-circle" style={{ width: 120, height: 120, background: grafico }}></div>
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
            <div className="row g-3">
              {[
                { rotulo: 'Chamados do setor', valor: chamados.length, icone: 'bi-collection', cor: 'text-primary' },
                { rotulo: 'Aprovações pendentes', valor: pendentes.length, icone: 'bi-cpu', cor: 'text-warning' },
                { rotulo: 'Concluídos', valor: chamados.filter((c) => c.status === 'CONCLUIDO').length, icone: 'bi-check-circle', cor: 'text-success' },
              ].map((card) => (
                <div key={card.rotulo} className="col-md-4">
                  <div className="card border-0 shadow-sm h-100">
                    <div className="card-body">
                      <div className={`fs-3 ${card.cor}`}><i className={`bi ${card.icone}`}></i></div>
                      <div className="fs-2 fw-bold">{card.valor}</div>
                      <div className="text-muted small">{card.rotulo}</div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {(erro || erroAcao) && (
          <div className="alert alert-warning py-2">Erro ao carregar chamados: {erro || erroAcao}</div>
        )}

        {carregando && <p className="text-muted">Carregando chamados do setor...</p>}

        {!carregando && (
          <div className="row g-3">
            {STATUS_OPCOES.map((status) => (
              <div key={status} className="col-xl-4">
                <div className="card border-0 shadow-sm h-100">
                  <div className="card-header bg-white fw-bold d-flex justify-content-between">
                    <span>{STATUS_LABEL[status]}</span>
                    <span className={`badge ${STATUS_COR[status]}`}>{porStatus[status].length}</span>
                  </div>
                  <div className="card-body bg-light-subtle" style={{ minHeight: 320 }}>
                    {porStatus[status].length === 0 && (
                      <p className="text-muted small text-center mt-4">Nenhum chamado.</p>
                    )}
                    <div className="d-flex flex-column gap-2">
                      {porStatus[status].map((chamado) => (
                        <div key={chamado.id} className="card border-0 shadow-sm">
                          <div className="card-body p-3">
                            <div className="d-flex justify-content-between gap-2 mb-2">
                              <strong className="small">#{chamado.id} {chamado.titulo}</strong>
                              <span className={`badge ${PRIORIDADE_COR[chamado.prioridade]}`}>{PRIORIDADE_LABEL[chamado.prioridade]}</span>
                            </div>
                            <div className="small text-muted mb-2">
                              <div>{chamado.cliente_nome}</div>
                              <div>{chamado.cliente_setor || 'Sem setor'} · {formatarData(chamado.data_criacao)}</div>
                            </div>
                            <div className="d-flex flex-wrap gap-1 mb-2">
                              {chamado.prioridade_origem === 'IA' && <span className="badge text-bg-info">IA</span>}
                              {chamado.requer_aprovacao_hardware && (
                                <span className="badge text-bg-warning">
                                  {rotuloAprovacao[chamado.aprovacao_hardware] || 'Aprovação hardware'}
                                </span>
                              )}
                            </div>
                            <div className="d-flex gap-2">
                              <select
                                className="form-select form-select-sm"
                                value={chamado.status}
                                disabled={salvandoIds.includes(chamado.id)}
                                onChange={(e) => alterarStatus(chamado, e.target.value)}
                              >
                                {STATUS_OPCOES.map((opcao) => (
                                  <option key={opcao} value={opcao}>{STATUS_LABEL[opcao]}</option>
                                ))}
                              </select>
                              <button type="button" className="btn btn-sm btn-outline-primary" onClick={() => setChamadoDetalhe(chamado)}>
                                Abrir
                              </button>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {chamadoDetalhe && (
        <DetalhesChamado
          chamado={chamadoDetalhe}
          onFechar={() => setChamadoDetalhe(null)}
          onAtualizado={recarregar}
        />
      )}
    </SidebarLayout>
  );
};
