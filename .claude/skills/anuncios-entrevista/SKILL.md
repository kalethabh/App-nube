---
name: anuncios-entrevista
description: Genera anuncios estilo entrevista callejera con IA (un entrevistador fuera de cámara para a una persona en la calle, le hace preguntas incómodas y el producto entra recién cuando ya se confesó) para marcas DTC/Ecommerce, servicios y productos digitales en Estados Unidos y Latinoamérica. Dos variantes, gancho callejero y entrevista completa. Arma el guion por clips, los prompts de la persona, la calle y la mano con el micrófono, una imagen por clip, los prompts de video, los iconos, los B-roll y el manifiesto interno; en el chat da un resumen corto y tres opciones (producirlo todo, solo imágenes y videos, o el paquete de prompts). Usar SIEMPRE que el usuario pida un anuncio, guion o creativo estilo "entrevista", "entrevista callejera", "street interview", "man on the street", "preguntas en la calle", "gancho callejero", o pida convertir un guion de otro estilo a formato entrevista, o mencione crear anuncios con IA sin especificar estilo (ofrecer este como opción).
---

# Generador de Anuncios IA — Estilo Entrevista Callejera

Convierte un producto, servicio u oferta en un **anuncio estilo entrevista callejera**: alguien va por la vereda, un entrevistador lo para, le hace una pregunta que preferiría no contestar, y de esa confesión sale el producto. Se ve como un clip viral de entrevistas de calle, no como un anuncio — y por eso funciona. Arma el guion por clips, los prompts de los personajes, una imagen por clip, los prompts de video, los iconos, los B-roll y el manifiesto de producción. **Con ese manifiesto, el motor de este sistema produce el anuncio**: genera la hoja de la persona, la calle y la mano con el micrófono, la imagen de cada clip, cada clip hablado en Omni Flash con sus ingredientes, los iconos y los B-roll en Kling, revisa cada clip (lo que se ve y cada palabra que se dice) y arma el montaje (el congelado con un golpe de glitch, los iconos con su check (A) o con un clic (B), la cadena de B-roll o los fundidos, el producto al centro cuando se nombra (B), el llamado a la acción con su flecha y los subtítulos). Nada se genera antes de que el usuario elija cómo seguir y apruebe el costo (Paso final).

**Idioma**: interactúa, pregunta y escribe SIEMPRE en español neutro (LatAm), salvo que el usuario pida otro idioma para el anuncio final. **Todos los prompts van en español, en frases simples**, como se le explicaría a una persona. Los diálogos van textuales en el idioma del anuncio.

**Lo que esta skill arma**: el guion, los prompts de los personajes (la persona entrevistada, la calle, la mano con el micrófono), una imagen por clip, los prompts de video, los iconos, los B-roll (imagen + video) y el manifiesto. **El producto no se genera**: el usuario ya tiene su foto en fondo blanco y el motor la adjunta donde toca (la imagen y el video de los clips donde se ve, los B-roll donde se nombra y, en B, el centro de la pantalla cuando se nombra). En un producto digital o un servicio, la captura de la app o la imagen que lo represente cumple el mismo papel.

---

## Por qué funciona el formato

La persuasión la carga **la confesión**, no el producto. Cuando alguien en cámara admite que no subió un anuncio nuevo en tres meses, o que no comió una verdura en toda la semana, el espectador lo admite también — y esa concesión ocurre **antes** de que empiece cualquier venta. Todo lo que viene después hereda esa credibilidad. Por eso el producto no puede aparecer temprano, y la persona entrevistada nunca puede sonar como si le pagaran.

Dos cosas matan el formato: que la persona se lea como actor, o que los clips se lean como tomas separadas. Casi todo lo que sigue existe para evitar una de las dos.

---

<!-- añadido -->
## Archivos de apoyo — léelos cuando llegues a ese paso

Este archivo tiene el proceso y las reglas para escribir el anuncio. El detalle largo está aparte, en `.claude/skills/anuncios-entrevista/apoyo/`, y vale igual que si estuviera aquí:

- `.claude/skills/anuncios-entrevista/apoyo/clips-y-entrega.md`: cómo se parten y miden los clips, el formato de entrega (personajes, imagen de cada clip, prompts de video, iconos, B-roll, montaje) y lo que falla. Antes de partir el guion en clips y de escribir prompts.
- `.claude/skills/anuncios-entrevista/apoyo/manifiesto.md`: la Sección G (el manifiesto y su chequeo G.6). Antes de escribir el manifiesto.
- `.claude/skills/anuncios-entrevista/apoyo/producir.md`: lo que vale en A y en B y qué hacer si elige A, B o C. Cuando el usuario elija cómo producirlo.

<!-- /añadido -->
## Reglas obligatorias — léelas antes de generar cualquier cosa

