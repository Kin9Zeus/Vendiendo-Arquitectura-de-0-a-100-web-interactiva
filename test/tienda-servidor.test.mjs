/**
 * La tienda y las páginas de error contra el servidor real (server.mjs).
 * Necesita dist/ (npm run build); si no existe, la prueba se omite.
 */
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { request } from 'node:http';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const HAS_DIST = existsSync(`${ROOT}dist/index.html`);
const BASE = 19100 + Math.floor(Math.random() * 500);
const hijos = [];

function arrancar(puerto, extra) {
  const hijo = spawn(process.execPath, ['server.mjs'], {
    cwd: ROOT,
    env: {
      ...process.env, NODE_ENV: 'production', PORT: String(puerto), SITE_URL: 'https://www.uvalibros.com', QR_HOST: 'q.uvalibros.com',
      CHAT_ENABLED: 'false', GEMINI_API_KEY: '', MP_ACCESS_TOKEN: '', DATA_DIR: '', RAILWAY_VOLUME_MOUNT_PATH: '', ...extra,
    },
  });
  hijos.push(hijo);
  return new Promise((resolve, reject) => {
    const plazo = setTimeout(() => reject(new Error('el servidor no arrancó')), 8000);
    hijo.stdout.on('data', (d) => { if (String(d).includes('Servidor listo')) { clearTimeout(plazo); resolve(); } });
    hijo.on('exit', (c) => reject(new Error(`salió con ${c}`)));
  });
}

const pedir = (puerto, path, { method = 'GET', headers = {}, body } = {}) => new Promise((resolve, reject) => {
  const req = request({ host: '127.0.0.1', port: puerto, path, method, headers: { Host: 'www.uvalibros.com', 'X-Forwarded-Proto': 'https', ...headers } }, (res) => {
    let texto = '';
    res.on('data', (d) => { texto += d; });
    res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, texto }));
  });
  req.on('error', reject);
  req.end(body);
});

before(async () => {
  if (!HAS_DIST) return;
  await arrancar(BASE, {});
  await arrancar(BASE + 1, { MANTENIMIENTO: 'true' });
});
after(() => hijos.forEach((h) => h.kill()));

test('la tienda sin configurar queda cerrada y la web sigue en pie', { skip: !HAS_DIST }, async () => {
  const estado = await pedir(BASE, '/api/tienda/estado?sku=va-preventa');
  assert.equal(estado.status, 200);
  assert.equal(JSON.parse(estado.texto).abierta, false);
  assert.equal((await pedir(BASE, '/preventa')).status, 200);
  assert.equal((await pedir(BASE, '/healthz')).status, 200);
});

test('atajo de la preventa y rutas que intentan salir del sitio', { skip: !HAS_DIST }, async () => {
  const atajo = await pedir(BASE, '/preventade0a100?utm=ig');
  assert.equal(atajo.status, 302);
  assert.equal(atajo.headers.location, '/preventa?utm=ig');
  for (const ruta of ['//otro.sitio', '//otro.sitio/', '///otro.sitio/x.html']) {
    const r = await pedir(BASE, ruta);
    assert.ok(!r.headers.location || /^\/(?!\/)/.test(r.headers.location), `${ruta} → ${r.headers.location}`);
  }
});

test('páginas de error propias y sin índice', { skip: !HAS_DIST }, async () => {
  const no = await pedir(BASE, '/no-existe');
  assert.equal(no.status, 404);
  assert.match(no.texto, /Error 404/);
  const metodo = await pedir(BASE, '/', { method: 'POST' });
  assert.equal(metodo.status, 405);
  assert.match(metodo.texto, /Error 405/);
  assert.equal(metodo.headers.allow, 'GET, HEAD');
  for (const c of [400, 401, 403, 408, 429, 500, 502, 503]) {
    const r = await pedir(BASE, `/error/${c}`);
    assert.equal(r.status, c);
    assert.match(r.texto, new RegExp(`Error ${c}`));
    assert.equal(r.headers['x-robots-tag'], 'noindex');
  }
  assert.equal((await pedir(BASE, '/.env')).status, 404);
  assert.equal((await pedir(BASE, '/..%2f..%2fpackage.json')).status, 404);
});

test('la página del pedido no se indexa ni filtra su dirección', { skip: !HAS_DIST }, async () => {
  const r = await pedir(BASE, '/preventa/pedido');
  assert.equal(r.status, 200);
  assert.equal(r.headers['referrer-policy'], 'no-referrer');
  assert.equal(r.headers['x-robots-tag'], 'noindex');
});

test('mantenimiento: 503 en las páginas, con salud y avisos de pago vivos', { skip: !HAS_DIST }, async () => {
  const pagina = await pedir(BASE + 1, '/preventa');
  assert.equal(pagina.status, 503);
  assert.match(pagina.texto, /Error 503/);
  assert.equal((await pedir(BASE + 1, '/healthz')).status, 200);
  // El webhook sigue llegando a la tienda (aquí responde 503 porque no está configurada, no la página)
  const aviso = await pedir(BASE + 1, '/api/tienda/webhook', { method: 'POST', body: '{}' });
  assert.match(aviso.headers['content-type'], /application\/json/);
});
