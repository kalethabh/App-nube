<!-- Parte de .claude/skills/anuncios-entrevista/SKILL.md: Producción (cómo se parten y miden los clips), Formato de entrega y Lo que falla. Vale igual que si estuviera allí. -->
## Producción — cómo se parten y miden los clips

### Un intercambio por clip

Cada clip es una idea completa: una pregunta con su respuesta, o una respuesta con su remate. Cuando la persona de la variante A narra su historia, sus líneas se agrupan en bloques que también cierran una idea (el problema; el descubrimiento; el uso y la prueba; el cierre).

### La duración se mide, no se fija

```
Duración = palabras ÷ 2,6          (habla en el caso lento, para que nunca corte)
         + 0,8s por cada cambio de voz
         + tiempo de acción         (1s: algo entra en cuadro o alguien se acomoda · 1,5s: una reacción sostenida, mirar algo en silencio, recibir el producto y leer la etiqueta, o la cara de no saber al final del gancho)
         + 0,5s de cierre
→ redondear hacia arriba al segundo entero
→ ese entero es lo que se pide (de 3 a 15: Omni Flash 1.2 acepta cualquier entero y cobra por segundo)
→ si pasa de 15, partir en un corte de idea completa (lo probado llega a 10)
```

Si en el caso rápido sobra aire, el motor lo recorta con los tiempos de cada palabra (la transcripción de la revisión): deja **0,12 s antes de la primera palabra y 0,25 s después de la última palabra del guion** (el último clip del gancho de A deja 0,8 s, para la cara de no saber). Cuenta la última palabra del guion, no la última que se oye: una repetición o una muletilla que el modelo agregue después del guion queda fuera. Para eso la transcripción tiene que ser del clip que está en `video/` (el motor lo comprueba por el tamaño del archivo): si falta o es de un clip anterior, el motor recorta como puede y avisa que corras `npm run lineas -- temp/[slug] --tomas N`. Si falta tiempo, el modelo corta palabras — y eso no se arregla.

**Presupuesto de palabras por clip** (sale de la fórmula):

| Clip | Dos voces (pregunta + respuesta) | Una voz (la historia de la variante A) |
|---|---|---|
| **15 s** (Omni 1.2, sin probar todavía) | hasta 35 | hasta 37 |
| **10 s** | 12 a 21 | hasta 25 |
| **8 s** | 10 a 17 | hasta 20 |
| **6 s** | 7 a 13 | hasta 15 |
| **4 s** | 5 a 8 | hasta 10 |

Los segundos intermedios (5, 7, 9, 11…) también se piden: su presupuesto queda entre el de sus vecinos.

Menos del mínimo desperdicia el clip; más del máximo corta. Un clip puede llevar pocas palabras a propósito cuando el momento es una reacción (la cara cambiando al oír algo). Ese aire es del guion, no desperdicio.

### Qué se ve del entrevistador

En variante B, solo su brazo. En variante A, nada: solo su voz en off. Una mano con el **micrófono inalámbrico de solapa** (el transmisor cuadrado negro con su cortavientos peludo, entre el pulgar y el índice, a la altura de la boca de la persona), que entra por un lado del cuadro. La otra mano, solo cuando entrega o muestra el producto: antes de la entrega no aparece, y después de entregar sale de cuadro. **Nunca su cara ni su cuerpo**: al entregar, solo entra su brazo por el borde. Las dos cosas se escriben en la lista de NO de cada clip, porque el modelo tiende a mostrar la otra mano gesticulando o la cara de perfil al entregar. La persona **mira al entrevistador, que está al lado de la cámara, no al lente** — y lo hace como una persona real: gesticula, se ríe, mira a otro lado un momento cuando piensa; su atención vuelve al entrevistador.

### Continuidad: personajes adjuntos + una imagen por clip

```
PERSONAJES — se generan una sola vez
  1. La persona entrevistada   → hoja de personaje: cuerpo entero, 3 vistas, fondo blanco
  2. La calle                  → la locación, vacía, sin gente
  3. La mano con el micrófono  → antebrazo y mano del entrevistador con el mic, fondo blanco (solo B)
  (El producto ya lo tiene el usuario en fondo blanco. El entrevistador no se genera.)

IMAGEN DEL CLIP 1  → la persona ya parada, en plena entrevista, con el brazo y el mic del
                     entrevistador en cuadro · adjunta: persona + calle + mano con micrófono
IMAGEN DEL CLIP N  → cómo está la persona al empezar el clip N (≈ cómo terminó el N-1),
                     siempre con el brazo y el mic en cuadro
                     · adjunta: persona + calle + mano con micrófono (+ producto si ya está en cuadro)

VIDEO DEL CLIP N   → se genera con INGREDIENTES, en este orden:
                       imagen 1 = la imagen del clip N (el prompt la usa como frame inicial)
                       imagen 2 = la mano con el micrófono (solo B)
                       imagen 3 = tu foto del producto (solo en los clips donde sale)
                     + el prompt de video, que nombra cada imagen por su número
```

- **Los personajes van adjuntos a cada imagen de clip.** Con la persona, la calle y el micrófono adjuntos, el modelo no tiene que inventar ninguno de los tres. Es lo que garantiza que se vean igual en todos los clips.
- **Todas las imágenes de clip llevan el brazo del entrevistador con el micrófono en cuadro** (por eso se adjunta también la mano con el mic al generarlas). Así el video arranca sabiendo desde el primer cuadro cómo es la persona, la calle, el mic y el brazo: no inventa nada. Del entrevistador nunca se ve más que ese brazo.
- **El producto va dos veces: en la imagen del clip donde se ve y como imagen 3 del video.** Si no está en el primer cuadro, el generador lo hace entrar distinto; si no va como ingrediente, puede cambiarle la etiqueta. En el clip de la entrega (B, peldaño 3), la imagen ya muestra la otra mano del entrevistador entrando por el mismo lado con el producto (cerrado, tal como viene), todavía sin que la persona lo tome; en los clips siguientes, el producto está donde lo dejó la línea "Termina:" del anterior. Esas imágenes llevan la foto del producto adjunta, y sus videos la llevan como imagen 3.
- **La continuidad se escribe dos veces.** Cada prompt de video termina con una línea `Termina:` que dice cómo queda la persona (postura, manos, qué sostiene, expresión). La imagen del clip siguiente **empieza con esa misma línea**. No va a ser idéntica al último cuadro del clip anterior (no se usa frame final), pero se le parece lo suficiente para que el corte se sienta fluido; en B, además, el motor pone un fundido corto en cada corte.
- **La cámara no se mueve en ningún clip.** El clip 1 ya arranca con la persona parada en plena entrevista (no viene caminando), de los muslos hacia arriba, y así se queda todo el anuncio.
- **Un solo lado para todo el anuncio.** El brazo con el micrófono entra por el lado que el usuario eligió en el briefing (por defecto, el izquierdo), la persona mira hacia ese lado, y cuando el entrevistador entrega el producto lo hace con **la otra mano**, entrando por ese mismo lado. Los iconos no dependen de ese lado: en A van en pareja, uno a cada lado de la persona; en B, de a uno, en el centro sobre su pecho. Ese lado se escribe igual en el personaje 3, en todas las imágenes de clip, en todos los prompts de video y en el manifiesto (`lado_mic`).
- **Continuidad física, sin magia.** El entrevistador entrega el producto listo, cerrado tal como viene ("le entrega [el producto] cerrado"); nadie lo abre ni lo destapa en cámara, y quien lo recibe no lo guarda ni lo deja: lo sigue sosteniendo, y en el cierre lo abraza o lo tiene en la mano, con su bolso o mochila como siempre. Se dice quién sostiene qué y con qué mano, y qué no debe duplicarse ("solo hay un [producto]").
- Si un clip sale con otra cara, otra ropa u otra calle: la imagen del clip salió mal (revísala en `img/`) o el video se alejó de ella. Se rehace con prompts corregidos (Paso final).

