/**
 * Landing de preventa: disponibilidad real, cuenta atrás, dedicatoria en vivo,
 * libro 3D, formulario en dos pasos y barra fija.
 */
import { gsap, ScrollTrigger, motion, finePointer, $, $$, state, enlacesPreventa } from './core';
import { api, ErrorApi, validar, limpiarErrores, errorCampo, sugerirCorreo, CORREO } from './tienda';

interface Estado {
  abierta: boolean; motivo: string; restantes: number | null; cupo: number; ahora: number; cierra: number; prueba: boolean;
}

const raiz = $('[data-preventa]')!;
const sku = raiz.dataset.sku!;
const cupo = Number(raiz.dataset.cupo);
let cierra = Number(raiz.dataset.cierra);
let desfase = 0; // reloj del servidor − reloj del equipo
let cerrada = false;

/* ---------------------------------------------------------- disponibilidad */
const TEXTOS: Record<string, [string, string]> = {
  cerrada: ['La preventa ya cerró', 'Gracias por acompañarnos. Escríbenos para conseguir el libro a precio normal.'],
  agotada: ['Se apartaron los 50 ejemplares', 'No queda cupo de preventa. Escríbenos: te avisamos cómo conseguir el libro.'],
  proximamente: ['La preventa abre muy pronto', 'Escríbenos y te avisamos apenas puedas pagar.'],
  no_disponible: ['El pago en línea no está disponible ahora', 'Puedes reservarlo por WhatsApp o volver en un momento.'],
};

/** Agotada o vencida ya no hay precio de preventa que anunciar ni cuenta atrás que correr. */
function ajustarOferta(motivo: string) {
  const definitivo = motivo === 'agotada' || motivo === 'cerrada';
  $('.pv-price')!.hidden = definitivo;
  $('.pv-count')!.hidden = definitivo;
  $('.pv-meter')!.hidden = motivo === 'cerrada';
  enlacesPreventa(!definitivo);
}

function mostrarCerrada(motivo: string) {
  cerrada = true;
  ajustarOferta(motivo);
  const [titulo, texto] = TEXTOS[motivo] ?? TEXTOS.no_disponible;
  $('[data-closed-title]')!.textContent = titulo;
  $('[data-closed-hero]')!.textContent = titulo;
  $('[data-closed-text]')!.textContent = texto;
  $$('[data-abierta]').forEach((e) => { e.hidden = true; });
  $$('[data-cerrada]').forEach((e) => { e.hidden = false; });
  raiz.classList.add('is-closed');
  ScrollTrigger.refresh();
}

function mostrarAbierta() {
  if (!cerrada) return;
  cerrada = false;
  ajustarOferta('');
  $$('[data-abierta]').forEach((e) => { e.hidden = false; });
  $$('[data-cerrada]').forEach((e) => { e.hidden = true; });
  raiz.classList.remove('is-closed');
  ScrollTrigger.refresh();
}

let apartadosPintados = 0;
function pintarCupo(restantes: number) {
  const apartados = Math.min(cupo, Math.max(0, cupo - restantes));
  const etiqueta = $('[data-stock-label]')!;
  etiqueta.textContent = restantes > 0 ? `Quedan ${restantes} de ${cupo} ejemplares` : `Los ${cupo} ejemplares ya se apartaron`;
  const nota = $('[data-bar-note]');
  if (nota) nota.textContent = restantes > 0 && restantes <= 20 ? `quedan ${restantes} · envío incluido` : 'firmado · envío incluido';
  if (apartados === apartadosPintados) return;
  apartadosPintados = apartados;
  const lomos = $$('[data-spines] i');
  lomos.forEach((l, i) => {
    const tomado = i < apartados;
    if (motion && tomado) l.classList.add(`d-${Math.min(i, 24)}`);
    l.classList.toggle('is-taken', tomado);
  });
}

async function consultar() {
  try {
    const e = await api<Estado>(`estado?sku=${encodeURIComponent(sku)}`);
    desfase = e.ahora - Date.now();
    cierra = e.cierra;
    if (e.restantes !== null) pintarCupo(e.restantes);
    $('[data-prueba]')!.hidden = !e.prueba;
    if (e.abierta) mostrarAbierta(); else mostrarCerrada(e.motivo);
  } catch {
    // Sin servidor (vista previa estática) o caído: se ofrece WhatsApp
    mostrarCerrada(Date.now() > cierra ? 'cerrada' : 'no_disponible');
  }
}

