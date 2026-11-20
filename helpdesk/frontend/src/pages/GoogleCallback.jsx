import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { authStorage } from '../services/authStorage';
import { authService } from '../services/authService';
import { rotaInicial } from '../context/auth-context';
import GoogleLogo from '../components/GoogleLogo';
import logo from '../assets/logo.png';

export default function GoogleCallback() {
  const [mensagem, setMensagem] = useState('Concluindo login com Google...');
  const [falhou, setFalhou] = useState(false);

  useEffect(() => {
    let cancelado = false;

    const finalizar = async () => {
      const parametros = new URLSearchParams(window.location.hash.slice(1));
      const erro = parametros.get('erro');
      const token = parametros.get('access_token');

      if (erro) {
        if (!cancelado) {
          setMensagem(erro);
          setFalhou(true);
        }
        return;
      }

      if (!token) {
        authStorage.clear();
        if (!cancelado) {
          setMensagem('Não foi possível concluir o login com Google. Tente novamente.');
          setFalhou(true);
        }
        return;
      }

      authStorage.setToken(token);

      try {
        const usuario = await authService.eu();
        authStorage.save(token, usuario);

        if (!cancelado) {
          window.location.assign(rotaInicial(usuario.role));
        }
      } catch {
        authStorage.clear();
        if (!cancelado) {
          setMensagem('A sessão do Google expirou. Tente entrar novamente.');
          setFalhou(true);
        }
      }
    };

    finalizar();

    return () => {
      cancelado = true;
    };
  }, []);

  return (
    <div className="d-flex min-vh-100 w-100 align-items-center justify-content-center bg-light">
      <div className="card border-0 shadow-sm p-4 p-md-5 text-center" style={{ maxWidth: '460px', borderRadius: '18px' }}>
        <img src={logo} alt="The Robbins Logo" className="img-fluid mb-4" style={{ maxWidth: '160px' }} />
        <div className="mb-3" style={{ fontSize: '2rem', color: '#6c757d' }}>
          {falhou ? <i className="bi bi-exclamation-circle"></i> : <GoogleLogo size={40} />}
        </div>
        <h1 className="h4 text-secondary fw-bold mb-3">{falhou ? 'Não foi possível entrar' : 'Login com Google'}</h1>
        <p className="text-secondary-emphasis mb-4">{mensagem}</p>
        {!falhou && (
          <div className="spinner-border text-secondary" role="status">
            <span className="visually-hidden">Carregando...</span>
          </div>
        )}
        {falhou && (
          <Link to="/" className="btn btn-secondary rounded-pill px-4 fw-bold text-uppercase">
            Voltar para o login
          </Link>
        )}
      </div>
    </div>
  );
}
