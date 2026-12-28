/**
 * Configuración de la tienda desde variables de entorno. Si falta algo crítico,
 * la tienda queda cerrada (la web sigue funcionando y ofrece WhatsApp).
 */
import { randomBytes } from 'node:crypto';
import { join } from 'node:path';

const hostsOf = (list) => (list || '').split(',').map((h) => h.trim()).filter(Boolean);

export function cargarConfigTienda(env = process.env) {
  const prod = env.NODE_ENV === 'production';
  const puerto = env.PORT || '8080';

  let origen = '';
  try { if (env.SITE_URL) origen = new URL(env.SITE_URL).origin; } catch { /* URL inválida */ }
  if (!prod && !origen) origen = `http://localhost:${puerto}`;

  const origenes = new Set(origen ? [origen] : []);
  for (const h of hostsOf(env.ALLOW_HOSTS)) origenes.add(`https://${h}`);
  if (!prod) for (const p of [puerto, '4321', '8080']) { origenes.add(`http://localhost:${p}`); origenes.add(`http://127.0.0.1:${p}`); }

  // Railway define RAILWAY_VOLUME_MOUNT_PATH al montar un volumen. Sin disco persistente
  // no se venden libros: los pedidos se perderían en el siguiente despliegue.
  const dirDatos = env.DATA_DIR || env.RAILWAY_VOLUME_MOUNT_PATH || (prod ? '' : join(process.cwd(), '.data'));

  let secreto = env.TIENDA_SECRET || '';
  const secretoValido = secreto.length >= 32;
  if (!secretoValido && !prod) secreto = randomBytes(32).toString('base64url');

  // Las bases de las API externas solo se pueden cambiar fuera de producción (simulador y pruebas)
  const base = (valor, real) => (!prod && valor ? valor : real).replace(/\/$/, '');

  const cfg = {
    prod,
    origen,
    origenes,
    dirDatos,
    secreto,
    mpToken: env.MP_ACCESS_TOKEN || '',
    mpWebhookSecret: env.MP_WEBHOOK_SECRET || '',
    mpBase: base(env.MP_API_BASE, 'https://api.mercadopago.com'),
    resendKey: env.RESEND_API_KEY || '',
    resendBase: base(env.RESEND_API_BASE, 'https://api.resend.com'),
    remitente: env.MAIL_FROM || '',
    correoTienda: env.TIENDA_CORREO || 'arquitecturauva@gmail.com',
    adminClave: env.ADMIN_CLAVE || '',
    modoPrueba: env.TIENDA_MODO === 'prueba',
    cerrada: env.TIENDA_CERRADA === 'true',
    ipHeader: (env.CLIENT_IP_HEADER || 'x-real-ip').toLowerCase(),
    faltan: [],
  };

  if (!cfg.mpToken) cfg.faltan.push('MP_ACCESS_TOKEN');
  if (!cfg.mpWebhookSecret) cfg.faltan.push('MP_WEBHOOK_SECRET');
  if (prod && !secretoValido) cfg.faltan.push('TIENDA_SECRET (mínimo 32 caracteres)');
  if (!cfg.resendKey) cfg.faltan.push('RESEND_API_KEY');
  if (!cfg.remitente) cfg.faltan.push('MAIL_FROM');
  if (!cfg.dirDatos) cfg.faltan.push('volumen persistente en Railway (o DATA_DIR)');
  if (prod && !cfg.origen.startsWith('https://')) cfg.faltan.push('SITE_URL con https');

  return Object.freeze(cfg);
}
