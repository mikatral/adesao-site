import { NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import {
  findInternalUserByEmail,
  findInternalUserById,
  findInternalUserBySlug,
  updateInternalUser,
} from '@/lib/internal-auth-store';
import { parseAdminRole } from '@/lib/admin-role';
import { requireApiSession } from '@/lib/admin-guard';

export const runtime = 'nodejs';

type Params = { id: string };

function slugify(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
}

function ensureUniqueSlug(base: string, currentUserId: string): string {
  const cleanBase = slugify(base || 'usuario');
  let attempt = cleanBase;
  let i = 1;

  while (true) {
    const found = findInternalUserBySlug(attempt);
    if (!found || found.id === currentUserId) return attempt;
    i += 1;
    attempt = `${cleanBase}-${i}`;
  }
}

export async function PATCH(req: Request, context: { params: Promise<Params> }) {
  const { error, session } = await requireApiSession(req, 'admin');
  if (error) return error;

  const { id } = await context.params;
  const existing = findInternalUserById(id);

  if (!existing) {
    return NextResponse.json({ error: 'Usuario nao encontrado.' }, { status: 404 });
  }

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

  if (!body) {
    return NextResponse.json({ error: 'Payload invalido.' }, { status: 400 });
  }

  const updates: {
    nome?: string;
    email?: string;
    senhaHash?: string;
    perfil?: 'admin' | 'comercial' | 'operacional' | 'leitura';
    slug?: string;
    ativo?: boolean;
  } = {};

  if (typeof body.nome === 'string') {
    const nome = body.nome.trim();
    if (!nome) return NextResponse.json({ error: 'Nome invalido.' }, { status: 400 });
    updates.nome = nome;
  }

  if (typeof body.email === 'string') {
    const email = body.email.trim().toLowerCase();
    if (!email || !email.includes('@')) {
      return NextResponse.json({ error: 'E-mail invalido.' }, { status: 400 });
    }

    const emailInUse = findInternalUserByEmail(email);
    if (emailInUse && emailInUse.id !== existing.id) {
      return NextResponse.json({ error: 'Ja existe usuario com esse e-mail.' }, { status: 409 });
    }

    updates.email = email;
  }

  if (typeof body.senha === 'string' && body.senha.length > 0) {
    if (body.senha.length < 8) {
      return NextResponse.json({ error: 'Senha precisa ter ao menos 8 caracteres.' }, { status: 400 });
    }
    updates.senhaHash = await bcrypt.hash(body.senha, 12);
  }

  if (typeof body.perfil === 'string') {
    const perfil = parseAdminRole(body.perfil);
    if (!perfil) {
      return NextResponse.json({ error: 'Perfil invalido.' }, { status: 400 });
    }
    updates.perfil = perfil;
  }

  if (typeof body.slug === 'string') {
    updates.slug = ensureUniqueSlug(body.slug.trim() || updates.nome || existing.nome, existing.id);
  } else if (typeof body.nome === 'string') {
    updates.slug = ensureUniqueSlug(updates.nome || existing.nome, existing.id);
  }

  if (typeof body.ativo === 'boolean') {
    if (!body.ativo && existing.id === session.userId) {
      return NextResponse.json(
        { error: 'Voce nao pode desativar o proprio usuario logado.' },
        { status: 400 }
      );
    }
    updates.ativo = body.ativo;
  }

  if (!Object.keys(updates).length) {
    return NextResponse.json({ error: 'Nenhuma alteracao informada.' }, { status: 400 });
  }

  const updated = updateInternalUser(existing.id, updates);
  if (!updated) {
    return NextResponse.json({ error: 'Usuario nao encontrado.' }, { status: 404 });
  }

  return NextResponse.json({
    ok: true,
    user: {
      id: updated.id,
      nome: updated.nome,
      email: updated.email,
      perfil: updated.perfil,
      slug: updated.slug,
      ativo: updated.ativo,
      createdAt: updated.createdAt,
      updatedAt: updated.updatedAt,
    },
  });
}
