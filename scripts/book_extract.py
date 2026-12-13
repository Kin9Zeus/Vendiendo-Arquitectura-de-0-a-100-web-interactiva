"""Extrae del PDF de imprenta (solo local) lo que la web necesita del diseño del libro.

Uso:  python scripts/book_extract.py        (necesita PyMuPDF, Pillow y OpenCV)

Entrada:  recursos_iniciales/Vendiendo_arquitectura_de_0_a_100_ILUSTRADO_imprenta.pdf
Salida:
  src/data/posters.json            citas, colores del resaltador, créditos y enlaces de cada póster
  src/assets/art/posters/pNN.webp  ilustración de cada póster SIN texto ni QR (el texto va en HTML)
  src/assets/book/front.jpg        portada (para el libro 3D) · back.jpg contraportada
  src/assets/author-cutout.webp    foto del autor recortada (portada)

El PDF completo nunca se publica: solo salen ilustraciones y la información de los pósters.
"""
import warnings
warnings.filterwarnings("ignore")
import io
import json
import re
import sys
from pathlib import Path

import cv2
import numpy as np
import pymupdf
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
PDF = ROOT / "recursos_iniciales" / "Vendiendo_arquitectura_de_0_a_100_ILUSTRADO_imprenta.pdf"
ART = ROOT / "src" / "assets" / "art" / "posters"
BOOK = ROOT / "src" / "assets" / "book"
DATA = ROOT / "src" / "data"

# Página de póster → a qué parte del libro pertenece (los 19 capítulos, 7A y 7B, preliminares y cierre)
POSTERS = {
    "prologo": 10, "prefacio": 14, "agradecer": 16, "nota": 18,
    "1": 22, "2": 26, "3": 30, "4": 40, "5": 44, "6": 50, "7": 60, "7A": 70, "7B": 84, "8": 96,
    "9": 136, "10": 156, "11": 160, "12": 166, "13": 176, "14": 180, "15": 190, "16": 198,
    "17": 208, "18": 220, "19": 262, "fin-1": 266, "fin-2": 270,
}
# El QR del póster 26 (fondo verde oscuro) no se decodifica con OpenCV; es del mismo video que el 10, 18 y 22
QR_FALLBACK = {26: "https://youtu.be/OenzI24XI2M?t=863"}
# Zona del QR cuando OpenCV no lo detecta (póster 26: fondo verde oscuro)
QR_RECT = {26: (370, 33, 426, 89)}
# Páginas ilustradas de apoyo (curso, asistente, equipo)
EXTRAS = {
    6: ("extra-curso", (0.48, 0.60, 0.95, 0.965)),
    7: ("extra-asistente", (0.44, 0.62, 0.96, 0.975)),
    17: ("extra-equipo", (0.04, 0.50, 0.95, 0.88)),
}
SCALE = 2.4  # 459 pt → ~1100 px


def hexc(rgb):
    return "#%02x%02x%02x" % tuple(round(c * 255) for c in rgb)


def spanhex(c):
    return "#%06x" % c


def seconds(mmss):
    parts = [int(p) for p in mmss.split(":")]
    s = 0
    for p in parts:
        s = s * 60 + p
    return s


def qr_boxes(page):
    pix = page.get_pixmap(matrix=pymupdf.Matrix(3, 3), alpha=False)
    img = cv2.cvtColor(np.frombuffer(pix.samples, np.uint8).reshape(pix.height, pix.width, 3), cv2.COLOR_RGB2BGR)
    ok, txt, pts, _ = cv2.QRCodeDetector().detectAndDecodeMulti(img)
    out = []
    if ok and pts is not None:
        for t, p in zip(txt, pts):
            xs, ys = p[:, 0] / 3, p[:, 1] / 3
            out.append((t, pymupdf.Rect(xs.min() - 8, ys.min() - 8, xs.max() + 8, ys.max() + 8)))
    return out


