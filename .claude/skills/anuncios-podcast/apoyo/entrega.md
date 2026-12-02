<!-- Parte de .claude/skills/anuncios-podcast/SKILL.md: Formato de entrega y Lo que falla. Vale igual que si estuviera allí. -->
## Formato de entrega

Con el briefing respondido, arma **todo de un tiro** el paquete con estos bloques, en este orden y con estos nombres (nunca "Sección A/B"): Ficha del anuncio · Mapa de hablantes · Imágenes de los hosts · Guion · Bloques de generación · B-roll · Mapa de montaje · Notas de edición · Chequeo. Después va el **Manifiesto de producción** (Sección G), que se guarda en su archivo. **El paquete no se muestra en el chat al terminar**: ahí va solo el resumen corto y la pregunta del Paso final. Esta es la estructura con la que se entrega en el chat si el usuario elige C o pide verlo; el manifiesto, nunca.

### Ficha del anuncio

Tabla con: Producto · Público · Dolor real · Ángulo (el reencuadre en una frase) · Objeción a desactivar · Prueba concreta · Dónde se consigue · Tipo de CTA (siempre "Indirecto: pregunta → respuesta logística → endoso") · Hosts (A y B: género, edad, lado) · Modo de B-roll (pantalla dividida o esquina) · Duración (palabras, segundos hablados estimados, unidades de montaje) · Generaciones (N de diálogo + 2 de reacciones + M B-roll).

### Mapa de hablantes

Tabla con los dos hosts: rol narrativo, número de líneas, palabras, generaciones (con la duración pedida de cada una). Debajo, la **descripción de voz de cada host en español** (los 6 atributos), y el aviso de que la de cada uno va idéntica en todas sus generaciones.

### Imágenes de los hosts (siempre)

Dos prompts de imagen en español, completos, cada uno en su bloque. Las personas salen del briefing: la edad y el género que le dan autoridad al nicho (un producto para mujeres de 30–45 → dos mujeres de esa edad; uno para hombres → hombres), y el que va a la izquierda del plano es A. Encuadre de podcast: del pecho hacia arriba, un micrófono de podcast grande en brazo articulado delante, y **mirándose entre ellos, nunca a la cámara**: **A mira hacia el lado derecho de la imagen y B hacia el lado izquierdo**, así en el montaje quedan cara a cara. El lugar **no es un estudio de podcast**: es un espacio natural (la sala de una casa, un comedor, una oficina con luz cálida). **A es el host (la de la izquierda, la que tiene el problema) y B el guest (la de la derecha, la que ya lo resolvió).** B tiene que verse como otra persona: **otra cara, otro pelo y ropa de otro color y otro tipo** — si las dos salen de blanco parecen la misma. Para que la cara no se parezca, el prompt de B nombra **rasgos concretos que cambian**: forma de la cara (más redonda / más alargada), tono de piel un punto distinto, cejas, labios o nariz distintos, y peinado de otro tipo (recogido si A lo lleva suelto, corto si A lo lleva largo). **La edad se mantiene parecida**: unos pocos años de diferencia como mucho (34 y 38, no 25 y 55) — las dos personas tienen que ser del mismo mundo y del mismo nicho. Decir solo "otra mujer" no alcanza: el modelo repite la cara de la referencia. Y el segundo prompt usa la imagen del primero como referencia: **mismo ambiente, misma luz, mismo micrófono, pero los adornos del fondo cambian de posición** — mismo lugar visto desde otro punto, para que no parezca la misma foto con otra cara.

Tres cosas del encuadre que no se negocian, en las dos hojas, porque cada hoja es el primer cuadro de todas las generaciones de ese host:

- **Los dos hombros y los brazos quedan dentro del cuadro, con aire a los dos lados del cuerpo**: ningún brazo toca el borde de la imagen. En modo esquina el host se recorta sin fondo, y un brazo cortado por el borde queda como una línea recta.
- **El micrófono queda un poco más abajo que la boca y hacia el lado al que mira**, sin taparle la boca ni la barbilla: el modelo de video lee los labios para hablar, y en pantalla dividida se ve justo esa zona (la cabeza arriba y el micrófono abajo).
- **Los adornos del fondo no tienen letras**: una planta, un cuadro, una cortina, jarrones de cerámica, una canasta tejida, una lámpara. Nunca libros (sus lomos), teclados, pantallas, revistas ni cajas con etiquetas: el generador les inventa títulos legibles, y la hoja de un host se ve durante todo el anuncio.

