import { NextResponse } from 'next/server';
import { buildMetrics, type MetricsFilters } from '@/lib/admin-metrics';
import { requireApiSession } from '@/lib/admin-guard';

export const runtime = 'nodejs';

function toBoolean(value: string | null): boolean | undefined {
  if (!value) return undefined;
  if (value === '1' || value.toLowerCase() === 'true') return true;
  if (value === '0' || value.toLowerCase() === 'false') return false;
  return undefined;
}

function parseFilters(url: URL): MetricsFilters {
  const origemRaw = url.searchParams.get('origem');
  const origem =
    origemRaw === 'site_publico' || origemRaw === 'iniciada_por_vendedor'
      ? origemRaw
      : undefined;

  return {
    dateFrom: url.searchParams.get('dateFrom') || undefined,
    dateTo: url.searchParams.get('dateTo') || undefined,
    vendedorId: url.searchParams.get('vendedorId') || undefined,
    origem,
    status: url.searchParams.get('status') || undefined,
    cnpj: url.searchParams.get('cnpj') || undefined,
    razaoSocial: url.searchParams.get('razaoSocial') || undefined,
    search: url.searchParams.get('search') || undefined,
    mineOnly: toBoolean(url.searchParams.get('mineOnly')),
  };
}

export async function GET(req: Request) {
  const { error, session } = await requireApiSession(req, 'leitura');
  if (error) return error;

  const filters = parseFilters(new URL(req.url));
  const metrics = buildMetrics(session, filters);

  return NextResponse.json({
    ok: true,
    user: {
      id: session.userId,
      nome: session.username,
      role: session.role,
    },
    ...metrics,
    generatedAt: new Date().toISOString(),
  });
}
