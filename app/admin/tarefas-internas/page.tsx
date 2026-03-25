import { requirePageSession } from '@/lib/admin-guard';
import AdminFrame from '../AdminFrame';
import TarefasModuloClient from '../components/TarefasModuloClient';

export default async function TarefasInternasPage() {
  const session = await requirePageSession('comercial');

  return (
    <AdminFrame session={session} active="tarefasInternas">
      <TarefasModuloClient
        role={session.role}
        title="Modulo de tarefas por adesao"
        defaultMineOnly={session.role === 'comercial'}
      />
    </AdminFrame>
  );
}
