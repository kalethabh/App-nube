# Kads en la nube con Vercel Pro y Supabase gratis, paso a paso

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
| Supabase, plan **Free** (gratis), en una **organización nueva y aparte** de la de Control EFFI | 0 USD | **1 GB** de archivos, **5 GB** de descarga al mes, **500 MB** de base de datos y **50 MB** por archivo |

**Supabase es gratis y se queda gratis.** No se agrega tarjeta, no se sube de plan, no hay máquina que elegir (nada de «Micro») y no hay un tope de gasto que encender:
el plan gratis no tiene cómo cobrar. Si algún paso o pantalla te pide pagar, **DETENTE Y AVISA**.

Lo que el plan gratis **no** hace, y cómo lo cubre Kads:

| Límite del plan gratis | Qué significa para ti |
|---|---|
| Archivos: 1 GB en total | Por eso la nube empieza **solo con tus productos** y avisa en Inicio al llegar a **700 MB** (el resto de 1 GB queda de margen) |
| Descarga: 5 GB al mes | Cada vez que Kads enciende **baja todo lo que tiene guardado**: con solo los productos, unos 100 MB. Con eso caben unos 50 encendidos al mes; no enciendas de más |
| Un archivo: 50 MB como máximo | Kads rechaza antes de enviar cualquier archivo más grande y te dice el límite |
| Base de datos: 500 MB | Kads casi no la usa (la cola de pedidos y las cuentas) y borra pronto lo temporal |
| Pausa tras 1 semana sin uso | Si nadie usa Kads en una semana, Supabase pausa el proyecto. Se reanuda a mano: ver el punto 13 |
| Sin copias automáticas | Las copias de Supabase no existen en el plan gratis: **la copia semanal a un disco es la única copia** (punto 13) |

**Qué pasa al llegar a un límite:** Supabase **no cobra**; limita. Con los archivos llenos deja de guardar; con la descarga del mes agotada restringe el proyecto hasta el siguiente ciclo;
con la base llena deja de escribir. Kads lo notaría como pantallas que no cargan o que no guardan. Si pasa, **DETENTE Y AVISA**: no borres nada para «hacer lugar» sin preguntar.

