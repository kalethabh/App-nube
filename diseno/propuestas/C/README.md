# Dirección C · «Señal»

La sala de control de tus campañas: azul noche, cobalto eléctrico y un naranja de grabación. Todo se ve en vivo, medible y bajo control.

![Inicio](capturas/inicio.png)

## Archivos

- `logo.svg` (isotipo + logotipo, el texto va en trazos; toma el color del texto donde se use) e `isotipo.svg`.
- `tokens.css`: los colores y medidas para oscuro y claro.
- `maqueta.html`: Inicio, Nuevo anuncio y Anuncios de imagen. Ábrelo con doble clic; el botón de arriba a la derecha cambia de tema y el menú cambia de pantalla.
- `capturas/`: las tres pantallas en oscuro y en claro, a 1440 px.

## Paleta

| Uso | Token | Oscuro | Claro |
|---|---|---|---|
| Fondo | `--fondo` | `#080B18` | `#F3F5FB` |
| Tarjetas | `--superficie` | `#0F1428` | `#FFFFFF` |
| Tarjeta hundida | `--superficie-2` | `#161D38` | `#E9EDF8` |
| Bordes | `--borde` | `#232B4D` | `#D6DCEE` |
| Texto | `--texto` | `#EEF1FF` | `#0B1030` |
| Texto secundario | `--texto-2` | `#9AA3C7` | `#4F5876` |
| Acento (texto, iconos, foco) | `--acento` | `#7C93FF` | `#2E4BF0` |
| Botón principal | `--acento-fondo` | `#3F5CF5` | `#2E4BF0` |
| Texto sobre el botón | `--sobre-acento` | `#FFFFFF` | `#FFFFFF` |
| Segundo color | `--acento-2` | `#FF7A1A` | `#A84305` |
| Bien | `--ok` | `#3DDC97` | `#0A7350` |
| Aviso | `--aviso` | `#FFB020` | `#875500` |
| Error | `--error` | `#FF4D6D` | `#C8183C` |

Todas las combinaciones de texto sobre fondo y de texto sobre el botón principal pasan AA (4,5:1 o más).

## Tipografía

| Rol | Familia | Paquete | Licencia |
|---|---|---|---|
| Títulos | **Unbounded** | `@fontsource-variable/unbounded` | SIL Open Font License 1.1 (uso comercial libre; verificada en el `LICENSE` del paquete) |
| Texto | **Onest** | `@fontsource-variable/onest` | SIL Open Font License 1.1 (uso comercial libre; verificada en el `LICENSE` del paquete) |

Títulos en peso 600, espaciado -0.01em, en minúsculas normales (sin mayúsculas sostenidas).

## Forma

Radios 6px / 10px / 14px; botones con radio 8px. Duraciones 140ms / 240ms / 380ms con la curva `cubic-bezier(0.2, 0.9, 0.1, 1)`.

## Iconos

Duotono: trazo de 1,6 px más un relleno del mismo color al 16 %. Se leen rápido a 16 px y dan peso a la navegación.

## Las 3 animaciones

1. **Cifras que ruedan.** Al abrir Inicio, cada dígito de las cifras sube a su lugar uno detrás de otro, como un marcador que gira (transform y opacity, 300 ms por dígito, 30 ms entre uno y otro).
2. **Señal en vivo.** El indicador «en producción» emite ondas que se abren y se desvanecen (transform y opacity), como un punto de grabación.
3. **Encuadre.** Al pasar el mouse por una tarjeta, aparecen cuatro esquinas de cámara que se cierran sobre ella, como enfocar una toma (transform, 240 ms).

Todas usan solo `transform`/`translate` y `opacity`, duran entre 150 y 400 ms y se apagan con «reducir movimiento» del sistema. Excepción a propósito: los indicadores de trabajo en curso (el brillo de las barras de progreso y el punto «en vivo») se repiten en bucle mientras algo se está produciendo. Los cambios de color al pasar el mouse son fundidos de 150 ms, no movimiento.

## Capturas

| | Oscuro | Claro |
|---|---|---|
| Inicio | ![](capturas/inicio.png) | ![](capturas/inicio-claro.png) |
| Nuevo anuncio | ![](capturas/nuevo-anuncio.png) | ![](capturas/nuevo-anuncio-claro.png) |
| Anuncios de imagen | ![](capturas/anuncios-imagen.png) | ![](capturas/anuncios-imagen-claro.png) |
