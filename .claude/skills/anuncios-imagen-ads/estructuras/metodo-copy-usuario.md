# Método de copy del usuario: el agente de copy de la plataforma

Es el método con el que la plataforma escribe el copy de **cualquier producto**. No es el copy de un producto en
particular. Lo siguen:
- el agente de copy: `app/server/lib/copy/paquete.js` con la tarea `app/server/claude/tarea-copy-paquete.md`;
- el cerebro de copy por partes: `lib/copy/index.js` con la tarea `tarea-copy.md`.

El detector (`lib/copy/detector.js`) lo hace cumplir y la prueba es `app/herramientas/probar-copy.mjs`.

Este método manda sobre el manual de Mayaverra y sobre el criterio de la IA. Dueño: AG-copy (cuenta B).
Actualizado: 2026-12-02.

## 0. Qué hace el agente

- **Entrada:** la investigación de mercado de un producto, más su oferta y su precio si vienen. La investigación puede
  llegar de dos formas:
  - el bloque «para el copy» de AG-investigacion (`paraCopyDe(productoId)`);
  - `hallazgos[]` con ids D (dolor), S (deseo), O (objeción) y F (frase del cliente).
- **Salida:** los copies de la landing y de WhatsApp:
  - **Landing:** 2 opciones de título por sección (hero, dolor, beneficios, uso y oferta), 3 imágenes y hasta 3
    reseñas.
  - **WhatsApp:** 5 mensajes (bienvenida, dolor, beneficios, oferta y cierre).
  - **`faltan_datos`:** la lista de lo que la investigación no trae.
- **Orden de prioridad:**
  1. las reglas fijas del agente (sección 1);
  2. las respuestas del usuario (sección 2);
  3. su guía maestra;
  4. el manual de Mayaverra, solo para variar.

## 1. Reglas fijas del agente (2026-12-02)

| # | Regla | Cómo la revisa el detector |
|---|---|---|
| 1 | **Todo sale de la investigación que recibe.** No usa datos de otros productos ni inventa nada. Si falta un dato, como el tiempo o el precio, escribe «[falta dato: tiempo]» o «[falta dato: precio]». | `respaldo` cita hallazgos reales. Con `faltan_datos` = tiempo, un tiempo escrito da `inventado`. Sin precio, un «$» con número también da `inventado`. El bloque de oferta queda «Tratamiento completo x3 [falta dato: precio]». |
| 2 | **Títulos de landing:** beneficio principal + tiempo de transformación + deseo central o promesa de valor. Lo más destacado va en **negrita**. | `tiempo` (o la marca de falta dato), `deseo` y `negrita`: con al menos una parte en negrita, cerrada y nunca el título entero. |
| 3 | **Imágenes de landing:** la misma estructura. El título dice el beneficio; el subtítulo, el tiempo y el deseo central. | `tiempo` y `deseo_central`. No llevan oferta. |
| 4 | **Reseñas:** solo frases reales de clientes que traiga la investigación (Reddit, Amazon, TikTok, eBay o similares), palabra por palabra y en primera persona. | `resena`. Si no hay frases reales, la parte sale vacía con «[falta dato: frases reales de clientes]». |
| 5 | **WhatsApp:** de tú, afirmativo. Solo se pregunta para cerrar (ciudad, unidades). | `pregunta`: solo se permite en el paso de cierre y sobre ciudad, dirección o unidades. |
| 6 | **Base de criterio:** `mis_archivos/guia-maestra-landing-joaquin-buelvas.html` (8 deseos básicos, lenguaje del cliente, fluidez y congruencia con el anuncio). | La tarea la lee si existe. Cada opción dice en `deseo_basico` de cuál de los 8 tira. |

**Los 8 deseos básicos.** Así los nombra la app en `deseo_basico`; hay que confirmarlos contra la guía cuando esté en
el repo:
- `vivir_mas`;
- `comer_beber`;
- `sin_miedo_ni_dolor`;
- `atraer_pareja`;
- `comodidad`;
- `ganar_estar_a_la_altura`;
- `proteger_a_los_suyos`;
- `aprobacion_social`.

## 2. Respuestas del usuario (2026-12-02)

- **Cómo le habla:**
  - de tú en los titulares;
  - en las reseñas habla la clienta, en primera persona y con sus palabras reales.
- **Con qué arranca:**
  - en la landing, con beneficio principal + tiempo + deseo;
  - el hero repite la promesa del anuncio que trajo a la persona (`promesa_anuncio`, regla `congruencia`);
  - en la pauta de Meta, con el punto de dolor específico del ángulo, aterrizado («NO ES GRASA. ES AGUA»).
- **Palabras:**
  - usa las del cliente que trae la investigación (jerga, frases y la lista `evitar`);
  - en Colombia, «cola», «barriga» e «hinchazón»;
  - nunca «nalga» ni «nalgas»;
  - nunca «cura», «milagro», «elimina», «quema grasa» ni «adiós a».
- **Promesa:**
  - con número (cm, tallas, %) solo si el dato está en la investigación o en la oferta;
  - si no, va suave y con su tiempo;
  - si la investigación dice qué no prometer (cumplimiento), no se promete.
- **Imágenes:**
  - nunca antes y después de la misma persona (Meta lo rechaza);
  - en la landing, el beneficio con su tiempo y el deseo central;
  - en la pauta, el momento del dolor o de la emoción.
- **Nada genérico:** si un texto serviría para cualquier producto, no sirve (regla `generico`).

## 3. Cómo cambia el copy según dónde va

| Dónde | Título | Subtítulo / cuerpo | Oferta |
|---|---|---|---|
| Título de landing | Beneficio + tiempo + deseo o promesa, con lo destacado en **negrita** (hasta 10 palabras) | Lo que falte de beneficio, tiempo o deseo | Bloque x3 solo en hero y oferta |
| Imagen de landing | Beneficio principal | Tiempo de transformación + deseo central | No |
| Reseña | La frase real del cliente, sin cambiarla | De dónde sale («Reseña en Amazon»), sin nombres inventados | No |
| WhatsApp | Primera línea, como asesora, de tú | Cuerpo corto (hasta 40 palabras) con las palabras del cliente | Precio real o «[falta dato: precio]» |
| Imagen de pauta (Meta) | Gancho de 2 a 7 palabras desde el dolor del ángulo | Beneficio + tiempo + deseo central | Bloque x3 (sin precio real, se bloquea) |

## 4. Paso a paso del agente

1. Lee la investigación y anota qué falta: tiempo, precio y frases reales.
2. Escoge el deseo central y un solo mecanismo o enemigo, tal como lo dice la investigación.
3. Escribe cada parte con su regla. Cita en `respaldo` los hallazgos de los que sale y nombra el deseo básico.
4. Escribe la instrucción visual que muestra literalmente lo que promete el texto, sin antes y después.
5. Pasa todo por el detector y corrige lo que falle. Lo que no tiene dato va con «[falta dato: …]».
