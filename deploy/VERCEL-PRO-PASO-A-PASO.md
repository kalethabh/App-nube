# Kads en la nube con Vercel Pro y Supabase, paso a paso

Esta guía es para hacerla tú, sin programar. Al final Kads corre completo en internet: nada queda corriendo en tu Mac.
Lo hacemos por etapas: primero lo que ya pasa sus pruebas y, cuando una sección queda probada en la nube, se le da
permiso a quien la use.

Reglas mientras la sigues:

- **Las claves solo se pegan en Vercel o en Supabase.** Nunca en un chat, en un archivo del repositorio ni en GitHub.
- **El Supabase del Centro de Control (Effi) no se toca.** Kads usa un proyecto nuevo, solo suyo.
- Cada paso dice **qué debes ver si salió bien**. Si ves otra cosa, detente y pregunta antes de seguir.

---

## 0. Cuánto cuesta (tarifas consultadas el 14-12-2026)

Lo grande es la memoria del «motor», la máquina que siempre está encendida en Vercel y hace los videos.
Vercel la cobra por cada hora encendida, aunque esté esperando.

| | Motor de 8 GB (hoy en `vercel.json`) | Motor de 4 GB (propuesta) |
|---|---|---|
| Plan Vercel Pro (1 puesto, trae 20 USD de uso incluidos) | 20 USD | 20 USD |
| Memoria del motor, 730 h × 0,0212 USD por GB-hora | 123,81 USD | 61,90 USD |
| CPU del motor (0,128 USD por hora de CPU usada; estimado) | 5 a 15 USD | 5 a 15 USD |
| Función que entrega la web (estimado de uso normal) | 2 a 8 USD | 2 a 8 USD |
| Se descuentan los 20 USD incluidos | −20 USD | −20 USD |
| **Vercel al mes (aprox.)** | **131 a 147 USD** | **69 a 85 USD** |
| Supabase Pro (ya pagado) | 25 USD | 25 USD |
| Proyecto extra de Supabase, solo si Kads queda en la misma organización que Effi | +10 USD aprox. | +10 USD aprox. |
| **Total aproximado** | **156 a 182 USD** | **94 a 120 USD** |

Lo que puede subir la cuenta:

- **Espacio de Supabase:** el Pro trae 100 GB; luego 0,0213 USD por GB al mes.
- **Descargas de Supabase:** el Pro trae 250 GB; luego 0,09 USD por GB. Cada vez que Kads se actualiza, el motor
  nuevo descarga todos tus datos para arrancar. Con 30 GB de anuncios, cada actualización usa unos 30 GB de esos 250.
- **Más horas de CPU** si produces muchos videos a la vez.

Las generaciones de IA (APIMart o kie.ai, ElevenLabs) se pagan aparte, como hoy, y siempre piden tu sí.

Qué tamaño usar: lee la medición del punto 9 antes de decidir. **El tamaño solo se cambia con tu aprobación.**

**Modo pruebas (decisión del 14-12-2026):** mientras Kads no se cobre a clientes, se usa solo lo ya pagado (los 20 USD
incluidos en Vercel Pro y el Supabase Pro). Por eso `vercel.json` deja el motor **apagado** (`"iad1":0`): no gasta nada
hasta que lo enciendes para probar. Con 8 GB, los 20 USD alcanzan para unas **118 horas de motor encendido al mes**
(por ejemplo, 4 horas al día), menos lo poco que usa la función de la web. Cuando Kads ya cobre, se pasa `"iad1":1`
para dejarlo siempre encendido y se sube el tope.

---

## 1. Poner el tope de gasto en Vercel

1. Entra a vercel.com con tu cuenta Pro → arriba a la izquierda, tu equipo → **Settings** → **Billing**.
2. Busca **Spend Management** (manejo del gasto) y actívalo.
3. **Modo pruebas:** pon el presupuesto de uso adicional (on-demand) en **0 USD**, para que no se cobre nada aparte de
   los 20 USD incluidos. Cuando Kads ya se cobre, súbelo al total de Vercel de la tabla más un margen: **160 USD** con
   8 GB o **100 USD** con 4 GB.
4. Deja los avisos por correo al 50 %, 75 % y 100 %.
5. Activa **pausar los proyectos al llegar al 100 %**. Si se pausa, Kads se apaga hasta que subas el tope; lo
   respaldado se conserva (se pierden, como mucho, los últimos 5 segundos).

✅ Si salió bien: Spend Management aparece activo, con tu cifra y los avisos.

