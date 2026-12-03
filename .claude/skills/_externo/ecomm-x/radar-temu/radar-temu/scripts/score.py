#!/usr/bin/env python3
"""Agrupa los anuncios de Temu por producto (goods_id) y les da un puntaje.

Uso:
  python3 score.py anuncios.json candidatos.json [historial.csv]

anuncios.json es una lista; cada anuncio normalizado así (ver SKILL.md, paso 3):
  {"goods": "601099646245048", "ad": "facebook_1513287753949140", "page": "Globin gunong",
   "tipo": "propio" | "catalogo", "dias": 2, "rank_delta": 0, "duplicados": 1,
   "mercado": "US", "alcance_ue": 0, "crec_ue": 0, "media": "<url mp4>", "thumb": "<url jpg>",
   "copy": "texto del anuncio"}

Si se pasa historial.csv (de corridas anteriores, columna goods_id), cada día
anterior en que apareció el producto suma +2.
"""
import json, re, sys, csv, os

ROPA = re.compile(r"\b(fashion|outfit|dress|vestido|jacket|chaqueta|hoodie|sudadera|legging|blusa|camisa|"
                  r"pantal[oó]n|jeans|falda|skirt|ropa|moda|lingerie|lencer[ií]a|bikini|swimsuit)\b", re.I)


def puntaje(ads, dias_hist):
    n_creativos = len({a["media"] for a in ads})
    paginas = {a["page"] for a in ads}
    mercados = {a.get("mercado", "") for a in ads}
    dmax = max(a.get("dias", 0) for a in ads)
    dl = max(a.get("rank_delta", 0) for a in ads)
    du = max(a.get("duplicados", 0) for a in ads)
    crec = max(a.get("crec_ue", 0) for a in ads)
    nuevo_propio = any(a.get("tipo") == "propio" and a.get("dias", 99) <= 3 for a in ads)
    s = 2 if nuevo_propio else 0
    s += max(0, n_creativos - 1) + (len(paginas) - 1) + (len(mercados) - 1)
    s += 3 if dl >= 700 else 2 if dl >= 300 else 1 if dl >= 100 else 0
    s += 3 if dmax >= 30 else 2 if dmax >= 14 else 1 if dmax >= 7 else 0
    s += 2 if du >= 5 else 0
    s += 1 if crec > 0 else 0
    s += 2 * dias_hist
    return s, dict(creativos=n_creativos, paginas=sorted(paginas), mercados=sorted(mercados),
                   dias_max=dmax, rank_delta_max=dl, duplicados_max=du, nuevo_propio=nuevo_propio)


def main(src, dst, hist=None):
    ads = json.load(open(src, encoding="utf-8"))
    vistos = {}
    if hist and os.path.exists(hist):
        for r in csv.DictReader(open(hist, encoding="utf-8")):
            vistos.setdefault(r["goods_id"], set()).add(r.get("fecha", ""))
    grupos = {}
    for a in ads:
        grupos.setdefault(a["goods"], []).append(a)
    rows = []
    for g, lst in grupos.items():
        s, info = puntaje(lst, len(vistos.get(g, ())))
        mejor = sorted(lst, key=lambda a: (-(a.get("tipo") == "propio"), -a.get("rank_delta", 0), -a.get("dias", 0)))[0]
        copies = " | ".join(sorted({a.get("copy", "")[:120] for a in lst if a.get("copy")}))
        rows.append(dict(goods=g, puntaje=s, **info, ad=mejor["ad"], media=mejor["media"],
                         thumb=mejor.get("thumb"), page=mejor["page"], copy=copies,
                         ropa_probable=bool(ROPA.search(copies)), visto_antes=sorted(vistos.get(g, ()))))
    rows.sort(key=lambda r: (-r["puntaje"], -r["rank_delta_max"], -r["dias_max"]))
    json.dump(rows, open(dst, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    print(f"anuncios: {len(ads)} | productos: {len(rows)} | ropa probable: {sum(r['ropa_probable'] for r in rows)}")
    for r in rows[:40]:
        print(f"{r['puntaje']:>3} {r['goods']} cr={r['creativos']} d={r['dias_max']} dl={r['rank_delta_max']} "
              f"du={r['duplicados_max']} {'/'.join(r['mercados'])} {'ROPA?' if r['ropa_probable'] else ''} {r['copy'][:50]}")


if __name__ == "__main__":
    if len(sys.argv) not in (3, 4):
        sys.exit(__doc__)
    main(*sys.argv[1:])
