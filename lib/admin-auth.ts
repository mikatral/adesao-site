import { createHash, randomBytes } from 'crypto';
import bcrypt from 'bcryptjs';
import { findInternalUserByEmail, findInternalUserById, findInternalSessionByTokenHash, createInternalSession, revokeInternalSessionByTokenHash, deleteExpiredSessions } from '@/lib/internal-auth-store';
import type { AdminRole, SessionUser } from '@/types/admin';

export const ADMIN_SESSION_COOKIE = 'adesao_admin_session';

const ROLE_WEIGHT: Record<AdminRole, number> = {
  leitura: 1,
  comercial: 2,
  operacional: 3,
  admin: 4,
};

function sessionFromUser(input: {
  id: string;
  nome: string;
  email: string;
  slug: string;
  perfil: AdminRole;
  expiresAt: number;
}): SessionUser {
  return {
    userId: input.id,
    username: input.nome,
    email: input.email,
    slug: input.slug,
    role: input.perfil,
    expiresAt: input.expiresAt,
  };
}

function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

export async function authenticateAdmin(email: string, password: string): Promise<SessionUser | null> {
  const normalizedEmail = email.trim().toLowerCase();
  if (!normalizedEmail || !password) return null;

  const user = findInternalUserByEmail(normalizedEmail);
  if (!user || !user.ativo) return null;

  const passwordOk = await bcrypt.compare(password, user.senhaHash);
  if (!passwordOk) return null;

  const expiresAt = Date.now() + 1000 * 60 * 60 * 12;

  return sessionFromUser({
    id: user.id,
    nome: user.nome,
    email: user.email,
    slug: user.slug,
    perfil: user.perfil,
    expiresAt,
  });
}

export async function createSessionToken(session: SessionUser): Promise<string> {
  const token = randomBytes(48).toString('base64url');

  createInternalSession({
    userId: session.userId,
    tokenHash: hashToken(token),
    expiraEm: new Date(session.expiresAt).toISOString(),
  });

  return token;
}

export async function verifySessionToken(token: string | undefined | null): Promise<SessionUser | null> {
  if (!token) return null;

  deleteExpiredSessions();
  const hashed = hashToken(token);

  const session = findInternalSessionByTokenHash(hashed);
  if (!session) return null;

  const user = findInternalUserById(session.usuario_id);
  if (!user || !user.ativo) {
    revokeInternalSessionByTokenHash(hashed);
    return null;
  }

  const expiresAt = new Date(session.expira_em).getTime();
  if (expiresAt < Date.now()) {
    revokeInternalSessionByTokenHash(hashed);
    return null;
  }

  return sessionFromUser({
    id: user.id,
    nome: user.nome,
    email: user.email,
    slug: user.slug,
    perfil: user.perfil,
    expiresAt,
  });
}

export async function revokeSessionToken(token: string | undefined | null): Promise<void> {
  if (!token) return;
  revokeInternalSessionByTokenHash(hashToken(token));
}

export function canWrite(role: AdminRole): boolean {
  return role === 'admin' || role === 'operacional';
}

export function hasRole(role: AdminRole, required: AdminRole): boolean {
  return ROLE_WEIGHT[role] >= ROLE_WEIGHT[required];
}

export function parseCookieValue(cookieHeader: string | null, cookieName: string): string | undefined {
  if (!cookieHeader) return undefined;

  const cookie = cookieHeader
    .split(';')
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${cookieName}=`));

  if (!cookie) return undefined;
  return cookie.slice(cookieName.length + 1);
}