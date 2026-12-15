# Arquitectura · Kads Studio en la nube y con clientes

Fase 3 · 2026-12-15 · Solo describe lo que cambia. Cómo funciona la app hoy está en `contexto/`.
Precios y límites: consultados el 2026-12-15 en las páginas oficiales citadas. «No verificado» dice qué falta confirmar.

## Resumen
Kads tendrá dos puertas. El equipo propio sigue con la app completa de siempre (Mac, copias instaladas y su nube de un solo negocio).
Los clientes entran a una app nueva y pequeña, con solo los pasos del flujo principal. Las dos usan el mismo motor de anuncios.
Cada anuncio de un cliente se produce en una máquina temporal que nace vacía, recibe solo lo de ese trabajo y se borra al terminar.

Tipo `saas` con IA · perfil `react-vite-supabase-vercel` · módulos en `clientes/src/modules`.

## Contexto (C4 nivel 1)

```mermaid
flowchart LR
  cliente[Cliente y su equipo] --> kads[Kads para clientes]
  equipo[Equipo propio] --> app[App actual de Kads]
  dueno[Dueño de Kads] --> kads
  kads --> google[Ingreso con Google]
  kads --> pasarela[Pasarela de pago]
  kads --> media[Proveedor de imagen y video]
  kads --> voz[ElevenLabs]
  kads --> textos[AI Gateway: textos]
  kads --> correo[Resend]
  app --> media
  app --> voz
```

## Contenedores (C4 nivel 2)

```mermaid
flowchart LR
  web[App de clientes · React] -->|HTTPS y sesión| api[API de clientes · funciones Vercel]
  web -->|subida y descarga con enlace temporal| st[(Archivos privados)]
  api --> db[(Postgres con separación por negocio)]
  pas[Pasarela] -->|aviso firmado| api
  api -->|toma de la fila y abre| maq[Máquina temporal por trabajo · Vercel Sandbox]
  maq -->|avance, con pase del trabajo| api
  maq -->|archivos de ese trabajo| st
  maq -->|todo lo que cobra| pp[Puerta de proveedores]
  pp --> prov[Proveedores de imagen, video, voz y texto]
  pp --> db
  st -->|copia nocturna| r2[(Segundo almacén · R2)]
  subgraph Equipo propio, sin cambios de datos
    app[App actual] --> motor[Motor único] --> dbe[(Supabase del equipo)]
  end
```

La máquina temporal nunca ve claves. La puerta de proveedores las agrega después de comprobar que el trabajo tiene presupuesto.

## Estilo arquitectónico
Monolito modular nuevo para clientes, junto a la app actual y en el mismo repositorio. No se convierte la app actual.

| Módulo | Responsabilidad | Expone |
|---|---|---|
| `cuentas` | Registro, negocio, equipo, permisos, términos | `empezar`, `exigirMiembro`, `invitar`, `quitarMiembro`, `cerrarNegocio` |
| `saldo` | Planes, pagos, movimientos de créditos, topes | `reservar`, `liquidar`, `saldoDe`, `comprar`, `cambiarPlan`, `cambiarTarjeta`, `devolver`, `marcarReclamo`, `ajustar`, `publicarTarifa` |
| `catalogo` | Productos, fotos, piezas y papelera | `crearProducto`, `enlaceDeSubida`, `enlaceDeDescarga` |
| `generacion` | Fila, máquinas, puerta de proveedores | `cotizar`, `encolar`, `cancelar`, `estadoDe` (usa `saldo`) |
| `imagen` | Anuncio de imagen | `prepararImagenes` (usa `generacion`) |
| `video` | Guion, revisión, producción y entrega | `prepararGuion`, `prepararVideo`, `prepararToma` (usa `generacion`) |
| `operacion` | Panel del dueño, errores, cuadre y avisos | `resumenDelDia`, `apagarGeneracion`, `enviarCorreo`, `avisar` |

Carpetas: `clientes/src/modules/<modulo>` (interfaz y contrato), `clientes/api/` (entradas HTTP), `clientes/servidor/<modulo>` (lógica y datos), `clientes/trabajador/` (lo que corre en la máquina temporal) y `clientes/supabase/migrations/` (la base de clientes; la del equipo usa `supabase/migrations/`, aparte).
`clientes/` usa `produccion/`, `remotion/` y las skills; nada de la app actual importa `clientes/`.
El paquete de las copias instaladas excluye `clientes/` y `supabase/`.

