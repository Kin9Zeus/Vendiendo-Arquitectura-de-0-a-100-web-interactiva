/**
 * Ilustraciones vivas.
 * - Pósters con piezas móviles (public/art/pNNN.svg, generados del PDF): se cargan al acercarse, reemplazan la
 *   imagen y cada grupo `data-g` tiene su movimiento; solo corren mientras el póster está a la vista.
 * - El resto de ilustraciones (imágenes WebP) respiran con un movimiento suave, para que nada quede quieto.
 * Los nombres de grupo y los pivotes (coordenadas de la página del libro) salen de scripts/book_poster_svgs.py.
 */
import { gsap, ScrollTrigger, $, $$ } from './core';

const BASE = (import.meta.env.BASE_URL || '/').replace(/\/$/, '');
const g = (svg: Element, name: string) => svg.querySelector<SVGGElement>(`[data-g="${name}"]`);
const origin = (el: Element | null, x: number, y: number) => { if (el) gsap.set(el, { svgOrigin: `${x} ${y}` }); return el; };

type Build = (svg: SVGSVGElement, tl: gsap.core.Timeline) => void;
const sine = { ease: 'sine.inOut', yoyo: true, repeat: -1 } as const;

const LIFE: Record<string, Build> = {
  // El costal de plata contra los amigos: la balanza se mece
  p010: (svg, tl) => {
    const beam = origin(g(svg, 'beam'), 238, 432);
    if (beam) tl.fromTo(beam, { rotation: -5 }, { rotation: 9, duration: 3.2, ...sine }, 0);
  },
  // La regla amarilla que muerde los labios se desliza
  p014: (svg, tl) => {
    const ruler = origin(g(svg, 'ruler'), 230, 430);
    if (ruler) tl.fromTo(ruler, { x: -24, y: 5, rotation: -1.2 }, { x: 26, y: -6, rotation: 1.4, duration: 3.6, ...sine }, 0);
  },
  // La taza de café: el plano gira en el café y los anillos laten
  p016: (svg, tl) => {
    const paper = origin(g(svg, 'paper'), 232, 226);
    const rings = origin(g(svg, 'rings'), 232, 226);
    if (paper) tl.to(paper, { rotation: 360, duration: 26, ease: 'none', repeat: -1 }, 0);
    if (rings) tl.fromTo(rings, { scale: 0.97 }, { scale: 1.05, duration: 1.8, ...sine }, 0);
  },
  // La nube que flota sobre el cuerpo y los ladrillos en la mano
  p018: (svg, tl) => {
    const cloud = origin(g(svg, 'cloud'), 230, 205);
    const bricks = origin(g(svg, 'bricks'), 332, 362);
    if (cloud) {
      tl.fromTo(cloud, { y: 4 }, { y: -9, scale: 1.04, duration: 2.6, ...sine }, 0);
    }
    if (bricks) tl.fromTo(bricks, { rotation: -5 }, { rotation: 6, duration: 1.3, ...sine }, 0);
  },
  // El toro mecánico: el toro se sacude y lo que salió volando flota
  p030: (svg, tl) => {
    const rocker = origin(g(svg, 'rocker'), 231, 470);
    if (rocker) tl.fromTo(rocker, { rotation: -4.5 }, { rotation: 4.5, duration: 1.5, ease: 'power1.inOut', yoyo: true, repeat: -1 }, 0);
    const fly = (name: string, x: number, y: number, rot: number, dy: number, d: number) => {
      const el = origin(g(svg, name), x, y);
      if (el) tl.fromTo(el, { rotation: -rot, y: dy / 2 }, { rotation: rot, y: -dy / 2, duration: d, ...sine }, 0);
    };
    fly('fly1', 111, 218, 9, 14, 2.1);
    fly('fly2', 376, 230, 7, 10, 1.8);
    fly('fly3', 376, 346, 12, 8, 1.5);
  },
  // El contrato casi un arte: el hombre cuelga y se balancea
  p060: (svg, tl) => {
    const man = origin(g(svg, 'man'), 385, 408);
    if (man) tl.fromTo(man, { rotation: -9 }, { rotation: 9, duration: 2.1, ...sine }, 0);
  },
  // El cuchillo corta el pan de ladrillos
  p084: (svg, tl) => {
    const knife = g(svg, 'knife');
    if (knife) {
      const cut = gsap.timeline({ repeat: -1, repeatDelay: 0.7 });
      cut.to(knife, { y: -20, duration: 0.9, ease: 'power2.out' }).to(knife, { y: 8, duration: 0.16, ease: 'power4.in' }).to(knife, { y: 0, duration: 0.3, ease: 'power2.out' });
      tl.add(cut, 0);
    }
    const worker = origin(g(svg, 'worker'), 408, 520);
    if (worker) tl.fromTo(worker, { rotation: -2.5 }, { rotation: 2.5, duration: 1.7, ...sine }, 0);
  },
  // El megáfono: las ondas pulsan y las casas salen flotando
  p166: (svg, tl) => {
    const waves = origin(g(svg, 'waves'), 450, 420);
    if (waves) tl.fromTo(waves, { scale: 1, opacity: 1 }, { scale: 1.07, opacity: 0.55, duration: 0.9, ...sine }, 0);
    const house = (name: string, x: number, y: number, rot: number, dy: number, d: number) => {
      const el = origin(g(svg, name), x, y);
      if (el) tl.fromTo(el, { rotation: -rot, y: dy / 2 }, { rotation: rot, y: -dy / 2, duration: d, ...sine }, 0);
    };
    house('h1', 384, 370, 8, 12, 1.7);
    house('h2', 324, 435, 5, 10, 2.2);
    house('h3', 403, 510, 10, 12, 1.4);
  },
  // La torre de dados vibra y el dado azul caído se balancea
  p198: (svg, tl) => {
    const tower = origin(g(svg, 'tower'), 226, 458);
    if (tower) tl.fromTo(tower, { rotation: -2.4 }, { rotation: 2.4, duration: 1.9, ...sine }, 0);
    const blue = origin(g(svg, 'blue'), 85, 537);
    if (blue) tl.fromTo(blue, { rotation: -5 }, { rotation: 5, duration: 1.4, ...sine }, 0);
  },
};

