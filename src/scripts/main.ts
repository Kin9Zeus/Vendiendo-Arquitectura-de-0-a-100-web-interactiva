/**
 * Arranque del sitio: scroll suave, precarga, regla de página, menú, cursor,
 * resaltador, revelados, páginas de capítulo, índice y asistente.
 * Lo específico de la portada y las secciones del inicio vive en ./home (carga diferida).
 */
import { gsap, ScrollTrigger, SplitText, root, motion, finePointer, $, $$, pad3, fmt, state, initLenis, enlacesPreventa } from './core';

/* ------------------------------------------------------------------ */
function initPreloader(): Promise<void> {
  const el = $('.preloader');
  if (!el || !root.classList.contains('is-loading')) {
    root.classList.remove('is-loading');
    return Promise.resolve();
  }
  return new Promise((resolve) => {
    const done = () => {
      root.classList.remove('is-loading');
      state.lenis?.start();
      resolve();
    };
    const safety = window.setTimeout(done, 4000);
    state.lenis?.stop();
    const num = $('[data-pre-num]', el)!;
    const counter = { v: 0 };
    gsap.timeline({ onComplete: () => { clearTimeout(safety); done(); } })
      .to(counter, {
        v: 100, duration: 1.1, ease: 'power2.inOut',
        onUpdate: () => { num.textContent = pad3(counter.v); el.style.setProperty('--pre', String(counter.v / 100)); },
      })
      .to(el, { clipPath: 'inset(0 0 100% 0)', duration: 0.85, ease: 'expo.inOut' }, '+=0.1');
  });
}

/* ------------------------------------------------------------------ */
/** Regla de página: 0 arriba → 100 abajo, con el marcador rojo del libro. */
function initRuler() {
  const ruler = $('[data-ruler]');
  const track = $('[data-ruler-track]');
  const value = $('[data-ruler-value]');
  const marker = $('[data-ruler-marker]');
  const bar = $('.progress-top');
  const lost = $('.lost')?.dataset.code;
  if (track) {
    for (let i = 0; i <= 40; i++) {
      const t = document.createElement('span');
      t.className = `ruler__tick${i % 4 === 0 ? ' ruler__tick--major' : i % 2 === 0 ? '' : ' ruler__tick--minor'}`;
      t.style.top = `${(i / 40) * 100}%`;
      track.insertBefore(t, marker);
    }
  }
  if (lost && value) value.textContent = lost;
  ScrollTrigger.create({
    start: 0,
    end: 'max',
    onUpdate: (self) => {
      const p = self.progress;
      bar?.style.setProperty('--progress', String(p));
      if (marker) marker.style.top = `${p * 100}%`;
      if (value) value.textContent = lost ?? pad3(p * 100);
    },
  });
  void ruler;
}

/* ------------------------------------------------------------------ */
function initNav() {
  const nav = $('[data-nav]');
  if (!nav) return;
  let lastY = 0;
  const onScroll = (y: number) => {
    const menuOpen = $('[data-menu]')?.classList.contains('is-open');
    nav.classList.toggle('is-hidden', !menuOpen && y > 360 && y > lastY + 2);
    if (y < lastY - 2) nav.classList.remove('is-hidden');
    lastY = y;
  };
  if (state.lenis) state.lenis.on('scroll', ({ scroll }: { scroll: number }) => onScroll(scroll));
  else addEventListener('scroll', () => onScroll(scrollY), { passive: true });
  onScroll(scrollY);

  const toggle = $<HTMLButtonElement>('[data-menu-toggle]');
  const menu = $('[data-menu]');
  if (!toggle || !menu) return;
  const label = toggle.querySelector('.sr-only');
  const setOpen = (open: boolean) => {
    toggle.setAttribute('aria-expanded', String(open));
    menu.classList.toggle('is-open', open);
    if (label) label.textContent = open ? 'Cerrar menú' : 'Abrir menú';
    if (open) {
      state.lenis?.stop();
      document.body.style.overflow = 'hidden';
      nav.classList.remove('is-hidden');
      $<HTMLAnchorElement>('a', menu)?.focus({ preventScroll: true });
      if (motion) gsap.fromTo($$('li', menu), { y: 40, opacity: 0 }, { y: 0, opacity: 1, stagger: 0.06, duration: 0.7, ease: 'expo.out', delay: 0.2 });
    } else {
      state.lenis?.start();
      document.body.style.overflow = '';
    }
  };
  toggle.addEventListener('click', () => setOpen(toggle.getAttribute('aria-expanded') !== 'true'));
  $$('a', menu).forEach((a) => a.addEventListener('click', () => setOpen(false)));
  addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && menu.classList.contains('is-open')) { setOpen(false); toggle.focus(); }
  });
}

