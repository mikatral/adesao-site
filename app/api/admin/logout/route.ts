import { NextResponse } from 'next/server';
import {
  ADMIN_SESSION_COOKIE,
  parseCookieValue,
  revokeSessionToken,
} from '@/lib/admin-auth';

export const runtime = 'nodejs';

export async function POST(req: Request) {
  const token = parseCookieValue(req.headers.get('cookie'), ADMIN_SESSION_COOKIE);
  await revokeSessionToken(token);

  const response = NextResponse.json({ ok: true });
  response.cookies.set({
    name: ADMIN_SESSION_COOKIE,
    value: '',
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    expires: new Date(0),
  });
  return response;
}