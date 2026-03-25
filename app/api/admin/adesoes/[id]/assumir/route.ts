import { NextResponse } from 'next/server';
import { requireApiSession } from '@/lib/admin-guard';
import { createDefaultTaskForAdesao, assumirAdesao } from '@/lib/adesao-db';

export const runtime = 'nodejs';

type Params = { id: string };

export async function POST(req: Request, context: { params: Promise<Params> }) {
  const { error, session } = await requireApiSession(req, 'comercial');
  if (error) return error;

  if (session.role !== 'comercial' && session.role !== 'admin') {
    return NextResponse.json(
      { error: 'Apenas Comercial e Admin podem assumir adesoes.' },
      { status: 403 }
    );
  }

  const body = (await req.json().catch(() => null)) as { force?: boolean } | null;
  const allowReassign = session.role === 'admin' && body?.force === true;

  const { id } = await context.params;
  const result = assumirAdesao({
    adesaoId: id,
    usuarioId: session.userId,
    usuarioNome: session.username,
    allowReassign,
  });

  if (!result.ok && result.reason === 'not_found') {
    return NextResponse.json({ error: 'Adesao nao encontrada.' }, { status: 404 });
  }

  if (!result.ok && result.reason === 'already_assumed') {
    return NextResponse.json(
      {
        error:
          'Esta adesao ja foi assumida por outro usuario. Atualize a tela para ver os dados mais recentes.',
        current: result.current,
      },
      { status: 409 }
    );
  }

  if (!result.ok) {
    return NextResponse.json({ error: 'Nao foi possivel assumir a adesao.' }, { status: 400 });
  }

  createDefaultTaskForAdesao({
    adesaoId: result.adesao.id,
    responsavelId: result.adesao.responsavelAtual?.id || null,
  });

  return NextResponse.json({
    ok: true,
    adesao: result.adesao,
    message: 'Adesao assumida com sucesso.',
  });
}
