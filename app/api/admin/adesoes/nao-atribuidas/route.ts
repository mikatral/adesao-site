import { NextResponse } from 'next/server';
import { requireApiSession } from '@/lib/admin-guard';
import { listAdesoesNaoAtribuidas, type AdesaoListFilters } from '@/lib/adesao-db';

export const runtime = 'nodejs';

function parseFilters(url: URL): Omit<AdesaoListFilters, 'mineOnly'> {
  return {
    search: url.searchParams.get('search') || undefined,
    cnpj: url.searchParams.get('cnpj') || undefined,
    razaoSocial: url.searchParams.get('razaoSocial') || undefined,
    dateFrom: url.searchParams.get('dateFrom') || undefined,
    dateTo: url.searchParams.get('dateTo') || undefined,
    status: 'nao_atribuida',
  };
}

function toPositiveInt(value: string | null, fallback: number, max: number): number {
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed < 1) return fallback;
  return Math.min(Math.floor(parsed), max);
}

export async function GET(req: Request) {
  const { error } = await requireApiSession(req, 'leitura');
  if (error) return error;

  const url = new URL(req.url);
  const filters = parseFilters(url);
  const page = toPositiveInt(url.searchParams.get('page'), 1, 100000);
  const pageSize = toPositiveInt(url.searchParams.get('pageSize'), 20, 100);

  const all = listAdesoesNaoAtribuidas(filters);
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
    adesoes,
    filters,
    generatedAt: new Date().toISOString(),
  });
}
