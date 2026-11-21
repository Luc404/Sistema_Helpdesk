import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';

import { authService } from '../services/authService';
import { traduzirErroApi } from '../services/erroApi';
import { ERRO_SENHA_CURTA, senhaAtendeTamanho } from '../constants/labels';
import logo from '../assets/logo.png';
import illustration from '../assets/modeloFS.png';

export default function RedefinirSenha() {
  const [searchParams] = useSearchParams();
  const tokenDaUrl = searchParams.get('token') || '';

  const [formData, setFormData] = useState({
    token: tokenDaUrl,
    novaSenha: '',
    confirmarSenha: '',
  });
  const [erro, setErro] = useState('');
  const [sucesso, setSucesso] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [tokenValido, setTokenValido] = useState(null);
  const [mensagemToken, setMensagemToken] = useState('');

  useEffect(() => {
    let cancelado = false;

    async function conferirToken() {
      try {
        const situacao = await authService.validarTokenReset(tokenDaUrl);

        if (!cancelado) {
          setTokenValido(situacao.valido);
          setMensagemToken(situacao.mensagem || '');
        }
      } catch (falha) {
        if (!cancelado) {
          setTokenValido(null);
          setMensagemToken(traduzirErroApi(falha, 'validar o token').texto);
        }
      }
    }

    if (tokenDaUrl) {
      conferirToken();
    }

    return () => {
      cancelado = true;
    };
  }, [tokenDaUrl]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData({ ...formData, [name]: value });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErro('');
    setSucesso('');

    if (!formData.token.trim()) {
      setErro('Informe o token de redefinição.');
      return;
    }

    if (!senhaAtendeTamanho(formData.novaSenha)) {
      setErro(ERRO_SENHA_CURTA);
      return;
    }

    if (formData.novaSenha !== formData.confirmarSenha) {
      setErro('As senhas não coincidem.');
      return;
    }

    setEnviando(true);

    try {
      await authService.redefinirSenha(formData.token.trim(), formData.novaSenha);
      setSucesso('Senha alterada com sucesso. Faça login com a nova senha.');
    } catch (falha) {
      const { texto } = traduzirErroApi(falha, 'alterar a senha');
      setErro(texto);
    } finally {
      setEnviando(false);
    }
  };

  const formularioLiberado = tokenValido !== false;

  return (
    <div className="d-flex min-vh-100 w-100 bg-light">
      <div className="card border-0 overflow-hidden w-100 min-vh-100" style={{ borderRadius: 0 }}>
        <div className="row g-0 min-vh-100 w-100">
          <div className="col-md-5 d-none d-md-flex flex-column justify-content-between p-4 pt-5 pb-5" style={styles.painel}>
            <div className="text-center">
              <img src={logo} alt="The Robbins Logo" className="img-fluid" style={{ maxWidth: '200px' }} />
            </div>
            <div className="text-center flex-grow-1 d-flex flex-column align-items-center justify-content-center gap-3">
              <div style={styles.iconeGrande}>
                <i className="bi bi-shield-lock"></i>
              </div>
              <img src={illustration} alt="HelpDesk Illustration" className="img-fluid" style={{ maxHeight: '260px' }} />
              <p className="text-white-50 fw-semibold mb-0" style={{ maxWidth: '320px' }}>
                Crie uma nova senha e volte a usar sua conta com segurança.
              </p>
            </div>
            <p className="text-white-50 text-center small mb-0">HelpDesk The Robbins</p>
          </div>

          <div className="col-md-7 d-flex flex-column justify-content-center align-items-center p-3 p-md-5" style={styles.areaFormulario}>
            <form onSubmit={handleSubmit} style={styles.card}>
              <div className="text-center mb-3">
                <div style={styles.iconePequeno}>
                  <i className="bi bi-key"></i>
                </div>
                <h2 className="text-secondary fw-bold mb-2">Definir nova senha</h2>
                <p className="text-secondary-emphasis mb-0" style={styles.desc}>
                  Escolha uma nova senha para acessar sua conta HelpDesk.
                </p>
              </div>

              {erro && (
                <div className="alert alert-danger py-2 small mb-3" role="alert">
                  <i className="bi bi-exclamation-triangle me-2"></i>
                  {erro}
                </div>
              )}

              {sucesso && (
                <div className="alert alert-success py-2 small mb-3" role="alert">
                  <i className="bi bi-check-circle me-2"></i>
                  {sucesso}
                </div>
              )}

              {tokenValido === false && (
                <div className="alert alert-warning py-2 small mb-3" role="alert">
                  <i className="bi bi-clock-history me-2"></i>
                  {mensagemToken || 'Este link expirou ou já foi utilizado.'} Solicite um novo em{' '}
                  <Link className="alert-link" to="/esqueceu-senha">Esqueceu a senha</Link>.
                </div>
              )}

              {!tokenDaUrl && (
                <div className="mb-3">
                  <label htmlFor="token" className="form-label small fw-bold text-secondary">
                    Token de redefinição
                  </label>
                  <div className="input-group">
                    <span className="input-group-text rounded-pill-start border-0 bg-secondary text-white px-3">
                      <i className="bi bi-upc-scan"></i>
                    </span>
                    <input
                      id="token"
                      type="text"
                      name="token"
                      className="form-control rounded-pill-end border-0 bg-white shadow-sm py-2"
                      placeholder="Cole o token do e-mail"
                      value={formData.token}
                      onChange={handleChange}
                      required
                      disabled={!formularioLiberado}
                    />
                  </div>
                </div>
              )}

              <div className="mb-3">
                <label htmlFor="novaSenha" className="form-label small fw-bold text-secondary">
                  Nova senha
                </label>
                <div className="input-group">
                  <span className="input-group-text rounded-pill-start border-0 bg-secondary text-white px-3">
                    <i className="bi bi-lock"></i>
                  </span>
                  <input
                    id="novaSenha"
                    type="password"
                    name="novaSenha"
                    className="form-control rounded-pill-end border-0 bg-white shadow-sm py-2"
                    placeholder="Mínimo de 6 caracteres"
                    minLength={6}
                    value={formData.novaSenha}
                    onChange={handleChange}
                    required
                    disabled={!formularioLiberado}
                    autoFocus={Boolean(tokenDaUrl)}
                  />
                </div>
              </div>

              <div className="mb-3">
                <label htmlFor="confirmarSenha" className="form-label small fw-bold text-secondary">
                  Confirmar nova senha
                </label>
                <div className="input-group">
                  <span className="input-group-text rounded-pill-start border-0 bg-secondary text-white px-3">
                    <i className="bi bi-lock-fill"></i>
                  </span>
                  <input
                    id="confirmarSenha"
                    type="password"
                    name="confirmarSenha"
                    className="form-control rounded-pill-end border-0 bg-white shadow-sm py-2"
                    placeholder="Repita a nova senha"
                    minLength={6}
                    value={formData.confirmarSenha}
                    onChange={handleChange}
                    required
                    disabled={!formularioLiberado}
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={enviando || !formularioLiberado}
                className="btn btn-secondary btn-lg rounded-pill w-100 fw-bold text-uppercase shadow-sm"
                style={styles.botao}
              >
                {enviando ? (
                  <>
                    <span className="spinner-border spinner-border-sm me-2" aria-hidden="true"></span>
                    Salvando...
                  </>
                ) : (
                  <>
                    <i className="bi bi-check2-circle me-2"></i>
                    Salvar nova senha
                  </>
                )}
              </button>

              <div className="text-center mt-4 pt-3 border-top">
                {sucesso ? (
                  <Link className="btn btn-link text-secondary text-decoration-none fw-semibold small" to="/">
                    Ir para o login
                  </Link>
                ) : (
                  <Link className="btn btn-link text-secondary text-decoration-none fw-semibold small" to="/esqueceu-senha">
                    <i className="bi bi-arrow-left me-2"></i>
                    Solicitar outro link
                  </Link>
                )}
              </div>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}

const styles = {
  painel: {
    background: 'linear-gradient(160deg, #6c757d 0%, #495057 55%, #343a40 100%)',
  },
  areaFormulario: {
    background: 'linear-gradient(180deg, #ffffff 0%, #f4f4f9 100%)',
  },
  card: {
    backgroundColor: '#fff',
    padding: '2rem',
    borderRadius: '18px',
    boxShadow: '0 18px 45px rgba(0,0,0,0.10)',
    width: '440px',
    maxWidth: '100%',
    boxSizing: 'border-box',
    border: '1px solid #ececf1',
  },
  desc: { fontSize: '0.9rem', lineHeight: 1.55 },
  iconeGrande: {
    width: '110px',
    height: '110px',
    borderRadius: '50%',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.12)',
    color: '#fff',
    fontSize: '3rem',
  },
  iconePequeno: {
    width: '64px',
    height: '64px',
    margin: '0 auto 1rem',
    borderRadius: '50%',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#e9ecef',
    color: '#6c757d',
    fontSize: '1.8rem',
  },
  botao: { letterSpacing: '0.06em' },
};