**`### 🖼️ HOST A`**

```
Foto realista de [una mujer / un hombre] de [edad], [rasgos y origen según el
público], sentada en un podcast, vista desde el pecho hacia arriba, un poco
descentrada. Los dos hombros y los brazos quedan dentro del cuadro, con aire a
los dos lados del cuerpo: ningún brazo toca el borde de la imagen. Delante hay
un micrófono de podcast negro, de los grandes, montado en un brazo articulado
que entra por un lado de la imagen. El micrófono queda un poco más abajo que
la boca y hacia el lado al que mira, sin taparle la boca ni la barbilla. Está
en medio de una conversación: mira hacia el lado derecho de la imagen, a la
persona con la que habla, que no se ve. Nunca mira a la cámara. Expresión
natural, escuchando o a punto de hablar. [Pelo, ropa descrita con su desgaste,
un accesorio si aplica.] Cara real: piel con poros, tono desparejo, sin
maquillaje pesado, sin retoque; proporciones de persona común, no de modelo.
El lugar no es un estudio: es [la sala de una casa / un comedor / una oficina],
con [pared de color X], luz cálida de [una lámpara / una ventana], [dos o tres
adornos sin letras: una planta, un cuadro, una cortina] y fondo un poco
desenfocado, como grabado con una cámara real. Sin texto ni logos. Aspect 9:16.
```

**`### 🖼️ HOST B · adjunta: la imagen del host A`**

```
Usa la imagen adjunta como referencia del lugar, la luz y el encuadre. Mantén
la misma [sala / comedor / oficina], la misma pared de color [X], la misma luz
cálida y el mismo tipo de micrófono de podcast en su brazo articulado. Cambia
a la persona: ahora es [una mujer / un hombre] de [edad parecida a la de A,
pocos años de diferencia], [rasgos concretos distintos a los de A: forma de la cara,
tono de piel, cejas, labios o nariz], [peinado de otro tipo que el de A], con ropa de otro color y de otro tipo que
la de A: [si A lleva algo claro, B lleva algo oscuro o de color; si A lleva
blusa, B lleva suéter, chaqueta o camiseta], [accesorio distinto o sin
accesorio]. Está sentada frente al
mismo micrófono, que queda un poco más abajo que la boca y hacia el lado al
que mira, sin taparle la boca ni la barbilla, vista desde el pecho hacia
arriba, un poco descentrada, con el mismo encuadre: los dos hombros y los
brazos dentro del cuadro, con aire a los dos lados del cuerpo, sin que ningún
brazo toque el borde de la imagen. Mira hacia el lado izquierdo de la imagen,
a la persona con la que habla, que no se ve. Nunca mira a la cámara. Cara
real: piel con poros, tono desparejo, sin retoque, proporciones de persona
común. Cambia la posición de los adornos del fondo, todos sin letras: [la
planta ahora queda del otro lado, se ven X en vez de Y, el cuadro ya no está
en cuadro]. Es el mismo ambiente, pero desde otro lugar. Sin texto ni logos.
Aspect 9:16.
```

Al final, una línea: *"El motor genera primero al host A y, con esa imagen adjunta como referencia, al host B. Esas dos imágenes son el primer cuadro de todas las generaciones de cada uno; antes de pagar los clips, las revisamos."*

### Guion, en orden de conversación

El guion como lo verá el espectador, con:
- Una etiqueta de beat en negrita con el tiempo acumulado estimado (con la fórmula de "La aritmética"; el tiempo real lo mide el motor): **[0:12 · BEAT 4 — LA REVELACIÓN]**
- **Cada línea con su número de orden y el rol en negrita**: **3 · B —** "…". El número de orden es único en todo el guion (1, 2, 3… hasta la última línea, sin huecos) y es el que usan los bloques de generación, el B-roll, el mapa de montaje y el manifiesto para nombrar esa línea.
- Los cutaways marcados entre líneas, justo **debajo de la línea que contiene la frase que los provoca**, con esa frase textual, el host que reacciona y el número de su reacción: `> 🎬 Cutaway tras "[frase textual de esa línea]": B [su reacción, en pocas palabras] (reacción 1 de B).` Un cutaway siempre muestra al host que **no** está hablando en esa línea, y sigue las reglas de "Dónde va cada cutaway": nunca en la primera frase de un turno, con al menos unas cinco palabras del mismo turno después de la frase, y lejos de un B-roll.
- Las líneas con B-roll marcadas con 🎥 delante de la línea, y debajo de ella la frase ancla textual sobre la que entra: `> 🎥 B-roll 1 sobre "[frase textual de esa línea]": [qué se ve, en pocas palabras].` Solo entre la revelación (beat 4) y antes del CTA (beat 8), 2 a 4 en total, y **nunca en una línea que ya tiene cutaway**.

