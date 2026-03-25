import type { Colaborador, Empresa } from '@/types/domain';

const APP_TZ = process.env.APP_TZ || 'America/Sao_Paulo';

function escapeHtml(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function getHourInTimeZone(timeZone: string): number {
  try {
    const hourStr = new Intl.DateTimeFormat('pt-BR', {
      hour: '2-digit',
      hour12: false,
      timeZone,
    }).format(new Date());

    const hour = Number.parseInt(hourStr, 10);
    return Number.isNaN(hour) ? new Date().getHours() : hour;
  } catch {
    return new Date().getHours();
  }
}

function getGreeting(): string {
  const hour = getHourInTimeZone(APP_TZ);
  if (hour < 12) return 'Bom dia';
  if (hour < 18) return 'Boa tarde';
  return 'Boa noite';
}

function renderColaboradoresTable(colaboradores: Colaborador[]): string {
  if (!colaboradores.length) {
    return '<p><em>Nenhum colaborador listado (arquivo em anexo).</em></p>';
  }

  const rows = colaboradores
    .map(
      (colaborador) => `
        <tr>
          <td>${escapeHtml(colaborador.nome)}</td>
          <td>${escapeHtml(colaborador.cpf)}</td>
          <td>${escapeHtml(colaborador.dataNascimento)}</td>
          <td>${escapeHtml(colaborador.nomeMae)}</td>
        </tr>`
    )
    .join('');

  return `
    <h3>Colaboradores (${colaboradores.length})</h3>
    <table cellpadding="6" cellspacing="0" style="border-collapse:collapse;border:1px solid #eee">
      <tr><th align="left">Nome</th><th align="left">CPF</th><th align="left">Nascimento</th><th align="left">Mae</th></tr>
      ${rows}
    </table>`;
}

export function buildAdesaoEmailHtml(empresa: Empresa, colaboradores: Colaborador[] = []): string {
  const cidadeUf = [empresa.cidade, empresa.uf].filter(Boolean).join(' - ');

  return `
  <div style="font-family:Arial,sans-serif;font-size:14px;color:#111">
    <p>${getGreeting()} a todos,</p>
    <p>${escapeHtml(empresa.atendente || 'Atendimento')}, obrigado pelo envio dos dados.</p>
    <p>A Equipe HS em copia ira realizar o cadastro da empresa no site e encaminhar o boleto de adesao.</p>
    <p><strong>Equipe HS</strong>, por favor cadastrar a empresa no plano completo de <strong>${escapeHtml(
      empresa.cidade || ''
    )}</strong> e encaminhar o boleto de adesao.</p>

    <h3>Empresa</h3>
    <table cellpadding="6" cellspacing="0" style="border-collapse:collapse;border:1px solid #eee">
      <tr><td><b>Razao Social</b></td><td>${escapeHtml(empresa.razaoSocial)}</td></tr>
      <tr><td><b>CNPJ</b></td><td>${escapeHtml(empresa.cnpj)}</td></tr>
      <tr><td><b>E-mail</b></td><td>${escapeHtml(empresa.email)}</td></tr>
      ${empresa.telefone ? `<tr><td><b>Telefone</b></td><td>${escapeHtml(empresa.telefone)}</td></tr>` : ''}
      ${cidadeUf ? `<tr><td><b>Cidade/UF</b></td><td>${escapeHtml(cidadeUf)}</td></tr>` : ''}
      ${empresa.cep ? `<tr><td><b>CEP</b></td><td>${escapeHtml(empresa.cep)}</td></tr>` : ''}
      ${empresa.atendente ? `<tr><td><b>Atendente</b></td><td>${escapeHtml(empresa.atendente)}</td></tr>` : ''}
    </table>

    ${renderColaboradoresTable(colaboradores)}
  </div>`;
}