## Atributos de calidad

| Atributo | Rol | Requisito medible |
|---|---|---|
| Seguridad y privacidad entre negocios | manda | 0 lecturas cruzadas en la prueba con dos negocios por cada tabla y archivo, en cada cambio |
| Costo controlado | manda | Ningún trabajo gasta más que su reserva; apagar la generación surte efecto en menos de 1 minuto |
| Conservar lo que funciona | manda | Las pruebas actuales pasan igual antes y después de cada paso; las copias instaladas siguen actualizando |
| Rapidez de arranque | sacrificado | Un trabajo puede tardar hasta 2 minutos en empezar; se muestra «Preparando» |

## Bases técnicas

| Base | En este proyecto | Cómo se comprueba |
|---|---|---|
| B1 Capas con una sola dirección | Interfaz → API → módulo → datos, solo en `clientes/`. La app actual se ordena al tocarla | Regla de importaciones en `npm run lint` |
| B2 Una sola puerta a los datos | `clientes/servidor/datos/` crea el único cliente de Supabase; `puerta-proveedores` es la única que llama a quien cobra | Regla de importaciones |
| B3 Configuración validada | `clientes/servidor/config.ts` con esquema; falta una variable y no arranca | Prueba que quita una variable |
| B4 Contratos en el borde | Un esquema zod por operación de `api.md`, compartido por web y servidor | Prueba de entrada inválida por operación |
| B5 Errores con una sola forma | Formato de `api.md`, con identificador | Prueba del formato y regla contra `catch` vacío |
| B6 Tipos estrictos | TypeScript estricto en `clientes/`; tipos de la base generados. La app actual sigue en JavaScript | `npm run typecheck` |
| B7 Pruebas desde la primera tarea | Vitest y pgTAP en lo nuevo; las pruebas actuales `probar-*` se conservan | `npm test` |
| B8 Revisión automática | GitHub Actions en cada cambio (BASE-001) | Un cambio con falla queda en rojo |

## Stack

| Capa | Elección | Por qué |
|---|---|---|
| Web | React + Vite con las piezas de «Gala» | La app ya es así; se reutilizan componentes |
| API | Funciones de Vercel, TypeScript | Ya hay cuenta Pro; duran hasta 800 s, y aquí solo atienden y encolan |
| Base, ingreso y archivos | Supabase, proyecto aparte para clientes | La separación vive en la base |
| Fila de trabajos | Tabla en Postgres | Reservar saldo y crear el trabajo ocurre junto; Vercel Queues sigue en beta |
| Producción | Vercel Sandbox, una máquina por trabajo | Hasta 8 vCPU y 16 GB en Pro, 24 h por sesión y máquinas separadas |
| Imagen y video | APIMart (D-005) detrás de la puerta de proveedores, con un segundo proveedor listo | Cambiar de proveedor sin tocar el motor |
| Voz | ElevenLabs detrás de la misma puerta | Ya integrada |
| Textos | AI Gateway con modelos de Claude | Sin recargo por token y con tope de gasto por llave |
| Correo y errores | Resend y Sentry | Plan gratis suficiente para comenzar |
| Pago | Wompi Colombia, en pesos (ADR-005) | Cuentas en Colombia, tarjeta guardada y modo de prueba; detrás de un adaptador |

## Decisiones (ADR)

### ADR-001 · Cómo se separa cada negocio
- **Contexto:** hoy todo vive en carpetas de un solo negocio. En `app/server`, `app/compartido`, `produccion` y `deploy`, 235 archivos nombran esas carpetas y 268 leen o escriben disco; el servidor tiene al menos 98 memorias compartidas (conteo por búsqueda, incluye pruebas, 2026-12-15). El motor usa las sesiones personales de IA del usuario.
- **Opciones comparadas.** Máquinas al mes en USD, sin proveedores de IA. Supuesto: 8 videos de 30 minutos y 40 imágenes por cliente; 8 GB por video (pico medido 5,0 GB).