/* ------------------------------------------------------------- cuenta atrás */
function cuentaAtras() {
  const cajas = Object.fromEntries($$('[data-cd]').map((e) => [e.dataset.cd!, e]));
  const lista = $('[data-count-down]');
  let anterior: Record<string, string> = {};
  const tic = () => {
    const falta = Math.max(0, cierra - (Date.now() + desfase));
    const v: Record<string, string> = {
      d: String(Math.floor(falta / 86_400_000)),
      h: String(Math.floor(falta / 3_600_000) % 24).padStart(2, '0'),
      m: String(Math.floor(falta / 60_000) % 60).padStart(2, '0'),
      s: String(Math.floor(falta / 1000) % 60).padStart(2, '0'),
    };
    for (const k of Object.keys(v)) {
      if (v[k] === anterior[k]) continue;
      cajas[k].textContent = v[k];
      if (motion && anterior[k] !== undefined) gsap.fromTo(cajas[k], { yPercent: -35, opacity: 0.2 }, { yPercent: 0, opacity: 1, duration: 0.45, ease: 'power3.out' });
    }
    anterior = v;
    if (lista) lista.setAttribute('aria-hidden', 'false');
    if (falta <= 0 && !cerrada) mostrarCerrada('cerrada');
  };
  tic();
  setInterval(tic, 1000);
}

/* -------------------------------------------------------------- formulario */
function formulario() {
  const form = $<HTMLFormElement>('[data-form]');
  if (!form) return;
  const paso = (n: 1 | 2) => {
    $$('[data-step]', form).forEach((d) => { d.hidden = d.dataset.step !== String(n); });
    $('[data-summary-correo]')!.hidden = n !== 2;
    if (motion) gsap.fromTo($(`[data-step="${n}"]`, form), { opacity: 0, x: n === 2 ? 30 : -30 }, { opacity: 1, x: 0, duration: 0.45, ease: 'power3.out' });
  };
  const correo = form.elements.namedItem('correo') as HTMLInputElement;
  const marca = (n: string) => form.elements.namedItem(n) as HTMLInputElement;
  const msg = $('[data-msg]', form)!;
  const boton = $<HTMLButtonElement>('[data-pagar]', form)!;

  const sugerencia = $('[data-sugerencia]', form)!;
  const usar = $<HTMLButtonElement>('[data-usar]', form)!;
  correo.addEventListener('blur', () => {
    const s = sugerirCorreo(correo.value);
    sugerencia.hidden = !s;
    if (s) usar.textContent = s;
  });
  usar.addEventListener('click', () => { correo.value = usar.textContent ?? ''; sugerencia.hidden = true; correo.focus(); });

  form.addEventListener('submit', (ev) => {
    ev.preventDefault();
    msg.textContent = '';
    const primero = validar(form, [
      ['correo', () => (CORREO.test(correo.value.trim()) ? '' : 'Escribe un correo válido.')],
      ['condiciones', () => (marca('condiciones').checked ? '' : 'Marca esta casilla para continuar.')],
      ['datos', () => (marca('datos').checked ? '' : 'Sin esta autorización no podemos enviarte el libro.')],
      ['mayor', () => (marca('mayor').checked ? '' : 'Para comprar debes ser mayor de edad.')],
    ]);
    if (primero) { primero.focus(); return; }
    $$('[data-correo-final]').forEach((e) => { e.textContent = correo.value.trim().toLowerCase(); });
    paso(2);
    $('[data-step2-title]', form)!.focus({ preventScroll: true });
  });

  $('[data-corregir]', form)!.addEventListener('click', () => { msg.textContent = ''; paso(1); correo.focus(); });
  $('[data-cancelar]', form)!.addEventListener('click', () => {
    form.reset();
    limpiarErrores(form);
    sugerencia.hidden = true;
    msg.textContent = 'Listo: no se hizo ningún cobro y no guardamos tus datos.';
    paso(1);
  });

  const texto = boton.innerHTML;
  const libre = () => { boton.disabled = false; boton.innerHTML = texto; };
  addEventListener('pageshow', (e) => { if (e.persisted) libre(); });

  boton.addEventListener('click', async () => {
    boton.disabled = true;
    boton.textContent = 'Abriendo Mercado Pago…';
    msg.textContent = '';
    try {
      const r = await api<{ url: string }>('pedido', {
        sku,
        correo: correo.value.trim(),
        condiciones: marca('condiciones').checked,
        datos: marca('datos').checked,
        mayor: marca('mayor').checked,
        web: marca('web').value,
      });
      if (!/^https?:\/\//.test(r.url)) throw new ErrorApi(502, 'enlace', 'No recibimos un enlace de pago válido.');
      location.assign(r.url);
    } catch (err) {
      libre();
      const e = err as ErrorApi;
      msg.textContent = e.message;
      if (e.campo) { paso(1); errorCampo(form, e.campo, e.message)?.focus(); }
      if (e.status === 409 || e.status === 503) consultar();
    }
  });
}

function recuperarEnlace() {
  const form = $<HTMLFormElement>('[data-enlace]');
  if (!form) return;
  const msg = $('[data-enlace-msg]', form)!;
  form.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const correo = (form.elements.namedItem('correo') as HTMLInputElement).value.trim();
    if (!CORREO.test(correo)) { msg.textContent = 'Escribe un correo válido.'; return; }
    try {
      const r = await api<{ mensaje: string }>('enlace', { correo });
      msg.textContent = r.mensaje;
    } catch (err) {
      msg.textContent = (err as Error).message;
    }
  });
}

