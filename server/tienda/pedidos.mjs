/**
 * Reglas de negocio de la preventa: cupo, creación del pedido, estado del pago,
 * datos de envío, PQR, bandeja de correos y conciliación con Mercado Pago.
 */
import { PRODUCTOS, CONDICIONES_VERSION } from './catalogo.mjs';
import { plantillas } from './correos.mjs';
import { nuevaReferencia, codigo, REFERENCIA } from './cripto.mjs';
import { ErrorTienda } from './validar.mjs';

const MIN = 60_000;
const HORA = 60 * MIN;
const DIA = 24 * HORA;
const VIGENCIA_PAGO = 30 * MIN;        // tiempo para pagar antes de que caduque el enlace de MP
const RESERVA_PENDIENTE = 2 * HORA;    // un pago «en proceso» aparta cupo solo este tiempo
const VIGENCIA_ENLACE = 365 * DIA;

/** Fecha de Mercado Pago en hora de Colombia: 2026-12-31T23:59:59.000-05:00 */
export const fechaMP = (ms) => `${new Date(ms - 5 * HORA).toISOString().slice(0, -1)}-05:00`;

/** Días hábiles sin contar festivos: la fecha resultante nunca es posterior a la legal. */
export function sumarHabiles(ms, dias) {
  let t = ms;
  for (let n = 0; n < dias;) {
    t += DIA;
    const d = new Date(t - 5 * HORA).getUTCDay();
    if (d !== 0 && d !== 6) n += 1;
  }
  return t;
}