## 2. Crear el proyecto «Kads» en Supabase

1. Entra a supabase.com → tu organización con el plan Pro → **New project**.
2. Nombre: **Kads**. Región: **East US (North Virginia)**, la misma zona del motor de Vercel (`iad1`): así va más rápido.
3. Crea una contraseña de base de datos larga y guárdala en tu gestor de contraseñas (no la vas a pegar en Kads).
4. Espera a que termine de crearse (1 o 2 minutos).
5. Confirma que estás en **Kads** y no en `centro-control-klickshoppe` ni en otro: el nombre sale arriba a la izquierda.

✅ Si salió bien: el panel del proyecto Kads abre sin avisos rojos.

## 3. Pegar los tres SQL

En el proyecto **Kads** → **SQL Editor** → **New query**. Para cada archivo, abre el archivo en GitHub
(repositorio App-nube, carpeta `deploy/`), copia todo, pégalo, pulsa **Run** y espera el resultado. En este orden:

1. `supabase-kads.sql` (cuentas)
2. `supabase-permisos-google.sql` (permisos por sección)
3. `supabase-motor.sql` (la cola del motor y las dos carpetas privadas `kads-motor` y `kads-transferencias`)

Después, reserva tu correo de administrador. En una consulta nueva escribe tú mismo (no lo pegues en ningún chat),
cambiando solo el correo por tu Gmail, y pulsa **Run**:

```sql
update public.kads_admin_reserva set correo = lower('TU-CORREO@gmail.com') where id = 1;
```

✅ Si salió bien: cada Run dice **Success. No rows returned** (o el número de filas). En **Table Editor** ves tablas que
empiezan por `kads_`, y en **Storage** las carpetas `kads-motor` y `kads-transferencias`, las dos **privadas**.
Si alguno da error en rojo, no sigas: copia solo el mensaje de error (no tus claves) y pregunta.

## 4. Subir el límite de archivos de Storage a 2 GB

1. En el proyecto Kads → **Storage** → **Settings** (en algunas versiones del panel está en **Project Settings → Storage**).
2. En el límite global de tamaño de archivo (**Global file size limit** o **Upload file size limit**) pon **2 GB** y guarda.

✅ Si salió bien: el límite dice 2 GB. Sin esto, los videos de más de 50 MB no se pueden subir ni entregar.

## 5. Preparar las claves (sin pegarlas en ningún chat)

Vas a necesitar estos datos. Cópialos de uno en uno directo a Vercel en el paso 6:

| Variable en Vercel | De dónde sale |
|---|---|
| `KADS_SUPABASE_URL` | Supabase Kads → Project Settings → API → **Project URL** |
| `KADS_SUPABASE_ANON` | Misma página → clave **publishable** (o **anon public**) |
| `KADS_SUPABASE_SERVICE_ROLE` | Misma página → clave **secret** (o **service_role**). Es la más delicada: solo va en Vercel |
| `KADS_CIFRADO` | La creas tú, ver abajo |
| `KADS_URL_PUBLICA` | La dirección de tu proyecto en Vercel, ver paso 6 |
| `KADS_DEPLOY_HOOK` | Se crea en el paso 7 |

**Crear `KADS_CIFRADO`.** Es la llave que cifra todos tus datos en Supabase. En tu Mac abre **Terminal** y escribe:

```sh
openssl rand -hex 32
```

Sale una línea de 64 letras y números. Guárdala **primero en tu gestor de contraseñas** (nota: «Kads – KADS_CIFRADO»)
y después pégala en Vercel. Nunca la cambies: si se pierde o se cambia, los respaldos cifrados ya no se pueden abrir.

✅ Si salió bien: la llave está guardada en tu gestor y tiene exactamente 64 caracteres.

## 6. Importar el repositorio en Vercel y cargar las variables

1. vercel.com → **Add New…** → **Project** → elige el repositorio **App-nube** → **Import**.
2. **Project Name:** escríbelo y anota la dirección que tendrá: `https://<nombre>.vercel.app`. Esa es tu `KADS_URL_PUBLICA`.
3. **Framework Preset:** **Other**. **Root Directory:** déjalo como está (la raíz, `./`). No cambies Build ni Output:
   los toma de `vercel.json`.
4. Abre **Environment Variables** y agrega una por una, solo para **Production**, marcando **Sensitive** en las claves:
   `KADS_URL_PUBLICA`, `KADS_SUPABASE_URL`, `KADS_SUPABASE_ANON`, `KADS_SUPABASE_SERVICE_ROLE` (Sensitive),
   `KADS_CIFRADO` (Sensitive). Ninguna lleva prefijo `VITE_` ni `NEXT_PUBLIC_`.
