# Método de copy del usuario (Joaquín Buelvas)

Cómo escribe él los textos que venden. Lo lee el cerebro de copy (`app/server/lib/copy/`, `tarea-copy.md`) y lo hace
cumplir el detector (`lib/copy/detector.js`, prueba `app/herramientas/probar-copy.mjs`). Manda sobre el manual de
Mayaverra y sobre el criterio de la IA. Dueño: AG-copy (cuenta B). Última actualización: 2026-12-02.

## 0. Orden de prioridad

1. **Las 5 reglas del 2026-12-02** (sección 1): mandan sobre todo lo demás.
2. Sus reglas de siempre (sección 2).
3. El método Mayaverra (`mayaverra-manual.md`) para variar un lote y las referencias ganadoras (`../referencias-ganadoras.md`).
4. Lo que todavía no confirmó (sección 5) va con la opción por defecto hasta que responda.

## 1. Las 5 reglas del 2026-12-02 (prioridad)

| # | Dónde | Regla | Cómo la revisa el detector |
|---|---|---|---|
| 1 | **Imágenes de pauta en Meta** (`destino: 'imagen'`) | Cada título nace de UN punto de dolor específico y va directo al ángulo de la campaña. Prohibidos los genéricos: si serviría para cualquier producto, se descarta. | `dolor`: el respaldo cita un D y el texto o la imagen lo nombran. `angulo`: con `angulo_campana`, todas las opciones van a ese ángulo (lo que varía es el dolor). `generico`: igual que antes. |
| 2 | **Imágenes de la landing** (`destino: 'imagen_landing'`) | Cada una trabaja beneficio principal + tiempo de transformación + deseo central del avatar. | `tiempo` y `deseo_central` (el del bloque «para el copy», o los deseos S). No lleva oferta. |
| 3 | **Títulos de la landing** (`destino: 'landing'`) | Cada título lleva una propuesta de valor y un deseo del avatar. Lo más destacado va en **negrita** (`**…**`). | `negrita`: al menos una parte en negrita, cerrada, y nunca el título entero. Sigue pidiendo `tiempo` y `deseo`. |
| 4 | **Reseñas** (`destino: 'resena'`) | Con frases reales de clientes de Reddit, Amazon, TikTok, eBay y similares, sacadas del bloque «para el copy» de AG-investigacion. No se inventan. | `resena`: cita un F «respaldado» con fuente pública y lo trae palabra por palabra (se puede recortar alrededor, no cambiar). Sin frases reales, la tarea se bloquea y lo dice. Hay tantas reseñas como frases reales. |
| 5 | **Referencia** | `mis_archivos/guia-maestra-landing-joaquin-buelvas.html`: 8 deseos básicos, lenguaje del cliente, fluidez y congruencia con el anuncio. | La tarea la lee si existe. Cada opción dice en `deseo_basico` de cuál de los 8 tira. |

**Los 8 deseos básicos** (como los nombra la app en `deseo_basico`; confirmar contra su guía cuando esté en el repo):
`vivir_mas` (sobrevivir, disfrutar la vida), `comer_beber`, `sin_miedo_ni_dolor`, `atraer_pareja`, `comodidad`
(condiciones de vida cómodas), `ganar_estar_a_la_altura`, `proteger_a_los_suyos` y `aprobacion_social`.

**Lenguaje del cliente:** las frases (F) y la jerga del bloque «para el copy» se usan tal como las dice la gente; la
lista `evitar` (no_decir → decir) se respeta.

**Fluidez y congruencia:** la landing repite la promesa del anuncio que trajo a la persona; cada texto lleva al
siguiente sin saltos (anuncio → landing → WhatsApp con la misma promesa, el mismo dolor y el mismo tiempo).

## 2. Sus reglas de siempre

- Titulares **afirmativos** que apuntan al deseo; nada de ganchos con pregunta (las preguntas de la investigación se
  reescriben como afirmación).
- Fórmula de la promesa: **beneficio principal + tiempo de transformación + deseo central**
  («Glúteos redondos y firmes» + «en 4 semanas» + «para lucir tus jeans con seguridad»).
- Copy **corto, con fuerza, para celular**, con palabras sencillas del país del producto (por defecto Colombia).
- En los creativos va resaltado, sin exagerar, el bloque **«Tratamiento completo x3 $[precio]»** con el precio real.
- Todo título sale de la investigación (dolor, deseo o frase real del cliente) y **de cada título sale una imagen que
  muestra literalmente lo que promete** (`instruccion_visual`: quién, qué se ve, dónde, emoción).