| | A. Una sola app con marca de negocio | B. Copia de la app por negocio | C. Mixta (elegida) |
|---|---|---|---|
| Qué es | Reescribir la app actual para que todo sepa de quién es | Cada negocio tiene su motor y sus carpetas | Datos comunes separados por la base; producción en una máquina por trabajo |
| 10 clientes | 124 | 42 por pedido · 1.238 siempre encendida | 15 |
| 100 clientes | 248 | 416 por pedido · 12.381 siempre encendida | 153 |
| 1.000 clientes | 2.476; supera la cuota de 4 motores de 8 GB a la vez | 4.160 por pedido | 1.530 |
| Riesgo de mezclar datos | Alto: un olvido en cientos de archivos basta | Bajo | Bajo: la base lo impide y la máquina no contiene nada ajeno |
| Riesgo para lo que ya funciona | Alto: toca casi todo | Medio: 100 copias que actualizar y vigilar | Bajo: la app actual no cambia |
| Trabajo | El mayor, y sin nada visible hasta el final | Medio al comienzo, constante después | Medio: app nueva de 8 pasos |

- **Decisión:** C. Cada fila lleva `org_id` y la base lo hace cumplir; cada archivo vive en `<org_id>/…`; cada trabajo corre en su propia máquina temporal con `produccion/`, `remotion/` y las skills, y el ajuste pequeño del motor que describe ADR-008.
- **Descartadas:** A, por el riesgo de mezcla y de dañar la app actual. B, por costo y por operar una copia por cliente.
- **Consecuencias:** se gana pago por trabajo y un fallo afecta a un solo trabajo. Se paga una app de clientes nueva y dos interfaces que mantener. Se vuelve difícil ofrecer de golpe todas las secciones: cada una se pasa al modelo nuevo cuando toque.
- **Cómo se calculó:** A = motores de 8 GB encendidos todo el mes (0,0212 USD por GB-hora × 730 h), con capacidad para 3 veces el uso medio y sin sumar CPU. B por pedido = 20 h abiertas al mes con 0,3 vCPU de uso. C = por video, 0,5 h × 8 GB + 0,35 h de CPU a 0,128 = 0,13; por imagen, 0,1 h × 4 GB + 0,03 h de CPU = 0,012. Los minutos y la CPU son supuestos; se miden en la prueba corta de abajo.
- **Prueba corta antes de construir encima:** producir un video simulado dentro de una máquina de 8 GB, con su imagen propia (`clientes/trabajador/Dockerfile`: Node 24, ffmpeg, el Chromium de Remotion y Python; sin las herramientas del equipo), sin claves adentro, con una foto de 20 MB, cerrándola a mitad con un clip en camino, y escribiendo un guion con una skill real contra un AI Gateway simulado. Si no termina, o cuesta más del triple de lo estimado, se revisa esta decisión.
- **Estado:** adoptada en el diseño · 2026-12-15 · el «sí» final se pide en la fase 4.

### ADR-002 · La máquina temporal no tiene claves
- **Contexto:** dentro corren IA, navegador y herramientas de video con textos y fotos de clientes.
- **Decisión:** la máquina recibe un pase que vence y solo sirve para su trabajo. Sus pedidos a proveedores van a la puerta, que comprueba pase, reserva y límite, agrega la clave y anota el costo. La dirección de kie y ElevenLabs ya se cambia por variable (hoy solo para pruebas); lo que falta está en ADR-008. Salida a internet cerrada salvo la API de Kads, los archivos propios y las descargas del proveedor.
- **Descartadas:** poner las claves en la máquina; o que Vercel las agregue directo al proveedor, porque oculta la clave pero no limita el gasto.
- **Consecuencias:** la puerta es una pieza crítica; si cae, responde 429 con tiempo de espera, que el motor ya sabe respetar, y nunca deja que pase al modelo de respaldo por una caída. Sandbox permite reglas de salida y reenvío a un servicio propio. No verificado: que esas reglas estén incluidas en Pro; lo confirma la prueba corta.
- **Estado:** adoptada · 2026-12-15

### ADR-003 · La fila vive en Postgres
- **Decisión:** una fila de trabajos en la misma base, tomada con bloqueo por fila. Una función abre la máquina al aceptar, y una revisión cada minuto recoge lo que quedó suelto.
- **Descartadas:** Vercel Queues y Daemons, en beta; Daemons además no se apaga solo cuando no hay trabajo. Inngest, por sumar una cuenta sin necesidad.
- **Consecuencias:** nada de lo que se cobra depende de una beta. Hay que escribir y probar reintentos y turnos.
- **Estado:** adoptada · 2026-12-15