5. Las claves de los proveedores también van aquí, como variables **Sensitive** de Production, y no en Ajustes de la app:
   `ELEVENLABS_API_KEY`, `KIE_API_KEY` (o la de APIMart cuando la app la use), `APIFY_TOKEN` y las demás que uses.
   En la nube, lo que se guarda en Ajustes → Conexiones se borra en cada actualización (no se respalda ningún `.env`).
6. Pulsa **Deploy**.
7. Después, en **Settings → Build and Deployment → Node.js Version**, elige **24.x** (la misma de la Mac y del motor).

✅ Si salió bien: el despliegue termina en **Ready** (puede tardar 10 a 20 minutos la primera vez, porque arma el motor).
En **Daemons** aparece **motor** con **0 instancias** (apagado, modo pruebas). Para probar, enciéndelo como dice el
punto 10: queda con 1 instancia **Running** en `iad1`. En **Logs**, filtrando por el daemon «motor»,
aparece `[nube] Motor preparado; proveedores y modelos de la app conservados.`

Si el motor se reinicia una y otra vez, mira en Logs la línea `[nube] …` y pregunta: casi siempre es una variable
mal copiada o un SQL sin correr.

## 7. Crear el Deploy Hook (para el botón Actualizar)

1. Proyecto en Vercel → **Settings** → **Git** → **Deploy Hooks**.
2. Nombre: **Actualizar Kads**. Rama: **main** → **Create Hook** → copia la dirección (empieza por `https://api.vercel.com/v1/integrations/deploy/`).
3. **Settings → Environment Variables** → agrega `KADS_DEPLOY_HOOK` (Production, Sensitive) con esa dirección.
4. **Deployments** → el último → **⋯** → **Redeploy**.

✅ Si salió bien: el nuevo despliegue queda **Ready**. El motor queda como estaba: apagado (0) si no lo habías
encendido, o encendido (1) si lo encendiste con Scale, porque ese ajuste manual se conserva entre despliegues.

## 8. Activar Google y entrar

Sigue `deploy/GOOGLE-Y-PERMISOS.md`, sección «Activar Google», usando tu `KADS_URL_PUBLICA` exacta. En resumen:
en Google Cloud crea el cliente OAuth web; en Supabase Kads → Authentication → Providers → Google pega su ID y secreto;
en Authentication → URL Configuration pon como Site URL tu dirección y autoriza
`https://<nombre>.vercel.app/api/acceso/google/callback**`.

Luego abre tu dirección y entra con **Continuar con Google** usando el correo que reservaste en el paso 3.

✅ Si salió bien:
- La página de entrar se ve con los colores y letras de Kads (no blanca ni sin estilos).
- Al entrar llegas a Inicio como **administrador** y el menú «Tu cuenta» muestra **Usuarios**.
- Abrir `https://<nombre>.vercel.app/kads-icono.svg` muestra el ícono de Kads.

## 9. Comprobar y elegir el tamaño del motor

Primera revisión, sin gastar: Inicio, Ajustes, Productos, Biblioteca e Investigación abren y responden en pocos segundos.

**Medición de memoria hecha en modo prueba (14-12-2026, sin proveedores de pago):**

| Prueba | Memoria máxima usada | Resultado con un límite de 4 GB |
|---|---|---|
| Video completo hasta el MP4 1080×1920 (prueba de humo: 3 anuncios, uno a la vez) | 5,0 GB (el navegador que arma el video, unos 2,7 GB; el compositor, 1,1 GB; FFmpeg, 0,5 GB) | **No pasó.** El sistema cerró el navegador del armado por falta de memoria y el render quedó colgado más de 10 minutos |
| Landing «Plantilla ganadora» con sus agentes en paralelo y Shopify simulado | 0,8 GB (incluye el navegador de la propia prueba) | Cabe con holgura (usa menos de 1 GB; no se repitió con el límite) |

Propuesta: **dejar el motor en 8 GB por ahora.** Es el tamaño más chico que hoy conserva los resultados: con 4 GB la landing
funciona, pero el video no. La prueba con 4 GB fue algo pesimista: la app creía tener 7,7 GB (no sabe leer el límite de
la máquina) y por eso pidió más memoria de la que pediría en una máquina de 4 GB de verdad. Para bajar a 4 GB (ahorro de
unos 62 USD al mes) primero el agente `motor-produccion` tiene que hacer que el armado lea la memoria real de la máquina
y que un render que pierde su navegador falle y se reintente en vez de quedarse colgado; después se repite esta prueba
con el límite de 4 GB. Si pasa, se propone el cambio.

