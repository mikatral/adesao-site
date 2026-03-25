'use client';

import { useEffect, useMemo, useState } from 'react';
import type { Colaborador } from '@/types/domain';
import type { AdesaoTask, AdminRole, TaskListItem, TaskStatus } from '@/types/admin';

type TasksPayload = {
  tasks: TaskListItem[];
  pendingCount: number;
};

type ExcelPreviewSheet = {
  name: string;
  headers: string[];
  rows: string[][];
  totalRows: number;
  truncated: boolean;
};

type ExcelPreviewPayload = {
  attachment: {
    id: string;
    kind: 'excel';
    originalName: string;
  };
  sheets: ExcelPreviewSheet[];
};

type TarefasClientProps = {
  role: AdminRole;
};

const STATUS_ORDER: TaskStatus[] = ['pendente', 'em_analise', 'aprovado', 'email_enviado'];
const STATUS_LABEL: Record<TaskStatus, string> = {
  pendente: 'Novas tarefas',
  em_analise: 'Em analise',
  aprovado: 'Aprovadas',
  email_enviado: 'E-mail enviado',
};
const HIDE_DONE_AFTER_DAYS = 5;
const HIDE_DONE_AFTER_MS = HIDE_DONE_AFTER_DAYS * 24 * 60 * 60 * 1000;

function canWrite(role: AdminRole) {
  return role === 'admin' || role === 'operacional';
}