### Cómo se escriben los prompts

En español, en frases simples, como se le explicaría a una persona. **Lo que sí funciona**: decir quién hace qué con qué, en orden; decir el estado de cada objeto (cerrado tal como viene, en qué mano); decir cómo termina. **Lo que empeora el resultado**: coordenadas de pantalla ("entra por la esquina inferior izquierda"), micro-coreografía ("gira la tapa tres veces", "sujeta con tres dedos"), maniobras con el producto (abrirlo, destaparlo, guardarlo), adjetivos de cámara, palabras de cine ("cinematic", "bokeh"), colas de calidad ("4K, Ultra HD"), palabras como *overcast, dull, flat* para la luz, y objetos que invitan a texto inventado en los fondos (lomos de libros, teclados, pantallas con texto): el modelo les escribe títulos que no existen.

**Usa palabras neutras** para los objetos, que se entienden igual en cualquier país: "mesa", "encimera", "superficie"; nada de regionalismos que el modelo pueda leer como otra cosa.

**La marca se pronuncia bien.** Si el nombre de la marca, la tienda o la app se puede leer mal (es inventado, mezcla idiomas, junta dos palabras), en la línea de cómo lo dice se aclara cómo se pronuncia (`Dice la marca como "[cómo suena]", con el acento en "[sílaba]".`), **sin cambiar la línea del diálogo**: la línea queda escrita como es, porque contra ella se alinean los subtítulos y la revisión.

Y **siempre una lista de "Lo que NO debe pasar"** al final de cada prompt de video, adaptada a ese clip: sin ella el modelo llena los huecos con lo que se le ocurre.

---

## Formato de entrega

Con la variante elegida, armas **todo de un tiro** el paquete, con estos bloques, en este orden y con estos nombres (nunca "Sección A/B"):

- **Variante A**: Ficha del anuncio · Guion · Personajes · Imagen de cada clip · Prompts de video · Iconos del gancho · B-roll de la historia · B-roll de cierre · Plan de montaje.
- **Variante B**: Ficha del anuncio · Guion · Personajes · Imagen de cada clip · Prompts de video · Iconos de las menciones · El producto al centro · B-roll de cierre · Plan de montaje.

Y con eso, el manifiesto de producción (Sección G), que se escribe en su archivo. **El paquete no se muestra en el chat al terminar**: queda interno, en el manifiesto, y en el chat van solo el resumen corto y la pregunta del Paso final. Este formato es el que se usa cuando el paquete sí se entrega (opción C, o si pide verlo o ver una parte), siempre sin el manifiesto, que nunca se muestra. El "Chequeo final" es un repaso que haces en silencio antes de responder. Cuando el paquete se entrega, va completo: nunca una muestra, nunca "¿quieres que te dé el resto?".

### Ficha del anuncio

Tabla: Producto · Variante elegida (y por qué en una línea) · Público · Dolor · Ángulo · Lo que ya probó / hábito muerto · Prueba concreta · Cierre · Llamado a la acción (el texto que irá en pantalla) · Persona entrevistada · Entrevistador (solo brazos: color de piel) · Ciudad · Lado por donde entra el brazo del entrevistador · Cómo se pronuncia la marca (si se puede leer mal) · Duración total aproximada y número de clips · Palabras totales · Generaciones totales (personajes + imágenes de clip + clips + iconos + B-roll, cada B-roll con su imagen y su video).

### Guion

El guion en orden, con una etiqueta por clip en negrita: **[CLIP 3 · LO QUE YA PROBÓ · 8 s]**, y debajo las líneas con el rol en negrita: **Entrevistador —** "…" / **Ella —** "…". Las notas de montaje van entre líneas como `> 🎬 nota`: en A, los iconos de cada pregunta y con qué palabra (la opción elegida) llega el check, el congelado después del gancho, con qué frase entra cada B-roll; en B, qué icono aparece con qué mención, dónde aparece el producto al centro (con su clic), el fundido entre clips y el B-roll de cierre. En variante A, después del congelado, las líneas de la historia van agrupadas por clip con su etiqueta **[CLIP 4 · LA HISTORIA, parte 1 — solo su voz · 10 s]**.

Si vino de un guion externo (Paso 0), arriba va la nota corta con el antes y el después.

### Personajes

Tres prompts de imagen en variante B (dos en variante A: sin la mano con el micrófono), cada uno en su bloque de código con su etiqueta. Se generan una sola vez, y el motor los adjunta a cada imagen de clip. Al final, una línea: *"Cuando el motor las genere, se revisan las tres antes de seguir: dedos, texto raro, cosas que no van. Todo lo que esté ahí se va a repetir en cada clip."*

**`### 🖼️ PERSONAJE 1 — La persona entrevistada (hoja de personaje)`**

```
Hoja de personaje de [una mujer / un hombre] de [edad], [quién es según el
briefing], de [ciudad]. Cuerpo entero, tres vistas en la misma imagen, una al
lado de la otra: de frente, de tres cuartos y de perfil. Fondo blanco liso.
Misma ropa en las tres vistas: [ropa descrita con su desgaste: "camiseta azul
marino lavada, con el cuello algo estirado, chaqueta oscura, jeans, zapatillas
blancas usadas", bolso o mochila si lleva]. Sin logos ni letras en la ropa.
Cara real: piel con poros, tono desparejo, sin maquillaje, sin retoque, pelo
algo despeinado, expresión tranquila y normal. Proporciones de persona común,
no de modelo. Sin texto en la imagen. Aspect 9:16.
```

**`### 🖼️ PERSONAJE 2 — La calle`**

```
Foto tomada con celular de una vereda en [ciudad], [dos o tres detalles
reconocibles del lugar: tipo de edificios, árboles, un local de esquina, motos
estacionadas]. La vereda está vacía, sin gente. Encuadre vertical, cámara a la
altura del pecho, un poco descentrada, como una foto tomada apurada. Luz de día
natural. Sin texto agregado. Aspect 9:16.
```

