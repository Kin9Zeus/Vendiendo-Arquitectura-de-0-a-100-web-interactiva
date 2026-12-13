/**
 * Inicio: la portada del libro cobra vida y cada sección cuenta su parte de la historia.
 */
import { gsap, ScrollTrigger, SplitText, finePointer, $, $$, pad3, group, groups, fitPinned } from './core';

/* ------------------------------------------------------------------ */
/** La portada: título que sube, el autor que aparece, el globo que salta y la etiqueta que cuelga del dedo. */
function initHero() {
  const hero = $('[data-hero]');
  if (!hero) return;
  const pend = $<SVGGElement>('[data-pend]', hero);
  const tag = $('.cover-tag', hero);
  const photo = $('[data-photo]', hero);
  const bubble = $('[data-bubble]', hero);

  // La etiqueta gira alrededor del dedo del autor (coordenadas del libro: 222, 388)
  if (pend) gsap.set(pend, { svgOrigin: '222 388' });
  if (tag) gsap.set(tag, { transformOrigin: '85.4% 6%' });

  const tl = gsap.timeline({ defaults: { ease: 'expo.out' } });
  tl.from($$('.hero__w > span', hero), { yPercent: 108, duration: 1.25, stagger: 0.1 }, 0)
    .from($$('.hero__meta > *', hero), { opacity: 0, y: -16, duration: 0.8, stagger: 0.1 }, 0.1)
    .from(photo, { yPercent: 16, scale: 0.93, opacity: 0, duration: 1.4, ease: 'power3.out' }, 0.18)
    .from($$('.hero__copy > *', hero), { opacity: 0, y: 26, stagger: 0.1, duration: 0.9 }, 0.7)
    .from('.hero__band', { yPercent: 100, duration: 0.9, ease: 'power3.out' }, 0.25);
  if (bubble) tl.from(bubble, { scale: 0, rotate: -10, duration: 0.9, ease: 'back.out(2.4)' }, 0.95);
  if (pend) {
    tl.from(pend, { rotation: -38, duration: 2.1, ease: 'elastic.out(1, 0.28)' }, 0.8);
    tl.add(() => {
      gsap.fromTo(pend, { rotation: -2.4 }, { rotation: 2.4, duration: 2.6, ease: 'sine.inOut', yoyo: true, repeat: -1 });
    }, '>-0.6');
  }

  // Profundidad: el autor y el globo siguen al puntero; la etiqueta se mece con él
  if (finePointer) {
    const px = photo ? gsap.quickTo(photo, 'x', { duration: 1, ease: 'power3' }) : null;
    const py = photo ? gsap.quickTo(photo, 'y', { duration: 1, ease: 'power3' }) : null;
    const bx = bubble ? gsap.quickTo(bubble, 'x', { duration: 0.9, ease: 'power3' }) : null;
    const tr = tag ? gsap.quickTo(tag, 'rotation', { duration: 1.4, ease: 'elastic.out(1, 0.5)' }) : null;
    hero.addEventListener('pointermove', (e) => {
      const r = hero.getBoundingClientRect();
      const dx = (e.clientX - r.left) / r.width - 0.5;
      const dy = (e.clientY - r.top) / r.height - 0.5;
      px?.(dx * -16); py?.(dy * -10); bx?.(dx * 22); tr?.(dx * 6);
    });
    hero.addEventListener('pointerleave', () => { px?.(0); py?.(0); bx?.(0); tr?.(0); });
  }

  // Al bajar, el autor se queda un poco atrás y el título se abre
  const scrub = { trigger: hero, start: 'top top', end: 'bottom top', scrub: 0.6 };
  gsap.to('.hero__scene', { yPercent: -6, ease: 'none', scrollTrigger: scrub });
  gsap.to('.hero__title', { yPercent: -10, ease: 'none', scrollTrigger: scrub });
}

