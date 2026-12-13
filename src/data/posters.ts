/**
 * Pósters del libro: la ilustración (sin texto) vive en src/assets/art/posters y los datos
 * (cita con su resaltador, crédito y enlace al momento en YouTube) en posters.json.
 * Ambos salen de scripts/book_extract.py a partir del PDF de imprenta.
 */
import data from './posters.json';
import { CHAPTERS, type Chapter } from './book';

export type PosterLine = { t: string; k: string; i: string };
export type Poster = {
  key: string;
  page: number;
  bg: string; // clase bg-* de la paleta
  art: string; // pNNN
  lines: PosterLine[];
  quote: string; // texto plano, para SEO y lectores de pantalla
  video: string | null;
  minute: string | null;
  url: string | null;
};

const PALETTE: Record<string, [number, number, number]> = {
  cream: [255, 247, 204], white: [255, 255, 255], black: [13, 13, 13], red: [255, 41, 18], blue: [31, 31, 223],
  yellow: [255, 230, 0], pink: [255, 185, 171], lime: [198, 241, 52], green: [10, 143, 60], violet: [111, 63, 240],
  sky: [126, 219, 255], gray: [217, 217, 212], 'dgreen': [20, 105, 47],
};

function near(hex: string): string {
  const v = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  let best = 'white', d = Infinity;
  for (const [name, c] of Object.entries(PALETTE)) {
    const e = (c[0] - v[0]) ** 2 + (c[1] - v[1]) ** 2 + (c[2] - v[2]) ** 2;
    if (e < d) { d = e; best = name; }
  }
  return best;
}

/** Color de línea del resaltador → clase k-*. */
const kClass = (hex: string | null) => `k-${near(hex ?? '#ffffff')}`;
/** Fondo del póster → clase bg-* (el verde oscuro del libro es 'green'). */
const bgClass = (hex: string) => {
  const n = near(hex);
  return n === 'dgreen' ? 'bg-green' : `bg-${n === 'black' ? 'ink' : n}`;
};

type Raw = {
  page: number; bg: string; art: string; video: string | null; minute: string | null; url: string | null;
  quote: { t: string; bg: string | null; fg: string; indent: number }[];
};

export const POSTERS: Record<string, Poster> = Object.fromEntries(
  Object.entries(data as Record<string, Raw>).map(([key, p]) => [
    key,
    {
      key,
      page: p.page,
      bg: bgClass(p.bg),
      art: p.art,
      lines: p.quote.map((l) => ({ t: l.t, k: kClass(l.bg), i: `in-${Math.min(4, Math.round(l.indent / 0.35))}` })),
      quote: p.quote.map((l) => l.t).join(' ').replace(/\s+/g, ' ').trim(),
      video: p.video,
      minute: p.minute,
      url: p.url,
    } satisfies Poster,
  ]),
);

/** Póster de cada capítulo. */
export const posterOf = (c: Pick<Chapter, 'key'>): Poster => POSTERS[c.key];

/** Color de acento del número del capítulo, tomado de su página de apertura en el libro. */
const ACCENT: Record<string, 'blue' | 'red' | 'green'> = {
  '1': 'blue', '2': 'red', '3': 'blue', '4': 'green', '5': 'red', '6': 'blue', '7': 'red', '7A': 'blue', '7B': 'green',
  '8': 'red', '9': 'blue', '10': 'red', '11': 'blue', '12': 'green', '13': 'red', '14': 'blue', '15': 'red',
  '16': 'blue', '17': 'green', '18': 'red', '19': 'blue',
};
export const accentOf = (c: Pick<Chapter, 'key'>) => ACCENT[c.key] ?? 'red';

export const chapterByKey = (key: string) => CHAPTERS.find((c) => c.key === key);
