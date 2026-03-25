import { NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import {
  createInternalUser,
  findInternalUserByEmail,
  findInternalUserBySlug,
  listInternalUsers,
} from '@/lib/internal-auth-store';
import { parseAdminRole } from '@/lib/admin-role';
import { requireApiSession } from '@/lib/admin-guard';

export const runtime = 'nodejs';

function slugify(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
}

function userToOutput(user: ReturnType<typeof listInternalUsers>[number]) {
  return {
    id: user.id,
    nome: user.nome,
    email: user.email,
    perfil: user.perfil,
    slug: user.slug,
    ativo: user.ativo,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  };
}

function ensureUniqueSlug(base: string): string {
  const cleanBase = slugify(base || 'usuario');
  let attempt = cleanBase;
  let i = 1;

  while (findInternalUserBySlug(attempt)) {
    i += 1;
    attempt = `${cleanBase}-${i}`;
  }

  return attempt;
}

export async function GET(req: Request) {
  const { error } = await requireApiSession(req, 'admin');
  if (error) return error;

  const users = listInternalUsers().map(userToOutput);

  return NextResponse.json({
    ok: true,
    total: users.length,
    users,
  });
}

export async function POST(req: Request) {
  const { error } = await requireApiSession(req, 'admin');
  if (error) return error;

  const body = (await req.json().catch(() => null)) as
    | {
        nome?: string;
        email?: string;
        senha?: string;
        perfil?: string;
        slug?: string;
        ativo?: boolean;
      }
    | null;

  const nome = String(body?.nome || '').trim();
  const email = String(body?.email || '').trim().toLowerCase();
  const senha = String(body?.senha || '');
  const perfil = parseAdminRole(String(body?.perfil || '').trim());
  const ativo = body?.ativo !== false;

  if (!nome) return NextResponse.json({ error: 'Nome e obrigatorio.' }, { status: 400 });
  if (!email || !email.includes('@')) {
    return NextResponse.json({ error: 'E-mail invalido.' }, { status: 400 });
  }
  if (!senha || senha.length < 8) {
    return NextResponse.json({ error: 'Senha precisa ter ao menos 8 caracteres.' }, { status: 400 });
  }
  if (!perfil) {
    return NextResponse.json({ error: 'Perfil invalido.' }, { status: 400 });
  }

  if (findInternalUserByEmail(email)) {
    return NextResponse.json({ error: 'Ja existe usuario com esse e-mail.' }, { status: 409 });
  }

  const wantedSlug = slugify(String(body?.slug || '').trim() || nome);
  const slug = ensureUniqueSlug(wantedSlug);
  const senhaHash = await bcrypt.hash(senha, 12);

  const created = createInternalUser({
    nome,
    email,
    senhaHash,
    perfil,
    slug,
    ativo,
  });

  return NextResponse.json({ ok: true, user: userToOutput(created) }, { status: 201 });
}