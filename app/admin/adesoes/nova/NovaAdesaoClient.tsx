'use client';

import Link from 'next/link';
import { useMemo, useState } from 'react';

type CreatedAdesao = {
  id: string;
  protocolo: string;
  status: string;
  origem: string;
  linkToken: string | null;
  createdAt: string;
};

type CreateResponse = {
  adesao: CreatedAdesao;
  linkPath: string;
};

const STATUS_LABEL: Record<string, string> = {
  aguardando_preenchimento: 'Aguardando preenchimento',
  pendente_conferencia: 'Pendente de conferencia',
  em_analise: 'Em analise',
  aprovado: 'Aprovado',
  email_enviado: 'E-mail enviado',
};

export default function NovaAdesaoClient() {
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [created, setCreated] = useState<CreatedAdesao | null>(null);
  const [linkPath, setLinkPath] = useState('');

  const publicLink = useMemo(() => {
    if (!linkPath) return '';
    if (typeof window === 'undefined') return linkPath;
    return `${window.location.origin}${linkPath}`;
  }, [linkPath]);

  async function createAdesao() {
    setCreating(true);
    setError('');
    setSuccess('');

    try {
      const response = await fetch('/api/admin/adesoes', {
        method: 'POST',
      });

      if (!response.ok) {
        const body = (await response.json().catch(() => ({}))) as { error?: string };
        throw new Error(body.error || 'Falha ao criar adesao.');
      }

      const payload = (await response.json()) as CreateResponse;
      setCreated(payload.adesao);
      setLinkPath(payload.linkPath);
      setSuccess('Pre-registro criado com sucesso. Compartilhe o link com o cliente.');
    } catch (createError) {
      setError(createError instanceof Error ? createError.message : 'Erro ao criar adesao.');
    } finally {
      setCreating(false);
    }
  }

  async function copyLink() {
    if (!publicLink) return;
    try {
      await navigator.clipboard.writeText(publicLink);
      setSuccess('Link copiado para a area de transferencia.');
    } catch {
      setError('Nao foi possivel copiar automaticamente. Copie o link manualmente.');
    }
  }

  return (
    <div className="admin-stack">
      <section className="admin-card">
        <h2>Nova adesao com vinculo automatico</h2>
        <p className="note">
          Clique no botao para criar um pre-registro com status inicial <strong>aguardando preenchimento</strong>.
        </p>

        <div className="admin-actions-row">
          <button type="button" onClick={createAdesao} disabled={creating}>
            {creating ? 'Criando...' : 'Criar adesao'}
          </button>
          <Link href="/admin/adesoes" className="admin-link-btn secondary">
            Ver minhas adesoes
          </Link>
        </div>
      </section>

      {error ? <p className="error">{error}</p> : null}
      {success ? <p className="note">{success}</p> : null}

      {created ? (
        <section className="admin-card">
          <h2>Pre-registro criado</h2>
          <p>
            <strong>Protocolo:</strong> {created.protocolo}
          </p>
          <p>
            <strong>Status:</strong> {STATUS_LABEL[created.status] || created.status}
          </p>
          <p>
            <strong>Origem:</strong> {created.origem}
          </p>
          <p>
            <strong>Criado em:</strong> {new Date(created.createdAt).toLocaleString('pt-BR')}
          </p>

          <label>
            Link unico para o cliente
            <input readOnly value={publicLink} />
          </label>

          <div className="admin-actions-row">
            <button type="button" onClick={copyLink} disabled={!publicLink}>
              Copiar link
            </button>
            <Link href={`/admin/adesoes/${created.id}`} className="admin-link-btn secondary">
              Abrir detalhes
            </Link>
          </div>
        </section>
      ) : null}
    </div>
  );
}
