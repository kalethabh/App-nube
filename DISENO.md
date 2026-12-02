# Kads Studio · Guía de diseño (marca «Corte»)

Vigente desde el 2026-12-02 (fase 2 del rediseño). La ve cualquiera que toque la interfaz: agentes, Codex o una persona.
En la app, la misma guía viva está en **`#/componentes`**. Los valores exactos están en `app/src/estilos/tokens.css`.

## La idea

Una sala de edición: **negro de estudio, blanco de pantalla y un lima `#9DF626` que solo aparece donde hay que actuar**, como el corte que frena el scroll. Las miniaturas de los anuncios son lo que más color tiene en cada pantalla; la interfaz las enmarca y no compite con ellas.

## Reglas que no se rompen

1. **Todo sale de un token.** Color, radio, espacio, sombra, duración y curva vienen de `tokens.css`. Nunca un `#hex`, un `px` de radio ni un `ms` escritos a mano en una pantalla. Excepción: lo que va encima de un video o una foto (blanco de verdad con `--vidrio-oscuro`).
2. **Un solo lima por zona.** El botón principal (`variante="primario"`) es lima con texto negro. Lo demás es secundario o fantasma. El degradado de marca (`variante="marca"`) solo se usa para el gran «sí» («Producir 3 anuncios»), uno por pantalla como mucho.
3. **Esquinas casi rectas.** 0, 2 o 4 px. Redondos solo los avatares y los puntos de estado (`--r-circulo`).
4. **Dos temas de verdad.** Oscuro (predeterminado) y claro, con la misma marca. El editor de video se queda oscuro. No hay más temas: la Ciudad creativa (tema «juego») se retiró.
5. **Se toca en 44 px.** Todo lo que se toca mide al menos 44 px (`--tactil`). Los botones chicos miden 36 y amplían su zona de toque con `::before`. Los botones de solo icono llevan `etiqueta` (aria-label).
6. **Contraste AA.** El texto de leer (texto-1 a texto-3, acento y estados) pasa 4,5:1 sobre fondo, tarjetas y campos, en los dos temas. `--texto-4` es solo para lo deshabilitado.
7. **El color nunca va solo.** Un estado es color + icono + texto.

## Color

| Uso | Token | Oscuro | Claro |
|---|---|---|---|
| Fondo de la app | `--fondo-1` | `#0a0a0b` | `#fafaf7` |
| Menú | `--fondo-2` | `#0e0e10` | `#ffffff` |
| Tarjetas | `--superficie-1` | `#131315` | `#ffffff` |
| Campos, tarjeta elevada | `--superficie-2` | `#1b1b1e` | `#f4f4ef` |
| Chips, botón secundario | `--superficie-3` | `#232327` | `#ecece6` |
| Texto principal | `--texto-1` | `#f4f4f2` | `#0a0a0b` |
| Texto secundario | `--texto-2` | `#b4b4b8` | `#3f3f45` |
| Ayudas, metadatos | `--texto-3` | `#8e8e94` | `#5c5c63` |
| Lima como fondo (botón principal) | `--acento-fondo` | `#9df626` | `#9df626` |
| Lima como texto/icono | `--acento` | `#9df626` | `#376e0b` |
| En vivo | `--vivo` | `#9df626` | `#376e0b` |
| Generando | `--cian` | `#3ccff3` | `#08708d` |
| Listo · Se arregló sola · Te necesita | `--ok` · `--aviso` · `--error` | `#4ade80` · `#f5c451` · `#ff5d5d` | `#0d7a52` · `#8a5c00` · `#c62828` |

- Sobre el lima, siempre `--texto-sobre-acento` (negro).
- Para velos y bordes suaves: `rgba(var(--tinte-rgb), 0.06)` (blanco en oscuro, negro en claro).
- Para brillos del acento: `rgba(var(--acento-rgb), …)`.

## Tipografía

| Rol | Familia | Paquete | Licencia |
|---|---|---|---|
| Títulos | Bricolage Grotesque (peso 760, espaciado −0,025em) | `@fontsource-variable/bricolage-grotesque` | SIL OFL 1.1 |
| Interfaz y texto | Geist | `@fontsource-variable/geist` | SIL OFL 1.1 |
| Tiempos y números del editor | Geist Mono | `@fontsource-variable/geist-mono` | SIL OFL 1.1 |