- Nunca: «cura», «para siempre», «milagro», kilos inventados, avales, señalar el cuerpo de quien mira («tu grasa»),
  «garantizado» o «100 %» sin garantía real.

## 3. Cómo cambia el copy según dónde va

| Dónde | Título | Subtítulo / cuerpo | Oferta |
|---|---|---|---|
| Imagen de pauta | Gancho de 2 a 7 palabras, en mayúsculas, que nombra el dolor o lo que se ve cuando se va | 8 a 16 palabras: beneficio + tiempo + deseo central | Bloque x3 resaltado |
| Imagen de landing | Beneficio principal | Tiempo de transformación + deseo central del avatar | No |
| Título de landing | Propuesta de valor + deseo, con lo destacado en **negrita** (hasta 10 palabras) | Beneficio + tiempo + deseo, si el título no los tiene todos | Solo hero y oferta |
| Reseña | La frase real del cliente, sin cambiarla | De dónde sale («Reseña en Amazon»), sin nombres inventados | No |
| WhatsApp | Primera línea como asesora, de tú | Cuerpo corto (hasta 40 palabras) con las palabras del cliente | Precio real cuando toca la oferta |
| Gancho de video | Lo que se dice en los primeros 3 segundos | Texto en pantalla (opcional) | No |

## 4. Cómo se escribe, paso a paso

1. Leer el bloque «para el copy» (`paraCopyDe(productoId)` de AG-investigacion; el cerebro lo recibe tal cual en
   `investigacion`): avatar, deseo central, dolores ya ordenados por prioridad, deseos, frases, tiempos, jerga y qué evitar.
2. Pauta: tomar el ángulo de la campaña y escribir un título por dolor, empezando por el de prioridad 1.
3. Escribir la promesa con su tiempo (el del bloque `tiempos` o el del tratamiento x3) y el deseo central.
4. Elegir el deseo básico del que tira y escribir la instrucción visual que muestra literalmente la promesa.
5. Pasarlo por el detector; lo que falla se corrige o se descarta.

## 5. Sus respuestas (2026-12-02, hilo AG-copy)

| Tema | Lo que dijo | Cómo lo aplica la app |
|---|---|---|
| Con qué arranca un título | En **pauta de Meta**, con el punto de dolor específico del ángulo, aterrizado («NO ES GRASA. ES AGUA»). En **landing**, con beneficio principal + tiempo + deseo. La **frase de la clienta**, en reseñas y testimonios. Nada genérico. | Regla 1 (`dolor`) y regla 3; reseñas con regla 4 |
| Cómo le habla | **De tú** en los titulares. En reseñas **habla ella** (primera persona), con frases reales de Reddit, Amazon, TikTok o eBay. | Tarea |
| Palabras de Colombia | **cola**, **barriga**, **hinchazón**. **Nunca «nalgas»** (ni «nalga»). | El detector rechaza «nalga(s)» |
| Promesa | **Con número solo cuando tiene el dato**; si no, **suave** con su tiempo («desde la semana 3 muchas notan…»). Nunca: **cura, milagro, elimina, quema grasa, adiós a**. | `promesa`: cifras (cm, tallas, %) que no están en la investigación y esas palabras |
| Qué muestra la imagen | En **pauta**, el **momento del dolor o de la emoción**. En **landing**, beneficio + tiempo de transformación + deseo central. **Nunca antes y después de la misma persona** (Meta lo rechaza). | `visual` rechaza «antes y después» |
| WhatsApp | **Solo preguntas para cerrar** (ciudad, unidades). | `pregunta`: solo en el paso de cierre y sobre ciudad, dirección o unidades |
| Primer título de la landing | **La misma promesa del anuncio**, como propuesta de valor, con lo más destacado en **negrita**. | `congruencia` (con `promesa_anuncio`) y `negrita` |
| Producto para la tabla | **Aguaje Complex** (`app/herramientas/datos-prueba/copy-tabla-aguaje.json`). | Falta el precio real del x3 |

**Esto cambia el manual de Mayaverra:** en esta app no van fotos de antes y después de la misma persona, y la promesa
no es «agresiva» por defecto: lleva número solo con dato. Lo demás del manual (fijar producto, oferta y enemigo, y
variar el resto) sigue.

**Aguaje Complex** (`mis_archivos/preferencias.md`): en las imágenes se ve solo el frasco cerrado, nunca cápsulas
sueltas. El texto sí puede decir «cápsulas».

**Falta todavía:** sus 3 títulos que vendieron y 3 que no, y el precio real del tratamiento x3 de Aguaje Complex.