/* ------------------------------------------------------------------ */
/** 0 → 100: los edificios de la portada interior crecen uno tras otro con el scroll. */
function initSkyline() {
  const sec = $('[data-skyline]');
  const svg = sec && $<SVGSVGElement>('.skyline__svg', sec);
  if (!sec || !svg) return;
  const art = $('.skyline__art', sec) ?? sec;
  const count = $('[data-sky-count]', sec);
  const bs = groups(svg, 'b', 11);
  const xs = groups(svg, 'x', 11);
  const base = group(svg, 'base');
  bs.forEach((g) => gsap.set(g, { svgOrigin: `${g.dataset.ox} ${g.dataset.oy}`, scaleY: 0.0001 }));
  gsap.set(xs, { opacity: 0, scale: 0.2, transformOrigin: '50% 100%' });
  if (base) gsap.set(base, { opacity: 0 });
  if (count) count.textContent = '000';

  // Ojo: con un objeto de condiciones, la función solo corre si alguna coincide; por eso hay también «mobile»
  gsap.matchMedia().add({ desktop: '(min-width: 1024px)', mobile: '(max-width: 1023.98px)' }, (ctx) => {
    const desktop = Boolean(ctx.conditions?.desktop);
    const tl = gsap.timeline({
      scrollTrigger: {
        // En móvil el dibujo va debajo del texto: se anima mientras él mismo está a la vista
        trigger: desktop ? sec : art, start: desktop ? 'top top' : 'top 88%', end: desktop ? '+=170%' : 'bottom 45%',
        pin: desktop ? '.skyline__pin' : false, scrub: 0.8, anticipatePin: 1,
        onUpdate: (self) => { if (count) count.textContent = pad3(self.progress * 100); },
      },
    });
    if (base) tl.to(base, { opacity: 1, duration: 0.15 }, 0);
    tl.to(bs, { scaleY: 1, stagger: 0.1, duration: 0.5, ease: 'power2.out' }, 0.08)
      .to(xs, { opacity: 1, scale: 1, stagger: 0.07, duration: 0.3, ease: 'back.out(2)' }, 0.3);
  });
}

/** Galería de pósters: en escritorio se fija y avanza en horizontal; en móvil es un carrusel táctil. */
function initPosters() {
  const sec = $('[data-posters]');
  const track = sec && $('[data-track]', sec);
  const scroller = sec && $('[data-scroller]', sec);
  if (!sec || !track || !scroller) return;
  /** El ancho del póster sale de la altura libre: la cabecera, los pósters y sus pies caben siempre en la pantalla. */
  const fitCards = () => {
    const pin = $('.frases__pin', sec)!;
    const head = $('.frases__head', sec)!;
    const cs = getComputedStyle(pin);
    const spare = 112; // pie del póster + relleno de la pista + escalón de los pares
    const avail = innerHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom) - head.offsetHeight - (parseFloat(cs.rowGap) || 0) - spare;
    sec.style.setProperty('--poster-w', `${Math.max(150, Math.min(innerWidth * 0.26, 430, avail / 1.376))}px`);
  };
  // Carrusel táctil (móvil y tablet vertical): cada póster crece y se enciende al llegar al centro
  gsap.matchMedia().add('(max-width: 899.98px)', () => {
    $$('.frases__item', track).forEach((item) => {
      gsap.fromTo(item, { scale: 0.88, opacity: 0.45 }, {
        scale: 1, opacity: 1, ease: 'none',
        scrollTrigger: { trigger: item, scroller, horizontal: true, start: 'left 96%', end: 'left 52%', scrub: true },
      });
    });
  });
  gsap.matchMedia().add('(min-width: 900px)', () => {
    sec.classList.add('is-pinned');
    fitCards();
    addEventListener('resize', fitCards);
    const pad = () => parseFloat(getComputedStyle(scroller).paddingLeft) || 0;
    const dist = () => Math.max(0, track.scrollWidth - (innerWidth - pad() * 2));
    const tween = gsap.to(track, {
      x: () => -dist(), ease: 'none',
      scrollTrigger: { trigger: sec, start: 'top top', end: () => `+=${dist()}`, pin: true, scrub: 0.7, anticipatePin: 1, invalidateOnRefresh: true },
    });
    $$('.frases__item', track).forEach((item, i) => {
      gsap.fromTo(item, { y: i % 2 ? 26 : -18, rotate: i % 2 ? 1.6 : -1.6 }, {
        y: i % 2 ? -26 : 18, rotate: i % 2 ? -1.6 : 1.6, ease: 'none',
        scrollTrigger: { trigger: item, containerAnimation: tween, start: 'left right', end: 'right left', scrub: true },
      });
    });
    return () => {
      sec.classList.remove('is-pinned');
      sec.style.removeProperty('--poster-w');
      window.removeEventListener('resize', fitCards);
    };
  });
}

