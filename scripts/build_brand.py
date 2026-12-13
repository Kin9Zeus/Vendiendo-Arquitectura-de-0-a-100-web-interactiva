"""Imagen social (og.jpg), iconos y favicon a partir de la portada de la 2.ª edición (PDF local).

Uso:  python scripts/build_brand.py
"""
import warnings
warnings.filterwarnings("ignore")
from pathlib import Path

import pymupdf
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
PDF = ROOT / "recursos_iniciales" / "Vendiendo_arquitectura_de_0_a_100_ILUSTRADO_imprenta.pdf"
PUBLIC = ROOT / "public"
VIOLET = (111, 63, 240)
LIME = (198, 241, 52)


def crop(page, rect, zoom=4):
    pm = page.get_pixmap(matrix=pymupdf.Matrix(zoom, zoom), clip=pymupdf.Rect(*rect), alpha=False)
    return Image.frombytes("RGB", (pm.width, pm.height), pm.samples)


def main():
    doc = pymupdf.open(PDF)
    cover = doc[0]
    # El título se recorta de una copia sin la foto, cuyo casco asoma bajo la última línea
    doc3 = pymupdf.open(PDF)
    p3 = doc3[0]
    p3.add_redact_annot(pymupdf.Rect(200, 190, 459, 260), fill=(111 / 255, 63 / 255, 240 / 255))
    p3.apply_redactions(images=pymupdf.PDF_REDACT_IMAGE_PIXELS, graphics=pymupdf.PDF_REDACT_LINE_ART_NONE, text=pymupdf.PDF_REDACT_TEXT_NONE)
    title = crop(p3, (34, 74, 420, 214))             # «Vendiendo arquitectura»
    # La escena (autor + etiqueta + globo) se recorta de una copia sin el título, cuyos descendentes la invaden
    doc2 = pymupdf.open(PDF)
    p2 = doc2[0]
    for b in p2.get_text("dict")["blocks"]:
        for l in b.get("lines", []):
            if l["spans"][0]["size"] > 60:
                p2.add_redact_annot(pymupdf.Rect(l["bbox"]), fill=False)
    p2.apply_redactions(images=pymupdf.PDF_REDACT_IMAGE_NONE, graphics=pymupdf.PDF_REDACT_LINE_ART_NONE, text=pymupdf.PDF_REDACT_TEXT_REMOVE)
    scene = crop(p2, (38, 190, 459, 537))
    claim = crop(cover, (38, 538, 270, 580))         # «El talento no paga la nómina…» sobre negro

    W, H = 1200, 630
    og = Image.new("RGB", (W, H), VIOLET)
    sh = 540
    s = scene.resize((int(sh * scene.width / scene.height), sh), Image.LANCZOS)
    og.paste(s, (W - s.width, H - sh - 12))
    t = title.resize((560, int(560 * title.height / title.width)), Image.LANCZOS)
    og.paste(t, (40, 70))
    c = claim.resize((440, int(440 * claim.height / claim.width)), Image.LANCZOS)
    box = Image.new("RGB", (c.width + 56, c.height + 40), (13, 13, 13))
    box.paste(c, (28, 20))
    og.paste(box, (44, H - box.height - 44))
    d = ImageDraw.Draw(og)
    d.rectangle([0, H - 12, W, H], fill=LIME)
    og.save(PUBLIC / "og.jpg", "JPEG", quality=88, optimize=True, progressive=True)
    print("og.jpg", og.size)

    # Iconos: la «U» del logo UVA en blanco sobre el violeta del libro
    logo = crop(cover, (355, 40, 420, 73), 20)       # logo completo (blanco sobre violeta)
    for size, name in ((512, "icon-512"), (192, "icon-192"), (180, "icon-180"), (32, "icon-32")):
        im = Image.new("RGB", (size, size), VIOLET)
        w = int(size * 0.72)
        lg = logo.resize((w, int(w * logo.height / logo.width)), Image.LANCZOS)
        im.paste(lg, ((size - w) // 2, (size - lg.height) // 2))
        im.save(PUBLIC / "icons" / f"{name}.png", optimize=True)
    Image.open(PUBLIC / "icons" / "icon-32.png").save(PUBLIC / "favicon.ico", sizes=[(32, 32), (16, 16)])
    print("iconos y favicon")


if __name__ == "__main__":
    main()