/** Se crea al final: debe calcularse después de los pines (orden de refresco). */
function initActiveLinks() {
  $$<HTMLAnchorElement>('[data-navlink]').forEach((a) => {
    const id = a.hash.slice(1);
    const sec = id && document.getElementById(id);
    if (!sec) return;
    ScrollTrigger.create({
      trigger: sec, start: 'top 45%', end: 'bottom 45%',
      onToggle: (self) => {
        a.classList.toggle('is-active', self.isActive);
        if (self.isActive) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current');
      },
    });
  });
}

/* ------------------------------------------------------------------ */
/** Cursor de plano: cruz fina + círculo + coordenadas (solo punteros finos). */
function initCursor() {
  const c = $('.cursor');
  if (!c || !finePointer || !motion) return;
  const h = $('.cursor__h', c)!, v = $('.cursor__v', c)!, ring = $('.cursor__ring', c)!, xy = $('.cursor__xy', c)!;
  const hy = gsap.quickTo(h, 'y', { duration: 0.2, ease: 'power3' });
  const vx = gsap.quickTo(v, 'x', { duration: 0.2, ease: 'power3' });
  const rx = gsap.quickTo(ring, 'x', { duration: 0.4, ease: 'power3' });
  const ry = gsap.quickTo(ring, 'y', { duration: 0.4, ease: 'power3' });
  const tx = gsap.quickTo(xy, 'x', { duration: 0.3, ease: 'power3' });
  const ty = gsap.quickTo(xy, 'y', { duration: 0.3, ease: 'power3' });
  addEventListener('pointermove', (e) => {
    hy(e.clientY); vx(e.clientX); rx(e.clientX); ry(e.clientY); tx(e.clientX); ty(e.clientY);
    xy.textContent = `X ${String(Math.round(e.clientX)).padStart(4, '0')} · Y ${String(Math.round(e.clientY)).padStart(4, '0')}`;
  }, { passive: true });
  const hoverSel = 'a, button, summary, [data-poster], [data-toc-row]';
  document.addEventListener('pointerover', (e) => { if ((e.target as Element).closest?.(hoverSel)) c.classList.add('is-link'); });
  document.addEventListener('pointerout', (e) => { if ((e.target as Element).closest?.(hoverSel)) c.classList.remove('is-link'); });
  document.addEventListener('pointerleave', () => gsap.to(c, { opacity: 0, duration: 0.3 }));
  document.addEventListener('pointerenter', () => gsap.to(c, { opacity: 1, duration: 0.3 }));
}

/* ------------------------------------------------------------------ */
/** Resaltador: cada línea de un titular «.mk» se pinta de izquierda a derecha, en escalera. */
function initMarkers() {
  $$('.mk[data-mk]').forEach((mk) => {
    const lines = $$('.mk__l', mk);
    if (!lines.length) return;
    const inner = lines.map((l) => l.firstElementChild as HTMLElement).filter(Boolean);
    gsap.set(inner, { yPercent: 40, opacity: 0 });
    ScrollTrigger.create({
      trigger: mk, start: 'top 88%', once: true,
      onEnter: () => {
        const tl = gsap.timeline();
        tl.to(lines, { '--p': '100%', duration: 0.6, stagger: 0.14, ease: 'power3.out' }, 0)
          .to(inner, { yPercent: 0, opacity: 1, duration: 0.7, stagger: 0.14, ease: 'expo.out' }, 0.08);
      },
    });
  });
}

function initReveals() {
  const items = $$('[data-reveal]');
  if (!items.length) return;
  ScrollTrigger.batch(items, {
    start: 'top 90%',
    once: true,
    onEnter: (els) => gsap.to(els, { opacity: 1, x: 0, y: 0, scale: 1, stagger: 0.09, duration: 1, ease: 'expo.out', overwrite: true }),
  });
}