1. **Hay 2 pausas obligatorias**: el briefing (Paso 1) y la elección de variante (Paso 2). Después de la segunda, armas **todo de un tiro**: los bloques del paquete y el manifiesto, que se guarda en su archivo. En el chat va solo un resumen corto y la pregunta del Paso final: el paquete no se muestra salvo que elija la opción C o lo pida, y el manifiesto nunca. Sin pausas intermedias, sin "¿continúo?".
2. **No inventes nada que el briefing no haya dicho.** Ciudad, género, edad, quién es la persona, idioma, llamado a la acción: todo se pregunta. Si falta algo, se pregunta en el briefing, no se asume.
3. **Copy desde cero en cada anuncio.** Nunca reutilices frases, cifras, ángulos ni ideas de otros anuncios, aunque sean del mismo producto, ni los ejemplos de esta skill. De un anuncio anterior solo puedes tomar qué es el producto. Tampoco preguntes lo que esta skill ya resuelve.
4. **El producto no aparece antes de su momento.** Nada en la entrevista lo menciona hasta el beat de entrega (variante B) o hasta que la persona lo descubre en su historia (variante A).
5. **La marca la dice el entrevistador, nunca la persona entrevistada** (en B). En A, la persona la nombra dos veces: cuando la descubre en su historia y en el cierre. Esta regla sola hace la mayor parte del trabajo de no sonar guionado.
6. **Un intercambio completo por clip.** Cada clip cierra una idea: una pregunta con su respuesta, o una respuesta con su remate. Nada queda colgado para el clip siguiente.
7. **La duración de cada clip se mide** (sección "Producción") y se redondea hacia arriba al **segundo entero, de 3 a 15** (lo que acepta Omni Flash 1.2, que cobra por segundo). El techo es **15 s** (lo calibrado y probado llega a 10 s): lo que no entra se parte en un corte de idea completa. La duración va en la etiqueta encima del bloque y en el manifiesto, no dentro del prompt.
8. **Cada bloque de prompt va COMPLETO**, en su propio bloque de código. Nunca "[misma estructura que arriba]". Cuando el usuario lo ve (opción C, o la parte que pida), lee exactamente lo que el motor va a mandar.
9. **Los personajes se generan una sola vez y van adjuntos a cada imagen de clip**: la persona entrevistada (hoja de personaje en fondo blanco), la calle vacía, y la mano del entrevistador con el micrófono (fondo blanco; solo en B). Con eso adjunto, el modelo no inventa. El entrevistador no se genera: de él solo entra el brazo con el micrófono, y el otro brazo únicamente para entregar el producto. Su cara y su cuerpo nunca entran en cuadro, y su otra mano no aparece antes de la entrega.
10. **Una imagen por clip, y el video se genera con ingredientes.** La imagen del clip, que se genera con los personajes adjuntos, es la **imagen 1** del video, y el prompt pide usarla como frame inicial. En B van además la mano con el micrófono (**imagen 2**) y, en los clips donde sale, la foto del producto (**imagen 3**). En A, solo la imagen 1. Lo que el clip tiene que mostrar al empezar (la persona, la calle, el brazo con el mic, el producto si ya está) va en la imagen del clip; los ingredientes le recuerdan al video cómo son la mano y el producto para que no los cambie. La imagen describe cómo está la persona al empezar ese clip, que es aproximadamente cómo terminó el anterior. El prompt de video de cada clip termina con una línea "Termina:" y la imagen del clip siguiente empieza con esa misma línea.
11. **Los prompts de video son en español, simples y completos**, con lo que debe pasar y con una lista de **lo que NO debe pasar**. Sin timestamps, sin coordenadas de pantalla ("entra por la esquina inferior izquierda"), sin micro-coreografía ("gira la tapa tres veces"), sin vocabulario de cine, sin cola de calidad ("4K, Ultra HD").
12. **Toda voz sale de un clip de video generado**, incluido el cierre del entrevistador fuera de cámara: ese cierre es un clip más, con la persona en pantalla sin hablar. Nunca se entrega como "genera esta voz en TTS". En la variante A, los clips de la historia también se generan con la persona hablando: de ahí sale su voz, aunque en el montaje el video de esos clips no se vea. Esa voz el motor la deja sin los silencios de adentro y a 1,2x (paso `voz`): es la única voz que se acelera, porque su video no se ve.
13. **Las descripciones de voz de cada persona se copian idénticas** en todos sus clips, y el ambiente mantiene la misma densidad en todos.
14. **Continuidad física, sin magia.** Nada aparece, desaparece, se duplica ni cambia de mano sin la acción que lo explica. **El producto se entrega listo, tal como viene**: cerrado, con su tapa o en su caja, o el celular con la pantalla ya encendida. Nadie lo abre, lo destapa, lo desenvuelve ni lo guarda en cámara. Si hay que probarlo, el entrevistador da una unidad ya lista (en la palma de la mano, en una cucharita, una muestra) y el envase sigue cerrado. Quien lo recibe lo sostiene a la vista hasta el final: no lo guarda en el bolso ni lo deja en ningún lado, y su bolso o mochila sigue donde estaba. El producto solo entra con su foto real: adjunta a la imagen del clip y como imagen 3 del video.
15. **Nunca texto en pantalla dentro de los prompts** (subtítulos, letreros, el llamado a la acción): eso lo pone el motor en el montaje. El único texto visible es el impreso en la etiqueta del producto. Los B-roll y los iconos tampoco llevan texto, y ningún fondo lleva objetos que invitan a texto inventado (lomos de libros, teclados, pantallas con texto, revistas, carteles).
16. **Los B-roll son mudos y nadie habla en ellos.** Su audio no se usa: debajo suena la voz de la persona (A) o nada más que el ambiente del clip anterior (cierre).
17. **Cada palabra se dice una vez, tal como está en el diálogo.** El generador de clips hablados a veces repite, cambia o agrega palabras. Por eso todos los prompts de video llevan sus líneas de NO contra eso ("Nadie repite palabras ni agrega palabras que no están en el diálogo", cada pregunta una sola vez, la última frase una sola vez), y en la revisión cualquier palabra repetida, trabada, cambiada o agregada obliga a regenerar ese clip. Hay una sola excepción, y la decide el motor, no tú: una palabra de una sola letra dicha dos veces, muy rápido y sin pausa, que el motor marca "tolerada" y que siempre se le informa al usuario (Paso final, la revisión de cada clip).
18. **La duración no es un defecto.** Nunca rellenes ni recortes un guion para llegar a un número.
19. **Si llega un guion ya escrito, lee el Paso 0 antes que nada.**

