<!-- Parte de .claude/skills/anuncios-entrevista/SKILL.md: Paso final: lo que vale en A y en B, y qué hacer si elige A, B o C. Vale igual que si estuviera allí. -->
### Lo que vale en A y en B

**Las herramientas las pone el motor.** Las hojas (persona, calle, mano con el micrófono), la imagen de cada clip y las imágenes de los B-roll salen de GPT Image 2.5 Sunburst a 2K; los iconos, de GPT Image 2 a 1K, cuadrados y con fondo transparente; cada clip hablado, de Omni Flash con sus ingredientes (la imagen del clip como frame inicial y, en B, la mano con el micrófono y la foto del producto donde sale); cada B-roll, de Kling, mudo. **Los clips hablados no tienen modelo de respaldo**: ningún otro genera el diálogo, así que si Omni falla, el motor sigue con los demás clips y al terminar te dice por qué falló cada uno.

**Las dos paradas que sí van, y que no se saltan nunca:**

1. **El costo, antes de generar.** `npm run validar -- temp/[slug]/manifiesto.json` revisa el manifiesto e imprime el costo estimado, desglosado por tipo. De referencia (o lo que diga el validador, que es lo que manda): cada hoja, cada imagen de clip y cada imagen de B-roll, 10 créditos (GPT Image 2.5 Sunburst a 2K); cada clip hablado, 10 créditos por segundo (Omni Flash 1.2 a 1080p: 4 s, 40; 6 s, 60; 8 s, 80; 10 s, 100; 15 s, 150); cada icono, 6 créditos (GPT Image 2 a 1K); cada B-roll en Kling, 14 créditos por segundo (un B-roll de 5 s, 70; el de cierre de 6 s, 84). Sin música: no hay nada que generar ahí. Muéstraselo en dólares y espera un sí: el usuario paga cada imagen y cada clip. Presenta el costo como número, sin ofrecer una versión más barata que quite clips o B-roll.
2. **La revisión de los clips, antes de montar.** Un clip que se ve no se puede acelerar ni cortar por dentro: si sale mal, solo se arregla rehaciéndolo, y rehacer después de ensamblar es rehacer todo el montaje.

Con el sí del costo, corre `imagenes` y `videos` con `--si`: el usuario ya confirmó, y sin esa marca el comando se queda esperando una confirmación en la terminal.

**Las imágenes, antes de pagar los clips.** Cuando termine `npm run imagenes`, míralas tú, en este orden: las hojas (`img/persona.png`: cuerpo entero, tres vistas, sin texto; `img/calle.png`: vacía, sin gente; `img/mano-mic.png`: la mano entrando por el lado pedido con el micrófono bien formado); la imagen de cada clip (`img/toma-N-inicial.png`: la misma persona de la hoja, la misma calle, el brazo con el mic en cuadro y del lado correcto, el producto idéntico a la foto donde toca y cerrado, del entrevistador nada más que sus brazos, nadie más, sin texto); los iconos (`img/icono-*.png`: que sean lo que son, de un vistazo; `img/log-modelos.json` dice de cada uno si salió con transparencia real, y si no, el motor lo muestra en una tarjeta blanca: no es un defecto; si el motor le tapó una mancha semitransparente de adentro, también lo anota ahí, y la original queda en `historial/`); y las imágenes de B-roll (`img/broll-N.png`: nadie mirando a cámara, el producto idéntico a la foto, sin texto ni objetos con letras inventadas; el de cierre, con el producto chico en la franja del medio y aire arriba y abajo). Si una hoja salió mal, párate, muéstrasela y dile cuánto cuesta rehacerla: todo lo que esté ahí se repite en cada clip. Si la mano salió del lado equivocado, voltéala (bloque Personajes) sin pagar nada. Si una imagen de clip o de B-roll salió mal, se rehace esa (10 créditos) con su prompt corregido antes de pagar el clip. **Si `imagenes` avisa que no pudo revisar los huecos de los iconos** (casi siempre porque falta Python o sus paquetes, Pillow y numpy), esos iconos quedaron como vinieron, sin tapar: dale al usuario el comando que imprime para instalarlos, tal cual (sale para el Python que encontró: `python -m pip install --user pillow numpy`, o `py -3 -m pip install --user pillow numpy` si ese es el que hay; sin ningún Python, primero hay que instalar Python 3) y que lo compruebe con `npm run verificar`; si en cambio dice que ese Python ya tiene Pillow y numpy, no hay nada que instalar: el problema es el error que muestra arriba. Cuando esté resuelto, corre `node produccion/generar-imagenes.js temp/[slug] --tapar-huecos`, que tapa los huecos de los iconos que ya están en `img/` sin generar ni cobrar nada. Si está todo bien, sigue sin preguntar.

