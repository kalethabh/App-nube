# Kads Studio · Guía de diseño (marca «Gala»)

Vigente desde el 2026-12-04: Kaleth eligió «Gala» entre seis direcciones (rondas v2 y v3, en `/mnt/project-files/diseno/marca-v2|v3/` del proyecto). Reemplaza a «Corte» y se aplica por fases (ver «Lo que viene»). La ve cualquiera que toque la interfaz: agentes, Codex o una persona.
En la app, la misma guía viva está en **`#/componentes`**. Los valores exactos están en `app/src/estilos/tokens.css`.

## La idea

Una revista de moda que vende: **marfil y grafito, mucho aire, líneas finas en vez de cajas y un oro viejo que es la marca y la acción principal**. Cada anuncio se trata como una portada; las miniaturas son lo que más color tiene y la interfaz las enmarca con calma.

## Reglas que no se rompen

1. **Todo sale de un token.** Color, radio, espacio, sombra, duración y curva vienen de `tokens.css`. Nunca un `#hex`, un `px` de radio ni un `ms` escritos a mano en una pantalla. Excepción: lo que va encima de un video o una foto (blanco de verdad con `--vidrio-oscuro`).
2. **Un solo botón principal por zona, en oro viejo.** `variante="primario"` es oro (`#c9a66b` con letra grafito en oscuro, `#8a6a35` con letra marfil en claro). `variante="marca"` es el mismo oro con un brillo lento: solo para el gran «sí» («Producir 3 anuncios»), uno por pantalla como mucho.
3. **El oro nunca avisa.** Éxito, aviso y error tienen sus propios colores (`--ok`, `--aviso`, `--error`). El oro es la marca y la acción: el botón principal, lo seleccionado, la entrada activa, la barra que avanza, el punto «en vivo».
4. **Bodoni Moda solo en títulos y cifras grandes** (20 px o más). Nunca en texto chico, botones, tablas, etiquetas ni menús: ahí va Jost. `probar-diseno.cjs` lo comprueba.
5. **Esquinas rectas.** Controles a 0 y tarjetas a 2 px. Redondos solo los avatares y los puntos de estado (`--r-circulo`).
6. **Dos temas de verdad.** Oscuro (predeterminado) y claro, con la misma marca. El editor de video se queda oscuro.
7. **Se toca en 44 px.** Todo lo que se toca mide al menos 44 px (`--tactil`). Los botones chicos miden 36 y amplían su zona de toque con `::before`. Los botones de solo icono llevan `etiqueta` (aria-label).
8. **Contraste AA.** El texto de leer (texto-1 a texto-3, acento y estados) pasa 4,5:1 sobre fondo y tarjetas, en los dos temas. `--texto-4` es solo para lo deshabilitado.
9. **El color nunca va solo.** Un estado es color + icono + texto.

## Color

| Uso | Token | Oscuro | Claro |
|---|---|---|---|
| Fondo de la app | `--fondo-1` | `#121214` grafito | `#fffdf8` marfil |
| Menú | `--fondo-2` | `#141416` | `#f8f4eb` |
| Tarjetas | `--superficie-1` | `#18181b` | `#fffefb` |
| Campos, tarjeta elevada | `--superficie-2` | `#1f1f23` | `#f4efe4` |
| Chips, botón secundario | `--superficie-3` | `#2b2b30` | `#ece5d7` |
| Texto principal | `--texto-1` | `#f3eee3` | `#16161a` |
| Texto secundario | `--texto-2` | `#bdb6a8` | `#4a463f` |
| Ayudas, metadatos | `--texto-3` | `#9e978a` | `#6e6658` |
| Botón principal (oro) | `--acento-boton` | `#c9a66b` | `#8a6a35` |
| Oro como fondo (marcas, barras, seleccionado) | `--acento-fondo` | `#c9a66b` | `#8a6a35` |
| Oro como texto/icono | `--acento` | `#d4b47c` | `#8a6a35` |
| En vivo | `--vivo` | `#c9a66b` | `#8a6a35` |
| Generando (azul tinta; el token se sigue llamando `--cian`) | `--cian` | `#93a6cc` | `#2b3a55` |
| Listo · Aviso · Error | `--ok` · `--aviso` · `--error` | `#74c69d` · `#f28c4b` · `#f2716a` | `#2f7a4f` · `#b5530e` · `#b3261e` |

