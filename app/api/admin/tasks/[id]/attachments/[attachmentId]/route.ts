import { NextResponse } from 'next/server';
import { requireApiSession } from '@/lib/admin-guard';
import { readTaskAttachment } from '@/lib/adesao-store';

export const runtime = 'nodejs';

type Params = {
  id: string;
  attachmentId: string;
};

export async function GET(req: Request, context: { params: Promise<Params> }) {
  const { error } = await requireApiSession(req, 'leitura');
  if (error) return error;

  const url = new URL(req.url);
  const dispositionRaw = (url.searchParams.get('disposition') || '').toLowerCase();
  const disposition = dispositionRaw === 'inline' ? 'inline' : 'attachment';

  const { id, attachmentId } = await context.params;
  const found = await readTaskAttachment(id, attachmentId);

  if (!found) {
    return NextResponse.json({ error: 'Anexo nao encontrado.' }, { status: 404 });
  }

  const { attachment, buffer } = found;
  const fileName = encodeURIComponent(attachment.originalName || 'anexo');

  return new NextResponse(new Uint8Array(buffer), {
    headers: {
      'Content-Type': attachment.contentType || 'application/octet-stream',
      'Content-Disposition': `${disposition}; filename*=UTF-8''${fileName}`,
      'Cache-Control': 'no-store',
    },
  });
}
