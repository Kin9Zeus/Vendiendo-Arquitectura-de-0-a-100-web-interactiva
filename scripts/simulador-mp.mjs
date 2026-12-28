/**
 * Simulador local de Mercado Pago y del correo para recorrer la preventa completa
 * sin cuentas, sin claves reales y sin cobros.
 *
 *   npm run build && npm run sim
 *   Web:                 http://localhost:8080/preventa
 *   Correos «enviados»:  http://127.0.0.1:4545/correos
 *   Panel de ventas:     http://localhost:8080/api/tienda/admin  (uva · clave-del-simulador-local)
 *
 * Solo para desarrollo: escucha en 127.0.0.1 y levanta el sitio fuera de modo producción.
 */
import { createServer } from 'node:http';
import { spawn } from 'node:child_process';
import { createHmac, randomInt, randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';

const RAIZ = fileURLToPath(new URL('..', import.meta.url));
const PUERTO_WEB = Number(process.env.PORT || 8080);
const PUERTO_SIM = Number(process.env.SIM_PORT || 4545);
const WEB = `http://localhost:${PUERTO_WEB}`;
const SIM = `http://127.0.0.1:${PUERTO_SIM}`;
const SECRETO = 'secreto-del-simulador';

const preferencias = new Map();
const pagos = new Map();
const correos = [];

const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const json = (res, status, cuerpo) => { res.writeHead(status, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(cuerpo)); };
const html = (res, cuerpo) => {
  res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(`<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Simulador</title>
<style>body{font:16px/1.5 system-ui,sans-serif;max-width:620px;margin:0 auto;padding:24px;background:#eef6ff}a.b{display:block;margin:10px 0;padding:14px;border-radius:8px;background:#009ee3;color:#fff;font-weight:700;text-align:center;text-decoration:none}a.g{background:#fff;color:#333;border:1px solid #bbb}article{background:#fff;border:1px solid #cde;border-radius:8px;padding:12px;margin:14px 0;overflow:auto}</style></head><body>${cuerpo}</body></html>`);
};
const leer = (req) => new Promise((ok) => { let t = ''; req.on('data', (d) => { t += d; }); req.on('end', () => ok(t ? JSON.parse(t) : {})); });

/** Aviso firmado igual que Mercado Pago. */
async function avisar(id) {
  const ts = String(Math.floor(Date.now() / 1000));
  const requestId = randomUUID();
  const v1 = createHmac('sha256', SECRETO).update(`id:${id};request-id:${requestId};ts:${ts};`).digest('hex');
  try {
    const r = await fetch(`${WEB}/api/tienda/webhook?data.id=${id}&type=payment`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-request-id': requestId, 'x-signature': `ts=${ts},v1=${v1}` },
      body: JSON.stringify({ type: 'payment', data: { id } }),
    });
    console.log(`simulador: aviso del pago ${id} → ${r.status}`);
  } catch (err) {
    console.log(`simulador: no se pudo avisar (${err.message})`);
  }
}

