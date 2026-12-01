// ============================================
// GERENCIAMENTO DE SERVIÇOS (admin)
// ============================================
// Bloco que aparece na tela /servicos e permite criar, editar e remover
// os serviços de suporte, além de escolher quais técnicos atendem cada
// serviço (usado pelo roteamento automático dos chamados).
//
// PERMISSÕES
//   O backend aceita POST/PUT/DELETE /servicos somente para ADMIN
//   (require_roles em servico_router.py). A rota /servicos também é
//   exclusiva do admin no frontend.
//
// O QUE CADA AÇÃO CHAMA NO BACKEND
//   criar     -> POST   /servicos/            (ServicoCreate)
//   salvar    -> PUT    /servicos/{id}        (ServicoUpdate, update parcial)
//   remover   -> DELETE /servicos/{id}        (devolve 204, sem corpo)
//
// Os técnicos marcados no formulário vão em "tecnicos_ids" e são
// persistidos na tabela tecnico_servicos (relação técnico x serviço).
//
// APÓS CADA AÇÃO a lista é recarregada, e não atualizada na mão: o
// servidor é a fonte da verdade e recarregar custa um GET em uma lista
// pequena. Assim a tela nunca mostra um estado que o banco não tem.

import { useCallback, useMemo, useState } from 'react';
import { useRequisicao } from '../hooks/useRequisicao';
import { servicoService, subservicoService } from '../services/servicoService';
import { setorService } from '../services/setorService';
import { usuarioService } from '../services/usuarioService';
import { traduzirErroApi } from '../services/erroApi';
import { ICONES_SERVICO } from '../constants/labels';

// Formulário vazio, usado tanto no modo "criar" quanto quando o admin
// decide cancelar uma edição.
const FORMULARIO_VAZIO = {
  nome: '',
  descricao: '',
  icone: '',
};

