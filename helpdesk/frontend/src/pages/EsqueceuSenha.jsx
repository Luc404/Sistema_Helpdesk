// ============================================
// TELA: "ESQUECEU MINHA SENHA" (1ª etapa)
// ============================================
// Primeira tela do fluxo de recuperação de senha. O usuário digita o
// e-mail e a API devolve um token de uso único, válido por 120 minutos.
//
// COMO O FLUXO FUNCIONA
//   1. Usuário digita o e-mail e envia o formulário.
//   2. Chamamos POST /auth/forgot-password.
//   3. A API responde SEMPRE 200, exista a conta ou não (anti-enumeração:
//      responder 404 para e-mails desconhecidos permitiria a um atacante
//      descobrir quais contas estão cadastradas). Por isso o sucesso
//      aqui NÃO é definido pelo status da requisição, e sim pelo campo
//      "link" vir preenchido.
//   4. Em desenvolvimento o link é mostrado na tela (não há SMTP no
//      projeto). O botão leva para a 2ª etapa já com o token em mãos.
//
// EM PRODUÇÃO
//   O campo "link" deixou de ser devolvido pela API e o token passa a
//   chegar por e-mail. Esta tela deixa de mostrar o bloco verde e volta
//   a ser apenas "confirme que o e-mail foi enviado".

import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';

import { authService } from '../services/authService';
import { traduzirErroApi } from '../services/erroApi';
import logo from '../assets/logo.png';
import illustration from '../assets/modeloFS.png';

// Página de recuperação de senha - solicita o token de redefinição
export default function EsqueceuSenha() {
  // E-mail informado pelo usuário (campo controlado do formulário).
  const [email, setEmail] = useState('');

  // Mensagem de erro e estado de envio.
  const [erro, setErro] = useState('');
  const [enviando, setEnviando] = useState(false);

  // Resposta da API após o envio. Separada em dois campos porque elas
  // aparecem em momentos diferentes:
  //   - "mensagem" é a confirmação neutra, exibida sempre;
  //   - "link" só existe em desenvolvimento (ver nota no topo do arquivo).
  const [confirmacao, setConfirmacao] = useState('');
  const [linkGerado, setLinkGerado] = useState('');
  const [tokenGerado, setTokenGerado] = useState('');
  const [googleDisponivel, setGoogleDisponivel] = useState(false);

  useEffect(() => {
    authService.googleDisponivel().then(setGoogleDisponivel);
  }, []);

  // Hook de navegação: leva o usuário para a 2ª etapa do fluxo.
  const navigate = useNavigate();

  // Solicita o token de redefinição de senha.
  // Disparado pelo onSubmit do <form>, ou seja, ao clicar em "Enviar"
  // ou ao pressionar Enter dentro do campo de e-mail.
  const handleSubmit = async (e) => {
    // Impede o recarregamento da página que o navegador faria por padrão.
    e.preventDefault();

    // Limpa os avisos da tentativa anterior antes de mostrar os novos.
    setErro('');
    setConfirmacao('');
    setLinkGerado('');
    setTokenGerado('');

    setEnviando(true);

    try {
      const resposta = await authService.esqueceuSenha(email.trim());

      // A mensagem é SEMPRE a mesma, exista ou não a conta. Exibi-la é o
      // que confirma ao usuário que o pedido foi registrado.
      setConfirmacao(resposta.mensagem);

      // "link" só vem preenchido em desenvolvimento, quando o backend
      // ainda devolve o token no corpo da resposta. Em produção este
      // bloco nunca aparece, porque o link chega por e-mail.
      if (resposta.link) {
        setLinkGerado(resposta.link);
        setTokenGerado(resposta.token || '');
      }
    } catch (falha) {
      // Erros de rede / servidor fora do ar. A rota em si quase nunca
      // devolve 4xx, porque a resposta é 200 tanto para e-mails válidos
      // quanto inválidos — a checagem real é feita no if acima.
      const { texto } = traduzirErroApi(falha, 'solicitar a redefinição de senha');
      setErro(texto);
    } finally {
      // Roda nos dois caminhos: devolve o botão ao estado normal.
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
                  Informe o e-mail da sua conta. Se ele estiver cadastrado, enviaremos as instruções para criar uma nova senha.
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

              {googleDisponivel && (
                <div className="mt-4">
                  <div className="d-flex align-items-center gap-3 mb-3">
                    <hr className="flex-grow-1" />
                    <span className="text-muted small text-uppercase">ou</span>
                    <hr className="flex-grow-1" />
                  </div>
                  <button
                    type="button"
                    className="btn btn-outline-secondary btn-lg rounded-pill w-100 fw-bold"
                    onClick={() => window.location.assign(authService.googleUrl())}
                  >
                    <i className="bi bi-google me-2"></i>
                    Entrar com minha conta Google
                  </button>
                  <p className="text-secondary small text-center mt-2 mb-0">
                    Se você cadastrou com Google, entre direto pela sua conta — não há senha para redefinir.
                  </p>
                </div>
              )}

              {linkGerado && (
                <div className="alert alert-info border-0 mt-3 mb-0 small" style={styles.blocoLink}>
                  <div className="fw-bold mb-2">
                    <i className="bi bi-code-slash me-2"></i>
                    Link de redefinição (desenvolvimento)
                  </div>
                  <code className="d-block p-2 rounded bg-white border mb-2" style={styles.token}>
                    {linkGerado}
                  </code>
                  <button
                    type="button"
                    className="btn btn-outline-secondary btn-sm rounded-pill w-100 fw-bold"
                    onClick={() => navigate(`/redefinir-senha?token=${encodeURIComponent(tokenGerado)}`)}
                  >
                    Ir para a nova senha
                  </button>
                </div>
              )}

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

// Estilos inline do componente.
// O mesmo conjunto é repetido em RedefinirSenha.jsx: as duas telas são
// públicos (sem a SidebarLayout) e seguem o mesmo formato de card central.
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
  blocoLink: { borderRadius: '12px' },
  token: {
    color: '#495057',
    wordBreak: 'break-all',
    fontSize: '0.72rem',
    lineHeight: 1.5,
  },
};