createServer(async (req, res) => {
  const url = new URL(req.url, SIM);
  const ruta = url.pathname;

  if (req.method === 'POST' && ruta === '/checkout/preferences') {
    const pref = await leer(req);
    const id = `sim-${randomUUID().slice(0, 8)}`;
    preferencias.set(id, pref);
    return json(res, 201, { id, init_point: `${SIM}/pagar?pref=${id}` });
  }
  if (req.method === 'POST' && ruta === '/emails') {
    correos.push({ ...(await leer(req)), fecha: new Date() });
    console.log(`simulador: correo a ${correos.at(-1).to} · ${correos.at(-1).subject}`);
    return json(res, 200, { id: randomUUID() });
  }
  if (ruta === '/v1/payments/search') {
    const ref = url.searchParams.get('external_reference');
    return json(res, 200, { results: [...pagos.values()].filter((p) => p.external_reference === ref).reverse() });
  }
  if (ruta.startsWith('/v1/payments/')) {
    const pago = pagos.get(ruta.split('/').pop());
    return pago ? json(res, 200, pago) : json(res, 404, { message: 'not found' });
  }

  if (ruta === '/pagar') {
    const id = url.searchParams.get('pref');
    const pref = preferencias.get(id);
    if (!pref) return html(res, '<h1>Ese enlace de pago no existe</h1>');
    const ir = (estado) => `${SIM}/resultado?pref=${encodeURIComponent(id)}&estado=${estado}`;
    return html(res, `<h1>Mercado Pago · simulador</h1><p><b>${esc(pref.items[0].title)}</b><br>$${pref.items[0].unit_price.toLocaleString('es-CO')} ${esc(pref.items[0].currency_id)} · ${esc(pref.payer.email)}</p>
<a class="b" href="${ir('approved')}">Pagar (aprobado)</a>
<a class="b" href="${ir('pending')}">Pagar con PSE (queda pendiente)</a>
<a class="b" href="${ir('rejected')}">Pago rechazado</a>
<a class="b g" href="${esc(pref.back_urls.failure)}">Volver sin pagar</a>`);
  }
  if (ruta === '/resultado') {
    const pref = preferencias.get(url.searchParams.get('pref'));
    const estado = url.searchParams.get('estado');
    if (!pref || !['approved', 'pending', 'rejected'].includes(estado)) return json(res, 400, {});
    const id = String(randomInt(1e9, 2e9));
    pagos.set(id, {
      id: Number(id), external_reference: pref.external_reference, status: estado,
      status_detail: estado === 'approved' ? 'accredited' : estado === 'pending' ? 'pending_waiting_transfer' : 'cc_rejected_other_reason',
      currency_id: 'COP', transaction_amount: pref.items[0].unit_price * pref.items[0].quantity, payment_method_id: 'pse', live_mode: false,
    });
    await avisar(id);
    const destino = pref.back_urls[{ approved: 'success', pending: 'pending', rejected: 'failure' }[estado]];
    res.writeHead(302, { Location: `${destino}${destino.includes('?') ? '&' : '?'}payment_id=${id}&status=${estado}` });
    return res.end();
  }
  if (ruta === '/aprobar') {
    const pago = pagos.get(url.searchParams.get('id'));
    if (!pago) return json(res, 404, {});
    Object.assign(pago, { status: 'approved', status_detail: 'accredited' });
    await avisar(String(pago.id));
    res.writeHead(302, { Location: '/correos' });
    return res.end();
  }
  if (ruta === '/correos.json') return json(res, 200, correos);
  if (ruta === '/correos' || ruta === '/') {
    const pendientes = [...pagos.values()].filter((p) => p.status === 'pending')
      .map((p) => `<a class="b" href="/aprobar?id=${p.id}">Aprobar el PSE pendiente de ${esc(p.external_reference)}</a>`).join('');
    const lista = [...correos].reverse().map((c) => `<article><p><b>${esc(c.subject)}</b><br><small>para ${esc([c.to].flat().join(', '))}</small></p>${
      [...String(c.text).matchAll(/https?:\/\/\S+/g)].map((m) => `<a href="${esc(m[0])}">${esc(m[0])}</a>`).join('<br>')
    }<pre>${esc(c.text)}</pre></article>`).join('');
    return html(res, `<h1>Correos del simulador</h1><p><a href="${WEB}/preventa">Ir a la preventa</a></p>${pendientes}${lista || '<p>Todavía no hay correos.</p>'}`);
  }
  json(res, 404, {});
}).listen(PUERTO_SIM, '127.0.0.1', () => {
  console.log(`Simulador de pagos y correo en ${SIM}/correos`);
  const web = spawn(process.execPath, ['server.mjs'], {
    cwd: RAIZ,
    stdio: 'inherit',
    env: {
      ...process.env,
      NODE_ENV: 'development', PORT: String(PUERTO_WEB), SITE_URL: WEB,
      MP_API_BASE: SIM, RESEND_API_BASE: SIM, MP_ACCESS_TOKEN: 'APP_USR-simulador', MP_WEBHOOK_SECRET: SECRETO,
      TIENDA_SECRET: 'solo-para-el-simulador-local-0123456789', RESEND_API_KEY: 're_simulador', MAIL_FROM: 'Simulador <preventa@localhost.test>',
      ADMIN_CLAVE: 'clave-del-simulador-local', TIENDA_MODO: 'prueba', DATA_DIR: process.env.DATA_DIR || fileURLToPath(new URL('../.data/simulador', import.meta.url)),
      CHAT_ENABLED: 'false', GEMINI_API_KEY: '',
    },
  });
  web.on('exit', (c) => process.exit(c ?? 0));
  for (const s of ['SIGINT', 'SIGTERM']) process.on(s, () => web.kill(s));
});