**La revisión de cada clip — obligatoria.** No te fíes de la tabla de palabras: sirve para escribir bien a la primera, no garantiza nada. Con cada clip generado:

- **Fotogramas** (`npm run frames -- temp/[slug]`, quedan en `qa/`): una tira de cinco por clip (inicio, cuarto, mitad, tres cuartos, final), también de los B-roll. Míralos todos. ¿Es la misma persona que en la hoja, en todos los fotogramas y en todos los clips? ¿Es la misma calle? ¿El brazo con el micrófono está en cuadro, del lado correcto, y del entrevistador no se ve nada más (ni su otra mano antes de la entrega, ni su cara o su cuerpo al entregar)? ¿El producto es idéntico a la foto, hay uno solo, con la etiqueta legible, y sigue cerrado: nadie lo abre, lo guarda, lo suelta ni se le cae? ¿Hay texto en pantalla que no sea la etiqueta? ¿Aparece una persona de más? ¿Algo aparece o desaparece sin una acción? ¿La persona mira al entrevistador y no al lente? En los clips de la historia de A, lo único que importa es que no haya nada raro que se cuele en el audio (otra voz): el video no se ve. En los B-roll: ¿nadie mueve los labios, no hay texto, el producto es el de la foto y no se deslizó?
- **Transcripción** (`npm run lineas -- temp/[slug]`): transcribe cada clip hablado y lo compara con su `linea`; imprime, por clip, si dijo todo (`dijo_todo`), qué palabras faltan, si está limpio (`limpio`) y, si no, qué se oyó de más entre la primera y la última palabra del guion (`agregadas`), y si hay voz después de la última palabra del guion. ¿Dijo todo el guion del clip, en orden, sin cortar palabras, sin cambiarlas y sin saltarse ninguna, y cada voz dijo lo suyo? ¿Está limpio? **Cualquier palabra repetida, trabada, cambiada o agregada es un defecto**, también una muletilla que no está en el guion ("Ahm", "eh", una pregunta repetida, el remate dicho dos veces). Nunca decidas que "suena natural". **La única excepción la decide el motor, no tú**: una palabra de una sola letra ("a", "y", "e", "o", "u", sin importar tildes, mayúsculas ni puntuación) dicha dos veces seguidas, con las dos juntas en menos de 0,2 s y menos de 0,15 s de pausa entre ellas. Esa no ensucia el clip: `lineas` la deja en `toleradas` (no en `agregadas`), la cabecera de la toma dice "LIMPIO (con 1 repeticion tolerada)", debajo sale `tolerada (repeticion de una letra, 0.16 s): "y, y" (3.20s): revisa a oido si quieres`, y al final las junta todas en "REPETICIONES TOLERADAS"; `lineas --solo-plan` y el plan también la avisan. No se regenera, pero **siempre se la informas al usuario, con su clip y su segundo**, para que la escuche: si al oírla prefiere rehacer el clip, se rehace como cualquier otro, con su costo. Todo lo demás sigue siendo un defecto que se regenera, aunque se parezca: una palabra de dos letras o más dicha dos veces ("en, en"), una frase repetida, una trabada, una muletilla, una letra agregada o cambiada (no repetida), la misma letra tres veces, o dos veces pero más lenta o con más pausa. Tú no toleras nada por tu cuenta: si `lineas` dice NO ESTA LIMPIO, se regenera. **No son defecto** las diferencias que son solo de escritura (el motor ya las iguala al comparar): un número escrito con cifras o con letras ("11" / "once", "60" / "sesenta"), un símbolo de precio ("$", "S/"), un "%" dicho "por ciento", una palabra junta o separada ("superbién" / "super bien"), las tildes y las mayúsculas, la marca mal escrita por el transcriptor, o una muletilla que sí está en el guion. Pero **un "%" escrito se tiene que oír**: "ahorra 30" no es "ahorra 30 %", así que sin su "por ciento" ("percent" en inglés, "por cento" en portugués) el clip no está limpio; la moneda escrita con símbolo sí puede no decirse ("$29" dicho "veintinueve" está bien). Y un número dicho a medias ("49.90" oído "cuarenta y nueve") no es escritura: no lo dijo. Lo que se oye **después** de la última palabra del guion tampoco es defecto: el recorte corta en esa palabra. **Una medida de antes de la revisión** (un clip medido cuando todavía no se revisaba el habla) no se da por buena ni por sucia a ciegas: `npm run lineas -- temp/[slug] --solo-plan` y el plan la revisan sobre la transcripción guardada, sin créditos, y la marcan "segun la transcripcion guardada"; un "NO ESTA LIMPIA segun la transcripcion guardada" vale igual que cualquier otro: ese clip se regenera, avisando el costo. **Una medida vieja se vuelve a medir**: si `lineas`, `voz` o el plan dicen "la medida de toma N es de otro clip", ese clip cambió después de medirlo (se regeneró); corre el comando que imprimen, `npm run lineas -- temp/[slug] --tomas N`, antes de seguir.
- **Iconos**: ya revisados con las imágenes; aquí solo confirma que cada grupo tiene sus archivos en `img/`.

