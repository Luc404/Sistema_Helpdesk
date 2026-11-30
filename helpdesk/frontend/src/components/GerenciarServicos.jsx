// ============================================
// GERENCIAMENTO DE SERVIÇOS (perfil TÉCNICO)
// ============================================
// Bloco que aparece na tela do técnico (pages/ChamadosTecnico.jsx) e
// permite criar, editar e remover os serviços de suporte.
//
// POR QUE ESTA PARTE SÓ EXISTE PARA O TÉCNICO
//   O backend restringe POST /servicos/, PUT /servicos/{id} e
//   DELETE /servicos/{id} ao role TECNICO (veja require_roles em
//   app/routers/servico_router.py). Qualquer outro perfil receberia 403.
//   Por isso o bloco só é renderizado para o técnico — mesmo escondido,
//   a API continuaria recusando as chamadas.
//
// O QUE CADA AÇÃO CHAMA NO BACKEND
//   criar     -> POST   /servicos/            (ServicoCreate)
//   salvar    -> PUT    /servicos/{id}        (ServicoUpdate, update parcial)
//   remover   -> DELETE /servicos/{id}        (devolve 204, sem corpo)
//
// APÓS CADA AÇÃO a lista é recarregada, e não atualizada na mão: o
// servidor é a fonte da verdade e recarregar custa um GET em uma lista
// pequena. Assim a tela nunca mostra um estado que o banco não tem.

import { useCallback, useMemo, useState } from 'react';
import { useAuth } from '../context/auth-context';
import { useRequisicao } from '../hooks/useRequisicao';
import { servicoService } from '../services/servicoService';
import { setorService } from '../services/setorService';
import { traduzirErroApi } from '../services/erroApi';
import { ICONES_SERVICO } from '../constants/labels';

// Formulário vazio, usado tanto no modo "criar" quanto quando o técnico
// decide cancelar uma edição.
const FORMULARIO_VAZIO = {
  nome: '',
  descricao: '',
  icone: '',
};

export const GerenciarServicos = () => {
  const { usuario } = useAuth();
  const isAdmin = usuario?.role === 'ADMIN';
  const setoresGerenciados = useMemo(
    () => usuario?.setores_gerenciados || [],
    [usuario],
  );

  const carregarServicos = useCallback(() => servicoService.listar(), []);
  const { dados: servicos, carregando, erro: erroLista, recarregar } =
    useRequisicao(carregarServicos);
  const { dados: setores } = useRequisicao(useCallback(() => setorService.listar(), []));

  // ----- ESTADO DO FORMULÁRIO -----

  // Id do serviço em edição. Null = o formulário está criando um novo.
  // Guardar o id (e não o objeto) evita que a lista recarregada
  // sobrescreva o formulário com dados desatualizados durante a edição.
  const [editandoId, setEditandoId] = useState(null);

  // Campos do formulário.
  const [formData, setFormData] = useState(FORMULARIO_VAZIO);
  const [setorId, setSetorId] = useState('');

  // Erro e sucesso das AÇÕES do formulário (criar/editar/remover).
  const [erro, setErro] = useState('');
  const [sucesso, setSucesso] = useState('');
  const [enviando, setEnviando] = useState(false);

  // Id do serviço sendo removido, para travar só aquele botão.
  const [removendoId, setRemovendoId] = useState(null);

  // Atualiza um campo do formulário a partir do "name" do input.
  const handleChange = (e) => {
    const { name, value } = e.target;

    setFormData((anterior) => ({ ...anterior, [name]: value }));
  };

  // Salva o serviço: cria se não estiver editando, atualiza se estiver.
  // PUT /servicos/ só existe para TÉCNICO, então um 403 aqui significa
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
      };

      if (editandoId) {
        await servicoService.atualizar(editandoId, payload);
        setSucesso('Serviço atualizado com sucesso.');
      } else {
        await servicoService.criar(payload);
        setSucesso('Serviço criado com sucesso.');
      }

      // Volta ao modo "criar" para o técnico poder cadastrar outro em
      // seguida, sem precisar clicar em "Novo serviço".
      setEditandoId(null);
      setFormData(FORMULARIO_VAZIO);
      setSetorId(setoresGerenciados[0]?.id ? String(setoresGerenciados[0].id) : '');
      await recarregar();
    } catch (falha) {
      // 403 = sem permissão (perfil não é TÉCNICO);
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
  };

  // Sai do modo de edição e limpa o formulário.
  const cancelarEdicao = () => {
    setEditandoId(null);
    setFormData(FORMULARIO_VAZIO);
    setSetorId(setoresGerenciados[0]?.id ? String(setoresGerenciados[0].id) : '');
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

    // Pede confirmação: a ação não tem como desfazer e afeta os
    // <select> de serviço já usados em chamados abertos.
    const confirmado = window.confirm(
      `Remover o serviço "${servico.nome}"?\n\nChamados que já usam este serviço não poderão ser removidos.`
    );

    if (!confirmado) return;

    setRemovendoId(servico.id);

    try {
      await servicoService.remover(servico.id);

      setSucesso('Serviço removido com sucesso.');

      // Se o serviço removido era o que estava em edição, a edição dele
      // não faz mais sentido: volta o formulário para o modo "criar".
      if (editandoId === servico.id) {
        cancelarEdicao();
      }

      await recarregar();
    } catch (falha) {
      const { texto } = traduzirErroApi(falha, 'remover o serviço');

      setErro(texto);
    } finally {
      setRemovendoId(null);
    }
  };

  const servicosVisiveis = useMemo(() => {
    if (isAdmin) return servicos || [];
    const ids = new Set(setoresGerenciados.map((s) => s.id));
    return (servicos || []).filter((servico) => !servico.setor_id || ids.has(servico.setor_id));
  }, [isAdmin, servicos, setoresGerenciados]);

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
            onClick={() => { setFormData(FORMULARIO_VAZIO); setSetorId(''); setErro(''); setSucesso(''); }}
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
              disabled={!isAdmin && setoresGerenciados.length <= 1}
            >
              <option value="">Geral / definir automaticamente</option>
              {(isAdmin ? setores : setoresGerenciados)?.map((setor) => (
                <option key={setor.id} value={setor.id}>
                  {setor.nome}
                </option>
              ))}
            </select>
          </div>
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