---

## Paso 0 — Si el guion ya viene escrito (atajo)

Solo se activa cuando el usuario pega un guion. Si no llega ninguno, empieza por el Paso 1.

**Si es un guion de entrevista ya hecho**: no lo reescribas ni lo "mejores". Tu trabajo es producirlo: identifica la variante que ya tiene, pártelo en clips por intercambio, mide duraciones, y arma todos los bloques (personajes, imagen de cada clip, prompts de video, iconos, B-roll, plan de montaje, manifiesto). El briefing se reduce a lo que el guion no dice (persona, ciudad, idioma, llamado a la acción, foto del producto).

**Si es un guion ganador escrito para otro formato** (una persona hablando a cámara, una narración, un testimonio, dos personas conversando): el mensaje, el orden de las ideas, la prueba que usa y las palabras clave se respetan. Lo que cambia es la forma: marca cada frase con su función (problema, lo que ya probó, producto, beneficio, prueba, objeción, cierre) y repártela en la estructura de la variante que el usuario elija en el Paso 2. Lo que era afirmación ("sé que piensas que es caro") se vuelve pregunta del entrevistador y respuesta de la persona. El cierre se reemplaza por el de la variante. Deja una nota corta al inicio del Guion mostrando un par de líneas del original y cómo quedaron, para que el usuario vea qué cambió (se ve cuando se entrega el paquete; al terminar, la línea de la decisión del resumen del Paso final lo dice en corto).

En los dos casos, el Paso 2 (variante) se mantiene: el usuario elige cómo se va a ver.

---

## Paso 1 — Briefing obligatorio (primera pausa)

Cuando el usuario pida un anuncio estilo entrevista, NO lo escribas todavía. Pregunta exactamente esto, en un solo mensaje, como texto abierto, solo lo que no te haya dicho ya:

1. **¿Para qué producto o servicio es el anuncio?** (Qué es, si es físico, digital o servicio, y qué problema resuelve. Si tiene foto, que la suba: el motor la adjunta donde toca. En un digital o un servicio, una captura de la app o una imagen que lo represente. Y si el nombre de la marca se puede leer de dos maneras, cómo se pronuncia.)
2. **¿Quién lo compra y cómo describe el problema con sus propias palabras?** (Edad, género, situación. Si tiene frases reales de clientes o comentarios, que las pegue: el guion se construye con ese vocabulario.)
3. **¿Qué ya probaron y abandonaron antes, o qué los frena de comprar?** (El polvo que sabe a pasto y quedó en la alacena, el editor que cobra por video, "ya probé de todo"…)
4. **¿Qué dato real puede usarse como prueba?** (Algo concreto y verdadero: cuántas unidades trae, cuánto dura, cuánto tardó alguien en ver resultado, cuántas personas lo usan. Uno solo.)
5. **¿A quién paran en la calle, y en qué ciudad?** (Género, edad aproximada y quién es: "hombre, 27, dueño de ecommerce de suplementos" · "mujer, 35, mamá que corre con los niños". La ciudad donde ocurre. Del entrevistador solo hace falta el color de piel de sus brazos, que es lo único que se ve de él, y por qué lado quiere que entre su brazo con el micrófono: por defecto, el izquierdo.)
6. **¿Qué llamado a la acción quieres al final?** (Un texto corto que el motor pone en pantalla sobre el cierre, con una flecha hacia abajo; por ejemplo "Haz tu pedido en el botón de abajo" o "Escríbenos por WhatsApp". Es lo que de verdad hace el cliente para comprar.) Y si el anuncio va en otro idioma que no sea español, que lo diga aquí.

**Si sube una foto, reconócela tú**: di qué ves ("Veo que es un tubo de crema con tapa azul; corrígeme si me equivoco") y no preguntes lo obvio. Fíjate cómo viene (cerrado con su tapa, en su caja, en su sobre): así se entrega y así aparece en todo el anuncio. Si la foto trae precio, botones o interfaz de una tienda, o marca de agua, avísale: el generador recrea lo que ve, y lo mejor es una foto del envase solo, de frente, con la etiqueta legible.

Espera la respuesta antes de seguir.

---

## Paso 2 — Elegir la variante (segunda pausa)

Con el briefing en mano, presenta las dos variantes así, en este orden, y termina con tu recomendación:

