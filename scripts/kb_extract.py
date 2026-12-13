"""Extrae y fragmenta el texto del libro para la base de conocimiento del asistente.

Uso:  python scripts/kb_extract.py   (lo llama «npm run kb:build»)
Entrada: recursos_iniciales/Vendiendo_arquitectura_de_0_a_100_ILUSTRADO_imprenta.pdf (2.ª edición; no se publica)
Salida:  .kb/chunks.json (no se publica; contiene texto del libro)

Cada fragmento lleva el id del capítulo (orden de aparición: 7A y 7B tienen el suyo) y la página,
para que el asistente pueda citar la fuente. kb-build.mjs traduce ese id a la etiqueta impresa.
"""
import json
import re
import sys
from collections import Counter
from pathlib import Path

try:
    import pymupdf as fitz  # PyMuPDF >= 1.24
except ImportError:  # pragma: no cover
    import fitz

ROOT = Path(__file__).resolve().parent.parent
PDF = ROOT / "recursos_iniciales" / "Vendiendo_arquitectura_de_0_a_100_ILUSTRADO_imprenta.pdf"
OUT = ROOT / ".kb" / "chunks.json"

# (id de capítulo, página inicial). id 0 = preliminares. Orden de aparición en el libro:
# 1…7 → caps. 1…7 · 8 → 7A · 9 → 7B · 10…21 → caps. 8…19  (debe coincidir con CHAPTERS de src/data/book.ts)
CHAPTER_STARTS = [
    (0, 11), (1, 23), (2, 27), (3, 31), (4, 41), (5, 45), (6, 51), (7, 61), (8, 71), (9, 85), (10, 97),
    (11, 137), (12, 157), (13, 161), (14, 167), (15, 177), (16, 181), (17, 191), (18, 199), (19, 209),
    (20, 221), (21, 263),
]
FIRST_PAGE, LAST_PAGE = 11, 271   # antes: portada, créditos, QR y índice · después: contraportada
TARGET = 1100   # caracteres por fragmento (~280 tokens)
OVERLAP = 180   # solape para no partir ideas


def chapter_for(page: int) -> int:
    current = 0
    for n, start in CHAPTER_STARTS:
        if page >= start:
            current = n
    return current


def spaced_caps(line: str) -> bool:
    """Rótulos con las letras espaciadas: «C A P Í T U L O», «N U E V O  E N  E S TA  E D I C I Ó N»."""
    toks = line.split()
    return len(toks) >= 6 and sum(len(t) == 1 or t == "TA" for t in toks) / len(toks) >= 0.85 and line.upper() == line
SOURCE_TAG = re.compile(r"^\s*Guía del diplomado, lámina \d+\s*$")


def page_is_art(raw: str) -> bool:
    """Pósters de apertura (con el crédito de YouTube) y páginas con el QR del asistente: no aportan contenido."""
    return "YouTube, min" in raw or "¿Te quedó alguna duda?" in raw


def running_titles(doc) -> set[str]:
    """Encabezados corridos: la línea que precede al folio y se repite en muchas páginas."""
    seen = Counter()
    for i in range(FIRST_PAGE - 1, min(LAST_PAGE, doc.page_count)):
        lines = [l.strip() for l in doc[i].get_text("text").splitlines() if l.strip()]
        if len(lines) >= 2 and re.fullmatch(r"\d{1,3}", lines[-1]):
            seen[lines[-2]] += 1
    return {t for t, c in seen.items() if c >= 3 and len(t) < 90}


def clean_page(text: str, headers: set[str]) -> str:
    lines = []
    for line in text.splitlines():
        if line.strip() in headers or re.fullmatch(r"\s*\d{1,3}\s*", line) or spaced_caps(line) or SOURCE_TAG.match(line):
            continue  # encabezado corrido, folio, rótulos espaciados y fuentes de las láminas
        lines.append(line.rstrip())
    text = "\n".join(lines)
    text = re.sub("[‐­-]\n(?=[a-záéíóúñü])", "", text)   # palabras partidas por guion
    text = re.sub(r"(?<![.:;!?»”\"])\n(?!\n|[▪•\-–] )", " ", text)    # une líneas de un mismo párrafo
    text = re.sub(r"[ \t]{2,}", " ", text)
    text = re.sub(r"\n{3,}", "\n\n", text)
    return text.strip()


def split_chunks(paragraphs):
    """Agrupa párrafos (página, texto) en fragmentos de ~TARGET caracteres con solape."""
    chunks, buf, page = [], "", None
    for pg, para in paragraphs:
        if page is None:
            page = pg
        if len(buf) + len(para) + 1 > TARGET and buf:
            chunks.append((page, buf.strip()))
            tail = buf[-OVERLAP:]
            cut = max(tail.find(". "), 0)
            buf, page = tail[cut + 2 if cut else 0:] + " ", pg
        while len(para) > TARGET * 1.6:  # párrafo larguísimo: corta por oraciones
            cut = para.rfind(". ", 0, TARGET) + 1 or TARGET
            buf += para[:cut] + " "
            chunks.append((page, buf.strip()))
            buf, para, page = "", para[cut:].strip(), pg
        buf += para + "\n"
    if buf.strip():
        chunks.append((page, buf.strip()))
    return chunks


def main() -> int:
    if not PDF.exists():
        print(f"No se encuentra el PDF del libro: {PDF}", file=sys.stderr)
        return 1
    doc = fitz.open(PDF)
    headers = running_titles(doc)
    by_chapter: dict[int, list[tuple[int, str]]] = {}
    skipped = 0
    for page_no in range(FIRST_PAGE, min(LAST_PAGE, doc.page_count) + 1):
        raw = doc[page_no - 1].get_text("text")
        if page_is_art(raw):
            skipped += 1
            continue
        text = clean_page(raw, headers)
        if len(text) < 40:
            continue
        for para in re.split(r"\n\s*\n|\n(?=[▪•] )", text):
            para = re.sub(r"\s+", " ", para).strip()
            if len(para) >= 25:
                by_chapter.setdefault(chapter_for(page_no), []).append((page_no, para))

    out = []
    for ch in sorted(by_chapter):
        for page, text in split_chunks(by_chapter[ch]):
            out.append({"id": len(out), "ch": ch, "page": page, "text": text})

    OUT.parent.mkdir(exist_ok=True)
    OUT.write_text(json.dumps(out, ensure_ascii=False), encoding="utf-8")
    chars = sum(len(c["text"]) for c in out)
    print(f"kb_extract: {len(out)} fragmentos · {chars:,} caracteres · {len(by_chapter)} secciones · {skipped} páginas de arte omitidas · {len(headers)} encabezados corridos")
    return 0


if __name__ == "__main__":
    sys.exit(main())