**Protección de la descarga:** quien no ha entrado a Kads con su cuenta no puede mandar nada de más de 16 KB (un inicio de sesión o un formulario caben de sobra). Es para que nadie
gaste a propósito los 5 GB de descarga del mes. Si tu sesión venció, Kads la renueva sola y reenvía lo que estabas escribiendo; si no se puede, te pide entrar de nuevo.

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
[precios de Supabase](https://supabase.com/pricing), [límites de archivos de Supabase](https://supabase.com/docs/guides/storage/uploads/file-limits).

---

## 1. El tope de Vercel y el plan gratis de Supabase (antes de crear o encender cualquier cosa)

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

### 1.3 Supabase: una organización gratis, aparte de Control EFFI

Kads va en su **propia** organización de Supabase, con el plan **Free**. Control EFFI y todo lo que ya tienes en Supabase no se tocan.

1. Entra a supabase.com → **Dashboard**.
2. Abre el selector de organizaciones (arriba a la izquierda) y pulsa **New organization**.
3. Nombre: **Kads**. Tipo: personal o el que ofrezca. **Plan: Free** (0 USD).
4. **DETENTE Y AVISA** si te pide una tarjeta, te muestra un precio mayor que 0 USD o solo te deja elegir un plan de pago. No sigas.
5. No pauses, muevas ni borres nada de las otras organizaciones: no son de Kads.

**Debes ver:** la organización **Kads**, vacía, con el plan **Free**.

### 1.4 Supabase: confirmar que es el plan gratis

1. En la organización **Kads** abre **Billing**.
2. Mira que el plan diga **Free** y que no haya ninguna línea de cobro ni tarjeta guardada.
3. Haz una captura de pantalla y guárdala.

**Debes ver:** el plan Free, a 0 USD.

En este plan no existe el tope de gasto ni la máquina «Micro»: no los busques. El tope que hace de freno es el propio plan gratis, que al pasarse limita y no cobra.

### 1.5 Vercel: crear el proyecto vacío

Antes de este paso, quien te ayuda tiene que haber publicado en la rama **main** la versión nueva de Kads, con tu «sí». Vercel construye lo que haya en esa rama.
Fusionar algo en **main** también publica esa versión a las copias de Kads ya instaladas en otras computadoras (Mac y Windows), así que cada fusión en **main** necesita tu «sí».
**DETENTE Y AVISA** si no te lo han confirmado.

Los **guardados automáticos** ya no van a **main**, sino a una rama aparte que no publica nada. Eso vale desde esta versión: si tienes Kads clonada de GitHub en otra computadora, pulsa **Actualizar** allí antes de seguir. Si no puedes, **DETENTE Y AVISA**: una versión vieja en **main** publicaría la nube con cada guardado.

**Si el proyecto ya existe** (`kads-studio`), no crees otro. Anota su dirección, haz primero los pasos 1.6 y 1.7, y después publica así:

1. **Settings** → **Build and Deployment** → **Ignored Build Step**: cámbialo de **Don't build anything** a **Only build production**. Guarda. Desde ese momento, cada cambio que se fusione en **main** se publica solo (punto 7).
2. **Deployments** → **Create Deployment** → escribe `main` → **Create Deployment**.
3. Si sale **Canceled**, mira que el punto 1 haya quedado guardado. Si se repite, **DETENTE Y AVISA**.

Con **Don't build anything** Vercel cancela todo, también lo que llegue a **main**. Déjalo así **hasta este momento (la etapa 1), no antes**: hasta entonces la primera versión se publica a mano, como arriba.
Con **Only build production** solo compila lo que llega a **main**; las ramas de trabajo no compilan ni gastan, y `vercel.json` también las deja fuera (solo **main** tiene encendidos los despliegues automáticos).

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
antes de la pausa podría perderse. Mientras está pausado tampoco publica versiones nuevas: lo que se fusione en **main** espera. No se reanuda solo: ver el punto 13.

### 1.7 Vercel: máquina de construcción Basic

1. En el proyecto de Kads → **Settings** → **Build and Deployment**.
2. En **Build Machine** elige **Basic** (0,007 USD por minuto). La opción automática (Elastic) puede elegir una más cara.
3. Cambia solo el proyecto de Kads, no los ajustes del equipo: afectarían a tus otros proyectos.

**Debes ver:** **Basic** guardado. Cuando termine el despliegue del paso 1.5, queda en **Ready**.
Ese primer despliegue ya pudo usar la máquina automática: en **Usage** mira lo que costó y **DETENTE Y AVISA** si pasa de 2 USD.

**Hasta aquí no ha corrido ni una hora de motor, el tope de Vercel está puesto y Supabase está en el plan gratis.**

---

## 2. Crear el proyecto «Kads» en Supabase

1. Entra a supabase.com → la organización **Kads** del paso 1.3 → **New project**.
2. Nombre: **Kads**. Región: **East US (North Virginia)**, la misma zona de `iad1` en Vercel.
3. En el plan gratis no hay tamaño de máquina que elegir. Si ves algún campo de tamaño o un costo mensual, **DETENTE Y AVISA**.
4. **DETENTE Y AVISA** si antes de crear la pantalla muestra un cobro mayor que 0 USD.
5. Escribe una contraseña de base de datos larga y guárdala en tu gestor de contraseñas. No la vas a pegar en Kads.
6. Espera a que termine (1 o 2 minutos).
7. Confirma arriba a la izquierda que estás en **Kads** y no en otro proyecto.

**Debes ver:** el panel de Kads sin avisos rojos y, en la organización **Kads**, un solo proyecto.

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

## 4. El límite de archivos: 50 MB (no se cambia)

El plan gratis de Supabase guarda archivos de **hasta 50 MB**, y eso es todo lo que Kads usa: el tercer SQL ya deja las dos carpetas privadas en 50 MB.

1. En el proyecto Kads → **Storage** → **Settings** (en algunas versiones: **Project Settings → Storage**).
2. Mira **Global file size limit**: debe decir **50 MB**. No lo subas; el plan gratis no lo permite.

**Debes ver:** el límite en 50 MB.

Qué pasa con un archivo de más de 50 MB: Kads **lo rechaza antes de enviarlo** y te dice cuánto pesa y cuál es el límite. Por ejemplo, un video propio de 80 MB no se puede subir:
hazlo más corto o más liviano. Lo mismo vale al revés: si algo que Kads produce pesa más de 50 MB, no se puede descargar desde la nube y te lo dice (sigue guardado en Kads).
Los videos pesados llegan en la etapa 4 y se vuelven a decidir antes de abrirla.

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
6. Kads ya no usa un enlace de despliegue: si en una versión anterior de esta guía creaste `KADS_DEPLOY_HOOK`, bórrala (y el Deploy Hook en **Settings** → **Git**). No hace falta ninguna variable nueva para actualizar.

**Debes ver:** el despliegue nuevo en **Ready**. En **Daemons** aparece **motor** con **0 instancias**. Eso es lo correcto: está apagado y no gasta.

## 7. Cómo se actualiza Kads en la nube (no hay botón)

En este paso no hay nada que crear ni que pegar: Kads en la nube **se actualiza sola**. No existe el botón **Actualizar** (en tu Mac y en las copias instaladas sí) y no hace falta ningún enlace de despliegue.

1. Cuando un cambio se **fusiona en la rama main** (con tu «sí», ver 1.5), Vercel lo compila y lo publica solo. Las ramas de trabajo no compilan.
2. Si el motor está encendido, Vercel lo reemplaza: al motor viejo le avisa que se apague, y él **sigue atendiendo**, espera a que terminen las generaciones en curso (hasta 59 minutos), guarda todo y se va. El motor nuevo arranca con tus datos. Si el motor está apagado (0 instancias), no pasa nada más: la próxima vez que lo enciendas ya será la versión nueva.
3. Mientras el motor viejo espera, Kads deja mirar, guardar y cancelar, pero **no acepta generaciones nuevas**. Dice cuántos trabajos faltan, por ejemplo «Falta 1 trabajo. Kads se actualiza sola al terminar», en un avisito en la esquina que no tapa la pantalla. Cuando llega la versión nueva, la página que tenías abierta te ofrece **Recargar**.
4. Si una generación pagada no alcanza a terminar en esos 59 minutos, o el motor se cae, **no se vuelve a pedir**: queda «Por revisar», mira en el historial de kie.ai si aparece, y solo tú decides repetirla. Nunca se cobra dos veces.
5. Cambiar `KADS_ETAPA` o cualquier otra variable **no** actualiza por sí solo: se aplica con **Redeploy** (punto 6, paso 5). El motor viejo espera sus trabajos igual que en una fusión en **main**.
6. Hasta la etapa 1, **Ignored Build Step** sigue en **Don't build anything** (punto 1.5): fusionar en **main** todavía no publica nada.

**Debes ver:** después de abrir la etapa 1, un despliegue nuevo en **Ready** en **Deployments** cada vez que se fusiona algo en **main**, sin que pulses nada, y ninguno cuando se sube una rama de trabajo.
Si una rama de trabajo crea un despliegue, o una fusión en **main** no crea ninguno, **DETENTE Y AVISA**.
No verificado todavía: que Vercel respete la lista de ramas de `vercel.json` (los nombres con «/» como `ag/...`) y que reemplace el motor encendido avisándole con su orden de apagado. Se comprueba en la etapa 1, con la primera fusión en **main**.

## 8. Preparar Google

Sigue `deploy/GOOGLE-Y-PERMISOS.md`, sección «Activar Google», con tu `KADS_URL_PUBLICA` exacta. En resumen:
en Google Cloud crea el cliente OAuth web; en Supabase Kads → Authentication → Providers → Google pega su ID y secreto;
en Authentication → URL Configuration pon como Site URL tu dirección y autoriza `https://<nombre>.vercel.app/api/acceso/google/callback**`.

Entrar con Google se hace en el punto 10, cuando enciendas el motor por primera vez.

## 9. Pasar tus productos de la Mac a la nube

La nube empieza **solo con tus productos**. La biblioteca, los lotes de imágenes, los anuncios y lo terminado se quedan en la Mac y se suben después, de a poco y si hacen falta
(el plan gratis guarda 1 GB). Se suben una sola vez, cifrados con tu `KADS_CIFRADO`. No se sube el `.env`, la carpeta `.git`, ninguna credencial ni las copias de GitHub
(`.anuncios-github` y su caché) ni lo que guarda sesiones o claves (las carpetas `_flow`, `_conector`, `_cuentas` y `_telegram` de `temp`, la clave de la extensión y el archivo de ajustes de la app),
aunque elijas más.

### A. Copia de respaldo antes (obligatoria)

1. Cierra Kads en la Mac.
2. Conecta un disco externo (o usa Time Machine) y copia la carpeta **Anuncios con IA** completa.
3. Abre la copia y confirma que tiene `temp`, `output` y `mis_archivos` con tus cosas.

**Debes ver:** la copia pesa lo mismo que la original (clic derecho → Obtener información en las dos).

### B. Mira cuánto pesa, sin subir nada

El límite para subir es **700 MB**. Cada vez que el motor enciende vuelve a bajar todo lo activo, y Supabase da 5 GB de descarga al mes: cuanto menos subas, más encendidos caben.

1. En Terminal:
   ```sh
   cd "$HOME/Anuncios con IA"
   node deploy/nube/respaldo.mjs importar-nube "$HOME/Anuncios con IA" --solo-pesar
   ```
   Si dice `node: command not found`, usa el Node que instaló Kads (el comando largo del punto C).
2. No pide ninguna clave ni toca Supabase. Dice cuánto pesan **tus productos** (lo que se sube por omisión) y cuánto pesaría cada cosa que podrías agregar después.
   Cuando se midió, los productos pesaban unos 96 MB; la biblioteca, 462 MB; los anuncios, más de 5 GB y lo terminado, 736 MB.

**Debes ver:** `Cabe: se puede subir.` Si dice `NO cabe`, **DETENTE Y AVISA**: no se sube nada y te dice cuántos MB sobran.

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
4. Primero muestra cuántos archivos y cuántos MB va a subir. Si pasa de 700 MB **se niega, no sube nada y dice cuánto sobra**, antes de pedirte ninguna clave.
5. Te pide tres datos, que no se ven al escribirlos ni quedan guardados: la **Project URL** de Supabase Kads, la clave **secret / service_role** y tu **KADS_CIFRADO** (desde tu gestor).
6. Espera **sin abrir Kads en la Mac** hasta que termine. Al final dice `Listo: N archivos (X MB) quedaron en la nube`.

**Debes ver:** el mismo recuento de archivos y tamaño en la Mac y en la nube. Si ya había datos en la nube, la herramienta se niega a pisarlos. Para cambiarlos por los de la Mac existe
`--reemplazar`, pero **no se usa solo**: hay que decir también qué quedará, con `--incluir …` o con `--todo` (ver el punto D). Sin eso la herramienta se niega, antes de pedirte ninguna clave,
porque dejaría vigentes solo los productos y sacaría de la versión activa lo que hayas creado en la nube.
Ojo con el lugar: al reemplazar, la versión anterior **no se libera pronto**. Sigue guardada en Supabase junto a la nueva hasta que la poda del motor la borre, y la poda conserva las 30 versiones
más recientes y la última de cada uno de los últimos 7 días, así que puede pasar una semana o más. Por eso conviene no reemplazar cuando ya tienes cerca de 500 MB.
Lo que quedó a medias en la Mac llega **en pausa** a la nube: no sigue solo. Continúalo en un solo lado, en la Mac o en la nube, para no pagarlo dos veces.
Si dice «El motor de Vercel está encendido», apágalo como dice el punto 10, espera un minuto y repite.

### D. Agregar más después (solo si hace falta, y con ayuda)

Con el motor apagado y el mismo comando, `--incluir` elige qué subir: `productos`, `biblioteca`, `anuncios`, `terminados` o `ajustes`, separados por comas (por ejemplo `--incluir productos,biblioteca`).
`--todo` elige todo, pero casi nunca cabe en 700 MB: úsalo solo si `--solo-pesar` dice que cabe. Mide siempre antes con `--solo-pesar` y el mismo `--incluir`.

**Cuidado:** como la nube ya tiene datos, hay que agregar `--reemplazar` **y** elegir qué queda (`--incluir …` o `--todo`; sin elegir, la herramienta se niega y no pide claves).
Por ejemplo `... importar-nube "$HOME/Anuncios con IA" --reemplazar --incluir productos,biblioteca`. Reemplazar **cambia todo lo que hay en la nube por lo que elijas de la Mac**: lo que hayas creado
en la nube después de la primera subida (un producto nuevo, por ejemplo) y no esté en lo elegido deja de estar en la versión vigente (queda en el historial hasta que la poda lo borre, que puede tardar
una semana o más). Si ya trabajaste en la nube, **DETENTE Y AVISA** antes de usar `--reemplazar`.

## 10. Encender, entrar y apagar el motor

**Antes del primer encendido** comprueba que tienes guardadas las dos capturas: el plan Free de Supabase (1.4) y el presupuesto de Kads en Vercel (1.6).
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
cambia `KADS_ETAPA` en Vercel (Settings → Environment Variables), aplícalo con **Redeploy** en Vercel (el motor viejo termina las generaciones en curso antes de irse, ver el punto 7) y marca en **Usuarios** a quién se la abres.
Sin valor, o con uno que no sea del 1 al 5, solo se abre la etapa 1.

| `KADS_ETAPA` | Etapa | Qué se abre | Prueba antes de pasar a la siguiente |
|---|---|---|---|
| 1 | Encender y entrar | Inicio, Productos, Biblioteca, Carpetas, Saldo, Aprendizajes; Ajustes y Usuarios para ti | Los productos de la Mac iguales en la nube, un producto nuevo que sobrevive a una actualización (una fusión en **main** o un **Redeploy**), copia a disco restaurada. Gasto: 0 |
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
   En Supabase → **Storage** y **Reports** mira cuánto pesan tus archivos (límite 1 GB) y la descarga del mes (límite 5 GB). Kads te avisa en Inicio al llegar a 700 MB.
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

Sin tu `KADS_CIFRADO` la copia no se abre. El plan gratis de Supabase **no hace ninguna copia automática**, así que esta copia es la única que hay: hazla cada semana.

**Cada mes, el primer día del ciclo de Vercel:**

1. Vercel → **Settings** → **Billing** → **Spend Management**. Mira si el proyecto de Kads quedó **pausado**.
2. Si está pausado, pulsa **Resume Project** en el menú de su presupuesto. No se reanuda solo, ni aunque subas el monto. Si se pausó antes de acabar el mes, **DETENTE Y AVISA** antes de reanudarlo.
3. Vercel → **Daemons** → **motor**: déjalo apagado si no vas a trabajar ahora.
4. Repite el paso 1.1: si los otros proyectos subieron de 8 USD, **DETENTE Y AVISA** y no enciendas el motor.
5. Supabase → la organización **Kads** → **Billing**: debe seguir en **Free**, a 0 USD, sin tarjeta. Si ves un cobro o te piden pasar a un plan de pago, **DETENTE Y AVISA**.

**Si Supabase pausa el proyecto** (pasó una semana sin uso, o lo ves como «Paused» en el panel):

1. Kads no carga: la página dice que se detuvo o no responde. No es un error tuyo ni se perdió nada: el proyecto está dormido.
2. Entra a supabase.com → la organización **Kads** → el proyecto **Kads** → **Restore project** y espera unos minutos hasta que diga que está activo.
3. Recién entonces enciende el motor (punto 10). Mientras el proyecto está pausado no se puede encender.
4. Supabase deja reanudar un proyecto pausado durante un tiempo limitado (unos 90 días, según su documentación). Pasado ese tiempo ya no se puede, y por eso la copia semanal a un disco importa.
5. Si el botón no aparece o el proyecto no vuelve en 15 minutos, **DETENTE Y AVISA**.

---

## Lo técnico (para los agentes)

- Supabase va en el plan gratis (D-071, D-072): sin Micro, sin tope de gasto, sin tarjeta. Los límites que Kads respeta están en `deploy/nube/comun.mjs` (50 MB por archivo y 700 MB al importar),
  en `app/public/kads-nube.js` (el rechazo antes de enviar), en `deploy/nube/puerta.mjs` y `deploy/nube/motor.mjs`, y en el tercer SQL. `app/herramientas/probar-plan-gratis.mjs` los comprueba, y también que
  una hora de motor encendido sin uso baje menos de 5 MB de Supabase.
- `vercel.json` es la única configuración de Vercel: función `api/puerta.mjs`, un daemon `motor`, región `iad1`, memoria de 8 GiB como máximo y 0 instancias de arranque.
  `app/herramientas/probar-presupuesto.mjs` falla si pide más de 8 GB, otra región, un daemon, función o servicio nuevo, o el motor encendido de arranque.
- Las actualizaciones: `vercel.json` deja encendidos los despliegues automáticos solo en `main` (`git.deploymentEnabled`: `main` en `true`, `**` y `*` en `false`; con la sintaxis de minimatch un `*` no cruza la `/` de `ag/...`, por eso va también `**`; si una rama coincide con varias reglas y una es `true`, compila). **Only build production** en el panel es el segundo freno.
  Al llegar una versión nueva Vercel apaga el motor viejo con SIGTERM y espera hasta 3600 s (`terminationGracePeriodSeconds`): `salir()` en `deploy/nube/motor.mjs` espera hasta 59 minutos las generaciones en curso, rechaza solo las nuevas, y al final cierra las escrituras, guarda y suelta el turno.
  `app/herramientas/probar-actualizar-nube.mjs` lo prueba con un proveedor falso que cuenta los pedidos.
- Daemons admite 1, 2, 4 u 8 GiB y `terminationGracePeriodSeconds` hasta 3600. **Scale** desde el panel crea un ajuste que se conserva entre despliegues y se quita con **Clear scaling overrides**.
- Un proyecto pausado por Spend Management detiene sus daemons, bloquea todo despliegue nuevo y no borra lo guardado (el almacenamiento de imágenes sigue cobrando).
- El presupuesto de proyecto de Vercel cuenta todo el uso del proyecto, incluido el que cubre el crédito; por eso el tope es el uso de Kads y no el del equipo.
- Los archivos bajo el `root` de un Daemon no se publican como estáticos: `api/puerta.mjs` entrega la interfaz construida (`servirEstatico`, en `deploy/nube/puerta.mjs`).
- Vercel pasa las variables del despliegue como build args del Dockerfile. El Dockerfile no declara ningún `ARG`; no agregarlos para claves.
- El respaldo (`deploy/nube/estado.mjs`) nunca sube `.env*`, `.git`, credenciales de GitHub ni llaves; solo las sesiones de IA del motor, cifradas.
- Fuentes consultadas el 15-12-2026: [Spend Management](https://vercel.com/docs/spend-management), [Usage](https://vercel.com/docs/pricing/manage-and-optimize-usage),
  [máquinas de construcción](https://vercel.com/docs/builds/managing-builds), [administrar Daemons](https://vercel.com/docs/daemons/managing-daemons),
  [límites de Daemons](https://vercel.com/docs/daemons/limits), [Ignored Build Step](https://vercel.com/docs/project-configuration/project-settings#ignored-build-step),
  [variables de entorno](https://vercel.com/docs/environment-variables), [Git y despliegues](https://vercel.com/docs/project-configuration/git-configuration),
  [precios y límites del plan gratis de Supabase](https://supabase.com/pricing), [copias de Supabase](https://supabase.com/docs/guides/platform/backups),
  [tamaño de archivos](https://supabase.com/docs/guides/storage/uploads/file-limits).