- Instaladas en la app (`app/src/main.jsx`), funcionan sin internet.
- Inter sigue instalada solo porque el editor de imágenes la ofrece como fuente de los textos de los anuncios; no es la letra de la app.
- Escala: 11 · 12 · 13 · 14 (interfaz) · 15 (párrafo) · 17 · 20 · 24 · 30 · 38 · 52 (`--t-micro` … `--t-portada`).
- Títulos en minúsculas normales; las mayúsculas sostenidas, solo en etiquetas de 11 px (`.t-etiqueta`).

## Esquinas

| Token | Valor | Para |
|---|---|---|
| `--r-0` | 0 | barras, pistas, piezas pegadas a otra |
| `--r-2` (y los viejos `--r-xs`, `--r-s`, `--r-m`, `--r-pill`) | 2 px | botones, campos, chips, insignias, pestañas, contadores |
| `--r-4` (y los viejos `--r-l`, `--r-xl`, `--r-2xl`) | 4 px | tarjetas, miniaturas, paneles, modales |
| `--r-circulo` | 50 % | solo avatares y puntos de estado |

`diseno/herramientas/aplanar-radios.py` pasa a esta escala las esquinas escritas a mano (fase 2: 272 cambios; la Oficina va en la fase 4).

## Espacio, sombras y medidas

- Rejilla de 4 px: `--e-1` (4) · `--e-2` (8) · `--e-3` (12) · `--e-4` (16) · `--e-5` (20) · `--e-6` (24) · `--e-8` (32) · `--e-10` (40) · `--e-12` (48) · `--e-16` (64).
- La profundidad sale de la superficie más clara y del borde (`--borde-1` a `--borde-4`), no de sombras largas. Sombras: `--sombra-1` (casi nada), `--sombra-2` (tarjeta elevada), `--sombra-3` (panel), `--sombra-flotante` (menús, avisos). El foco: `--anillo-foco` (lima).
- Menú 252 px (`--ancho-menu`), barra de arriba 60 px (`--alto-barra`), margen lateral `--gutter`.

## Movimiento

- Duraciones de 150 a 400 ms: `--dur-rapido` 150 (hover), `--dur-medio` 260 (menús, pestañas, entradas), `--dur-lento` 400 (modales, paneles, barrido).
- Curvas: `--curva-salida` para lo que entra, `--curva-entrada` para lo que sale, `--curva-suave` para cambios de estado.
- Solo `transform`/`translate` y `opacity`. Los cambios de color al pasar el mouse son fundidos, no movimiento.
- Las entradas usan la propiedad `translate`, no `transform`: así no pisan el `transform` de un efecto al pasar el mouse.
- Con «reducir movimiento» del computador todas las duraciones valen 1 ms y nada queda invisible.

Las tres animaciones de la marca:

1. **Barrido lima.** Al pasar el mouse por el botón principal, una franja de luz lo cruza (400 ms). Ya viene en `Boton`.
2. **Entrada escalonada.** Los bloques suben 8 px uno detrás de otro, `--escalon` (40 ms) entre cada uno. Se usa con `className="escalonado"` en el contenedor.
3. **En vivo.** Mientras algo se produce, el punto emite dos ondas que se abren y se desvanecen. Se usa con `<PuntoEstado … latido />` o con un estado que «late» (generando). Es la única animación que se repite: indica trabajo en curso.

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

- Isotipo: la K blanca con la pierna en lima sobre un cuadrado negro de esquinas de 4/64. Archivo `app/public/kads-icono.svg`, más sus PNG de 32, 180 y 512 px.
- Logotipo: «kads» en Bricolage 800 y «studio» en lima (verde hondo en claro). La propuesta completa, con el texto en trazos, está en `diseno/propuestas/A/`.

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

## Lo que viene

- **Fase 4**: las pantallas por grupos (Crear → Tu contenido → Seguimiento y Ajustes → Oficina). Se quitan los ~440 colores escritos a mano y se revisan los `50 %` que no son ni avatares ni puntos.
- **Fase 5**: pulido.
