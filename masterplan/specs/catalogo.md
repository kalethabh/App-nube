# Spec · Catálogo y archivos

**Capacidad:** archivos · **Kit:** `masterplan:kit-media`, `masterplan:kit-datos` · **Actualizado:** 2026-12-15

## Propósito
Los productos, fotos y piezas terminadas de cada negocio.

## Fuera de alcance
Biblioteca compartida con IA-VID-AUTOMATIC, importar desde Shopify y carpetas sincronizadas: siguen solo en la app actual.

## Requisitos

### FILE-001 · Crear un producto
CUANDO una persona guarda un producto con nombre, descripción y al menos una foto, EL SISTEMA DEBE crearlo en su negocio y mostrarlo en la lista.
Verifica: prueba de punta a punta desde una cuenta nueva.

### FILE-002 · Subir directo y con límites
CUANDO una persona sube una foto, EL SISTEMA DEBE aceptar JPG, PNG o WebP de hasta 20 MB, con un enlace de subida de un solo uso dentro de la carpeta de su negocio.
Verifica: otro tipo, otro tamaño u otra carpeta se rechazan aunque la extensión diga JPG.

### FILE-003 · Revisar lo subido
CUANDO termina una subida, EL SISTEMA DEBE leer el archivo, confirmar que es una imagen, quitar los datos ocultos de ubicación y solo entonces permitir usarlo.
Verifica: un HTML con nombre `.jpg` queda `rechazado`; una foto con ubicación queda sin ella.

### FILE-004 · Descargar lo terminado
CUANDO una persona descarga una pieza, EL SISTEMA DEBE entregar el archivo original con un nombre entendible y sin pasar por la función web.
Verifica: un MP4 de 100 MB se descarga completo y su huella coincide.

### FILE-005 · Papelera de 30 días
CUANDO alguien borra un producto o una pieza, EL SISTEMA DEBE poder recuperarlo durante 30 días y después borrarlo con sus archivos.
Verifica: prueba con reloj adelantado.

### FILE-006 · Copia de lo pagado
CUANDO una pieza queda lista, EL SISTEMA DEBE copiarla a un segundo almacén antes de 24 horas, porque el respaldo de la base no incluye archivos.
Verifica: el panel del dueño muestra 0 piezas listas con más de 24 horas sin copia; una restauración de prueba devuelve 3 piezas idénticas.

### FILE-007 · Borrar archivos de paso
EL SISTEMA DEBE borrar los archivos intermedios de un trabajo 30 días después de terminarlo. Hasta entonces se puede rehacer una toma.
Verifica: prueba con reloj adelantado.

## Preguntas abiertas
Ninguna.
