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

export { gsap, ScrollTrigger, SplitText };
export const root = document.documentElement;
export const motion = root.classList.contains('motion');
export const finePointer = matchMedia('(hover: hover) and (pointer: fine)').matches;
export const $ = <T extends Element = HTMLElement>(s: string, el: ParentNode = document) => el.querySelector<T>(s);
export const $$ = <T extends Element = HTMLElement>(s: string, el: ParentNode = document) => Array.from(el.querySelectorAll<T>(s));
export const pad3 = (n: number) => String(Math.round(n)).padStart(3, '0');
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

/** Contenedor de una pieza vectorial: el SVG ya viene inline (grupos data-g). */
export const group = (svg: Element, name: string) => svg.querySelector<SVGGElement>(`[data-g="${name}"]`);
export const groups = (svg: Element, prefix: string, count: number) =>
  Array.from({ length: count }, (_, i) => group(svg, `${prefix}${i + 1}`)).filter(Boolean) as SVGGElement[];
