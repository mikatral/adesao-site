import { getInternalDb } from '@/lib/internal-db';
import { listInternalUsers } from '@/lib/internal-auth-store';
import { onlyDigits } from '@/lib/validation';
import {
  listAdesoesForSession,
  listTarefasForSession,
  type AdesaoListFilters,
  type AdesaoRegistro,
  type TarefaRegistro,
} from '@/lib/adesao-db';
import type { SessionUser } from '@/types/admin';

type HistoricoRow = {
  adesao_id: string;
  acao: string;
  descricao: string;
  created_at: string;
};

export type MetricsFilters = {
  dateFrom?: string;
  dateTo?: string;
  vendedorId?: string;
  origem?: 'site_publico' | 'iniciada_por_vendedor';
  status?: string;
  cnpj?: string;
  razaoSocial?: string;
  search?: string;
  mineOnly?: boolean;
};

export type VendorSummary = {
  vendedorId: string | null;
  vendedorNome: string;
  totalVendas: number;
  totalCnpjs: number;
  totalVidas: number;
  adesoesEmAndamento: number;
  adesoesConcluidas: number;
  pendencias: number;
  tempoMedioAssumirHoras: number;
  tempoMedioConcluirHoras: number;
};

export type TaskResponsavelSummary = {
  responsavelId: string | null;
  responsavelNome: string;
  total: number;
  pendentes: number;
  emAndamento: number;
  concluidas: number;
  canceladas: number;
  atrasadas: number;
};

export type AdesaoStatusSummaryItem = {
  status: string;
  total: number;
};

export type AdesaoOrigemSummaryItem = {
  origem: 'site_publico' | 'iniciada_por_vendedor';
  total: number;
};

export type TrendPoint = {
  date: string;
  adesoes: number;
  vidas: number;
};

export type BuiltMetrics = {
  filtrosAplicados: MetricsFilters;
  vendedoresFiltro: Array<{ id: string; nome: string }>;
  adesoes: AdesaoRegistro[];
  tarefas: TarefaRegistro[];
  resumo: {
    totalAdesoes: number;
    totalCnpjs: number;
    totalVidas: number;
    mediaVidasPorAdesao: number;
    naoAtribuidas: number;
    tarefasPendentes: number;
    tempoMedioAssumirHoras: number;
    tempoMedioConcluirHoras: number;
  };
  porPeriodo: {
    dia: { adesoes: number; vidas: number };
    semana: { adesoes: number; vidas: number };
    mes: { adesoes: number; vidas: number };
    ano: { adesoes: number; vidas: number };
  };
  concluidasPeriodo: {
    dia: number;
    semana: number;
    mes: number;
    ano: number;
  };
  porStatus: AdesaoStatusSummaryItem[];
  porOrigem: AdesaoOrigemSummaryItem[];
  vendedores: VendorSummary[];
  tarefasPorResponsavel: TaskResponsavelSummary[];
  trend: TrendPoint[];
};

const APP_TZ = process.env.APP_TZ || 'America/Sao_Paulo';
const FINAL_STATUSES = new Set(['email_enviado', 'aprovado']);

function toWallDate(value: string | Date): Date {
  const date = typeof value === 'string' ? new Date(value) : value;
  return new Date(date.toLocaleString('en-US', { timeZone: APP_TZ }));
}

function startOfDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate(), 0, 0, 0, 0);
}

function startOfWeek(date: Date): Date {
  const copy = new Date(date);
  const day = copy.getDay();
  const diffToMonday = day === 0 ? 6 : day - 1;
  copy.setDate(copy.getDate() - diffToMonday);
  copy.setHours(0, 0, 0, 0);
  return copy;
}

function startOfMonth(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), 1, 0, 0, 0, 0);
}

function startOfYear(date: Date): Date {
  return new Date(date.getFullYear(), 0, 1, 0, 0, 0, 0);
}

