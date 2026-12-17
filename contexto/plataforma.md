# Plataforma

Dueño: `plataforma` (cuenta A) · Alcance: arranque, Ajustes, cuentas y acceso, Actualizar, instaladores, despliegue en la nube y extensión · Última revisión: 2026-12-15

> Ficha de estado: se reescribe cuando algo cambia; no se le agregan entradas al final. Máximo 10 KB. El detalle con fechas, PRs y pruebas va en `contexto/historial/plataforma/`.

## Estado actual

**Plano de la nube en curso (2026-12-15).** Rama `ag/plataforma/nube-ola-1` (worktree `App-nube-ola-1`, en la Mac del dueño): más de 80 commits sobre `main`, que queda incluido entero. Sin PR abierto y sin fusionar. Nada está desplegado.

- **Etapa 1 hecha; hasta la etapa 3 (landing) faltan T25 y T26.** Tags `mp-T*`. Evidencia en `masterplan/evidencia/`. Relevo: `masterplan/relevos/06-ola-7.md`.
- **T54 hecha (`mp-T54`):** Kads cabe en el Supabase gratis: importa solo productos, 50 MB por archivo, aviso a los 700 MB, menos descarga en reposo y cupo bajo en la puerta para quien no tiene cuenta aprobada.
- **T55 hecha (`mp-T55`):** en la nube no hay botón «Actualizar». Al llegar una versión nueva, el motor viejo espera sus trabajos hasta 59 minutos, deja leer, guardar y cancelar, y rechaza generaciones nuevas. Sin trabajos, cierra los guardados, espera los que van en camino y cambia. Lo que no termine queda «Por revisar».
- **Faltan T25 (etapa 2: anuncio de imagen real) y T26 (etapa 3: landing real).** Las hace el usuario con `plataforma`.
- **Después (T27 a T50):** video, etapas 4 y 5, revisión, firmas y diseño. Ver `masterplan/plan/tareas.json`.
- **Probado en simulación** (modo prueba, proveedores falsos): las pruebas de cada tarea según su evidencia. Con las fallas de abajo.
- **Probado en la Mac:** solo la app local (versión 2026-11-28a).
- **Sin probar con servicios reales:** Vercel (memoria, costo, procesos largos), Supabase de Kads (el proyecto aún no existe), Google, Gmail para los códigos, instaladores en Mac y Windows nuevos, Apify con token real, conector con claude.ai.
- **Versión pública:** v2026-12-04a en `kalethabh/kads-studio`. Fusionar en `main` publica a las copias instaladas: solo con el sí del usuario.

**Falla conocida en el worktree:** `probar-imagen-ads` da 155 de 156 porque la copia de trabajo no trae `app/muestras/` (sparse checkout). Las pruebas de T09 se repitieron el 2026-12-15 y salen bien; su evidencia vieja registra un clic tapado por la ventana Actualizar.

## Cómo funciona

