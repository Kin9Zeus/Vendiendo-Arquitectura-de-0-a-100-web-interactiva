/**
 * Catálogo de la tienda. Única fuente de precios, cupos y fechas: el servidor la usa
 * para cobrar y las páginas para informar. Para vender otro libro, añade una entrada
 * en PRODUCTOS (ver README, «Tienda»).
 *
 * El navegador nunca decide precios ni cantidades: solo envía el SKU.
 */

export const VENDEDOR = Object.freeze({
  razonSocial: 'Unidad Vectorial de Arquitectura S.A.S.',
  marca: 'UVA Arquitectura · Editorial UVA',
  nit: '901.071.491-5',
  direccion: 'Calle 19 # 9-50, Edificio Diario del Otún, oficina 1208, Pereira, Risaralda, Colombia',
  correo: 'arquitecturauva@gmail.com',
  telefono: '+57 300 520 3788',
});

/** Versión de las condiciones que el comprador acepta. Súbela si cambias el texto. */
export const CONDICIONES_VERSION = '2026-12-27';

export const PRODUCTOS = Object.freeze({
  'va-preventa': Object.freeze({
    sku: 'va-preventa',
    titulo: 'Vendiendo arquitectura de 0 a 100',
    nombre: 'Preventa · Vendiendo arquitectura de 0 a 100 (autografiado)',
    descripcion: 'Libro impreso de Sebastián Arias Duque, 2.ª edición, con autógrafo y dedicatoria. Envío incluido en Colombia.',
    precio: 140_000,
    precioNormal: 180_000,
    moneda: 'COP',
    cupo: 50,
    abre: null,
    cierra: '2026-12-31T23:59:59-05:00',
    entregaHasta: '2027-01-30',
    ruta: '/preventa',
  }),
});

export const PREVENTA = PRODUCTOS['va-preventa'];

export const DEPARTAMENTOS = Object.freeze([
  'Amazonas', 'Antioquia', 'Arauca', 'Atlántico', 'Bogotá D. C.', 'Bolívar', 'Boyacá', 'Caldas', 'Caquetá',
  'Casanare', 'Cauca', 'Cesar', 'Chocó', 'Córdoba', 'Cundinamarca', 'Guainía', 'Guaviare', 'Huila',
  'La Guajira', 'Magdalena', 'Meta', 'Nariño', 'Norte de Santander', 'Putumayo', 'Quindío', 'Risaralda',
  'San Andrés y Providencia', 'Santander', 'Sucre', 'Tolima', 'Valle del Cauca', 'Vaupés', 'Vichada',
]);

export const TIPOS_DOCUMENTO = Object.freeze([
  ['CC', 'Cédula de ciudadanía'],
  ['CE', 'Cédula de extranjería'],
  ['NIT', 'NIT (factura a una empresa)'],
  ['PPT', 'Permiso por protección temporal'],
  ['PA', 'Pasaporte'],
]);

export const TIPOS_PQR = Object.freeze([
  ['peticion', 'Petición o duda'],
  ['queja', 'Queja'],
  ['reclamo', 'Reclamo o garantía'],
  ['retracto', 'Retracto (devolver el libro)'],
  ['reversion', 'Reversión del pago'],
  ['datos', 'Mis datos personales (consultar, corregir o borrar)'],
]);

export const pesos = (n) => `$${new Intl.NumberFormat('es-CO', { maximumFractionDigits: 0 }).format(n)}`;

export const fechaLarga = (iso) => new Intl.DateTimeFormat('es-CO', {
  day: 'numeric', month: 'long', year: 'numeric', timeZone: 'America/Bogota',
}).format(new Date(iso.length === 10 ? `${iso}T12:00:00-05:00` : iso));
