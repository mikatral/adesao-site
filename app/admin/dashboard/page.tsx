import { requirePageSession } from '@/lib/admin-guard';
import AdminFrame from '../AdminFrame';
import DashboardClient from './DashboardClient';

export default async function DashboardPage() {
  const session = await requirePageSession('leitura');

  return (
    <AdminFrame session={session} active="dashboard">
      <DashboardClient role={session.role} />
    </AdminFrame>
  );
}
