<!-- Parte de .claude/skills/anuncios-podcast/SKILL.md: Sección G, el manifiesto de producción (JSON), de G.1 a G.6. Vale igual que si estuviera allí. -->
## Sección G — Manifiesto de producción (JSON)

Este paso es **aditivo y no cambia nada de lo anterior**. Todo lo del Formato de entrega se arma exactamente igual. Además, justo después del Chequeo, escribes el manifiesto. **El manifiesto es interno del sistema: nunca se muestra en el chat**, ni en el resumen ni en la opción C.

**Para qué sirve**: el manifiesto es el único punto de contacto entre esta skill y el motor de producción, que lo lee y genera las imágenes de los hosts, cada generación, el B-roll y el montaje. Mientras armas el paquete no ejecutas nada: solo describes el anuncio en JSON.

**Regla de fidelidad**: lo que va en el manifiesto es **exactamente** el paquete que armaste, copiado carácter por carácter, y desde ahí el manifiesto es la fuente de verdad: todo prompt o línea que el usuario vea (en la opción C, o cuando pida una parte) se copia de él, carácter por carácter:

- el `prompt` de `host-a` y de `host-b` = sus prompts de imagen de "Imágenes de los hosts";
- cada `prompt_video` = el bloque de código de esa generación (diálogo o reacciones);
- cada `texto` del `guion` y de `lineas` = la línea del Guion, que es la misma que va dentro de `Línea N: "…"` del bloque;
- cada `prompt_imagen` y `prompt_video` de `broll` = los dos bloques de ese B-roll; `sincroniza_con` = la frase ancla textual.

Si un prompt que el usuario vio difiere del que está en el manifiesto, el video final no es el que él revisó. Al pasarlo al JSON, los saltos de línea del prompt van como `\n`, y las comillas rectas de dentro del prompt (`Línea 1: "…"`) van escapadas (`\"`).

### G.1 — Dónde va

En su archivo, después del Chequeo, y **nunca en el chat** (ni en un bloque `json`, ni en la opción C):

```
temp/[slug-del-anuncio]/manifiesto.json
```

donde `[slug-del-anuncio]` es el nombre del producto en kebab-case más `-podcast` (por ejemplo, `kalma-spray-podcast`). En el resumen del Paso final basta media línea que diga que quedó guardado y revisado, con esa ruta.

**Si `temp/[slug-del-anuncio]/` ya existe con otro anuncio** (otro guion u otra versión del mismo producto), no la reuses: el motor se salta las imágenes y los clips que ya están en la carpeta, y metería generaciones viejas en el anuncio nuevo. Usa un slug nuevo (por ejemplo, `kalma-spray-podcast-v2`) y dile al usuario que esa carpeta ya existía y qué nombre usaste.

### G.2 — Estructura

