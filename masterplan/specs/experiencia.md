# Spec · Experiencia (ola 3)

**Capacidad:** frontend · **Kit:** `masterplan:kit-frontend` · **Actualizado:** 2026-12-15

## Propósito
Que la app actual se pueda usar con teclado, diga la verdad cuando algo falla y cargue más rápido, antes de abrirla a clientes.

## Fuera de alcance
Rediseñar pantallas. La marca «Gala» de `DISENO.md` sigue igual.

## Requisitos

### UI-001 · Foco visible en todo control (cierra FE-001)
CUANDO una persona llega con el teclado a un control, EL SISTEMA DEBE mostrar un anillo de foco con contraste de al menos 3:1.
Verifica: recorrido con teclado en Usuarios, Chat de imágenes, Nuevo anuncio y Editor.

### UI-002 · Un error no se disfraza de vacío (cierra FE-002, FE-003 y FE-004)
SI una pantalla no puede cargar sus datos ENTONCES EL SISTEMA DEBE decir qué no cargó y ofrecer «Reintentar», sin mostrar el texto de lista vacía.
Verifica: prueba con la API fallando en Mis anuncios, Usuarios y la cuenta; al volver la API, «Reintentar» carga los datos.

### UI-003 · Saltar al contenido y mover el foco al navegar (cierra FE-005)
CUANDO cambia la pantalla, EL SISTEMA DEBE llevar el foco a su título; y al primer Tab, ofrecer «Saltar al contenido».
Verifica: prueba con Playwright en 5 rutas.

### UI-004 · Textos legibles (cierra FE-006)
EL SISTEMA DEBE mostrar todo texto informativo con contraste de al menos 4,5:1 en los dos temas.
Verifica: axe sin hallazgos de contraste en las pantallas del flujo principal, en claro y oscuro.

### UI-005 · La entrada usa la marca vigente (cierra FE-007)
EL SISTEMA DEBE mostrar `/entrar` con los colores y letras de «Gala» en los dos temas.
Verifica: captura en claro y oscuro; no queda ningún color de la marca anterior en la página.

### UI-006 · Carga inicial más ligera (cierra FE-008)
CUANDO se abre la app, EL SISTEMA DEBE descargar solo el código y las letras que usa la primera pantalla.
Verifica: el reporte del armado muestra menos KB iniciales que antes del cambio, con las dos cifras anotadas, y el chat de la oficina aparte.

### UI-007 · Pestañas e iconos accesibles (cierra FE-009 y FE-010)
EL SISTEMA DEBE anunciar cada pestaña con su panel y usar iconos del sistema con nombre legible, sin emojis como iconos.
Verifica: axe sin hallazgos de pestañas; las flechas, Inicio y Fin mueven la selección.

## Preguntas abiertas
Ninguna.
