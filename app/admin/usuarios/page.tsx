import { requirePageSession } from '@/lib/admin-guard';
import AdminFrame from '../AdminFrame';
import UsersClient from './UsersClient';

export default async function UsuariosPage() {
  const session = await requirePageSession('admin');

  return (
    <AdminFrame session={session} active="usuarios">
      <UsersClient />
    </AdminFrame>
  );
}
