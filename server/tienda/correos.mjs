/**
 * Correos transaccionales (API de Resend) y sus plantillas. El envío sale de una
 * bandeja de salida con reintentos, así que un fallo del proveedor no pierde nada.
 */
import { VENDEDOR, PRODUCTOS, pesos, fechaLarga, TIPOS_PQR } from './catalogo.mjs';

export function crearEnviador({ clave, base, remitente, fetch: pedir = fetch }) {
  return async function enviar({ para, asunto, html, texto, responderA }, idempotencia) {
    const r = await pedir(`${base}/emails`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${clave}`,
        'Content-Type': 'application/json',
        ...(idempotencia ? { 'Idempotency-Key': idempotencia } : {}),
      },
      body: JSON.stringify({ from: remitente, to: [para], subject: asunto, html, text: texto, reply_to: responderA }),
      redirect: 'error',
      signal: AbortSignal.timeout(15_000),
    });
    if (!r.ok) throw new Error(`proveedor de correo ${r.status}: ${(await r.text().catch(() => '')).slice(0, 160)}`);
  };
}

/* ------------------------------------------------------------------ plantillas */

export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

const fechaHora = (ms) => new Intl.DateTimeFormat('es-CO', { dateStyle: 'long', timeStyle: 'short', timeZone: 'America/Bogota' }).format(ms);

/**
 * Diseño de correo con la identidad del libro (tablas y estilos en línea: es lo que
 * entienden los clientes de correo). `bloques`: {p}, {tabla}, {boton}, {nota}.
 */
function armar({ titulo, saludo, bloques }) {
  const html = [];
  const texto = [titulo, '', saludo, ''];
  for (const b of bloques) {
    if (b.p) {
      html.push(`<p style="margin:0 0 16px;font-size:16px;line-height:1.55;color:#0d0d0d">${esc(b.p)}</p>`);
      texto.push(b.p, '');
    } else if (b.tabla) {
      html.push(`<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:4px 0 22px;border-top:3px solid #0d0d0d;border-collapse:collapse">${b.tabla
        .map(([k, v]) => `<tr><td style="padding:9px 12px 9px 0;border-bottom:1px solid #d9d9d4;font-size:12px;font-weight:800;letter-spacing:.08em;text-transform:uppercase;color:#b31d0d;vertical-align:top;width:38%">${esc(k)}</td><td style="padding:9px 0;border-bottom:1px solid #d9d9d4;font-size:15px;font-weight:600;color:#0d0d0d">${esc(v || '—')}</td></tr>`)
        .join('')}</table>`);
      for (const [k, v] of b.tabla) texto.push(`${k}: ${v || '—'}`);
      texto.push('');
    } else if (b.boton) {
      const [etiqueta, url] = b.boton;
      html.push(`<p style="margin:8px 0 24px"><a href="${esc(url)}" style="display:inline-block;background:#c6f134;color:#0d0d0d;font-weight:800;font-size:16px;text-decoration:none;padding:15px 24px;border:2px solid #0d0d0d;box-shadow:5px 5px 0 #0d0d0d">${esc(etiqueta)} →</a></p>`);
      texto.push(`${etiqueta}: ${url}`, '');
    } else if (b.nota) {
      html.push(`<p style="margin:0 0 14px;font-size:13px;line-height:1.5;color:#444">${esc(b.nota)}</p>`);
      texto.push(b.nota, '');
    }
  }
  const pie = `${VENDEDOR.razonSocial} · NIT ${VENDEDOR.nit} · ${VENDEDOR.direccion} · ${VENDEDOR.correo} · ${VENDEDOR.telefono}`;
  texto.push('—', pie);
  return {
    texto: texto.join('\n'),
    html: `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"><title>${esc(titulo)}</title></head>
<body style="margin:0;background:#fff7cc;font-family:'Inter Tight',Helvetica,Arial,sans-serif">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#fff7cc;padding:24px 12px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;background:#fff;border:2px solid #0d0d0d">
<tr><td style="background:#6f3ff0;padding:26px 28px;color:#fff">
<div style="font-size:12px;font-weight:800;letter-spacing:.2em;text-transform:uppercase;color:#c6f134">Vendiendo arquitectura · de 0 a 100</div>
<h1 style="margin:10px 0 0;font-size:30px;line-height:1.05;letter-spacing:-.03em">${esc(titulo)}</h1></td></tr>
<tr><td style="padding:28px"><p style="margin:0 0 16px;font-size:16px;font-weight:700;color:#0d0d0d">${esc(saludo)}</p>${html.join('')}</td></tr>
<tr><td style="background:#0d0d0d;color:#d9d9d4;padding:18px 28px;font-size:12px;line-height:1.6">${esc(pie)}</td></tr>
</table></td></tr></table></body></html>`,
  };
}

const resumen = (p) => {
  const prod = PRODUCTOS[p.sku];
  return [
    ['Pedido', p.ref],
    ['Producto', `${prod.titulo} · impreso, autografiado y dedicado (1 ejemplar)`],
    ['Total pagado', `${pesos(p.monto)} COP (incluye impuestos y envío en Colombia)`],
    ['Medio de pago', p.mp_medio ? `Mercado Pago (${p.mp_medio})` : 'Mercado Pago'],
    ['Fecha', fechaHora(p.pagado ?? p.creado)],
    ['Entrega', `A más tardar el ${fechaLarga(prod.entregaHasta)}`],
    ...(p.prueba ? [['Aviso', 'PEDIDO DE PRUEBA de la tienda. Si se te cobró dinero real, escríbenos con este número de pedido']] : []),
  ];
};

const asunto = (p, t) => `${p?.prueba ? '[PRUEBA] ' : ''}${t}`;

export const plantillas = {
  confirmacion(p, { para, enlace, condiciones }) {
    return {
      para, responderA: VENDEDOR.correo, asunto: asunto(p, `Tu preventa está confirmada · Pedido ${p.ref}`),
      ...armar({
        titulo: '¡Tu libro está apartado!',
        saludo: 'Recibimos tu pago. Este es el comprobante de tu pedido.',
        bloques: [
          { tabla: resumen(p) },
          { p: 'Falta un paso: cuéntanos a dónde enviarlo y a nombre de quién va la dedicatoria.' },
          { boton: ['Completar mis datos de envío', enlace] },
          { nota: 'El botón es personal: no lo reenvíes. Si ya completaste tus datos, te sirve para ver tu pedido.' },
          { nota: `Retracto: puedes devolver el libro hasta 5 días hábiles después de recibirlo (Ley 1480 de 2011, art. 47). Condiciones completas: ${condiciones}` },
        ],
      }),
    };
  },

  enProceso(p, { para, enlace }) {
    return {
      para, responderA: VENDEDOR.correo, asunto: asunto(p, `Estamos confirmando tu pago · Pedido ${p.ref}`),
      ...armar({
        titulo: 'Tu pago está en camino',
        saludo: 'Mercado Pago aún no lo confirma (pasa con PSE).',
        bloques: [
          { p: 'Cuando se apruebe te enviaremos el comprobante y el enlace para tus datos de envío. No necesitas pagar de nuevo.' },
          { boton: ['Ver el estado de mi pedido', enlace] },
        ],
      }),
    };
  },

  recordatorio(p, { para, enlace }) {
    return {
      para, responderA: VENDEDOR.correo, asunto: asunto(p, `¿A dónde enviamos tu libro? · Pedido ${p.ref}`),
      ...armar({
        titulo: 'Nos falta tu dirección',
        saludo: 'Tu pago está confirmado, pero todavía no tenemos tus datos de envío.',
        bloques: [
          { p: 'Los necesitamos para dedicar tu ejemplar y despacharlo a tiempo.' },
          { boton: ['Completar mis datos de envío', enlace] },
        ],
      }),
    };
  },

  enlace(p, { para, enlace }) {
    return {
      para, responderA: VENDEDOR.correo, asunto: asunto(p, `Tu enlace del pedido ${p.ref}`),
      ...armar({
        titulo: 'Aquí está tu pedido',
        saludo: 'Pediste el enlace de tu pedido.',
        bloques: [{ boton: ['Abrir mi pedido', enlace] }, { nota: 'Si no fuiste tú, ignora este correo.' }],
      }),
    };
  },

  envioComprador(p, datos, { para, enlace }) {
    return {
      para, responderA: VENDEDOR.correo, asunto: asunto(p, `Datos de envío recibidos · Pedido ${p.ref}`),
      ...armar({
        titulo: 'Todo listo',
        saludo: `${datos.nombre.split(' ')[0]}, ya tenemos tus datos.`,
        bloques: [
          { tabla: [...resumen(p), ['Recibe', datos.nombre], ['Dirección', `${datos.direccion}${datos.complemento ? `, ${datos.complemento}` : ''}`], ['Ciudad', `${datos.ciudad}, ${datos.departamento}`], ['Dedicatoria para', datos.dedicatoriaPara]] },
          { p: 'La factura electrónica la emite Unidad Vectorial de Arquitectura S.A.S. y llega a este correo.' },
          { boton: ['Ver mi pedido', enlace] },
          { nota: `¿Hay un error? Escríbenos a ${VENDEDOR.correo} con el número de pedido antes del despacho.` },
        ],
      }),
    };
  },

  tiendaPago(p, { para, correo }) {
    return {
      para, responderA: correo, asunto: asunto(p, `Nueva venta ${p.ref} · ${pesos(p.monto)}`),
      ...armar({
        titulo: 'Nueva venta de preventa',
        saludo: 'Pago aprobado en Mercado Pago.',
        bloques: [
          { tabla: [...resumen(p), ['Correo del comprador', correo], ['Id de pago MP', p.mp_pago]] },
          { nota: 'Los datos de envío llegan en otro correo cuando el comprador los complete.' },
        ],
      }),
    };
  },

  tiendaEnvio(p, datos, { para, correo }) {
    return {
      para, responderA: correo, asunto: asunto(p, `Datos de envío ${p.ref} · ${datos.ciudad}`),
      ...armar({
        titulo: 'Datos para envío y factura',
        saludo: `Pedido ${p.ref}`,
        bloques: [
          { tabla: [
            ['Nombre', datos.nombre], ['Documento', `${datos.tipoDoc} ${datos.documento}`], ['Correo', correo], ['Teléfono', datos.telefono],
            ['Departamento', datos.departamento], ['Ciudad', datos.ciudad], ['Dirección', datos.direccion], ['Complemento', datos.complemento],
            ['Indicaciones', datos.indicaciones], ['Dedicatoria para', datos.dedicatoriaPara], ['Nota de dedicatoria', datos.dedicatoriaNota],
            ['Total pagado', `${pesos(p.monto)} COP`], ['Id de pago MP', p.mp_pago],
          ] },
          { nota: 'Emite la factura electrónica con estos datos y despacha antes de la fecha prometida.' },
        ],
      }),
    };
  },

  alerta(p, motivo, { para }) {
    return {
      para, asunto: asunto(p, `⚠ Revisar pedido ${p.ref}: ${motivo}`),
      ...armar({
        titulo: 'Un pedido necesita revisión',
        saludo: motivo,
        bloques: [
          { tabla: [['Pedido', p.ref], ['Estado', p.estado], ['Id de pago MP', p.mp_pago], ['Monto', `${pesos(p.monto)} COP`]] },
          { p: 'Revisa el pago en tu cuenta de Mercado Pago antes de enviar el libro o devolver dinero.' },
        ],
      }),
    };
  },

  pqrTienda(pqr, datos, { para }) {
    const tipo = TIPOS_PQR.find(([k]) => k === datos.tipo)?.[1] ?? datos.tipo;
    return {
      para, responderA: datos.correo, asunto: `PQR ${pqr.radicado} · ${tipo}`,
      ...armar({
        titulo: `Nueva PQR · ${tipo}`,
        saludo: `Responder antes del ${fechaLarga(new Date(pqr.vence).toISOString())}.`,
        bloques: [
          { tabla: [['Radicado', pqr.radicado], ['Fecha', fechaHora(pqr.creado)], ['Nombre', datos.nombre], ['Correo', datos.correo], ['Pedido', datos.pedido]] },
          { p: datos.mensaje },
          { nota: 'Responde este correo: la respuesta llega a quien la presentó.' },
        ],
      }),
    };
  },

  pqrComprador(pqr, datos, { para, consulta }) {
    const tipo = TIPOS_PQR.find(([k]) => k === datos.tipo)?.[1] ?? datos.tipo;
    return {
      para, responderA: VENDEDOR.correo, asunto: `Recibimos tu solicitud · Radicado ${pqr.radicado}`,
      ...armar({
        titulo: 'Tu solicitud quedó radicada',
        saludo: `Hola, ${datos.nombre.split(' ')[0]}.`,
        bloques: [
          { tabla: [['Radicado', pqr.radicado], ['Fecha y hora', fechaHora(pqr.creado)], ['Tipo', tipo], ['Respuesta antes del', fechaLarga(new Date(pqr.vence).toISOString())]] },
          { p: 'Te responderemos a este correo. Guarda el número de radicado para hacer seguimiento.' },
          { boton: ['Hacer seguimiento', consulta] },
        ],
      }),
    };
  },
};