/** Para registros: sin correos ni datos que identifiquen. */
export const anonimizar = (t) => String(t ?? '').replace(/[^\s@"'<>]{1,64}@[^\s@"'<>]{1,255}/g, '[correo]').slice(0, 160);

export const ocultarCorreo = (c) => c.replace(/^(.)(.*)(@.*)$/, (_, a, b, d) => `${a}${'•'.repeat(Math.min(6, Math.max(1, b.length)))}${d}`);

export function crearPedidos({ cfg, db, cofre, mp, enviar, reloj = () => Date.now(), registrar = console }) {
  const prueba = cfg.modoPrueba ? 1 : 0;
  const url = (ruta) => `${cfg.origen}${ruta}`;
  const enlaceDe = (ref) => url(`/preventa/pedido#t=${cofre.token(ref)}`);

  const leer = (ref) => db.get('SELECT * FROM pedidos WHERE ref = ?', ref);
  const correoDe = (p) => cofre.descifrar(p.correo_cif);
  const evento = (ref, tipo, detalle = '') => db.run('INSERT INTO eventos (ref, en, tipo, detalle) VALUES (?, ?, ?, ?)', ref, reloj(), tipo, String(detalle).slice(0, 300));

  /** Encola un correo. La clave evita duplicados aunque el aviso llegue varias veces. */
  function encolar(clave, ref, mensaje) {
    const t = reloj();
    db.run('INSERT OR IGNORE INTO correos (clave, ref, cuerpo_cif, creado, proximo) VALUES (?, ?, ?, ?, ?)', clave, ref, cofre.cifrar(mensaje), t, t);
  }
  const alertar = (p, motivo, clave) => encolar(`alerta:${p.ref}:${clave}`, p.ref, plantillas.alerta(p, motivo, { para: cfg.correoTienda }));

  /* ---------------------------------------------------------------- cupo */
  const vendidos = (sku) => db.get("SELECT COUNT(*) AS n FROM pedidos WHERE sku = ? AND estado = 'pagado' AND prueba = ?", sku, prueba).n;
  const enProceso = (sku) => db.get("SELECT COUNT(*) AS n FROM pedidos WHERE sku = ? AND estado = 'pendiente' AND prueba = ? AND actualizado > ?", sku, prueba, reloj() - RESERVA_PENDIENTE).n;

  function estado(sku = 'va-preventa') {
    const prod = PRODUCTOS[sku];
    if (!prod) throw new ErrorTienda(404, 'producto', 'Ese producto no existe.');
    const ahora = reloj();
    const cierra = Date.parse(prod.cierra);
    const restantes = Math.max(0, prod.cupo - vendidos(sku) - enProceso(sku));
    let motivo = '';
    if (cfg.cerrada || ahora > cierra) motivo = 'cerrada';
    else if (prod.abre && ahora < Date.parse(prod.abre)) motivo = 'proximamente';
    else if (cfg.faltan.length) motivo = 'no_disponible';
    else if (restantes <= 0) motivo = 'agotada';
    return {
      sku, abierta: !motivo, motivo, restantes, cupo: prod.cupo,
      precio: prod.precio, precioNormal: prod.precioNormal, cierra, ahora, prueba: Boolean(prueba),
    };
  }

  /* ---------------------------------------------------------------- crear */
  async function crear({ sku, correo }, refPrevia = null) {
    const e = estado(sku);
    if (!e.abierta) {
      const mensajes = {
        cerrada: 'La preventa ya cerró.',
        proximamente: 'La preventa todavía no abre.',
        agotada: 'Se agotaron los ejemplares de preventa.',
        no_disponible: 'El pago en línea no está disponible en este momento. Escríbenos por WhatsApp.',
      };
      throw new ErrorTienda(409, e.motivo, mensajes[e.motivo]);
    }
    const prod = PRODUCTOS[sku];
    const ahora = reloj();
    const huella = cofre.huella(correo);

    // Solo se retoma el intento que este mismo navegador ya tenía abierto: conocer
    // el correo de alguien no da acceso a su pedido
    const previo = refPrevia ? leer(refPrevia) : null;
    if (previo && previo.correo_huella === huella && previo.sku === sku && previo.prueba === prueba
      && previo.estado === 'creado' && previo.mp_enlace && previo.expira > ahora + 5 * MIN) {
      return { ref: previo.ref, url: previo.mp_enlace, token: cofre.token(previo.ref) };
    }

    const recientes = db.get('SELECT COUNT(*) AS n FROM pedidos WHERE correo_huella = ? AND creado > ?', huella, ahora - DIA).n;
    if (recientes >= 8) throw new ErrorTienda(429, 'intentos', 'Demasiados intentos con este correo. Inténtalo mañana o escríbenos.', { retryAfter: 3600 });

    const ref = nuevaReferencia();
    const expira = Math.min(ahora + VIGENCIA_PAGO, Date.parse(prod.cierra));
    db.transaccion(() => {
      db.run(`INSERT INTO pedidos (ref, sku, monto, moneda, correo_cif, correo_huella, estado, prueba, condiciones, consentimiento, creado, actualizado, expira)
              VALUES (?, ?, ?, ?, ?, ?, 'creado', ?, ?, ?, ?, ?, ?)`,
        ref, sku, prod.precio, prod.moneda, cofre.cifrar(correo), huella, prueba, CONDICIONES_VERSION, ahora, ahora, ahora, expira);
      evento(ref, 'creado', `condiciones ${CONDICIONES_VERSION}; aceptó condiciones, datos y mayoría de edad`);
    });

    const retorno = (r) => url(`/preventa/pedido?r=${r}`);
    const https = cfg.origen.startsWith('https://');
    let preferencia;
    try {
      preferencia = await mp.crearPreferencia({
        items: [{ id: sku, title: prod.nombre, description: prod.descripcion, category_id: 'books', quantity: 1, currency_id: prod.moneda, unit_price: prod.precio }],
        payer: { email: correo },
        external_reference: ref,
        statement_descriptor: 'UVALIBROS',
        // Sin efectivo (Efecty y similares)
        payment_methods: { excluded_payment_types: [{ id: 'ticket' }, { id: 'atm' }] },
        back_urls: { success: retorno('ok'), pending: retorno('pendiente'), failure: retorno('error') },
        ...(https ? { auto_return: 'approved' } : {}),
        notification_url: url('/api/tienda/webhook?source_news=webhooks'),
        expires: true,
        expiration_date_from: fechaMP(ahora - 5 * MIN),
        expiration_date_to: fechaMP(expira),
        metadata: { sku, pedido: ref },
      });
    } catch (err) {
      evento(ref, 'error_mp', `preferencia ${err.status ?? ''} ${anonimizar(err.detalle ?? err.message)}`);
      registrar.error(`tienda: no se pudo crear la preferencia (${err.status}) ${anonimizar(err.detalle)}`);
      throw new ErrorTienda(502, 'pasarela', 'Mercado Pago no respondió. No se hizo ningún cobro; inténtalo de nuevo en un momento.');
    }
    const enlace = String(preferencia.init_point || '');
    if (!enlace || (cfg.prod && !/^https:\/\/([a-z0-9-]+\.)*mercadopago\.com(\.co)?\//i.test(enlace))) {
      throw new ErrorTienda(502, 'pasarela', 'Mercado Pago no entregó un enlace de pago válido. No se hizo ningún cobro.');
    }
    db.run('UPDATE pedidos SET mp_preferencia = ?, mp_enlace = ? WHERE ref = ?', String(preferencia.id ?? ''), enlace, ref);
    return { ref, url: enlace, token: cofre.token(ref) };
  }

  /* ---------------------------------------------------------------- pago */
  /**
   * Aplica el estado de un pago consultado en la API de Mercado Pago (nunca lo que
   * diga el navegador). Es idempotente y tolera avisos repetidos o desordenados.
   */
  function aplicarPago(pago) {
    const ref = String(pago?.external_reference ?? '');
    if (!REFERENCIA.test(ref)) return 'ajeno';
    return db.transaccion(() => {
      const p = leer(ref);
      if (!p) return 'desconocido';
      const id = String(pago.id);
      const st = String(pago.status);
      const t = reloj();
      const marca = `${id}:${st}:${pago.status_detail ?? ''}`;
      const visto = db.get("SELECT 1 AS x FROM eventos WHERE ref = ? AND tipo = 'mp' AND detalle = ?", ref, marca);
      if (!visto) evento(ref, 'mp', marca);
      const guardar = (estadoNuevo, extra = {}) => db.run(
        'UPDATE pedidos SET estado = ?, mp_pago = ?, mp_estado = ?, mp_medio = ?, actualizado = ?, pagado = COALESCE(?, pagado), sobrecupo = COALESCE(?, sobrecupo) WHERE ref = ?',
        estadoNuevo, id, st, String(pago.payment_method_id ?? '') || null, t, extra.pagado ?? null, extra.sobrecupo ?? null, ref);

      if (st === 'approved') {
        if (p.estado === 'pagado') {
          if (p.mp_pago !== id) alertar({ ...p, mp_pago: id }, 'Posible cobro duplicado (dos pagos para el mismo pedido)', `duplicado:${id}`);
          else if (pago.status_detail === 'partially_refunded') alertar(p, 'Reembolso parcial registrado', `parcial:${id}`);
          return 'pagado';
        }
        if ((p.estado === 'reembolsado' || p.estado === 'contracargo') && p.mp_pago === id) return p.estado;
        const moneda = String(pago.currency_id ?? '');
        const monto = Number(pago.transaction_amount);
        if (moneda !== p.moneda || !Number.isFinite(monto) || monto < p.monto) {
          guardar('revision');
          alertar(leer(ref), `El pago no coincide con el pedido (${moneda} ${monto})`, `monto:${id}`);
          return 'revision';
        }
        const sobrecupo = vendidos(p.sku) >= PRODUCTOS[p.sku].cupo ? 1 : 0;
        guardar('pagado', { pagado: t, sobrecupo });
        evento(ref, 'pagado', `pago ${id}`);
        const pagado = leer(ref);
        const correo = correoDe(pagado);
        encolar(`confirmacion:${ref}`, ref, plantillas.confirmacion(pagado, { para: correo, enlace: enlaceDe(ref), condiciones: url('/preventa/condiciones') }));
        encolar(`venta:${ref}`, ref, plantillas.tiendaPago(pagado, { para: cfg.correoTienda, correo }));
        if (sobrecupo) alertar(pagado, `Venta por encima del cupo de ${PRODUCTOS[p.sku].cupo}: se confirmó al comprador con precio de preventa; cuenta este ejemplar extra`, 'sobrecupo');
        if (pago.live_mode === false && !prueba) alertar(pagado, 'Mercado Pago marca este pago como de prueba (sin dinero real)', `prueba:${id}`);
        if (pago.live_mode === true && pagado.prueba) alertar(pagado, 'Mercado Pago marca como real un pago hecho en modo de prueba: si no era un ensayo, atiéndelo a mano y revisa TIENDA_MODO', `real:${id}`);
        return 'pagado';
      }

      if (['pending', 'in_process', 'authorized'].includes(st)) {
        if (['creado', 'rechazado', 'pendiente'].includes(p.estado)) {
          const primera = p.estado !== 'pendiente';
          if (primera || p.mp_pago !== id) guardar('pendiente');
          if (primera) encolar(`proceso:${ref}:${id}`, ref, plantillas.enProceso(leer(ref), { para: correoDe(p), enlace: enlaceDe(ref) }));
          return 'pendiente';
        }
        return p.estado;
      }

      if (st === 'rejected' || st === 'cancelled') {
        if (p.estado === 'creado' || (p.estado === 'pendiente' && p.mp_pago === id)) { guardar('rechazado'); return 'rechazado'; }
        return p.estado;
      }

      if ((st === 'refunded' || st === 'charged_back') && p.mp_pago === id && (p.estado === 'pagado' || p.estado === 'revision')) {
        const nuevo = st === 'refunded' ? 'reembolsado' : 'contracargo';
        guardar(nuevo);
        alertar(leer(ref), st === 'refunded' ? 'Pago reembolsado: no despachar sin revisar' : 'Contracargo: no despachar y responder en Mercado Pago', `${nuevo}:${id}`);
        return nuevo;
      }

      if (st === 'in_mediation') alertar(p, 'Hay un reclamo abierto en Mercado Pago', `mediacion:${id}`);
      return p.estado;
    });
  }

  /** Consulta en Mercado Pago los pagos de un pedido (por si el aviso no llegó). */
  async function conciliar(ref) {
    const p = leer(ref);
    if (!p) return null;
    db.run('UPDATE pedidos SET consultado = ? WHERE ref = ?', reloj(), ref);
    const pagos = (await mp.pagosDe(ref)).filter((x) => String(x.external_reference) === ref);
    if (p.estado === 'pagado') pagos.forEach(aplicarPago); // reembolsos, contracargos y dobles cobros
    else {
      const elegido = pagos.find((x) => x.status === 'approved') ?? pagos[0];
      if (elegido) aplicarPago(elegido);
    }
    return leer(ref);
  }

  async function avisoPago(id) {
    const pago = await mp.pago(id);
    return aplicarPago(pago);
  }

  /* ---------------------------------------------------------------- comprador */
  async function vista(ref) {
    let p = leer(ref);
    if (!p || reloj() - p.creado > VIGENCIA_ENLACE) throw new ErrorTienda(404, 'sin_pedido', 'No encontramos ese pedido.');
    if (['creado', 'pendiente', 'rechazado'].includes(p.estado) && reloj() - p.consultado > 10_000) {
      try { p = await conciliar(ref); } catch (err) { registrar.warn(`tienda: conciliación ${ref} falló (${err.status})`); }
    }
    const prod = PRODUCTOS[p.sku];
    const envio = p.envio_cif ? cofre.descifrar(p.envio_cif) : null;
    return {
      ref: p.ref,
      estado: p.estado,
      prueba: Boolean(p.prueba),
      correo: ocultarCorreo(correoDe(p)),
      producto: prod.titulo,
      total: p.monto,
      entregaHasta: prod.entregaHasta,
      pagado: p.pagado,
      enlacePago: (p.estado === 'creado' || p.estado === 'rechazado') && p.expira > reloj() ? p.mp_enlace : null,
      envio: envio ? { nombre: envio.nombre, ciudad: envio.ciudad, departamento: envio.departamento, dedicatoriaPara: envio.dedicatoriaPara, en: p.envio_en } : null,
    };
  }

  function guardarEnvio(ref, datos) {
    return db.transaccion(() => {
      const p = leer(ref);
      if (!p) throw new ErrorTienda(404, 'sin_pedido', 'No encontramos ese pedido.');
      if (p.estado !== 'pagado') throw new ErrorTienda(409, 'sin_pago', 'Todavía no hay un pago confirmado para este pedido.');
      if (p.envio_cif) throw new ErrorTienda(409, 'ya_enviado', 'Ya recibimos tus datos. Para cambiarlos, escríbenos con tu número de pedido.');
      const t = reloj();
      db.run('UPDATE pedidos SET envio_cif = ?, envio_en = ?, actualizado = ? WHERE ref = ?', cofre.cifrar(datos), t, t, ref);
      evento(ref, 'envio', 'datos de envío recibidos');
      const nuevo = leer(ref);
      const correo = correoDe(nuevo);
      encolar(`envio-tienda:${ref}`, ref, plantillas.tiendaEnvio(nuevo, datos, { para: cfg.correoTienda, correo }));
      encolar(`envio-comprador:${ref}`, ref, plantillas.envioComprador(nuevo, datos, { para: correo, enlace: enlaceDe(ref) }));
      return { ref };
    });
  }

  /** Reenvía por correo el enlace de los pedidos. Responde igual exista o no el correo. */
  function reenviarEnlace(correo) {
    const filas = db.all("SELECT * FROM pedidos WHERE correo_huella = ? AND prueba = ? AND estado IN ('pagado','pendiente') ORDER BY creado DESC LIMIT 3", cofre.huella(correo), prueba);
    const dia = Math.floor(reloj() / HORA);
    for (const p of filas) encolar(`enlace:${p.ref}:${dia}`, p.ref, plantillas.enlace(p, { para: correo, enlace: enlaceDe(p.ref) }));
  }

  /* ---------------------------------------------------------------- PQR */
  function crearPQR(datos) {
    const t = reloj();
    const fecha = new Date(t - 5 * HORA).toISOString().slice(0, 10).replaceAll('-', '');
    const pqr = { radicado: `PQR-${fecha}-${codigo(6)}`, creado: t, vence: sumarHabiles(t, 15) };
    db.transaccion(() => {
      db.run('INSERT INTO pqr (radicado, creado, vence, tipo, ref, correo_huella, datos_cif) VALUES (?, ?, ?, ?, ?, ?, ?)',
        pqr.radicado, pqr.creado, pqr.vence, datos.tipo, datos.pedido || null, cofre.huella(datos.correo), cofre.cifrar(datos));
      encolar(`pqr-tienda:${pqr.radicado}`, datos.pedido || null, plantillas.pqrTienda(pqr, datos, { para: cfg.correoTienda }));
      encolar(`pqr-comprador:${pqr.radicado}`, datos.pedido || null, plantillas.pqrComprador(pqr, datos, { para: datos.correo, consulta: url(`/preventa/peticiones#seguimiento`) }));
    });
    return { radicado: pqr.radicado, creado: pqr.creado, vence: pqr.vence };
  }

  /** Cambia el estado que ve quien presentó la solicitud (seguimiento, art. 50 g). */
  function marcarPQR(radicado, estado) {
    if (!['recibida', 'en trámite', 'respondida'].includes(estado)) throw new ErrorTienda(422, 'campo', 'Estado no válido.');
    const r = db.run('UPDATE pqr SET estado = ? WHERE radicado = ?', estado, String(radicado));
    if (!r.changes) throw new ErrorTienda(404, 'sin_pqr', 'No encontramos ese radicado.');
  }

  function consultarPQR(radicado, correo) {
    const f = db.get('SELECT radicado, creado, vence, tipo, estado FROM pqr WHERE radicado = ? AND correo_huella = ?', String(radicado).trim().toUpperCase(), cofre.huella(correo));
    if (!f) throw new ErrorTienda(404, 'sin_pqr', 'No encontramos un radicado con esos datos.');
    return { ...f };
  }

  /* ---------------------------------------------------------------- tareas */
  let enviando = false;
  async function procesarCorreos() {
    if (enviando) return 0;
    enviando = true;
    let n = 0;
    try {
      const filas = db.all('SELECT * FROM correos WHERE enviado IS NULL AND proximo <= ? AND intentos < 20 ORDER BY id LIMIT 10', reloj());
      for (const f of filas) {
        try {
          await enviar(cofre.descifrar(f.cuerpo_cif), `va-${f.clave}`);
          db.run('UPDATE correos SET enviado = ?, error = NULL WHERE id = ?', reloj(), f.id);
          n += 1;
        } catch (err) {
          const espera = Math.min(6 * HORA, MIN * 2 ** f.intentos);
          db.run('UPDATE correos SET intentos = intentos + 1, proximo = ?, error = ? WHERE id = ?', reloj() + espera, anonimizar(err.message), f.id);
          registrar.error(`tienda: no se pudo enviar el correo ${f.id} (${anonimizar(err.message)})`);
        }
      }
    } finally {
      enviando = false;
    }
    return n;
  }

  async function mantenimiento() {
    const t = reloj();
    // Pagos sin aviso recibido
    // Los pedidos del otro modo se hicieron con otras credenciales: no se concilian
    const abiertos = db.all(`SELECT ref FROM pedidos WHERE prueba = ? AND (
        (consultado < ? AND ((estado = 'pendiente' AND creado > ?) OR (estado IN ('creado','rechazado') AND creado > ?)))
        OR (estado = 'pagado' AND consultado < ?))
      ORDER BY consultado LIMIT 15`, prueba, t - 3 * MIN, t - 7 * DIA, t - 3 * HORA, t - DIA);
    for (const { ref } of abiertos) {
      try { await conciliar(ref); } catch (err) { registrar.warn(`tienda: conciliación ${ref} falló (${err.status})`); }
    }
    // Recordatorio único a quien pagó y no ha dado su dirección
    for (const p of db.all("SELECT * FROM pedidos WHERE prueba = ? AND estado = 'pagado' AND envio_cif IS NULL AND recordado IS NULL AND pagado < ?", prueba, t - DIA)) {
      encolar(`recordatorio:${p.ref}`, p.ref, plantillas.recordatorio(p, { para: correoDe(p), enlace: enlaceDe(p.ref) }));
      db.run('UPDATE pedidos SET recordado = ? WHERE ref = ?', t, p.ref);
    }
    // Minimización: los intentos sin pago se borran a los 60 días
    db.run("DELETE FROM pedidos WHERE estado IN ('creado','rechazado','pendiente') AND creado < ?", t - 60 * DIA);
    db.run('DELETE FROM correos WHERE enviado IS NOT NULL AND enviado < ?', t - 60 * DIA);
  }

  /* ---------------------------------------------------------------- exportación */
  /** Por defecto solo el modo actual; el panel pide todos para que ningún pago quede escondido. */
  function filasPedidos({ todos = false } = {}) {
    return db.all('SELECT * FROM pedidos WHERE (? = 1 OR prueba = ?) ORDER BY creado', todos ? 1 : 0, prueba).map((p) => {
      const e = p.envio_cif ? cofre.descifrar(p.envio_cif) : {};
      return {
        pedido: p.ref, creado: p.creado, estado: p.estado, prueba: p.prueba ? 'sí' : '', sobrecupo: p.sobrecupo ? 'SÍ' : '',
        total: p.monto, pagado: p.pagado, medio: p.mp_medio, pago_mp: p.mp_pago, correo: correoDe(p),
        nombre: e.nombre, tipo_doc: e.tipoDoc, documento: e.documento, telefono: e.telefono, departamento: e.departamento,
        ciudad: e.ciudad, direccion: e.direccion, complemento: e.complemento, indicaciones: e.indicaciones,
        dedicatoria_para: e.dedicatoriaPara, dedicatoria_nota: e.dedicatoriaNota, datos_recibidos: p.envio_en,
      };
    });
  }

  function filasPQR() {
    return db.all('SELECT * FROM pqr ORDER BY creado').map((f) => {
      const d = cofre.descifrar(f.datos_cif);
      return { radicado: f.radicado, fecha: f.creado, vence: f.vence, tipo: f.tipo, pedido: f.ref, estado: f.estado, nombre: d.nombre, correo: d.correo, mensaje: d.mensaje };
    });
  }

  return { estado, crear, aplicarPago, conciliar, avisoPago, vista, guardarEnvio, reenviarEnlace, crearPQR, marcarPQR, consultarPQR, procesarCorreos, mantenimiento, filasPedidos, filasPQR };
}
