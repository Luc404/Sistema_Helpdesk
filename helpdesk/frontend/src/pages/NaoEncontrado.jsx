import { Link } from 'react-router-dom';
import logo from '../assets/logo.png';

export const NaoEncontrado = () => (
  <div className="d-flex min-vh-100 w-100 align-items-center justify-content-center bg-light">
    <div
      className="card border-0 shadow-sm p-4 p-md-5 text-center"
      style={{ maxWidth: '520px', borderRadius: '18px' }}
    >
      <img src={logo} alt="The Robbins Logo" className="img-fluid mb-4" style={{ maxWidth: '160px' }} />
      <div className="display-1 fw-bold text-secondary mb-2">404</div>
      <h1 className="h4 text-secondary fw-bold mb-3">Página não encontrada</h1>
      <p className="text-secondary-emphasis mb-4">
        O endereço acessado não existe ou foi movido. Volte para o início e continue por aqui.
      </p>
      <Link to="/" className="btn btn-secondary rounded-pill px-4 fw-bold text-uppercase">
        Ir para o login
      </Link>
    </div>
  </div>
);