### ADR-004 · Los clientes van en un proyecto de Supabase aparte del equipo
- **Contexto:** el motor del equipo abre páginas ajenas y usa una llave con acceso total a su base.
- **Decisión:** proyecto «clientes» separado, creado justo antes de las pruebas en la nube. El de Effi no se toca.
- **Consecuencias:** desde 10 USD más al mes y dos bases que respaldar. Una falla en la app del equipo no alcanza a los clientes.
- **Estado:** adoptada · 2026-12-15 · crear el proyecto y pagarlo requiere el «sí» del usuario

### ADR-005 · Wompi, con cobro en pesos
- **Contexto:** el usuario factura en Colombia (respuesta del 2026-12-15). El plan es mensual con saldo y recargas (D-014). Stripe no abre cuentas en Colombia. Paddle prohíbe el saldo almacenado («store credit») y restringe caras humanas realistas, lo que choca con UGC. Lemon Squeezy no acepta altas y cierra el 31-03-2027.
- **Decisión:** Wompi, detrás de un adaptador con cobrar plan, cobrar recarga, recibir aviso, consultar y anular. Precios y cobros en pesos colombianos, la única moneda de Wompi.
- **Guardar la tarjeta:** el formulario de Wompi en modo `tokenize` recibe los datos y entrega a Kads solo un código. El servidor crea con él la fuente de pago, junto con las dos aceptaciones que exige Wompi (términos y datos personales), y hace el primer cobro.
- **Plan mensual:** tarjeta guardada en Wompi; Kads dispara el cobro cada mes. Nequi no entra en el cobro automático porque la persona debe aprobar cada pago en su celular.
- **Recargas:** página de pago de Wompi, con los medios que tenga activos la cuenta.
- **Descartada:** Mercado Pago, que sí repite los cobros solo, pero su comisión no se pudo verificar. Queda como reemplazo si Wompi no aprueba la cuenta.
- **Consecuencias que cambian el diseño:**
  - La firma de Wompi cubre solo algunos campos. Tras comprobarla, Kads consulta el pago en Wompi y usa esa respuesta, no el aviso.
  - El aviso no trae identificador propio. Kads usa pago y estado para no procesarlo dos veces.
  - Wompi reintenta solo 3 veces en 24 horas. Kads revisa además los pagos pendientes por su cuenta.
  - No se encontró aviso de contracargo. El dueño de Kads lo marca en Operación.
  - Solo se encontró anulación de pagos con tarjeta. Las demás devoluciones se hacen por transferencia y se registran en Operación.
- **Cambio del dólar:** los proveedores cobran en dólares y los clientes pagan en pesos. Cada tarifa guarda la tasa usada; si la tasa se mueve más de 5 %, Operación avisa para revisar precios. Lo ya comprado no cambia.
- **Comisión:** 2,65 % + 700 COP + IVA. Con IVA del 19 %, una recarga de 20.000 paga cerca de 7,3 % y una de 40.000, 5,2 %. Se propone 40.000 como recarga mínima.
- **Alcance de la apertura:** se vende primero a quien pueda pagar en pesos. El resto de Latinoamérica espera la respuesta de Wompi.
- **Por confirmar antes de abrir:** que Wompi apruebe la cuenta para este negocio; si acepta tarjetas emitidas en otros países; si factura una persona o una empresa; IVA y factura electrónica, con el contador.
- **Estado:** adoptada en el diseño · 2026-12-15

### ADR-008 · El motor se conecta a la puerta con un cambio pequeño
- **Contexto:** la crítica del 2026-12-15 comprobó en el código que no basta cambiar la dirección. El motor manda cada foto dentro de un JSON a otro servidor (una de 20 MB pesa unos 27, y las funciones aceptan 4,5); no manda una clave de pedido; y habla solo el idioma de kie, aunque el proveedor elegido es APIMart.
- **Decisión:** un «modo puerta» en `produccion/kie-client.js`, que se enciende solo en la máquina temporal. Apagado, el motor hace exactamente lo de hoy.
  1. Las fotos se suben con enlace temporal al almacén y al proveedor le llega un enlace que vence en 2 horas.
  2. Cada pedido lleva en `Idempotency-Key` la huella que el motor ya calcula por contenido. No depende del nombre ni del enlace del archivo, así que una máquina nueva encuentra el pedido anterior.
  3. La puerta habla con el motor en el formato de kie y traduce a APIMart o al segundo proveedor. La traducción vive en la puerta, no en el motor.
