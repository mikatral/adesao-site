export const ADESAO_STATUS_OPTIONS = [
  'aguardando_preenchimento',
  'nao_atribuida',
  'assumida',
  'em_atendimento',
  'pendente_conferencia',
  'em_analise',
  'aprovado',
  'email_enviado',
] as const;

export type AdesaoStatusOption = (typeof ADESAO_STATUS_OPTIONS)[number];

export const ADESAO_STATUS_LABEL: Record<string, string> = {
  aguardando_preenchimento: 'Aguardando preenchimento',
  nao_atribuida: 'Nao atribuida',
  assumida: 'Assumida',
  em_atendimento: 'Em atendimento',
  pendente_conferencia: 'Pendente conferencia',
  em_analise: 'Em analise',
  aprovado: 'Aprovado',
  email_enviado: 'E-mail enviado',
};

export const ADESAO_ORIGEM_LABEL: Record<string, string> = {
  iniciada_por_vendedor: 'Iniciada por vendedor',
  site_publico: 'Site publico',
};

export const TAREFA_STATUS_OPTIONS = ['pendente', 'em_andamento', 'concluida', 'cancelada'] as const;

export type TarefaStatusOption = (typeof TAREFA_STATUS_OPTIONS)[number];

export const TAREFA_STATUS_LABEL: Record<string, string> = {
  pendente: 'Pendente',
  em_andamento: 'Em andamento',
  concluida: 'Concluida',
  cancelada: 'Cancelada',
};

export function getAdesaoStatusLabel(status: string): string {
  return ADESAO_STATUS_LABEL[status] || status;
}

export function getAdesaoOrigemLabel(origem: string): string {
  return ADESAO_ORIGEM_LABEL[origem] || origem;
}

export function getTarefaStatusLabel(status: string): string {
  return TAREFA_STATUS_LABEL[status] || status;
}

export function statusChipClass(status: string): string {
  return `status-chip status-${status.replace(/[^a-z0-9_]+/gi, '-').toLowerCase()}`;
}