function hoursBetween(a: string | Date, b: string | Date): number {
  const d1 = typeof a === 'string' ? new Date(a) : a;
  const d2 = typeof b === 'string' ? new Date(b) : b;
  return Math.max(0, (d2.getTime() - d1.getTime()) / 1000 / 60 / 60);
}

function avg(values: number[]): number {
  if (!values.length) return 0;
  const sum = values.reduce((acc, item) => acc + item, 0);
  return Number((sum / values.length).toFixed(2));
}

function dayKey(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(
    date.getDate()
  ).padStart(2, '0')}`;
}

function prepareTrend(now: Date, days: number): Map<string, TrendPoint> {
  const map = new Map<string, TrendPoint>();
  for (let i = days - 1; i >= 0; i -= 1) {
    const d = new Date(now);
    d.setDate(d.getDate() - i);
    const key = dayKey(d);
    map.set(key, { date: key, adesoes: 0, vidas: 0 });
  }
  return map;
}

function listHistoricoByAdesaoIds(adesaoIds: string[]): Map<string, HistoricoRow[]> {
  const map = new Map<string, HistoricoRow[]>();
  if (!adesaoIds.length) return map;

  const db = getInternalDb();
  const placeholders = adesaoIds.map(() => '?').join(', ');
  const rows = db.prepare(`
    SELECT adesao_id, acao, descricao, created_at
    FROM historico_adesao
    WHERE adesao_id IN (${placeholders})
    ORDER BY created_at ASC
  `).all(...adesaoIds) as HistoricoRow[];

  for (const row of rows) {
    const list = map.get(row.adesao_id) || [];
    list.push(row);
    map.set(row.adesao_id, list);
  }

  return map;
}

function firstAssumeAt(history: HistoricoRow[]): string | null {
  for (const item of history) {
    if (item.acao === 'adesao_assumida') return item.created_at;
    if (item.acao === 'responsavel_alterado') return item.created_at;
  }
  return null;
}

function concludedAt(adesao: AdesaoRegistro, history: HistoricoRow[]): string | null {
  if (!FINAL_STATUSES.has(adesao.status)) return null;

  for (const item of history) {
    if (item.acao !== 'status_alterado') continue;
    const desc = (item.descricao || '').toLowerCase();
    if (desc.includes(' para email_enviado') || desc.includes(' para aprovado')) {
      return item.created_at;
    }
  }

  return adesao.updatedAt || null;
}

function isPendingTask(task: TarefaRegistro): boolean {
  return task.status === 'pendente' || task.status === 'em_andamento';
}

function isAtrasada(task: TarefaRegistro, now: Date): boolean {
  if (!task.prazo) return false;
  if (task.status === 'concluida' || task.status === 'cancelada') return false;
  const prazo = new Date(`${task.prazo}T23:59:59`);
  return Number.isFinite(+prazo) && prazo < now;
}

export function buildMetrics(session: SessionUser, filters: MetricsFilters): BuiltMetrics {
  const adesaoFilters: AdesaoListFilters = {
    dateFrom: filters.dateFrom,
    dateTo: filters.dateTo,
    vendedorId: filters.vendedorId,
    origem: filters.origem,
    status: filters.status,
    cnpj: filters.cnpj,
    razaoSocial: filters.razaoSocial,
    search: filters.search,
    mineOnly: filters.mineOnly,
  };

  if (session.role === 'comercial') {
    adesaoFilters.mineOnly = true;
    adesaoFilters.vendedorId = session.userId;
  }

  const adesoes = listAdesoesForSession(session, adesaoFilters);
  const adesaoIds = adesoes.map((item) => item.id);
  const histories = listHistoricoByAdesaoIds(adesaoIds);

  const tarefasBase = listTarefasForSession(session, {
    mineOnly: session.role === 'comercial' ? true : filters.mineOnly,
  });
  const adesaoSet = new Set(adesaoIds);
  const tarefas = tarefasBase.filter((task) => adesaoSet.has(task.adesaoId));

  const now = toWallDate(new Date());
  const dayStart = startOfDay(now);
  const weekStart = startOfWeek(now);
  const monthStart = startOfMonth(now);
  const yearStart = startOfYear(now);
  const trendMap = prepareTrend(now, 14);

  const porPeriodo = {
    dia: { adesoes: 0, vidas: 0 },
    semana: { adesoes: 0, vidas: 0 },
    mes: { adesoes: 0, vidas: 0 },
    ano: { adesoes: 0, vidas: 0 },
  };
  const concluidasPeriodo = { dia: 0, semana: 0, mes: 0, ano: 0 };

  const statusMap = new Map<string, number>();
  const origemMap = new Map<'site_publico' | 'iniciada_por_vendedor', number>();
  const vendorMap = new Map<string, VendorSummary & { cnpjs: Set<string>; assumeTimes: number[]; concludeTimes: number[] }>();

  const assumeTimesGlobal: number[] = [];
  const concludeTimesGlobal: number[] = [];
  let totalVidas = 0;
  const cnpjsUnicos = new Set<string>();
  let naoAtribuidas = 0;

  for (const adesao of adesoes) {
    const created = toWallDate(adesao.createdAt);
    totalVidas += adesao.quantidadeVidas;
    const cnpjGlobal = onlyDigits(adesao.cnpj);
    if (cnpjGlobal) cnpjsUnicos.add(cnpjGlobal);

    if (created >= dayStart) {
      porPeriodo.dia.adesoes += 1;
      porPeriodo.dia.vidas += adesao.quantidadeVidas;
    }
    if (created >= weekStart) {
      porPeriodo.semana.adesoes += 1;
      porPeriodo.semana.vidas += adesao.quantidadeVidas;
    }
    if (created >= monthStart) {
      porPeriodo.mes.adesoes += 1;
      porPeriodo.mes.vidas += adesao.quantidadeVidas;
    }
    if (created >= yearStart) {
      porPeriodo.ano.adesoes += 1;
      porPeriodo.ano.vidas += adesao.quantidadeVidas;
    }

    const trendKey = dayKey(created);
    const trend = trendMap.get(trendKey);
    if (trend) {
      trend.adesoes += 1;
      trend.vidas += adesao.quantidadeVidas;
    }

    statusMap.set(adesao.status, (statusMap.get(adesao.status) || 0) + 1);
    origemMap.set(adesao.origem, (origemMap.get(adesao.origem) || 0) + 1);

    if (adesao.status === 'nao_atribuida' && !adesao.vendedor) {
      naoAtribuidas += 1;
    }

    const history = histories.get(adesao.id) || [];
    const assumeAt = firstAssumeAt(history);
    const doneAt = concludedAt(adesao, history);

    if (adesao.origem === 'site_publico' && assumeAt) {
      const elapsed = hoursBetween(adesao.createdAt, assumeAt);
      assumeTimesGlobal.push(elapsed);
    }
    if (doneAt) {
      const elapsed = hoursBetween(adesao.createdAt, doneAt);
      concludeTimesGlobal.push(elapsed);
      const doneDate = toWallDate(doneAt);
      if (doneDate >= dayStart) concluidasPeriodo.dia += 1;
      if (doneDate >= weekStart) concluidasPeriodo.semana += 1;
      if (doneDate >= monthStart) concluidasPeriodo.mes += 1;
      if (doneDate >= yearStart) concluidasPeriodo.ano += 1;
    }

    const vendorId = adesao.vendedor?.id || '__nao_atribuido';
    const vendorName = adesao.vendedor?.nome || 'Nao atribuido';
    const vendor =
      vendorMap.get(vendorId) || {
        vendedorId: adesao.vendedor?.id || null,
        vendedorNome: vendorName,
        totalVendas: 0,
        totalCnpjs: 0,
        totalVidas: 0,
        adesoesEmAndamento: 0,
        adesoesConcluidas: 0,
        pendencias: 0,
        tempoMedioAssumirHoras: 0,
        tempoMedioConcluirHoras: 0,
        cnpjs: new Set<string>(),
        assumeTimes: [],
        concludeTimes: [],
      };

    vendor.totalVendas += 1;
    vendor.totalVidas += adesao.quantidadeVidas;
    const cnpjKey = onlyDigits(adesao.cnpj);
    if (cnpjKey) vendor.cnpjs.add(cnpjKey);

    if (FINAL_STATUSES.has(adesao.status)) {
      vendor.adesoesConcluidas += 1;
    } else {
      vendor.adesoesEmAndamento += 1;
      vendor.pendencias += 1;
    }

    if (adesao.origem === 'site_publico' && assumeAt) {
      vendor.assumeTimes.push(hoursBetween(adesao.createdAt, assumeAt));
    }
    if (doneAt) {
      vendor.concludeTimes.push(hoursBetween(adesao.createdAt, doneAt));
    }

    vendorMap.set(vendorId, vendor);
  }

  const tarefasByUser = new Map<string, TaskResponsavelSummary>();
  for (const task of tarefas) {
    const key = task.responsavel?.id || '__sem_responsavel';
    const name = task.responsavel?.nome || 'Sem responsavel';
    const current =
      tarefasByUser.get(key) || {
        responsavelId: task.responsavel?.id || null,
        responsavelNome: name,
        total: 0,
        pendentes: 0,
        emAndamento: 0,
        concluidas: 0,
        canceladas: 0,
        atrasadas: 0,
      };

    current.total += 1;
    if (task.status === 'pendente') current.pendentes += 1;
    if (task.status === 'em_andamento') current.emAndamento += 1;
    if (task.status === 'concluida') current.concluidas += 1;
    if (task.status === 'cancelada') current.canceladas += 1;
    if (isAtrasada(task, now)) current.atrasadas += 1;

    tarefasByUser.set(key, current);
  }

  const vendedores = [...vendorMap.values()]
    .map((item) => ({
      vendedorId: item.vendedorId,
      vendedorNome: item.vendedorNome,
      totalVendas: item.totalVendas,
      totalCnpjs: item.cnpjs.size,
      totalVidas: item.totalVidas,
      adesoesEmAndamento: item.adesoesEmAndamento,
      adesoesConcluidas: item.adesoesConcluidas,
      pendencias: item.pendencias,
      tempoMedioAssumirHoras: avg(item.assumeTimes),
      tempoMedioConcluirHoras: avg(item.concludeTimes),
    }))
    .sort((a, b) => b.totalVendas - a.totalVendas);

  const porStatus = [...statusMap.entries()]
    .map(([status, total]) => ({ status, total }))
    .sort((a, b) => b.total - a.total);

  const porOrigem = [...origemMap.entries()]
    .map(([origem, total]) => ({ origem, total }))
    .sort((a, b) => b.total - a.total);

  const tarefasPorResponsavel = [...tarefasByUser.values()].sort((a, b) => b.total - a.total);

  const vendedoresFiltro = listInternalUsers()
    .filter((user) => user.ativo && (user.perfil === 'comercial' || user.perfil === 'admin'))
    .map((user) => ({ id: user.id, nome: user.nome }));

  return {
    filtrosAplicados: filters,
    vendedoresFiltro,
    adesoes,
    tarefas,
    resumo: {
      totalAdesoes: adesoes.length,
      totalCnpjs: cnpjsUnicos.size,
      totalVidas,
      mediaVidasPorAdesao: adesoes.length ? Number((totalVidas / adesoes.length).toFixed(2)) : 0,
      naoAtribuidas,
      tarefasPendentes: tarefas.filter(isPendingTask).length,
      tempoMedioAssumirHoras: avg(assumeTimesGlobal),
      tempoMedioConcluirHoras: avg(concludeTimesGlobal),
    },
    porPeriodo,
    concluidasPeriodo,
    porStatus,
    porOrigem,
    vendedores,
    tarefasPorResponsavel,
    trend: [...trendMap.values()],
  };
}
