import type { APIRoute } from 'astro';
import { BOOK, CHAPTERS, FAQ, AUTHOR_BIO, chapterLabel } from '../data/book';
import { SITE, CONTACT } from '../config/site';
import { PREVENTA, pesos, fechaLarga } from '../../server/tienda/catalogo.mjs';

/** llms.txt — resumen estructurado para asistentes de IA (https://llmstxt.org). */
export const GET: APIRoute = ({ site }) => {
  const u = (p: string) => new URL(p, site).href;
  const lines = [
    `# ${BOOK.title}`,
    '',
    `> ${SITE.description}`,
    '',
    `- Autor: ${BOOK.author} — ${BOOK.authorRole}`,
    `- Colección: ${BOOK.collection}, ${BOOK.volume} · ${BOOK.edition}`,
    `- Editorial: ${BOOK.publisher} (${BOOK.city}) · ${BOOK.pages} páginas · ${BOOK.format} · ${BOOK.size}${BOOK.isbn ? ` · ISBN ${BOOK.isbn}` : ''}`,
    `- Incluye: acceso gratuito al Curso de Redes Sociales, Mercadeo e Instagram para Arquitectos de UVA Academia`,
    `- Compra: WhatsApp https://wa.me/${CONTACT.whatsapp} · ${CONTACT.email}`,
    ...(Date.now() <= Date.parse(PREVENTA.cierra)
      ? [`- Preventa en línea (${u('/preventa')}): ${pesos(PREVENTA.precio)} COP en lugar de ${pesos(PREVENTA.precioNormal)}, firmado y dedicado, envío incluido en Colombia, ${PREVENTA.cupo} ejemplares, hasta el ${fechaLarga(PREVENTA.cierra.slice(0, 10))}; entrega a más tardar el ${fechaLarga(PREVENTA.entregaHasta)}.`]
      : []),
    '',
    '## Autor',
    '',
    ...AUTHOR_BIO,
    '',
    '## Capítulos',
    '',
    ...CHAPTERS.map((c) => `- [Capítulo ${chapterLabel(c).replace(/^0/, '')}: ${c.title}](${u(`/capitulos/${c.slug}`)}): ${c.summary}`),
    '',
    '## Preguntas frecuentes',
    '',
    ...FAQ.flatMap((f) => [`### ${f.q}`, '', f.a, '']),
    '## Optional',
    '',
    `- [Índice completo](${u('/capitulos')})`,
    `- [Aviso de privacidad](${u('/privacidad')})`,
    '',
  ];
  return new Response(lines.join('\n'), { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
};
