import { NextResponse } from 'next/server';
import { isValidCNPJ, onlyDigits } from '@/lib/validation';

export const runtime = 'nodejs';

function formatCEP(value?: string) {
  const digits = onlyDigits(value || '');
  if (digits.length !== 8) return undefined;
  return `${digits.slice(0, 5)}-${digits.slice(5)}`;
}

const ALLOWED_ORIGINS = (process.env.ALLOWED_ORIGINS || '')
  .split(',')
  .map((item) => item.trim())
  .filter(Boolean);

function isOriginAllowed(origin: string | null): boolean {
  if (!origin || ALLOWED_ORIGINS.length === 0) return true;

  try {
    const host = new URL(origin).host.toLowerCase();
    return ALLOWED_ORIGINS.some((allowed) => {
      const normalized = allowed.toLowerCase();
      return host === normalized || host.endsWith(`.${normalized}`);
    });
  } catch {
    return false;
  }
}

export async function GET(req: Request) {
  const origin = req.headers.get('origin');
  if (!isOriginAllowed(origin)) {
    return NextResponse.json({ error: 'Origin nao permitida' }, { status: 403 });
  }

  const { searchParams } = new URL(req.url);
  const cnpjRaw = searchParams.get('cnpj') || '';
  const cnpj = onlyDigits(cnpjRaw);

  if (!isValidCNPJ(cnpj)) {
    return NextResponse.json({ error: 'CNPJ invalido' }, { status: 400 });
  }

  try {
    const brasilApi = await fetch(`https://brasilapi.com.br/api/cnpj/v1/${cnpj}`, { cache: 'no-store' });
    if (brasilApi.ok) {
      type BrasilApiPayload = {
        municipio?: string;
        uf?: string;
        cep?: string | number;
      };

      const body = (await brasilApi.json()) as BrasilApiPayload;
      const response = NextResponse.json(
        {
          origem: {
            cidade: body.municipio,
            uf: body.uf,
            cep: formatCEP(String(body.cep ?? '')),
          },
          fonte: 'brasilapi',
          bruto: body,
        },
        { status: 200 }
      );

      if (origin) response.headers.set('Access-Control-Allow-Origin', origin);
      return response;
    }
  } catch {
    // Ignora e segue para proximo provedor.
  }

  try {
    const cnpjWs = await fetch(`https://publica.cnpj.ws/cnpj/${cnpj}`, { cache: 'no-store' });
    if (cnpjWs.ok) {
      type CnpjWsPayload = {
        estabelecimento?: {
          cidade?: { nome?: string };
          estado?: { sigla?: string };
          cep?: string | number;
        };
      };

      const body = (await cnpjWs.json()) as CnpjWsPayload;
      const response = NextResponse.json(
        {
          origem: {
            cidade: body.estabelecimento?.cidade?.nome,
            uf: body.estabelecimento?.estado?.sigla,
            cep: formatCEP(String(body.estabelecimento?.cep ?? '')),
          },
          fonte: 'cnpj.ws',
          bruto: body,
        },
        { status: 200 }
      );

      if (origin) response.headers.set('Access-Control-Allow-Origin', origin);
      return response;
    }
  } catch {
    // Ignora e usa fallback por env.
  }

  const fallback = NextResponse.json(
    {
      origem: {
        cidade: process.env.DEFAULT_CIDADE,
        uf: process.env.DEFAULT_UF,
        cep: undefined,
      },
      fonte: 'default',
    },
    { status: 200 }
  );

  if (origin) fallback.headers.set('Access-Control-Allow-Origin', origin);
  return fallback;
}
