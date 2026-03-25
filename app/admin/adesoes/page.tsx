import { requirePageSession } from '@/lib/admin-guard';
import AdminFrame from '../AdminFrame';
import AdesoesClient from './AdesoesClient';

export default async function MinhasAdesoesPage() {
  const session = await requirePageSession('comercial');

  return (
    <AdminFrame session={session} active="minhasAdesoes">
      <AdesoesClient role={session.role} />
    </AdminFrame>
  );
}
