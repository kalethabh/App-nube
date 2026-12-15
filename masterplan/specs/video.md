# Spec · Anuncios de video

**Capacidad:** video · **Kit:** `masterplan:kit-ia-media`, `masterplan:kit-trabajos` · **Actualizado:** 2026-12-15

## Propósito
Guion, producción y entrega en los estilos iniciales: Realista con narrador, Claymation y UGC.

## Fuera de alcance
Los demás estilos, Agregar, Clonar, Más ganchos, Cambiar producto, Sketch, Escalar y el Editor completo.

## Requisitos

### VID-001 · Guion antes de producir
CUANDO la persona elige producto y estilo, EL SISTEMA DEBE escribir un guion editable y mostrarlo antes de cotizar la producción.
Verifica: prueba de punta a punta; ningún pedido de imagen, voz o video sale antes de aceptar.

### VID-002 · Mismo resultado que la app actual
EL SISTEMA DEBE producir con el mismo motor (`produccion/` y `remotion/`) y las mismas skills que usa la app, sin una copia aparte.
Verifica: el mismo proyecto de prueba, con proveedor simulado, da en la Mac y en la máquina temporal un MP4 de igual duración, tamaño de cuadro y número de tomas.

### VID-003 · Revisar las imágenes antes de pagar los videos
CUANDO están listas las imágenes de las tomas, EL SISTEMA DEBE mostrarlas y esperar el visto bueno antes de pedir los clips, salvo que la persona haya elegido «Hacerlo todo».
Verifica: sin visto bueno no hay pedidos de video; la máquina se cierra durante la espera; a los 7 días sin respuesta se cancela y se devuelve lo no usado.

### VID-004 · Memoria suficiente
CUANDO monta un video, EL SISTEMA DEBE usar una máquina con al menos 8 GB.
Verifica: el montaje de referencia que usó 5,0 GB termina; si falta memoria, el trabajo da `SIN_MEMORIA` y devuelve los créditos.

### VID-005 · Entrega
CUANDO termina, EL SISTEMA DEBE entregar un MP4 vertical de 1080×1920 que se puede ver y descargar, y avisar por correo.
Verifica: prueba con el video real del estilo; `ffprobe` confirma medidas, audio y duración.

### VID-006 · Rehacer una toma
CUANDO la persona pide rehacer una toma, EL SISTEMA DEBE mostrar el costo solo de esa toma y reutilizar las demás.
Verifica: rehacer 1 de 6 hace un pedido al proveedor simulado.

### VID-007 · Costo conocido antes de abrir un estilo
EL SISTEMA DEBE ofrecer un estilo a clientes solo cuando tenga al menos 10 producciones reales medidas con su costo y tasa de fallas.
Verifica: el catálogo de estilos marca `abierto` solo si existe esa medición; el dueño la ve en su panel.

## Preguntas abiertas
Ninguna.
