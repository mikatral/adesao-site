import { requirePageSession } from '@/lib/admin-guard';
import AdminFrame from '../AdminFrame';
import TarefasModuloClient from '../components/TarefasModuloClient';

export default async function MinhasTarefasPage() {
  const session = await requirePageSession('comercial');

  return (
    <AdminFrame session={session} active="minhasTarefas">
      <TarefasModuloClient
        role={session.role}
        title="Painel de minhas tarefas"
        defaultMineOnly
        fixedMineOnly
      />
    </AdminFrame>
  );
}