### Bloques de generación

Un bloque de código por generación, **todos completos**, cada uno con su etiqueta: `### 🎙️ GENERACIÓN 3 — Anfitriona B, parte 1 · pedir 10 s · 24 palabras · líneas 4, 5 y 7`. La etiqueta dice **qué líneas del Guion contiene** (por su número de orden), **cuántas palabras tiene** y **cuántos segundos se piden** (un entero de 3 a 15, redondeando hacia arriba la fórmula). Primero los bloques de A (todas sus partes), luego los de B, luego las dos generaciones de reacciones (A y después B). Ese orden es el número de toma del manifiesto. Encima del primer bloque, una sola línea: *"Cada generación se pide con la imagen de ese host como primer cuadro, sin adjuntar nada más."*

**Plantilla de bloque de diálogo** (sustituye los corchetes; She/her o He/his según el host; las líneas van en el idioma del anuncio; **no agregues nada después de la línea Audio**):

```
Podcast-style video. Static camera, medium close-up framing locked to the start
frame throughout. She speaks directly to someone off-camera, delivering multiple
lines with natural pauses between them as if listening to responses.

No captions. No background music. No camera movement or angle changes.

She says each line exactly as written, only once, without repeating, adding or
changing any word, and without "um", "uh" or "eh" that are not in the script.
After her last line she says nothing else: she stays silent, listening, until
the clip ends.

SCRIPT:

Línea 1: "[línea completa, textual]"
Delivery: [emoción, gesto, expresión — en inglés, una línea]

Línea 2: "[línea completa, textual]"
Delivery: [emoción, gesto, expresión]

Línea 3: "[línea completa, textual]"
Delivery: [emoción, gesto, expresión]

Audio: she speaks in a [acento] accent at [velocidad], [intención]. The voice
sounds like it's coming from a close podcast mic with little echo and
reverberation. As her mouth moves away from the microphone, the audio changes
in volume. Soft room tone of a small podcast studio, close-mic'd podcast sound.
```

Las reglas que hacen que funcione: etiquetas simples ("Línea 1 / Delivery") en vez de prosa cinematográfica; **la línea completa primero y la nota de actuación debajo, nunca mezcladas**; cámara estática con encuadre bloqueado al primer cuadro (describir cortes o movimientos hace que el modelo cambie de ángulo a mitad del clip); y la frase *"natural pauses between them as if listening to responses"* no se toca — es la que espacia las líneas para que el motor pueda cortar entre ellas. El párrafo que empieza con *"She says each line exactly as written, only once"* va fijo en todos los bloques de diálogo (con He/his si es un hombre): el modelo a veces repite el final de una línea, agrega una muletilla o cambia una palabra, y una generación así se regenera. Un bloque con 2 líneas lleva solo "Línea 1" y "Línea 2". "Línea 1, 2, 3" numera dentro del bloque; la etiqueta de arriba dice a qué números de orden del Guion corresponden, en ese mismo orden. **Cada línea va letra por letra igual que en el Guion**: el motor alinea la transcripción contra ese texto.

**Si la marca, la tienda o la app puede pronunciarse mal** (un nombre en otro idioma, una palabra inventada, dos palabras pegadas), la nota Delivery de la línea donde se dice cuenta cómo suena, **sin cambiar la línea**: `Delivery: casual, just answering her; she says the brand name as "[cómo suena]", with the stress on [la sílaba fuerte]`. La línea sigue escrita como en el Guion, porque contra ese texto se alinea la transcripción.

**Plantilla de bloque de reacciones** (`### 🎙️ GENERACIÓN 5 — Reacciones de A · pedir 8 s`):

