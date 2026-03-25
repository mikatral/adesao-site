'use client';

import Link from 'next/link';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ADESAO_STATUS_OPTIONS,
  getAdesaoOrigemLabel,
  getAdesaoStatusLabel,
  statusChipClass,
} from '@/lib/admin-ui';
import type { SessionUser } from '@/types/admin';
import type { Colaborador } from '@/types/domain';

type Role = SessionUser['role'];
type UserRef = { id: string; nome: string } | null;

type AdesaoItem = {
  id: string;
  protocolo: string;
  origem: string;
  status: string;
  cnpj: string;
  razaoSocial: string;
  email: string;
  telefone: string;
  cidade: string;
  uf: string;
  cep: string;
  atendente: string;
  quantidadeVidas: number;
  envioModo: string;
  linkToken: string | null;
  dataEnvioCliente: string | null;
  criadoPor: UserRef;
  vendedor: UserRef;
  responsavelAtual: UserRef;
  ultimoMovimentoPor: UserRef;
  createdAt: string;
  updatedAt: string;
};

type HistoricoItem = {
  id: string;
  acao: string;
  descricao: string;
  usuario: UserRef;
  createdAt: string;
};

type TarefaItem = {
  id: string;
  titulo: string;
  descricao: string;
  status: string;
  prioridade: string;
  responsavel: UserRef;
  prazo: string | null;
  createdAt: string;
};

type TeamUser = {
  id: string;
  nome: string;
};

type DetailsPayload = {
  adesao: AdesaoItem;
  colaboradores: Colaborador[];
  historico: HistoricoItem[];
  tarefas: TarefaItem[];
};

type AdesaoDetalhesClientProps = {
  adesaoId: string;
  role: Role;
};