```json
{
  "estilo": "podcast",
  "modo_audio": "dialogo_nativo",
  "mercado": "LatAm",
  "idioma": "es",
  "aspect_ratio": "9:16",
  "podcast": {
    "hosts": { "A": "host-a", "B": "host-b" },
    "lados": { "A": "izquierda", "B": "derecha" },
    "broll": { "modo": "pantalla-dividida" }
  },
  "referencias": [
    { "id": "host-a", "tipo": "personaje", "prompt": "[el prompt de imagen del HOST A, carácter por carácter]" },
    { "id": "host-b", "tipo": "personaje", "prompt": "[el prompt de imagen del HOST B, carácter por carácter]", "referencias": ["host-a"] },
    { "id": "producto", "tipo": "producto", "archivo": "producto.jpg", "nota": "conservar forma, colores y etiqueta exactos" }
  ],
  "guion": [
    { "orden": 1, "habla": "A", "texto": "[línea 1, textual]", "beat": "entrada en frío" },
    { "orden": 2, "habla": "A", "texto": "[línea 2, textual]", "beat": "el problema",
      "cutaway": { "host": "B", "reaccion": 1, "tras": "[frase textual de la línea 2 que provoca la reacción]" } },
    { "orden": 3, "habla": "B", "texto": "[línea 3, textual]", "beat": "reconocimiento" },
    { "orden": 4, "habla": "B", "texto": "[línea 4, textual]", "beat": "revelación",
      "cutaway": { "host": "A", "reaccion": 1, "tras": "[frase textual de la línea 4 que provoca la reacción]" } },
    { "orden": 5, "habla": "B", "texto": "[línea 5, textual]", "beat": "producto" },
    { "orden": 6, "habla": "A", "texto": "[línea 6, textual]", "beat": "objeción" },
    { "orden": 7, "habla": "B", "texto": "[línea 7, textual]", "beat": "objeción" },
    { "orden": 8, "habla": "B", "texto": "[línea 8, textual]", "beat": "prueba",
      "cutaway": { "host": "A", "reaccion": 2, "tras": "[frase textual de la línea 8 que provoca la reacción]" } },
    { "orden": 9, "habla": "A", "texto": "[línea 9, textual]", "beat": "cta" },
    { "orden": 10, "habla": "B", "texto": "[línea 10, textual]", "beat": "cta" },
    { "orden": 11, "habla": "A", "texto": "[línea 11, textual]", "beat": "cta" }
  ],
  "tomas": [
    { "n": 1, "tipo": "H", "habla": "A", "duracion": 10, "frame_inicial": "host-a",
      "lineas": [ { "orden": 1, "texto": "[línea 1, textual]" },
                  { "orden": 2, "texto": "[línea 2, textual]" },
                  { "orden": 6, "texto": "[línea 6, textual]" } ],
      "linea": "[línea 1, textual] [línea 2, textual] [línea 6, textual]",
      "prompt_imagen_inicial": null, "prompt_imagen_final": null,
      "prompt_video": "[GENERACIÓN 1 — Anfitriona A, parte 1, carácter por carácter]",
      "referencias": [] },
    { "n": 2, "tipo": "H", "habla": "A", "duracion": 8, "frame_inicial": "host-a",
      "lineas": [ { "orden": 9, "texto": "[línea 9, textual]" },
                  { "orden": 11, "texto": "[línea 11, textual]" } ],
      "linea": "[línea 9, textual] [línea 11, textual]",
      "prompt_imagen_inicial": null, "prompt_imagen_final": null,
      "prompt_video": "[GENERACIÓN 2 — Anfitriona A, parte 2, carácter por carácter]",
      "referencias": [] },
    { "n": 3, "tipo": "H", "habla": "B", "duracion": 10, "frame_inicial": "host-b",
      "lineas": [ { "orden": 3, "texto": "[línea 3, textual]" },
                  { "orden": 4, "texto": "[línea 4, textual]" },
                  { "orden": 5, "texto": "[línea 5, textual]" } ],
      "linea": "[línea 3, textual] [línea 4, textual] [línea 5, textual]",
      "prompt_imagen_inicial": null, "prompt_imagen_final": null,
      "prompt_video": "[GENERACIÓN 3 — Anfitriona B, parte 1, carácter por carácter]",
      "referencias": [] },
    { "n": 4, "tipo": "H", "habla": "B", "duracion": 10, "frame_inicial": "host-b",
      "lineas": [ { "orden": 7, "texto": "[línea 7, textual]" },
                  { "orden": 8, "texto": "[línea 8, textual]" },
                  { "orden": 10, "texto": "[línea 10, textual]" } ],
      "linea": "[línea 7, textual] [línea 8, textual] [línea 10, textual]",
      "prompt_imagen_inicial": null, "prompt_imagen_final": null,
      "prompt_video": "[GENERACIÓN 4 — Anfitriona B, parte 2, carácter por carácter]",
      "referencias": [] },
    { "n": 5, "tipo": "H", "habla": "A", "clase": "reacciones", "duracion": 8, "frame_inicial": "host-a",
      "reacciones": [ { "n": 1, "descripcion": "[reacción 1 de A: gesto y sonido, la misma que debajo de su bloque]" }, { "n": 2, "descripcion": "[reacción 2 de A: otro gesto y su sonido]" }, { "n": 3, "descripcion": "[reacción 3 de A: otro gesto y su sonido]" } ],
      "linea": "", "prompt_imagen_inicial": null, "prompt_imagen_final": null,
      "prompt_video": "[GENERACIÓN 5 — Reacciones de A, carácter por carácter]", "referencias": [] },
    { "n": 6, "tipo": "H", "habla": "B", "clase": "reacciones", "duracion": 8, "frame_inicial": "host-b",
      "reacciones": [ { "n": 1, "descripcion": "[reacción 1 de B: gesto y sonido, la misma que debajo de su bloque]" }, { "n": 2, "descripcion": "[reacción 2 de B: otro gesto y su sonido]" }, { "n": 3, "descripcion": "[reacción 3 de B: otro gesto y su sonido]" } ],
      "linea": "", "prompt_imagen_inicial": null, "prompt_imagen_final": null,
      "prompt_video": "[GENERACIÓN 6 — Reacciones de B, carácter por carácter]", "referencias": [] }
  ],
  "broll": [
    { "n": 1, "encima_de_toma": 3, "en_linea": 5, "sincroniza_con": "[frase textual de la línea 5]", "duracion": 5,
      "prompt_imagen": "[prompt de imagen del B-ROLL 1, carácter por carácter]",
      "prompt_video": "[prompt de video del B-ROLL 1, carácter por carácter]",
      "referencias": ["producto"] },
    { "n": 2, "encima_de_toma": 4, "en_linea": 7, "sincroniza_con": "[frase textual de la línea 7]", "duracion": 5,
      "prompt_imagen": "[prompt de imagen del B-ROLL 2, carácter por carácter]",
      "prompt_video": "[prompt de video del B-ROLL 2, carácter por carácter]",
      "referencias": ["producto"] }
  ],
  "overlays": []
}
```

