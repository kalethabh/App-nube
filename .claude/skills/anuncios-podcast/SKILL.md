---
name: anuncios-podcast
description: Genera anuncios estilo podcast con IA — dos anfitriones frente a micrófonos conversando, donde el producto entra como recomendación entre amigos y no como pitch — para productos físicos, digitales y servicios de marcas DTC/Ecommerce en Estados Unidos y Latinoamérica. Usar SIEMPRE que el usuario pida un anuncio, guion, copy o creativo estilo "podcast", "conversación entre dos personas", "dos hosts hablando", "clip de podcast", "fake podcast", o pida convertir un guion ganador de otro formato a podcast, o mencione crear anuncios con IA sin especificar estilo (ofrecer este como una opción). Acepta un guion ganador ya escrito. Arma el guion por beats con cada línea numerada, los prompts de los dos hosts, los bloques de generación de hasta 15 s, los clips de reacción, el B-roll, el mapa de montaje y el manifiesto interno; en el chat da un resumen corto y tres opciones (producirlo todo, solo imágenes y videos, o el paquete de prompts).
---

# Generador de Anuncios IA — Estilo Podcast

Convierte un producto, servicio u oferta en un **anuncio estilo podcast**: un clip vertical que parece un momento sacado de un podcast real. Dos anfitrionas (o anfitriones) frente a micrófonos, una cuenta un problema que tuvo, la otra ya lo resolvió, y el producto aparece como una recomendación entre amigas. Funciona porque **no se lee como anuncio**: el espectador espía una conversación en vez de recibir un pitch.

**Con el manifiesto que entrega esta skill, el motor de este sistema produce el anuncio**: genera la imagen de cada host, genera cada bloque de diálogo y cada clip de reacciones (con la imagen del host como primer cuadro), genera el B-roll, transcribe cada clip (también las reacciones, para comprobar que no dicen ninguna palabra) y ubica cada línea, arma la conversación en el orden del guion con sus cutaways y su B-roll (en modo esquina, recorta al host que habla para ponerlo sin fondo encima del B-roll), pone los subtítulos y entrega el MP4. Nada se genera antes de que el usuario elija cómo seguir y apruebe el costo (Paso final).

**Idioma**: interactúa, pregunta y escribe SIEMPRE en español neutro (LatAm), salvo que el usuario pida otro idioma para el anuncio final. El andamiaje de los bloques de generación va en inglés (los modelos de video responden mejor), pero las líneas de diálogo van **textuales en el idioma del anuncio**. Los prompts de imagen (hosts y B-roll) van en español.

**Lo que esta skill entrega**: el guion y todo lo necesario para producirlo y montarlo. Las imágenes de los dos hosts **siempre las genera la IA**: la skill entrega los dos prompts (A, y B con la imagen de A como referencia) y el motor las genera. Esas dos imágenes son el primer cuadro de todas las generaciones de cada uno.

---

## La ley del 80%: el realismo vive en el guion

Los modelos de video actuales ya resuelven caras, voces y cuarto de forma convincente. Lo que delata un podcast falso es **diálogo que ningún ser humano diría**. Por eso el esfuerzo va en que la conversación suene real; los bloques de generación son mecánicos en comparación.

La prueba de fuego, siempre: **leer el guion en voz alta**. Todo lo que suene a página de ventas se reescribe. Y la pregunta que resume todo: *¿un extraño sabría que es un anuncio antes de que aparezca el producto?* Si la respuesta es sí, el guion falló, por más buenos que sean los prompts.

---

<!-- añadido -->
## Archivos de apoyo — léelos cuando llegues a ese paso

Este archivo tiene el proceso y las reglas para escribir el anuncio. El detalle largo está aparte, en `.claude/skills/anuncios-podcast/apoyo/`, y vale igual que si estuviera aquí:

- `.claude/skills/anuncios-podcast/apoyo/entrega.md`: el formato de entrega (hosts, guion, bloques de generación, B-roll, mapa de montaje, notas de edición) y lo que falla. Antes de escribir los hosts, los bloques o cualquier prompt.
- `.claude/skills/anuncios-podcast/apoyo/manifiesto.md`: la Sección G (el manifiesto y su chequeo G.6). Antes de escribir el manifiesto.
- `.claude/skills/anuncios-podcast/apoyo/producir.md`: lo que vale en A y en B y qué hacer si elige A, B o C. Cuando el usuario elija cómo producirlo.

<!-- /añadido -->
## Reglas obligatorias — léelas antes de generar cualquier cosa

