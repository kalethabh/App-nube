# Contexto · Diseño

Dueño: `diseno`. Alcance: Marca, colores, tipografía, temas claro/oscuro, logo y rediseños de pantallas.
Lo escribe solo el chat AG-diseno. Cada entrada nueva va arriba, con fecha: qué quedó terminado, cómo se probó y sus
límites (simulado o probado en la Mac), PR, pendientes reales y siguiente paso.
Entradas traídas de `CONTEXTO-PROYECTO.md` el 2026-12-01 sin cambiarles una palabra, en su orden original (lo más nuevo arriba).

---

## 2026-12-04 · Marca «Gala», fase 5: Ajustes, Investigación y la página para entrar

La fase 4 (#343) quedó aprobada y fusionada. Esta fase toca el CSS de Ajustes (con la bienvenida), Saldo, Shopify, Perfil, Usuarios e Investigación (pantalla, modos, voz del cliente, chat y competencia), más la página para entrar que arma el servidor.

- **Colores sueltos de Corte:** los verdes, rojos, ámbar y lima escritos a mano (`rgba(52,211,154,…)`, `#ef4444`, `#16a34a`, `rgba(157,246,38,…)`…) pasan a `--ok`, `--error`, `--aviso` y `--acento` (con `color-mix` donde llevan transparencia). Se quitaron los resplandores verdes de Tu PC y de la bienvenida, el brillo dorado bajo el logo de «Acerca de» y la sombra rosa que quedaba de la Ciudad creativa en Perfil y Usuarios (tema claro).
- **Saldo:** la tarjeta de kie.ai es oro plano (`--acento-fondo`) sin degradado ni brillo; sus textos usan `--texto-sobre-acento`. Las cifras grandes van en Bodoni 500 con números de igual ancho.
- **Bodoni:** en todas las reglas con `--fuente-titulo` de estos archivos el peso pasa a `--peso-titulo` y el espaciado a -0.01em. Las cifras del mercado de Investigación (`.inv-numero__valor`) pasan a Bodoni. Los pesos 800 pasan a semi.
- **Apariencia (Ajustes):** las muestras de oscuro, claro y automático usan los colores de Gala.
- **Entregable de Investigación (`modos.css`):** el verde hondo de Corte (`#376e0b`) y la línea lima de la hoja impresa pasan al oro hondo `#8a6a35`; el pie impreso usa Jost. La paleta propia del informe (`documento.css`, `competencia.css`: rojo, ámbar, verde y el resaltador amarillo) se deja igual, porque es la hoja del documento.
- **Página para entrar** (`app/server/lib/acceso.js`, `pagina()`): grafito, marfil y oro viejo; Bodoni Moda 500 en el título, Jost en todo lo demás, esquinas rectas y una línea de oro arriba de la tarjeta. `lib/fuentes-entrar.js` sirve ahora Jost y Bodoni Moda (solo latín) y `probar-fuentes-entrar.mjs` revisa esas dos letras.

Pruebas en modo prueba: `npm run build` pasó, `node app/herramientas/probar-diseno.cjs` pasó (Todo bien) y `node app/herramientas/probar-fuentes-entrar.mjs` pasó (20 bien, 0 mal). Capturas de antes y después en `diseno/capturas/marca-gala/fase-5/` y comparaciones en la carpeta del proyecto `diseno/marca-gala/fase-5/`.

Límites: probado solo en modo prueba en la nube, no en la Mac. El entregable de Investigación con la marca del producto sigue pendiente de revisar con Kaleth la primera vez que corra de verdad.

Siguiente: fase 6, la Oficina (paleta de la escena 3D), con su propio visto bueno.

## 2026-12-04 · Marca «Gala», fase 4: Tu contenido

La fase 3b (#340) quedó aprobada y fusionada. Esta fase toca solo el CSS de Producción, Entrega, En marcha (`tablero`), la generación, Carpetas y Mis anuncios.

- **Resplandores y colores sueltos:** los rojos `rgba(255,93,93,…)` y verdes `rgba(52,211,154,…)` de Corte pasan a `color-mix` con `--error` y `--ok`, así siguen a la marca en los dos temas; los latidos de «te necesita» se conservan. Se quitaron los dos resplandores de fondo de la cabecera de Producción. En Entrega, los votos usan ok/error y la opción elegida usa el oro; ya no queda el lima de respaldo `#a3e635`.
- **Títulos en Bodoni:** en todas las reglas con `--fuente-titulo` de estos archivos (cifras de Producción, la frase de la revisión, el costo de Entrega, las cifras de En marcha, `.ge h2`), el peso pasa a `--peso-titulo` (500) y el espaciado a -0.01em. Antes llevaban pesos de 620 a 760.
- **Pesos 800** en Carpetas y En marcha pasan a semi.

Pruebas en modo prueba: `probar-diseno.cjs` pasó y `npm run build` pasó. Capturas de antes y después en `diseno/capturas/marca-gala/fase-4/` (Mis anuncios, En marcha, Producción y Entrega de un anuncio de prueba, Productos, Biblioteca y Carpetas). Límites: el Editor de video sigue oscuro a propósito y no se tocó. Siguiente: fase 5 (Ajustes, Saldo, Shopify, Aprendizajes, Usuarios, Perfil y la página de entrar).

## 2026-12-04 · Marca «Gala», fase 3b: Landings, Embudo de WhatsApp, S.E.P y Fábrica

La fase 3a (#337) quedó aprobada y fusionada. En `embudo.css` y `landings.css`, los títulos en Bodoni pasan de peso 800 a 500, el peso de Gala; con 800 la Bodoni se ve tosca. El nombre de cada opción del embudo va dentro de un `<label>`, así que pasa a Jost 17 px (regla: Bodoni nunca en etiquetas). Los colores de WhatsApp de la vista previa (#25d366 y #8696a0) se quedan, porque imitan WhatsApp.

En `.em-seccion h2` el espaciado también pasa de -.03em a -.01em, porque a la Bodoni le sobra apretarla.

**S.E.P y Fábrica** (ya en main con #336 y #338):
- Las cifras del resumen de S.E.P (`.sep-kpi__valor`) pasan a Bodoni, de 20 a 26 px según el ancho (`clamp`), y parten línea en vez de cortarse. qa midió que con `nowrap` y puntos suspensivos «US$ 15.760,50» se cortaba a 700 px y a 390 px. Ahora nada se corta en 1440, 1024, 900, 700 ni 390 px. En el teléfono vuelven a Jost de 17 px. El «/ meta» chico (`.sep-kpi__de`) queda en Jost.
- Los pesos 800 de S.E.P y Fábrica pasan a semi.

**Investigación** queda para la siguiente fase: su CSS lo toca la rama abierta `ag/investigacion/reddit-fijo` (#335), que espera a Kaleth.

Pruebas en modo prueba: `probar-diseno.cjs` pasó y `npm run build` pasó. Capturas en `diseno/capturas/marca-gala/fase-3b/` (landings, embudo, S.E.P y Fábrica). En Landings y Embudo, el modo prueba muestra solo los estados vacíos, así que los títulos de las carpetas abiertas no aparecen.

## 2026-12-04 · Marca «Gala», fase 3a: Anuncio de video e Imágenes

La fase 2 (#334) quedó aprobada y fusionada. Esta fase toca solo CSS de Nuevo anuncio, la galería de estilos, Anuncios de imagen, el lote de imágenes y el editor de imágenes.

- **Nuevo anuncio:** el número del paso activo y la barra de avance van en oro plano, sin degradado ni resplandor. Se quitaron los brillos de color en la ficha del producto y en «Producir». Los bordes de los campos (dedujo, falta, respondido) usan las fichas de aviso, error y éxito. Las fotos del producto van sobre marfil (#fffdf8) en vez de gris.
- **Galería de estilos:** el nombre de cada estilo sigue en Jost (semi, 17 px). Se probó en Bodoni, pero la tarjeta entera es un `<button>`, y la regla de Kaleth no permite Bodoni en botones (lo detectó qa). `probar-diseno.cjs` ahora revisa también `#/estilos` (9 pantallas).
- **Anuncios de imagen y lote:** fuera el lima (#A3FF12) y los verdes, ámbar y rojos sueltos. El agente de variaciones y las marcas del supervisor usan el oro; las notas alta, media y baja y la comparación usan ok, aviso y error. El nivel B va en azul tinta y el C en gris (texto-2).
- **Editor de imágenes:** la capa elegida y sus asas pasan del cian al oro. La zona punteada amarilla sobre la imagen no cambia.

Pruebas en modo prueba: `node app/herramientas/probar-diseno.cjs` pasó y `npm run build` pasó. Capturas de antes y después en `diseno/capturas/marca-gala/fase-3a/`. Límites: las portadas de Agregar, Clonar un video y Más ganchos tienen el verde lima pintado en la imagen; rehacerlas cobra, así que hay que preguntarle antes a Kaleth con el costo. Siguiente: fase 3b (landings, embudo, Investigación y S.E.P).

## 2026-12-04 · Marca «Gala», fase 2: menú e Inicio

La fase 1 (#332) quedó aprobada por Kaleth y fusionada. Esta fase cambia solo el menú lateral y la pantalla Inicio (`app/src/marco/marco.css` e `app/src/pantallas/inicio/inicio.css`, con bloques «Gala, fase 2» al final de cada archivo).

- **Menú:** fondo liso, sin el resplandor ni la sombra del logo. «KADS STUDIO» va en Jost, en mayúsculas espaciadas, con «Studio» en oro. La página activa lleva un subrayado de oro de 1 px (con el menú plegado, una raya de oro bajo el icono) en lugar de la barra luminosa con degradado. «Crear anuncio» es el botón de oro, recto y sin halo. El contador no lleva fondo.
- **Inicio:** las cifras grandes (resumen del mes 38 px, total del gráfico 30 px, saldo 24 px) pasan a Bodoni Moda con cifras tabulares; en el teléfono, 26 px. La barra de inversión por producto pasa del naranja de aviso al oro: es un dato, no una alerta.
- **Arreglo de la fase 1:** en `tokens.css` un comentario sin cerrar se tragaba `--tinte-rgb` y `--acento-fondo` del tema oscuro. Sin ellos se perdían los velos al pasar el mouse y los rellenos de oro (por ejemplo, las barras del gráfico de Inicio no se veían). `probar-diseno.cjs` suma una prueba que confirma que cada ficha de `tokens.css` tiene valor en oscuro y en claro.

Pruebas en modo prueba: `node app/herramientas/probar-diseno.cjs` pasó (y la prueba nueva de fichas falla con el `tokens.css` anterior); `npm run build` pasó. Capturas de antes y después en `diseno/capturas/marca-gala/fase-2/` (Inicio, Nuevo y Mis anuncios, en los dos temas). Límites: probado solo en Chrome sin pantalla, no en la Mac real. Siguiente: fase 3a (video e imágenes).

## 2026-12-04 · Marca «Gala» (reemplaza a «Corte»), fase 1: base de diseño

Kaleth rechazó la ronda v2 (Corte Pro, Estreno, Mercado) y eligió **D · Gala** de la ronda v3 (páginas en `/mnt/project-files/diseno/marca-v2|v3/` del proyecto; v3: https://claude.ai/artifact/G9B9HsEkbSvrrqpzXQKFmS). Sus reglas: Bodoni Moda solo en títulos y cifras grandes (nunca en texto chico, botones ni tablas), Jost para todo lo demás; el oro viejo es la marca y la acción principal; avisos, errores y éxitos con colores propios; buen contraste en los dos temas.

Rama `ag/diseno/marca-gala-fase-1`. Terminado:
- `tokens.css`: mismos nombres, valores de Gala en oscuro (grafito #121214, marfil #f3eee3, oro #c9a66b) y claro (marfil #fffdf8, grafito #16161a, oro hondo #8a6a35 con letra marfil). Botón principal en oro (`--acento-boton`). `--cian` pasa a azul tinta (#93a6cc / #2b3a55). Éxito/aviso/error propios (#74c69d/#f28c4b/#f2716a y #2f7a4f/#b5530e/#b3261e). Esquinas: `--r-2` = 0 y `--r-4` = 2 px, más los nombres por función `--r-control`, `--r-tarjeta`, `--r-pastilla`. Curva «pasar página» y escalón de 60 ms. Contraste AA comprobado en todos los textos y sobre el oro.
- Fuentes: `@fontsource-variable/bodoni-moda` (opsz) y `@fontsource-variable/jost` (OFL 1.1). Geist queda solo para la hoja de impresión de Investigación; Inter y Bricolage, solo como fuentes elegibles del editor de imágenes.
- `base.css`: fondo quieto con un foco cálido mínimo, h4/h5 en Jost, títulos con tamaño óptico. `Boton.css`: primario en oro sin barrido; marca con brillo lento.
- Regla de letras: 28 reglas CSS que ponían Bodoni en textos de menos de 20 px pasaron a Jost (marco, editor, generación, investigación, usuarios, nuevo, galería de estilos, ajustes, estilos, embudo, landings, perfil, Tarjeta), más 9 títulos chicos que la heredaban (Inicio, Investigación, Mis anuncios, Ajustes, S.E.P, Aprendizajes, EstadoVacio compacto). Solo se cambió la familia de letra.
- Logo: K de portada en trazos, marfil sobre grafito con marco y filete de oro (`kads-icono.svg` y PNG 32/180/512, `?v=gala-1`), `theme-color` #121214.
- Catálogo `#/componentes` y `DISENO.md` reescritos para Gala.
- `probar-diseno.cjs`: Jost + Bodoni, esquinas ≤ 2 px, hover del primario y la regla nueva (Bodoni solo a 20 px o más, nunca en botones, tablas ni menú; 8 pantallas).

Pruebas (modo prueba, sin gasto): `npm run build` OK; `probar-diseno.cjs` → «Todo bien» (incluye abrir 23 rutas × 2 temas); auditoría de Bodoni en 25 rutas → nada fuera de regla. Capturas antes/después en `diseno/capturas/marca-gala/`.

Límites: el menú, Inicio y cada pantalla conservan su estructura de Corte (eso es de las fases 2 a 6). Las cifras grandes de Inicio aún van en Jost (fase 2). Las portadas de estilos siguen en lima (rehacerlas cobra: se pregunta con costo). La escena 3D de la Oficina no cambió. No se probó en la Mac.

Siguiente: visto bueno de Kaleth con capturas → fase 2 (menú e Inicio).

## Rediseño 2026-12 (AG-diseno): estado y fases

Identidad de marca, sistema de diseño (`app/src/estilos/`, `app/src/componentes/`, `app/src/marco/`, fuentes, logo, `DISENO.md`) y presentación de todas las pantallas. La lógica y `app/server/` son de cada sección.

### Estado actual de la app (antes del rediseño)

- Tema predeterminado «juego» (Ciudad creativa: rosa/violeta, portada ilustrada) y su versión clara; tema «oscuro» clásico con lima `#9DF626`. Títulos en Bricolage Grotesque y texto en Inter (genérica). Unos 443 colores escritos a mano en las pantallas. No existe `DISENO.md`.

### Rediseño por fases

| Fase | Qué | Estado |
|---|---|---|
| 1 | Auditoría y 3 direcciones de marca | Hecha (2026-12-01, E2, PR #271). El usuario eligió A (E4) |
| 2 | Sistema de diseño (tokens, fuentes, componentes, `#/componentes`, `DISENO.md`) y retiro del tema «juego» | Hecha (2026-12-02, E4, rama `ag/diseno/fase-2-sistema`) |
| 3 | Marco: menú, barra superior, transiciones, avisos | Hecha (2026-12-02, rama `ag/diseno/fase-3-marco`; menú aprobado por el usuario) |
| 4 | Pantallas por grupos: Crear → Tu contenido → Seguimiento y Ajustes → Oficina | Grupo «Crear», Ajustes y la página de entrar: hechos (2026-12-02, PR #292). «Tu contenido»: hecho (PR #299). «Resultados» (S.E.P y Oficina): en revisión (rama `ag/diseno/fase-4-resultados`) |
| 5 | Pulido | Pendiente |

### Fase 1 (2026-12-01, E2)

- `diseno/capturas/antes/`: 18 pantallas en oscuro (tema juego) y claro, más 3 del oscuro clásico, JPG a 1440 px.
- `diseno/propuestas/auditoria.md`: problemas por pantalla con prioridad. Los altos: nombres del menú que no coinciden con las pantallas («Progreso» abre «Mis anuncios», «Nuevo anuncio» abre «Anuncios de video»), el botón flotante de Valentina tapa contenido, «Crear anuncios de imagen» sin dónde elegir el producto, «Borrar carpeta» con el mismo peso que «Abrir», Anuncios sin miniaturas, S.E.P con 8 controles antes del primer dato.
- `diseno/propuestas/A|B|C/`: logo e isotipo SVG (texto en trazos), `tokens.css` oscuro/claro, `README.md`, `maqueta.html` autocontenida (Inicio, Nuevo anuncio, Anuncios de imagen; fuentes incrustadas) y `capturas/` PNG.
  - A «Corte»: negro, blanco y lima; Bricolage Grotesque + Geist.
  - B «Taller»: crema, tinta y coral; Fraunces + Instrument Sans.
  - C «Señal»: azul noche, cobalto y naranja; Unbounded + Onest.
  - Las 6 fuentes: SIL OFL 1.1, verificada en el `LICENSE` de cada paquete `@fontsource-variable`.
- `diseno/propuestas/comparacion.md`: tabla y recomendación (A con la «señal en vivo» de C).
- Herramientas en `diseno/herramientas/` (fuera de `app/`): `capturar-pantallas.cjs` (capturas de la app en modo prueba), `armar-logos.mjs`, `direcciones.mjs` + `armar-maquetas.mjs` (generan logos, maquetas, tokens y fichas desde una sola configuración; necesitan `FUENTES_DIR` con los paquetes de fuentes y `opentype.js`), `probar-maquetas.cjs` (prueba y capturas).
- Pruebas: `node diseno/herramientas/probar-maquetas.cjs` → 27/27 (sin errores de consola, 2 fuentes cargadas, pantallas, tema y navegación, las 3 animaciones de cada dirección se mueven, nada se sale de su columna, todo lo que se toca mide 44 px o más, con «reducir movimiento» todo visible; `SIN_CAPTURAS=1` prueba sin reescribir las PNG). Contraste AA verificado para todos los colores de texto sobre fondo, tarjetas y botón. `capturar-pantallas.cjs` → 36/36 pantallas abren sin errores.
- Revisión `qa`: primero «no listo» (subrayado de B en 600 ms, cifras de C que cambiaban el texto en 700 ms y objetivos de menos de 44 px); corregido: subrayado en 400 ms, C pasó a «Cifras que ruedan» (dígitos con transform y opacity, 300 ms) y todos los objetivos a 44 px. Excepción escrita en las fichas: los indicadores de trabajo en curso se repiten en bucle.
- No se tocó `app/`.

### 2026-12-02 · E4 · Fase 2: sistema de diseño y retiro del tema «juego»

Terminado:
- `app/src/estilos/tokens.css` reescrito con la marca A «Corte»: mismos nombres de variables (las pantallas no cambian) con los colores de A en oscuro (predeterminado) y claro, radios 0/2/4 (`--r-0`, `--r-2`, `--r-4`; los viejos `--r-xs…--r-2xl` y `--r-pill` apuntan a ellos; `--r-circulo` solo para avatares y puntos), espacios con `--e-0`, sombras planas, duraciones 150/260/400, `--escalon` 40 ms, `--tactil` 44 px y `--vivo`. Contraste AA verificado (texto-1..3, acento, cian, estados sobre fondo, superficie 1–3).
- Fuentes: `@fontsource-variable/geist` instalada; Geist en la interfaz y Bricolage en los títulos. Inter queda instalada solo como fuente elegible del editor de imágenes.
- Componentes: `Boton` (lima plano, 44 px, chico 36 con zona de toque de 44, barrido lima en primario y marca), `PuntoEstado` con el «en vivo» de C (ondas), y radios/colores sueltos pasados a tokens en Avisos, Esqueleto, EstadoVacio, Pestanas, Pagina, CostoAnuncio, MiniaturaVideo e Interruptor. `base.css`: la entrada escalonada usa `translate` (no pisa el hover) y `--escalon`; selección en lima.
- 272 esquinas escritas a mano en pantallas y marco pasadas a la escala con `diseno/herramientas/aplanar-radios.py` (respeta CRLF; fuera la Oficina). Menú de la cuenta sin sombra corrida ni rosa.
- Logo: `app/public/kads-icono.svg` y sus PNG 32/180/512 con el isotipo de A; `?v=corte-1` en `Logo.jsx` e `index.html`.
- Catálogo `#/componentes`: marca, colores, tipografía, esquinas, espacios y sombras, movimiento (las 3 animaciones en vivo). `DISENO.md` en la raíz.
- Tema «juego» retirado: borrados `tema-juego.css`, `PortadaJuego.jsx`, `public/arte/ciudad-creativa.jpg`; `datos/tema.js` y el script de `index.html` solo aceptan oscuro/claro/auto (lo guardado como «juego» u otro valor pasa a oscuro y se borra `kads:tema-juego`); Ajustes → Apariencia con Oscuro, Claro y Automático; botón de tema claro ↔ oscuro; Inicio usa su cabecera normal en los dos temas.
- `app/herramientas/probar-diseno.cjs` reemplaza a `probar-diseno-juego.cjs`.

Pruebas (modo prueba, sin gasto): `npm run build` OK; `abrir-pantallas.cjs` 21/21; `probar-diseno.cjs` todo bien (23 rutas × 2 temas, migración «juego» → oscuro, Apariencia, automático, botón de tema, fuentes, esquinas ≤ 4 px en 86 piezas, 44 px, barrido y ondas, reducir movimiento); capturas antes/después en `diseno/capturas/fase-2/`.

Límites y pendientes:
- Revisión del PR (commit 7cc2b3f): burbujas del usuario en los chats de Imágenes e Investigación, el aviso de la Oficina y el hover del menú de cuenta pasan a lima de fondo con texto negro (estaban por debajo de AA). `probar-oficina.mjs` ya no lee `tema-juego.css`: comprueba que no exista (12/14; las 2 fallas de salas «Próximamente» ya estaban en `main`). La ficha de la Oficina apunta a `probar-diseno.cjs`.
- La escena 3D de la Oficina conserva su modo «neón» en el código, pero ya no se alcanza (sin tema «juego» queda en día/noche). No se tocó.
- Quedan ~440 colores escritos a mano en pantallas y los `50 %` que no son avatares: fase 4. El marco (menú, barra) se rehace en la fase 3; el botón «Nuevo anuncio» del menú sigue con el degradado.
- No se probó en la Mac real del usuario.

### 2026-12-02 · Fase 4, grupo «Resultados» (Meta Ads S.E.P y Oficina)

Rama `ag/diseno/fase-4-resultados`. Solo presentación; ninguna pantalla cambió su lógica.

- **S.E.P** (es de la cuenta B: solo colores y fuentes, sin tocar textos ni cómo funciona). En `sep/sep.css`, los colores propios pasan a las fichas de la marca y cambian solos con el tema:
  - Ingresos en `--vivo` (lima) y gasto en `--cian` (antes verde oliva y azul).
  - Los estados bien, aviso y mal pasan a `--ok`, `--aviso` y `--error`. Ya no hay colores propios para el tema claro.
  - Las insignias ponen el texto en `--fondo-1`, que se lee en los dos temas.
  - Tu mensaje del copiloto pasa de azul a lima con texto negro.
  - Las barras de avance quedan rectas.
- **Oficina**:
  - En `oficina.css`, se quitan los restos de la «Ciudad creativa»: la sombra corrida y los bordes lila del tema claro, el `#14051f` y el dorado del aviso «devuelve».
  - 50 esquinas de 6 a 18 px (y las píldoras de 999 px) pasan a `--r-2`, `--r-4` y `--r-pill`.
  - Los rótulos en letra de máquina (`--fuente-mono`) pasan a Geist en negrita.
  - Las tarjetas de «Nombres y personajes» quedan neutras; el color de cada agente sigue en su avatar.
  - El texto de bienvenida queda en una frase.
  - En `paleta3d.js` (escena 3D, tema claro), el cielo, la fachada, la losa y la tapicería pasan del lila y rosa a blanco hueso y grafito. El tema oscuro no cambia.

Revisión `qa`: «listo». Pruebas: build OK; abrir-pantallas OK; probar-diseno «Todo bien»; probar-oficina 22/22; probar-sep 31/0; probar-sep-ventanas 33/0; sin avisos de React en modo desarrollo. Contraste de insignias de 5,1:1 o más en los dos temas.

**Ajustes pedidos por el usuario al revisar el PR #304 (2026-12-02):**
- S.E.P en claro: ingresos en el verde de la marca (`--vivo`) y gasto en gris oscuro (`--texto-2`) con línea punteada (`stroke-dasharray: 5 4`), también en la muestra de la leyenda. Se distinguen sin depender del color. Solo `sep.css`; `index.jsx` (cuenta B) sin tocar. En oscuro, el gasto sigue en cian, también punteado.
- Colores de agentes y departamentos: cada uno conserva su tono, en versión apagada que combina con Corte (sin rosa ni lila brillantes). La tabla `APAGADO` de `server/lib/oficina.js` pasa los 13 colores vivos a su versión apagada, también los que alguien ya había guardado en Diseñar (`sinLima`). Se cambiaron los literales de `oficina.js`, `oficina-produccion.js`, la paleta de `Disenar.jsx`, el dorado de `paleta3d.js` y el respaldo de `AvisoCoordinadora.jsx`. Ejemplos: Arte/Anuncios de imagen `#f472b6` → `#a5707e` (rosa viejo), Edición/Análisis `#c084fc` → `#8a80a8` (lila gris), Video `#60a5fa` → `#6487ad`, coordinación `#ffc774` → `#b08a45`. Contraste: 4,9 a 7,6:1 sobre el fondo oscuro y 2,5 a 3,9:1 sobre el claro. Por eso, en claro, el rol de «Nombres y personajes» mezcla su color con `--texto-1` para leerse.
- Capturas nuevas `*-oficina-bienvenida.jpg` (antes y después, oscuro y claro). Se cierran el aviso de actualización y la bienvenida de la app («Conecta tu IA») y queda abierta la de la Oficina.

Límites: los objetos decorativos de la escena 3D (flores y juguetes de colores) no se tocaron. Al abrir Diseñar, un color vivo guardado se ve ya apagado y se guarda así.

Capturas de antes y después en `diseno/capturas/fase-4-resultados/`, en oscuro y claro. Las de `*-oficina-escena` muestran la oficina con la bienvenida cerrada. Las de antes salen de un worktree de main en otro puerto.

### 2026-12-02 · Fase 4, grupo «Tu contenido» (Mis anuncios, Productos, Biblioteca)

Rama `ag/diseno/fase-4-contenido`. Solo presentación: textos, variantes de botón y colores. Se conservan el selector «Carpeta» (#294) y el texto de «En marcha» (#293).

Terminado:
- **Mis anuncios** (`pantallas/anuncios/`): el título dice «Mis anuncios», igual que el menú (antes «Tus anuncios»), y la línea de abajo se acortó («N en esta app · N en tu GitHub»). El estado vacío dice qué hacer y tiene su botón.
- **En marcha** (`tablero/Portada.jsx`): se quitó el saludo con la fecha encima del título, que ya está en Inicio. El texto del #293 sigue igual. Los colores del equipo trabajando (`tablero.css`, `.tb-eq__*`) usan ahora las fichas `--error`, `--aviso`, `--vivo` (corrigiendo) y `--cian` (revisando).
- **Productos**: el encabezado explica dónde nacen los productos («Se crean en el primer paso de cada anuncio»). El estado vacío tiene el botón «Crear un anuncio», que lleva a `#/nuevo`; antes no tenía ninguna acción.
- **Biblioteca**:
  - La descripción quedó en una frase.
  - Los estados vacíos de Avatares, Música, Imágenes y Clips dicen qué hacer, y Música suma su botón «Subir música».
  - «Nuevo avatar» y «Subir música» de arriba pasan a secundarios mientras la lista está vacía, para que solo quede en lima el botón del centro.
  - Una esquina de «Lo que me funciona» pasa a `--r-4`.
- **Carpetas**: sin sobretítulos y con textos de una línea. Los lima y el `#111` sueltos pasan a `--acento` y `--texto-sobre-acento`.

Revisión `qa`: «no listo» por un caso de dos botones lima en Música con un filtro de estilo sin pistas (el botón de arriba miraba la lista sin filtrar); corregido. Pruebas: `npm run build` OK; `abrir-pantallas.cjs` 23/23; `probar-diseno.cjs` «Todo bien»; sin avisos de React en modo desarrollo.

Capturas antes/después en `diseno/capturas/fase-4-contenido/`, en oscuro y claro, con 4 anuncios en producción.

Pendientes para otros agentes:
- ~~**imagenes**: el enlace «Agregar un producto» del formulario de imágenes debe ir a `#/nuevo`~~: hecho en el #302.
- **Crear productos sin pasar por un anuncio**: el usuario lo dejó para después (2026-12-02); no hay pendiente.

### 2026-12-02 · Fase 4, grupo «Crear» (más Ajustes y la página de entrar)

Rama `ag/diseno/fase-4-crear`. Solo presentación: textos, orden, variantes de botón y colores; ninguna pantalla cambió su lógica ni sus llamadas.

Terminado:
- **Encabezados más cortos** en Inicio, Nuevo anuncio/Estilos, Anuncios de imagen (lotes y «Crear»), Chat de imágenes, Investigación, Landings, Embudo de WhatsApp y el portal de carpetas (`pantallas/generacion/`, compartido por imágenes, videos, embudo, landings, sketch y cambiar): sin sobretítulos repetidos y una descripción de una frase.
- **Una acción principal por pantalla**: en Inicio solo «Nuevo anuncio» es lima (Investigar y Anuncios de imagen pasan a fantasma; «Activar» del aviso de cuentas, secundario). En Chat de imágenes «Nuevo chat» es lima solo cuando ya hay chats (si no, manda el campo). En el portal de carpetas, «Borrar carpeta» pasa a fantasma y el borrar de cada tarjeta es un ícono discreto arriba a la derecha que se pone rojo al pasar.
- **Estados vacíos que dicen qué hacer**: carpetas («Aún no tienes carpetas · Crea uno nuevo y aparecerá aquí…»; el «Crear» de arriba pasa a secundario para que la acción del centro sea la única lima), Inicio sin anuncios («Toca «Nuevo anuncio»…»), Chat sin chats, y el formulario de imágenes sin productos (antes «Primero crea tu producto en Nuevo anuncio (paso 1)»; ahora «Aún no tienes productos…» con el botón «Agregar un producto» a `#/productos`). La barra de búsqueda de carpetas no sale si no hay carpetas.
- **Colores a fichas de la marca**: los hex y dorados/rosados sueltos de landings, embudo (salvo el simulador de WhatsApp, a propósito), investigación, nuevo anuncio, chat, carpetas y ajustes pasan a `--ok`, `--aviso`, `--error`, `--acento`, `--cian`, `--texto-sobre-acento`. Las esquinas del formulario de imágenes (`.enc-*` de `oficina/oficina.css`, que lo comparte) pasan a `--r-2`/`--r-4`.
- **Ajustes**: el índice va en tres grupos («Para crear», «Tu app», «Integraciones»; los títulos se ocultan en ventana angosta); el encabezado queda con el título y sus pastillas (sin sobretítulo, sin descripción y sin «Ver la bienvenida», que sigue en «Acerca de»). Apariencia perdió el rosa del modo claro.
- **Página de entrar** (`app/server/lib/acceso.js`, `pagina()`): de rosa «Ciudad creativa» a Corte (negro/blanco/lima, oscuro o claro según el computador, esquinas 2-4 px, foco lima, «Kads **Studio**») y textos de una línea. Las funciones y formularios no cambiaron.

Capturas antes/después en `diseno/capturas/fase-4/` (oscuro y claro, 1440 px; «antes» desde un worktree de main en otro puerto, porque el servidor rearma `app/dist` solo; la página de entrar se dibujó con un script porque con el ingreso apagado `/entrar` redirige).

Revisión `qa`: primero «no listo» por un aviso de `key` de React en el índice de Ajustes (solo en modo desarrollo); corregido, junto con el texto del estado vacío de carpetas y su segundo botón lima.

Pruebas (modo prueba, sin gasto): `npm run build` OK; `abrir-pantallas.cjs` 21/21 y 6/6 extra; `probar-diseno.cjs` «Todo bien»; `probar-acceso.mjs` 57/0; `probar-oficina.mjs` 22/22; Ajustes navega sus 10 secciones a 1280 y 800 px; borrar carpeta abre el modal sin abrir la carpeta.

Lo «en producción» (lista del menú lateral y píldora «N en producción» de la barra) no cambió: en las capturas de «después» no salía porque los anuncios de prueba llevaban más de 15 min sin cambios (`MINUTOS_ACTIVO`, `rutas/tablero.js`) y pasan a «a medio camino». Con 4 anuncios en producción salen los dos: `diseno/capturas/fase-4/despues-en-produccion/`.

Límites y pendientes (para otros agentes):
- **investigacion (cuenta B)**: en sus pantallas solo se tocaron textos del encabezado y dos colores; el resto queda para cuando la cuenta B libere la sección. En claro, el número de `.inv-alertas__n` (texto negro sobre `--aviso`) da ~3,4:1, igual que antes; `.inv-veredicto--aviso` aún tiene un tinte dorado fijo.
- **imagenes**: el formulario de imágenes vive en `oficina/oficina.css` (`.enc-*`); conviene moverlo a su propia hoja. El flujo «producto primero» (crear el producto sin salir del formulario) es suyo.
- **plataforma**: `lib/acceso.js` es suyo; el cambio es solo de estilo y textos. La página de entrar no carga las fuentes de la app (usa Geist/Bricolage si están instaladas y si no la del sistema).
- **ventas**: los colores del simulador de WhatsApp del embudo quedaron como están (imitan WhatsApp).
- Siguen: grupo «Tu contenido» (Mis anuncios, Productos, Biblioteca), «Resultados» (S.E.P, Oficina) y el resto de Ajustes (Saldo, Shopify, Aprendizajes).

### 2026-12-02 · Fase 3: el marco (menú, barra, pestañas de sección, Valentina)

Terminado:
- **Menú** (`marco/MenuLateral.jsx`): las 11 entradas aprobadas en 4 grupos (sin título · Crear · Tu contenido · Resultados) y el botón lima «Crear anuncio» arriba (lleva a `#/nuevo`, igual que «Anuncio de video»). `ILUMINA` decide qué entrada se enciende para las pantallas que salieron del menú (Estilos y Sketch → Anuncio de video; Chat de imágenes e Inspiración → Anuncios de imagen; Progreso, Editor, Cambiar producto y Carpetas → Mis anuncios; Ajustes, Saldo, Shopify, Aprendizajes, Usuarios y Perfil → ninguna). Se quitó el bloque «Tu cuenta» del menú (vive en la barra). Siguen «Te necesita», «En producción», «a medio camino» (ahora lleva a En marcha) y el pie de conexiones.
- **Pestañas de sección** (`marco/PestanasSeccion.jsx`, con el componente `Pestanas`): Anuncio de video (Nuevo anuncio · Estilos · Sketch de comedia), Anuncios de imagen (Tus lotes · Chat de imágenes), Mis anuncios (Todos · En marcha · Editor · Carpetas) y Ajustes (Ajustes · Saldo y costos · Shopify · Aprendizajes). Salen solo en las pantallas de primer nivel de cada sección, respetan los permisos de la cuenta y solo cambian de ruta. Las entradas Anuncio de video, Anuncios de imagen y Mis anuncios se ven si la cuenta abre alguna de sus pestañas y llevan a la primera que puede abrir (un empleado con solo «Editor» entra por Mis anuncios → Editor). Quien no abre Ajustes ve Shopify y Aprendizajes en el menú de su cuenta.
- **Rutas** (`App.jsx`, `datos/rutas.js`): `#/tablero` redirige a Mis anuncios, a su pestaña En marcha `#/anuncios/en-marcha` (la misma pantalla de antes; con su `?consulta`, sin dejar historial: propiedad `redirigir` de RUTAS). En marcha se abre con el permiso `anuncios` o el viejo `tablero` (propiedad `secciones` de RUTAS). `enlace.tablero()` ahora da `/anuncios`; Inicio («Ver progreso», cifras) usa `enlace.enMarcha()`. Las 29 rutas viejas probadas abren algo (ninguna «No encuentro esta pantalla»).
- **Barra** (`marco/BarraArriba.jsx`): un solo foco, la píldora «en vivo» (`.barra__vivo`, punto lima que late con `PuntoEstado tono="vivo"`, nuevo tono en `Insignia.css`) con «N en producción» y, si algo te necesita, su parte en rojo en la misma píldora; lleva a En marcha. Lo demás en silencio (`.barra__silencio`): salud de plataformas solo con el punto mientras todo anda (el texto vuelve si algo falla), Valentina, tema, Actualizar (su punto ya no late) y la cuenta (inicial y «Activar cuentas» en gris).
- **Menú de la cuenta** (`marco/MenuCuenta.jsx`): suma Ajustes y Saldo y costos (este con su permiso).
- **Valentina** (`marco/AvisoCoordinadora.jsx` + `aviso-coordinadora.css`): dejó de flotar abajo a la derecha; es un botón con su cara en la barra (36 px con zona de 44), con el número en rojo y sin latido; su aviso y su chat bajan desde ahí con fondo sólido, por `createPortal` al body (fijos, z `--z-aviso`), así el menú lateral no los tapa en ventanas angostas. Ahora también está en Chat de imágenes (ya no tapa el campo); en la Oficina no sale. La lógica (Dale, leído, tarjeta) no cambió.
- **Transiciones**: la entrada de cada pantalla usa `translate` (no `transform`), la píldora en vivo entra con 260 ms y el aviso/chat de Valentina con 260 ms; con «reducir movimiento» todas valen 1 ms (comprobado: `.pagina` 0,001 s).

Revisión `qa`: primero «no listo» (una cuenta con solo «Progreso» quedaba sin acceso; empleados sin la sección madre perdían Editor, Shopify, Chat de imágenes, Carpetas o Aprendizajes; en ventanas angostas el menú tapaba el chat de Valentina). Corregido como se describe arriba y probado con cuentas simuladas (`/api/acceso/yo`) y a 390–1024 px.

Pruebas (modo prueba, sin gasto): `npm run build` OK; recorrido de 29 rutas viejas y nuevas (destino, entrada iluminada y pestaña); Valentina abre su chat desde la barra; menú de la cuenta con Ajustes y Saldo; capturas antes/después en `diseno/capturas/fase-3/` (antes = fase 2 con Progreso en `#/tablero`; después con `#/anuncios/en-marcha`), oscuro y claro.

Límites y pendientes (para otros agentes, no se tocó su lógica):
- **datos-guardado / motor-produccion**: «Carpetas como filtro» de Mis anuncios. Por ahora es una pestaña que abre la pantalla Carpetas; falta el filtro por carpeta dentro de Anuncios.
- **motor-produccion**: la pantalla En marcha (Tablero) todavía se titula «Mis anuncios» por dentro; conviene «En marcha». El Editor por anuncio ya es un botón en la entrega; `#/editor` (editor general y Cambiar producto) queda como pestaña de Mis anuncios.
- **video-creativo**: «Estilos como paso de Anuncio de video» hoy es una pestaña; si se quiere como paso dentro de Nuevo anuncio, es suyo.
- **plataforma**: el punto rojo «Falta configurar algo» que tenía Ajustes en el menú ya no se ve ahí (las faltas siguen en el pie de conexiones del menú). `permisos.js` aún tiene la sección `tablero`; la página de entrar (`lib/acceso.js`) sigue rosa.
- **oficina**: «Dale» de la tarjeta de Valentina debería mandar `aprobar:{id,huella}`.
- Menú plegado y ventana angosta: revisados en capturas de 1440; no se probó en la Mac real del usuario.

### Decisiones del usuario sobre diseño (2026-12-02, encargo E4)

- Marca: **A · Corte** (Bricolage Grotesque + Geist; negro, blanco y lima `#9DF626`), con el punto «en vivo» de C (ondas que se abren).
- La Ciudad creativa (tema «juego», portada rosa ilustrada) **se retira por completo**. Quedan dos temas, oscuro y claro de la marca A; el oscuro es el predeterminado.
- **Menos redondez:** esquinas casi rectas, radios de 0 a 4 px en tarjetas, botones, campos, chips y modales; solo los avatares y los puntos de estado siguen redondos.
- El menú nuevo de las maquetas **no está aprobado todavía**: va en la fase 3.
- (Más tarde, el mismo día) **Menú aprobado para la fase 3**: 11 entradas + «Crear anuncio». Inicio / Crear: Anuncio de video, Anuncios de imagen, Investigación, Landings, Embudo de WhatsApp / Tu contenido: Mis anuncios, Productos, Biblioteca / Resultados: Meta Ads (S.E.P), Oficina. Lo que sale queda accesible (Chat de imágenes pestaña de imagen; Estilos paso de video; Progreso → Mis anuncios; Editor botón en cada anuncio; Carpetas filtro; Shopify y Aprendizajes en Ajustes; Saldo en el menú de la cuenta). Barra con un solo foco, Valentina sin tapar contenido, transiciones que se apagan con «reducir movimiento» y todas las rutas `#/` viejas siguen abriendo algo.

### 2026-12-02 · E4 (PR #271 al día)

- Dirección A con esquinas de 0/2/4 px: tarjetas 4, botones, campos, chips y pasos 2; el isotipo pasa de radio 16 a 4 (sobre 64). Maqueta y capturas de A actualizadas; se agregó el punto «en vivo» con ondas de C a la maqueta A.
- `contexto/diseno.md` unido con la versión del PR #270 (cabecera e historial de ese PR + esta sección).

---

## Versiones del 2026-11-17q al 2026-11-30b (repartidas de «Estado para retomar»)

Cada línea de abajo es un trozo de una de las tres líneas largas de «Estado para retomar» de `CONTEXTO-PROYECTO.md`, cortada en cada «Antes: `versión`», sin cambiarle nada. Lo más nuevo arriba.

Antes: `2026-11-25c`: LA FLECHA DEL MENÚ (pedido: «arregla la flecha para sacar el panel de secciones»). `marco.css`: `.menu > * { flex-shrink: 0 }` (con el menú lleno, la cabecera plegada se encogía y el «+» tapaba `.menu__plegar`); en `max-width: 1000px` el menú abierto va `position: fixed` encima de la pantalla. `App.jsx`: en ventana angosta `plegado = !abiertoAngosta` (la flecha lo abre; se cierra al cambiar de pantalla); antes se forzaba plegado y la flecha no hacía nada. Probado con Chromium a 1300 y 900 px. 
Antes: `2026-11-23b`: rediseño Ciudad creativa; ver sección siguiente.
- **Versión anterior:** `2026-11-23a` (archivo `VERSION`): TEMA «JUEGO» Y OFICINA COMPACTA CON VIDRIOS (pedido: «adapta el diseño a GTA VI sin poner GTA VI, que parezca un juego; cambia la oficina, que no se vea con tanto espacio pero que se entienda, vidrios y demás»). Estilo PROPIO inspirado en ese ambiente (noche de ciudad costera, neón de atardecer), sin nombres, logos, letras ni arte de ningún juego. (1) Tema `juego` (`[data-tema='juego']` en `tokens.css`: fondos violeta noche, acento rosa #ff4fa3 con texto oscuro encima, botón con degradado de atardecer naranja→rosa→violeta, turquesa #29f0dc para lo que se mueve, estados propios) y `estilos/tema-juego.css` (importado en main.jsx): cielo de atardecer con horizonte de palmeras y edificios en silueta y la rejilla de neón del piso detrás del contenido, títulos tipo HUD (mayúsculas, cursiva, degradado), tarjetas y barra de vidrio, botón principal con esquinas cortadas, menú tipo pausa, y la oficina en rosa (sus clases `of-*`/`o3-*` con lima de marca). `datos/tema.js`: temas juego | claro | oscuro | auto; por defecto `juego`; quien tenía `oscuro` pasa UNA vez a `juego` (`kads:tema-juego`), igual en el script de `index.html`. Ajustes › Apariencia: opción «Juego» (con su muestra); el botón de arriba alterna claro ↔ juego. (2) Oficina 3D: `LUGAR` más compacto (departamentos en x ±11,6 y z 0/±9,4, 12,4×8; coordinación y sala en el centro de 8,6×6,6; la fila nueva en z 18,6), `ANCHO` 37,6, `zMin/zMax` ±14,2 (23 con la fila nueva), cámara más cerca, estanterías y plantas del centro reubicadas; cada departamento cerrado con VIDRIO de piso a techo (afuera, hacia el centro con filo de luz, y hacia el pasillo con puerta al medio). Modo `neon` (tema Juego; index.jsx le pone `key` para rearmar): `usarPaleta` pasa los neones (`MARCA.lima`, `LIMA`) a rosa y «pasa al siguiente» a turquesa (también la leyenda), cielo y ciudad violeta, piso oscuro y más brillo. Pruebas: humo rápido 86/86, probar-oficina 11/11, abrir-pantallas sin errores en todas, capturas de Inicio, Ajustes y la oficina. 

---

## Logo, Ciudad clara y Shopify por negocios (2026-11-24l)

Implementación: [PR #200](https://github.com/kalethabh/App-nube/pull/200).
Distribución de esta versión: [v2026-11-24l](https://github.com/kalethabh/kads-studio/releases/tag/v2026-11-24l).

Pedido del usuario: mejorar el logo según la identidad de la portada oscura, conservar ese estilo como
predeterminado y hacer su versión clara; Shopify debe abrir conexiones organizadas por carpetas como
District Shop, con sus tiendas por país, sin llevar directamente a landings.

Implementado:
- `Logo.jsx` usa una única fuente SVG propia (`public/kads-icono.svg`): monograma K geométrico con degradado
  de atardecer, relieve, borde y detalle turquesa. PNG de 32/180/512 actualizados para navegador e instaladores.
- `juego` sigue siendo Ciudad oscura y predeterminada; `claro` ahora comparte composición, portada ilustrada,
  tipografía y formas, con superficies claras. Automático resuelve a `claro` o `juego`; oscuro clásico se
  conserva como opción. No se modifica el color del lienzo ni los anuncios exportados. La oficina en claro
  sigue usando su modo día. Se conserva la elección del navegador y se aplica antes de pintar.
- Shopify es centro de conexiones: carpetas persistentes, crear/renombrar/eliminar vacías, abrir negocio,
  conectar tiendas dentro de él, filtrar por país, editar/mover/desconectar. Selector con los 249 códigos de
  país, nombres en español. La carpeta es el negocio; la cuenta Shopify sigue siendo un dato independiente.
- Datos en el MISMO archivo privado de conexiones (no se leyó ni modificó el del usuario). `carpetas[]` y
  `tienda.carpetaId`; los registros antiguos sin carpeta se agrupan de forma estable por `cuenta`, sin
  alterar IDs, claves ni sesiones. La normalización se persiste con el siguiente guardado. Se valida la
  carpeta al iniciar y al completar la conexión. Borrar una carpeta con tiendas se rechaza (409).
- Nuevas rutas locales `/api/shopify/carpetas` y `/api/shopify/carpetas/:id`; operaciones de escritura con
  `soloDesdeLaApp`. `#/shopify/:carpetaId` permite abrir cada negocio directamente. Entrar a Shopify no
  carga temas/trabajos ni abre una tienda externa.
- Para conservar los trabajos, vistas previas, publicación y copias existentes, se trasladó esa interfaz a
  `#/landings/tiendas` (`TrabajosTiendas.jsx`). Acceso desde Landings → Cambios en tiendas; las entregas de
  la coordinadora enlazan allí. Los endpoints y aprobaciones de Shopify existentes se conservan.

Validación: build Vite OK (aviso preexistente de clave `slug` duplicada en el editor); prueba nueva
`probar-shopify-carpetas.mjs` **11/11**, con archivo sintético temporal, sin Shopify; regresión
`probar-shopify.mjs` **54/54** (proveedores y Shopify simulados, puerto 4496, sin gasto). Navegador Chrome:
crear y renombrar carpetas, persistencia tras recarga, mover tienda, filtrar países, eliminar carpeta vacía,
rutas separadas de Landings/Shopify, 249 países, oscuro predeterminado y claro persistido. Cinco escenarios
del script de tema previo al render correctos. Recorrido de 18 vistas (9 pantallas en ambos temas)
sin errores de página ni desborde. Capturas de escritorio y móvil (390 px) revisadas.
No se conectó ni se publicó nada en una tienda real; no se cambió la instalación personal de la Mac.


## Ciudad creativa · rediseño ilustrado (2026-11-23b)

Implementación y validación: [PR #184](https://github.com/kalethabh/App-nube/pull/184), integrado en `main`
(commit `9c2c002a0a759bf5b8bfd81ccf06f84e958543c3`). Publicada y verificada la versión
[2026-11-23b](https://github.com/kalethabh/kads-studio/releases/tag/v2026-11-23b), con el ZIP en estado `uploaded`.
La instalación personal se actualiza con el botón «Actualizar»; no fue modificada durante este trabajo.

Pedido: «Actualizate, quiero cambiar todo el diseño para que parezca videojuego, estilo gta vi», con imagen
adjunta de una portada ilustrada de ciudad costera, viñetas negras, atardecer rosa/violeta y personajes.
Se partió de `main` 101d7f7 (PR #183), conservando todas las funciones añadidas esta semana.

- Tema Juego ampliado con ilustración ORIGINAL para Kads: ciudad costera, creadores con cámara/auriculares,
  coche rosa, contornos de tinta. Arte integrado localmente en `app/public/arte/ciudad-creativa.jpg` (492 KB),
  generado con la herramienta integrada de imágenes. No usa el logo, los personajes ni el arte de un juego existente.
- Inicio: `PortadaJuego.jsx`, cartel con títulos HTML accesibles, acciones reales para crear un anuncio o entrar
  a la oficina, y tres viñetas que abren Video, Imágenes e Investigación. Conserva el dashboard completo y todos
  sus datos reales, con la actividad de producción real en el pie de la portada. Sin puntos/XP o resultados ficticios.
- Tema global: títulos Bricolage Grotesque local, superficies de tinta, marcos y sombras gráficas, botones rosa,
  neón turquesa, campos, modales, galerías, navegación, cifras, coordinadora flotante y paneles de la oficina.
  El símbolo K conserva su forma y toma los colores del tema. No se modificó el modelo 3D ni el motor de producción.
- El editor permite Juego (también oscuro) y mantiene el escenario del video en negro neutro. Claro/oscuro/auto
  siguen disponibles; no se aplican filtros al video, a la imagen del producto ni al PDF de investigación.
- Compilación Vite correcta. `probar-diseno-juego.cjs`: 19 pantallas sin errores de página, navegación de CTA,
  tres accesos a funciones, carga del arte, cambio entre claro/oscuro/juego, portada sin desbordes a 1440/1024/390,
  y movimiento reducido. Capturas de Inicio, Oficina, Estilos, Crear imágenes y Apariencia revisadas.
- Humo rápido: 85/86. Única falla: el `python3` del PATH del entorno es 3.9.6 y se requiere 3.10–3.13; no causada
  por el diseño. No se generaron anuncios ni se usaron proveedores de pago. No se actualizó la instalación personal.
- Siguiente paso: recibir la versión con «Actualizar» y usar Juego en Ajustes → Apariencia. La velocidad de
  producción y las generaciones no se alteran con este rediseño.

### Modo claro y modo oscuro (2026-11-16, versión 2026-11-16b)

- **Qué hace:** botón sol/luna en la barra de arriba (`app/src/marco/BotonTema.jsx`) y Ajustes → **Apariencia**
  (`app/src/pantallas/ajustes/Apariencia.jsx`) con Claro, Oscuro y Automático (sigue al sistema). Se guarda en el
  navegador (`localStorage` `kads:tema`); `app/index.html` lo aplica antes de pintar para que no parpadee.
- **Cómo está hecho:** `app/src/datos/tema.js` pone `<html data-tema="claro|oscuro">`. En `estilos/tokens.css`
  el oscuro es el de siempre (`:root, [data-tema='oscuro']`) y `[data-tema='claro']` redefine los colores.
  Tokens nuevos: `--tinte-rgb` (blanco u negro para velos sutiles: `rgba(var(--tinte-rgb), a)`), `--acento-fondo`
  (el lima para fondos con texto negro; `--acento` es el verde de textos/íconos, más oscuro en claro),
  `--menu-fondo-fin`, `--scroll-hover`, `--campo-foco`, `--texto-marca`, `--semaforo-sobra`, `--semaforo-justo`.
  **Regla para pantallas nuevas:** nada de blancos/negros fijos; usar los tokens. Sobre fotos o video se usa
  `--vidrio-oscuro` con texto claro y `--acento-fondo`, igual en los dos temas.
- **El editor de video** queda siempre oscuro (`forzarOscuro` en `pantallas/editor/index.jsx`) y vuelve al tema
  elegido al salir. `pantallas/competencia`, `documento.css` y el editor conservan sus colores propios.
- **Pruebas (simuladas, sin pagar):** compilación Vite; capturas de Playwright en claro de las 15 pantallas
  principales más ficha, producción y entrega de anuncios, y en oscuro para confirmar que no cambió; el editor
  se comprobó oscuro con la app en claro. Humo completo en modo prueba: **215/220**; 3 fallas son los paquetes
  Python del entorno y 2 son de costos de los simuladores (cobrado vs estimado), ajenas a este cambio (solo toca la
  interfaz) y por revisar aparte.
- **Falta confirmar en la Mac:** verlo con anuncios reales y en «Automático» cambiando el modo del sistema.

