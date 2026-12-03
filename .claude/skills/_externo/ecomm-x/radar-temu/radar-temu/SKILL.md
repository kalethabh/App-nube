---
name: radar-temu
description: 'Radar Temu: lee en TrendTrack los productos que Temu testea y escala con videos en Meta, mide la competencia en español por país, busca precio en Alibaba y en el catálogo de proveedor del usuario, y entrega una página de tarjetas. Úsala SOLO cuando el usuario mencione Temu: "radar Temu", "corre el radar Temu", "qué está testeando Temu", "productos de Temu". No la uses para Amazon ni Helium 10, para suplementos o belleza de laboratorio, para crear una marca ni para vigilar competidores: esas son otras investigaciones.'
---

# Radar Temu

Temu prueba productos nuevos todos los días con creativos en video en Meta y escala los que funcionan. Este radar lee esas pruebas en TrendTrack, encuentra los productos que Temu está empujando, revisa si alguien ya los vende con respuesta directa en español en los países del usuario y entrega una página con una tarjeta por producto.

## Separación de otras investigaciones

Este radar es independiente. No mezcles sus resultados con otras investigaciones de producto (radares de Amazon, de laboratorio, vigilancia de competidores) ni leas o escribas sus archivos.

- Trabaja solo en la carpeta `radar-temu/`. El historial se llama `radar-temu-historial.csv` y la página se titula "Radar Temu".
- Si guardas productos en TrendTrack, usa solo el tablero "Radar Temu" (créalo si no existe, con permiso). No agregues nada a otros tableros.
- No cruces estos productos con hallazgos de otras investigaciones de la misma conversación, salvo que el usuario lo pida.
- Recomienda al usuario correr el radar en un proyecto de Claude propio llamado "Radar Temu", para que sus conversaciones no se mezclen con el resto de su trabajo.

## Qué necesita el usuario

- **TrendTrack conectado** (conector de TrendTrack en Claude) con créditos. Cada anuncio traído del Brandtracker cuesta 1 crédito y cada anuncio de `search_ads` cuesta 1,5.
- **Claude in Chrome** (recomendado): para ver las miniaturas de los videos, abrir Temu y buscar en Alibaba. Sin Chrome el radar funciona, pero más productos quedan "por confirmar" y sin precio de Alibaba.
- **Catálogo de proveedor** (opcional): por ejemplo, el catálogo de dropshipping de Effi u otro, con la sesión iniciada en Chrome.

Si falta TrendTrack, dilo en una frase y no sigas: es la fuente de todo el radar.

## Paso 0. Configuración (una pregunta, al inicio)

Pregunta en un solo mensaje (con AskUserQuestion si está disponible) y usa los valores por defecto si el usuario no responde:

1. **Países de destino** donde vende (ejemplo: CO, MX, GT). Por defecto: preguntar; si no responde, todos los países de habla hispana.
2. **Exclusiones**. Por defecto: solo ropa (prendas de vestir). Calzado, bolsos, mochilas y textil de hogar se mantienen.
3. **Presupuesto de créditos de TrendTrack** para la corrida. Por defecto: 150 (unos 120 anuncios de Temu y la competencia de los 10 productos principales).
4. **Ruta**: dropshipping, importación desde Alibaba o ambas. Por defecto: ambas.
5. **Catálogo de proveedor** para el paso final: ninguno, Effi u otro (pide la dirección web del catálogo).
6. **Logo** para la página (opcional): si el usuario adjunta uno, úsalo.

Antes de gastar créditos, llama `check_credits` y di cuánto va a costar la corrida. Si el saldo no alcanza, propón un presupuesto menor.

## Paso 1. Encontrar a Temu en el Brandtracker

- `list_tracked_brands` (paginando) y busca una marca cuyo nombre contenga "Temu". Guarda su `brandtracker_id`.
- Si no está, pide permiso y agrégala con `add_to_brandtracker` usando `domain: "temu.com"`. Explica que TrendTrack puede tardar en traer historial: la primera corrida tendrá menos datos.

## Paso 2. Traer los anuncios de video de Temu

Usa `get_brandtracker_scaling_ads` con `brandtracker_id`, `all_facebook_pages: true`, `media_type: "video"`, `status: "active"`, `search_in: "url"`, `query: "goods_id"` (así solo entran anuncios que llevan a un producto concreto) y `limit: 20`, paginando con `page`. No uses `max_ads_per_brand`: recorta los resultados.

