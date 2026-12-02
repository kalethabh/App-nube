<!-- Parte de .claude/skills/anuncios-entrevista/SKILL.md: Sección G, el manifiesto de producción (JSON), de G.1 a G.6. Vale igual que si estuviera allí. -->
## Sección G — Manifiesto de producción (JSON)

Este bloque es **aditivo y no cambia nada de lo anterior**. Todo lo que armas en los bloques anteriores se arma exactamente igual. Además, con el Plan de montaje listo, escribes el manifiesto en su archivo (G.1). **El manifiesto es interno del sistema: nunca se muestra en el chat**, ni siquiera si el usuario elige la opción C.

**Para qué sirve**: el manifiesto es el único punto de contacto entre esta skill y el motor de producción, que lo lee y genera los personajes, la imagen de cada clip, cada clip, los iconos, los B-roll y el montaje. Mientras armas el paquete no ejecutas nada: solo describes el anuncio en JSON.

**Regla de fidelidad**: lo que va en el manifiesto es **exactamente** lo que armaste en los bloques del paquete, copiado carácter por carácter. Desde que está escrito, el manifiesto es la fuente de verdad: lo que el usuario vea después (el paquete de la opción C, o la parte que pida) se copia de él. Cada campo sale de su bloque:

- el `prompt` de cada personaje = su prompt de imagen del bloque Personajes;
- cada `prompt_imagen_inicial` = el bloque de código de la imagen de ese clip;
- cada `prompt_video` = el bloque de código del prompt de video de ese clip;
- cada `texto` del `dialogo` = la línea de ese clip en el Guion, que es la misma que va dentro del prompt (sin las comillas);
- cada `prompt` de icono y cada `prompt_imagen` / `prompt_video` de B-roll = sus bloques de código;
- cada frase ancla (`aparece_con`, `desaparece_con`, `check_con`, `sincroniza_con`) = la frase textual que anotaste en su etiqueta, y es un trozo literal de la `linea` de su clip;
- cada `ingredientes` = las imágenes que nombra la primera línea de su prompt de video, en el mismo orden (imagen 1, imagen 2, imagen 3), y lo mismo que dice la etiqueta del clip.

Si un prompt del manifiesto difiere del que el usuario ve, el video final no es el que él aprobó. Al pasarlo al JSON, los saltos de línea del prompt van como `\n`, las comillas rectas que haya dentro van escapadas (`\"`) y los puntos suspensivos y las comillas tipográficas van tal cual.

### G.1 — Dónde va

Siempre en su archivo, nunca en el chat (ni siquiera en la opción C):

```
temp/[slug-del-anuncio]/manifiesto.json
```

donde `[slug-del-anuncio]` es el nombre del producto en kebab-case más `-entrevista` (por ejemplo, `gomitas-sueno-entrevista`). En el resumen del Paso final basta media línea que diga que quedó guardado y revisado.

**Si `temp/[slug-del-anuncio]/` ya existe con otro anuncio** (otro guion u otra versión del mismo producto), no la reuses: el motor se salta las imágenes y los clips que ya están en la carpeta, y metería piezas viejas en el anuncio nuevo. Usa un slug nuevo (por ejemplo, `gomitas-sueno-entrevista-v2`) y dile al usuario, en el resumen, que esa carpeta ya existía y qué nombre usaste.

### G.2 — Estructura (variante A)

