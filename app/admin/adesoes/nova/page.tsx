import { requirePageSession } from '@/lib/admin-guard';
import AdminFrame from '../../AdminFrame';
import NovaAdesaoClient from './NovaAdesaoClient';

export default async function NovaAdesaoPage() {
  const session = await requirePageSession('comercial');

  return (
    <AdminFrame session={session} active="novaAdesao">
      <NovaAdesaoClient />
    </AdminFrame>
  );
}
