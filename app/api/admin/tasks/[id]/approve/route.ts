import { NextResponse } from 'next/server';
import { requireApiSession } from '@/lib/admin-guard';
import {
  getAdesaoTaskById,
  markTaskEmailSent,
  summarizeTask,
  updateTaskObservacoes,
  updateTaskStatus,
} from '@/lib/adesao-store';
import { sendAdesaoTaskEmail } from '@/lib/adesao-mailer';

export const runtime = 'nodejs';

type Params = { id: string };

export async function POST(req: Request, context: { params: Promise<Params> }) {
  const { error, session } = await requireApiSession(req, 'operacional');
  if (error) return error;

  const { id } = await context.params;
  const body = (await req.json().catch(() => null)) as
    | { observacoesInternas?: string; note?: string }
    | null;

  const existing = await getAdesaoTaskById(id);
  if (!existing) {
    return NextResponse.json({ error: 'Tarefa nao encontrada.' }, { status: 404 });
  }

  if (typeof body?.observacoesInternas === 'string') {
    await updateTaskObservacoes({
      id,
      observacoesInternas: body.observacoesInternas,
      actor: session.username,
      role: session.role,
    });
  }

  if (existing.status === 'email_enviado') {
    return NextResponse.json({
      ok: true,
      message: 'E-mail ja havia sido enviado anteriormente.',
      task: existing,
      summary: summarizeTask(existing),
    });
  }

  if (existing.status !== 'aprovado') {
    await updateTaskStatus({
      id,
      status: 'aprovado',
      actor: session.username,
      role: session.role,
      note: body?.note || 'Aprovado para disparo de e-mail',
    });
  }

  const approvedTask = await getAdesaoTaskById(id);
  if (!approvedTask) {
    return NextResponse.json({ error: 'Tarefa nao encontrada apos aprovacao.' }, { status: 404 });
  }

  try {
    const { messageId } = await sendAdesaoTaskEmail(approvedTask);

    const finalTask = await markTaskEmailSent({
      id,
      actor: session.username,
      role: session.role,
      messageId,
      note: body?.note,
    });

    if (!finalTask) {
      return NextResponse.json({ error: 'Nao foi possivel concluir a tarefa.' }, { status: 500 });
    }

    return NextResponse.json({
      ok: true,
      message: 'Tarefa aprovada e e-mail enviado com sucesso.',
      task: finalTask,
      summary: summarizeTask(finalTask),
    });
  } catch (sendError) {
    console.error(sendError);
    return NextResponse.json(
      {
        error:
          'Tarefa aprovada, mas ocorreu falha no disparo do e-mail. Verifique configuracao SMTP e tente novamente.',
      },
      { status: 502 }
    );
  }
}