```
Podcast-style video. Static camera, medium close-up framing locked to the start
frame throughout. She is listening, not speaking. Her mouth stays closed the
entire clip. No dialogue at any point.

No captions. No background music. No camera movement or angle changes.

REACTIONS, in this order, with a clear pause between each one:

Reacción 1: [gesto + su sonido no verbal, con los labios cerrados, en inglés]
Reacción 2: [otro gesto distinto + su sonido, con los labios cerrados]
Reacción 3: [otro gesto distinto + su sonido, con los labios cerrados]

Audio: only soft nonverbal sounds made with the lips sealed ([los sonidos de
sus tres reacciones: a nasal laugh, a hum, a sigh…]) and the room tone of a
small podcast studio. No words in any language, no music.
```

Cada reacción dice su gesto y su sonido, con los labios cerrados, por ejemplo: `she shakes her head slowly with a closed-lip smile and a soft sigh through her nose, as if she has been there too` · `she narrows her eyes and lifts her chin a little, as if doing the math, with a short closed-mouth hum` · `she leans back in her chair and lets out a slow, impressed breath through her nose, lips sealed`. Tres gestos distintos (no tres que terminan asintiendo), cada uno con un sonido que se oiga: el motor lo busca para saber dónde pasa cada reacción. La línea Audio nombra esos mismos sonidos entre paréntesis y termina, siempre, con *"No words in any language, no music."*: es la que le cierra la puerta a un "yes" o un "sí" suelto.

Debajo de cada bloque de reacciones, fuera del código, las tres reacciones en español con su número (son las que nombra el Guion en los cutaways y las que van al manifiesto): *Reacción 1: niega despacio con una sonrisa de labios cerrados y un suspiro por la nariz · Reacción 2: entrecierra los ojos y levanta un poco la barbilla, sacando cuentas, con un murmullo corto · Reacción 3: se echa hacia atrás y suelta el aire despacio por la nariz, impresionada.*

### B-roll

Un B-roll por cada línea marcada 🎥 en el Guion: **2 a 4**, todos entre la revelación (beat 4) y antes del CTA (beat 8). Cada uno es un video generado con IA que se ve **encima** del host mientras sigue hablando (el audio de la generación no se corta), en el modo que eligió el usuario: pantalla dividida (el B-roll arriba, que se funde con un degradado sobre el host de abajo) o esquina (el B-roll a pantalla completa y el host que habla recortado, sin fondo, en la esquina inferior de su lado). Entra con la frase ancla y dura hasta que termina esa línea (1,5 a 5 s en pantalla).

Qué se muestra: lo que dice la frase, de forma literal y realista. El producto cuando se nombra o se da la prueba (el frasco sobre la mesa, una unidad lista en la palma junto al envase cerrado, el paquete llegando a la puerta), el lugar o la situación cuando B cuenta su historia (la alacena de noche, la cocina desordenada). Realista por defecto, como una foto; si la frase pide otra cosa (una animación médica de lo que pasa en el cuerpo), se pide eso. **Nunca aparecen los hosts** (ya están en pantalla), nadie mira a cámara y nadie habla. Y nunca objetos que invitan a texto inventado: lomos de libros, teclados, pantallas con texto, agendas o papeles escritos, cajas con etiquetas; el generador les inventa letras.

**Cómo se compone, según el modo.** El motor no muestra el B-roll entero, así que lo importante (lo que ilustra la frase: el producto entero con su etiqueta, la parte del cuerpo, la acción) se compone donde se va a ver:

- **Pantalla dividida**: el B-roll ocupa un poco más de la mitad de arriba de la pantalla, recortado al centro, y su parte de abajo se funde con un degradado sobre el host. De la imagen se ve más o menos la franja del medio. Todo lo que ilustra la frase **cabe en la franja del medio de la imagen, con aire alrededor; arriba y abajo solo queda fondo** (la pared, la mesa, el fondo liso). En el video, **cámara fija** (un acercamiento saca al sujeto de la franja).
- **Esquina**: el B-roll va a pantalla completa y el host que habla en esa línea ocupa, recortado, la esquina de abajo de su lado (un 62 % del ancho y casi la mitad del alto). Lo importante va **en el centro, en la mitad de arriba o del lado contrario, lejos de la esquina de abajo del lado de ese host** (A a la izquierda y B a la derecha, salvo que `podcast.lados` diga otra cosa); esa esquina es solo fondo.

**Con el producto**, para cualquier producto:

