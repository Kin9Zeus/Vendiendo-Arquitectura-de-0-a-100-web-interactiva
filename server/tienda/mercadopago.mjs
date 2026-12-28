/**
 * Cliente mínimo de Mercado Pago (Checkout Pro, API de preferencias y pagos) y
 * verificación de la firma de sus notificaciones. El servidor nunca ve tarjetas.
 */
import { createHmac } from 'node:crypto';
import { igualSeguro } from './cripto.mjs';

export class ErrorMP extends Error {
  constructor(status, detalle) {
    super(`Mercado Pago respondió ${status}`);
    this.status = status;
    this.detalle = detalle;
  }
}

export function crearMP({ token, base, fetch: pedir = fetch, plazo = 15_000 }) {
  async function llamar(metodo, ruta, cuerpo, cabeceras = {}) {
    let r;
    try {
      r = await pedir(`${base}${ruta}`, {
        method: metodo,
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', Accept: 'application/json', ...cabeceras },
        body: cuerpo ? JSON.stringify(cuerpo) : undefined,
        redirect: 'error',
        signal: AbortSignal.timeout(plazo),
      });
    } catch (err) {
      throw new ErrorMP(0, err.message);
    }
    if (!r.ok) throw new ErrorMP(r.status, (await r.text().catch(() => '')).slice(0, 300));
    return r.json();
  }

  return {
    crearPreferencia: (cuerpo) => llamar('POST', '/checkout/preferences', cuerpo),
    pago: (id) => llamar('GET', `/v1/payments/${encodeURIComponent(id)}`),
    pagosDe: async (ref) => (await llamar('GET', `/v1/payments/search?external_reference=${encodeURIComponent(ref)}&sort=date_created&criteria=desc`)).results ?? [],
  };
}

/**
 * Igual que WebhookSignatureValidator del SDK oficial:
 *   manifiesto = «id:{data.id};request-id:{x-request-id};ts:{ts};» (se omite lo ausente)
 *   x-signature = «ts=…,v1=HMAC-SHA256 hex»
 */
export function firmaValida({ cabecera, requestId, dataId, secreto }) {
  if (!cabecera || !secreto) return false;
  const partes = {};
  for (const trozo of String(cabecera).split(',')) {
    const i = trozo.indexOf('=');
    if (i > 0) partes[trozo.slice(0, i).trim().toLowerCase()] = trozo.slice(i + 1).trim();
  }
  if (!/^\d+$/.test(partes.ts || '') || !partes.v1) return false;
  const manifiesto = [
    dataId ? `id:${String(dataId).trim()}` : null,
    requestId ? `request-id:${String(requestId).trim()}` : null,
    `ts:${partes.ts}`,
  ].filter(Boolean).join(';') + ';';
  const esperada = createHmac('sha256', secreto).update(manifiesto).digest('hex');
  return igualSeguro(esperada, partes.v1.toLowerCase());
}