export default function AdesaoDetalhesClient({ adesaoId, role }: AdesaoDetalhesClientProps) {
  const [payload, setPayload] = useState<DetailsPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [assuming, setAssuming] = useState(false);
  const [team, setTeam] = useState<TeamUser[]>([]);
  const [statusEdit, setStatusEdit] = useState('');
  const [responsavelEdit, setResponsavelEdit] = useState('');
  const [updatingMeta, setUpdatingMeta] = useState(false);

  const canAssume = role === 'admin' || role === 'comercial';
  const canUpdateStatus = role === 'admin' || role === 'operacional';
  const canReassign = role === 'admin';

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');

    try {
      const response = await fetch(`/api/admin/adesoes/${adesaoId}`, { cache: 'no-store' });
      if (!response.ok) {
        const body = (await response.json().catch(() => ({}))) as { error?: string };
        throw new Error(body.error || 'Falha ao carregar detalhes da adesao.');
      }

      const nextPayload = (await response.json()) as DetailsPayload;
      setPayload(nextPayload);
      setStatusEdit(nextPayload.adesao.status);
      setResponsavelEdit(nextPayload.adesao.responsavelAtual?.id || '');
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'Erro ao carregar detalhes.');
    } finally {
      setLoading(false);
    }
  }, [adesaoId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useEffect(() => {
    if (!canReassign) return;
    let mounted = true;

    async function loadTeam() {
      try {
        const response = await fetch('/api/admin/team', { cache: 'no-store' });
        if (!response.ok) return;
        const body = (await response.json()) as { users?: TeamUser[] };
        if (!mounted) return;
        setTeam(body.users || []);
      } catch {
        if (!mounted) return;
        setTeam([]);
      }
    }

    loadTeam();
    return () => {
      mounted = false;
    };
  }, [canReassign]);

  const publicLink = useMemo(() => {
    if (!payload?.adesao.linkToken) return '';
    if (typeof window === 'undefined') return `/?token=${payload.adesao.linkToken}`;
    return `${window.location.origin}/?token=${payload.adesao.linkToken}`;
  }, [payload?.adesao.linkToken]);

  async function assumirVenda() {
    if (!payload || !canAssume) return;
    setAssuming(true);
    setError('');
    setSuccess('');

    try {
      const response = await fetch(`/api/admin/adesoes/${payload.adesao.id}/assumir`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ force: role === 'admin' }),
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
        throw new Error(body.error || 'Falha ao assumir adesao.');
      }

      setSuccess('Adesao assumida com sucesso.');
      await loadData();
    } catch (assumeError) {
      setError(assumeError instanceof Error ? assumeError.message : 'Erro ao assumir adesao.');
    } finally {
      setAssuming(false);
    }
  }

  async function atualizarMetadados() {
    if (!payload) return;
    setUpdatingMeta(true);
    setError('');
    setSuccess('');

    try {
      const body: Record<string, string> = {};
      if (canUpdateStatus && statusEdit && statusEdit !== payload.adesao.status) {
        body.status = statusEdit;
      }
      if (canReassign && responsavelEdit !== (payload.adesao.responsavelAtual?.id || '')) {
        body.responsavelId = responsavelEdit;
      }

      if (!Object.keys(body).length) {
        setSuccess('Nenhuma alteracao para salvar.');
        return;
      }

      const response = await fetch(`/api/admin/adesoes/${payload.adesao.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });

      if (!response.ok) {
        const err = (await response.json().catch(() => ({}))) as { error?: string };
        throw new Error(err.error || 'Falha ao atualizar adesao.');
      }

      setSuccess('Adesao atualizada com sucesso.');
      await loadData();
    } catch (updateError) {
      setError(updateError instanceof Error ? updateError.message : 'Erro ao atualizar adesao.');
    } finally {
      setUpdatingMeta(false);
    }
  }

  if (loading) {
    return (
      <section className="admin-card">
        <p className="note">Carregando detalhes da adesao...</p>
      </section>
    );
  }

  if (error && !payload) {
    return (
      <section className="admin-card">
        <p className="error">{error}</p>
        <Link href="/admin/adesoes" className="admin-link-btn secondary">
          Voltar para minhas adesoes
        </Link>
      </section>
    );
  }

  if (!payload) return null;

  const { adesao, colaboradores, historico, tarefas } = payload;
  const showAssumeButton =
    canAssume && adesao.status === 'nao_atribuida' && !adesao.vendedor && !adesao.responsavelAtual;
  const canConcluirAdesao = canUpdateStatus && adesao.status !== 'email_enviado';

  async function concluirAdesao() {
    if (!payload || !canConcluirAdesao) return;
    setUpdatingMeta(true);
    setError('');
    setSuccess('');

    try {
      const response = await fetch(`/api/admin/adesoes/${payload.adesao.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: 'email_enviado' }),
      });

      if (!response.ok) {
        const err = (await response.json().catch(() => ({}))) as { error?: string };
        throw new Error(err.error || 'Falha ao concluir adesao.');
      }

      setSuccess('Adesao concluida com sucesso.');
      await loadData();
    } catch (concludeError) {
      setError(concludeError instanceof Error ? concludeError.message : 'Erro ao concluir adesao.');
    } finally {
      setUpdatingMeta(false);
    }
  }

  return (
    <div className="admin-stack">
      <section className="admin-card">
        <div className="admin-section-header">
          <div>
            <h2>Detalhes da adesao</h2>
            <p className="note">Protocolo: {adesao.protocolo}</p>
          </div>
          <div className="admin-actions-row">
            {showAssumeButton ? (
              <button type="button" onClick={assumirVenda} disabled={assuming}>
                {assuming ? 'Assumindo...' : 'Assumir venda'}
              </button>
            ) : null}
            <Link href="/admin/adesoes" className="admin-link-btn secondary">
              Voltar
            </Link>
          </div>
        </div>

        {error ? <p className="error">{error}</p> : null}
        {success ? <p className="note">{success}</p> : null}

        <div className="admin-grid-2">
          <div>
            <p>
              <strong>Status:</strong>{' '}
              <span className={statusChipClass(adesao.status)}>
                {getAdesaoStatusLabel(adesao.status)}
              </span>
            </p>
            <p>
              <strong>Origem:</strong> {getAdesaoOrigemLabel(adesao.origem)}
            </p>
            <p>
              <strong>Modo envio:</strong> {adesao.envioModo}
            </p>
            <p>
              <strong>Criado em:</strong> {new Date(adesao.createdAt).toLocaleString('pt-BR')}
            </p>
            <p>
              <strong>Envio do cliente:</strong>{' '}
              {adesao.dataEnvioCliente
                ? new Date(adesao.dataEnvioCliente).toLocaleString('pt-BR')
                : '-'}
            </p>
          </div>

          <div>
            <p>
              <strong>Criado por:</strong> {adesao.criadoPor?.nome || '-'}
            </p>
            <p>
              <strong>Vendedor:</strong> {adesao.vendedor?.nome || '-'}
            </p>
            <p>
              <strong>Responsavel atual:</strong> {adesao.responsavelAtual?.nome || '-'}
            </p>
            <p>
              <strong>Ultimo movimento:</strong> {adesao.ultimoMovimentoPor?.nome || '-'}
            </p>
            <p>
              <strong>Quantidade de vidas:</strong> {adesao.quantidadeVidas}
            </p>
          </div>
        </div>

        {canUpdateStatus || canReassign ? (
          <div className="admin-filters-grid">
            {canUpdateStatus ? (
              <label>
                Atualizar status
                <select value={statusEdit} onChange={(event) => setStatusEdit(event.target.value)}>
                  {ADESAO_STATUS_OPTIONS.map((status) => (
                    <option key={status} value={status}>
                      {getAdesaoStatusLabel(status)}
                    </option>
                  ))}
                </select>
              </label>
            ) : null}

            {canReassign ? (
              <label>
                Transferir responsavel
                <select
                  value={responsavelEdit}
                  onChange={(event) => setResponsavelEdit(event.target.value)}
                >
                  <option value="">Sem responsavel</option>
                  {team.map((user) => (
                    <option key={user.id} value={user.id}>
                      {user.nome}
                    </option>
                  ))}
                </select>
              </label>
            ) : null}

            <div className="admin-actions-row">
              <button type="button" onClick={atualizarMetadados} disabled={updatingMeta}>
                {updatingMeta ? 'Salvando...' : 'Salvar alteracoes'}
              </button>
              {canConcluirAdesao ? (
                <button type="button" onClick={concluirAdesao} disabled={updatingMeta}>
                  {updatingMeta ? 'Concluindo...' : 'Concluir adesao'}
                </button>
              ) : null}
            </div>
          </div>
        ) : null}

        {publicLink ? (
          <label>
            Link unico da adesao
            <input readOnly value={publicLink} />
          </label>
        ) : null}
      </section>

      <section className="admin-cards-grid">
        <article className="admin-card">
          <h3>Resumo comercial</h3>
          <p>
            <strong>Vendedor:</strong> {adesao.vendedor?.nome || '-'}
          </p>
          <p>
            <strong>Origem:</strong> {getAdesaoOrigemLabel(adesao.origem)}
          </p>
          <p>
            <strong>CNPJ:</strong> {adesao.cnpj || '-'}
          </p>
        </article>
        <article className="admin-card">
          <h3>Resumo operacional</h3>
          <p>
            <strong>Responsavel atual:</strong> {adesao.responsavelAtual?.nome || '-'}
          </p>
          <p>
            <strong>Status:</strong> {getAdesaoStatusLabel(adesao.status)}
          </p>
          <p>
            <strong>Total vidas:</strong> {adesao.quantidadeVidas}
          </p>
        </article>
      </section>

      <section className="admin-card">
        <h2>Dados da empresa</h2>
        <div className="admin-grid-2">
          <div>
            <p>
              <strong>Razao social:</strong> {adesao.razaoSocial || '-'}
            </p>
            <p>
              <strong>CNPJ:</strong> {adesao.cnpj || '-'}
            </p>
            <p>
              <strong>Atendente:</strong> {adesao.atendente || '-'}
            </p>
          </div>
          <div>
            <p>
              <strong>E-mail:</strong> {adesao.email || '-'}
            </p>
            <p>
              <strong>Telefone:</strong> {adesao.telefone || '-'}
            </p>
            <p>
              <strong>Cidade/UF:</strong> {[adesao.cidade, adesao.uf].filter(Boolean).join(' / ') || '-'}
            </p>
            <p>
              <strong>CEP:</strong> {adesao.cep || '-'}
            </p>
          </div>
        </div>
      </section>

      <section className="admin-card">
        <div className="admin-section-header">
          <h2>Tarefas da adesao</h2>
          <Link href={`/admin/tarefas-internas?adesaoId=${adesao.id}`} className="admin-link-btn secondary">
            Gerenciar tarefas
          </Link>
        </div>

        {!tarefas.length ? (
          <p className="note">Sem tarefas vinculadas a esta adesao.</p>
        ) : (
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Titulo</th>
                  <th>Status</th>
                  <th>Prioridade</th>
                  <th>Responsavel</th>
                  <th>Prazo</th>
                </tr>
              </thead>
              <tbody>
                {tarefas.map((task) => (
                  <tr key={task.id}>
                    <td>{task.titulo}</td>
                    <td>
                      <span className={statusChipClass(task.status)}>{task.status}</span>
                    </td>
                    <td>
                      <span className={statusChipClass(task.prioridade)}>{task.prioridade}</span>
                    </td>
                    <td>{task.responsavel?.nome || '-'}</td>
                    <td>{task.prazo ? new Date(task.prazo).toLocaleDateString('pt-BR') : '-'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="admin-card">
        <h2>Vidas cadastradas</h2>
        {!colaboradores.length ? (
          <p className="note">Esta adesao nao possui vidas no formulario (envio por anexo).</p>
        ) : (
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Nome</th>
                  <th>CPF</th>
                  <th>Data de nascimento</th>
                  <th>Nome da mae</th>
                </tr>
              </thead>
              <tbody>
                {colaboradores.map((colaborador, index) => (
                  <tr key={`${colaborador.cpf}-${index}`}>
                    <td>{colaborador.nome}</td>
                    <td>{colaborador.cpf}</td>
                    <td>{colaborador.dataNascimento}</td>
                    <td>{colaborador.nomeMae || '-'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="admin-card">
        <h2>Linha do tempo do historico</h2>
        {!historico.length ? (
          <p className="note">Sem historico registrado.</p>
        ) : (
          <ul className="admin-audit-list admin-timeline">
            {historico.map((item) => (
              <li key={item.id}>
                <strong>{new Date(item.createdAt).toLocaleString('pt-BR')}</strong>
                <span className={statusChipClass(item.acao)}>{item.acao}</span>
                {item.usuario ? ` por ${item.usuario.nome}` : ' por sistema'}
                <div className="note">{item.descricao}</div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