- **Cerrado, tal como viene**, si la foto lo muestra cerrado: nunca abriéndose, destapado ni con la tapa en la mano (el generador inventa la boca del envase y le cambia la forma). Si la frase habla de tomarlo o usarlo, se muestra una unidad ya lista (las cápsulas en la palma, una porción en una cucharita, una muestra) junto al envase cerrado.
- **Quieto**: nunca deslizándose ni arrastrado por la mesa (el video dobla y deforma la etiqueta). Si una mano lo trae o lo pasa, la mano lo suelta y se retira, y el producto queda quieto.
- **La mano nunca entre la cámara y la etiqueta.** La etiqueta de frente o hacia arriba, iluminada.
- **Luz suave y difusa**, sin contraluz y sin reflejos fuertes en un envase brillante.
- **Sin colores inventados**: el color del producto, de su contenido y de sus unidades sale de la foto o del brief; si no se sabe, no se nombra.
- **Dos B-roll de producto se ven distintos entre sí**: otro lugar y otro ángulo (uno de frente sobre una mesa, otro cenital en otra superficie).
- **Palabras neutras** en los prompts: "mesa", "encimera", "superficie"; nada de palabras de un solo país.

Por cada B-roll, su etiqueta con dónde va, y dos prompts completos en español, cada uno en su propio bloque de código, con la etiqueta `**Imagen:**` / `**Video:**` **fuera** del bloque:

~~~markdown
### 🎥 B-ROLL 1 — línea 5 (B · Generación 3) · sobre "[frase textual de la línea 5]" · 5 s

**Imagen:** · adjunta: la foto del producto   ← solo si el producto aparece; si no, "sin adjuntar nada"

```
Foto realista vertical 9:16, como tomada con una cámara real, de [lo que dice la frase, en concreto]. [Encuadre: primer plano / plano medio / cenital, con aire alrededor]. [Pantalla dividida: "[Todo lo que ilustra la frase, entero] cabe en la franja del medio de la imagen; arriba y abajo solo queda [el fondo]." / Esquina: "[El sujeto] queda [en el centro / en la mitad de arriba / hacia la derecha o la izquierda], lejos de la esquina de abajo a la [izquierda / derecha]; esa esquina es solo [el fondo]."]. [De dónde viene la luz: suave y difusa; si hay producto, le da de frente y la etiqueta queda iluminada, sin contraluz y sin reflejos fuertes]. Sobre [la superficie] solo hay: [lista]; no hay nada más. [Si hay producto: El producto es exactamente el de la imagen adjunta: misma forma, mismos colores, mismas proporciones, misma etiqueta legible; solo hay uno.] [Si hay una persona: de espaldas, de perfil o solo las manos, nunca entre la cámara y la etiqueta; no mira a cámara.] Sin texto sobreimpreso ni logos agregados. Un solo instante, sin collage.
```

**Video:** · Kling, 5 segundos, sin sonido

```
Duración: 5s. Video vertical 9:16 a partir de la imagen. [Pantalla dividida: Cámara fija. / Esquina: Cámara fija, o un solo movimiento suave que no lleve al sujeto hacia la esquina del host]. [La acción mínima que pide la frase: la mano suelta el frasco y se retira despacio fuera de la imagen; la puerta se abre y entra el paquete…]. La luz no cambia. Nadie habla: no hay voces ni bocas que se muevan. [Si hay producto: El producto no se desliza ni se mueve de su lugar; la etiqueta se mantiene idéntica y legible todo el clip; solo hay un [frasco / paquete / envase].] Sin cortes ni cambios de plano, sin texto, sin subtítulos, sin logos agregados.
```
~~~

En el prompt va solo la frase del modo que eligió el usuario, ya escrita (no las dos ni los corchetes). En esquina, el lado sale del host que habla en esa línea.

Reglas del B-roll:

- **La frase ancla es textual**: va letra por letra dentro de esa línea del Guion. El motor la busca en la transcripción para saber en qué segundo entra.
- **La foto del producto se adjunta siempre que el producto aparezca**, aunque sea de fondo, y en el manifiesto ese B-roll lleva `"referencias": ["producto"]`. Sin producto a la vista, `[]`. Sin foto del producto (servicio, digital), ningún B-roll lo muestra: se muestra el servicio en acción, el resultado en la vida de alguien, o a alguien usando el celular de espaldas o de perfil, sin que se vea la pantalla.
- **Compuesto para su modo**: en pantalla dividida, en la franja del medio y con cámara fija; en esquina, lejos de la esquina de abajo del host que habla en esa línea.
- **Siempre 5 segundos** y mudo: el motor lo pide así y lo recorta o lo acelera un poco para que encaje en su ventana.
- **Un solo instante en el prompt de imagen** (es una foto, no una secuencia) y **un solo movimiento en el de video**.
- **Nunca en una línea con cutaway, nunca en el CTA, nunca antes de la revelación.** El validador rechaza lo primero y avisa de lo demás.
- Un B-roll que se cuela en el CTA rompe la regla del estilo: el CTA siempre con los hosts a pantalla completa.

