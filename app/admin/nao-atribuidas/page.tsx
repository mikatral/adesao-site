import { requirePageSession } from '@/lib/admin-guard';
import AdminFrame from '../AdminFrame';
import NaoAtribuidasClient from './NaoAtribuidasClient';

export default async function NaoAtribuidasPage() {
  const session = await requirePageSession('comercial');

  return (
    <AdminFrame session={session} active="filaNaoAtribuidas">
      <NaoAtribuidasClient role={session.role} />
    </AdminFrame>
  );
}
