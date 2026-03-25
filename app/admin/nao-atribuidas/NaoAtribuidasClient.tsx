'use client';

import Link from 'next/link';
import { FormEvent, useCallback, useEffect, useState } from 'react';
import { getAdesaoStatusLabel, statusChipClass } from '@/lib/admin-ui';
import type { SessionUser } from '@/types/admin';

type Role = SessionUser['role'];

type AdesaoItem = {
  id: string;
  protocolo: string;
  status: string;
  origem: string;
  cnpj: string;
  razaoSocial: string;
  quantidadeVidas: number;
  createdAt: string;
};

type QueuePayload = {
  adesoes: AdesaoItem[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
};

type Filters = {
  search: string;
  cnpj: string;
  razaoSocial: string;
  dateFrom: string;
  dateTo: string;
  pageSize: number;
};

type NaoAtribuidasClientProps = {
  role: Role;
};

function defaultFilters(): Filters {
  return {
    search: '',
    cnpj: '',
    razaoSocial: '',
    dateFrom: '',
    dateTo: '',
    pageSize: 20,
  };
}

export default function NaoAtribuidasClient({ role }: NaoAtribuidasClientProps) {
  const [items, setItems] = useState<AdesaoItem[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [filters, setFilters] = useState<Filters>(defaultFilters());
  const [actingId, setActingId] = useState('');

  const loadQueue = useCallback(async (nextFilters: Filters, targetPage = 1) => {
    setLoading(true);
    setError('');

    try {
      const params = new URLSearchParams();
      if (nextFilters.search) params.set('search', nextFilters.search);
      if (nextFilters.cnpj) params.set('cnpj', nextFilters.cnpj);
      if (nextFilters.razaoSocial) params.set('razaoSocial', nextFilters.razaoSocial);
      if (nextFilters.dateFrom) params.set('dateFrom', nextFilters.dateFrom);
      if (nextFilters.dateTo) params.set('dateTo', nextFilters.dateTo);
      params.set('page', String(targetPage));
      params.set('pageSize', String(nextFilters.pageSize));

      const response = await fetch(`/api/admin/adesoes/nao-atribuidas?${params.toString()}`, {
        cache: 'no-store',
      });

      if (!response.ok) {
        const body = (await response.json().catch(() => ({}))) as { error?: string };
        throw new Error(body.error || 'Falha ao carregar fila.');
      }

      const payload = (await response.json()) as QueuePayload;
      setItems(payload.adesoes);
      setTotal(payload.total);
      setPage(payload.page);
      setTotalPages(payload.totalPages);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'Erro ao carregar fila.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const initial = defaultFilters();
    setFilters(initial);
    loadQueue(initial, 1);
  }, [loadQueue]);

  async function assumirVenda(adesaoId: string) {
    setActingId(adesaoId);
    setError('');
    setSuccess('');

    try {
      const response = await fetch(`/api/admin/adesoes/${adesaoId}/assumir`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ force: role === 'admin' ? false : undefined }),
      });

      if (!response.ok) {
        const body = (await response.json().catch(() => ({}))) as {
          error?: string;
          current?: { vendedor?: string; responsavel?: string; status?: string };
        };

        if (response.status === 409) {
          throw new Error(
            `${body.error || 'Adesao ja assumida.'} Responsavel atual: ${body.current?.responsavel || '-'}`
          );
        }

        throw new Error(body.error || 'Falha ao assumir venda.');
      }

      setSuccess('Venda assumida com sucesso.');
      await loadQueue(filters, page);
    } catch (assumeError) {
      setError(assumeError instanceof Error ? assumeError.message : 'Erro ao assumir venda.');
    } finally {
      setActingId('');
    }
  }

  function applyFilters(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    loadQueue(filters, 1);
  }

  function clearFilters() {
    const reset = defaultFilters();
    setFilters(reset);
    loadQueue(reset, 1);
  }

  return (
    <div className="admin-stack">
      <section className="admin-card">
        <h2>Fila TO DO - nao atribuidas</h2>
        <p className="note">
          Adesoes do site publico sem vendedor definido. Total atual: <strong>{total}</strong>
        </p>

        <form className="admin-filters-grid" onSubmit={applyFilters}>
          <label>
            Busca rapida
            <input
              value={filters.search}
              onChange={(event) => setFilters((prev) => ({ ...prev, search: event.target.value }))}
              placeholder="protocolo, empresa, cnpj"
            />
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
      {success ? <p className="note">{success}</p> : null}

      <section className="admin-card">
        <div className="admin-section-header">
          <h2>Nao atribuidas</h2>
          <div className="admin-actions-row">
            <button
              className="secondary"
              type="button"
              onClick={() => loadQueue(filters, Math.max(1, page - 1))}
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
              onClick={() => loadQueue(filters, Math.min(totalPages, page + 1))}
              disabled={loading || page >= totalPages}
            >
              Proxima
            </button>
          </div>
        </div>
        {loading ? (
          <p className="note">Carregando fila...</p>
        ) : (
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Data</th>
                  <th>Protocolo</th>
                  <th>Empresa</th>
                  <th>CNPJ</th>
                  <th>Vidas</th>
                  <th>Status</th>
                  <th>Acoes</th>
                </tr>
              </thead>
              <tbody>
                {!items.length ? (
                  <tr>
                    <td colSpan={7} className="note">
                      Nenhuma adesao nao atribuida no momento.
                    </td>
                  </tr>
                ) : null}

                {items.map((item) => (
                  <tr key={item.id}>
                    <td>{new Date(item.createdAt).toLocaleString('pt-BR')}</td>
                    <td>{item.protocolo}</td>
                    <td>{item.razaoSocial || '-'}</td>
                    <td>{item.cnpj || '-'}</td>
                    <td>{item.quantidadeVidas}</td>
                    <td>
                      <span className={statusChipClass(item.status)}>{getAdesaoStatusLabel(item.status)}</span>
                    </td>
                    <td>
                      <div className="admin-actions-row">
                        <button
                          type="button"
                          onClick={() => assumirVenda(item.id)}
                          disabled={actingId === item.id}
                        >
                          {actingId === item.id ? 'Assumindo...' : 'Assumir venda'}
                        </button>
                        <Link href={`/admin/adesoes/${item.id}`} className="admin-link-btn secondary">
                          Ver detalhes
                        </Link>
                      </div>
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
