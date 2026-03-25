'use client';

import { FormEvent, useCallback, useEffect, useMemo, useState } from 'react';
import type { SessionUser } from '@/types/admin';

type Role = SessionUser['role'];
type TarefaStatus = 'pendente' | 'em_andamento' | 'concluida' | 'cancelada';
type TarefaPrioridade = 'baixa' | 'media' | 'alta' | 'urgente';

type TeamUser = {
  id: string;
  nome: string;
  perfil: string;
};

type TarefaItem = {
  id: string;
  adesaoId: string;
  titulo: string;
  descricao: string;
  status: TarefaStatus;
  prioridade: TarefaPrioridade;
  prazo: string | null;
  responsavel: { id: string; nome: string } | null;
  adesao: {
    id: string;
    protocolo: string;
    cnpj: string;
    razaoSocial: string;
    status: string;
  };
  createdAt: string;
  updatedAt: string;
};

type Filters = {
  adesaoId: string;
  status: '' | TarefaStatus;
  prioridade: '' | TarefaPrioridade;
  responsavelId: string;
  search: string;
  mineOnly: boolean;
};

type CreateForm = {
  adesaoId: string;
  titulo: string;
  descricao: string;
  prioridade: TarefaPrioridade;
  responsavelId: string;
  prazo: string;
};

type EditForm = {
  id: string;
  titulo: string;
  descricao: string;
  status: TarefaStatus;
  prioridade: TarefaPrioridade;
  responsavelId: string;
  prazo: string;
};

type Props = {
  role: Role;
  title: string;
  defaultMineOnly: boolean;
  fixedMineOnly?: boolean;
};

function emptyCreate(): CreateForm {
  return {
    adesaoId: '',
    titulo: '',
    descricao: '',
    prioridade: 'media',
    responsavelId: '',
    prazo: '',
  };
}

function defaultFilters(defaultMineOnly: boolean): Filters {
  return {
    adesaoId: '',
    status: '',
    prioridade: '',
    responsavelId: '',
    search: '',
    mineOnly: defaultMineOnly,
  };
}

function statusClass(status: string): string {
  return `status-chip status-${status.replace(/[^a-z0-9_]+/gi, '-').toLowerCase()}`;
}

