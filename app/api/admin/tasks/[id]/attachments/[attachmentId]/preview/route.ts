import { NextResponse } from 'next/server';
import * as XLSX from 'xlsx';
import { requireApiSession } from '@/lib/admin-guard';
import { readTaskAttachment } from '@/lib/adesao-store';

export const runtime = 'nodejs';

type Params = {
  id: string;
  attachmentId: string;
};

function toPositiveInt(value: string | null, fallback: number, max: number): number {
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed < 1) return fallback;
  return Math.min(Math.floor(parsed), max);
}

export async function GET(req: Request, context: { params: Promise<Params> }) {
  const { error } = await requireApiSession(req, 'leitura');
  if (error) return error;

  const { id, attachmentId } = await context.params;
  const found = await readTaskAttachment(id, attachmentId);
  if (!found) {
    return NextResponse.json({ error: 'Anexo nao encontrado.' }, { status: 404 });
  }

  const { attachment, buffer } = found;
  if (attachment.kind !== 'excel') {
    return NextResponse.json(
      { error: 'Preview disponivel apenas para anexos Excel/CSV.' },
      { status: 400 }
    );
  }

  const url = new URL(req.url);
  const maxRows = toPositiveInt(url.searchParams.get('maxRows'), 50, 200);
  const maxSheets = toPositiveInt(url.searchParams.get('maxSheets'), 3, 10);

  try {
    const workbook = XLSX.read(buffer, { type: 'buffer', cellDates: false });
    const sheetNames = workbook.SheetNames.slice(0, maxSheets);

    const sheets = sheetNames.map((sheetName) => {
      const worksheet = workbook.Sheets[sheetName];
      const matrix = XLSX.utils.sheet_to_json<(string | number | null)[]>(worksheet, {
        header: 1,
        raw: false,
        defval: '',
      });

      const headerRow = Array.isArray(matrix[0]) ? matrix[0] : [];
      const headers = headerRow.map((cell) => String(cell || '').trim());
      const rawRows = matrix.slice(1);
      const rows = rawRows.slice(0, maxRows).map((row) =>
        headers.length
          ? headers.map((_, idx) => String(row?.[idx] ?? ''))
          : (row || []).map((cell) => String(cell ?? ''))
      );

      return {
        name: sheetName,
        headers,
        rows,
        totalRows: rawRows.length,
        truncated: rawRows.length > rows.length,
      };
    });

    return NextResponse.json({
      ok: true,
      attachment: {
        id: attachment.id,
        kind: attachment.kind,
        originalName: attachment.originalName,
      },
      sheets,
    });
  } catch {
    return NextResponse.json(
      { error: 'Nao foi possivel gerar o preview da planilha.' },
      { status: 422 }
    );
  }
}
