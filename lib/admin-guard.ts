import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { NextResponse } from 'next/server';
import type { AdminRole, SessionUser } from '@/types/admin';
import {
  ADMIN_SESSION_COOKIE,
  hasRole,
  parseCookieValue,
  verifySessionToken,
} from '@/lib/admin-auth';

export async function getPageSession(): Promise<SessionUser | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(ADMIN_SESSION_COOKIE)?.value;
  return verifySessionToken(token);
}

export async function requirePageSession(requiredRole: AdminRole = 'leitura'): Promise<SessionUser> {
  const session = await getPageSession();
  if (!session) {
    redirect('/admin/login');
  }

  if (!hasRole(session.role, requiredRole)) {
    redirect('/admin/login?denied=1');
  }

  return session;
}

export async function getApiSession(req: Request): Promise<SessionUser | null> {
  const cookieHeader = req.headers.get('cookie');
  const token = parseCookieValue(cookieHeader, ADMIN_SESSION_COOKIE);
  return verifySessionToken(token);
}

export async function requireApiSession(
  req: Request,
  requiredRole: AdminRole = 'leitura'
): Promise<
  | { error: NextResponse; session: null }
  | { error: null; session: SessionUser }
> {
  const session = await getApiSession(req);
  if (!session) {
    return {
      error: NextResponse.json({ error: 'Nao autenticado.' }, { status: 401 }),
      session: null,
    };
  }

  if (!hasRole(session.role, requiredRole)) {
    return {
      error: NextResponse.json({ error: 'Sem permissao para esta acao.' }, { status: 403 }),
      session: null,
    };
  }

  return { error: null, session };
}
