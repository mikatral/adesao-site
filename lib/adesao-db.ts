import { randomBytes, randomUUID } from 'crypto';
import { getInternalDb } from '@/lib/internal-db';
import { onlyDigits } from '@/lib/validation';
import type { SessionUser } from '@/types/admin';
import type { Colaborador, Empresa, EnvioModo } from '@/types/domain';

export type AdesaoOrigem = 'iniciada_por_vendedor' | 'site_publico';
export type AdesaoStatus =
  | 'aguardando_preenchimento'
  | 'nao_atribuida'
  | 'assumida'
  | 'em_atendimento'
  | 'pendente_conferencia'
  | 'em_analise'
  | 'aprovado'
  | 'email_enviado';

export type TarefaStatus = 'pendente' | 'em_andamento' | 'concluida' | 'cancelada';
export type TarefaPrioridade = 'baixa' | 'media' | 'alta' | 'urgente';

export type AdesaoAnexoInfo = {
  kind: 'pdf' | 'excel';
  originalName: string;
  contentType: string;
  size: number;
};

export type AdesaoRegistro = {
  id: string;
  protocolo: string;
  origem: AdesaoOrigem;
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
  envioModo: EnvioModo;
  anexos: AdesaoAnexoInfo[];
  linkToken: string | null;
  dataEnvioCliente: string | null;
  criadoPor: { id: string; nome: string } | null;
  vendedor: { id: string; nome: string } | null;
  responsavelAtual: { id: string; nome: string } | null;
  ultimoMovimentoPor: { id: string; nome: string } | null;
  createdAt: string;
  updatedAt: string;
};

export type HistoricoAdesaoRegistro = {
  id: string;
  adesaoId: string;
  acao: string;
  descricao: string;
  usuario: { id: string; nome: string } | null;
  createdAt: string;
};

export type AdesaoDetalhes = {
  adesao: AdesaoRegistro;
  colaboradores: Colaborador[];
  historico: HistoricoAdesaoRegistro[];
  tarefas: TarefaRegistro[];
};

export type AdesaoListFilters = {
  status?: string;
  origem?: AdesaoOrigem;
  cnpj?: string;
  razaoSocial?: string;
  search?: string;
  dateFrom?: string;
  dateTo?: string;
  vendedorId?: string;
  mineOnly?: boolean;
};

export type TarefaRegistro = {
  id: string;
  adesaoId: string;
  titulo: string;
  descricao: string;
  status: TarefaStatus;
  prioridade: TarefaPrioridade;
  responsavel: { id: string; nome: string } | null;
  criadoPor: { id: string; nome: string } | null;
  prazo: string | null;
  createdAt: string;
  updatedAt: string;
  adesao: {
    id: string;
    protocolo: string;
    cnpj: string;
    razaoSocial: string;
    status: string;
    origem: AdesaoOrigem;
    vendedorId: string | null;
  };
};

export type TarefaListFilters = {
  adesaoId?: string;
  status?: TarefaStatus;
  responsavelId?: string;
  prioridade?: TarefaPrioridade;
  dateFrom?: string;
  dateTo?: string;
  search?: string;
  mineOnly?: boolean;
};

export type AssumirAdesaoResult =
  | { ok: true; adesao: AdesaoRegistro }
  | {
      ok: false;
      reason: 'not_found' | 'already_assumed';
      current?: { vendedor: string; responsavel: string; status: string };
    };

type AdesaoRow = {
  id: string;
  cnpj: string | null;
  razao_social: string | null;
  email: string | null;
  telefone: string | null;
  cidade: string | null;
  uf: string | null;
  cep: string | null;
  atendente: string | null;
  quantidade_vidas: number;
  origem: AdesaoOrigem;
  status: string;
  criado_por: string | null;
  vendedor_id: string | null;
  responsavel_atual: string | null;
  ultimo_movimento_por: string | null;
  link_token: string | null;
  envio_modo: EnvioModo;
  anexos_json: string | null;
  data_envio_cliente: string | null;
  created_at: string;
  updated_at: string;
  criado_por_nome: string | null;
  vendedor_nome: string | null;
  responsavel_atual_nome: string | null;
  ultimo_movimento_por_nome: string | null;
};

type ColaboradorRow = {
  nome: string;
  cpf: string;
  data_nascimento: string;
  nome_mae: string | null;
};

type HistoricoRow = {
  id: string;
  adesao_id: string;
  acao: string;
  descricao: string;
  usuario_id: string | null;
  usuario_nome: string | null;
  created_at: string;
};

type TarefaRow = {
  id: string;
  adesao_id: string;
  titulo: string;
  descricao: string | null;
  status: TarefaStatus;
  prioridade: TarefaPrioridade;
  responsavel_id: string | null;
  criado_por: string | null;
  prazo: string | null;
  created_at: string;
  updated_at: string;
  responsavel_nome: string | null;
  criado_por_nome: string | null;
  adesao_status: string;
  adesao_origem: AdesaoOrigem;
  adesao_cnpj: string | null;
  adesao_razao_social: string | null;
  adesao_created_at: string;
  adesao_vendedor_id: string | null;
};

