import { NextResponse } from 'next/server';
import {
  createTarefa,
  listTarefasForSession,
  type TarefaListFilters,
  type TarefaPrioridade,
  type TarefaStatus,
} from '@/lib/adesao-db';
import { requireApiSession } from '@/lib/admin-guard';

export const runtime = 'nodejs';

function toBoolean(value: string | null): boolean | undefined {
  if (!value) return undefined;
  if (value === '1' || value.toLowerCase() === 'true') return true;
  if (value === '0' || value.toLowerCase() === 'false') return false;
  return undefined;
}

function parseStatus(value: string | null): TarefaStatus | undefined {
  if (value === 'pendente' || value === 'em_andamento' || value === 'concluida' || value === 'cancelada') {
    return value;
  }
  return undefined;
}

function parsePrioridade(value: string | null): TarefaPrioridade | undefined {
  if (value === 'baixa' || value === 'media' || value === 'alta' || value === 'urgente') {
    return value;
  }
  return undefined;
}

function parseFilters(url: URL): TarefaListFilters {
  return {
    adesaoId: url.searchParams.get('adesaoId') || undefined,
    status: parseStatus(url.searchParams.get('status')),
    responsavelId: url.searchParams.get('responsavelId') || undefined,
    prioridade: parsePrioridade(url.searchParams.get('prioridade')),
    dateFrom: url.searchParams.get('dateFrom') || undefined,
    dateTo: url.searchParams.get('dateTo') || undefined,
    search: url.searchParams.get('search') || undefined,
    mineOnly: toBoolean(url.searchParams.get('mineOnly')),
  };
}

export async function GET(req: Request) {
  const { error, session } = await requireApiSession(req, 'leitura');
  if (error) return error;

  const url = new URL(req.url);
  const filters = parseFilters(url);
  if (session.role === 'comercial') filters.mineOnly = true;

  const tarefas = listTarefasForSession(session, filters);

  return NextResponse.json({
    ok: true,
    total: tarefas.length,
    filters,
    tarefas,
    generatedAt: new Date().toISOString(),
  });
}

export async function POST(req: Request) {
  const { error, session } = await requireApiSession(req, 'comercial');
  if (error) return error;

  if (session.role === 'leitura') {
    return NextResponse.json({ error: 'Perfil leitura nao pode criar tarefas.' }, { status: 403 });
  }

  const body = (await req.json().catch(() => null)) as
    | {
        adesaoId?: string;
        titulo?: string;
        descricao?: string;
        prioridade?: TarefaPrioridade;
        status?: TarefaStatus;
        responsavelId?: string | null;
        prazo?: string | null;
      }
    | null;

  const adesaoId = String(body?.adesaoId || '').trim();
  const titulo = String(body?.titulo || '').trim();

  if (!adesaoId || !titulo) {
    return NextResponse.json({ error: 'adesaoId e titulo sao obrigatorios.' }, { status: 400 });
  }

  const requestedResponsavel =
    typeof body?.responsavelId === 'string' ? body.responsavelId.trim() : body?.responsavelId;

  if (session.role === 'comercial' && requestedResponsavel && requestedResponsavel !== session.userId) {
    return NextResponse.json(
      { error: 'Comercial so pode atribuir tarefa para si mesmo.' },
      { status: 403 }
    );
  }

  try {
    const tarefa = createTarefa({
      adesaoId,
      titulo,
      descricao: body?.descricao,
      prioridade: body?.prioridade,
      status: body?.status,
      responsavelId: requestedResponsavel || null,
      prazo: body?.prazo || null,
      criadoPorId: session.userId,
    });

    return NextResponse.json({ ok: true, tarefa }, { status: 201 });
  } catch (createError) {
    return NextResponse.json(
      { error: createError instanceof Error ? createError.message : 'Falha ao criar tarefa.' },
      { status: 400 }
    );
  }
}
