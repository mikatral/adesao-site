import { NextResponse } from 'next/server';
import { buildMetrics, type MetricsFilters } from '@/lib/admin-metrics';
import type { TarefaRegistro } from '@/lib/adesao-db';
import { requireApiSession } from '@/lib/admin-guard';

export const runtime = 'nodejs';

function toBoolean(value: string | null): boolean | undefined {
  if (!value) return undefined;
  if (value === '1' || value.toLowerCase() === 'true') return true;
  if (value === '0' || value.toLowerCase() === 'false') return false;
  return undefined;
}

function toPositiveInt(value: string | null, fallback: number, max: number): number {
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed < 1) return fallback;
  return Math.min(Math.floor(parsed), max);
}

function parseTaskStatus(value: string | null): TarefaRegistro['status'] | undefined {
  if (value === 'pendente' || value === 'em_andamento' || value === 'concluida' || value === 'cancelada') {
    return value;
  }
  return undefined;
}

type TaskReportFilters = {
  status?: TarefaRegistro['status'];
  responsavelId?: string;
  dateFrom?: string;
  dateTo?: string;
  search?: string;
  atrasadasOnly?: boolean;
};

function parseTaskFilters(url: URL): TaskReportFilters {
  return {
    status: parseTaskStatus(url.searchParams.get('taskStatus')),
    responsavelId: url.searchParams.get('taskResponsavelId') || undefined,
    dateFrom: url.searchParams.get('taskDateFrom') || undefined,
    dateTo: url.searchParams.get('taskDateTo') || undefined,
    search: url.searchParams.get('taskSearch') || undefined,
    atrasadasOnly: toBoolean(url.searchParams.get('taskAtrasadasOnly')),
  };
}

function isTaskAtrasada(task: TarefaRegistro, now: Date): boolean {
  if (!task.prazo) return false;
  if (task.status === 'concluida' || task.status === 'cancelada') return false;

  const prazo = new Date(`${task.prazo}T23:59:59`);
  return Number.isFinite(+prazo) && prazo < now;
}

function matchesTaskFilters(task: TarefaRegistro, filters: TaskReportFilters, now: Date): boolean {
  if (filters.status && task.status !== filters.status) return false;
  if (filters.responsavelId && task.responsavel?.id !== filters.responsavelId) return false;

  if (filters.dateFrom) {
    const from = new Date(`${filters.dateFrom}T00:00:00`);
    if (Number.isFinite(+from) && new Date(task.createdAt) < from) return false;
  }

  if (filters.dateTo) {
    const to = new Date(`${filters.dateTo}T23:59:59`);
    if (Number.isFinite(+to) && new Date(task.createdAt) > to) return false;
  }

  if (filters.search) {
    const needle = filters.search.trim().toLowerCase();
    if (needle) {
      const haystack = [
        task.titulo,
        task.descricao || '',
        task.adesao.protocolo,
        task.adesao.cnpj,
        task.adesao.razaoSocial,
        task.responsavel?.nome || '',
      ]
        .join(' ')
        .toLowerCase();

      if (!haystack.includes(needle)) return false;
    }
  }

  if (filters.atrasadasOnly && !isTaskAtrasada(task, now)) return false;

  return true;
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

  const url = new URL(req.url);
  const filters = parseFilters(url);
  const taskFilters = parseTaskFilters(url);

  const page = toPositiveInt(url.searchParams.get('page'), 1, 100000);
  const pageSize = toPositiveInt(url.searchParams.get('pageSize'), 20, 100);
  const taskPage = toPositiveInt(url.searchParams.get('taskPage'), 1, 100000);
  const taskPageSize = toPositiveInt(url.searchParams.get('taskPageSize'), 20, 100);

  const data = buildMetrics(session, filters);

  const adesoesTotal = data.adesoes.length;
  const adesoesTotalPages = Math.max(1, Math.ceil(adesoesTotal / pageSize));
  const adesoesSafePage = Math.min(page, adesoesTotalPages);
  const adesoesStart = (adesoesSafePage - 1) * pageSize;
  const adesoes = data.adesoes.slice(adesoesStart, adesoesStart + pageSize);

  const now = new Date();
  const tarefasFiltradas = data.tarefas.filter((task) => matchesTaskFilters(task, taskFilters, now));
  const tarefasTotal = tarefasFiltradas.length;
  const tarefasTotalPages = Math.max(1, Math.ceil(tarefasTotal / taskPageSize));
  const tarefasSafePage = Math.min(taskPage, tarefasTotalPages);
  const tarefasStart = (tarefasSafePage - 1) * taskPageSize;
  const tarefas = tarefasFiltradas.slice(tarefasStart, tarefasStart + taskPageSize);

  return NextResponse.json({
    ok: true,
    filtrosAplicados: data.filtrosAplicados,
    taskFiltersAplicados: taskFilters,
    vendedoresFiltro: data.vendedoresFiltro,
    resumo: data.resumo,
    porPeriodo: data.porPeriodo,
    concluidasPeriodo: data.concluidasPeriodo,
    porStatus: data.porStatus,
    porOrigem: data.porOrigem,
    vendedores: data.vendedores,
    tarefasPorResponsavel: data.tarefasPorResponsavel,
    trend: data.trend,
    adesoes: {
      total: adesoesTotal,
      page: adesoesSafePage,
      pageSize,
      totalPages: adesoesTotalPages,
      rows: adesoes,
    },
    tarefas: {
      total: tarefasTotal,
      page: tarefasSafePage,
      pageSize: taskPageSize,
      totalPages: tarefasTotalPages,
      rows: tarefas,
    },
    generatedAt: new Date().toISOString(),
  });
}
