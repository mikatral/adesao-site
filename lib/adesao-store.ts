import { mkdir, readFile, writeFile } from 'fs/promises';
import { dirname, join } from 'path';
import { randomUUID } from 'crypto';
import type { Colaborador, Empresa, EnvioModo } from '@/types/domain';
import type {
  AdesaoAttachment,
  AdesaoTask,
  AdminRole,
  AuditAction,
  AuditEntry,
  CnpjReportItem,
  DashboardMetrics,
  TaskFilters,
  TaskListItem,
  TaskStatus,
} from '@/types/admin';
import { onlyDigits } from '@/lib/validation';

type StoreSchema = {
  version: 1;
  adesoes: AdesaoTask[];
};

type CreateAttachmentInput = {
  kind: 'pdf' | 'excel';
  fileName: string;
  contentType: string;
  buffer: Buffer;
};

type CreateTaskInput = {
  empresa: Empresa;
  colaboradores: Colaborador[];
  envioModo: EnvioModo;
  attachments?: CreateAttachmentInput[];
};

const DATA_DIR = join(process.cwd(), 'data');
const UPLOADS_DIR = join(DATA_DIR, 'uploads');
const STORE_FILE = join(DATA_DIR, 'adesoes-store.json');
const APP_TZ = process.env.APP_TZ || 'America/Sao_Paulo';

let writeQueue: Promise<unknown> = Promise.resolve();

function withWriteLock<T>(fn: () => Promise<T>): Promise<T> {
  const operation = writeQueue.then(fn, fn);
  writeQueue = operation.then(
    () => undefined,
    () => undefined
  );
  return operation;
}

function nowIso(): string {
  return new Date().toISOString();
}

function toWallDate(value: string | Date, timeZone = APP_TZ): Date {
  const date = typeof value === 'string' ? new Date(value) : value;
  return new Date(date.toLocaleString('en-US', { timeZone }));
}

function dayKeyInTz(value: string | Date): string {
  const date = toWallDate(value);
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function startOfDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate(), 0, 0, 0, 0);
}

function startOfWeek(date: Date): Date {
  const copy = new Date(date);
  const day = copy.getDay();
  const diffToMonday = day === 0 ? 6 : day - 1;
  copy.setDate(copy.getDate() - diffToMonday);
  copy.setHours(0, 0, 0, 0);
  return copy;
}

function startOfMonth(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), 1, 0, 0, 0, 0);
}

function startOfYear(date: Date): Date {
  return new Date(date.getFullYear(), 0, 1, 0, 0, 0, 0);
}

function sanitizeFileName(value: string): string {
  return value.replace(/[^a-zA-Z0-9._-]/g, '_');
}

function createAuditEntry(input: {
  actor: string;
  role: AdminRole | 'sistema';
  action: AuditAction;
  note?: string;
}): AuditEntry {
  return {
    id: randomUUID(),
    at: nowIso(),
    actor: input.actor,
    role: input.role,
    action: input.action,
    note: input.note,
  };
}

function buildProtocol(createdAt: Date): string {
  const wall = toWallDate(createdAt);
  const yyyy = wall.getFullYear();
  const mm = String(wall.getMonth() + 1).padStart(2, '0');
  const dd = String(wall.getDate()).padStart(2, '0');
  const rand = randomUUID().slice(0, 8).toUpperCase();
  return `ADS-${yyyy}${mm}${dd}-${rand}`;
}

function isPendingStatus(status: TaskStatus): boolean {
  return status !== 'email_enviado';
}

function toListItem(task: AdesaoTask): TaskListItem {
  return {
    id: task.id,
    protocolo: task.protocolo,
    createdAt: task.createdAt,
    empresa: task.empresa,
    totalVidas: task.totalVidas,
    status: task.status,
    reviewedBy: task.reviewedBy,
    envioModo: task.envioModo,
    emailSentAt: task.emailSentAt,
    hasAttachments: task.attachments.length > 0,
  };
}

async function ensureStore(): Promise<void> {
  await mkdir(DATA_DIR, { recursive: true });
  await mkdir(UPLOADS_DIR, { recursive: true });

  try {
    await readFile(STORE_FILE, 'utf8');
  } catch {
    const empty: StoreSchema = { version: 1, adesoes: [] };
    await writeFile(STORE_FILE, JSON.stringify(empty, null, 2), 'utf8');
  }
}

async function readStore(): Promise<StoreSchema> {
  await ensureStore();
  const content = await readFile(STORE_FILE, 'utf8');

  try {
    const parsed = JSON.parse(content) as StoreSchema;
    if (!parsed || !Array.isArray(parsed.adesoes)) {
      return { version: 1, adesoes: [] };
    }
    return { version: 1, adesoes: parsed.adesoes };
  } catch {
    return { version: 1, adesoes: [] };
  }
}

