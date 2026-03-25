import { NextResponse } from 'next/server';
import { requireApiSession } from '@/lib/admin-guard';
import { listInternalUsers } from '@/lib/internal-auth-store';

export const runtime = 'nodejs';

export async function GET(req: Request) {
  const { error } = await requireApiSession(req, 'leitura');
  if (error) return error;

  const users = listInternalUsers()
    .filter((user) => user.ativo)
    .map((user) => ({
      id: user.id,
      nome: user.nome,
      email: user.email,
      perfil: user.perfil,
    }));

  return NextResponse.json({
    ok: true,
    total: users.length,
    users,
  });
}
