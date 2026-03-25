import { requirePageSession } from '@/lib/admin-guard';
import AdminFrame from '../../AdminFrame';
import AdesaoDetalhesClient from './AdesaoDetalhesClient';

type Props = {
  params: Promise<{ id: string }>;
};

export default async function AdesaoDetalhesPage({ params }: Props) {
  const session = await requirePageSession('comercial');
  const { id } = await params;

  return (
    <AdminFrame session={session} active="minhasAdesoes">
      <AdesaoDetalhesClient adesaoId={id} role={session.role} />
    </AdminFrame>
  );
}
