import { useCallback, useMemo, useState } from 'react';
import { SidebarLayout } from './SidebarLayout';
import { DetalhesChamado } from '../components/DetalhesChamado';
import { useRequisicao, extrairErro } from '../hooks/useRequisicao';
import { chamadoService } from '../services/chamadoService';
import {
  STATUS_LABEL,
  STATUS_COR,
  PRIORIDADE_LABEL,
  PRIORIDADE_COR,
  PRIORIDADE_PESO,
  formatarData,
} from '../constants/labels';

const TAMANHO_PAGINA = 9;

export const ChamadosTecnico = () => {
  const [busca, setBusca] = useState('');
  const [pagina, setPagina] = useState(1);
  const [salvandoId, setSalvandoId] = useState(null);
  const [erroAcao, setErroAcao] = useState('');
  const [chamadoDetalhe, setChamadoDetalhe] = useState(null);

  const carregarChamados = useCallback(
    () => chamadoService.listarPaginado(pagina, TAMANHO_PAGINA, true),
    [pagina],
  );

  const { dados: lista, carregando, erro, recarregar } = useRequisicao(carregarChamados, [pagina]);

  const chamados = useMemo(() => lista?.itens || [], [lista]);
  const total = lista?.total || 0;
  const totalPaginas = Math.max(1, Math.ceil(total / TAMANHO_PAGINA));

  const chamadosFiltrados = useMemo(() => {
    const termo = busca.trim();
    const filtrados = termo
      ? chamados.filter((chamado) => String(chamado.id).includes(termo))
      : chamados;

    return [...filtrados].sort((a, b) => {
      const peso = (PRIORIDADE_PESO[b.prioridade] || 0) - (PRIORIDADE_PESO[a.prioridade] || 0);
      if (peso !== 0) return peso;
      return new Date(b.data_criacao) - new Date(a.data_criacao);
    });
  }, [chamados, busca]);

  const irParaPagina = (novaPagina) => {
    setChamadoDetalhe(null);
    setPagina(novaPagina);
  };

  const alterarStatus = async (chamado, novoStatus) => {
    setErroAcao('');
    setSalvandoId(chamado.id);

    try {
      await chamadoService.atualizar(chamado.id, { status: novoStatus });
      await recarregar();
    } catch (falha) {
      setErroAcao(extrairErro(falha));
    } finally {
      setSalvandoId(null);
    }
  };

  return (
    <SidebarLayout>
      <div className="text-center mb-3">
        <span className="bg-secondary text-white px-5 py-2 rounded-pill fw-bold fs-5">chamados</span>
      </div>

      <div className="card p-3 border-secondary shadow-sm">
        <div className="input-group rounded-pill border bg-white mb-3">
          <span className="input-group-text bg-transparent border-0 pe-0 ms-2">
            <i className="bi bi-search text-muted"></i>
          </span>
          <input
            type="text"
            className="form-control border-0 shadow-none ps-3"
            placeholder="Chamados por id"
            value={busca}
            onChange={(evento) => setBusca(evento.target.value)}
          />
        </div>
        {busca && <small className="text-muted d-block mb-2">A busca filtra a página atual.</small>}

        {carregando && <p className="text-center text-muted mb-2">Carregando chamados...</p>}

        {erro && (
          <div className="alert alert-danger py-2 small" role="alert">
            {erro}
          </div>
        )}

        {erroAcao && (
          <div className="alert alert-danger py-2 small" role="alert">
            {erroAcao}
          </div>
        )}

        <div className="table-responsive">
          <table className="table table-bordered text-center align-middle mb-0">
            <thead className="table-light">
              <tr>
                <th>Id</th>
                <th>Nome</th>
                <th>Critério</th>
                <th>Status</th>
                <th>Data</th>
                <th>Usuário</th>
                <th>Setor</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {chamadosFiltrados.map((chamado) => (
                <tr
                  key={chamado.id}
                  onClick={() => setChamadoDetalhe(chamado)}
                  style={{ cursor: 'pointer' }}
                  title="Clique para ver os detalhes"
                >
                  <td>{chamado.id}</td>
                  <td className="fw-bold">{chamado.servico_nome}</td>
                  <td title={chamado.prioridade_justificativa || undefined}>
                    <span className={`badge ${PRIORIDADE_COR[chamado.prioridade] || 'text-bg-secondary'}`}>
                      {PRIORIDADE_LABEL[chamado.prioridade] || chamado.prioridade}
                    </span>
                  </td>
                  <td onClick={(evento) => evento.stopPropagation()}>
                    <select
                      className={`form-select form-select-sm w-auto mx-auto ${STATUS_COR[chamado.status]}`}
                      value={chamado.status}
                      disabled={salvandoId === chamado.id}
                      onChange={(evento) => alterarStatus(chamado, evento.target.value)}
                      aria-label={`Status do chamado ${chamado.id}`}
                    >
                      {Object.entries(STATUS_LABEL).map(([valor, rotulo]) => (
                        <option key={valor} value={valor}>
                          {rotulo}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td>{formatarData(chamado.data_criacao)}</td>
                  <td>{chamado.cliente_nome}</td>
                  <td>{chamado.cliente_setor || '—'}</td>
                  <td>
                    <i className="bi bi-chevron-right text-muted"></i>
                  </td>
                </tr>
              ))}

              {!carregando && chamadosFiltrados.length === 0 && (
                <tr>
                  <td colSpan={8} className="text-muted">
                    Nenhum chamado encontrado.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <div className="d-flex justify-content-between align-items-center mt-2">
          <span className="text-muted small">
            Página {pagina} de {totalPaginas} — {total} chamados
          </span>
          <div className="btn-group btn-group-sm" role="group" aria-label="Paginação">
            <button
              type="button"
              className="btn btn-outline-secondary"
              onClick={() => irParaPagina(pagina - 1)}
              disabled={pagina <= 1 || carregando}
            >
              Anterior
            </button>
            <button
              type="button"
              className="btn btn-outline-secondary"
              onClick={() => irParaPagina(pagina + 1)}
              disabled={pagina >= totalPaginas || carregando}
            >
              Próxima
            </button>
          </div>
        </div>
      </div>

      {chamadoDetalhe && (
        <DetalhesChamado
          chamado={chamadoDetalhe}
          onFechar={() => setChamadoDetalhe(null)}
        />
      )}
    </SidebarLayout>
  );
};
