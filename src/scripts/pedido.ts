/**
 * Página del pedido: abre la sesión desde el enlace del correo, sigue el estado del pago
 * con esperas crecientes y, cuando está aprobado, recoge los datos de envío.
 */
import { gsap, ScrollTrigger, motion, $, $$ } from './core';
import { api, ErrorApi, validar, limpiarErrores, errorCampo, fechaHora, CORREO } from './tienda';

interface Vista {
  ref: string; estado: string; prueba: boolean; correo: string; producto: string; total: number;
  pagado: number | null; enlacePago: string | null;
  envio: null | { nombre: string; ciudad: string; departamento: string; dedicatoriaPara: string };
}

const raiz = $('[data-pedido]')!;
const pesos = (n: number) => `$${new Intl.NumberFormat('es-CO', { maximumFractionDigits: 0 }).format(n)} COP`;
const ESPERAS = [3, 4, 6, 9, 13, 20, 30, 45, 60, 60, 90, 120, 120]; // segundos
let intento = 0;
let reloj = 0;
let estadoVisto = '';
let celebrado = false;

function ver(nombre: string) {
  $$('[data-state]', raiz).forEach((s) => { s.hidden = s.dataset.state !== nombre; });
  const bloque = $(`[data-state="${nombre}"]`, raiz)!;
  if (estadoVisto !== nombre) {
    if (motion) gsap.fromTo(bloque, { opacity: 0, y: 34 }, { opacity: 1, y: 0, duration: 0.7, ease: 'expo.out' });
    if (estadoVisto) $('h1', bloque)?.focus({ preventScroll: true });
    estadoVisto = nombre;
    ScrollTrigger.refresh();
  }
}

const poner = (campo: string, valor: string) => $$(`[data-f="${campo}"]`, raiz).forEach((e) => { e.textContent = valor; });

const ESPERA: Record<string, [string, string]> = {
  creado: ['Aún no vemos tu pago', 'Si ya pagaste, puede tardar unos minutos en confirmarse. Si no terminaste, puedes continuar el pago.'],
  pendiente: ['Tu pago está en proceso', 'Con PSE la confirmación puede tardar. No pagues otra vez: apenas se apruebe te llega un correo y esta página se actualiza.'],
  rechazado: ['El pago no se aprobó', 'No se hizo el cobro. Puedes intentarlo de nuevo con otro medio de pago.'],
};

function pintar(v: Vista) {
  poner('ref', v.ref);
  poner('correo', v.correo);
  poner('producto', v.producto);
  poner('total', pesos(v.total));
  poner('pagado', v.pagado ? fechaHora(v.pagado) : '—');

  if (v.estado === 'pagado') {
    ver('pagado');
    $('[data-envio-form]')!.hidden = Boolean(v.envio);
    $('[data-envio-listo]')!.hidden = !v.envio;
    if (v.envio) {
      poner('nombre', v.envio.nombre);
      poner('destino', `${v.envio.ciudad}, ${v.envio.departamento}`);
      poner('dedicatoria', v.envio.dedicatoriaPara);
    } else if (!celebrado) {
      celebrado = true;
      celebrar();
    }
    return false;
  }
  if (ESPERA[v.estado]) {
    const [titulo, texto] = ESPERA[v.estado];
    ver('espera');
    $('[data-espera-titulo]')!.textContent = titulo;
    $('[data-espera-texto]')!.textContent = texto;
    $('[data-loader]')!.hidden = v.estado === 'rechazado';
    const pagar = $<HTMLAnchorElement>('[data-pagar]', raiz)!;
    pagar.hidden = !v.enlacePago;
    if (v.enlacePago) pagar.href = v.enlacePago;
    else if (v.estado !== 'pendiente') { pagar.hidden = false; pagar.href = '/preventa#reservar'; }
    return true;
  }
  ver('otro');
  const [titulo, texto] = v.estado === 'reembolsado'
    ? ['Este pedido fue reembolsado', 'El dinero vuelve por el mismo medio con el que pagaste; los tiempos dependen de tu banco.']
    : v.estado === 'contracargo'
      ? ['Este pago está en disputa', 'Tu banco o Mercado Pago abrieron un reclamo sobre el cobro. Escríbenos para resolverlo.']
      : ['Estamos revisando tu pago', 'Algo no cuadró en la verificación y lo revisamos a mano. No pagues otra vez; te escribimos.'];
  $('[data-otro-titulo]')!.textContent = titulo;
  $('[data-otro-texto]')!.textContent = texto;
  return false;
}

function programar(segundos?: number) {
  clearTimeout(reloj);
  const s = segundos ?? ESPERAS[intento++];
  if (s) reloj = window.setTimeout(consultar, s * 1000);
}