def quote_lines(page, bg):
    """Líneas de la cita (de “ a ”), con el color de su caja resaltada y su sangría."""
    d = page.get_text("dict")
    lines = []
    for b in d["blocks"]:
        for l in b.get("lines", []):
            txt = "".join(s["text"] for s in l["spans"]).strip()
            if txt:
                s0 = l["spans"][0]
                lines.append({"t": txt, "bbox": pymupdf.Rect(l["bbox"]), "size": s0["size"], "fg": spanhex(s0["color"])})
    lines.sort(key=lambda x: (round(x["bbox"].y0), x["bbox"].x0))
    start = next((i for i, l in enumerate(lines) if l["t"].startswith("“") and l["size"] > 13), None)
    if start is None:
        return [], None, lines
    size0 = lines[start]["size"]
    # Solo líneas del mismo cuerpo que la cita (ni el crédito pequeño ni textos de la ilustración)
    same = [l for l in lines[start:] if abs(l["size"] - size0) < size0 * 0.15 and abs(l["bbox"].x0 - lines[start]["bbox"].x0) < 90]
    end = next((i for i, l in enumerate(same) if l["t"].endswith("”")), len(same) - 1)
    q = same[:end + 1]
    draws = [x for x in page.get_drawings() if x.get("fill") and x["rect"].width > 4 and x["rect"].height > 4]
    out = []
    for l in q:
        cx, cy = (l["bbox"].x0 + l["bbox"].x1) / 2, (l["bbox"].y0 + l["bbox"].y1) / 2
        best = None
        for dr in draws:
            r = dr["rect"]
            if r.x0 - 1 <= l["bbox"].x0 and r.x1 + 1 >= l["bbox"].x1 and r.y0 - 1 <= cy <= r.y1 + 1 and r.height < l["bbox"].height * 2.2:
                if best is None or r.get_area() < best["rect"].get_area():
                    best = dr
        out.append({"t": l["t"], "bg": hexc(best["fill"]) if best else None, "fg": l["fg"],
                    "x": l["bbox"].x0, "rect": best["rect"] if best else l["bbox"]})
    x0 = min(o["x"] for o in out)
    size = q[0]["size"]
    for o in out:
        o["indent"] = round((o["x"] - x0) / size, 2)
    return out, size, lines


def credit(lines):
    """Fuente del póster: título del video, minuto y las líneas pequeñas (para borrarlas de la imagen)."""
    ad = next((l for l in lines if l["t"] == "Arias Duque" and l["size"] < 11), None)
    if not ad:
        return "", None, []
    block = [l for l in lines if l["size"] < 11 and abs(l["bbox"].x1 - ad["bbox"].x1) < 5 and l["bbox"].y0 >= ad["bbox"].y0 - 14 and l["bbox"].y0 <= ad["bbox"].y1 + 60]
    block.sort(key=lambda x: x["bbox"].y0)
    txt = [l["t"] for l in block if "Sebasti" not in l["t"] and "Arias Duque" not in l["t"]]
    m = next((t for t in txt if t.startswith("YouTube")), "")
    video = " ".join(t for t in txt if not t.startswith("YouTube"))
    minute = re.search(r"(\d+(?::\d+)+)", m)
    return video.strip(), (minute.group(1) if minute else None), block


