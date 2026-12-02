# Dirección B · «Taller»

Un estudio creativo de autor: papel crema, tinta y un coral cálido. Se siente hecho a mano por gente que sabe vender, no por una máquina.

![Inicio](capturas/inicio.png)

## Archivos

- `logo.svg` (isotipo + logotipo, el texto va en trazos; toma el color del texto donde se use) e `isotipo.svg`.
- `tokens.css`: los colores y medidas para oscuro y claro.
- `maqueta.html`: Inicio, Nuevo anuncio y Anuncios de imagen. Ábrelo con doble clic; el botón de arriba a la derecha cambia de tema y el menú cambia de pantalla.
- `capturas/`: las tres pantallas en oscuro y en claro, a 1440 px.

## Paleta

| Uso | Token | Oscuro | Claro |
|---|---|---|---|
| Fondo | `--fondo` | `#14120F` | `#F6F1E8` |
| Tarjetas | `--superficie` | `#1D1A16` | `#FFFCF6` |
| Tarjeta hundida | `--superficie-2` | `#26221D` | `#EFE7DA` |
| Bordes | `--borde` | `#36302A` | `#E0D5C3` |
| Texto | `--texto` | `#F3ECE0` | `#1C1A17` |
| Texto secundario | `--texto-2` | `#B3A895` | `#6B6255` |
| Acento (texto, iconos, foco) | `--acento` | `#FF8566` | `#B33A25` |
| Botón principal | `--acento-fondo` | `#C8432D` | `#C8432D` |
| Texto sobre el botón | `--sobre-acento` | `#FFF8EE` | `#FFF8EE` |
| Segundo color | `--acento-2` | `#A9BE97` | `#55693F` |
| Bien | `--ok` | `#A9BE97` | `#55693F` |
| Aviso | `--aviso` | `#E9B45A` | `#8A5A00` |
| Error | `--error` | `#FF6B5B` | `#B3261E` |

Todas las combinaciones de texto sobre fondo y de texto sobre el botón principal pasan AA (4,5:1 o más).

## Tipografía

| Rol | Familia | Paquete | Licencia |
|---|---|---|---|
| Títulos | **Fraunces** | `@fontsource-variable/fraunces` | SIL Open Font License 1.1 (uso comercial libre; verificada en el `LICENSE` del paquete) |
| Texto | **Instrument Sans** | `@fontsource-variable/instrument-sans` | SIL Open Font License 1.1 (uso comercial libre; verificada en el `LICENSE` del paquete) |

Títulos en peso 560, espaciado -0.015em, en minúsculas normales (sin mayúsculas sostenidas).

## Forma

Radios 10px / 16px / 24px; botones con radio 999px. Duraciones 180ms / 320ms / 400ms con la curva `cubic-bezier(0.16, 1, 0.3, 1)`.

## Iconos

Lineales finos de 1,4 px con extremos y uniones redondeadas, como dibujados con estilógrafo. Sin rellenos; el coral solo en el activo.

## Las 3 animaciones

1. **Subrayado a mano.** La palabra clave del título se subraya con un trazo ondulado que se dibuja de izquierda a derecha (transform, 400 ms, una vez).
2. **Tarjeta que se levanta.** Al pasar el mouse, las tarjetas suben 4 px y su sombra cálida aparece, como una hoja que se despega de la mesa (transform y opacity, 320 ms).
3. **Cambio de página.** Al cambiar de pantalla, el contenido entra deslizándose 12 px desde abajo con un fundido, como pasar la hoja de un cuaderno.

Todas usan solo `transform`/`translate` y `opacity`, duran entre 150 y 400 ms y se apagan con «reducir movimiento» del sistema. Excepción a propósito: los indicadores de trabajo en curso (el brillo de las barras de progreso y el punto «en vivo») se repiten en bucle mientras algo se está produciendo. Los cambios de color al pasar el mouse son fundidos de 150 ms, no movimiento.

## Capturas

| | Oscuro | Claro |
|---|---|---|
| Inicio | ![](capturas/inicio.png) | ![](capturas/inicio-claro.png) |
| Nuevo anuncio | ![](capturas/nuevo-anuncio.png) | ![](capturas/nuevo-anuncio-claro.png) |
| Anuncios de imagen | ![](capturas/anuncios-imagen.png) | ![](capturas/anuncios-imagen-claro.png) |