```markdown
Hay dos formas de hacer este anuncio. Te explico cómo se ve cada una y cuál te recomiendo para [producto].

**A · Gancho callejero**
Cómo se ve: la persona ya está parada frente al entrevistador. Él le dispara tres preguntas rápidas de opción ("¿tinto o blanco?" "¿seco o dulce?" "¿roble o tánico?"); con cada pregunta aparecen dos iconos, uno a cada lado de ella, y cuando elige, el suyo recibe un check con sonido justo en la palabra que dice. En la tercera se traba. La imagen se congela en su cara con un golpe de glitch. Desde ahí, solo se oye su voz, ágil y sin pausas, contando su historia — el problema, cómo descubrió el producto, qué le pasó — mientras se ve una cadena de B-roll: personas reales, animación médica si lo que cuenta lo pide, el producto. Cierra ella, y al final el producto con tu llamado a la acción.
Cuándo encaja: productos de resultado lento (suplementos, cuidado personal, peso), digitales, servicios — donde probarlo en la calle no muestra nada, pero la historia sí.

**B · Entrevista completa**
Cómo se ve: el entrevistador para a la persona en la calle: "Disculpa, pregunta rápida…". Toda la conversación es el anuncio: ella confiesa algo (que no hace lo que debería), cuenta qué ya probó y abandonó (cada cosa que nombra aparece como icono en el centro, sobre su pecho, con un clic), el entrevistador le entrega el producto cerrado, tal como viene (o se lo muestra en el celular), ella lo mira desconfiada — si es algo que se prueba, él le da antes una unidad ya lista y ella la prueba ahí —, y da su veredicto. Los clips van en fila con un fundido corto entre uno y otro. Cierra el entrevistador en voz en off con la marca, mientras ella sigue con el producto en las manos, y en ese momento la foto del producto aparece en el centro con el mismo clic; después, el producto solo con tu llamado a la acción y una flecha.
Cuándo encaja: productos de reacción inmediata (sabor, olor, textura, algo que se siente al instante). También digitales y servicios, mostrándolos en el celular.

**Mi recomendación para [producto]: [A/B], porque [una o dos líneas].**

¿Con cuál vamos?
```

Reglas para recomendar:
- ¿Se puede probar en la calle y reaccionar al instante? → **B**, prueba en vivo: el entrevistador le da una unidad ya lista para probar y el envase cerrado.
- ¿Es físico pero de resultado lento? → **A**, o **B** con "ya lo uso" (el entrevistador se lo entrega cerrado y la persona dice que ya lo usa).
- ¿Es digital o servicio? → **A**, o **B** mostrándolo en el celular (una demo, un resultado, la app).

Espera la elección. Con la variante elegida, arma todo de un tiro y sigue al Paso final.

---

## Las dos variantes — estructura del guion

### Variante A · Gancho callejero

La entrevista es solo el arranque. Dura 6–10 segundos y su función es **demostrar el problema sin decirlo**: el entrevistador le hace **preguntas de opción — "¿esto o aquello?"** — sobre la categoría del producto, la persona elige una cada vez, y llega una en la que **no sabe elegir**. Ese punto donde no sabe ES el dolor que el producto resuelve.

| Parte | Quién | Qué pasa |
|---|---|---|
| **1. Tres preguntas de opción** | Entrevistador → persona | Siempre "¿A o B?", nunca de sí/no. Pregunta 1: elige rápido. Pregunta 2: elige dudando. Pregunta 3: una opción que no sabe qué es, o que la expone — silencio, cara de "no sé". *Vino: "¿Tinto o blanco?" "Blanco, siempre." "¿Seco o dulce?" "Seco… creo." "¿Roble o tánico?" (silencio).* *Almohada: "¿Boca arriba o de costado?" "De costado, toda la vida." "¿Almohada alta o baja?" "Eh… alta." "¿Cervical o viscoelástica?" (silencio).* *Curso de anuncios: "¿Imagen o video?" "Video, claro." "¿Vertical o horizontal?" "Vertical, supongo." "¿Lo cambias cada semana o cada mes?" (silencio).* Las opciones salen del vocabulario de la categoría — lo que un experto distingue y un comprador normal no. **La respuesta dice la opción con la misma palabra de la pregunta** ("¿Alta o baja?" → "Eh… alta."), y esa palabra no puede ser una palabra vacía ("uno", "una", "la", "de", "con"…): el check cae en ella. **Y nunca es solo esa palabra**: lleva una muletilla o una palabra más ("Eh… alta.", "Video, claro."), porque el motor compara palabras sin puntuación ni mayúsculas, y un "Video." a secas es lo mismo que el "video" de la pregunta. Con cada pregunta aparecen sus dos iconos, uno a cada lado de la persona; al elegir, el elegido recibe el check (bloque "Iconos del gancho"). |
| **2. Congelado** | motor | La imagen se congela en su cara con un golpe de glitch (un acercamiento corto, una sacudida, los colores que se separan y el negativo en dos golpes, con un sonido de glitch). Es la costura entre la entrevista y la historia. Lo hace el motor en el montaje: se declara en el manifiesto después de qué clip va. |
| **3. La historia, en su voz** | persona, primera persona, solo su voz | Problema vivido ("cada vez que… no tengo idea") → lo que hacía por defecto ("agarro lo más barato y espero") → lo que quería ("solo quería algo que…") → **descubrimiento por alguien cercano** ("una amiga me pasó…") → el producto, nombrado una vez, con un detalle raro → cómo lo usa → **un dato que solo sabe quien lo compró**. Mientras habla no se la ve: se ve la cadena de B-roll (bloque "B-roll de la historia"). |
| **4. Cierre, en su voz** | persona | Dos líneas en primera persona: se identifica con el espectador y nombra el producto, y dice dónde verlo. *"Si eres como yo, que amas el vino pero elegir uno te parece complicadísimo… [producto] es para ti. Entra a su página y mira las opciones."* Es la única vez que la persona vuelve a nombrar la marca. Después, el B-roll de cierre con el llamado a la acción del briefing. |