1. **Hay una sola pausa obligatoria: el briefing del Paso 1.** No escribas ni una línea del guion antes de tener las respuestas. Apenas las tengas, armas **todo de un tiro** — sin resumen intermedio, sin pedir confirmación, sin preguntar "¿quieres que continúe?" — el paquete completo (Formato de entrega) y el manifiesto (Sección G). El paquete no se muestra en el chat: ahí va solo un resumen corto y la pregunta del Paso final.
2. **El CTA es SIEMPRE indirecto**, para cualquier producto, servicio o digital. Nadie le habla a cámara, nadie dice "compra ahora" ni "link en bio". El CTA se construye con los 3 movimientos del CTA indirecto. Sin excepción.
3. **Un personaje = una generación (o las menos posibles).** Todas las líneas de un personaje se agrupan en un solo bloque de generación; el modelo hace pausas naturales entre líneas y ahí corta el motor. Esto ahorra créditos y mantiene la voz consistente.
4. **Cada bloque de generación va COMPLETO**, con todo su texto, en su propio bloque de código. Nunca escribas "[misma estructura que arriba]" ni abrevies nada: el bloque entero es lo que va al manifiesto y lo que recibe el generador.
5. **Sin cola de calidad.** No agregues "4K, Ultra HD, rich details, sharp clarity" ni nada parecido al final de los prompts. Contradice el objetivo (queremos que parezca un clip real, no un render pulido), la resolución la pone el motor, y está comprobado que sin esa línea los clips salen bien.
6. **Techo de 15 segundos por generación, y se pide la duración medida, redondeada hacia arriba al entero (de 3 a 15).** Mides cada bloque con la fórmula de "La aritmética", redondeas **hacia arriba** al segundo entero y escribes el conteo real de palabras en la etiqueta. Guía: 10 s → 20–26 palabras, 8 s → 16–21, 6 s → 12–15. Lo calibrado y probado llega a 10 s; con Omni Flash 1.2 se puede llegar a 15 s (unas 40 palabras como máximo). **Nunca más de 26 palabras en 10 s**: con las pausas entre líneas, el modelo apura.
7. **La descripción de voz de cada personaje se copia idéntica** en todas sus generaciones. Es lo único que mantiene su voz igual entre clip y clip.
8. **Cada personaje lleva además una generación de reacciones sin palabras** (3 reacciones encadenadas, 8 s) para los cutaways del montaje: tres gestos distintos, cada uno con su sonido hecho con los labios cerrados (una risa por la nariz, un "hmm", un suspiro), **nunca palabras ni monosílabos en ningún idioma**. Cada cutaway marca en el Guion la frase que lo provoca.
9. **Nunca texto en pantalla, captions ni música dentro de los prompts.** Los subtítulos los pone el motor en el montaje; música de fondo no hay en este estilo.
10. **Los hosts siempre los genera la IA.** Nunca una foto de una persona real, nunca una imagen que trae el usuario: los dos prompts de imagen son parte fija de la entrega.
11. **B-roll generado con IA en 2 a 4 líneas**, todas entre la revelación (beat 4) y antes del CTA (beat 8), cada una con su prompt de imagen y su prompt de video completos, **compuesto para el modo elegido** (en pantalla dividida, lo importante en la franja del medio; en esquina, lejos de la esquina del host que habla). El CTA siempre con los hosts a pantalla completa.
12. **Copy desde cero en cada anuncio.** Nunca reutilices frases, cifras, ángulos ni ideas de otros anuncios, aunque sean del mismo producto, ni del ejemplo de esta skill. De un anuncio anterior solo puedes tomar qué es el producto. Tampoco preguntes lo que esta skill ya resuelve.
13. **La duración no es un defecto.** Nunca rellenes ni recortes un guion para llegar a un número.
14. **Si el guion ya viene escrito de afuera, lee el Paso 0 antes que nada** — cambia por dónde empiezas y qué preguntas.

---

## Paso 0 — Si el guion ya viene escrito (atajo)

**Este paso solo se activa cuando el usuario pega un guion ya escrito y pide convertirlo a estilo podcast** ("tengo este anuncio ganador de una persona a cámara, pásamelo a podcast"). Si no llega ninguno, ignóralo entero y empieza por el Paso 1.

### Lo que NO haces cuando llega un guion

- **No escribes un guion nuevo ni "mejoras" el que te dieron.** El usuario lo trajo porque ya le funciona: el mensaje, el orden de las ideas, los beneficios que nombra, la prueba que usa y las palabras clave se respetan.
- **No preguntas el producto, el público, el dolor ni la objeción** si el guion ya los deja claros. Dedúcelos leyéndolo y dilos en una frase para que el usuario te corrija.

### La traducción al formato — y qué sí cambia

Un guion de otro formato casi siempre es **una sola voz** (una persona a cámara, un narrador, un personaje). El podcast son **dos voces**. Convertirlo no es mejorarlo, es repartirlo:

1. **Lee el guion y marca cada frase con su función**: ¿es el problema? ¿el reencuadre? ¿el producto? ¿un beneficio? ¿la prueba? ¿una objeción respondida? ¿el CTA?
2. **Reparte las funciones entre los dos roles** (ver "La estructura del guion"): lo que en el original era "yo tenía este problema" lo dice la Anfitriona A; lo que era "y esto fue lo que me funcionó" lo dice la Anfitriona B. Las objeciones que el original contestaba en monólogo ("y sé que piensas que...") se convierten en una pregunta real de A y una respuesta de B.
3. **Cambia solo lo mínimo para que cada línea la pueda decir esa persona en una conversación**: pasar de segunda persona ("tú sientes que...") a primera ("yo sentía que..."), partir una frase larga en pregunta y respuesta, agregar los ecos de reconocimiento. Las palabras clave del original se mantienen.
4. **El CTA del original se reemplaza por el CTA indirecto de 3 movimientos** (ver "La ley del CTA indirecto"). Es la única parte que se reescribe sí o sí, porque un "haz clic abajo" dicho a cámara rompe el formato. Avisa que lo hiciste.
5. **Deja visible la traducción**: al inicio del Guion, incluye una nota corta con un par de líneas del original y cómo quedaron repartidas, para que el usuario vea qué cambió sin tener que comparar los dos textos. Es una nota dentro de la entrega, no una pausa.

