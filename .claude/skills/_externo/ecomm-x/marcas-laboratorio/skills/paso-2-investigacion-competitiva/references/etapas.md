# Etapas de la investigación

Detalle de cada etapa. Las reglas y el formato de entrega están en el SKILL.md.

### 0. Arranque (solo en la etapa 1)

- Extrae el `shop` del link de TrendTrack, si lo hay.
- Pregunta los países de destino si no los dio el usuario (regla global 3).
- Búsqueda de competidores por problema sin filtros (regla global 4): `search_shops` con `query=<problema en inglés>`, `sort_by=estMonthlySales`, limit 10; `search_advertisers` por el problema; `find_similar_shops` de la marca. Revisa también Kalodata (`product_rank` con `keyword=<problema>`, región US o GB): es muy barato (≈0,2 créditos).
- `brief_competitor` con el shop ID: tráfico, ingresos, unidades, anuncios activos, catálogo, creativos top.
- Revisa si la marca está en el brandtracker (`list_tracked_brands`). Si no está, **pide permiso** para agregarla (`add_to_brandtracker`, 1 crédito) y explica que sin eso no hay transcripciones de los guiones.
- Busca gemelas y clones de la marca: `search_ads` con frases exactas del copy y con el handle de su landing.
- Si el usuario indica un producto puntual, enfoca todo en ese producto.

### Etapa 1 · Investigación maestra (11 secciones)

1. **Panorama competitivo.** Ficha de la marca (ingresos 30 d, unidades, precio por unidad, tráfico y crecimiento, anuncios activos e históricos, páginas que pautan, catálogo con precios). Tabla de competidores con el líder de cada canal. Di quién es el competidor real: muchas veces no es otra marca del mismo producto, sino otra solución al mismo problema.
2. **Familias de creativos ganadores** (A, B, C…), cada una con su lógica y su pico de volumen.
3. **Desglose de 5 o 6 anuncios top:** gancho en inglés con traducción, ángulo, estructura, avatar, cifras, link e ID. Ordena por evidencia de escala (anuncios por creativo, días, alcance), no por las impresiones de un anuncio suelto.
4. **Patrones:** la estructura del guion paso a paso y las frases que se repiten.
5. **Sofisticación del mercado** (escala de Schwartz 1–5): de la marca, del mercado de origen y de cada país de destino, por separado.
6. **Estáticos:** proporción imagen/total (si el conteo es confiable) y los estáticos más fuertes con link.
7. **Embudo y landings:** tabla de destinos (URL, anuncios, promesa traducida, ángulo). `lookup_filter_ids` con `type=landing_pages` y `scope_domain` da las landings con su conteo de anuncios.
8. **Oferta, precio y retención:** precio, packs, regalos, garantía, escasez, suscripción. Contrasta lo que dicen los anuncios con la etiqueta o la página (dosis, garantía, cifras de prueba social).
9. **Mapa de formatos por canal:** ventas por presentación (gotas, cápsulas, polvo o sobres, gomitas, té, parche, crema, etc.) en TikTok Shop (Kalodata) y conteo de anuncios por formato en Meta, en el origen y en cada país de destino. Nunca concluyas qué formato gana con un solo canal.
10. **Mapa de oportunidades:** 5 o 6, cada una con su evidencia.
11. **Plan de ejecución:** top 10 hooks (inglés y español) y una secuencia de prueba de 3 semanas.

### Etapa 2 · Ganadores: solo evidencia de escala

Prioriza: más días al aire, más anuncios por creativo o guion, más iteraciones de gancho, versiones redimensionadas, concepto en estático y video, relanzamientos (otra página, otro dominio, otra fecha). Ignora guiones de prueba.

Criterio de ganador (decláralo al inicio): al menos 3 de estas 5 señales: alcance o impresiones altos; varios anuncios del mismo guion o creativo; varios ganchos sobre el mismo cuerpo; versión estática y en video; relanzamiento después de semanas. Descarta guiones con muchos anuncios y casi cero impresiones (ruido de prueba), anuncios longevos con alcance mínimo y dramas de un solo anuncio sin repetición (van a "futuros ganadores"). Escanea los creativos más longevos con `scan_ad` (collation_id): da el gancho del video y el número de anuncios del creativo.

Para cada ganador (6 a 8):
- Evidencia en cifras (impresiones o alcance, anuncios, días, fechas, estático y video sí o no, relanzado sí o no).
- Gancho en inglés con traducción.
- La estructura exacta como secuencia de pasos.
- La razón psicológica de su escala.
- Los ganchos probados sobre el mismo cuerpo, con traducción.
- Links e IDs.

Después:
- Tabla de lo que nunca cambia frente a lo que prueban.
- La razón psicológica de fondo común a todos.
- Reporte de patrones y evolución de la marca en el tiempo.
- Sofisticación del mercado.
- Futuros ganadores probables: tabla con concepto, señal temprana con dato y fecha, y por qué podría ganar.

### Etapa 3 · Base de hooks

Extrae los hooks de la marca **y de los competidores del mercado**. Usa las transcripciones del brandtracker y búsquedas por crecimiento de 7 días.

