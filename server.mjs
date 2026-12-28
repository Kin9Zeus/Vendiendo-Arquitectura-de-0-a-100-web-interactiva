/**
 * Servidor de producción (Railway). Sirve dist/ con:
 *  - cabeceras de seguridad (HSTS, CSP complementaria, COOP/CORP, Permissions-Policy…)
 *  - caché inmutable para /_astro/*, revalidación para HTML
 *  - brotli/gzip precomprimidos (scripts/precompress.mjs)
 *  - redirecciones canónicas (HTTPS, host, sin barra final, sin .html)
 *  - 404 personalizada y /healthz para el healthcheck
 *  - /api/chat: asistente del libro (server/chat/)
 *  - /api/tienda: preventa con Mercado Pago (server/tienda/)
 *  - páginas de error propias (400, 401, 403, 404, 405, 408, 429, 500, 502, 503)
 *  - QR impresos: q.uvalibros.com/va/NN y /q/va/NN → página del capítulo (server/qr-links.mjs)
 * Única cookie: la de acceso al pedido (estrictamente necesaria). Única dependencia: sirv.
 */
import { createServer } from 'node:http';
import { readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join, dirname } from 'node:path';
import sirv from 'sirv';
import { createChat } from './server/chat/handler.mjs';
import { resolveQr, QR_HOST_DEFAULT } from './server/qr-links.mjs';
import { crearTienda } from './server/tienda/handler.mjs';
import { soltarPrivilegios } from './server/privilegios.mjs';

soltarPrivilegios();

const ROOT = dirname(fileURLToPath(import.meta.url));
const DIST = join(ROOT, 'dist');
const PORT = Number(process.env.PORT) || 8080;
const HOST = process.env.HOST || '0.0.0.0';
const IS_PROD = process.env.NODE_ENV === 'production';
// Host canónico, p. ej. www.uvalibros.com. Vacío = no forzar host.
const CANONICAL_HOST = (() => {
  try { return process.env.SITE_URL ? new URL(process.env.SITE_URL).host : ''; } catch { return ''; }
})();
// Hosts que pueden servir sin redirigir (dominio *.up.railway.app para pruebas).
const ALLOW_HOSTS = (process.env.ALLOW_HOSTS || '').split(',').map((h) => h.trim()).filter(Boolean);
// Dominio corto de los QR impresos. Apunta a este mismo servicio (o a otro que conserve qr-links.mjs).
const QR_HOST = (process.env.QR_HOST ?? QR_HOST_DEFAULT).trim();
const SITE_ORIGIN = (() => {
  try { return process.env.SITE_URL ? new URL(process.env.SITE_URL).origin : ''; } catch { return ''; }
})();

