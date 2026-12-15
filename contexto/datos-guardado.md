# Datos y guardado

Dueño: `datos-guardado` (cuenta A) · Alcance: Productos, Biblioteca, Carpetas, Aprendizajes, guardado y nube · Última revisión: 2026-12-15

> Ficha de estado: se reescribe cuando algo cambia; no se le agregan entradas al final. Máximo 10 KB. El detalle con fechas, PRs y pruebas va en `contexto/historial/datos-guardado/`.

## Estado actual

- **Copia de la nube (rama `ag/plataforma/nube-ola-1`, sin fusionar):**
  - T15: la copia en disco se comprueba antes de dar por buena. `deploy/nube/respaldo.mjs` y `estado.mjs`. Evidencia: `probar-copia-nube.mjs` sin fallas.
  - T22: Inicio avisa cuando la copia de la nube está atrasada o pesa demasiado (`app/src/pantallas/inicio/AvisosNube.jsx`, `app/src/datos/nube.js`), y Guardado muestra las fechas (`app/src/pantallas/ajustes/Guardado.jsx`). Evidencia de T22: 92 y 30 bien, 0 mal.
- **Probado en simulación (modo prueba, sin gasto):** papelera (`probar-papelera` 9/9, `probar-papelera-app` 21/21, `probar-papelera-limpieza` 13/13), carpetas y productos (`probar-carpetas-producto` 5/5, `probar-carpetas-productos-ui.cjs` 28/28), logo (`probar-logo-producto` 4/4, `probar-logo-producto-ui.cjs` 14/14), nube (`probar-archivo-nube` 30/30, `probar-almacenamiento` 14/14, `probar-nube` 10/10, `probar-nube-ver` 8/8) y `vite build`.
- **Sin probar en la Mac:** el logo del producto, renombrar carpetas, «Nuevo producto», la papelera con Drive real ni con los 5 GB reales. Tampoco hay prueba con Drive real del respaldo de clips.
- **Sin probar con Supabase ni Vercel reales:** la copia de la nube de Kads (el proyecto aún no existe).
- No se corrieron `probar-carpetas.mjs` (escribe un `.env` falso si falta) ni `probar-nube-motor.mjs` (exige contenedor desechable).

## Cómo funciona

