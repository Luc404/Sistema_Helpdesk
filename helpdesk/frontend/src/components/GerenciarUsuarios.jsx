import { useCallback, useState } from 'react';
import { useRequisicao } from '../hooks/useRequisicao';
import { usuarioService } from '../services/usuarioService';
import { unidadeService } from '../services/unidadeService';
import { setorService } from '../services/setorService';
import { servicoService } from '../services/servicoService';
import { traduzirErroApi } from '../services/erroApi';
import { formatarData } from '../constants/labels';

const ROLES = [
  { valor: 'USUARIO', rotulo: 'Usuário' },
  { valor: 'TECNICO', rotulo: 'Técnico' },
  { valor: 'ADMIN', rotulo: 'Administrador' },
];

const STATUS = [
  { valor: 'ATIVO', rotulo: 'Ativo' },
  { valor: 'INATIVO', rotulo: 'Inativo' },
];

export const GerenciarUsuarios = () => {
  const carregarUsuarios = useCallback(() => usuarioService.listar(), []);
  const { dados: usuarios, carregando, erro: erroLista, recarregar } = useRequisicao(carregarUsuarios);

  const carregarUnidades = useCallback(() => unidadeService.listar(), []);
  const carregarSetores = useCallback(() => setorService.listar(), []);
  const carregarServicos = useCallback(() => servicoService.listar(), []);
  const { dados: unidades } = useRequisicao(carregarUnidades);
  const { dados: setores } = useRequisicao(carregarSetores);
  const { dados: servicos } = useRequisicao(carregarServicos);

  const [editandoId, setEditandoId] = useState(null);
  const [form, setForm] = useState({
    nome: '',
    email: '',
    senha: '',
    unidade: '',
    setor: '',
    role: 'USUARIO',
    status: 'ATIVO',
    area: '',
    setorGerenciado: '',
    servicosIds: [],
  });
  const [erro, setErro] = useState('');
  const [sucesso, setSucesso] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [removendoId, setRemovendoId] = useState(null);

  const nomeUnidade = (id) => unidades?.find((item) => item.id === id)?.nome || '—';
  const nomeSetor = (id) => setores?.find((item) => item.id === id)?.nome || '—';
  const rotuloRole = (valor) => ROLES.find((item) => item.valor === valor)?.rotulo || valor;
  const gestorDoSetor = (setorId) => setores?.find((s) => s.id === Number(setorId))?.gerente_id;

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((anterior) => ({ ...anterior, [name]: value }));
  };

  const limparForm = () => {
    setEditandoId(null);
    setForm({
      nome: '',
      email: '',
      senha: '',
      unidade: '',
      setor: '',
      role: 'USUARIO',
      status: 'ATIVO',
      area: '',
      setorGerenciado: '',
      servicosIds: [],
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErro('');
    setSucesso('');

    if (!form.nome.trim() || !form.email.trim()) {
      setErro('Informe nome e e-mail.');
      return;
    }

    if (!editandoId && form.senha.length < 6) {
      setErro('A senha precisa ter ao menos 6 caracteres.');
      return;
    }

    if (form.role === 'GESTOR' && !form.setorGerenciado) {
      setErro('Selecione o setor que o gestor irá gerenciar.');
      return;
    }

    setEnviando(true);

    try {
      const unidadeId = form.unidade ? Number(form.unidade) : null;
      const setorId = form.setor ? Number(form.setor) : (form.setorGerenciado ? Number(form.setorGerenciado) : null);
      const area = form.role === 'TECNICO' ? form.area.trim() || null : null;
      const roleApi = form.role === 'GESTOR' ? 'USUARIO' : form.role;
      const setorGerenciadoId = form.setorGerenciado ? Number(form.setorGerenciado) : null;
      const servicosIds = form.role === 'TECNICO' ? form.servicosIds.map(Number) : [];

      let usuarioId = editandoId;
      if (editandoId) {
        await usuarioService.atualizar(editandoId, {
          nome: form.nome.trim(),
          email: form.email.trim(),
          unidade_id: unidadeId,
          setor_id: setorId,
          role: roleApi,
          status: form.status,
          area_atuacao: area,
          servicos_ids: servicosIds,
          ...(form.senha ? { senha: form.senha } : {}),
        });
      } else {
        const criado = await usuarioService.criar({
          nome: form.nome.trim(),
          email: form.email.trim(),
          senha: form.senha,
          unidade_id: unidadeId,
          setor_id: setorId,
          area_atuacao: area,
          servicos_ids: servicosIds,
        });
        usuarioId = criado.id;
        if (roleApi !== 'USUARIO' || form.status !== 'ATIVO') {
          await usuarioService.atualizar(criado.id, {
            role: roleApi,
            status: form.status,
            servicos_ids: servicosIds,
          });
        }
      }

      if (setorGerenciadoId && usuarioId) {
        await setorService.atualizar(setorGerenciadoId, { gerente_id: usuarioId });
      }

      setSucesso(form.role === 'GESTOR' ? 'Gestor salvo e vinculado ao setor.' : 'Usuário salvo com sucesso.');
      limparForm();
      await recarregar();
    } catch (falha) {
      const { texto } = traduzirErroApi(falha, editandoId ? 'atualizar o usuário' : 'cadastrar o usuário');
      setErro(texto);
    } finally {
      setEnviando(false);
    }
  };

  const iniciarEdicao = (usuario) => {
    setErro('');
    setSucesso('');
    const setorGerenciado = setores?.find((s) => s.gerente_id === usuario.id);
    setEditandoId(usuario.id);
    setForm({
      nome: usuario.nome,
      email: usuario.email,
      senha: '',
      unidade: usuario.unidade_id ? String(usuario.unidade_id) : '',
      setor: usuario.setor_id ? String(usuario.setor_id) : '',
      role: setorGerenciado ? 'GESTOR' : usuario.role,
      status: usuario.status,
      area: usuario.area_atuacao || '',
      setorGerenciado: setorGerenciado ? String(setorGerenciado.id) : '',
      servicosIds: usuario.servicos_ids || [],
    });
  };

  const remover = async (usuario) => {
    setErro('');
    setSucesso('');

    if (!window.confirm(`Remover o usuário "${usuario.nome}"?`)) return;

    setRemovendoId(usuario.id);

    try {
      await usuarioService.remover(usuario.id);
      setSucesso('Usuário removido com sucesso.');
      if (editandoId === usuario.id) limparForm();
      await recarregar();
    } catch (falha) {
      const { texto } = traduzirErroApi(falha, 'remover o usuário');
      setErro(texto);
    } finally {
      setRemovendoId(null);
    }
  };

  return (
    <div className="card p-3 border-0 shadow-sm mb-4">
      <div className="text-center mb-3">
        <h5 className="fw-bold mb-0">
          <i className="bi bi-people me-2"></i>
          Usuários e técnicos
        </h5>
        <small className="text-muted">
          Cadastre funcionários, defina perfil, lotação e situação da conta.
        </small>
      </div>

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

      <form onSubmit={handleSubmit} className="mb-4">
        <div className="row g-2">
          <div className="col-md-3">
            <label className="form-label small fw-bold" htmlFor="usuarioNome">Nome</label>
            <input
              id="usuarioNome"
              name="nome"
              className="form-control form-control-sm"
              value={form.nome}
              onChange={handleChange}
              required
            />
          </div>

          <div className="col-md-3">
            <label className="form-label small fw-bold" htmlFor="usuarioEmail">E-mail</label>
            <input
              id="usuarioEmail"
              name="email"
              type="email"
              className="form-control form-control-sm"
              value={form.email}
              onChange={handleChange}
              required
            />
          </div>

          <div className="col-md-2">
            <label className="form-label small fw-bold" htmlFor="usuarioSenha">
              {editandoId ? 'Nova senha' : 'Senha'}
            </label>
            <input
              id="usuarioSenha"
              name="senha"
              type="password"
              className="form-control form-control-sm"
              value={form.senha}
              onChange={handleChange}
              required={!editandoId}
            />
          </div>

          <div className="col-md-2">
            <label className="form-label small fw-bold" htmlFor="usuarioRole">Perfil</label>
            <select
              id="usuarioRole"
              name="role"
              className="form-select form-select-sm"
              value={form.role}
              onChange={handleChange}
            >
              {ROLES.map((item) => (
                <option key={item.valor} value={item.valor}>{item.rotulo}</option>
              ))}
              <option value="GESTOR">Gestor</option>
            </select>
          </div>

          <div className="col-md-2">
            <label className="form-label small fw-bold" htmlFor="usuarioStatus">Situação</label>
            <select
              id="usuarioStatus"
              name="status"
              className="form-select form-select-sm"
              value={form.status}
              onChange={handleChange}
            >
              {STATUS.map((item) => (
                <option key={item.valor} value={item.valor}>{item.rotulo}</option>
              ))}
            </select>
          </div>

          <div className="col-md-3">
            <label className="form-label small fw-bold" htmlFor="usuarioUnidade">Unidade</label>
            <select
              id="usuarioUnidade"
              name="unidade"
              className="form-select form-select-sm"
              value={form.unidade}
              onChange={handleChange}
            >
              <option value="">Sem unidade</option>
              {unidades?.map((item) => (
                <option key={item.id} value={item.id}>{item.nome}</option>
              ))}
            </select>
          </div>

          <div className="col-md-3">
            <label className="form-label small fw-bold" htmlFor="usuarioSetor">Setor</label>
            <select
              id="usuarioSetor"
              name="setor"
              className="form-select form-select-sm"
              value={form.setor}
              onChange={handleChange}
            >
              <option value="">Sem setor</option>
              {setores?.map((item) => (
                <option key={item.id} value={item.id}>{item.nome}</option>
              ))}
            </select>
          </div>

          {form.role === 'TECNICO' && (
            <>
              <div className="col-md-4">
                <label className="form-label small fw-bold" htmlFor="usuarioArea">Área de atuação</label>
                <select
                  id="usuarioArea"
                  name="area"
                  className="form-select form-select-sm"
                  value={form.area}
                  onChange={handleChange}
                >
                  <option value="">Sem área definida</option>
                  {servicos?.map((item) => (
                    <option key={item.id} value={item.nome}>{item.nome}</option>
                  ))}
                </select>
              </div>
              <div className="col-md-8">
                <label className="form-label small fw-bold">Serviços que o técnico atende (para roteamento IA)</label>
                <div className="border rounded p-2 bg-white" style={{ maxHeight: 140, overflowY: 'auto' }}>
                  {servicos?.map((item) => (
                    <div className="form-check" key={item.id}>
                      <input
                        className="form-check-input"
                        type="checkbox"
                        id={`servico-tec-${item.id}`}
                        checked={form.servicosIds.includes(item.id)}
                        onChange={() => setForm((a) => ({
                          ...a,
                          servicosIds: a.servicosIds.includes(item.id)
                            ? a.servicosIds.filter((id) => id !== item.id)
                            : [...a.servicosIds, item.id],
                        }))}
                      />
                      <label className="form-check-label small" htmlFor={`servico-tec-${item.id}`}>{item.nome}</label>
                    </div>
                  ))}
                  {!servicos?.length && <span className="text-muted small">Nenhum serviço cadastrado.</span>}
                </div>
              </div>
            </>
          )}

          {form.role === 'GESTOR' && (
            <div className="col-md-4">
              <label className="form-label small fw-bold" htmlFor="usuarioSetorGerenciado">Setor gerenciado</label>
              <select
                id="usuarioSetorGerenciado"
                name="setorGerenciado"
                className="form-select form-select-sm"
                value={form.setorGerenciado}
                onChange={handleChange}
                required
              >
                <option value="">Selecione o setor</option>
                {setores?.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.nome}{item.gerente_id && String(item.gerente_id) !== String(editandoId || '') ? ' (já tem gestor)' : ''}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="col-md-2 d-flex align-items-end gap-2">
            <button type="submit" disabled={enviando} className="btn btn-secondary btn-sm rounded-pill px-3 fw-bold w-100">
              {enviando ? 'Salvando...' : editandoId ? 'Salvar' : 'Cadastrar'}
            </button>
            {editandoId && (
              <button type="button" className="btn btn-outline-secondary btn-sm rounded-pill px-3" onClick={limparForm}>
                Cancelar
              </button>
            )}
          </div>
        </div>
      </form>

      {carregando && <p className="text-muted small mb-0">Carregando usuários...</p>}

      {erroLista && (
        <div className="alert alert-warning py-2 small" role="alert">
          Não foi possível carregar os usuários: {erroLista}
        </div>
      )}

      {!carregando && usuarios?.length > 0 && (
        <div className="table-responsive">
          <table className="table table-sm table-bordered align-middle mb-0">
            <thead className="table-light">
              <tr>
                <th>Nome</th>
                <th>E-mail</th>
                <th>Perfil</th>
                <th>Lotação</th>
                <th>Situação</th>
                <th>Cadastro</th>
                <th style={{ width: '100px' }}>Ações</th>
              </tr>
            </thead>
            <tbody>
              {usuarios.map((usuario) => (
                <tr key={usuario.id} className={editandoId === usuario.id ? 'table-warning' : ''}>
                  <td className="fw-bold">{usuario.nome}</td>
                  <td>{usuario.email}</td>
                  <td>
                    {rotuloRole(usuario.role)}
                    {setores?.some((s) => s.gerente_id === usuario.id) && (
                      <span className="badge text-bg-primary ms-1">Gestor</span>
                    )}
                  </td>
                  <td>
                    <small>{nomeUnidade(usuario.unidade_id)} / {nomeSetor(usuario.setor_id)}</small>
                  </td>
                  <td>
                    <span className={`badge ${usuario.status === 'ATIVO' ? 'text-bg-success' : 'text-bg-secondary'}`}>
                      {usuario.status === 'ATIVO' ? 'Ativo' : 'Inativo'}
                    </span>
                  </td>
                  <td>{formatarData(usuario.data_criacao)}</td>
                  <td className="text-center">
                    <div className="d-flex justify-content-center gap-1">
                      <button
                        type="button"
                        className="btn btn-outline-secondary btn-sm"
                        onClick={() => iniciarEdicao(usuario)}
                        aria-label={`Editar ${usuario.nome}`}
                      >
                        <i className="bi bi-pencil"></i>
                      </button>
                      <button
                        type="button"
                        className="btn btn-outline-danger btn-sm"
                        onClick={() => remover(usuario)}
                        disabled={removendoId === usuario.id}
                        aria-label={`Remover ${usuario.nome}`}
                      >
                        {removendoId === usuario.id ? (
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