type MinimalAdesaoByToken = {
  id: string;
  status: string;
  criado_por: string | null;
  vendedor_id: string | null;
  responsavel_atual: string | null;
  ultimo_movimento_por: string | null;
};

type AssumirAdesaoRow = {
  id: string;
  status: string;
  vendedor_id: string | null;
  vendedor_nome: string | null;
  responsavel_atual: string | null;
  responsavel_nome: string | null;
};

function nowIso(): string {
  return new Date().toISOString();
}

function normalizeEmpresa(input: Empresa) {
  return {
    razaoSocial: (input.razaoSocial || '').trim(),
    cnpj: (input.cnpj || '').trim(),
    email: (input.email || '').trim(),
    telefone: (input.telefone || '').trim(),
    cidade: (input.cidade || '').trim(),
    uf: (input.uf || '').trim(),
    cep: (input.cep || '').trim(),
    atendente: (input.atendente || '').trim(),
  };
}

function normalizeColaborador(item: Colaborador): Colaborador {
  return {
    nome: (item.nome || '').trim(),
    cpf: (item.cpf || '').trim(),
    dataNascimento: (item.dataNascimento || '').trim(),
    nomeMae: (item.nomeMae || '').trim(),
  };
}

function toProtocol(id: string, createdAt: string): string {
  const date = new Date(createdAt);
  if (Number.isNaN(+date)) {
    return `ADS-${id.slice(0, 8).toUpperCase()}`;
  }

  const yyyy = date.getFullYear();
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const dd = String(date.getDate()).padStart(2, '0');
  return `ADS-${yyyy}${mm}${dd}-${id.slice(0, 8).toUpperCase()}`;
}

function parseAnexos(raw: string | null): AdesaoAnexoInfo[] {
  if (!raw) return [];

  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];

    return parsed
      .map((item) => {
        if (!item || typeof item !== 'object') return null;
        const record = item as Record<string, unknown>;
        const kind = record.kind === 'pdf' || record.kind === 'excel' ? record.kind : null;
        if (!kind) return null;

        return {
          kind,
          originalName: String(record.originalName || ''),
          contentType: String(record.contentType || ''),
          size: Number(record.size || 0),
        } as AdesaoAnexoInfo;
      })
      .filter((item): item is AdesaoAnexoInfo => Boolean(item));
  } catch {
    return [];
  }
}

function toUserRef(id: string | null, nome: string | null): { id: string; nome: string } | null {
  if (!id) return null;
  return { id, nome: nome || '' };
}