### Mapa de montaje

Tabla con una fila por unidad de montaje: `# · Tiempo · De dónde sale (Gen N · Línea N, o Gen N · Reacción N en negrita) · Qué va`. En "Qué va": quién habla a pantalla completa; si hay cutaway, de qué generación y qué reacción, después de qué frase (`tras`) y con su sonido; si hay 🎥, qué B-roll y en qué modo (pantalla dividida: el B-roll arriba con un degradado sobre el host, y el host abajo con la cabeza arriba; esquina: el B-roll a pantalla completa y el host recortado, sin fondo, en la esquina inferior de su lado). Debajo, tres notas: que las líneas de un mismo bloque se reparten por toda la línea de tiempo (es lo que compra el batching), que se corta siempre en la pausa y nunca dentro de una palabra, y qué reacciones quedan de repuesto.

Este mapa es exactamente lo que el manifiesto codifica (qué generación contiene cada línea, qué cutaway va en cuál y tras qué frase, qué B-roll sobre qué frase) y lo que usa quien monta a mano en la opción B del Paso final.

**Cómo arma el motor la conversación con este mapa** (para que el usuario sepa qué va a pasar):

1. Transcribe cada generación hablada y ubica el inicio y el fin de cada línea dentro del clip (`npm run lineas`); transcribe también los dos clips de reacciones, con sus sonidos (risas, "hmm"), para comprobar que no dicen ninguna palabra y saber en qué segundo pasa cada reacción. Corta cada clip en **segmentos, uno por línea**, siempre en las pausas entre líneas y nunca dentro de una (del fin de la línea anterior más la mitad de la pausa, hasta el fin de la línea más un poco de aire). Lo que el modelo diga después de la última palabra del guion no entra.
2. Pone los segmentos **en el orden del Guion** (1, 2, 3…), aunque salgan de generaciones distintas. Cada uno se oye a su volumen, sin música debajo.
3. En cada línea con cutaway, pone encima la reacción del otro host, **cortada donde pasa en su clip** (busca el sonido de esa reacción; si no lo encuentra, toma el tercio del clip que le toca y lo avisa) y **con su propio sonido, 6 dB por debajo de la voz**, durante 1,4 s. Entra justo al terminar la frase `tras`, con las reglas de "Dónde va cada cutaway": nunca en los primeros 2 s del turno; quien habla vuelve a cuadro al menos 0,3 s antes de terminar su turno (si no entra, lo acorta hasta 0,8 s, y si tampoco, lo deja fuera con un aviso); nunca encima de un B-roll. Un cutaway sin `tras` (un manifiesto viejo), o con una `tras` que no está en la línea, entra al empezar su línea si esa línea va en medio del turno, o a los 2 s del inicio del turno si es la primera (nunca antes de esos 2 s), con las mismas reglas; el plan lo avisa.
4. En cada línea con B-roll, abre la ventana desde la frase ancla hasta el fin de esa línea, menos un poco de aire (entre 1,5 y 5 s; si la frase cae muy al final, la adelanta) y pone el B-roll mudo encima. **Pantalla dividida**: el B-roll ocupa el 58 % de arriba de la pantalla, recortado al centro (de la imagen se ve la franja del medio), y su parte de abajo se funde con un degradado sobre el host, que va abajo encuadrado con la cabeza arriba, de modo que se ve también su micrófono. **Esquina**: el B-roll a pantalla completa y el host que habla **recortado, sin fondo** (un 62 % del ancho y casi la mitad del alto), pegado a la esquina inferior de su lado (A izquierda, B derecha). El recorte lo hace el paso `npm run recortar` (ver el Paso final); si falta, el plan deja al host en una ventana en esa esquina y avisa que hay que correrlo. El B-roll va a 1x; si dura más que la ventana, se acelera hasta 1,6x para que se vea más de él y se corta el resto; si dura menos, la ventana se acorta a su largo.
5. Sin transiciones, sin música. Subtítulos palabra por palabra con la palabra resaltada, encima de todo. **Mientras va un B-roll, los subtítulos suben**: en pantalla dividida quedan sobre la unión entre el B-roll y el host; en esquina, por encima del host recortado. Dos versiones de salida: con subtítulos y sin subtítulos.

