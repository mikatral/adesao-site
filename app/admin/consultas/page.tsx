import { requirePageSession } from '@/lib/admin-guard';
import AdminFrame from '../AdminFrame';
import ConsultasClient from './ConsultasClient';

export default async function ConsultasPage() {
  const session = await requirePageSession('leitura');

  return (
    <AdminFrame session={session} active="consultas">
      <ConsultasClient role={session.role} />
    </AdminFrame>
  );
}