function toAdesaoRegistro(row: AdesaoRow): AdesaoRegistro {
  return {
    id: row.id,
    protocolo: toProtocol(row.id, row.created_at),
    origem: row.origem,
    status: row.status,
    cnpj: row.cnpj || '',
    razaoSocial: row.razao_social || '',
    email: row.email || '',
    telefone: row.telefone || '',
    cidade: row.cidade || '',
    uf: row.uf || '',
    cep: row.cep || '',
    atendente: row.atendente || '',
    quantidadeVidas: Number(row.quantidade_vidas || 0),
    envioModo: row.envio_modo,
    anexos: parseAnexos(row.anexos_json),
    linkToken: row.link_token,
    dataEnvioCliente: row.data_envio_cliente,
    criadoPor: toUserRef(row.criado_por, row.criado_por_nome),
    vendedor: toUserRef(row.vendedor_id, row.vendedor_nome),
    responsavelAtual: toUserRef(row.responsavel_atual, row.responsavel_atual_nome),
    ultimoMovimentoPor: toUserRef(row.ultimo_movimento_por, row.ultimo_movimento_por_nome),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapColaboradorRow(row: ColaboradorRow): Colaborador {
  return {
    nome: row.nome,
    cpf: row.cpf,
    dataNascimento: row.data_nascimento,
    nomeMae: row.nome_mae || '',
  };
}

function mapHistoricoRow(row: HistoricoRow): HistoricoAdesaoRegistro {
  return {
    id: row.id,
    adesaoId: row.adesao_id,
    acao: row.acao,
    descricao: row.descricao,
    usuario: row.usuario_id ? { id: row.usuario_id, nome: row.usuario_nome || '' } : null,
    createdAt: row.created_at,
  };
}

function toTarefaStatus(value: unknown): TarefaStatus {
  if (value === 'pendente' || value === 'em_andamento' || value === 'concluida' || value === 'cancelada') {
    return value;
  }
  return 'pendente';
}

function toTarefaPrioridade(value: unknown): TarefaPrioridade {
  if (value === 'baixa' || value === 'media' || value === 'alta' || value === 'urgente') {
    return value;
  }
  return 'media';
}

function toTarefaRegistro(row: TarefaRow): TarefaRegistro {
  return {
    id: row.id,
    adesaoId: row.adesao_id,
    titulo: row.titulo,
    descricao: row.descricao || '',
    status: toTarefaStatus(row.status),
    prioridade: toTarefaPrioridade(row.prioridade),
    responsavel: toUserRef(row.responsavel_id, row.responsavel_nome),
    criadoPor: toUserRef(row.criado_por, row.criado_por_nome),
    prazo: row.prazo,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    adesao: {
      id: row.adesao_id,
      protocolo: toProtocol(row.adesao_id, row.adesao_created_at),
      cnpj: row.adesao_cnpj || '',
      razaoSocial: row.adesao_razao_social || '',
      status: row.adesao_status,
      origem: row.adesao_origem,
      vendedorId: row.adesao_vendedor_id,
    },
  };
}

function selectAdesaoBaseSql(whereClause: string): string {
  return `
    SELECT
      a.*,
      uc.nome AS criado_por_nome,
      uv.nome AS vendedor_nome,
      ur.nome AS responsavel_atual_nome,
      um.nome AS ultimo_movimento_por_nome
    FROM adesoes a
    LEFT JOIN usuarios uc ON uc.id = a.criado_por
    LEFT JOIN usuarios uv ON uv.id = a.vendedor_id
    LEFT JOIN usuarios ur ON ur.id = a.responsavel_atual
    LEFT JOIN usuarios um ON um.id = a.ultimo_movimento_por
    ${whereClause}
  `;
}

function selectTarefasBaseSql(whereClause: string): string {
  return `
    SELECT
      t.*,
      ur.nome AS responsavel_nome,
      uc.nome AS criado_por_nome,
      a.status AS adesao_status,
      a.origem AS adesao_origem,
      a.cnpj AS adesao_cnpj,
      a.razao_social AS adesao_razao_social,
      a.created_at AS adesao_created_at,
      a.vendedor_id AS adesao_vendedor_id
    FROM tarefas t
    INNER JOIN adesoes a ON a.id = t.adesao_id
    LEFT JOIN usuarios ur ON ur.id = t.responsavel_id
    LEFT JOIN usuarios uc ON uc.id = t.criado_por
    ${whereClause}
  `;
}

function getRowById(id: string): AdesaoRow | null {
  const db = getInternalDb();
  const row = db
    .prepare(`${selectAdesaoBaseSql('WHERE a.id = ?')} LIMIT 1`)
    .get(id) as AdesaoRow | undefined;
  return row || null;
}

function generateLinkToken(): string {
  return randomBytes(24).toString('base64url');
}

function generateUniqueLinkToken(): string {
  const db = getInternalDb();

  for (let i = 0; i < 10; i += 1) {
    const token = generateLinkToken();
    const exists = db
      .prepare('SELECT 1 FROM adesoes WHERE link_token = ? LIMIT 1')
      .get(token) as { 1: number } | undefined;
    if (!exists) return token;
  }

  throw new Error('Nao foi possivel gerar token unico para a adesao.');
}

function insertHistorico(params: {
  adesaoId: string;
  acao: string;
  descricao: string;
  usuarioId: string | null;
  createdAt?: string;
}) {
  const db = getInternalDb();
  db.prepare(`
    INSERT INTO historico_adesao (id, adesao_id, acao, descricao, usuario_id, created_at)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(
    randomUUID(),
    params.adesaoId,
    params.acao,
    params.descricao,
    params.usuarioId,
    params.createdAt || nowIso()
  );
}

function replaceColaboradores(adesaoId: string, colaboradores: Colaborador[]) {
  const db = getInternalDb();
  db.prepare('DELETE FROM colaboradores WHERE adesao_id = ?').run(adesaoId);

  if (!colaboradores.length) return;

  const insert = db.prepare(`
    INSERT INTO colaboradores (
      id, adesao_id, nome, cpf, data_nascimento, nome_mae, created_at, updated_at
    )
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const now = nowIso();
  for (const colaboradorRaw of colaboradores) {
    const colaborador = normalizeColaborador(colaboradorRaw);
    insert.run(
      randomUUID(),
      adesaoId,
      colaborador.nome,
      colaborador.cpf,
      colaborador.dataNascimento,
      colaborador.nomeMae || null,
      now,
      now
    );
  }
}

function asAttachmentJson(anexos: AdesaoAnexoInfo[] | undefined): string | null {
  if (!anexos?.length) return null;
  return JSON.stringify(
    anexos.map((item) => ({
      kind: item.kind,
      originalName: item.originalName,
      contentType: item.contentType,
      size: item.size,
    }))
  );
}

function listTarefasByAdesaoId(adesaoId: string): TarefaRegistro[] {
  const db = getInternalDb();
  const rows = db
    .prepare(`${selectTarefasBaseSql('WHERE t.adesao_id = ?')} ORDER BY t.created_at DESC`)
    .all(adesaoId) as TarefaRow[];

  return rows.map(toTarefaRegistro);
}

function getNomeUsuarioPorId(userId: string | null): string {
  if (!userId) return '';
  const db = getInternalDb();
  const row = db.prepare('SELECT nome FROM usuarios WHERE id = ? LIMIT 1').get(userId) as
    | { nome: string }
    | undefined;
  return row?.nome || '';
}

function appendHistorico(params: {
  adesaoId: string;
  acao: string;
  descricao: string;
  usuarioId: string | null;
}) {
  insertHistorico(params);
}

export function canAccessAdesao(session: SessionUser, adesao: AdesaoRegistro): boolean {
  if (session.role === 'admin' || session.role === 'operacional' || session.role === 'leitura') {
    return true;
  }

  if (session.role === 'comercial' && adesao.status === 'nao_atribuida' && !adesao.vendedor) {
    return true;
  }

  if (adesao.vendedor?.id === session.userId) return true;
  if (adesao.criadoPor?.id === session.userId) return true;

  return false;
}

export function createPreAdesaoBySeller(params: {
  sellerId: string;
  sellerName: string;
}): AdesaoRegistro {
  const db = getInternalDb();
  const now = nowIso();
  const id = randomUUID();
  const linkToken = generateUniqueLinkToken();

  const tx = db.transaction(() => {
    db.prepare(`
      INSERT INTO adesoes (
        id, cnpj, razao_social, email, telefone, cidade, uf, cep, atendente,
        quantidade_vidas, origem, status, criado_por, vendedor_id, responsavel_atual,
        ultimo_movimento_por, link_token, envio_modo, anexos_json, data_envio_cliente,
        created_at, updated_at
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      id,
      null,
      null,
      null,
      null,
      null,
      null,
      null,
      null,
      0,
      'iniciada_por_vendedor',
      'aguardando_preenchimento',
      params.sellerId,
      params.sellerId,
      params.sellerId,
      params.sellerId,
      linkToken,
      'form',
      null,
      null,
      now,
      now
    );

    insertHistorico({
      adesaoId: id,
      acao: 'pre_registro_criado',
      descricao: `Pre-registro criado por ${params.sellerName}.`,
      usuarioId: params.sellerId,
      createdAt: now,
    });
  });

  tx();

  const created = getAdesaoById(id);
  if (!created) {
    throw new Error('Falha ao criar pre-registro de adesao.');
  }

  return created;
}

export function createPublicAdesao(params: {
  empresa: Empresa;
  colaboradores: Colaborador[];
  envioModo: EnvioModo;
  anexos?: AdesaoAnexoInfo[];
}): AdesaoRegistro {
  const db = getInternalDb();
  const now = nowIso();
  const id = randomUUID();
  const empresa = normalizeEmpresa(params.empresa);
  const colaboradores = params.colaboradores.map(normalizeColaborador);
  const anexosJson = asAttachmentJson(params.anexos);

  const tx = db.transaction(() => {
    db.prepare(`
      INSERT INTO adesoes (
        id, cnpj, razao_social, email, telefone, cidade, uf, cep, atendente,
        quantidade_vidas, origem, status, criado_por, vendedor_id, responsavel_atual,
        ultimo_movimento_por, link_token, envio_modo, anexos_json, data_envio_cliente,
        created_at, updated_at
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      id,
      empresa.cnpj,
      empresa.razaoSocial,
      empresa.email,
      empresa.telefone,
      empresa.cidade || null,
      empresa.uf || null,
      empresa.cep || null,
      empresa.atendente,
      colaboradores.length,
      'site_publico',
      'nao_atribuida',
      null,
      null,
      null,
      null,
      null,
      params.envioModo,
      anexosJson,
      now,
      now,
      now
    );

    replaceColaboradores(id, colaboradores);

    insertHistorico({
      adesaoId: id,
      acao: 'adesao_recebida_site_publico',
      descricao: `Adesao recebida pelo site publico (${params.envioModo}) e enviada para fila nao atribuida.`,
      usuarioId: null,
      createdAt: now,
    });
  });

  tx();

  const created = getAdesaoById(id);
  if (!created) {
    throw new Error('Falha ao criar adesao publica.');
  }

  return created;
}

export function completeAdesaoByLinkToken(params: {
  linkToken: string;
  empresa: Empresa;
  colaboradores: Colaborador[];
  envioModo: EnvioModo;
  anexos?: AdesaoAnexoInfo[];
}):
  | { ok: true; adesao: AdesaoRegistro }
  | { ok: false; reason: 'not_found' | 'invalid_status' } {
  const db = getInternalDb();
  const now = nowIso();
  const empresa = normalizeEmpresa(params.empresa);
  const colaboradores = params.colaboradores.map(normalizeColaborador);
  const anexosJson = asAttachmentJson(params.anexos);

  const existing = db
    .prepare(
      'SELECT id, status, criado_por, vendedor_id, responsavel_atual, ultimo_movimento_por FROM adesoes WHERE link_token = ? LIMIT 1'
    )
    .get(params.linkToken) as MinimalAdesaoByToken | undefined;

  if (!existing) return { ok: false, reason: 'not_found' };
  if (existing.status !== 'aguardando_preenchimento') {
    return { ok: false, reason: 'invalid_status' };
  }

  const movementUserId =
    existing.responsavel_atual ||
    existing.vendedor_id ||
    existing.criado_por ||
    existing.ultimo_movimento_por ||
    null;

  const tx = db.transaction(() => {
    db.prepare(`
      UPDATE adesoes
      SET
        cnpj = ?,
        razao_social = ?,
        email = ?,
        telefone = ?,
        cidade = ?,
        uf = ?,
        cep = ?,
        atendente = ?,
        quantidade_vidas = ?,
        status = ?,
        envio_modo = ?,
        anexos_json = ?,
        data_envio_cliente = ?,
        ultimo_movimento_por = ?,
        updated_at = ?
      WHERE id = ?
    `).run(
      empresa.cnpj,
      empresa.razaoSocial,
      empresa.email,
      empresa.telefone,
      empresa.cidade || null,
      empresa.uf || null,
      empresa.cep || null,
      empresa.atendente,
      colaboradores.length,
      'assumida',
      params.envioModo,
      anexosJson,
      now,
      movementUserId,
      now,
      existing.id
    );

    replaceColaboradores(existing.id, colaboradores);

    insertHistorico({
      adesaoId: existing.id,
      acao: 'cliente_concluiu_preenchimento',
      descricao: `Cliente concluiu preenchimento (${params.envioModo}) com ${colaboradores.length} vidas.`,
      usuarioId: null,
      createdAt: now,
    });
  });

  tx();

  const updated = getAdesaoById(existing.id);
  if (!updated) {
    throw new Error('Falha ao concluir adesao por token.');
  }

  return { ok: true, adesao: updated };
}

export function assumirAdesao(params: {
  adesaoId: string;
  usuarioId: string;
  usuarioNome: string;
  allowReassign: boolean;
}): AssumirAdesaoResult {
  const db = getInternalDb();
  const now = nowIso();

  const tx = db.transaction(() => {
    const current = db
      .prepare(`
        SELECT
          a.id,
          a.status,
          a.vendedor_id,
          a.responsavel_atual,
          uv.nome AS vendedor_nome,
          ur.nome AS responsavel_nome
        FROM adesoes a
        LEFT JOIN usuarios uv ON uv.id = a.vendedor_id
        LEFT JOIN usuarios ur ON ur.id = a.responsavel_atual
        WHERE a.id = ?
        LIMIT 1
      `)
      .get(params.adesaoId) as AssumirAdesaoRow | undefined;

    if (!current) {
      return { ok: false, reason: 'not_found' } as AssumirAdesaoResult;
    }

    if (!params.allowReassign) {
      const update = db.prepare(`
        UPDATE adesoes
        SET
          vendedor_id = ?,
          responsavel_atual = ?,
          status = CASE
            WHEN status = 'nao_atribuida' THEN 'assumida'
            WHEN status = 'aguardando_preenchimento' THEN 'assumida'
            ELSE status
          END,
          ultimo_movimento_por = ?,
          updated_at = ?
        WHERE
          id = ?
          AND vendedor_id IS NULL
          AND responsavel_atual IS NULL
          AND status = 'nao_atribuida'
      `).run(params.usuarioId, params.usuarioId, params.usuarioId, now, params.adesaoId);

      if (update.changes === 0) {
        const currentVendedor =
          current.vendedor_nome || (current.vendedor_id ? `ID ${current.vendedor_id}` : '-');
        const currentResponsavel =
          current.responsavel_nome ||
          (current.responsavel_atual ? `ID ${current.responsavel_atual}` : '-');

        return {
          ok: false,
          reason: 'already_assumed',
          current: {
            vendedor: currentVendedor,
            responsavel: currentResponsavel,
            status: current.status,
          },
        } as AssumirAdesaoResult;
      }

      appendHistorico({
        adesaoId: params.adesaoId,
        acao: 'adesao_assumida',
        descricao: `Venda assumida por ${params.usuarioNome}.`,
        usuarioId: params.usuarioId,
      });
    } else {
      const oldResponsavelNome =
        current.responsavel_nome ||
        (current.responsavel_atual ? `ID ${current.responsavel_atual}` : 'sem responsavel');

      db.prepare(`
        UPDATE adesoes
        SET
          vendedor_id = ?,
          responsavel_atual = ?,
          status = CASE
            WHEN status = 'nao_atribuida' THEN 'assumida'
            WHEN status = 'aguardando_preenchimento' THEN 'assumida'
            ELSE status
          END,
          ultimo_movimento_por = ?,
          updated_at = ?
        WHERE id = ?
      `).run(params.usuarioId, params.usuarioId, params.usuarioId, now, params.adesaoId);

      appendHistorico({
        adesaoId: params.adesaoId,
        acao: 'responsavel_alterado',
        descricao: `Responsavel alterado de ${oldResponsavelNome} para ${params.usuarioNome}.`,
        usuarioId: params.usuarioId,
      });
    }

    const updated = getAdesaoById(params.adesaoId);
    if (!updated) {
      return { ok: false, reason: 'not_found' } as AssumirAdesaoResult;
    }

    return { ok: true, adesao: updated } as AssumirAdesaoResult;
  });

  return tx();
}

export function atualizarStatusAdesao(params: {
  adesaoId: string;
  novoStatus: string;
  usuarioId: string;
  usuarioNome: string;
}): AdesaoRegistro | null {
  const db = getInternalDb();
  const current = getAdesaoById(params.adesaoId);
  if (!current) return null;
  if (current.status === params.novoStatus) return current;

  const now = nowIso();
  db.prepare(`
    UPDATE adesoes
    SET status = ?, ultimo_movimento_por = ?, updated_at = ?
    WHERE id = ?
  `).run(params.novoStatus, params.usuarioId, now, params.adesaoId);

  appendHistorico({
    adesaoId: params.adesaoId,
    acao: 'status_alterado',
    descricao: `Status alterado de ${current.status} para ${params.novoStatus} por ${params.usuarioNome}.`,
    usuarioId: params.usuarioId,
  });

  return getAdesaoById(params.adesaoId);
}

export function atribuirAdesaoResponsavel(params: {
  adesaoId: string;
  responsavelId: string;
  actorId: string;
  actorName: string;
}): AdesaoRegistro | null {
  const db = getInternalDb();
  const current = getAdesaoById(params.adesaoId);
  if (!current) return null;

  const novoNome = getNomeUsuarioPorId(params.responsavelId) || params.responsavelId;
  const antigoNome = current.responsavelAtual?.nome || 'sem responsavel';
  const now = nowIso();

  db.prepare(`
    UPDATE adesoes
    SET
      vendedor_id = ?,
      responsavel_atual = ?,
      status = CASE
        WHEN status = 'nao_atribuida' THEN 'assumida'
        WHEN status = 'aguardando_preenchimento' THEN 'assumida'
        ELSE status
      END,
      ultimo_movimento_por = ?,
      updated_at = ?
    WHERE id = ?
  `).run(params.responsavelId, params.responsavelId, params.actorId, now, params.adesaoId);

  appendHistorico({
    adesaoId: params.adesaoId,
    acao: 'responsavel_alterado',
    descricao: `Responsavel alterado de ${antigoNome} para ${novoNome} por ${params.actorName}.`,
    usuarioId: params.actorId,
  });

  return getAdesaoById(params.adesaoId);
}

export function getAdesaoById(id: string): AdesaoRegistro | null {
  const row = getRowById(id);
  if (!row) return null;
  return toAdesaoRegistro(row);
}

export function getAdesaoDetailsById(id: string): AdesaoDetalhes | null {
  const db = getInternalDb();
  const row = getRowById(id);
  if (!row) return null;

  const colaboradoresRows = db
    .prepare(
      'SELECT nome, cpf, data_nascimento, nome_mae FROM colaboradores WHERE adesao_id = ? ORDER BY created_at ASC'
    )
    .all(id) as ColaboradorRow[];

  const historicoRows = db
    .prepare(`
      SELECT h.id, h.adesao_id, h.acao, h.descricao, h.usuario_id, h.created_at, u.nome AS usuario_nome
      FROM historico_adesao h
      LEFT JOIN usuarios u ON u.id = h.usuario_id
      WHERE h.adesao_id = ?
      ORDER BY h.created_at DESC
    `)
    .all(id) as HistoricoRow[];

  return {
    adesao: toAdesaoRegistro(row),
    colaboradores: colaboradoresRows.map(mapColaboradorRow),
    historico: historicoRows.map(mapHistoricoRow),
    tarefas: listTarefasByAdesaoId(id),
  };
}

export function listAdesoesForSession(
  session: SessionUser,
  filters: AdesaoListFilters = {}
): AdesaoRegistro[] {
  const db = getInternalDb();
  const rows = db
    .prepare(`${selectAdesaoBaseSql('')} ORDER BY a.created_at DESC`)
    .all() as AdesaoRow[];

  const registros = rows.map(toAdesaoRegistro);
  const mineOnlyDefault = session.role === 'comercial';
  const mineOnly = typeof filters.mineOnly === 'boolean' ? filters.mineOnly : mineOnlyDefault;

  return registros.filter((item) => {
    if (mineOnly) {
      const isMine =
        item.vendedor?.id === session.userId || item.criadoPor?.id === session.userId;
      if (!isMine) return false;
    }

    if (filters.vendedorId && item.vendedor?.id !== filters.vendedorId) return false;
    if (filters.status && item.status !== filters.status) return false;
    if (filters.origem && item.origem !== filters.origem) return false;

    if (filters.cnpj) {
      const cnpjFilter = onlyDigits(filters.cnpj);
      if (cnpjFilter && !onlyDigits(item.cnpj).includes(cnpjFilter)) return false;
    }

    if (filters.razaoSocial) {
      const name = filters.razaoSocial.trim().toLowerCase();
      if (name && !item.razaoSocial.toLowerCase().includes(name)) return false;
    }

    if (filters.search) {
      const needle = filters.search.trim().toLowerCase();
      if (needle) {
        const haystack = [
          item.protocolo,
          item.cnpj,
          item.razaoSocial,
          item.email,
          item.atendente,
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(needle)) return false;
      }
    }

    if (filters.dateFrom) {
      const from = new Date(`${filters.dateFrom}T00:00:00`);
      if (Number.isFinite(+from)) {
        const created = new Date(item.createdAt);
        if (created < from) return false;
      }
    }

    if (filters.dateTo) {
      const to = new Date(`${filters.dateTo}T23:59:59`);
      if (Number.isFinite(+to)) {
        const created = new Date(item.createdAt);
        if (created > to) return false;
      }
    }

    return true;
  });
}

export function listAdesoesNaoAtribuidas(filters: Omit<AdesaoListFilters, 'mineOnly'> = {}) {
  const fakeSession: SessionUser = {
    userId: 'system',
    username: 'system',
    email: 'system@local',
    role: 'admin',
    slug: 'system',
    expiresAt: Date.now(),
  };

  return listAdesoesForSession(fakeSession, {
    ...filters,
    status: 'nao_atribuida',
    mineOnly: false,
  }).filter((item) => !item.vendedor && !item.responsavelAtual);
}

export function createTarefa(params: {
  adesaoId: string;
  titulo: string;
  descricao?: string;
  status?: TarefaStatus;
  prioridade?: TarefaPrioridade;
  responsavelId?: string | null;
  criadoPorId?: string | null;
  prazo?: string | null;
}): TarefaRegistro {
  const db = getInternalDb();
  const now = nowIso();
  const id = randomUUID();

  const titulo = params.titulo.trim();
  if (!titulo) {
    throw new Error('Titulo da tarefa e obrigatorio.');
  }

  const adesao = getAdesaoById(params.adesaoId);
  if (!adesao) {
    throw new Error('Adesao nao encontrada para criar tarefa.');
  }

  const status = params.status || 'pendente';
  const prioridade = params.prioridade || 'media';

  const tx = db.transaction(() => {
    db.prepare(`
      INSERT INTO tarefas (
        id, adesao_id, titulo, descricao, status, prioridade, responsavel_id, criado_por, prazo, created_at, updated_at
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      id,
      params.adesaoId,
      titulo,
      params.descricao?.trim() || null,
      status,
      prioridade,
      params.responsavelId || null,
      params.criadoPorId || null,
      params.prazo || null,
      now,
      now
    );

    const creatorName = getNomeUsuarioPorId(params.criadoPorId || null) || 'sistema';
    appendHistorico({
      adesaoId: params.adesaoId,
      acao: 'tarefa_criada',
      descricao: `Tarefa criada: "${titulo}" por ${creatorName}.`,
      usuarioId: params.criadoPorId || null,
    });

    if (params.responsavelId) {
      const responsavelName = getNomeUsuarioPorId(params.responsavelId);
      appendHistorico({
        adesaoId: params.adesaoId,
        acao: 'tarefa_atribuida',
        descricao: `Tarefa "${titulo}" atribuida para ${responsavelName || params.responsavelId}.`,
        usuarioId: params.criadoPorId || null,
      });
    }
  });

  tx();

  const created = getTarefaById(id);
  if (!created) {
    throw new Error('Falha ao criar tarefa.');
  }

  return created;
}

export function getTarefaById(id: string): TarefaRegistro | null {
  const db = getInternalDb();
  const row = db
    .prepare(`${selectTarefasBaseSql('WHERE t.id = ?')} LIMIT 1`)
    .get(id) as TarefaRow | undefined;
  if (!row) return null;
  return toTarefaRegistro(row);
}

export function listTarefasForSession(
  session: SessionUser,
  filters: TarefaListFilters = {}
): TarefaRegistro[] {
  const db = getInternalDb();
  const rows = db
    .prepare(`${selectTarefasBaseSql('')} ORDER BY t.created_at DESC`)
    .all() as TarefaRow[];

  const tasks = rows.map(toTarefaRegistro);
  const mineOnlyDefault = session.role === 'comercial';
  const mineOnly = typeof filters.mineOnly === 'boolean' ? filters.mineOnly : mineOnlyDefault;

  return tasks.filter((task) => {
    if (mineOnly) {
      const mine =
        task.responsavel?.id === session.userId || task.adesao.vendedorId === session.userId;
      if (!mine) return false;
    }

    if (filters.adesaoId && task.adesaoId !== filters.adesaoId) return false;
    if (filters.status && task.status !== filters.status) return false;
    if (filters.responsavelId && task.responsavel?.id !== filters.responsavelId) return false;
    if (filters.prioridade && task.prioridade !== filters.prioridade) return false;

    if (filters.dateFrom) {
      const from = new Date(`${filters.dateFrom}T00:00:00`);
      if (Number.isFinite(+from) && new Date(task.createdAt) < from) return false;
    }
    if (filters.dateTo) {
      const to = new Date(`${filters.dateTo}T23:59:59`);
      if (Number.isFinite(+to) && new Date(task.createdAt) > to) return false;
    }

    if (filters.search) {
      const search = filters.search.trim().toLowerCase();
      if (search) {
        const haystack = [
          task.titulo,
          task.descricao || '',
          task.adesao.cnpj,
          task.adesao.razaoSocial,
          task.adesao.protocolo,
          task.responsavel?.nome || '',
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(search)) return false;
      }
    }

    return true;
  });
}

export function updateTarefa(params: {
  taskId: string;
  actorId: string;
  actorName: string;
  status?: TarefaStatus;
  prioridade?: TarefaPrioridade;
  titulo?: string;
  descricao?: string;
  responsavelId?: string | null;
  prazo?: string | null;
}): TarefaRegistro | null {
  const db = getInternalDb();
  const current = getTarefaById(params.taskId);
  if (!current) return null;

  const nextStatus = params.status || current.status;
  const nextPrioridade = params.prioridade || current.prioridade;
  const nextTituloRaw = typeof params.titulo === 'string' ? params.titulo.trim() : current.titulo;
  const nextTitulo = nextTituloRaw || current.titulo;
  const nextDescricao =
    typeof params.descricao === 'string' ? params.descricao.trim() : current.descricao;
  const nextResponsavelId =
    typeof params.responsavelId !== 'undefined'
      ? params.responsavelId
      : current.responsavel?.id || null;
  const nextPrazo = typeof params.prazo !== 'undefined' ? params.prazo : current.prazo;

  const tx = db.transaction(() => {
    db.prepare(`
      UPDATE tarefas
      SET
        titulo = ?,
        descricao = ?,
        status = ?,
        prioridade = ?,
        responsavel_id = ?,
        prazo = ?,
        updated_at = ?
      WHERE id = ?
    `).run(
      nextTitulo,
      nextDescricao || null,
      nextStatus,
      nextPrioridade,
      nextResponsavelId || null,
      nextPrazo || null,
      nowIso(),
      params.taskId
    );

    if (current.status !== nextStatus) {
      appendHistorico({
        adesaoId: current.adesaoId,
        acao: nextStatus === 'concluida' ? 'tarefa_concluida' : 'status_alterado',
        descricao:
          nextStatus === 'concluida'
            ? `Tarefa "${current.titulo}" concluida por ${params.actorName}.`
            : `Status da tarefa "${current.titulo}" alterado de ${current.status} para ${nextStatus} por ${params.actorName}.`,
        usuarioId: params.actorId,
      });
    }

    if ((current.responsavel?.id || null) !== (nextResponsavelId || null)) {
      const oldName = current.responsavel?.nome || 'sem responsavel';
      const newName = getNomeUsuarioPorId(nextResponsavelId || null) || 'sem responsavel';
      appendHistorico({
        adesaoId: current.adesaoId,
        acao: 'tarefa_atribuida',
        descricao: `Responsavel da tarefa "${current.titulo}" alterado de ${oldName} para ${newName}.`,
        usuarioId: params.actorId,
      });
    }
  });

  tx();
  return getTarefaById(params.taskId);
}

export function createDefaultTaskForAdesao(params: {
  adesaoId: string;
  responsavelId?: string | null;
}): TarefaRegistro | null {
  const db = getInternalDb();
  const exists = db
    .prepare(
      'SELECT id FROM tarefas WHERE adesao_id = ? AND lower(titulo) = lower(?) LIMIT 1'
    )
    .get(params.adesaoId, 'Aguardando conferencia') as { id: string } | undefined;

  if (exists) {
    return getTarefaById(exists.id);
  }

  return createTarefa({
    adesaoId: params.adesaoId,
    titulo: 'Aguardando conferencia',
    descricao: 'Tarefa gerada automaticamente no recebimento da adesao.',
    status: 'pendente',
    prioridade: 'media',
    responsavelId: params.responsavelId || null,
    criadoPorId: null,
  });
}