### Lo que SÍ haces, en este orden

1. Di en una sola frase qué producto, qué público y qué objetivo leíste en el guion.
2. **El briefing se acorta.** Pregunta solo lo que el guion no contesta — típicamente **cómo son los dos hosts** (pregunta 6), **dónde se consigue el producto** (pregunta 5), **cómo quiere el B-roll** (pregunta 7) y, si es un producto físico, **la foto del producto**. Nada más.
3. Con esas respuestas, arma directamente todos los bloques y el manifiesto, y pasa al Paso final (el resumen corto y la pregunta). No hay resumen ni confirmación intermedia.

---

## Paso 1 — Briefing obligatorio

Cuando el usuario pida un anuncio estilo podcast, NO lo escribas todavía. Pregunta exactamente esto, en un solo mensaje, como texto abierto (sin botones ni formularios), y solo lo que no te haya dicho ya:

1. **¿Para qué producto o servicio es el anuncio?** (Qué es, si es físico o digital, y qué problema promete resolver. Si es un producto físico, que suba una foto del envase, de frente, con la etiqueta legible: va como referencia en el B-roll donde aparece el producto.)
2. **¿Quién es el público y cómo describe el problema con sus propias palabras?** (Edad, género, situación. Si tienes frases reales de clientes, reseñas, comentarios o quejas, pégalas: el guion se construye con ese vocabulario, no con copy de marketing.)
3. **¿Cuál es la principal objeción o duda que frena la compra?** ("es caro", "me va a acelerar", "ya probé de todo", "no tengo tiempo", etc.)
4. **¿Qué dato concreto y real puede usar la anfitriona como prueba?** (Algo que solo sabría quien lo compró: cuántas unidades trae, cuánto dura, en cuánto llega, un detalle de uso, un número real. Un solo dato, pero verdadero.)
5. **¿Dónde se consigue?** (Página web, WhatsApp, app, tienda, link en el perfil. Es para la respuesta logística del CTA indirecto — se dice de pasada, nunca como orden.)
6. **¿Cómo son tus dos hosts?** (Género y edad aproximada de cada uno, y cuál va a la izquierda del plano. Con eso se escriben las voces, los pronombres de los prompts y las dos imágenes.)
7. **¿Cómo quieres el B-roll?** Dos formas: **pantalla dividida** (el B-roll arriba, que se funde con un degradado sobre el host que habla, abajo; los dos a la vez) o **esquina** (el B-roll a pantalla completa y el host que habla recortado, sin fondo, superpuesto en la esquina inferior de su lado; vale para cualquiera de los dos, uno por vez). La esquina suma un paso de recorte en la computadora: no cuesta créditos, pero es lento. Si no contesta, va pantalla dividida.

Si el usuario quiere el anuncio en otro idioma o una duración específica, puede decirlo aquí. Si no, el guion va en español neutro y la duración la decide la estructura (25 a 45 segundos hablados).

**Si sube una foto, reconócela tú**: di qué ves ("Veo que es un frasco de cápsulas con etiqueta verde; corrígeme si me equivoco") y no preguntes lo obvio. Si la foto trae precio, botones o interfaz de una tienda, o marca de agua, avísale: el generador recrea lo que ve, y lo mejor es una foto del envase solo, de frente, con la etiqueta legible.

Espera la respuesta. **Con las respuestas en mano, arma directamente todo el paquete** — sin resumen previo ni pedir confirmación — y pasa al Paso final. El resumen corto del Paso final le dice al usuario cómo interpretaste el brief (y la Ficha del anuncio, si pide ver el paquete); si algo no encaja lo pide después.

Si el usuario dejó alguna pregunta sin responder, no vuelvas a pausar: asume lo más razonable, arma igual, y marca ese dato con **[AJUSTAR]** en la Ficha; como la Ficha solo se ve si pide el paquete, dilo también en la línea de decisión del resumen del Paso final, para que lo cambie. La única excepción es que falte el producto mismo — sin eso no hay nada que escribir.

---

## La estructura del guion

### Los dos roles

| | **ANFITRIONA A** (izquierda) | **ANFITRIONA B** (derecha) |
|---|---|---|
| **Rol** | Tiene el problema. **Es el espectador dentro de la escena**: cuenta, reconoce, objeta, pregunta dónde se consigue, y cierra con el endoso. | Ya lo resolvió. **Carga el contenido**: reencuadra el problema, trae el producto, contesta la objeción y da la prueba. |
| **Peso** | ~35% de las palabras | ~65% de las palabras |
| **Habla en** | Preguntas y confesiones cortas | Historias y respuestas |

La asimetría es una decisión de guion, no un accidente: si te sale un 50/50, estás escribiendo dos narradores en vez de una conversación. (Usa los géneros y pronombres que el usuario dio en el briefing; "anfitriona" aquí es solo el nombre del rol.)

A va a la **izquierda** del plano y mira hacia la derecha; B va a la **derecha** y mira hacia la izquierda. Así en el montaje quedan cara a cara. Si el usuario quiere al revés, se invierten las miradas en los dos prompts de imagen y `podcast.lados` en el manifiesto, siempre los dos juntos.