export default function TarefasModuloClient({
  role,
  title,
  defaultMineOnly,
  fixedMineOnly = false,
}: Props) {
  const [tarefas, setTarefas] = useState<TarefaItem[]>([]);
  const [team, setTeam] = useState<TeamUser[]>([]);
  const [filters, setFilters] = useState<Filters>(defaultFilters(defaultMineOnly));
  const [createForm, setCreateForm] = useState<CreateForm>(emptyCreate());
  const [editing, setEditing] = useState<EditForm | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [currentUserId, setCurrentUserId] = useState('');

  const canWrite = role !== 'leitura';
  const canAssignAnyone = role === 'admin' || role === 'operacional';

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

  const loadMe = useCallback(async () => {
    try {
      const response = await fetch('/api/admin/me', { cache: 'no-store' });
      if (!response.ok) return;
      const payload = (await response.json()) as { user?: { id?: string } };
      if (payload.user?.id) setCurrentUserId(payload.user.id);
    } catch {
      setCurrentUserId('');
    }
  }, []);

  const loadTasks = useCallback(async (nextFilters: Filters) => {
    setLoading(true);
    setError('');

    try {
      const params = new URLSearchParams();
      if (nextFilters.adesaoId) params.set('adesaoId', nextFilters.adesaoId);
      if (nextFilters.status) params.set('status', nextFilters.status);
      if (nextFilters.prioridade) params.set('prioridade', nextFilters.prioridade);
      if (nextFilters.responsavelId) params.set('responsavelId', nextFilters.responsavelId);
      if (nextFilters.search) params.set('search', nextFilters.search);
      params.set('mineOnly', nextFilters.mineOnly ? 'true' : 'false');

      const response = await fetch(`/api/admin/tarefas?${params.toString()}`, { cache: 'no-store' });
      if (!response.ok) {
        const body = (await response.json().catch(() => ({}))) as { error?: string };
        throw new Error(body.error || 'Falha ao carregar tarefas.');
      }

      const payload = (await response.json()) as { tarefas: TarefaItem[] };
      setTarefas(payload.tarefas || []);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'Erro ao carregar tarefas.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const initial = defaultFilters(defaultMineOnly);
    if (typeof window !== 'undefined') {
      const queryAdesaoId = new URLSearchParams(window.location.search).get('adesaoId');
      if (queryAdesaoId) initial.adesaoId = queryAdesaoId;
    }

    setFilters(initial);
    loadMe();
    loadTeam();
    loadTasks(initial);
  }, [defaultMineOnly, loadMe, loadTasks, loadTeam]);

  const totalPendentes = useMemo(
    () => tarefas.filter((item) => item.status === 'pendente' || item.status === 'em_andamento').length,
    [tarefas]
  );

  function applyFilters(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    loadTasks(filters);
  }

  function clearFilters() {
    const reset = defaultFilters(defaultMineOnly);
    setFilters(reset);
    loadTasks(reset);
  }

  async function createTask(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canWrite) return;

    setSaving(true);
    setError('');
    setSuccess('');

    try {
      const response = await fetch('/api/admin/tarefas', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          adesaoId: createForm.adesaoId,
          titulo: createForm.titulo,
          descricao: createForm.descricao,
          prioridade: createForm.prioridade,
          responsavelId: createForm.responsavelId || null,
          prazo: createForm.prazo || null,
        }),
      });

      if (!response.ok) {
        const body = (await response.json().catch(() => ({}))) as { error?: string };
        throw new Error(body.error || 'Falha ao criar tarefa.');
      }

      setCreateForm(emptyCreate());
      setSuccess('Tarefa criada com sucesso.');
      await loadTasks(filters);
    } catch (createError) {
      setError(createError instanceof Error ? createError.message : 'Erro ao criar tarefa.');
    } finally {
      setSaving(false);
    }
  }

  function openEdit(task: TarefaItem) {
    setEditing({
      id: task.id,
      titulo: task.titulo,
      descricao: task.descricao || '',
      status: task.status,
      prioridade: task.prioridade,
      responsavelId: task.responsavel?.id || '',
      prazo: task.prazo || '',
    });
  }

  async function saveEdit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editing) return;

    setSaving(true);
    setError('');
    setSuccess('');

    try {
      const response = await fetch(`/api/admin/tarefas/${editing.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          titulo: editing.titulo,
          descricao: editing.descricao,
          status: editing.status,
          prioridade: editing.prioridade,
          responsavelId: editing.responsavelId || null,
          prazo: editing.prazo || null,
        }),
      });

      if (!response.ok) {
        const body = (await response.json().catch(() => ({}))) as { error?: string };
        throw new Error(body.error || 'Falha ao atualizar tarefa.');
      }

      setSuccess('Tarefa atualizada com sucesso.');
      setEditing(null);
      await loadTasks(filters);
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : 'Erro ao atualizar tarefa.');
    } finally {
      setSaving(false);
    }
  }

  async function concluir(taskId: string) {
    setSaving(true);
    setError('');
    setSuccess('');

    try {
      const response = await fetch(`/api/admin/tarefas/${taskId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: 'concluida' }),
      });
      if (!response.ok) {
        const body = (await response.json().catch(() => ({}))) as { error?: string };
        throw new Error(body.error || 'Falha ao concluir tarefa.');
      }

      setSuccess('Tarefa concluida.');
      await loadTasks(filters);
    } catch (doneError) {
      setError(doneError instanceof Error ? doneError.message : 'Erro ao concluir tarefa.');
    } finally {
      setSaving(false);
    }
  }

  async function atribuirParaMim(taskId: string) {
    if (!canWrite) return;
    if (!currentUserId) {
      setError('Nao foi possivel identificar o usuario atual.');
      return;
    }
    setSaving(true);
    setError('');
    setSuccess('');

    try {
      const response = await fetch(`/api/admin/tarefas/${taskId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ responsavelId: currentUserId }),
      });

      if (!response.ok) {
        const body = (await response.json().catch(() => ({}))) as { error?: string };
        throw new Error(body.error || 'Falha ao assumir tarefa.');
      }

      setSuccess('Tarefa atribuida para voce.');
      await loadTasks(filters);
    } catch (assignError) {
      setError(assignError instanceof Error ? assignError.message : 'Erro ao assumir tarefa.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="admin-stack">
      <section className="admin-card">
        <h2>{title}</h2>
        <p className="note">
          Total: <strong>{tarefas.length}</strong> | Pendentes/em andamento:{' '}
          <strong>{totalPendentes}</strong>
        </p>

        <form className="admin-filters-grid" onSubmit={applyFilters}>
          <label>
            Busca rapida
            <input
              value={filters.search}
              onChange={(event) => setFilters((prev) => ({ ...prev, search: event.target.value }))}
              placeholder="titulo, protocolo, empresa, CNPJ"
            />
          </label>

          <label>
            Adesao (ID)
            <input
              value={filters.adesaoId}
              onChange={(event) => setFilters((prev) => ({ ...prev, adesaoId: event.target.value }))}
            />
          </label>

          <label>
            Status
            <select
              value={filters.status}
              onChange={(event) =>
                setFilters((prev) => ({ ...prev, status: event.target.value as Filters['status'] }))
              }
            >
              <option value="">Todos</option>
              <option value="pendente">Pendente</option>
              <option value="em_andamento">Em andamento</option>
              <option value="concluida">Concluida</option>
              <option value="cancelada">Cancelada</option>
            </select>
          </label>

          <label>
            Prioridade
            <select
              value={filters.prioridade}
              onChange={(event) =>
                setFilters((prev) => ({
                  ...prev,
                  prioridade: event.target.value as Filters['prioridade'],
                }))
              }
            >
              <option value="">Todas</option>
              <option value="baixa">Baixa</option>
              <option value="media">Media</option>
              <option value="alta">Alta</option>
              <option value="urgente">Urgente</option>
            </select>
          </label>

          <label>
            Responsavel
            <select
              value={filters.responsavelId}
              onChange={(event) =>
                setFilters((prev) => ({ ...prev, responsavelId: event.target.value }))
              }
            >
              <option value="">Todos</option>
              {team.map((user) => (
                <option key={user.id} value={user.id}>
                  {user.nome}
                </option>
              ))}
            </select>
          </label>

          {!fixedMineOnly ? (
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

          <div className="admin-actions-row">
            <button type="submit" disabled={loading}>
              {loading ? 'Consultando...' : 'Aplicar'}
            </button>
            <button type="button" className="secondary" onClick={clearFilters} disabled={loading}>
              Limpar
            </button>
          </div>
        </form>
      </section>

      {canWrite ? (
        <section className="admin-card">
          <h2>Criar tarefa</h2>
          <form className="admin-filters-grid" onSubmit={createTask}>
            <label>
              Adesao (ID)
              <input
                value={createForm.adesaoId}
                onChange={(event) =>
                  setCreateForm((prev) => ({ ...prev, adesaoId: event.target.value }))
                }
                required
              />
            </label>

            <label>
              Titulo
              <input
                value={createForm.titulo}
                onChange={(event) => setCreateForm((prev) => ({ ...prev, titulo: event.target.value }))}
                required
              />
            </label>

            <label>
              Descricao
              <input
                value={createForm.descricao}
                onChange={(event) =>
                  setCreateForm((prev) => ({ ...prev, descricao: event.target.value }))
                }
              />
            </label>

            <label>
              Prioridade
              <select
                value={createForm.prioridade}
                onChange={(event) =>
                  setCreateForm((prev) => ({
                    ...prev,
                    prioridade: event.target.value as TarefaPrioridade,
                  }))
                }
              >
                <option value="baixa">Baixa</option>
                <option value="media">Media</option>
                <option value="alta">Alta</option>
                <option value="urgente">Urgente</option>
              </select>
            </label>

            <label>
              Responsavel
              <select
                value={createForm.responsavelId}
                onChange={(event) =>
                  setCreateForm((prev) => ({ ...prev, responsavelId: event.target.value }))
                }
              >
                <option value="">Sem responsavel</option>
                {team
                  .filter((user) => (canAssignAnyone ? true : user.id === currentUserId))
                  .map((user) => (
                    <option key={user.id} value={user.id}>
                      {user.nome}
                    </option>
                  ))}
              </select>
            </label>

            <label>
              Prazo
              <input
                type="date"
                value={createForm.prazo}
                onChange={(event) => setCreateForm((prev) => ({ ...prev, prazo: event.target.value }))}
              />
            </label>

            <div className="admin-actions-row">
              <button type="submit" disabled={saving}>
                {saving ? 'Salvando...' : 'Criar tarefa'}
              </button>
            </div>
          </form>
        </section>
      ) : null}

      {error ? <p className="error">{error}</p> : null}
      {success ? <p className="note">{success}</p> : null}

      <section className="admin-card">
        <h2>Lista de tarefas</h2>
        {loading ? (
          <p className="note">Carregando tarefas...</p>
        ) : (
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Protocolo</th>
                  <th>Empresa</th>
                  <th>Titulo</th>
                  <th>Prioridade</th>
                  <th>Status</th>
                  <th>Responsavel</th>
                  <th>Prazo</th>
                  <th>Acoes</th>
                </tr>
              </thead>
              <tbody>
                {!tarefas.length ? (
                  <tr>
                    <td colSpan={8} className="note">
                      Nenhuma tarefa encontrada.
                    </td>
                  </tr>
                ) : null}

                {tarefas.map((task) => (
                  <tr key={task.id}>
                    <td>{task.adesao.protocolo}</td>
                    <td>{task.adesao.razaoSocial || '-'}</td>
                    <td>{task.titulo}</td>
                    <td>
                      <span className={statusClass(task.prioridade)}>{task.prioridade}</span>
                    </td>
                    <td>
                      <span className={statusClass(task.status)}>{task.status}</span>
                    </td>
                    <td>{task.responsavel?.nome || '-'}</td>
                    <td>{task.prazo ? new Date(task.prazo).toLocaleDateString('pt-BR') : '-'}</td>
                    <td>
                      <div className="admin-actions-row">
                        {canWrite ? (
                          <>
                            <button className="secondary" type="button" onClick={() => openEdit(task)}>
                              Editar
                            </button>
                            {task.status !== 'concluida' ? (
                              <button type="button" onClick={() => concluir(task.id)} disabled={saving}>
                                Concluir
                              </button>
                            ) : null}
                            <button
                              className="secondary"
                              type="button"
                              onClick={() => atribuirParaMim(task.id)}
                              disabled={saving}
                            >
                              Assumir tarefa
                            </button>
                          </>
                        ) : (
                          <span className="note">Leitura</span>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {editing ? (
        <section className="admin-card">
          <div className="admin-section-header">
            <h2>Editar tarefa</h2>
            <button type="button" className="secondary" onClick={() => setEditing(null)}>
              Fechar
            </button>
          </div>

          <form className="admin-filters-grid" onSubmit={saveEdit}>
            <label>
              Titulo
              <input
                value={editing.titulo}
                onChange={(event) => setEditing((prev) => (prev ? { ...prev, titulo: event.target.value } : prev))}
                required
              />
            </label>

            <label>
              Descricao
              <input
                value={editing.descricao}
                onChange={(event) =>
                  setEditing((prev) => (prev ? { ...prev, descricao: event.target.value } : prev))
                }
              />
            </label>

            <label>
              Status
              <select
                value={editing.status}
                onChange={(event) =>
                  setEditing((prev) =>
                    prev ? { ...prev, status: event.target.value as TarefaStatus } : prev
                  )
                }
              >
                <option value="pendente">Pendente</option>
                <option value="em_andamento">Em andamento</option>
                <option value="concluida">Concluida</option>
                <option value="cancelada">Cancelada</option>
              </select>
            </label>

            <label>
              Prioridade
              <select
                value={editing.prioridade}
                onChange={(event) =>
                  setEditing((prev) =>
                    prev ? { ...prev, prioridade: event.target.value as TarefaPrioridade } : prev
                  )
                }
              >
                <option value="baixa">Baixa</option>
                <option value="media">Media</option>
                <option value="alta">Alta</option>
                <option value="urgente">Urgente</option>
              </select>
            </label>

            <label>
              Responsavel
              <select
                value={editing.responsavelId}
                onChange={(event) =>
                  setEditing((prev) => (prev ? { ...prev, responsavelId: event.target.value } : prev))
                }
                disabled={!canAssignAnyone && role === 'comercial'}
              >
                <option value="">Sem responsavel</option>
                {team.map((user) => (
                  <option key={user.id} value={user.id}>
                    {user.nome}
                  </option>
                ))}
              </select>
            </label>

            <label>
              Prazo
              <input
                type="date"
                value={editing.prazo}
                onChange={(event) =>
                  setEditing((prev) => (prev ? { ...prev, prazo: event.target.value } : prev))
                }
              />
            </label>

            <div className="admin-actions-row">
              <button type="submit" disabled={saving}>
                {saving ? 'Salvando...' : 'Salvar alteracoes'}
              </button>
            </div>
          </form>
        </section>
      ) : null}
    </div>
  );
}
