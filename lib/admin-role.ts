import type { AdminRole } from '@/types/admin';

export const ADMIN_ROLES: AdminRole[] = ['admin', 'comercial', 'operacional', 'leitura'];

export function parseAdminRole(value: string | null | undefined): AdminRole | null {
  if (value === 'admin' || value === 'comercial' || value === 'operacional' || value === 'leitura') {
    return value;
  }
  return null;
}

export function mapDbRoleToAdminRole(role: string): AdminRole {
  const parsed = parseAdminRole(role);
  return parsed || 'leitura';
}

export function mapAdminRoleToDbRole(role: AdminRole): string {
  return role;
}