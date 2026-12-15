---
# masterplan/DESIGN.md · Fase 3 · lo escribe masterplan:disenador.
# Es el DELTA sobre DISENO.md (marca «Gala», vigente, no se cambia). Los valores salen de app/src/estilos/tokens.css.
# Contraste WCAG 2.x calculado por programa el 2026-12-15 con la fórmula de luminancia relativa sobre los hex de DISENO.md (se redondea hacia abajo).
# Umbrales: texto normal >= 4.5, texto grande y componentes de interfaz >= 3. "X" marca lo que NO llega y qué se decidió.
version: 1
base: "DISENO.md (Gala)"
color:
  oscuro:               # tema predeterminado
    fondos: { fondo-1: "#121214", superficie-1: "#18181b", superficie-2: "#1f1f23", superficie-3: "#2b2b30" }
    pares:              # fondos en el orden fondo-1 / superficie-1 / superficie-2 / superficie-3
      - { token: texto-1, texto: "#f3eee3", contraste: [16.1, 15.3, 14.1, 12.1] }
      - { token: texto-2, texto: "#bdb6a8", contraste: [9.2, 8.7, 8.1, 6.9] }
      - { token: texto-3, texto: "#9e978a", contraste: [6.4, 6.1, 5.6, 4.8] }
      - { token: acento (oro como texto o icono), texto: "#d4b47c", contraste: [9.4, 8.9, 8.3, 7.1] }
      - { token: ok, texto: "#74c69d", contraste: [9.1, 8.6, 8.0, 6.9] }
      - { token: aviso, texto: "#f28c4b", contraste: [7.6, 7.2, 6.7, 5.7] }
      - { token: error, texto: "#f2716a", contraste: [6.5, 6.1, 5.7, 4.9] }
      - { token: cian (generando), texto: "#93a6cc", contraste: [7.6, 7.2, 6.7, 5.7] }
      - { token: texto-sobre-acento sobre acento-boton, texto: "#16161a", fondo: "#c9a66b", contraste: 7.8 }
    foco: { color: "#d4b47c", contra_fondo-1: 9.4 }
    borde_de_campo: { token: texto-3, color: "#9e978a", contra_superficie-2: 5.6 }
    boton_principal_contra_fondo-1: 8.1     # componente de interfaz
  claro:
    fondos: { fondo-1: "#fffdf8", superficie-1: "#fffefb", superficie-2: "#f4efe4", superficie-3: "#ece5d7" }
    pares:
      - { token: texto-1, texto: "#16161a", contraste: [17.7, 17.8, 15.7, 14.4] }
      - { token: texto-2, texto: "#4a463f", contraste: [9.2, 9.2, 8.1, 7.4] }
      - { token: texto-3, texto: "#6e6658", contraste: [5.5, 5.6, 4.9, 4.5] }       # en superficie-3 queda justo: solo para ayudas cortas
      - { token: acento (oro), texto: "#8a6a35", contraste: [4.9, 4.9, "4.3 X", "3.9 X"] }
      - { token: ok, texto: "#2f7a4f", contraste: [5.1, 5.1, 4.5, "4.1 X"] }
      - { token: aviso, texto: "#b5530e", contraste: [4.9, 4.9, "4.3 X", "3.9 X"] }
      - { token: error, texto: "#b3261e", contraste: [6.4, 6.4, 5.6, 5.2] }
      - { token: cian, texto: "#2b3a55", contraste: [11.2, 11.3, 9.9, 9.1] }
      - { token: texto-sobre-acento sobre acento-boton, texto: "#fffdf8", fondo: "#8a6a35", contraste: 4.9 }
    foco: { color: "#8a6a35", contra_fondo-1: 4.9 }
    borde_de_campo: { token: texto-3, color: "#6e6658", contra_superficie-2: 4.9 }
    boton_principal_contra_fondo-1: 4.9
  hallazgos_bajo_4_5:
    - "Claro: oro, aviso y ok como TEXTO sobre superficie-2 y superficie-3 no llegan a 4,5 (entre 3,9 y 4,3; ok sobre superficie-3 4,1). Regla nueva: en esas superficies el texto va en texto-1 y el color solo en el icono y el punto (>= 3, componente)."
    - "Los dos temas: borde-2 y borde-4 como único límite de un campo dan 2,1 a 2,6 contra superficie-2 (< 3). Regla nueva: los campos de la app de clientes llevan el borde en texto-3 (4,9 a 5,6)."