### G.3 — Los campos, uno por uno

| Campo | Qué va |
|---|---|
| `estilo` | Siempre `"podcast"` |
| `modo_audio` | Siempre `"dialogo_nativo"`: los hosts hablan dentro del clip. **No hay campo `voz_en_off`** |
| `mercado` / `idioma` | Del briefing: `"LatAm"`, `"EEUU"`, `"Brasil"`, `"España"`; `"es"`, `"en"` o `"pt"` |
| `aspect_ratio` | Siempre `"9:16"` |
| `podcast.hosts` | Qué referencia es cada host: `A` → `"host-a"`, `B` → `"host-b"` |
| `podcast.lados` | `A` `"izquierda"` (mira a la derecha) y `B` `"derecha"` (mira a la izquierda). Si el usuario los invirtió, aquí también. En modo esquina, el host que habla va recortado en la esquina inferior de **su** lado, y el B-roll de esa línea deja libre esa esquina |
| `podcast.broll.modo` | `"pantalla-dividida"` (por defecto) o `"esquina"`, de la pregunta 7 del briefing |
| `referencias` | Las dos hojas de los hosts y la foto del producto. Ver G.4 |
| `guion` | La conversación completa en orden: una entrada por línea del Guion, con `orden` (1..N sin huecos), `habla` (`"A"` o `"B"`), `texto` (la línea, textual, sin las comillas) y `beat` (uno de los nueve nombres de "Los 8 beats"). Si la línea lleva cutaway, `cutaway: { "host": "A"|"B", "reaccion": 1|2|3, "tras": "…" }` con el host que **no** habla en esa línea |
| `guion[].cutaway.tras` | La frase de **esa** línea tras la cual entra la reacción, la misma del `> 🎬 Cutaway tras "…"` del Guion: textual, letra por letra dentro del `texto` (sin las comillas), y que aparezca una sola vez en la línea (el motor compara palabras: la puntuación, las tildes y las mayúsculas no la hacen distinta). El motor pone el cutaway al terminar de decirla. El validador exige que sea un trozo literal de la línea y avisa si falta. Nunca la primera frase de un turno, y con al menos unas cinco palabras del mismo turno después (ver "Dónde va cada cutaway") |
| `tomas` | Una entrada por generación, en el orden de los bloques (A, B, reacciones de A, reacciones de B). En el motor cada generación es una "toma" y su clip es `video/toma-N.mp4` |
| `tomas[].n` | El número de la generación (1, 2, 3…) |
| `tomas[].tipo` | Siempre `"H"`: hablada, con la imagen del host como primer cuadro |
| `tomas[].habla` | `"A"` o `"B"`: el host de la generación (también en la de reacciones) |
| `tomas[].duracion` | Un entero de 3 a 15: lo que se pide, el mismo número de la etiqueta del bloque. Reacciones: 8 |
| `tomas[].frame_inicial` | `"host-a"` o `"host-b"`: la imagen de ese host se usa tal cual como primer cuadro, sin generar nada (costo 0) |
| `tomas[].lineas` | Las líneas del Guion que contiene la generación, **en el orden en que se dicen en el bloque**: `[{ "orden": 1, "texto": "…" }, …]`. Cada `orden` del `guion` aparece en exactamente una toma, con el mismo `habla` y el mismo texto |
| `tomas[].linea` | Los textos de `lineas`, en orden, unidos por un espacio. La transcripción y los subtítulos se alinean contra este campo. En la toma de reacciones, `""` |
| `tomas[].clase` | Solo en las dos tomas de reacciones: `"reacciones"` |
| `tomas[].reacciones` | Solo en esas: las tres reacciones con su `n` (1, 2, 3, en el orden del clip) y una `descripcion` corta en español (la misma que escribiste debajo del bloque), con su gesto y su sonido |
| `tomas[].prompt_imagen_inicial` y `prompt_imagen_final` | Siempre `null`: el primer cuadro es la hoja del host y no hay cuadro final |
| `tomas[].prompt_video` | El bloque de código de esa generación, carácter por carácter |
| `tomas[].referencias` | Siempre `[]`: al video no van referencias (el modelo no acepta primer cuadro y referencias a la vez); las referencias ya están en la imagen del host |
| `broll` | Un B-roll por línea 🎥: `n`, `encima_de_toma` (la toma que contiene esa línea), `en_linea` (el `orden` de la línea; tiene que estar en las `lineas` de esa toma), `sincroniza_con` (frase textual dentro de esa línea), `duracion` 5, `prompt_imagen` (con la frase de composición del modo: franja del medio, o lejos de la esquina del host que dice esa línea), `prompt_video` y `referencias` (`["producto"]` si aparece el producto, `[]` si no). Nunca `despues_de_toma` |
| `overlays` | Siempre `[]`: el texto en pantalla nunca va en los prompts |