```json
{
  "estilo": "entrevista",
  "modo_audio": "dialogo_nativo",
  "mercado": "LatAm",
  "idioma": "es",
  "aspect_ratio": "9:16",
  "entrevista": {
    "variante": "A",
    "lado_mic": "izquierda",
    "lado_iconos": "derecha",
    "marca": "[la marca, como se dice en el guion]",
    "cta": { "texto": "[el llamado a la acción del briefing]", "flecha": true },
    "congelado": { "despues_de_toma": 1 }
  },
  "referencias": [
    { "id": "persona", "tipo": "personaje", "prompt": "[PERSONAJE 1, carácter por carácter]" },
    { "id": "calle", "tipo": "lugar", "prompt": "[PERSONAJE 2, carácter por carácter]" },
    { "id": "producto", "tipo": "producto", "archivo": "producto.jpg", "nota": "conservar forma, colores y etiqueta exactos" }
  ],
  "tomas": [
    {
      "n": 1,
      "tipo": "H",
      "fase": "gancho",
      "duracion": 10,
      "dialogo": [
        { "habla": "entrevistador", "texto": "[pregunta 1]" },
        { "habla": "persona", "texto": "[respuesta 1]" },
        { "habla": "entrevistador", "texto": "[pregunta 2]" },
        { "habla": "persona", "texto": "[respuesta 2]" },
        { "habla": "entrevistador", "texto": "[pregunta 3]" },
        { "habla": "persona", "texto": "[la muletilla del silencio, si dice alguna]" }
      ],
      "linea": "[pregunta 1] [respuesta 1] [pregunta 2] [respuesta 2] [pregunta 3] [la muletilla del silencio, si dice alguna]",
      "prompt_imagen_inicial": "[IMAGEN DEL CLIP 1, carácter por carácter]",
      "prompt_imagen_final": null,
      "prompt_video": "[CLIP 1, carácter por carácter]",
      "referencias": ["persona", "calle"],
      "ingredientes": ["imagen"]
    },
    {
      "n": 2,
      "tipo": "H",
      "fase": "historia 1",
      "solo_voz": true,
      "duracion": 10,
      "dialogo": [
        { "habla": "persona", "texto": "[línea 1]" },
        { "habla": "persona", "texto": "[línea 2]" }
      ],
      "linea": "[línea 1] [línea 2]",
      "prompt_imagen_inicial": "[IMAGEN DEL CLIP 2, carácter por carácter]",
      "prompt_imagen_final": null,
      "prompt_video": "[CLIP 2, carácter por carácter]",
      "referencias": ["persona", "calle"],
      "ingredientes": ["imagen"]
    },
    {
      "n": 3,
      "tipo": "H",
      "fase": "cierre",
      "solo_voz": true,
      "duracion": 8,
      "dialogo": [
        { "habla": "persona", "texto": "[línea de cierre 1]" },
        { "habla": "persona", "texto": "[línea de cierre 2]" }
      ],
      "linea": "[línea de cierre 1] [línea de cierre 2]",
      "prompt_imagen_inicial": "[IMAGEN DEL CLIP 3, carácter por carácter]",
      "prompt_imagen_final": null,
      "prompt_video": "[CLIP 3, carácter por carácter]",
      "referencias": ["persona", "calle"],
      "ingredientes": ["imagen"]
    }
  ],
  "iconos": [
    {
      "grupo": "pregunta-1",
      "toma": 1,
      "aparece_con": "[las dos opciones de la pregunta 1, textual]",
      "desaparece_con": "[primeras palabras de la pregunta 2, textual]",
      "elegido": "icono-[opción A]",
      "check_con": "[respuesta 1, entera y textual: la palabra de la opción elegida con su muletilla o su palabra de más]",
      "iconos": [
        { "id": "icono-[opción A]", "prompt": "[prompt del icono, carácter por carácter]" },
        { "id": "icono-[opción B]", "prompt": "[prompt del icono, carácter por carácter]" }
      ]
    },
    {
      "grupo": "pregunta-2",
      "toma": 1,
      "aparece_con": "[las dos opciones de la pregunta 2, textual]",
      "desaparece_con": "[primeras palabras de la pregunta 3, textual]",
      "elegido": "icono-[opción C]",
      "check_con": "[respuesta 2, entera y textual: la palabra de la opción elegida con su muletilla o su palabra de más]",
      "iconos": [
        { "id": "icono-[opción C]", "prompt": "[prompt]" },
        { "id": "icono-[opción D]", "prompt": "[prompt]" }
      ]
    },
    {
      "grupo": "pregunta-3",
      "toma": 1,
      "aparece_con": "[las dos opciones de la pregunta 3, textual]",
      "desaparece_con": null,
      "elegido": null,
      "check_con": null,
      "iconos": [
        { "id": "icono-[opción E]", "prompt": "[prompt]" },
        { "id": "icono-[opción F]", "prompt": "[prompt]" }
      ]
    }
  ],
  "broll": [
    { "n": 1, "encima_de_toma": 2, "sincroniza_con": "[primeras palabras de la línea 1 del clip 2]", "duracion": 5, "prompt_imagen": "[B-ROLL 1 imagen, carácter por carácter]", "prompt_video": "[B-ROLL 1 video, carácter por carácter]", "referencias": [] },
    { "n": 2, "encima_de_toma": 2, "sincroniza_con": "[frase textual de la línea 2 del clip 2]", "duracion": 5, "prompt_imagen": "[B-ROLL 2 imagen]", "prompt_video": "[B-ROLL 2 video]", "referencias": ["producto"] },
    { "n": 3, "encima_de_toma": 3, "sincroniza_con": "[frase textual del clip 3]", "duracion": 5, "prompt_imagen": "[B-ROLL 3 imagen]", "prompt_video": "[B-ROLL 3 video]", "referencias": [] },
    { "n": 4, "despues_de_toma": 3, "cierre": true, "duracion": 6, "prompt_imagen": "[B-ROLL DE CIERRE imagen]", "prompt_video": "[B-ROLL DE CIERRE video]", "referencias": ["producto"] }
  ],
  "overlays": []
}
```

