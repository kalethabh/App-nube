# Estilo de los entregables · Ecomm X

Los entregables se ven como un reporte de un operador que muestra números: fondo negro con un brillo bronce en la esquina superior derecha, un solo acento ámbar, texto crema y títulos gruesos y apretados. La plantilla de referencia es `../assets/plantilla-entregable.html`: copia su `<style>` completo y sus componentes.

## Paleta

| Rol | Oscuro (pantalla) | Claro (imprimir, laboratorio) | Uso |
|---|---|---|---|
| Fondo | `#0A0908` + brillo bronce | `#F6F2E9` | ~70 % de la página |
| Superficie (tarjetas) | `#13110F` | `#FFFCF6` | Tarjetas, métricas, tablas |
| Línea | `#2B251D` | `#DDD3C2` | Bordes de 1 px y separadores |
| Borde de píldora | `#4A3A22` | `#CDBB98` | Filtros sin seleccionar |
| Texto principal | Crema `#F6F2E9` (nunca blanco puro) | Tinta `#14110B` | Títulos y cuerpo |
| Texto secundario | Gris cálido `#A39E95` | `#5B5F6A` | Bajadas, metadatos, notas |
| Acento | Ámbar `#F1B24A` | Ámbar `#F1B24A` en rellenos; `#8A5300` en texto | Máximo ~10 % de la página |
| Datos | Verde `#4ADE80`, rojo `#F87171` | `#15803D`, `#B91C1C` | Solo saturación, márgenes y pérdidas |

## Reglas

1. **El ámbar significa "esto es lo importante".** Una palabra o frase por título, el filtro activo, la píldora de la mejor oportunidad, el borde de la tarjeta correcta, la columna "qué haces" de las tablas. Si dos cosas compiten en ámbar, ninguna gana.
2. **No agregues otro color de marca.** Verde y rojo existen solo para datos (saturación baja o alta, ganancia o pérdida).
3. **Títulos:** Inter 800, interlineado 1,02, espaciado -0,045 em, en minúsculas normales (como una frase). El título es el hallazgo con su cifra: "11 de 34 productos no tienen competencia visible en español", nunca "Resultados del análisis".
4. **Etiqueta encima del título:** 13 px, 700, mayúsculas, espaciado 0,2 em, en ámbar, formato `PASO · TEMA`.
5. **Fila de métricas bajo la bajada:** número grande en crema (800) + etiqueta en gris.
6. **Filtros en píldora:** el activo relleno de ámbar con texto tinta; el resto con borde bronce. Cada filtro muestra su conteo entre paréntesis.
7. **Tarjetas:** superficie oscura, borde de 1 px, radio 16 px, miniatura a la izquierda con radio 12 px, línea de metadatos (`#1 · Marca · Mercado (moneda)`), título grueso, píldora de estado y una línea gris de razón.
8. **Alineación a la izquierda.** Nada centrado salvo fórmulas. Deja aire: el espacio vacío es parte de la marca.
9. **Marca de cabecera:** "ECOMM" en crema y la "X" en degradado dorado, con una línea pequeña debajo en mayúsculas espaciadas (la línea de negocio). No inventes un isotipo.
10. **Dato e Inferencia** como etiquetas pequeñas al inicio del párrafo.
11. **Inglés con traducción:** el texto original en cursiva y la traducción debajo en gris.
12. **Pie de página:** fuentes con link, créditos usados y fecha de corte.
13. **Voz:** frases cortas, cifras reales, sin emojis, sin signos de exclamación, sin superlativos vacíos.

## Tema claro

Para el brief del laboratorio o cualquier documento que se imprima, usa `<body class="claro">`: mismo sistema, fondo crema, texto tinta y ámbar oscurecido para el texto. No mezcles temas en una misma página.

## Página viva

Cuando un paso tiene varias etapas (la investigación de 6 etapas), usa una sola página que crece: cada etapa es una sección con su `h2`, y se republica el mismo artifact al terminar cada etapa. Así el usuario tiene un solo link por producto.