Para cambiar el tamaño (solo con tu aprobación): se cambia `"8Gi"` por `"4Gi"` en `vercel.json` (lo hace un agente en
una rama, con su PR) y se baja el tope del paso 1. Si después un video se cae por memoria, se vuelve a `"8Gi"`.

## 10. Encender y apagar el motor (modo pruebas)

- **Encender para probar:** Proyecto en Vercel → **Daemons** → **motor** → **Scale** → **1** en `iad1`. En 1 o 2 minutos
  la app responde. Desde ese momento gasta unos 0,17 USD por hora de los 20 incluidos.
- **Apagar al terminar:** **Scale** → **Clear scaling overrides** (vuelve al 0 de `vercel.json`). Antes, espera a que no
  haya generaciones en curso: el respaldo guarda todo cada 5 segundos y se conserva.
- Con el motor apagado la web abre, pero muestra «Preparando Kads… Esta página se actualizará automáticamente» y no
  pasa de ahí hasta que lo enciendas. Cierra esa pestaña si no vas a encenderlo: abierta, consulta cada 3 segundos y
  gasta un poco de los 20 USD.
- Para ver cuánto queda de los 20 USD: Vercel → tu equipo → **Usage**.

---

# Etapas: qué se abre primero

En la nube cada persona solo ve las secciones que el administrador le marca en **Usuarios**. Abrimos una etapa cuando
su prueba en la nube sale bien. Las pruebas con IA de pago se hacen solo con el costo aprobado antes, como siempre.

| Etapa | Secciones | Por qué ahora | Prueba en la nube (y gasto) |
|---|---|---|---|
| 1. Base | Inicio, Ajustes, Productos, Biblioteca, Carpetas, Aprendizajes, Saldo | Sin IA de pago; pasan sus pruebas en modo prueba | Crear un producto, subir una foto de 60 MB, recargar, actualizar con el botón Actualizar y ver que el producto sigue. Gasto: 0 |
| 2. Imagen | Anuncios de imagen, Chat de imágenes | La generación de imagen es la más barata y rápida | **Una imagen** de un producto real. Gasto: el que muestre la app antes de generar (una imagen) |
| 3. Video | Nuevo anuncio (un estilo), Producción, Progreso, Entrega, Editor | Ya pasa el humo completo hasta el MP4; es lo que más memoria pide | **Un video corto** de un estilo animado: ver el costo del plan, aprobar, producir, descargar el MP4 y abrirlo en el celular. Mirar la memoria del motor en Vercel → Observability mientras renderiza |
| 4. Ventas | Landings, Embudo de WhatsApp | Usan investigación y Shopify, y la IA de texto | **Una landing** «Plantilla ganadora» desde una investigación ya hecha, sin publicar en Shopify; y **un embudo** de WhatsApp de ese mismo producto. Gasto: el que muestre la app (textos e imágenes) |
| 5. Resto | Investigación con Apify, S.E.P, Oficina, Sketch, Clonar video | Dependen de cuentas externas o de procesos largos | Una a la vez, con su costo aprobado |

Antes de la etapa 2 hay que conectar la IA de texto del motor (Claude Code o Codex) desde Ajustes. Con Codex se usa el
inicio con código (un enlace y un código que se abren en tu celular). Esa sesión se respalda cifrada con tu
`KADS_CIFRADO`, así que no hay que volver a conectarla en cada actualización.

Al terminar cada etapa, el agente `plataforma` anota el resultado en `contexto/plataforma.md` y en el historial.

---

# Pasar tus datos de la Mac a la nube

Tus productos, la investigación, la biblioteca, los anuncios (`temp/`), lo terminado (`output/`) y `mis_archivos/`
están en tu Mac, en la carpeta **Anuncios con IA**. Se suben una sola vez, cifrados con tu `KADS_CIFRADO`.
No se suben el `.env`, la carpeta `.git` ni ninguna credencial.

### A. Copia de respaldo antes (obligatoria)

1. Cierra Kads en la Mac.
2. Conecta un disco externo (o usa Time Machine) y copia la carpeta **Anuncios con IA** completa al disco.
3. Abre la copia y confirma que tiene `temp`, `output` y `mis_archivos` con tus cosas.