- Arranque: `app/inicio/arrancar.mjs`; lanzadores «Abrir Anuncios con IA.command/.bat»; app sin Terminal: `app/inicio/crear-app-mac.sh`.
- Pruebas por grupo (T01): `npm run probar -- rapido|seguridad|nube|completo`, en `app/herramientas/probar-todo.mjs`. Sin gasto.
- Permisos (T02, T05): la ruta se normaliza una sola vez en `app/compartido/ruta-normal.js`; sin la función de permisos, quien no es dueño recibe 403 `PERMISOS_SIN_PREPARAR`. Límite de intentos por correo y por dirección (T07, `lib/acceso.js`).
- Cabeceras de seguridad en la app y en la puerta (T06, `app/compartido/cabeceras.js`).
- Etapas de la nube (T16, T52): `KADS_ETAPA` (en Vercel) abre las secciones de su etapa; lo cerrado no aparece y nada corre solo antes de su etapa (`app/compartido/permisos.js`, `entornoNube`).
- Ajustes en la nube (T09): Conexiones muestra qué claves existen, nunca su valor, y las guarda como variables de Vercel (`409 CLAVES_EN_VERCEL`). La IA de textos recibe solo las variables que necesita (lista permitida, T10).
- Actualizar: `lib/actualizar-github.js`, `marco/Actualizaciones.jsx`, `lib/interfaz.js`. VERSION siempre fecha + una letra.
- Nube: `vercel.json` (motor en `iad1:0`, apagado por defecto), `api/puerta.mjs`, `deploy/nube/puerta.mjs`, `deploy/nube/motor.mjs`, `deploy/nube/arrancar.mjs`. SQL: `deploy/supabase-motor.sql`, `supabase-motor-2.sql` (T12, se puede correr dos veces), `supabase-kads.sql`, `supabase-permisos-google.sql`.
- Respaldo: `deploy/nube/estado.mjs` (T11: baja cada bloque una vez y sube primero lo de menos de 1 MB; nunca `.env`, `.git` ni credenciales). Sesiones de Claude Code y ChatGPT (Codex) del motor, cifradas. Copia en disco comprobada (T15, `deploy/nube/respaldo.mjs`).
- **Etapa 1 cerrada (2026-12-16, D-079):** https://kads-studio.vercel.app, motor apagado por defecto, 4 productos.
- **Claude y ChatGPT en la nube (T56, NUBE-017):** enlace y código en Ajustes › Conexiones (`claude-login.js`, `codex.js`); solo los ve quien administra. Codex es el de la imagen (`via: 'imagen'`). La nube no vuelve a armar la interfaz. Prueba: `probar-cuentas-nube.mjs`. Programas reales sin cuenta: `probar-ia-contenedor.mjs` (CI). El respaldo salta los temporales, enlaces e índices de Codex (T57).
- Importar desde la Mac: `node deploy/nube/respaldo.mjs importar-nube <carpeta>`, con el motor apagado.
- Guía para el usuario: `deploy/VERCEL-PRO-PASO-A-PASO.md`. Tope de gasto de Vercel: 15 USD al empezar, se ajusta al ver Usage en la etapa 1 (D-062).

## Decisiones vigentes

- **Presupuesto de costo adicional cero (D-045, usuario):** Vercel Pro con su uso incluido y, desde D-071, Supabase gratis. Sin cómputo mayor, complementos, AI Gateway, Marketplace ni proveedores que cobren. Lo que cobre más va a `masterplan/backlog.md` (fase futura): motor siempre encendido, APIMart (D-047; reemplaza lo decidido el 2026-12-12/13, que ya no se implementa ahora), AI Gateway, más de 3 personas haciendo videos, Contabo.
- **Supabase gratis (D-071, D-072, usuario; reemplazan a D-061):** Kads va en una organización gratis, separada de Control EFFI, con un proyecto nuevo creado en la etapa 1. Topes: 1 GB de archivos, 5 GB de descarga al mes, 500 MB de base, 50 MB por archivo, pausa tras 1 semana sin uso. La Mac completa no cabe: al empezar se suben solo los productos (D-074). Falta T54 (adaptar guía, importación y avisos) antes de T24. Centro de control y Effi no se tocan.
- **Orden de etapas (D-054):** 1) encender y entrar; 2) anuncio de imagen; 3) landing; 4) video; 5) las demás. Lo que no llegó a su etapa queda oculto y apagado. El embudo va en la etapa 5 (D-055). El conector de Claude queda apagado en la nube hasta la etapa 5 (D-056).
- **Imágenes de las etapas 2 y 3 con el ChatGPT del dueño, no con kie (D-070).** La clave de kie entra en la etapa 4.
- **Lo importado a medias de la Mac queda en pausa** y espera al dueño (T52, D-066).
- **Marca de pago antes de cada pedido de pago, solo en la nube (D-043, D-068).** «Por revisar» no se repite solo.
- **IA de textos en la nube: solo el dueño (D-042, D-065).** El equipo ve y edita. Abrirla al equipo pediría una clave de pago por uso, que hoy no existe (fase futura).
- **Sesiones de IA del motor en el respaldo cifrado (decisión del usuario, 2026-12-14).** `.env`, `.git` y credenciales no entran.
- **La nube se actualiza sola desde `main`, sin botón (D-075; reemplaza a D-041).** `vercel.json` solo deja compilar `main`. Hasta la etapa 1, Vercel (`kads-studio`) sigue en «No construyas nada»; después, «Solo producción». No poner `ignoreCommand` en `vercel.json` antes: anula ese freno del panel. Los paquetes firmados se arman en el repositorio privado (D-051).
- **Repositorio App-nube público por decisión del usuario (D-059).** Los documentos versionados no describen fallas abiertas; ninguna clave ni dato personal va a git.
- **Fuera de alcance del plano (D-045, D-047):** cobros, planes y clientes; abrir Kads a clientes; reescribir la app; cambiar de base de datos.
- El guardado automático no sube a `main`: desde una carpeta en `main` va a `guardado/main` (`lib/guardado-destino.js`), que Vercel no compila.
- Contabo: preparado y no comprado; es respaldo de fase futura.
- Cuentas: el primer administrador solo puede ser el correo reservado con Google verificado; nunca guardar ese correo en el código ni en el contexto.
- La app de la Mac escucha solo en 127.0.0.1; para que otros entren hace falta la nube o un túnel.
- Publicación: no agregar `temp/` (`git add -A -- . ':!temp'`).