### G.2 bis — Estructura (variante B)

Lo que cambia respecto a la A: `variante: "B"`, sin `congelado`, con la referencia `mano-mic` (en las imágenes y en los ingredientes de todos los clips), `"producto"` en las imágenes y en los ingredientes de los clips donde se ve, sin `solo_voz`, iconos de las menciones (`elegido` y `check_con` en `null`), `sticker_producto` (el producto al centro), y el B-roll de cierre como único B-roll.

```json
{
  "estilo": "entrevista",
  "modo_audio": "dialogo_nativo",
  "mercado": "LatAm",
  "idioma": "es",
  "aspect_ratio": "9:16",
  "entrevista": {
    "variante": "B",
    "lado_mic": "izquierda",
    "lado_iconos": "derecha",
    "marca": "[la marca, como la dice el entrevistador]",
    "cta": { "texto": "[el llamado a la acción del briefing]", "flecha": true }
  },
  "referencias": [
    { "id": "persona", "tipo": "personaje", "prompt": "[PERSONAJE 1, carácter por carácter]" },
    { "id": "calle", "tipo": "lugar", "prompt": "[PERSONAJE 2, carácter por carácter]" },
    { "id": "mano-mic", "tipo": "objeto", "prompt": "[PERSONAJE 3, carácter por carácter]" },
    { "id": "producto", "tipo": "producto", "archivo": "producto.jpg", "nota": "conservar forma, colores y etiqueta exactos" }
  ],
  "tomas": [
    {
      "n": 1,
      "tipo": "H",
      "fase": "abordaje + confesión",
      "duracion": 10,
      "dialogo": [
        { "habla": "entrevistador", "texto": "[abordaje y pregunta]" },
        { "habla": "persona", "texto": "[confesión]" }
      ],
      "linea": "[abordaje y pregunta] [confesión]",
      "prompt_imagen_inicial": "[IMAGEN DEL CLIP 1, carácter por carácter]",
      "prompt_imagen_final": null,
      "prompt_video": "[CLIP 1, carácter por carácter]",
      "referencias": ["persona", "calle", "mano-mic"],
      "ingredientes": ["imagen", "mano-mic"]
    },
    {
      "n": 2,
      "tipo": "H",
      "fase": "lo que ya probó",
      "duracion": 8,
      "dialogo": [
        { "habla": "entrevistador", "texto": "[pregunta]" },
        { "habla": "persona", "texto": "[lo que ya probó]" }
      ],
      "linea": "[pregunta] [lo que ya probó]",
      "prompt_imagen_inicial": "[IMAGEN DEL CLIP 2]",
      "prompt_imagen_final": null,
      "prompt_video": "[CLIP 2]",
      "referencias": ["persona", "calle", "mano-mic"],
      "ingredientes": ["imagen", "mano-mic"]
    },
    {
      "n": 3,
      "tipo": "H",
      "fase": "entrega",
      "duracion": 10,
      "dialogo": [
        { "habla": "entrevistador", "texto": "[la entrega]" },
        { "habla": "persona", "texto": "[la reacción]" }
      ],
      "linea": "[la entrega] [la reacción]",
      "prompt_imagen_inicial": "[IMAGEN DEL CLIP 3, con el producto entrando]",
      "prompt_imagen_final": null,
      "prompt_video": "[CLIP 3]",
      "referencias": ["persona", "calle", "mano-mic", "producto"],
      "ingredientes": ["imagen", "mano-mic", "producto"]
    },
    {
      "n": 4,
      "tipo": "H",
      "fase": "veredicto + remate",
      "duracion": 10,
      "dialogo": [
        { "habla": "entrevistador", "texto": "[la comparación]" },
        { "habla": "persona", "texto": "[el veredicto]" },
        { "habla": "entrevistador", "texto": "[el chiste]" },
        { "habla": "persona", "texto": "[el remate]" }
      ],
      "linea": "[la comparación] [el veredicto] [el chiste] [el remate]",
      "prompt_imagen_inicial": "[IMAGEN DEL CLIP 4]",
      "prompt_imagen_final": null,
      "prompt_video": "[CLIP 4]",
      "referencias": ["persona", "calle", "mano-mic", "producto"],
      "ingredientes": ["imagen", "mano-mic", "producto"]
    },
    {
      "n": 5,
      "tipo": "H",
      "fase": "cierre",
      "duracion": 6,
      "dialogo": [
        { "habla": "entrevistador", "texto": "[línea de cierre con la marca]" }
      ],
      "linea": "[línea de cierre con la marca]",
      "prompt_imagen_inicial": "[IMAGEN DEL CLIP 5]",
      "prompt_imagen_final": null,
      "prompt_video": "[CLIP 5, plantilla de cierre]",
      "referencias": ["persona", "calle", "mano-mic", "producto"],
      "ingredientes": ["imagen", "mano-mic", "producto"]
    }
  ],
  "iconos": [
    {
      "grupo": "mencion-1",
      "toma": 2,
      "aparece_con": "[frase textual donde nombra la cosa 1]",
      "desaparece_con": null,
      "elegido": null,
      "check_con": null,
      "iconos": [ { "id": "icono-[cosa 1]", "prompt": "[prompt del icono, carácter por carácter]" } ]
    },
    {
      "grupo": "mencion-2",
      "toma": 2,
      "aparece_con": "[frase textual donde nombra la cosa 2]",
      "desaparece_con": "[frase textual posterior del mismo clip]",
      "elegido": null,
      "check_con": null,
      "iconos": [ { "id": "icono-[cosa 2]", "prompt": "[prompt del icono, carácter por carácter]" } ]
    }
  ],
  "broll": [
    { "n": 1, "despues_de_toma": 5, "cierre": true, "duracion": 6, "prompt_imagen": "[B-ROLL DE CIERRE imagen, carácter por carácter]", "prompt_video": "[B-ROLL DE CIERRE video, carácter por carácter]", "referencias": ["producto"] }
  ],
  "sticker_producto": { "toma": 5, "sincroniza_con": "[la marca o el nombre del producto, textual, como está en la línea del clip 5]" },
  "overlays": []
}
```

