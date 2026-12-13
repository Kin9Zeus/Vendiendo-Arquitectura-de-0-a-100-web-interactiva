"""Pósters del libro como SVG animables (piezas móviles en grupos `data-g`), a partir del PDF de imprenta (solo local).

Uso:  python scripts/book_poster_svgs.py

Salida: public/art/pNNN.svg  (viewBox = página; sin fondo —lo pone el color del póster— ni cita, QR ni crédito)
El texto que forma parte de la ilustración («$», «CONTRATO», los números de la regla…) sale como <text>.
Las animaciones de cada pieza viven en src/scripts/poster-life.ts (mismos nombres de grupo y pivotes).
Pósters sin entrada aquí siguen siendo imagen WebP con un movimiento suave genérico.
"""
import warnings
warnings.filterwarnings("ignore")
import sys
from pathlib import Path
from xml.sax.saxutils import escape

import pymupdf

sys.path.insert(0, str(Path(__file__).resolve().parent))
import book_extract as be  # noqa: E402
import pdf_vector as pv  # noqa: E402

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "public" / "art"


def within(r, x0, y0, x1, y1):
    return r.x0 >= x0 - 0.5 and r.y0 >= y0 - 0.5 and r.x1 <= x1 + 0.5 and r.y1 <= y1 + 0.5


def center(r):
    return (r.x0 + r.x1) / 2, (r.y0 + r.y1) / 2


def col(d):
    f = d.get("fill")
    return tuple(f) if f else None


# página → lista ordenada de (grupo, predicado(rect, dibujo|None)); gana el primero que coincida
SPEC = {
    10: [  # balanza con el costal de plata: todo lo que está sobre el triángulo
        ("beam", lambda r, d: r.y1 <= 482 and r.y0 >= 255 and not (r.height > 100 and r.width < 4)),
    ],
    14: [  # la regla amarilla entre los labios
        ("ruler", lambda r, d: within(r, 0, 350, 460, 505) and (d is None or (col(d) and col(d)[0] > 0.9 and col(d)[1] > 0.8 and col(d)[2] < 0.2) or (d.get("color") and max(d["color"]) < 0.2))),
    ],
    16: [  # la taza de café: el dibujo del plano gira y los anillos laten
        ("paper", lambda r, d: within(r, 160, 148, 305, 310) and r.width < 140),
        ("rings", lambda r, d: d is not None and not d.get("fill") and 120 < r.width < 250 and within(r, 100, 100, 360, 350)),
    ],
    18: [  # el hombre con la nube por cabeza
        ("cloud", lambda r, d: within(r, 125, 148, 330, 268) and (d is None or (col(d) and min(col(d)) > 0.95))),
        ("bricks", lambda r, d: within(r, 300, 335, 365, 385)),
    ],
    30: [  # el toro mecánico
        ("fly1", lambda r, d: within(r, 66, 186, 140, 250)),
        ("fly2", lambda r, d: within(r, 338, 196, 414, 264)),
        ("fly3", lambda r, d: within(r, 334, 312, 418, 382)),
        ("rocker", lambda r, d: within(r, 10, 150, 362, 482)),
    ],
    60: [  # el hombre colgado del contrato
        ("man", lambda r, d: within(r, 338, 405, 445, 562)),
    ],
    84: [  # el cuchillo del pan de ladrillos
        ("knife", lambda r, d: within(r, 160, 238, 204, 526)),
        ("worker", lambda r, d: within(r, 384, 396, 432, 526)),
    ],
    166: [  # el megáfono
        ("waves", lambda r, d: d is not None and d.get("color") and 0.7 <= d["color"][0] <= 0.9 and d["color"][1] < 0.15 and (d.get("width") or 0) > 8),
        ("h1", lambda r, d: within(r, 350, 338, 420, 402)),
        ("h2", lambda r, d: within(r, 283, 390, 365, 478)),
        ("h3", lambda r, d: within(r, 372, 478, 434, 540)),
    ],
    198: [  # la torre de dados
        ("blue", lambda r, d: within(r, 28, 478, 142, 596)),
        ("tower", lambda r, d: 150 < center(r)[0] < 335 and 172 < center(r)[1] < 456 and not (r.height > 100 and r.width < 4)),
    ],
}


def build_page(doc, n):
    page = doc[n - 1]
    pm = page.get_pixmap(matrix=pymupdf.Matrix(0.3, 0.3), alpha=False)
    bg = "#%02x%02x%02x" % pm.pixel(pm.width // 2, 2)
    quote, size, lines = be.quote_lines(page, bg)
    _, _, small = be.credit(lines)
    qrs = [r for _, r in be.qr_boxes(page)]
    zones = [q["rect"] + (-3, -3, 3, 3) for q in quote] + qrs + [l["bbox"] + (-3, -3, 3, 3) for l in small]
    rules = SPEC[n]

    def group_for(r, d):
        for name, fn in rules:
            try:
                if fn(r, d):
                    return name
            except Exception:
                pass
        return None

    def select(i, d):
        return not any(z.contains(d["rect"]) for z in zones)

    svg, vb = pv.build(page, select=select, group_of=lambda i, d: group_for(d["rect"], d), drop_bg=True)

    # Texto que forma parte de la ilustración
    texts = []
    for b in page.get_text("dict")["blocks"]:
        for l in b.get("lines", []):
            r = pymupdf.Rect(l["bbox"])
            if any(z.intersects(r) for z in zones):
                continue
            txt = "".join(s["text"] for s in l["spans"])
            if not txt.strip():
                continue
            s0 = l["spans"][0]
            import math
            ang = math.degrees(math.atan2(l["dir"][1], l["dir"][0]))
            x, y = s0["origin"]
            bold = "Bold" in s0["font"] or "Black" in s0["font"]
            g = group_for(r, None)
            el = (f'<text x="{pv._f(x)}" y="{pv._f(y)}" font-size="{pv._f(s0["size"], 2)}" fill="#{s0["color"]:06x}" '
                  f'font-family="Inter Tight, Helvetica, Arial, sans-serif" font-weight="{800 if bold else 500}" letter-spacing="-0.02em"'
                  + (f' transform="rotate({pv._f(ang, 2)} {pv._f(x)} {pv._f(y)})"' if abs(ang) > 0.05 else "")
                  + f'>{escape(txt.strip())}</text>')
            texts.append((g, el))
    # Inserta cada texto en su grupo (o al final, estático)
    for g, el in texts:
        if g and f'<g data-g="{g}"' in svg:
            i = svg.index(f'<g data-g="{g}"')
            j = svg.index("</g>", i)
            svg = svg[:j] + el + svg[j:]
        else:
            svg = svg[:-len("</svg>")] + el + "</svg>"
    svg = svg.replace('<svg ', '<svg preserveAspectRatio="xMidYMid slice" ', 1)
    return svg


def main():
    if not be.PDF.exists():
        sys.exit(f"Falta {be.PDF}")
    doc = pymupdf.open(be.PDF)
    OUT.mkdir(parents=True, exist_ok=True)
    for n in SPEC:
        svg = build_page(doc, n)
        (OUT / f"p{n:03d}.svg").write_text(svg, encoding="utf-8")
        groups = sorted(set(__import__("re").findall(r'data-g="([^"]+)"', svg)))
        print(f"p{n:03d}.svg · {len(svg) / 1024:.0f} kB · grupos: {', '.join(groups)}")


if __name__ == "__main__":
    main()