- **Rutas permitidas:** crear y consultar imagen y video, voz de ElevenLabs, transcripción de ElevenLabs y textos. Suno queda fuera.
- **Sin claves:** la máquina recibe un `.env` sin claves reales; donde el motor espera una, va el pase del trabajo.
- **Voz:** una por estilo e idioma, elegida por el dueño de Kads y guardada en `estilos`. El cliente no elige voz en la primera versión.
- **Música:** de una lista corta aprobada por el dueño de Kads, con derechos para uso de clientes. No se genera música por pedido.
- **Textos:** las skills corren en la máquina con el SDK de agentes de Claude, modelo `claude-sonnet-5.5`, apuntado a la puerta y de ahí a AI Gateway. No usa `app/server/lib/claude.js`, que depende de la sesión del usuario.
- **Prueba:** las del motor pasan igual con el modo apagado. Encendido: foto de 20 MB, puerta caída y clip en camino al morir la máquina. Antes del paso 5, un pedido real y barato de cada tipo por APIMart, con costo mostrado y el «sí» del usuario.
- **Estado:** adoptada en el diseño · 2026-12-15

### ADR-009 · Precio cerrado y presupuesto interno
- **Contexto:** en los estilos con narrador la duración real se conoce después de generar la voz. Y si un video falla casi al final, devolver todo y empezar de cero permite gastar sin cobrar.
- **Decisión:**
  1. El precio sale del guion: estilo, número de tomas y letras. Es final: el cliente nunca paga más que lo aceptado.
  2. Si la voz sale más de 15 % larga que lo estimado, el trabajo para antes de pedir clips y devuelve todo.
  3. El presupuesto interno de cada trabajo es el 70 % de lo reservado, convertido a USD. Incluye proveedor, textos y máquina. La puerta lo hace cumplir.
  4. Si falla por Kads o el proveedor, se devuelve todo. «Intentar de nuevo» cobra el precio completo, pero reutiliza lo ya hecho.
  5. Si el proveedor rechaza el contenido de una toma, el trabajo no falla: queda en revisión con las demás guardadas. La persona cambia esa toma, hasta 2 veces sin costo, o cancela y paga lo ya hecho.
- **Estado:** adoptada en el diseño · 2026-12-15

### ADR-006 · APIMart se mantiene, con salida preparada
- **Contexto:** el usuario eligió APIMart (D-005). El método lo desaconseja por ser intermediario. Sus términos dejan los resultados en manos de quien los pide y prohíben revender o rebautizar su API. Kads entrega anuncios, no acceso a la API.
- **Decisión:** se conserva D-005, con tres condiciones antes de vender: permiso por escrito para este uso, medir fallas reales y tener un segundo proveedor probado.
- **Consecuencias:** fal.ai es el segundo candidato: avisos firmados y permiso expreso para integrarlo en un producto propio; cuesta más (Nano Banana 2 a 0,08 USD frente a 0,012–0,018). Kads descarga cada resultado enseguida, porque no hay plazo claro de conservación.
- **Estado:** adoptada · 2026-12-15

### ADR-007 · Textos por API, nunca con sesiones personales
- **Decisión:** los guiones de clientes usan AI Gateway con una llave y un presupuesto propios. El límite del Gateway es blando (deja terminar el pedido que lo cruza), así que el freno real es la reserva de Kads.
- **Consecuencias:** hay un costo nuevo por guion que hoy no se ve. No verificado: cuántos tokens usa un guion; se mide con 10 guiones reales antes de fijar precios.
- **Estado:** adoptada · 2026-12-15

## Compatibilidad