async function writeStore(data: StoreSchema): Promise<void> {
  await ensureStore();
  await writeFile(STORE_FILE, JSON.stringify(data, null, 2), 'utf8');
}

function applyFilters(tasks: AdesaoTask[], filters: TaskFilters = {}): AdesaoTask[] {
  const search = filters.search?.trim().toLowerCase();
  const cnpjDigits = onlyDigits(filters.cnpj || '');
  const empresa = filters.empresa?.trim().toLowerCase();
  const email = filters.email?.trim().toLowerCase();
  const protocolo = filters.protocolo?.trim().toLowerCase();
  const responsavel = filters.responsavel?.trim().toLowerCase();
  const minVidas = Number.isFinite(filters.minVidas) ? Number(filters.minVidas) : undefined;
  const maxVidas = Number.isFinite(filters.maxVidas) ? Number(filters.maxVidas) : undefined;

  const dateFrom = filters.dateFrom ? new Date(`${filters.dateFrom}T00:00:00`) : undefined;
  const dateTo = filters.dateTo ? new Date(`${filters.dateTo}T23:59:59`) : undefined;

  return tasks.filter((task) => {
    if (filters.bucket === 'pendentes' && !isPendingStatus(task.status)) return false;
    if (filters.bucket === 'concluidas' && task.status !== 'email_enviado') return false;

    if (filters.status && task.status !== filters.status) return false;

    if (cnpjDigits && !onlyDigits(task.empresa.cnpj).includes(cnpjDigits)) return false;
    if (empresa && !task.empresa.razaoSocial.toLowerCase().includes(empresa)) return false;
    if (email && !task.empresa.email.toLowerCase().includes(email)) return false;
    if (protocolo && !task.protocolo.toLowerCase().includes(protocolo)) return false;
    if (responsavel && !(task.reviewedBy || '').toLowerCase().includes(responsavel)) return false;

    if (typeof minVidas === 'number' && task.totalVidas < minVidas) return false;
    if (typeof maxVidas === 'number' && task.totalVidas > maxVidas) return false;

    if (dateFrom || dateTo) {
      const created = new Date(task.createdAt);
      if (dateFrom && created < dateFrom) return false;
      if (dateTo && created > dateTo) return false;
    }

    if (search) {
      const haystack = [
        task.empresa.razaoSocial,
        task.empresa.cnpj,
        task.protocolo,
        task.empresa.email,
        task.empresa.atendente,
      ]
        .join(' ')
        .toLowerCase();

      if (!haystack.includes(search)) return false;
    }

    return true;
  });
}

export async function createAdesaoTask(input: CreateTaskInput): Promise<AdesaoTask> {
  return withWriteLock(async () => {
    const store = await readStore();
    const createdAt = new Date();
    const id = randomUUID();

    const attachments: AdesaoAttachment[] = [];
    if (input.attachments?.length) {
      const baseDir = join(UPLOADS_DIR, id);
      await mkdir(baseDir, { recursive: true });

      for (const item of input.attachments) {
        const attachmentId = randomUUID();
        const safeName = sanitizeFileName(item.fileName || `${item.kind}.bin`);
        const storedName = `${attachmentId}-${safeName}`;
        const fullPath = join(baseDir, storedName);

        await mkdir(dirname(fullPath), { recursive: true });
        await writeFile(fullPath, item.buffer);

        attachments.push({
          id: attachmentId,
          kind: item.kind,
          originalName: item.fileName,
          storagePath: fullPath,
          contentType: item.contentType,
          size: item.buffer.length,
        });
      }
    }

    const task: AdesaoTask = {
      id,
      protocolo: buildProtocol(createdAt),
      createdAt: createdAt.toISOString(),
      updatedAt: createdAt.toISOString(),
      empresa: input.empresa,
      colaboradores: input.colaboradores,
      totalVidas: input.colaboradores.length,
      envioModo: input.envioModo,
      attachments,
      status: 'pendente',
      observacoesInternas: '',
      audit: [
        createAuditEntry({
          actor: 'sistema',
          role: 'sistema',
          action: 'adesao_criada',
          note: `Adesao recebida via modo ${input.envioModo}`,
        }),
      ],
    };

    store.adesoes.push(task);
    await writeStore(store);
    return task;
  });
}

export async function listAdesaoTasks(filters: TaskFilters = {}): Promise<AdesaoTask[]> {
  const store = await readStore();
  const filtered = applyFilters(store.adesoes, filters);
  return filtered.sort((a, b) => +new Date(b.createdAt) - +new Date(a.createdAt));
}

