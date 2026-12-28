/**
 * API de la tienda (/api/tienda/*).
 *
 *   GET  estado?sku=            disponibilidad y precio (lo decide el servidor)
 *   POST pedido                 crea el pedido y devuelve el enlace de Mercado Pago
 *   POST sesion                 abre un pedido desde el enlace del correo
 *   GET  pedido                 estado del pedido de este navegador
 *   POST envio                  datos de envío (solo con el pago aprobado)
 *   POST enlace                 reenvía el enlace por correo
 *   POST pqr · pqr/consulta     peticiones, quejas y reclamos con radicado
 *   POST webhook                avisos de Mercado Pago (firma verificada)
 *   GET  admin · admin/pedidos.csv · admin/pqr.csv · POST admin/pqr   (usuario «uva» + ADMIN_CLAVE)
 *
 * No se registran datos personales ni tokens.
 */
import { createHash, randomBytes } from 'node:crypto';
import { cargarConfigTienda } from './config.mjs';
import { abrirBase } from './db.mjs';
import { crearCofre, igualSeguro } from './cripto.mjs';
import { crearMP, firmaValida, ErrorMP } from './mercadopago.mjs';
import { crearEnviador } from './correos.mjs';
import { crearPedidos } from './pedidos.mjs';
import { crearLimites } from './limites.mjs';
import { ErrorTienda, datosPedido, datosEnvio, datosPQR, correo as validarCorreo, objeto } from './validar.mjs';
import { PRODUCTOS } from './catalogo.mjs';
import { paginaAdmin, CSP_ADMIN } from './admin.mjs';

const MAX_CUERPO = 12_000;
const MIN = 60_000;
const HORA = 60 * MIN;

const json = (res, status, cuerpo, cabeceras = {}) => {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...cabeceras });
  res.end(JSON.stringify(cuerpo));
};

function leerCuerpo(req, max = MAX_CUERPO) {
  return new Promise((resolve, reject) => {
    let total = 0;
    const partes = [];
    req.on('data', (c) => {
      total += c.length;
      if (total > max) {
        req.removeAllListeners('data');
        req.resume();
        reject(new ErrorTienda(413, 'grande', 'La solicitud es demasiado grande.'));
        return;
      }
      partes.push(c);
    });
    req.on('end', () => resolve(Buffer.concat(partes).toString('utf8')));
    req.on('error', reject);
  });
}

const comoJson = (texto) => {
  try { return JSON.parse(texto); } catch { throw new ErrorTienda(400, 'solicitud', 'Solicitud no válida.'); }
};

/** CSV para Excel en español: separador «;», BOM y sin fórmulas inyectadas. */
export function csv(filas) {
  if (!filas.length) return '﻿sin registros\r\n';
  const columnas = Object.keys(filas[0]);
  const fechas = new Set(['creado', 'pagado', 'datos_recibidos', 'fecha', 'vence']);
  const celda = (valor, columna) => {
    let t = valor === null || valor === undefined ? '' : String(valor);
    if (t && fechas.has(columna) && typeof valor === 'number') t = new Intl.DateTimeFormat('es-CO', { dateStyle: 'short', timeStyle: 'short', timeZone: 'America/Bogota' }).format(valor);
    if (/^[=+\-@\t\r]/.test(t)) t = `'${t}`;
    return `"${t.replace(/"/g, '""')}"`;
  };
  return `﻿${columnas.join(';')}\r\n${filas.map((f) => columnas.map((c) => celda(f[c], c)).join(';')).join('\r\n')}\r\n`;
}