El entrevistador **no narra** y **no se ve: ni brazo, ni mano, ni micrófono**. Es solo voz en off, siempre. En esta variante no hay entrega ni nada que mostrar: son las preguntas, el silencio, y después la persona sigue hablando. En esta variante **el entrevistador está frente a ella, junto a la cámara**: ella habla mirándolo a él, de frente, ojos a nivel — **no al lente**, y no a los lados. El encuadre es **de la cintura hacia arriba**, ella centrada. Después del gancho, todo es la voz de la persona: esos clips se generan con ella hablando (al entrevistador que tiene delante, o mirando un momento a otro lado cuando recuerda) — así se obtiene la voz — y en el montaje el motor usa solo ese audio y cubre el video con la cadena de B-roll. El clip arranca ya en plena entrevista. El gancho (las tres preguntas y el silencio) va en un solo clip si entra en 10 s; si no, se parte en dos, y el congelado va después del segundo.

El último clip del gancho termina con la cara de no saber sostenida: el motor deja **0,8 s después de la última palabra del gancho**, para que se vea esa cara antes del congelado. Durante el gancho los subtítulos van **al medio de la pantalla**, y desde el congelado, abajo. La voz de la historia el motor la deja **sin los silencios de adentro y a 1,2x**: como su video no se ve, se acelera sin que se note, y la historia suena ágil.

**Qué cambia respecto a la B en la entrega**: solo se generan los personajes 1 y 2 (no hay mano con micrófono); las imágenes de clip van sin brazo ni micrófono; los videos llevan un solo ingrediente, la imagen del clip; en los prompts de video se quitan las frases del micrófono y el entrevistador es "voz en off" (ver "Variante A — ajustes a las plantillas" más abajo); no hay producto al centro; y se agregan los bloques "Iconos del gancho" y "B-roll de la historia".

### Variante B · Entrevista completa

Todo el anuncio es una sola conversación. La columna son **cinco peldaños**, y cada uno es una pregunta, no un beat de marketing:

| Peldaño | Qué pregunta el entrevistador | Qué logra |
|---|---|---|
| **1. Abordaje + confesión** | "Disculpa, pregunta rápida…" y una pregunta sobre **comportamiento**, nunca sobre productos: *"Sé sincero: ¿hace cuánto no subes un anuncio nuevo de verdad?"* | Una admisión medio vergonzosa que el espectador también tiene que hacerse. |
| **2. Lo que ya probó** | *"¿Alguna vez probaste X?"* / *"¿Y cómo lo haces ahora?"* | Que nombre lo que ya compró y dejó de usar — o el hábito que repite. Es manejo de objeciones disfrazado de curiosidad. Cada cosa que nombra aparece como icono en el centro, con un clic (bloque "Iconos de las menciones"). |
| **3. Entrega** | La otra mano del entrevistador entra con el producto listo, **cerrado tal como viene** (o con el celular con la pantalla ya encendida). *"Toma, a ver qué opinas."* | Primera aparición del producto. La persona lo recibe, lo mira y lee la etiqueta: **tiene que verse desconfiada antes**, el giro solo vale si había de dónde girar. Si es algo que se prueba (se come, se toma, se huele, se pone en la piel), el entrevistador le da primero una **unidad ya lista** (en la palma de su mano, en una cucharita, una muestra), ella la prueba ahí, y el envase le llega cerrado: nadie lo abre en cámara. Si se muestra en pantalla: **primero a la persona, en silencio; después a la cámara.** |
| **4. Veredicto** | *"En serio: ¿lo de antes, o esto?"* | Lo compara con lo del peldaño 2 y elige esto, **sin exagerar**. *"Esto, ni se compara."* El elogio se queda más chico de lo que el producto merece. |
| **5. Remate + cierre** | Un chiste de cierre (*"¿Me lo devuelves?" "Ni loco."* / *"¿Te lo paso?" "Pásamelo ya."*) y luego **el cierre del entrevistador, fuera de cámara**, sobre el plano final: la marca y una frase de lo que es. **Es un clip de video más**: la persona sigue en pantalla, con el producto abrazado contra el pecho o en la mano, sonriendo, con su bolso como siempre; no se va de cuadro ni lo guarda. No habla, y la voz del entrevistador dice la línea. Cuando dice la marca, la foto del producto aparece en el centro con un clic (bloque "El producto al centro"). Después, el B-roll de cierre con el llamado a la acción. | Nadie le habla al espectador. La marca queda dicha y posicionada. |

Ángulos para armar el peldaño 1: **culpa** (lo que sabe que dejó de hacer), **callout** (nombrar lo que la categoría vende y desarmarlo), **costo** (lo que su solución actual le cuesta en plata, tiempo o esfuerzo), **desconfianza** (ya lo quemaron con esa categoría).

