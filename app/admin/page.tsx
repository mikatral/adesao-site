import { redirect } from 'next/navigation';
import { requirePageSession } from '@/lib/admin-guard';

export const metadata = {
  title: 'Painel Administrativo',
};

export default async function AdminPage() {
  await requirePageSession('leitura');
  redirect('/admin/dashboard');
}