### G.3 — Los campos, uno por uno

| Campo | Qué va |
|---|---|
| `estilo` | Siempre `"entrevista"` |
| `modo_audio` | Siempre `"dialogo_nativo"`: las voces van dentro de cada clip. **No hay campo `voz_en_off`** |
| `mercado` / `idioma` | Del briefing: `"LatAm"`, `"EEUU"`, `"Brasil"`…; `"es"`, `"en"` o `"pt"` |
| `aspect_ratio` | Siempre `"9:16"` |
| `entrevista.variante` | `"A"` o `"B"`, la que eligió el usuario |
| `entrevista.lado_mic` | `"izquierda"` o `"derecha"`: por dónde entra el brazo del entrevistador (en A no se ve, pero se declara igual) |
| `entrevista.lado_iconos` | Siempre el lado contrario a `lado_mic`. Se declara, pero la posición de los iconos la decide el motor: en A, en pareja, uno a cada lado de la persona; en B, de a uno, en el centro |
| `entrevista.marca` | La marca tal como se dice en el guion |
| `entrevista.cta` | `texto` = el llamado a la acción del briefing, tal cual; `flecha: true` |
| `entrevista.congelado` | Solo en A: `despues_de_toma` = el último clip del gancho (1, o 2 si el gancho va en dos clips). En B no existe |
| `referencias` | Los personajes y el producto. Ver G.4 |
| `tomas` | Una entrada por clip, en orden. En el motor cada clip es una "toma" y su video es `video/toma-N.mp4` |
| `tomas[].n` | El número del clip (1, 2, 3…) |
| `tomas[].tipo` | Siempre `"H"`: clip hablado, que el motor genera por ingredientes |
| `tomas[].fase` | El beat del clip (gancho, historia 1, cierre; abordaje + confesión, lo que ya probó, entrega, veredicto + remate, cierre) |
| `tomas[].duracion` | Un entero de 3 a 15: la de la etiqueta del clip, medida con la fórmula y redondeada hacia arriba |
| `tomas[].dialogo` | Las líneas del clip en orden: `habla` = `"entrevistador"` o `"persona"`, `texto` = la línea sin comillas. En el clip de cierre de B, solo el entrevistador; en la historia de A, solo la persona |
| `tomas[].linea` | Todos los `texto` del `dialogo`, en orden, unidos por un espacio. Los subtítulos, la transcripción y todas las frases ancla se alinean contra este campo |
| `tomas[].solo_voz` | Solo en A, en todos los clips después del congelado: `true`. Se genera entero, se usa su audio y el video lo cubre la cadena de B-roll. El paso `voz` le quita los silencios de adentro y lo pasa a 1,2x. En el gancho y en toda la B no se escribe |
| `tomas[].prompt_imagen_inicial` | El prompt de la imagen del clip, carácter por carácter |
| `tomas[].prompt_imagen_final` | Siempre `null` |
| `tomas[].prompt_video` | El prompt de video del clip, carácter por carácter. Sin "Duración:" (el motor pide `duracion`) |
| `tomas[].referencias` | Los ids que se adjuntan a la **imagen** del clip, en el orden en que el prompt de imagen los nombra: A `["persona", "calle"]`; B `["persona", "calle", "mano-mic"]` y, en los clips donde el producto está en cuadro, `"producto"` al final. Lo que recibe el **video** va aparte, en `ingredientes` |
| `tomas[].ingredientes` | Lo que recibe el **video** del clip, en el mismo orden en que la primera línea de su prompt de video nombra las imágenes (imagen 1, 2, 3). Siempre empieza por `"imagen"` (= `img/toma-N-inicial.png`, la imagen del clip, que el prompt usa como frame inicial); lo que sigue son ids de `referencias`, sin repetir. A: `["imagen"]`. B: `["imagen", "mano-mic"]` y, en los clips donde el producto está en cuadro, `["imagen", "mano-mic", "producto"]`. El producto va en los mismos clips en `referencias` y en `ingredientes` |
| `iconos` | Un grupo por pregunta de opción (A) o por mención (B). `grupo` único; `toma` = el clip; `aparece_con`, `desaparece_con` (o `null` = 2,5 s), `check_con` (o `null`) = frases textuales de la `linea` de ese clip; `elegido` = el `id` del icono con check o `null`; `iconos` = 1 o 2 (3 como máximo), cada uno con `id` (empieza por `icono-`, único en el anuncio) y `prompt`. En A, `check_con` es la respuesta entera: la palabra de la opción elegida, la misma que está en `aparece_con`, con su muletilla o su palabra de más (nunca solo esa palabra). El validador avisa si `check_con` no está después de la pregunta, si es solo la opción o si está más de una vez en la línea: corrígelo antes de seguir |
| `broll` | Los B-roll. Los de la historia (A): `encima_de_toma` = un clip `solo_voz`, `sincroniza_con` = frase textual de su `linea`, `duracion` = 5. El de cierre (las dos variantes): `cierre: true`, `despues_de_toma` = el último clip, `duracion` 5 a 7. Todos con `prompt_imagen`, `prompt_video` y `referencias` (`[]`, `["producto"]` o `["persona"]`). `n` correlativo en orden de aparición. Duraciones enteras |
| `sticker_producto` | El producto al centro. Solo en B y solo con imagen del producto (la referencia `producto`, con su `archivo`): `toma` = el clip donde el entrevistador nombra el producto (casi siempre el cierre), `sincroniza_con` = la marca o el nombre del producto, textual, como está en la `linea` de ese clip. Si no aplica, el campo no existe |
| `overlays` | Siempre `[]`: el texto en pantalla (el CTA) lo pone el motor por `entrevista.cta`, nunca por aquí |

