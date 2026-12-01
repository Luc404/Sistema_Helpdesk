import { SidebarLayout } from './SidebarLayout';
import { GerenciarServicos } from '../components/GerenciarServicos';

export const ServicosAdmin = () => {
  return (
    <SidebarLayout>
      <div className="page-shell">
        <div className="mb-3">
          <span className="page-title-pill">Gerenciar serviços</span>
          <p className="text-muted mt-2 mb-0">
            Cadastre os serviços disponíveis no sistema e escolha quais técnicos
            atendem cada um. Apenas o admin pode criar, editar ou remover serviços.
          </p>
        </div>
        <GerenciarServicos />
      </div>
    </SidebarLayout>
  );
};