### Notas de edición

No son parte del guion, pero van al final de la entrega, en cinco o seis líneas:

- **Sin música de fondo.** Un clip de podcast real no la lleva; el motor no la agrega y quien monte a mano tampoco debería. Lo que se oye es la voz y el tono del cuarto.
- **B-roll** solo en las líneas marcadas 🎥, en el modo elegido (pantalla dividida o esquina) y compuesto para él: en la franja del medio en pantalla dividida, lejos de la esquina del host que habla en esquina. No cubrir más del 30–40 % del anuncio: el espectador tiene que volver a la escena del podcast lo suficiente para que la ilusión aguante. El CTA, siempre con los hosts.
- **Reacciones con su sonido**, un poco más bajo que la voz, justo después de la frase que las provoca y nunca al comienzo de un turno: quien empieza a hablar se ve, y quien habla vuelve a cuadro para decir su remate.
- **Subtítulos** estilo clip de podcast (negrita, centro-abajo, palabra por palabra): los pone el motor, y mientras va un B-roll suben a la unión entre el B-roll y el host (o por encima del host recortado, en esquina). Quien monte a mano, igual, y un título de gancho arriba, porque el clip abre en frío.
- **Recortar más feo a propósito** (solo si se monta a mano): un 9:16 limpio se lee como IA. Los clips de podcast reales van con letterbox o algo apretados; copiar ese formato sube la credibilidad de inmediato.
- **Si una toma sale apurada**, volver a tirar ese clip, no reescribir. **Si se come el último fonema**, quien monta a mano puede parcharlo con esa palabra generada en un TTS por debajo; con el motor, se decide en la revisión si se regenera.

### Chequeo

Lista de verificación con ✅, que cubra al menos:
- Un extraño no sabe que es un anuncio hasta el segundo [N] (cuando entra el producto).
- El producto entra como recomendación dentro de una historia, no como pitch.
- CTA indirecto completo: pregunta de A → respuesta logística de B → endoso final de A.
- Una voz por host; la descripción de cada uno va idéntica en todas sus generaciones.
- Los 6 atributos de voz están en todas las generaciones habladas.
- Cada generación pide un entero de 3 a 15 s y sus palabras están dentro de la guía de esa duración (listar: Gen 1 · 10 s · 24 palabras…). Ninguna pasa de 26 palabras en 10 s (ni de ~40 en 15 s).
- Cada línea del Guion está en exactamente una generación, con su mismo número de orden y su mismo texto.
- Cada bloque de diálogo lleva el párrafo fijo de "She says each line exactly as written, only once", y la marca que puede leerse mal tiene su pronunciación en el Delivery, sin cambiar la línea.
- Los dos hosts tienen los hombros y los brazos dentro del cuadro, el micrófono más abajo que la boca y un fondo sin libros, teclados ni pantallas.
- Las reacciones son sin palabras: labios cerrados, cada una con su sonido no verbal, tres gestos distintos por host y la línea Audio con "No words in any language".
- Cada cutaway marca la frase que lo provoca, textual; no cae en la primera frase de un turno, deja al menos unas cinco palabras del turno después y no pisa un B-roll.
- Hay 2 a 4 B-roll, todos entre la revelación y antes del CTA, ninguno en una línea con cutaway, cada uno con su frase ancla textual y sus dos prompts, compuesto para su modo (franja del medio en pantalla dividida; lejos de la esquina del host en esquina) y, si muestra el producto, quieto, cerrado como en la foto y con la etiqueta a la vista.
- Sin saludo, sin presentación, sin "link en bio" a cámara, sin precio, sin urgencia, sin música.
- Total de palabras y segundos dentro de 75–135 / 25–45 s.
- N generaciones para M unidades de montaje.

---

## Lo que falla → qué hacer en su lugar

