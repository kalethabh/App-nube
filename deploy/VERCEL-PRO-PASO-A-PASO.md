# Kads en la nube con Vercel Pro y Supabase, paso a paso

Esta guía es para hacerla tú, sin programar. Al final Kads corre en internet y nada queda corriendo en tu Mac.
Se hace por etapas: primero encender y entrar, después el anuncio de imagen, la landing, el video y las demás secciones.

Cómo leerla:

- **Un paso por línea.** Hazlo en ese orden y no te saltes ninguno.
- **Debes ver:** lo que tiene que aparecer si salió bien. Si ves otra cosa, no sigas.
- **DETENTE Y AVISA:** para ahí, no toques nada más y cuéntale a quien te ayuda qué viste. No es un error tuyo: es el plan funcionando.
- **Las claves solo se escriben en Vercel o en Supabase.** Nunca en un chat, en un archivo del repositorio ni en GitHub.
- **Todo proyecto que no se llame Kads no se toca**, ni en Vercel ni en Supabase. Solo puedes mirar cuánto gasta.

---

## Antes de empezar: lo que ya pagas y lo que no se puede pasar

Kads usa solo lo que ya pagas. El costo adicional es **0 USD**.

| Servicio | Lo que pagas | Lo que trae incluido |
|---|---|---|
| Vercel Pro | 20 USD al mes | 20 USD de uso, **compartidos por todos los proyectos de tu cuenta** |
| Supabase Pro | 25 USD al mes | 10 USD de crédito, que cubren **un** proyecto con máquina Micro por organización |

Lo que **no** se usa, aunque algo te lo ofrezca o te lo pida: una máquina del motor de más de 8 GB, otra región (solo `iad1`),
complementos, AI Gateway, Marketplace de Vercel ni ningún proveedor nuevo que cobre. Si un paso te lo pide, **DETENTE Y AVISA**.

**Cuánto dura el motor.** El motor (la máquina que hace los videos) cuesta unos **0,17 USD por hora** encendido, trabaje o no:
8 GB por 0,0212 USD por GB-hora. Por eso **no queda encendido todo el día**: lo enciendes para trabajar y lo apagas al terminar (punto 10).
Además del motor, Kads gasta cerca de 2 USD al mes en construir, guardar las imágenes del motor y entregar la web.

| Tope de Kads en Vercel | Horas de motor al mes (aprox.) |
|---|---|
| 18 USD (nadie más gasta) | 90 a 100 |
| 15 USD (el tope inicial) | 75 a 80 |
| 13 USD | unas 65 |
| 10 USD (el mínimo) | unas 45 |

Son horas de memoria: (tope − 2) ÷ 0,17. El procesador cuesta aparte (0,128 USD por hora de procesador usado): casi nada con el motor
esperando y más mientras arma un video, así que las horas reales pueden ser algo menos. Para saber cuántas llevas, ver el punto 13.