**Un clip que no está limpio se regenera, siempre.** No le preguntas al usuario si lo deja pasar: le avisas qué clip, qué se oyó de más y cuánto cuesta rehacerlo, y lo rehaces con la línea de NO que ataca ese fallo (abajo). Hasta 3 veces por clip; si a la tercera sigue sin salir limpio, para y muéstrale las tres transcripciones antes de seguir.

Al terminar, muéstrale al usuario la revisión clip por clip y dónde están los archivos, con cada repetición tolerada aparte (su clip, su segundo y que la revise a oído), y espera su visto bueno antes de montar. Si alguno falla por otra cosa (el fotograma, o la frase que no se dijo), dile cuál, qué falló y cuánto cuesta rehacerlo, y espera el sí. **El diálogo no se toca**: si un clip salió con otra cara, con texto en pantalla, con una persona de más, mirando al lente, con el producto abierto o guardado, con la otra mano o la cara del entrevistador, con palabras cortadas, repetidas, cambiadas o agregadas, o apurado, falló la tirada o la instrucción de la imagen o del video, no el guion. Una toma hablada se rehace con prompts corregidos (los de la imagen y del video, ajustando lo que falló en la acción o en la lista de NO, con el diálogo idéntico letra por letra y la misma duración). Las líneas de NO que funcionan para cada fallo:

- repite o cambia el remate → "[Ella / Él] dice su última frase una sola vez, con esas mismas palabras, y no repite nada después." y, si se ríe, "se queda [riendo] en silencio hasta el final";
- repite o agrega palabras en medio → "Nadie repite palabras ni agrega palabras que no están en el diálogo." y "El entrevistador hace cada pregunta una sola vez, de corrido, sin repetirla.";
- agrega un "ahm" a una respuesta de una palabra → "[Ella / Él] dice solo esa palabra y se queda callada: no dice "ahm", "eh" ni nada más.";
- se ve la otra mano del entrevistador → "La otra mano del entrevistador no aparece: solo se ve la mano con el micrófono.";
- se le ve la cara o el cuerpo al entregar → "La cara y el cuerpo del entrevistador nunca entran en cuadro: al entregar [el producto] solo entra su brazo por el borde.";
- abre o guarda el producto → "Solo hay un [producto], y sigue cerrado todo el clip: nadie lo abre." y "[Ella / Él] no suelta [el producto], no lo guarda y no se le cae."

