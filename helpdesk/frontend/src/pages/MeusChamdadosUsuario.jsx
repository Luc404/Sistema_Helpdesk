import { useCallback, useMemo, useState } from 'react';
import { SidebarLayout } from './SidebarLayout';
import { useRequisicao } from '../hooks/useRequisicao';
import { chamadoService } from '../services/chamadoService';
import { DetalhesChamado } from '../components/DetalhesChamado';
import { STATUS_LABEL, STATUS_COR, formatarData } from '../constants/labels';

const TAMANHO_PAGINA = 9;

export const MeusChamadosUsuario = () => {
  const [busca, setBusca] = useState('');
  const [pagina, setPagina] = useState(1);
  const [chamadoDetalhe, setChamadoDetalhe] = useState(null);

  const carregarChamados = useCallback(
    () => chamadoService.listarPaginado(pagina, TAMANHO_PAGINA, true),
    [pagina],
  );

  const { dados: lista, carregando, erro } = useRequisicao(carregarChamados, [pagina]);

  const chamados = useMemo(() => lista?.itens || [], [lista]);
  const total = lista?.total || 0;
  const totalPaginas = Math.max(1, Math.ceil(total / TAMANHO_PAGINA));

  const chamadosFiltrados = useMemo(() => {
    const termo = busca.trim().toLowerCase();

    if (!termo) return chamados;

    return chamados.filter((chamado) => chamado.titulo.toLowerCase().includes(termo));
  }, [chamados, busca]);

  const irParaPagina = (novaPagina) => {
    setChamadoDetalhe(null);
    setPagina(novaPagina);
  };

  return (
    <SidebarLayout>
      <div className="page-shell">
        <div className="mb-3">
          <span className="page-title-pill">Meus chamados</span>
        </div>

        <div className="card p-3 border-0 shadow-sm">
        <div className="mb-3">
          <div className="input-group rounded-pill border bg-white">
            <span className="input-group-text bg-transparent border-0 pe-0 ms-2">
              <i className="bi bi-search text-muted"></i>
            </span>
            <input
              type="text"
              className="form-control border-0 shadow-none ps-3"
              placeholder="O que você procura"
              value={busca}
              onChange={(evento) => setBusca(evento.target.value)}
            />
          </div>
          {busca && <small className="text-muted d-block mt-1">A busca filtra a página atual.</small>}
        </div>

        {carregando && <p className="text-center text-muted mb-2">Carregando chamados...</p>}

        {erro && (
          <div className="alert alert-danger py-2 small" role="alert">
            {erro}
          </div>
        )}

        <div className="table-responsive">
          <table className="table table-bordered text-center align-middle mb-0">
            <thead className="table-light">
              <tr>
                <th>Id</th>
                <th>Nome</th>
                <th>Status</th>
                <th>Data</th>
                <th>Unidade</th>
                <th>Setor</th>
              </tr>
            </thead>
            <tbody>
              {chamadosFiltrados.map((chamado) => (
                <tr
                  key={chamado.id}
                  style={{ cursor: 'pointer' }}
                  onClick={() => setChamadoDetalhe(chamado)}
                >
                  <td>{chamado.id}</td>
                  <td className="fw-bold">{chamado.titulo}</td>
                  <td>
                    <span className={`badge ${STATUS_COR[chamado.status]}`}>
                      {STATUS_LABEL[chamado.status] || chamado.status}
                    </span>
                  </td>
                  <td>{formatarData(chamado.data_criacao)}</td>
                  <td>{chamado.unidade_nome}</td>
                  <td>{chamado.cliente_setor || '—'}</td>
                </tr>
              ))}

              {!carregando && chamadosFiltrados.length === 0 && (
                <tr>
                  <td colSpan={6} className="text-muted">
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
      </div>
    </SidebarLayout>
  );
};
