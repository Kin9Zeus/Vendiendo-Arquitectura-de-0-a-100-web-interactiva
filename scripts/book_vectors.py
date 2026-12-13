"""Piezas vectoriales animables del libro (a partir del PDF de imprenta, solo local).

Uso:  python scripts/book_vectors.py

Salida (src/assets/art/):
  skyline.svg   p.3  — 11 edificios que crecen de 0 a 100 (grupos b1…b11, extras x1…x11, base)
  stairs.svg    p.2  — la escalera con dos figuras (grupos s1…s10, shadow, climber, top)
  balance.svg   p.5  — la balanza entre dos casas (grupos base, beam, person)
  cover-tag.svg p.1  — la etiqueta «de 0 a 100» colgando del dedo (grupos tag, string, worker)
  cover-bubble.svg p.1 — globo «Este fue mi secreto.» (sin texto)
  uva-logo.svg  p.1  — logo UVA (trazos en currentColor)
Sin texto (va en HTML) y sin atributos `style` (CSP).
"""
import warnings
warnings.filterwarnings("ignore")
import sys
from pathlib import Path

import pymupdf

sys.path.insert(0, str(Path(__file__).resolve().parent))
import pdf_vector as pv  # noqa: E402

ROOT = Path(__file__).resolve().parent.parent
PDF = ROOT / "recursos_iniciales" / "Vendiendo_arquitectura_de_0_a_100_ILUSTRADO_imprenta.pdf"
OUT = ROOT / "src" / "assets" / "art"


def inside(r, box):
    return box.contains(r)


def has_curve(d):
    return any(it[0] == "c" for it in d["items"])


def write(name, svg):
    OUT.mkdir(parents=True, exist_ok=True)
    (OUT / name).write_text(svg, encoding="utf-8")
    print(f"{name}: {len(svg) / 1024:.0f} kB")


def skyline(doc):
    pg = doc[2]
    title = pymupdf.Rect(40, 70, 270, 230)
    centers = [78.5 + 34.2 * i for i in range(11)]

    def sel(i, d):
        return not inside(d["rect"], title)

    def grp(i, d):
        r = d["rect"]
        if r.width > 150:
            return "base"
        cx = (r.x0 + r.x1) / 2
        k = min(range(11), key=lambda j: abs(centers[j] - cx)) + 1
        if has_curve(d) and r.height < 40 and r.y0 > 380:
            return f"x{k}"
        return f"b{k}"

    def attrs(g, box):
        # Origen de la escala: centro del edificio, sobre la plataforma
        return f'data-ox="{pv._f(box.x0 + box.width / 2)}" data-oy="{pv._f(box.y1)}"' if g.startswith("b") else ""

    svg, _ = pv.build(pg, select=sel, group_of=grp, group_attrs=attrs, bbox=pymupdf.Rect(20, 225, 470, 535))
    write("skyline.svg", svg)


def stairs(doc):
    pg = doc[1]
    title = pymupdf.Rect(30, 55, 170, 135)

    def sel(i, d):
        r = d["rect"]
        return not inside(r, title) and not (r.x0 >= 415 and r.height < 2)  # la regla se dibuja en HTML

    def grp(i, d):
        r = d["rect"]
        if r.x0 >= 410 or r.width > 400:
            return None  # regla y cuadrícula
        if r.width > 300 and r.height > 80:
            return "shadow"
        if has_curve(d) and r.width < 25 and r.height < 40 and i > 100:
            return "climber" if r.x0 < 200 else "top"
        x1 = r.x1 if r.width > 40 else r.x0 + 70
        k = max(1, min(10, round((x1 - 162) / 17.65) + 1))
        return f"s{k}"

    svg, _ = pv.build(pg, select=sel, group_of=grp, drop_bg=True)
    write("stairs.svg", svg)


def balance(doc):
    pg = doc[4]
    quote = pymupdf.Rect(40, 230, 345, 345)
    base_ids = set(range(3, 18)) | {24, 25, 26}

    def sel(i, d):
        return not inside(d["rect"], quote)

    def grp(i, d):
        r = d["rect"]
        if not d.get("fill") and (r.width > 200 or r.height > 200):
            return None  # cuadrícula de fondo: queda quieta
        if i in base_ids:
            return "base"
        if has_curve(d) and d["rect"].width < 10 and d["rect"].height < 22 and d.get("fill") and abs(d["rect"].x0 - 226) < 6:
            return "person"
        return "beam"

    def attrs(g, box):
        return 'data-ox="227" data-oy="466"' if g == "beam" else ""

    svg, _ = pv.build(pg, select=sel, group_of=grp, group_attrs=attrs, bbox=pymupdf.Rect(30, 410, 430, 545))
    write("balance.svg", svg)


def cover(doc):
    pg = doc[0]

    def grp(i, d):
        if i in (2, 46, 47, 18):
            return "string"
        if 4 <= i <= 16:
            return "worker"
        return "tag"

    def sel(i, d):
        return 2 <= i <= 47

    svg, _ = pv.build(pg, select=sel, group_of=grp, bbox=pymupdf.Rect(58, 378, 250, 546), drop_bg=True)
    write("cover-tag.svg", svg)

    svg, _ = pv.build(pg, select=lambda i, d: i == 48, bbox=pymupdf.Rect(95, 312, 213, 364), drop_bg=True)
    write("cover-bubble.svg", svg)

    def logo(i, d):
        return i >= 49

    svg, _ = pv.build(pg, select=logo, bbox=pymupdf.Rect(355, 42, 420, 72), drop_bg=True)
    write("uva-logo.svg", svg.replace('fill="#ffffff"', 'fill="currentColor"'))


def main():
    if not PDF.exists():
        sys.exit(f"Falta {PDF.relative_to(ROOT)}")
    doc = pymupdf.open(PDF)
    skyline(doc)
    stairs(doc)
    balance(doc)
    cover(doc)


if __name__ == "__main__":
    main()