tipografia:             # sin cambios; la app de clientes carga solo dos familias
  titulos: { familia: "Bodoni Moda", respaldo: "Georgia, serif", pesos: [500], uso: "títulos y cifras de 20 px o más" }
  texto: { familia: "Jost", respaldo: "system-ui, sans-serif", pesos: [400, 500, 600] }
  mono: null            # Geist Mono no se carga en la app de clientes (solo lo usa el editor)
  escala_px: [11, 12, 13, 14, 15, 17, 20, 24, 30, 42, 58]
  interlineado: { titulos: 1.15, texto: 1.55 }
  medidaMaxima: "68ch"
  cifras: "font-variant-numeric: tabular-nums en créditos, cantidades y tiempos"
espacio: { base: 4, pasos: [4, 8, 12, 16, 20, 24, 32, 40, 48, 64], entre_bloques_min: 24 }
radio: { control: 0, tarjeta: 2, circulo: "50%" }
sombra: { usar: "--sombra-1 a --sombra-3 y --sombra-flotante de tokens.css; la profundidad sale del filete" }
motion:
  duracion: { rapido: 150, medio: 260, lento: 400, escalon: 60 }
  curva: { salida: "cubic-bezier(0.22, 0.61, 0.36, 1)", entrada: "cubic-bezier(0.64, 0, 0.78, 0)", suave: "cubic-bezier(0.4, 0, 0.2, 1)" }
  reducido: "prefers-reduced-motion: duraciones de 1 ms, sin latido ni barrido; el avance se dice con texto y cifra"
rendimiento:           # medido en móvil, en la pantalla de inicio y en /video/nuevo
  LCP_ms: 2500
  INP_ms: 200
  CLS: 0.1
  jsInicial_kb_gzip: 140   # app pequeña y nueva; menos que el objetivo base de 170 porque el flujo es corto
---

# Sistema visual · Kads Studio para clientes (delta sobre «Gala»)

## Dirección
**Sereno y claro como una etiqueta de precio bien impresa.** Se conserva «Gala» tal cual: marfil y grafito, oro viejo, filetes, esquinas rectas. Referencia: el mostrador de una casa de moda, donde antes de firmar te muestran la cuenta en una tarjeta limpia, sin letra chica. Lo que distingue a esta app de un panel genérico de IA: el dinero se trata con ceremonia. Cada costo es una cifra en Bodoni con su filete, nunca un número perdido en un botón.
Le habla a dueños y dueñas de tiendas en línea de Latinoamérica que pagan con su propio dinero y miran desde el celular: la cuenta se ve antes de cada «sí», y un trabajo largo se ve calmado, no como una barra ansiosa.

## Qué se reutiliza de DISENO.md
Sin cambios: colores, tipografía, escala, esquinas, espacio, sombras, movimiento, logo y las reglas 1 a 9 («Reglas que no se rompen»). Piezas de `app/src/componentes/index.js`: `Boton`, `Tarjeta`, `Insignia`, `PuntoEstado`, `Chip`, `BarraDeProgreso`, `Pestanas`, `Modal`, `Interruptor`, `CampoTexto`, `AreaTexto`, `Selector`, `EstadoVacio`, `Esqueleto`, `Avisos`, `VistaPrevia`, `CabeceraPagina`, `Seccion`, `Logo`. `CostoAnuncio` y `SaldoSemaforo` de la app actual miden en otra unidad y dependen de ella: no se llevan; se reemplazan por las piezas nuevas de abajo.
Cambios de regla, solo para la app de clientes: (1) campos con borde en `--texto-3`; (2) en tema claro, sin oro ni estados como texto sobre `--superficie-2` y `--superficie-3`; (3) un solo botón `marca` por pantalla, y es el de «Aceptar»; (4) los costos de cada pieza se muestran en créditos; el precio de planes y recargas, en dinero con su moneda cuando se decida.

