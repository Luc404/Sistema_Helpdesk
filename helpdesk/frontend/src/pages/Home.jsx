import { useCallback, useMemo, useState } from 'react';
import { SidebarLayout } from './SidebarLayout';
import { useRequisicao } from '../hooks/useRequisicao';
import { servicoService } from '../services/servicoService';
import { chamadoService } from '../services/chamadoService';
import { Modal } from '../components/Modal';
import { DetalhesChamado } from '../components/DetalhesChamado';
import { STATUS_LABEL, STATUS_COR, formatarData } from '../constants/labels';

export const Home = () => {
  const [busca, setBusca] = useState('');
  const [grupoAberto, setGrupoAberto] = useState(null);
  const [chamadoDetalhe, setChamadoDetalhe] = useState(null);

  const carregarServicos = useCallback(() => servicoService.listar(), []);
  const carregarResumo = useCallback(() => chamadoService.resumo(), []);

  const { dados: servicos, carregando: carregandoServicos, erro: erroServicos } =
    useRequisicao(carregarServicos);
  const { dados: resumo, carregando: carregandoResumo, erro: erroResumo } =
    useRequisicao(carregarResumo);

  const carregarGrupo = useCallback(async () => {
    if (!grupoAberto) return { itens: [], total: 0 };

    const porPagina = 100;
    const primeira = await chamadoService.listarPaginado(
      1,
      porPagina,
      true,
      grupoAberto.status,
    );
    const itens = [...primeira.itens];
    const totalPaginas = Math.ceil(primeira.total / porPagina);

    for (let pagina = 2; pagina <= totalPaginas && itens.length < primeira.total; pagina += 1) {
      const proxima = await chamadoService.listarPaginado(
        pagina,
        porPagina,
        true,
        grupoAberto.status,
      );
      if (proxima.itens.length === 0) break;
      itens.push(...proxima.itens);
    }

    return { itens, total: primeira.total };
  }, [grupoAberto]);

  const { dados: listaGrupo, carregando: carregandoGrupo, erro: erroGrupo } =
    useRequisicao(carregarGrupo, [grupoAberto?.status]);

  const servicosFiltrados = useMemo(() => {
    if (!servicos) return [];

    const termo = busca.trim().toLowerCase();

    if (!termo) return servicos;

    return servicos.filter((s) => s.nome.toLowerCase().includes(termo));
  }, [servicos, busca]);

  const cards = [
    { rotulo: 'todos', chave: 'total', status: null },
    { rotulo: 'Abertos', chave: 'abertos', status: 'ABERTO' },
    { rotulo: 'Em andamento', chave: 'em_andamento', status: 'EM_ANDAMENTO' },
    { rotulo: 'Concluídos', chave: 'concluidos', status: 'CONCLUIDO' },
  ];

  const chamadosDoGrupo = listaGrupo?.itens || [];
  const grupoTotal = grupoAberto
    ? resumo?.[grupoAberto.chave] ?? listaGrupo?.total ?? 0
    : 0;

  return (
    <SidebarLayout>
      <div className="row justify-content-center mb-4">
        <div className="col-md-8">
          <div className="input-group input-group-lg rounded-pill border bg-white shadow-sm">
            <span className="input-group-text bg-transparent border-0 pe-0 ms-2">
              <i className="bi bi-search text-muted"></i>
            </span>
            <input
              type="text"
              className="form-control border-0 shadow-none ps-3"
              placeholder="O que você procura"
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
            />
          </div>
        </div>
      </div>

      <div className="text-center mb-3">
        <span className="bg-secondary text-white px-4 py-2 rounded-top fw-bold">Chamados</span>
      </div>

      <div className="row g-3 mb-4 text-center">
        {cards.map((card) => (
          <div className="col-6 col-md-3" key={card.rotulo}>
            <button
              type="button"
              className="p-3 bg-secondary text-white rounded shadow-sm w-100 h-100 border-0"
              onClick={() => {
                setChamadoDetalhe(null);
                setGrupoAberto(card);
              }}
            >
              <h3 className="mb-0">{carregandoResumo ? '...' : resumo?.[card.chave] ?? 0}</h3>
              <small>{card.rotulo}</small>
            </button>
          </div>
        ))}
      </div>

      {erroResumo && (
        <div className="alert alert-danger py-2 small" role="alert">
          {erroResumo}
        </div>
      )}

      {carregandoServicos && (
        <p className="text-center text-muted">Carregando serviços...</p>
      )}

      {erroServicos && (
        <div className="alert alert-danger py-2 small" role="alert">
          {erroServicos}
        </div>
      )}

      {!carregandoServicos && !erroServicos && servicosFiltrados.length === 0 && (
        <p className="text-center text-muted">Nenhum serviço encontrado.</p>
      )}

      <div className="row g-3">
        {servicosFiltrados.map((servico) => (
          <div key={servico.id} className="col-md-4">
            <div className="card h-100 border shadow-sm">
              <div className="card-header bg-white border-bottom-0 pt-3 d-flex align-items-center justify-content-center">
                <i className={`bi ${servico.icone || 'bi-tools'} fs-4 me-2`}></i>
                <span className="fw-bold">{servico.nome}</span>
              </div>
              <div className="card-body bg-secondary text-white rounded-bottom">
                <p className="card-text small mb-0">{servico.descricao}</p>
              </div>
            </div>
          </div>
        ))}
      </div>

      {!chamadoDetalhe && grupoAberto && (
        <Modal titulo={`Chamados — ${grupoAberto.rotulo}`} onFechar={() => setGrupoAberto(null)}>
          {erroGrupo && (
            <div className="alert alert-danger py-2 small" role="alert">
              {erroGrupo}
            </div>
          )}

          {carregandoGrupo && (
            <div className="text-center text-muted py-4">
              <div className="spinner-border spinner-border-sm text-secondary" role="status">
                <span className="visually-hidden">Carregando...</span>
              </div>
            </div>
          )}

          {!carregandoGrupo && !erroGrupo && (
            <>
              <p className="small text-muted mb-2">
                Exibindo {chamadosDoGrupo.length} de {grupoTotal} chamados
              </p>
              {chamadosDoGrupo.length === 0 ? (
                <p className="text-center text-muted mb-0">Nenhum chamado neste grupo.</p>
              ) : (
                <div className="table-responsive">
                  <table className="table table-sm table-bordered align-middle mb-0">
                    <thead className="table-light">
                      <tr>
                        <th>Id</th>
                        <th>Título</th>
                        <th>Serviço</th>
                        <th>Status</th>
                        <th>Data</th>
                        <th></th>
                      </tr>
                    </thead>
                    <tbody>
                      {chamadosDoGrupo.map((item) => (
                        <tr key={item.id}>
                          <td>{item.id}</td>
                          <td className="fw-bold">{item.titulo}</td>
                          <td>{item.servico_nome}</td>
                          <td>
                            <span className={`badge ${STATUS_COR[item.status]}`}>
                              {STATUS_LABEL[item.status] || item.status}
                            </span>
                          </td>
                          <td>{formatarData(item.data_criacao)}</td>
                          <td className="text-center">
                            <button
                              type="button"
                              className="btn btn-outline-secondary btn-sm"
                              onClick={() => setChamadoDetalhe(item)}
                              aria-label={`Ver detalhes do chamado ${item.id}`}
                            >
                              <i className="bi bi-eye"></i>
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </>
          )}
        </Modal>
      )}

      {chamadoDetalhe && (
        <DetalhesChamado
          chamado={chamadoDetalhe}
          onFechar={() => setChamadoDetalhe(null)}
        />
      )}
    </SidebarLayout>
  );
};