- Sobre el oro (botón principal y marcas), siempre `--texto-sobre-acento` (grafito en oscuro, marfil en claro).
- Para velos y bordes suaves: `rgba(var(--tinte-rgb), 0.06)` (marfil en oscuro, grafito en claro).
- Para brillos del oro: `rgba(var(--acento-rgb), …)`.

## Tipografía

| Rol | Familia | Paquete | Licencia |
|---|---|---|---|
| Títulos y cifras grandes (20 px o más) | Bodoni Moda (peso 500, espaciado −0,01em, tamaño óptico automático) | `@fontsource-variable/bodoni-moda` (`opsz.css`) | SIL OFL 1.1 |
| Todo lo demás: texto, botones, tablas, menú, etiquetas, títulos chicos (h4, h5, títulos de tarjeta) | Jost | `@fontsource-variable/jost` | SIL OFL 1.1 |
| Tiempos y números del editor | Geist Mono | `@fontsource-variable/geist-mono` | SIL OFL 1.1 |

- Instaladas en la app (`app/src/main.jsx`), funcionan sin internet.
- Siguen instaladas, sin ser la letra de la app: Inter y Bricolage (fuentes elegibles del editor de imágenes) y Geist (hoja de impresión de Investigación).
- Escala: 11 · 12 · 13 · 14 (interfaz) · 15 (párrafo) · 17 · 20 · 24 · 30 · 42 · 58 (`--t-micro` … `--t-portada`).
- Títulos en minúsculas normales; las mayúsculas espaciadas (0,12em), solo en etiquetas de 11 px (`.t-etiqueta`).

## Esquinas

| Token | Valor | Para |
|---|---|---|
| `--r-0` | 0 | barras, pistas, piezas pegadas a otra |
| `--r-control` = `--r-2` (y los viejos `--r-xs`, `--r-s`, `--r-m`, `--r-pill`) | 0 | botones, campos, chips, insignias, pestañas, contadores |
| `--r-tarjeta` = `--r-4` (y los viejos `--r-l`, `--r-xl`, `--r-2xl`) | 2 px | tarjetas, miniaturas, paneles, modales |
| `--r-circulo` | 50 % | solo avatares y puntos de estado |

Los nombres `--r-2` y `--r-4` vienen de «Corte» y se conservan para no tocar cada pantalla; en lo nuevo usa `--r-control`, `--r-tarjeta` y `--r-pastilla`.

## Espacio, sombras y medidas

- Rejilla de 4 px: `--e-1` (4) · `--e-2` (8) · `--e-3` (12) · `--e-4` (16) · `--e-5` (20) · `--e-6` (24) · `--e-8` (32) · `--e-10` (40) · `--e-12` (48) · `--e-16` (64). Gala pide aire: entre bloques, 24 o más.
- La profundidad sale del filete (borde de 1 px, `--borde-1` a `--borde-4`), no de sombras. Sombras casi nulas: `--sombra-1`, `--sombra-2` (tarjeta elevada), `--sombra-3` (panel), `--sombra-flotante` (menús, avisos). El foco: `--anillo-foco` (oro).
- Menú 252 px (`--ancho-menu`), barra de arriba 60 px (`--alto-barra`), margen lateral `--gutter`.

## Movimiento

- Duraciones de 150 a 400 ms: `--dur-rapido` 150 (hover, presionar), `--dur-medio` 260 (menús, pestañas), `--dur-lento` 400 (modales, paneles, entrada de pantalla).
- Curva de la marca: `--curva-salida` = `cubic-bezier(0.22, 0.61, 0.36, 1)`, «pasar página»: entra sin rebote y frena suave. `--curva-entrada` para lo que sale, `--curva-suave` para cambios de estado.
- Solo `transform`/`translate` y `opacity`. Los cambios de color al pasar el mouse son fundidos, no movimiento.
- Las entradas usan la propiedad `translate`, no `transform`: así no pisan el `transform` de un efecto al pasar el mouse.
- Con «reducir movimiento» del computador todas las duraciones valen 1 ms y nada queda invisible.

Las tres animaciones de la marca:

1. **Botón con calma.** Al pasar el mouse, el oro del botón principal cambia de tono en 150 ms; nada salta ni brilla. El de marca (oro) conserva un brillo lento que lo cruza.
2. **Entrada escalonada.** Los bloques aparecen uno detrás de otro, `--escalon` (60 ms) entre cada uno, como al pasar una página. Se usa con `className="escalonado"` en el contenedor.
3. **En vivo.** Mientras algo se produce, el punto (oro) emite dos ondas que se abren y se desvanecen. Se usa con `<PuntoEstado … latido />`. Es la única animación que se repite: indica trabajo en curso.