```
node produccion/rehacer-toma.js temp/[slug] --toma N --contexto        muestra los prompts actuales, el diálogo y los clips vecinos
   ... escribes nuevos.json con prompt_imagen_inicial y prompt_video corregidos ...
node produccion/rehacer-toma.js temp/[slug] --toma N --aplicar nuevos.json   guarda los anteriores, saca el clip y la imagen (quedan en historial/) y borra su medición de lineas-habladas.json
npm run imagenes -- temp/[slug] --tomas N --si                           la imagen del clip (10 créditos)
npm run videos   -- temp/[slug] --tomas N --si                           el clip, con los mismos ingredientes; lo demás no se vuelve a pagar
npm run frames   -- temp/[slug]
npm run lineas   -- temp/[slug] --tomas N
   ... se revisa de nuevo, como cualquier clip ...
npm run voz      -- temp/[slug] --tomas N                                SOLO si es un clip de la historia de A
npm run lineas   -- temp/[slug] --tomas N                                SOLO historia de A: OTRA VEZ, la voz cambió de tiempos
```

Si la imagen del clip estaba bien y solo cambia el video (lo normal cuando el fallo es de palabras), `nuevos.json` lleva el mismo `prompt_imagen_inicial` de siempre, y antes de correr `imagenes` copias la imagen desde `historial/` de vuelta a `img/toma-N-inicial.png`: el motor se la salta porque ya existe, y no la vuelves a pagar. Los `ingredientes` de la toma no cambian. Al regenerar el clip, el motor le quita su medida vieja: por eso `lineas` vuelve a medirlo. Si el clip rehecho es de la historia de A, después de revisarlo pasa por `voz` **con `--tomas N`** (toma el clip nuevo como original) y se mide otra vez con `lineas -- … --tomas N`: `rehacer-toma` te imprime esos dos comandos. El paso `voz` se puede repetir sin daño: los clips que ya procesó se los salta (los reconoce por el tamaño del archivo; solo `--forzar` los vuelve a procesar), y al final imprime el comando exacto de `lineas` con las tomas que procesó: córrelo tal cual. Si ya habías planeado, sigue con plan → subtítulos → plan: los bordes del clip cambiaron, y si no lo haces el plan avisa que `subtitulos.json` es de un plan anterior.

Si vuelve a fallar, se lo dices otra vez, con el costo. Un B-roll o un icono que salió mal se rehace igual, con su prompt corregido en el manifiesto (saca el archivo a `historial/` y vuelve a correr `imagenes` y `videos` con `--si`: el motor genera solo lo que falta).

**Si Omni falla en un clip.** `npm run videos` sigue con los demás y, al terminar, muestra de cada uno que falló el motivo (`failCode` y `failMsg`) y de qué tipo es. Son dos fallos distintos y no se arreglan igual:

- **Error del servidor de Omni** (`failCode` 500, 502, 503 o 504; "Internal Error", "try again later", tiempo de espera, servidor ocupado): **no es un rechazo de contenido, y no se toca nada**, ni el copy ni el manifiesto. El motor ya reintentó solo, esperando entre intento e intento. Espera unos minutos y vuelve a correr `npm run videos -- temp/[slug] --si`: los intentos fallidos no cobran y lo ya generado no se vuelve a pagar. Si sigue fallando igual, Omni está caído (ha pasado: casi una hora de "500 Internal Error"): avísale al usuario que es una caída del servidor y no un problema de su anuncio, y reintenta cada 15 minutos.
- **Rechazo de contenido** (el motivo habla de políticas, seguridad o contenido sensible: policy, safety, sensitive, prohibited, moderation…; casi siempre en salud y suplementos): el motor no reintenta el mismo prompt, porque fallaría igual. Reescribe **solo el diálogo de ese clip**, con su misma función en el guion, su misma duración y sus palabras dentro de la guía. Cambia solo la frase que dispara el rechazo (una promesa de cura, el nombre de una enfermedad, una cifra de kilos) por otra que diga lo mismo con otras palabras. Actualiza en el manifiesto `dialogo`, `linea` y `prompt_video` de ese clip, y toda frase ancla de iconos, del producto al centro (`sticker_producto`) o de B-roll que apuntara a las palabras que cambiaste; valida con `npm run validar`, y vuelve a intentar con `rehacer-toma.js --toma N --aplicar nuevos.json` (en `nuevos.json` van el mismo `prompt_imagen_inicial` de siempre, sin cambios, y el `prompt_video` nuevo, el que ya lleva el diálogo reescrito: el motor exige los dos y saca a `historial/` la imagen y el clip), después `npm run imagenes -- temp/[slug] --tomas N --si` y `npm run videos -- temp/[slug] --tomas N --si`. La imagen que ya estaba bien no hace falta pagarla otra vez: cópiala desde `historial/` de vuelta a `img/toma-N-inicial.png` antes de correr `imagenes`, y el motor se la salta porque ya existe. Después sigue como con cualquier clip rehecho (frames, `lineas --tomas N`, la revisión y, si es de la historia de A, `voz` y `lineas` con `--tomas N`). No le preguntas antes: sin ese cambio el clip no existe. Vale también para un guion ganador: es la única excepción a no tocar su texto.
- **Hasta 3 reescrituras.** Si a la tercera Omni sigue rechazándolo, para y avísale al usuario: qué frase probaste en cada intento y qué motivo dio. No sigas sin él.
- **Si el motor no sabe de qué tipo es**, muestra el `failCode` y el `failMsg` con las dos salidas: léelos tú. Si hablan de políticas o de contenido, es un rechazo; si no, trátalo como error del servidor (volver a correr sin tocar nada), y si vuelve a fallar con el mismo motivo, avísale al usuario con el `failCode` y el `failMsg`.
- **Kling** (los B-roll) tampoco tiene respaldo: el motor reintenta solo con Kling, esperando entre intento e intento (un rechazo por contenido no se reintenta: fallaría igual), y si sigue fallando lo dice al terminar, junto con los demás fallos. Un error del servidor se trata igual que con Omni (esperar y volver a correr sin tocar nada); un B-roll rechazado por contenido se arregla igual que un clip: solo su prompt de imagen o de video, sin tocar el guion.

