/**
 * Núcleo compartido: GSAP, Lenis y utilidades.
 * Todo el contenido es visible sin JS; las animaciones solo se montan con html.motion
 * (siempre, salvo ?motion=0 para capturas y pruebas).
 */
import Lenis from 'lenis';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';

gsap.registerPlugin(ScrollTrigger, SplitText);
// En el móvil la barra del navegador aparece y desaparece al desplazarse: no recalcular los disparadores por eso
ScrollTrigger.config({ ignoreMobileResize: true });

export { gsap, ScrollTrigger, SplitText };
export const root = document.documentElement;
export const motion = root.classList.contains('motion');
export const finePointer = matchMedia('(hover: hover) and (pointer: fine)').matches;
export const $ = <T extends Element = HTMLElement>(s: string, el: ParentNode = document) => el.querySelector<T>(s);
export const $$ = <T extends Element = HTMLElement>(s: string, el: ParentNode = document) => Array.from(el.querySelectorAll<T>(s));
export const pad3 = (n: number) => String(Math.round(n)).padStart(3, '0');
/** Muestra los accesos a la preventa o, si ya no se vende, los de WhatsApp. */
export function enlacesPreventa(enVenta: boolean) {
  $$('[data-preventa-link]').forEach((el) => { el.hidden = !enVenta; });
  $$('[data-preventa-off]').forEach((el) => { el.hidden = enVenta; });
}
export const fmt = new Intl.NumberFormat('es-CO');

export const state: { lenis: Lenis | null } = { lenis: null };

export function initLenis() {
  if (!motion) return;
  const lenis = new Lenis({ lerp: 0.11, smoothWheel: true, anchors: { offset: -64 }, autoRaf: false });
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add((t) => lenis.raf(t * 1000));
  gsap.ticker.lagSmoothing(0);
  state.lenis = lenis;
}

/**
 * Secciones fijadas (≥ 1024 px): si el contenido es más alto que la pantalla (portátiles de poca altura),
 * se reduce con `zoom` —que también ajusta el espacio que ocupa— en lugar de quedar cortado abajo.
 * Es la solución de la v1.1.5; marca el contenedor con `data-fit` dentro del elemento fijado.
 */
let fitBound = false;
export function fitPinned() {
  for (const el of $$('[data-fit]')) {
    el.style.zoom = '';
    if (innerWidth < 1024) continue; // sin pin: el contenido fluye con normalidad
    const pin = el.parentElement;
    if (!pin) continue;
    const cs = getComputedStyle(pin);
    const available = innerHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
    const needed = el.scrollHeight;
    if (needed > available) el.style.zoom = String(Math.max(0.6, Math.floor((available / needed) * 1000) / 1000));
  }
  if (!fitBound) {
    fitBound = true;
    addEventListener('resize', fitPinned); // ScrollTrigger recalcula después (debounce de 200 ms)
  }
}

/** Contenedor de una pieza vectorial: el SVG ya viene inline (grupos data-g). */
export const group = (svg: Element, name: string) => svg.querySelector<SVGGElement>(`[data-g="${name}"]`);
export const groups = (svg: Element, prefix: string, count: number) =>
  Array.from({ length: count }, (_, i) => group(svg, `${prefix}${i + 1}`)).filter(Boolean) as SVGGElement[];
