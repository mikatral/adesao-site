import { NextResponse } from 'next/server';
import { getTarefaById, updateTarefa, type TarefaPrioridade, type TarefaStatus } from '@/lib/adesao-db';
import { requireApiSession } from '@/lib/admin-guard';

export const runtime = 'nodejs';

type Params = { id: string };

function parseStatus(value: unknown): TarefaStatus | undefined {
  if (value === 'pendente' || value === 'em_andamento' || value === 'concluida' || value === 'cancelada') {
    return value;
  }
  return undefined;
}

function parsePrioridade(value: unknown): TarefaPrioridade | undefined {
  if (value === 'baixa' || value === 'media' || value === 'alta' || value === 'urgente') {
    return value;
  }
  return undefined;
}

export async function GET(req: Request, context: { params: Promise<Params> }) {
  const { error, session } = await requireApiSession(req, 'leitura');
  if (error) return error;

  const { id } = await context.params;
  const tarefa = getTarefaById(id);
  if (!tarefa) {
    return NextResponse.json({ error: 'Tarefa nao encontrada.' }, { status: 404 });
  }

  if (
    session.role === 'comercial' &&
    tarefa.responsavel?.id !== session.userId &&
    tarefa.adesao.vendedorId !== session.userId
  ) {
    return NextResponse.json({ error: 'Sem permissao para visualizar esta tarefa.' }, { status: 403 });
  }

  return NextResponse.json({ ok: true, tarefa });
}

export async function PATCH(req: Request, context: { params: Promise<Params> }) {
  const { error, session } = await requireApiSession(req, 'comercial');
  if (error) return error;

  if (session.role === 'leitura') {
    return NextResponse.json({ error: 'Perfil leitura nao pode editar tarefas.' }, { status: 403 });
  }

  const { id } = await context.params;
  const current = getTarefaById(id);
  if (!current) {
    return NextResponse.json({ error: 'Tarefa nao encontrada.' }, { status: 404 });
  }

  if (
    session.role === 'comercial' &&
    current.responsavel?.id !== session.userId &&
    current.adesao.vendedorId !== session.userId
  ) {
    return NextResponse.json({ error: 'Sem permissao para editar esta tarefa.' }, { status: 403 });
  }

  const body = (await req.json().catch(() => null)) as
    | {
        status?: TarefaStatus;
        prioridade?: TarefaPrioridade;
        titulo?: string;
        descricao?: string;
        responsavelId?: string | null;
        prazo?: string | null;
      }
    | null;

  if (!body) {
    return NextResponse.json({ error: 'Payload invalido.' }, { status: 400 });
  }

  const nextResponsavel =
    typeof body.responsavelId === 'string'
      ? body.responsavelId.trim() || null
      : body.responsavelId;

  if (session.role === 'comercial' && nextResponsavel && nextResponsavel !== session.userId) {
    return NextResponse.json(
      { error: 'Comercial so pode atribuir tarefa para si mesmo.' },
      { status: 403 }
    );
  }

  const updated = updateTarefa({
    taskId: id,
    actorId: session.userId,
    actorName: session.username,
    status: parseStatus(body.status),
    prioridade: parsePrioridade(body.prioridade),
    titulo: body.titulo,
    descricao: body.descricao,
    responsavelId: typeof nextResponsavel === 'undefined' ? undefined : nextResponsavel,
    prazo: typeof body.prazo === 'undefined' ? undefined : body.prazo,
  });

  if (!updated) {
    return NextResponse.json({ error: 'Falha ao atualizar tarefa.' }, { status: 400 });
  }

  return NextResponse.json({ ok: true, tarefa: updated });
}
