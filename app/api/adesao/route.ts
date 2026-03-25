import { NextResponse } from 'next/server';
import {
  completeAdesaoByLinkToken,
  createDefaultTaskForAdesao,
  createPublicAdesao,
  type AdesaoAnexoInfo,
  type AdesaoRegistro,
} from '@/lib/adesao-db';
import { createAdesaoTask } from '@/lib/adesao-store';
import {
  isValidCNPJ,
  isValidCPF,
  isValidDateBR,
  isValidEmail,
  isValidPhoneBR,
} from '@/lib/validation';
import type { Colaborador, Empresa } from '@/types/domain';
import { isEmpresa } from '@/types/domain';

export const runtime = 'nodejs';

const MAX_UPLOAD_MB = Number(process.env.MAX_PDF_MB || 10);
const MAX_UPLOAD_BYTES = MAX_UPLOAD_MB * 1024 * 1024;

const EXCEL_MIMES = new Set<string>([
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/vnd.ms-excel',
  'text/csv',
  'application/csv',
]);

function parseEmpresaFromJson(raw: string): unknown {
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

function normalizeLinkToken(raw: unknown): string | null {
  const token = String(raw || '').trim();
  return token || null;
}

function validateEmpresa(empresa: Empresa): string[] {
  const errors: string[] = [];

  if (!empresa.razaoSocial?.trim()) errors.push('Razao social obrigatoria.');
  if (!isValidCNPJ(empresa.cnpj)) errors.push('CNPJ invalido.');
  if (!isValidEmail(empresa.email)) errors.push('E-mail da empresa invalido.');
  if (!isValidPhoneBR(empresa.telefone)) errors.push('Telefone invalido.');
  if (!empresa.atendente?.trim()) errors.push('Atendente obrigatorio.');

  return errors;
}

function mapColaborador(raw: unknown): Colaborador | null {
  if (!raw || typeof raw !== 'object') return null;
  const item = raw as Record<string, unknown>;

  return {
    nome: String(item.nome ?? '').trim(),
    cpf: String(item.cpf ?? '').trim(),
    dataNascimento: String(item.dataNascimento ?? '').trim(),
    nomeMae: String(item.nomeMae ?? '').trim(),
  };
}

function validateColaboradores(colaboradores: Colaborador[]): string[] {
  const errors: string[] = [];

  if (!colaboradores.length) {
    errors.push('Inclua ao menos um colaborador no modo formulario.');
    return errors;
  }

  colaboradores.forEach((colaborador, index) => {
    const position = index + 1;

    if (!colaborador.nome || !colaborador.cpf || !colaborador.dataNascimento) {
      errors.push(`Colaborador ${position}: preencha nome, CPF e data de nascimento.`);
      return;
    }

    if (!isValidCPF(colaborador.cpf)) {
      errors.push(`Colaborador ${position}: CPF invalido.`);
    }

    if (!isValidDateBR(colaborador.dataNascimento)) {
      errors.push(`Colaborador ${position}: data de nascimento invalida (dd/mm/aaaa).`);
    }
  });

  return errors;
}

type PersistInput = {
  empresa: Empresa;
  colaboradores: Colaborador[];
  envioModo: 'form' | 'pdf' | 'excel';
  linkToken?: string | null;
  anexos?: AdesaoAnexoInfo[];
};

type PersistResult =
  | { ok: true; adesao: AdesaoRegistro }
  | { ok: false; status: number; error: string };

function persistAdesao(input: PersistInput): PersistResult {
  if (input.linkToken) {
    const completed = completeAdesaoByLinkToken({
      linkToken: input.linkToken,
      empresa: input.empresa,
      colaboradores: input.colaboradores,
      envioModo: input.envioModo,
      anexos: input.anexos,
    });

    if (!completed.ok && completed.reason === 'not_found') {
      return {
        ok: false,
        status: 404,
        error: 'Link de adesao invalido ou expirado.',
      };
    }

    if (!completed.ok && completed.reason === 'invalid_status') {
      return {
        ok: false,
        status: 409,
        error: 'Este link ja foi utilizado para concluir a adesao.',
      };
    }

    if (completed.ok) return { ok: true, adesao: completed.adesao };
  }

  const created = createPublicAdesao({
    empresa: input.empresa,
    colaboradores: input.colaboradores,
    envioModo: input.envioModo,
    anexos: input.anexos,
  });

  return { ok: true, adesao: created };
}

type OperationalAttachment = {
  kind: 'pdf' | 'excel';
  fileName: string;
  contentType: string;
  buffer: Buffer;
};

async function createOperationalTask(args: {
  empresa: Empresa;
  colaboradores: Colaborador[];
  envioModo: 'form' | 'pdf' | 'excel';
  attachments?: OperationalAttachment[];
}): Promise<{ protocolo: string; status: string } | null> {
  try {
    const task = await createAdesaoTask({
      empresa: args.empresa,
      colaboradores: args.colaboradores,
      envioModo: args.envioModo,
      attachments: args.attachments,
    });

    return {
      protocolo: task.protocolo,
      status: task.status,
    };
  } catch (taskError) {
    console.error('Falha ao criar tarefa operacional para adesao:', taskError);
    return null;
  }
}

export async function POST(req: Request) {
  try {
    const contentType = req.headers.get('content-type') || '';

    if (contentType.includes('multipart/form-data')) {
      const form = await req.formData();
      const modo = String(form.get('modo') || '');
      const empresaRaw = parseEmpresaFromJson(String(form.get('empresa') || '{}'));
      const linkToken = normalizeLinkToken(form.get('linkToken'));

      if (!isEmpresa(empresaRaw)) {
        return NextResponse.json(
          {
            error:
              'Objeto empresa invalido. Campos obrigatorios: razao social, CNPJ, e-mail, telefone e atendente.',
          },
          { status: 400 }
        );
      }

      const empresa = empresaRaw as Empresa;
      const empresaErrors = validateEmpresa(empresa);
      if (empresaErrors.length) {
        return NextResponse.json({ error: empresaErrors.join(' ') }, { status: 400 });
      }

      if (modo === 'pdf') {
        const rawPdf = form.get('pdf');
        if (!(rawPdf instanceof File)) {
          return NextResponse.json({ error: 'Selecione um arquivo PDF.' }, { status: 400 });
        }

        if (rawPdf.type !== 'application/pdf') {
          return NextResponse.json({ error: 'Arquivo precisa ser PDF.' }, { status: 400 });
        }

        if (rawPdf.size > MAX_UPLOAD_BYTES) {
          return NextResponse.json(
            {
              error: `PDF muito grande (${(rawPdf.size / 1024 / 1024).toFixed(1)} MB). Limite: ${MAX_UPLOAD_MB} MB.`,
            },
            { status: 413 }
          );
        }

        const bytes = Buffer.from(await rawPdf.arrayBuffer());

        const persistResult = persistAdesao({
          empresa,
          colaboradores: [],
          envioModo: 'pdf',
          linkToken,
          anexos: [
            {
              kind: 'pdf',
              originalName: rawPdf.name || 'colaboradores.pdf',
              contentType: 'application/pdf',
              size: rawPdf.size,
            },
          ],
        });

        if (!persistResult.ok) {
          return NextResponse.json({ error: persistResult.error }, { status: persistResult.status });
        }

        createDefaultTaskForAdesao({
          adesaoId: persistResult.adesao.id,
          responsavelId: persistResult.adesao.responsavelAtual?.id || null,
        });

        const task = await createOperationalTask({
          empresa,
          colaboradores: [],
          envioModo: 'pdf',
          attachments: [
            {
              kind: 'pdf',
              fileName: rawPdf.name || 'colaboradores.pdf',
              contentType: 'application/pdf',
              buffer: bytes,
            },
          ],
        });

        return NextResponse.json({
          ok: true,
          protocolo: task?.protocolo || persistResult.adesao.protocolo,
          status: persistResult.adesao.status,
          message: 'Adesao recebida com sucesso. A equipe vai conferir os dados.',
        });
      }

      if (modo === 'excel') {
        const rawXls = form.get('xls');
        if (!(rawXls instanceof File)) {
          return NextResponse.json({ error: 'Selecione um arquivo Excel.' }, { status: 400 });
        }

        const fileName = (rawXls.name || '').toLowerCase();
        const okExt = fileName.endsWith('.xlsx') || fileName.endsWith('.xls') || fileName.endsWith('.csv');
        const okMime = EXCEL_MIMES.has(rawXls.type);
        if (!okExt && !okMime) {
          return NextResponse.json({ error: 'Arquivo precisa ser .xlsx, .xls ou .csv.' }, { status: 400 });
        }

        if (rawXls.size > MAX_UPLOAD_BYTES) {
          return NextResponse.json(
            {
              error: `Arquivo muito grande (${(rawXls.size / 1024 / 1024).toFixed(1)} MB). Limite: ${MAX_UPLOAD_MB} MB.`,
            },
            { status: 413 }
          );
        }

        const bytes = Buffer.from(await rawXls.arrayBuffer());
        const excelContentType =
          rawXls.type || 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

        const persistResult = persistAdesao({
          empresa,
          colaboradores: [],
          envioModo: 'excel',
          linkToken,
          anexos: [
            {
              kind: 'excel',
              originalName: rawXls.name || 'colaboradores.xlsx',
              contentType: excelContentType,
              size: rawXls.size,
            },
          ],
        });

        if (!persistResult.ok) {
          return NextResponse.json({ error: persistResult.error }, { status: persistResult.status });
        }

        createDefaultTaskForAdesao({
          adesaoId: persistResult.adesao.id,
          responsavelId: persistResult.adesao.responsavelAtual?.id || null,
        });

        const task = await createOperationalTask({
          empresa,
          colaboradores: [],
          envioModo: 'excel',
          attachments: [
            {
              kind: 'excel',
              fileName: rawXls.name || 'colaboradores.xlsx',
              contentType: excelContentType,
              buffer: bytes,
            },
          ],
        });

        return NextResponse.json({
          ok: true,
          protocolo: task?.protocolo || persistResult.adesao.protocolo,
          status: persistResult.adesao.status,
          message: 'Adesao recebida com sucesso. A equipe vai conferir os dados.',
        });
      }

      return NextResponse.json({ error: 'Modo invalido (use pdf ou excel).' }, { status: 400 });
    }

    const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
    if (!body || typeof body !== 'object') {
      return NextResponse.json({ error: 'JSON invalido.' }, { status: 400 });
    }

    const linkToken = normalizeLinkToken(body.linkToken);

    const empresaRaw = body.empresa;
    if (!isEmpresa(empresaRaw)) {
      return NextResponse.json({ error: 'Empresa invalida.' }, { status: 400 });
    }

    const empresa = empresaRaw as Empresa;
    const empresaErrors = validateEmpresa(empresa);

    const colaboradoresRaw = Array.isArray(body.colaboradores) ? body.colaboradores : [];
    const colaboradores = colaboradoresRaw.map(mapColaborador).filter(Boolean) as Colaborador[];
    const colaboradorErrors = validateColaboradores(colaboradores);

    const errors = [...empresaErrors, ...colaboradorErrors];
    if (errors.length) {
      return NextResponse.json({ error: errors.join(' ') }, { status: 400 });
    }

    const persistResult = persistAdesao({
      empresa,
      colaboradores,
      envioModo: 'form',
      linkToken,
    });

    if (!persistResult.ok) {
      return NextResponse.json({ error: persistResult.error }, { status: persistResult.status });
    }

    createDefaultTaskForAdesao({
      adesaoId: persistResult.adesao.id,
      responsavelId: persistResult.adesao.responsavelAtual?.id || null,
    });

    const task = await createOperationalTask({
      empresa,
      colaboradores,
      envioModo: 'form',
    });

    return NextResponse.json({
      ok: true,
      protocolo: task?.protocolo || persistResult.adesao.protocolo,
      status: persistResult.adesao.status,
      message: 'Adesao recebida com sucesso. A equipe vai conferir os dados.',
    });
  } catch (error) {
    console.error(error);
    return NextResponse.json({ error: 'Erro inesperado.' }, { status: 500 });
  }
}

export async function GET() {
  return NextResponse.json({ ok: true, route: '/api/adesao' });
}
