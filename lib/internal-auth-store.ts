import { randomUUID } from 'crypto';
import { getInternalDb } from '@/lib/internal-db';
import { parseAdminRole } from '@/lib/admin-role';
import type { AdminRole } from '@/types/admin';

type UserRow = {
  id: string;
  nome: string;
  email: string;
  senha_hash: string;
  perfil: string;
  slug: string;
  ativo: number;
  created_at: string;
  updated_at: string;
};

type SessionRow = {
  id: string;
  usuario_id: string;
  token_hash: string;
  expira_em: string;
  created_at: string;
};

export type InternalUser = {
  id: string;
  nome: string;
  email: string;
  senhaHash: string;
  perfil: AdminRole;
  slug: string;
  ativo: boolean;
  createdAt: string;
  updatedAt: string;
};

export type InternalUserInput = {
  nome: string;
  email: string;
  senhaHash: string;
  perfil: AdminRole;
  slug: string;
  ativo: boolean;
};

export type InternalUserUpdate = Partial<InternalUserInput>;

function toUser(row: UserRow | undefined): InternalUser | null {
  if (!row) return null;
  const perfil = parseAdminRole(row.perfil);
  if (!perfil) return null;

  return {
    id: row.id,
    nome: row.nome,
    email: row.email,
    senhaHash: row.senha_hash,
    perfil,
    slug: row.slug,
    ativo: row.ativo === 1,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function listInternalUsers(): InternalUser[] {
  const db = getInternalDb();
  const rows = db.prepare('SELECT * FROM usuarios ORDER BY created_at DESC').all() as UserRow[];
  return rows.map((row) => toUser(row)).filter((row): row is InternalUser => Boolean(row));
}

export function findInternalUserByEmail(email: string): InternalUser | null {
  const db = getInternalDb();
  const row = db.prepare('SELECT * FROM usuarios WHERE email = ? LIMIT 1').get(email) as
    | UserRow
    | undefined;
  return toUser(row);
}

export function findInternalUserById(id: string): InternalUser | null {
  const db = getInternalDb();
  const row = db.prepare('SELECT * FROM usuarios WHERE id = ? LIMIT 1').get(id) as
    | UserRow
    | undefined;
  return toUser(row);
}

export function findInternalUserBySlug(slug: string): InternalUser | null {
  const db = getInternalDb();
  const row = db.prepare('SELECT * FROM usuarios WHERE slug = ? LIMIT 1').get(slug) as
    | UserRow
    | undefined;
  return toUser(row);
}

export function createInternalUser(input: InternalUserInput): InternalUser {
  const db = getInternalDb();
  const now = new Date().toISOString();
  const id = randomUUID();

  db.prepare(`
    INSERT INTO usuarios (id, nome, email, senha_hash, perfil, slug, ativo, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    id,
    input.nome,
    input.email,
    input.senhaHash,
    input.perfil,
    input.slug,
    input.ativo ? 1 : 0,
    now,
    now
  );

  const created = findInternalUserById(id);
  if (!created) {
    throw new Error('Falha ao criar usuario.');
  }

  return created;
}

export function updateInternalUser(id: string, updates: InternalUserUpdate): InternalUser | null {
  const current = findInternalUserById(id);
  if (!current) return null;

  const db = getInternalDb();
  const next = {
    nome: updates.nome ?? current.nome,
    email: updates.email ?? current.email,
    senhaHash: updates.senhaHash ?? current.senhaHash,
    perfil: updates.perfil ?? current.perfil,
    slug: updates.slug ?? current.slug,
    ativo: typeof updates.ativo === 'boolean' ? updates.ativo : current.ativo,
  };

  db.prepare(`
    UPDATE usuarios
    SET nome = ?, email = ?, senha_hash = ?, perfil = ?, slug = ?, ativo = ?, updated_at = ?
    WHERE id = ?
  `).run(
    next.nome,
    next.email,
    next.senhaHash,
    next.perfil,
    next.slug,
    next.ativo ? 1 : 0,
    new Date().toISOString(),
    id
  );

  return findInternalUserById(id);
}

export function deleteExpiredSessions(): void {
  const db = getInternalDb();
  db.prepare('DELETE FROM sessoes WHERE expira_em <= ?').run(new Date().toISOString());
}

export function createInternalSession(params: {
  userId: string;
  tokenHash: string;
  expiraEm: string;
}): string {
  const db = getInternalDb();
  const id = randomUUID();

  db.prepare(`
    INSERT INTO sessoes (id, usuario_id, token_hash, expira_em, created_at)
    VALUES (?, ?, ?, ?, ?)
  `).run(id, params.userId, params.tokenHash, params.expiraEm, new Date().toISOString());

  return id;
}

export function findInternalSessionByTokenHash(tokenHash: string): SessionRow | null {
  const db = getInternalDb();
  const row = db.prepare('SELECT * FROM sessoes WHERE token_hash = ? LIMIT 1').get(tokenHash) as
    | SessionRow
    | undefined;
  return row || null;
}

export function revokeInternalSessionByTokenHash(tokenHash: string): void {
  const db = getInternalDb();
  db.prepare('DELETE FROM sessoes WHERE token_hash = ?').run(tokenHash);
}