El truco de las tres preguntas rápidas de la variante A también sirve como forma de escribir el peldaño 1 cuando el producto lo pide (sin iconos con check: en B los iconos son los de las menciones).

---

## Reglas de escritura del diálogo

- **La persona está atrapada, no actuando.** Contracciones, muletillas ("eh", "o sea", "uff", "capaz"), frases que se cortan y arrancan de nuevo, autoburla. Los fragmentos están bien.
- **Ratio desbalanceado**: preguntas cortas (3–12 palabras), respuestas más largas y sin apuro. Si se invierte, suena a comercial.
- **Sin listas de beneficios, sin registro de marketing.** *Esto sirve: "Espera… okey, ¿esto está bueno de verdad?" Esto mata: "Transformó mi rutina por completo."*
- **Primera persona y pasado** en lo que cuenta la persona ("yo era igual", "lo compré y quedó ahí"). Nunca segunda persona asumiendo algo del espectador.
- **Cada línea del entrevistador es una sola oración.** Nunca una pregunta seguida de un fragmento suelto (*"¿…nuevo?* Nuevo de verdad.") — el modelo le asigna el fragmento a la otra voz.
- **La persona nunca repite las palabras del entrevistador.** El entrevistador no dice nada después de su pregunta hasta que la persona termina.
- **Un solo dato de prueba**, el real que dio el usuario, dicho como detalle sin importancia.
- **Sin precio, sin urgencia, sin descuento** en el diálogo. Eso va en el copy del anuncio.
- **Las frases ancla tienen que ser únicas.** Los iconos, el check, el producto al centro y los B-roll se sincronizan con frases textuales de la línea de su clip; escribe el diálogo de modo que cada frase que vayas a usar como ancla aparezca una sola vez en ese clip (si la respuesta repite la palabra de la pregunta, el ancla de la respuesta lleva la muletilla o una palabra más: "Uff, pesadas"). El motor compara palabras: la puntuación, las tildes y las mayúsculas no cuentan, así que "Pesadas." y el "pesadas" de la pregunta son la misma frase.
- **En el gancho de A, la respuesta dice la opción con la misma palabra de la pregunta, y algo más** ("¿Alta o baja?" → "Eh… alta."; "¿Imagen o video?" → "Video, claro."): el check cae justo en esa palabra, no al empezar la respuesta. Una respuesta que la dice con otra palabra ("la primera", "esa") deja el check donde no va, y una que es solo esa palabra ("Video.") no se distingue de la pregunta.
- **Sin palabras de relleno que no estén escritas.** Si la persona dice una muletilla, va escrita en la línea ("Eh…"); lo que no está escrito no se dice. Una respuesta de una sola palabra va sola, sin "ahm" ni "eh" alrededor, salvo que estén en la línea.

---

<!-- movido: apoyo/clips-y-entrega.md -->
## Producción, Formato de entrega y Lo que falla → en su archivo de apoyo

Cómo se parten y miden los clips (un intercambio por clip, la duración medida, qué se ve del entrevistador, la continuidad con personajes adjuntos y una imagen por clip, cómo se escriben los prompts), el **Formato de entrega** completo (ficha, guion, personajes, imagen de cada clip, prompts de video, iconos del gancho, B-roll de la historia, iconos de las menciones, el producto al centro, B-roll de cierre y plan de montaje) y **Lo que falla → qué hacer en su lugar** están en `.claude/skills/anuncios-entrevista/apoyo/clips-y-entrega.md`. **Léelo entero antes de partir el guion en clips y de escribir cualquier prompt**: sus reglas valen igual que las de este archivo.

<!-- /movido -->
<!-- movido: apoyo/manifiesto.md -->
## Sección G — Manifiesto de producción (JSON) → en su archivo de apoyo

Dónde va el manifiesto (G.1), su estructura en la variante A y en la B (G.2 y G.2 bis), los campos uno por uno (G.3), las referencias (G.4), la foto del producto (G.5) y el chequeo antes de entregar (G.6) están en `.claude/skills/anuncios-entrevista/apoyo/manifiesto.md`. **Léelo entero antes de escribir `temp/[slug]/manifiesto.json`**: sus reglas valen igual que las de este archivo.

<!-- /movido -->
## Paso final — Pregunta cómo quiere producirlo

Ya armaste el paquete completo (ficha, guion, personajes, imagen de cada clip, prompts de video, iconos, B-roll y plan de montaje) y el manifiesto quedó guardado en `temp/[slug]/manifiesto.json`, con el chequeo G.6 pasado. **Nada de eso se muestra en el chat**: el paquete queda interno, en el manifiesto, y el manifiesto no se muestra nunca. **Ahora, y solo ahora, en el chat va solo esto: un resumen corto y la pregunta de cómo quiere seguir.**

**El resumen**, de 1 a 3 líneas: la variante (gancho callejero o entrevista completa), el producto, el mercado y el idioma, cuántos clips y cuántos B-roll, la duración aproximada y, en media línea, que el manifiesto quedó guardado y revisado. Si hay una decisión que conviene que sepa, va en UNA línea más (por ejemplo, "agregué 'Pagas al recibirlo' en el cierre por el pago contra entrega", o "el gancho va en dos clips porque las dos preguntas no entraban en 15 s"; si convertiste un guion de otro formato (Paso 0), esa línea dice en corto qué cambió, por ejemplo "tus afirmaciones pasaron a preguntas del entrevistador y el cierre es el de la variante"). Nada más: ni el guion, ni los prompts, ni el manifiesto.

