import Link from 'next/link';
import type { ReactNode } from 'react';
import { hasRole } from '@/lib/admin-auth';
import type { SessionUser } from '@/types/admin';
import LogoutButton from './LogoutButton';

export type MenuKey =
  | 'dashboard'
  | 'novaAdesao'
  | 'minhasAdesoes'
  | 'filaNaoAtribuidas'
  | 'tarefasInternas'
  | 'minhasTarefas'
  | 'estatisticas'
  | 'consultas'
  | 'tarefas'
  | 'relatorios'
  | 'usuarios'
  | 'logs'
  | 'configuracoes';

type AdminFrameProps = {
  session: SessionUser;
  active: MenuKey;
  children: ReactNode;
};

const menuItems: Array<{
  key: MenuKey;
  label: string;
  href: string;
  minRole?: SessionUser['role'];
}> = [
  { key: 'dashboard', label: 'Dashboard', href: '/admin/dashboard' },
  {
    key: 'novaAdesao',
    label: 'Nova adesao',
    href: '/admin/adesoes/nova',
    minRole: 'comercial',
  },
  {
    key: 'minhasAdesoes',
    label: 'Minhas adesoes',
    href: '/admin/adesoes',
    minRole: 'comercial',
  },
  {
    key: 'filaNaoAtribuidas',
    label: 'TO DO nao atribuidas',
    href: '/admin/nao-atribuidas',
    minRole: 'comercial',
  },
  {
    key: 'tarefasInternas',
    label: 'Tarefas de adesao',
    href: '/admin/tarefas-internas',
    minRole: 'comercial',
  },
  {
    key: 'minhasTarefas',
    label: 'Minhas tarefas',
    href: '/admin/minhas-tarefas',
    minRole: 'comercial',
  },
  { key: 'estatisticas', label: 'Estatisticas', href: '/admin/estatisticas' },
  { key: 'consultas', label: 'Filtros e Consultas', href: '/admin/consultas' },
  { key: 'tarefas', label: 'Tarefas (TO DO)', href: '/admin/tarefas' },
  { key: 'relatorios', label: 'Relatorios', href: '/admin/relatorios' },
  {
    key: 'usuarios',
    label: 'Usuarios',
    href: '/admin/usuarios',
    minRole: 'admin',
  },
  { key: 'logs', label: 'Logs / Auditoria', href: '/admin/logs' },
  {
    key: 'configuracoes',
    label: 'Configuracoes',
    href: '/admin/configuracoes',
    minRole: 'admin',
  },
];

export default function AdminFrame({ session, active, children }: AdminFrameProps) {
  const visibleItems = menuItems.filter((item) =>
    item.minRole ? hasRole(session.role, item.minRole) : true
  );

  return (
    <div className="admin-shell">
      <aside className="admin-sidebar">
        <h2>Painel Admin</h2>
        <p className="note">
          {session.username} ({session.role})
        </p>
        <nav className="admin-menu">
          {visibleItems.map((item) => (
            <Link
              key={item.key}
              href={item.href}
              className={`admin-menu-link ${active === item.key ? 'active' : ''}`}
            >
              {item.label}
            </Link>
          ))}
        </nav>
      </aside>

      <section className="admin-content">
        <header className="admin-page-header">
          <h1>{menuItems.find((item) => item.key === active)?.label}</h1>
          <LogoutButton />
        </header>
        {children}
      </section>
    </div>
  );
}
