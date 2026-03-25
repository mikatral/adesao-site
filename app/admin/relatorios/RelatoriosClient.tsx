'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ADESAO_ORIGEM_LABEL,
  ADESAO_STATUS_OPTIONS,
  TAREFA_STATUS_OPTIONS,
  getAdesaoOrigemLabel,
  getAdesaoStatusLabel,
  getTarefaStatusLabel,
  statusChipClass,
} from '@/lib/admin-ui';
import type { SessionUser } from '@/types/admin';

type Role = SessionUser['role'];

type TeamUser = {
  id: string;
  nome: string;
};

type AdesaoRow = {
  id: string;
  protocolo: string;
  origem: string;
  status: string;
  cnpj: string;
  razaoSocial: string;
  quantidadeVidas: number;
  vendedor: { id: string; nome: string } | null;
  responsavelAtual: { id: string; nome: string } | null;
  createdAt: string;
};

type TarefaRow = {
  id: string;
  adesaoId: string;
  titulo: string;
  status: string;
  prioridade: string;
  prazo: string | null;
  responsavel: { id: string; nome: string } | null;
  adesao: { protocolo: string; razaoSocial: string; cnpj: string };
  createdAt: string;
};

type ReportsPayload = {
  vendedoresFiltro: TeamUser[];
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
  adesoes: {
    total: number;
    page: number;
    pageSize: number;
    totalPages: number;
    rows: AdesaoRow[];
  };
  tarefas: {
    total: number;
    page: number;
    pageSize: number;
    totalPages: number;
    rows: TarefaRow[];
  };
};

type Filters = {
  dateFrom: string;
  dateTo: string;
  vendedorId: string;
  origem: '' | 'site_publico' | 'iniciada_por_vendedor';
  status: string;
  cnpj: string;
  razaoSocial: string;
  search: string;
  mineOnly: boolean;
  pageSize: number;
  taskPageSize: number;
  taskStatus: string;
  taskResponsavelId: string;
  taskDateFrom: string;
  taskDateTo: string;
  taskSearch: string;
  taskAtrasadasOnly: boolean;
};

type Props = {
  role: Role;
};

