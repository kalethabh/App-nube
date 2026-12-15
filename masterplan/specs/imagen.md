# Spec · Anuncios de imagen

**Capacidad:** ia-media · **Kit:** `masterplan:kit-ia-media` · **Actualizado:** 2026-12-15

## Propósito
Que un cliente nuevo pase de una foto de producto a un anuncio descargable.

## Fuera de alcance
Editor por capas, Inspiración, TrendTrack, Google Flow, «Desde la Fábrica» y el Chat de imágenes: siguen en la app actual.

## Requisitos

### IMG-001 · Pedir un anuncio
CUANDO la persona elige producto, formato y cantidad (1 a 4), EL SISTEMA DEBE mostrar el costo y lo que va a generar antes de aceptar.
Verifica: prueba de punta a punta con proveedor simulado.

### IMG-002 · Fiel al producto
CUANDO genera una imagen, EL SISTEMA DEBE usar las fotos reales del producto y los datos que la persona escribió, sin inventar precios, cifras ni registros sanitarios.
Verifica: 10 productos de prueba; ningún texto contiene un número que no esté en sus datos.

### IMG-003 · Entrega
CUANDO una imagen está lista, EL SISTEMA DEBE mostrarla, dejarla descargar y decir cuántos créditos costó.
Verifica: prueba de punta a punta.

### IMG-004 · Falla parcial
SI algunas imágenes del pedido fallan ENTONCES EL SISTEMA DEBE entregar las buenas, devolver los créditos de las otras y explicar la causa.
Verifica: 4 pedidas con 1 rechazada; se cobran 3.

## Preguntas abiertas
Ninguna.
