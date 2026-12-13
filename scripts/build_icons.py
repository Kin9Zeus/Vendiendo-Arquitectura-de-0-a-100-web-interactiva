"""Favicon e iconos: la etiqueta lima de la portada («de 0 a 100») con su sombra dura sobre violeta.
Se reconoce a 16 px, donde el logo fino de UVA no se lee. No necesita el PDF.

Uso:  python scripts/build_icons.py
Salida: public/favicon.svg, public/favicon.ico, public/icons/icon-{32,180,192,512}.png
"""
from pathlib import Path
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
PUBLIC = ROOT / "public"
VIOLET, LIME, INK = "#6f3ff0", "#c6f134", "#0d0d0d"

# Geometría en una rejilla de 64 (la etiqueta con forma de casita y su agujero)
TAG = [(11, 29), (32, 9), (53, 29), (53, 55), (11, 55)]
SHADOW = [(x + 3, y + 3) for x, y in TAG]
HOLE = (32, 23, 3.6)  # cx, cy, r

SVG = f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" fill="{VIOLET}"/><polygon points="{' '.join(f'{x},{y}' for x, y in SHADOW)}" fill="{INK}"/><polygon points="{' '.join(f'{x},{y}' for x, y in TAG)}" fill="{LIME}" stroke="{INK}" stroke-width="3" stroke-linejoin="miter"/><circle cx="{HOLE[0]}" cy="{HOLE[1]}" r="{HOLE[2]}" fill="{VIOLET}" stroke="{INK}" stroke-width="2.4"/><rect x="19" y="42" width="26" height="3.2" fill="{INK}"/><rect x="19" y="47.6" width="14" height="3.2" fill="{INK}"/></svg>
'''


def render(size: int, inset: float = 0.0) -> Image.Image:
    """inset > 0 deja margen (iconos «maskable» y apple-touch, que el sistema recorta)."""
    s = 16
    big = Image.new("RGB", (64 * s, 64 * s), VIOLET)
    d = ImageDraw.Draw(big)
    pts = lambda p: [(x * s, y * s) for x, y in p]
    d.polygon(pts(SHADOW), fill=INK)
    d.polygon(pts(TAG), fill=INK)
    # relleno lima dentro del borde de 3
    inner = [(x, y) for x, y in TAG]
    cx, cy = 32, 38
    shrink = lambda p, k: (cx + (p[0] - cx) * k, cy + (p[1] - cy) * k)
    d.polygon(pts([shrink(p, 0.9) for p in inner]), fill=LIME)
    d.ellipse([(HOLE[0] - HOLE[2] - 1.2) * s, (HOLE[1] - HOLE[2] - 1.2) * s, (HOLE[0] + HOLE[2] + 1.2) * s, (HOLE[1] + HOLE[2] + 1.2) * s], fill=INK)
    d.ellipse([(HOLE[0] - HOLE[2]) * s, (HOLE[1] - HOLE[2]) * s, (HOLE[0] + HOLE[2]) * s, (HOLE[1] + HOLE[2]) * s], fill=VIOLET)
    d.rectangle([19 * s, 42 * s, 45 * s, 45.2 * s], fill=INK)
    d.rectangle([19 * s, 47.6 * s, 33 * s, 50.8 * s], fill=INK)
    if inset:
        pad = int(64 * s * inset)
        canvas = Image.new("RGB", big.size, VIOLET)
        small = big.resize((big.width - 2 * pad, big.height - 2 * pad), Image.LANCZOS)
        canvas.paste(small, (pad, pad))
        big = canvas
    return big.resize((size, size), Image.LANCZOS)


def main():
    (PUBLIC / "icons").mkdir(parents=True, exist_ok=True)
    (PUBLIC / "favicon.svg").write_text(SVG, encoding="utf-8")
    render(32).save(PUBLIC / "icons" / "icon-32.png", optimize=True)
    render(180, 0.12).save(PUBLIC / "icons" / "icon-180.png", optimize=True)
    render(192, 0.12).save(PUBLIC / "icons" / "icon-192.png", optimize=True)
    render(512, 0.12).save(PUBLIC / "icons" / "icon-512.png", optimize=True)
    render(48).save(PUBLIC / "favicon.ico", sizes=[(48, 48), (32, 32), (16, 16)])
    print("favicon.svg, favicon.ico e iconos")


if __name__ == "__main__":
    main()