## Piezas

Todo se importa de `app/src/componentes/index.js` y se ve en `#/componentes`:

- `Boton`: primario, secundario, fantasma, peligro, marca; chico, normal y grande; `soloIcono` con `etiqueta`.
- `Tarjeta` y `TarjetaCabecera`.
- `Insignia`, `PuntoEstado` y `Chip`.
- `BarraDeProgreso`, `Pestanas`, `Modal`, `Interruptor`.
- `CampoTexto`, `AreaTexto`, `Selector`.
- `Tooltip`, `EstadoVacio`, `MiniaturaVideo`, `Esqueleto`, `Avisos` (`useAvisos`), `VistaPrevia`, `CabeceraPagina` y `Seccion`.
- `Logo`: el isotipo de `app/public/kads-icono.svg`.

Para una pantalla nueva: arma con estas piezas. Si falta una, se agrega a `componentes/` y al catálogo, no se dibuja aparte en la pantalla.

## Logo

- Isotipo: una K de portada (trazo grueso y fino, como Bodoni) en marfil sobre grafito, dentro de un marco fino de oro viejo y con su filete debajo. Dibujada en trazos (no depende de fuentes). Archivo `app/public/kads-icono.svg` (`?v=gala-1`), más sus PNG de 32, 180 y 512 px.
- Logotipo: «Kads Studio» en Bodoni Moda 500.

## Cómo comprobar

```
cd app && npm run build
ANUNCIOS_MODO_PRUEBA=1 PUERTO=4471 node app/server/index.js        # en otra terminal
node app/herramientas/abrir-pantallas.cjs                           # ninguna pantalla se rompe
node app/herramientas/probar-diseno.cjs                             # temas, fuentes, esquinas, 44 px, movimiento
node diseno/herramientas/capturar-pantallas.cjs <carpeta> [rutas…]  # capturas en oscuro y claro a 1440
```

Las dos pruebas de Playwright buscan el paquete `playwright`; con solo `playwright-core` se puede pasar un puente por `NODE_PATH`.

## El marco (fase 3)

- **Menú**: 11 entradas y el botón «Crear anuncio». Inicio / Crear: Anuncio de video, Anuncios de imagen, Investigación, Landings, Embudo de WhatsApp / Tu contenido: Mis anuncios, Productos, Biblioteca / Resultados: Meta Ads (S.E.P), Oficina. Una pantalla nueva no suma una entrada: va como pestaña de su sección (`app/src/marco/PestanasSeccion.jsx`) o en el menú de la cuenta.
- **Pestañas de sección**: Anuncio de video, Anuncios de imagen, Mis anuncios y Ajustes. Salen en las pantallas de primer nivel, no en las de detalle.
- **Barra de arriba**: un solo foco, la píldora «en vivo» de producción (y lo que te necesita, en la misma). Todo lo demás de la barra va en gris y quieto. Valentina vive en la barra; nada flota tapando la pantalla.
- **Rutas viejas**: nunca se rompen. Si una pantalla cambia de lugar, su ruta vieja redirige (`redirigir` en `RUTAS` de `App.jsx`).

## Lo que viene (rediseño «Gala», un PR por fase con capturas antes y después y el visto bueno de Kaleth)

1. **Base** (este cambio): tokens, fuentes, botones, logo, catálogo y esta guía. Como las pantallas ya usan los tokens, toda la app toma los colores y letras de Gala; los restos escritos a mano se arreglan en su fase.
2. **Menú e Inicio**: menú lateral (entrada activa subrayada en oro, botón «Crear anuncio» en oro), barra de arriba, transiciones e Inicio.
3. **Crear**: 3a video e imágenes; 3b landings, embudo, Investigación (solo CSS) y S.E.P.
4. **Tu contenido**: Mis anuncios, En marcha, Producción, Entrega, Editor (sigue oscuro), Productos, Biblioteca, Carpetas.
5. **Ajustes**, Saldo, Shopify, Aprendizajes y la página de entrar.
6. **Oficina**: paneles y, aparte, la paleta de la escena 3D (visto bueno aparte).

Pendiente aparte: las portadas de los estilos se generaron en lima (`server/lib/portadas-estilos.js`); rehacerlas cobra, así que se pregunta con el costo antes.
