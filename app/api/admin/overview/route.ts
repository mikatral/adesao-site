import { NextResponse } from 'next/server';
import { buildMetrics } from '@/lib/admin-metrics';
import { requireApiSession } from '@/lib/admin-guard';

export const runtime = 'nodejs';

export async function GET(req: Request) {
  const { error, session } = await requireApiSession(req, 'leitura');
  if (error) return error;

  const metrics = buildMetrics(session, {});

  return NextResponse.json({
    ok: true,
    dashboard: metrics.resumo,
    porPeriodo: metrics.porPeriodo,
    porStatus: metrics.porStatus,
    porOrigem: metrics.porOrigem,
    vendedores: metrics.vendedores,
    tarefasPorResponsavel: metrics.tarefasPorResponsavel,
    generatedAt: new Date().toISOString(),
  });
}