/** «Lo que encontrarás»: cada página se hunde un poco cuando llega la siguiente. */
function initStack() {
  const cards = $$('[data-card]');
  cards.forEach((card, i) => {
    const next = cards[i + 1];
    if (!next) return;
    // Las páginas solo se apilan (sticky) desde 800 px; en móvil fluyen y no hay nada que hundir
    gsap.matchMedia().add('(min-width: 800px)', () => {
      gsap.to(card, { scale: 0.94, ease: 'none', scrollTrigger: { trigger: next, start: 'top 82%', end: 'top 22%', scrub: true } });
    });
    const art = $('.stack__art', card);
    if (art) gsap.from(art, { yPercent: 12, rotate: i % 2 ? -9 : 9, scrollTrigger: { trigger: card, start: 'top 85%', end: 'top 35%', scrub: 0.6 } });
  });
}

/** La escalera de 0 a 100: los escalones suben, la figura trepa y el nivel activo se enciende. */
function initStairs() {
  const sec = $('[data-stairs]');
  const svg = sec && $<SVGSVGElement>('.stairs__svg', sec);
  if (!sec || !svg) return;
  const steps = groups(svg, 's', 10);
  const climber = group(svg, 'climber');
  const top = group(svg, 'top');
  const shadow = group(svg, 'shadow');
  const levels = $$('[data-level]', sec);
  const count = $('[data-stairs-count]', sec);
  gsap.set(steps, { transformOrigin: '50% 100%', scaleY: 0.0001 });
  if (shadow) gsap.set(shadow, { transformOrigin: '0% 50%', scaleX: 0 });
  if (top) gsap.set(top, { opacity: 0, scale: 0.3, transformOrigin: '50% 100%' });
  const setLevel = (p: number) => {
    const idx = Math.min(levels.length - 1, Math.floor(p * levels.length));
    levels.forEach((l, i) => l.classList.toggle('is-on', i === idx));
    if (count) count.textContent = pad3(p * 100);
  };
  setLevel(0);

  gsap.matchMedia().add({ desktop: '(min-width: 1024px)', mobile: '(max-width: 1023.98px)' }, (ctx) => {
    const desktop = Boolean(ctx.conditions?.desktop);
    const tl = gsap.timeline({
      scrollTrigger: {
        // En móvil el dibujo queda pegado arriba (sticky) mientras la lista de niveles pasa por debajo
        trigger: sec, start: desktop ? 'top top' : 'top 25%', end: desktop ? '+=190%' : 'bottom 90%',
        pin: desktop ? '.stairs__pin' : false, scrub: 0.8, anticipatePin: 1,
        onUpdate: (self) => setLevel(self.progress),
      },
    });
    tl.to(steps, { scaleY: 1, stagger: 0.07, duration: 0.35, ease: 'power2.out' }, 0);
    if (climber) tl.to(climber, { x: 140, y: -34, ease: 'none', duration: 0.8 }, 0.12);
    if (shadow) tl.to(shadow, { scaleX: 1, duration: 0.3, ease: 'power2.out' }, 0.7);
    if (top) tl.to(top, { opacity: 1, scale: 1, duration: 0.2, ease: 'back.out(2)' }, 0.8);
  });
}

/** La balanza del epígrafe se mece despacio; el epígrafe se enciende línea a línea. */
function initBalance() {
  const sec = $('[data-balance]');
  const svg = sec && $<SVGSVGElement>('.balance__svg', sec);
  if (!sec || !svg) return;
  const beam = group(svg, 'beam');
  const person = group(svg, 'person');
  const parts = [beam, person].filter(Boolean) as SVGGElement[];
  gsap.set(parts, { svgOrigin: '227 466' });
  gsap.fromTo(parts, { rotation: -3.6 }, {
    rotation: 3.6, duration: 3.4, ease: 'sine.inOut', yoyo: true, repeat: -1,
    scrollTrigger: { trigger: sec, start: 'top bottom', end: 'bottom top', toggleActions: 'play pause resume pause' },
  });
  const q = $('.balance__q p', sec);
  if (q) {
    SplitText.create(q, {
      type: 'words', autoSplit: true,
      onSplit: (self) => gsap.from(self.words, { opacity: 0.1, yPercent: 40, stagger: 0.12, duration: 0.8, ease: 'expo.out', scrollTrigger: { trigger: q, start: 'top 85%' } }),
    });
  }
}