export async function listAdesaoTaskItems(filters: TaskFilters = {}): Promise<TaskListItem[]> {
  const tasks = await listAdesaoTasks(filters);
  return tasks.map(toListItem);
}

export async function getAdesaoTaskById(id: string): Promise<AdesaoTask | null> {
  const store = await readStore();
  return store.adesoes.find((task) => task.id === id) ?? null;
}

export async function updateTaskStatus(args: {
  id: string;
  status: TaskStatus;
  actor: string;
  role: AdminRole;
  note?: string;
}): Promise<AdesaoTask | null> {
  return withWriteLock(async () => {
    const store = await readStore();
    const index = store.adesoes.findIndex((task) => task.id === args.id);
    if (index < 0) return null;

    const current = store.adesoes[index];
    const now = nowIso();
    const fromStatus = current.status;
    const changeNote = args.note
      ? `${args.note} (de ${fromStatus} para ${args.status})`
      : `Status alterado de ${fromStatus} para ${args.status}`;

    const updated: AdesaoTask = {
      ...current,
      status: args.status,
      updatedAt: now,
      reviewedBy: args.actor,
      reviewedAt: now,
      approvedBy: args.status === 'aprovado' ? args.actor : current.approvedBy,
      approvedAt: args.status === 'aprovado' ? now : current.approvedAt,
      audit: [
        ...current.audit,
        createAuditEntry({
          actor: args.actor,
          role: args.role,
          action: args.status === 'aprovado' ? 'aprovado' : 'status_alterado',
          note: changeNote,
        }),
      ],
    };

    store.adesoes[index] = updated;
    await writeStore(store);
    return updated;
  });
}

export async function appendTaskAudit(args: {
  id: string;
  actor: string;
  role: AdminRole | 'sistema';
  action: AuditAction;
  note?: string;
}): Promise<AdesaoTask | null> {
  return withWriteLock(async () => {
    const store = await readStore();
    const index = store.adesoes.findIndex((task) => task.id === args.id);
    if (index < 0) return null;

    const current = store.adesoes[index];
    const updated: AdesaoTask = {
      ...current,
      updatedAt: nowIso(),
      audit: [
        ...current.audit,
        createAuditEntry({
          actor: args.actor,
          role: args.role,
          action: args.action,
          note: args.note,
        }),
      ],
    };

    store.adesoes[index] = updated;
    await writeStore(store);
    return updated;
  });
}

export async function updateTaskObservacoes(args: {
  id: string;
  observacoesInternas: string;
  actor: string;
  role: AdminRole;
}): Promise<AdesaoTask | null> {
  return withWriteLock(async () => {
    const store = await readStore();
    const index = store.adesoes.findIndex((task) => task.id === args.id);
    if (index < 0) return null;

    const current = store.adesoes[index];
    const updated: AdesaoTask = {
      ...current,
      observacoesInternas: args.observacoesInternas,
      updatedAt: nowIso(),
      audit: [
        ...current.audit,
        createAuditEntry({
          actor: args.actor,
          role: args.role,
          action: 'observacao_atualizada',
          note: 'Observacoes internas atualizadas',
        }),
      ],
    };

    store.adesoes[index] = updated;
    await writeStore(store);
    return updated;
  });
}

export async function updateTaskDados(args: {
  id: string;
  empresa?: Empresa;
  colaboradores?: Colaborador[];
  actor: string;
  role: AdminRole;
  note?: string;
}): Promise<AdesaoTask | null> {
  return withWriteLock(async () => {
    const store = await readStore();
    const index = store.adesoes.findIndex((task) => task.id === args.id);
    if (index < 0) return null;

    const current = store.adesoes[index];
    const nextEmpresa = args.empresa ? { ...args.empresa } : current.empresa;
    const nextColaboradores = args.colaboradores ? [...args.colaboradores] : current.colaboradores;
    const now = nowIso();

    const updated: AdesaoTask = {
      ...current,
      empresa: nextEmpresa,
      colaboradores: nextColaboradores,
      totalVidas: nextColaboradores.length,
      updatedAt: now,
      audit: [
        ...current.audit,
        createAuditEntry({
          actor: args.actor,
          role: args.role,
          action: 'dados_corrigidos',
          note: args.note || 'Dados da adesao corrigidos durante a conferencia',
        }),
      ],
    };

    store.adesoes[index] = updated;
    await writeStore(store);
    return updated;
  });
}