function initCounters() {
  $$('[data-count]').forEach((el) => {
    const end = Number(el.dataset.count);
    const suffix = el.dataset.suffix ?? '';
    const o = { v: 0 };
    el.textContent = `0${suffix}`;
    ScrollTrigger.create({
      trigger: el, start: 'top 90%', once: true,
      onEnter: () => gsap.to(o, { v: end, duration: 1.8, ease: 'power2.out', onUpdate: () => { el.textContent = `${fmt.format(Math.round(o.v))}${suffix}`; } }),
    });
  });
}

function initMarquee() {
  const tracks = $$('.marquee__in');
  if (!tracks.length) return;
  const skew = gsap.quickTo(tracks, 'skewX', { duration: 0.5, ease: 'power3' });
  ScrollTrigger.create({
    trigger: '.marquee', start: 'top bottom', end: 'bottom top',
    onUpdate: (self) => skew(gsap.utils.clamp(-8, 8, self.getVelocity() / -220)),
  });
}

/** Póster: inclinación 3D suave con el puntero (y elevación al pasar). */
function initTilt() {
  if (!finePointer) return;
  $$('[data-poster]').forEach((p) => {
    const rx = gsap.quickTo(p, 'rotationX', { duration: 0.6, ease: 'power3' });
    const ry = gsap.quickTo(p, 'rotationY', { duration: 0.6, ease: 'power3' });
    gsap.set(p, { transformPerspective: 900 });
    p.addEventListener('pointermove', (e) => {
      const r = p.getBoundingClientRect();
      ry(((e.clientX - r.left) / r.width - 0.5) * 12);
      rx(((e.clientY - r.top) / r.height - 0.5) * -12);
    });
    p.addEventListener('pointerleave', () => { rx(0); ry(0); });
  });
}

/* ------------------------------------------------------------------ */
/** Índice: al pasar por una fila aparece el póster del capítulo junto al cursor. */
function initToc() {
  const rows = $$('[data-toc-row]');
  const peek = $('[data-toc-peek]');
  if (!rows.length) return;
  if (peek && finePointer && motion) {
    // Un solo detector sobre el documento: la portada aparece solo mientras el puntero está sobre una fila,
    // y se esconde al salir, al hacer scroll bajo un puntero quieto, al perder el foco o salir de la ventana.
    const img = $<HTMLImageElement>('img', peek)!;
    const px = gsap.quickTo(peek, 'x', { duration: 0.35, ease: 'power3' });
    const py = gsap.quickTo(peek, 'y', { duration: 0.35, ease: 'power3' });
    gsap.set(peek, { xPercent: -50, yPercent: -50, x: 0, y: 0, opacity: 0, scale: 0.8 });
    let current: HTMLElement | null = null;
    let mx = -1, my = -1;
    const hide = () => {
      if (!current) return;
      current = null;
      gsap.to(peek, { opacity: 0, scale: 0.8, duration: 0.2, overwrite: 'auto' });
    };
    const show = (row: HTMLElement) => {
      if (current === row) return;
      current = row;
      img.src = row.dataset.thumb ?? '';
      gsap.to(peek, { opacity: 1, scale: 1, rotation: -4, duration: 0.4, ease: 'back.out(1.7)', overwrite: 'auto' });
    };
    const update = () => {
      if (mx < 0) return;
      const row = (document.elementFromPoint(mx, my) as Element | null)?.closest<HTMLElement>('[data-toc-row][data-thumb]') ?? null;
      if (row) { show(row); px(mx + 120); py(my); } else hide();
    };
    addEventListener('pointermove', (e) => {
      mx = e.clientX; my = e.clientY;
      if (current || (e.target as Element).closest?.('[data-toc]')) update();
    }, { passive: true });
    addEventListener('scroll', update, { passive: true });
    state.lenis?.on('scroll', update);
    document.documentElement.addEventListener('mouseleave', hide);
    addEventListener('blur', hide);
    document.addEventListener('visibilitychange', hide);
  }
  if (motion) {
    gsap.set(rows, { opacity: 0, y: 24 });
    ScrollTrigger.batch(rows, {
      start: 'top 94%', once: true,
      onEnter: (els) => gsap.to(els, { opacity: 1, y: 0, stagger: 0.05, duration: 0.8, ease: 'expo.out' }),
    });
  }
}

