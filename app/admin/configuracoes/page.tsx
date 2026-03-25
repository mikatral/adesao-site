import { requirePageSession } from '@/lib/admin-guard';
import AdminFrame from '../AdminFrame';

export default async function ConfiguracoesPage() {
  const session = await requirePageSession('admin');

  return (
    <AdminFrame session={session} active="configuracoes">
      <div className="admin-stack">
        <section className="admin-card">
          <h2>Perfis de acesso</h2>
          <div className="admin-grid-2">
            <div>
              <h3>Administrador</h3>
              <p className="note">Acesso completo ao painel, inclusive liberar envio de e-mail.</p>
            </div>
            <div>
              <h3>Operacional</h3>
              <p className="note">Pode analisar tarefas, aprovar adesoes e liberar envio de e-mail.</p>
            </div>
            <div>
              <h3>Comercial</h3>
              <p className="note">Acessa o painel e acompanha adesoes sem alterar o fluxo operacional.</p>
            </div>
            <div>
              <h3>Leitura</h3>
              <p className="note">Pode consultar estatisticas, tarefas e relatorios sem alterar dados.</p>
            </div>
          </div>
        </section>

        <section className="admin-card">
          <h2>Fluxo operacional</h2>
          <ol className="admin-ordered-list">
            <li>Adesao recebida via formulario, PDF ou Excel.</li>
            <li>Tarefa criada automaticamente como pendente.</li>
            <li>Conferencia manual no TO DO administrativo.</li>
            <li>Aprovacao manual e liberacao do e-mail.</li>
            <li>Registro completo de auditoria para rastreabilidade.</li>
          </ol>
        </section>
      </div>
    </AdminFrame>
  );
}