## Color
Lo mismo que Gala: el oro es marca y acción, nunca avisa. Lo que significa cada color aquí: oro = aceptar, elegido, avance; azul tinta (`--cian`) = preparando o en marcha; verde = listo o devuelto; naranja (`--aviso`) = sin saldo, pausado, revisar; rojo = falló. «Incierto» usa aviso (no error), porque aún no se sabe. Todo estado va con icono y texto. La tabla de pares de arriba es la fuente; no se usa ningún par que no esté ahí.

## Tipografía
Bodoni Moda para el título de pantalla y las cifras grandes (el costo, el saldo, el precio del plan). Jost para todo lo demás, también los botones y las etiquetas de estado. Fuentes propias de la app, con `font-display: swap` y subconjunto latino. Cifras con `tabular-nums` para que los créditos no salten al cambiar. Números con punto de miles («1.250 créditos»).

## Espacio y ritmo
Entre bloques, 24 o más; dentro de una tarjeta, 16 a 20. En celular el margen lateral baja a 16 (`--gutter`). La tarjeta de costo respira: 24 de relleno y 32 de separación arriba y abajo.

## Forma y profundidad
Tarjetas a 2 px y filete `--borde-1`. Solo se eleva el menú flotante, el modal y la barra fija de aceptación en celular (`--sombra-flotante`). Nada más lleva sombra.

## Movimiento
Entrada escalonada al cambiar de pantalla (solo en las de primer nivel). El latido de `PuntoEstado` solo mientras un trabajo corre. La cifra del saldo cambia con un fundido de 150 ms, sin contar hacia arriba. Con movimiento reducido el avance se entiende igual por el texto de etapa.

## Componentes nuevos
Todos entran a `componentes/` y al catálogo `#/componentes`. Estados comunes a todos: reposo, hover, foco (anillo de oro, 2 px, `--anillo-foco`), activo, deshabilitado (`--texto-4`, con el motivo escrito al lado), cargando (esqueleto o giro más texto).

| Componente | Variantes | Estados propios y notas |
|---|---|---|
| `CostoYAceptacion` | normal, barra fija en celular, rehacer una toma | Contiene: qué se va a hacer, costo en créditos (Bodoni 30), saldo antes y después, «vale hasta las {hora}» (cotización de 15 min), botón `marca`. Estados: **cotizando** (esqueleto de la cifra), **lista**, **vencida** («Esta cotización venció» + «Cotizar de nuevo»), **sin saldo** (cifra en `--aviso`, botón principal pasa a «Recargar», debajo «Cambiar de plan»), **pausada** (botón deshabilitado + texto del motivo), **aceptando** (botón cargando, un solo envío), **rechazada por contenido** (aviso rojo con la razón; no se cobró). |
| `SaldoCreditos` | barra superior (compacta), tarjeta grande, línea de movimientos | Dos cifras: créditos del plan (vencen con el mes) y recargas (sin vencimiento mientras la cuenta esté activa). **Bajo** (aviso, con «Recargar»), **en cero**, **cargando** (esqueleto), **error** («No pudimos leer tu saldo» + «Reintentar»; nunca se muestra 0 por error). Cada movimiento: fecha, motivo, créditos con signo (+ y − además del color). |
| `AvanceTrabajo` | fila (listas), detalle (con etapas), mínimo (barra superior) | Estados: **en fila**, **preparando**, **en marcha** (etapa y «{n} de {total} piezas», latido oro), **esperando tu revisión** (icono de mano, borde oro), **listo**, **falló con devolución**, **cancelado**, **incierto**, **pausado por Kads**. Un `aria-live="polite"` anuncia el cambio de etapa, no cada porcentaje. Retraso máximo de datos: 10 s. Siempre dice si seguirá aunque cierres la página. |
| `TarjetaPlan` | normal, recomendado, actual | Nombre (Bodoni 24), precio como `{precio}` (aún sin moneda), créditos del mes, lista de lo que incluye. Estados: reposo, hover (filete a `--borde-3`), foco, **elegido** (borde y marca de oro, `aria-pressed`), **plan actual** (insignia, botón deshabilitado), **cargando pago**, **error de pago**. Los planes van en lista horizontal con una tarjeta destacada y las demás más calladas, no tres cajas iguales. |
| `RevisionImagenes` | rejilla de tomas, vista grande | Cada toma: miniatura, número, «Aprobar», «Rehacer esta toma (+{n} créditos)». Estados de toma: **generando**, **lista**, **aprobada**, **rechazada por contenido**, **falló y se devolvió**. Barra de decisión fija: «Aprobar todas y producir los videos» (usa `CostoYAceptacion` si pide créditos nuevos). Vista grande con flechas del teclado. |
| `EstadoIncierto` | en tarjeta, en fila | Icono de reloj, `--aviso`. Dice qué pasó, que no se repite solo, que los créditos siguen reservados y no se cobran dos veces, el identificador del error y cuándo vuelves a saber. Sin botón de repetir. Botón secundario «Ver el estado» y enlace «Copiar identificador». |
| `AvisoGlobal` | pausa de Kads, saldo bajo, términos nuevos | Franja bajo la barra, `--aviso` con icono; texto en `--texto-1` (cumple en claro). Se puede cerrar solo si no bloquea. |