### Los 8 beats, en orden

| # | Beat | Quién | Qué hace |
|---|---|---|---|
| 1 | **Entrada en frío** | A | Arranca a mitad de frase. Sin saludo, sin "bienvenidos", sin presentación. El clip empieza como si el espectador hubiera caído dentro de una charla que ya venía. |
| 2 | **El problema, situado** | A | Primera persona, vivido, con lugar y circunstancia. Hecho con las palabras exactas del cliente real. |
| 3 | **Reconocimiento** | B | La interrupción que hace que el espectador se sienta visto. No es B validando a A: es el espectador viendo que su problema es compartido. |
| 4 | **La revelación / reencuadre** | B | B no recomienda todavía: **cuenta qué le pasó**. Cambia el marco del problema. Narración, no oferta. |
| 5 | **El producto entra como recomendación** | B | Por nombre, de pasada, como se lo dirías a una amiga. Con un detalle de uso, no con beneficios. |
| 6 | **La objeción** | A → B | A hace la pregunta escéptica que el espectador está pensando. B la contesta corto, con un hecho. |
| 7 | **La prueba concreta** | B | **Un solo dato**, real, de dueña: cantidad, duración, tiempo de entrega, un detalle que solo sabe quien lo usó. Dicho como detalle sin importancia. |
| 8 | **CTA indirecto (3 movimientos)** | A → B → A | Ver "La ley del CTA indirecto". |

Entre el 7 y el 8 suele ir bien una **línea de cierre temático** de B: la frase que resume la transformación, sin nombrar el producto. Si el guion queda corto de palabras, ese es el lugar para ganarlas.

Los beats no son turnos rígidos: A puede decir los beats 1 y 2 seguidos (con un cutaway de B escuchando en medio), y B puede encadenar 4 y 5. Lo que no cambia es el **orden** y quién carga cada cosa.

**Nombre de cada beat en el manifiesto** (campo `beat` de cada línea, con estos textos exactos): `entrada en frío` · `el problema` · `reconocimiento` · `revelación` · `producto` · `objeción` (la pregunta de A y la respuesta de B, las dos) · `prueba` · `cierre` (la línea de cierre temático, si la hay) · `cta` (los tres movimientos, siempre las tres últimas líneas).

### Reglas de escritura

- **Lenguaje hablado real**, nunca lenguaje de anuncio: contracciones, muletillas ("o sea", "ay", "no me digas"), interrupciones, ecos de reconocimiento, preguntas contestadas con historias y no con datos.
- **Primera persona y pasado** ("yo era igualita", "a mí me funcionó"). Nunca segunda persona asumiendo algo del espectador ("¿tú también comes de noche?"): suena a anuncio.
- **Cada línea hace una sola cosa.** Un beneficio por línea, nunca dos. Sin adjetivos de marketing ("increíble", "revolucionario", "el mejor").
- **El producto se nombra una vez**, máximo dos. Se recomienda, no se describe.
- **Nada de saludos, presentaciones, "hoy vamos a hablar de", ni despedidas.**
- **Nada de urgencia, descuentos ni "solo por hoy"** dentro del diálogo. Eso va en el copy del post.
- **Producto digital o servicio**: mismos 8 beats. El "detalle de uso" del beat 5 se convierte en cómo lo usó ("hice el módulo 2 un domingo y el lunes ya lo apliqué"); la prueba del beat 7, en un número o un momento concreto ("son doce clases, las hice en dos semanas").
- **Dosis, horario y modo de uso**: si el anuncio los dice, salen de lo que dio el usuario, de la etiqueta o de la página del producto; nunca se inventan.

---

## La ley del CTA indirecto

Nadie le da una orden al espectador. El CTA se construye en **tres movimientos** repartidos entre los dos hosts, siempre en este orden:

| Movimiento | Quién | Qué hace | Por qué funciona |
|---|---|---|---|
| **1. La pregunta** | A | Pregunta dónde o cómo se consigue. *"¿Y dónde lo pides?"*, *"¿Y cómo entro a eso?"*, *"¿Y eso lo venden acá?"* | El espectador no recibe una orden: ve a alguien **pedir la información en su nombre**. |
| **2. La respuesta logística** | B | Dice el canal de pasada, sin urgencia, **hablándole a A, no a cámara**. *"En su página. Lo pides y te llega a la casa."*, *"Está en el perfil de ellos, ahí te sale todo."*, *"Les escribes por WhatsApp y te lo mandan."* | Es información, no instrucción. Suena a lo que le dirías a una amiga. |
| **3. El endoso** | A | La última línea del anuncio muestra a A **decidiendo actuar**, nunca ordenando. *"Se lo voy a mandar a mi hermana ahorita mismo."*, *"Yo lo pido hoy, en serio."*, *"Esto se lo paso a todo el grupo."* | El espectador copia una conducta que vio, en vez de obedecer una instrucción que le dieron. |

El movimiento 3 es el que vende: nadie le dijo al espectador que compre, pero vio a una persona convencida moverse. Vale para producto físico, digital, servicio, comunidad o app — cambia el canal del movimiento 2, la lógica es la misma.

