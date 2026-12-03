# Contexto · Datos y guardado

Dueño: `datos-guardado`. Alcance: Productos, Biblioteca, Carpetas, Aprendizajes, guardado y nube.
Lo escribe solo el chat AG-datos-guardado. Cada entrada nueva va arriba, con fecha: qué quedó terminado, cómo se probó y sus
límites (simulado o probado en la Mac), PR, pendientes reales y siguiente paso.
Entradas traídas de `CONTEXTO-PROYECTO.md` el 2026-12-01 sin cambiarles una palabra, en su orden original (lo más nuevo arriba).

## Logo de cada producto (2026-12-03)

Rama `ag/datos-guardado/logo-producto` (sale de la de #312: comparten `pantallas/productos/index.jsx`). Pedido del usuario:
un campo «Logo» en Productos para que salga junto al de Kads en los entregables de Investigación, que ya lo leían de
`temp/_productos/<id>/logo.png` (`modos-investigacion/index.js` `rutaLogoProducto`, sin cambios).

- `lib/productos.js`: `guardarLogo(id, bytes)` (PNG, JPG o WEBP; todo queda en PNG con su transparencia y de 800 px como
  mucho; HEIC, AVIF o lo que no es imagen se rechaza con 400), `rutaLogo`, `urlLogo` (con `?v=` para no quedar en caché) y
  `logo` en `listarProductos()`. El logo anterior no se pisa: va a la papelera como `logo-de-producto`.
- Rutas: `PUT/GET/DELETE /api/productos/:id/logo`. Quitar lo manda a la papelera (Biblioteca → Papelera, con «Deshacer»).
- Pantalla: al abrir un producto en `#/productos`, una franja «Logo» con la vista, «Subir logo»/«Cambiar logo» y quitar
  (`pantallas/productos/LogoProducto.jsx`). La papelera muestra «Logo de un producto».
- Datos existentes: un `logo.png` dejado a mano se ve y se puede cambiar; nada más cambia.
- Pruebas (modo prueba): `node --test app/herramientas/probar-logo-producto.mjs` 4/4; `probar-logo-producto-ui.cjs`
  (app real en 4471) 14/14 en oscuro y claro, con capturas; build de Vite correcto. Falta verlo en la Mac.

## Renombrar carpetas y crear un producto sin anuncio (2026-12-03)

Rama `ag/datos-guardado/carpetas-productos`. Pedido del usuario (cola del 2026-12-03): renombrar carpetas desde la pantalla y
crear un producto sin pasar por un anuncio. Reemplaza la decisión del 2026-12-02 «productos solo desde Nuevo anuncio».

- Carpetas: el título de `#/carpetas/<id>` lleva un lápiz «Renombrar la carpeta» que lo cambia por un campo con Guardar y
  Cancelar (Escape también cancela). `lib/carpetas.js` `renombrar` ahora rechaza (409) el nombre de otra carpeta, sin
  importar mayúsculas; la misma carpeta sí puede cambiar sus mayúsculas. Solo cambia `carpeta.json.nombre`: el id, la ruta en
  `temp/_carpetas/<id>/`, el producto ligado y la copia en la nube (`carpetas/<id>/videos/`) siguen iguales.
- Arreglo de paso: en el detalle de la carpeta, `useProductosDeCarpeta()` iba después del `return` de error (orden de hooks).
- Productos: botón «Nuevo producto» en la cabecera de `#/productos` y en su estado vacío. Ventana
  (`pantallas/productos/NuevoProducto.jsx`) con nombre (obligatorio), tipo, link y foto principal (opcionales). Usa lo que
  ya había: `POST /api/productos` y `PUT /api/productos/:id/fotos/1`. No lanza la ficha de la IA: se arma, como siempre,
  en el paso «Tu producto» al hacerle el primer anuncio (el aviso trae «Hacerle un anuncio» → `#/nuevo?producto=<id>`).
  No se gasta nada.
- Datos existentes: no cambian. No se revisa si ya hay un producto con el mismo nombre (lo resuelve «Unir productos»).
- Pruebas (modo prueba): `node --test app/herramientas/probar-carpetas-producto.mjs` 5/5 (2 nuevas: renombrar y producto
  suelto); `probar-carpetas-productos-ui.cjs` (nuevo, app real en 4471) 28/28 en oscuro y claro, con capturas; build de Vite
  correcto. Falta verlo en la Mac.

## Carpetas como filtro en Mis anuncios y Biblioteca (2026-12-02)

Rama `ag/datos-guardado/carpetas-filtro`. Pedido del usuario: un selector «Carpeta: todas / <nombre>» arriba de la lista en
Mis anuncios y en Biblioteca, en vez de una pestaña aparte (la pestaña Carpetas se queda para crear y borrar). Decisión del
usuario sobre el vínculo: **la carpeta se liga a un producto** (`carpeta.json.productoId`, que ya existía y casi no se usaba).

- `lib/carpetas.js` `ligarProducto(id, productoId|null)` y validación de producto al crear; `PUT /api/carpetas/:id` acepta
  `productoId` (o `nombre`). `resumenAnuncio` suma `productoId` (del `brief.json`) para poder filtrar.
- Pantalla Carpetas: elegir el producto al crear la carpeta y cambiarlo dentro de ella («Sin producto» la suelta).
- `pantallas/carpetas/FiltroCarpeta.jsx` (componentes existentes, sin estilos nuevos): Mis anuncios filtra por `productoId`;
  Biblioteca filtra Imágenes y Clips por el nombre del producto (guardan el nombre, no el id). Avatares y música no tienen
  producto: no se filtran. Una carpeta sin producto no filtra y la pantalla lo dice. La elección se recuerda mientras la
  app esté abierta (`sessionStorage`).
- Datos existentes: las carpetas actuales quedan «sin producto» hasta que el usuario les elija uno.
- Pruebas (modo prueba): `node --test app/herramientas/probar-carpetas-producto.mjs` 3/3, build de Vite correcto,
  `probar-papelera-app.mjs` 21/21. Límites: no se renombraba una carpeta desde la pantalla (resuelto el 2026-12-03); clips e
  imágenes antiguos sin producto escrito no salen al filtrar por una carpeta.

---

## Papelera: aviso al pasar del 80 % del tope (2026-12-02)

Rama `ag/datos-guardado/papelera-aviso`. El usuario confirmó que cada vaciado espera su clic (nunca se vacía solo) y pidió
un aviso en la app cuando la papelera pase del 80 % de los 5 GB. `plan()` trae `casiLlena`; Biblioteca muestra un aviso fijo
una vez por sesión («La papelera casi se llena», con botón «Abrir papelera») y la pestaña Papelera una nota. #289 fusionado.
Pruebas: `probar-papelera-limpieza.mjs` 13/13. Límite: el aviso solo sale dentro de Biblioteca; no hay aún un centro de avisos global.

---

## Papelera: 30 días, tope de 5 GB y vaciado solo de lo que tiene copia (2026-12-02)

Rama `ag/datos-guardado/papelera-30-dias`. Regla del usuario: 30 días en la papelera y tope de 5 GB; si se pasa, se vacía
primero lo más viejo, pero solo lo que ya tiene copia en la nube; lo que no tiene copia nunca se borra solo y la app avisa;
antes de vaciar algo se lo muestra en la pantalla de la papelera.

- `lib/papelera-limpieza.js` (nuevo): `plan()` marca cada elemento con `copia`, `venceEn` (días) y `aVaciar` (`vencido` a los
  30 días, `tope` si se pasa de 5 GB, lo más viejo primero). «Tiene copia» = todo archivo del elemento que no viaja por GitHub existe en la carpeta de la nube donde el guardado lo copia
  (`biblioteca/clips/<estilo>/`, `carpetas/<id>/videos/`) con el mismo tamaño y sha256. Se decide por el lugar: en la biblioteca el .json y las imágenes
  cuentan solo si `crearCopiaEnGit` comprueba que su última versión en git es idéntica y ya está en la rama remota (sin
  repositorio, o sin subir, no hay copia: caso de las instalaciones desde zip); los videos siempre exigen la copia de la nube. En una carpeta
  todo salvo `carpeta.json` (el `.gitignore` deja sus fotos solo en este computador y el guardado no las copia: una carpeta con
  fotos cuenta «sin copia»). Avatares, música e imágenes de la biblioteca no tienen nada que copiar: «sin copia», no se vacían solos. `vaciar(ids)` vuelve a calcular el plan y borra solo lo propuesto hoy.
- `rutas/papelera.js`: `GET /api/papelera` devuelve el plan; `POST /api/papelera/vaciar` (`{confirmar:true, ids}`, solo desde la app).
- Pantalla (Biblioteca → Papelera): cada elemento dice si tiene copia y cuándo se puede vaciar; un recuadro «N cosas listas
  para vaciar» abre una confirmación con la lista; avisos cuando hay vencidos sin copia, se pasa del tope o no hay carpeta de nube.
- **Nada se vacía solo**: decisión provisional, cada vaciado espera el clic del usuario (pregunta pendiente: ¿basta con mostrarlo
  unos días antes?). Datos existentes: no cambian.
- **Pruebas (modo prueba, sin gasto)**: `node --test app/herramientas/probar-papelera-limpieza.mjs` 7/7 y `probar-papelera.mjs` 9/9;
  JSX de la pantalla compila con esbuild. No se pudo armar con Vite ni correr `probar-papelera-app.mjs` en esta sesión (faltan
  las dependencias de `remotion/`). No probado en la Mac con Drive real ni con la papelera de 5 GB real.
- **Límites**: copias de avatares/música/imágenes (van al repositorio de la biblioteca) no se reconocen todavía; traer clips
  desde la nube en otro computador sigue a mano.

---

## Papelera recuperable de Biblioteca y Carpetas, y respaldo de los videos de clips (2026-12-02)

Rama `ag/datos-guardado/papelera` (encargo D del modo autónomo). Pedido: «papelera recuperable para carpetas, avatares y
clips de la Biblioteca, y respaldo de los clips. Nada se borra sin poder recuperarlo».

- **Papelera** (`lib/papelera-recuperable.js`): borrar un avatar, una música, una imagen o un clip de la Biblioteca, una
  carpeta entera o un archivo de una carpeta ya no usa `rmSync`: se mueve a `temp/_papelera/<id>/piezas/` con
  `elemento.json` (tipo, nombre, fecha, peso y la ruta de origen de cada pieza, escrito ANTES de mover). Si una pieza no
  se puede mover, lo ya movido vuelve. Restaurar no pisa nada (409 si hay algo con el mismo nombre) y termina una
  restauración cortada a mitad. Las apps de prueba usan `temp/_modo-prueba-<puerto>/papelera`. `temp/_papelera/` está en
  `.gitignore`: es de este computador.
- **Rutas** (`rutas/papelera.js`): `GET /api/papelera`, `POST /api/papelera/:id/restaurar` (pide sincronizar la biblioteca
  si vuelve algo suyo), `DELETE /api/papelera/:id` con `{ confirmar: true }`. Las de borrar de Biblioteca y Carpetas
  devuelven `papelera: <id>`. Escrituras protegidas por origen de la app.
- **Pantalla**: pestaña «Papelera» en Biblioteca (`pantallas/biblioteca/Papelera.jsx`; también `#/biblioteca?pestana=papelera`)
  con «Devolver» y «Borrar para siempre» (confirmación). Los avisos de borrar en Biblioteca y Carpetas traen «Deshacer».
  Sin componentes nuevos compartidos.
- **Respaldo de clips**: `archivador.respaldar({ extras })` copia (verificado, nunca libera) los videos de
  `mis_archivos/biblioteca/clips/` a `<carpeta de nube>/biblioteca/clips/<estilo>/` y los de las Carpetas a
  `<carpeta de nube>/carpetas/<id>/videos/`. Antes no tenían ninguna copia (fuera del `.gitignore` de los dos repos y del
  archivado). Un clip borrado conserva su copia en la nube.
- **Datos que ya existían**: no cambian de lugar ni de forma. Lo borrado antes de este cambio no se puede recuperar
  desde la pantalla (para la biblioteca queda el historial de su repositorio, salvo los .mp4).
- **Pruebas (modo prueba, sin gasto)**: `node --test app/herramientas/probar-papelera.mjs` 9/9 (incluye rutas fuera de la
  app, registro alterado, falla a mitad y respaldo de extras); `node app/herramientas/probar-papelera-app.mjs` 21/21 con la
  app real (biblioteca y papelera aisladas, origen externo rechazado); regresión: `probar-archivo-nube` 30/30,
  `probar-almacenamiento` 14/14, `probar-nube` 10/10, `probar-nube-ver` 8/8, `probar-nube-cliente` OK.
  No se corrió `probar-carpetas.mjs` (escribe un `.env` falso si falta) ni `probar-nube-motor.mjs` (exige contenedor desechable).
- **Límites**: no probado en la Mac ni con Drive real. Los clips solo se copian a la nube; traerlos de vuelta en otro
  computador sigue siendo a mano (pendiente).
- **Preguntas al usuario**: (1) ¿cuántos días se guarda lo de la papelera antes de vaciarse sola? Provisional: nunca se
  vacía sola. (2) ¿un límite de espacio para la papelera? Provisional: ninguno; la pestaña muestra cuánto ocupa.
- **Pendiente**: borrar anuncios (`temp/_descartados/`) y generaciones siguen con su papelera propia sin pantalla para
  restaurar; se podrían sumar a esta. Traer de vuelta un clip desde la nube cuando falta el .mp4.

---

## Versiones del 2026-11-17q al 2026-11-30b (repartidas de «Estado para retomar»)

Cada línea de abajo es un trozo de una de las tres líneas largas de «Estado para retomar» de `CONTEXTO-PROYECTO.md`, cortada en cada «Antes: `versión`», sin cambiarle nada. Lo más nuevo arriba.

Antes: `2026-11-18x`: VER LO QUE ESTÁ EN LA NUBE: `lib/en-la-nube.js` (lee temp/<slug>/app/en-la-nube.json sin importar guardado.js: `archivoEnNube`, `finalEnNube` (slug por prefijo más largo), `finalesEnNube`, `enLaNube`). `rutas/archivos.js` y `rutas/miniaturas.js` sirven la copia de la nube si falta el archivo local (Range incluido). `lib/anuncios.js`: `versionesDe` suma los finales que solo están en la nube (`enLaNube: true`, antes el anuncio quedaba «en producción» al liberar el MP4), `leerCarpeta` suma img/ y video/ de la marca, `firmaDe` mira en-la-nube.json, el resumen trae `enLaNube`. Pantalla: marca «En la nube» en Anuncios y aviso más corto en la entrega. LANDINGS: `#/landings` (próximamente, `pantallas/landings/`), menú «Landings» con «Pronto» (`item.pronto`). Pruebas: probar-nube-ver 8/8 (anuncio y nube falsos, app real en 4482), humo 86/86, pantallas 14/14. 

---

## Borrar carpetas y generaciones (2026-11-24s)

Implementación: [PR #206](https://github.com/kalethabh/App-nube/pull/206).
Distribución: [v2026-11-24s](https://github.com/kalethabh/kads-studio/releases/tag/v2026-11-24s).

La release pública r ya existía desde antes del merge de PR #206, con el paquete anterior.
Se reserva **s** con [PR #207](https://github.com/kalethabh/App-nube/pull/207) para que las copias con r detecten también el cambio; no se reemplaza silenciosamente r.

Pedido: permitir borrar carpetas o generaciones. La entrada compartida de las seis secciones de generación
ahora tiene «Borrar generación» en cada tarjeta y «Borrar carpeta» tanto fuera como dentro de la carpeta.
La carpeta agrupa referencias por producto/proyecto; borrar carpeta quita sus generaciones de la sección
(y del estilo visible, si está filtrado), no el producto ni generaciones de otras secciones.

- Modal con nombre, número y lista exacta. Cancelar no muta; cerrar está bloqueado durante la solicitud.
  Diseño comprobado en claro/oscuro y móvil, incluidos botones sin desborde.
- `POST /api/generaciones/:tipo/borrar` protegido por origen de la app. Recibe IDs explícitos + grupo;
  valida tipo, pertenencia y existencia de todos antes de mover ninguno. No descubre proyectos nuevos para
  añadirlos a una confirmación anterior. Máximo 500 proyectos por solicitud.
- Revisa cola/conductor, sesiones de guion/voz, imágenes y títulos del Embudo, Sketch, Cambiar producto,
  actividad de landing y subida a tienda. Si uno está activo se rechaza todo el alcance antes de mover.
- Usa la papelera existente `temp/_descartados/`; videos, Sketch y Cambiar producto mueven además sus
  salidas propias de `output/`. No cambia biblioteca, productos, investigación, copias guardadas o tiendas.
  No elimina páginas publicadas ni copias remotas. Recuperación manual con el mecanismo existente de papelera;
  esta entrega no incorpora una pantalla para restaurar.
- Movimientos sin esperas entre prevalidación y ejecución. Si falla el sistema de archivos a mitad, devuelve
  IDs eliminados y errores por proyecto; el modal deja solo los pendientes para reintentar. Actualiza listas.
- Validación sin gasto: fixtures reales para las seis familias, archivos en papelera, salidas propias,
  borrado conjunto y conservación de proyectos fuera del alcance; rechazo de carpetas ajenas, tipos/IDs
  inválidos y proyectos activos/desaparecidos antes de mover. Chrome en seis secciones: cancelar, error 409,
  borrado individual y de carpeta; ruta rechaza origen externo. Embudo **59/59**, incluido rechazo de borrado
  con varias secciones generándose. Compilación correcta. Humo rápido **85/86**: único fallo por Python del sistema 3.9.6, inferior al 3.10–3.13 requerido (mismo límite del equipo, sin cambios de instalación). Fallo parcial de archivo abierto probado con fixture. No se borraron proyectos reales del usuario.

## Carpetas por producto o proyecto en generación (2026-11-24o)

Implementación: [PR #203](https://github.com/kalethabh/App-nube/pull/203).
Distribución: [v2026-11-24o](https://github.com/kalethabh/kads-studio/releases/tag/v2026-11-24o).

Pedido confirmado: «Sí, carpetas por producto o proyecto». Se abre primero el índice de carpetas, no el
formulario. Alcance: `/imagenes`, `/nuevo` (también un estilo concreto), `/embudo-whatsapp`, `/landings`,
`/sketch` y `/cambiar`. Investigación ya tenía su índice por producto; Biblioteca y Shopify mantienen sus
funciones propias. No se crean carpetas con nombres libres ni se mueven archivos: el usuario eligió agrupación
por producto/proyecto, no un administrador de carpetas manuales.

- `pantallas/generacion/` contiene entrada compartida, normalización de resúmenes y cuadrícula de carpetas.
  Lee las APIs existentes y agrupa por **productoId**, nunca solo por nombre. Proyectos antiguos sin vínculo
  de producto tienen su propia carpeta por identificador. Los productos homónimos no se mezclan.
- Enlaces persistentes: `?carpeta=producto:<id>` o `?carpeta=proyecto:<id>`. Dentro se listan sus generaciones
  con estado, fecha y enlace al detalle existente. Búsqueda independiente de carpetas/proyectos; al navegar
  se limpia la búsqueda anterior. Los nombres se actualizan con el catálogo de productos.
- App envuelve las seis entradas: `?crear=1` abre su formulario; detalles y enlaces antiguos con producto,
  pasos, anuncios o simulación conservan acceso directo. Un estilo en `/nuevo?estilo=...` filtra sus videos;
  continuidad también se filtra. Crear desde carpeta de imágenes/videos pasa producto; video conserva estilo.
- Sketch y Cambiar producto exponen su productoId ya guardado en la lista; Embudo añade estado de trabajo.
  Sus formularios de creación ya no repiten las listas planas de otros proyectos.
- Landings separa creación y detalle con `/landings?proyecto=<id>`, abre su vista previa y conserva medir,
  analizar, descargar, Shopify y borrar dentro del proyecto. Al crear navega a su detalle. Shopify sigue
  dedicado a conectar tiendas; los cambios en tiendas siguen en `/landings/tiendas`.
- Validación: prueba de interfaz con fixtures de las **seis secciones**, agrupación de dos proyectos del
  mismo producto, homónimos con IDs distintos, proyectos antiguos sin producto, filtro por estilo,
  búsqueda, recarga de carpeta, enlaces de creación, detalle de landing, seis formularios, temas oscuro/claro
  y móvil 390 px sin desborde, sin errores de página ni solicitudes de generación. Chrome local real con
  datos sintéticos; no se probaron generaciones de pago. Build y extracción/prompt del Embudo pasan.
  Regresión del Embudo **39/39** y su interfaz pasan entrando por las nuevas carpetas.

### Los personajes de cada anuncio se guardan solos como avatar (2026-11-13)

- Al terminar un anuncio (fuera del modo prueba), `guardarPersonajesDelAnuncio` (lib/biblioteca.js, llamado desde
  conductor.js junto a la música) crea un avatar con sus hojas de personajes. Los asigna a los roles de `ROLES_AVATAR`:
  primero por id y si no por orden, y el resto como extras hasta el límite del estilo. Queda `origen: <slug>` en avatar.json
  para no repetirlo. No guarda nada si el anuncio ya usaba un avatar de la biblioteca o si faltan los roles obligatorios.
- `personajesDelAnuncio` solo toma referencias de tipo personaje (no lugares u objetos). Si el anuncio ya se archivó en
  la nube (`app/en-la-nube.json`), copia la imagen de vuelta a temp/ desde esa carpeta. Antes el botón «Guardar sus
  personajes como avatar» decía «Ese anuncio no tiene hojas de personajes» en los anuncios archivados.

### Carpeta de guardado configurable (2026-11-11b)

**Ajustes → Guardado** permite guardar los medios en este computador, usar la detección de Drive o elegir una
carpeta sincronizada (Google Drive para escritorio, Dropbox, OneDrive). No es una conexión directa a la API de Drive:
el cliente de escritorio sincroniza las copias y la app sigue produciendo/editando con archivos temporales locales.
La selección vive solo en este equipo (`app/.guardado-config.json`, ignorado y protegido de actualizaciones).
`lib/almacenamiento.js` valida la carpeta y abre el selector nativo; `lib/archivo-nube.js` copia y recupera con
verificación de contenido y ubicaciones por archivo. Una carpeta nueva conserva copia local por defecto; liberar
espacio es opcional para videos con restauración integrada. Los lotes de imágenes, Cambiar producto y Sketch se
copian sin borrar sus originales. Cambiar de carpeta mantiene recuperables las ubicaciones archivadas anteriores.
Los modelos se eligen en **Ajustes → Modelos** o junto al costo antes de aprobar un anuncio.