Reglas de uso: en pantallas con costo, `CostoYAceptacion` es lo único con `variante="marca"`. `AvanceTrabajo` no usa barra de porcentaje cuando no hay un número real: usa etapas con texto.

## Iconos e imágenes
Lucide, el mismo juego de la app (ya usado por `Insignia`); 16 px en línea, 20 px en botones, siempre con nombre legible. Ningún emoji como icono. Las miniaturas del anuncio son lo que más color tiene: se enmarcan con filete, sin sombra, y con `width` y `height` explícitos y `loading="lazy"` bajo el primer pliegue (CLS). Las imágenes de producto se muestran desde enlaces temporales; si el enlace venció, se pide otro sin recargar la pantalla.

## No usar
- Degradado violeta a azul, brillos de «IA», chispas decorativas o el icono de varita para generar.
- Tres tarjetas iguales en fila para los planes; un plan destacado y los demás en calma.
- Mostrar un costo solo dentro de un botón; el costo siempre va en su tarjeta, antes del botón.
- Texto de «créditos gratis», «ahorra hasta» o precios inventados; cifras sin fuente en pantalla.
- Mostrar 0 créditos o una lista vacía cuando lo que pasó es un error de carga.
- Una barra de porcentaje inventada para un trabajo que no informa porcentaje; contar «casi listo».
- Spinner suelto sin texto y sin decir si puedes cerrar la página.
- Oro, aviso u ok como texto sobre `--superficie-2` o `--superficie-3` en tema claro.
- Bordes de campo en `--borde-2` o `--borde-4` como único límite (no llegan a 3:1).
- Alertas modales para avisos que se pueden leer en la página; `confirm()` del navegador.
- Hero centrado con dos botones sin contexto en la entrada; la entrada dice qué haces, cuánto cuesta producir y qué pasa después.
- Nombrar la pasarela, mostrar una moneda o un logo de tarjeta mientras no estén decididos.
- Insignias de «Premium», «Pro» o medallas; el estado del plan se dice con palabras.

## Presupuestos de rendimiento
Móvil de gama media con red 4G lenta, pantalla de inicio y `/video/nuevo`.

| Métrica | Presupuesto | Cómo se mide |
|---|---|---|
| LCP | < 2,5 s | Lighthouse móvil en CI y datos de campo |
| INP | < 200 ms (el «Aceptar» responde en < 100 ms con su estado cargando) | Lighthouse y datos de campo |
| CLS | < 0,1; las cifras de saldo y costo reservan su alto | Lighthouse |
| JS inicial | 140 KB gzip; Remotion y el reproductor solo al abrir un video | Reporte del build |
| Fuentes | 2 familias, subconjunto latino, `font-display: swap` | Revisión |
| Imágenes | WebP o AVIF, tamaños explícitos, miniaturas de hasta 480 px de ancho en listas | Revisión |
| Subidas | Directas al almacén con barra de progreso; nunca por la función web | Prueba con 20 MB |

Contraste, foco, objetivo táctil de 44 px (`--tactil`) y `prefers-reduced-motion` se verifican con axe y Playwright en la fase 7, en los dos temas, sobre las rutas de `EXPERIENCE.md`.