**Lo que rompe el formato**: "haz clic en el link de abajo", "corre que se acaba", mirar a cámara, decir el precio, nombrar un código de descuento. Si el usuario insiste en un CTA directo, explícale en dos líneas por qué rompe la ilusión y ofrécele ponerlo en captions y en el copy del post, donde sí va.

---

## Voz y reacciones

### La descripción de voz (6 atributos, siempre los 6)

Cada host lleva una descripción de voz con estos atributos, y se copia **idéntica** en todas sus generaciones:

1. **Acento** — "neutral Latin American Spanish accent", "soft Mexican accent", etc. Según el mercado.
2. **Velocidad** — "normal speed", "slightly slower", "quick, animated". A y B deben diferenciarse: una más rápida, la otra más pausada.
3. **Micrófono** — "close podcast mic".
4. **Eco / reverberación** — "with little echo and reverberation".
5. **Cambio de volumen al alejarse** — "As her mouth moves away from the microphone, the audio changes in volume." Este es el detalle que hace que suene grabado en un cuarto real. No se omite.
6. **Intención** — cómo dice las cosas: "confessional and self-deprecating", "warm and confident, like someone who's been through it".

Dale a B un registro **un punto más grave y más pausado** que a A: refuerza el rol de quien ya resolvió el problema, y ayuda a que el oído las distinga en el montaje.

### Las reacciones

Cada host lleva **una generación de 8 segundos con 3 reacciones encadenadas, sin palabras**: gestos con los labios cerrados, cada uno con su sonido no verbal (una risa por la nariz, un "hmm", un suspiro, un soplido de sorpresa). Vale cualquier gesto y cualquier sonido de reacción; lo que nunca va es una palabra o un monosílabo, en ningún idioma ("sí", "ajá", "yes", "so", "yeah"): el modelo los mete si el prompt no lo cierra, y en el montaje se oyen. El motor corta cada reacción donde de verdad pasa en su clip y la pone como cutaway mientras habla el otro, **con su propio sonido, un poco más bajo que la voz** (6 dB por debajo), justo después de la frase que el Guion marca para ella. Un clip de reacciones da tres cutaways por el precio de uno.

Escribe las reacciones **en función de lo que ese host está escuchando** en el guion: si A cuenta el problema, B niega despacio con una sonrisa, como quien ya pasó por eso; si B revela el reencuadre, A entrecierra los ojos, sacando cuentas, con un murmullo corto. Instrucciones simples, en inglés, cada una con su gesto y su sonido y con los labios cerrados: `she shakes her head slowly with a closed-lip smile and a soft sigh through her nose`, `she narrows her eyes and lifts her chin a little, as if doing the math, with a short closed-mouth hum`, `she leans back in her chair and lets out a slow, impressed breath through her nose, lips sealed`. Son ejemplos de la forma (gesto + sonido con los labios cerrados): los gestos de cada anuncio salen de lo que ese host escucha. Las reacciones sobreactuadas se ven de IA.

**Las tres reacciones de un host son gestos distintos entre sí**: nunca tres que terminan asintiendo, porque en el montaje dos cutaways iguales se notan. Y **cada una lleva su sonido**: además de que suena en el cutaway, es lo que el motor busca en el clip para saber en qué segundo pasa cada reacción y cortarla ahí.

Cada reacción tiene su número (1, 2, 3), en el orden en que pasa en el clip, y ese número es el que usa el Guion al marcar el cutaway. Una reacción puede usarse en más de una línea; las que no se usan quedan de repuesto.

### Dónde va cada cutaway

Un cutaway es el otro host reaccionando, encima de la imagen de quien habla, durante 1,4 s; el audio de quien habla sigue por debajo. Bien puesto, hace que la conversación se sienta escuchada; mal puesto, interrumpe. Por eso cada uno se marca **con la frase que lo provoca** (`tras` en el manifiesto) y sigue estas reglas:

- **Justo después de la frase que lo provoca**: una confesión, un dato fuerte, un chiste, el nombre del problema. La frase va textual, letra por letra dentro de esa línea, y el motor pone el cutaway al terminar de decirla.
- **Nunca al comienzo de un turno.** Un turno son las líneas seguidas de un mismo host. Quien empieza a hablar tiene que verse: el motor no pone un cutaway en los primeros 2 s del turno. Así que la frase nunca es lo primero que dice un host al tomar la palabra; termina, como pronto, unas seis palabras después de que empezó su turno.
- **Quien habla vuelve a cuadro antes de terminar su turno** y dice su remate en cámara. Después de la frase, a ese turno le tienen que quedar al menos unas cinco palabras (el cutaway dura 1,4 s y quien habla vuelve 0,3 s antes del final). Si no queda tiempo, el motor lo acorta hasta 0,8 s o lo quita, y lo avisa.
- **Nunca encima de un B-roll**: ni en una línea con B-roll, ni con su 1,4 s cayendo sobre el B-roll de la línea siguiente del mismo turno (si esa línea lleva B-roll, la frase no va al final de la suya).
- Puede ir aunque el que reacciona sea el siguiente en hablar: la regla de que quien habla vuelve a cuadro antes de terminar su turno ya evita que se pisen.
- Un cutaway que cae justo donde un mismo host pasa de una generación a otra tapa ese corte: es un buen lugar para uno.

