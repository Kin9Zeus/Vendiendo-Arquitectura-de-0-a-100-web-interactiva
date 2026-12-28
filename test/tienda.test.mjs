/**
 * La preventa de extremo a extremo, con Mercado Pago y el correo simulados:
 * precio fijado por el servidor, firma de avisos, idempotencia, cupo, cierre,
 * datos de envío, PQR, exportación y fallos de proveedores.
 */
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { createHmac } from 'node:crypto';
import { writeFileSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { crearTienda, csv } from '../server/tienda/handler.mjs';
import { firmaValida } from '../server/tienda/mercadopago.mjs';
import { crearCofre } from '../server/tienda/cripto.mjs';
import { sumarHabiles, fechaMP } from '../server/tienda/pedidos.mjs';

const ORIGEN = 'https://www.uvalibros.com';
const WEBHOOK = 'secreto-de-webhook';
const ADMIN = 'clave-de-administracion-larga';
const ANTES = Date.parse('2026-12-28T10:00:00-05:00');
const silencio = { log() {}, warn() {}, error() {} };
const servidores = [];
after(() => servidores.forEach((s) => s.close()));

const ENVIO = {
  nombre: 'Camila Restrepo Gómez', tipoDoc: 'CC', documento: '1088123456', telefono: '300 123 4567',
  departamento: 'Risaralda', ciudad: 'Pereira', direccion: 'Calle 19 # 9-50 apto 301', complemento: '', indicaciones: '',
  dedicatoriaPara: 'Camila', dedicatoriaNota: '', confirmo: true,
};

async function montar(extraEnv = {}) {
  let ahora = ANTES;
  const mp = { preferencias: [], pagos: new Map(), caido: false };
  const correos = { enviados: [], fallar: 0 };
  let n = 0;
  const falso = async (url, opciones = {}) => {
    const u = new URL(url);
    const ok = (cuerpo, status = 200) => new Response(JSON.stringify(cuerpo), { status, headers: { 'Content-Type': 'application/json' } });
    if (u.pathname === '/emails') {
      if (correos.fallar > 0) { correos.fallar -= 1; return ok({ message: 'caído' }, 503); }
      correos.enviados.push(JSON.parse(opciones.body));
      return ok({ id: 'correo' });
    }
    if (mp.caido) return ok({ message: 'error' }, 500);
    assert.equal(opciones.headers.Authorization, 'Bearer APP_USR-prueba');
    if (u.pathname === '/checkout/preferences') {
      n += 1;
      mp.preferencias.push(JSON.parse(opciones.body));
      return ok({ id: `pref-${n}`, init_point: `https://www.mercadopago.com.co/checkout/v1/redirect?pref_id=pref-${n}` }, 201);
    }
    if (u.pathname === '/v1/payments/search') {
      return ok({ results: [...mp.pagos.values()].filter((p) => p.external_reference === u.searchParams.get('external_reference')) });
    }
    const pago = mp.pagos.get(u.pathname.split('/').pop());
    return pago ? ok(pago) : ok({ message: 'not found' }, 404);
  };

  const env = {
    NODE_ENV: 'test', SITE_URL: ORIGEN, DATA_DIR: ':memory:', TIENDA_SECRET: 's'.repeat(40),
    MP_ACCESS_TOKEN: 'APP_USR-prueba', MP_WEBHOOK_SECRET: WEBHOOK, RESEND_API_KEY: 're_prueba',
    MAIL_FROM: 'UVA <preventa@uvalibros.com>', ADMIN_CLAVE: ADMIN, ...extraEnv,
  };
  const tienda = crearTienda(env, { fetch: falso, reloj: () => ahora, registrar: silencio, silencioso: true });
  const servidor = createServer((req, res) => tienda.handle(req, res, new URL(req.url, 'http://x')));
  await new Promise((r) => servidor.listen(0, '127.0.0.1', r));
  servidores.push(servidor);
  const base = `http://127.0.0.1:${servidor.address().port}`;

  let ip = 0;
  async function pedir(ruta, { metodo = 'GET', cuerpo, cookie, cabeceras = {}, origen = ORIGEN, desde } = {}) {
    ip += 1;
    const r = await fetch(`${base}/api/tienda/${ruta}`, {
      method: metodo,
      headers: {
        'X-Real-IP': desde ?? `10.0.${Math.floor(ip / 200)}.${ip % 200}`,
        ...(cuerpo !== undefined ? { 'Content-Type': 'application/json' } : {}),
        ...(metodo === 'POST' && origen ? { Origin: origen } : {}),
        ...(cookie ? { Cookie: cookie } : {}),
        ...cabeceras,
      },
      body: cuerpo === undefined ? undefined : typeof cuerpo === 'string' ? cuerpo : JSON.stringify(cuerpo),
    });
    const texto = await r.text();
    let datos = null;
    try { datos = JSON.parse(texto); } catch { datos = texto; }
    return { status: r.status, datos, cookie: r.headers.get('set-cookie')?.split(';')[0], cabeceras: r.headers };
  }

  const comprar = async (correo = 'camila@ejemplo.co', extra = {}) => pedir('pedido', {
    metodo: 'POST', cuerpo: { sku: 'va-preventa', correo, condiciones: true, datos: true, mayor: true, ...extra },
  });

  const pagar = (ref, cambios = {}) => {
    const id = String(cambios.id ?? 9000 + mp.pagos.size + 1);
    mp.pagos.set(id, { id: Number(id), external_reference: ref, status: 'approved', status_detail: 'accredited', currency_id: 'COP', transaction_amount: 140000, payment_method_id: 'pse', live_mode: true, ...cambios });
    return id;
  };

  const avisar = (id, { secreto = WEBHOOK, firmar = true } = {}) => {
    const ts = String(Math.floor(ahora / 1000));
    const v1 = createHmac('sha256', secreto).update(`id:${id};request-id:req-1;ts:${ts};`).digest('hex');
    return pedir(`webhook?source_news=webhooks&data.id=${id}&type=payment`, {
      metodo: 'POST', origen: null, cuerpo: { type: 'payment', data: { id } },
      cabeceras: { 'x-request-id': 'req-1', ...(firmar ? { 'x-signature': `ts=${ts},v1=${v1}` } : {}) },
    });
  };

  const despachar = async () => { await tienda.pedidos.procesarCorreos(); await tienda.pedidos.procesarCorreos(); };
  return { base, tienda, mp, correos, pedir, comprar, pagar, avisar, despachar, reloj: { poner: (v) => { ahora = v; }, avanzar: (v) => { ahora += v; }, ahora: () => ahora } };
}

test('el precio, el cupo y los medios de pago los fija el servidor', async () => {
  const t = await montar();
  const estado = await t.pedir('estado?sku=va-preventa');
  assert.equal(estado.datos.abierta, true);
  assert.equal(t.tienda.abierta(), true);
  assert.equal(estado.datos.restantes, 50);
  assert.equal(estado.datos.precio, 140000);

  const r = await t.comprar('Camila@Ejemplo.co', { precio: 1, monto: 1, unit_price: 1, cantidad: 99 });
  assert.equal(r.status, 201);
  assert.match(r.datos.ref, /^VA-/);
  assert.match(r.datos.url, /mercadopago\.com\.co/);
  const pref = t.mp.preferencias[0];
  assert.equal(pref.items[0].unit_price, 140000);
  assert.equal(pref.items[0].quantity, 1);
  assert.equal(pref.items[0].currency_id, 'COP');
  assert.equal(pref.external_reference, r.datos.ref);
  assert.equal(pref.payer.email, 'camila@ejemplo.co');
  assert.deepEqual(pref.payment_methods.excluded_payment_types, [{ id: 'ticket' }, { id: 'atm' }]);
  assert.equal(pref.auto_return, 'approved');
  assert.equal(pref.expires, true);
  assert.match(pref.notification_url, /\/api\/tienda\/webhook/);
  assert.match(r.cookie, /^va_pedido=VA-/);

  // El mismo navegador retoma su intento; conocer el correo no da acceso al pedido ajeno
  const mismo = await t.pedir('pedido', { metodo: 'POST', cookie: r.cookie, cuerpo: { sku: 'va-preventa', correo: 'camila@ejemplo.co', condiciones: true, datos: true, mayor: true } });
  assert.equal(mismo.datos.ref, r.datos.ref);
  assert.equal(t.mp.preferencias.length, 1);
  const extrano = await t.comprar('camila@ejemplo.co');
  assert.notEqual(extrano.datos.ref, r.datos.ref);
  assert.notEqual(extrano.cookie, r.cookie);
});

test('un correo malicioso no puede colgar el servidor', async () => {
  const t = await montar();
  const inicio = performance.now();
  for (const malo of ['a.'.repeat(126), `${'a.'.repeat(120)}@`, `a@${'a-'.repeat(120)}`, `a@${'a.'.repeat(120)}1`]) {
    assert.equal((await t.comprar(malo)).status, 422);
  }
  assert.ok(performance.now() - inicio < 1000, 'la validación tardó demasiado');
  for (const bueno of ['juan.perez+libro@correo.com.co', 'a_b-c@sub.dominio.co']) assert.equal((await t.comprar(bueno)).status, 201, bueno);
});

test('rechaza solicitudes de otros sitios, sin aceptar condiciones o con campo trampa', async () => {
  const t = await montar();
  const cuerpo = { sku: 'va-preventa', correo: 'a@b.co', condiciones: true, datos: true, mayor: true };
  assert.equal((await t.pedir('pedido', { metodo: 'POST', cuerpo, origen: 'https://malo.example' })).status, 403);
  assert.equal((await t.pedir('pedido', { metodo: 'POST', cuerpo, origen: null })).status, 403);
  assert.equal((await t.pedir('pedido', { metodo: 'POST', cuerpo, cabeceras: { 'Content-Type': 'text/plain' } })).status, 415);
  assert.equal((await t.comprar('a@b.co', { condiciones: false })).status, 422);
  assert.equal((await t.comprar('a@b.co', { datos: false })).status, 422);
  assert.equal((await t.comprar('a@b.co', { mayor: false })).status, 422);
  assert.equal((await t.comprar('no-es-correo')).status, 422);
  assert.equal((await t.comprar('a@b.co', { web: 'spam' })).status, 400);
  assert.equal((await t.pedir('pedido', { metodo: 'POST', cuerpo: '{"sku":' })).status, 400);
  assert.equal((await t.pedir('pedido', { metodo: 'POST', cuerpo: 'x'.repeat(20_000) })).status, 413);
  assert.equal((await t.pedir('pedido', { metodo: 'PUT' })).status, 405);
  assert.equal((await t.pedir('nada')).status, 404);
  assert.equal(t.mp.preferencias.length, 0);
});

test('limita los intentos por IP', async () => {
  const t = await montar();
  const estados = [];
  for (let i = 0; i < 12; i++) estados.push((await t.pedir('pedido', { metodo: 'POST', desde: '1.1.1.1', cuerpo: { sku: 'va-preventa', correo: `p${i}@b.co`, condiciones: true, datos: true, mayor: true } })).status);
  assert.deepEqual(estados.slice(0, 10), Array(10).fill(201));
  assert.equal(estados[10], 429);
});

test('solo un aviso firmado y verificado contra Mercado Pago marca el pago', async () => {
  const t = await montar();
  const { datos, cookie } = await t.comprar();
  const id = t.pagar(datos.ref);

  assert.equal((await t.avisar(id, { firmar: false })).status, 401);
  assert.equal((await t.avisar(id, { secreto: 'otro' })).status, 401);
  assert.equal(t.tienda.pedidos.estado().restantes, 50);

  assert.equal((await t.avisar(id)).status, 200);
  assert.equal((await t.avisar(id)).status, 200); // repetido
  await t.despachar();
  assert.equal(t.correos.enviados.length, 2); // comprador + tienda, sin duplicados
  const [comprador, uva] = t.correos.enviados;
  assert.deepEqual(comprador.to, ['camila@ejemplo.co']);
  assert.match(comprador.text, /140\.000/);
  assert.match(comprador.text, /30 de enero de 2027/);
  assert.match(comprador.text, /\/preventa\/pedido#t=VA-/);
  assert.deepEqual(uva.to, ['arquitecturauva@gmail.com']);

  const vista = await t.pedir('pedido', { cookie });
  assert.equal(vista.datos.estado, 'pagado');
  assert.equal(vista.datos.correo.includes('camila'), false); // correo oculto
  assert.equal(t.tienda.pedidos.estado().restantes, 49);

  // Aviso de un pago inexistente (la simulación del panel) no es un error
  assert.equal((await t.avisar('123456')).status, 200);
  // Si Mercado Pago no responde, se pide reintento
  t.mp.caido = true;
  assert.equal((await t.avisar(id)).status, 500);
});

test('PSE pendiente y aprobado después del cierre se respeta; el pedido se puede consultar', async () => {
  const t = await montar();
  const { datos, cookie } = await t.comprar();
  const id = t.pagar(datos.ref, { status: 'pending', status_detail: 'pending_waiting_transfer' });
  await t.avisar(id);
  assert.equal((await t.pedir('pedido', { cookie })).datos.estado, 'pendiente');
  assert.equal(t.tienda.pedidos.estado().restantes, 49); // aparta cupo mientras está fresco
  assert.equal((await t.pedir('envio', { metodo: 'POST', cookie, cuerpo: ENVIO })).status, 409);

  t.reloj.poner(Date.parse('2027-01-01T09:00:00-05:00'));
  assert.equal(t.tienda.pedidos.estado().motivo, 'cerrada');
  assert.equal((await t.comprar('tarde@b.co')).status, 409);
  t.pagar(datos.ref, { id });
  await t.avisar(id);
  assert.equal((await t.pedir('pedido', { cookie })).datos.estado, 'pagado');
});

test('si el aviso nunca llega, la conciliación encuentra el pago', async () => {
  const t = await montar();
  const { datos, cookie } = await t.comprar();
  t.pagar(datos.ref);
  t.reloj.avanzar(20_000);
  assert.equal((await t.pedir('pedido', { cookie })).datos.estado, 'pagado');
});

test('monto o moneda alterados quedan en revisión y avisan a la tienda', async () => {
  for (const cambio of [{ transaction_amount: 1000 }, { currency_id: 'USD' }]) {
    const t = await montar();
    const { datos, cookie } = await t.comprar();
    await t.avisar(t.pagar(datos.ref, cambio));
    await t.despachar();
    assert.equal((await t.pedir('pedido', { cookie })).datos.estado, 'revision');
    assert.match(t.correos.enviados.at(-1).subject, /no coincide/);
    assert.equal((await t.pedir('envio', { metodo: 'POST', cookie, cuerpo: ENVIO })).status, 409);
  }
});

test('reembolso, contracargo, doble cobro y rechazo', async () => {
  const t = await montar();
  const { datos, cookie } = await t.comprar();
  const rechazado = t.pagar(datos.ref, { status: 'rejected' });
  await t.avisar(rechazado);
  assert.equal((await t.pedir('pedido', { cookie })).datos.estado, 'rechazado');

  const bueno = t.pagar(datos.ref);
  await t.avisar(bueno);
  await t.avisar(rechazado); // aviso viejo fuera de orden: no baja el estado
  assert.equal((await t.pedir('pedido', { cookie })).datos.estado, 'pagado');

  const doble = t.pagar(datos.ref); // segundo cobro
  await t.avisar(doble);
  await t.despachar();
  assert.equal(t.correos.enviados.filter((c) => /duplicado/i.test(c.subject)).length, 1);

  // Devolver solo el cobro repetido deja el pedido pagado
  t.pagar(datos.ref, { id: doble, status: 'refunded' });
  await t.avisar(doble);
  assert.equal((await t.pedir('pedido', { cookie })).datos.estado, 'pagado');

  // Reembolso sin aviso: la revisión diaria de pagados lo detecta
  t.pagar(datos.ref, { id: bueno, status: 'refunded' });
  t.reloj.avanzar(25 * 3600_000);
  await t.tienda.pedidos.mantenimiento();
  assert.equal((await t.pedir('pedido', { cookie })).datos.estado, 'reembolsado');
});

test('datos de envío: solo con pago, validados, una vez, y llegan a UVA', async () => {
  const t = await montar();
  const { datos, cookie } = await t.comprar();
  await t.avisar(t.pagar(datos.ref));

  assert.equal((await t.pedir('envio', { metodo: 'POST', cuerpo: ENVIO })).status, 401);
  for (const [campo, valor] of [['telefono', '123'], ['departamento', 'Texas'], ['nombre', '<script>alert(1)</script>'], ['documento', "1' OR 1=1"], ['dedicatoriaPara', ''], ['confirmo', false], ['direccion', 'x'.repeat(200)]]) {
    const r = await t.pedir('envio', { metodo: 'POST', cookie, cuerpo: { ...ENVIO, [campo]: valor } });
    assert.equal(r.status, 422, campo);
    assert.equal(r.datos.campo, campo);
  }
  assert.equal((await t.pedir('envio', { metodo: 'POST', cookie, cuerpo: ENVIO })).status, 201);
  assert.equal((await t.pedir('envio', { metodo: 'POST', cookie, cuerpo: ENVIO })).status, 409);
  await t.despachar();
  const uva = t.correos.enviados.find((c) => c.subject.startsWith('Datos de envío VA-'));
  assert.match(uva.text, /1088123456/);
  assert.match(uva.text, /Calle 19 # 9-50 apto 301/);
  assert.match(uva.text, /3001234567/);
  const vista = await t.pedir('pedido', { cookie });
  assert.equal(vista.datos.envio.ciudad, 'Pereira');
  assert.equal(JSON.stringify(vista.datos).includes('1088123456'), false); // el documento no vuelve al navegador
});

test('cupo: agotada no vende y el pago 51 queda marcado', async () => {
  const t = await montar();
  const rezagado = await t.comprar('rezagado@b.co');
  for (let i = 0; i < 50; i++) {
    const r = await t.comprar(`c${i}@b.co`);
    assert.equal(r.status, 201, `compra ${i}`);
    t.tienda.pedidos.aplicarPago(t.mp.pagos.get(t.pagar(r.datos.ref)));
  }
  assert.equal(t.tienda.pedidos.estado().motivo, 'agotada');
  assert.equal((await t.comprar('otro@b.co')).status, 409);
  t.tienda.pedidos.aplicarPago(t.mp.pagos.get(t.pagar(rezagado.datos.ref)));
  for (let i = 0; i < 20; i++) await t.despachar();
  assert.equal(t.correos.enviados.filter((c) => /cupo/.test(c.subject)).length, 1);
});

test('crear pedidos sin pagar no agota el cupo', async () => {
  const t = await montar();
  for (let i = 0; i < 60; i++) await t.comprar(`robot${i}@b.co`);
  assert.equal(t.tienda.pedidos.estado().restantes, 50);
});

test('si el correo falla se reintenta; si Mercado Pago falla no se cobra nada', async () => {
  const t = await montar();
  const { datos } = await t.comprar();
  t.correos.fallar = 2;
  await t.avisar(t.pagar(datos.ref));
  await t.despachar();
  assert.equal(t.correos.enviados.length, 0);
  t.reloj.avanzar(10 * 60_000);
  await t.despachar();
  assert.equal(t.correos.enviados.length, 2);

  t.mp.caido = true;
  const r = await t.comprar('nuevo@b.co');
  assert.equal(r.status, 502);
  assert.match(r.datos.mensaje, /No se hizo ningún cobro/);
});

test('el enlace del correo abre el pedido; uno alterado no', async () => {
  const t = await montar();
  const { datos } = await t.comprar();
  const token = t.tienda.cofre.token(datos.ref);
  const ok = await t.pedir('sesion', { metodo: 'POST', cuerpo: { token } });
  assert.equal(ok.status, 200);
  assert.match(ok.cookie, /va_pedido=/);
  const mal = await t.pedir('sesion', { metodo: 'POST', cuerpo: { token: `${token.slice(0, -2)}xx` } });
  assert.equal(mal.status, 401);
  assert.equal((await t.pedir('pedido', { cookie: `va_pedido=${datos.ref}.falso` })).status, 401);
  assert.equal(crearCofre('z'.repeat(40)).referenciaDe(token), null);
});

test('reenviar el enlace no revela si el correo existe', async () => {
  const t = await montar();
  const { datos } = await t.comprar();
  await t.avisar(t.pagar(datos.ref));
  await t.despachar();
  const si = await t.pedir('enlace', { metodo: 'POST', cuerpo: { correo: 'camila@ejemplo.co' } });
  const no = await t.pedir('enlace', { metodo: 'POST', cuerpo: { correo: 'nadie@b.co' } });
  assert.deepEqual(si.datos, no.datos);
  await t.despachar();
  assert.equal(t.correos.enviados.filter((c) => c.subject.startsWith('Tu enlace')).length, 1);
});

test('PQR con radicado, fecha y seguimiento', async () => {
  const t = await montar();
  const r = await t.pedir('pqr', { metodo: 'POST', cuerpo: { tipo: 'retracto', nombre: 'Juan Pérez', correo: 'juan@b.co', pedido: 'va-abc', mensaje: 'Quiero devolver el libro, por favor.', datos: true } });
  assert.equal(r.status, 201);
  assert.match(r.datos.radicado, /^PQR-20261228-[2-9A-Z]{6}$/);
  await t.despachar();
  assert.equal(t.correos.enviados.length, 2);
  const ver = await t.pedir('pqr/consulta', { metodo: 'POST', cuerpo: { radicado: r.datos.radicado, correo: 'juan@b.co' } });
  assert.equal(ver.datos.estado, 'recibida');
  const ajeno = await t.pedir('pqr/consulta', { metodo: 'POST', cuerpo: { radicado: r.datos.radicado, correo: 'otro@b.co' } });
  assert.equal(ajeno.status, 404);

  // UVA marca el avance desde su panel y el comprador lo ve
  const auth = { Authorization: `Basic ${Buffer.from(`uva:${ADMIN}`).toString('base64')}`, 'Content-Type': 'application/x-www-form-urlencoded' };
  const panel = await t.pedir('admin', { cabeceras: { Authorization: auth.Authorization } });
  assert.match(panel.datos, new RegExp(r.datos.radicado));
  const form = `radicado=${r.datos.radicado}&estado=respondida`;
  const ajenoPost = await fetch(`${t.base}/api/tienda/admin/pqr`, { method: 'POST', body: form, headers: { ...auth, Origin: 'https://malo.example' }, redirect: 'manual' });
  assert.equal(ajenoPost.status, 403);
  const ok = await fetch(`${t.base}/api/tienda/admin/pqr`, { method: 'POST', body: form, headers: { ...auth, Origin: ORIGEN }, redirect: 'manual' });
  assert.equal(ok.status, 303);
  const despues = await t.pedir('pqr/consulta', { metodo: 'POST', cuerpo: { radicado: r.datos.radicado, correo: 'juan@b.co' } });
  assert.equal(despues.datos.estado, 'respondida');
});

test('exportación protegida y sin fórmulas inyectadas', async () => {
  const t = await montar();
  const { datos, cookie } = await t.comprar();
  await t.avisar(t.pagar(datos.ref));
  await t.pedir('envio', { metodo: 'POST', cookie, cuerpo: { ...ENVIO, indicaciones: '=HYPERLINK("http://malo")' } });
  const basico = (clave) => ({ Authorization: `Basic ${Buffer.from(`uva:${clave}`).toString('base64')}` });
  assert.equal((await t.pedir('admin/pedidos.csv')).status, 401);
  const ok = await t.pedir('admin/pedidos.csv', { cabeceras: basico(ADMIN) });
  assert.equal(ok.status, 200);
  assert.match(ok.datos, /"'=HYPERLINK\(""http:\/\/malo""\)"/);
  assert.match(ok.datos, /1088123456/);
  for (let i = 0; i < 5; i++) await t.pedir('admin/pedidos.csv', { cabeceras: basico('mala'), desde: '9.9.9.9' });
  assert.equal((await t.pedir('admin/pedidos.csv', { cabeceras: basico(ADMIN), desde: '9.9.9.9' })).status, 429);
  assert.match(csv([{ a: '@x', b: '+1' }]), /"'@x";"'\+1"/);
});

test('sin configurar o sin disco, la tienda se cierra sin tumbar la web', async () => {
  const sin = await montar({ MP_ACCESS_TOKEN: '' });
  assert.equal((await sin.pedir('estado')).datos.motivo, 'no_disponible');
  assert.equal((await sin.comprar()).status, 409);

  const carpeta = mkdtempSync(join(tmpdir(), 'va-'));
  const archivo = join(carpeta, 'no-es-carpeta');
  writeFileSync(archivo, 'x');
  const rota = await montar({ DATA_DIR: archivo });
  assert.equal((await rota.pedir('estado')).datos.abierta, false);
  assert.equal((await rota.comprar()).status, 503);
  rmSync(carpeta, { recursive: true, force: true });

  const prod = crearTienda({ NODE_ENV: 'production', SITE_URL: ORIGEN, MP_API_BASE: 'http://atacante.example' }, { silencioso: true, registrar: silencio });
  assert.equal(prod.lista, false);
  assert.equal(prod.cfg.mpBase, 'https://api.mercadopago.com'); // en producción no se puede redirigir la API
  assert.ok(prod.cfg.faltan.includes('volumen persistente en Railway (o DATA_DIR)'));
});

test('los pedidos sobreviven a un reinicio y los datos van cifrados en disco', async () => {
  const carpeta = mkdtempSync(join(tmpdir(), 'va-'));
  const uno = await montar({ DATA_DIR: carpeta });
  const { datos, cookie } = await uno.comprar('secreto@ejemplo.co');
  await uno.avisar(uno.pagar(datos.ref));
  await uno.pedir('envio', { metodo: 'POST', cookie, cuerpo: ENVIO });
  uno.tienda.cerrar();

  const { readFileSync, readdirSync } = await import('node:fs');
  const crudo = readdirSync(carpeta).map((f) => readFileSync(join(carpeta, f)).toString('latin1')).join('');
  for (const dato of ['secreto@ejemplo.co', '1088123456', 'Restrepo', '3001234567']) assert.equal(crudo.includes(dato), false, dato);

  const dos = await montar({ DATA_DIR: carpeta });
  assert.equal((await dos.pedir('pedido', { cookie })).datos.estado, 'pagado');
  dos.tienda.cerrar();
  rmSync(carpeta, { recursive: true, force: true });
});

test('los pedidos de prueba no ocupan cupo real ni salen en el panel', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'tienda-modo-'));
  try {
    const ensayo = await montar({ DATA_DIR: dir, TIENDA_MODO: 'prueba' });
    const { datos } = await ensayo.comprar('ensayo@ejemplo.co');
    await ensayo.avisar(ensayo.pagar(datos.ref, { live_mode: false }));
    assert.equal((await ensayo.pedir('estado?sku=va-preventa')).datos.restantes, 49);
    ensayo.tienda.cerrar();

    const real = await montar({ DATA_DIR: dir });
    assert.equal((await real.pedir('estado?sku=va-preventa')).datos.restantes, 50);
    assert.equal(real.tienda.pedidos.filasPedidos().length, 0);
    const venta = await real.comprar('real@ejemplo.co');
    await real.avisar(real.pagar(venta.datos.ref, { id: 7001 }));
    real.reloj.avanzar(2 * 86_400_000);
    await real.tienda.pedidos.mantenimiento();
    await real.despachar();
    // El recordatorio de dirección sale para la venta real y nunca para la de prueba
    const recordatorios = real.correos.enviados.filter((c) => /enviamos tu libro/.test(c.subject));
    assert.deepEqual(recordatorios.map((c) => c.subject.includes(venta.datos.ref)), [true]);
    real.tienda.cerrar();
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('un pago real hecho en modo de prueba avisa a la tienda y sigue visible en el panel', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'tienda-real-'));
  try {
    const ensayo = await montar({ DATA_DIR: dir, TIENDA_MODO: 'prueba' });
    const { datos } = await ensayo.comprar('comprador@ejemplo.co');
    await ensayo.avisar(ensayo.pagar(datos.ref, { live_mode: true }));
    await ensayo.despachar();
    assert.equal(ensayo.correos.enviados.filter((c) => /marca como real/.test(c.subject)).length, 1);
    ensayo.tienda.cerrar();

    const real = await montar({ DATA_DIR: dir });
    const panel = await real.pedir('admin', { cabeceras: { Authorization: `Basic ${Buffer.from(`uva:${ADMIN}`).toString('base64')}` } });
    assert.equal(panel.status, 200);
    assert.ok(panel.datos.includes(datos.ref) && panel.datos.includes('<i>prueba</i>'));
    assert.match(panel.datos, /<b>0<\/b>pagados/);
    assert.equal(real.tienda.pedidos.filasPedidos().length, 0);
    real.tienda.cerrar();
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('los intentos sin pago, también los pendientes abandonados, se borran a los 60 días', async () => {
  const t = await montar();
  const sinPagar = await t.comprar('uno@ejemplo.co');
  const pendiente = await t.comprar('dos@ejemplo.co');
  await t.avisar(t.pagar(pendiente.datos.ref, { status: 'pending' }));
  assert.equal(t.tienda.pedidos.filasPedidos().length, 2);
  t.reloj.avanzar(61 * 86_400_000);
  await t.tienda.pedidos.mantenimiento();
  assert.deepEqual(t.tienda.pedidos.filasPedidos().filter((p) => [sinPagar.datos.ref, pendiente.datos.ref].includes(p.pedido)), []);
});

test('cerrada por decisión o por fecha, el pedido ya pagado todavía recibe los datos de envío', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'tienda-cierre-'));
  try {
    const antes = await montar({ DATA_DIR: dir });
    const compra = await antes.comprar();
    await antes.avisar(antes.pagar(compra.datos.ref));
    antes.tienda.cerrar();

    const cerrada = await montar({ DATA_DIR: dir, TIENDA_CERRADA: 'true' });
    cerrada.reloj.poner(Date.parse('2027-01-05T10:00:00-05:00'));
    assert.equal(cerrada.tienda.abierta(), false);
    assert.equal((await cerrada.comprar('otra@ejemplo.co')).status, 409);
    const ver = await cerrada.pedir('pedido', { cookie: compra.cookie });
    assert.equal(ver.datos.estado, 'pagado');
    assert.equal((await cerrada.pedir('envio', { metodo: 'POST', cuerpo: ENVIO, cookie: compra.cookie })).status, 201);
    cerrada.tienda.cerrar();
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('firma, fechas y días hábiles', () => {
  const ts = '1704908010';
  const v1 = createHmac('sha256', 'k').update(`id:1;ts:${ts};`).digest('hex');
  assert.equal(firmaValida({ cabecera: `ts=${ts},v1=${v1}`, dataId: '1', secreto: 'k' }), true);
  assert.equal(firmaValida({ cabecera: `ts=${ts},v1=${v1}`, dataId: '2', secreto: 'k' }), false);
  assert.equal(firmaValida({ cabecera: 'basura', dataId: '1', secreto: 'k' }), false);
  assert.equal(fechaMP(Date.parse('2026-12-31T23:59:59-05:00')), '2026-12-31T23:59:59.000-05:00');
  // 15 días hábiles desde el lunes 28 de diciembre: cae tres semanas después
  assert.equal(new Date(sumarHabiles(ANTES, 15)).toISOString().slice(0, 10), '2027-01-18');
});