| Combinación | Cómo se resuelve |
|---|---|
| Video en funciones cortas | Las funciones de Vercel llegan a 4 GB y 800 s; el video corre en la máquina temporal |
| Memoria compartida con varias copias de la API | Límites, turnos y reservas viven en la base |
| Muchas conexiones a Postgres | API de datos o conexión compartida, nunca directa desde funciones |
| Node de las piezas nuevas | `@vercel/sandbox` pide Node 22.19 o más; se usa Node 24 en `clientes/`. La app actual conserva su mínimo |
| Vite 7 de la app y Vite 8 de lo nuevo | Paquetes separados. `@vitejs/plugin-react` 6 exige Vite 8 y no se mezcla con la app actual |
| TypeScript | La última estable es 7.0.2, pero `typescript-eslint` 8.76.0 pide menos de 6.1: se usa 6.0.3 |
| Remotion | Todos sus paquetes en la misma versión exacta |
| Subidas grandes por función | El límite es 4,5 MB; las fotos y los videos van directo al almacén |

## Entorno de pruebas
Esta Mac no tiene Docker, que la base local de Supabase necesita. Las pruebas de la base correrán en GitHub Actions, que sí lo trae.
Para probar varias tareas a la vez en la Mac, el usuario tendría que instalar Docker; mientras tanto, las tareas de base van una por una.
La app actual sigue en http://127.0.0.1:4455. Todo lo que cobra tiene un simulador y las pruebas nunca llaman al proveedor real.

### Entornos

| Entorno | Web y API | Base | Proveedores, pagos y correo |
|---|---|---|---|
| Local y pruebas automáticas | En la Mac o GitHub Actions | Desechable | Simulados |
| Vista previa | Vercel, con acceso protegido | Proyecto de pruebas, creado con el «sí» del usuario | Wompi y Resend de prueba; generación simulada |
| Producción | Dominio definitivo | Proyecto «clientes» | Reales, con interruptor y topes |

- **Publicar:** pruebas en verde → vista previa → recorrido del flujo principal → cambios de base → producción con el «sí». Los cambios de base primero agregan y solo quitan en una versión posterior, para que la versión anterior siga funcionando.
- **Volver atrás:** Vercel regresa a la versión anterior en menos de 10 minutos. La base no se devuelve: se corrige con otro cambio.
- **Máquinas en marcha:** cada trabajo guarda la versión con que empezó; la API acepta la actual y la anterior. Un cambio incompatible espera a que terminen.

## Orden de construcción

| Paso | Qué entra | Sale cuando |
|---|---|---|
| 1. Seguridad pendiente | SEG-003, 005, 010, 011, 012 y 020, en ese orden (PRE-001 a PRE-006) | Sus pruebas pasan y la app de la Mac abre igual |
| 2. Bases | Primero BASE-001. Luego BASE-002 a BASE-008. Aquí van **SEG-009** y **SEG-013** (junto con Remotion fijo) y **SEG-007** (firma, al tocar la publicación) | Revisión automática en verde y una actualización firmada instalada en una copia de prueba |
| 3. Experiencia | UI-001 a UI-007 | Recorrido con teclado y lector automático sin hallazgos |
| 4. Espacios por negocio | Prueba corta de ADR-001, modo puerta del motor (ADR-008), cuentas, archivos, y la puerta de proveedores simulada. **SEG-008** se cierra aquí, antes de cualquier cliente | Dos negocios de prueba sin cruces |
| 5. Primer anuncio completo | Traducción a APIMart con un pedido real de cada tipo; saldo de prueba, imagen y luego video en sus 3 estilos, con costos medidos | Una persona del equipo hace el flujo de los 8 pasos sin pagar |
| 6. Cobro | Pasarela, recargas, panel, respaldos, términos y política de datos | Cuadre diario en cero y restauración probada |
| 7. Apertura, con la lista de lanzamiento | Pocos clientes conocidos y después registro abierto | El usuario da el «sí» |

**Lista de lanzamiento:** dominio · correo verificado (SPF y DKIM) · correo de soporte · cuenta y llaves reales de Wompi · precios con costos medidos · permiso de APIMart y respuesta de ElevenLabs por escrito · personas para Remotion · términos y política revisados por un profesional · contador · voces y música aprobadas · restauración probada · topes puestos · «sí» del usuario.

Cada paso se fusiona a `main` solo con el «sí» del usuario, porque eso publica a las copias instaladas.

## Costos
USD al mes. 1× = 100 clientes, cada uno con 8 videos de 40 segundos y 40 imágenes. 10× = 1.000 clientes.