**`### 🖼️ PERSONAJE 3 — La mano con el micrófono`** (solo variante B)

```
Antebrazo y mano [izquierda / derecha] de un hombre, piel [color según el
briefing], sin manga, sosteniendo entre el pulgar y el índice un micrófono
inalámbrico apuntando hacia adelante como si fuera a entrevistar a alguien. El
micrófono es tipo transmisor: cuadrado, negro, un poco más grande que una caja
de fósforos, con un cortavientos peludo gris en la parte de arriba y un clip
atrás. El antebrazo y la mano aparecen desde el lado [izquierdo / derecho] de
la imagen. Fondo blanco liso. Solo el antebrazo y la mano con el micrófono,
nada más. Aspect 9:16.
```

Con el entrevistador a la izquierda (lo normal): **mano izquierda entrando por el lado izquierdo de la imagen**. Si el usuario lo quiere a la derecha, se escribe "derecha" y "lado derecho" aquí, en todas las imágenes de clip y en todos los videos: la persona siempre mira hacia ese lado, y el producto se entrega desde ese mismo lado con la otra mano.

Si la mano sale del lado equivocado (izquierda en vez de derecha o al revés): no la regeneres con más palabras — los modelos de imagen confunden izquierda y derecha todo el tiempo. Se voltea horizontalmente (una mano izquierda espejada es una mano derecha exacta): guarda la original en `historial/` y escribe la volteada con el mismo nombre (`ffmpeg -i img/mano-mic.png -vf hflip img/mano-mic-volteada.png`, y después renómbrala a `img/mano-mic.png`).

### Imagen de cada clip

Un prompt de imagen por clip, cada uno con su etiqueta diciendo qué se adjunta (el motor lo hace con los ids del manifiesto). Son cortos: dicen qué imágenes usar, cómo está la persona en ese instante, y el encuadre. Las plantillas de abajo son las de la variante B; para la A se quitan el brazo y el micrófono (ver "Variante A — ajustes a las plantillas").

**`### 🖼️ IMAGEN DEL CLIP 1 · adjunta: hoja de personaje + calle + mano con micrófono`**

```
Usa las imágenes adjuntas: la hoja de personaje es [la mujer / el hombre], la
foto de la calle es el lugar, y la mano con el micrófono es la mano del
entrevistador. [Ella / Él] está parada en esa vereda, de forma natural, en
plena entrevista, [con las manos libres y el bolso cruzado al pecho / lo que
lleve según la hoja de personaje]. La mirada de [ella / él] va hacia el lado
izquierdo de la imagen, donde está el entrevistador, que no se ve; no mira a
la cámara. El brazo del entrevistador con el micrófono entra por el lado
izquierdo de la imagen y queda cerca de [ella / él], a la altura de su boca.
Plano desde los muslos hacia arriba, encuadre vertical. Nadie más en cuadro.
Misma cara, misma ropa, misma calle y mismo micrófono que en las imágenes
adjuntas. Aspect 9:16.
```

**`### 🖼️ IMAGEN DEL CLIP N · adjunta: hoja de personaje + calle + mano con micrófono [+ tu foto del producto]`**

```
Usa las imágenes adjuntas: la hoja de personaje es [la mujer / el hombre], la
foto de la calle es el lugar, y la mano con el micrófono es la mano del
entrevistador. [Si tiene producto: La foto del producto es [producto], con su
etiqueta exactamente igual.]
[Ella / Él] está [la línea "Termina:" del clip anterior, copiada tal cual:
postura, manos, qué sostiene y cómo, expresión]. Está parada de forma natural,
en medio de una conversación. La mirada de [ella / él] va hacia el lado
izquierdo de la imagen, donde está el entrevistador, que no se ve; no mira a
la cámara. El brazo del entrevistador con el micrófono entra por el lado
izquierdo de la imagen y queda cerca de [ella / él], a la altura de su boca.
Plano desde los muslos hacia arriba. Nadie más en cuadro. Misma cara, misma
ropa, misma calle y mismo micrófono que en las imágenes adjuntas. Aspect 9:16.
```

Con el entrevistador a la derecha, "izquierdo" pasa a "derecho" en la mirada y en el brazo, en todas las imágenes de clip.

**La imagen del clip de la entrega** (B, peldaño 3) agrega, antes del encuadre: "La otra mano del entrevistador entra por el mismo lado, un poco más abajo, con [el producto cerrado, tal como viene / el celular con la pantalla ya encendida hacia ella / el producto cerrado y una unidad ya lista en la palma o en una cucharita, si es algo que se prueba], todavía sin que [ella / él] lo tome; [ella / él] lo mira con desconfianza." Esa imagen lleva la foto del producto adjunta. Del entrevistador, en esa imagen, solo entran sus dos antebrazos por el borde: nunca su cara ni su cuerpo.

Todas las imágenes de clip tienen el mismo encuadre (muslos hacia arriba) y el brazo con el mic entrando por el mismo lado. Lo único que cambia entre una y otra es lo que la persona hace, tiene en las manos y expresa — copiado de cómo terminó el clip anterior.

### Prompts de video

Un bloque completo por clip, con etiqueta `### 🎬 CLIP N — [nombre del beat] · Ns · N palabras · ingredientes: imagen del clip N [+ mano con micrófono] [+ tu foto del producto]`. Encima del primer bloque, una sola línea: *el motor genera cada clip a 1080p, 9:16, con audio, pidiendo la duración de la etiqueta. Se genera con ingredientes: imagen 1 = la imagen del clip (el prompt la usa como frame inicial); imagen 2 = la mano con el micrófono; imagen 3 = tu foto del producto, en los clips donde sale.* (En A: *se genera con un ingrediente, la imagen del clip, que el prompt usa como frame inicial.*)

**Plantilla de clip con dos voces** (sustituye los corchetes; el género según la persona):