def main():
    if not PDF.exists():
        sys.exit(f"Falta {PDF.relative_to(ROOT)} (PDF de imprenta, solo local).")
    doc = pymupdf.open(PDF)
    ART.mkdir(parents=True, exist_ok=True)
    BOOK.mkdir(parents=True, exist_ok=True)
    DATA.mkdir(parents=True, exist_ok=True)
    result = {}

    for key, n in POSTERS.items():
        page = doc[n - 1]
        pix = page.get_pixmap(matrix=pymupdf.Matrix(0.3, 0.3), alpha=False)
        bg = "#%02x%02x%02x" % pix.pixel(pix.width // 2, 2)
        quote, size, lines = quote_lines(page, bg)
        if not quote:
            print("¡sin cita en p", n)
        video, minute, small = credit(lines)
        url = None
        qrs = qr_boxes(page)
        for t, _ in qrs:
            if "youtu" in t:
                url = t
        url = url or QR_FALLBACK.get(n)
        if url and minute:
            m = re.search(r"[?&]t=(\d+)", url)
            if m and int(m.group(1)) != seconds(minute):
                print(f"  aviso p{n}: min {minute} ≠ t={m.group(1)}")

        # Quita de la página la cita, su resaltado, el QR y el crédito (redacción sin relleno:
        # el fondo, con sus rayos o puntos, queda intacto)
        def redact(zones, graphics):
            for z in zones:
                page.add_redact_annot(z, fill=False)
            page.apply_redactions(images=pymupdf.PDF_REDACT_IMAGE_NONE, graphics=graphics, text=pymupdf.PDF_REDACT_TEXT_REMOVE)

        none, covered, touched = (pymupdf.PDF_REDACT_LINE_ART_NONE, pymupdf.PDF_REDACT_LINE_ART_REMOVE_IF_COVERED,
                                  pymupdf.PDF_REDACT_LINE_ART_REMOVE_IF_TOUCHED)
        redact([l["bbox"] + (-1, -1, 1, 1) for l in small], none)           # crédito: solo texto
        redact([r for _, r in qrs] + ([pymupdf.Rect(*QR_RECT[n])] if n in QR_RECT else []), covered)  # QR
        # Cita y resaltado: se tapa con el color de fondo de al lado (los rayos del póster 26 son tenues)
        qz = [q["rect"] + (-2, -2, 2, 2) for q in quote]
        redact(qz, none)
        for z in qz:
            c = page.get_pixmap(matrix=pymupdf.Matrix(1, 1), clip=pymupdf.Rect(max(z.x0 - 8, 0), z.y0, max(z.x0 - 6, 1), z.y0 + 2), alpha=False)
            page.draw_rect(z, color=None, fill=tuple(v / 255 for v in c.pixel(0, 0)), overlay=True)
        pm = page.get_pixmap(matrix=pymupdf.Matrix(SCALE, SCALE), alpha=False)
        im = Image.frombytes("RGB", (pm.width, pm.height), pm.samples)
        name = key.lower().replace("-", "_")
        im.save(ART / f"p{n:03d}.webp", "WEBP", quality=82, method=6)

        result[key] = {
            "page": n,
            "bg": bg,
            "quote": [{"t": q["t"], "bg": q["bg"], "fg": q["fg"], "indent": q["indent"]} for q in quote],
            "video": video or None,
            "minute": minute,
            "url": url,
            "art": f"p{n:03d}",
        }
        print(f"p{n:3d} {key:9s} {bg} {len(quote)} líneas · {minute or '-'} · {(url or '-')[-32:]}")

    (DATA / "posters.json").write_text(json.dumps(result, ensure_ascii=False, indent=1), encoding="utf-8")

    # Páginas ilustradas que no son póster: se recorta solo la ilustración (el fondo es plano)
    doc = pymupdf.open(PDF)
    for n, (name, f) in EXTRAS.items():
        page = doc[n - 1]
        # El texto impreso de esas páginas va en HTML: se quita de la imagen
        for b in page.get_text("dict")["blocks"]:
            for l in b.get("lines", []):
                page.add_redact_annot(pymupdf.Rect(l["bbox"]) + (-1, -1, 1, 1), fill=False)
        page.apply_redactions(images=pymupdf.PDF_REDACT_IMAGE_NONE, graphics=pymupdf.PDF_REDACT_LINE_ART_NONE, text=pymupdf.PDF_REDACT_TEXT_REMOVE)
        w, h = page.rect.width, page.rect.height
        clip = pymupdf.Rect(f[0] * w, f[1] * h, f[2] * w, f[3] * h)
        pm = page.get_pixmap(matrix=pymupdf.Matrix(4, 4), clip=clip, alpha=False)
        Image.frombytes("RGB", (pm.width, pm.height), pm.samples).save(ROOT / "src" / "assets" / "art" / f"{name}.webp", "WEBP", quality=84, method=6)
        print("extra", n, name, (pm.width, pm.height))

    # Portada y contraportada (libro 3D y tarjeta social)
    doc = pymupdf.open(PDF)  # sin los parches de arriba
    for idx, name in ((0, "front"), (271, "back")):
        pm = doc[idx].get_pixmap(matrix=pymupdf.Matrix(3.2, 3.2), alpha=False)
        Image.frombytes("RGB", (pm.width, pm.height), pm.samples).save(BOOK / f"{name}.jpg", "JPEG", quality=88, optimize=True, progressive=True)

    # Foto del autor recortada (la portada la trae con máscara)
    info = doc[0].get_image_info(xrefs=True)[0]
    xref = info["xref"]
    base = pymupdf.Pixmap(doc, xref)
    smask = doc.extract_image(xref).get("smask")
    if base.colorspace and base.colorspace.n != 3:
        base = pymupdf.Pixmap(pymupdf.csRGB, base)
    if smask:
        base = pymupdf.Pixmap(base, pymupdf.Pixmap(doc, smask))
    im = Image.open(io.BytesIO(base.tobytes("png"))).convert("RGBA")
    im.save(ROOT / "src" / "assets" / "author-cutout.webp", "WEBP", quality=86, method=6)
    print("autor", im.size, "máscara" if smask else "sin máscara", "bbox pág.", [round(v) for v in info["bbox"]])


if __name__ == "__main__":
    main()