No lo decidas tú: las tres salidas son legítimas y cuestan cosas distintas.

```markdown
[El resumen. Por ejemplo: **Entrevista callejera, gancho callejero**, para
[producto], [mercado] en [idioma]: [N] clips y [N] B-roll, unos [N] segundos.
El manifiesto quedó guardado y revisado.]
[Si hay una decisión que conviene que sepas, aquí, en una línea.]
[Solo si no sabes dónde está la foto del producto: "Pásame la foto del producto
(arrástrala al chat o dime la ruta) y la dejo lista."]

¿Cómo quieres seguir?

**A) Prodúcelo todo tú** — genero los personajes, la imagen de cada clip, los
clips, los iconos y los B-roll, reviso cada clip, armo el montaje y te entrego
el MP4 terminado. Te muestro el costo antes de gastar nada.

**B) Genera solo las imágenes y los videos** — reviso cada clip y te dejo todo
en su carpeta (clips, iconos, B-roll), con un plan de montaje escrito para que
lo montes tú en CapCut a tu gusto. También te muestro el costo antes.

**C) Entrégame el paquete de prompts** — te paso aquí el paquete completo: el
guion clip por clip, los prompts de los personajes, los de la imagen y el
video de cada clip, los iconos, los B-roll y el plan de montaje, para que lo
revises o lo produzcas a mano. Después, si quieres, seguimos con A o B.
```

<!-- movido: apoyo/producir.md -->
### Lo que vale en A y en B, y qué hacer si elige A, B o C → en su archivo de apoyo

Las herramientas, las dos paradas (el costo y la revisión de los clips), cómo se revisa cada clip, qué hacer cuando Omni o Kling fallan y los pasos de cada salida (**Si elige A**, **Si elige B**, **Si elige C**) están en `.claude/skills/anuncios-entrevista/apoyo/producir.md`. **Léelo entero cuando el usuario elija A, B o C, antes de dar el primer paso**: sus reglas valen igual que las de este archivo.

<!-- /movido -->
## Reglas que nunca se rompen

- Nunca más de dos pausas antes del paquete: el briefing y la variante. Después, todo de un tiro: el paquete y el manifiesto (en su archivo), y en el chat solo el resumen corto y la pregunta A/B/C.
- Nunca escribas el guion antes de tener las respuestas del briefing y la variante elegida.
- Nunca una entrega a medias: cuando se entrega el paquete (opción C, o si lo pide), va completo, nunca una muestra ni "¿quieres que te dé el resto?".
- Nunca el manifiesto en el chat: es interno del sistema, ni siquiera va en la opción C.
- Nunca inventes ciudad, género, edad, quién es la persona, idioma ni llamado a la acción: todo sale del briefing.
- Nunca una foto de una persona real como la persona entrevistada: siempre generada con IA desde su hoja de personaje. La única foto real es la del producto.
- Nunca reutilices copy, cifras ni ángulos de otros anuncios, ni los ejemplos de esta skill.
- Nunca el producto antes de su momento, y nunca la marca en boca de la persona en la B.
- Nunca un clip de menos de 3 s ni de más de 15 (lo probado llega a 10): lo que no entra se parte en un corte de idea completa.
- Nunca un clip con palabras de más (corta) ni de menos (desperdicia): se corrige con la duración del clip o moviendo el corte, nunca rellenando ni recortando el guion.
- Nunca una pregunta del entrevistador de más de una oración, ni la persona repitiendo sus palabras.
- Nunca una voz hecha aparte: toda voz sale de un clip generado, también el cierre del entrevistador y la historia de la A.
- Nunca una imagen de clip sin los personajes adjuntos, ni un clip sin sus ingredientes, ni un producto en un clip sin estar en su imagen y en sus ingredientes con la foto real.
- Nunca un producto que se abre, se destapa, se desenvuelve, se guarda o se deja en cámara: se entrega listo, tal como viene (y, si se prueba, con una unidad ya lista), y quien lo recibe lo sostiene a la vista hasta el final.
- Nunca la cara ni el cuerpo del entrevistador en cuadro, ni su otra mano antes de la entrega.
- Nunca dejes pasar un clip con una palabra repetida, trabada, cambiada o agregada: se regenera, avisando el costo, hasta 3 veces. La única que no se regenera es la que `lineas` marca "tolerada" (una palabra de una letra dicha dos veces, muy rápido y sin pausa); esa se le informa siempre al usuario, con su clip y su segundo. Tú no toleras nada por tu cuenta.
- Nunca una respuesta de opción del gancho sin la palabra de la opción que elige, ni que sea solo esa palabra: lleva una muletilla o una palabra más.
- Nunca un prompt de video sin la lista de "Lo que NO debe pasar" ni sin "Termina:"; nunca "Termina:" ni "Duración:" en un B-roll.
- Nunca texto en pantalla dentro de los prompts, ni un "sin texto" general que borre la etiqueta: el llamado a la acción lo pone el motor.
- Nunca un B-roll con alguien hablando, ni con audio que se use, ni con el producto deslizándose, ni con libros, teclados o pantallas con texto.
- Nunca un B-roll de cierre con el producto grande ni con la cámara moviéndose: el producto chico en la franja del medio, con aire arriba y abajo.
- Nunca una frase ancla que no sea un trozo literal y único de la línea de su clip.
- Nunca más de 8 s de voz entre dos B-roll de la historia, ni un clip de la historia sin B-roll.
- Nunca un objeto que aparece, desaparece o cambia de mano sin una acción que lo explique.
- Nunca un prompt de imagen que describa más de un instante.
- Nunca las palabras de cine, las colas de calidad ni los timestamps dentro de un prompt.
- Nunca inventes prueba social, precios, ofertas, dosis ni modo de uso.
- Nunca un prompt fuera de su propio bloque de código copiable, ni abreviado.
- Nunca un prompt, una línea o una frase ancla en el manifiesto distintos, ni en un carácter, de los del paquete: lo que el usuario ve (opción C, o la parte que pida) se copia del manifiesto.
- Nunca generes nada antes de tener el paquete completo y el manifiesto guardado, de que el usuario elija A o B y de que apruebe el costo.
- Nunca aceleres un clip que se ve ni le cambies la duración por fuera del manifiesto. La única voz que se acelera es la de la historia de A (1,2x, sin silencios), y la acelera el motor con el paso `voz`.
- Nunca cambies la línea para que la marca suene bien: cómo se pronuncia va en la indicación de voz.
- Nunca reescribas el diálogo de un clip generado salvo que Omni lo rechace por contenido: entonces solo ese clip, con su misma función y largo, hasta 3 veces, y se informa. Un error del servidor (500, "Internal Error") no se arregla con el texto: se espera y se vuelve a correr.
- Nunca dos procesos pesados a la vez: un comando por vez.
- Nunca música, blanco y negro ni transiciones de plantilla: el congelado con glitch, el check, el clic, el fundido, el producto al centro y el llamado a la acción los pone el motor por el manifiesto.