Haz dos pasadas y reparte el presupuesto entre ellas:

- **Lanzamientos**: `created_after` = hoy menos 3 días, `ad_rank_sort: "current_rank"`. Son las pruebas nuevas.
- **Escalando**: `ad_rank_sort: "rank_delta"`, `ad_rank_window: "7d"`, `min_rank_delta: 100`. Son las pruebas que Temu ya está empujando.

Reglas de lectura del anuncio:
- En la URL de destino, `goods_id=<número>` identifica el producto. Enlace al producto: `https://www.temu.com/goods.html?goods_id=<número>`.
- `subj=feed-un` significa creativo hecho para ese producto (`tipo: "propio"`); `subj=dpa-un` es anuncio de catálogo (`tipo: "catalogo"`), que pesa menos.
- `locale_override` o la moneda indican el mercado.
- Enlace a la Biblioteca de Meta: `https://www.facebook.com/ads/library/?id=<número del anuncio sin "facebook_">`.
- El alcance y el gasto solo existen para audiencias de la Unión Europea. Para el resto se usan los días al aire, la subida de posiciones (Ad Rank) y los duplicados.

Guarda cada anuncio normalizado en `radar-temu/anuncios.json` con los campos que pide `scripts/score.py`.

## Paso 3. Agrupar y puntuar

Corre `python3 <carpeta de la skill>/scripts/score.py radar-temu/anuncios.json radar-temu/candidatos.json [radar-temu/radar-temu-historial.csv]`. El puntaje es:
- creativo propio nuevo (3 días o menos): +2;
- +1 por cada creativo, página o mercado extra;
- subida de posiciones en 7 días de 100, 300 o 700: +1, +2 o +3;
- días al aire de 7, 14 o 30: +1, +2 o +3;
- 5 o más duplicados: +2;
- alcance en la UE creciendo: +1;
- +2 por cada corrida anterior en la que ya apareció (si hay historial).

Saca los productos que caen en las exclusiones del usuario (`ropa_probable` es solo una pista: confírmalo al identificar el producto). **No descartes nada más**: ni por precio, ni por categoría, ni por tamaño. El juicio sobre si le conviene al usuario va en el texto de la tarjeta, no como filtro.

## Paso 4. Identificar cada producto

Para cada candidato, en orden de puntaje y hasta donde alcance el presupuesto:
- Mira la miniatura (`thumb`) en Chrome: abre la imagen y haz una captura reducida (escala 0,4). Desde la terminal estas imágenes suelen estar bloqueadas; por eso se usa Chrome.
- Si la miniatura no basta, abre el enlace de Temu del producto en Chrome y lee el título.
- Pon un nombre claro en español. Si no se puede saber qué es, márcalo "por confirmar" y sigue: no inventes.
- Guarda la captura recortada como `radar-temu/salida/img/<goods>.jpg` para que la tarjeta la muestre.

## Paso 5. Competencia en español, país por país

Por producto, usa `search_ads` con 2 o 3 palabras clave en español (cómo lo buscaría un comprador, no el título de Temu), `ad_languages: ["es"]`, `sort_by: "relevance"` y `limit` de 5 a 10. No uses `reachDelta7d` aquí: esconde a los competidores pequeños.

Mide la saturación **por cada país de destino por separado** (`ad_countries: {include: ["CO"]}`, etc.), nunca como un promedio regional: que algo esté saturado en México no significa que lo esté en Colombia.

Clasifica cada producto:
- **Océano azul** (`azul`): no aparece nadie vendiéndolo con respuesta directa en español en los países del usuario.
- **Mecanismo nuevo** (`meca`): hay competencia en la categoría, pero este producto resuelve el problema de otra forma.
- **Competido** (`comp`): ya lo venden tiendas de respuesta directa en español.
- **Sin contraste** (`sin`): marca de terceros, producto de gran formato, temporada que se acaba o producto por confirmar.

Anota hasta 5 competidores por producto con nombre, días activo, idioma, enlace al video o imagen, landing y Biblioteca de Meta.

## Paso 6. Precio en Alibaba (si la ruta incluye importación)

En Chrome abre `https://www.alibaba.com/trade/search?SearchText=<términos en inglés>` y lee el texto de la página. Anota el rango de precio, el pedido mínimo y 2 o 3 proveedores con sus años y su calificación. **Si aparece un CAPTCHA, no lo resuelvas**: deja el enlace de búsqueda en la tarjeta y sigue con el siguiente producto.