✅ Si salió bien: la copia pesa lo mismo que la original (clic derecho → Obtener información en las dos).

### B. Decide qué subir

Todo lo de `temp/` y `output/` viaja al motor en cada actualización. Si pesan más de unos 30 GB, deja en la copia del
disco los anuncios viejos que ya no vas a tocar y sube solo lo activo. Para ver el tamaño: clic derecho → Obtener
información sobre `temp` y sobre `output`.

### C. Subir

1. Actualiza Kads en la Mac (botón Actualizar) para tener la herramienta de importación, y vuelve a cerrarla.
2. Comprueba que el motor esté apagado: Vercel → **Daemons** → **motor** con 0 instancias. Si lo tenías encendido,
   **Scale** → **Clear scaling overrides** y espera 2 minutos.
3. En Terminal:
   ```sh
   cd "$HOME/Anuncios con IA"
   node deploy/nube/respaldo.mjs importar-nube "$HOME/Anuncios con IA"
   ```
   Si dice `node: command not found`, usa el Node que instaló Kads, con esta línea en lugar de la segunda:
   ```sh
   "$(ls -d "$HOME/Library/Application Support/AnunciosConIA/programas/"node-*/bin | tail -1)/node" deploy/nube/respaldo.mjs importar-nube "$HOME/Anuncios con IA"
   ```
4. Te pide tres datos, que no se ven al escribirlos ni quedan guardados: la **Project URL** de Supabase Kads, la clave
   **secret / service_role** y tu **KADS_CIFRADO** (desde tu gestor). Pega cada uno y pulsa Enter.
5. Espera. Al final dice `Listo: N archivos (X GB) quedaron en la nube`.
6. Enciende el motor para revisar: Vercel → Daemons → motor → **Scale** → **1**.

✅ Si salió bien: tras 1 o 2 minutos el motor está **Running**, entras a Kads en la nube y ves tus productos, tu
investigación y tu biblioteca. Si ya habías usado Kads en la nube, la herramienta se niega a pisar esos datos; solo con
`--reemplazar` al final del comando los cambia por los de la Mac.

Si dice «El motor de Vercel está encendido», el paso C.2 no se aplicó todavía: espera un minuto más y repite.

---

## Lo técnico (para los agentes)

- `vercel.json` verificado contra la documentación oficial el 14-12-2026: Daemons admite 1, 2, 4 u 8 GiB (8 GiB = 4 vCPU),
  `terminationGracePeriodSeconds` hasta 3600 y solo despliegues de producción; Functions en Pro admiten `maxDuration`
  hasta 800 s. Se fijó `regions: ["iad1"]` para la función (la misma zona del motor y de Supabase).
- Los archivos bajo el `root` de un Daemon no se publican como estáticos, y el del motor es la raíz del repositorio.
  Por eso `api/puerta.mjs` incluye `app/dist/**` y entrega la interfaz construida él mismo (`servirEstatico` en
  `deploy/nube/puerta.mjs`), sin pasar por la cola. Comprobar en el paso 8 que `/kads-icono.svg` responde.
- Vercel pasa las variables del despliegue como build args del Dockerfile. El Dockerfile no declara ningún `ARG`; no
  agregarlos para claves.
- Respaldo (`deploy/nube/estado.mjs`): nunca sube ni restaura `.env*`, `.git`, `.git-credentials`, GitHub CLI
  (`hosts.yml`) ni llaves `.pem`/`.p12`/`.pfx`/`id_*`; de `.claude/` del
  repositorio solo la memoria de los agentes (las skills vienen de la imagen nueva). Única excepción, decidida por el usuario el 14-12-2026: las sesiones de IA del
  motor, solo `hogar/.claude/.credentials.json` y `hogar/.codex/auth.json` (`SESIONES_IA`), cifradas como todo lo demás. Lo restaurado no se vuelve a subir
  tras un redeploy. La poda (`limpiar`) corre a los 10 min de arrancar y cada 6 h: conserva la versión actual, las 30 más
  recientes y la última de cada uno de los últimos 7 días, y borra los bloques que ya no usa ninguna de ellas.
- Fuentes: [configuración de Daemons](https://vercel.com/docs/daemons/config-reference),
  [límites de Daemons](https://vercel.com/docs/daemons/limits), [límites de Functions](https://vercel.com/docs/functions/limitations),
  [precios de Vercel](https://vercel.com/pricing), [precios de Supabase](https://supabase.com/pricing).