```
Usa la misma imagen de [la mujer / el hombre] en la calle (imagen 1), con sus
mismos accesorios, ropa y el lugar, como frame inicial del video; y la mano
con el micrófono (imagen 2) es la mano del entrevistador. [Si el producto está
en el clip: La foto del producto (imagen 3) es [el producto], con su etiqueta
exactamente igual.]

[Ella / Él] está parada de frente, hablando con el entrevistador, que está al
lado de la cámara y no se ve. La mano con el micrófono está por el lado
izquierdo del video, cerca de [ella / él]; [ella / él] mira hacia ese lado.
[Qué pasa, en frases
simples y en orden: qué hace mientras escucha la pregunta, qué hace mientras
responde, qué entra en cuadro y qué sale, qué hace con las manos.] Todo ocurre
de manera natural.

Mientras el entrevistador habla, el micrófono está retraído hacia el
entrevistador, y cuando va a hablar la persona entrevistada el micrófono está
a la altura de su boca para que hable.

Esto es el diálogo:

Entrevistador: "[pregunta completa]"
[Ella / Él] (persona entrevistada): "[respuesta completa]"

[Cómo lo dice: una frase.] Voz del entrevistador: [género, edad, acento,
intención]. Voz de [ella / él]: [género, edad, acento, intención; habla más
despacio que él]. [Si en el clip se dice la marca y se puede leer mal: Dice la
marca como "[cómo suena]", con el acento en "[sílaba]".] Sonido de calle de
[ciudad]: [tres o cuatro sonidos]. Que se diga cada palabra completa. Pasan
algunas personas caminando por la vereda, todo de forma natural.

Lo que NO debe pasar:
- No aparece ninguna otra persona. [Del entrevistador solo se ve su mano con el micrófono. / En el clip de la entrega: Del entrevistador solo se ven sus brazos: el del micrófono y el que entrega [el producto].]
- [Ella / Él] no mira a la cámara: mira al entrevistador, que está al lado.
- No se corta ninguna palabra del diálogo. [Ella / Él] no repite lo que dice el entrevistador.
- La cámara no se mueve ni cambia de ángulo.
- Nadie repite palabras ni agrega palabras que no están en el diálogo.
- El entrevistador hace cada pregunta una sola vez, de corrido, sin repetirla.
- [Ella / Él] dice su última frase una sola vez, con esas mismas palabras, y no repite nada después.
- [Antes de la entrega: La otra mano del entrevistador no aparece: solo se ve la mano con el micrófono.]
- [En la entrega: La cara y el cuerpo del entrevistador nunca entran en cuadro: al entregar [el producto] solo entra su brazo por el borde.]
- [Después de la entrega: La cara y el cuerpo del entrevistador nunca entran en cuadro.]
- [Si hay producto: El producto no cambia: misma etiqueta que en la imagen. Solo hay un [producto], y sigue cerrado todo el clip: nadie lo abre.]
- [Si hay producto: [Ella / Él] no suelta [el producto]: no se le cae ni lo deja en ningún lado.]
- [Si una respuesta es una sola palabra: [Ella / Él] dice solo esa palabra: no dice "ahm", "eh" ni nada más.]
- [Lo propio de este clip: "no sigue caminando", "no camina ni sale de cuadro", etc.]

Termina: [cómo queda al final: postura, manos, qué sostiene y cómo, expresión].
```

Lo que va **en todos los clips** tal cual: la primera línea de ingredientes (la imagen 1 como frame inicial, con la persona, el lugar y la mano con el mic como imagen 2), "Todo ocurre de manera natural", la línea del micrófono que se retrae cuando habla él y se acerca cuando habla [ella / él], "Esto es el diálogo:", la línea de voces y sonido con "Que se diga cada palabra completa", las siete primeras líneas de la lista de NO, y "Termina:". **En el clip de la entrega**, la primera línea de NO se adapta, porque ahí también entra el brazo que entrega: "No aparece ninguna otra persona. Del entrevistador solo se ven sus brazos: el del micrófono y el que entrega [el producto]." Lo que **cambia según el clip**: la frase de la imagen 3 (solo donde sale el producto), qué pasa, el diálogo, cómo lo dice, las líneas de NO del entrevistador y del producto que le tocan a ese clip, las propias del clip, y cómo termina. En un celular o una app, la línea del producto dice "Solo hay un celular, con la pantalla encendida todo el clip" en vez de "sigue cerrado".

**Ejemplo de la entrega de un producto** (variante B, peldaño 3 — en el estilo que funciona). Producto, persona y copy inventados solo para mostrar la forma: **nunca copies sus frases, su producto ni sus ideas**.

```
Usa la misma imagen de la mujer en la calle (imagen 1), con sus mismos
accesorios, ropa y el lugar, como frame inicial del video; y la mano con el
micrófono (imagen 2) es la mano del entrevistador. La foto del producto
(imagen 3) es la barra de protector solar, con su etiqueta exactamente igual.

Ella está parada de frente, hablando con el entrevistador, que está al lado de
la cámara y no se ve. La mano con el micrófono está por el lado izquierdo del
video, cerca de ella; ella mira hacia ese lado. El entrevistador le entrega la
barra cerrada, con su tapa puesta, con su otra mano, por el mismo lado del
micrófono. Ella la recibe con las dos manos, mira la etiqueta con desconfianza
y la lee de cerca. El brazo que le entregó la barra sale de cuadro. Todo
ocurre de manera natural.

Mientras el entrevistador habla, el micrófono está retraído hacia el
entrevistador, y cuando va a hablar la persona entrevistada el micrófono está
a la altura de su boca para que hable.

Esto es el diálogo:

Entrevistador: "Toma, léelo tú."
Ella (persona entrevistada): "¿Protector en barra? …¿Y esto no me deja la cara blanca?"

Lo dice con desconfianza, alargando la pregunta. Voz del entrevistador: hombre
joven, acento tapatío, curioso y amable. Voz de ella: mujer de 31, acento
tapatío, práctica y algo burlona, habla más despacio que él. Sonido de calle de
Guadalajara: tráfico, pasos, un claxon lejano, pájaros en los árboles. Que se
diga cada palabra completa. Pasan algunas personas caminando por la vereda,
todo de forma natural.

Lo que NO debe pasar:
- No aparece ninguna otra persona. Del entrevistador solo se ven sus brazos: el del micrófono y el que entrega la barra.
- Ella no mira a la cámara: mira al entrevistador, que está al lado.
- No se corta ninguna palabra del diálogo. Ella no repite lo que dice el entrevistador.
- La cámara no se mueve ni cambia de ángulo.
- Nadie repite palabras ni agrega palabras que no están en el diálogo.
- El entrevistador hace cada pregunta una sola vez, de corrido, sin repetirla.
- Ella dice su última frase una sola vez, con esas mismas palabras, y no repite nada después.
- La cara y el cuerpo del entrevistador nunca entran en cuadro: al entregar la barra solo entra su brazo por el borde.
- El producto no cambia: misma etiqueta que en la imagen. Solo hay una barra, y sigue cerrada todo el clip: nadie la abre.
- Ella no suelta la barra: no se le cae ni la deja en ningún lado.

Termina: ella sosteniendo la barra cerrada con las dos manos, con la etiqueta
hacia ella, mirando al entrevistador con una ceja levantada.
```

**Si el producto se prueba en el momento** (algo que se come, se toma, se huele o se pone en la piel), el clip de la entrega cambia así: la imagen muestra la otra mano del entrevistador con [el producto] cerrado y una unidad ya lista (en la palma, en una cucharita, una muestra); en el video, "[Ella / Él] toma [la unidad] y la prueba. Después recibe [el producto] cerrado de esa misma mano, y el brazo sale de cuadro."; y en la lista de NO, "Nadie abre [el producto]: [la unidad] ya viene lista." El envase nunca se abre en cámara, y "Termina:" deja a la persona con [el producto] cerrado en la mano.

**Plantilla del clip de cierre** (variante B: habla solo el entrevistador; la persona está en pantalla sin hablar):