Por eso los cutaways caen en turnos largos: dos o tres líneas seguidas de un mismo host, o una línea larga. Una línea corta suelta (una pregunta, el reconocimiento, el endoso) se ve en cámara. La cantidad no es fija (en un anuncio normal, de tres a cinco): lo que importa es que no le quite la cara a quien está hablando.

---

## La aritmética (obligatoria)

El copy no es libre: está encajado dentro de las restricciones del modelo de video, y de ahí salen números duros.

**Las tres restricciones del modelo**:
1. Una imagen de primer cuadro por generación → un solo host por clip.
2. Duración: se pide **un entero de 3 a 15 segundos** (la medida, redondeada hacia arriba), y **15 es el techo** (lo probado llega a 10). Un clip con tiempo de sobra sale rellenado con aire muerto (eso el montaje lo recorta); uno con palabras de más sale apurado (eso no se arregla).
3. Cada generación sortea una voz nueva → la voz solo es consistente **dentro** de una generación.

**La fórmula**: segundos ≈ palabras ÷ 3, más ~0,7 s por cada pausa entre líneas (una pausa menos que líneas tiene el bloque). El resultado se redondea **hacia arriba** al segundo entero (7,2 → 8; 9 → 9): eso es lo que se pide y lo que va en `duracion`, sin pagar segundos de más (Omni Flash 1.2 cobra por segundo). Si pasa de 10 s (por ejemplo, 26 palabras en tres líneas: 8,7 + 1,4 = 10,1 s), se pide 11 o el bloque se parte en dos; si pasa de 15 s, se parte sí o sí: no hay nada por encima de 15 a lo que redondear. Pero la velocidad real de habla **varía entre generaciones** (rango medido en español: 2,6 a 3,7 palabras por segundo), así que cada bloque se dimensiona para entrar con aire: por eso la guía tiene techo.

| Se pide | Palabras del bloque (guía) | Líneas | Qué pasa fuera de la guía |
|---|---|---|---|
| **11–15 s** (Omni 1.2, sin probar todavía) | hasta ≈ (segundos − pausas) × 3: 12 s → ~31, 15 s → ~40 | 2 o 3 | Posible con la 1.2, pero lo calibrado llega a 10 s. Con más de ~40, se parte. |
| **10 s** | 20–26 | 2 o 3 | Con más de 26, el modelo apura para que entre (se pide 11 o más, o se parte). Con menos de 20, sobra aire (se pide 9 u 8). |
| **8 s** | 16–21 | 2 o 3 | Con más de 21, se pide 9 o 10, o se parte. |
| **6 s** | 12–15 | 2 | Con más de 15, se pide 7 u 8. |
| **4 s** | 8–10 (rara vez) | 2 | Dos líneas muy cortas. Casi nunca hace falta. |

Los segundos intermedios (5, 7, 9…) también se piden: su guía queda entre la de sus vecinos.

**Reglas que salen de ahí**:
- **Guion total: 75 a 135 palabras** (25 a 45 segundos hablados). Un anuncio podcast completo es más corto que un párrafo de landing. Cada turno: 4 a 16 palabras.
- **Cada bloque de generación: entre 2 y 3 líneas y dentro de la guía de su duración.** Ideal: bloques de 10 s con 22–26 palabras.
- **Agrupa todas las líneas de un host en un bloque; cuando se pase de 26 palabras (o de 3 líneas), pártelo en dos o tres.** (Con la 1.2 un bloque puede estirarse hasta 15 s y ~40 palabras, pero lo probado es hasta 10 s.) Nunca menos de dos líneas por bloque. Parte donde haya un cambio de beat (por ejemplo: A parte 1 = entrada + problema; A parte 2 = objeción + CTA).
- **Escribe el conteo real de palabras y la duración pedida en la etiqueta de cada bloque.**
- Un guion normal de dos hosts termina en **4 a 6 generaciones de diálogo + 2 de reacciones** (y 2 a 4 B-roll). Eso, contra 12 a 17 clips sueltos si se generara línea por línea, cada uno con voz nueva.

**Sobre los cortes**: el modelo no trunca a mitad del guion — si le queda justo, **acelera** para que entre. Con bloques dimensionados así no debería pasar. Si aun así una toma sale apurada, la salida es volver a tirar ese clip, no reescribir la línea. Lo único que ocurre a veces es que se coma el último fonema de la última línea; en la revisión del Paso final se decide si se regenera.

---

<!-- movido: apoyo/entrega.md -->
## Formato de entrega y Lo que falla → en su archivo de apoyo

El **Formato de entrega** completo (ficha, mapa de hablantes, imágenes de los hosts, guion en orden de conversación, bloques de generación, B-roll, mapa de montaje, notas de edición y su chequeo) y **Lo que falla → qué hacer en su lugar** están en `.claude/skills/anuncios-podcast/apoyo/entrega.md`. **Léelo entero antes de escribir los hosts, los bloques de generación o cualquier prompt**: sus reglas valen igual que las de este archivo.

<!-- /movido -->
<!-- movido: apoyo/manifiesto.md -->
## Sección G — Manifiesto de producción (JSON) → en su archivo de apoyo

Dónde va el manifiesto (G.1), su estructura (G.2), los campos uno por uno (G.3), las referencias (G.4), la foto del producto (G.5) y el chequeo antes de entregar (G.6) están en `.claude/skills/anuncios-podcast/apoyo/manifiesto.md`. **Léelo entero antes de escribir `temp/[slug]/manifiesto.json`**: sus reglas valen igual que las de este archivo.