Sin `transiciones.json`, sin música, sin `voz_en_off`.

### G.4 — Las referencias

En `referencias` van **tres entradas** (dos si no hay foto del producto):

- **El host A**: `id: "host-a"`, `tipo: "personaje"`, con `prompt` = el prompt de "🖼️ HOST A", carácter por carácter. El motor la genera primero, sin referencias.
- **El host B**: `id: "host-b"`, `tipo: "personaje"`, con `prompt` = el prompt de "🖼️ HOST B", carácter por carácter, y `"referencias": ["host-a"]`: el motor la genera después, con la imagen de A adjunta (es el "usa la imagen adjunta" del prompt).
- **El producto**, solo si el usuario dio la foto: `id: "producto"`, `tipo: "producto"`, `archivo: "producto.jpg"` (ese nombre exacto, nunca uno inventado; si `preparar-producto` lo cambia a `.png` o `.webp`, vale el suyo: ver G.5), sin `prompt`, y una `nota` corta. Sin foto (un servicio, un producto digital o un producto físico sin foto), esta entrada **no existe** y ningún B-roll la declara.

Las dos hojas de los hosts se usan **solo como primer cuadro** (`frame_inicial`) de sus generaciones; la foto del producto se usa **solo como referencia de las imágenes de B-roll** donde el producto aparece. Ninguna va al video como referencia.

### G.5 — La foto del producto (si la dio)

Si el usuario dio la foto, este comando la deja en la carpeta del anuncio (con la ruta de su foto y el slug del anuncio):

```
node produccion/preparar-producto.js "<ruta de la foto>" [slug-del-anuncio]
```

Ese comando copia la foto a la carpeta del anuncio con el nombre correcto y la convierte si hace falta (`.heic`, una foto muy grande, con espacios en el nombre); si la deja en otro formato (`producto.png` o `producto.webp`), corrige el nombre en el manifiesto. Por eso tú siempre escribes `"producto.jpg"`. **Después de correrlo, el nombre bueno es el que dejó él**: si vuelves a tocar el manifiesto (por ejemplo, al reescribir una línea que Omni rechazó), deja ese nombre como está y nunca lo "corrijas" de vuelta a `.jpg`, o el validador dirá que la foto no existe. **Lo corres tú**, apenas escribiste el manifiesto y antes de validarlo, si sabes dónde está la foto: la ruta que te dio el usuario, o la imagen que pegó en el chat (la lees en su ruta local), tal cual. Si no lo sabes, en el resumen del Paso final pídesela en una línea (que la arrastre al chat o te diga la ruta), sin pegarle ningún comando, y córrelo tú apenas la tengas (en C, antes de volver a validar un cambio). Si el comando falla (no encuentra el archivo, o no puede convertir un `.heic`), no le pases ni el error ni el comando: pídele en una línea (en el resumen del Paso final, si todavía no le escribiste) la ruta correcta o la foto en JPG, y vuelve a correrlo tú. Ningún comando va en el mensaje del Paso final.

