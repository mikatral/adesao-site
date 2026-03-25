import { requirePageSession } from '@/lib/admin-guard';
import AdminFrame from '../AdminFrame';
import LogsClient from './LogsClient';

export default async function LogsPage() {
  const session = await requirePageSession('leitura');

  return (
    <AdminFrame session={session} active="logs">
      <LogsClient />
    </AdminFrame>
  );
}