Fuentes consultadas el 15-12-2026: [precios de Vercel](https://vercel.com/pricing), [crédito mensual de Pro](https://vercel.com/docs/plans/pro-plan),
[precios de Supabase](https://supabase.com/pricing), [crédito de máquina de Supabase](https://supabase.com/docs/guides/platform/manage-your-usage/compute).

---

## 1. Los dos topes (antes de crear o encender cualquier cosa)

No crees ni enciendas nada hasta terminar esta sección. Hay una sola excepción: el proyecto vacío de Vercel del paso 1.5,
porque Vercel solo deja ponerle tope a un proyecto que ya existe. Queda con el motor apagado y se le pone el tope de inmediato.

### 1.1 Mirar cuánto gastan los otros proyectos de Vercel

Solo mirar, no cambiar nada.

1. Entra a vercel.com con tu cuenta Pro.
2. Arriba a la izquierda, en el selector de equipos, elige el equipo donde va a vivir Kads.
3. En la barra lateral abre **Usage**.
4. En **Time Range** elige el ciclo de facturación anterior, el último completo.
5. En **Group By** elige **Project**.
6. Anota cuántos USD gasta cada proyecto y suma todo. Esa suma es **X**.
7. Repite con el ciclo actual y quédate con la cifra más alta de las dos.
8. **DETENTE Y AVISA** si X es más de 8 USD: el tope de Kads quedaría por debajo de 10 USD y Kads no se enciende.
9. **DETENTE Y AVISA** si no encuentras la página Usage o no puedes leer la cifra.

**Debes ver:** una cifra X anotada, de 8 USD o menos.

### 1.2 Calcular el tope de Kads

El tope es **el menor entre 15 USD y 18 USD menos X**. Se usa 18 y no 20 porque Vercel revisa el gasto cada pocos minutos y no frena al instante.
Los 15 USD son el tope inicial acordado; en la etapa 1, mirando Usage con Kads ya andando, se ajusta, pero nunca por encima de 18 USD menos X.

| X (lo que gastan los demás) | Tope de Kads |
|---|---|
| 0 a 3 USD | 15 USD |
| 4 USD | 14 USD |
| 5 USD | 13 USD |
| 6 USD | 12 USD |
| 7 USD | 11 USD |
| 8 USD | 10 USD |
| más de 8 USD | **DETENTE Y AVISA**: Kads no se enciende |

Anota tu cifra: la usas en el paso 1.6.

### 1.3 Supabase: una organización sin otro proyecto activo

1. Entra a supabase.com → **Dashboard**.
2. Abre la organización que tiene el plan **Pro**. Si ninguna lo tiene, **DETENTE Y AVISA**.
3. Mira su lista de proyectos y cuenta los que están activos (los pausados no cuentan).
4. **DETENTE Y AVISA** si la organización ya tiene otro proyecto activo: no crees nada. Un segundo proyecto activo sumaría unos 10 USD al mes. Quien te ayuda te mostrará las salidas que no cuestan.
5. No pauses, muevas ni borres ese otro proyecto: no es de Kads.

**Debes ver:** una organización Pro sin ningún proyecto activo.

### 1.4 Supabase: el tope de gasto encendido

1. En esa organización abre **Billing**.
2. Busca la sección **Cost Control**.
3. Deja el **Spend Cap** encendido. Si está apagado, enciéndelo.
4. Haz una captura de pantalla y guárdala.

**Debes ver:** el Spend Cap activo.

El Spend Cap frena el exceso de espacio, descargas y archivos, pero **no cubre el tamaño de la máquina**. Por eso existe el paso 1.3 y por eso en el paso 2
se elige Micro.

### 1.5 Vercel: crear el proyecto vacío

Antes de este paso, quien te ayuda tiene que haber publicado en la rama **main** la versión nueva de Kads, con tu «sí». Vercel construye lo que haya en esa rama.
**DETENTE Y AVISA** si no te lo han confirmado.

**Si el proyecto ya existe** (`kads-studio`), no crees otro. Anota su dirección, haz primero los pasos 1.6 y 1.7, y después publica así:

1. **Settings** → **Build and Deployment** → **Ignored Build Step**: cámbialo de **Don't build anything** a **Only build production**. Guarda.
2. **Deployments** → **Create Deployment** → escribe `main` → **Create Deployment**.
3. Si sale **Canceled**, mira que el punto 1 haya quedado guardado. Si se repite, **DETENTE Y AVISA**.

Con **Don't build anything** Vercel cancela todo, también el botón **Actualizar** de Kads. Con **Only build production** las ramas de trabajo siguen sin compilar,
y los cambios que llegan a `main` los frena `vercel.json`. Déjalo en **Don't build anything** hasta este momento, no antes.

**Si el proyecto no existe:**

1. vercel.com → **Add New…** → **Project**.
2. Elige el repositorio **App-nube** → **Import**.
3. **Project Name:** escribe un nombre y anota la dirección: `https://<nombre>.vercel.app`. Esa es tu `KADS_URL_PUBLICA`.
4. **Framework Preset:** **Other**. **Root Directory:** como está. No cambies Build ni Output: salen de `vercel.json`.
5. No agregues variables todavía.
6. Pulsa **Deploy** y ve de inmediato al paso 1.6, sin esperar a que termine.

El primer despliegue solo construye (10 a 20 minutos). No enciende el motor: `vercel.json` lo deja con 0 instancias.

### 1.6 Vercel: el tope del proyecto

1. En el selector de equipos, deja el equipo de Kads. Abre **Settings** → **Billing** y busca **Spend Management**.
2. Pulsa **Add Budget** y elige **Project** (no **Team**: pausaría también tus otros proyectos).
3. Elige el proyecto de Kads y escribe como monto el tope del paso 1.2.
4. Activa **Pause production** y confirma.
5. Deja los avisos por correo y web al 50 %, 75 % y 100 %.
6. Haz una captura de pantalla y guárdala.

**Debes ver:** en la lista de Spend Management, un presupuesto de proyecto de Kads con tu monto y la pausa activa.

Qué pasa si se llega al tope: Vercel pausa Kads (la web muestra un error 503) y detiene el motor; lo respaldado se conserva y lo de los últimos segundos
antes de la pausa podría perderse. Mientras está pausado tampoco acepta despliegues nuevos, ni siquiera «Actualizar». No se reanuda solo: ver el punto 13.

### 1.7 Vercel: máquina de construcción Basic

1. En el proyecto de Kads → **Settings** → **Build and Deployment**.
2. En **Build Machine** elige **Basic** (0,007 USD por minuto). La opción automática (Elastic) puede elegir una más cara.
3. Cambia solo el proyecto de Kads, no los ajustes del equipo: afectarían a tus otros proyectos.

**Debes ver:** **Basic** guardado. Cuando termine el despliegue del paso 1.5, queda en **Ready**.
Ese primer despliegue ya pudo usar la máquina automática: en **Usage** mira lo que costó y **DETENTE Y AVISA** si pasa de 2 USD.

**Hasta aquí no ha corrido ni una hora de motor y los dos topes están puestos.**

---

## 2. Crear el proyecto «Kads» en Supabase

1. Entra a supabase.com → la organización Pro del paso 1.3 → **New project**.
2. Nombre: **Kads**. Región: **East US (North Virginia)**, la misma zona de `iad1` en Vercel.
3. Si ves un campo de tamaño de máquina (**Compute Size**), elige **Micro**. Nada más grande.
4. **DETENTE Y AVISA** si antes de crear la pantalla muestra un costo mensual adicional (por ejemplo 10 USD) o solo te deja elegir una máquina mayor.
5. Escribe una contraseña de base de datos larga y guárdala en tu gestor de contraseñas. No la vas a pegar en Kads.
6. Espera a que termine (1 o 2 minutos).
7. Confirma arriba a la izquierda que estás en **Kads** y no en otro proyecto.

**Debes ver:** el panel de Kads sin avisos rojos y, en la organización, un solo proyecto activo.

## 3. Pegar los cuatro SQL

En el proyecto **Kads** → **SQL Editor** → **New query**. Para cada archivo, ábrelo en GitHub (repositorio App-nube, carpeta `deploy/`),
copia todo, pégalo, pulsa **Run** y espera. En este orden, uno por consulta:

1. `supabase-kads.sql` (cuentas)
2. `supabase-permisos-google.sql` (permisos por sección)
3. `supabase-motor.sql` (la cola del motor y las carpetas privadas `kads-motor` y `kads-transferencias`)
4. `supabase-motor-2.sql` (el estado del motor, el peso de los datos y la fecha de la última copia)

Si algún día vuelves a pegar el tercero, vuelve a pegar el cuarto después.

Después reserva tu correo de administrador. En una consulta nueva escribe tú mismo (no lo pegues en ningún chat),
cambiando solo el correo por tu Gmail, y pulsa **Run**:

```sql
update public.kads_admin_reserva set correo = lower('TU-CORREO@gmail.com') where id = 1;
```

**Debes ver:** cada **Run** dice **Success. No rows returned** (o un número de filas). En **Table Editor** hay tablas que empiezan por `kads_`,
y en **Storage** las carpetas `kads-motor` y `kads-transferencias`, las dos **privadas**.
Si algo da error en rojo, no sigas: copia solo el mensaje de error (no tus claves) y pregunta.

## 4. Subir el límite de archivos de Storage a 2 GB

1. En el proyecto Kads → **Storage** → **Settings** (en algunas versiones: **Project Settings → Storage**).
2. En **Global file size limit** escribe **2 GB** y guarda.

**Debes ver:** el límite en 2 GB. Sin esto, los videos de más de 50 MB no se pueden subir ni entregar.

## 5. Preparar las claves (sin pegarlas en ningún chat)

Cópialas de una en una, directo a Vercel, en el paso 6:

| Variable en Vercel | De dónde sale |
|---|---|
| `KADS_SUPABASE_URL` | Supabase Kads → Project Settings → API → **Project URL** |
| `KADS_SUPABASE_ANON` | Misma página → clave **publishable** (o **anon public**) |
| `KADS_SUPABASE_SERVICE_ROLE` | Misma página → clave **secret** (o **service_role**). Es la más delicada: solo va en Vercel |
| `KADS_CIFRADO` | La creas tú, ver abajo |
| `KADS_URL_PUBLICA` | La dirección del paso 1.5 |
| `KADS_ETAPA` | El número de la etapa abierta: **1** al empezar |
| `KADS_DEPLOY_HOOK` | Se crea en el paso 7 |

**Crear `KADS_CIFRADO`.** Es la llave que cifra todos tus datos. En tu Mac abre **Terminal** y escribe:

```sh
openssl rand -hex 32
```

Sale una línea de 64 letras y números. Guárdala **primero en tu gestor de contraseñas** (nota: «Kads – KADS_CIFRADO») y después pégala en Vercel.
Nunca la cambies: si se pierde o se cambia, los respaldos ya no se pueden abrir.

**Debes ver:** la llave guardada en tu gestor, con exactamente 64 caracteres.

## 6. Cargar las variables en Vercel

1. En el proyecto de Kads → **Settings** → **Environment Variables**.
2. Agrega una por una, solo para **Production**: `KADS_URL_PUBLICA`, `KADS_SUPABASE_URL`, `KADS_SUPABASE_ANON`, `KADS_SUPABASE_SERVICE_ROLE`, `KADS_CIFRADO` y `KADS_ETAPA`.
3. Marca **Sensitive** en `KADS_SUPABASE_SERVICE_ROLE` y `KADS_CIFRADO`. Ninguna lleva prefijo `VITE_` ni `NEXT_PUBLIC_`.
4. Las claves de los proveedores van aquí también, como **Sensitive**, pero solo cuando abra la etapa que las usa (punto 12). En la nube lo que se guarda en Ajustes → Conexiones no se conserva: las claves viven en Vercel.
5. Los cambios en variables solo valen para despliegues nuevos. Para aplicarlos: **Deployments** → el último → **⋯** → **Redeploy**. Si aparece la casilla **Use project's Ignore Build Step**, quítala.

**Debes ver:** el despliegue nuevo en **Ready**. En **Daemons** aparece **motor** con **0 instancias**. Eso es lo correcto: está apagado y no gasta.

## 7. Crear el Deploy Hook (el botón Actualizar)

1. Proyecto de Kads → **Settings** → **Git** → **Deploy Hooks**.
2. Nombre: **Actualizar Kads**. Rama: **main** → **Create Hook** → copia la dirección (empieza por `https://api.vercel.com/v1/integrations/deploy/`).
3. **Settings → Environment Variables** → agrega `KADS_DEPLOY_HOOK` (Production, **Sensitive**) con esa dirección.
4. **Deployments** → el último → **⋯** → **Redeploy**, sin la casilla **Use project's Ignore Build Step**.
5. Comprueba que **Ignored Build Step** siga en **Only build production** (paso 1.5). Con **Don't build anything**, «Actualizar» no publica y Kads pasa hasta 20 minutos sin aceptar generaciones.

**Debes ver:** el despliegue nuevo en **Ready**, con el motor todavía en 0.

**Cómo se actualiza Kads en la nube.** Subir una rama o fusionarla en `main` **no** publica nada en la nube. Solo el botón **Actualizar** de Kads publica.
Si hay una generación en marcha, Kads no acepta generaciones nuevas, te dice cuántos trabajos faltan, publica sola al terminar y puedes cancelarlo.
Mientras espera, la pantalla muestra algo como «Falta 1 trabajo. Kads se actualiza sola al terminar».
Si Vercel crea un despliegue por su cuenta al fusionar algo, o el botón dice que no pudo actualizar, **DETENTE Y AVISA**.
No verificado todavía: que el Deploy Hook funcione con los despliegues automáticos apagados. Se comprueba en la etapa 1.

## 8. Preparar Google

Sigue `deploy/GOOGLE-Y-PERMISOS.md`, sección «Activar Google», con tu `KADS_URL_PUBLICA` exacta. En resumen:
en Google Cloud crea el cliente OAuth web; en Supabase Kads → Authentication → Providers → Google pega su ID y secreto;
en Authentication → URL Configuration pon como Site URL tu dirección y autoriza `https://<nombre>.vercel.app/api/acceso/google/callback**`.

Entrar con Google se hace en el punto 10, cuando enciendas el motor por primera vez.

## 9. Pasar tus datos de la Mac a la nube

Tus productos, la biblioteca, los anuncios (`temp/`), lo terminado (`output/`) y `mis_archivos/` están en tu Mac, en la carpeta **Anuncios con IA**.
Se suben una sola vez, cifrados con tu `KADS_CIFRADO`. No se sube el `.env`, la carpeta `.git` ni ninguna credencial.

### A. Copia de respaldo antes (obligatoria)

1. Cierra Kads en la Mac.
2. Conecta un disco externo (o usa Time Machine) y copia la carpeta **Anuncios con IA** completa.
3. Abre la copia y confirma que tiene `temp`, `output` y `mis_archivos` con tus cosas.

**Debes ver:** la copia pesa lo mismo que la original (clic derecho → Obtener información en las dos).

### B. Decide qué subir

Cada vez que el motor se enciende, vuelve a bajar todos los datos activos. Por eso conviene tener **hasta 5 GB** de anuncios activos.
Con más de 4 GB Kads te avisa en Inicio con el tamaño: es un aviso, no un bloqueo. Si pesan más, deja en el disco los anuncios viejos que ya no vas a tocar.
Para ver el tamaño: clic derecho → Obtener información sobre `temp` y sobre `output`.

### C. Subir

1. Actualiza Kads en la Mac (botón Actualizar) para tener la herramienta de importación, y vuelve a cerrarla.
2. Comprueba que el motor siga apagado: Vercel → **Daemons** → **motor** con 0 instancias.
3. En Terminal:
   ```sh
   cd "$HOME/Anuncios con IA"
   node deploy/nube/respaldo.mjs importar-nube "$HOME/Anuncios con IA"
   ```
   Si dice `node: command not found`, usa el Node que instaló Kads, con esta línea en lugar de la segunda:
   ```sh
   "$(ls -d "$HOME/Library/Application Support/AnunciosConIA/programas/"node-*/bin | tail -1)/node" deploy/nube/respaldo.mjs importar-nube "$HOME/Anuncios con IA"
   ```
4. Te pide tres datos, que no se ven al escribirlos ni quedan guardados: la **Project URL** de Supabase Kads, la clave **secret / service_role** y tu **KADS_CIFRADO** (desde tu gestor).
5. Espera **sin abrir Kads en la Mac** hasta que termine. Al final dice `Listo: N archivos (X GB) quedaron en la nube`.

**Debes ver:** el mismo recuento de archivos y tamaño en la Mac y en la nube. Si ya había datos en la nube, la herramienta se niega a pisarlos; solo con `--reemplazar` al final
del comando los cambia por los de la Mac (los anteriores quedan unos días en el historial).
Lo que quedó a medias en la Mac llega **en pausa** a la nube: no sigue solo. Continúalo en un solo lado, en la Mac o en la nube, para no pagarlo dos veces.
Si dice «El motor de Vercel está encendido», apágalo como dice el punto 10, espera un minuto y repite.

## 10. Encender, entrar y apagar el motor

**Antes del primer encendido** comprueba que tienes guardadas las dos capturas: el Spend Cap de Supabase (1.4) y el presupuesto de Kads en Vercel (1.6).
Si falta una, **DETENTE Y AVISA** y no enciendas nada.

- **Encender:** proyecto en Vercel → **Daemons** → **motor** → **Scale** → **1** en `iad1` → **Scale Daemon**. Desde ahí gasta unos 0,17 USD por hora.
- **Esperar:** la web te muestra uno de tres mensajes, nunca una pantalla en blanco:
  - **«Kads está apagada»**: el motor está en 0. Se enciende en Vercel. Esta página no se vuelve a consultar sola.
  - **«Preparando Kads»**: está trayendo tus datos (unos minutos; la página se renueva cada 10 segundos).
  - **«Kads se detuvo»**: falló. Se reinicia sola; si sigue igual a los 10 minutos, **DETENTE Y AVISA**.
- **Entrar:** abre tu dirección y pulsa **Continuar con Google** con el correo que reservaste en el paso 3.
- **Apagar al terminar:** **Scale** → **Clear scaling overrides** (vuelve al 0 de `vercel.json`). Apagarlo no es instantáneo: espera a que no haya generaciones
  en curso; si había una, el cierre puede tardar hasta 59 minutos, y esos minutos también gastan.
- **No lo dejes encendido de un día para otro.** Kads todavía no te avisa si se queda encendido sin uso (llega después de la landing): ponte una alarma en el celular al encenderlo.
- Con el motor apagado no gastas horas; sí gasta un poco una pestaña con «Preparando Kads» abierta. Ciérrala si no vas a encender.

**Debes ver:** la página de entrar con los colores de Kads, Inicio como **administrador** y el menú «Tu cuenta» con **Usuarios**.
Abrir `https://<nombre>.vercel.app/kads-icono.svg` muestra el ícono de Kads.

Si el motor se reinicia una y otra vez, mira en **Logs**, filtrando por el daemon «motor», la línea que empieza con `[nube]`, y pregunta:
casi siempre es una variable mal copiada o un SQL sin correr.

---

## 11. Etapas: qué se abre y en qué orden

Cada etapa abre secciones nuevas. Lo que no llegó a su etapa queda oculto y cerrado para todos, también para ti. Para abrir la siguiente:
cambia `KADS_ETAPA` en Vercel (Settings → Environment Variables), pulsa **Actualizar** en Kads cuando no haya generaciones en curso (o **Redeploy** en Vercel) y marca en **Usuarios** a quién se la abres.
Sin valor, o con uno que no sea del 1 al 5, solo se abre la etapa 1.

| `KADS_ETAPA` | Etapa | Qué se abre | Prueba antes de pasar a la siguiente |
|---|---|---|---|
| 1 | Encender y entrar | Inicio, Productos, Biblioteca, Carpetas, Saldo, Aprendizajes; Ajustes y Usuarios para ti | Datos de la Mac iguales en la nube, un producto nuevo que sobrevive a «Actualizar», copia a disco restaurada. Gasto: 0 |
| 2 | Anuncio de imagen | Anuncios de imagen | **Una imagen** de un producto real con tu ChatGPT, tras tu sí, y descargada |
| 3 | Landing | Landings (sin publicar en Shopify) | **Una landing** desde un producto, descargada |
| 4 | Video | Nuevo anuncio, Producción, Entrega, Editor, Progreso | **Un video corto**: ver el costo del plan, aprobar, producir, descargar el MP4 y abrirlo en el celular |
| 5 | Las demás | Investigación, Embudo, Shopify, Chat de imágenes, Inspiración, S.E.P, Oficina, Sketch, Clonar video | Una a la vez, con su costo aprobado |

Reglas de las etapas:

- Las imágenes de las etapas 2 y 3 salen de tu ChatGPT, sin costo por imagen. Desde la etapa 4, kie.ai y ElevenLabs se pagan aparte, del saldo que ya tienes, y siempre piden tu sí con el costo a la vista.
- Las secciones que usan la IA de textos con tu sesión personal de Claude o ChatGPT son **solo tuyas** en la nube: esos servicios no permiten compartir la cuenta.
- Antes de la etapa 2 conecta en Ajustes esa IA de textos y tu **ChatGPT**, que hace las imágenes aunque escribas con Claude. Esa sesión se respalda cifrada, así que no hay que volver a conectarla en cada actualización.
- En cada etapa, mira **Usage** antes y después de la prueba y anota las horas de motor y los USD usados.

## 12. Las claves de proveedores, cuando llegue su etapa

Pega en Vercel solo la clave de lo que esa etapa usa, y haz **Redeploy**:

| Clave | Cuándo |
|---|---|
| `KIE_API_KEY` | Etapa 4 (imágenes, clips y música del video) |
| `ELEVENLABS_API_KEY` | Etapa 4 (voz y transcripciones del video) |
| `APIFY_TOKEN` | Etapa 5 (investigación) |

Las etapas 2 y 3 no necesitan ninguna: los anuncios de imagen y las landings hacen sus imágenes con **tu cuenta de ChatGPT**, que conectas en Ajustes. No gastan saldo de kie.ai; gastan el uso de tu plan de ChatGPT.

Si una etapa pide una clave que no está en esta tabla, **DETENTE Y AVISA**.

## 13. Cada semana y cada mes

**Cada semana, mientras haya una etapa abierta (10 minutos):**

1. Vercel → **Usage** → **Group By → Project**. Compara lo de Kads con su tope.
2. En esa tabla busca **Daemons Provisioned Memory**: son GB-horas. Divide entre 8 y tienes las horas de motor. Con tope de 15 USD, unas 75 a 80 horas son el máximo del mes.
3. Revisa también **Container Registry Image Storage**: si crece mes a mes, avisa; no borres nada tú.
4. **DETENTE Y AVISA** si Kads ya gastó más de la mitad de su tope y todavía no va la mitad del mes.
5. Haz la copia a un disco (abajo). Si pasan más de 7 días sin copia, Kads te avisa en Inicio.

**La copia semanal a un disco:**

1. Conecta el disco y crea en él una carpeta vacía, por ejemplo `Copia Kads`.
2. En Terminal, desde la carpeta Anuncios con IA:
   ```sh
   cd "$HOME/Anuncios con IA"
   node deploy/nube/respaldo.mjs copiar-nube "/Volumes/TU-DISCO/Copia Kads"
   ```
3. Te pide la **Project URL**, la clave **secret / service_role** y tu `KADS_CIFRADO`, sin mostrarlas.
4. Al final dice `Listo: copia comprobada en el disco`. Ya puedes expulsar el disco.
5. La primera vez, comprueba que sirve: `node deploy/nube/respaldo.mjs restaurar-copia "/Volumes/TU-DISCO/Copia Kads" "$HOME/prueba-copia-kads"` (carpeta de destino vacía; no usa internet).

Sin tu `KADS_CIFRADO` la copia no se abre. Las copias diarias de Supabase no incluyen los archivos, por eso esta copia es la que cuenta.

**Cada mes, el primer día del ciclo de Vercel:**

1. Vercel → **Settings** → **Billing** → **Spend Management**. Mira si el proyecto de Kads quedó **pausado**.
2. Si está pausado, pulsa **Resume Project** en el menú de su presupuesto. No se reanuda solo, ni aunque subas el monto. Si se pausó antes de acabar el mes, **DETENTE Y AVISA** antes de reanudarlo.
3. Vercel → **Daemons** → **motor**: déjalo apagado si no vas a trabajar ahora.
4. Repite el paso 1.1: si los otros proyectos subieron de 8 USD, **DETENTE Y AVISA** y no enciendas el motor.
5. Supabase → la organización → **Billing**: la factura debe ser de 25 USD, sin otra línea de máquinas. Si ves un costo extra, **DETENTE Y AVISA**.

---

## Lo técnico (para los agentes)

- `vercel.json` es la única configuración de Vercel: función `api/puerta.mjs`, un daemon `motor`, región `iad1`, memoria de 8 GiB como máximo y 0 instancias de arranque.
  `app/herramientas/probar-presupuesto.mjs` falla si pide más de 8 GB, otra región, un daemon, función o servicio nuevo, o el motor encendido de arranque.
- Daemons admite 1, 2, 4 u 8 GiB y `terminationGracePeriodSeconds` hasta 3600. **Scale** desde el panel crea un ajuste que se conserva entre despliegues y se quita con **Clear scaling overrides**.
- Un proyecto pausado por Spend Management detiene sus daemons, bloquea todo despliegue nuevo y no borra lo guardado (el almacenamiento de imágenes sigue cobrando).
- El presupuesto de proyecto de Vercel cuenta todo el uso del proyecto, incluido el que cubre el crédito; por eso el tope es el uso de Kads y no el del equipo.
- Los archivos bajo el `root` de un Daemon no se publican como estáticos: `api/puerta.mjs` entrega la interfaz construida (`servirEstatico`, en `deploy/nube/puerta.mjs`).
- Vercel pasa las variables del despliegue como build args del Dockerfile. El Dockerfile no declara ningún `ARG`; no agregarlos para claves.
- El respaldo (`deploy/nube/estado.mjs`) nunca sube `.env*`, `.git`, credenciales de GitHub ni llaves; solo las sesiones de IA del motor, cifradas.
- Fuentes consultadas el 15-12-2026: [Spend Management](https://vercel.com/docs/spend-management), [Usage](https://vercel.com/docs/pricing/manage-and-optimize-usage),
  [máquinas de construcción](https://vercel.com/docs/builds/managing-builds), [administrar Daemons](https://vercel.com/docs/daemons/managing-daemons),
  [límites de Daemons](https://vercel.com/docs/daemons/limits), [Deploy Hooks](https://vercel.com/docs/deploy-hooks),
  [variables de entorno](https://vercel.com/docs/environment-variables), [Git y despliegues](https://vercel.com/docs/project-configuration/git-configuration),
  [Spend Cap de Supabase](https://supabase.com/docs/guides/platform/cost-control), [copias de Supabase](https://supabase.com/docs/guides/platform/backups),
  [tamaño de archivos](https://supabase.com/docs/guides/storage/uploads/file-limits).
