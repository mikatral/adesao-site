import { NextResponse } from 'next/server';
import {
  ADMIN_SESSION_COOKIE,
  authenticateAdmin,
  createSessionToken,
} from '@/lib/admin-auth';

export const runtime = 'nodejs';

export async function POST(req: Request) {
  const body = (await req.json().catch(() => null)) as
    | { email?: string; password?: string }
    | null;

  const email = String(body?.email || '').trim().toLowerCase();
  const password = String(body?.password || '');

  if (!email || !password) {
    return NextResponse.json({ error: 'Informe e-mail e senha.' }, { status: 400 });
  }

  const session = await authenticateAdmin(email, password);
  if (!session) {
    return NextResponse.json({ error: 'Credenciais invalidas.' }, { status: 401 });
  }

  const token = await createSessionToken(session);
  const response = NextResponse.json({
    ok: true,
    user: {
      id: session.userId,
      username: session.username,
      email: session.email,
      role: session.role,
      expiresAt: session.expiresAt,
    },
  });

  response.cookies.set({
    name: ADMIN_SESSION_COOKIE,
    value: token,
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    expires: new Date(session.expiresAt),
  });

  return response;
}