import { NextResponse } from 'next/server';
import { requireApiSession } from '@/lib/admin-guard';

export const runtime = 'nodejs';

export async function GET(req: Request) {
  const { error, session } = await requireApiSession(req, 'leitura');
  if (error) return error;

  return NextResponse.json({
    ok: true,
    user: {
      id: session.userId,
      username: session.username,
      email: session.email,
      role: session.role,
      expiresAt: session.expiresAt,
    },
  });
}