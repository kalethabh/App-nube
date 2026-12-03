# TrendTrack y Kalodata: herramientas, costos y trampas

Las herramientas son diferidas: cárgalas con `tool_search` antes de usarlas, varias en una sola llamada.

| Herramienta | Uso | Costo aprox. |
|---|---|---|
| `brief_competitor` | Ficha de la tienda, catálogo, creativos top | 4–12 |
| `list_tracked_brands` / `add_to_brandtracker` | Ver o agregar la marca (pedir permiso) | ~1–6 |
| `get_brandtracker_transcripts` | Guiones completos con uso, impresiones y fechas: la fuente más rica | ~1 por guion |
| `search_ads` | Anuncios por dominio, copy o página | ~15 por 10 resultados; ~2 con limit 1 |
| `scan_ad` (collation_id) | Gancho del video, copy, landing y número de anuncios del creativo | ~3 |
| `search_shops` / `product_launch_radar` | Tiendas o productos | 4 por resultado |
| `find_similar_shops` | Tiendas parecidas | ~44 |
| `lookup_filter_ids` (landing_pages) | Landings de un dominio con su conteo de anuncios | ~18 |
| `daily_radar` | Actividad diaria de las marcas seguidas | 1 plano |
| Kalodata `product_rank` / `category_search` | Ventas en TikTok Shop por producto | ~0,2 |

**Recetas:**
- Transcripciones: `sort_by=usageCount`, `totalImpressions` y `longestRunning` con `time_period=last1y`; `last30d` para ver hacia dónde va la marca hoy.
- Anuncios de la marca: `search_ads` con `query=<dominio>`, `search_in=domain`, `status=all`, y por separado `sort_by` = `longestRunning`, `mostDuplicates` o `reach`. Después, `scan_ad` de los creativos más longevos.
- Saturación por ángulo: `search_ads` con `keywords=["<producto>","<ángulo>"]`, `keyword_mode=all`, `search_in=ad_copy`, `status=active`, `limit=1`, `trend_signal=relevance`; lee "Total matches".
- Qué crece esta semana: `search_ads` con `sort_by=reachDelta7d`, `status=active`, `max_ads_per_brand=1`.
- Por país: agrega `ad_countries={"include":["CO"]}` y `ad_language=es`.

**Trampas conocidas:**
- Con varias palabras clave usa siempre `keyword_mode=all`: con `any`, palabras comunes ("drink", "drops") traen anuncios ajenos y gastan créditos.
- Falsos positivos: "alcohol" cuenta "sin alcohol" y "alcohol-free"; "té" coincide con el pronombre "te"; "drops" incluye "price drops"; los ángulos de drenaje o masaje se inflan con clínicas. Dilo junto al conteo.
- `max_ads_per_brand=1` no siempre evita que una marca repita.
- La búsqueda por dominio puede traer anuncios ajenos (puede devolver más estáticos que anuncios totales): si el conteo no cuadra, no lo uses.
- `search_shops` y `product_launch_radar` cobran por resultado: pide 10, filtra por formato y no repitas búsquedas que se pisan. Al filtrar por categoría incluye la categoría madre (por ejemplo, "Beauty & Fitness"); si no, hay marcas grandes que se quedan afuera.
- Los ingresos del radar de lanzamientos salen redondos (precio × unidades enteras): úsalos como orden de magnitud.
- `get_landing_page` y algunos endpoints piden plan Business; si fallan, entrega la URL y el conteo.
- Una marca puede tener gemelas o clones con la misma landing y el mismo copy; en los países de destino aparecen clones que traducen el copy literal o usan el nombre de la marca.
- El alcance y el gasto salen del registro de transparencia de la UE: confiables para marcas europeas y muy subestimados para EE. UU. y Latinoamérica. Fuera de la UE ordena por anuncios por creativo, días e impresiones de transcripciones.
- Alcance (registro UE) e impresiones (transcripciones) son métricas distintas: compáralas solo dentro de cada una.
- Las transcripciones pueden venir mal transcritas: si un guion no se entiende, dilo y no lo uses como ganador.
- Kalodata solo ve TikTok Shop, y en algunos casos corre en la computadora del usuario: si no responde, dilo y sigue con TrendTrack.

## Costos de referencia

Una investigación completa cuesta unos 400 a 650 créditos de TrendTrack: la etapa 1 cuesta unos 180 a 220 (más si hay que buscar competidores), la 2 unos 70, las etapas 3 a 6 juntas unos 170, y cada país adicional en la etapa 6 suma unos 50. Para ahorrar: pide 10 resultados en vez de 20, mide ángulos con `limit=1`, no repitas búsquedas, usa Kalodata para la criba barata y recomienda una marca por chat.

## Limitaciones que siempre hay que declarar

- El alcance y el gasto de TrendTrack son del registro de la UE (ver trampas).
- La búsqueda por copy no lee lo que se dice en el video: un ángulo puede estar en cientos de videos y aparecer en pocos copys.
- TrendTrack no separa ingresos por producto.
- Si la marca es nueva, "el anuncio más longevo" tiene techo: dilo.
- Anuncios con muchos días al aire pero alcance mínimo no son ganadores.
- Las landings muchas veces no se pueden abrir: entrega el título y la URL.
- El tipo de vendedor es una lectura probable.

## Riesgos que hay que señalar

Promesas de salud (curar, revertir daño de un órgano, eliminar parásitos, bajar X kilos, presión arterial), promesas cosméticas absolutas ("elimina la celulitis"), expertos con nombres no verificables o páginas con nombre de doctor, segmentación por atributos personales (raza, salud), contenido sexual explícito, normalización del alcohol y productos dirigidos a niños. Preséntalos como dato del mercado y sugiere la versión defendible ("ayuda a la sensación de…", "mejora la apariencia de…"), nunca como plantilla para copiar.
