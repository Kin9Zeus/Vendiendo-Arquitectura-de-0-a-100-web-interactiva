/** Radicación y consulta de peticiones, quejas y reclamos. */
import { gsap, ScrollTrigger, motion, $, $$ } from './core';
import { api, ErrorApi, validar, limpiarErrores, errorCampo, fechaHora, fechaSola, CORREO } from './tienda';

const form = $<HTMLFormElement>('[data-form-pqr]')!;
const campo = (n: string) => form.elements.namedItem(n) as HTMLInputElement;
const msg = $('[data-msg]', form)!;
const boton = $<HTMLButtonElement>('button[type="submit"]', form)!;

form.addEventListener('submit', async (ev) => {
  ev.preventDefault();
  msg.textContent = '';
  limpiarErrores(form);
  const primero = validar(form, [
    ['tipo', () => (campo('tipo').value ? '' : 'Elige el tipo de solicitud.')],
    ['nombre', () => (campo('nombre').value.trim().length >= 3 ? '' : 'Escribe tu nombre.')],
    ['correo', () => (CORREO.test(campo('correo').value.trim()) ? '' : 'Escribe un correo válido.')],
    ['mensaje', () => (campo('mensaje').value.trim().length >= 10 ? '' : 'Cuéntanos un poco más (mínimo 10 letras).')],
    ['datos', () => (campo('datos').checked ? '' : 'Autoriza el tratamiento para poder responderte.')],
  ]);
  if (primero) { primero.focus(); return; }
  boton.disabled = true;
  try {
    const r = await api<{ radicado: string; creado: number; vence: number }>('pqr', { ...Object.fromEntries(new FormData(form).entries()), datos: true });
    $('[data-f="radicado"]')!.textContent = r.radicado;
    $('[data-f="fecha"]')!.textContent = fechaHora(r.creado);
    $('[data-f="vence"]')!.textContent = fechaSola(r.vence);
    $('[data-radicar]')!.hidden = true;
    const listo = $('[data-radicado]')!;
    listo.hidden = false;
    if (motion) gsap.fromTo(listo, { opacity: 0, y: 30 }, { opacity: 1, y: 0, duration: 0.7, ease: 'expo.out' });
    $('h2', listo)!.focus();
    ScrollTrigger.refresh();
  } catch (err) {
    const e = err as ErrorApi;
    msg.textContent = e.message;
    if (e.campo) errorCampo(form, e.campo, e.message)?.focus();
  } finally {
    boton.disabled = false;
  }
});

const consulta = $<HTMLFormElement>('[data-form-consulta]')!;
const salida = $('[data-consulta-msg]', consulta)!;
consulta.addEventListener('submit', async (ev) => {
  ev.preventDefault();
  const [radicado, correo] = $$<HTMLInputElement>('input', consulta).map((i) => i.value.trim());
  if (!radicado || !CORREO.test(correo)) { salida.textContent = 'Escribe el radicado y un correo válido.'; return; }
  salida.textContent = 'Consultando…';
  try {
    const r = await api<{ radicado: string; estado: string; creado: number; vence: number }>('pqr/consulta', { radicado, correo });
    salida.textContent = `${r.radicado}: ${r.estado}. Radicada el ${fechaHora(r.creado)}; plazo de respuesta: ${fechaSola(r.vence)}.`;
  } catch (err) {
    salida.textContent = (err as Error).message;
  }
});
