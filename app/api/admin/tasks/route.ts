import { NextResponse } from 'next/server';
import { requireApiSession } from '@/lib/admin-guard';
import { getPendingCount, listAdesaoTaskItems } from '@/lib/adesao-store';
import type { TaskFilters, TaskStatus } from '@/types/admin';

export const runtime = 'nodejs';

function toNumber(value: string | null): number | undefined {
  if (!value) return undefined;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : undefined;
}

function toStatus(value: string | null): TaskStatus | undefined {
  if (value === 'pendente' || value === 'em_analise' || value === 'aprovado' || value === 'email_enviado') {
    return value;
  }
  return undefined;
}

function parseFilters(url: URL): TaskFilters {
  const bucketRaw = url.searchParams.get('bucket');
  const bucket =
    bucketRaw === 'pendentes' || bucketRaw === 'concluidas' || bucketRaw === 'todas'
      ? bucketRaw
      : 'todas';

  return {
    bucket,
    status: toStatus(url.searchParams.get('status')),
    cnpj: url.searchParams.get('cnpj') || undefined,
    empresa: url.searchParams.get('empresa') || undefined,
    email: url.searchParams.get('email') || undefined,
    protocolo: url.searchParams.get('protocolo') || undefined,
    responsavel: url.searchParams.get('responsavel') || undefined,
    search: url.searchParams.get('search') || undefined,
    dateFrom: url.searchParams.get('dateFrom') || undefined,
    dateTo: url.searchParams.get('dateTo') || undefined,
    minVidas: toNumber(url.searchParams.get('minVidas')),
    maxVidas: toNumber(url.searchParams.get('maxVidas')),
  };
}

export async function GET(req: Request) {
  const { error } = await requireApiSession(req, 'leitura');
  if (error) return error;

  const url = new URL(req.url);
  const filters = parseFilters(url);

  const [tasks, pendingCount] = await Promise.all([
    listAdesaoTaskItems(filters),
    getPendingCount(),
  ]);

  return NextResponse.json({
    ok: true,
    filters,
    total: tasks.length,
    pendingCount,
    tasks,
    generatedAt: new Date().toISOString(),
  });
}
