import { NextResponse } from 'next/server';
import { requireApiSession } from '@/lib/admin-guard';
import { createPreAdesaoBySeller, listAdesoesForSession, type AdesaoListFilters } from '@/lib/adesao-db';

export const runtime = 'nodejs';

function toBoolean(value: string | null): boolean | undefined {
  if (!value) return undefined;
  if (value === '1' || value.toLowerCase() === 'true') return true;
  if (value === '0' || value.toLowerCase() === 'false') return false;
  return undefined;
}

function parseFilters(url: URL): AdesaoListFilters {
  const origemRaw = url.searchParams.get('origem');
  const origem =
    origemRaw === 'site_publico' || origemRaw === 'iniciada_por_vendedor'
      ? origemRaw
      : undefined;

  return {
    status: url.searchParams.get('status') || undefined,
    origem,
    cnpj: url.searchParams.get('cnpj') || undefined,
    razaoSocial: url.searchParams.get('razaoSocial') || undefined,
    search: url.searchParams.get('search') || undefined,
    dateFrom: url.searchParams.get('dateFrom') || undefined,
    dateTo: url.searchParams.get('dateTo') || undefined,
    vendedorId: url.searchParams.get('vendedorId') || undefined,
    mineOnly: toBoolean(url.searchParams.get('mineOnly')),
  };
}

function toPositiveInt(value: string | null, fallback: number, max: number): number {
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed < 1) return fallback;
  return Math.min(Math.floor(parsed), max);
}

export async function GET(req: Request) {
  const { error, session } = await requireApiSession(req, 'leitura');
  if (error) return error;

  const url = new URL(req.url);
  const filters = parseFilters(url);
  const page = toPositiveInt(url.searchParams.get('page'), 1, 100000);
  const pageSize = toPositiveInt(url.searchParams.get('pageSize'), 20, 100);

  if (session.role === 'comercial') {
    filters.mineOnly = true;
  }

  const all = listAdesoesForSession(session, filters);
  const total = all.length;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const safePage = Math.min(page, totalPages);
  const start = (safePage - 1) * pageSize;
  const adesoes = all.slice(start, start + pageSize);

  return NextResponse.json({
    ok: true,
    total,
    page: safePage,
    pageSize,
    totalPages,
    filters,
    adesoes,
    generatedAt: new Date().toISOString(),
  });
}

export async function POST(req: Request) {
  const { error, session } = await requireApiSession(req, 'comercial');
  if (error) return error;

  const created = createPreAdesaoBySeller({
    sellerId: session.userId,
    sellerName: session.username,
  });

  const linkPath = created.linkToken ? `/?token=${encodeURIComponent(created.linkToken)}` : '/';

  return NextResponse.json(
    {
      ok: true,
      adesao: created,
      linkPath,
    },
    { status: 201 }
  );
}
