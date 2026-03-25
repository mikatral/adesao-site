'use client';

import { FormEvent, useEffect, useMemo, useState } from 'react';
import type { AdminRole } from '@/types/admin';

type UserItem = {
  id: string;
  nome: string;
  email: string;
  perfil: AdminRole;
  slug: string;
  ativo: boolean;
  createdAt: string;
  updatedAt: string;
};

type UsersPayload = {
  users: UserItem[];
};

type CreateState = {
  nome: string;
  email: string;
  senha: string;
  perfil: AdminRole;
};

type EditState = {
  id: string;
  nome: string;
  email: string;
  senha: string;
  perfil: AdminRole;
  slug: string;
  ativo: boolean;
};

const EMPTY_CREATE: CreateState = {
  nome: '',
  email: '',
  senha: '',
  perfil: 'comercial',
};

export default function UsersClient() {
  const [users, setUsers] = useState<UserItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const [createForm, setCreateForm] = useState<CreateState>(EMPTY_CREATE);
  const [editing, setEditing] = useState<EditState | null>(null);

  const totalAtivos = useMemo(() => users.filter((user) => user.ativo).length, [users]);

  async function loadUsers() {
    setLoading(true);
    setError('');

    try {
      const response = await fetch('/api/admin/users', { cache: 'no-store' });
      if (!response.ok) {
        const body = (await response.json().catch(() => ({}))) as { error?: string };
        throw new Error(body.error || 'Falha ao carregar usuarios.');
      }

      const payload = (await response.json()) as UsersPayload;
      setUsers(payload.users);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'Erro ao carregar usuarios.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadUsers();
  }, []);

  async function onCreate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError('');
    setSuccess('');

    try {
      const response = await fetch('/api/admin/users', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(createForm),
      });

      if (!response.ok) {
        const body = (await response.json().catch(() => ({}))) as { error?: string };
        throw new Error(body.error || 'Falha ao criar usuario.');
      }

      setCreateForm(EMPTY_CREATE);
      setSuccess('Usuario criado com sucesso.');
      await loadUsers();
    } catch (createError) {
      setError(createError instanceof Error ? createError.message : 'Erro ao criar usuario.');
    } finally {
      setSaving(false);
    }
  }

  async function onSaveEdit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editing) return;

    setSaving(true);
    setError('');
    setSuccess('');

    try {
      const payload = {
        nome: editing.nome,
        email: editing.email,
        senha: editing.senha || undefined,
        perfil: editing.perfil,
        slug: editing.slug,
        ativo: editing.ativo,
      };

      const response = await fetch(`/api/admin/users/${editing.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        const body = (await response.json().catch(() => ({}))) as { error?: string };
        throw new Error(body.error || 'Falha ao atualizar usuario.');
      }

      setSuccess('Usuario atualizado com sucesso.');
      setEditing(null);
      await loadUsers();
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : 'Erro ao atualizar usuario.');
    } finally {
      setSaving(false);
    }
  }

  async function toggleAtivo(user: UserItem) {
    setSaving(true);
    setError('');
    setSuccess('');

    try {
      const response = await fetch(`/api/admin/users/${user.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ativo: !user.ativo }),
      });

      if (!response.ok) {
        const body = (await response.json().catch(() => ({}))) as { error?: string };
        throw new Error(body.error || 'Falha ao atualizar status do usuario.');
      }

      setSuccess('Status do usuario atualizado.');
      await loadUsers();
    } catch (toggleError) {
      setError(toggleError instanceof Error ? toggleError.message : 'Erro ao atualizar status.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="admin-stack">
      <section className="admin-card">
        <h2>Usuarios internos</h2>
        <p className="note">
          Total: <strong>{users.length}</strong> | Ativos: <strong>{totalAtivos}</strong>
        </p>
      </section>

      <section className="admin-card">
        <h2>Criar usuario</h2>
        <form className="admin-filters-grid" onSubmit={onCreate}>
          <label>
            Nome
            <input
              value={createForm.nome}
              onChange={(event) => setCreateForm((prev) => ({ ...prev, nome: event.target.value }))}
              required
            />
          </label>
          <label>
            E-mail
            <input
              type="email"
              value={createForm.email}
              onChange={(event) => setCreateForm((prev) => ({ ...prev, email: event.target.value }))}
              required
            />
          </label>
          <label>
            Senha inicial
            <input
              type="password"
              value={createForm.senha}
              onChange={(event) => setCreateForm((prev) => ({ ...prev, senha: event.target.value }))}
              minLength={8}
              required
            />
          </label>
          <label>
            Perfil
            <select
              value={createForm.perfil}
              onChange={(event) =>
                setCreateForm((prev) => ({ ...prev, perfil: event.target.value as AdminRole }))
              }
            >
              <option value="admin">Admin</option>
              <option value="comercial">Comercial</option>
              <option value="operacional">Operacional</option>
              <option value="leitura">Leitura</option>
            </select>
          </label>

          <div className="admin-actions-row">
            <button type="submit" disabled={saving}>
              {saving ? 'Salvando...' : 'Criar usuario'}
            </button>
          </div>
        </form>
      </section>

      {error ? <p className="error">{error}</p> : null}
      {success ? <p className="note">{success}</p> : null}

      <section className="admin-card">
        <h2>Lista de usuarios</h2>
        {loading ? (
          <p className="note">Carregando usuarios...</p>
        ) : (
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Nome</th>
                  <th>E-mail</th>
                  <th>Perfil</th>
                  <th>Slug</th>
                  <th>Status</th>
                  <th>Criado em</th>
                  <th>Acoes</th>
                </tr>
              </thead>
              <tbody>
                {users.map((user) => (
                  <tr key={user.id}>
                    <td>{user.nome}</td>
                    <td>{user.email}</td>
                    <td>{user.perfil}</td>
                    <td>{user.slug}</td>
                    <td>{user.ativo ? 'Ativo' : 'Inativo'}</td>
                    <td>{new Date(user.createdAt).toLocaleString('pt-BR')}</td>
                    <td>
                      <div className="admin-actions-row">
                        <button
                          className="secondary"
                          type="button"
                          onClick={() =>
                            setEditing({
                              id: user.id,
                              nome: user.nome,
                              email: user.email,
                              senha: '',
                              perfil: user.perfil,
                              slug: user.slug,
                              ativo: user.ativo,
                            })
                          }
                        >
                          Editar
                        </button>
                        <button
                          className="secondary"
                          type="button"
                          onClick={() => toggleAtivo(user)}
                          disabled={saving}
                        >
                          {user.ativo ? 'Desativar' : 'Ativar'}
                        </button>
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
            <h2>Editar usuario</h2>
            <button className="secondary" type="button" onClick={() => setEditing(null)}>
              Fechar
            </button>
          </div>

          <form className="admin-filters-grid" onSubmit={onSaveEdit}>
            <label>
              Nome
              <input
                value={editing.nome}
                onChange={(event) => setEditing((prev) => (prev ? { ...prev, nome: event.target.value } : prev))}
                required
              />
            </label>
            <label>
              E-mail
              <input
                type="email"
                value={editing.email}
                onChange={(event) =>
                  setEditing((prev) => (prev ? { ...prev, email: event.target.value } : prev))
                }
                required
              />
            </label>
            <label>
              Nova senha (opcional)
              <input
                type="password"
                value={editing.senha}
                onChange={(event) =>
                  setEditing((prev) => (prev ? { ...prev, senha: event.target.value } : prev))
                }
                minLength={8}
              />
            </label>
            <label>
              Perfil
              <select
                value={editing.perfil}
                onChange={(event) =>
                  setEditing((prev) => (prev ? { ...prev, perfil: event.target.value as AdminRole } : prev))
                }
              >
                <option value="admin">Admin</option>
                <option value="comercial">Comercial</option>
                <option value="operacional">Operacional</option>
                <option value="leitura">Leitura</option>
              </select>
            </label>
            <label>
              Slug
              <input
                value={editing.slug}
                onChange={(event) =>
                  setEditing((prev) => (prev ? { ...prev, slug: event.target.value } : prev))
                }
                required
              />
            </label>
            <label>
              Status
              <select
                value={editing.ativo ? 'ativo' : 'inativo'}
                onChange={(event) =>
                  setEditing((prev) =>
                    prev ? { ...prev, ativo: event.target.value === 'ativo' } : prev
                  )
                }
              >
                <option value="ativo">Ativo</option>
                <option value="inativo">Inativo</option>
              </select>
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