12 categorías: miedo, curiosidad, contrarian, autoridad, consciente del problema, consciente de la solución, consciente del producto, muy consciente, vanidad, identidad, aspiración, urgencia.

Para cada hook (apunta a 40–50):
- Texto original y traducción.
- Fuente y evidencia: marca, número de anuncios, impresiones o alcance, fechas, ID.
- Etapa de conciencia, gatillo emocional y avatar.
- Por qué funciona.
- **Saturación en el origen y en cada país de destino** (alta, media o baja), medidas por separado.
- Versión mejorada y modernizada en español.

Entrégalo en la página con filtros: fuente (marca o competidores), categoría, saturación y país. Después, en texto y tablas: los más repetidos, los más escalables, los más probablemente fatigados (indicando en qué mercado) y los estilos emergentes, con dato y fecha.

### Etapa 4 · Mapa de saturación de ángulos

Mide el mercado, no solo la marca: cuenta anuncios activos que combinan la palabra del producto con cada ángulo (`keyword_mode=all`, `limit=1`, ≈2 créditos). Hazlo en el origen y en cada país de destino por separado. Declara que la búsqueda lee el copy, no el video, y marca los conteos inflados.

Identifica: ángulos sobreusados, ángulos frescos, impulsores emocionales poco usados, avatares sin explotar, claims sobreusados, posicionamiento débil que todos repiten y estilos visuales que se están gastando.

Después: oportunidades contrarias con una frase de ejemplo, posicionamiento de océano azul, mecanismos nuevos (marcados como hipótesis que hay que sustentar), estructuras narrativas nuevas, direcciones visuales nuevas y arquetipos de creador nuevos.

Cierra con tu lectura crítica: las 2 o 3 apuestas con mejor relación entre oportunidad y riesgo, y lo que no harías.

### Etapa 5 · Avatares

Para cada avatar del mercado (6 a 9): nombre descriptivo, frase en su voz, perfil (edad, situación, dolor, deseo), producto o ángulo que le habla, ganchos que lo atrapan, evidencia (anuncios, impresiones, fechas), volumen, momento (creciendo, estable, desacelerando, emergente) y saturación en el origen y en cada país de destino.

Ordénalos en un ranking: saturados en rojo, en crecimiento en ámbar, vírgenes o emergentes en verde. Termina con una tabla resumen por señal. Incluye los avatares locales que aparezcan en la etapa 6 aunque no existan en el origen. Aclara que TrendTrack no da demografía: los avatares se deducen del copy, los ganchos y las landings.

### Etapa 6 · Validación por país

Un análisis **por cada país de destino**, nunca un promedio regional. Solo se quiere saber si ya existen ofertas con ángulos similares; sin análisis operativo (contra entrega, logística, márgenes) salvo que lo pida.

**Búsqueda.** `search_ads` con `ad_countries={"include":["<ISO del país>"]}`, en el idioma local, con los términos del problema, la solución, el mecanismo y los hooks principales, traducidos como los diría la gente. Para el estado del mercado combina tres órdenes: `mostDuplicates`, `newest` y `min_days_running=30` (con `sort_by=longestRunning`).

1. **Cruce completo.** Clasifica cada elemento de las etapas 1 a 5 como ya existe, parecido, no existe o sin verificar: cada ganador de la etapa 2, los hooks y estilos de la etapa 3 (incluidos los emergentes), los ángulos y contrarians de la etapa 4, cada avatar de la etapa 5, y los ángulos o avatares locales que no estaban en la investigación original.
2. **Competencia directa frente a alternativas.** Directa: el mismo tipo de producto. Alternativas: otras soluciones al mismo problema (aparatos, clínicas, prendas, otros suplementos). Solo la directa cuenta para decir que un ángulo "ya existe".
3. **Evidencia de cada caso que existe:** marca y producto, texto del anuncio (traducido si no está en español), fecha de inicio y días al aire, número de versiones, link al anuncio (Media URL) con su ID, y link a la landing (o "WhatsApp, sin landing").
4. **Permanencia (columna principal):** prueba (menos de 2 semanas), sostenido (1 a 3 meses), consolidado (más de 3 meses o con relanzamientos). Un hueco ocupado solo por pruebas sigue siendo un hueco.
5. **Tipo de vendedor (opcional):** dropshipping probable, clon probable, marca probable o no se puede saber. Señales: subdominio myshopify, el mismo producto en varias tiendas, páginas con nombres de persona o de doctor que rotan, copy copiado de la marca original, uso del nombre de otra marca.

**Conclusión de oportunidad, por país:**
- Veredicto (viable, viable con condiciones o no viable) y por qué, en una frase.
- Tabla de lo que sigue libre frente a lo que está ocupado por competidores consolidados.
- Sofisticación local por subcategoría frente al origen.
- Hipótesis de hueco (H1, H2…), cada una con evidencia y riesgo, más dónde no entrar.
- La combinación recomendada para llegar primero: ángulo, mecanismo, avatar y gancho, un paso por delante del mercado, no dos.
- Ventana de tiempo según los imitadores que ya están probando.
- Limitaciones.