export default function TarefasClient({ role }: TarefasClientProps) {
  const [tasks, setTasks] = useState<TaskListItem[]>([]);
  const [pendingCount, setPendingCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [selected, setSelected] = useState<AdesaoTask | null>(null);
  const [detailError, setDetailError] = useState('');
  const [saving, setSaving] = useState(false);

  const [previewLoadingId, setPreviewLoadingId] = useState('');
  const [previewError, setPreviewError] = useState('');
  const [excelPreview, setExcelPreview] = useState<ExcelPreviewPayload | null>(null);

  const writable = canWrite(role);

  const grouped = useMemo(() => {
    return STATUS_ORDER.reduce<Record<TaskStatus, TaskListItem[]>>(
      (acc, status) => {
        acc[status] = tasks.filter((task) => task.status === status);
        return acc;
      },
      {
        pendente: [],
        em_analise: [],
        aprovado: [],
        email_enviado: [],
      }
    );
  }, [tasks]);

  async function loadTasks(silent = false) {
    if (!silent) {
      setLoading(true);
      setError('');
    }

    try {
      const response = await fetch('/api/admin/tasks?bucket=todas', { cache: 'no-store' });
      if (!response.ok) {
        const body = (await response.json().catch(() => ({}))) as { error?: string };
        throw new Error(body.error || 'Falha ao carregar tarefas.');
      }

      const payload = (await response.json()) as TasksPayload;
      const nowMs = Date.now();
      const visibleTasks = payload.tasks.filter((task) => {
        if (task.status !== 'email_enviado') return true;

        const doneAtRaw = task.emailSentAt || task.createdAt;
        const doneAtMs = new Date(doneAtRaw).getTime();
        if (!Number.isFinite(doneAtMs)) return true;

        return nowMs - doneAtMs <= HIDE_DONE_AFTER_MS;
      });

      setTasks(visibleTasks);
      setPendingCount(payload.pendingCount);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'Erro ao carregar tarefas.');
    } finally {
      if (!silent) setLoading(false);
    }
  }

  useEffect(() => {
    loadTasks();
  }, []);

  useEffect(() => {
    const timer = setInterval(() => {
      loadTasks(true);
    }, 30000);
    return () => clearInterval(timer);
  }, []);

  function resetPreview() {
    setPreviewLoadingId('');
    setPreviewError('');
    setExcelPreview(null);
  }

  async function openTask(id: string) {
    setDetailError('');
    resetPreview();
    try {
      const response = await fetch(`/api/admin/tasks/${id}`, { cache: 'no-store' });
      if (!response.ok) {
        const body = (await response.json().catch(() => ({}))) as { error?: string };
        throw new Error(body.error || 'Falha ao abrir tarefa.');
      }

      const payload = (await response.json()) as { task: AdesaoTask };
      setSelected(payload.task);
    } catch (openError) {
      setDetailError(openError instanceof Error ? openError.message : 'Erro ao abrir tarefa.');
    }
  }

  async function updateStatus(taskId: string, status: TaskStatus, note: string) {
    setSaving(true);
    setDetailError('');

    try {
      const response = await fetch(`/api/admin/tasks/${taskId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status, note }),
      });

      if (!response.ok) {
        const body = (await response.json().catch(() => ({}))) as { error?: string };
        throw new Error(body.error || 'Falha ao atualizar status.');
      }

      if (selected?.id === taskId) {
        const payload = (await response.json()) as { task: AdesaoTask };
        setSelected(payload.task);
      }

      await loadTasks(true);
    } catch (updateError) {
      setDetailError(updateError instanceof Error ? updateError.message : 'Erro ao atualizar status.');
    } finally {
      setSaving(false);
    }
  }

  async function saveObservacoes(taskId: string, observacoesInternas: string) {
    setSaving(true);
    setDetailError('');

    try {
      const response = await fetch(`/api/admin/tasks/${taskId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ observacoesInternas }),
      });

      if (!response.ok) {
        const body = (await response.json().catch(() => ({}))) as { error?: string };
        throw new Error(body.error || 'Falha ao salvar observacoes.');
      }

      const payload = (await response.json()) as { task: AdesaoTask };
      if (selected?.id === taskId) {
        setSelected(payload.task);
      }

      await loadTasks(true);
    } catch (saveError) {
      setDetailError(saveError instanceof Error ? saveError.message : 'Erro ao salvar observacoes.');
    } finally {
      setSaving(false);
    }
  }

  async function saveDadosCorretos(task: AdesaoTask) {
    setSaving(true);
    setDetailError('');

    try {
      const response = await fetch(`/api/admin/tasks/${task.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          empresa: task.empresa,
          colaboradores: task.colaboradores,
          note: 'Dados corrigidos durante a conferencia',
        }),
      });

      if (!response.ok) {
        const body = (await response.json().catch(() => ({}))) as { error?: string };
        throw new Error(body.error || 'Falha ao salvar dados da adesao.');
      }

      const payload = (await response.json()) as { task: AdesaoTask };
      setSelected(payload.task);
      await loadTasks(true);
    } catch (saveError) {
      setDetailError(saveError instanceof Error ? saveError.message : 'Erro ao salvar dados.');
    } finally {
      setSaving(false);
    }
  }

  async function approveAndSend(taskId: string, observacoes?: string) {
    setSaving(true);
    setDetailError('');

    try {
      const response = await fetch(`/api/admin/tasks/${taskId}/approve`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ observacoesInternas: observacoes || '' }),
      });

      if (!response.ok) {
        const body = (await response.json().catch(() => ({}))) as { error?: string };
        throw new Error(body.error || 'Falha ao concluir e enviar e-mail.');
      }

      const payload = (await response.json()) as { task: AdesaoTask };
      if (selected?.id === taskId) setSelected(payload.task);

      await loadTasks(true);
    } catch (approveError) {
      setDetailError(
        approveError instanceof Error ? approveError.message : 'Erro ao concluir e enviar e-mail.'
      );
    } finally {
      setSaving(false);
    }
  }

  async function previewExcel(taskId: string, attachmentId: string) {
    setPreviewLoadingId(attachmentId);
    setPreviewError('');
    setExcelPreview(null);

    try {
      const response = await fetch(
        `/api/admin/tasks/${taskId}/attachments/${attachmentId}/preview?maxRows=50&maxSheets=3`,
        { cache: 'no-store' }
      );

      if (!response.ok) {
        const body = (await response.json().catch(() => ({}))) as { error?: string };
        throw new Error(body.error || 'Falha ao visualizar planilha.');
      }

      const payload = (await response.json()) as ExcelPreviewPayload;
      setExcelPreview(payload);
    } catch (previewErr) {
      setPreviewError(previewErr instanceof Error ? previewErr.message : 'Erro no preview da planilha.');
    } finally {
      setPreviewLoadingId('');
    }
  }

  function updateEmpresaField(field: keyof AdesaoTask['empresa'], value: string) {
    setSelected((prev) => (prev ? { ...prev, empresa: { ...prev.empresa, [field]: value } } : prev));
  }

  function updateColaboradorField(index: number, field: keyof Colaborador, value: string) {
    setSelected((prev) => {
      if (!prev) return prev;
      const nextColabs = prev.colaboradores.map((item, itemIndex) =>
        itemIndex === index ? { ...item, [field]: value } : item
      );
      return { ...prev, colaboradores: nextColabs, totalVidas: nextColabs.length };
    });
  }

  function addColaborador() {
    setSelected((prev) => {
      if (!prev) return prev;
      const nextColabs = [
        ...prev.colaboradores,
        { nome: '', cpf: '', dataNascimento: '', nomeMae: '' },
      ];
      return { ...prev, colaboradores: nextColabs, totalVidas: nextColabs.length };
    });
  }

  function removeColaborador(index: number) {
    setSelected((prev) => {
      if (!prev) return prev;
      const nextColabs = prev.colaboradores.filter((_, itemIndex) => itemIndex !== index);
      return { ...prev, colaboradores: nextColabs, totalVidas: nextColabs.length };
    });
  }

  return (
    <div className="admin-stack">
      <section className="admin-card">
        <h2>Controle TO DO de conferencia</h2>
        <p className="note">
          Pendencias atuais: <strong>{pendingCount}</strong>
        </p>
      </section>

      {loading ? <p className="note">Carregando tarefas...</p> : null}
      {error ? <p className="error">{error}</p> : null}
      {detailError ? <p className="error">{detailError}</p> : null}

      <section className="admin-kanban">
        {STATUS_ORDER.map((status) => (
          <article key={status} className="admin-kanban-col">
            <header>
              <h3>{STATUS_LABEL[status]}</h3>
              <span>{grouped[status].length}</span>
            </header>

            {!grouped[status].length ? <p className="note">Sem tarefas.</p> : null}

            <div className="admin-kanban-list">
              {grouped[status].map((task) => (
                <div key={task.id} className="admin-task-card">
                  <p>
                    <strong>{task.empresa.razaoSocial}</strong>
                  </p>
                  <p className="note">{task.empresa.cnpj}</p>
                  <p className="note">{new Date(task.createdAt).toLocaleString('pt-BR')}</p>
                  <p>Vidas: {task.totalVidas}</p>
                  <p className="note">{task.protocolo}</p>

                  <div className="admin-actions-row admin-task-actions">
                    <button className="secondary admin-btn-compact" onClick={() => openTask(task.id)}>
                      Detalhes
                    </button>

                    {writable && status === 'pendente' ? (
                      <button
                        className="admin-btn-compact"
                        onClick={() => updateStatus(task.id, 'em_analise', 'Conferencia iniciada')}
                        disabled={saving}
                      >
                        Iniciar check
                      </button>
                    ) : null}

                    {writable && status === 'em_analise' ? (
                      <button
                        className="admin-btn-compact"
                        onClick={() => updateStatus(task.id, 'aprovado', 'Conferencia concluida')}
                        disabled={saving}
                      >
                        Aprovar
                      </button>
                    ) : null}

                    {writable && status === 'aprovado' ? (
                      <button
                        className="admin-btn-compact"
                        onClick={() => approveAndSend(task.id)}
                        disabled={saving}
                      >
                        Enviar e-mail
                      </button>
                    ) : null}
                  </div>
                </div>
              ))}
            </div>
          </article>
        ))}
      </section>

      {selected ? (
        <section className="admin-card">
          <div className="admin-section-header">
            <h2>Detalhes da tarefa ({selected.protocolo})</h2>
            <button className="secondary" onClick={() => setSelected(null)}>
              Fechar
            </button>
          </div>

          <div className="admin-grid-2">
            <div>
              <p>
                <strong>Empresa:</strong> {selected.empresa.razaoSocial}
              </p>
              <p>
                <strong>CNPJ:</strong> {selected.empresa.cnpj}
              </p>
              <p>
                <strong>E-mail:</strong> {selected.empresa.email}
              </p>
              <p>
                <strong>Status:</strong> {STATUS_LABEL[selected.status]}
              </p>
            </div>
            <div>
              <p>
                <strong>Data envio:</strong> {new Date(selected.createdAt).toLocaleString('pt-BR')}
              </p>
              <p>
                <strong>Total vidas:</strong> {selected.totalVidas}
              </p>
              <p>
                <strong>Revisado por:</strong> {selected.reviewedBy || '-'}
              </p>
              <p>
                <strong>E-mail enviado:</strong>{' '}
                {selected.emailSentAt ? new Date(selected.emailSentAt).toLocaleString('pt-BR') : '-'}
              </p>
            </div>
          </div>

          <h3>Observacoes internas</h3>
          <textarea
            rows={4}
            value={selected.observacoesInternas || ''}
            onChange={(event) =>
              setSelected((prev) =>
                prev ? { ...prev, observacoesInternas: event.target.value } : prev
              )
            }
            disabled={!writable || saving}
          />

          <h3>Dados da empresa (correcao)</h3>
          {writable && (selected.status === 'em_analise' || selected.status === 'aprovado') ? (
            <div className="admin-filters-grid">
              <label>
                Razao social
                <input
                  value={selected.empresa.razaoSocial}
                  onChange={(event) => updateEmpresaField('razaoSocial', event.target.value)}
                  disabled={saving}
                />
              </label>
              <label>
                CNPJ
                <input
                  value={selected.empresa.cnpj}
                  onChange={(event) => updateEmpresaField('cnpj', event.target.value)}
                  disabled={saving}
                />
              </label>
              <label>
                E-mail
                <input
                  value={selected.empresa.email}
                  onChange={(event) => updateEmpresaField('email', event.target.value)}
                  disabled={saving}
                />
              </label>
              <label>
                Telefone
                <input
                  value={selected.empresa.telefone}
                  onChange={(event) => updateEmpresaField('telefone', event.target.value)}
                  disabled={saving}
                />
              </label>
              <label>
                Atendente
                <input
                  value={selected.empresa.atendente}
                  onChange={(event) => updateEmpresaField('atendente', event.target.value)}
                  disabled={saving}
                />
              </label>
              <label>
                Cidade
                <input
                  value={selected.empresa.cidade || ''}
                  onChange={(event) => updateEmpresaField('cidade', event.target.value)}
                  disabled={saving}
                />
              </label>
              <label>
                UF
                <input
                  value={selected.empresa.uf || ''}
                  onChange={(event) => updateEmpresaField('uf', event.target.value)}
                  disabled={saving}
                />
              </label>
              <label>
                CEP
                <input
                  value={selected.empresa.cep || ''}
                  onChange={(event) => updateEmpresaField('cep', event.target.value)}
                  disabled={saving}
                />
              </label>
            </div>
          ) : (
            <p className="note">
              Para editar dados, inicie o check da venda e coloque a tarefa em em analise.
            </p>
          )}

          <h3>Vidas cadastradas</h3>
          {!selected.colaboradores.length ? (
            <p className="note">Sem vidas no payload. Esta adesao foi enviada por anexo.</p>
          ) : null}

          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Nome</th>
                  <th>CPF</th>
                  <th>Nascimento</th>
                  <th>Nome da mae</th>
                  <th>Acoes</th>
                </tr>
              </thead>
              <tbody>
                {!selected.colaboradores.length ? (
                  <tr>
                    <td colSpan={5} className="note">
                      Nenhum colaborador cadastrado.
                    </td>
                  </tr>
                ) : null}
                {selected.colaboradores.map((vida, index) => (
                  <tr key={`${vida.cpf}-${index}`}>
                    <td>
                      <input
                        value={vida.nome}
                        onChange={(event) => updateColaboradorField(index, 'nome', event.target.value)}
                        disabled={!writable || saving || selected.status === 'email_enviado'}
                      />
                    </td>
                    <td>
                      <input
                        value={vida.cpf}
                        onChange={(event) => updateColaboradorField(index, 'cpf', event.target.value)}
                        disabled={!writable || saving || selected.status === 'email_enviado'}
                      />
                    </td>
                    <td>
                      <input
                        value={vida.dataNascimento}
                        onChange={(event) =>
                          updateColaboradorField(index, 'dataNascimento', event.target.value)
                        }
                        disabled={!writable || saving || selected.status === 'email_enviado'}
                      />
                    </td>
                    <td>
                      <input
                        value={vida.nomeMae || ''}
                        onChange={(event) => updateColaboradorField(index, 'nomeMae', event.target.value)}
                        disabled={!writable || saving || selected.status === 'email_enviado'}
                      />
                    </td>
                    <td>
                      {writable && selected.status !== 'email_enviado' ? (
                        <button
                          type="button"
                          className="secondary admin-btn-compact"
                          onClick={() => removeColaborador(index)}
                          disabled={saving}
                        >
                          Remover
                        </button>
                      ) : (
                        <span className="note">-</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <h3>Anexos enviados</h3>
          {!selected.attachments.length ? (
            <p className="note">Esta adesao nao possui anexos.</p>
          ) : (
            <div className="admin-table-wrap">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>Arquivo</th>
                    <th>Tipo</th>
                    <th>Tamanho</th>
                    <th>Acoes</th>
                  </tr>
                </thead>
                <tbody>
                  {selected.attachments.map((attachment) => (
                    <tr key={attachment.id}>
                      <td>{attachment.originalName}</td>
                      <td>{attachment.kind}</td>
                      <td>{(attachment.size / 1024).toFixed(1)} KB</td>
                      <td>
                        <div className="admin-actions-row">
                          {attachment.kind === 'pdf' ? (
                            <button
                              type="button"
                              className="secondary admin-btn-compact"
                              onClick={() =>
                                window.open(
                                  `/api/admin/tasks/${selected.id}/attachments/${attachment.id}?disposition=inline`,
                                  '_blank',
                                  'noopener,noreferrer'
                                )
                              }
                            >
                              Visualizar PDF
                            </button>
                          ) : (
                            <button
                              type="button"
                              className="secondary admin-btn-compact"
                              onClick={() => previewExcel(selected.id, attachment.id)}
                              disabled={previewLoadingId === attachment.id}
                            >
                              {previewLoadingId === attachment.id
                                ? 'Carregando...'
                                : 'Visualizar planilha'}
                            </button>
                          )}
                          <button
                            type="button"
                            className="admin-btn-compact"
                            onClick={() =>
                              window.open(
                                `/api/admin/tasks/${selected.id}/attachments/${attachment.id}?disposition=attachment`,
                                '_blank',
                                'noopener,noreferrer'
                              )
                            }
                          >
                            Baixar
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {previewError ? <p className="error">{previewError}</p> : null}
          {excelPreview ? (
            <section className="admin-card">
              <h3>Preview da planilha: {excelPreview.attachment.originalName}</h3>
              {!excelPreview.sheets.length ? (
                <p className="note">A planilha nao possui conteudo legivel.</p>
              ) : (
                <div className="admin-stack">
                  {excelPreview.sheets.map((sheet) => (
                    <article key={sheet.name} className="admin-card">
                      <h4>Aba: {sheet.name}</h4>
                      <p className="note">
                        Linhas detectadas: {sheet.totalRows}
                        {sheet.truncated ? ' (preview limitado para 50 linhas)' : ''}
                      </p>
                      <div className="admin-table-wrap">
                        <table className="admin-table">
                          <thead>
                            <tr>
                              {(sheet.headers.length
                                ? sheet.headers
                                : ['Coluna 1', 'Coluna 2', 'Coluna 3']
                              ).map((header, idx) => (
                                <th key={`${sheet.name}-header-${idx}`}>{header || `Coluna ${idx + 1}`}</th>
                              ))}
                            </tr>
                          </thead>
                          <tbody>
                            {!sheet.rows.length ? (
                              <tr>
                                <td colSpan={Math.max(1, sheet.headers.length)} className="note">
                                  Sem linhas para exibir nesta aba.
                                </td>
                              </tr>
                            ) : null}
                            {sheet.rows.map((row, rowIndex) => (
                              <tr key={`${sheet.name}-row-${rowIndex}`}>
                                {row.map((value, colIndex) => (
                                  <td key={`${sheet.name}-cell-${rowIndex}-${colIndex}`}>{value}</td>
                                ))}
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </section>
          ) : null}

          <div className="admin-actions-row">
            {writable ? (
              <>
                {selected.status !== 'email_enviado' ? (
                  <button
                    onClick={() => saveObservacoes(selected.id, selected.observacoesInternas)}
                    disabled={saving}
                  >
                    Salvar observacoes
                  </button>
                ) : null}
                {(selected.status === 'em_analise' || selected.status === 'aprovado') ? (
                  <button
                    className="secondary"
                    onClick={() => saveDadosCorretos(selected)}
                    disabled={saving}
                  >
                    Salvar dados corrigidos
                  </button>
                ) : null}
                {selected.status === 'aprovado' ? (
                  <button onClick={() => approveAndSend(selected.id, selected.observacoesInternas)} disabled={saving}>
                    Concluir e enviar e-mail
                  </button>
                ) : null}
              </>
            ) : (
              <p className="note">Perfil leitura sem permissao de alteracao.</p>
            )}
          </div>

          {writable && selected.status !== 'email_enviado' ? (
            <div className="admin-actions-row">
              <button type="button" className="secondary admin-btn-compact" onClick={addColaborador} disabled={saving}>
                Adicionar colaborador
              </button>
            </div>
          ) : null}

          <h3>Historico</h3>
          {!selected.audit.length ? (
            <p className="note">Sem historico.</p>
          ) : (
            <ul className="admin-audit-list">
              {selected.audit
                .slice()
                .reverse()
                .map((item) => (
                  <li key={item.id}>
                    <strong>{new Date(item.at).toLocaleString('pt-BR')}</strong> - {item.action} por{' '}
                    {item.actor} ({item.role})
                    {item.note ? <div className="note">{item.note}</div> : null}
                  </li>
                ))}
            </ul>
          )}
        </section>
      ) : null}
    </div>
  );
}