Sin `transiciones.json`, sin `musica`, sin `voz_en_off`: en este estilo el fundido lo decide el motor y no hay música.

### G.4 — Las referencias

En `referencias` va **una entrada por cada imagen que usan los clips**:

- **La persona**: siempre. `id: "persona"`, `tipo: "personaje"`, con `prompt` = PERSONAJE 1, carácter por carácter. El motor genera esa hoja una sola vez y la adjunta a cada imagen de clip (y a los B-roll que la muestren).
- **La calle**: siempre. `id: "calle"`, `tipo: "lugar"`, con `prompt` = PERSONAJE 2.
- **La mano con el micrófono**: solo en B. `id: "mano-mic"`, `tipo: "objeto"`, con `prompt` = PERSONAJE 3. En A no existe.
- **El producto**, cuando el usuario dio la foto (o, en un digital o un servicio, la captura o la imagen que lo representa): `id: "producto"`, `tipo: "producto"`, `archivo: "producto.jpg"` (ese nombre exacto, nunca uno inventado; si `preparar-producto` lo cambia a `.png` o `.webp`, vale el suyo: ver G.5), sin `prompt`, y una `nota` corta. Sin foto (un servicio, un producto digital o un producto físico sin foto), esta entrada **no existe**, ningún clip ni B-roll la lleva en `referencias` ni en `ingredientes`, y no hay `sticker_producto` (no hay producto al centro).