export function crearTienda(env = process.env, deps = {}) {
  const cfg = deps.cfg ?? cargarConfigTienda(env);
  const reloj = deps.reloj ?? (() => Date.now());
  const registrar = deps.registrar ?? console;

  let pedidos = null;
  let db = null;
  let cofre = null;
  let motivo = '';
  try {
    cofre = crearCofre(cfg.secreto || randomBytes(32).toString('base64url'));
    if (cfg.dirDatos) {
      db = deps.db ?? abrirBase(cfg.dirDatos);
      const mp = crearMP({ token: cfg.mpToken, base: cfg.mpBase, fetch: deps.fetch ?? fetch });
      const enviar = crearEnviador({ clave: cfg.resendKey, base: cfg.resendBase, remitente: cfg.remitente, fetch: deps.fetch ?? fetch });
      pedidos = crearPedidos({ cfg, db, cofre, mp, enviar, reloj, registrar });
    } else motivo = 'sin volumen persistente';
  } catch (err) {
    // La web sigue en pie aunque la tienda no pueda arrancar
    motivo = `no se pudo abrir la base de datos (${err.code ?? err.message})`;
    registrar.error(`tienda: ${motivo}`);
  }

  const lista = Boolean(pedidos) && cfg.faltan.length === 0;
  if (!deps.silencioso) {
    registrar.log(lista
      ? `Tienda lista${cfg.modoPrueba ? ' (MODO DE PRUEBA)' : ''}`
      : `Tienda cerrada: ${motivo || `faltan ${cfg.faltan.join(', ')}`}`);
  }

  const limites = crearLimites({ huella: cofre.huella, reloj });
  const ipDe = (req) => {
    const h = req.headers[cfg.ipHeader];
    return (Array.isArray(h) ? h[0] : h || '').split(',')[0].trim() || req.socket.remoteAddress || '?';
  };
  const frenar = (cubo, req, reglas) => {
    if (!limites.permitir(cubo, ipDe(req), reglas)) throw new ErrorTienda(429, 'despacio', 'Demasiadas solicitudes. Espera unos minutos e inténtalo de nuevo.', { retryAfter: 600 });
  };

  /* Cookie de acceso al pedido: estrictamente necesaria, sin seguimiento */
  const nombreCookie = cfg.prod ? '__Host-va_pedido' : 'va_pedido';
  const ponerCookie = (token) => `${nombreCookie}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${60 * 60 * 24 * 60}${cfg.prod ? '; Secure' : ''}`;
  const refDeCookie = (req) => {
    const hallado = String(req.headers.cookie || '').split(';').map((c) => c.trim()).find((c) => c.startsWith(`${nombreCookie}=`));
    return hallado ? cofre.referenciaDe(hallado.slice(nombreCookie.length + 1)) : null;
  };
  const exigirPedido = (req) => {
    const ref = refDeCookie(req);
    if (!ref) throw new ErrorTienda(401, 'sin_sesion', 'Abre tu pedido con el enlace que te enviamos al correo.');
    return ref;
  };

  /** CSRF: un navegador siempre manda Origin en un POST; solo se acepta el propio sitio. */
  function exigirMismoOrigen(req) {
    const origen = req.headers.origin;
    const sitio = req.headers['sec-fetch-site'];
    if ((sitio && sitio !== 'same-origin') || typeof origen !== 'string' || !cfg.origenes.has(origen)) {
      throw new ErrorTienda(403, 'origen', 'Solicitud no permitida.');
    }
    if (!String(req.headers['content-type'] || '').toLowerCase().startsWith('application/json')) {
      throw new ErrorTienda(415, 'formato', 'Formato no admitido.');
    }
  }
  const cuerpoDe = async (req) => comoJson(await leerCuerpo(req));

  const exigirTienda = () => {
    if (!pedidos) throw new ErrorTienda(503, 'no_disponible', 'La tienda no está disponible en este momento. Escríbenos por WhatsApp.');
  };

  /* ---------- administración (solo exportar) ---------- */
  function exigirAdmin(req) {
    if (!cfg.adminClave || cfg.adminClave.length < 16) throw new ErrorTienda(404, 'no_encontrado', 'No encontrado.');
    const ip = ipDe(req);
    if (limites.contar('admin-fallo', ip, 15 * MIN) >= 5) throw new ErrorTienda(429, 'bloqueado', 'Demasiados intentos. Espera 15 minutos.', { retryAfter: 900 });
    const [tipo, valor] = String(req.headers.authorization || '').split(' ');
    const resumen = (s) => createHash('sha256').update(s).digest('hex');
    const ok = tipo === 'Basic' && igualSeguro(resumen(Buffer.from(valor || '', 'base64').toString('utf8')), resumen(`uva:${cfg.adminClave}`));
    if (!ok) {
      if (tipo === 'Basic') limites.permitir('admin-fallo', ip, [[5, 15 * MIN]]);
      throw new ErrorTienda(401, 'admin', 'Acceso restringido.', { cabeceras: { 'WWW-Authenticate': 'Basic realm="Tienda UVA", charset="UTF-8"' } });
    }
  }

  /* ---------- webhook de Mercado Pago ---------- */
  async function webhook(req, res, url) {
    frenar('webhook', req, [[120, MIN]]);
    const crudo = await leerCuerpo(req, 20_000);
    let cuerpo = {};
    try { cuerpo = JSON.parse(crudo || '{}') || {}; } catch { /* algunos avisos llegan sin cuerpo */ }
    const tipo = url.searchParams.get('type') || url.searchParams.get('topic') || cuerpo.type || '';
    const id = url.searchParams.get('data.id') || cuerpo.data?.id || '';
    const firmado = firmaValida({ cabecera: req.headers['x-signature'], requestId: req.headers['x-request-id'], dataId: url.searchParams.get('data.id'), secreto: cfg.mpWebhookSecret });
    if (!firmado) {
      registrar.warn('tienda: aviso sin firma válida (revisa MP_WEBHOOK_SECRET)');
      return json(res, 401, { ok: false });
    }
    if (tipo !== 'payment' || !/^\d{1,20}$/.test(String(id))) return json(res, 200, { ok: true });
    try {
      const resultado = await pedidos.avisoPago(String(id));
      registrar.log(`tienda: aviso de pago → ${resultado}`);
    } catch (err) {
      if (err instanceof ErrorMP && err.status === 404) return json(res, 200, { ok: true }); // simulación desde el panel
      registrar.error(`tienda: no se pudo procesar un aviso (${err.status ?? err.message})`);
      return json(res, 500, { ok: false }); // Mercado Pago reintenta
    }
    json(res, 200, { ok: true });
    pedidos.procesarCorreos();
  }

  /* ---------- rutas ---------- */
  const rutas = {
    'GET estado': (req, res, url) => {
      frenar('estado', req, [[90, MIN]]);
      const sku = url.searchParams.get('sku') || 'va-preventa';
      if (!pedidos) {
        const p = PRODUCTOS[sku];
        if (!p) throw new ErrorTienda(404, 'producto', 'Ese producto no existe.');
        const cerrada = reloj() > Date.parse(p.cierra);
        return json(res, 200, { sku, abierta: false, motivo: cerrada ? 'cerrada' : 'no_disponible', restantes: null, cupo: p.cupo, precio: p.precio, precioNormal: p.precioNormal, cierra: Date.parse(p.cierra), ahora: reloj(), prueba: false });
      }
      const e = pedidos.estado(sku);
      if (e.motivo === 'no_disponible') e.restantes = null;
      json(res, 200, e);
    },

    'POST pedido': async (req, res) => {
      exigirMismoOrigen(req);
      frenar('pedido-intento', req, [[60, 10 * MIN]]);
      const datos = datosPedido(await cuerpoDe(req));
      exigirTienda();
      // Holgado: muchas personas comparten IP en redes móviles, y crear un pedido no aparta cupo
      frenar('pedido', req, [[10, 10 * MIN], [60, 24 * HORA]]);
      const r = await pedidos.crear(datos, refDeCookie(req));
      json(res, 201, { ref: r.ref, url: r.url }, { 'Set-Cookie': ponerCookie(r.token) });
    },

    'POST sesion': async (req, res) => {
      exigirMismoOrigen(req);
      frenar('sesion', req, [[20, 10 * MIN]]);
      const { token } = objeto(await cuerpoDe(req));
      const ref = cofre.referenciaDe(token);
      if (!ref) throw new ErrorTienda(401, 'enlace', 'El enlace no es válido. Pide uno nuevo con tu correo.');
      json(res, 200, { ref }, { 'Set-Cookie': ponerCookie(token) });
    },

    'GET pedido': async (req, res) => {
      frenar('ver', req, [[120, 10 * MIN]]);
      const ref = exigirPedido(req);
      exigirTienda();
      json(res, 200, await pedidos.vista(ref));
      pedidos.procesarCorreos();
    },

    'POST envio': async (req, res) => {
      exigirMismoOrigen(req);
      frenar('envio', req, [[10, 10 * MIN]]);
      const ref = exigirPedido(req);
      const datos = datosEnvio(await cuerpoDe(req));
      exigirTienda();
      pedidos.guardarEnvio(ref, datos);
      json(res, 201, { ok: true });
      pedidos.procesarCorreos();
    },

    'POST enlace': async (req, res) => {
      exigirMismoOrigen(req);
      frenar('enlace', req, [[3, HORA]]);
      const c = validarCorreo(objeto(await cuerpoDe(req)).correo);
      exigirTienda();
      pedidos.reenviarEnlace(c);
      json(res, 200, { ok: true, mensaje: 'Si ese correo tiene un pedido pagado, en unos minutos llega el enlace.' });
      pedidos.procesarCorreos();
    },

    'POST pqr': async (req, res) => {
      exigirMismoOrigen(req);
      frenar('pqr', req, [[4, HORA], [10, 24 * HORA]]);
      const datos = datosPQR(await cuerpoDe(req));
      exigirTienda();
      json(res, 201, pedidos.crearPQR(datos));
      pedidos.procesarCorreos();
    },

    'POST pqr/consulta': async (req, res) => {
      exigirMismoOrigen(req);
      frenar('pqr-ver', req, [[10, 10 * MIN]]);
      const c = objeto(await cuerpoDe(req));
      exigirTienda();
      json(res, 200, pedidos.consultarPQR(c.radicado, validarCorreo(c.correo)));
    },

    'POST webhook': (req, res, url) => { exigirTienda(); return webhook(req, res, url); },

    'GET admin': (req, res) => {
      exigirAdmin(req);
      exigirTienda();
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'Content-Security-Policy': CSP_ADMIN, 'Referrer-Policy': 'no-referrer' });
      res.end(paginaAdmin({ estado: pedidos.estado(), pedidos: pedidos.filasPedidos({ todos: true }), pqr: pedidos.filasPQR() }));
    },

    'POST admin/pqr': async (req, res) => {
      exigirAdmin(req);
      // El navegador reenvía la clave solo: sin comprobar el origen, otro sitio podría usarla
      const origen = req.headers.origin;
      if (typeof origen !== 'string' || !cfg.origenes.has(origen)) throw new ErrorTienda(403, 'origen', 'Solicitud no permitida.');
      const form = new URLSearchParams(await leerCuerpo(req, 2_000));
      exigirTienda();
      pedidos.marcarPQR(form.get('radicado'), form.get('estado'));
      res.writeHead(303, { Location: '/api/tienda/admin', 'Cache-Control': 'no-store' });
      res.end();
    },

    'GET admin/pedidos.csv': (req, res) => {
      exigirAdmin(req);
      exigirTienda();
      res.writeHead(200, { 'Content-Type': 'text/csv; charset=utf-8', 'Cache-Control': 'no-store', 'Content-Disposition': 'attachment; filename="pedidos-preventa.csv"' });
      res.end(csv(pedidos.filasPedidos()));
    },

    'GET admin/pqr.csv': (req, res) => {
      exigirAdmin(req);
      exigirTienda();
      res.writeHead(200, { 'Content-Type': 'text/csv; charset=utf-8', 'Cache-Control': 'no-store', 'Content-Disposition': 'attachment; filename="pqr.csv"' });
      res.end(csv(pedidos.filasPQR()));
    },
  };
  const nombres = new Set(Object.keys(rutas).map((r) => r.split(' ')[1]));

  async function handle(req, res, url) {
    const ruta = url.pathname.replace(/^\/api\/tienda\//, '');
    try {
      const accion = rutas[`${req.method} ${ruta}`];
      if (accion) await accion(req, res, url);
      else if (nombres.has(ruta)) json(res, 405, { codigo: 'metodo', mensaje: 'Método no permitido.' });
      else json(res, 404, { codigo: 'no_encontrado', mensaje: 'No encontrado.' });
    } catch (err) {
      if (res.headersSent) return res.end();
      if (err instanceof ErrorTienda) {
        const { retryAfter, cabeceras = {}, ...extra } = err.extra;
        if (retryAfter) cabeceras['Retry-After'] = String(retryAfter);
        if (err.status === 413) { cabeceras.Connection = 'close'; res.on('finish', () => req.destroy()); }
        // Las rutas que se abren desde el navegador muestran la página de error del sitio
        if (/^admin(\/|$)/.test(ruta) && deps.paginaError) return deps.paginaError(req, res, err.status, cabeceras);
        json(res, err.status, { codigo: err.codigo, mensaje: err.message, ...extra }, cabeceras);
      } else {
        registrar.error(`tienda: error interno en ${ruta} (${err.message})`);
        json(res, 500, { codigo: 'interno', mensaje: 'Algo falló de nuestro lado. Inténtalo de nuevo.' });
      }
    }
  }

  /** Tareas periódicas: correos pendientes y conciliación de pagos. */
  function iniciarTareas() {
    if (!pedidos || !lista) return () => {};
    const seguro = (fn) => () => fn().catch((err) => registrar.error(`tienda: tarea falló (${err.message})`));
    const a = setInterval(seguro(pedidos.procesarCorreos), 20_000);
    const b = setInterval(seguro(pedidos.mantenimiento), 3 * MIN);
    a.unref?.();
    b.unref?.();
    seguro(pedidos.procesarCorreos)();
    return () => { clearInterval(a); clearInterval(b); };
  }

  /** ¿Se puede comprar ahora mismo? (fecha, cupo y configuración) */
  const abierta = () => {
    try { return Boolean(pedidos?.estado().abierta); } catch { return false; }
  };

  return { handle, abierta, lista, cfg, pedidos, cofre, iniciarTareas, cerrar: () => db?.cerrar() };
}
