# Contexto · Plataforma

Dueño: `plataforma`. Alcance: Arranque, Ajustes, cuentas y acceso, Actualizar, instaladores, despliegue y extensión.
Lo escribe solo el chat AG-plataforma. Cada entrada nueva va arriba, con fecha: qué quedó terminado, cómo se probó y sus
límites (simulado o probado en la Mac), PR, pendientes reales y siguiente paso.
Entradas traídas de `CONTEXTO-PROYECTO.md` el 2026-12-01 sin cambiarles una palabra, en su orden original (lo más nuevo arriba).

---

## 2026-12-04 · Versión pública 2026-12-04a y aviso a kads-studio al fusionar

- **Publicada v2026-12-04a** en kalethabh/kads-studio (PR #331: VERSION 2026-12-01h → 2026-12-04a y CAMBIOS.md con
  esa versión; luego se disparó `publicar-solo.yml` a mano). Pedido explícito de Kaleth.
- **Por qué no salía sola:** el cron «cada 10 minutos» de `publicar-solo.yml` GitHub lo corre 1 a 3 veces al día
  (el 2026-12-04 no corrió entre 10:09 y 18:25 UTC).
- **Arreglo:** `.github/workflows/avisar-publicacion.yml` en App-nube: en cada push a main (sin contar anuncios,
  contexto, diseño ni trabajo interno) dispara `publicar-solo.yml` de kads-studio. Necesita el secreto
  `KADS_STUDIO_TOKEN` (token fine-grained, solo kads-studio, «Actions: Read and write»); sin él no hace nada y no
  falla. **Pendiente:** que Kaleth cree el token y lo guarde.

---

## 2026-12-04 · La app ya no pide recargar en bucle en otra Mac (rama `ag/plataforma/recarga-sola`)

**Problema que contó el usuario:** en el otro Mac, la app pide actualizar «en cualquier momento, en cualquier
pantalla» y se recarga; a los pocos segundos otra vez.

**Causa (la más probable, no vista en esa Mac):** `lib/interfaz.js` mira cada 30 s si algún archivo de `app/src`,
`public/`, `index.html` o `vite.config.js` es más nuevo que `dist/index.html`. Si hay archivos con fecha «del
futuro» (un zip descomprimido en otro huso horario, o el reloj movido), eso es cierto siempre: arma de nuevo cada
30 s, `servidor.interfaz.armada` cambia y `marco/Actualizaciones.jsx` abre «Preparando la pantalla nueva…» y
«Pantalla nueva disponible · Recargar» una y otra vez (cada armado es una clave nueva, así que «Después» no lo calla).
`pantallaSinArmar` del botón Actualizar tampoco se apagaba nunca.

**Arreglo:** después de cada armado se anota en `dist/.firma-fuentes.json` la firma de los archivos (ruta, tamaño y
fecha de cada uno) y la fecha del armado. La interfaz solo está vieja si la firma cambió. Sin firma de ese armado (lo
hizo el lanzador, que vacía `dist/`), se usa la regla de fechas sin contar las de más de 2 min en el futuro, y si
sale al día se anota la firma de ese momento. `rearmarInterfaz` ahora corre el build en `FUENTES_RAIZ` (igual a `app/`;
cambia solo en la prueba). No cambió la pantalla.

**Pruebas (modo prueba):** `node app/herramientas/probar-interfaz-firma.mjs` 13/13 (archivos 5 h en el futuro: no
pide armar; un cambio real sí se nota y después de armar queda al día; fechas normales como siempre; lanzador que
vacía dist). `HUMO_SIN_ANUNCIO=1 node app/herramientas/prueba-humo.mjs` 86/86. `probar-avisos-actualizaciones-ui.mjs`
no corre en la nube (falla igual en main: le faltan rutas del entorno de la Mac). **Límite:** no se vio la Mac
afectada; si el aviso sigue, pedir una foto del título de la ventana.

---

## 2026-12-04 · Tarjeta «Apify» en Ajustes › Conexiones (rama `ag/plataforma/tarjeta-apify`)

**Pedido del usuario (2026-12-04, punto 1 de «conectar Apify a la Investigación»):** en Ajustes, una tarjeta «Apify»
para pegar el token (va al .env, nunca vuelve al navegador), con «Probar conexión» y el saldo si la API lo da. La
conexión con Reddit (actor, costo antes de gastar, hallazgos) es de AG-investigacion, en otro hilo.

**Qué quedó:**
- `lib/claves.js`: `CLAVES.apify = { variable: 'APIFY_TOKEN', nombre: 'Apify' }` (se guarda, limpia y valida como las
  demás; «Bearer» y «APIFY_TOKEN=» delante se quitan). `cuentaApify(token)` hace dos consultas gratis: `GET /v2/users/me`
  (el plan) y `GET /v2/users/me/limits` (`current.monthlyUsageUsd` y `limits.maxMonthlyUsageUsd` → usado, tope,
  restante y cuándo se renueva). Si el saldo no se deja leer, el token igual cuenta como bueno. **Exporta
  `saldoApify({ fresco })`** (caché 60 s) para que Investigación muestre lo que queda antes de pedir el sí. Nunca sale
  el usuario, el correo ni el token: solo plan y dólares. `APIFY_API_BASE` en el entorno apunta a un Apify simulado.
- En `ANUNCIOS_MODO_PRUEBA=1` sin `APIFY_API_BASE`, Probar y el saldo responden simulados (plan Free, US$ 0,42 de
  US$ 5,00) y lo dicen, como Telegram y Meta.
- `rutas/claves.js`: `POST /api/claves/probar { cual: 'apify' }` devuelve también `saldoApify`; nueva
  `GET /api/apify/saldo[?fresco=1]` (solo desde la app). `rutas/estado.js`: `/api/estado` → `claves` ahora trae
  también `metaAds`, `telegram` y `apify` (sí/no). Arreglo de paso: la tarjeta de S.E.P y Telegram leían
  `claves.metaAds`/`claves.telegram` y siempre salía «Falta».
- Pantalla: `ClaveApify` + `SaldoApify` en `pantallas/ajustes/Conexiones.jsx`, bloque «Investigación: Apify (Reddit)»
  después de Voz, con «Cómo saco mi token de Apify (3 pasos)». `ENLACES_CLAVE.apify` y `apiAjustes.saldoApify` en
  `datos.js`. En `ajustes.css`, al final: en pantallas de 900 px o menos el texto del saldo (kie y Apify) ya no se
  aprieta en una columna.

**Pruebas (modo prueba):** `node app/herramientas/probar-apify-clave.mjs` 24/24 (Apify simulado: con saldo, sin saldo
legible, token malo, sin token, sin conexión; el .env de prueba queda igual salvo la línea nueva; la respuesta no trae
el token; solo GET de la cuenta, ningún actor). `HUMO_SIN_ANUNCIO=1 node app/herramientas/prueba-humo.mjs` 86/86. Build
OK. Capturas en la carpeta del proyecto `plataforma/tarjeta-apify/` (oscuro, claro y celular). **Límite:** no probado
con un token real de Apify (las dos rutas de la API se tomaron de su documentación oficial).

**Para AG-investigacion:** `import { leerClave, saldoApify } from '../lib/claves.js'`; el token es
`leerClave('APIFY_TOKEN')` (solo en el servidor). Sin token → `saldoApify()` da `{ ok: false, motivo: 'sin-clave' }`.

---

## 2026-12-03 · Inicio avisa en una sola tarjeta qué conexiones faltan (rama `ag/plataforma/tarjeta-conexiones`)

**Pedido del usuario (2026-12-03):** «que la app avise en una sola tarjeta qué conexiones faltan en mi Mac (kie.ai,
ElevenLabs, IA) con el botón para arreglar cada una».

**Qué quedó:** `app/src/pantallas/inicio/ConexionesFaltantes.jsx`, arriba en Inicio (antes del aviso de cuentas). Solo
aparece si falta algo; con todo conectado no se ve. Una fila por lo que falta, con su botón:
- kie.ai / ElevenLabs sin clave → «Poner la clave» (lleva a `#/ajustes?seccion=conexiones`).
- Tu IA sin elegir → «Elegir mi IA» (a Conexiones); sin instalar → «Instalar» (`motor.instalar()`, el mismo de Ajustes);
  versión vieja de Codex → «Actualizar»; sin sesión → «Iniciar sesión» (`motor.iniciarSesion()`); instalando → botón
  cargando.
- Detección: la misma que el pie del menú (`/api/estado` → `claves.kie|elevenlabs` en sí/no, y `useMotor()`). No lee
  ninguna clave. Mientras se revisa no marca «falta». Se pone al día sola al guardar una clave (`useAlCambiarConexiones`).
- Se muestra a quien ve las conexiones del pie del menú (`tienePermiso(cuenta, 'saldo')`); el servidor sigue protegiendo
  las claves.
- Estilos `.ini-faltan*` en `inicio.css` con los tokens de la marca Corte (borde de error suave, botones primarios lima).

**Pruebas (modo prueba, respuestas simuladas en el navegador):** `node app/herramientas/probar-conexiones-faltantes.cjs`
7/7 (faltan las tres en oscuro y claro, solo sesión, sin IA elegida, todo conectado sin tarjeta, 390 px sin desborde en
los dos temas); build OK. **Límite:** no probado en la Mac del usuario con sus claves reales.

**Decisión simple tomada:** «Poner la clave» abre Ajustes › Conexiones (no baja hasta el campo exacto); las imágenes con
ChatGPT/Gemini no entran en la tarjeta porque el pedido nombró solo kie.ai, ElevenLabs y la IA.

---

## 2026-12-02 · Decisión: Kads se queda local en la Mac (registrado por AG-contexto, pedido del usuario)

**Decisión del usuario (2026-12-02):** por ahora Kads se queda **local en su Mac**, sin Vercel, sin Supabase y sin Google.
Se canceló el encargo de Vercel de AG-plataforma: no se construye nada, no se crean cuentas y no se gasta nada.
**No se borra** lo que ya está en `deploy/` (`VERCEL-SUPABASE.md`, `PLAN-DEPLOY-COMPLETO.md`, `GOOGLE-Y-PERMISOS.md`,
`contabo/`, `nube/`, `instalar.sh` y los `supabase-*.sql`) ni `vercel.json`: queda para retomarlo.

