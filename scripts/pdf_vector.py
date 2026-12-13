"""Convierte los trazos vectoriales de una página PDF en un SVG compacto y animable.

- Sin texto (el texto del libro va en HTML), sin atributos `style` (CSP): solo atributos de presentación.
- Fusiona trazos consecutivos con el mismo estilo (cientos de ventanas → un solo <path>).
- Cada trazo puede asignarse a un grupo (`<g data-g="…">`) para animarlo con GSAP.
"""
import warnings
warnings.filterwarnings("ignore")
from collections import OrderedDict

import pymupdf


def pymupdf_rect(r):
    return pymupdf.Rect(r)


def _f(v, nd=1):
    s = f"{v:.{nd}f}".rstrip("0").rstrip(".")
    return "0" if s in ("-0", "") else s


def _hex(c):
    return "#%02x%02x%02x" % tuple(round(x * 255) for x in c)


def path_d(items, nd=1):
    out, last = [], None
    for it in items:
        k = it[0]
        if k == "l":
            p1, p2 = it[1], it[2]
            if last is None or abs(last.x - p1.x) > 0.01 or abs(last.y - p1.y) > 0.01:
                out.append(f"M{_f(p1.x, nd)} {_f(p1.y, nd)}")
            out.append(f"L{_f(p2.x, nd)} {_f(p2.y, nd)}")
            last = p2
        elif k == "c":
            p1, c1, c2, p2 = it[1:5]
            if last is None or abs(last.x - p1.x) > 0.01 or abs(last.y - p1.y) > 0.01:
                out.append(f"M{_f(p1.x, nd)} {_f(p1.y, nd)}")
            out.append(f"C{_f(c1.x, nd)} {_f(c1.y, nd)} {_f(c2.x, nd)} {_f(c2.y, nd)} {_f(p2.x, nd)} {_f(p2.y, nd)}")
            last = p2
        elif k == "re":
            r = it[1]
            out.append(f"M{_f(r.x0, nd)} {_f(r.y0, nd)}H{_f(r.x1, nd)}V{_f(r.y1, nd)}H{_f(r.x0, nd)}Z")
            last = None
        elif k == "qu":
            q = it[1]
            out.append(f"M{_f(q.ul.x, nd)} {_f(q.ul.y, nd)}L{_f(q.ur.x, nd)} {_f(q.ur.y, nd)}L{_f(q.lr.x, nd)} {_f(q.lr.y, nd)}L{_f(q.ll.x, nd)} {_f(q.ll.y, nd)}Z")
            last = None
    return "".join(out)


def attrs(d):
    a = OrderedDict()
    fill, stroke = d.get("fill"), d.get("color")
    a["fill"] = _hex(fill) if fill else "none"
    if d.get("fill_opacity") not in (None, 1, 1.0) and fill:
        a["fill-opacity"] = _f(d["fill_opacity"], 2)
    if stroke:
        a["stroke"] = _hex(stroke)
        w = d.get("width") or 1
        a["stroke-width"] = _f(w, 2)
        if d.get("lineCap") and d["lineCap"][0] == 1:
            a["stroke-linecap"] = "round"
        if d.get("lineJoin") == 1:
            a["stroke-linejoin"] = "round"
        if d.get("stroke_opacity") not in (None, 1, 1.0):
            a["stroke-opacity"] = _f(d["stroke_opacity"], 2)
        if d.get("dashes") and d["dashes"] not in ("[] 0", ""):
            nums = d["dashes"].split("]")[0].strip("[ ").split()
            if nums:
                a["stroke-dasharray"] = " ".join(_f(float(n), 2) for n in nums)
    if fill and d.get("even_odd"):
        a["fill-rule"] = "evenodd"
    return a


def build(page, select=lambda i, d: True, group_of=lambda i, d: None, bbox=None, nd=1, drop_bg=True, group_attrs=None):
    """Devuelve (svg, viewBox). `select` filtra trazos; `group_of` devuelve el nombre de grupo o None."""
    drawings = page.get_drawings()
    box = bbox or page.rect
    runs = []  # (group, attrs-key, attrs, [d strings])
    gbox = {}
    for i, d in enumerate(drawings):
        if not d["items"] or not select(i, d):
            continue
        r = d["rect"]
        if drop_bg and r.width >= page.rect.width - 1 and r.height >= page.rect.height - 1 and d.get("fill"):
            continue
        if r.x1 < box.x0 or r.x0 > box.x1 or r.y1 < box.y0 or r.y0 > box.y1:
            continue
        a = attrs(d)
        if a["fill"] == "none" and "stroke" not in a:
            continue
        g = group_of(i, d)
        if g is not None:
            gbox[g] = (gbox[g] | r) if g in gbox else pymupdf_rect(r)
        key = (g, tuple(a.items()))
        dd = path_d(d["items"], nd)
        if d.get("closePath") and not dd.endswith("Z"):
            dd += "Z"
        if runs and runs[-1][0] == key:
            runs[-1][1].append(dd)
        else:
            runs.append((key, [dd], a))
    # Agrupa por grupo conservando el orden de primera aparición
    order, buckets = [], OrderedDict()
    for key, ds, a in runs:
        g = key[0]
        if g not in buckets:
            buckets[g] = []
            order.append(g)
        buckets[g].append((a, ds))
    body = []
    for g in order:
        paths = []
        for a, ds in buckets[g]:
            attr = " ".join(f'{k}="{v}"' for k, v in a.items())
            paths.append(f'<path {attr} d="{"".join(ds)}"/>')
        if g is None:
            body.extend(paths)
        else:
            extra = (" " + group_attrs(g, gbox[g])) if group_attrs else ""
            body.append(f'<g data-g="{g}"{extra}>' + "".join(paths) + "</g>")
    vb = f"{_f(box.x0)} {_f(box.y0)} {_f(box.width)} {_f(box.height)}"
    svg = f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{vb}" fill="none">' + "".join(body) + "</svg>"
    return svg, vb
