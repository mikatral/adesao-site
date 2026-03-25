import { redirect } from 'next/navigation';
import { getPageSession } from '@/lib/admin-guard';
import AdminLoginForm from './LoginForm';

export const metadata = {
  title: 'Login Administrativo',
};

export default async function AdminLoginPage() {
  const session = await getPageSession();
  if (session) {
    redirect('/admin/dashboard');
  }

  return <AdminLoginForm />;
}
