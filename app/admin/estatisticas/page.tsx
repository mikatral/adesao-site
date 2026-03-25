import { requirePageSession } from '@/lib/admin-guard';
import AdminFrame from '../AdminFrame';
import DashboardClient from '../dashboard/DashboardClient';

export default async function EstatisticasPage() {
  const session = await requirePageSession('leitura');

  return (
    <AdminFrame session={session} active="estatisticas">
      <DashboardClient role={session.role} />
    </AdminFrame>
  );
}
