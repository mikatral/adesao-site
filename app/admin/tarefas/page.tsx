import { requirePageSession } from '@/lib/admin-guard';
import AdminFrame from '../AdminFrame';
import TarefasClient from './TarefasClient';

export default async function TarefasPage() {
  const session = await requirePageSession('leitura');

  return (
    <AdminFrame session={session} active="tarefas">
      <TarefasClient role={session.role} />
    </AdminFrame>
  );
}
