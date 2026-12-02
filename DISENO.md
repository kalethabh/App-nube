# Guía de diseño de Kads Studio · Marca A «Corte»

La sala de edición de Kads: negro de estudio, blanco de pantalla y un lima `#9DF626` que solo aparece donde hay que actuar, como el corte que frena el scroll. Esquinas casi rectas para que se vea orden y precisión.

Elegida por el usuario el 2026-12-02 (encargo E4). La propuesta original, con su maqueta, está en `diseno/propuestas/A/`.

- **Variables:** `app/src/estilos/tokens.css`. Todo color, radio, sombra, espacio, duración y curva sale de ahí: nunca escribas un valor suelto en una pantalla.
- **Piezas compartidas:** `app/src/componentes/` (se importan todas desde `componentes/index.js`).
- **Catálogo vivo:** abre la app en `#/componentes` para ver cada pieza con sus variantes, en el tema que tengas puesto.

## Temas

Hay dos, con la misma marca: **oscuro** (el predeterminado) y **claro**. Ajustes → Apariencia ofrece Oscuro, Claro y Automático (sigue al computador); el botón sol/luna de la barra de arriba alterna los dos. `app/src/datos/tema.js` pone `<html data-tema="oscuro|claro">` y `app/index.html` lo aplica antes de pintar.

- La Ciudad creativa (tema «juego») se retiró el 2026-12-02. Quien la tenía elegida pasa a oscuro sin error; cualquier valor desconocido también.
- El editor de video se queda siempre oscuro (`forzarOscuro`).
- Un bloque con `data-tema="oscuro"` se ve oscuro aunque la app esté en claro.

## Color

| Uso | Variable | Oscuro | Claro |
|---|---|---|---|
| Fondo de la app | `--fondo-1` | `#0A0A0B` | `#FAFAF7` |
| Menú | `--fondo-2` | `#0E0E10` | `#F4F4EF` |
| Tarjetas | `--superficie-1` | `#131315` | `#FFFFFF` |
| Tarjeta hundida, campos | `--superficie-2` | `#1B1B1E` | `#F1F1EC` |
| Chips, botón secundario | `--superficie-3` | `#232327` | `#E8E8E2` |
| Bordes | `--borde-1` … `--borde-4` | blanco al 8–30 % | negro al 10–38 % |
| Texto principal | `--texto-1` | `#F4F4F2` | `#0A0A0B` |
| Texto secundario | `--texto-2` | `#A1A1A6` | `#5C5C63` |
| Ayudas y metadatos | `--texto-3` | `#8D8D93` | `#66666D` |
| Botón principal (fondo) | `--acento-fondo`, `--acento-boton` | `#9DF626` | `#9DF626` |
| Texto sobre el lima | `--texto-sobre-acento` | `#0A0A0B` | `#0A0A0B` |
| Acento en texto, iconos, foco | `--acento` | `#9DF626` | `#3D7A0C` |
| Segundo color | `--acento-2` | `#F4F4F2` | `#0A0A0B` |
| En vivo, generando | `--cian` | `#3CCFF3` | `#0A7C9C` |
| Listo | `--ok` | `#9DF626` | `#3D7A0C` |
| Se arregló sola | `--aviso` | `#F5C451` | `#8A5C00` |
| Te necesita, falló | `--error` | `#FF5D5D` | `#C62828` |

Reglas:

1. **El lima es para actuar.** Botón principal, elemento activo del menú, foco. Sobre el lima, siempre texto negro. En el tema claro, para texto e iconos se usa `--acento` (verde hondo), porque el lima no se lee sobre blanco.
2. **Planos, sin degradados ni brillos de neón.** `--marca-degradado` y `--acento-boton` son el mismo lima plano.
3. **El color nunca va solo.** Un estado lleva color, icono y texto.
4. **Velos y bordes suaves:** `rgba(var(--tinte-rgb), 0.06)`, que es blanco en oscuro y negro en claro. Encima de fotos o video se usa `--vidrio-oscuro` con texto blanco, igual en los dos temas.
5. **Contraste AA** (4,5:1 o más) en todo texto que haya que leer. `--texto-4` es solo para deshabilitado.

## Tipografía

| Rol | Familia | Paquete | Licencia |
|---|---|---|---|
| Títulos | Bricolage Grotesque | `@fontsource-variable/bricolage-grotesque` | SIL OFL 1.1 |
| Interfaz y texto | Geist | `@fontsource-variable/geist` | SIL OFL 1.1 |
| Tiempos y números del editor | Geist Mono | `@fontsource-variable/geist-mono` | SIL OFL 1.1 |

Se instalan con la app (`app/src/main.jsx`), así que funcionan sin internet. Inter sigue instalada solo como letra para elegir en el editor de imágenes; no es la voz de la marca.

- Títulos: `--fuente-titulo`, peso `--peso-titulo` (760), espaciado `--tracking-titulo` (-0,025 em), en minúsculas normales.
- Escala en px: 11 · 12 · 13 · 14 (interfaz) · 15 (párrafos) · 17 · 20 · 24 · 30 · 36 · 52. Variables `--t-micro` … `--t-portada`; clases `.t-h1` … `.t-etiqueta` en `base.css`.
- Jerarquía con tamaño y peso, no con más colores. Cifras que cambian con `.t-num` (no bailan).

## Esquinas

Tres pasos y nada más:

| Variable | Valor | Para qué |
|---|---|---|
| `--r-0` | 0 | Barras pegadas a un borde, tablas, separadores |
| `--r-1` | 2 px | Botones, campos, chips, insignias, pestañas, contadores |
| `--r-2` | 4 px | Tarjetas, miniaturas, modales, paneles |
| `--r-redondo` | 50 % | **Solo** avatares y puntos de estado |

Los nombres de antes (`--r-xs`, `--r-s`, `--r-m`, `--r-l`, `--r-xl`, `--r-2xl`, `--r-pill`) siguen existiendo y apuntan a esta escala, para que ninguna pantalla se rompa. En código nuevo usa `--r-0`, `--r-1`, `--r-2` y `--r-redondo`. Todavía quedan radios escritos a mano en algunas pantallas: se limpian en la fase 4, pantalla por pantalla.

## Espacio

Rejilla de 4 px: `--e-1` (4) · `--e-2` (8) · `--e-3` (12) · `--e-4` (16) · `--e-5` (20) · `--e-6` (24) · `--e-7` (28) · `--e-8` (32) · `--e-10` (40) · `--e-12` (48) · `--e-16` (64) · `--e-20` (80). Márgenes de página con `--gutter` (40, 28 o 16 px según el ancho). Todo lo que se toca mide al menos `--objetivo-minimo` (44 px) de alto o de área.

## Sombras

En oscuro la profundidad sale de una superficie un poco más clara y un borde de 1 px; la sombra solo despega lo que flota.

- `--sombra-1`: casi nada (separar un botón).
- `--sombra-2`: tarjeta elevada o al pasar el mouse.
- `--sombra-3` y `--sombra-flotante`: menús, avisos y modales.
- `--anillo-foco`: el foco del teclado, siempre visible.

## Movimiento

| Variable | Valor | Para qué |
|---|---|---|
| `--dur-rapido` | 150 ms | Hover, presionar, fundidos de color |
| `--dur-medio` | 260 ms | Menús, pestañas, entrada escalonada |
| `--dur-lento` | 400 ms | Modales, paneles, el barrido del botón |
| `--escalon` | 40 ms | Retraso entre bloques que aparecen uno tras otro (`.escalonado`) |
| `--curva-salida` | `cubic-bezier(0.22, 1, 0.36, 1)` | Lo que entra |
| `--curva-entrada` | `cubic-bezier(0.64, 0, 0.78, 0)` | Lo que sale |
| `--curva-suave` | `cubic-bezier(0.4, 0, 0.2, 1)` | Cambios de estado |

Las tres animaciones de la marca:

1. **Barrido lima:** al pasar el mouse por el botón principal, una franja de luz lo cruza (`transform`, 400 ms).
2. **Entrada escalonada:** los bloques suben 8 px y aparecen uno detrás de otro cada 40 ms (`transform` y `opacity`).
3. **En vivo:** el punto de `EnVivo` emite ondas que se abren mientras algo se está produciendo. Es lo único que se repite en bucle.

Solo se animan `transform` y `opacity`. Con «reducir movimiento» del sistema todo se apaga (las duraciones bajan a 1 ms y las ondas desaparecen).

## Piezas

| Pieza | Archivo | Notas |
|---|---|---|
| Botón | `Boton.jsx` | `primario` (lima, uno por zona), `secundario`, `fantasma`, `peligro`, `marca` (solo el gran «Producir N anuncios»). Tamaños `chico`, normal, `grande`. Con `soloIcono` siempre lleva `etiqueta`. |
| Tarjeta | `Tarjeta.jsx` | normal, `elevada`, `destacada`, `contorno`, `interactiva`, `seleccionada`. |
| Insignia, chip y punto | `Insignia.jsx` | Estados de `ESTADOS`; variante `vidrio` sobre imágenes. El punto es redondo. |
| En vivo | `EnVivo.jsx` | Punto con ondas; `tono` acento, cian o error; `activo={false}` lo deja quieto. |
| Barra de progreso | `BarraDeProgreso.jsx` | Tonos acento, cian, ok, marca y error; `indeterminada` y `animada`. |
| Pestañas | `Pestanas.jsx` | Subrayado o `segmentado`. |
| Campos | `Campo.jsx` | `CampoTexto`, `AreaTexto`, `Selector`, con ayuda y error. |
| Interruptor | `Interruptor.jsx` | Pista y perilla casi rectas. |
| Modal, avisos, globo de ayuda | `Modal.jsx`, `Avisos.jsx`, `Tooltip.jsx` | |
| Estado vacío y cargando | `EstadoVacio.jsx`, `Esqueleto.jsx` | Un estado vacío siempre dice qué hacer. |
| Miniatura de video | `MiniaturaVideo.jsx` | |
| Logo | `Logo.jsx` y `app/public/kads-icono.svg` | Isotipo A: K blanca con el corte lima sobre negro. PNG de 32, 180 y 512 px para el navegador y los instaladores. |

## Iconos

`lucide-react`, lineales, de 16 a 20 px en la interfaz. El lima solo en el icono del elemento activo. Un botón con solo icono lleva `aria-label` (la prop `etiqueta`).

## Cómo se prueba un cambio de diseño

1. `cd app && npm run build` sin errores.
2. App en modo prueba: `ANUNCIOS_MODO_PRUEBA=1 PUERTO=4471 node app/server/index.js` y, en otra terminal, `node app/herramientas/abrir-pantallas.cjs`: ninguna pantalla se rompe.
3. Capturas en oscuro y claro, a 1440 y 1280 px: `node diseno/herramientas/capturar-fase2.cjs despues` (guarda en `diseno/capturas/fase-2/`).
