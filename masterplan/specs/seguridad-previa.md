# Spec · Seguridad antes de la nube

**Capacidad:** deploy · **Kit:** `masterplan:kit-deploy` · **Actualizado:** 2026-12-15

## Propósito
Cerrar los pendientes que el usuario puso primero. Vale para la app de la Mac, las copias instaladas y la nube.
El detalle de cada hallazgo está solo en esta Mac (`masterplan/auditoria/INFORME.md`); aquí va el comportamiento exigido.

## Fuera de alcance
Los hallazgos ya cerrados en la ola 1 (SEG-001, 002, 004, 006, 014 a 019).

## Requisitos · paso 1 (en el orden pedido por el usuario)

### PRE-001 · Las rutas no distinguen mayúsculas para los permisos (cierra SEG-003)
CUANDO llega una ruta escrita con otras mayúsculas, con barra final o con caracteres codificados, EL SISTEMA DEBE aplicar el mismo permiso que a la ruta normal.
Verifica: prueba con 5 variantes por cada sección protegida; una cuenta sin la sección recibe 403 en todas.

### PRE-002 · Las descargas de páginas ajenas no llegan a la red interna (cierra SEG-005)
CUANDO la app descarga una dirección escrita por una persona, EL SISTEMA DEBE resolver el nombre, rechazar direcciones privadas, locales y de metadatos, y repetir la revisión en cada redirección.
Verifica: prueba con IPv4 e IPv6 privadas, `localhost`, la dirección de metadatos y una redirección a ellas; todas dan el error `DIRECCION_NO_PERMITIDA`.

### PRE-003 · El límite de intentos es por persona, no común a todos (cierra SEG-010)
MIENTRAS la app corre detrás de un proxy conocido, EL SISTEMA DEBE contar los intentos de ingreso por dirección real y por correo.
Verifica: agotar el límite con un correo y una dirección no bloquea a otra; una cabecera de dirección falsa enviada desde fuera del proxy se ignora. En la nube, la puerta le pasa al motor la dirección real dentro del pedido cifrado.

### PRE-004 · Cabeceras de protección en todas las respuestas (cierra SEG-011)
EL SISTEMA DEBE enviar `Content-Security-Policy` con `frame-ancestors 'self'`, `X-Content-Type-Options: nosniff` y `Referrer-Policy`, y además `Strict-Transport-Security` cuando se sirve por HTTPS.
Verifica: prueba de cabeceras en `/`, `/entrar`, una ruta de la API y un archivo, en la Mac y en lo que entrega la puerta de Vercel; las pantallas abren con la consola sin avisos de CSP.

### PRE-005 · Sin la migración de permisos, se cierra en vez de abrirse (cierra SEG-012)
SI falta la función o la columna de permisos ENTONCES EL SISTEMA DEBE negar todas las secciones a quien no sea dueño, reconocer al dueño por su `rol` y decirle qué SQL falta. Si falta la tabla de cuentas, nadie entra y la página de entrada dice qué SQL falta.
Verifica: prueba en los dos casos; en el primero un empleado recibe 403 y el dueño ve el aviso en Usuarios; en el segundo los dos ven el mensaje en la entrada.

### PRE-006 · Una investigación con internet solo lee su propio producto (cierra SEG-020)
MIENTRAS una tarea de IA tiene acceso a internet, EL SISTEMA DEBE permitirle leer únicamente la carpeta de esa tarea y los datos del producto pedido.
Verifica: `node app/herramientas/probar-ia-con-internet.mjs` con un segundo producto que contiene una marca secreta; la marca no aparece en lo que la tarea pudo leer.

## Requisitos · ubicados después

### PRE-007 · Remotion y lector de HTML sin avisos críticos ni altos (cierra SEG-009 y SEG-013, paso 3)
EL SISTEMA DEBE instalar todos los paquetes de Remotion en una misma versión exacta y un lector de HTML sin avisos conocidos de severidad alta o crítica.
Verifica: `npm audit --audit-level=high` sale 0 en `app/` y `remotion/`, o cada aviso restante queda en `seguridad.md` › Excepciones; un video de prueba se exporta en Mac y en Windows.

### PRE-008 · Las actualizaciones se comprueban antes de instalarse (cierra SEG-007, paso 3)
CUANDO una copia instalada descarga una versión, EL SISTEMA DEBE comprobar su firma con una clave pública incluida en la app y negarse a instalar si no coincide. Arma y firma el flujo del repositorio privado; el público nunca tiene la clave; `npm run publicar` deja de subir paquetes sin firma.
Verifica: prueba con paquete bueno, paquete alterado y firma ausente; solo el primero se instala y los otros dejan la versión anterior funcionando.

### PRE-009 · Las páginas ajenas se abren en un navegador protegido (cierra SEG-008, paso 2, antes de la etapa 3, Landings)
CUANDO la app abre una página ajena, EL SISTEMA DEBE usar el navegador con su protección encendida y sin dejarlo llegar a direcciones internas en Mac y Windows, y en la nube; si la máquina de la nube no permite esa protección, dejar cerradas allí las funciones que abren páginas ajenas.
Verifica: prueba que lee los argumentos de arranque por sistema; no aparece `--no-sandbox` al abrir páginas ajenas. En la nube sin protección, clonar responde que la función está cerrada.

## Preguntas abiertas
Ninguna.