```
Usa la misma imagen de [la mujer / el hombre] en la calle (imagen 1), con sus
mismos accesorios, ropa y el lugar, como frame inicial del video; y la mano
con el micrófono (imagen 2) es la mano del entrevistador. [Si tiene el
producto: La foto del producto (imagen 3) es [el producto], con su etiqueta
exactamente igual.]

[Ella / Él] no habla en este clip. [Qué hace en silencio, en frases simples:
sigue con [el producto] abrazado contra el pecho con las dos manos, con su
[bolso / mochila] al hombro como siempre, y sonríe mientras escucha / sigue
con el celular en la mano, con la pantalla hacia [ella / él], y sonríe.] La
voz del entrevistador se escucha fuera de cámara.

Entrevistador: "[línea de cierre con la marca]"

Voz del entrevistador: [la misma descripción de siempre, idéntica]. [Si la
marca se puede leer mal: Dice la marca como "[cómo suena]", con el acento en
"[sílaba]".] Sonido de calle de [ciudad]: [los mismos sonidos]. Que se diga
cada palabra completa. Pasan algunas personas caminando por la vereda, todo de
forma natural.

Lo que NO debe pasar:
- No aparece ninguna otra persona. Del entrevistador solo se ve su mano con el micrófono.
- [Ella / Él] no habla ni mueve los labios.
- No se corta ninguna palabra.
- La cámara no se mueve ni cambia de ángulo.
- Nadie repite palabras ni agrega palabras que no están en el diálogo.
- El entrevistador dice su línea una sola vez, de corrido, y no repite nada después.
- La cara y el cuerpo del entrevistador nunca entran en cuadro.
- [Si tiene el producto: [Ella / Él] no suelta [el producto], no lo guarda y no se le cae: lo tiene abrazado contra el pecho hasta el final.]
- [Si tiene el producto: No aparece un segundo [producto]. [Ella / Él] no se va de cuadro.]

Termina: [cómo queda: con [el producto] abrazado contra el pecho y el bolso al
hombro, sonriendo, mirando al entrevistador].
```

**Plantilla de clip con una voz** (la historia de la variante A, después del gancho):

```
Usa la misma imagen de [la mujer / el hombre] en la calle (imagen 1), con sus
mismos accesorios, ropa y el lugar, como frame inicial del video.

[Ella / Él] le está contando algo al entrevistador, que está frente a [ella /
él], junto a la cámara, y no se ve. Lo mira de frente mientras habla, a veces
mirando un momento a otro lado mientras recuerda. Dice estas líneas en orden,
con pausas naturales entre ellas, como si el otro reaccionara. Todo ocurre de
manera natural.

[Ella / Él]: "[línea 1]"
[Ella / Él]: "[línea 2]"

[Cómo lo dice: una frase.] Voz de [ella / él]: [la misma descripción que en
el gancho, idéntica]. [Si en el clip dice la marca y se puede leer mal: Dice la
marca como "[cómo suena]", con el acento en "[sílaba]".] Sonido de calle de
[ciudad]: [los mismos sonidos]. Que se diga cada palabra completa. Pasan
algunas personas caminando por la vereda, todo de forma natural.

Lo que NO debe pasar:
- No aparece ninguna otra persona, ninguna mano ni ningún micrófono. Solo [ella / él].
- [Ella / Él] no mira a la cámara ni a los lados: mira al entrevistador que tiene delante y que no se ve.
- No se corta ninguna palabra.
- La cámara no se mueve ni cambia de ángulo.
- Nadie repite palabras ni agrega palabras que no están en el diálogo.
- [Ella / Él] dice su última frase una sola vez, con esas mismas palabras, y no repite nada después.

Termina: [cómo queda, terminando en "mirando al frente"].
```

Los clips de la historia se generan a velocidad normal, con sus pausas naturales: el paso `voz` del motor les quita los silencios de adentro y los pasa a 1,2x después de la revisión. No los escribas apurados ni con menos pausas para compensar.

**Variante A — ajustes a las plantillas.** En la A el entrevistador es solo voz en off: nunca se ve su brazo, su mano ni un micrófono. Por eso:
- **Personajes**: solo la hoja de personaje y la calle. No se entrega el personaje 3.
- **Imagen de cada clip**: se adjuntan hoja de personaje + calle (nunca el producto: en la historia no se la ve, y en el gancho todavía no existe). Se quita la frase del brazo con el micrófono y **cambian la mirada y el encuadre**: "[Ella / Él] mira al frente, al entrevistador que tiene delante y que no se ve; no mira a la cámara ni a los lados. Plano de la cintura hacia arriba, [ella / él] centrada. Sin micrófono, sin entrevistador en cuadro."
- **Las líneas "Termina:" de la variante A** (que la imagen del clip siguiente copia tal cual) dicen siempre **"mirando al frente"**, nunca "mirando al entrevistador". Ejemplo: "Termina: él con los hombros sueltos y una sonrisa tranquila, mirando al frente." Nada de "hacia el lado izquierdo de la imagen": eso es solo de la B.
- **Clip del gancho** (dos voces, las tres preguntas y el silencio): se usa la plantilla de dos voces con la primera línea de la A, solo con la imagen 1 ("Usa la misma imagen de [la mujer / el hombre] en la calle (imagen 1), con sus mismos accesorios, ropa y el lugar, como frame inicial del video."), **sin** la línea del micrófono que se retrae, con "Entrevistador (voz en off):" como etiqueta, y con la acción diciendo que [ella / él] habla de frente con el entrevistador que tiene delante. En la lista de NO, las dos primeras pasan a "No aparece ninguna otra persona, ninguna mano ni ningún micrófono. Solo [ella / él]." y "[Ella / Él] no mira a la cámara ni a los lados: mira al entrevistador que tiene delante."; siguen las demás fijas (no se corta ninguna palabra, la cámara, "Nadie repite palabras…", "El entrevistador hace cada pregunta una sola vez, de corrido, sin repetirla."), y no van las del entrevistador ni las del producto. El silencio de la tercera pregunta se escribe en la acción ("se queda callada, con cara de no saber, hasta el final del clip"): esa cara sostenida es la que el motor muestra 0,8 s antes del congelado. En el clip que termina con ese silencio, la línea de la última frase se cambia por la del silencio: si dice una muletilla ("Eh…"), esa muletilla va en el diálogo, y en la lista de NO: "[Ella / Él] dice solo esa palabra y se queda callada: no dice "ahm", "eh" ni nada más."; si no dice nada: "[Ella / Él] no contesta: se queda callada hasta el final."
- **Clips de la historia**: la plantilla de una voz de arriba, tal cual. Se generan completos (de ahí sale la voz); en el montaje no se ven.

Cuando el entrevistador tiene que entregar algo (solo en variante B): "le entrega [el producto] cerrado, listo, con su otra mano, por el mismo lado del micrófono", y cuando ya lo entregó, "el brazo sale de cuadro". Nadie lo abre ni lo guarda. El mic ocupa una mano; el producto siempre va en la otra. Si se muestra algo en pantalla: primero hacia la persona, ella lo mira en silencio, y recién después gira hacia la cámara.