| Servicio | Plan | 1× | 10× | Salta en |
|---|---|---|---|---|
| Vercel | Pro, 20 con 20 de crédito | 20 | 20 | Un puesto más de equipo: 20 |
| Máquinas temporales | Por uso | 133 tras el crédito | 1.510 | Crece con cada video |
| Supabase | Pro 25 + proyecto de clientes desde 10 | 35–45 | 150–400 | 100 GB guardados; 250 GB de salida, luego 0,09 por GB |
| Segundo almacén (R2) | Por uso | 1–5 | 10–50 | 0,0185 por GB-mes para cuentas nuevas desde 2027 |
| Resend | Gratis → Pro 20 | 0–20 | 20–35 | 100 correos en un día |
| Sentry | Gratis → Team 29 | 0–29 | 29 | 5.000 errores o más de una persona |
| Imagen y video, APIMart | Por uso, con 25 % de repeticiones | 770–1.515 | 7.700–15.150 | Tarifas mínimas de su página; el precio de cuenta nueva no está verificado |
| Voz, ElevenLabs | 0,08 por 1.000 letras | 38 | 384 | **299** si exige plan Scale (ver Riesgos) |
| Textos, Claude Sonnet 5.5 | 2 por millón de entrada, 10 de salida | 440 (ejemplo) | 4.400 (ejemplo) | Por medir: supone 200 mil tokens de entrada y 15 mil de salida por guion |
| Remotion | Gratis hasta 3 personas | 0 o 100 | 0 o 100 | Con 4 personas: 0,01 por exportación, mínimo 100 |
| Wompi | Comisión por pago | según precio | según precio | 2,65 % + 700 COP + IVA |
| **Total sin Wompi** | | **1.435–2.645** | **14.225–22.380** | |

- **El total** suma cada columna; el valor alto incluye ElevenLabs Scale (299) y Remotion de pago (100).
- **Antes de vender:** Vercel 20 y Supabase 25, lo ya previsto. El proyecto de clientes suma desde 10. Sin trabajos, las máquinas cuestan 0.
- **Cuenta de imagen y video por cliente:** 40 imágenes a 0,0085–0,022; 8 videos de 40 segundos a 0,016–0,0296 por segundo (Omni Flash), cada uno con 10 imágenes; más 25 %. Con Kling, a 0,0368–0,1144 por segundo, el video cuesta de 2 a 4 veces más.
- **Por cliente:** entre 14 y 26 USD al mes con ese uso, más comisión e impuestos. El precio del plan se fija con costos medidos, no con esta tabla.
- **Recuperar la base minuto a minuto** cuesta desde 100 más al mes. Se comienza con el respaldo diario incluido más una copia del libro de saldo cada hora; se activa con 20 clientes de pago.

