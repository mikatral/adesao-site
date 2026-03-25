'use client';

import Link from 'next/link';
import { FormEvent, useCallback, useEffect, useState } from 'react';
import {
  ADESAO_ORIGEM_LABEL,
  ADESAO_STATUS_OPTIONS,
  getAdesaoOrigemLabel,
  getAdesaoStatusLabel,
  statusChipClass,
} from '@/lib/admin-ui';
import type { SessionUser } from '@/types/admin';

type Role = SessionUser['role'];

type TeamUser = {
  id: string;
  nome: string;
  perfil: string;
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
  dataEnvioCliente: string | null;
};

type Payload = {
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
  adesoes: AdesaoRow[];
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
};

type Props = {
  role: Role;
};

function buildDefaultFilters(role: Role): Filters {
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
    pageSize: 20,
  };
}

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

export default function ConsultasClient({ role }: Props) {
  const [filters, setFilters] = useState<Filters>(buildDefaultFilters(role));
  const [rows, setRows] = useState<AdesaoRow[]>([]);
  const [team, setTeam] = useState<TeamUser[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [actingId, setActingId] = useState('');

  const loadTeam = useCallback(async () => {
    try {
      const response = await fetch('/api/admin/team', { cache: 'no-store' });
      if (!response.ok) return;
      const payload = (await response.json()) as { users?: TeamUser[] };
      setTeam(payload.users || []);
    } catch {
      setTeam([]);
    }
  }, []);

  const load = useCallback(
    async (targetPage: number, nextFilters: Filters) => {
      setLoading(true);
      setError('');

      try {
        const params = new URLSearchParams();
        if (nextFilters.dateFrom) params.set('dateFrom', nextFilters.dateFrom);
        if (nextFilters.dateTo) params.set('dateTo', nextFilters.dateTo);
        if (nextFilters.vendedorId) params.set('vendedorId', nextFilters.vendedorId);
        if (nextFilters.origem) params.set('origem', nextFilters.origem);
        if (nextFilters.status) params.set('status', nextFilters.status);
        if (nextFilters.cnpj) params.set('cnpj', nextFilters.cnpj);
        if (nextFilters.razaoSocial) params.set('razaoSocial', nextFilters.razaoSocial);
        if (nextFilters.search) params.set('search', nextFilters.search);
        params.set('mineOnly', nextFilters.mineOnly ? 'true' : 'false');
        params.set('page', String(targetPage));
        params.set('pageSize', String(nextFilters.pageSize));

        const response = await fetch(`/api/admin/adesoes?${params.toString()}`, {
          cache: 'no-store',
        });
        if (!response.ok) {
          const body = (await response.json().catch(() => ({}))) as { error?: string };
          throw new Error(body.error || 'Falha ao consultar adesoes.');
        }

        const payload = (await response.json()) as Payload;
        setRows(payload.adesoes);
        setTotal(payload.total);
        setPage(payload.page);
        setTotalPages(payload.totalPages);
      } catch (loadError) {
        setError(loadError instanceof Error ? loadError.message : 'Erro ao consultar adesoes.');
      } finally {
        setLoading(false);
      }
    },
    []
  );

  useEffect(() => {
    loadTeam();
    load(1, buildDefaultFilters(role));
  }, [load, loadTeam, role]);

  async function assumirVenda(adesaoId: string) {
    setActingId(adesaoId);
    setError('');
    setSuccess('');

    try {
      const response = await fetch(`/api/admin/adesoes/${adesaoId}/assumir`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
      });

      if (!response.ok) {
        const body = (await response.json().catch(() => ({}))) as {
          error?: string;
          current?: { responsavel?: string };
        };
        if (response.status === 409) {
          throw new Error(
            `${body.error || 'Adesao ja assumida.'} Responsavel atual: ${body.current?.responsavel || '-'}`
          );
        }
        throw new Error(body.error || 'Falha ao assumir venda.');
      }

      setSuccess('Venda assumida com sucesso.');
      await load(page, filters);
    } catch (assumeError) {
      setError(assumeError instanceof Error ? assumeError.message : 'Erro ao assumir venda.');
    } finally {
      setActingId('');
    }
  }

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    load(1, filters);
  }

  function clearFilters() {
    const reset = buildDefaultFilters(role);
    setFilters(reset);
    load(1, reset);
  }

  function quickPeriod(period: 'dia' | 'semana' | 'mes' | 'ano') {
    const range = periodRange(period);
    const next = { ...filters, dateFrom: range.from, dateTo: range.to };
    setFilters(next);
    load(1, next);
  }

  return (
    <div className="admin-stack">
      <section className="admin-card">
        <h2>Relatorio de adesoes</h2>
        <p className="note">
          Filtros avancados por periodo, vendedor, origem, status, CNPJ e razao social.
        </p>

        <form className="admin-filters-grid" onSubmit={onSubmit}>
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
              {team
                .filter((user) => user.perfil === 'comercial' || user.perfil === 'admin')
                .map((user) => (
                  <option key={user.id} value={user.id}>
                    {user.nome}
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
              placeholder="00.000.000/0000-00"
            />
          </label>
          <label>
            Razao social
            <input
              value={filters.razaoSocial}
              onChange={(event) =>
                setFilters((prev) => ({ ...prev, razaoSocial: event.target.value }))
              }
              placeholder="Empresa"
            />
          </label>
          <label>
            Busca rapida
            <input
              value={filters.search}
              onChange={(event) => setFilters((prev) => ({ ...prev, search: event.target.value }))}
              placeholder="protocolo, cnpj, empresa, email"
            />
          </label>
          <label>
            Itens por pagina
            <select
              value={filters.pageSize}
              onChange={(event) =>
                setFilters((prev) => ({ ...prev, pageSize: Number(event.target.value) || 20 }))
              }
            >
              <option value={10}>10</option>
              <option value={20}>20</option>
              <option value={50}>50</option>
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

          <div className="admin-actions-row">
            <button type="button" className="secondary" onClick={() => quickPeriod('dia')} disabled={loading}>
              Hoje
            </button>
            <button type="button" className="secondary" onClick={() => quickPeriod('semana')} disabled={loading}>
              Semana
            </button>
            <button type="button" className="secondary" onClick={() => quickPeriod('mes')} disabled={loading}>
              Mes
            </button>
            <button type="button" className="secondary" onClick={() => quickPeriod('ano')} disabled={loading}>
              Ano
            </button>
            <button type="submit" disabled={loading}>
              {loading ? 'Buscando...' : 'Buscar'}
            </button>
            <button type="button" className="secondary" onClick={clearFilters} disabled={loading}>
              Limpar
            </button>
          </div>
        </form>
      </section>

      {error ? <p className="error">{error}</p> : null}
      {success ? <p className="note">{success}</p> : null}

      <section className="admin-card">
        <div className="admin-section-header">
          <h2>Adesoes encontradas ({total})</h2>
          <div className="admin-actions-row">
            <button
              className="secondary"
              type="button"
              onClick={() => load(Math.max(1, page - 1), filters)}
              disabled={loading || page <= 1}
            >
              Anterior
            </button>
            <span className="note">
              Pagina {page} de {totalPages}
            </span>
            <button
              className="secondary"
              type="button"
              onClick={() => load(Math.min(totalPages, page + 1), filters)}
              disabled={loading || page >= totalPages}
            >
              Proxima
            </button>
          </div>
        </div>

        {loading ? (
          <p className="note">Carregando...</p>
        ) : (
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
                  <th>Acoes</th>
                </tr>
              </thead>
              <tbody>
                {!rows.length ? (
                  <tr>
                    <td colSpan={9} className="note">
                      Nenhum registro encontrado.
                    </td>
                  </tr>
                ) : null}
                {rows.map((row) => {
                  const canAssume =
                    (role === 'admin' || role === 'comercial') &&
                    row.status === 'nao_atribuida' &&
                    !row.vendedor &&
                    !row.responsavelAtual;

                  return (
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
                      <td>
                        <div className="admin-actions-row">
                          {canAssume ? (
                            <button
                              type="button"
                              onClick={() => assumirVenda(row.id)}
                              disabled={actingId === row.id}
                            >
                              {actingId === row.id ? 'Assumindo...' : 'Assumir'}
                            </button>
                          ) : null}
                          <Link href={`/admin/adesoes/${row.id}`} className="admin-link-btn secondary">
                            Detalhes
                          </Link>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