/** Juega la línea de tiempo solo mientras el elemento está a la vista. */
function whileVisible(el: Element, tl: gsap.core.Animation) {
  tl.pause();
  ScrollTrigger.create({
    trigger: el, start: 'top 105%', end: 'bottom -5%',
    onToggle: (self) => (self.isActive ? tl.resume() : tl.pause()),
  });
}

async function upgrade(poster: HTMLElement) {
  const art = poster.dataset.art ?? '';
  const build = LIFE[art];
  if (!build) return;
  try {
    const res = await fetch(`${BASE}/art/${art}.svg?v=1`);
    if (!res.ok) return;
    const holder = document.createElement('div');
    holder.className = 'poster__live';
    holder.setAttribute('aria-hidden', 'true');
    holder.innerHTML = await res.text();
    const svg = holder.querySelector('svg');
    if (!svg) return;
    svg.setAttribute('focusable', 'false');
    const img = $('.poster__art', poster);
    poster.insertBefore(holder, img);
    if (img) img.style.visibility = 'hidden';
    const tl = gsap.timeline();
    build(svg as SVGSVGElement, tl);
    whileVisible(poster, tl);
  } catch { /* sin red o sin SVG: queda la imagen */ }
}

/** Movimiento suave para las imágenes que no tienen piezas propias. */
function breathe(el: Element, i: number) {
  const d = 5 + (i % 4);
  const tl = gsap.timeline();
  tl.fromTo(el, { scale: 1.015, x: i % 2 ? -5 : 5, y: i % 3 ? 4 : -4 }, { scale: 1.055, x: i % 2 ? 5 : -5, y: i % 3 ? -5 : 5, duration: d, ...sine });
  whileVisible(el.closest('[data-poster], .stack__card, .assist__art, .course__grid') ?? el, tl);
}

export function initPosterLife() {
  const saveData = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;
  const posters = $$<HTMLElement>('[data-poster][data-art]');

  // Imágenes sin piezas propias
  const plain = posters.filter((p) => !LIFE[p.dataset.art ?? '']).map((p) => $('.poster__art', p)).filter(Boolean) as Element[];
  [...plain, ...$$('.stack__art'), ...$$('.assist__img'), ...$$('.course__art')].forEach((el, i) => breathe(el, i));

  // Pósters con piezas móviles: se cargan al acercarse (no con ahorro de datos)
  if (saveData) return;
  const io = new IntersectionObserver((entries) => {
    for (const e of entries) {
      if (!e.isIntersecting) continue;
      io.unobserve(e.target);
      upgrade(e.target as HTMLElement);
    }
  }, { rootMargin: '500px 400px' });
  posters.filter((p) => LIFE[p.dataset.art ?? '']).forEach((p) => io.observe(p));
}
