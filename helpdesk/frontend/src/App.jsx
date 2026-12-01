// ============================================
// COMPONENTE RAIZ E MAPA DE ROTAS
// ============================================
// Este arquivo define quais páginas existem e quem pode acessá-las.
// A ordem de montagem é: AuthProvider -> BrowserRouter -> Routes.
//
// Ele não contém lógica de negócio: apenas decide qual componente
// renderizar conforme a URL atual (fornecida pelo React Router).

// Importa os componentes de roteamento da biblioteca react-router-dom:
// - BrowserRouter: habilita a navegação entre páginas usando a barra de endereços do navegador
// - Routes: agrupa todas as rotas da aplicação
// - Route: define uma rota específica (caminho na URL) e qual componente renderizar nela
// - Navigate: redireciona para outra rota quando o acesso é negado
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';

// AuthProvider: guarda e distribui a sessão do usuário (envolve TODAS as rotas).
import { AuthProvider } from './context/AuthProvider';
// useAuth: hook que as rotas abaixo usam para ler a sessão.
import { rotaInicial, useAuth } from './context/auth-context';

import Login from './pages/Login';
import Cadastro from './pages/Cadastro';
import EsqueceuSenha from './pages/EsqueceuSenha';
import RedefinirSenha from './pages/RedefinirSenha';
import { Home } from './pages/Home';
import { MeusChamadosUsuario } from './pages/MeusChamdadosUsuario';

import { ChamadosTecnico } from './pages/ChamadosTecnico';
import { ServicosAdmin } from './pages/ServicosAdmin';
import { SetoresAdmin } from './pages/SetoresAdmin';
import { UsuariosAdmin } from './pages/UsuariosAdmin';
import { EquipeAdmin } from './pages/EquipeAdmin';
import { UnidadesAdmin } from './pages/UnidadesAdmin';
import { AdminHome } from './pages/AdminHome';
import { GestorHome } from './pages/GestorHome';
import { Sobre } from './pages/Sobre';
import { ChatFuncionarios } from './pages/ChatFuncionarios';
import { NaoEncontrado } from './pages/NaoEncontrado';

const RotaProtegida = ({
  children,
  perfis = null,
  somenteGestor = false,
}) => {
  const { usuario, carregando } = useAuth();

  if (carregando) {
    return null;
  }

  if (!usuario) {
    return <Navigate to="/" replace />;
  }

  if (somenteGestor && !usuario.eh_gestor) {
    return <Navigate to={rotaInicial(usuario.role, usuario.eh_gestor)} replace />;
  }

  if (perfis && !perfis.includes(usuario.role)) {
    return <Navigate to={rotaInicial(usuario.role, usuario.eh_gestor)} replace />;
  }

  return children;
};

// Impede que um usuário já logado volte para as telas públicas
// (login, cadastro e recuperação de senha).
// Sem isso, um usuário logado poderia ver o formulário de login de novo.
const RotaPublica = ({ children }) => {
  const { usuario, carregando } = useAuth();

  // Mesma regra de espera da RotaProtegida: nada de piscar a tela pública.
  if (carregando) {
    return null;
  }

  // Já logado: cada role cai direto na sua área (rotaInicial em auth-context.js).
  if (usuario) {
    return <Navigate to={rotaInicial(usuario.role, usuario.eh_gestor)} replace />;
  }

  return children;
};

// Componente principal da aplicação: apenas define o roteamento,
// decidindo qual página mostrar conforme a URL acessada
export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          {/* Rotas públicas - só para quem não está logado.
              O "state" guarda a página que o usuário tentava abrir, para
              que ele volte para lá depois de fazer login. */}
          <Route
            path="/"
            element={
              <RotaPublica>
                <Login />
              </RotaPublica>
            }
          />

          <Route
            path="/cadastro"
            element={
              <RotaPublica>
                <Cadastro />
              </RotaPublica>
            }
          />

          <Route
            path="/esqueceu-senha"
            element={
              <RotaPublica>
                <EsqueceuSenha />
              </RotaPublica>
            }
          />

          {/* Segunda etapa do fluxo de recuperação de senha: o usuário
              cola aqui o token gerado na tela anterior e define a nova senha. */}
          <Route
            path="/redefinir-senha"
            element={
              <RotaPublica>
                <RedefinirSenha />
              </RotaPublica>
            }
          />

          {/* Rotas protegidas - exigem sessão válida */}
          <Route path="/home" element={<RotaProtegida><Home /></RotaProtegida>} />

          <Route path="/sobre" element={<RotaProtegida><Sobre /></RotaProtegida>} />

          <Route path="/conversas" element={<RotaProtegida><ChatFuncionarios /></RotaProtegida>} />

          <Route path="/meus-chamados" element={<RotaProtegida><MeusChamadosUsuario /></RotaProtegida>} />

          <Route path="/criar-chamado" element={<Navigate to="/home" replace />} />

          <Route
            path="/chamados"
            element={
              <RotaProtegida perfis={['TECNICO', 'ADMIN']}>
                <ChamadosTecnico />
              </RotaProtegida>
            }
          />

          <Route
            path="/servicos"
            element={
              <RotaProtegida perfis={['ADMIN']}>
                <ServicosAdmin />
              </RotaProtegida>
            }
          />

          <Route
            path="/gestor"
            element={
              <RotaProtegida somenteGestor>
                <GestorHome />
              </RotaProtegida>
            }
          />

          <Route path="/setores" element={<RotaProtegida perfis={['ADMIN']}><SetoresAdmin /></RotaProtegida>} />
          <Route path="/usuarios" element={<RotaProtegida perfis={['ADMIN']}><UsuariosAdmin /></RotaProtegida>} />
          <Route path="/equipe" element={<RotaProtegida perfis={['ADMIN']}><EquipeAdmin /></RotaProtegida>} />
          <Route path="/unidades" element={<RotaProtegida perfis={['ADMIN']}><UnidadesAdmin /></RotaProtegida>} />
          <Route path="/admin" element={<RotaProtegida perfis={['ADMIN']}><AdminHome /></RotaProtegida>} />

          <Route path="*" element={<NaoEncontrado />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