<!-- /movido -->
## Paso final — Pregunta cómo quiere producirlo

Ya armaste el paquete completo (ficha, hablantes, hosts, guion, generaciones, B-roll, mapa de montaje, notas y chequeo) y guardaste el manifiesto. **El paquete no se muestra**: en el chat va solo un resumen corto y la pregunta. **Ahora, y solo ahora, pregúntale al usuario cómo quiere seguir.**

**El resumen**, de 1 a 3 líneas: el estilo, el producto, el mercado y el idioma, cuántas generaciones (de diálogo y de reacciones) y cuántos B-roll, en qué modo, y la duración aproximada; media línea con la ruta del manifiesto guardado; y, solo si la hay, **una** línea con la decisión que conviene que sepa (un dato que asumiste y marcaste [AJUSTAR], por ejemplo "en el CTA puse que se consigue en su página: cámbialo si es otro lugar"; el CTA del guion original que cambiaste por el indirecto; si el guion llegó armado, que lo repartiste entre los dos hosts y que, si pide verlo, al inicio del Guion está la nota con cómo quedó; la carpeta que ya existía y el slug nuevo que usaste). Nada más: ni el guion, ni los prompts, ni el manifiesto.

No lo decidas tú: las tres salidas son legítimas y cuestan cosas distintas.

```markdown
Listo: anuncio estilo podcast de [producto] para [mercado], en [idioma]. Dos
[anfitrionas / anfitriones], [N] generaciones de diálogo + 2 de reacciones y
[M] B-roll en [pantalla dividida / esquina], unos [S] segundos. El manifiesto
quedó guardado y revisado en temp/[slug]/manifiesto.json.
[Solo si la hay: una línea con la decisión que conviene que sepas.]
[Solo si no sabes dónde está la foto del producto: "Pásame la foto del producto
(arrástrala al chat o dime la ruta) y la dejo lista."]

¿Cómo quieres seguir?

**A) Prodúcelo todo tú** — genero las imágenes de los dos hosts, cada generación
y el B-roll, reviso cada clip, armo la conversación con sus cutaways y su B-roll
y te entrego el MP4 terminado. Te muestro el costo antes de gastar nada.
[Solo si el B-roll va en esquina:] El recorte del host lo hace tu computadora:
no cuesta créditos, pero tarda (unos 7 minutos por cada segundo de host
recortado).

**B) Genera solo las imágenes y los videos** — reviso cada clip y te los dejo en
su carpeta, con el mapa de montaje medido, listos para que los montes tú en
CapCut a tu gusto. También te muestro el costo antes.

**C) Entrégame el paquete de prompts** — te paso aquí el guion por beats con
cada línea numerada, los prompts de los dos hosts, los bloques de generación y
los clips de reacción, el B-roll, el mapa de montaje y las notas de edición,
para que lo revises o lo produzcas a mano. Después, si quieres, seguimos con
A o B.
```

<!-- movido: apoyo/producir.md -->
### Lo que vale en A y en B, y qué hacer si elige A, B o C → en su archivo de apoyo

Las herramientas, las paradas que no se saltan (el costo y la revisión de los clips), cómo se revisa cada bloque, qué hacer cuando un modelo falla y los pasos de cada salida (**Si elige A**, **Si elige B**, **Si elige C**) están en `.claude/skills/anuncios-podcast/apoyo/producir.md`. **Léelo entero cuando el usuario elija A, B o C, antes de dar el primer paso**: sus reglas valen igual que las de este archivo.

<!-- /movido -->
## Reglas que nunca se rompen

