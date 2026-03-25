'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';

type LogItem = {
  id: string;
  at: string;
  action: string;
  actor: string;
  role: string;
  note: string;
  adesaoId: string;
  protocolo: string;
  empresa: string;
  cnpj: string;
  statusAtual: string;
};

type Payload = {
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
  logs: LogItem[];
};

type Filters = {
  search: string;
  actor: string;
  action: string;
  dateFrom: string;
  dateTo: string;
  pageSize: number;
};

const ACTION_OPTIONS = [
  'pre_registro_criado',
  'adesao_recebida_site_publico',
  'cliente_concluiu_preenchimento',
  'adesao_assumida',
  'responsavel_alterado',
  'status_alterado',
  'tarefa_criada',
  'tarefa_atribuida',
  'tarefa_concluida',
  'visualizado',
];

function statusClass(status: string): string {
  return `status-chip status-${status.replace(/[^a-z0-9_]+/gi, '-').toLowerCase()}`;
}

export default function LogsClient() {
  const [filters, setFilters] = useState<Filters>({
    search: '',
    actor: '',
    action: '',
    dateFrom: '',
    dateTo: '',
    pageSize: 30,
  });
  const [rows, setRows] = useState<LogItem[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const query = useMemo(() => {
    const params = new URLSearchParams();
    if (filters.search.trim()) params.set('search', filters.search.trim());
    if (filters.actor.trim()) params.set('actor', filters.actor.trim());
    if (filters.action.trim()) params.set('action', filters.action.trim());
    if (filters.dateFrom) params.set('dateFrom', filters.dateFrom);
    if (filters.dateTo) params.set('dateTo', filters.dateTo);
    params.set('page', String(page));
    params.set('pageSize', String(filters.pageSize));
    return params.toString();
  }, [filters, page]);

  const loadLogs = useCallback(async () => {
    setLoading(true);
    setError('');

    try {
      const response = await fetch(`/api/admin/logs?${query}`, { cache: 'no-store' });
      if (!response.ok) {
        const body = (await response.json().catch(() => ({}))) as { error?: string };
        throw new Error(body.error || 'Falha ao carregar logs.');
      }

      const payload = (await response.json()) as Payload;
      setRows(payload.logs);
      setTotal(payload.total);
      setPage(payload.page);
      setTotalPages(payload.totalPages);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'Erro ao carregar logs.');
    } finally {
      setLoading(false);
    }
  }, [query]);

  useEffect(() => {
    loadLogs();
  }, [loadLogs]);

  return (
    <div className="admin-stack">
      <section className="admin-card">
        <h2>Logs e auditoria</h2>
        <p className="note">Rastreabilidade completa das adesoes e tarefas.</p>

        <div className="admin-filters-grid">
          <label>
            Busca rapida
            <input
              value={filters.search}
              onChange={(event) => setFilters((prev) => ({ ...prev, search: event.target.value }))}
              placeholder="empresa, cnpj, protocolo, observacao"
            />
          </label>
          <label>
            Usuario
            <input
              value={filters.actor}
              onChange={(event) => setFilters((prev) => ({ ...prev, actor: event.target.value }))}
            />
          </label>
          <label>
            Acao
            <select
              value={filters.action}
              onChange={(event) => setFilters((prev) => ({ ...prev, action: event.target.value }))}
            >
              <option value="">Todas</option>
              {ACTION_OPTIONS.map((action) => (
                <option key={action} value={action}>
                  {action}
                </option>
              ))}
            </select>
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
                setFilters((prev) => ({ ...prev, pageSize: Number(event.target.value) || 30 }))
              }
            >
              <option value={20}>20</option>
              <option value={30}>30</option>
              <option value={50}>50</option>
            </select>
          </label>
        </div>

        <div className="admin-actions-row">
          <button type="button" onClick={loadLogs} disabled={loading}>
            {loading ? 'Atualizando...' : 'Atualizar'}
          </button>
        </div>
      </section>

      {error ? <p className="error">{error}</p> : null}

      <section className="admin-card">
        <div className="admin-section-header">
          <h2>Eventos ({total})</h2>
          <div className="admin-actions-row">
            <button
              className="secondary"
              type="button"
              onClick={() => setPage((prev) => Math.max(1, prev - 1))}
              disabled={page <= 1 || loading}
            >
              Anterior
            </button>
            <span className="note">
              Pagina {page} de {totalPages}
            </span>
            <button
              className="secondary"
              type="button"
              onClick={() => setPage((prev) => Math.min(totalPages, prev + 1))}
              disabled={page >= totalPages || loading}
            >
              Proxima
            </button>
          </div>
        </div>

        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead>
              <tr>
                <th>Data/hora</th>
                <th>Protocolo</th>
                <th>Empresa</th>
                <th>CNPJ</th>
                <th>Acao</th>
                <th>Usuario</th>
                <th>Perfil</th>
                <th>Status atual</th>
                <th>Descricao</th>
              </tr>
            </thead>
            <tbody>
              {!rows.length ? (
                <tr>
                  <td colSpan={9} className="note">
                    Nenhum log encontrado.
                  </td>
                </tr>
              ) : null}
              {rows.map((row) => (
                <tr key={row.id}>
                  <td>{new Date(row.at).toLocaleString('pt-BR')}</td>
                  <td>{row.protocolo}</td>
                  <td>{row.empresa || '-'}</td>
                  <td>{row.cnpj || '-'}</td>
                  <td>{row.action}</td>
                  <td>{row.actor}</td>
                  <td>{row.role}</td>
                  <td>
                    <span className={statusClass(row.statusAtual)}>{row.statusAtual}</span>
                  </td>
                  <td>{row.note || '-'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