**Nunca aceleres un clip que se ve** (deforma la voz y rompe la sincronización de labios), y nunca le pidas otra duración con `--duracion`: la duración de un clip está atada a su diálogo, y se cambia solo en el manifiesto. **La única excepción la hace el motor**: en la A, la voz de la historia (los clips `solo_voz`, que no se ven) va sin los silencios de adentro y a 1,2x, video y audio, con el paso `voz`. El original de cada uno queda en `video/originales/`, y el paso siempre parte de él.

**Un proceso pesado a la vez.** Corre los comandos de a uno, esperando que cada uno termine: nunca dos al mismo tiempo, y menos `voz` o `ensamblar`, que trabajan con video en tu máquina. `ensamblar` elige solo cuántos fotogramas renderiza a la vez según la memoria libre y, si el render se cae por falta de memoria ("No frame found at position"), lo reintenta solo con menos, hasta 1: tarda más y sale bien. Cada render tarda varios minutos por versión.

### Si elige A — el anuncio completo

Sigue este orden de principio a fin, de a un comando por vez, **sin pararte a preguntar entre comando y comando** fuera de las dos paradas. El usuario ya dijo que sí: pedirle permiso en cada paso es hacerle perder el tiempo.

**Variante A** (gancho callejero):

```
node produccion/preparar-producto.js "<ruta de la foto>" [slug]   la foto (G.5), si hay foto y no se hizo
npm run validar   -- temp/[slug]/manifiesto.json      costo -> PARADA 1: esperar el sí
npm run imagenes  -- temp/[slug] --si                 hojas, imagen de cada clip, iconos e imágenes de B-roll
   ... mirar las imágenes (arriba) ...
npm run videos    -- temp/[slug] --si                 los clips hablados (Omni, por ingredientes) y los B-roll (Kling)
npm run frames    -- temp/[slug]                      cinco fotogramas por clip, en qa/
npm run lineas    -- temp/[slug]                      transcribe cada clip: ¿dijo todo?, ¿está limpio?
   ... revisión de cada clip; un clip no limpio se rehace -> PARADA 2 ...
npm run voz       -- temp/[slug]                      la voz de la historia (solo_voz): sin silencios de adentro y a 1,2x
npm run lineas    -- temp/[slug] --tomas [las que imprime voz, p. ej. 2,3,4]   OTRA VEZ: la voz cambió de tiempos
npm run plan      -- temp/[slug]
node produccion/subtitulos-dialogo.js temp/[slug]     los subtítulos de un anuncio hablado
npm run plan      -- temp/[slug]                      OTRA VEZ: no es un error
npm run ensamblar -- temp/[slug]                      (la concurrencia la elige solo, según la memoria libre)
```