En `tomas[].referencias` van los ids que la imagen de ese clip lleva, **en orden**: es el orden en que el motor manda las imágenes, y tiene que coincidir con el orden en que el prompt de imagen las nombra ("la hoja de personaje es…, la foto de la calle es…, la mano con el micrófono es…, la foto del producto es…"). **Si el producto está en cuadro en ese clip, aunque sea en una mano al borde, va**, y va también en sus `ingredientes` (como imagen 3, después de `"imagen"` y `"mano-mic"`).

### G.5 — La foto del producto (si la dio)

Si el usuario dio la foto, este es el comando que la prepara (con la ruta de su foto y el slug del anuncio):

```
node produccion/preparar-producto.js "<ruta de la foto>" [slug-del-anuncio]
```

Ese comando copia la foto a la carpeta del anuncio con el nombre correcto y la convierte si hace falta (`.heic`, una foto muy grande, con espacios en el nombre); si la deja en otro formato (`producto.png` o `producto.webp`), corrige el nombre en el manifiesto. Por eso tú siempre escribes `"producto.jpg"`. **Después de correrlo, el nombre bueno es el que dejó él**: si vuelves a tocar el manifiesto (por ejemplo, al reescribir un clip que Omni rechazó), deja ese nombre como está y nunca lo "corrijas" de vuelta a `.jpg`, o el validador dirá que la foto no existe. **Lo corres tú**, apenas escribiste el manifiesto y antes de validarlo, si sabes dónde está la foto: la ruta que te dio el usuario, o la imagen que pegó en el chat (la lees en su ruta local), tal cual. Si no lo sabes, en el resumen del Paso final pídesela en una línea (que la arrastre al chat o te diga la ruta), sin pegarle ningún comando, y córrelo tú apenas la tengas. Si el comando falla (no encuentra el archivo, o no puede convertir un `.heic`), no le pases ni el error ni el comando: pídele en una línea (en el resumen del Paso final, si todavía no le escribiste) la ruta correcta o la foto en JPG, y vuelve a correrlo tú. Ningún comando va en el mensaje del Paso final.

### G.6 — Chequeo antes de entregar

Repasa esto en silencio, además del Chequeo final. Si algo falla, corrígelo: no entregues un manifiesto roto.