- **Papelera recuperable** (PRs #289 y siguientes): `lib/papelera-recuperable.js` mueve lo borrado de Biblioteca (avatar, música, imagen, clip) y de Carpetas a `temp/_papelera/<id>/piezas/` con `elemento.json` escrito antes de mover; restaurar no pisa nada (409). Rutas en `rutas/papelera.js` (`GET /api/papelera`, `POST …/:id/restaurar`, `POST …/vaciar`, `DELETE …/:id` con `{confirmar:true}`). Pantalla: `pantallas/biblioteca/Papelera.jsx`. `temp/_papelera/` está en `.gitignore`.
- **Limpieza de la papelera:** `lib/papelera-limpieza.js` `plan()` marca `copia`, `venceEn`, `aVaciar` (`vencido` a 30 días, `tope` pasados 5 GB, lo más viejo primero). Solo se vacía lo que tiene copia en la nube (mismo tamaño y sha256) o en git subido; lo demás nunca se borra solo. `casiLlena` avisa al pasar el 80 %.
- **Respaldo de clips:** `archivador.respaldar({ extras })` copia (verificado, sin liberar) los clips de `mis_archivos/biblioteca/clips/` a `<carpeta de nube>/biblioteca/clips/<estilo>/` y los de Carpetas a `<carpeta de nube>/carpetas/<id>/videos/`.
- **Borrar generaciones y carpetas de generación:** `POST /api/generaciones/:tipo/borrar` (protegido por origen) mueve a `temp/_descartados/`; rechaza todo si algo está activo.
- **Carpetas de generación por producto o proyecto:** `pantallas/generacion/`; enlaces `?carpeta=producto:<id>` o `?carpeta=proyecto:<id>`.
- **Carpetas de la app:** `lib/carpetas.js` (`ligarProducto`, `renombrar` con 409 si el nombre existe); filtro en Mis anuncios y Biblioteca con `pantallas/carpetas/FiltroCarpeta.jsx`. Productos: `lib/productos.js` (`guardarLogo`, `rutaLogo`, `urlLogo`), `pantallas/productos/LogoProducto.jsx` y `NuevoProducto.jsx`; rutas `PUT/GET/DELETE /api/productos/:id/logo`.
- **Guardado y nube:** Ajustes → Guardado (local, Drive automático o carpeta sincronizada); `lib/almacenamiento.js`, `lib/archivo-nube.js`, `lib/en-la-nube.js` (lee `temp/<slug>/app/en-la-nube.json`); la elección vive en `app/.guardado-config.json`. Una carpeta nueva conserva copia local por defecto.
- **Biblioteca:** al terminar un anuncio, `guardarPersonajesDelAnuncio` (`lib/biblioteca.js`) crea un avatar con `origen: <slug>`.

## Decisiones vigentes

- Nada se borra sin poder recuperarlo: borrar mueve a la papelera (2026-12-02, encargo D).
- Papelera: 30 días, tope de 5 GB, solo se vacía lo que ya tiene copia, y cada vaciado espera el clic del usuario; nunca se vacía sola (2026-12-02, #289).
- Aviso de papelera al pasar del 80 % del tope, una vez por sesión en Biblioteca (2026-12-02, #289).
- La carpeta se liga a un producto con `carpeta.json.productoId` (usuario, 2026-12-02).
- Productos se pueden crear sin anuncio con «Nuevo producto» (2026-12-03); la ficha de la IA se arma en el paso «Tu producto» del primer anuncio.
- Renombrar una carpeta solo cambia `carpeta.json.nombre`; el id, la ruta y la copia en la nube no cambian (2026-12-03).
- El logo del producto es PNG de hasta 800 px; el anterior va a la papelera como `logo-de-producto` (2026-12-03).
- Copia semanal fuera de Supabase, porque sus copias diarias no incluyen los archivos (D-040).
- En la nube nada corre solo antes de su etapa, y lo importado de la Mac espera al dueño (D-054, D-066, T52).

## Pendientes

1. Probar en la Mac: logo, renombrar carpeta, «Nuevo producto» y la papelera con Drive real (usuario con `datos-guardado`).
2. Plano de la nube: T38 (los ajustes no se borran si el archivo se daña) y T40 (aviso de anuncios sin copia). Quien: `datos-guardado`, etapa 14 del plano.
3. Traer de vuelta un clip desde la nube cuando falta el .mp4 y en otro computador (hoy a mano) (`datos-guardado`).
4. Reconocer como «con copia» avatares, música e imágenes de la biblioteca (van al repositorio de la biblioteca; hoy cuentan «sin copia» y no se vacían solos) (`datos-guardado`).
5. Sumar a la papelera nueva los anuncios (`temp/_descartados/`) y generaciones, que tienen papelera propia sin pantalla para restaurar (`datos-guardado`).
6. Centro de avisos global: el aviso de papelera solo sale dentro de Biblioteca (`datos-guardado` con `diseno`).
7. Pregunta abierta al usuario: ¿basta con mostrar unos días antes lo que se va a vaciar? (usuario).
8. Clips e imágenes antiguos sin producto escrito no salen al filtrar por una carpeta; no se avisa de productos con el mismo nombre al crear (`datos-guardado`).

## Cómo probar

En modo prueba (`ANUNCIOS_MODO_PRUEBA=1`), sin gasto:

- `node --test app/herramientas/probar-papelera.mjs` y `probar-papelera-limpieza.mjs`
- `node app/herramientas/probar-papelera-app.mjs`
- `node --test app/herramientas/probar-carpetas-producto.mjs` y `probar-logo-producto.mjs`
- `probar-carpetas-productos-ui.cjs` y `probar-logo-producto-ui.cjs` (app real en 4471)
- `probar-archivo-nube`, `probar-almacenamiento`, `probar-nube`, `probar-nube-ver`, `probar-copia-nube`, `probar-avisos-nube` y `vite build`.

## Historial

- `contexto/historial/datos-guardado/2026-12.md`: T15 y T22 (2026-12-15).
- `contexto/historial/datos-guardado/hasta-2026-12-14.md`: todo lo anterior, tal cual. Búscalo con Grep en vez de leerlo entero.