export async function markTaskEmailSent(args: {
  id: string;
  actor: string;
  role: AdminRole;
  messageId: string;
  note?: string;
}): Promise<AdesaoTask | null> {
  return withWriteLock(async () => {
    const store = await readStore();
    const index = store.adesoes.findIndex((task) => task.id === args.id);
    if (index < 0) return null;

    const current = store.adesoes[index];
    const now = nowIso();

    const updated: AdesaoTask = {
      ...current,
      status: 'email_enviado',
      updatedAt: now,
      reviewedBy: current.reviewedBy || args.actor,
      reviewedAt: current.reviewedAt || now,
      approvedBy: current.approvedBy || args.actor,
      approvedAt: current.approvedAt || now,
      emailSentAt: now,
      emailMessageId: args.messageId,
      audit: [
        ...current.audit,
        createAuditEntry({
          actor: args.actor,
          role: args.role,
          action: 'email_enviado',
          note: args.note || `E-mail enviado com messageId ${args.messageId}`,
        }),
      ],
    };

    store.adesoes[index] = updated;
    await writeStore(store);
    return updated;
  });
}

export async function readTaskAttachment(taskId: string, attachmentId: string) {
  const task = await getAdesaoTaskById(taskId);
  if (!task) return null;

  const attachment = task.attachments.find((item) => item.id === attachmentId);
  if (!attachment) return null;

  const buffer = await readFile(attachment.storagePath);
  return { task, attachment, buffer };
}

export async function buildDashboardMetrics(): Promise<DashboardMetrics> {
  const store = await readStore();
  const tasks = store.adesoes;

  const now = toWallDate(new Date());
  const todayStart = startOfDay(now);
  const weekStart = startOfWeek(now);
  const monthStart = startOfMonth(now);
  const yearStart = startOfYear(now);

  let vendasHoje = 0;
  let vendasSemana = 0;
  let vendasMes = 0;
  let vendasAno = 0;
  let totalVidasMes = 0;

  const cnpjMap = new Map<string, { cnpj: string; razaoSocial: string; vidas: number }>();
  const todayKey = dayKeyInTz(now);

  let adesoesConcluidasHoje = 0;

  for (const task of tasks) {
    const created = toWallDate(task.createdAt);
    if (created >= todayStart) vendasHoje += 1;
    if (created >= weekStart) vendasSemana += 1;
    if (created >= monthStart) {
      vendasMes += 1;
      totalVidasMes += task.totalVidas;

      const key = onlyDigits(task.empresa.cnpj);
      const current = cnpjMap.get(key) || {
        cnpj: task.empresa.cnpj,
        razaoSocial: task.empresa.razaoSocial,
        vidas: 0,
      };
      current.vidas += task.totalVidas;
      cnpjMap.set(key, current);
    }
    if (created >= yearStart) vendasAno += 1;

    if (task.status === 'email_enviado' && task.emailSentAt && dayKeyInTz(task.emailSentAt) === todayKey) {
      adesoesConcluidasHoje += 1;
    }
  }

  const adesoesPendentes = tasks.filter((task) => isPendingStatus(task.status)).length;

  const cnpjMaiorVolumeMes = [...cnpjMap.values()].sort((a, b) => b.vidas - a.vidas)[0] || null;

  return {
    vendasHoje,
    vendasSemana,
    vendasMes,
    vendasAno,
    adesoesPendentes,
    adesoesConcluidasHoje,
    totalVidasMes,
    mediaVidasPorAdesao: vendasMes ? Number((totalVidasMes / vendasMes).toFixed(2)) : 0,
    cnpjMaiorVolumeMes,
  };
}

export async function buildCnpjReport(filters: TaskFilters = {}): Promise<CnpjReportItem[]> {
  const tasks = await listAdesaoTasks({ ...filters, bucket: 'todas' });
  const map = new Map<string, CnpjReportItem>();

  for (const task of tasks) {
    const key = onlyDigits(task.empresa.cnpj) || task.empresa.cnpj;
    const current = map.get(key) || {
      cnpj: task.empresa.cnpj,
      razaoSocial: task.empresa.razaoSocial,
      totalAdesoes: 0,
      totalVidas: 0,
      mediaVidasPorAdesao: 0,
      mediaVidasPorCnpj: 0,
    };

    current.totalAdesoes += 1;
    current.totalVidas += task.totalVidas;
    current.mediaVidasPorAdesao = Number((current.totalVidas / current.totalAdesoes).toFixed(2));
    current.mediaVidasPorCnpj = current.mediaVidasPorAdesao;

    map.set(key, current);
  }

  return [...map.values()].sort((a, b) => b.totalVidas - a.totalVidas);
}

export async function getPendingCount(): Promise<number> {
  const store = await readStore();
  return store.adesoes.filter((task) => isPendingStatus(task.status)).length;
}

export function summarizeTask(task: AdesaoTask): TaskListItem {
  return toListItem(task);
}