### Iconos del gancho (variante A)

Por cada pregunta de opción del gancho, **dos iconos**: uno por opción. Aparecen juntos, **en pareja, uno a cada lado de la persona** a la altura del pecho, cuando el entrevistador dice las dos opciones. Cuando la persona elige, **el check entra debajo del icono elegido, con su sonido, justo cuando ella dice la palabra de esa opción** (el motor la busca en la respuesta, siempre después de las opciones, nunca en la pregunta: la última palabra de "check con" que también está en "aparecen con", sin contar palabras vacías como "de", "la", "un", "uno"). El grupo se va cuando empieza la pregunta siguiente, pero nunca antes de un momento después del check (0,9 s), para que el check se vea. En la tercera pregunta (la que no sabe contestar) **no hay elección**: los dos iconos aparecen y se quedan 2,5 s, sin check. Si el gancho va en dos clips, cada grupo pertenece al clip donde se dice su pregunta, y sus frases (aparece, desaparece, check) son de ese mismo clip; si la pregunta siguiente cae en el otro clip, el grupo desaparece solo (frase de desaparición en `null`).

Formato, un grupo por pregunta:

~~~markdown
**Pregunta 1 — "[la pregunta]"** · clip 1 · aparecen con: "[las dos opciones, como se dicen]" · desaparecen con: "[primeras palabras de la pregunta 2]" · elegido: `icono-[opción]` · check con: "[la respuesta, textual: dice la palabra de la opción elegida igual que en la pregunta, con su muletilla o su palabra de más]"

`### 🖼️ icono-[opción A]`
```
[prompt]
```

`### 🖼️ icono-[opción B]`
```
[prompt]
```
~~~

Plantilla del prompt de un icono (en español, uno por icono, completo):

```
Icono plano, estilo sticker, de [la cosa: una persona sentada en una silla de
oficina / una copa de vino tinto / un reloj despertador]: [dos o tres detalles
simples que lo hagan reconocible de un vistazo]. Colores vivos, contorno blanco
grueso alrededor de toda la figura, sobre fondo transparente, sin texto, sin
sombra proyectada. Centrado, ocupa casi todo el cuadro. Cuadrado 1:1.
```

- Cada icono tiene un `id` que empieza por `icono-` y es único en el anuncio (`icono-sentado`, `icono-de-pie`).
- Las frases van **textuales** de la línea de su clip y únicas dentro de ella: "aparecen con" = la frase de la pregunta donde se oyen las dos opciones; "desaparecen con" = las primeras palabras de la pregunta siguiente (o `null` en la última); "check con" = la respuesta de la persona, entera y como la dice, con la palabra de la opción elegida (la misma que está en "aparecen con") y su muletilla o su palabra de más ("Eh… alta.", "Video, claro."). La respuesta nunca es solo esa palabra: el motor compara palabras, sin puntuación ni mayúsculas, así que "Video." sería lo mismo que el "video" de la pregunta, y la muletilla o la palabra de más es lo que la hace única en la línea. El check se busca después de las opciones, nunca en la pregunta.
- El motor los genera cuadrados con fondo transparente y los muestra recortados; si el modelo devuelve fondo, los muestra dentro de una tarjeta blanca redondeada con sombra. Sigue viéndose como sticker: no es un defecto. Si un icono sale con una mancha semitransparente dentro de la figura (el centro de un sol, de una flor), el motor la tapa solo con el color de alrededor y guarda la original en `historial/`; un hueco totalmente transparente (un anillo, el asa de una taza) se respeta, porque puede ser a propósito. Para tapar, el motor usa Python con Pillow y numpy: si faltan, lo avisa y deja el icono como vino (ver "Las imágenes, antes de pagar los clips").

### B-roll de la historia (variante A)

Después del congelado solo se oye la voz de la persona, y el video es una **cadena de B-roll generados con IA**, uno detrás de otro, sin nadie que hable. Un B-roll por idea, **cada 3 a 6 segundos de voz** (entre 6 y 12 en total en un anuncio normal). Cada uno declara con qué frase textual de la historia entra, y el primero arranca con la historia (su frase son las primeras palabras del primer clip de la historia). Cada clip de la historia tiene al menos un B-roll, y entre dos frases de entrada nunca pasan más de 8 s de voz (unas 20 palabras): si pasan, falta un B-roll en medio.

Qué muestra cada uno, según lo que se dice en ese momento: **personas hiperrealistas** viviendo el problema o el uso (en su casa, en su trabajo, en la calle; nunca mirando a cámara), **animación médica 3D** cuando lo que dice habla de lo que pasa dentro del cuerpo (circulación, digestión, una articulación), **el producto real**, con su foto adjunta, cuando lo nombra o cuenta cómo lo usa, o **una escena del problema o del uso** (la alacena con los frascos abandonados, la mesa del desayuno). Si el B-roll muestra a la propia persona entrevistada (en su casa, en su trabajo), se adjunta su hoja de personaje.

Formato, un bloque por B-roll:

~~~markdown
**B-ROLL 1 — [la idea en pocas palabras]** · clip 2 · entra con: "[frase textual de la línea del clip]" · 5 s · adjunta: [nada / tu foto del producto / la hoja de la persona]

`🖼️ Imagen`
```
[prompt de imagen, completo]
```

`🎬 Video (Kling, 5 s, mudo)`
```
[prompt de video, completo]
```
~~~

Plantilla del prompt de imagen (en español, completo; un solo instante):

```
[Qué se ve, en una o dos frases: quién o qué, dónde, en qué estado. Para
personas: "foto realista de una mujer de unos 40 años, de perfil, sentada en
el borde de su cama, frotándose la pantorrilla con las dos manos, con gesto
de cansancio; dormitorio normal, luz de la mañana por la ventana". Para
animación médica: "animación médica 3D de una pierna vista por dentro: las
venas en azul oscuro, la sangre circulando lenta y espesa, sobre fondo oscuro
limpio". Para el producto: "la foto del producto adjunta es [producto], con su
etiqueta exactamente igual; está [de pie sobre la mesa de la cocina junto a un
vaso de agua, con luz suave de la mañana / en la mano de una mujer que lo
sostiene quieto, con la etiqueta de frente]".] Encuadre vertical. Sin texto,
sin logos agregados. [Para personas: Nadie mira a la cámara.] Aspect 9:16.
```

Plantilla del prompt de video para Kling (en español, completo, siempre mudo):

```
Usa la imagen adjunta como frame inicial. [Qué pasa, en una o dos frases
simples, con un movimiento pequeño: "la mujer sigue frotándose la pierna y
cierra los ojos un momento" / "la sangre avanza despacio por las venas y la
cámara se acerca muy lento" / "una mano deja [el producto] sobre la mesa y se
retira"]. La cámara [está quieta / se acerca muy despacio]. Todo ocurre de
manera natural, sin cortes.

Lo que NO debe pasar:
- Nadie habla ni mueve los labios. No hay voces.
- No aparece texto, letreros ni subtítulos.
- [Si hay producto: El producto no cambia: misma etiqueta que en la imagen. Solo hay un [producto].]
- La cámara no cambia de ángulo.
- [Lo propio de este B-roll: "la persona no mira a la cámara", "no aparece otra persona".]
```