**Variante B** (entrevista completa): igual, sin el paso `voz` ni la segunda medición.

```
node produccion/preparar-producto.js "<ruta de la foto>" [slug]   la foto (G.5), si hay foto y no se hizo
npm run validar   -- temp/[slug]/manifiesto.json      costo -> PARADA 1: esperar el sí
npm run imagenes  -- temp/[slug] --si                 hojas, imagen de cada clip, iconos e imágenes de B-roll
   ... mirar las imágenes (arriba) ...
npm run videos    -- temp/[slug] --si                 los clips hablados (Omni, por ingredientes) y el B-roll de cierre (Kling)
npm run frames    -- temp/[slug]                      cinco fotogramas por clip, en qa/
npm run lineas    -- temp/[slug]                      transcribe cada clip: ¿dijo todo?, ¿está limpio?
   ... revisión de cada clip; un clip no limpio se rehace -> PARADA 2 ...
npm run plan      -- temp/[slug]
node produccion/subtitulos-dialogo.js temp/[slug]     los subtítulos de un anuncio hablado
npm run plan      -- temp/[slug]                      OTRA VEZ: no es un error
npm run ensamblar -- temp/[slug]                      (la concurrencia la elige solo, según la memoria libre)
```

**`voz` va después de la revisión y antes del plan** (solo en A): corta cada clip de la historia en sus palabras (0,12 s antes de la primera, 0,25 s después de la última del guion), le quita los silencios de adentro (los de 0,18 s o más, dejando un poco de aire) y lo acelera a 1,2x, video y audio, sin cambiar el tono. Los tiempos de cada palabra cambian, por eso `lineas` vuelve a medir esos clips: al terminar, `voz` imprime el comando exacto de `lineas` con las tomas que procesó, y ese es el que corres. El plan y los subtítulos se arman con esa medida. Se puede correr otra vez sin daño: los clips que ya procesó se los salta (los reconoce por el tamaño del archivo; solo `--forzar` los vuelve a procesar), y siempre parte del original guardado en `video/originales/`. Los clips que se ven (el gancho, y toda la B) no pasan por `voz`: el plan los corta en las palabras sin tocar el archivo.

**El plan corre dos veces**: plan → subtítulos → plan → ensamblar. La primera pasada ubica los iconos, el check, el producto al centro y los B-roll estimando dónde cae cada frase; la segunda los coloca con los tiempos reales de los subtítulos (el check en la palabra elegida, los subtítulos al medio durante el gancho de A). En A, además, el congelado suma 0,8 s al anuncio: por eso los subtítulos salen de un plan que ya lo tiene. `subtitulos.json` guarda la línea de tiempo del plan con el que se hizo: si después cambian los bordes de un clip (se rehízo o se volvió a medir) o el congelado, el plan avisa que `subtitulos.json` es de un plan anterior; vuelve a correr `node produccion/subtitulos-dialogo.js temp/[slug]` y `npm run plan`. Si te saltas la segunda pasada, el montaje queda con las estimaciones y una versión de menos, y `ensamblar` termina bien: es fácil no notarlo. Los subtítulos de este estilo salen de `subtitulos-dialogo.js`, que alinea la `linea` de cada clip con lo que se oye (reusa la transcripción de `lineas`); `npm run subtitulos` es el de voz en off y pide una pista de voz que aquí no existe.

**No hay música ni archivo de transiciones en este estilo.** El motor no busca pista, no avisa que falta y no lee `transiciones.json`: el fundido de la B, el congelado con glitch de la A, el check, el clic y sus sonidos los pone él por el manifiesto. No corras `npm run musica`.

**Al final, entrégale los MP4** (dos versiones: con subtítulos y sin subtítulos) **y el informe**, en tres apartados:

- **Lo que salió bien**: los clips que pasaron la revisión a la primera (misma persona, misma calle, el micrófono bien, el producto y la etiqueta bien, el guion completo), los iconos que salieron con transparencia, y lo que funcionó mejor de lo esperado.
- **Decisiones del montaje**: la duración real (como dato), dónde cayó el congelado, en qué palabra cayó cada check (A), cuánto silencio se le sacó a la voz de la historia y que va a 1,2x (A), cómo quedó cada B-roll (desde qué frase hasta cuál, si se ralentizó o congeló el final), qué iconos se mostraron recortados y cuáles en tarjeta, si el motor le tapó un hueco a algún icono (o si quedó sin tapar porque faltaba Python), dónde apareció el producto al centro (B), el fundido entre clips, cada repetición tolerada que quedó en el anuncio (su clip y su segundo, para que la escuche), y lo que decidiste tú sin consultar.
- **Lo que salió mal**, clip por clip: qué falló en la revisión, qué se rehízo (también cada clip que no salió limpio: qué palabra repitió o agregó, y cuántas veces se rehízo) y cuánto costó; cada rechazo de Omni, con la frase original, la que la reemplazó y el motivo; las caídas del servidor, si las hubo (cuánto duraron; esos intentos no cobran); fotogramas negros o tramos congelados, si los hubo. Si queda vacío, se dice que quedó vacío: eso es información.

Y al final, el **costo real** (las imágenes, los clips, los iconos, los B-roll y lo rehecho). Ahí él decide si quiere ajustar algo.

**Y ten cuidado con qué llamas "lo que salió mal".** El motor imprime avisos —un clip con palabras fuera de la guía, una ventana de B-roll larga, un icono sin transparencia que va en tarjeta, un ancla estimada por posición en la primera pasada del plan— y **eso no son fallos: es el montaje funcionando.** Ponlos en las decisiones del montaje, no como defectos.

Defectos de verdad hay pocos y son medibles: otra cara, otra calle, el micrófono del lado equivocado o ausente, la otra mano o la cara del entrevistador en cuadro, texto en pantalla, una persona o un producto de más, el producto abierto, con la tapa aparte, guardado o caído, palabras del guion que no se dijeron o se cortaron, palabras repetidas, trabadas, cambiadas o agregadas (una repetición tolerada no es defecto: va en las decisiones del montaje), la persona mirando al lente, fotogramas negros, un B-roll con alguien hablando, o la etiqueta ilegible. Eso sí va en "lo que salió mal", y lo que es de palabras ya se rehízo antes de montar.

**La duración NO es un defecto.** Si el usuario esperaba 40 segundos y salieron 46, eso está bien y no se corrige. **Nunca cortes una línea del guion, quites un clip o un B-roll ni inventes copy para llegar a un número**, y no se lo ofrezcas al usuario como opción. El anuncio dura lo que necesita durar. Menciónalo como dato, sin pedir disculpas.

### Si elige B — solo las imágenes y los videos

Corre la generación, revisa cada clip igual que en A (un clip no limpio se rehace igual), prepara la voz y el plan, y **párate antes de ensamblar**. Los mismos comandos que en A, de a uno, hasta la segunda pasada del plan, y en lugar de `ensamblar`, el plan para humanos:

```
node produccion/preparar-producto.js "<ruta de la foto>" [slug]   la foto (G.5), si hay foto y no se hizo
npm run validar     -- temp/[slug]/manifiesto.json    costo -> esperar el sí
npm run imagenes    -- temp/[slug] --si
   ... mirar las imágenes, igual que en A ...
npm run videos      -- temp/[slug] --si
npm run frames      -- temp/[slug]
npm run lineas      -- temp/[slug]
   ... revisión de cada clip, igual que en A ...
npm run voz         -- temp/[slug]                    solo variante A
npm run lineas      -- temp/[slug] --tomas [las que imprime voz]   solo variante A, OTRA VEZ
npm run plan        -- temp/[slug]
node produccion/subtitulos-dialogo.js temp/[slug]
npm run plan        -- temp/[slug]                    OTRA VEZ: con los tiempos reales
npm run plan:humano -- temp/[slug]
```

El último deja `plan-montaje.txt` en la carpeta del anuncio: los clips en orden con el segundo exacto donde se corta cada uno, el congelado (A), la cadena de B-roll con la frase donde entra cada uno, los iconos con su frase de entrada y de salida, dónde van y en qué palabra cae el check, el producto al centro con su frase (B), los sonidos (el check, el glitch, el clic), el fundido entre clips (B) y el texto del llamado a la acción sobre el cierre. **Está escrito para que lo lea una persona**, y es lo que necesita para montarlo en CapCut sin adivinar nada.

