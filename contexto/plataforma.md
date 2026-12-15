# Plataforma

Dueño: `plataforma` (cuenta A) · Alcance: arranque, Ajustes, cuentas y acceso, Actualizar, instaladores, despliegue en la nube y extensión · Última revisión: 2026-12-14 (deploy Vercel Pro)

> Ficha de estado: se reescribe cuando algo cambia; no se le agregan entradas al final. Máximo 10 KB. El detalle con fechas, PRs y pruebas va en `contexto/historial/plataforma/`.

## Estado actual

**Rumbo nuevo (2026-12-12/13/14):** Kads Studio pasa a la nube con Vercel Pro (el usuario ya lo tiene) + un Supabase NUEVO solo para Kads (Supabase Pro pagado). Despliegue por etapas, abriendo secciones con permisos a medida que cada una quede probada. Todavía no está desplegado.

**Lista para que el usuario despliegue (rama `ag/plataforma/deploy-vercel-pro`, 2026-12-14):** guía `deploy/VERCEL-PRO-PASO-A-PASO.md` (tope de gasto, proyecto «Kads», SQL, Storage 2 GB, variables, Deploy Hook, Google, etapas y migración de la Mac). `vercel.json` verificado con la documentación oficial; se fijó `regions:["iad1"]` y la puerta entrega `app/dist` (los archivos bajo el `root` de un Daemon no se publican como estáticos). Respaldo sin `.env`, `.git` ni credenciales (salvo las sesiones de Claude Code/Codex del motor, cifradas, por decisión del usuario), sin resubir tras redeploy y con poda. Nueva importación `respaldo.mjs importar-nube` (Mac → nube, con el motor apagado). Costo siempre encendido: 8 GiB ≈ 156-182 USD/mes; 4 GiB ≈ 94-120. Medido: video 5,0 GB de pico; con 4 GB el render se cayó (OOM) y quedó colgado; landing 0,8 GB. Sigue en 8 GiB. **Modo pruebas (decisión del usuario 2026-12-14):** solo lo ya pagado (20 USD incluidos de Vercel Pro + Supabase Pro); `vercel.json` deja el motor en `iad1:0` (Scale 1 para probar; ~118 h/mes caben en 20 USD), on-demand en 0. Al cobrar la app: `iad1:1` y subir el tope.

**Probado en la Mac:** solo la app local (v2026-11-28a). Nada de lo de abajo se ha visto con cuentas reales.