---

## Chequeo final antes de entregar

(Lista interna. No se muestra al usuario ni se entrega como bloque.)

- Hice las dos pausas: briefing completo y elección de variante con recomendación.
- No inventé ciudad, género, edad, quién es la persona ni el llamado a la acción: todo salió del briefing.
- El guion sigue la estructura de la variante elegida, beat por beat, y el producto entra en su momento.
- Cada clip es un intercambio completo, con su duración medida y redondeada hacia arriba al entero (de 3 a 15) en la etiqueta, y sus palabras dentro de la guía.
- Los personajes con sus prompts en español simple (tres en B, dos en A); una imagen por clip, cada una empezando con la línea "Termina:" del clip anterior, con el brazo y el mic del lado correcto (B) o sin ellos (A), y con el producto donde se ve.
- Cada prompt de video: en español, simple, con la primera línea de ingredientes (imagen 1, y en B imagen 2 y, donde sale el producto, imagen 3), el diálogo, las voces idénticas (con la pronunciación de la marca si hace falta), el sonido, la lista de "Lo que NO debe pasar" adaptada con sus líneas fijas de no repetir, y la línea "Termina:". La etiqueta de cada clip dice sus ingredientes, y coinciden con `ingredientes` del manifiesto.
- En A: los iconos del gancho (dos por pregunta, el elegido con su check y su frase, que dice la palabra de la opción igual que la pregunta y con una muletilla o una palabra más; la última sin elección), el congelado declarado después del último clip del gancho, los clips de la historia marcados solo voz, y la cadena de B-roll (uno por idea, cada 3 a 6 s de voz, el primero con la primera frase de la historia, cada uno con su imagen y su video para Kling, mudo, con el producto adjunto cuando se nombra, sin deslizarlo, y dos B-roll del producto distintos entre sí).
- En B: el producto se entrega cerrado, tal como viene (con una unidad ya lista si se prueba), nadie lo abre ni lo guarda, y en el cierre la persona lo sigue sosteniendo con su bolso como siempre; del entrevistador solo entra el brazo, con las líneas de NO de su otra mano y de su cara en cada clip que le toca; los iconos de las menciones (2 a 4, de a uno, con su frase), el producto al centro con la marca (si hay imagen del producto), y el fundido dicho en el plan de montaje. Sin blanco y negro.
- El B-roll de cierre, con el producto adjunto, chico en la franja del medio, con aire arriba y abajo, la cámara quieta y sin personas ni manos, en las dos variantes.
- Ningún fondo ni B-roll con libros, teclados o pantallas con texto; palabras neutras para los objetos.
- Todos los prompts completos, sin abreviar, sin cola de calidad, sin timestamps, sin texto en pantalla, sin nombres de terceros.
- El plan de montaje tiene los efectos de la variante, dónde entra cada pieza y qué hace el motor con cada una (el corte en las palabras, el glitch, la voz a 1,2x, los iconos en pareja o al centro, el check en la palabra, el producto al centro con su clic, los subtítulos al medio en el gancho).
- El manifiesto pasó el chequeo G.6 y está guardado en `temp/[slug]/manifiesto.json`, sin mostrarlo en el chat; en el chat van solo el resumen corto y la pregunta del Paso final (A, B o C).