## Pendientes

1. **Antes de T24:** CI `probar-nube.yml` sobre lo último, y que ninguna carpeta clonada en `main` siga con una versión anterior a `guardado/main` (esas sí subirían a `main`). Quien: `plataforma`.
2. **T25 en pausa:** T57 publicada (PR 358), motor apagado. Falta conectar Claude y ChatGPT en la nube: ver el historial del 17-dic. Quien: usuario, con `plataforma`.
3. **T25 (etapa 2) y T26 (etapa 3):** imagen y landing reales en la nube, con presupuesto aprobado y el ChatGPT del dueño. Quien: usuario, con `plataforma`, `imagenes` o `ventas`.
4. `produccion/pruebas/probar-imagen-ads.js` está desactualizada (falla igual en `main`). Quien: `imagenes`.
5. Fusionar la rama en `main` solo con el sí del usuario (publica a las copias instaladas).
6. Motor a 4 GiB: el video llegó a 5,0 GB de pico y el armado no reintenta al perder Chrome. Antes hay que cambiar el armado y repetir la prueba con 4 GB (`masterplan/backlog.md`). Quien: `motor-produccion`, luego `plataforma`.
7. Pendientes menores de `masterplan/backlog.md`: se revisan antes de cada etapa.

## Cómo probar

Todo en modo prueba, sin gasto:

- Grupo rápido: `npm run probar -- rapido`.
- Nube: `node app/herramientas/probar-nube-sin-env.mjs`, `probar-ajustes-nube.mjs`, `probar-nube-respaldo.mjs` y `node --test app/herramientas/probar-nube.mjs`. El SQL: `probar-permisos-sql.mjs`, con PGlite instalado.
- Permisos y acceso: `probar-rutas-variantes.mjs`, `probar-permisos.mjs`, `probar-acceso.mjs`, `probar-limites.mjs`, `probar-cabeceras.mjs`.
- Humo: `HUMO_SIN_ANUNCIO=1 node app/herramientas/prueba-humo.mjs` (86/86 el 2026-12-14). Completo: `HUMO_FORZAR=1`.
- App local: `PUERTO=4477 ANUNCIOS_MODO_PRUEBA=1 node app/inicio/arrancar.mjs`.
- Entorno de nube: `bash app/inicio/preparar-nube.sh --revisar`.
- Después de cada prueba, borrar solo lo que dejaron en `temp/` y `output/`, nunca los anuncios del usuario.

## Historial

- `contexto/historial/plataforma/2026-12.md`: el plano de la nube desde el 2026-12-14.
- `contexto/historial/plataforma/hasta-2026-12-14.md`: todo lo anterior, tal cual. Búscalo con Grep en vez de leerlo entero.
