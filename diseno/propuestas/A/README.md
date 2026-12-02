# Dirección A · «Corte»

La sala de edición de Kads: negro de estudio, blanco de pantalla y un lima que solo aparece donde hay que actuar, como el corte que frena el scroll.

![Inicio](capturas/inicio.png)

## Archivos

- `logo.svg` (isotipo + logotipo, el texto va en trazos; toma el color del texto donde se use) e `isotipo.svg`.
- `tokens.css`: los colores y medidas para oscuro y claro.
- `maqueta.html`: Inicio, Nuevo anuncio y Anuncios de imagen. Ábrelo con doble clic; el botón de arriba a la derecha cambia de tema y el menú cambia de pantalla.
- `capturas/`: las tres pantallas en oscuro y en claro, a 1440 px.

## Paleta

| Uso | Token | Oscuro | Claro |
|---|---|---|---|
| Fondo | `--fondo` | `#0A0A0B` | `#FAFAF7` |
| Tarjetas | `--superficie` | `#131315` | `#FFFFFF` |
| Tarjeta hundida | `--superficie-2` | `#1B1B1E` | `#F1F1EC` |
| Bordes | `--borde` | `#2A2A2E` | `#E3E3DC` |
| Texto | `--texto` | `#F4F4F2` | `#0A0A0B` |
| Texto secundario | `--texto-2` | `#A1A1A6` | `#5C5C63` |
| Acento (texto, iconos, foco) | `--acento` | `#9DF626` | `#3D7A0C` |
| Botón principal | `--acento-fondo` | `#9DF626` | `#9DF626` |
| Texto sobre el botón | `--sobre-acento` | `#0A0A0B` | `#0A0A0B` |
| Segundo color | `--acento-2` | `#F4F4F2` | `#0A0A0B` |
| Bien | `--ok` | `#9DF626` | `#3D7A0C` |
| Aviso | `--aviso` | `#F5C451` | `#8A5C00` |
| Error | `--error` | `#FF5D5D` | `#C62828` |

Todas las combinaciones de texto sobre fondo y de texto sobre el botón principal pasan AA (4,5:1 o más).

## Tipografía

| Rol | Familia | Paquete | Licencia |
|---|---|---|---|
| Títulos | **Bricolage Grotesque** | `@fontsource-variable/bricolage-grotesque` | SIL Open Font License 1.1 (uso comercial libre; verificada en el `LICENSE` del paquete) |
| Texto | **Geist** | `@fontsource-variable/geist` | SIL Open Font License 1.1 (uso comercial libre; verificada en el `LICENSE` del paquete) |

Títulos en peso 760, espaciado -0.025em, en minúsculas normales (sin mayúsculas sostenidas).

## Forma

Radios 2px / 4px / 4px; botones con radio 2px. Duraciones 150ms / 260ms / 400ms con la curva `cubic-bezier(0.22, 1, 0.36, 1)`.

## Iconos

Lineales de 1,75 px con esquinas vivas y extremos rectos, en una cuadrícula de 24 px. El lima solo en el icono del elemento activo.

## Las 3 animaciones

1. **Barrido lima.** Al pasar el mouse por el botón principal, una franja de luz lo cruza de izquierda a derecha (transform, 400 ms).
2. **Entrada escalonada.** Al abrir una pantalla, los bloques suben 8 px y aparecen uno detrás de otro cada 40 ms (transform y opacity, 260 ms).
3. **Progreso y señal en vivo.** Las barras de «En producción» llevan un brillo que avanza en bucle y el punto «en vivo» emite ondas que se abren (tomado de C); dice que la app está trabajando.

Todas usan solo `transform`/`translate` y `opacity`, duran entre 150 y 400 ms y se apagan con «reducir movimiento» del sistema. Excepción a propósito: los indicadores de trabajo en curso (el brillo de las barras de progreso y el punto «en vivo») se repiten en bucle mientras algo se está produciendo. Los cambios de color al pasar el mouse son fundidos de 150 ms, no movimiento.

## Capturas

| | Oscuro | Claro |
|---|---|---|
| Inicio | ![](capturas/inicio.png) | ![](capturas/inicio-claro.png) |
| Nuevo anuncio | ![](capturas/nuevo-anuncio.png) | ![](capturas/nuevo-anuncio-claro.png) |
| Anuncios de imagen | ![](capturas/anuncios-imagen.png) | ![](capturas/anuncios-imagen-claro.png) |
