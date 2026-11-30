import { SidebarLayout } from './SidebarLayout';
import { GerenciarUsuarios } from '../components/GerenciarUsuarios';

export const UsuariosAdmin = () => {
  return (
    <SidebarLayout>
      <div className="page-shell">
        <div className="mb-3">
          <span className="page-title-pill">Usuários</span>
          <p className="text-muted mt-2 mb-0">Cadastre, edite e gerencie permissões e status dos usuários.</p>
        </div>
        <GerenciarUsuarios />
      </div>
    </SidebarLayout>
  );
};
