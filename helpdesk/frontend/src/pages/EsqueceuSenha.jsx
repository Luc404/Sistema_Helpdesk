import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';

import { authService } from '../services/authService';
import { traduzirErroApi } from '../services/erroApi';
import GoogleLogo from '../components/GoogleLogo';
import logo from '../assets/logo.png';
import illustration from '../assets/modeloFS.png';

export default function EsqueceuSenha() {
  const [email, setEmail] = useState('');
  const [erro, setErro] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [confirmacao, setConfirmacao] = useState('');
  const [googleDisponivel, setGoogleDisponivel] = useState(false);

  const navigate = useNavigate();

  useEffect(() => {
    authService.googleDisponivel().then(setGoogleDisponivel);
  }, []);

  const entrarComGoogle = () => {
    if (!googleDisponivel) {
      setErro('Login com Google ainda não foi configurado neste ambiente.');
      return;
    }

    window.location.assign(authService.googleUrl());
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    setErro('');
    setConfirmacao('');
    setEnviando(true);

    try {
      const resposta = await authService.esqueceuSenha(email.trim());
      setConfirmacao(resposta.mensagem);
    } catch (falha) {
      const { texto } = traduzirErroApi(falha, 'solicitar a redefinição de senha');
      setErro(texto);
    } finally {
      setEnviando(false);
    }
  };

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
                Sua conta protegida em cada etapa da recuperação.
              </p>
            </div>
            <p className="text-white-50 text-center small mb-0">HelpDesk The Robbins</p>
          </div>

          <div className="col-md-7 d-flex flex-column justify-content-center align-items-center p-3 p-md-5" style={styles.areaFormulario}>
            <form onSubmit={handleSubmit} style={styles.card}>
              <div className="text-center mb-3">
                <div style={styles.iconePequeno}>
                  <i className="bi bi-envelope-paper-heart"></i>
                </div>
                <h2 className="text-secondary fw-bold mb-2">Recuperar senha</h2>
                <p className="text-secondary-emphasis mb-0" style={styles.desc}>
                  Informe o e-mail da sua conta. Enviaremos um link para criar uma nova senha em uma nova aba.
                </p>
              </div>

              {erro && (
                <div className="alert alert-danger py-2 small mb-3" role="alert">
                  <i className="bi bi-exclamation-triangle me-2"></i>
                  {erro}
                </div>
              )}

              {confirmacao && (
                <div className="alert alert-success py-2 small mb-3" role="alert">
                  <i className="bi bi-check-circle me-2"></i>
                  {confirmacao}
                </div>
              )}

              <div className="mb-3">
                <label htmlFor="email" className="form-label small fw-bold text-secondary">
                  E-mail cadastrado
                </label>
                <div className="input-group">
                  <span className="input-group-text rounded-pill-start border-0 bg-secondary text-white px-3">
                    <i className="bi bi-envelope"></i>
                  </span>
                  <input
                    id="email"
                    type="email"
                    name="email"
                    className="form-control rounded-pill-end border-0 bg-white shadow-sm py-2"
                    placeholder="seu.email@empresa.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                    autoFocus
                  />
                </div>
              </div>

              <button type="submit" disabled={enviando} className="btn btn-secondary btn-lg rounded-pill w-100 fw-bold text-uppercase shadow-sm" style={styles.botao}>
                {enviando ? (
                  <>
                    <span className="spinner-border spinner-border-sm me-2" aria-hidden="true"></span>
                    Enviando...
                  </>
                ) : (
                  <>
                    <i className="bi bi-send me-2"></i>
                    Enviar link
                  </>
                )}
              </button>

              <div className="mt-4">
                <div className="d-flex align-items-center gap-3 mb-3">
                  <hr className="flex-grow-1" />
                  <span className="text-muted small text-uppercase">ou faça login com:</span>
                  <hr className="flex-grow-1" />
                </div>
                <button
                  type="button"
                  className="btn btn-light border rounded-pill w-100 py-2 fw-semibold"
                  onClick={entrarComGoogle}
                >
                  <GoogleLogo size={20} />
                  <span className="ms-2">Google</span>
                </button>
              </div>

              <div className="text-center mt-4 pt-3 border-top">
                <button
                  type="button"
                  className="btn btn-link text-secondary text-decoration-none fw-semibold small"
                  onClick={() => navigate('/')}
                >
                  <i className="bi bi-arrow-left me-2"></i>
                  Voltar para o login
                </button>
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