/* ------------------------------------------------------------------ */
function initChapterPage() {
  const block = $('[data-ch-block]');
  if (!block || $('[data-hero]')) return;
  const num = $('[data-ch-num]', block);
  const title = $<HTMLElement>('[data-ch-title]', block);
  const poster = $('[data-ch-poster]');
  const tl = gsap.timeline({ defaults: { ease: 'expo.out' } });
  if (num) tl.from(num, { yPercent: 35, opacity: 0, duration: 1.3 }, 0);
  tl.from($$('.ch-block__kicker, .ch-block__by, .ch-block__page', block), { opacity: 0, y: 20, stagger: 0.08, duration: 0.9 }, 0.25);
  if (title) {
    SplitText.create(title, {
      type: 'lines,words', mask: 'lines', autoSplit: true,
      onSplit: (self) => gsap.from(self.words, { yPercent: 110, duration: 1.1, stagger: 0.04, ease: 'expo.out', delay: 0.25 }),
    });
  }
  if (poster) {
    tl.from(poster, { y: 70, rotate: -5, opacity: 0, duration: 1.3 }, 0.15);
  }
  $$('.pager__art').forEach((a) => {
    gsap.from(a, { yPercent: 25, rotate: 8, scrollTrigger: { trigger: a, start: 'top 100%', end: 'bottom 60%', scrub: 0.6 } });
  });
}

/* ------------------------------------------------------------------ */
/** Asistente: carga diferida al abrirlo; con ?desde=qr (QR impreso) se abre solo. */
function initChat(): (() => void) | null {
  if (!$('[data-chat]')) return null;
  let mod: Promise<typeof import('./chat')> | null = null;
  const load = () => (mod ??= import('./chat'));
  $$('[data-chat-open], [data-chat-ask]').forEach((el) => {
    el.addEventListener('click', async () => {
      const { openChat } = await load();
      openChat(el.dataset.chatAsk);
    });
    el.addEventListener('pointerenter', () => { load(); }, { once: true });
  });
  window.addEventListener('chat:toggle', (e) => {
    const open = (e as CustomEvent<boolean>).detail;
    if (open) state.lenis?.stop(); else state.lenis?.start();
  });
  // Llegada desde el QR impreso (?desde=qr): abre el chat con la bienvenida del libro. Se limpia la URL.
  const params = new URLSearchParams(location.search);
  if (params.get('desde') !== 'qr') return null;
  params.delete('desde');
  const q = params.toString();
  history.replaceState(history.state, '', location.pathname + (q ? `?${q}` : '') + location.hash);
  return () => { load().then(({ openChat }) => openChat(undefined, { fromBook: true })); };
}

/* ------------------------------------------------------------------ */
/** Accesos a la preventa: se retiran solos cuando pasa la fecha de cierre. */
function initPresaleLinks() {
  const cierra = Number($('[data-preventa-link]')?.dataset.cierra);
  if (!cierra) return;
  if (Date.now() > cierra) return enlacesPreventa(false);
  // La landing consulta el estado por su cuenta; la vista previa estática no tiene servidor
  if ($('[data-preventa]') || import.meta.env.PUBLIC_PREVIEW === 'true') return;
  // Agotada antes de la fecha: no se sigue anunciando el precio de preventa
  fetch('/api/tienda/estado', { headers: { Accept: 'application/json' }, cache: 'no-store' })
    .then((r) => (r.ok ? r.json() : null))
    .then((e) => { if (e?.motivo === 'agotada' || e?.motivo === 'cerrada') enlacesPreventa(false); })
    .catch(() => {});
}

/* ------------------------------------------------------------------ */
async function boot() {
  initPresaleLinks();
  initLenis();
  initRuler();
  initNav();
  const openFromQr = initChat();

  if (!motion) {
    initActiveLinks();
    openFromQr?.();
    return;
  }

  initCursor();
  await initPreloader();

  if ($('[data-hero]')) {
    const home = await import('./home');
    home.initHome();
  }
  initChapterPage();
  initMarkers();
  initReveals();
  initCounters();
  initMarquee();
  initTilt();
  initToc();
  // Ilustraciones vivas: pósters con piezas móviles y movimiento suave para el resto
  if ($('[data-poster]') || $('.stack__art') || $('.assist__img')) import('./poster-life').then((m) => m.initPosterLife());
  initActiveLinks();

  document.fonts?.ready.then(() => ScrollTrigger.refresh());
  addEventListener('load', () => ScrollTrigger.refresh(), { once: true });
  // Tras la entrada, para que se vea dónde se está antes de abrir el chat
  if (openFromQr) setTimeout(openFromQr, 900);
}

boot();