**La investigación hecha, para retomarla después (costos estimados, sin contratar nada):**
- **Nivel recomendado, unos US$45–55 al mes:** un Daemon de 2 GB que coordina, un Vercel Sandbox por cada trabajo, Blob
  privado para los archivos, Queues para las colas y Neon gratis en lugar de Supabase.
- **Nivel mínimo, unos US$20–30 al mes:** sin Daemon. Es más barato, pero obliga a rehacer el servidor.

**Lo que ya existe y sigue sirviendo en local:** cuentas locales con código al correo (`lib/cuentas-locales.js`, versión
`2026-11-30b`, más abajo) y el panel Usuarios (`#/usuarios`) para aprobar o quitar a quien pida acceso. Límite que sigue:
la app de la Mac escucha solo en 127.0.0.1; para que otros entren desde fuera haría falta un servidor o un túnel.

**Siguiente paso:** ninguno hasta que el usuario decida retomar la nube. Al retomarlo, empezar por esta entrada y por `deploy/`.

---

## 2026-12-02 · El conector de Claude aprueba con huella (rama `ag/plataforma/conector-huella`)

**Qué quedó:** como el «Dale» de la Oficina (#295), el conector (`lib/conector.js`) ya no produce solo con
`costo_confirmado`: también pide la `huella` de lo que se le mostró al usuario.
- `ver_anuncio` (guion listo) y `crear_imagenes` dicen el costo y `huella = <16 letras>`. La huella es
  `huellaDe({ tipo, slug|lote, version, costo })` con `huellaDeVideo(slug)` (el guion) o `actualDe({tipo:'imagenes'})`
  (el pedido del lote) de `lib/oficina-aprobaciones.js` (solo se importan; no se tocó ese archivo).
- `producir_anuncio` y `generar_imagenes` tienen `huella` obligatoria en su esquema. Sin huella, o si el guion, el lote o el
  precio cambiaron desde que se mostró, no arrancan y responden con el costo y la huella de ahora para volver a preguntar.
  `generar_imagenes` además revisa el costo antes de llamar a `producir` y, si el lote ya se está generando, contesta sin
  cobrar otra vez.
- ARREGLO: `costoDelAnuncio` da `dolares` como rango `{ min, max }`; el conector lo leía como número (salía NaN y
  «US$NaN»). Ahora usa el máximo. Lo mismo pasa en `oficina-aprobaciones.js` `actualDe` y en `oficina-chat.js` (la oferta
  del video tras el guion): avisado a `oficina`.

**Pruebas (modo prueba, nube Linux):** `probar-conector.mjs` 36/36 (8 nuevas: huella en `crear_imagenes`; sin huella, con
una inventada y con la de antes de cambiar el lote no genera y da la nueva; costo menor se niega; con costo y huella
genera; repetir no cobra; con el guion listo `ver_anuncio` da costo y huella; `producir_anuncio` sin huella o con la de
antes de cambiar el guion se niega). Si el equipo no tiene la muestra `temp/befen-regulador-apetito` (la que copia el
Claude falso), la prueba arma una pasajera con el manifiesto de otro claymation de `temp/` y la borra al final; sin
ninguno, se salta la parte del video y lo dice.
**Límites:** no se probó con el Claude real de claude.ai: un chat ya abierto con el conector necesita recargar la lista
de herramientas para ver el campo `huella`.

## 2026-12-02 · Letras de la marca en la página para entrar (rama `ag/plataforma/fuentes-entrar`)

**Qué quedó:** las páginas que el servidor arma sin sesión (`/entrar`, «Solicitud enviada», errores de acceso: `pagina()`
de `lib/acceso.js`) ya cargan Geist (texto) y Bricolage Grotesque (títulos), los mismos woff2 de `@fontsource-variable`
que usa la interfaz. Antes nombraban esas letras pero no las cargaban, así que se veían con las del sistema.
- `lib/fuentes-entrar.js`: lee el `index.css` de `@fontsource-variable/geist` y `/bricolage-grotesque`, se queda con las
  4 caras de latín y latín extendido (`*-latin(-ext)-wght-normal.woff2`) y las reescribe a `/entrar-fuentes/<archivo>`.
  Exporta `CSS_FUENTES` (va dentro del `<style>` de `pagina()`), `ETIQUETAS_PRECARGA` (preload de las 2 de latín) y
  `archivoFuente(nombre)` (solo los de la lista). Si faltan los paquetes no rompe: CSS vacío y letras del sistema.
- `rutas/fuentes-entrar.js`: `GET /entrar-fuentes/:nombre` → `font/woff2`, caché 7 días; cualquier otro nombre 404.
- `LIBRES` de `acceso.js` suma `/^\/entrar-fuentes\/[\w.-]+\.woff2$/` (sin sesión). Sin internet: nada de Google Fonts.

**Pruebas (modo prueba, nube Linux):** nueva `app/herramientas/probar-fuentes-entrar.mjs` 20/20 (cuentas locales en un
`.env` de prueba, persona «de fuera» por proxy: 4 caras solo latín, 2 preloads, woff2 sin sesión con caché y firma
`wOF2`, cirílico y rutas con `..` no salen, la API sigue en 401, y en Chromium oscuro y claro las dos letras quedan
`loaded` y son las del texto y el título). Contra la página de antes (#292 sin este cambio) la misma prueba da 10 mal, así
que sí detecta la falta. `probar-acceso` 57/57, `probar-cuentas-locales` 46/46.
Capturas en `diseno/capturas/fase-4/entrar-fuentes-{antes,despues,comparar}-{oscuro,claro}.png`.
**Límites:** probado en Linux; en la Mac y en Windows es el mismo servidor de Node y los mismos archivos de
`node_modules`. `CAPTURAS=<carpeta>` en la prueba vuelve a sacar las capturas.

## 2026-12-02 · Entorno de la nube para las pruebas (rama `ag/plataforma/entorno-nube`)

**Qué quedó:** `app/inicio/preparar-nube.sh` deja un contenedor de Claude Code en la nube (Linux) listo para correr las
pruebas en modo prueba, y `PRUEBAS-EN-LA-NUBE.md` lo explica (incluida la línea para el «Setup script» del entorno).
Cada paso se salta si ya está; `--rapido` omite el modelo de recorte y el sketch; `--revisar` solo informa.
1. Node.js 24 (la versión de `AIA_NODE_VERSION` de `programas-mac.sh`, huella sha256 de nodejs.org) en `/opt/kads-node24`,
   primero en el PATH vía `~/.bashrc`/`~/.profile`. Sin Node 24 la guardia de red del modo prueba (`NODE_USE_ENV_PROXY`) no
   corta y la parte del anuncio de la prueba de humo falla.
2. Python: `rembg onnxruntime pillow numpy` (los de `AIA_PAQUETES_PYTHON`), el modelo `birefnet-general-lite` en
   `~/.rembg/models` y `.venv-sketch` (`produccion/sketch-entorno.js --instalar`).
3. `node app/inicio/preparar-app.mjs` (npm ci en `remotion/` y `app/`, build). Corre con Node 24, así la huella de
   `node_modules` queda con node24.
4. Navegador de Remotion: `remotion.media` no resuelve en la nube (ENOTFOUND). Se llama a `downloadBrowser` de
   `@remotion/renderer` con `version: TESTED_VERSION`, que baja la MISMA versión (149.0.7790.0) del CDN de Google
   (chrome-for-testing) y escribe el `VERSION` que espera Remotion. Respaldo: enlaza el headless shell de Playwright de
   `/opt/pw-browsers` (158, otra versión: queda como aviso). `KADS_NUBE_SIN_CDN=1` fuerza el respaldo para probarlo.
5. Fotos simuladas: todas las imágenes `mis_archivos/…` que nombran los JSON de `.claude/skills` y no existen (hoy las 55
   de `mis_archivos/biblioteca/referencias/mayaverra/`), como cuadros de color con su nombre y un `LEEME-SIMULADAS.txt`.
   Solo en la nube (`CLAUDE_CODE_REMOTE=true` o `/root/.ccr`; `KADS_PREPARAR_NUBE=1` lo fuerza) y si
   `mis_archivos/biblioteca/.git` no existe. Esa carpeta está en `.gitignore`.
Playwright no necesitó nada: `playwright-core` 1.63 usa chromium 1243, el mismo de `/opt/pw-browsers`.

**Pruebas (contenedor de la nube, Node 24.22.1):** script desde cero 47 s con todo → 8 listos, 0 fallas; segunda corrida
16 s; `--revisar` 8/0; respaldo de Playwright con `KADS_NUBE_SIN_CDN=1` → aviso y `remotion compositions` lista
`Anuncio`/`AnuncioEditado` con ese navegador. `HUMO_FORZAR=1 prueba-humo.mjs` 248/250 con y sin las fotos simuladas: las 2
que fallan son de Anuncios de imagen (la revisión simulada deja todo «listo» y «Copiar prompt» no trae «EXACT VISIBLE
TEXT»), iguales sin las fotos, así que no son del entorno (para `imagenes`/`copy`; posible efecto del #275).
**Límites:** solo Linux de la nube; no cambia nada en la Mac ni en Windows. El entorno del proyecto AG no tiene «Setup
script» propio (usa el predeterminado): hasta que el usuario lo agregue, cada hilo corre el script a mano.
**Pendiente:** que el usuario pegue la línea de `PRUEBAS-EN-LA-NUBE.md` en el Setup script; que `contexto` mencione el
script en `AGENTS.md`/`indice.md`.

## Versiones del 2026-11-17q al 2026-11-30b (repartidas de «Estado para retomar»)

Cada línea de abajo es un trozo de una de las tres líneas largas de «Estado para retomar» de `CONTEXTO-PROYECTO.md`, cortada en cada «Antes: `versión`», sin cambiarle nada. Lo más nuevo arriba.

- **Versión actual:** `2026-11-30b`: **cuentas locales, sin Supabase** (pedido: «que cada persona solicite acceso por un correo, que a mí me llegue la notificación para darle los permisos y luego se le actualice»; eligió aviso por correo + chat y «una base local, no son más de 10 personas»). `lib/cuentas-locales.js`: `temp/_cuentas/usuarios.json` (fuera de git; en prueba `temp/_modo-prueba-<p>/cuentas/`) con usuarios, sesiones (hash, 30 días, cookie httpOnly `kads_local`) y códigos (6 dígitos en hash, 10 min, 5 intentos, 3 por 15 min por correo y 10 por IP); `listar/cambiar/quitar/csv` (CSV con protección contra fórmulas). `lib/correo.js` (nodemailer 10.6.1, SMTP Gmail 465 con contraseña de aplicación: `GMAIL_CORREO`/`GMAIL_CLAVE_APP` en el `.env`, nunca vuelve al navegador; en modo prueba los correos van a `temp/_modo-prueba-<p>/correos/`). `lib/acceso.js`: `MODO` 'supabase'|'local' (`KADS_CUENTAS=local` + `KADS_CORREO_ADMIN`, del entorno o del `.env`; Supabase del servidor manda); en local, `duenoAqui(req)` = `esLocal` sin `cf-connecting-ip`/`x-real-ip`/`true-client-ip` entra como owner sin código; `/entrar` local (nombre + correo → código); `POST /api/acceso/codigo|verificar` (libres); `/api/acceso/usuarios` GET/PUT/DELETE y `usuarios.csv` en local; la página «Solicitud enviada» se revisa sola cada 10 s. `solicitudes.avisarSolicitud` además manda un correo al administrador (`correoAdmin` o el Gmail conectado) con el enlace a `#/usuarios`; al aprobar, correo «Ya tienes acceso» con sus secciones y la dirección con la que llegó; al rechazar, uno amable. Ajustes › Cuentas (`Cuentas.jsx` `PanelLocal`: Gmail con 3 pasos, correo del administrador, prender/apagar; Supabase plegado) y Usuarios (Descargar CSV, Quitar). Rutas `/api/cuentas/local`, `/api/cuentas/gmail` (PUT/DELETE) y `/api/cuentas/gmail/probar`. LÍMITE: la app de la Mac escucha solo en 127.0.0.1; para que otros entren falta el servidor (Contabo) o un túnel, que queda aparte. Sin probar con un Gmail real (se prueba con «Enviarme un correo de prueba»). Pruebas: probar-cuentas-locales 46/46 (nueva), probar-cuentas 50/50, probar-acceso 57/57, probar-permisos OK, humo rápido 86/86, diseño juego OK, build OK. 
Antes: `2026-11-29b`: SOLICITUDES DE ACCESO. El usuario: «solamente yo seré admin? que a las demás personas les pida como enviarme solicitud y yo le apruebo y les asigno las secciones», y pidió las dos mejoras ofrecidas. En esa versión el primer usuario quedaba owner (corregido en 2026-11-29c: ahora requiere correo reservado y Google verificado); nadie más puede serlo y los nuevos quedan «pendiente». Nuevo `server/lib/solicitudes.js` (`temp/_cuentas/solicitudes.json`; una app de prueba usa `_modo-prueba-<puerto>/cuentas` y no escribe al chat real): `anotarAdmin` (en `rolDe` cuando es owner), `nombreAdmin` y `avisarSolicitud` (en `rolDe` cuando es pendiente; una sola vez por id, deduplicado con `enCurso`) → `avisarEnChat` (nuevo export de `oficina-chat.js`; Telegram lo reenvía como todo mensaje de la coordinadora). El portero muestra a los pendientes «Solicitud enviada… le llegó a <admin>» con «Revisar de nuevo» y a los rechazados «Solicitud no aprobada», sin la salida de emergencia; la API responde `solicitud: enviada|rechazada`. `/entrar` explica la solicitud. `MenuCuenta.jsx` sondea cada 30 s y muestra el aviso «X pidió acceso a Kads» con «Revisar» una vez por id (`localStorage` `kads:solicitudes-vistas`). Pruebas: `probar-cuentas` 42/42 (5 nuevas: enviada con el nombre del admin, la API, una sola anotación, rechazado, dos solicitudes = dos avisos); `probar-acceso` 56/56 (expectativa del pendiente actualizada); `probar-oficina-chat` 54/54; `probar-telegram` 13/13; `probar-permisos` OK; humo 86/86; build; navegador 14/14 (aviso para el admin y la página «Solicitud enviada»); aviso real en el chat una sola vez, comprobado y revertido. IMPORTANTE para el deploy: todavía NO existe un proyecto de Supabase propio de Kads (crear `kads-studio` fue rechazado por el máximo de 2 proyectos Free: centro-de-control y effi-dashboard). Para prender las cuentas hace falta crearlo, ya sea liberando un cupo Free (solo con su autorización) o con un plan de pago. 
Antes: `2026-11-29a`: «TU CUENTA» SIEMPRE A LA VISTA + MI PERFIL + LA FICHA QUE FALTABA. El usuario: «NO VEO Q ME PIDA INICIAR SESIÓN, NI CERRAR, NI MI PERFIL NI MI ACCESO COMO ADMIN». Contestó que NO hizo los pasos de Ajustes › Cuentas y accesos y eligió un botón «Tu cuenta» siempre visible. La app no puede prender el ingreso sola: necesita la URL y la anon de SU Supabase de Kads, que no están en el repo; no se piden por chat, se pegan en la app. Nuevo `src/marco/MenuCuenta.jsx` (en `BarraArriba`), con `NOMBRE_ROL`, `inicialDe` y `cerrarSesion` exportados. Apagado: el botón «Activar cuentas» lleva a `#/ajustes?seccion=cuentas`. Prendido: la inicial más «Admin» o el rol; en el menú `role=menu` (Escape, clic afuera, `hashchange`) van nombre, correo, rol, Mi perfil, Usuarios y accesos (contador con `usuarios-lista-1`), Cuentas y Google, y Cerrar sesión. Nueva pantalla `src/pantallas/perfil/` (ruta `/perfil`; `App.jsx` la autoriza siempre y en `compartido/permisos.js` es `perfil:[]`). Apagada, muestra los pasos; prendida, la tarjeta con rol y acciones, y «Tus accesos» (el dueño ve todo; los demás, sus `SECCIONES` con enlace). En Inicio, `AvisoCuentas` aparece con el ingreso apagado y se oculta con `localStorage` `kads:aviso-cuentas-cerrado` (etiqueta «Ocultar este aviso»; no usar «Ahora no», que las pruebas cierran como la bienvenida). MISMO PEDIDO (captura del chat): la coordinadora contestaba «Crear el anuncio: Primero arma la ficha de tu producto (paso 1)» con VITALDROPS creado pero sin `ficha.json`. Ahora `oficina-chat.js` (`ejecutar`, crear-anuncio), si falta la ficha, llama a `analizarProducto` y crea un encargo `tipo:'ficha'` con la acción guardada. `seguimiento()`, con la ficha lista, corre `ejecutar([accion], contexto())` y avisa «Ya quedó la ficha… Arranqué con el guion»; con error avisa una sola vez. El prompt le dice que puede pedir sin ficha, y `claude-falso` tiene el caso «sin ficha». Pruebas: `probar-oficina-chat.mjs` 54/54 (3 nuevas); navegador con Supabase simulado 12/12 (apagado: botón, aviso, Ajustes y perfil; dueño: inicial, Admin, menú con contador, Escape, perfil y cerrar sesión; empleada en claro 390: sin Usuarios ni Cuentas, perfil con 2 secciones); `probar-cuentas` 37/37; `probar-acceso` 56/56; `probar-permisos` OK; `probar-oficina` 14/14; `probar-oficina-produccion` 10/10; `probar-diseno-juego.cjs` completo con `/perfil` (en un servidor recién arrancado la primera corrida se traba por tiempo, probablemente por la bienvenida; la segunda pasa entera); humo 86/86; build. Pendiente del usuario: activar el ingreso en Ajustes (URL y anon de su Supabase, el SQL y Google) y repetirle a la coordinadora el pedido del video de VITALDROPS, que antes falló por la ficha. 
Antes: `2026-11-28d`: CUENTAS CON GOOGLE Y USUARIOS VISIBLES DESDE AJUSTES. El usuario: «no veo lo del inicio de sesión con google ni el panel de admin para gestionar las cuentas y accesos a las secciones». Causa: `lib/acceso.js` (27l) solo se prendía con `KADS_SUPABASE_URL`/`KADS_SUPABASE_ANON` en el entorno (systemd), y la app del Mac no carga el `.env` en su proceso. Sin aviso, y `/usuarios` era HTML suelto. Eligió: prenderlo en el Mac y en el servidor desde Ajustes, y el panel dentro de la app. Servidor: `acceso.js` es dinámico (`recargarConfigAcceso`, `accesoActivo()`, `configAcceso()`, `leerClaveAcceso()`, `esLocal(req)`). Lee primero el entorno (origen «servidor», no editable desde la app) y si no, el `.env` con el nuevo `leerDelEnv` de `claves.js` (origen «ajustes»). Las rutas de `rutasAcceso` quedan registradas siempre con el middleware `activo`. `/usuarios` redirige a `/#/usuarios` (se borró `PAGINA_USUARIOS`). `/kads-icono.svg` y `/api/acceso/apagar-local` son libres. `cuentas` se sumó a `SOLO_DUENO_ESCRIBIR`. `acceso-google.js` acepta `url` como función. Nuevo `lib/cuentas-config.js`: `probarSupabase` (`/auth/v1/settings`; RPC `kads_mi_rol`/`kads_mi_acceso` con la anon: 404 = falta el SQL, 401/403 = existe; no cambia nada), `revisarAnon` (rechaza `service_role` y `sb_secret_`), `encenderCuentas` (exige la base, guarda con el nuevo `guardarVariables` de `claves.js`), `apagarCuentas` y `estadoCuentas`. Rutas en `rutas/acceso.js`: `GET /api/cuentas/estado`, `POST /api/cuentas/probar`, `PUT|DELETE /api/cuentas`. `KADS_ENV_PRUEBA` solo vale en una app de prueba (otro puerto). Salida de emergencia: `/entrar` y la página de error ofrecen «Apagar el ingreso en este computador» solo si el origen es «ajustes» y `esLocal` (sin DOMINIO, PUERTA ni KADS_URL_PUBLICA, host 127.0.0.1/localhost, sin X-Forwarded-*, IP de loopback). `pagina()` y `PAGINA_ENTRAR` tienen el diseño Ciudad, con Google como botón principal. Interfaz: `pantallas/ajustes/Cuentas.jsx` (pestaña «Cuentas y accesos» con 4 pasos e Insignias) y `pantallas/usuarios/` (ruta `/usuarios` en App.jsx; tarjetas por persona con Aprobar, Rechazar, rol y casillas de `SECCIONES`; `refrescar('usuarios-lista')`). En `MenuLateral`, «Usuarios» pasa a `#/usuarios` con el contador `.nav__cuenta` de pendientes. La guía `deploy/GOOGLE-Y-PERMISOS.md` suma el camino desde Ajustes. Pruebas: nueva `probar-cuentas.mjs` 37/37 (Supabase falso, sin variables en el entorno: probar sin cambios, clave secreta, URL y clave malas, sin SQL no prende, `.env` conserva lo demás, prende en vivo, Google y salida local, nada por proxy, administrador, aprobación con secciones, no administrador bloqueado, apagar local y desde Ajustes, otro sitio bloqueado); `probar-acceso.mjs` 56/56 (3 nuevas para el origen servidor y 2 expectativas actualizadas); `probar-permisos.mjs` OK; `probar-salud.mjs` 17/17; `probar-diseno-juego.cjs` completo con `/ajustes?seccion=cuentas` y `/usuarios` (la primera corrida se trabó por tiempo antes de imprimir el detalle y la segunda pasó entera); humo rápido 86/86; build. `probar-permisos-sql.mjs` no corrió (falta `PGLITE_PACKAGE_PATH` en este entorno; el SQL no cambió). Flujo completo hecho en el navegador: probar, falta SQL, revisar, prender, entrar, contador 2, aprobar a Ana con 2 secciones y verificarlo; capturas en juego 1440 y claro 390. Límite: no se probó con el Supabase ni el Google reales del usuario. Pendiente del usuario: pegar URL y anon en Ajustes, correr el SQL y activar Google en Supabase. 
Antes: `2026-11-25e`: KADS SIN VENTANA DE TERMINAL EN TODOS LOS MAC (pedido: «en el Mac de Joaquín le pido actualizar pero todavía le abre la terminal»). Causa: la app sin Terminal (applet de `crear-app-mac.sh`) vivía en `instalar/`, que el paquete NO lleva (`paquete-compartir.mjs` `FUERA`), y el instalador público creaba «Kads Studio.app» con `open -a Terminal`. Ahora `app/inicio/crear-app-mac.sh` (viaja en el paquete; `instalar/crear-app-mac.sh` queda como envoltorio): espera hasta 15 min (antes 240 s) y avisa con una notificación. `Abrir Anuncios con IA.command` la rehace si la de Aplicaciones no tiene `raiz.txt` (la vieja del instalador) o la carpeta cambió. `instalar/instalar-mac.sh` paso 4: crea la app sin Terminal (respaldo: la de antes) y, al ACTUALIZAR, la abre sin Terminal; en una instalación nueva sigue abriendo la Terminal para ver el avance. Sin probar en un Mac real desde aquí (la prueba del instalador en Mac corre en kads-studio al publicar). 
Antes: `2026-11-25d`: KADS CON PUERTA EN VERCEL (pedido: «¿cómo hacemos para Vercel y Supabase?»; eligió el motor en el servidor gratis de Oracle). Vercel no puede correr el motor (procesos largos, archivos): queda como la PUERTA. `vercel/vercel.json` (Root Directory `vercel` en un proyecto de Vercel solo de Kads): rewrite de `/(.*)` a `https://__SERVIDOR__/$1` (el usuario pone la dirección del servidor); `vercel/LEEME.md`. `lib/servidor.js`: `KADS_PUERTA=<app>.vercel.app` suma `https://<puerta>` a `origenesPermitidos` (todos los filtros de origen lo usan). El ingreso sigue en el motor (`porteroAcceso`; cookies Secure por `x-forwarded-proto`, sin Domain, quedan en el dominio de Vercel). `deploy/instalar.sh` pregunta la dirección de Vercel (opcional) y la pone en el servicio. `DESPLEGAR-GRATIS.md` paso 7 (y los límites: Hobby es no comercial; archivos muy grandes o pedidos largos pueden fallar por Vercel: usar la dirección directa del servidor). SIN PROBAR con Vercel ni Oracle reales. Pruebas: probar-acceso 34/34 (una puerta simulada que reenvía como el rewrite), humo rápido 86/86. 
Antes: `2026-11-25b`: KADS CON SU PROPIO SUPABASE (pedido: «Centro de Control es una cosa y la app Kads es otra, no se debe mezclar nada»). El ingreso de 2026-11-25a no cambia de código (`KADS_SUPABASE_URL`/`KADS_SUPABASE_ANON`), pero ahora apunta a un proyecto de Supabase PROPIO de Kads (`kads-studio`, plan gratis): textos de `/entrar` («tu cuenta de Kads Studio»), `deploy/supabase-kads.sql` (correrlo solo en ese proyecto), `deploy/instalar.sh` y `DESPLEGAR-GRATIS.md` (paso 1: crear el proyecto, apagar «Confirm email», correr el SQL; el dueño crea su cuenta primero en /entrar). Nunca usar el Supabase del Centro de Control para Kads. Pruebas: probar-acceso 30/30. 
Antes: `2026-11-25a`: INGRESO CON CUENTAS Y SERVIDOR GRATIS (pedido: analizar el documento del Centro de Control Klickshoppe —Vercel + Supabase, owner/pendiente/socio/empleado— y «usa el mismo Supabase, el servidor no lo tengo, quiero hacerlo sin pagar»). Kads no va a Vercel (procesos largos: Claude/Codex, Remotion, ffmpeg, Chrome, Shopify CLI, medios en `temp/`): va a un servidor siempre prendido (Oracle Cloud Always Free ARM, `DESPLEGAR-GRATIS.md`) con el ingreso del mismo Supabase. `lib/acceso.js` + `rutas/acceso.js`: solo con `KADS_SUPABASE_URL` y `KADS_SUPABASE_ANON` (sin ellas, la Mac, nada cambia). El servidor entra contra Supabase (`/auth/v1/token`, `/signup`, refresco) y guarda la sesión en cookies httpOnly (`kads_sesion`, `kads_refresco`); `porteroAcceso` (en `index.js`, después de `/mcp` y del portero de Chrome, antes del filtro CSRF) revisa cada pedido: `/auth/v1/user` (caché 60 s) y el rol con `kads_mi_rol()` (caché 30 s); sin sesión `/entrar` (o 401 en la API); `pendiente`/`rechazado` 403; los no dueños no CAMBIAN ajustes, claves, claude/ia, actualizar, guardado, github, conector, telegram, _nube ni tiendas/conexiones de Shopify (leer sí) ni ven `/usuarios`. Páginas del servidor `/entrar` (entrar o crear cuenta) y `/usuarios` (el dueño cambia roles); menú «Tu cuenta» (Usuarios, Salir). Supabase: `deploy/supabase-kads.sql` (una vez en el SQL Editor; NO toca las tablas del Centro de Control, cuyo repositorio no pude leer): `kads_usuarios` con RLS sin políticas y funciones security definer `kads_mi_rol` (el primero queda owner), `kads_lista_usuarios` y `kads_cambiar_rol` (solo owner; nunca el propio ni a owner); probado en Postgres 16 con un `auth` simulado. `deploy/instalar.sh`: pregunta la URL y la clave anónima de Supabase (sin ellas, contraseña de Caddy como antes), las pone en el servicio, Caddy sin basic_auth con cuentas, y abre 80/443 en el firewall de Oracle. `navegador.js` busca también `headless_shell` (Linux ARM). SIN PROBAR en Oracle ni contra el Supabase real. Pendientes: permisos por módulo y por tienda, anuncios por usuario, topes de gasto. Pruebas: probar-acceso 30/30 (Supabase falso), probar-landings 44/44, humo rápido 86/86. 
Antes: `2026-11-20v`: ARREGLO DE «ACTUALIZAR». En 20u (#171) se publicaron por error `temp/_oficina/aprendido.json`, `chat.json` y `registro/chat.log` (restos de la prueba en el navegador de «pegar», que corrió la app de prueba sobre la carpeta de trabajo). La Mac guarda su propio `temp/_oficina` en su rama (`correcciones-revision`, guardado automático), así que `git pull origin main` daba conflicto add/add y «Actualizar» decía «Lo nuevo choca…» (con `merge --abort`: nada se tocó). Arreglo: se quitan esos 3 archivos de main (`git rm --cached`); como la base común con la Mac no los tenía, el merge queda limpio y la Mac conserva los suyos (simulado con un worktree de `origin/correcciones-revision`). Lección: al publicar, no agregar `temp/` (usar `git add -A -- . ':!temp'`) y no correr la app de prueba sobre la carpeta de trabajo sin PRUEBA_LIMPIO/carpeta aparte. 
Antes: `2026-11-20s`: CHATGPT BUSINESS. El usuario compró ChatGPT Business (tiene su espacio de trabajo) y la app seguía diciendo que no le quedaba uso. Causas: (1) `sinUsoOrdinario` frenaba con `ordinaryUsageAllowed: false`, y en los planes de espacio de trabajo el uso de Codex sale de los créditos del espacio; (2) el plan viaja en el token guardado y la app nunca pedía uno nuevo, así que seguía viendo el plan de antes. Arreglo en `codex-app-server.js`: `esPlanDeEspacio(plan)` (team, business, self_serve_business*, enterprise, ent*, edu, sci): en esos planes solo frena `rateLimitReachedType` (incluye `workspace_*_credits_depleted` y `workspace_*_usage_limit_reached`) o sin créditos del espacio y con la ventana al 100 %; los planes personales siguen igual (no gastan créditos comprados). `normalizarLimites` guarda `creditos { hay, ilimitados, saldo }`. `refrescarCuenta({ fuerza })` = `account/read { refreshToken: true }` + rateLimits (máx. cada 2 min; `olvidarRefresco()` al iniciar o cerrar sesión). La cuenta trae `espacio` (`workspaceName`). `codex.js`: antes de decir «sin uso» pide un token nuevo y vuelve a mirar; si ChatGPT responde «tu plan no incluye Codex» (planSinCodex), una vez: token nuevo y el mismo mensaje otra vez; `estadoCodex` refresca si el plan es free/go o está sin uso; mensajes nuevos `espacioSinCreditos` y `espacioLimite`. Ajustes › Conexiones muestra «plan Business en el espacio «…»» y explica que, si no aparece, se cierra sesión y se entra eligiendo el espacio. Codex falso: `FALSO_CODEX_PLAN_VIEJO` (el token dice el plan viejo hasta un refreshToken) y `FALSO_CODEX_CREDITOS=espacio`. Pruebas: unidad-codex 134/134 (4 nuevas), unidad-falso 112/113 (la que falla, «cada tarea-*.md tiene su entrada», ya fallaba antes; con AWS_* en el entorno de esta máquina fallan 10 más que no son del cambio), humo 86/86, pantallas 21/21. Confirmado con el esquema de Codex 0.167.0 (`app-server generate-json-schema`): `account/read` acepta refreshToken y devuelve workspaceName; rateLimits trae credits. No probado con la cuenta Business real del usuario. 
Antes: `2026-11-20f`: CONECTOR PARA CLAUDE (MCP) + INVESTIGACIÓN CON SUS DOS PARTES + ÍNDICE NUEVO. `lib/conector.js`: servidor MCP por HTTP (JSON-RPC 2.0 POST: initialize con protocolos 2025-06-18/2025-03-26/2024-11-05, notificaciones → 202, ping, tools/list, tools/call; sin OAuth, clave secreta en la URL `/mcp/<clave>`, `temp/_conector/conector.json` { activo, clave, ultimoUso }). Se atiende en `index.js` ANTES del filtro CSRF (Claude llama desde sus servidores), solo con la clave válida y prendido (si no, 404; GET 405; JSON hasta 25 MB). Herramientas: listar_productos, leer_investigacion (mercado con `aMarkdown` + competencia completa con `bloquesATexto`, `parte` ambas|mercado|competencia), investigar (`investigarTodo` de oficina-chat: mercado + competencia a la vez), listar_estilos, crear_anuncio_video, ver_anuncio (guion + `costoDelAnuncio`), producir_anuncio (exige `costo_confirmado` ≥ costo actual), crear_imagenes (`loteDeImagenes` exportado de oficina-chat, referencia por `referencia_url` https o `referencia_base64`; devuelve el costo sin generar), generar_imagenes (`producir` exportado: recalcula el costo y se niega si subió), ver_imagenes, estado_oficina. Ajustes › «Conector para Claude» (`ajustes/Conector.jsx`, `rutas/conector.js`: GET/PUT /api/conector, POST /api/conector/clave). `deploy/instalar.sh`: Caddy con `@privado { not path /mcp/* }` + `basic_auth @privado` (servidores viejos: comando en `CONECTOR-CLAUDE.md`, la guía para el usuario). Coordinadora: la acción `investigar` usa `investigarTodo` (antes solo la de mercado) y lee las investigaciones (`investigacionesParaLeer` → `temp/_oficina/investigaciones/<id>.md`, Read permitido). Investigación: `investigacion/Indice.jsx` (flechas, contador, bordes que se desvanecen según el lado, activa completa; en celular solo números + la activa) reemplaza `.tt-etapas` en MercadoApp y Competencia; Informe.jsx: barra `.inv-partes` (1 · mercado, 2 · competencia, «En la app | Como PDF» para ver `Documento` en pantalla). Pruebas: probar-conector 28/28 (+ cliente oficial `@modelcontextprotocol/sdk` 1.17 contra el servidor: conecta, lista las 11 y llama), probar-oficina-chat 36/36, humo 86/86, pantallas 20/20; capturas del índice en 1400 y 390 px y de la vista PDF. Límites: no probado con claude.ai de verdad (requiere el servidor desplegado); la sintaxis de Caddy no se validó con el binario (no se pudo bajar aquí). 
Antes: `2026-11-19g`: CAMBIAR DE CUENTA DE CLAUDE: `POST /api/ia/cambiar-cuenta` (409 si Claude escribe algo; `igual` lo corta) → `abrirLogin({ cambiar: true })` (lib/claude.js: `claude auth logout` y después `auth login` en la ventana); después de abrir un login, `estadoClaude()` se vuelve a mirar cada 4 s por 10 min; `alCambiarCuentaClaude(fn)` avisa cuando el correo cambia y el conductor saca la pausa de Claude y sigue con los anuncios que esperaban el límite. Pantalla: Conexiones «Cambiar de cuenta» (datos.js `cambiarCuenta`, `ia.cambiandoDe`). La app de escritorio de Claude NO cambia la cuenta de Claude Code. probar-cambiar-cuenta 9/9. 
Antes: `2026-11-19e`: SALUD MENOS PEGAJOSA (lib/salud.js): los modelos de kie solo se ponen en «degradado» con reintentos en las últimas 2 h (RECIENTE) y si la última pieza también los tuvo; `propia()` (exportada para la prueba) necesita dos comprobaciones malas seguidas (`seguidas`) para «lento»/«caido» (LENTO_MS 8 s); SaludPlataformas.jsx muestra el culpable y si se puede usar. probar-salud 17/17. 
Antes: `2026-11-19d`: SALUD EN VIVO: `GET /api/salud/en-vivo` (Server-Sent Events, rutas/salud.js) con `escuchar(fn)` de lib/salud.js: mientras alguien escucha, revisa todo cada 30 s y manda cada resultado nuevo (también el ↻ de una fila) a todas las pantallas; sin oyentes se detiene. SaludPlataformas.jsx usa EventSource (si falla, pregunta cada 30 s) y muestra «En vivo». probar-salud 15/15. 
Antes: `2026-11-18r`: dashboard **Inicio** (`#/inicio`, `src/pantallas/inicio/`: Cifras, Grafico (barras HTML con tabla oculta), Ahora, Paneles (Saldo, Plataformas, Modelos), Listas (PorProducto, Recientes)); `/` redirige a `/inicio`; menú «Inicio» bajo «Nuevo anuncio». Servidor `lib/dashboard.js` + `GET /api/dashboard` (14 días en hora de Colombia: dólares por `gasto/*.json` `inicio`, anuncios por `conductor.terminado` de `slugsDeAnuncios()`, imágenes por `informe.archivos` de lotes `_img-*` de esta app; mes contra el anterior; `modelosDeKie()` ahora con `piezas`; 30 s de memoria). abrir-pantallas incluye `/inicio` (12) y humo `/api/dashboard` (86/86). Verificado en Playwright a 1440 y 390 sin desborde. 
Antes: `2026-11-18q`: Salud simplificada (sin «para» ni «fuente»), `modelosDeKie()` (gasto/*.json y _img-*/img/log-modelos.json de 7 días; reintento = intentos > 1 o respaldo), `REVISAR[id]` y `GET /api/salud?servicio=<id>`. probar-salud 12/12. 
Antes: `2026-11-18p`: Meta en Salud de plataformas: metastatus.com/data/orgs.json (lo que lee su página; estados «No known issues», «Low/Some/Medium disruptions», «High/Major disruptions»), grupos ads-manager+marketing-api, ads-transparency (Ad Library), whatsapp-business-api+ctx. probar-salud 11/11. 
Antes: `2026-11-18o`: «Salud de plataformas» (`lib/salud.js`, `GET /api/salud`, `marco/SaludPlataformas.jsx` en BarraArriba): Statuspage summary de status.claude.com (Claude Code, API), status.openai.com (Codex, Responses, Chat Completions, Login) y status.elevenlabs.io (todo), más comprobación propia con saldoKie y saldoElevenLabs (lento > 6 s, caído > 12 s); 60 s de memoria; la pantalla cada 2 min. Prueba `probar-salud.mjs` 7/7. ElevenLabs volvió a responder con la clave del usuario el 18-11 a las 18:07 UTC (21 s, aún con su incidente abierto). 
Antes: `2026-11-18n`: CAUSA FINAL de los timeouts de ElevenLabs: incidente de ElevenLabs «Increased latency and API errors» (US residency, desde 2026-11-18 15:34 UTC). Comprobado desde la nube con la clave del usuario (proxy, `request_credential`): `000` en 60 s; claves inválidas responden 400 enseguida. `lib/estado-servicios.js` (`fallaReportada('elevenlabs')`, status.elevenlabs.io/api/v2/summary.json, 3 min) se suma a Probar, /api/voces y voz-auto. El entorno App-nube ahora permite api.elevenlabs.io y status.elevenlabs.io y guarda la clave de ElevenLabs del usuario como secreto de red. 
Antes: `2026-11-18m`: espera tras un fallo (voces.js 2 min salvo `fresco`, `?fresco=1` desde Reintentar; estadoGuion no reelige sola por 10 min). DIAGNÓSTICO EN LA MAC DEL USUARIO (2026-11-18 12:40): `curl` CON su clave a /v1/user/subscription → `000` en 60 s (sin clave, 0,3 s); el diagnostico-elevenlabs.mjs también se cuelga en /v1/user. Es ElevenLabs con esa clave o cuenta (posible freno por los pedidos repetidos con conteo total de las versiones 18c–18k). Pendiente del usuario: status.elevenlabs.io, probar en la web, clave nueva con acceso completo, o soporte. 
Antes: `2026-11-18l`: `usuarioElevenLabs` (Probar) con `missing_permissions` en /v1/user caía a `/v2/voices?page_size=1` CON conteo total (lento) → timeout; ahora `include_total_count=false` (también en produccion/elevenlabs-client.js). `lib/ocupada.js` mide el atraso del event loop; `consultar` devuelve `ocupada`, `codigo`, `ms` y el mensaje lo dice (motivo `app-ocupada`). Herramienta `app/herramientas/diagnostico-elevenlabs.mjs` para la Terminal del usuario. 
Antes: `2026-11-18k`: CAUSA REAL de los «no respondió a tiempo» de ElevenLabs: `medirVoz` (spawnSync de ffmpeg + autocorrelación de todo el audio a 16 kHz) corría en el proceso de la app y bloqueaba el event loop con videos largos; los AbortSignal de todas las consultas vencían. Ahora `medir-voz.js` también es CLI, la app lo corre con `spawn` (voz-auto `medirAparte`, async), a 8 kHz y como mucho 800 cuadros (5 min en <1 s). curl y node en la Mac del usuario respondían en 0,3 s. probar-voz-auto 27/27 (con la prueba de no congelar). 
Antes: `2026-11-18j`: `dns.setDefaultResultOrder('ipv4first')` y `net.setDefaultAutoSelectFamily(true)` en app/server/index.js y produccion/config.js; claves.js espera 30 s. El usuario veía «ElevenLabs no respondió a tiempo» hasta en «Probar» la clave (y creó una clave nueva). No verificado en su Mac: si sigue, comparar `curl` contra `node -e fetch` a api.elevenlabs.io. 
Antes: `2026-11-18i`: `lib/voces.js` con `include_total_count=false`, 45 s por pedido, v1 de respaldo y la última lista buena en `.cache/voces-elevenlabs.json` (se devuelve al instante con `guardada: true` y se refresca por detrás; se usa si ElevenLabs falla salvo clave mala). El usuario veía «ElevenLabs tardó demasiado» con el saldo bien. probar-voz-auto 26/26. 
Antes: `2026-11-18d`: `lib/voces.js` pide las voces con fetch en el proceso de la app (clave con `leerClave` de claves.js, como el saldo), sin el proceso hijo; motivos `sin-clave`, `clave`, `sin-conexion`, `tarda`, `servicio`; `_paraPruebas({ servidor })`. El usuario veía «error de conexión» con el saldo bien. Prueba: probar-voz-auto 20/20 con un ElevenLabs simulado. 

---

## Revisión de Google y accesos (2026-11-28, Colombia; versión 2026-11-29c)

Pedido: revisar Google y accesos. El usuario confirmó en el chat el correo que debe ser el único administrador inicial. No guardar ese correo en el código público ni en este contexto: se prepara un SQL privado fuera de Git, `outputs/kads-accesos-administrador.sql` (0600). **No se aplicó a ningún Supabase real.** La decisión de cuentas primero en local y la pausa de la mudanza siguen vigentes; no comprar ni cambiar los proyectos Centro de Control/Effi.

- Se corrigió la captura del primer administrador: nuevas cuentas siempre pendientes. `kads_admin_reserva` es privada, sin acceso anon/authenticated; solo el correo reservado con identidad Google verificada en `auth.identities` puede reclamar el primer owner. Metadatos editables no conceden privilegios. Índice para un único owner; los existentes se conservan.
- Ajustes descarga SQL personalizado (`POST /api/cuentas/sql` y `lib/cuentas-sql.js`), validando correo y rechazando cambiar a un administrador existente. Funciones SQL con `search_path` vacío y relaciones calificadas; RPC pública de estado solo devuelve dos booleanos, sin correos.
- Antes de encender se exige base, permisos por sección, reserva/administrador existente y Google para el primer owner. HTTP 500 ya no se considera base preparada. Claves publishable se mandan como apikey, no como token Bearer.
- Google conserva PKCE S256, cookie del mismo navegador, vencimiento y un solo uso; si no está activo muestra ayuda antes de iniciar. Apagar cuentas desde servidor/proxy queda bloqueado; emergencia local conservada.
- Validación local aislada: acceso y navegador **64/64**, cuentas **50/50**, SQL real en PGlite (migración repetida, primer visitante pendiente, Google verificado, reserva privada, rechazo de metadatos falsos, único admin, aprobación/revocación y conservación de owner), pruebas de permisos y build correctos. Panel probado en escritorio y móvil; el test espera la transición del menú. Proveedores simulados, sin consumo de IA. CI ampliado con estas comprobaciones de cuentas/SQL.
- Integrado por [PR #256](https://github.com/kalethabh/App-nube/pull/256), commit `10ba9d68c672d156a9f369aca1d0a468063df95c`. [CI Linux correcto](https://github.com/kalethabh/App-nube/actions/runs/46222371419), fuente `2918676f`: PostgreSQL aislado, motor de nube, acceso **57/57** (sin navegador), cuentas **50/50**, humo **148/148** en 153 s hasta MP4 y supervisor con borrado del disco/restauración cifrada/nuevo arranque. Comandos de cuentas ejecutados desde `/srv/kads`, la copia de trabajo del contenedor; no desde `/opt/kads`. La prueba de navegador local añadió siete comprobaciones (64/64).
- Publicada [v2026-11-29c](https://github.com/kalethabh/kads-studio/releases/tag/v2026-11-29c) con `npm run publicar`: ZIP **464.835.836 bytes**, asset `uploaded` comprobado. Antes de retirarse el temporal, se compararon hashes de VERSION, generador SQL, SQL base y flujo Google contra las fuentes; se confirmó que el SQL privado y el archivo ajeno no entraron al paquete. Disponible mediante Actualizar; la instalación personal no se actualizó automáticamente en esta revisión.
- **Pendiente real:** crear/elegir el Supabase propio de Kads, ejecutar el SQL privado solo allí, activar proveedor Google y autorizar retorno de la dirección definitiva/local. No equivale a tener Google activado en la instalación personal: `~/Anuncios con IA` y puerto 4455 no se modificaron. Las cuentas aprobadas comparten datos según las secciones; no hay aislamiento de proyectos por usuario. La revocación invalida caché del proceso; otros procesos tardan hasta 30 segundos.

## Plan de Contabo en pausa: despliegue y datos reales (2026-11-27, Colombia)

El usuario eligió: «Vamos con Contabo. Dime qué plan contratar y ayúdame a dejar Kads funcionando completo,
sin comprar dominio y sin perder mis datos». Sustituye Vercel como destino principal; conservar su adaptación.
Después preguntó por el SSD gratis: se recomendó y dejó preparado **300 GB SSD**, con más espacio y sin el extra NVMe.

- Configurador real preparado en el navegador: Cloud VPS 8, 8 vCPU/24 GB RAM, Unión Europea, Ubuntu 24.04,
  **un mes**, 300 GB SSD incluido, una IPv4, sin paneles ni otros extras. Base 14 €/mes; Auto Backup 5 €/mes:
  resumen **19 €/mes y 19 € a pagar ahora**, antes de los impuestos que correspondan. No comprado, no hay IP
  ni servidor creado/acceso SSH. El usuario debe completar contraseña del servidor, cuenta y pago en Contabo.
  No pedir contraseñas, tarjetas ni tokens por chat. Fuente: https://contabo.com/en/vps/cloud-vps-core-8.
- Instalación REAL identificada por el proceso que escucha 4455: `~/Anuncios con IA`, versión 2026-11-28a.
  Sigue funcionando; no se detuvo, actualizó ni modificaron sus archivos. No ejecutar Git en la biblioteca.
- Nuevo respaldo REAL, distinto al de desarrollo: `outputs/respaldo-real-contabo-2026-11-27`, fuera del repo.
  Datos cifrados con llave aparte `outputs/llave-respaldo-real-contabo-2026-11-27.txt` (0600; nunca en Git).
  **11.304 archivos / 7.775.489.073 bytes lógicos**, 9.645 bloques únicos, cero pendientes. Se autenticó/descifró
  y verificó SHA-256 de TODOS los bloques sin imprimir contenido. Restauración de muestra: 10 archivos / 15.216 bytes,
  comparados byte a byte en carpeta temporal privada, eliminada después. Informe privado `VERIFICACION.json`.
  Se conservó también `codigo-instalado.tar.gz.kads` (470.118.428 bytes): código real instalado, cifrado y
  descifrado/verificado como tar.gz, sin extraerlo. Formato compatible con `descifrar(bytes,key,'codigo-contabo-v1')`:
  IV 12 bytes + tag 16 bytes + ciphertext. Es una copia inicial; falta corte final y cambios posteriores.
- Drive configurado para el archivo: unos 7,3 GB lógicos / 3.340 archivos, casi todos solo en nube (unos 123 MiB
  residentes). Quince marcas `en-la-nube.json`: **1.613 referencias**, todas resolvieron mediante metadatos de archivo;
  todas requieren recuperar el medio desde el archivo, y **225 apuntan a otras ubicaciones de Drive**, no a la carpeta
  actualmente seleccionada. Se incluyen rutas antiguas en un inventario PRIVADO, fuera del repo:
  `outputs/inventario-migracion-contabo.json`. No se verificó todavía el contenido ni se copiaron esos medios.
- No descargar todo Drive a la Mac: queda poco espacio (unos 9 GB tras el respaldo). Al tener el servidor, copiar
  allí los medios de TODAS las ubicaciones referenciadas y la carpeta Kads de Drive, verificando SHA-256 registrados.
  Reubicar rutas Mac→Linux solamente en la copia del servidor, conservando registros/originales para volver atrás.
- Plan de instalación: motor Docker ya validado en Linux (PR #248, 148/148 y MP4 1080×1920), volumen persistente,
  Caddy/HTTPS con `<IP-con-guiones>.sslip.io`. No comprar dominio; la versión local se conserva hasta validar todo.
  `deploy/instalar.sh` es anterior (Node 22 y preparación parcial de Python); preferir el contenedor probado con
  Node 24/Python completo. Preparar protección de acceso antes de exponer la app y reautorizar IA/GitHub según haga falta.
- Autenticación: revisar qué usa realmente la instalación antes de migrarla. Google/permisos necesitan su backend
  de cuentas configurado. Los dos proyectos administrados existentes siguen intactos y el cupo Free sigue ocupado.
  Elegir Contabo no autoriza borrar/pausar Effi ni contratar Supabase Pro. No anunciar Kads completo hasta comprobar
  acceso, carpetas/productos/investigación, biblioteca/avatares, imágenes/video/audio/Sketch, Embudo, edición,
  landings/publicación Shopify, archivo/restauración, reinicio y respaldo. La IA de pago requiere presupuesto y sí.

## Adaptación solicitada: Vercel + Supabase, con respaldo Contabo (2026-11-27; versión 2026-11-28c)

Implementación integrada: [PR #248](https://github.com/kalethabh/App-nube/pull/248), commit `d271b518fe0cffb3bf498fc77f93bfc65c66f3f1`.
Distribución preparada publicada: [v2026-11-28c](https://github.com/kalethabh/kads-studio/releases/tag/v2026-11-28c),
ZIP de 443 MB con estado uploaded verificado. Es una actualización de código; Kads todavía NO está desplegado en nube.

Pedido: «adapta Kads para desplegarlo con Vercel y Supabase, sin dominio y manteniendo todas las funciones y la misma calidad; respaldo por si quiero Contabo». La publicación automática ya había ocupado 2026-11-28b con el código anterior (`ULTIMA.json`: 2e0ce1f3). Se reserva 2026-11-28c para esta adaptación; no reemplazar el paquete b ni retroceder el número para las apps instaladas.

- `vercel.json`: frontend + función Node `api/puerta.mjs` + un Daemon Linux de 8 GiB/4 vCPU, sin ingreso público.
  El motor Express y los scripts existentes se conservan; no se cambiaron prompts, modelos ni resolución.
- `deploy/nube/`: cola HTTP mediante Supabase, solicitudes/respuestas/cookies cifradas AES-GCM; PostgreSQL con
  arrendamiento y fencing. Al perder una ejecución se marca incierta, sin repetir ciegamente acciones cobrables.
  Transporta cookies, redirects, eventos y archivos grandes en streaming/Range. Las subidas grandes van directo al bucket
  privado con ticket de un uso vinculado a usuario/ruta/método y permiso de sección antes de firmar.
- Estado cifrado por bloques de 8 MiB y manifiestos. Copia cada 5 s y antes de respuestas de escritura; conservar la llave
  fuera del proyecto. Un cierre forzoso puede perder cambios aún no confirmados. Hay que vigilar el historial/espacio.
  El supervisor conserva secretos de administración y el servidor/CLI ejecuta como UID 10001, sin esos secretos en su entorno.
- `supabase-motor.sql` es aditivo y solo para el Supabase de Kads. RLS/tablas/RPC del motor sin acceso anon/authenticated.
  Mantiene Google y permisos existentes. No aplicado al proyecto real en esta sesión.
- Actualizar en nube pasa al Deploy Hook de Vercel, validando owner y trabajos activos. ZIP local sigue en Mac/Contabo.
  Cierre supervisado con drenaje consultando estado interno de procesos; gracia de hasta 1 h al redeploy.
- `Dockerfile`, compose de Contabo, `respaldo.mjs` y guía `deploy/VERCEL-SUPABASE.md`. El instalador Ubuntu anterior sigue.
  Sketch reutiliza el Python ya instalado. La extensión de Chrome admite HTTPS remoto con permiso solo para el origen
  elegido. La raíz de la web pasa por acceso; el build desactiva helpers de Vercel para conservar los cuerpos HTTP.
- Respaldo REAL de esta copia: `outputs/respaldo-contabo/kads-codigo-original-completo.tar.gz` fuera del repo (código de 2e0ce1f3),
  datos cifrados en `datos-verificados`, SHA256 y LEEME. Llave aparte, nunca en GitHub. Restauración real probada en carpeta
  temporal y eliminada después. NO es un respaldo de la instalación personal en ~/Anuncios con IA, que no se tocó.
- Validación local: once pruebas de nube con PostgreSQL real aislado, prueba de subida en Chrome con progreso, acceso
  58/58 y build de la interfaz. Esquema oficial Vercel validado omitiendo su declaración draft-04 incompatible con algunos
  campos modernos. [CI Linux/Docker correcto](https://github.com/kalethabh/App-nube/actions/runs/46099699182), sobre `2abb14cd`:
  construcción con Node 24/Python 3.11, FFmpeg con WebP, Codex 0.167.0, Claude y Chrome. Humo **148/148** en 184 s:
  anuncio completo con MP4 H.264 1080×1920/AAC y versión cantada, con proveedores simulados. Ciclo REAL del supervisor
  contra Supabase simulado: API por cola, cierre limpio, disco borrado, restauración cifrada y segundo arranque.
  No se probaron proveedores reales ni consumo/capacidad en Vercel. El humo de CI omitió lotes de imagen, regeneración
  y modo B (banderas del workflow); no equivale a probar cada función de la app en producción.
- Vercel y Supabase YA conectados y el acceso al equipo de Vercel ya fue autorizado. Equipo de Vercel:
  `team_nUEpzGKbbdlNPJLRYAHbbhVc` (`kalethabhs-projects`). Supabase: organización `Control EFFI`,
  `giwfscxnkdyoelgesaby`. El usuario autorizó consultar el costo de un proyecto separado de Kads allí.
  get_cost cotizó 0; se intentó crear `kads-studio`, pero Supabase lo rechazó por el máximo de dos proyectos Free.
  No se creó ningún proyecto, ni se pagó, pausó, eliminó o modificó uno existente.
- Comprobación separada solicitada por el usuario: Supabase `centro-de-control` (`uicsvderlsqqqgtrqvar`) es el que
  usa producción de `centro-control-klickshoppe.vercel.app`, verificado SOLO mediante su URL pública de Supabase,
  sin leer claves. El otro proyecto es `effi-dashboard` (`hcbbagfabxrjtjjtoxid`), con tres tablas públicas:
  `effi_registros`, `effi_sync_estado`, `effi_webhook_events`; también existe una app Vercel `effi-dashboard`.
  Los alias públicos resuelven a publicaciones READY de repositorios separados: `kalethabh/centro-de-control`
  y `kalethabh/effi-dashboard`. La URL de Supabase de Effi no fue expuesta por el conector; no afirmar una asociación
  adicional no verificada. NO se ha confirmado si Effi está en desuso o si hay dependencias; no eliminarlo ni pausarlo
  sin autorización. El usuario solo pidió identificar los dos proyectos.
- Pendiente de producción: resolver el límite Free y elegir presupuesto antes de crear/activar servicios de pago;
  configurar variables privadas, migración, retorno de Google y datos reales. Vercel Pro necesario para 8 GiB; Storage Free limita objetos
  a 50 MB, insuficiente para todos los videos. El consumo de memoria del Daemon se cobra aun estando en espera.
  Tarifa inicial de memoria consultada: US$0,0212/GB-hora; 8 GiB durante 730 h ≈ US$123,81 antes de créditos,
  CPU, plan y otros consumos. No es una tarifa plana ni cotización para la cuenta. No se autorizó activar pagos.
- Revisión tras conectar/actualizar el plugin Vercel (27-11, hora Colombia): documentación actual permite
  contenedores como Functions, con escalado a cero tras 5 minutos sin tráfico y cierre SIGTERM con 30 s de gracia.
  Las Functions siguen limitadas a 4 GB en Pro/Enterprise y hasta 30 minutos en la beta extendida. Esto no es un
  reemplazo directo comprobado del proceso actual: Kads continúa generaciones después de responder al navegador.
  Una alternativa por consumo requeriría adaptar/persistir los trabajos y verificar memoria, recuperación y calidad;
  no afirmar que los nuevos contenedores eliminan por sí solos el costo del Daemon. Se conserva la implementación
  validada; no se modificó código, proyectos, planes ni datos. El conector de equipos tampoco expuso el plan de
  facturación, así que no se confirmó cuál tiene contratado el usuario. Changelog de Supabase revisado; no se
  hicieron migraciones ni nuevas solicitudes de creación. Siguen pendientes cupo y presupuesto.
  Fuentes: https://vercel.com/docs/functions/runtimes/container y https://vercel.com/docs/functions/limitations.
- Antes de decir que está desplegado y conserva calidad: probar generación real de imagen/video, estilos/Sketch/audio,
  Embudo, edición, biblioteca, landings, clonación/publicación Shopify y restauración. Costos de IA requieren aprobación.
  La adaptación local NO certifica por sí sola funcionamiento, capacidad, costo ni acabado en producción.

## Candidato económico verificado en configurador (2026-11-27)

Documentación: [PR #247](https://github.com/kalethabh/App-nube/pull/247).

El usuario pidió uno disponible para Kads completo. Candidato: Contabo Cloud VPS 8, 8 vCPU/24 GB RAM.
En el configurador público, región Unión Europea, plazo de 1 mes, Ubuntu y 150 GB NVMe: 15,50 €/mes;
con Auto Backup: 20,50 €/mes y primer pago del mismo importe, sin alta. IPv4 incluida.
La publicidad de 11,20 €/mes requiere prepagar 24 meses; no se recomienda ese compromiso antes de probar.
Solo es contratación configurable observada, no stock reservado ni entrega garantizada. No se compró,
creó cuenta ni ingresaron credenciales. Precio final/impuestos se confirman al pagar.
Reutilizar Supabase y proveedores de IA actuales; sin dominio propio. Compatibilidad técnica inferida,
no medida: falta instalar y probar imágenes, video, Embudo, landing, publicación y recuperación con los mismos
modelos/datos. No garantizar velocidad o resultados idénticos. CPU compartida; medir concurrencia y disco.
Fuente: https://contabo.com/en/vps/cloud-vps-core-8

## Aclaración vigente: despliegue mínimo sin dominio propio (2026-11-27)

Documentación: [PR #245](https://github.com/kalethabh/App-nube/pull/245).

El usuario aclaró: «Solo quiero hacer lo mismo con los mismos o mejores resultados pero ya deployado,
sin dominio, solo las herramientas necesarias para que funcione». Sustituye la propuesta previa que tomaba
DigitalOcean de US$96 + Supabase Pro como punto de partida; no es un presupuesto aceptado ni un mínimo necesario.

- Conservar la app y el motor juntos en un servidor Ubuntu x86-64 persistente, el Supabase propio existente
  y sus conexiones actuales de IA. No cambiar modelos, prompts ni datos para abaratar el alojamiento.
- Sin compra de dominio: `deploy/instalar.sh` YA propone `<IP-con-guiones>.sslip.io` y Caddy para HTTPS.
  Revisado el código y contrastado con la documentación oficial de sslip.io (certificados por HTTP-01).
  No se ejecutó el instalador ni se emitió un certificado real. IP estable y puertos 80/443 necesarios.
- Supabase Pro no es obligatorio para arrancar; Free tiene cuotas y pausa por inactividad.
  No añadir Vercel, servicios ni suscripciones sin una necesidad comprobada. Dimensionar tras probar.
- Los mismos resultados requieren trasladar investigación, referencias, biblioteca, avatares, medios y ajustes,
  y reautorizar los proveedores. Más velocidad o mejor calidad no se pueden garantizar sin pruebas reales.
- Se preguntó si ya tiene servidor o cuenta de hosting; pendiente de respuesta/acceso seguro. No se contrataron
  servicios ni se solicitaron claves por chat. Guía actualizada: `deploy/PLAN-DEPLOY-COMPLETO.md`.
- Solo documentación en esta aclaración: revisión de diferencias; no cambió código ni VERSION.

### Google y permisos

- `acceso-google.js`: OAuth de Google por Supabase, PKCE S256, verificador solo en servidor, flujo de 10 minutos ligado
  a cookie HttpOnly (prefijo __Host en HTTPS), callback de un solo uso y retorno interno. No guarda el secreto de Google.
  El administrador lo configura en el proveedor de Supabase. Correo/clave siguen funcionando.
- `app/compartido/permisos.js`: catálogo compartido. `lib/permisos.js`: control por solicitud, medios y borrado común;
  deniega rutas desconocidas a no administradores. Las acciones de traslado o creación entre secciones exigen ambas (publicar una landing, pasar imagen a video, copiar a carpeta). Las entradas necesarias (productos/investigación/biblioteca) permiten
  lectura para generadores, sin habilitar sus modificaciones. Oficina para no administradores es de consulta; chat/acciones
  globales siguen reservados al dueño para no saltarse el alcance. Claves, conexiones y actualizaciones siguen del dueño.
- El menú y las pantallas usan `/api/acceso/yo`; se ocultan secciones no permitidas, no se monta el formulario por enlace
  directo y al entrar se elige la primera sección asignada. No muestra producción, saldo, avisos ni coordinadora sin acceso.
- `deploy/supabase-permisos-google.sql`: secciones text[], funciones con security definer/RLS para leer acceso, listar
  usuarios y guardar rol+secciones juntos. Solo owner concede permisos; no se cambia al administrador ni se asigna owner.
  Revocación invalida caché de esa cuenta inmediatamente en el proceso; otras instancias hasta 30 s. UI refresca cada 15 s.
- Antes de aplicar la migración se conserva el acceso anterior de los aprobados y se avisa al administrador. El panel no
  permite afirmar un guardado si falta el SQL. Después, los no administradores parten sin secciones; los nuevos, pendientes.
  Usuarios ofrece descargar el SQL completo y muestra la dirección de retorno y si Google está habilitado.
- Los permisos son por sección, NO aislamiento de proyectos/tiendas por persona. Conectores con llave mantienen su acceso
  separado. Google de Kads NO conecta por sí mismo ChatGPT/Claude; son autorizaciones distintas del motor.
- Validado con Supabase/Google falsos y navegador: **58/58**, incluidos PKCE, cookie, replay, retorno externo, roles,
  concesión/revocación, menús, enlace directo y móvil. SQL real ejecutado en PostgreSQL aislado (PGlite): migración
  repetible, RLS, acceso inicial, prohibición de autoconceder/demover owner, concesión/revocación y secciones inválidas.
- Pendiente real: activar Google y aplicar el SQL en el Supabase del usuario, elegir dominio y verificar login real.
  No se han pedido ni leído secretos de Google, ni cambiado la base o cuentas reales.

### Recomendación de despliegue (no contratado)

El usuario no tiene dirección elegida y pidió recomendación. Ver `deploy/PLAN-DEPLOY-COMPLETO.md` y
`deploy/GOOGLE-Y-PERMISOS.md`. Propuesta: VPS x86-64 Ubuntu, 8 vCPU/16 GB, disco persistente y respaldo, con Caddy;
Supabase propio para Google/roles. Evaluar Hetzner CX43 para piloto económico si hay stock, CPX42 para trabajo diario;
DigitalOcean equivalente como alternativa. Al cerrar la recomendación se eligió DigitalOcean 8 vCPU/16 GiB/320 GiB
más Supabase Pro como propuesta concreta para producción (desde US$121/mes antes de extras); Hetzner queda
como opción de ahorro sujeta a stock. No es una contratación ni una garantía de capacidad. Tarifas y disponibilidad contrastadas en fuentes oficiales el 2026-11-27;
no comprar sin cotización final. No se ha desplegado ni migrado nada. Copiar GitHub solo no lleva medios, biblioteca,
credenciales ni rutas del Mac. Antes de cambiar al equipo, probar imagen, video, Embudo, clonación, landing, edición,
audio, Shopify y restauración reales en el servidor, con aprobación de costos cuando corresponda.

### Una ventana para actualizaciones

- `Actualizaciones.jsx` reemplaza las dos bandas; el botón Actualizar abre el mismo diálogo. Tamaño normal
  de 560 px, centrado y adaptable a móvil. Resumen desde CAMBIOS de la versión remota (GitHub) o notas de
  release pública; resumen local para activar/reiniciar. Nuevo `/api/actualizar/resumen` de solo lectura.
- Un solo controlador maneja instalar, esperar reinicio y recargar; se puede posponer por cambio/version.
  El reinicio pendiente permite cerrar la ventana y continuar viendo la app. No instala por abrir el popup.
  Se conservan las rutas de actualización existentes; la copia de desarrollo y la instalada eligen su vía.

### «Actualizar» no traía nada a las copias instaladas (2026-11-17, versión 2026-11-17q)

- Síntoma: alguien instaló con el comando, tocó «Actualizar» y no cambió nada.
- Causa 1: la última versión publicada en `kalethabh/kads-studio` es `v2026-11-16a` (`git ls-remote --tags`). El flujo
  «Publicar sola la versión nueva» de kads-studio falla desde entonces (le falta la llave `APP_NUBE_LLAVE`) y no se
  corrió `npm run publicar`.
- Causa 2: las versiones `2026-11-17p1`, `p2`, `j2`, `m1`, `l1` no cumplen `RE_VERSION` / `RE_ETIQUETA`
  (fecha + una letra): una copia instalada no las reconocería aunque se publicaran.
- Arreglo: `RE_VERSION` y `RE_ETIQUETA` aceptan un número final, `esMasNueva` compara con números (q10 > q9);
  `publicar-version.mjs` se niega a publicar una VERSION que no sea fecha + una letra (las copias viejas solo leen
  esa). **Regla desde ahora: VERSION siempre fecha + una letra** (siguiente: `2026-11-17r`).
- Falta del usuario: publicar (`npm run publicar` en su Mac, con `gh auth login`) o arreglar el flujo automático de
  kads-studio (llave de despliegue de solo lectura en App-nube + secreto `APP_NUBE_LLAVE` en kads-studio). Esta
  sesión no tiene acceso a kads-studio.

### «Actualizar» ve al instante todo lo publicado (2026-11-16, versión 2026-11-16i)

Pedido: «todos los cambios publicados me permita actualizar al instante en la app, no me sale para actualizar».
Causa: `actualizar-github.js` comparaba y bajaba la rama ACTUAL de la carpeta (`origin/<rama>`); con la carpeta en
una rama que no es `main` (o que no existe en GitHub, y entonces el fetch fallaba) lo publicado no aparecía. Además
solo revisaba cada 10 minutos y el aviso era un punto en el botón.

- `lib/actualizar-github.js`: `PUBLICADA = 'main'` (o `KADS_RAMA_PUBLICADA`); `fetch` con refspec explícito,
  cuenta `HEAD...origin/main` y `pull origin main` en la rama que esté. `revisarConMemoria()` (1 min);
  `GET /api/github/actualizar?ahora=1` pregunta sí o sí.
- `marco/BotonActualizar.jsx`: cada 2 min; al abrir pregunta ahora; `actualizarDesdeGithub()` compartida.
  `marco/BandaActualizacion.jsx` (nueva, en `App.jsx`): franja «Hay N cambios nuevos publicados» con «Actualizar
  ahora» / «Después» (guarda la fecha del último cambio en `localStorage kads:actualizacion-despues`).
- Probado: una copia en una rama vieja (`a9396e0`) veía 11 cambios de `main`; «Actualizar» los bajó (quedó en
  `2026-11-16h`, `atrasados: 0`) y pidió el reinicio. Franja en claro y oscuro sin errores JS.
- **Una sola vez en la Mac** (si su copia no tiene todavía este cambio): `git pull --no-rebase --no-edit origin main`
  en `~/Anuncios con IA` y volver a abrir la app. Después, todo llega por la franja.

### Ajustes rediseñado (2026-11-16, versión 2026-11-16h)

Pedido: «rediseña el apartado de ajustes, un diseño mejorado, más compacto, limpio y profesional». Se conserva la marca
(colores, fuentes, logo, textos); cambia la disposición.

- `pantallas/ajustes/index.jsx`: una sección a la vez (estado `activa`, `#/ajustes?seccion=<id>`; sin el seguimiento
  por desplazamiento). «Cambiar modelos» de Conexiones cambia a la pestaña Modelos. En angosto, la pestaña activa se
  desplaza a la vista.
- `ajustes.css`: bloque «Rediseño compacto» al final (cabecera h3, menos rellenos, `conexion-claude__arte` oculto en
  Ajustes, filas de Modelos y Tu PC más bajas). La página pasó de ~5.400 px a entre 900 y 1.900 px por sección.
- Pruebas: capturas de las 7 secciones en claro y oscuro y en iPhone 13 (sin desborde horizontal), sin errores JS;
  humo rápido 82/82.

### La pantalla nueva se arma sola (2026-11-16, versión 2026-11-16c)

- **El problema (visto en la Mac):** el guardado automático (`lib/guardado.js`, cada 2 min) hace `git pull` cuando
  GitHub tiene algo nuevo; eso trae `app/src` y `VERSION` pero no vuelve a armar `app/dist`. Ajustes mostraba
  2026-11-16b y la pantalla seguía siendo la vieja (sin el botón sol/luna), y «Actualizar» decía que no había nada.
- **Arreglo:** `app/server/lib/interfaz.js` compara la fecha de `app/src`, `index.html`, `public/` y `vite.config.js`
  con `dist/index.html`; cada 30 s (`vigilarInterfaz`, solo sin `--dev`) vuelve a armar si hace falta (uno a la vez,
  no reintenta si falló con los mismos archivos). `/api/estado` → `servidor.interfaz { armada, armando, error }`;
  `marco/BandaVersionNueva.jsx` muestra «Preparando la versión nueva…» y después «Hay una versión nueva de la app»
  con **Recargar**. `actualizar-github.js`: `revisar()` da `pantallaSinArmar` y «Actualizar ahora» la arma aunque
  no haya commits nuevos.
- **Prueba (modo prueba):** con la app abierta se tocó un archivo de `app/src`: a los 30 s se armó sola y apareció
  la franja con Recargar (captura de Playwright).
- **Al llegar esta versión a una app vieja:** el servidor viejo no tiene el vigilante; el aviso existente «Hay una
  versión nueva… Reiniciar la app» aparece porque cambió el servidor, y al reiniciar el vigilante arma la pantalla.

### «Kads Studio.app»: abrir la app sin Terminal (2026-11-14)

- `instalar/crear-app-mac.sh` arma con `osacompile` un applet que queda abierto (`-s`) con el ícono de Kads, en
  `~/Applications` y en el Escritorio. Al abrirlo, si la app no responde en 4455, corre el `.command` en segundo plano
  (`AIA_NO_ABRIR=1 nohup …`, registro en `~/Library/Logs/Kads Studio.log`), espera hasta 4 min y abre el navegador.
  Salir del ícono del Dock (Cmd+Q) cierra el servidor. Si no arranca, ofrece abrir la ventana del `.command`.
- El `.command` la crea solo la primera vez, y otra vez si la carpeta cambió de lugar (`Contents/Resources/raiz.txt`).