Fuentes, todas del 2026-12-15: [Sandbox](https://vercel.com/docs/sandbox/pricing) · [reglas de salida](https://vercel.com/docs/sandbox/concepts/firewall) · [Daemons](https://vercel.com/docs/daemons/limits) · [Functions](https://vercel.com/docs/functions/limitations) · [Queues](https://vercel.com/docs/queues) · [Vercel Pro](https://vercel.com/docs/plans/pro-plan) · [AI Gateway](https://vercel.com/docs/ai-gateway/pricing) · [presupuestos](https://vercel.com/docs/ai-gateway/observability-and-spend/budgets) · [Sonnet 5.5](https://vercel.com/ai-gateway/models/claude-sonnet-5.5) · [Supabase](https://supabase.com/pricing) · [respaldos](https://supabase.com/docs/guides/platform/backups) · [R2](https://developers.cloudflare.com/r2/pricing/) · [Resend](https://resend.com/pricing) · [Sentry](https://sentry.io/pricing/) · [APIMart precios](https://apimart.ai/pricing) y [términos](https://apimart.ai/terms) · [fal](https://fal.ai/pricing) y [términos](https://fal.ai/terms) · [ElevenLabs API](https://elevenlabs.io/pricing/api), [OEM](https://elevenlabs.io/oem-terms) y [términos](https://elevenlabs.io/terms-of-use) · [Remotion](https://www.remotion.dev/docs/license/faq) · [Paddle](https://www.paddle.com/help/start/intro-to-paddle/what-am-i-not-allowed-to-sell-on-paddle) · [Lemon Squeezy](https://www.lemonsqueezy.com/pricing) · [Stripe](https://stripe.com/global) · [Wompi tarifas](https://wompi.com/es/co/planes-tarifas/) [tarjeta guardada](https://docs.wompi.co/docs/colombia/fuentes-de-pago/), [aceptaciones](https://docs.wompi.co/docs/colombia/tokens-de-aceptacion/), [avisos](https://docs.wompi.co/docs/colombia/eventos/), [pagos](https://docs.wompi.co/docs/colombia/transacciones/) y [página de pago](https://docs.wompi.co/docs/colombia/widget-checkout-web/).

## Riesgos
La fase 4 los revisa con un crítico que no participó aquí.

| Riesgo | Prob. | Impacto | Mitigación | Tarea |
|---|---|---|---|---|
| ElevenLabs exige plan Scale. Su contrato prohíbe en planes menores poner el servicio a disposición de terceros; no dice si un video terminado cuenta | media | 299 al mes | Preguntar por escrito antes de vender; la voz va detrás de la puerta y se puede cambiar | paso 5 |
| Remotion: la licencia gratis cubre hasta 3 personas, incluidas las externas que operan el mismo proyecto | media | 100 al mes | Contar personas antes de vender | paso 6 |
| APIMart cambia términos, precios o calidad | media | Se detiene la venta | Segundo proveedor probado; permiso por escrito | paso 5 |
| El costo real supera lo cobrado | media | Pérdida por cada venta | VID-007, OBS-002 y topes de GEN-012 | pasos 5 y 6 |
| Wompi no aprueba la cuenta o no acepta tarjetas de otros países | media | Solo se vende a quien pueda pagar en pesos | Preguntar a Wompi antes del paso 6; el adaptador permite sumar otra pasarela | paso 6 |
| El dólar sube y el precio está en pesos | media | Menos margen | Tasa guardada en cada tarifa y aviso al 5 % | paso 6 |
| Abuso con cuentas nuevas | alta | Gasto | Sin saldo gratis automático; tope por negocio y total | paso 6 |
| La app actual y la de clientes producen distinto | media | Doble trabajo | VID-002: un solo motor, con prueba en las dos | paso 4 |
| Muchas máquinas pedidas a la vez | baja | Espera | Turnos por negocio; Vercel comienza en 150 vCPU por minuto | paso 4 |
| Los respaldos de Supabase no incluyen archivos | alta | Pérdida de piezas pagadas | FILE-006 | paso 6 |

## Non-Goals
En la primera versión, además: elegir voz, generar música por pedido y fijar archivos intermedios.
Los 8 de `proyecto.json` › `alcance.noGoals`, con su condición de regreso. Además, en esta fase: no se reescribe la app actual, no se migran los anuncios del equipo a la app de clientes y no se usan motores siempre encendidos para clientes.

## Asumí esto
Se corrige cualquiera en una línea; cada una está en `decisiones.log`.

| Tema | Decisión | Qué cambiaría |
|---|---|---|
| Equipo | Cada persona recibe un negocio y puede invitar a otras | Nada: sirve también para quien trabaja solo |
| Saldo | 1 crédito equivale a unos 0,01 USD de venta, publicado en pesos; el del plan vence con el mes y las recargas no vencen mientras la cuenta esté activa | Reglas de saldo y términos |
| Prueba gratis | No hay en la apertura; se puede dar saldo a mano | Riesgo de abuso |
| Fallas | Si falla Kads o el proveedor, se devuelve todo y el nuevo intento reutiliza lo hecho (ADR-009) | Margen |
| Permisos | Dos roles: dueño (paga, invita, cierra) y miembro (crea y gasta saldo) | Se puede sumar otro rol después |
| Guion | Se cotiza y cobra aparte, porque la IA cobra; editarlo a mano es gratis | Precio del video |
| Revisión | 7 días para aprobar imágenes; después se cancela y se devuelve lo no usado | VID-003 |
| Pedido incierto | A las 24 horas Kads devuelve y asume el costo | Margen |
| Recargas | Paquetes de monto fijo | Pantalla de recarga |
| Soporte | Un correo, que escribe el usuario antes de abrir | Textos de ayuda |
| Borrados | Papelera de 30 días; cuenta cerrada se borra a los 30 días | Costo de almacén |
| Correo | Solo avisos: invitación, video listo, revisión pendiente, pago, cobro fallido, cancelación y saldo bajo | Requisito de consentimiento para promociones |
| Idioma | Español | Non-Goal |