function imprimir() {
  $('[data-imprimir]')?.addEventListener('click', () => {
    document.body.classList.add('is-printing-summary');
    addEventListener('afterprint', () => document.body.classList.remove('is-printing-summary'), { once: true });
    window.print();
  });
}

/* ------------------------------------------------------------- dedicatoria */
function dedicatoria() {
  const entrada = $<HTMLInputElement>('[data-ded-input]');
  const nombre = $('[data-ded-name]');
  const frase = $('[data-ded-text]');
  const pagina = $('[data-ded-page]');
  if (!entrada || !nombre || !frase || !pagina) return;
  const trazos = $$<SVGPathElement>('[data-flourish] path', pagina);

  const firmar = (retardo = 0) => {
    if (!motion) return;
    trazos.forEach((p, i) => {
      const largo = p.getTotalLength();
      gsap.fromTo(p, { strokeDasharray: largo, strokeDashoffset: largo }, { strokeDashoffset: 0, duration: i ? 0.35 : 1.5, delay: retardo + (i ? 1.4 : 0), ease: 'power1.inOut', overwrite: true });
    });
  };

  let espera = 0;
  entrada.addEventListener('input', () => {
    nombre.textContent = entrada.value.trim() || 'Camila';
    clearTimeout(espera);
    espera = window.setTimeout(() => firmar(), 500);
  });
  $$<HTMLInputElement>('[data-ded-frase]').forEach((r) => r.addEventListener('change', () => {
    frase.textContent = r.value;
    if (motion) gsap.fromTo(frase, { opacity: 0, y: 8 }, { opacity: 1, y: 0, duration: 0.6, ease: 'power2.out' });
    firmar(0.2);
  }));

  if (!motion) return;
  trazos.forEach((p) => { const l = p.getTotalLength(); gsap.set(p, { strokeDasharray: l, strokeDashoffset: l }); });
  ScrollTrigger.create({ trigger: pagina, start: 'top 70%', once: true, onEnter: () => firmar(0.2) });
  gsap.fromTo(pagina, { rotation: -6, y: 60 }, { rotation: -1.5, y: 0, ease: 'none', scrollTrigger: { trigger: pagina, start: 'top bottom', end: 'center center', scrub: 0.8 } });
  if (finePointer) {
    gsap.set(pagina, { transformPerspective: 1100 });
    const rx = gsap.quickTo(pagina, 'rotationX', { duration: 0.7, ease: 'power3' });
    const ry = gsap.quickTo(pagina, 'rotationY', { duration: 0.7, ease: 'power3' });
    pagina.addEventListener('pointermove', (e) => {
      const r = pagina.getBoundingClientRect();
      ry(((e.clientX - r.left) / r.width - 0.5) * 10);
      rx(((e.clientY - r.top) / r.height - 0.5) * -8);
    });
    pagina.addEventListener('pointerleave', () => { rx(0); ry(0); });
  }
}