### G.6 — Chequeo antes de entregar

Repasa esto en silencio, además del Chequeo de la entrega. Si algo falla, corrígelo: no dejes guardado un manifiesto roto.

1. ¿`estilo` es `"podcast"`, `modo_audio` es `"dialogo_nativo"`, no hay campo `voz_en_off` y **todas** las tomas son `tipo: "H"`?
2. ¿`podcast.hosts.A` y `.B` son `"host-a"` y `"host-b"`, las dos existen en `referencias` con `tipo: "personaje"` y su `prompt`, y `host-b` lleva `"referencias": ["host-a"]`? ¿`podcast.lados` y `podcast.broll.modo` están?
3. ¿`guion` tiene `orden` 1..N sin huecos, cada línea con `habla` A/B, `texto` y uno de los nueve `beat`, y las tres últimas líneas son `cta` (A, B, A)?
4. ¿Cada `orden` del `guion` está en **exactamente una** toma (en sus `lineas`), con el mismo `habla` y el mismo texto, letra por letra? ¿Ninguna toma tiene líneas de las que el guion no tiene?
5. ¿La `linea` de cada toma es exactamente los textos de sus `lineas` unidos en orden por un espacio, y cada texto aparece letra por letra dentro de su `prompt_video` (en `Línea N: "…"`, en ese mismo orden)? ¿Cada `prompt_video` de diálogo lleva el párrafo fijo de *"She says each line exactly as written, only once"* y termina en la línea Audio?
6. ¿Cada `duracion` es un entero de 3 a 15, igual a la etiqueta del bloque, y las palabras de la toma están dentro de la guía de esa duración (nunca más de 26 en 10 s, ni de ~40 en 15 s)? Fuera de la guía el validador solo avisa, pero el clip sale apurado.
7. ¿Hay **una** toma `clase: "reacciones"` por host, con `duracion: 8`, `linea: ""` y tres `reacciones` numeradas 1, 2, 3 con su `descripcion`? ¿Su `prompt_video` tiene tres gestos distintos, cada uno con los labios cerrados y su sonido no verbal, y la línea Audio termina en *"No words in any language, no music."*?
8. ¿Cada `cutaway` tiene `host` distinto de `habla` de esa línea, `reaccion` 1, 2 o 3 y `tras`, un trozo literal de esa línea (letra por letra, una sola vez en ella)? ¿La frase no es lo primero que dice el host al empezar su turno (termina, como pronto, unas seis palabras después) y le quedan después al menos unas cinco palabras del mismo turno? ¿Su 1,4 s no cae sobre el B-roll de la línea siguiente del mismo turno?
9. ¿Cada toma lleva `frame_inicial` con el id de su host, `prompt_imagen_inicial` y `prompt_imagen_final` en `null` y `referencias: []`? Nada de `"heredado"`.
10. ¿Cada B-roll tiene `encima_de_toma` = la toma que contiene `en_linea`, `sincroniza_con` dentro del texto de esa línea (letra por letra), `duracion` 5, los dos prompts y `referencias` (`["producto"]` si aparece el producto)? ¿Ninguna línea tiene cutaway y B-roll a la vez? ¿Todos caen entre la revelación y antes del CTA? ¿Son 2 a 4? ¿Cada `prompt_imagen` trae la frase de composición de su modo (la franja del medio en pantalla dividida; lejos de la esquina de abajo del lado del host que dice esa línea, en esquina) y, si sale el producto, quieto, cerrado como en la foto y con la etiqueta a la vista?
11. ¿`overlays` está vacío y no hay `despues_de_toma`, `transiciones` ni música en ningún lado?
12. ¿Cada prompt es idéntico, carácter por carácter, al bloque que armaste en el Formato de entrega?
13. ¿La entrada del producto usa `"archivo": "producto.jpg"` (o el `producto.png` o `producto.webp` que dejó `preparar-producto`, si ya corrió: ese no se toca), y si no hay foto esa entrada no existe y ningún B-roll la declara? Si hay foto, ¿sabes dónde está, para correr tú el comando de G.5 antes de validar (o vas a pedírsela en una línea del resumen, sin ningún comando)?
14. ¿El JSON es válido? Comillas dobles, sin comas colgando, saltos de línea como `\n`, comillas rectas de los prompts escapadas.

---