/** El asistente: una pregunta y una respuesta que se escribe sola (decorativo). */
function initAssist() {
  const q = $('[data-mock-q]');
  const a = $('[data-mock-a]');
  if (!q || !a) return;
  const full = a.textContent ?? '';
  a.textContent = '';
  gsap.set(q, { opacity: 0, y: 16 });
  gsap.set(a, { opacity: 0, y: 16 });
  const o = { n: 0 };
  ScrollTrigger.create({
    trigger: q, start: 'top 85%', once: true,
    onEnter: () => {
      gsap.timeline()
        .to(q, { opacity: 1, y: 0, duration: 0.7, ease: 'expo.out' })
        .to(a, { opacity: 1, y: 0, duration: 0.5, ease: 'expo.out' }, '+=0.2')
        .to(o, { n: full.length, duration: Math.min(4, full.length * 0.03), ease: 'none', onUpdate: () => { a.textContent = full.slice(0, Math.round(o.n)); } });
    },
  });
}

/** Autor y curso: entrada con rebote y un movimiento leve al desplazarse. */
function initPeople() {
  const photo = $('.author__photo img');
  const tag = $('.author__tag');
  if (photo) gsap.from(photo, { yPercent: 10, rotate: -7, opacity: 0, duration: 1.3, ease: 'expo.out', scrollTrigger: { trigger: photo, start: 'top 85%' } });
  if (tag) gsap.from(tag, { scale: 0, rotate: -20, duration: 0.9, ease: 'back.out(2.4)', scrollTrigger: { trigger: photo ?? tag, start: 'top 70%' } });
  const team = $('.author__team');
  if (team) gsap.from(team, { yPercent: 12, opacity: 0, scrollTrigger: { trigger: team, start: 'top 98%', end: 'top 60%', scrub: 0.6 } });
  const course = $('.course__art');
  if (course) gsap.fromTo(course, { yPercent: 6, rotate: 3 }, { yPercent: -6, rotate: -3, ease: 'none', scrollTrigger: { trigger: course, start: 'top bottom', end: 'bottom top', scrub: 0.6 } });
  const house = $('.assist__img');
  if (house) gsap.fromTo(house, { yPercent: 6 }, { yPercent: -6, ease: 'none', scrollTrigger: { trigger: house, start: 'top bottom', end: 'bottom top', scrub: 0.6 } });
}

/** El libro 3D gira con el scroll y se inclina con el puntero. */
function initBook() {
  const body = $('[data-book-body]');
  if (!body) return;
  gsap.set(body, { rotationY: -34, rotationX: 4 });
  gsap.to(body, { rotationY: 34, ease: 'none', scrollTrigger: { trigger: '.buy', start: 'top bottom', end: 'bottom top', scrub: 0.8 } });
  if (finePointer) {
    const wrap = body.parentElement!;
    const rx = gsap.quickTo(wrap, 'rotationX', { duration: 0.7, ease: 'power3' });
    const ry = gsap.quickTo(wrap, 'rotationY', { duration: 0.7, ease: 'power3' });
    wrap.addEventListener('pointermove', (e) => {
      const r = wrap.getBoundingClientRect();
      ry(((e.clientX - r.left) / r.width - 0.5) * 18);
      rx(((e.clientY - r.top) / r.height - 0.5) * -14);
    });
    wrap.addEventListener('pointerleave', () => { rx(0); ry(0); });
  }
}

export function initHome() {
  fitPinned();
  document.fonts?.ready.then(() => { fitPinned(); ScrollTrigger.refresh(); });
  initHero();
  initSkyline();
  initPosters();
  initStack();
  initStairs();
  initBalance();
  initAssist();
  initPeople();
  initBook();
}