/* --------------------------------------------------------- portada y barra */
function libro() {
  const cuerpo = $('[data-pv-book] [data-book-body]');
  const sello = $('[data-seal]');
  if (!cuerpo) return;
  // Los bucles se pausan fuera de pantalla
  if (sello) new IntersectionObserver(([e]) => sello.classList.toggle('is-paused', !e.isIntersecting)).observe(sello);
  if (!motion) return;
  const marco = cuerpo.parentElement!;
  gsap.fromTo(cuerpo, { rotationY: -70, rotationX: 10 }, { rotationY: -28, rotationX: 4, duration: 1.6, ease: 'expo.out' });
  gsap.fromTo(cuerpo, { rotationY: -28 }, { rotationY: 24, ease: 'none', immediateRender: false, scrollTrigger: { trigger: '[data-pv-hero]', start: 'top top', end: 'bottom top', scrub: 0.8 } });
  const flotar = gsap.to(marco, { y: -12, duration: 2.6, ease: 'sine.inOut', yoyo: true, repeat: -1 });
  new IntersectionObserver(([e]) => (e.isIntersecting ? flotar.play() : flotar.pause())).observe(marco);
  if (sello) gsap.from(sello, { scale: 0, rotation: -90, duration: 0.9, delay: 0.7, ease: 'back.out(1.6)' });
  if (finePointer) {
    const ry = gsap.quickTo(marco, 'rotationY', { duration: 0.7, ease: 'power3' });
    const rx = gsap.quickTo(marco, 'rotationX', { duration: 0.7, ease: 'power3' });
    const hero = $('[data-pv-hero]')!;
    hero.addEventListener('pointermove', (e) => {
      ry((e.clientX / innerWidth - 0.5) * 16);
      rx((e.clientY / innerHeight - 0.5) * -10);
    });
    hero.addEventListener('pointerleave', () => { rx(0); ry(0); });
  }
  gsap.from('.pv-price', { y: 30, rotation: -8, opacity: 0, duration: 1, delay: 0.55, ease: 'back.out(1.4)' });
}

function pasos() {
  const linea = $('[data-steps-line]');
  if (!linea || !motion) return;
  gsap.fromTo(linea, { scaleX: 0, scaleY: 0 }, { scaleX: 1, scaleY: 1, ease: 'none', scrollTrigger: { trigger: '[data-steps]', start: 'top 75%', end: 'bottom 55%', scrub: 0.8 } });
}

/** Barra fija: aparece al pasar la portada y se oculta mientras se ve el formulario. */
function barra() {
  const el = $('[data-bar]');
  const hero = $('[data-pv-hero]');
  const reserva = $('#reservar');
  if (!el || !hero || !reserva) return;
  let enHero = true;
  let enReserva = false;
  const pintar = () => {
    const ver = !enHero && !enReserva && !cerrada;
    el.classList.toggle('is-on', ver);
    el.toggleAttribute('inert', !ver);
    document.body.classList.toggle('has-pvbar', ver);
  };
  new IntersectionObserver(([e]) => { enHero = e.isIntersecting; pintar(); }, { rootMargin: '0px 0px -55% 0px' }).observe(hero);
  new IntersectionObserver(([e]) => { enReserva = e.isIntersecting; pintar(); }).observe(reserva);
  pintar();
}

/* Los enlaces internos pasan por Lenis para que el desplazamiento sea suave también al enfocar */
function anclas() {
  $$<HTMLAnchorElement>('.pv a[href^="#"]').forEach((a) => a.addEventListener('click', () => {
    if (a.hash === '#reservar') setTimeout(() => $<HTMLInputElement>('#f-correo')?.focus({ preventScroll: true }), state.lenis ? 1100 : 0);
  }));
}

cuentaAtras();
formulario();
recuperarEnlace();
imprimir();
dedicatoria();
libro();
pasos();
barra();
anclas();
consultar();
// El cupo cambia mientras se mira la página
setInterval(() => { if (document.visibilityState === 'visible') consultar(); }, 60_000);
