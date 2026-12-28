/**
 * Cifrado de datos personales en reposo (AES-256-GCM), huellas para búsquedas
 * y enlaces de acceso firmados (HMAC). Todo se deriva de TIENDA_SECRET:
 * si ese secreto cambia, los datos guardados dejan de poder leerse.
 */
import { createCipheriv, createDecipheriv, createHmac, hkdfSync, randomBytes, randomInt, timingSafeEqual } from 'node:crypto';

const derivar = (secreto, uso) => Buffer.from(hkdfSync('sha256', secreto, 'va-tienda', uso, 32));
const b64 = (b) => Buffer.from(b).toString('base64url');

// Sin letras ni números que se confundan (I, L, O, U, 0, 1)
const ALFABETO = '23456789ABCDEFGHJKMNPQRSTVWXYZ';
export const codigo = (n) => Array.from({ length: n }, () => ALFABETO[randomInt(ALFABETO.length)]).join('');
export const nuevaReferencia = () => `VA-${codigo(8)}`;
export const REFERENCIA = /^VA-[2-9A-HJKMNP-TV-Z]{8}$/;

export function igualSeguro(a, b) {
  const x = Buffer.from(String(a));
  const y = Buffer.from(String(b));
  return x.length === y.length && timingSafeEqual(x, y);
}

export function crearCofre(secreto) {
  const kDatos = derivar(secreto, 'datos');
  const kAcceso = derivar(secreto, 'acceso');
  const kHuella = derivar(secreto, 'huella');

  const huella = (texto) => b64(createHmac('sha256', kHuella).update(String(texto)).digest());
  const firma = (ref) => b64(createHmac('sha256', kAcceso).update(`pedido:${ref}`).digest());

  return {
    huella,
    cifrar(valor) {
      const iv = randomBytes(12);
      const c = createCipheriv('aes-256-gcm', kDatos, iv);
      const cuerpo = Buffer.concat([c.update(JSON.stringify(valor), 'utf8'), c.final()]);
      return `v1.${b64(iv)}.${b64(c.getAuthTag())}.${b64(cuerpo)}`;
    },
    descifrar(texto) {
      const [v, iv, tag, cuerpo] = String(texto).split('.');
      if (v !== 'v1') throw new Error('formato de cifrado desconocido');
      const d = createDecipheriv('aes-256-gcm', kDatos, Buffer.from(iv, 'base64url'));
      d.setAuthTag(Buffer.from(tag, 'base64url'));
      return JSON.parse(Buffer.concat([d.update(Buffer.from(cuerpo, 'base64url')), d.final()]).toString('utf8'));
    },
    /** Enlace de acceso de un pedido. No se guarda: se puede volver a generar. */
    token: (ref) => `${ref}.${firma(ref)}`,
    /** Devuelve la referencia si el token es auténtico. */
    referenciaDe(token) {
      if (typeof token !== 'string' || token.length > 120) return null;
      const i = token.indexOf('.');
      if (i < 0) return null;
      const ref = token.slice(0, i);
      return REFERENCIA.test(ref) && igualSeguro(token.slice(i + 1), firma(ref)) ? ref : null;
    },
  };
}