Dile dónde quedó todo: los clips en `video/toma-1.mp4`, `toma-2.mp4`… en orden (en A, los de la historia ya sin silencios y a 1,2x; los originales, en `video/originales/`); los B-roll en `video/broll-N.mp4`; los iconos en `img/icono-*.png`; los sonidos en `efectos/` (`check.mp3`, el check de A; `congelado.mp3`, el glitch del congelado; `clic.mp3`, el clic de los iconos y del producto en B); y la transcripción con los tiempos de cada palabra en `lineas-habladas.json`. Y recuérdale lo de CapCut:

- **En A**: congelar el último cuadro del gancho 0,8 s con un golpe de glitch (un acercamiento corto, una sacudida, los colores separados y el negativo en dos golpes) y el sonido `congelado.mp3`; usar solo el audio de los clips de la historia y cubrirlos con los B-roll en orden; los iconos de cada pregunta en pareja, uno a cada lado de la persona, y el check con `check.mp3` debajo del elegido, justo en la palabra que elige; subtítulos al medio de la pantalla durante el gancho y abajo desde el congelado.
- **En B**: un fundido corto entre clips; los iconos de a uno, en el centro sobre el pecho, con `clic.mp3` al aparecer cada uno; la foto del producto igual, al centro con el clic, cuando el entrevistador lo nombra; subtítulos abajo.
- **En los dos**: cortar cada clip 0,12 s antes de la primera palabra y 0,25 s después de la última del guion (el último del gancho de A, 0,8 s), **nunca acelerar ni cortar por dentro un clip que se ve**, subtítulos con palabra resaltada, sin música, y el llamado a la acción con una flecha sobre el B-roll de cierre.

### Si elige C — el paquete en el chat

Entrégale el paquete **completo**, nunca una muestra ni "¿quieres que te dé el resto?", con los bloques y el formato de "Formato de entrega", en ese orden y con esos nombres: Ficha del anuncio · Guion · Personajes · Imagen de cada clip · Prompts de video · Iconos del gancho y B-roll de la historia (A) o Iconos de las menciones y El producto al centro (B) · B-roll de cierre · Plan de montaje. Cada prompt en su propio bloque de código, completo. **Sin el manifiesto**: ni el bloque `json` ni su contenido.

**Lo que muestras se copia del manifiesto, carácter por carácter**: es la fuente de verdad. Cada línea del guion (de `dialogo`) y cada prompt (de los personajes, de la imagen y del video de cada clip, de los iconos y de los B-roll) salen de su campo en `temp/[slug]/manifiesto.json`, con los `\n` vueltos saltos de línea y las `\"` vueltas comillas. No los reescribas de memoria: si difieren en un carácter, el usuario revisa un anuncio que no es el que el motor va a producir. Lo que no tiene campo propio en el manifiesto (la Ficha del anuncio, las etiquetas y notas del Guion y el Plan de montaje) tampoco va de memoria: lo armas a partir de él (`duracion` y `fase` de cada clip, `solo_voz`, `congelado`, las frases ancla de iconos, del producto al centro y de B-roll, `sticker_producto`, `cta`, cuántos clips, iconos y B-roll hay), para que diga lo mismo que el motor va a montar.

**Si pide cambios**, se hacen en el manifiesto: lo que pidió y todo lo que depende de eso (si cambia una línea, su `dialogo`, su `linea`, el `prompt_video` que la lleva, la duración si ya no entra, y toda frase ancla de iconos, del producto al centro o de B-roll que apuntaba a esas palabras). Repasa G.6, valida con `npm run validar -- temp/[slug]/manifiesto.json` (si la foto del producto todavía no pasó por G.5, el error de que falta ese archivo es esperable y no es del cambio) y muéstrale lo que cambió, copiado del manifiesto ya corregido.

Al final, ofrécele seguir con A o con B, o dejarlo ahí: el manifiesto ya está listo para que el motor produzca exactamente lo que vio. Si elige A o B, sigue con su sección, desde el principio.

**Si en cualquier momento pide ver el paquete o una parte** ("muéstrame el guion", "pásame los prompts del clip 3"), muéstrale esa parte, copiada del manifiesto igual que en la opción C y nunca el manifiesto en sí. Si después pide cambios, van igual: al manifiesto, y se vuelve a validar.

---

