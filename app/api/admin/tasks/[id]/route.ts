import { NextResponse } from 'next/server';
import { requireApiSession } from '@/lib/admin-guard';
import {
  appendTaskAudit,
  getAdesaoTaskById,
  summarizeTask,
  updateTaskDados,
  updateTaskObservacoes,
  updateTaskStatus,
} from '@/lib/adesao-store';
import { isValidCNPJ, isValidCPF, isValidDateBR, isValidEmail, isValidPhoneBR } from '@/lib/validation';
import type { TaskStatus } from '@/types/admin';
import { isColaborador, isEmpresa, type Colaborador, type Empresa } from '@/types/domain';

export const runtime = 'nodejs';

type Params = { id: string };

function toStatus(value: unknown): TaskStatus | undefined {
  if (value === 'pendente' || value === 'em_analise' || value === 'aprovado' || value === 'email_enviado') {
    return value;
  }
  return undefined;
}

export async function GET(req: Request, context: { params: Promise<Params> }) {
  const { error, session } = await requireApiSession(req, 'leitura');
  if (error) return error;

  const { id } = await context.params;
  const task = await getAdesaoTaskById(id);

  if (!task) {
    return NextResponse.json({ error: 'Tarefa nao encontrada.' }, { status: 404 });
  }

  await appendTaskAudit({
    id: task.id,
    actor: session.username,
    role: session.role,
    action: 'visualizado',
    note: 'Detalhes da adesao visualizados no painel administrativo',
  });

  const fresh = await getAdesaoTaskById(id);
  if (!fresh) {
    return NextResponse.json({ error: 'Tarefa nao encontrada.' }, { status: 404 });
  }

  return NextResponse.json({
    ok: true,
    task: fresh,
    summary: summarizeTask(fresh),
  });
}

export async function PATCH(req: Request, context: { params: Promise<Params> }) {
  const { error, session } = await requireApiSession(req, 'operacional');
  if (error) return error;

  const { id } = await context.params;
  const body = (await req.json().catch(() => null)) as
    | {
        status?: TaskStatus;
        observacoesInternas?: string;
        note?: string;
        empresa?: unknown;
        colaboradores?: unknown;
      }
    | null;

  if (!body) {
    return NextResponse.json({ error: 'Payload invalido.' }, { status: 400 });
  }

  const updates: Array<Promise<unknown>> = [];
  const status = toStatus(body.status);

  if (typeof body.empresa !== 'undefined') {
    if (!isEmpresa(body.empresa)) {
      return NextResponse.json({ error: 'Dados da empresa invalidos.' }, { status: 400 });
    }

    const empresa = body.empresa as Empresa;
    const empresaErrors: string[] = [];
    if (!empresa.razaoSocial.trim()) empresaErrors.push('Razao social obrigatoria.');
    if (!isValidCNPJ(empresa.cnpj)) empresaErrors.push('CNPJ invalido.');
    if (!isValidEmail(empresa.email)) empresaErrors.push('E-mail invalido.');
    if (!isValidPhoneBR(empresa.telefone)) empresaErrors.push('Telefone invalido.');
    if (!empresa.atendente.trim()) empresaErrors.push('Atendente obrigatorio.');

    if (empresaErrors.length) {
      return NextResponse.json({ error: empresaErrors.join(' ') }, { status: 400 });
    }
  }

  if (typeof body.colaboradores !== 'undefined') {
    if (!Array.isArray(body.colaboradores)) {
      return NextResponse.json({ error: 'Colaboradores invalidos.' }, { status: 400 });
    }

    const colaboradores = body.colaboradores as unknown[];
    const colabErrors: string[] = [];

    for (let i = 0; i < colaboradores.length; i += 1) {
      const raw = colaboradores[i];
      const pos = i + 1;
      if (!isColaborador(raw)) {
        colabErrors.push(`Colaborador ${pos} invalido.`);
        continue;
      }

      const item = raw as Colaborador;
      if (!isValidCPF(item.cpf)) colabErrors.push(`Colaborador ${pos}: CPF invalido.`);
      if (!isValidDateBR(item.dataNascimento)) {
        colabErrors.push(`Colaborador ${pos}: data de nascimento invalida.`);
      }
    }

    if (colabErrors.length) {
      return NextResponse.json({ error: colabErrors.join(' ') }, { status: 400 });
    }
  }

  if (status) {
    if (status === 'email_enviado') {
      return NextResponse.json(
        { error: 'Use o endpoint de aprovacao para concluir e enviar o e-mail.' },
        { status: 400 }
      );
    }

    updates.push(
      updateTaskStatus({
        id,
        status,
        actor: session.username,
        role: session.role,
        note: body.note,
      })
    );
  }

  if (typeof body.observacoesInternas === 'string') {
    updates.push(
      updateTaskObservacoes({
        id,
        observacoesInternas: body.observacoesInternas,
        actor: session.username,
        role: session.role,
      })
    );
  }

  if (typeof body.empresa !== 'undefined' || typeof body.colaboradores !== 'undefined') {
    updates.push(
      updateTaskDados({
        id,
        empresa: isEmpresa(body.empresa) ? (body.empresa as Empresa) : undefined,
        colaboradores: Array.isArray(body.colaboradores)
          ? (body.colaboradores.filter(isColaborador) as Colaborador[])
          : undefined,
        actor: session.username,
        role: session.role,
        note: body.note || 'Dados ajustados durante a conferencia da tarefa',
      })
    );
  }

  if (!updates.length) {
    return NextResponse.json({ error: 'Nenhuma alteracao informada.' }, { status: 400 });
  }

  await Promise.all(updates);
  const updated = await getAdesaoTaskById(id);

  if (!updated) {
    return NextResponse.json({ error: 'Tarefa nao encontrada.' }, { status: 404 });
  }

  return NextResponse.json({ ok: true, task: updated, summary: summarizeTask(updated) });
}
