import { useCallback, useMemo, useState } from 'react';
import { SidebarLayout } from './SidebarLayout';
import { useAuth } from '../context/auth-context';
import { useRequisicao, extrairErro } from '../hooks/useRequisicao';
import { servicoService, subservicoService } from '../services/servicoService';
import { chamadoService } from '../services/chamadoService';
import { Modal } from '../components/Modal';
import { DetalhesChamado } from '../components/DetalhesChamado';
import { STATUS_LABEL, STATUS_COR, formatarData, TIPOS_PROBLEMA } from '../constants/labels';

export const Home = () => {
  const { usuario } = useAuth();
  const [busca, setBusca] = useState('');
  const [grupoAberto, setGrupoAberto] = useState(null);
  const [chamadoDetalhe, setChamadoDetalhe] = useState(null);
  const [servicoSelecionado, setServicoSelecionado] = useState(null);
  const [subservicos, setSubservicos] = useState([]);
  const [carregandoSubservicos, setCarregandoSubservicos] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [erroForm, setErroForm] = useState('');
  const [form, setForm] = useState({
    subservico_id: '',
    titulo: '',
    descricao: '',
    tipo_problema: 'duvida',
    requer_aprovacao_hardware: false,
  });

  const carregarServicos = useCallback(() => servicoService.listar(), []);
  const carregarResumo = useCallback(() => chamadoService.resumo(), []);

  const { dados: servicos, carregando: carregandoServicos, erro: erroServicos } =
    useRequisicao(carregarServicos);
  const { dados: resumo, carregando: carregandoResumo, erro: erroResumo, recarregar: recarregarResumo } =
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

  const abrirFormularioServico = async (servico) => {
    setErroForm('');
    setServicoSelecionado(servico);
    setForm({
      subservico_id: '',
      titulo: servico.nome,
      descricao: '',
      tipo_problema: 'duvida',
      requer_aprovacao_hardware: false,
    });
    setCarregandoSubservicos(true);
    try {
      const itens = await subservicoService.listar(servico.id);
      setSubservicos(itens);
    } catch (falha) {
      setSubservicos([]);
      setErroForm(extrairErro(falha));
    } finally {
      setCarregandoSubservicos(false);
    }
  };

  const fecharFormularioServico = () => {
    if (enviando) return;
    setServicoSelecionado(null);
    setSubservicos([]);
    setErroForm('');
  };

  const criarChamado = async (evento) => {
    evento.preventDefault();
    if (!servicoSelecionado) return;
    if (!form.titulo.trim() || !form.descricao.trim()) {
      setErroForm('Preencha título e descrição.');
      return;
    }
    if (!usuario?.unidade_id) {
      setErroForm('Seu usuário não possui unidade vinculada.');
      return;
    }

    setEnviando(true);
    setErroForm('');
    try {
      await chamadoService.criar({
        titulo: form.titulo.trim(),
        descricao: form.descricao.trim(),
        servico_id: servicoSelecionado.id,
        subservico_id: form.subservico_id ? Number(form.subservico_id) : undefined,
        unidade_id: usuario.unidade_id,
        tipo_problema: form.tipo_problema,
        requer_aprovacao_hardware: form.requer_aprovacao_hardware,
      });
      setServicoSelecionado(null);
      setSubservicos([]);
      await recarregarResumo();
    } catch (falha) {
      setErroForm(extrairErro(falha));
    } finally {
      setEnviando(false);
    }
  };

  const cards = [
    { rotulo: 'todos', chave: 'total', status: null },
    { rotulo: 'Abertos', chave: 'abertos', status: 'ABERTO' },
    { rotulo: 'Aguardando validação', chave: 'em_andamento', status: 'EM_ANDAMENTO' },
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
            <button
              type="button"
              className="card h-100 border shadow-sm w-100 text-start p-0"
              onClick={() => abrirFormularioServico(servico)}
            >
              <div className="card-header bg-white border-bottom-0 pt-3 d-flex align-items-center justify-content-center w-100">
                <i className={`bi ${servico.icone || 'bi-tools'} fs-4 me-2`}></i>
                <span className="fw-bold">{servico.nome}</span>
              </div>
              <div className="card-body bg-secondary text-white rounded-bottom w-100">
                <p className="card-text small mb-0">{servico.descricao}</p>
                <small className="d-block mt-2 opacity-75">Clique para abrir um chamado</small>
              </div>
            </button>
          </div>
        ))}
      </div>

      {servicoSelecionado && (
        <Modal
          titulo={`Abrir chamado — ${servicoSelecionado.nome}`}
          onFechar={fecharFormularioServico}
        >
          <form onSubmit={criarChamado}>
            <div className="mb-3">
              <label className="form-label fw-bold">Subserviço</label>
              <select
                className="form-select"
                value={form.subservico_id}
                onChange={(e) => setForm((a) => ({ ...a, subservico_id: e.target.value }))}
                disabled={carregandoSubservicos}
              >
                <option value="">
                  {carregandoSubservicos ? 'Carregando...' : 'Selecione (opcional)'}
                </option>
                {subservicos.map((sub) => (
                  <option key={sub.id} value={sub.id}>{sub.nome}</option>
                ))}
              </select>
            </div>

            <div className="mb-3">
              <label className="form-label fw-bold">Título</label>
              <input
                className="form-control"
                value={form.titulo}
                onChange={(e) => setForm((a) => ({ ...a, titulo: e.target.value }))}
                required
              />
            </div>

            <div className="mb-3">
              <label className="form-label fw-bold">Tipo</label>
              <select
                className="form-select"
                value={form.tipo_problema}
                onChange={(e) => setForm((a) => ({ ...a, tipo_problema: e.target.value }))}
              >
                {TIPOS_PROBLEMA.map((tipo) => (
                  <option key={tipo.valor} value={tipo.valor}>{tipo.rotulo}</option>
                ))}
              </select>
            </div>

            <div className="mb-3">
              <label className="form-label fw-bold">Descrição</label>
              <textarea
                className="form-control"
                rows={4}
                value={form.descricao}
                onChange={(e) => setForm((a) => ({ ...a, descricao: e.target.value }))}
                required
              />
            </div>

            <div className="form-check mb-3">
              <input
                id="home-hardware"
                type="checkbox"
                className="form-check-input"
                checked={form.requer_aprovacao_hardware}
                onChange={(e) =>
                  setForm((a) => ({ ...a, requer_aprovacao_hardware: e.target.checked }))
                }
              />
              <label className="form-check-label" htmlFor="home-hardware">
                Envolve troca de hardware
              </label>
            </div>

            {erroForm && <div className="alert alert-danger py-2 small">{erroForm}</div>}

            <div className="d-flex justify-content-end gap-2">
              <button type="button" className="btn btn-outline-secondary" onClick={fecharFormularioServico} disabled={enviando}>
                Cancelar
              </button>
              <button type="submit" className="btn btn-secondary" disabled={enviando}>
                {enviando ? 'Abrindo...' : 'Abrir chamado'}
              </button>
            </div>
          </form>
        </Modal>
      )}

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
