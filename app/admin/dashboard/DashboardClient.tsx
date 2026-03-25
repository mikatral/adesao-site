'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import type { SessionUser } from '@/types/admin';
import {
  getAdesaoOrigemLabel,
  getAdesaoStatusLabel,
  statusChipClass,
} from '@/lib/admin-ui';

type Role = SessionUser['role'];

type DashboardPayload = {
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
  porStatus: Array<{ status: string; total: number }>;
  porOrigem: Array<{ origem: string; total: number }>;
  vendedores: Array<{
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
  }>;
  tarefasPorResponsavel: Array<{
    responsavelId: string | null;
    responsavelNome: string;
    total: number;
    pendentes: number;
    emAndamento: number;
    concluidas: number;
    canceladas: number;
    atrasadas: number;
  }>;
  trend: Array<{ date: string; adesoes: number; vidas: number }>;
  vendedoresFiltro: Array<{ id: string; nome: string }>;
};

type FiltersState = {
  dateFrom: string;
  dateTo: string;
  vendedorId: string;
  mineOnly: boolean;
};

type Props = {
  role: Role;
};

function toInputDate(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(
    date.getDate()
  ).padStart(2, '0')}`;
}

function rangeFor(period: 'dia' | 'semana' | 'mes' | 'ano') {
  const now = new Date();
  const end = toInputDate(now);
  const start = new Date(now);

  if (period === 'dia') {
    return { from: end, to: end };
  }
  if (period === 'semana') {
    const day = start.getDay();
    const diffToMonday = day === 0 ? 6 : day - 1;
    start.setDate(start.getDate() - diffToMonday);
    return { from: toInputDate(start), to: end };
  }
  if (period === 'mes') {
    start.setDate(1);
    return { from: toInputDate(start), to: end };
  }

  start.setMonth(0, 1);
  return { from: toInputDate(start), to: end };
}

export default function DashboardClient({ role }: Props) {
  const [filters, setFilters] = useState<FiltersState>({
    dateFrom: '',
    dateTo: '',
    vendedorId: '',
    mineOnly: role === 'comercial',
  });
  const [data, setData] = useState<DashboardPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const query = useMemo(() => {
    const params = new URLSearchParams();
    if (filters.dateFrom) params.set('dateFrom', filters.dateFrom);
    if (filters.dateTo) params.set('dateTo', filters.dateTo);
    if (filters.vendedorId) params.set('vendedorId', filters.vendedorId);
    params.set('mineOnly', filters.mineOnly ? 'true' : 'false');
    return params.toString();
  }, [filters]);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');

    try {
      const response = await fetch(`/api/admin/stats?${query}`, { cache: 'no-store' });
      if (!response.ok) {
        const body = (await response.json().catch(() => ({}))) as { error?: string };
        throw new Error(body.error || 'Falha ao carregar dashboard.');
      }

      const payload = (await response.json()) as DashboardPayload;
      setData(payload);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'Erro ao carregar dashboard.');
    } finally {
      setLoading(false);
    }
  }, [query]);

  useEffect(() => {
    load();
  }, [load]);

  function applyQuickPeriod(period: 'dia' | 'semana' | 'mes' | 'ano') {
    const range = rangeFor(period);
    setFilters((prev) => ({
      ...prev,
      dateFrom: range.from,
      dateTo: range.to,
    }));
  }

  return (
    <div className="admin-stack">
      <section className="admin-card">
        <h2>Dashboard geral</h2>
        <div className="admin-filters-grid">
          <label>
            Data inicial
            <input
              type="date"
              value={filters.dateFrom}
              onChange={(event) => setFilters((prev) => ({ ...prev, dateFrom: event.target.value }))}
            />
          </label>
          <label>
            Data final
            <input
              type="date"
              value={filters.dateTo}
              onChange={(event) => setFilters((prev) => ({ ...prev, dateTo: event.target.value }))}
            />
          </label>
          <label>
            Vendedor
            <select
              value={filters.vendedorId}
              onChange={(event) => setFilters((prev) => ({ ...prev, vendedorId: event.target.value }))}
              disabled={role === 'comercial'}
            >
              <option value="">Todos</option>
              {data?.vendedoresFiltro?.map((vendedor) => (
                <option key={vendedor.id} value={vendedor.id}>
                  {vendedor.nome}
                </option>
              ))}
            </select>
          </label>
          {role !== 'comercial' ? (
            <label>
              Escopo
              <select
                value={filters.mineOnly ? 'mine' : 'all'}
                onChange={(event) =>
                  setFilters((prev) => ({ ...prev, mineOnly: event.target.value === 'mine' }))
                }
              >
                <option value="all">Todos</option>
                <option value="mine">Somente minhas</option>
              </select>
            </label>
          ) : null}
        </div>

        <div className="admin-actions-row">
          <button type="button" onClick={() => applyQuickPeriod('dia')}>
            Hoje
          </button>
          <button type="button" onClick={() => applyQuickPeriod('semana')} className="secondary">
            Semana
          </button>
          <button type="button" onClick={() => applyQuickPeriod('mes')} className="secondary">
            Mes
          </button>
          <button type="button" onClick={() => applyQuickPeriod('ano')} className="secondary">
            Ano
          </button>
          <button type="button" onClick={load} disabled={loading}>
            {loading ? 'Atualizando...' : 'Atualizar'}
          </button>
        </div>
      </section>

      {error ? <p className="error">{error}</p> : null}
      {!data ? <p className="note">Carregando dados...</p> : null}

      {data ? (
        <>
          <section className="admin-cards-grid">
            <article className="admin-card">
              <h3>Total de adesoes</h3>
              <strong>{data.resumo.totalAdesoes}</strong>
            </article>
            <article className="admin-card">
              <h3>Total de CNPJs</h3>
              <strong>{data.resumo.totalCnpjs}</strong>
            </article>
            <article className="admin-card">
              <h3>Total de vidas</h3>
              <strong>{data.resumo.totalVidas}</strong>
            </article>
            <article className="admin-card">
              <h3>Media vidas/adesao</h3>
              <strong>{data.resumo.mediaVidasPorAdesao}</strong>
            </article>
            <article className="admin-card">
              <h3>Nao atribuidas</h3>
              <strong>{data.resumo.naoAtribuidas}</strong>
            </article>
            <article className="admin-card">
              <h3>Tarefas pendentes</h3>
              <strong>{data.resumo.tarefasPendentes}</strong>
            </article>
            <article className="admin-card">
              <h3>Tempo medio assumir (h)</h3>
              <strong>{data.resumo.tempoMedioAssumirHoras}</strong>
            </article>
            <article className="admin-card">
              <h3>Tempo medio concluir (h)</h3>
              <strong>{data.resumo.tempoMedioConcluirHoras}</strong>
            </article>
            <article className="admin-card">
              <h3>Concluidas no dia</h3>
              <strong>{data.concluidasPeriodo.dia}</strong>
            </article>
            <article className="admin-card">
              <h3>Concluidas na semana</h3>
              <strong>{data.concluidasPeriodo.semana}</strong>
            </article>
            <article className="admin-card">
              <h3>Concluidas no mes</h3>
              <strong>{data.concluidasPeriodo.mes}</strong>
            </article>
            <article className="admin-card">
              <h3>Concluidas no ano</h3>
              <strong>{data.concluidasPeriodo.ano}</strong>
            </article>
          </section>

          <section className="admin-card">
            <h2>Adesoes por status</h2>
            <div className="admin-chip-list">
              {data.porStatus.map((item) => (
                <span key={item.status} className={statusChipClass(item.status)}>
                  {getAdesaoStatusLabel(item.status)}: {item.total}
                </span>
              ))}
            </div>
          </section>

          <section className="admin-card">
            <h2>Origem das adesoes</h2>
            <div className="admin-chip-list">
              {data.porOrigem.map((item) => (
                <span key={item.origem} className={statusChipClass(item.origem)}>
                  {getAdesaoOrigemLabel(item.origem)}: {item.total}
                </span>
              ))}
            </div>
          </section>

          <section className="admin-card">
            <h2>Dashboard por vendedor</h2>
            <div className="admin-table-wrap">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>Vendedor</th>
                    <th>Vendas</th>
                    <th>CNPJs</th>
                    <th>Vidas</th>
                    <th>Em andamento</th>
                    <th>Concluidas</th>
                    <th>Pendencias</th>
                    <th>Tempo assumir (h)</th>
                    <th>Tempo concluir (h)</th>
                  </tr>
                </thead>
                <tbody>
                  {data.vendedores.map((row) => (
                    <tr key={row.vendedorId || row.vendedorNome}>
                      <td>{row.vendedorNome}</td>
                      <td>{row.totalVendas}</td>
                      <td>{row.totalCnpjs}</td>
                      <td>{row.totalVidas}</td>
                      <td>{row.adesoesEmAndamento}</td>
                      <td>{row.adesoesConcluidas}</td>
                      <td>{row.pendencias}</td>
                      <td>{row.tempoMedioAssumirHoras}</td>
                      <td>{row.tempoMedioConcluirHoras}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section className="admin-card">
            <h2>Tarefas pendentes por usuario</h2>
            <div className="admin-table-wrap">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>Responsavel</th>
                    <th>Total</th>
                    <th>Pendentes</th>
                    <th>Em andamento</th>
                    <th>Atrasadas</th>
                    <th>Concluidas</th>
                    <th>Canceladas</th>
                  </tr>
                </thead>
                <tbody>
                  {data.tarefasPorResponsavel.map((row) => (
                    <tr key={row.responsavelId || row.responsavelNome}>
                      <td>{row.responsavelNome}</td>
                      <td>{row.total}</td>
                      <td>{row.pendentes}</td>
                      <td>{row.emAndamento}</td>
                      <td>{row.atrasadas}</td>
                      <td>{row.concluidas}</td>
                      <td>{row.canceladas}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section className="admin-card">
            <h2>Concluidas por periodo</h2>
            <div className="admin-table-wrap">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>Periodo</th>
                    <th>Adesoes</th>
                    <th>Vidas</th>
                    <th>Concluidas</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td>Dia</td>
                    <td>{data.porPeriodo.dia.adesoes}</td>
                    <td>{data.porPeriodo.dia.vidas}</td>
                    <td>{data.concluidasPeriodo.dia}</td>
                  </tr>
                  <tr>
                    <td>Semana</td>
                    <td>{data.porPeriodo.semana.adesoes}</td>
                    <td>{data.porPeriodo.semana.vidas}</td>
                    <td>{data.concluidasPeriodo.semana}</td>
                  </tr>
                  <tr>
                    <td>Mes</td>
                    <td>{data.porPeriodo.mes.adesoes}</td>
                    <td>{data.porPeriodo.mes.vidas}</td>
                    <td>{data.concluidasPeriodo.mes}</td>
                  </tr>
                  <tr>
                    <td>Ano</td>
                    <td>{data.porPeriodo.ano.adesoes}</td>
                    <td>{data.porPeriodo.ano.vidas}</td>
                    <td>{data.concluidasPeriodo.ano}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </section>

          <section className="admin-card">
            <h2>Tendencia dos ultimos 14 dias</h2>
            <div className="admin-table-wrap">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>Data</th>
                    <th>Adesoes</th>
                    <th>Vidas</th>
                  </tr>
                </thead>
                <tbody>
                  {data.trend.map((item) => (
                    <tr key={item.date}>
                      <td>{item.date}</td>
                      <td>{item.adesoes}</td>
                      <td>{item.vidas}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </>
      ) : null}
    </div>
  );
}
