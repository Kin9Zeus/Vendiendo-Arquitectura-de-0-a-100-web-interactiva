/**
 * Base de datos de la tienda (SQLite incluido en Node, sin dependencias).
 * Vive en el volumen persistente. Los datos personales llegan ya cifrados.
 * Todas las consultas son parametrizadas.
 */
import { DatabaseSync } from 'node:sqlite';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';

const ESQUEMA = `
CREATE TABLE IF NOT EXISTS pedidos (
  ref TEXT PRIMARY KEY,
  sku TEXT NOT NULL,
  monto INTEGER NOT NULL,
  moneda TEXT NOT NULL,
  correo_cif TEXT NOT NULL,
  correo_huella TEXT NOT NULL,
  estado TEXT NOT NULL,
  prueba INTEGER NOT NULL DEFAULT 0,
  sobrecupo INTEGER NOT NULL DEFAULT 0,
  mp_preferencia TEXT,
  mp_enlace TEXT,
  mp_pago TEXT,
  mp_estado TEXT,
  mp_medio TEXT,
  condiciones TEXT NOT NULL,
  consentimiento INTEGER NOT NULL,
  envio_cif TEXT,
  envio_en INTEGER,
  creado INTEGER NOT NULL,
  actualizado INTEGER NOT NULL,
  expira INTEGER NOT NULL,
  pagado INTEGER,
  recordado INTEGER,
  consultado INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS pedidos_correo ON pedidos(correo_huella);
CREATE INDEX IF NOT EXISTS pedidos_estado ON pedidos(sku, estado, prueba);

-- Rastro de cada cambio: es la prueba de la transacción (Ley 1480, art. 50 e)
CREATE TABLE IF NOT EXISTS eventos (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  ref TEXT NOT NULL,
  en INTEGER NOT NULL,
  tipo TEXT NOT NULL,
  detalle TEXT NOT NULL DEFAULT ''
);
CREATE INDEX IF NOT EXISTS eventos_ref ON eventos(ref, tipo);

-- Bandeja de salida: un correo fallido se reintenta y nunca tumba un pedido
CREATE TABLE IF NOT EXISTS correos (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  clave TEXT UNIQUE,
  ref TEXT,
  cuerpo_cif TEXT NOT NULL,
  creado INTEGER NOT NULL,
  proximo INTEGER NOT NULL,
  intentos INTEGER NOT NULL DEFAULT 0,
  enviado INTEGER,
  error TEXT
);

CREATE TABLE IF NOT EXISTS pqr (
  radicado TEXT PRIMARY KEY,
  creado INTEGER NOT NULL,
  vence INTEGER NOT NULL,
  tipo TEXT NOT NULL,
  ref TEXT,
  correo_huella TEXT NOT NULL,
  datos_cif TEXT NOT NULL,
  estado TEXT NOT NULL DEFAULT 'recibida'
);
`;

export function abrirBase(dir) {
  let db;
  if (dir === ':memory:') db = new DatabaseSync(':memory:');
  else {
    mkdirSync(dir, { recursive: true, mode: 0o700 });
    db = new DatabaseSync(join(dir, 'tienda.db'));
    db.exec('PRAGMA journal_mode = WAL; PRAGMA synchronous = FULL; PRAGMA busy_timeout = 5000;');
  }
  db.exec(ESQUEMA);

  const cache = new Map();
  const sql = (texto) => {
    let s = cache.get(texto);
    if (!s) { s = db.prepare(texto); cache.set(texto, s); }
    return s;
  };

  let profundidad = 0;
  return {
    get: (texto, ...args) => sql(texto).get(...args),
    all: (texto, ...args) => sql(texto).all(...args),
    run: (texto, ...args) => sql(texto).run(...args),
    /** El proceso es único y la API es síncrona: nada se intercala dentro de la transacción. */
    transaccion(fn) {
      if (profundidad > 0) return fn();
      db.exec('BEGIN IMMEDIATE');
      profundidad += 1;
      try {
        const r = fn();
        db.exec('COMMIT');
        return r;
      } catch (err) {
        db.exec('ROLLBACK');
        throw err;
      } finally {
        profundidad -= 1;
      }
    },
    cerrar: () => db.close(),
  };
}
