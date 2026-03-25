'use client';

import Link from 'next/link';
import { FormEvent, useCallback, useEffect, useState } from 'react';
import {
  ADESAO_STATUS_OPTIONS,
  getAdesaoOrigemLabel,
  getAdesaoStatusLabel,
  statusChipClass,
} from '@/lib/admin-ui';
import type { SessionUser } from '@/types/admin';

type Role = SessionUser['role'];

type AdesaoItem = {
  id: string;
  protocolo: string;
  origem: string;
  status: string;
  cnpj: string;
  razaoSocial: string;
  quantidadeVidas: number;
  createdAt: string;
  dataEnvioCliente: string | null;
  vendedor: { id: string; nome: string } | null;
  responsavelAtual: { id: string; nome: string } | null;
};

type Payload = {
  adesoes: AdesaoItem[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
};

type FiltersState = {
  status: string;
  cnpj: string;
  razaoSocial: string;
  dateFrom: string;
  dateTo: string;
  mineOnly: boolean;
  pageSize: number;
};

type AdesoesClientProps = {
  role: Role;
};

function buildDefaultFilters(role: Role): FiltersState {
  return {
    status: '',
    cnpj: '',
    razaoSocial: '',
    dateFrom: '',
    dateTo: '',
    mineOnly: role === 'comercial',
    pageSize: 20,
  };
}

export default function AdesoesClient({ role }: AdesoesClientProps) {
  const [items, setItems] = useState<AdesaoItem[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [filters, setFilters] = useState<FiltersState>(buildDefaultFilters(role));

  const loadData = useCallback(async (nextFilters: FiltersState, targetPage = 1) => {
    setLoading(true);
    setError('');

    try {
      const params = new URLSearchParams();
      if (nextFilters.status) params.set('status', nextFilters.status);
      if (nextFilters.cnpj) params.set('cnpj', nextFilters.cnpj);
      if (nextFilters.razaoSocial) params.set('razaoSocial', nextFilters.razaoSocial);
      if (nextFilters.dateFrom) params.set('dateFrom', nextFilters.dateFrom);
      if (nextFilters.dateTo) params.set('dateTo', nextFilters.dateTo);
      params.set('mineOnly', nextFilters.mineOnly ? 'true' : 'false');
      params.set('page', String(targetPage));
      params.set('pageSize', String(nextFilters.pageSize));

      const response = await fetch(`/api/admin/adesoes?${params.toString()}`, { cache: 'no-store' });

      if (!response.ok) {
        const body = (await response.json().catch(() => ({}))) as { error?: string };
        throw new Error(body.error || 'Falha ao carregar adesoes.');
      }

      const payload = (await response.json()) as Payload;
      setItems(payload.adesoes);
      setTotal(payload.total);
      setPage(payload.page);
      setTotalPages(payload.totalPages);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'Erro ao carregar adesoes.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const initial = buildDefaultFilters(role);
    setFilters(initial);
    loadData(initial, 1);
  }, [loadData, role]);

  function handleApplyFilters(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    loadData(filters, 1);
  }

  function clearFilters() {
    const reset = buildDefaultFilters(role);
    setFilters(reset);
    loadData(reset, 1);
  }

  return (
    <div className="admin-stack">
      <section className="admin-card">
        <div className="admin-section-header">
          <div>
            <h2>Minhas adesoes</h2>
            <p className="note">Total encontrado: {total}</p>
          </div>
          <Link href="/admin/adesoes/nova" className="admin-link-btn">
            Nova adesao
          </Link>
        </div>

        <form className="admin-filters-grid" onSubmit={handleApplyFilters}>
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

          {role !== 'comercial' ? (
            <label>
              Escopo
              <select
                value={filters.mineOnly ? 'mine' : 'all'}
                onChange={(event) =>
                  setFilters((prev) => ({ ...prev, mineOnly: event.target.value === 'mine' }))
                }
              >
                <option value="mine">Somente minhas</option>
                <option value="all">Todas</option>
              </select>
            </label>
          ) : null}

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

          <div className="admin-actions-row">
            <button type="submit" disabled={loading}>
              {loading ? 'Consultando...' : 'Aplicar filtros'}
            </button>
            <button type="button" className="secondary" onClick={clearFilters} disabled={loading}>
              Limpar
            </button>
          </div>
        </form>
      </section>

      {error ? <p className="error">{error}</p> : null}

      <section className="admin-card">
        <div className="admin-section-header">
          <h2>Lista de adesoes</h2>
          <div className="admin-actions-row">
            <button
              type="button"
              className="secondary"
              onClick={() => loadData(filters, Math.max(1, page - 1))}
              disabled={loading || page <= 1}
            >
              Anterior
            </button>
            <span className="note">
              Pagina {page} de {totalPages}
            </span>
            <button
              type="button"
              className="secondary"
              onClick={() => loadData(filters, Math.min(totalPages, page + 1))}
              disabled={loading || page >= totalPages}
            >
              Proxima
            </button>
          </div>
        </div>
        {loading ? (
          <p className="note">Carregando adesoes...</p>
        ) : (
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Data</th>
                  <th>Empresa</th>
                  <th>CNPJ</th>
                  <th>Origem</th>
                  <th>Status</th>
                  <th>Vidas</th>
                  <th>Responsavel</th>
                  <th>Acoes</th>
                </tr>
              </thead>
              <tbody>
                {!items.length ? (
                  <tr>
                    <td colSpan={8} className="note">
                      Nenhuma adesao encontrada.
                    </td>
                  </tr>
                ) : null}

                {items.map((item) => (
                  <tr key={item.id}>
                    <td>{new Date(item.createdAt).toLocaleString('pt-BR')}</td>
                    <td>{item.razaoSocial || '-'}</td>
                    <td>{item.cnpj || '-'}</td>
                    <td>{getAdesaoOrigemLabel(item.origem)}</td>
                    <td>
                      <span className={statusChipClass(item.status)}>{getAdesaoStatusLabel(item.status)}</span>
                    </td>
                    <td>{item.quantidadeVidas}</td>
                    <td>{item.responsavelAtual?.nome || item.vendedor?.nome || '-'}</td>
                    <td>
                      <Link href={`/admin/adesoes/${item.id}`} className="admin-link-btn secondary">
                        Ver detalhes
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
