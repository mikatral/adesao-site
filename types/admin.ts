import type { Colaborador, Empresa, EnvioModo } from '@/types/domain';

export type AdminRole = 'admin' | 'comercial' | 'operacional' | 'leitura';

export type TaskStatus = 'pendente' | 'em_analise' | 'aprovado' | 'email_enviado';

export type AuditAction =
  | 'adesao_criada'
  | 'visualizado'
  | 'status_alterado'
  | 'observacao_atualizada'
  | 'dados_corrigidos'
  | 'aprovado'
  | 'email_enviado';

export type AuditEntry = {
  id: string;
  at: string;
  actor: string;
  role: AdminRole | 'sistema';
  action: AuditAction;
  note?: string;
};

export type AdesaoAttachment = {
  id: string;
  kind: 'pdf' | 'excel';
  originalName: string;
  storagePath: string;
  contentType: string;
  size: number;
};

export type AdesaoTask = {
  id: string;
  protocolo: string;
  createdAt: string;
  updatedAt: string;
  empresa: Empresa;
  colaboradores: Colaborador[];
  totalVidas: number;
  envioModo: EnvioModo;
  attachments: AdesaoAttachment[];
  status: TaskStatus;
  observacoesInternas: string;
  reviewedBy?: string;
  reviewedAt?: string;
  approvedBy?: string;
  approvedAt?: string;
  emailSentAt?: string;
  emailMessageId?: string;
  audit: AuditEntry[];
};

export type DashboardMetrics = {
  vendasHoje: number;
  vendasSemana: number;
  vendasMes: number;
  vendasAno: number;
  adesoesPendentes: number;
  adesoesConcluidasHoje: number;
  totalVidasMes: number;
  mediaVidasPorAdesao: number;
  cnpjMaiorVolumeMes: {
    cnpj: string;
    razaoSocial: string;
    vidas: number;
  } | null;
};

export type CnpjReportItem = {
  cnpj: string;
  razaoSocial: string;
  totalAdesoes: number;
  totalVidas: number;
  mediaVidasPorAdesao: number;
  mediaVidasPorCnpj: number;
};

export type TaskListItem = Pick<
  AdesaoTask,
  | 'id'
  | 'protocolo'
  | 'createdAt'
  | 'empresa'
  | 'totalVidas'
  | 'status'
  | 'reviewedBy'
  | 'envioModo'
  | 'emailSentAt'
> & {
  hasAttachments: boolean;
};

export type TaskFilters = {
  bucket?: 'pendentes' | 'concluidas' | 'todas';
  status?: TaskStatus;
  cnpj?: string;
  empresa?: string;
  email?: string;
  protocolo?: string;
  responsavel?: string;
  search?: string;
  dateFrom?: string;
  dateTo?: string;
  minVidas?: number;
  maxVidas?: number;
};

export type SessionUser = {
  userId: string;
  username: string;
  email: string;
  slug: string;
  role: AdminRole;
  expiresAt: number;
};