- Se piden de **5 s** (Kling acepta duraciones enteras entre 3 y 15). En el montaje, cada B-roll dura desde su frase hasta la frase del siguiente: si la ventana es más larga, el motor lo ralentiza (hasta 0,75x) y, si aún falta, congela el último cuadro con un acercamiento suave; si es más corta, lo recorta (hasta 1,3x si ayuda a mostrar más). Por eso la regla de cada 3 a 6 s: ventanas más largas se ven congeladas.
- El prompt de video no lleva "Duración:" ni "Termina:": los B-roll no se encadenan entre sí.
- El audio del B-roll no se usa nunca: el motor los genera sin sonido y los monta mudos.
- **Nada que invite a texto inventado** en la escena: ni lomos de libros, ni teclados, ni pantallas encendidas con texto, ni revistas, ni carteles. El modelo les escribe letras que no existen. Para llenar un fondo: plantas, jarrones, una canasta, una taza, una lámpara.

**Los B-roll con el producto** (sirve para cualquier producto, también el celular con la app):
- **No se desliza ni se arrastra**: Kling dobla la etiqueta. Queda quieto, o una mano lo apoya y se retira, o lo sostiene quieto con la etiqueta de frente.
- **Tal como en la foto**: si la foto lo muestra cerrado, va cerrado; nunca abierto ni con lo de adentro a la vista si la foto no lo muestra.
- **La mano nunca pasa entre la cámara y la etiqueta.**
- **Luz suave y pareja**, y **ningún color inventado**: ni del envase ni de lo que trae adentro, salvo lo que se ve en la foto o dijo el usuario.
- **Dos B-roll del producto, distintos entre sí**: por ejemplo uno de frente sobre una superficie y otro en la mano o desde arriba; nunca dos casi iguales.
- **Palabras neutras** para el lugar: "mesa", "encimera", "superficie".

### Iconos de las menciones (variante B)

De **2 a 4 cosas que la persona nombra** en la conversación (lo que ya probó y abandonó, el hábito que repite, lo que le cuesta): cada una aparece **en el centro, a la altura del pecho, con un clic**, cuando la dice, y se va 2,5 s después, o con una frase posterior del mismo clip si quieres que dure más. **Van de a una**: si la siguiente entra antes, la anterior se va en ese momento. Por eso, si nombra varias cosas seguidas ("el gimnasio, la bici fija, las pesas…"), cada una es su propio grupo, anclado en su palabra, y van entrando una tras otra; deja un respiro entre una y otra en el diálogo (una coma, una muletilla), porque dos menciones pegadas se ven apenas un instante. Un icono por grupo (dos solo si nombra dos cosas como una sola idea, "pastillas y tés": van en pareja, al centro). Sin elección ni check.

Formato, un grupo por mención, con la misma plantilla de prompt de icono que arriba:

~~~markdown
**Mención 1 — "[lo que nombra]"** · clip 3 · aparece con: "[frase textual]" · desaparece con: "[frase textual posterior del mismo clip]" o sola a los 2,5 s

`### 🖼️ icono-[cosa]`
```
[prompt]
```
~~~

### El producto al centro (variante B)

Cuando el entrevistador nombra el producto (la marca, en su línea; casi siempre en el cierre), **la foto del producto aparece en el centro de la pantalla, sobre el pecho de la persona, como un icono más**: con el mismo clic de los iconos, recortada si la foto tiene fondo transparente o dentro de una tarjeta blanca si no, y se queda 3 s (o hasta que termina ese clip). Se declara con el clip y la frase textual (la marca o el nombre del producto, tal como está escrito en la línea). Vale para cualquier producto: la foto del envase, la captura de la app o la imagen que represente el servicio. Si no hay ninguna imagen del producto, este bloque dice "sin producto al centro: no hay imagen del producto" y no va en el manifiesto. En el manifiesto, este bloque es el campo `sticker_producto`.

~~~markdown
**El producto al centro** · clip 5 · aparece con: "[la marca, textual]" · 3 s · tu foto del producto
~~~

### B-roll de cierre (las dos variantes)

El anuncio termina con un B-roll de **5 a 7 s** en fila después del último clip, con el **producto real** adjunto, pensado para el llamado a la acción: el motor pone encima el texto del CTA del briefing en una cápsula de color en el tercio superior y una flecha roja hacia abajo, con rebote, en el tercio inferior. Por eso **el producto se ve chico, en la franja del medio del cuadro**: a lo alto ocupa menos de un tercio, con mucho espacio libre arriba (ahí va el texto) y abajo (ahí va la flecha). Si sale grande, la flecha cae encima de la etiqueta. **La cámara está quieta**: no se acerca ni se aleja, y el producto no cambia de tamaño ni de lugar; solo se mueve la luz o algo del fondo (la sombra de una cortina, el vapor de una taza). **Sin personas ni manos**, y sin texto propio. En un producto digital: el celular, chico, de pie en la franja del medio, con la pantalla encendida sin texto que se lea. En un servicio: el lugar del servicio, con la misma regla de aire arriba y abajo. Mudo, como todos los B-roll; en B entra con el mismo fundido corto que los clips.

Formato: igual que un B-roll de la historia, con la etiqueta `**B-ROLL DE CIERRE — [idea]** · después del clip N · 6 s · adjunta: tu foto del producto`, su prompt de imagen y su prompt de video para Kling, con estas plantillas:

```
La foto del producto adjunta es [el producto], con su etiqueta exactamente
igual; está [de pie sobre una superficie limpia: una repisa de piedra gris,
una encimera blanca], en [un lugar simple: un baño claro, una sala con una
ventana] con [luz de día suave]. [El producto] se ve pequeño en el cuadro: está
en la franja del medio de la imagen y a lo alto ocupa menos de un tercio, con
mucho espacio libre arriba y abajo. Arriba se ve [la pared] y abajo [la
superficie] vacía. Encuadre vertical. Sin texto agregado. Aspect 9:16.
```

```
Usa la imagen adjunta como frame inicial. [Lo único que se mueve: la sombra de
una cortina pasa despacio por la pared / sale vapor de una taza al lado].
La cámara está quieta y [el producto] no cambia de tamaño ni de lugar. Todo
ocurre de manera natural, sin cortes.

Lo que NO debe pasar:
- Nadie habla ni mueve los labios. No hay voces.
- No aparece texto, letreros ni subtítulos.
- El producto no cambia: misma etiqueta que en la imagen. Solo hay un [producto].
- La cámara no cambia de ángulo, no se acerca ni se aleja.
- No aparece ninguna persona ni ninguna mano.
```

### Plan de montaje