**Probado en simulación (nube Linux, modo prueba):**
- Cuentas locales con código al correo (v2026-11-30b): `probar-cuentas-locales` 46/46, `probar-acceso` 57/57.
- Ingreso con Google y permisos por sección con Supabase falso y PostgreSQL aislado (PR #256, v2026-11-29c): acceso 57/57, cuentas 50/50.
- Adaptación Vercel + Supabase del motor (PR #248, v2026-11-28c): once pruebas de nube y humo 148/148 hasta MP4 1080x1920, con proveedores simulados.
- Despliegue Pro (2026-12-14): `probar-nube` 16/16 (+1 omitida sin PGlite), `probar-nube-cliente` OK, humo rápido 86/86, humo completo 220/220 hasta el MP4. `probar-nube-motor` solo corre en Docker: lo corre el CI del PR.
- Conector MCP para Claude con huella (PR 2026-12-02): `probar-conector.mjs` 36/36.
- Apify 24/24, conexiones faltantes 7/7, recarga en bucle 13/13, letras de entrar 20/20.
- Humo rápido en modo prueba: 86/86.

**Sin probar:** Gmail real para los códigos; Google real; Supabase real de Kads (no existe aún el proyecto ni el SQL aplicado); Vercel real (memoria, costo, procesos largos); instaladores en un Mac o Windows nuevos; el arreglo de recarga en el otro Mac (no se vio esa Mac); Apify con token real; el conector con claude.ai real.

**Última versión pública:** v2026-12-04a en `kalethabh/kads-studio` (PR #331). **Fusionar en `main` publica solo a las copias instaladas** (`.github/workflows/avisar-publicacion.yml`; el secreto `KADS_STUDIO_TOKEN` existe desde el 2026-12-04).

## Cómo funciona

- Arranque: `app/inicio/arrancar.mjs` (reinicio desde Actualizar); lanzadores «Abrir Anuncios con IA.command/.bat»; app sin Terminal en Mac: `app/inicio/crear-app-mac.sh`.
- Actualizar: `lib/actualizar-github.js` (compara con `main`), `marco/Actualizaciones.jsx` (una sola ventana), `lib/interfaz.js` (arma la pantalla y guarda `dist/.firma-fuentes.json` para no recargar en bucle). VERSION siempre fecha + una letra.
- Publicar a las copias instaladas: `npm run publicar` (`app/herramientas/publicar-version.mjs`) y `publicar-solo.yml` en kads-studio; instaladores en `instalar/`.
- Ajustes: `app/src/pantallas/ajustes/` (Conexiones, Modelos, Cuentas, Conector, tarjeta Apify en `Conexiones.jsx`); claves en `app/server/lib/claves.js` (van al `.env` con permisos 0600, nunca vuelven al navegador); `saldoApify()` sirve a Investigación.
- Cuentas y acceso: `lib/acceso.js` (modo `supabase` o `local`), `lib/cuentas-locales.js`, `lib/correo.js` (Gmail SMTP), `lib/solicitudes.js`, `lib/acceso-google.js`, `lib/cuentas-config.js`, `lib/cuentas-sql.js`, `lib/permisos.js` y `app/compartido/permisos.js` (permisos por sección, no por proyecto). Las landings abren con un pase firmado de 30 min (`lib/landings/pase.js`), porque aisladas no mandan la cookie. Pantallas `pantallas/usuarios/` y `pantallas/perfil/`; `marco/MenuCuenta.jsx`.
- Conector para Claude: `lib/conector.js` (MCP en `/mcp/<clave>`; su archivo no va a git y una clave sin `local: true` se cambia sola; `producir_anuncio` y `generar_imagenes` exigen costo y huella).
- Nube: guía `deploy/VERCEL-PRO-PASO-A-PASO.md`; respaldo y poda en `deploy/nube/estado.mjs` (nunca `.env`, `.git` ni credenciales); importación desde la Mac `node deploy/nube/respaldo.mjs importar-nube <carpeta>`; estáticos en `servirEstatico` de `deploy/nube/puerta.mjs`. Ya construida antes: `vercel.json`, `api/puerta.mjs`, `deploy/nube/`, `deploy/supabase-motor.sql`, `deploy/supabase-kads.sql`, `deploy/supabase-permisos-google.sql`, `Dockerfile`, guía `deploy/VERCEL-SUPABASE.md`. Otros planes guardados en `deploy/`: `PLAN-DEPLOY-COMPLETO.md`, `GOOGLE-Y-PERMISOS.md`, `contabo/`, `instalar.sh`, `vercel/`.
- Pruebas en la nube de desarrollo: `app/inicio/preparar-nube.sh` y `PRUEBAS-EN-LA-NUBE.md`.

## Decisiones vigentes

- **En la nube no se respaldan `.env`, `.git` ni credenciales (2026-12-14, pedido del usuario):** las claves de proveedores van como variables Sensitive de Vercel; única excepción, también suya: las sesiones de Claude Code y Codex del motor, cifradas; el tamaño del motor (8 GiB) solo cambia con su aprobación.
- **Kads Studio va a la nube con Vercel + Supabase (2026-12-12/13; Supabase Pro pagado el 2026-12-14).** Despliegue por etapas, probando lo que ya funcione. REEMPLAZA la decisión del 2026-12-02 de dejar Kads solo local, sin Vercel, Supabase ni Google, y la pausa «no tocar Supabase» del 2026-11-29.
- **APIMart reemplaza a kie.ai (2026-12-12/13)** para imágenes, video y música: un proveedor, una clave, tareas asíncronas y cobro solo si sale bien. Aún no implementado (ver Pendientes). ElevenLabs sigue para voz.
- **«Sign in with ChatGPT» no sirve como opción principal en la nube (2026-12-13):** sus términos exigen que las solicitudes salgan del entorno del propio usuario, prohíben cobrar por lo que corre con su plan y compartir uso entre usuarios, y no garantizan imágenes. En la nube la generación va por APIMart incluido en Kads.
- **Varios modelos de texto (Claude, GPT, Grok, Gemini) con cambio fácil (2026-12-12):** la arquitectura propuesta usa el AI Gateway de Vercel.
- **El Supabase de `centro-control-klickshoppe` (Effi) no se toca.** Los proyectos `centro-de-control` y `effi-dashboard` siguen intactos; no pausar ni borrar sin permiso del usuario.
- Contabo (VPS 8, 19 EUR/mes con 300 GB y respaldo) quedó preparado y no comprado (2026-11-27); queda de respaldo, no es el rumbo actual.
- Cuentas: el primer administrador solo puede ser el correo reservado con Google verificado (PR #256); nunca guardar ese correo en el código ni en el contexto. Cuentas locales: una base local, para unas 10 personas.
- La app de la Mac escucha solo en 127.0.0.1; para que otros entren hace falta la nube o un túnel.
- Publicación: no agregar `temp/` al publicar (`git add -A -- . ':!temp'`).
- La IA de pago siempre pide presupuesto y un sí; los costos se muestran antes de producir.

## Pendientes

0. **Plano de nube y cobro (2026-12-15):** venta abierta con imagen y video; sigue la fase 3. Leer `masterplan/relevos/02-recortar.md`.
1. Desplegar siguiendo `deploy/VERCEL-PRO-PASO-A-PASO.md` (proyecto Supabase NUEVO «Kads»; el de Effi no se toca) y probar la etapa 1. Quien: usuario, con `plataforma`.
2b. Para bajar el motor a 4 GiB: que el armado lea la memoria real del contenedor (`process.constrainedMemory()`) y que un render que pierde su Chrome falle y reintente en vez de colgarse; repetir la prueba con límite de 4 GB. Quien: `motor-produccion`, luego `plataforma`.
3. Cliente de APIMart que reemplace `produccion/kie-client.js` y revisión de `produccion/catalogo-modelos.json`. Quien: `motor-produccion`.
4. Conectar el AI Gateway de Vercel para los modelos de texto. Quien: `plataforma` con `arquitecto`.
5. Tras fusionar la revisión de seguridad: si usabas el conector de Claude, prenderlo otra vez y pegar la dirección nueva. Quien: usuario.
6. Activar Google en Supabase y autorizar el retorno de la dirección definitiva. Quien: usuario.
7. Probar en la nube generación real de imagen, video, Sketch, Embudo, landings, archivo y restauración, con presupuesto aprobado. Quien: `plataforma` + dueños.
8. Pegar la línea de `PRUEBAS-EN-LA-NUBE.md` en el «Setup script» del entorno de los chats AG. Quien: usuario.
9. Pedir foto del título de la ventana si el otro Mac sigue pidiendo recargar. Quien: usuario.
10. Mac: probar subtítulos en «Mejor calidad» y un sketch completo. Quien: usuario.

## Cómo probar

- Modo prueba, sin gastar: `PUERTO=4477 ANUNCIOS_MODO_PRUEBA=1 node app/inicio/arrancar.mjs`.
- Humo rápido: `HUMO_SIN_ANUNCIO=1 node app/herramientas/prueba-humo.mjs` (esperado 86/86). Completo: `HUMO_FORZAR=1 node app/herramientas/prueba-humo.mjs`.
- Cuentas y acceso: `node app/herramientas/probar-cuentas-locales.mjs`, `probar-cuentas.mjs`, `probar-acceso.mjs`.
- Otras: `probar-conector.mjs`, `probar-apify-clave.mjs`, `probar-interfaz-firma.mjs`, `probar-fuentes-entrar.mjs`, `probar-conexiones-faltantes.cjs`, todas en `app/herramientas/`.
- Preparar el entorno de nube: `bash app/inicio/preparar-nube.sh --revisar`.
- Después de cada prueba, borrar solo lo que dejaron en `temp/` y `output/`, nunca los anuncios del usuario.

## Historial

- `contexto/historial/plataforma/hasta-2026-12-14.md`: todo lo anterior, tal cual. Búscalo con Grep en vez de leerlo entero.