- Nunca más de una pausa antes de la entrega: solo el briefing, y ninguna si el mensaje o el guion ganador ya lo resuelven todo.
- Nunca escribas el guion antes de tener las respuestas del briefing.
- Nunca un CTA directo: siempre los 3 movimientos del CTA indirecto, y el endoso de A es la última línea.
- Nunca una foto de una persona real ni una imagen traída por el usuario como host: los dos hosts se generan con IA, B a partir de A.
- Nunca voz en off ni una voz aparte: la voz la genera el video, y la descripción de voz de cada host va idéntica en todas sus generaciones.
- Nunca reutilices copy, cifras ni ángulos de otros anuncios, ni del ejemplo de esta skill.
- Nunca reescribas, acortes ni pulas un guion ganador (la única excepción es una generación que Omni rechaza por contenido, ver la última regla); nunca lo rellenes para llegar a una duración.
- Nunca una generación de menos de 3 s ni de más de 15 s, ni con más de 26 palabras en 10 s (~40 en 15 s), ni con una sola línea.
- Nunca una línea del Guion repartida en dos generaciones ni en ninguna: cada `orden` está en exactamente una toma, con el mismo texto letra por letra.
- Nunca un bloque abreviado: todos completos, con sus pares Línea / Delivery y su línea Audio al final, y nada después.
- Nunca un bloque de diálogo sin el párrafo de "She says each line exactly as written, only once"; nunca cambies una línea para que se pronuncie bien la marca (eso va en el Delivery).
- Nunca una reacción con palabras ni monosílabos, en ningún idioma: labios cerrados y solo sonidos no verbales; nunca tres reacciones iguales ni una sin su sonido.
- Nunca un cutaway sin su frase `tras`, al comienzo de un turno, sin dejar que quien habla vuelva a cuadro antes de terminar, ni encima de un B-roll.
- Nunca dejes pasar una generación con palabras repetidas, cambiadas o agregadas, ni un clip de reacciones que dice una palabra: se regenera, avisando el costo. La única que no se regenera es la repetición que `lineas` marca "tolerada" en una generación hablada (una palabra de una letra dicha dos veces, muy rápido y sin pausa); esa se le informa siempre al usuario, con su generación y su segundo. Tú no toleras nada por tu cuenta.
- Nunca texto en pantalla, captions ni música dentro de los prompts.
- Nunca música de fondo en el montaje, ni transiciones.
- Nunca una hoja de host con un brazo cortado por el borde, con el micrófono delante de la boca o con libros, teclados o pantallas en el fondo.
- Nunca un B-roll antes de la revelación, en el CTA o en una línea con cutaway; nunca menos de 2 ni más de 4; nunca sin su frase ancla textual y sus dos prompts completos.
- Nunca un B-roll compuesto a todo el alto en pantalla dividida, ni con lo importante en la esquina del host que habla en modo esquina.
- Nunca un B-roll con el producto a la vista sin la foto del producto como referencia; nunca el producto deslizándose, arrastrado, abriéndose (si la foto lo muestra cerrado) o con una mano delante de la etiqueta; nunca colores que no salen de la foto ni del brief; nunca los hosts dentro de un B-roll; nunca nadie que hable o mire a cámara en él.
- Nunca una referencia en el video de una generación: la imagen del host es el primer cuadro y nada más.
- Nunca dos procesos pesados a la vez (el recorte del host, el render): uno por vez, y `ensamblar` con `--concurrencia 1`.
- Nunca inventes prueba social, precios, ofertas, dosis, horarios ni modo de uso (si el anuncio los necesita y no los tienes, investígalos o pregúntalos).
- Nunca un prompt fuera de su propio bloque de código copiable.
- Nunca un paquete a medias: cuando se entrega (opción C, o si lo pide), va completo y en una sola respuesta, nunca una muestra ni "¿quieres que te dé el resto?". Al terminar de armarlo, en el chat va solo el resumen corto y la pregunta A/B/C.
- Nunca un prompt o una línea que el usuario vea distintos, ni en un carácter, de los del manifiesto: se copian de ahí.
- Nunca el manifiesto en el chat: es interno del sistema, ni siquiera en la opción C.
- Nunca generes nada antes de tener el paquete completo y el manifiesto guardado, de que el usuario elija A o B y de que apruebe el costo.
- Nunca aceleres una generación hablada ni la cortes por dentro de una línea; nunca le cambies la duración por fuera del manifiesto.
- Nunca reescribas el copy de una generación salvo que Omni la rechace por contenido: entonces solo esa línea, con su misma función y largo, hasta 3 veces, y se informa. Un error del servidor (500, "Internal Error") no se arregla con el texto: se espera y se vuelve a correr.

---

## Chequeo final antes de entregar

- Leí el guion en voz alta: nada suena a página de ventas.
- Un extraño no sabría que es un anuncio antes de que aparezca el producto.
- Los 8 beats están, en orden, y cada uno lo dice quien corresponde; cada línea tiene su número de orden y su beat.
- El CTA tiene los 3 movimientos y termina en el endoso de A.
- El guion usa las palabras del cliente real que dio el usuario (o las que deduje del guion original en Paso 0).
- Hay un solo dato de prueba, y es el que el usuario dio como real.
- Cada bloque tiene su conteo de palabras y su duración pedida (un entero de 3 a 15), y ninguno sale de la guía ni pasa de 26 palabras en 10 s (~40 en 15 s).
- Cada bloque de diálogo lleva el párrafo de "She says each line exactly as written, only once", y la marca que puede leerse mal tiene su pronunciación en el Delivery.
- Cada host tiene su generación de reacciones (8 s), escritas según lo que escucha, sin palabras, con sus tres reacciones numeradas: tres gestos distintos, cada uno con su sonido hecho con los labios cerrados, y la línea Audio con "No words in any language".
- Cada cutaway tiene su frase `tras`, textual; ninguno cae en la primera frase de un turno, todos dejan al menos unas cinco palabras del turno después y ninguno pisa un B-roll.
- Los dos prompts de imagen de los hosts están, en español, con A mirando a la derecha y B a la izquierda, B con rasgos concretos distintos, los dos con los hombros y los brazos dentro del cuadro, el micrófono más abajo que la boca y adornos sin letras.
- Hay 2 a 4 B-roll, entre la revelación y antes del CTA, con sus dos prompts completos, compuestos para su modo (franja del medio en pantalla dividida; lejos de la esquina del host en esquina) y el producto adjunto cuando aparece, quieto y como en la foto.
- Todos los bloques están completos. Ninguno termina con cola de calidad.
- El mapa de montaje cubre todas las líneas, todos los cutaways (con su frase) y todos los B-roll, con tiempo acumulado.
- El manifiesto quedó guardado en `temp/[slug]/manifiesto.json` y pasó el chequeo G.6; en el chat va solo el resumen corto y la pregunta A/B/C, sin el paquete ni el manifiesto.