export const GerenciarServicos = () => {
  const carregarServicos = useCallback(() => servicoService.listar(), []);
  const { dados: servicos, carregando, erro: erroLista, recarregar } =
    useRequisicao(carregarServicos);
  const { dados: setores } = useRequisicao(useCallback(() => setorService.listar(), []));

  const carregarTecnicos = useCallback(() => usuarioService.listar(), []);
  const { dados: usuarios } = useRequisicao(carregarTecnicos);
  const tecnicos = useMemo(
    () => (usuarios || []).filter((u) => u.role === 'TECNICO' && u.status === 'ATIVO'),
    [usuarios],
  );
  const nomeTecnicoPorId = useMemo(
    () => new Map((usuarios || []).map((u) => [u.id, u.nome])),
    [usuarios],
  );

  // ----- ESTADO DO FORMULÁRIO -----

  // Id do serviço em edição. Null = o formulário está criando um novo.
  // Guardar o id (e não o objeto) evita que a lista recarregada
  // sobrescreva o formulário com dados desatualizados durante a edição.
  const [editandoId, setEditandoId] = useState(null);

  // Campos do formulário.
  const [formData, setFormData] = useState(FORMULARIO_VAZIO);
  const [setorId, setSetorId] = useState('');
  const [tecnicosIds, setTecnicosIds] = useState([]);
  const [novoSubservico, setNovoSubservico] = useState({});

  // Erro e sucesso das AÇÕES do formulário (criar/editar/remover).
  const [erro, setErro] = useState('');
  const [sucesso, setSucesso] = useState('');
  const [enviando, setEnviando] = useState(false);

  // Id do serviço sendo removido, para travar só aquele botão.
  const [removendoId, setRemovendoId] = useState(null);

  const carregarSubservicos = useCallback(() => subservicoService.listar(), []);
  const {
    dados: subservicos,
    recarregar: recarregarSubservicos,
  } = useRequisicao(carregarSubservicos);

  const subservicosPorServico = useMemo(() => {
    const mapa = new Map();
    for (const item of subservicos || []) {
      const lista = mapa.get(item.servico_id) || [];
      lista.push(item);
      mapa.set(item.servico_id, lista);
    }
    return mapa;
  }, [subservicos]);

  // Atualiza um campo do formulário a partir do "name" do input.
  const handleChange = (e) => {
    const { name, value } = e.target;

    setFormData((anterior) => ({ ...anterior, [name]: value }));
  };

  // Marca/desmarca um técnico habilitado a atender o serviço.
  const alternarTecnico = (tecnicoId) => {
    setTecnicosIds((anteriores) =>
      anteriores.includes(tecnicoId)
        ? anteriores.filter((id) => id !== tecnicoId)
        : [...anteriores, tecnicoId],
    );
  };

  // Salva o serviço: cria se não estiver editando, atualiza se estiver.
  // PUT /servicos/ é exclusivo do ADMIN, então um 403 aqui significa
  // que a sessão expirou ou o perfil mudou no meio da sessão.
  const handleSubmit = async (e) => {
    e.preventDefault();

    // Limpa os avisos da tentativa anterior.
    setErro('');
    setSucesso('');

    // Validações locais. O backend exige "nome" e "descricao" (não
    // opcionais em ServicoCreate), então avisar aqui evita uma ida ao
    // servidor para receber um 422 com a mesma informação.
    if (!formData.nome.trim()) {
      setErro('Informe o nome do serviço.');
      return;
    }

    if (!formData.descricao.trim()) {
      setErro('Descreva o serviço.');
      return;
    }

    setEnviando(true);

    try {
      const payload = {
        nome: formData.nome.trim(),
        descricao: formData.descricao.trim(),
        icone: formData.icone.trim() || null,
        setor_id: setorId ? Number(setorId) : null,
        tecnicos_ids: tecnicosIds,
      };

      if (editandoId) {
        await servicoService.atualizar(editandoId, payload);
        setSucesso('Serviço atualizado com sucesso.');
      } else {
        await servicoService.criar(payload);
        setSucesso('Serviço criado com sucesso.');
      }

      // Volta ao modo "criar" para o admin poder cadastrar outro em
      // seguida, sem precisar clicar em "Novo serviço".
      setEditandoId(null);
      setFormData(FORMULARIO_VAZIO);
      setTecnicosIds([]);
      setSetorId('');
      await recarregar();
    } catch (falha) {
      // 403 = sem permissão (perfil não é ADMIN);
      // 422 = campo inválido; 404 = id não existe mais.
      const { texto } = traduzirErroApi(falha, editandoId ? 'atualizar o serviço' : 'criar o serviço');

      setErro(texto);
    } finally {
      setEnviando(false);
    }
  };

  // Entra no modo de edição: copia os dados do serviço para o formulário.
  const iniciarEdicao = (servico) => {
    setErro('');
    setSucesso('');
    setEditandoId(servico.id);
    setFormData({
      nome: servico.nome,
      descricao: servico.descricao,
      icone: servico.icone || '',
    });
    setSetorId(servico.setor_id ? String(servico.setor_id) : '');
    setTecnicosIds(servico.tecnicos_ids || []);
  };

  // Sai do modo de edição e limpa o formulário.
  const cancelarEdicao = () => {
    setEditandoId(null);
    setFormData(FORMULARIO_VAZIO);
    setTecnicosIds([]);
    setSetorId('');
    setErro('');
    setSucesso('');
  };

  // Remove um serviço.
  // ATENÇÃO: a remoção pode falhar se existirem chamados abertos para
  // ele — a chave estrangeira do Ticket impede a exclusão. Nesse caso o
  // 500/404 do backend aparece na mensagem de erro abaixo.
  const remover = async (servico) => {
    setErro('');
    setSucesso('');

    const confirmado = window.confirm(
      `Remover o serviço "${servico.nome}"?\n\nChamados que já usam este serviço não poderão ser removidos.`
    );

    if (!confirmado) return;

    setRemovendoId(servico.id);

    try {
      await servicoService.remover(servico.id);
      setSucesso('Serviço removido com sucesso.');
      if (editandoId === servico.id) cancelarEdicao();
      await recarregar();
      await recarregarSubservicos();
    } catch (falha) {
      const { texto } = traduzirErroApi(falha, 'remover o serviço');
      setErro(texto);
    } finally {
      setRemovendoId(null);
    }
  };

  const criarSubservico = async (servicoId) => {
    const nome = (novoSubservico[servicoId] || '').trim();
    if (!nome) return;

    setErro('');
    setSucesso('');
    try {
      await subservicoService.criar({ nome, servico_id: servicoId });
      setNovoSubservico((anterior) => ({ ...anterior, [servicoId]: '' }));
      await recarregarSubservicos();
      setSucesso('Subserviço criado com sucesso.');
    } catch (falha) {
      const { texto } = traduzirErroApi(falha, 'criar o subserviço');
      setErro(texto);
    }
  };

  const removerSubservico = async (subservico) => {
    if (!window.confirm(`Remover o subserviço "${subservico.nome}"?`)) return;
    setErro('');
    setSucesso('');
    try {
      await subservicoService.remover(subservico.id);
      await recarregarSubservicos();
      setSucesso('Subserviço removido com sucesso.');
    } catch (falha) {
      const { texto } = traduzirErroApi(falha, 'remover o subserviço');
      setErro(texto);
    }
  };

  const servicosVisiveis = servicos || [];

  return (
    <div className="card p-3 border-0 shadow-sm mb-4">
      <div className="d-flex justify-content-between align-items-center mb-3">
        <div>
          <h5 className="fw-bold mb-0"><i className="bi bi-tools me-2"></i>Serviços</h5>
          <small className="text-muted">Serviços disponíveis para abertura e gestão de chamados.</small>
        </div>
        {!editandoId && servicos?.length > 0 && (
          <button
            type="button"
            className="btn btn-outline-secondary btn-sm rounded-pill"
            onClick={() => { setFormData(FORMULARIO_VAZIO); setSetorId(''); setTecnicosIds([]); setErro(''); setSucesso(''); }}
          >
            Limpar
          </button>
        )}
      </div>

      {/* Mensagens do formulário */}
      {erro && (
        <div className="alert alert-danger py-2 small" role="alert">
          {erro}
        </div>
      )}

      {sucesso && (
        <div className="alert alert-success py-2 small" role="alert">
          {sucesso}
        </div>
      )}

      {/* ----- FORMULÁRIO DE CRIAÇÃO / EDIÇÃO -----
          O mesmo formulário serve para os dois casos; muda apenas o
          texto do botão e a cor, definidos mais abaixo. */}
      <form onSubmit={handleSubmit} className="mb-3">
        {/* Campo: Nome do serviço.
            "maxLength" evita travar a API com um texto gigante; o campo
            id é único porque esta tela só tem um formulário. */}
        <div className="row g-2">
          <div className="col-md-4">
            <label className="form-label small fw-bold" htmlFor="servicoNome">
              Nome
            </label>
            <input
              id="servicoNome"
              type="text"
              name="nome"
              className="form-control form-control-sm"
              placeholder="Ex.: Suporte de TI"
              maxLength={100}
              value={formData.nome}
              onChange={handleChange}
              required
            />
          </div>

          {/* Campo: Descrição */}
          <div className="col-md-5">
            <label className="form-label small fw-bold" htmlFor="servicoDescricao">
              Descrição
            </label>
            <input
              id="servicoDescricao"
              type="text"
              name="descricao"
              className="form-control form-control-sm"
              placeholder="Do que este serviço se charge"
              maxLength={200}
              value={formData.descricao}
              onChange={handleChange}
              required
            />
          </div>

          <div className="col-md-3">
            <label className="form-label small fw-bold" htmlFor="servicoIcone">
              Ícone
            </label>
            <select
              id="servicoIcone"
              name="icone"
              className="form-select form-select-sm"
              value={formData.icone}
              onChange={handleChange}
            >
              {ICONES_SERVICO.map((opcao) => (
                <option key={opcao.valor} value={opcao.valor}>
                  {opcao.rotulo}
                </option>
              ))}
            </select>
          </div>

          <div className="col-md-4">
            <label className="form-label small fw-bold" htmlFor="servicoSetor">
              Setor responsável
            </label>
            <select
              id="servicoSetor"
              className="form-select form-select-sm"
              value={setorId}
              onChange={(e) => setSetorId(e.target.value)}
            >
              <option value="">Geral / sem setor</option>
              {setores?.map((setor) => (
                <option key={setor.id} value={setor.id}>
                  {setor.nome}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Técnicos habilitados: usados pelo roteamento automático dos
            chamados deste serviço. Sem vínculo, cai no fallback de menor
            carga entre os técnicos ativos. */}
        <div className="mt-3">
          <span className="form-label small fw-bold d-block mb-2">
            Técnicos habilitados a atender este serviço
          </span>

          {tecnicos.length === 0 ? (
            <p className="text-muted small mb-0">Nenhum técnico ativo cadastrado.</p>
          ) : (
            <div className="d-flex flex-wrap gap-3">
              {tecnicos.map((tecnico) => (
                <div className="form-check" key={tecnico.id}>
                  <input
                    className="form-check-input"
                    type="checkbox"
                    id={`servicoTecnico${tecnico.id}`}
                    checked={tecnicosIds.includes(tecnico.id)}
                    onChange={() => alternarTecnico(tecnico.id)}
                  />
                  <label
                    className="form-check-label small"
                    htmlFor={`servicoTecnico${tecnico.id}`}
                  >
                    {tecnico.nome}
                  </label>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="d-flex gap-2 mt-3">
          <button
            type="submit"
            disabled={enviando}
            className={`btn btn-sm rounded-pill px-4 fw-bold ${
              editandoId ? 'btn-warning' : 'btn-secondary'
            }`}
          >
            {enviando
              ? 'Salvando...'
              : editandoId
                ? 'Salvar alterações'
                : 'Cadastrar serviço'}
          </button>

          {editandoId && (
            <button
              type="button"
              className="btn btn-outline-secondary btn-sm rounded-pill px-4"
              onClick={cancelarEdicao}
            >
              Cancelar
            </button>
          )}
        </div>
      </form>

      {/* ----- LISTA DE SERVIÇOS JÁ CADASTRADOS -----
          Mostra o que já existe no banco, permitindo editar ou remover
          direto da linha. */}
      {carregando && <p className="text-muted small mb-0">Carregando serviços...</p>}

      {/* Erro ao LISTAR os serviços. É separado do "erro" do formulário
          acima porque é outro problema: aqui a lista é que não carregou,
          e o formulário continua utilizável. */}
      {erroLista && (
        <div className="alert alert-warning py-2 small" role="alert">
          Não foi possível carregar a lista de serviços: {erroLista}
        </div>
      )}

      {!carregando && servicosVisiveis.length === 0 && (
        <p className="text-muted small mb-0">Nenhum serviço cadastrado ainda.</p>
      )}

      {!carregando && servicosVisiveis.length > 0 && (
        <div className="table-responsive">
          <table className="table table-sm table-bordered align-middle mb-0">
            <thead className="table-light">
              <tr>
                <th style={{ width: '60px' }}>Ícone</th>
                <th>Nome</th>
                <th>Descrição</th>
                <th>Setor</th>
                <th>Técnicos</th>
                <th>Subserviços</th>
                <th style={{ width: '150px' }}>Ações</th>
              </tr>
            </thead>
            <tbody>
              {servicosVisiveis.map((servico) => (
                <tr key={servico.id} className={editandoId === servico.id ? 'table-warning' : ''}>
                  {/* Prévia do ícone. "bi-tools" é o mesmo padrão usado
                      na Home quando o serviço não tem ícone definido. */}
                  <td className="text-center">
                    <i className={`bi ${servico.icone || 'bi-tools'} fs-5`}></i>
                  </td>
                  <td className="fw-bold">{servico.nome}</td>
                  <td className="small">{servico.descricao}</td>
                  <td className="small">{setores?.find((setor) => setor.id === servico.setor_id)?.nome || 'Geral'}</td>
                  <td className="small">
                    {(servico.tecnicos_ids || []).length === 0
                      ? '—'
                      : servico.tecnicos_ids
                          .map((id) => nomeTecnicoPorId.get(id) || `#${id}`)
                          .join(', ')}
                  </td>
                  <td className="small">
                    <div className="d-flex flex-column gap-1">
                      {(subservicosPorServico.get(servico.id) || []).map((sub) => (
                        <div key={sub.id} className="d-flex justify-content-between gap-2">
                          <span>{sub.nome}</span>
                          <button
                            type="button"
                            className="btn btn-link btn-sm text-danger p-0"
                            onClick={() => removerSubservico(sub)}
                            aria-label={`Remover subserviço ${sub.nome}`}
                          >
                            <i className="bi bi-x-circle"></i>
                          </button>
                        </div>
                      ))}
                      <div className="d-flex gap-1 mt-1">
                        <input
                          className="form-control form-control-sm"
                          placeholder="Novo subserviço"
                          value={novoSubservico[servico.id] || ''}
                          onChange={(e) =>
                            setNovoSubservico((anterior) => ({
                              ...anterior,
                              [servico.id]: e.target.value,
                            }))
                          }
                        />
                        <button
                          type="button"
                          className="btn btn-outline-secondary btn-sm"
                          onClick={() => criarSubservico(servico.id)}
                        >
                          +
                        </button>
                      </div>
                    </div>
                  </td>
                  <td className="text-center">
                    <div className="d-flex justify-content-center gap-1">
                      {/* Botão editar: carrega os dados no formulário */}
                      <button
                        type="button"
                        className="btn btn-outline-secondary btn-sm"
                        onClick={() => iniciarEdicao(servico)}
                        aria-label={`Editar serviço ${servico.nome}`}
                      >
                        <i className="bi bi-pencil"></i>
                      </button>

                      {/* Botão remover: some enquanto a requisição da
                          própria linha está em andamento. */}
                      <button
                        type="button"
                        className="btn btn-outline-danger btn-sm"
                        onClick={() => remover(servico)}
                        disabled={removendoId === servico.id}
                        aria-label={`Remover serviço ${servico.nome}`}
                      >
                        {removendoId === servico.id ? (
                          <span className="spinner-border spinner-border-sm"></span>
                        ) : (
                          <i className="bi bi-trash"></i>
                        )}
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};