1. ¿`estilo` es `"entrevista"`, `modo_audio` es `"dialogo_nativo"`, no hay campo `voz_en_off` y **todas** las tomas son `tipo: "H"`, una por clip, con el mismo número que su etiqueta?
2. ¿Cada `duracion` es un entero de 3 a 15, igual a la de la etiqueta del clip, y las palabras del clip están dentro de la guía de esa duración?
3. ¿Cada `linea` es exactamente los `texto` de su `dialogo` unidos en orden por un espacio, y cada `texto` aparece letra por letra dentro de su `prompt_video` (entre comillas, después de "Entrevistador:" o "[Ella / Él]…:")?
4. ¿`prompt_imagen_inicial` está en todos los clips y `prompt_imagen_final` es `null` en todos? ¿Ningún clip lleva `frame_inicial`? ¿Todos los clips llevan `ingredientes`, empezando por `"imagen"` y en el mismo orden en que la primera línea de su prompt de video nombra las imágenes (imagen 1, 2, 3)?
5. ¿Las `referencias` de cada clip existen en la lista, van en el orden en que su prompt de imagen las nombra, y el producto está en todos los clips donde se ve en cuadro, en `referencias` y en `ingredientes`? ¿En A ningún clip lleva `mano-mic` ni `producto` y todos los `ingredientes` son `["imagen"]`; en B todos llevan `mano-mic` en las dos listas?
6. ¿`entrevista.variante` es la elegida; `lado_iconos` es el contrario de `lado_mic`; `cta.texto` es el del briefing; en A `congelado.despues_de_toma` es el último clip del gancho y **todos** los clips posteriores llevan `solo_voz: true`; en B no hay `congelado` ni `solo_voz`?
7. ¿Cada frase ancla (`aparece_con`, `desaparece_con`, `check_con`, `sincroniza_con`) es un trozo literal de la `linea` de su clip (mismas mayúsculas, tildes y puntuación), aparece una sola vez en esa línea (contando solo las palabras: la puntuación, las tildes y las mayúsculas no la hacen distinta), y la frase de desaparición y la del check vienen después de la de aparición? ¿Cada `check_con` contiene la palabra de la opción elegida, la misma que está en `aparece_con`, y esa palabra no es una palabra vacía ("uno", "la", "de", "con")? ¿Ninguna respuesta del gancho es solo esa palabra: lleva una muletilla o una palabra más, y `check_con` la copia entera (sin contar la puntuación ni las mayúsculas, no se repite en la pregunta)?
8. ¿Cada `grupo` es único, cada `id` de icono empieza por `icono-` y es único en el anuncio, cada grupo tiene de 1 a 3 iconos y `elegido` (si no es `null`) es uno de ellos? ¿En A hay un grupo por pregunta, los dos primeros con `elegido` y `check_con`, el último con los dos en `null`; en B todos con `elegido` y `check_con` en `null`?
9. ¿En A cada clip `solo_voz` tiene al menos un B-roll con `encima_de_toma`, el primer B-roll ancla en las primeras palabras del primer clip de la historia, y entre dos frases ancla seguidas no hay más de unas 20 palabras? ¿Las duraciones de B-roll son enteras (5 los de la historia, 5 a 7 el de cierre)?
10. ¿El B-roll de cierre tiene `cierre: true` y `despues_de_toma` = el último clip, y es el único con `despues_de_toma`? ¿`sticker_producto` (el producto al centro) solo está en B, con la imagen del producto, y su frase es la marca o el nombre del producto tal como está en la `linea` de ese clip?
11. ¿`overlays` está vacío y no hay `musica`, `transiciones` ni `voz_en_off`?
12. ¿Cada prompt es idéntico, carácter por carácter, a su bloque de código del paquete?
13. ¿Todos los prompts de video llevan las líneas de NO fijas de su plantilla contra repetir y agregar ("Nadie repite palabras…", cada pregunta una sola vez, la última frase una sola vez) y, en B, las del entrevistador que le tocan a cada clip (la otra mano antes de la entrega; la cara y el cuerpo desde la entrega; en el clip de la entrega, la primera línea dice que del entrevistador solo se ven sus brazos, el del micrófono y el que entrega)? ¿Una respuesta de una sola palabra lleva su línea de "no dice ahm ni eh"?
14. ¿El producto se entrega cerrado, tal como viene (o con una unidad ya lista si se prueba), y en ningún prompt alguien lo abre, lo destapa, lo guarda o lo deja? ¿En el cierre de B la persona lo sigue sosteniendo, con su bolso como siempre?
15. ¿El B-roll de cierre deja el producto chico en la franja del medio, con aire arriba y abajo, la cámara quieta y sin personas ni manos? ¿Ningún B-roll desliza el producto ni tiene libros, teclados o pantallas con texto?
16. ¿La entrada del producto usa `"archivo": "producto.jpg"` (o el `producto.png` o `producto.webp` que dejó `preparar-producto`, si ya corrió: ese no se toca), y si no hay foto esa entrada no existe?
17. ¿El JSON es válido? Comillas dobles, sin comas colgando, saltos de línea como `\n`.

---