async function consultar() {
  clearTimeout(reloj);
  try {
    const v = await api<Vista>('pedido');
    if (pintar(v)) programar();
  } catch (err) {
    const e = err as ErrorApi;
    // Muchas consultas o un fallo pasajero: se sigue esperando
    if ((e.status === 429 || e.status === 0 || e.status >= 500) && estadoVisto && estadoVisto !== 'sin') return programar(60);
    ver('sin');
    if (e.status !== 401 && e.status !== 404) $('[data-sin-texto]')!.textContent = e.message;
  }
}

/* Lluvia de papelitos con los colores del libro (solo transform y opacidad) */
function celebrar() {
  if (!motion) return;
  const capa = document.createElement('div');
  capa.className = 'confeti';
  capa.setAttribute('aria-hidden', 'true');
  const n = innerWidth < 600 ? 50 : 90;
  for (let i = 0; i < n; i++) capa.append(document.createElement('i'));
  document.body.append(capa);
  const azar = gsap.utils.random;
  gsap.fromTo(capa.children,
    { x: () => azar(0, innerWidth), y: () => azar(-260, -30), rotation: () => azar(-180, 180) },
    { y: () => innerHeight + 60, x: `+=${0}`, rotation: () => azar(-720, 720), rotationX: () => azar(0, 720), duration: () => azar(2.2, 4), delay: () => azar(0, 0.9), ease: 'power1.in', onComplete: () => capa.remove() });
  setTimeout(() => capa.remove(), 6000);
  gsap.from('[data-sello]', { scale: 3, opacity: 0, duration: 0.55, delay: 0.3, ease: 'back.out(1.5)' });
}

function formularioEnvio() {
  const form = $<HTMLFormElement>('[data-envio]');
  if (!form) return;
  const campo = (n: string) => form.elements.namedItem(n) as HTMLInputElement;
  const msg = $('[data-envio-msg]')!;
  const boton = $<HTMLButtonElement>('button[type="submit"]', form)!;
  const nota = campo('dedicatoriaNota');
  nota.addEventListener('input', () => { $('[data-cuenta]')!.textContent = String(nota.value.length); });

  const falta = (n: string, min: number, mensaje: string) => () => (campo(n).value.trim().length >= min ? '' : mensaje);
  form.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    msg.textContent = '';
    limpiarErrores(form);
    const primero = validar(form, [
      ['nombre', falta('nombre', 5, 'Escribe el nombre completo.')],
      ['documento', falta('documento', 4, 'Escribe el número de documento.')],
      ['telefono', () => (/^(\+?57)?(3\d{9}|60\d{8})$/.test(campo('telefono').value.replace(/[\s()-]/g, '')) ? '' : 'Escribe un teléfono de Colombia de 10 dígitos.')],
      ['departamento', falta('departamento', 2, 'Elige el departamento.')],
      ['ciudad', falta('ciudad', 2, 'Escribe la ciudad o municipio.')],
      ['direccion', falta('direccion', 6, 'Escribe la dirección completa.')],
      ['dedicatoriaPara', falta('dedicatoriaPara', 2, 'Dinos a nombre de quién va.')],
      ['confirmo', () => (campo('confirmo').checked ? '' : 'Confirma que revisaste los datos.')],
    ]);
    if (primero) { primero.focus(); return; }

    const datos = Object.fromEntries(new FormData(form).entries());
    boton.disabled = true;
    try {
      await api('envio', { ...datos, confirmo: true });
      await consultar();
      $('[data-envio-listo] h2')?.focus();
    } catch (err) {
      const e = err as ErrorApi;
      msg.textContent = e.message;
      if (e.campo) errorCampo(form, e.campo, e.message)?.focus();
      if (e.status === 409) await consultar();
    } finally {
      boton.disabled = false;
    }
  });
}

function reenviar() {
  const form = $<HTMLFormElement>('[data-enlace]')!;
  const msg = $('[data-enlace-msg]')!;
  form.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const correo = (form.elements.namedItem('correo') as HTMLInputElement).value.trim();
    if (!CORREO.test(correo)) { msg.textContent = 'Escribe un correo válido.'; return; }
    try {
      msg.textContent = (await api<{ mensaje: string }>('enlace', { correo })).mensaje;
    } catch (err) {
      msg.textContent = (err as Error).message;
    }
  });
}

async function iniciar() {
  formularioEnvio();
  reenviar();
  $('[data-actualizar]')!.addEventListener('click', () => { intento = 0; consultar(); });
  $('[data-imprimir]')!.addEventListener('click', () => window.print());
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && estadoVisto === 'espera') consultar(); });

  const token = new URLSearchParams(location.hash.slice(1)).get('t');
  // Fuera de la barra de direcciones: ni el enlace firmado ni los datos que añade la pasarela
  if (location.hash || location.search) history.replaceState(history.state, '', location.pathname);
  if (token) {
    try {
      await api('sesion', { token });
    } catch (err) {
      ver('sin');
      $('[data-sin-texto]')!.textContent = (err as Error).message;
      return;
    }
  }
  consultar();
}

iniciar();