function toInputDate(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(
    date.getDate()
  ).padStart(2, '0')}`;
}

function periodRange(period: 'dia' | 'semana' | 'mes' | 'ano') {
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

function defaultFilters(role: Role): Filters {
  return {
    dateFrom: '',
    dateTo: '',
    vendedorId: '',
    origem: '',
    status: '',
    cnpj: '',
    razaoSocial: '',
    search: '',
    mineOnly: role === 'comercial',
    pageSize: 15,
    taskPageSize: 15,
    taskStatus: '',
    taskResponsavelId: '',
    taskDateFrom: '',
    taskDateTo: '',
    taskSearch: '',
    taskAtrasadasOnly: false,
  };
}

export default function RelatoriosClient({ role }: Props) {
  const [filters, setFilters] = useState<Filters>(defaultFilters(role));
  const [adesaoPage, setAdesaoPage] = useState(1);
  const [taskPage, setTaskPage] = useState(1);
  const [data, setData] = useState<ReportsPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const query = useMemo(() => {
    const params = new URLSearchParams();
    if (filters.dateFrom) params.set('dateFrom', filters.dateFrom);
    if (filters.dateTo) params.set('dateTo', filters.dateTo);
    if (filters.vendedorId) params.set('vendedorId', filters.vendedorId);
    if (filters.origem) params.set('origem', filters.origem);
    if (filters.status) params.set('status', filters.status);
    if (filters.cnpj) params.set('cnpj', filters.cnpj);
    if (filters.razaoSocial) params.set('razaoSocial', filters.razaoSocial);
    if (filters.search) params.set('search', filters.search);
    params.set('mineOnly', filters.mineOnly ? 'true' : 'false');
    params.set('page', String(adesaoPage));
    params.set('pageSize', String(filters.pageSize));

    if (filters.taskStatus) params.set('taskStatus', filters.taskStatus);
    if (filters.taskResponsavelId) params.set('taskResponsavelId', filters.taskResponsavelId);
    if (filters.taskDateFrom) params.set('taskDateFrom', filters.taskDateFrom);
    if (filters.taskDateTo) params.set('taskDateTo', filters.taskDateTo);
    if (filters.taskSearch) params.set('taskSearch', filters.taskSearch);
    if (filters.taskAtrasadasOnly) params.set('taskAtrasadasOnly', 'true');
    params.set('taskPage', String(taskPage));
    params.set('taskPageSize', String(filters.taskPageSize));
    return params.toString();
  }, [adesaoPage, filters, taskPage]);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');

    try {
      const response = await fetch(`/api/admin/reports?${query}`, { cache: 'no-store' });
      if (!response.ok) {
        const body = (await response.json().catch(() => ({}))) as { error?: string };
        throw new Error(body.error || 'Falha ao carregar relatorios.');
      }

      const payload = (await response.json()) as ReportsPayload;
      setData(payload);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'Erro ao carregar relatorios.');
    } finally {
      setLoading(false);
    }
  }, [query]);

  useEffect(() => {
    load();
  }, [load]);

  function applyQuickPeriod(period: 'dia' | 'semana' | 'mes' | 'ano') {
    const range = periodRange(period);
    setAdesaoPage(1);
    setTaskPage(1);
    setFilters((prev) => ({
      ...prev,
      dateFrom: range.from,
      dateTo: range.to,
    }));
  }

  return (
    <div className="admin-stack">
      <section className="admin-card">
        <h2>Relatorios gerenciais</h2>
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
              {data?.vendedoresFiltro.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.nome}
                </option>
              ))}
            </select>
          </label>
          <label>
            Origem
            <select
              value={filters.origem}
              onChange={(event) =>
                setFilters((prev) => ({ ...prev, origem: event.target.value as Filters['origem'] }))
              }
            >
              <option value="">Todas</option>
              {Object.entries(ADESAO_ORIGEM_LABEL).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          <label>
            Status
            <select
              value={filters.status}
              onChange={(event) => setFilters((prev) => ({ ...prev, status: event.target.value }))}
            >
              <option value="">Todos</option>
              {ADESAO_STATUS_OPTIONS.map((status) => (
                <option key={status} value={status}>
                  {getAdesaoStatusLabel(status)}
                </option>
              ))}
            </select>
          </label>
          <label>
            CNPJ
            <input
              value={filters.cnpj}
              onChange={(event) => setFilters((prev) => ({ ...prev, cnpj: event.target.value }))}
            />
          </label>
          <label>
            Razao social
            <input
              value={filters.razaoSocial}
              onChange={(event) =>
                setFilters((prev) => ({ ...prev, razaoSocial: event.target.value }))
              }
            />
          </label>
          <label>
            Busca rapida
            <input
              value={filters.search}
              onChange={(event) => setFilters((prev) => ({ ...prev, search: event.target.value }))}
            />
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
          <button type="button" onClick={() => applyQuickPeriod('dia')} className="secondary">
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
          <button
            type="button"
            onClick={() => {
              setAdesaoPage(1);
              setTaskPage(1);
              load();
            }}
            disabled={loading}
          >
            {loading ? 'Gerando...' : 'Gerar relatorios'}
          </button>
          <button
            type="button"
            className="secondary"
            onClick={() => {
              const reset = defaultFilters(role);
              setFilters(reset);
              setAdesaoPage(1);
              setTaskPage(1);
            }}
          >
            Limpar filtros
          </button>
        </div>
      </section>

      <section className="admin-card">
        <h2>Filtros do relatorio de tarefas</h2>
        <div className="admin-filters-grid">
          <label>
            Status da tarefa
            <select
              value={filters.taskStatus}
              onChange={(event) => setFilters((prev) => ({ ...prev, taskStatus: event.target.value }))}
            >
              <option value="">Todos</option>
              {TAREFA_STATUS_OPTIONS.map((status) => (
                <option key={status} value={status}>
                  {getTarefaStatusLabel(status)}
                </option>
              ))}
            </select>
          </label>
          <label>
            Responsavel
            <select
              value={filters.taskResponsavelId}
              onChange={(event) =>
                setFilters((prev) => ({ ...prev, taskResponsavelId: event.target.value }))
              }
            >
              <option value="">Todos</option>
              {(data?.tarefasPorResponsavel || [])
                .filter((item) => item.responsavelId)
                .map((item) => (
                  <option key={item.responsavelId} value={item.responsavelId || ''}>
                    {item.responsavelNome}
                  </option>
                ))}
            </select>
          </label>
          <label>
            Data inicial da tarefa
            <input
              type="date"
              value={filters.taskDateFrom}
              onChange={(event) => setFilters((prev) => ({ ...prev, taskDateFrom: event.target.value }))}
            />
          </label>
          <label>
            Data final da tarefa
            <input
              type="date"
              value={filters.taskDateTo}
              onChange={(event) => setFilters((prev) => ({ ...prev, taskDateTo: event.target.value }))}
            />
          </label>
          <label>
            Busca na tarefa
            <input
              value={filters.taskSearch}
              onChange={(event) => setFilters((prev) => ({ ...prev, taskSearch: event.target.value }))}
              placeholder="titulo, protocolo, empresa, cnpj"
            />
          </label>
          <label>
            Somente atrasadas
            <select
              value={filters.taskAtrasadasOnly ? '1' : '0'}
              onChange={(event) =>
                setFilters((prev) => ({ ...prev, taskAtrasadasOnly: event.target.value === '1' }))
              }
            >
              <option value="0">Nao</option>
              <option value="1">Sim</option>
            </select>
          </label>
        </div>
      </section>

      {error ? <p className="error">{error}</p> : null}
      {!data ? <p className="note">Carregando relatorios...</p> : null}

      {data ? (
        <>
          <section className="admin-cards-grid">
            <article className="admin-card">
              <h3>Total adesoes</h3>
              <strong>{data.resumo.totalAdesoes}</strong>
            </article>
            <article className="admin-card">
              <h3>Total CNPJs</h3>
              <strong>{data.resumo.totalCnpjs}</strong>
            </article>
            <article className="admin-card">
              <h3>Total vidas</h3>
              <strong>{data.resumo.totalVidas}</strong>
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
            <h2>Relatorio por vendedor</h2>
            <div className="admin-table-wrap">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>Vendedor</th>
                    <th>Vendas</th>
                    <th>CNPJs</th>
                    <th>Vidas</th>
                    <th>Andamento</th>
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
            <h2>Adesoes por status e origem</h2>
            <div className="admin-chip-list">
              {data.porStatus.map((item) => (
                <span key={item.status} className={statusChipClass(item.status)}>
                  {getAdesaoStatusLabel(item.status)}: {item.total}
                </span>
              ))}
              {data.porOrigem.map((item) => (
                <span key={item.origem} className={statusChipClass(item.origem)}>
                  {getAdesaoOrigemLabel(item.origem)}: {item.total}
                </span>
              ))}
            </div>
          </section>

          <section className="admin-card">
            <h2>Produtividade por periodo</h2>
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
            <h2>Relatorio de tarefas</h2>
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
            <div className="admin-section-header">
              <h2>Relatorio de adesoes (listagem)</h2>
              <div className="admin-actions-row">
                <button
                  type="button"
                  className="secondary"
                  onClick={() => setAdesaoPage((prev) => Math.max(1, prev - 1))}
                  disabled={adesaoPage <= 1 || loading}
                >
                  Anterior
                </button>
                <span className="note">
                  Pagina {data.adesoes.page} de {data.adesoes.totalPages}
                </span>
                <button
                  type="button"
                  className="secondary"
                  onClick={() => setAdesaoPage((prev) => Math.min(data.adesoes.totalPages, prev + 1))}
                  disabled={adesaoPage >= data.adesoes.totalPages || loading}
                >
                  Proxima
                </button>
              </div>
            </div>
            <div className="admin-table-wrap">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>Data</th>
                    <th>Protocolo</th>
                    <th>Empresa</th>
                    <th>CNPJ</th>
                    <th>Origem</th>
                    <th>Status</th>
                    <th>Vidas</th>
                    <th>Vendedor</th>
                  </tr>
                </thead>
                <tbody>
                  {!data.adesoes.rows.length ? (
                    <tr>
                      <td colSpan={8} className="note">
                        Nenhuma adesao encontrada para os filtros informados.
                      </td>
                    </tr>
                  ) : null}
                  {data.adesoes.rows.map((row) => (
                    <tr key={row.id}>
                      <td>{new Date(row.createdAt).toLocaleString('pt-BR')}</td>
                      <td>{row.protocolo}</td>
                      <td>{row.razaoSocial || '-'}</td>
                      <td>{row.cnpj || '-'}</td>
                      <td>{getAdesaoOrigemLabel(row.origem)}</td>
                      <td>
                        <span className={statusChipClass(row.status)}>{getAdesaoStatusLabel(row.status)}</span>
                      </td>
                      <td>{row.quantidadeVidas}</td>
                      <td>{row.vendedor?.nome || '-'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section className="admin-card">
            <div className="admin-section-header">
              <h2>Listagem de tarefas</h2>
              <div className="admin-actions-row">
                <button
                  type="button"
                  className="secondary"
                  onClick={() => setTaskPage((prev) => Math.max(1, prev - 1))}
                  disabled={taskPage <= 1 || loading}
                >
                  Anterior
                </button>
                <span className="note">
                  Pagina {data.tarefas.page} de {data.tarefas.totalPages}
                </span>
                <button
                  type="button"
                  className="secondary"
                  onClick={() => setTaskPage((prev) => Math.min(data.tarefas.totalPages, prev + 1))}
                  disabled={taskPage >= data.tarefas.totalPages || loading}
                >
                  Proxima
                </button>
              </div>
            </div>
            <div className="admin-table-wrap">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>Data</th>
                    <th>Protocolo</th>
                    <th>Empresa</th>
                    <th>Titulo</th>
                    <th>Status</th>
                    <th>Prioridade</th>
                    <th>Responsavel</th>
                    <th>Prazo</th>
                  </tr>
                </thead>
                <tbody>
                  {!data.tarefas.rows.length ? (
                    <tr>
                      <td colSpan={8} className="note">
                        Nenhuma tarefa encontrada para os filtros informados.
                      </td>
                    </tr>
                  ) : null}
                  {data.tarefas.rows.map((row) => (
                    <tr key={row.id}>
                      <td>{new Date(row.createdAt).toLocaleString('pt-BR')}</td>
                      <td>{row.adesao.protocolo}</td>
                      <td>{row.adesao.razaoSocial || '-'}</td>
                      <td>{row.titulo}</td>
                      <td>
                        <span className={statusChipClass(row.status)}>{getTarefaStatusLabel(row.status)}</span>
                      </td>
                      <td>
                        <span className={statusChipClass(row.prioridade)}>{row.prioridade}</span>
                      </td>
                      <td>{row.responsavel?.nome || '-'}</td>
                      <td>{row.prazo ? new Date(row.prazo).toLocaleDateString('pt-BR') : '-'}</td>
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