if (!existsSync(join(DIST, 'index.html'))) {
  console.error('dist/ no existe. Ejecuta «npm run build» antes de «npm start».');
  process.exit(1);
}
const VERSION = (() => { try { return JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8')).version; } catch { return 'dev'; } })();
const chat = createChat(process.env, { preventaAbierta: () => tienda.abierta() });
// Modo mantenimiento: MANTENIMIENTO=true muestra la página 503 (los avisos de pago siguen entrando)
const MANTENIMIENTO = process.env.MANTENIMIENTO === 'true';

const CODIGOS = [400, 401, 403, 404, 405, 408, 429, 500, 502, 503];
const paginas = new Map();
for (const c of CODIGOS) {
  const archivo = join(DIST, c === 404 ? '404.html' : `error/${c}.html`);
  if (!existsSync(archivo)) continue;
  paginas.set(c, { html: readFileSync(archivo), br: existsSync(`${archivo}.br`) ? readFileSync(`${archivo}.br`) : null });
}

function paginaError(req, res, status, cabeceras = {}) {
  const pagina = paginas.get(status);
  res.statusCode = status;
  for (const [k, v] of Object.entries(cabeceras)) res.setHeader(k, v);
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Robots-Tag', 'noindex');
  if (!pagina) { res.setHeader('Content-Type', 'text/plain; charset=utf-8'); return res.end(`Error ${status}`); }
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  const br = pagina.br && /\bbr\b/.test(req.headers['accept-encoding'] || '');
  if (br) { res.setHeader('Content-Encoding', 'br'); res.setHeader('Vary', 'Accept-Encoding'); }
  res.end(req.method === 'HEAD' ? undefined : br ? pagina.br : pagina.html);
}

const tienda = crearTienda(process.env, { paginaError });

// La CSP de scripts/estilos (con hashes) la emite Astro en <meta>. Aquí van las
// directivas que una <meta> no puede expresar. Sin script-src para no intersectar.
const CSP = [
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "object-src 'none'",
  "form-action 'self'",
  IS_PROD ? 'upgrade-insecure-requests' : '',
].filter(Boolean).join('; ');

const SECURITY_HEADERS = {
  'Content-Security-Policy': CSP,
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy': 'accelerometer=(), camera=(), geolocation=(), gyroscope=(), magnetometer=(), microphone=(), payment=(), usb=(), interest-cohort=(), browsing-topics=()',
  'Cross-Origin-Opener-Policy': 'same-origin',
  'Cross-Origin-Resource-Policy': 'same-origin',
  'X-DNS-Prefetch-Control': 'off',
  'X-Permitted-Cross-Domain-Policies': 'none',
  'Origin-Agent-Cluster': '?1',
};
if (IS_PROD) SECURITY_HEADERS['Strict-Transport-Security'] = 'max-age=63072000; includeSubDomains; preload';

const assets = sirv(DIST, {
  dev: false,
  etag: true,
  brotli: true,
  gzip: true,
  extensions: ['html'],
  dotfiles: false,
  setHeaders(res, pathname) {
    if (pathname.startsWith('/_astro/')) {
      res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    } else if (pathname.endsWith('.html') || pathname === '/') {
      res.setHeader('Cache-Control', 'public, max-age=0, must-revalidate');
    } else if (/\.(png|jpe?g|webp|avif|ico|svg|woff2?)$/.test(pathname)) {
      res.setHeader('Cache-Control', 'public, max-age=604800, stale-while-revalidate=86400');
    } else {
      res.setHeader('Cache-Control', 'public, max-age=3600');
    }
  },
});
// security.txt vive en /.well-known (dotfiles desactivado a propósito para todo lo demás)
const wellKnown = sirv(join(DIST, '.well-known'), { dev: false, etag: true });

function redirect(res, location, code = 301) {
  res.writeHead(code, { Location: location, 'Cache-Control': 'public, max-age=3600' });
  res.end();
}

const notFound = (req, res) => paginaError(req, res, 404);

function atender(req, res) {
  const started = Date.now();
  for (const [k, v] of Object.entries(SECURITY_HEADERS)) res.setHeader(k, v);
  res.on('finish', () => {
    if (IS_PROD) console.log(`${req.method} ${req.url?.split('?')[0]} ${res.statusCode} ${Date.now() - started}ms`);
  });

  let url;
  // Se antepone el origen: «//otro.sitio/…» debe leerse como ruta, no como host
  try { url = new URL(`http://localhost${req.url?.startsWith('/') ? req.url : '/'}`); } catch { return paginaError(req, res, 400); }

  if (url.pathname.startsWith('/api/')) {
    res.setHeader('X-Robots-Tag', 'noindex');
    if (url.pathname.startsWith('/api/tienda/')) return void tienda.handle(req, res, url);
    return void chat.handle(req, res, url.pathname);
  }

  if (req.method !== 'GET' && req.method !== 'HEAD') {
    return paginaError(req, res, 405, { Allow: 'GET, HEAD' });
  }

  if (url.pathname === '/healthz') {
    res.writeHead(200, { 'Content-Type': 'text/plain', 'Cache-Control': 'no-store' });
    return res.end(`ok ${VERSION}`);
  }

  // QR impresos: antes del host canónico (el dominio corto no debe redirigir a sí mismo).
  // 302 sin caché para que el destino pueda cambiar sin reimprimir.
  const qr = resolveQr({ host: String(req.headers['x-forwarded-host'] || req.headers.host || ''), pathname: url.pathname, qrHost: QR_HOST, siteOrigin: SITE_ORIGIN });
  if (qr) {
    res.setHeader('X-Robots-Tag', 'noindex');
    res.writeHead(302, { Location: qr, 'Cache-Control': 'no-store' });
    return res.end();
  }

  // HTTPS y host canónico (Railway termina TLS y envía x-forwarded-proto)
  const host = String(req.headers['x-forwarded-host'] || req.headers.host || '');
  const proto = String(req.headers['x-forwarded-proto'] || 'http').split(',')[0].trim();
  if (IS_PROD && CANONICAL_HOST && !ALLOW_HOSTS.includes(host)) {
    if (host !== CANONICAL_HOST || proto !== 'https') {
      return redirect(res, `https://${CANONICAL_HOST}${url.pathname}${url.search}`, 301);
    }
  }

  // Los archivos estáticos siguen saliendo para que la propia página de mantenimiento se vea bien
  if (MANTENIMIENTO && !/^\/(_astro|icons)\/|\.(css|js|woff2?|png|jpe?g|webp|avif|svg|ico|webmanifest)$/.test(url.pathname)) {
    return paginaError(req, res, 503, { 'Retry-After': '1800' });
  }

  // URLs limpias: sin .html, sin index, sin barra final
  let p = url.pathname;
  // Varias barras iniciales harían que un redireccionamiento saliera del sitio
  if (p.startsWith('//')) return redirect(res, `/${p.replace(/^\/+/, '')}${url.search}`);
  if (p.length > 1 && p.endsWith('/')) return redirect(res, p.replace(/\/+$/, '') + url.search);
  // Atajo para compartir la preventa (302: se puede reutilizar más adelante)
  if (p.toLowerCase() === '/preventade0a100') return redirect(res, `/preventa${url.search}`, 302);
  if (p.endsWith('/index.html')) return redirect(res, p.slice(0, -'index.html'.length) || '/');
  if (p.endsWith('.html')) return redirect(res, p.slice(0, -5) + url.search);
  if (p === '/404') return notFound(req, res);
  const error = p.match(/^\/error\/(\d{3})$/);
  if (error) return paginaError(req, res, paginas.has(Number(error[1])) ? Number(error[1]) : 404);
  if (p.startsWith('/preventa/pedido')) {
    res.setHeader('Referrer-Policy', 'no-referrer');
    res.setHeader('X-Robots-Tag', 'noindex');
  }

  if (p.startsWith('/.well-known/')) {
    req.url = p.slice('/.well-known'.length);
    return wellKnown(req, res, () => notFound(req, res));
  }
  return assets(req, res, () => notFound(req, res));
}

const server = createServer((req, res) => {
  try {
    atender(req, res);
  } catch (err) {
    console.error(`error interno: ${err.message}`);
    if (res.headersSent) res.end();
    else paginaError(req, res, 500);
  }
});
process.on('unhandledRejection', (err) => console.error(`promesa sin atender: ${err?.message ?? err}`));

server.keepAliveTimeout = 65_000;
server.headersTimeout = 66_000;
server.requestTimeout = 30_000;
server.listen(PORT, HOST, () => console.log(`Servidor listo en http://${HOST}:${PORT}`));
const detenerTareas = tienda.iniciarTareas();

const shutdown = () => {
  detenerTareas();
  server.close(() => { tienda.cerrar(); process.exit(0); });
  setTimeout(() => process.exit(0), 5_000).unref();
};
process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);
