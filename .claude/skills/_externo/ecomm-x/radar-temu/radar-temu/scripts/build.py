#!/usr/bin/env python3
"""Arma la página del Radar Temu a partir de productos.json.

Uso:
  python3 build.py productos.json salida/            # escribe salida/index.html

productos.json tiene esta forma:
{
  "meta": {
    "fecha": "2 de diciembre de 2026",
    "h1": "Radar Temu: 9 de 30 videos no tienen competencia visible en español",
    "intro": "Texto corto bajo el título",
    "figs": [[30, "videos de producto"], [28, "analizados"], [2, "de ropa fuera"]],
    "foot": "Cómo se calculó el puntaje...",
    "logo": "logo.png"            # opcional: archivo dentro de la carpeta de salida
  },
  "productos": [ { ...ver SKILL.md, sección 'Formato de cada producto'... } ]
}

Las miniaturas van en salida/img/<goods>.jpg; si existe el archivo, la tarjeta la muestra.
"""
import json, os, sys, html

ORDER = {"azul": 0, "meca": 1, "comp": 2, "sin": 3}
QUAD = {"azul": "Océano azul", "meca": "Mecanismo nuevo", "comp": "Competido", "sin": "Sin contraste"}


def main(src, out):
    here = os.path.dirname(os.path.abspath(__file__))
    tpl = open(os.path.join(here, "..", "assets", "template.html"), encoding="utf-8").read()
    data = json.load(open(src, encoding="utf-8"))
    meta, P = data["meta"], data["productos"]
    os.makedirs(out, exist_ok=True)

    top = [p for p in P if p.get("top")]
    rest = [p for p in P if not p.get("top")]
    rest.sort(key=lambda p: (ORDER.get(p["grp"], 9), -p.get("puntaje", 0)))
    P = top + rest
    for p in P:
        p.setdefault("quad", QUAD.get(p["grp"], ""))
        p.setdefault("why", "")
        p.setdefault("stats", [])
        p.setdefault("comp", [])
        p.setdefault("comptitle", "")
        p.setdefault("ali", None)
        p.setdefault("aliurl", None)
        p.setdefault("video", True)
        p["img"] = os.path.exists(os.path.join(out, "img", f"{p['goods']}.jpg"))
        c = p.pop("catalogo", None)
        if c:
            p["effi"] = {"st": c["estado"], "t": c.get("nota", ""), "url": c.get("url"),
                         "it": [[i.get("nombre", ""), i.get("proveedor", ""), i.get("costo", "—"),
                                 i.get("sugerido", "—"), i.get("stock", "—"), i.get("ventas", "—")]
                                for i in c.get("items", [])]}

    esc = lambda s: html.escape(str(s))
    figs = "".join(f"<span><b>{esc(n)}</b>{esc(t)}</span>" for n, t in meta.get("figs", []))
    logo = meta.get("logo")
    logo_html = f'  <img class="logo" src="{esc(logo)}" alt="">\n' if logo and os.path.exists(os.path.join(out, logo)) else ""
    page = (tpl.replace("__TITLE__", esc("Radar Temu · " + meta.get("fecha", "")))
               .replace("__LOGO__", logo_html)
               .replace("__H1__", esc(meta["h1"]))
               .replace("__INTRO__", esc(meta.get("intro", "")))
               .replace("__FIGS__", figs)
               .replace("__FOOT__", esc(meta.get("foot", "")))
               .replace("__PRODUCTS__", json.dumps(P, ensure_ascii=False).replace("</", "<\\/")))
    if not any("effi" in p for p in P):
        page = page.replace('\n    <button class="pill" data-f="effi" aria-pressed="false">En catálogo</button>', "")
    open(os.path.join(out, "index.html"), "w", encoding="utf-8").write(page)
    print(f"{len(P)} tarjetas -> {os.path.join(out, 'index.html')}")


if __name__ == "__main__":
    if len(sys.argv) != 3:
        sys.exit(__doc__)
    main(sys.argv[1], sys.argv[2])
