/**
 * Validación estricta de todo lo que llega del navegador. Lista blanca de campos,
 * longitudes acotadas y sin caracteres de control ni marcas invisibles.
 */
import { cleanText } from '../chat/guard.mjs';
import { DEPARTAMENTOS, TIPOS_DOCUMENTO, TIPOS_PQR } from './catalogo.mjs';

export class ErrorTienda extends Error {
  constructor(status, codigo, mensaje, extra = {}) {
    super(mensaje);
    this.status = status;
    this.codigo = codigo;
    this.extra = extra;
  }
}

const invalido = (campo, mensaje) => new ErrorTienda(422, 'campo', mensaje, { campo });

// Sin ambigüedad entre repeticiones (cada una empieza en un punto): no hay retroceso exponencial
const CORREO = /^[^\s@<>()[\]\\,;:"'.]+(?:\.[^\s@<>()[\]\\,;:"'.]+)*@(?:[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?\.)+[A-Za-z]{2,24}$/;

export function correo(valor, campo = 'correo') {
  const c = typeof valor === 'string' ? valor.trim().toLowerCase() : '';
  if (c.length > 254 || !CORREO.test(c)) throw invalido(campo, 'Escribe un correo válido.');
  return c;
}

/** Texto de una sola línea (salvo que se pida varias). */
function texto(valor, campo, { min = 0, max, nombre, lineas = false }) {
  if (valor === undefined || valor === null) valor = '';
  if (typeof valor !== 'string') throw invalido(campo, `${nombre} no es válido.`);
  let t = cleanText(valor);
  if (!lineas) t = t.replace(/\s+/g, ' ');
  if (t.length < min) throw invalido(campo, min > 0 && !t ? `Falta ${nombre.toLowerCase()}.` : `${nombre} es demasiado corto.`);
  if (t.length > max) throw invalido(campo, `${nombre} supera los ${max} caracteres.`);
  if (/[<>]/.test(t)) throw invalido(campo, `${nombre} no puede contener los signos < >.`);
  return t;
}

const enLista = (valor, lista, campo, mensaje) => {
  if (!lista.includes(valor)) throw invalido(campo, mensaje);
  return valor;
};

export function objeto(cuerpo) {
  if (!cuerpo || typeof cuerpo !== 'object' || Array.isArray(cuerpo)) throw new ErrorTienda(400, 'solicitud', 'Solicitud no válida.');
  return cuerpo;
}

export function datosPedido(cuerpo) {
  const c = objeto(cuerpo);
  // Campo trampa: las personas no lo ven; los robots lo llenan
  if (c.web) throw new ErrorTienda(400, 'solicitud', 'No pudimos procesar la solicitud.');
  if (c.condiciones !== true) throw invalido('condiciones', 'Debes aceptar las condiciones de la preventa.');
  if (c.datos !== true) throw invalido('datos', 'Debes autorizar el tratamiento de tus datos para poder enviarte el libro.');
  if (c.mayor !== true) throw invalido('mayor', 'Para comprar debes ser mayor de 18 años.');
  return { sku: texto(c.sku, 'sku', { min: 3, max: 40, nombre: 'El producto' }), correo: correo(c.correo) };
}

export function datosEnvio(cuerpo) {
  const c = objeto(cuerpo);
  const tipoDoc = enLista(c.tipoDoc, TIPOS_DOCUMENTO.map(([k]) => k), 'tipoDoc', 'Elige el tipo de documento.');
  const documento = texto(c.documento, 'documento', { min: 4, max: 20, nombre: 'El número de documento' }).replace(/[.\s]/g, '');
  if (!/^[A-Za-z0-9-]{4,20}$/.test(documento)) throw invalido('documento', 'El documento solo admite letras, números y guion.');
  const telefono = String(c.telefono ?? '').replace(/[\s()-]/g, '').replace(/^\+?57(?=\d{10}$)/, '');
  if (!/^(3\d{9}|60\d{8})$/.test(telefono)) throw invalido('telefono', 'Escribe un teléfono de Colombia de 10 dígitos.');
  if (c.confirmo !== true) throw invalido('confirmo', 'Confirma que los datos son correctos.');
  return {
    nombre: texto(c.nombre, 'nombre', { min: 5, max: 90, nombre: 'El nombre completo' }),
    tipoDoc,
    documento,
    telefono,
    departamento: enLista(c.departamento, DEPARTAMENTOS, 'departamento', 'Elige el departamento.'),
    ciudad: texto(c.ciudad, 'ciudad', { min: 2, max: 60, nombre: 'La ciudad o municipio' }),
    direccion: texto(c.direccion, 'direccion', { min: 6, max: 120, nombre: 'La dirección' }),
    complemento: texto(c.complemento, 'complemento', { max: 120, nombre: 'El complemento' }),
    indicaciones: texto(c.indicaciones, 'indicaciones', { max: 200, nombre: 'Las indicaciones' }),
    dedicatoriaPara: texto(c.dedicatoriaPara, 'dedicatoriaPara', { min: 2, max: 60, nombre: 'El nombre para la dedicatoria' }),
    dedicatoriaNota: texto(c.dedicatoriaNota, 'dedicatoriaNota', { max: 140, nombre: 'La nota para la dedicatoria' }),
  };
}

export function datosPQR(cuerpo) {
  const c = objeto(cuerpo);
  if (c.web) throw new ErrorTienda(400, 'solicitud', 'No pudimos procesar la solicitud.');
  if (c.datos !== true) throw invalido('datos', 'Autoriza el tratamiento de tus datos para poder responderte.');
  return {
    tipo: enLista(c.tipo, TIPOS_PQR.map(([k]) => k), 'tipo', 'Elige el tipo de solicitud.'),
    nombre: texto(c.nombre, 'nombre', { min: 3, max: 90, nombre: 'El nombre' }),
    correo: correo(c.correo),
    pedido: texto(c.pedido, 'pedido', { max: 20, nombre: 'El número de pedido' }).toUpperCase(),
    mensaje: texto(c.mensaje, 'mensaje', { min: 10, max: 2000, nombre: 'El mensaje', lineas: true }),
  };
}
