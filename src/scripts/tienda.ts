/**
 * Llamadas a la API de la tienda y utilidades de formularios.
 * Sin almacenamiento en el navegador: la sesión del pedido es una cookie HttpOnly.
 */
export class ErrorApi extends Error {
  constructor(public status: number, public codigo: string, mensaje: string, public campo?: string) {
    super(mensaje);
  }
}

export async function api<T = Record<string, unknown>>(ruta: string, cuerpo?: unknown): Promise<T> {
  let r: Response;
  try {
    r = await fetch(`/api/tienda/${ruta}`, cuerpo === undefined
      ? { headers: { Accept: 'application/json' }, cache: 'no-store' }
      : { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify(cuerpo) });
  } catch {
    throw new ErrorApi(0, 'red', 'No hay conexión. Revisa tu internet e inténtalo de nuevo.');
  }
  const esJson = (r.headers.get('content-type') ?? '').includes('application/json');
  const datos = esJson ? await r.json().catch(() => null) : null;
  if (!r.ok || !datos) {
    throw new ErrorApi(r.status, datos?.codigo ?? 'servidor', datos?.mensaje ?? 'El servicio no está disponible en este momento.', datos?.campo);
  }
  return datos as T;
}

/** Muestra (o limpia) el error de un campo y lo enlaza para lectores de pantalla. */
export function errorCampo(form: HTMLFormElement, campo: string, mensaje = ''): HTMLElement | null {
  const control = form.elements.namedItem(campo) as HTMLInputElement | null;
  const aviso = form.querySelector<HTMLElement>(`[data-error="${campo}"]`);
  if (aviso) {
    aviso.id ||= `error-${form.dataset.id ?? 'f'}-${campo}`;
    aviso.textContent = mensaje;
  }
  if (control && 'setAttribute' in control) {
    if (mensaje) {
      control.setAttribute('aria-invalid', 'true');
      if (aviso) control.setAttribute('aria-describedby', aviso.id);
    } else {
      control.removeAttribute('aria-invalid');
      control.removeAttribute('aria-describedby');
    }
  }
  return control;
}

export const limpiarErrores = (form: HTMLFormElement) =>
  form.querySelectorAll<HTMLElement>('[data-error]').forEach((e) => errorCampo(form, e.dataset.error!));

/** Recorre reglas [campo, validador → mensaje] y devuelve el primer control con error. */
export function validar(form: HTMLFormElement, reglas: [string, () => string][]): HTMLElement | null {
  let primero: HTMLElement | null = null;
  for (const [campo, regla] of reglas) {
    const mensaje = regla();
    const control = errorCampo(form, campo, mensaje);
    if (mensaje && !primero) primero = control;
  }
  return primero;
}

export const CORREO = /^[^\s@]+@[^\s@]+\.[A-Za-z]{2,}$/;

const DOMINIOS: Record<string, string> = {
  'gmial.com': 'gmail.com', 'gmai.com': 'gmail.com', 'gmail.co': 'gmail.com', 'gmail.con': 'gmail.com', 'gamil.com': 'gmail.com',
  'hotmial.com': 'hotmail.com', 'hotmal.com': 'hotmail.com', 'hotmail.con': 'hotmail.com', 'hotmai.com': 'hotmail.com',
  'outlok.com': 'outlook.com', 'outlook.con': 'outlook.com', 'yaho.com': 'yahoo.com', 'yahooo.com': 'yahoo.com', 'icloud.con': 'icloud.com',
};

/** Corrige los dedazos más comunes del dominio: el enlace del pedido llega por correo. */
export function sugerirCorreo(valor: string): string | null {
  const [usuario, dominio] = valor.trim().toLowerCase().split('@');
  return usuario && dominio && DOMINIOS[dominio] ? `${usuario}@${DOMINIOS[dominio]}` : null;
}

export const fechaHora = (ms: number) =>
  new Intl.DateTimeFormat('es-CO', { dateStyle: 'long', timeStyle: 'short', timeZone: 'America/Bogota' }).format(ms);
export const fechaSola = (ms: number) =>
  new Intl.DateTimeFormat('es-CO', { dateStyle: 'long', timeZone: 'America/Bogota' }).format(ms);