Es lo que el motor hace solo con el manifiesto (y lo que una persona necesita saber si monta a mano). Tabla con una fila por pieza en orden: `# · Pieza · Qué pasa`. Los efectos propios de cada variante:

- **A**: los clips del gancho enteros, cortados en las palabras (0,12 s antes de la primera y 0,25 s después de la última del guion; el último del gancho deja 0,8 s para la cara de no saber); al terminar el último clip del gancho, el congelado de su último cuadro con un golpe de glitch (0,8 s: acercamiento corto, sacudida, los colores que se separan y el negativo en dos golpes, con el sonido de glitch); desde ahí, los clips de la historia solo con su voz, sin los silencios de adentro y a 1,2x, y encima la cadena de B-roll, cada uno desde su frase hasta la frase del siguiente (el primero desde que empieza la historia, el último hasta que termina la voz); los iconos del gancho en pareja, uno a cada lado de la persona, con el check y su sonido debajo del elegido en la palabra de la opción, y el grupo se queda hasta un momento después del check; subtítulos al medio de la pantalla durante el gancho y abajo desde el congelado; al final, el B-roll de cierre con el llamado a la acción y la flecha.
- **B**: los clips en fila, cortados en las palabras (0,12 s antes de la primera y 0,25 s después de la última del guion), con una **disolvencia corta (0,25 s) en cada corte**; los iconos de las menciones de a uno, en el centro sobre el pecho, con un clic al aparecer; el producto al centro, con el mismo clic, cuando el entrevistador lo nombra; subtítulos abajo; al final, el B-roll de cierre con el llamado a la acción y la flecha. Sin blanco y negro.

Y siempre: subtítulos del sistema (una línea, palabra resaltada) en los dos; **sin música**: el ambiente de calle es parte del realismo y el motor no agrega ninguna pista. Los clips que se ven no se aceleran ni se cortan por dentro; la voz de la historia de A sí, porque su video no se ve (paso `voz`). Si un clip sale con otra cara, ropa o calle, se rehace (Paso final).

---

## Lo que falla → qué hacer en su lugar

| Falla | En su lugar |
|---|---|
| El producto aparece en las primeras líneas | Se lee como anuncio desde el segundo 1 → entra en el beat de entrega, o cuando la persona lo descubre en su historia |
| La persona dice la marca (B) | Suena guionada → la marca solo en boca del entrevistador |
| Dos voces con 30 palabras en un clip de 10s | Corta palabras → medir con la fórmula; partir en un corte de idea completa |
| Pregunta seguida de un fragmento suelto | El modelo le asigna el fragmento a la otra voz → una sola oración por turno |
| Timestamps o segundos dentro del prompt | Aprietan el diálogo → describir la acción en orden, sin segundos |
| "La mano entra por la esquina inferior izquierda" | Sale feo → "le entrega X con su otra mano", sin coordenadas |
| Micro-coreografía ("gira la tapa tres veces") | Empeora el resultado → frases simples: quién hace qué con qué, y en qué estado queda cada objeto |
| Describir de nuevo la persona, la calle o la luz en el prompt de video | Contradice la imagen del clip → solo qué pasa, el diálogo, las voces y el sonido |
| Un prompt de video sin la lista de "Lo que NO debe pasar" | El modelo inventa gente, micrófonos, miradas a cámara → la lista siempre, adaptada al clip |
| Un objeto aparece, desaparece o se duplica | Se ve la magia → decir quién lo entrega, quién lo sostiene y con qué mano, y "solo hay un…" |
| El producto entra en un clip sin estar en su imagen | El generador inventa otro envase → la imagen del clip ya lo muestra entrando, con la foto adjunta, y el video la lleva como imagen 3 |
| Entregar el producto abierto, o con la tapa aparte | La tapa aparece de la nada en la mano → se entrega cerrado, listo, tal como viene; nadie lo abre en cámara |
| Que la persona lo pruebe abriéndolo ahí | Maniobra difícil y magia de objetos → el entrevistador le da una unidad ya lista (en la palma, en una cucharita, una muestra) y el envase cerrado |
| Guardar el producto en el bolso o dejarlo en algún lado | Se cae o desaparece → lo sostiene o lo abraza a la vista hasta el final, con su bolso como siempre |
| Aparece la otra mano o la cara del entrevistador | Se rompe la ilusión de calle → sus líneas de NO: la otra mano no aparece antes de la entrega; la cara y el cuerpo nunca entran, al entregar solo su brazo por el borde |
| El remate sale cambiado o repetido | El chiste se pierde → la línea de NO "dice su última frase una sola vez, con esas mismas palabras, y no repite nada después" (y, si se ríe, "se queda riendo en silencio hasta el final") |
| Una palabra repetida, trabada, cambiada o agregada en la transcripción | Se oye y se lee en los subtítulos → se regenera el clip, nunca "suena natural" (la única que no se regenera es la que el motor marca "tolerada": se informa con su segundo) |
| La respuesta de una opción dice otra palabra que la pregunta | El check cae donde no va → la respuesta repite la palabra de la opción ("¿Alta o baja?" → "Eh… alta.") |
| La respuesta de una opción es solo esa palabra ("Video.") | Para el motor es igual a la palabra de la pregunta: no mira puntuación ni mayúsculas → con una muletilla o una palabra más ("Video, claro.") |
| La marca dicha con otro acento o leída mal | Suena a otra marca → en "cómo lo dice", cómo se pronuncia; la línea queda igual |
| La cara o la ropa cambian entre clips | La imagen del clip salió distinta o faltó un personaje adjunto → revisar `img/`, no reescribir el diálogo |
| "Overcast", "dull", "flat" para la luz | El modelo lo lee como gris y apagado → no describir la luz; viene de las imágenes |
| "No text, no logos" como frase general | Borra la etiqueta del producto y los letreros de la calle → solo "sin logos ni letras en la ropa"; la etiqueta "exactamente igual a la foto" |
| Una frase ancla que se repite en el clip | El icono, el check o el B-roll caen en la primera repetición → frases únicas, con la muletilla si hace falta |
| Más de 8 s de voz entre dos B-roll de la historia | Se ve congelado → un B-roll más en medio, con su frase |
| Un B-roll con alguien hablando a cámara | Boca moviéndose sin voz → "nadie habla ni mueve los labios", personas de perfil o en acción |
| El producto se desliza o se arrastra en un B-roll | Kling dobla la etiqueta → queda quieto, o una mano lo apoya y se retira |
| Lomos de libros, un teclado o una pantalla en un fondo | Aparecen letras inventadas → objetos sin letras: plantas, jarrones, una canasta |
| B-roll de cierre con el producto grande, o la cámara que se acerca | La flecha cae encima de la etiqueta → el producto chico en la franja del medio, con aire arriba y abajo, cámara quieta |
| Un icono con fondo blanco | No es un defecto: el motor lo pone en tarjeta → nada que arreglar; si no se entiende qué es, se rehace el icono |

---