## Paso 7. Catálogo de proveedor (opcional)

Solo si el usuario eligió un catálogo y tiene la sesión iniciada en Chrome. Solo se lee: no vincules, no compres y no cambies nada.

- **Effi**: el conector de Effi no incluye el catálogo de dropshipping, así que se usa Chrome. La búsqueda es `https://effi.com.co/app/articulo_dropshipping?descripcion=<palabra>`. Cada resultado tiene un título `h4.product-title` y, dentro del mismo `.panel-body`, el proveedor, el stock, las ventas, el costo y el precio sugerido. Para muchas búsquedas, usa `fetch` desde la propia página con varias solicitudes en paralelo, guarda el resultado en una variable y léelo por partes (el resultado directo se corta). Busca 2 a 4 sinónimos por producto, porque los nombres del catálogo son genéricos.
- **Otro catálogo**: haz lo mismo con su buscador.

Clasifica cada producto como `igual`, `parecido`, `no` o `sinid`, con hasta 3 artículos (nombre, proveedor, costo, sugerido, stock, ventas) y el enlace a la búsqueda. Es una aproximación por nombre: dilo en el resumen.

## Paso 8. Armar y entregar la página

Escribe `radar-temu/productos.json` con `meta` y `productos` (formato abajo) y corre:

```
python3 <carpeta de la skill>/scripts/build.py radar-temu/productos.json radar-temu/salida/
```

Publica `radar-temu/salida/` (index.html, img/ y el logo si hay) como artefacto si la herramienta existe; si no, entrega el archivo. Las 3 apuestas principales van con `"top": true` y salen primero. Las demás se ordenan por cuadrante y puntaje.

### Formato de cada producto

```json
{
  "goods": "601099646245048", "ad": "facebook_1513287753949140",
  "media": "<url del mp4>", "video": true, "page": "Globin gunong", "market": "EE.UU. (USD)",
  "name": "Pantuflas de horma ancha", "grp": "azul", "why": "calzado; nada en español",
  "puntaje": 7, "top": false,
  "stats": [["2 días","al aire"],["+450","posiciones en 7 d"],["1","duplicados"],["—","alcance UE"]],
  "read": "Lectura de experto en 3 o 4 frases: qué problema resuelve, por qué Temu lo empuja, riesgos y la ruta sugerida.",
  "ali": "Rango de precio y proveedores", "aliurl": "<búsqueda en Alibaba>",
  "comptitle": "Competencia en español (CO: 0 · MX: 3)",
  "comp": [{"who": "Tienda → producto", "meta": "Video · 63 días activo · MX", "media": "<url>", "video": true, "land": "<url>", "ad": "facebook_123"}],
  "catalogo": {"estado": "parecido", "nota": "Qué hay y qué falta", "url": "<búsqueda en el catálogo>",
               "items": [{"nombre": "...", "proveedor": "...", "costo": "74.000", "sugerido": "109.900", "stock": 93, "ventas": 907}]}
}
```

`meta` lleva `fecha`, `h1` (el hallazgo principal en una frase, por ejemplo "Radar Temu: 11 de 34 videos no tienen competencia visible en español"), `intro`, `figs` (pares [número, texto]), `foot` (cómo se calculó el puntaje) y `logo` (opcional).

## Paso 9. Historial (opcional)

Si el usuario quiere seguir los productos día a día, agrega una fila por producto a `radar-temu/radar-temu-historial.csv` (fecha, goods_id, nombre, cuadrante, puntaje, días al aire, subida de posiciones, duplicados, enlace a Temu, video) y pásalo a `score.py` en la siguiente corrida.

## Cierre

En el chat: el hallazgo principal, las 3 apuestas con una línea cada una, cuántos productos quedaron por confirmar y el costo real de la corrida, sumando los créditos de cada llamada (no restes saldos: el saldo cambia por otros usos de la cuenta).

## Reglas

- Nunca resuelvas CAPTCHAs ni escribas contraseñas. Si un sitio pide iniciar sesión, pídeselo al usuario.
- En TrendTrack, en los catálogos y en Alibaba solo se lee. Agregar Temu al Brandtracker requiere permiso.
- Resultados completos: no filtres hallazgos por encaje con la operación del usuario, solo por sus exclusiones.
- Los enlaces de los creativos deben abrir el video (`media` .mp4), no la miniatura.