| Falla | En su lugar |
|---|---|
| Una generación por línea | Queda por debajo de 4 s, se rellena con aire, y cada clip estrena voz nueva → agrupar por host (ver "La aritmética") |
| Más de 26 palabras en un bloque de 10 s | El modelo apura para que entre → pedir los segundos que da la fórmula (hasta 15) o partir el bloque en dos, en un cambio de beat |
| El producto aparece en las primeras líneas | Se lee como anuncio desde el segundo 1 → el producto entra en el beat 5, nunca antes del segundo 15 |
| B recomienda antes de contar su historia | Suena a vendedora → beat 4 (revelación) siempre antes del beat 5 (producto) |
| Dos beneficios en una línea | Suena a landing → una cosa por línea, y mejor si es un detalle de uso que un beneficio |
| CTA dicho a cámara o "link abajo" | Rompe la ilusión → 3 movimientos del CTA indirecto |
| A y B con el mismo peso de palabras | Dos narradores, no una conversación → 35/65 |
| Cortes o movimientos de cámara en el prompt | El modelo cambia de ángulo a mitad del clip → cámara estática + primer cuadro |
| Guion y actuación mezclados en un bloque | Lecturas turbias → pares Línea / Delivery separados |
| Cola de calidad "4K, Ultra HD…" | Pide un render pulido que después hay que disimular → nada después de la línea Audio |
| Bloque abreviado con "[misma estructura]" | El manifiesto quedaría incompleto → todos los bloques completos |
| B-roll en una línea con cutaway, en el CTA o antes de la revelación | El validador lo rechaza o avisa → moverlo a otra línea del tramo revelación→prueba |
| B-roll con una frase ancla que no está en la línea | El motor no sabe dónde ponerlo → copiar la frase textual |
| B-roll compuesto a todo el alto en pantalla dividida | Se corta justo lo que ilustra la frase → todo en la franja del medio, cámara fija |
| B-roll con lo importante en la esquina del host (modo esquina) | El host recortado lo tapa → al centro, arriba o del lado contrario |
| Producto que se desliza, se arrastra o se abre en el B-roll | El video dobla la etiqueta o inventa la boca del envase → la mano lo suelta y se retira; cerrado si la foto lo muestra cerrado |
| La mano entre la cámara y la etiqueta, o dos B-roll de producto iguales | No se lee la marca, o parece el mismo plano dos veces → la mano a un costado; otro lugar y otro ángulo |
| Libros, teclados o pantallas en el fondo de un host o en un B-roll | El generador les inventa títulos legibles, y la hoja de un host se ve todo el anuncio → adornos sin letras |
| Host con un brazo cortado por el borde de la imagen | En esquina el recorte queda con una línea recta → hombros y brazos dentro del cuadro, aire a los lados |
| Micrófono delante de la boca | El modelo pierde los labios y en pantalla dividida se tapa justo lo que se ve → más abajo que la boca, hacia el lado al que mira |
| Reacción con palabras ("yes", "so", "yeah", "sí") | Se oye en el cutaway → labios cerrados, un sonido no verbal por reacción y "No words in any language"; se transcribe y, si dice algo, se regenera |
| Tres reacciones que terminan asintiendo | Dos cutaways se ven iguales → tres gestos distintos, cada uno con su sonido |
| Cutaway al comienzo de un turno | Tapa a quien empieza a hablar → después de la frase que lo provoca; quien empieza se ve unos 2 s |
| Cutaway sin frase `tras`, o con la frase al final del turno | El motor no sabe qué lo provoca y lo pone al empezar la línea (o a los 2 s del turno), o quien habla no alcanza a volver a cuadro → frase textual, con al menos unas cinco palabras del turno después |
| Cutaway mudo, o con el sonido de otro momento (montaje a mano) | El gesto y su sonido se separan → la reacción con su propio sonido, cortada donde pasa en su clip, un poco más baja que la voz |
| Palabras repetidas, cambiadas o agregadas en una generación | No se puede cortar dentro de una línea → se regenera, nunca "suena natural" (la única que no se regenera es la que el motor marca "tolerada": se informa con su segundo) |
| Una marca que se lee como se escribe | El modelo la pronuncia mal → cómo suena, en el Delivery de esa línea, sin cambiar la línea |
| Recorte del host y render a la vez | La computadora se traba y se pierde el trabajo → un proceso pesado a la vez |
| Música de fondo en el montaje | Suena a anuncio, no a podcast → sin música |
| Regenerar un clip entero por un fonema cortado (montaje a mano) | Parchar la palabra con TTS bajo el audio original |

---

