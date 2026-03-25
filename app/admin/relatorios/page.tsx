import { requirePageSession } from '@/lib/admin-guard';
import AdminFrame from '../AdminFrame';
import RelatoriosClient from './RelatoriosClient';

export default async function RelatoriosPage() {
  const session = await requirePageSession('leitura');

  return (
    <AdminFrame session={session} active="relatorios">
      <RelatoriosClient role={session.role} />
    </AdminFrame>
  );
}
