import { SidebarLayout } from './SidebarLayout';
import { GerenciarServicos } from '../components/GerenciarServicos';

export const ServicosTecnico = () => {
  return (
    <SidebarLayout>
      <div className="page-shell">
        <div className="mb-3">
          <span className="page-title-pill">Serviços do setor</span>
          <p className="text-muted mt-2 mb-0">
            Gestores cadastram e mantêm os serviços do seu setor. O admin pode gerenciar todos.
          </p>
        </div>
        <GerenciarServicos />
      </div>
    </SidebarLayout>
  );
};
