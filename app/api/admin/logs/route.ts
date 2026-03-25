import { NextResponse } from 'next/server';
import { getInternalDb } from '@/lib/internal-db';
import { requireApiSession } from '@/lib/admin-guard';

export const runtime = 'nodejs';

type LogRow = {
  id: string;
  at: string;
  action: string;
  actor: string | null;
  role: string | null;
  note: string | null;
  adesao_id: string;
  empresa: string | null;
  cnpj: string | null;
  status_atual: string;
  adesao_created_at: string;
};

function toPositiveInt(value: string | null, fallback: number, max: number): number {
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed < 1) return fallback;
  return Math.min(Math.floor(parsed), max);
}

export async function GET(req: Request) {
  const { error } = await requireApiSession(req, 'leitura');
  if (error) return error;

  const url = new URL(req.url);
  const search = (url.searchParams.get('search') || '').trim().toLowerCase();
  const actor = (url.searchParams.get('actor') || '').trim().toLowerCase();
  const action = (url.searchParams.get('action') || '').trim().toLowerCase();
  const dateFrom = url.searchParams.get('dateFrom') || '';
  const dateTo = url.searchParams.get('dateTo') || '';
  const page = toPositiveInt(url.searchParams.get('page'), 1, 100000);
  const pageSize = toPositiveInt(url.searchParams.get('pageSize'), 30, 200);

  const db = getInternalDb();
  const rows = db.prepare(`
    SELECT
      h.id AS id,
      h.created_at AS at,
      h.acao AS action,
      u.nome AS actor,
      u.perfil AS role,
      h.descricao AS note,
      a.id AS adesao_id,
      a.razao_social AS empresa,
      a.cnpj AS cnpj,
      a.status AS status_atual,
      a.created_at AS adesao_created_at
    FROM historico_adesao h
    INNER JOIN adesoes a ON a.id = h.adesao_id
    LEFT JOIN usuarios u ON u.id = h.usuario_id
    ORDER BY h.created_at DESC
  `).all() as LogRow[];

  const filtered = rows.filter((row) => {
    if (action && row.action.toLowerCase() !== action) return false;
    if (actor && !(row.actor || '').toLowerCase().includes(actor)) return false;

    if (dateFrom || dateTo) {
      const when = new Date(row.at);
      if (dateFrom) {
        const from = new Date(`${dateFrom}T00:00:00`);
        if (Number.isFinite(+from) && when < from) return false;
      }
      if (dateTo) {
        const to = new Date(`${dateTo}T23:59:59`);
        if (Number.isFinite(+to) && when > to) return false;
      }
    }

    if (search) {
      const haystack = [
        row.empresa || '',
        row.cnpj || '',
        row.adesao_id,
        row.actor || '',
        row.action,
        row.note || '',
      ]
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(search)) return false;
    }

    return true;
  });

  const total = filtered.length;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const safePage = Math.min(page, totalPages);
  const start = (safePage - 1) * pageSize;
  const logs = filtered.slice(start, start + pageSize).map((row) => ({
    id: row.id,
    at: row.at,
    action: row.action,
    actor: row.actor || 'sistema',
    role: row.role || 'sistema',
    note: row.note || '',
    adesaoId: row.adesao_id,
    protocolo: `ADS-${row.adesao_id.slice(0, 8).toUpperCase()}`,
    empresa: row.empresa || '',
    cnpj: row.cnpj || '',
    statusAtual: row.status_atual,
  }));

  return NextResponse.json({
    ok: true,
    total,
    page: safePage,
    pageSize,
    totalPages,
    logs,
    generatedAt: new Date().toISOString(),
  });
}
