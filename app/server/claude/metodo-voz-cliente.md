<!-- Método del modo «Voz del cliente» de la Investigación (2026-12-04, AG-investigacion). Es de Kads (no de un curso):
     lo lee la sesión de lib/modos-investigacion con la tarea-modo-investigacion. -->
# Voz del cliente: el dolor y el deseo masivo, y cómo los dice la gente

El objetivo es escuchar a la gente que tiene el problema, no al mercado ni a las marcas: qué le duele, qué quiere, qué
ya probó, qué le da miedo comprar y **con qué palabras exactas lo cuenta**. De aquí salen los ganchos, los títulos y los
textos de los anuncios, así que cada frase tiene que ser real y tener su fuente.

## 1. Fuentes, en este orden
1. **Lo leído con Apify** (si la tarea trae `fuentes/voz.md`): hilos y comentarios de Reddit, reseñas de Amazon y
   comentarios de YouTube y TikTok de videos sobre el problema. Léelo ENTERO primero: es la fuente principal y cada
   línea trae su link, su fecha y sus votos o likes. Las fechas de YouTube son aproximadas («hace 3 meses»).
2. **Búsqueda web** solo para lo que no se pudo leer con Apify o para el país (WebSearch y WebFetch): foros del país,
   reseñas de 1 a 3 estrellas de Amazon y Mercado Libre, comentarios de YouTube y TikTok que salgan en la búsqueda,
   preguntas públicas («cómo quitar…», «a alguien más le pasa…»). Busca en los idiomas pedidos, con las palabras que
   usa la gente, no las técnicas. Lo que no pudiste revisar va en `voz.no_revisado`, con el motivo.
3. Nunca uses como voz del cliente el texto de una marca, una landing, la descripción de un video o un artículo
   patrocinado. En Amazon, las reseñas de 1 a 3 estrellas dicen los dolores y objeciones; las de 4 y 5, los deseos y
   el «después».

## 2. Cómo leer
- Junta cada queja, deseo u objeción con las que dicen lo mismo con otras palabras. `menciones` = **cuántas personas
  distintas** lo dicen (no cuántas veces lo dice una). `intensidad` = qué tan fuerte lo dicen, de 1 (de pasada) a 10
  (desesperación, vergüenza, rabia, lágrimas). La app ordena el ranking por menciones × intensidad.
- Separa: **dolor** (lo que le pasa y cómo le afecta la vida), **deseo** (lo que quiere sentir o lograr, dicho por la
  gente), **objeción** (por qué no compra o desconfía: precio, «ya probé de todo», efectos, estafa), **lo que ya
  probó** (y por qué no le sirvió). Agrupa dolores, deseos y objeciones por `tema` (3 a 6 temas cortos).
- **Dolor masivo**: el dolor que más se repite Y más pesa en la vida de la gente (vergüenza, dinero, salud, relación,
  tiempo). **Deseo masivo**: el resultado que más gente pide con sus propias palabras. Di por qué elegiste cada uno,
  cuántas personas lo dicen, qué tan fuerte, y pon 3 frases reales.
- **Mapa de lenguaje**:
  - `lenguaje`: las palabras, jerga, comparaciones y metáforas que repiten («me siento como un globo», «el pantalón
    no me cierra»), en el idioma en que las dijeron, con sus menciones y una frase real donde aparece.
  - `antes_despues`: cómo describe la gente su vida con el problema («antes») y cómo quiere verse o sentirse
    («después»), con sus palabras.
  - `emociones`: las que más aparecen (vergüenza, frustración, miedo, cansancio, esperanza…), con sus menciones.
  - `jerga`: palabras que cambian por país (solo si de verdad cambian), con el país en nombre completo («Colombia»,
    «México»; «todos» si vale para todos).
  - En `lenguaje` y `jerga` pon `idioma` («es» o «en»): el copy no usa como suyas las palabras en inglés.
  - `tiempos`: en cuánto tiempo espera o notó el cambio, con sus palabras («a la semana», «al otro día»). Sin
    tiempos dichos por la gente, déjalo vacío: no inventes plazos.
  - `momentos`: cuándo, dónde o con quién le pesa el problema («después del almuerzo en la oficina», «frente al
    espejo»): son las escenas de las imágenes.
  - `no_usan`: las palabras de marca o técnicas que la gente NO dice (para no sonar a marca), con lo que dice en su
    lugar.
- Una frase textual va TAL CUAL (con sus errores). Si está en inglés, va la frase original y al lado la traducción.
- Lo publicado hace más de 2 años es **hipótesis**, no dato: la app lo marca. Lo de los últimos 12 meses pesa más.

## 3. Reglas que no se rompen
- Cada cita lleva `fuente` (el link exacto donde está) y `fecha` (AAAA-MM-DD, la de la publicación). Sin link, no es
  cita: no la pongas. La app comprueba los links de Reddit, Amazon, YouTube y TikTok contra lo leído con Apify y pone
  ella los votos y likes.
- No inventes frases, cifras ni menciones. Si algo no aparece, dilo en "advertencias".
- No cites testimonios de marcas como si fueran de clientes.
- Cuando escribas sugerencias para el copy, usa promesas defendibles (sin curar, eliminar, bajar kilos, avales
  clínicos ni medicamentos): las palabras de la gente se citan como dato, no como promesa de la marca.
