import { NextResponse } from 'next/server';
import {
  atribuirAdesaoResponsavel,
  atualizarStatusAdesao,
  canAccessAdesao,
  createDefaultTaskForAdesao,
  getAdesaoDetailsById,
} from '@/lib/adesao-db';
import { requireApiSession } from '@/lib/admin-guard';

export const runtime = 'nodejs';

type Params = { id: string };

export async function GET(req: Request, context: { params: Promise<Params> }) {
  const { error, session } = await requireApiSession(req, 'leitura');
  if (error) return error;

  const { id } = await context.params;
  const details = getAdesaoDetailsById(id);

  if (!details) {
    return NextResponse.json({ error: 'Adesao nao encontrada.' }, { status: 404 });
  }

  if (!canAccessAdesao(session, details.adesao)) {
    return NextResponse.json({ error: 'Sem permissao para visualizar esta adesao.' }, { status: 403 });
  }

  return NextResponse.json({ ok: true, ...details });
}

export async function PATCH(req: Request, context: { params: Promise<Params> }) {
  const { error, session } = await requireApiSession(req, 'operacional');
  if (error) return error;

  const { id } = await context.params;
  const current = getAdesaoDetailsById(id);
  if (!current) {
    return NextResponse.json({ error: 'Adesao nao encontrada.' }, { status: 404 });
  }

  if (!canAccessAdesao(session, current.adesao)) {
    return NextResponse.json({ error: 'Sem permissao para editar esta adesao.' }, { status: 403 });
  }

  const body = (await req.json().catch(() => null)) as
    | { status?: string; responsavelId?: string }
    | null;

  if (!body || (!body.status && !body.responsavelId)) {
    return NextResponse.json({ error: 'Nenhuma alteracao informada.' }, { status: 400 });
  }

  if (body.status) {
    const updatedStatus = atualizarStatusAdesao({
      adesaoId: id,
      novoStatus: body.status,
      usuarioId: session.userId,
      usuarioNome: session.username,
    });

    if (!updatedStatus) {
      return NextResponse.json({ error: 'Falha ao atualizar status da adesao.' }, { status: 400 });
    }
  }

  if (typeof body.responsavelId === 'string' && body.responsavelId.trim()) {
    if (session.role !== 'admin') {
      return NextResponse.json(
        { error: 'Somente Admin pode reatribuir o responsavel da adesao.' },
        { status: 403 }
      );
    }

    const reassigned = atribuirAdesaoResponsavel({
      adesaoId: id,
      responsavelId: body.responsavelId.trim(),
      actorId: session.userId,
      actorName: session.username,
    });

    if (!reassigned) {
      return NextResponse.json({ error: 'Falha ao reatribuir adesao.' }, { status: 400 });
    }

    createDefaultTaskForAdesao({
      adesaoId: id,
      responsavelId: body.responsavelId.trim(),
    });
  }

  const updatedDetails = getAdesaoDetailsById(id);
  if (!updatedDetails) {
    return NextResponse.json({ error: 'Adesao nao encontrada.' }, { status: 404 });
  }

  return NextResponse.json({ ok: true, ...updatedDetails });
}
