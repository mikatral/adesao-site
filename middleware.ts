import { NextResponse, type NextRequest } from 'next/server';

const TZ = process.env.APP_TZ || 'America/Sao_Paulo';
const PROD_ONLY = process.env.BUSINESS_HOURS_PROD_ONLY !== 'false';

function nowInTZ(timeZone: string) {
  const text = new Date().toLocaleString('en-US', { timeZone });
  return new Date(text);
}

function isOpenAtTZ(timeZone: string) {
  const date = nowInTZ(timeZone);
  const dow = date.getDay();
  const hour = date.getHours();

  const weekday = dow >= 1 && dow <= 5;
  const businessHour = hour >= 8 && hour < 18;

  return weekday && businessHour;
}

function closedHtml() {
  const html = `<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<title>Estamos fechados</title>
<style>
  :root { color-scheme: light; }
  body{margin:0;font-family:system-ui,-apple-system,Segoe UI,Roboto,Ubuntu,'Helvetica Neue','Noto Sans',Arial;background:#f7fafc;color:#1a202c}
  .wrap{min-height:100dvh;display:flex;align-items:center;justify-content:center;padding:24px}
  .card{max-width:720px;width:100%;background:#fff;border:1px solid #e2e8f0;border-radius:14px;box-shadow:0 6px 24px rgba(0,0,0,.06);padding:28px;text-align:center}
  h1{font-size:22px;margin:0 0 8px}
  p{margin:8px 0 0;color:#4a5568}
</style>
</head>
<body>
  <div class="wrap">
    <div class="card">
      <h1>Estamos fechados no momento</h1>
      <p>Atendimento de segunda a sexta, das 08:00 as 18:00 (horario de Brasilia).</p>
      <p>Tente novamente dentro do horario comercial.</p>
    </div>
  </div>
</body>
</html>`;

  return new NextResponse(html, {
    status: 503,
    headers: { 'content-type': 'text/html; charset=utf-8' },
  });
}

export function middleware(req: NextRequest) {
  if (PROD_ONLY && process.env.NODE_ENV !== 'production') {
    return NextResponse.next();
  }

  const { pathname } = req.nextUrl;

  if (
    pathname.startsWith('/_next') ||
    pathname.startsWith('/favicon') ||
    pathname === '/robots.txt' ||
    pathname === '/sitemap.xml' ||
    pathname.startsWith('/_vercel')
  ) {
    return NextResponse.next();
  }

  if (pathname.startsWith('/admin') || pathname.startsWith('/api/admin')) {
    return NextResponse.next();
  }

  const open = isOpenAtTZ(TZ);

  if (process.env.NODE_ENV !== 'production') {
    const date = nowInTZ(TZ);
    const response = open ? NextResponse.next() : closedHtml();
    response.headers.set('x-debug-hour', String(date.getHours()));
    response.headers.set('x-debug-dow', String(date.getDay()));
    response.headers.set('x-debug-tz', TZ);
    return response;
  }

  if (open) return NextResponse.next();

  if (pathname.startsWith('/api')) {
    return NextResponse.json(
      {
        error:
          'Servico disponivel de segunda a sexta, das 08:00 as 18:00 (horario de Brasilia).',
      },
      { status: 503 }
    );
  }

  return closedHtml();
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|robots.txt|sitemap.xml).*)'],
};
