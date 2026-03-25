import { readFile } from 'fs/promises';
import nodemailer from 'nodemailer';
import type { AdesaoTask } from '@/types/admin';
import { buildAdesaoEmailHtml } from '@/lib/adesao-email';

function makeTransport() {
  const port = Number(process.env.SMTP_PORT || 587);

  return nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port,
    secure: process.env.SMTP_SECURE === 'true' || port === 465,
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS,
    },
  });
}

function parseRecipients(list: string): string[] {
  return list
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);
}

export async function sendAdesaoTaskEmail(task: AdesaoTask): Promise<{ messageId: string }> {
  const from = process.env.MAIL_FROM;
  if (!from) {
    throw new Error('MAIL_FROM nao configurado.');
  }

  const to = parseRecipients(process.env.MAIL_TO || '');
  const cc = parseRecipients(process.env.MAIL_CC || '');

  const attachments = await Promise.all(
    task.attachments.map(async (attachment) => {
      const content = await readFile(attachment.storagePath);
      return {
        filename: attachment.originalName,
        content,
        contentType: attachment.contentType,
      };
    })
  );

  const subjectBase = `Adesao (${task.empresa.razaoSocial})`;
  const subject =
    task.envioModo === 'form'
      ? `${subjectBase} - ${task.colaboradores.length} colaborador(es)`
      : `${subjectBase} - ${task.envioModo.toUpperCase()} de colaboradores`;

  const transporter = makeTransport();
  const info = await transporter.sendMail({
    from,
    to: to.length ? to : [task.empresa.email],
    cc: cc.length ? cc : undefined,
    subject,
    html: buildAdesaoEmailHtml(task.empresa, task.colaboradores),
    attachments,
  });

  return { messageId: info.messageId };
}
