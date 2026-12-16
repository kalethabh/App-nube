# Plano · Kads Studio

> Generado por Masterplan el 2026-12-16. Este archivo basta para construir el proyecto: no hace falta el plugin ni la conversación en que se diseñó. Lo puede seguir cualquier IA que lea archivos y corra comandos (Claude Code, Codex, Antigravity, Gemini CLI, Grok, Hermes, Cursor). Empieza por la sección 1.

## 1. Cómo construir con este plano

Construye en una sesión nueva, en la carpeta del proyecto. Quien diseñó no construye: así se sabe que el plano se sostiene solo.

1. Lee este archivo completo, de la sección 1 a la última.
2. Copia la configuración del proyecto sin pisar nada: `node masterplan/plano/copiar.mjs`.
3. Corre la preparación de la sección "Preparar todo" en orden.
4. Construye las 55 tareas del "Orden de construcción", una a la vez.

Los comandos de Verificar y Checkpoint corren en bash, zsh, Git Bash o PowerShell. Para probar que un comando falla con un código exacto se usa `node masterplan/bin/masterplan.mjs salida <código> -- <comando>`, que queda instalado al copiar la configuración.

Reglas del constructor literal (le ganan a cualquier otra instrucción):
1. No rodees un defecto del plano. Si un comando del plano está mal escrito, no lo arregles en silencio: detente y repórtalo.
2. No supongas nada que el plano no diga. Si falta un nombre, un valor, un formato o una decisión, detente y pregunta. No elijas "lo razonable".
3. Un comando de verificación que no sale 0 es una tarea reprobada. No la declares terminada, no la intentes de otra forma y no cambies el comando: repórtalo.
4. No adelantes trabajo de tareas posteriores. Una tarea a la vez, en el orden del plano.
5. Al cerrar cada tarea haz su checkpoint tal cual está escrito (commit y tag) antes de tocar la siguiente.

Al terminar cada tarea reporta en dos líneas: Desviaciones (cuántas veces te saliste del plano y cuáles) y Adivinanzas (cuántas veces rellenaste algo que el plano no decía y qué). Si existe masterplan/bin/masterplan.mjs, anota cada una con `node masterplan/bin/masterplan.mjs registro <id> desviacion|adivinanza "qué pasó"`.

## 2. Qué se construye y qué no

**Objetivo.** Dejar Kads Studio funcionando 100 % en la nube (Vercel + Supabase) para el usuario y su equipo, con la seguridad pendiente cerrada, y después mejorar sus bases técnicas y su experiencia.

**Tipo de proyecto.** herramienta-interna

**Flujo principal.**
1. Entra a Kads en la nube con Google
2. Encuentra allí los productos y anuncios que tenía en la Mac
3. Hace un anuncio de imagen: ve el costo, acepta y lo descarga
4. Hace una landing para un producto y la descarga
5. Hace un video: revisa el guion y el costo, y sigue el avance
6. Descarga el MP4 terminado
7. Abre una sección a alguien de su equipo
8. Actualiza Kads y todo sigue en su lugar

**Lo que esta versión NO hace** (no lo construyas aunque parezca fácil):
- Cobros, planes, tarjetas y suscripciones: fase futura, cuando el usuario lo pida
- Abrir Kads a clientes y separar datos por negocio: junto con los cobros
- Reescribir la app o pasarla a otra base de datos: si una sola máquina no alcanza
- Que el equipo use la IA de textos en la nube: cuando haya una clave de pago por uso (backlog)
- Cambiar a APIMart o AI Gateway: fase futura, porque cobran aparte
- Motor siempre encendido: fase futura, porque supera el uso incluido
- Sincronizar la Mac y la nube al mismo tiempo: no está previsto
- Varios motores a la vez: si hay espera por videos casi todos los días
- App móvil nativa: no está prevista; la web debe servir en celular
- Quitar la app de la Mac o las copias instaladas: no está previsto

**Cómo se mide el éxito.** Las 5 etapas pasan su prueba real y durante 30 días los anuncios se hacen solo en la nube, sin perder uno ni pagar dos veces

## 3. Herramientas y versiones

Usa exactamente estas versiones. No instales nada que no esté aquí: si falta, detente y repórtalo.

| Paquete | Versión | Verificada | Fuente |
|---|---|---|---|
| `express` | 5.3.0 | 2026-12-15 | https://registry.npmjs.org/express |
| `react` | 19.3.1 | 2026-12-15 | https://registry.npmjs.org/react |
| `vite` | 8.4.4 | 2026-12-15 | https://registry.npmjs.org/vite |
| `@vitejs/plugin-react` | 6.3.1 | 2026-12-15 | https://registry.npmjs.org/@vitejs/plugin-react |
| `remotion` | 4.0.550 | 2026-12-15 | https://registry.npmjs.org/remotion |
| `@remotion/cli` | 4.0.550 | 2026-12-15 | https://registry.npmjs.org/@remotion/cli |
| `@remotion/player` | 4.0.550 | 2026-12-15 | https://registry.npmjs.org/@remotion/player |
| `node-html-parser` | 9.0.22 | 2026-12-15 | https://registry.npmjs.org/node-html-parser |
| `supabase` | 3.6.0 | 2026-12-15 | https://registry.npmjs.org/supabase |
| `eslint` | 10.17.0 | 2026-12-15 | https://registry.npmjs.org/eslint |
| `@playwright/test` | 1.66.0 | 2026-12-15 | https://registry.npmjs.org/@playwright/test |
| `@axe-core/playwright` | 4.14.1 | 2026-12-15 | https://registry.npmjs.org/@axe-core/playwright |

## 4. Arquitectura

Fases 3 y 4 · 2026-12-15 · Alcance según D-035: solo la herramienta, para el usuario y su equipo. Sin cobros ni clientes.

#### Idea
No se construye otra app. La misma Kads corre en Vercel y guarda en Supabase. Esa pieza ya existe, pero solo se probó en
simulación. El plano cierra la seguridad pendiente, corrige lo que fallaría con uso real, enciende por etapas y después mejora.

#### Cómo encaja

```mermaid
flowchart LR
  P[Persona en el navegador] --> V[Puerta en Vercel]
  V -- pedido cifrado --> S[(Supabase: cuentas, fila y respaldo)]
  S --> M[Motor: la misma Kads en una máquina de 8 GB]
  M --> S
  M --> G[kie.ai, ElevenLabs, Claude o Codex]
  S -. copia semanal .-> D[Disco del usuario]
```

| Pieza | Qué hace | Estado |
|---|---|---|
| Puerta (`api/puerta.mjs`, `deploy/nube/puerta.mjs`) | Revisa sesión y permisos, entrega la interfaz y pasa los pedidos | Construida; cambia por PRE-003, PRE-004, NUBE-007 |
| Fila (`deploy/supabase-motor.sql`) | Guarda pedidos cifrados y deja un solo motor con el turno | Construida; una columna nueva |
| Motor (`deploy/nube/motor.mjs`) | Corre la app entera, respalda cada 5 segundos | Construido; cambia por NUBE-003 a 008 |
| Respaldo (`deploy/nube/estado.mjs`) | Sube los datos cifrados y los trae al encender | Construido; cambia por NUBE-004, 005 y 010 |
| App (`app/`, `produccion/`, `remotion/`) | Todo lo demás | Cambia solo donde lo pide un requisito |

#### Decisiones

##### ADR-001 · Se usa la nube ya construida
- **Opciones:** (a) encender lo construido; (b) una app nueva con base de datos completa; (c) un servidor alquilado.
- **Decisión:** (a). Conserva todas las secciones y no reescribe nada. (b) tenía sentido para separar clientes, que ya no están en este plano. (c) cuesta aparte. Si la nube falla, la salida de emergencia es la Mac, que sigue funcionando.
- **Costo aceptado:** hay una sola máquina. Si se reinicia, Kads se detiene unos minutos. Vercel ofrece estas máquinas en beta pública.
- **Se revisa si:** más de una persona espera por videos casi todos los días, o Kads se abre a clientes.

##### ADR-002 · Corregir antes de encender
Lectura del código el 2026-12-15. Los dos primeros impedirían usarla o gastarían de más:
1. `cargarEnv()` (`produccion/config.js:20`) se detiene si no hay archivo `.env`, y en la nube nunca lo hay. Comprobado ejecutándolo. → NUBE-001
2. Al encender, `restaurar()` (`deploy/nube/estado.mjs`) baja cada bloque para comprobarlo y otra vez para escribirlo. → NUBE-004
3. El respaldo se publica cuando termina de subir todo; un video grande demora el número de un pedido ya pagado. → NUBE-005
4. `entornoHijo()` (`app/server/lib/claude.js:60`) quita algunas claves por nombre y deja pasar las demás. → NUBE-003
5. La puerta no pasa la dirección real de quien entra; el límite de intentos sería común a todos. → PRE-003

##### ADR-003 · El motor se enciende a mano y solo con lo incluido
- **Límite del usuario (D-045, D-071):** solo Vercel Pro con su uso incluido y Supabase en una organización gratis aparte. Nada que cobre aparte.
- **Consecuencia:** la memoria cuesta 0,17 USD por hora, así que los 20 USD incluidos alcanzan para unas **90 a 100 horas al mes, cerca de 3 al día**. Kads no puede quedar encendida todo el día. Se enciende para trabajar y se apaga al terminar.
- **Cómo se cumple:** un tope en el proyecto de Vercel con pausa automática: 18 USD menos lo que gasten al mes los otros proyectos de la misma cuenta, porque los 20 son de todos. No se pone pausa a toda la cuenta, para no apagar los otros proyectos. [Cuenta desde el primer dólar](https://vercel.com/docs/spend-management) y, al pausar, [también se detiene el motor](https://vercel.com/docs/daemons/managing-daemons). No es instantáneo; por eso 18 y no 20. Cada dólar que gasten otros proyectos quita unas 6 horas de motor. Al empezar el mes siguiente se reanuda a mano.
- **Mientras tanto:** la nube empieza solo con los productos (D-074) y avisa al pasar de 700 MB (NUBE-015), porque Supabase gratis guarda 1 GB y cada encendido vuelve a bajar los datos activos de los 5 GB del mes. Si la Mac tiene más, los anuncios viejos se quedan en la copia del disco.
- **Construcción:** máquina Basic fija (0,007 USD por minuto), no la automática, que puede elegir una más cara. Se guardan las 2 últimas imágenes del motor, porque el espacio también descuenta del uso incluido (0,10 USD por GB al mes).

##### ADR-004 · Proveedores e IA de textos, como hoy
kie.ai y ElevenLabs siguen al encender. Claude o Codex usan la sesión que el usuario conecta, como ya decidió. El cambio a APIMart (D-005) y AI Gateway (D-007) quedan como fase futura, porque son proveedores que cobran aparte (D-045).
**Límite comprobado:** los [términos de Anthropic](https://www.anthropic.com/legal/consumer-terms) no permiten poner la cuenta a disposición de otras personas, y los de ChatGPT tampoco (2026-12-13, en `contexto/plataforma.md`). Por eso, en la nube, las secciones con IA de textos son solo del dueño (NUBE-014): `imagenes`, `chat-imagenes`, `videos`, `embudo`, `landings`, `sep`, `investigacion`, `oficina` e `inspiracion`. El equipo usa las demás: productos, anuncios, editor, biblioteca, carpetas, progreso. Abrirlas al equipo necesita una clave de pago por uso: fase futura.

##### ADR-005 · La copia de seguridad sale de Supabase
El respaldo vive en un solo lugar, y las copias diarias de Supabase [no incluyen los archivos](https://supabase.com/docs/guides/platform/backups). Por eso NUBE-010 baja una copia a un disco. Abrirla exige `KADS_CIFRADO`: si se pierde esa llave, no hay recuperación.

##### ADR-006 · Una sola casa para los datos
Después de importar, se trabaja en la nube y la Mac queda como archivo. No hay sincronización entre las dos. Las copias instaladas de otras personas no cambian.

#### Entornos

| Entorno | Dónde | Datos y proveedores |
|---|---|---|
| Local | Mac, `127.0.0.1:4455`, modo prueba | Simulados |
| Pruebas | GitHub Actions con Docker | Desechables y simulados |
| Producción | Vercel y el proyecto «Kads» de Supabase | Reales |

Vercel no ofrece motor en las vistas previas, así que no hay un cuarto entorno: lo reemplaza Docker en GitHub Actions y la etapa 1 con datos de ejemplo.
**Publicar:** pruebas en verde → fusión con el «sí» (también llega a las copias instaladas) → SQL nuevo, si lo hay → «Actualizar». Los cambios de base primero agregan y solo quitan en una versión posterior.
**Volver atrás:** Vercel regresa a la versión anterior; los datos siguen. Se ensaya en la etapa 1, con meta de 30 minutos. Si los datos se dañan, hay versiones de los últimos 7 días.

#### Tiempos máximos

| Servicio | Límite | Al vencer |
|---|---|---|
| Cuentas de Supabase | 10 s | Error claro, sin dar acceso |
| Pedido de la puerta | 770 s | «Revisa su estado antes de repetirlo» |
| Imagen y video de kie.ai | 30 y 45 min | Se retoma por su número, no se paga otro |
| Cierre ordenado del motor | 59 min | Se corta y retoma al volver |

#### Costo mensual
Costo adicional: **0 USD**. Las generaciones salen del saldo que ya tienes en kie.ai y ElevenLabs, siempre con el costo a la vista y tu «sí».

| Concepto | 1× (uso previsto) | 10× más videos |
|---|---|---|
| Vercel Pro, con 20 USD de uso | 20 | 20, se pausa al llegar al tope |
| Supabase, organización gratis aparte | 0 | no alcanza; se decide antes de la etapa 4 |
| Complementos y otros servicios | 0 | 0 |
| **Total USD** | **20** | **por decidir** |
| Horas de motor al mes | unas 90 a 100 | las mismas: no alcanzan |

Reparto previsto de los 20 USD: motor 15 a 17, construcción e imágenes 1 a 2, web 1. Es cálculo, no medición; la etapa 1 lo mide.
**Límites de Supabase gratis (D-072):** 1 GB de archivos, 5 GB de descarga al mes, 500 MB de base, 50 MB por archivo, pausa tras una semana sin uso y sin copias automáticas. Al pasarlos no cobra: limita. El plan se vuelve a decidir antes de abrir el video (etapa 4).
Fuentes, 2026-12-15: [precios de Vercel](https://vercel.com/pricing), [tope por proyecto](https://vercel.com/docs/spend-management), [construcción](https://vercel.com/docs/builds/managing-builds), [imágenes](https://vercel.com/docs/container-registry/limits-and-pricing), [límites del motor](https://vercel.com/docs/daemons/limits).

#### Riesgos

| Riesgo | Qué lo reduce | Paso |
|---|---|---|
| Pagar dos veces tras un corte | NUBE-005: la marca se guarda antes de pedir; si hay duda, «Por revisar» | 2 |
| Perder todos los datos, o notar un daño después de 7 días | NUBE-010 con aviso semanal, papelera de la app, llave en el gestor de contraseñas, restauración ensayada | 2 |
| La cuenta sube sola | NUBE-016: los dos topes se ponen antes de encender | 2 |
| Las horas incluidas se acaban a mitad de mes | NUBE-013, avisos de Vercel, y la Mac mientras tanto; lo respaldado se conserva | 2 |
| Kads sumaría un segundo proyecto pagado en Supabase | Revisar la organización antes de crearlo | 2 |
| El video no cabe en 8 GB | Pico medido de 5,0 GB, NUBE-006, prueba real en la etapa 4 | 2 |
| Encender tarda demasiado | NUBE-004, NUBE-015 y tiempo medido en las etapas 1 y 4 | 2 |
| Un video largo demora la actualización | NUBE-009: el motor viejo lo espera hasta 59 minutos; si no termina, queda «Por revisar» | 2 |
| Licencia de Remotion: es gratis [hasta 3 personas](https://www.remotion.dev/docs/license); con 4 cobra (2026-12-15) | Máximo 3 personas hacen videos | 2 |
| Cambia o falla el motor en beta de Vercel | Volver a la Mac con la copia de NUBE-010 | 2 |
| Una página ajena ataca la máquina que tiene claves | PRE-002, PRE-006, PRE-009; si no hay protección, Landings sigue cerrada en la nube | 1 y 2 |
| Un cambio dañado llega a las copias instaladas | BASE-001 y PRE-008; antes de eso, humo y `qa` en cada cambio | 3 |
| Horas gastadas con el motor olvidado antes de la etapa 4 | El tope lo apaga; el aviso llega con el video (NUBE-013) | 2 |
| Se trabaja a la vez en la Mac y en la nube | ADR-006; importar no pisa datos | 2 |

#### Orden de construcción

| Paso | Qué incluye | Termina cuando |
|---|---|---|
| 1. Seguridad pendiente | PRE-001 a PRE-006 | Sus pruebas pasan y `qa` dice «listo» |
| 2. Kads en la nube | NUBE-001 a 010 y 013 a 015 en código; el usuario crea las cuentas y pega las claves; NUBE-016 antes de encender; NUBE-011, NUBE-012 por etapas; PRE-009 antes de la etapa 3 | Las 5 etapas tienen su prueba real anotada |
| 3. Ola 2, bases | BASE-001 a 008, PRE-007, PRE-008 | Un cambio con falla a propósito no se puede publicar |
| 4. Ola 3, experiencia | UI-001 a 007 | Teclado, contraste y errores pasan su prueba |

Cada paso se fusiona con el «sí» del usuario, porque fusionar publica a las copias instaladas.

**Etapas de la nube (D-054):** 1) encender y entrar · 2) anuncio de imagen · 3) landing · 4) video · 5) las demás secciones. Lo que no ha llegado a su etapa está oculto y cerrado en la nube (NUBE-012). Lo que solo sirve al video se construye después de la landing.

**Qué guarda Supabase:** cuentas y permisos en tablas, la fila de pedidos, y todo el contenido (productos, imágenes, landings) como respaldo cifrado. No hay una tabla por producto o por landing: la app sigue trabajando con sus archivos, como en la Mac.

**Imágenes de las landings:** salen de la cuenta de ChatGPT del dueño, que se conecta en la etapa 1. Gastan su plan, no kie.ai.

**Lista para encender (la hace el usuario):** gasto de los otros proyectos de Vercel revisado · tope con pausa en el proyecto de Kads (18 USD menos ese gasto) · máquina de construcción Basic · organización gratis de Supabase, aparte de Control EFFI · proyecto «Kads» · los cuatro SQL, incluido `supabase-motor-2.sql` · archivos de hasta 50 MB · variables en Vercel · `KADS_CIFRADO` en el gestor · Google · correo de administrador reservado · copia de la Mac en un disco.

#### Asumí esto
Corrígelo en una línea si no es así.
1. «100 % en la nube» es para ti y tu equipo; las cuentas separadas por negocio quedan para la fase futura, junto con los cobros.
2. Entran todas las secciones de hoy, abiertas una etapa a la vez. Las que usan IA de textos, solo para ti.
3. En la nube solo tú haces videos. Contando a quienes los hacen en la Mac, son máximo 3, para no pagar la licencia de Remotion.
4. kie.ai sigue, sin proveedores nuevos (D-045).
5. La Biblioteca deja de sincronizarse con tu otra app (IA-VID-AUTOMATIC) desde la nube, porque allí no viaja su repositorio.

#### Non-Goals
Están en `proyecto.json`.

**Fase futura:** cobros, planes y clientes, y todo lo de `backlog.md` que cueste más. Sin diseñar ni investigar ahora. Lo escrito antes del cambio de alcance está en el commit `13563f12`.

## 5. Datos

Fases 3 y 4 · 2026-12-15 · Solo lo que cambia. El esquema actual (`deploy/supabase-*.sql`) se conserva.

#### Dónde vive cada cosa

| Dato | Dónde | Dueño |
|---|---|---|
| Cuentas, rol y secciones | `kads_usuarios` | Sistema; cada persona es su `id` |
| Correo reservado del administrador | `kads_admin_reserva` | Sistema |
| Turno del motor | `kads_motor_lider` | Sistema |
| Pedidos y respuestas en tramos, cifrados | `kads_motor_pedidos`, `kads_motor_tramos` | Sistema |
| Cuál es el respaldo vigente | `kads_motor_estado` | Sistema |
| Permisos de subida de un solo uso | `kads_motor_subidas` | La persona que subió (`usuario`) |
| Productos, guiones, anuncios, biblioteca, ajustes | Archivos de la app, respaldados y cifrados en `kads-motor` | El equipo; es un solo espacio |
| Archivos en tránsito | `kads-transferencias` | Sistema |
| Claves de proveedores | Variables de Vercel | Dueño |

Es un solo negocio: no hay `org_id`. Los permisos separan secciones, no proyectos; quien entra a una sección ve todo lo de esa sección.

#### Cambios

```sql
-- Agregan; no cambian lo existente.
alter table public.kads_motor_lider
  add column if not exists fase text not null default 'apagado'
    check (fase in ('apagado','preparando','listo')),
  add column if not exists fase_desde timestamptz not null default now(),
  add column if not exists fallas integer not null default 0,
  add column if not exists ultima_falla timestamptz;
alter table public.kads_motor_estado
  add column if not exists copia_externa timestamptz,
  add column if not exists bytes_activos bigint;
```

| Función | Quién | Qué hace |
|---|---|---|
| `kads_motor_fase(dueno, cerca, fase)` | motor | Anota `preparando` o `listo` solo si tiene el turno |
| `kads_motor_soltar` (existe) | motor | Además deja `apagado`: salida en orden |
| `kads_motor_medir(dueno, cerca, bytes)` | motor | Anota cuánto pesan los datos activos, si tiene el turno |
| `kads_motor_copia_externa(fecha)` | comando de copia | Anota la fecha de la última copia comprobada |

**Qué se muestra:** turno vencido y `apagado` → apagado · `preparando` con turno vigente → preparándose · turno vencido y `preparando` o `listo` → falla · turno vigente y `apagado` → preparándose, porque acaba de tomar el turno. · turno vigente y `listo` → listo.
**Motor nuevo:** cuando el turno cambia de motor, un disparador devuelve la fase a `apagado`; así nunca se ve «listo» mientras el nuevo restaura. Si el anterior no salió en orden suma 1 a `fallas`; llegar a `listo` la pone en 0. Con 2 o más se muestra «falla», aunque otro motor lo esté intentando.

#### Marca de un pedido de pago
Vive junto al archivo de salida, en el `.kie-pendiente.json` que el motor ya usa, y en uno igual para voz. Hoy se escribe al recibir el número; ahora también antes:

| Contenido | Significa | Al volver de un corte |
|---|---|---|
| `{ huella, intento }` | Se iba a pedir | «Por revisar»; solo una persona decide repetir |
| `{ huella, taskId }` | Pedido aceptado | Se retoma por su número |
| No existe | No se pidió, o ya terminó | Se puede pedir |

En la nube, el respaldo sube primero los archivos de menos de 1 MB y publica; los grandes van en la versión siguiente. El supervisor anota la hora del último respaldo fuera de los datos respaldados, y el motor espera a que sea posterior a su marca antes de pedir. En la Mac basta escribirla en el disco. Los índices actuales alcanzan para un equipo: la limpieza revisa 100 filas por minuto.

**Fechas:** se guardan en UTC y se muestran en la hora del navegador.

#### Cambios de estado

| Dato | De → a | Cuándo |
|---|---|---|
| Pedido | pendiente → trabajando → listo | Camino normal |
| Pedido | pendiente o trabajando → incierto | Se cerró el motor o la página; nunca se repite solo |
| Cuenta | pendiente → socio, empleado o rechazado | Lo decide el dueño |
| Motor | apagado → preparando → listo → apagado | Encender y apagar en orden |

#### Qué pasa al borrar

| Se borra | Efecto |
|---|---|
| Una persona en Supabase Auth | Se borra su fila de `kads_usuarios`; sus anuncios quedan, porque son del equipo |
| Un pedido | Se borran sus tramos |
| Un producto o anuncio | Va a la papelera de la app, como hoy |

#### Retención

| Dato | Cuánto |
|---|---|
| Pedidos, tramos y archivos en tránsito | 24 horas después de vencer |
| Respaldos | El vigente, los 30 más recientes y el último de cada día durante 7 días |
| Copia en el disco | La decide el usuario; se aconseja guardar las 4 últimas |
| Cuentas rechazadas o retiradas | Hasta que el dueño las elimine |
| Registros de Vercel | Lo que dé el plan. Sin claves, correos ni textos de anuncios |

Datos personales: correo y nombre de quien entra, y las fotos que suba. Para borrar a alguien por completo se elimina en Supabase Auth y sale de los respaldos de la nube cuando vencen: 7 días, o más si casi no hubo cambios. Las copias en disco las borra el usuario.

#### Migraciones
Al encender se pegan los tres SQL y uno nuevo, `deploy/supabase-motor-2.sql`, con lo de arriba. BASE-006 los pasa a `supabase/migrations/` sin cambiar su efecto.

#### Recuperación
Si cae el motor, los pedidos pagados y los textos pierden como máximo 10 segundos; un archivo grande que no terminó de subir se vuelve a bajar del proveedor o a armar. Se pierden hasta 7 días si se pierde Supabase entero y se usa la copia del disco. Se ensaya en la etapa 1 y después cada 3 meses.

## 6. Seguridad

Fases 3 y 4 · 2026-12-15 · Las fallas concretas no se describen aquí porque este archivo va a GitHub; están en la auditoría local de la Mac.

#### Entradas

| Entrada | Quién llega | Qué la protege |
|---|---|---|
| Puerta de Vercel | Internet | Dominio fijo, mismo origen, sesión, sección permitida y límites |
| Subidas | Persona con sección | Enlace de un solo uso, 50 MB, 2 horas, ruta y persona fijas |
| Conector de Claude e importación de Chrome | Internet, con su clave | Apagados por defecto, clave propia y costo aceptado |
| Motor | Nadie desde fuera | No tiene puerto público; solo toma pedidos cifrados de la fila |

#### Amenazas (STRIDE corto)

| Amenaza | Cómo se evita | Se comprueba en |
|---|---|---|
| Entrar a una sección sin permiso | Permiso en la puerta y en el motor, con la ruta normalizada | PRE-001 |
| Base sin migrar que abre de más | Se cierra y avisa al dueño | PRE-005 |
| Adivinar contraseñas o bloquear a todos | Límite por persona y dirección real | PRE-003 |
| Usar Kads para llegar a redes internas | Direcciones privadas rechazadas en cada salto | PRE-002 |
| Página ajena que ataca el navegador del motor | Navegador protegido o función cerrada | PRE-009 |
| Página ajena que da órdenes a la IA | Solo lee la carpeta de su tarea y no recibe claves | PRE-006, NUBE-003 |
| Kads dentro de otra página | Cabeceras | PRE-004 |
| Leer la base o los respaldos | RLS sin acceso directo, archivos privados y cifrado | Prueba SQL |
| Actualización falsa a copias instaladas | Firma | PRE-008 |
| Gasto disparado | Costo aceptado antes de generar, topes de Vercel y Supabase, saldo prepagado en kie.ai | NUBE-016, NUBE-005 |

#### Roles

| Rol | Puede |
|---|---|
| anónimo | Ver la entrada y pedir acceso |
| `pendiente`, `rechazado` | Nada más que ver su estado |
| `empleado`, `socio` | Solo las secciones que el dueño les marque; en la nube, nunca las de IA de textos (NUBE-014) |
| `owner` | Todo lo que su etapa tenga abierto: usuarios y Ajustes (y, en la Mac y las copias instaladas, Actualizar; en la nube no hay botón). Es uno solo y exige Google verificado |
| sistema | Puerta y motor, con la llave de servicio |

Los roles se cambian solo por la función `kads_cambiar_acceso`, que comprueba en la base que pide el dueño.

#### Matriz rol × recurso × acción
L leer · C crear · A cambiar · B borrar. Vacío = negado.

| Recurso | anónimo | pendiente | empleado, socio | owner | sistema |
|---|---|---|---|---|---|
| `kads_usuarios` | | L propia | L propia | L, A de otros | CLA |
| `kads_admin_reserva` | | | | por SQL en Supabase | L |
| `kads_motor_lider`, `_pedidos`, `_tramos`, `_estado`, `_subidas` | | | | | CLAB |
| Respaldos `kads-motor` | | | | | CLB |
| Tránsito `kads-transferencias` | | | enlace firmado propio | enlace firmado propio | CLB |
| Secciones de la app | | | CLAB si está marcada | CLAB | |
| Ajustes, Usuarios (y Actualizar fuera de la nube) | | | | LA | |
| `GET /api/nube/estado` | L estado | L estado | L estado | L estado y copia | |

**Política por fila (RLS):** encendida en todas las tablas `kads_`, sin ninguna política de lectura ni escritura y con permisos retirados a `anon` y `authenticated`. Las personas solo usan funciones que comprueban `auth.uid()`; las del motor solo las llama `service_role`. Vale igual para lo nuevo de `datos.md`.
**Prueba:** `probar-permisos-sql.mjs` intenta leer, crear, cambiar y borrar cada tabla como anónimo, empleado y dueño; todo se rechaza.
**Separación por negocio:** no aplica; es un solo equipo.

#### Secretos
En Vercel, entorno Production, marcados como Sensitive, salvo la firma. Ninguno usa prefijo público. Nadie los pega en chats, archivos ni GitHub.

| Variable | Quién la lee |
|---|---|
| `KADS_SUPABASE_SERVICE_ROLE`, `KADS_CIFRADO` | Puerta y supervisor del motor; la app no las recibe |
| `KIE_API_KEY`, `ELEVENLABS_API_KEY`, `APIFY_TOKEN` y las demás de proveedores | App en el motor; la IA de textos no |
| `KADS_FIRMA_PRIVADA` (en GitHub Actions de App-nube, no en Vercel) | Solo el flujo que arma y firma el paquete |
| `GMAIL_CORREO`, `GMAIL_CLAVE_APP` (opcionales) | App en el motor, para NUBE-013 |
| Sesión de Claude y Codex | App en el motor; se respaldan cifradas, por decisión del usuario |

`KADS_DEPLOY_HOOK` ya no se usa (la nube se actualiza sola desde `main`): si quedó puesta en Vercel de antes, hay que borrarla, y el motor no se la pasa a la app.
No son secretas: `KADS_ETAPA`, `KADS_SUPABASE_URL`, `KADS_SUPABASE_ANON`, `KADS_URL_PUBLICA`.
Si se filtra una clave, se cambia en su proveedor y en Vercel. `KADS_CIFRADO` no se cambia sin volver a cifrar el respaldo. En las pruebas automáticas todas son falsas.

#### Límites de uso

| Qué | Límite |
|---|---|
| Entrar | En 15 minutos: 10 por cada pareja de correo y dirección, y 30 por dirección. Nunca por correo solo, para que nadie bloquee a otro |
| Estado del motor | 120 por minuto y dirección |
| Pedidos sin cuenta aprobada | 30 por minuto y dirección, aunque sean varias cuentas, con un cuerpo de hasta 16 KB; lo demás se rechaza antes de guardarlo |
| Pedidos con cuenta aprobada | 600 por minuto y persona |
| Subidas | 30 a la vez por persona |
| Generaciones de pago | Las filas actuales, siempre con costo aceptado |

#### Cabeceras
`Content-Security-Policy` con `default-src 'self'` y `frame-ancestors 'self'`, más lo que las pantallas usen de verdad; `X-Content-Type-Options: nosniff`; `Referrer-Policy: same-origin`; `Strict-Transport-Security` de un año en HTTPS. Las landings clonadas siguen aisladas, con su propia política.

#### Excepciones aceptadas
- Las capturas de landings en la Mac siguen con el lanzador de Remotion, como antes; ahora con red y ventanas limitadas. En la nube no se capturan landings con programas propios. Pasarlas al navegador protegido está en `backlog.md`.
- La clave de la firma vive como secreto de GitHub en App-nube y no en `kads-studio`: protege si alguien toma `kads-studio` o su token, no si toma la cuenta completa de GitHub. App-nube es público (D-059); sus secretos no se pueden leer y los cambios de terceros corren sin ellos. Esa cuenta debe tener verificación en dos pasos.
- La puerta y el motor usan la llave de servicio, que se salta las políticas. Por eso la sección se revisa dos veces.
- Todas las personas con una sección comparten lo que hay en ella.
- La clave vieja del conector queda en el historial de git; ya no sirve.

## 7. La API

Fases 3 y 4 · 2026-12-15 · Las rutas de la app no cambian de forma. Solo lo nuevo o distinto.

#### Reglas
- Todo entra por la puerta, en el mismo dominio, con la sesión en cookie `HttpOnly`. Se conserva el formato de error de la app: `{ "error": "texto para la persona" }`.
- Lo nuevo agrega `codigo` al lado de `error`; las pantallas viejas lo ignoran.
- La app y el motor salen siempre en la misma versión, así que no hay versiones de API. La pantalla abierta pide recargar al cambiar la versión, como hoy.

#### Ruta nueva

| Ruta | Permiso | Respuesta | Errores | Límite | Requisito |
|---|---|---|---|---|---|
| `GET /api/nube/estado` | Cualquiera ve `estado`; el dueño ve todo | `{ estado: "apagado"\|"preparando"\|"listo"\|"falla", desde, respaldo, copiaExterna, gb }` | 429; 503 si Supabase no responde | 120 por minuto y dirección | NUBE-002, 007, 010 |

La contesta la puerta sin pasar por el motor, así que responde aunque esté apagado. En la Mac no existe y la interfaz no la pide.

#### Rutas que cambian

| Ruta | Cambio | Requisito |
|---|---|---|
| `PUT /api/claves` y `POST /api/claves/otra-app` | En la nube: 409 `CLAVES_EN_VERCEL`, sin escribir | NUBE-002 |
| `POST /api/landings/:id/medir` y las demás de `rutas/landings.js` que abren una página ajena | Sin navegador protegido: 409 `FUNCION_CERRADA_EN_NUBE` | PRE-009 |
| Cualquiera que descargue una dirección | 400 `DIRECCION_NO_PERMITIDA` | PRE-002 |
| `POST /api/acceso/entrar` y `/registro` | 429 `DEMASIADOS_INTENTOS` con `Retry-After` | PRE-003 |
| Sección protegida sin migración | 403 `PERMISOS_SIN_PREPARAR` | PRE-005 |
| Sección que no ha llegado a su etapa, en la nube | 403 `SECCION_SIN_ABRIR`, también al dueño; el conector responde 404 | NUBE-012 |
| `GET /api/acceso/yo` | En la nube agrega `etapa` | NUBE-012 |
| Sección con IA de textos, en la nube y sin ser dueño | 403 `SOLO_DUENO_EN_NUBE` | NUBE-014 |
| `POST /api/actualizar/publica`, `/api/github/actualizar` y `/api/actualizar/cancelar` | En la nube, solo el dueño (los demás, 403 «Solo el administrador actualiza Kads»; sin sesión, 401): 409 `SE_ACTUALIZA_SOLA`, «la nube se actualiza sola cuando se fusiona un cambio en main». No se encola nada. El resto de `/api/actualizar/…` (ZIP): 409. Un pedido de actualizar que una puerta anterior dejó en la cola recibe el mismo 409 del motor | NUBE-009 |
| Una generación nueva (rutas que arrancan trabajo: producir, rehacer, generar, chat, `/mcp`…) mientras el motor viejo espera sus trabajos para apagarse | 409 `ACTUALIZACION_EN_ESPERA` `{ error, codigo, faltan }`: dice cuántos trabajos faltan y que Kads se actualiza sola. Antes pasa por el ingreso y el permiso (401 o 403 sin el número). Lecturas, guardados, detener y cancelar siguen | NUBE-009 |
| Cualquier escritura, cuando el motor viejo ya no espera trabajos (terminaron o se acabaron los 59 minutos) y solo guarda y se apaga | 503 `ACTUALIZANDO`: «Kads está cambiando a la versión nueva». Las lecturas siguen hasta el final | NUBE-009 |
| `GET /api/estado` (solo si la app contesta 200) | Mientras el motor espera sus trabajos para apagarse, agrega `servidor.actualizacion`: `{ estado: 'esperando', faltan, mensaje, desde }` («Falta 1 trabajo» / «Faltan 2 trabajos. Kads se actualiza sola al terminar»). Sin espera no trae nada. Ya no existe `servidor.reinicioPedido` en la nube ni los estados `enviada` y `fallo` | NUBE-009 |

#### Entre la puerta y el motor
El pedido cifrado suma `ip`. El supervisor la entrega a la app en `x-kads-ip` junto al código de control de ese arranque; sin el código correcto, la app ignora la cabecera. La puerta ya descarta las cabeceras `x-kads-` que lleguen de internet.

Revisión de vida: `GET /vida` en el supervisor, puerto interno 8080, sin salida a internet. Responde 200 si su ciclo avanzó en el último minuto, también mientras espera turno o restaura, y además mira que la app conteste (le pregunta cada 15 s con 5 s de espera; un minuto seguido sin respuesta es 503, y mientras arranca solo cuenta tras su propio tope); si no, 503. La consulta Vercel con [`livenessProbe`](https://vercel.com/docs/daemons/config-reference) en `vercel.json`: cada 30 segundos, 5 de espera y 6 fallas seguidas para reiniciar.

`GET /__kads_motor` (solo por loopback y con el código de control) contesta `{ ocupado, faltan }`: `faltan` cuenta nombres únicos de anuncios activos, en fila o con un proceso (uno que solo espera la renovación del plan de la IA no cuenta: se retoma al arrancar), más 1 si algo más impide reiniciar (en la nube: toda sesión de IA, fichas, guiones, video propio, chats de imágenes, investigaciones, edición y exportación de anuncios, landings, embudo, cambiar, sketch). «Actualizar» lo usa para contar, y vuelve a contar después de guardar y antes de llamar al enlace. El apagado del motor usa la misma cuenta: con la app sana espera hasta 59 min; si la app ya terminó, o pasan 2 minutos seguidos sin una respuesta buena (`KADS_SIN_APP_MS` solo puede acortarlos), cierra la app, guarda y suelta el turno sin esperar más. Mientras «Actualizar» espera, una generación nueva se «sondea» primero en la app (`x-kads-sondeo: 1` + el código de control; contesta 204 después de sus porteros de ingreso y permiso y antes de cualquier ruta): quien no tiene sesión o permiso recibe su 401/403, sin el número de trabajos; si la app no contesta, un 503 corto.

#### Comando
`node deploy/nube/respaldo.mjs copiar-nube <carpeta>`: baja, comprueba y anota la fecha. Pide las claves sin mostrarlas. Sale con 0 solo si la copia abre completa.

#### Repetir sin duplicar
Un pedido que quedó incierto no se repite solo: la respuesta trae `revisar: true`. Los pedidos a proveedores se retoman por su número guardado.

## 8. Diseño visual

---
### masterplan/DESIGN.md · Fase 3 · lo escribe masterplan:disenador.
### Es el DELTA sobre DISENO.md (marca «Gala», vigente, no se cambia). Los valores salen de app/src/estilos/tokens.css.
### Contraste WCAG 2.x calculado por programa el 2026-12-15 con la fórmula de luminancia relativa sobre los hex de DISENO.md (se redondea hacia abajo).
### Umbrales: texto normal >= 4.5, texto grande y componentes de interfaz >= 3. "X" marca lo que NO llega y qué se decidió.
version: 1
base: "DISENO.md (Gala)"
color:
  oscuro:               # tema predeterminado
    fondos: { fondo-1: "#121214", superficie-1: "#18181b", superficie-2: "#1f1f23", superficie-3: "#2b2b30" }
    pares:              # fondos en el orden fondo-1 / superficie-1 / superficie-2 / superficie-3
      - { token: texto-1, texto: "#f3eee3", contraste: [16.1, 15.3, 14.1, 12.1] }
      - { token: texto-2, texto: "#bdb6a8", contraste: [9.2, 8.7, 8.1, 6.9] }
      - { token: texto-3, texto: "#9e978a", contraste: [6.4, 6.1, 5.6, 4.8] }
      - { token: acento (oro como texto o icono), texto: "#d4b47c", contraste: [9.4, 8.9, 8.3, 7.1] }
      - { token: ok, texto: "#74c69d", contraste: [9.1, 8.6, 8.0, 6.9] }
      - { token: aviso, texto: "#f28c4b", contraste: [7.6, 7.2, 6.7, 5.7] }
      - { token: error, texto: "#f2716a", contraste: [6.5, 6.1, 5.7, 4.9] }
      - { token: cian (generando), texto: "#93a6cc", contraste: [7.6, 7.2, 6.7, 5.7] }
      - { token: texto-sobre-acento sobre acento-boton, texto: "#16161a", fondo: "#c9a66b", contraste: 7.8 }
    foco: { color: "#d4b47c", contra_fondo-1: 9.4 }
    borde_de_campo: { token: texto-3, color: "#9e978a", contra_superficie-2: 5.6 }
    boton_principal_contra_fondo-1: 8.1     # componente de interfaz
  claro:
    fondos: { fondo-1: "#fffdf8", superficie-1: "#fffefb", superficie-2: "#f4efe4", superficie-3: "#ece5d7" }
    pares:
      - { token: texto-1, texto: "#16161a", contraste: [17.7, 17.8, 15.7, 14.4] }
      - { token: texto-2, texto: "#4a463f", contraste: [9.2, 9.2, 8.1, 7.4] }
      - { token: texto-3, texto: "#6e6658", contraste: [5.5, 5.6, 4.9, 4.5] }       # en superficie-3 queda justo: solo para ayudas cortas
      - { token: acento (oro), texto: "#8a6a35", contraste: [4.9, 4.9, "4.3 X", "3.9 X"] }
      - { token: ok, texto: "#2f7a4f", contraste: [5.1, 5.1, 4.5, "4.1 X"] }
      - { token: aviso, texto: "#b5530e", contraste: [4.9, 4.9, "4.3 X", "3.9 X"] }
      - { token: error, texto: "#b3261e", contraste: [6.4, 6.4, 5.6, 5.2] }
      - { token: cian, texto: "#2b3a55", contraste: [11.2, 11.3, 9.9, 9.1] }
      - { token: texto-sobre-acento sobre acento-boton, texto: "#fffdf8", fondo: "#8a6a35", contraste: 4.9 }
    foco: { color: "#8a6a35", contra_fondo-1: 4.9 }
    borde_de_campo: { token: texto-3, color: "#6e6658", contra_superficie-2: 4.9 }
    boton_principal_contra_fondo-1: 4.9
  hallazgos_bajo_4_5:
    - "Claro: oro, aviso y ok como TEXTO sobre superficie-2 y superficie-3 no llegan a 4,5 (entre 3,9 y 4,3; ok sobre superficie-3 4,1). Regla nueva: en esas superficies el texto va en texto-1 y el color solo en el icono y el punto (>= 3, componente)."
    - "Los dos temas: borde-2 y borde-4 como único límite de un campo dan 2,1 a 2,6 contra superficie-2 (< 3). Regla nueva: los campos llevan el borde en texto-3 (4,9 a 5,6)."
tipografia:             # sin cambios
  titulos: { familia: "Bodoni Moda", respaldo: "Georgia, serif", pesos: [500], uso: "títulos y cifras de 20 px o más" }
  texto: { familia: "Jost", respaldo: "system-ui, sans-serif", pesos: [400, 500, 600] }
  mono: "Geist Mono (solo el editor)"
  escala_px: [11, 12, 13, 14, 15, 17, 20, 24, 30, 42, 58]
  interlineado: { titulos: 1.15, texto: 1.55 }
  medidaMaxima: "68ch"
  cifras: "font-variant-numeric: tabular-nums en costos, cantidades y tiempos"
espacio: { base: 4, pasos: [4, 8, 12, 16, 20, 24, 32, 40, 48, 64], entre_bloques_min: 24 }
radio: { control: 0, tarjeta: 2, circulo: "50%" }
sombra: { usar: "--sombra-1 a --sombra-3 y --sombra-flotante de tokens.css; la profundidad sale del filete" }
motion:
  duracion: { rapido: 150, medio: 260, lento: 400, escalon: 60 }
  curva: { salida: "cubic-bezier(0.22, 0.61, 0.36, 1)", entrada: "cubic-bezier(0.64, 0, 0.78, 0)", suave: "cubic-bezier(0.4, 0, 0.2, 1)" }
  reducido: "prefers-reduced-motion: duraciones de 1 ms, sin latido ni barrido; el avance se dice con texto y cifra"
rendimiento:           # medido en Inicio, con el motor encendido
  LCP_ms: 2500
  INP_ms: 200
  CLS: 0.1
  jsInicial: "menos que hoy; se anotan las dos cifras (UI-006)"
---

### Sistema visual · Kads Studio (delta sobre «Gala»)

#### Dirección
Se conserva «Gala» tal cual (`DISENO.md`): marfil y grafito, oro viejo, filetes y esquinas rectas. No se rediseña ninguna pantalla. Este documento solo corrige lo que hoy no se lee o no se entiende, y agrega lo que pide la nube.

#### Cambios de regla
1. Los campos llevan el borde en `--texto-3`.
2. En tema claro, oro, aviso y ok no se usan como texto sobre `--superficie-2` ni `--superficie-3`: el texto va en `--texto-1` y el color en el icono.
3. El foco de teclado es un anillo de 2 px con el color `foco` de cada tema, siempre visible.
4. Todo estado va con icono y palabra, nunca solo con color.

#### Componentes
Se reutilizan los de `app/src/componentes/`. Solo hay dos piezas nuevas:

| Pieza | Estados | Notas |
|---|---|---|
| `EstadoMotor` (página de la puerta) | apagado, preparando, falla | Página ligera con los colores y letras de Gala. Una frase, qué hacer y un botón «Revisar de nuevo». Solo «preparando» consulta sola, cada 10 segundos |
| `ErrorDeCarga` | con reintento, reintentando | Dice qué no cargó. Nunca aparece junto al texto de lista vacía |

#### Movimiento
Sin cambios. Con movimiento reducido, los avances se entienden por el texto.

#### No usar
- Emojis como iconos; van los de Lucide, con nombre legible.
- Una lista vacía o un cero cuando lo que hubo fue un error.
- Un porcentaje inventado mientras el motor se prepara.
- Un spinner sin decir qué se espera.
- Palabras técnicas en pantalla: daemon, scale, lease, deploy.

#### Rendimiento
| Métrica | Meta | Cómo se mide |
|---|---|---|
| LCP | menos de 2,5 s | Lighthouse móvil en Inicio |
| INP | menos de 200 ms | Lighthouse y uso real |
| CLS | menos de 0,1 | Lighthouse |
| Código inicial | menos que hoy | Reporte del armado, antes y después |

En la nube cada pedido pasa por la fila: la etapa 1 anota cuánto tardan Inicio, Productos y Biblioteca. Si Inicio pasa de 4 segundos, se corrige antes de la etapa 2.

## 9. Pantallas y estados

Fases 3 y 4 · 2026-12-15 · Solo lo que cambia. Las pantallas actuales y su orden siguen igual.

#### Personas
- **Usuario (dueño).** Crea anuncios, decide qué gasta y abre las secciones. Usa computador y a veces celular. No es programador.
- **Persona de su equipo.** Entra con Google y ve solo lo que el dueño le marcó.

#### Flujo principal

| # | La persona… | Pantalla | Éxito visible |
|---|---|---|---|
| 1 | Entra con Google | `/entrar` | Llega a Inicio con su nombre |
| 2 | Encuentra sus productos y anuncios de la Mac | `#/productos`, `#/anuncios` | La misma cantidad que en la Mac |
| 3 | Hace un anuncio de imagen | `#/imagenes` | Ve el costo, acepta y lo descarga |
| 4 | Hace una landing | `#/landings` | La ve completa y la descarga |
| 5 | Hace un video | `#/nuevo`, `#/produccion` | Revisa guion y costo, y sigue el avance |
| 6 | Descarga el video | `#/entrega` | El MP4 abre en el celular |
| 7 | Abre una sección a su equipo | `#/usuarios` | La otra persona la ve al recargar |
| 8 | Actualiza Kads | Ventana de Actualizar | Versión nueva y todo sigue en su lugar |

#### Pantallas que cambian

| Pantalla | Cambio | Requisito |
|---|---|---|
| Página del motor (antes de Inicio) | Tres mensajes distintos | NUBE-007 |
| `/entrar` | Marca Gala y límite de intentos con el tiempo que falta | UI-005, PRE-003 |
| Inicio | Avisos de motor sin uso (NUBE-013), de tamaño (NUBE-015), de copia pendiente y de anuncios sin respaldo | NUBE-010, BASE-003 |
| Ajustes › Conexiones | En la nube, qué claves hay y dónde se cambian | NUBE-002 |
| Ajustes › Guardado | Último respaldo y última copia al disco | NUBE-002, NUBE-010 |
| Producción y Progreso | «Por revisar» cuando un corte dejó dudas | NUBE-005 |
| Landings | Función cerrada, si la nube no puede proteger el navegador | PRE-009 |
| Mis anuncios, Usuarios y la cuenta | Error con «Reintentar» | UI-002 |
| Usuarios | «Solo tú» en las secciones con IA de textos, «Etapa {n}» en las cerradas y aviso del SQL que falta | NUBE-014, PRE-005 |
| Aviso de actualización en la nube (sin botón) | «Faltan {n} trabajos. Kads se actualiza sola al terminar.»; «Recargar» si la pestaña quedó vieja | NUBE-009 |
| Menú e Inicio | En la nube, solo lo de las etapas abiertas | NUBE-012 |
| Imágenes del lote | «Por revisar» con sus dos opciones | NUBE-005 |
| Todas | Foco, contraste, título y pestañas | UI-001, 003, 004, 007 |

#### Textos

| Situación | Texto |
|---|---|
| Apagado, dueño o equipo | «Kads está apagada. Quien administra puede encenderla en Vercel. La app de la Mac sigue disponible.» |
| Preparando | «Estamos trayendo tus datos. Suele tardar unos minutos.» |
| Falla | «Kads se detuvo. Se reinicia sola; si sigue igual en 10 minutos, revisa Vercel.» |
| Claves en la nube | «En la nube, las claves se cambian en Vercel.» |
| Pedido en duda | «No sabemos si este pedido alcanzó a salir. Revísalo antes de repetirlo para no pagar dos veces.» |
| Motor sin uso | «Kads lleva 2 horas encendida sin uso. Apágala en Vercel para guardar tus horas del mes.» |
| Copia atrasada | «Hace {n} días que no guardas una copia en tu disco.» |
| Sección sin marcar | «No tienes acceso a esta sección. Pídeselo a quien administra.» |
| Sección que no ha llegado a su etapa | «Esta sección todavía no está abierta en la nube. Puedes usarla en la Mac.» |
| Función cerrada en la nube | «Esta función todavía no está abierta en la nube. Puedes usarla en la Mac.» |
| IA de textos, equipo | «En la nube, esta sección solo la usa quien administra.» |
| Falta un SQL | «Falta preparar la base de datos: corre {archivo} en Supabase.» |
| Datos pesados | «Tus anuncios activos pesan {n} GB y Kads tarda más en encender.» |
| Error de carga | «No pudimos cargar {qué}. Revisa tu conexión y vuelve a intentar.» |
| Muchos intentos | «Demasiados intentos. Prueba de nuevo en {n} minutos.» |

#### Estados obligatorios
Solo para lo que cambia; las demás pantallas quedan como están.

| Pantalla | Cargando | Vacío | Error | Otros |
|---|---|---|---|---|
| Mis anuncios | Esqueleto | Texto actual | `ErrorDeCarga` | Por revisar |
| Usuarios | Esqueleto | No ocurre: siempre está el dueño | `ErrorDeCarga` | Falta un SQL |
| La cuenta (menú) | Nombre en esqueleto | No ocurre | `ErrorDeCarga` corto | — |
| Conexiones y Guardado en la nube | Esqueleto | «Sin respaldo todavía» | `ErrorDeCarga` | — |
| Página del motor | Preparando | No ocurre | Falla | Apagado |
| Entrada | Botón ocupado | No ocurre | Texto junto al campo | Muchos intentos, falta un SQL |

Vacío y error nunca se confunden.

#### Celular y accesibilidad
Los ocho pasos funcionan en 375 px de ancho y se completan con teclado. Se revisan con axe y Playwright en los dos temas.

## 10. Requisitos

**Capacidad:** observabilidad · **Kit:** `masterplan:kit-ci`, `masterplan:kit-observabilidad` · **Actualizado:** 2026-12-15

#### Propósito
Que un cambio dañado no llegue a las copias instaladas, que un fallo se note y que un anuncio pagado no se pierda. Vale para la Mac, las copias instaladas y la nube.

#### Fuera de alcance
Reescribir la app actual en TypeScript o en módulos nuevos. Lo nuevo nace con esas reglas; lo viejo se parte cuando se toca.

#### Requisitos

##### BASE-001 · Todo cambio pasa por pruebas antes de publicarse (cierra BAS-001)
CUANDO se abre o actualiza un cambio hacia `main`, EL SISTEMA DEBE correr lint, la prueba de humo en modo prueba y el armado de la interfaz, y publicar el resultado en el cambio.
Verifica: el flujo de GitHub aparece en un cambio de prueba; uno con una falla a propósito queda en rojo y `publicar-version.mjs` se niega a publicarlo.

##### BASE-002 · Un error suelto se registra y la app vuelve sola (cierra BAS-002 y BAS-008)
SI ocurre un error que nadie atrapó ENTONCES EL SISTEMA DEBE guardarlo con fecha, versión e identificador, sin claves ni textos de clientes, y reiniciar el servidor una vez terminada la escritura en curso.
Verifica: prueba que lanza un error suelto; el registro existe y `/api/salud` vuelve a responder en menos de 15 segundos.

##### BASE-003 · Aviso de anuncios sin copia (cierra BAS-003)
MIENTRAS haya anuncios terminados sin copia de respaldo, EL SISTEMA DEBE mostrar un aviso con la cantidad y un botón para elegir dónde guardarlos.
Verifica: prueba con un anuncio terminado y guardado local; el aviso aparece y desaparece al respaldar.

##### BASE-004 · Un corte a mitad no daña un archivo importante (cierra BAS-004 y BAS-005)
CUANDO la app guarda manifiestos, planes o ajustes, EL SISTEMA DEBE escribir en un archivo temporal y reemplazar el anterior en un solo paso, conservando copia del archivo si lo encontró ilegible.
Verifica: prueba que corta el proceso a mitad de 100 escrituras; el archivo siempre se lee completo.

##### BASE-005 · Reglas automáticas de código (cierra BAS-006)
EL SISTEMA DEBE tener un lint que falle ante un `catch` vacío o una importación prohibida que no estén en la lista de excepciones del día en que se instaló; esa lista solo se puede acortar.
Prohibido: `app/compartido` importa de `app/server` o `app/src` · `app/server/lib` de `app/server/rutas` · `app/src` de `app/server` · `produccion` de `app`.
Verifica: `npm run lint` sale 0 en el repositorio y 1 con un archivo de ejemplo que rompe cada regla.

##### BASE-006 · La base de datos cambia solo con migraciones numeradas (cierra BAS-007)
EL SISTEMA DEBE crear todo su esquema desde `supabase/migrations/`, partiendo de los cuatro SQL en uso (los tres actuales y `supabase-motor-2.sql`) sin cambiar su efecto.
Verifica: una base vacía migrada desde cero tiene las mismas tablas, funciones y permisos que la creada con esos cuatro.

##### BASE-007 · Remotion en una sola versión (cierra BAS-009)
EL SISTEMA DEBE declarar todos los paquetes de Remotion con la misma versión exacta.
Verifica: prueba que lee los `package.json` y falla si hay dos versiones o un rango.

##### BASE-008 · El paquete público no lleva lo interno
EL SISTEMA DEBE dejar `masterplan/` y `supabase/` fuera del paquete de las copias instaladas.
Verifica: prueba que arma el paquete y falla si encuentra esas carpetas.

#### Preguntas abiertas
Ninguna.

**Capacidad:** frontend · **Kit:** `masterplan:kit-frontend` · **Actualizado:** 2026-12-15

#### Propósito
Que la app actual se pueda usar con teclado, diga la verdad cuando algo falla y cargue más rápido, en la Mac y en la nube.

#### Fuera de alcance
Rediseñar pantallas. La marca «Gala» de `DISENO.md` sigue igual.

#### Requisitos

##### UI-001 · Foco visible en todo control (cierra FE-001)
CUANDO una persona llega con el teclado a un control, EL SISTEMA DEBE mostrar un anillo de foco con contraste de al menos 3:1.
Verifica: recorrido con teclado en Usuarios, Chat de imágenes, Nuevo anuncio y Editor.

##### UI-002 · Un error no se disfraza de vacío (cierra FE-002, FE-003 y FE-004)
SI una pantalla no puede cargar sus datos ENTONCES EL SISTEMA DEBE decir qué no cargó y ofrecer «Reintentar», sin mostrar el texto de lista vacía.
Verifica: prueba con la API fallando en Mis anuncios, Usuarios y la cuenta; al volver la API, «Reintentar» carga los datos.

##### UI-003 · Saltar al contenido y mover el foco al navegar (cierra FE-005)
CUANDO cambia la pantalla, EL SISTEMA DEBE llevar el foco a su título; y al primer Tab, ofrecer «Saltar al contenido».
Verifica: prueba con Playwright en 5 rutas.

##### UI-004 · Textos legibles (cierra FE-006)
EL SISTEMA DEBE mostrar todo texto informativo con contraste de al menos 4,5:1 en los dos temas.
Verifica: axe sin hallazgos de contraste en las pantallas del flujo principal, en claro y oscuro.

##### UI-005 · La entrada usa la marca vigente (cierra FE-007)
EL SISTEMA DEBE mostrar `/entrar` con los colores y letras de «Gala» en los dos temas.
Verifica: captura en claro y oscuro; no queda ningún color de la marca anterior en la página.

##### UI-006 · Carga inicial más ligera (cierra FE-008)
CUANDO se abre la app, EL SISTEMA DEBE descargar solo el código y las letras que usa la primera pantalla.
Verifica: el reporte del armado muestra menos KB iniciales que antes del cambio, con las dos cifras anotadas, y el chat de la oficina aparte.

##### UI-007 · Pestañas e iconos accesibles (cierra FE-009 y FE-010)
EL SISTEMA DEBE anunciar cada pestaña con su panel y usar iconos del sistema con nombre legible, sin emojis como iconos.
Verifica: axe sin hallazgos de pestañas; las flechas, Inicio y Fin mueven la selección.

#### Preguntas abiertas
Ninguna.

**Capacidad:** deploy, trabajos, archivos · **Kit:** `masterplan:kit-deploy`, `masterplan:kit-trabajos` · **Actualizado:** 2026-12-15

#### Propósito
Que el usuario y su equipo hagan en la nube todo lo que hoy hacen en la Mac, sin perder anuncios ni pagar dos veces.
La nube ya está construida (`vercel.json`, `api/`, `deploy/nube/`) y probada solo en simulación. Aquí va lo que falta.

#### Fuera de alcance
Cobrar, abrir Kads a clientes, reescribir la app, cambiar de proveedor y todo lo que cueste más que lo ya pagado (D-045).

#### Requisitos · antes de encender

##### NUBE-001 · Generar con las claves de Vercel
MIENTRAS la app corre en la nube, EL SISTEMA DEBE generar imágenes, voz y video con las claves puestas en Vercel, sin necesitar un archivo `.env`; en la Mac todo sigue igual.
Verifica: el anuncio completo de `probar-nube.yml` termina en MP4 en una máquina sin `.env`; hoy esa prueba escribe uno falso. En la Mac, sin `.env`, sigue el mensaje actual.

##### NUBE-002 · Ajustes dice la verdad en la nube
MIENTRAS la app corre en la nube, EL SISTEMA DEBE mostrar en Conexiones qué claves existen y que se cambian en Vercel, sin campo para escribirlas, y en Guardado la fecha del último respaldo.
Verifica: guardar una clave por la API en modo nube responde 409 y no crea `.env`; la pantalla no muestra ningún valor de clave.

##### NUBE-003 · La IA de textos no recibe claves ajenas
CUANDO la app abre una sesión de Claude o Codex, EL SISTEMA DEBE pasarle solo una lista permitida de variables.
Verifica: prueba con claves marcadas de kie, ElevenLabs, Apify, Shopify y Supabase; ninguna llega al proceso de la IA.

##### NUBE-004 · Encender sin descargar dos veces
CUANDO el motor arranca, EL SISTEMA DEBE bajar cada bloque del respaldo una sola vez, comprobarlo antes de reemplazar datos y anotar cuántos GB bajó y cuánto tardó.
Verifica: almacén simulado que cuenta descargas; una por bloque. Con un bloque dañado no se cambia ningún archivo.

##### NUBE-005 · Un corte no hace pagar dos veces
CUANDO el motor de la nube va a hacer un pedido de pago, EL SISTEMA DEBE guardar antes en la nube la marca de ese intento, y su número en 10 segundos o menos después de recibirlo, aunque a la vez se respalde un archivo grande. Si la marca no queda guardada en 30 segundos, no pide nada.
Verifica: cerrar el motor a la fuerza con un clip en camino y un video de 500 MB subiendo; al volver retoma el pedido y el proveedor simulado cobra uno. Si al volver hay marca sin número, queda «Por revisar» y no se repite solo. En la Mac todo sigue como hoy.

##### NUBE-006 · Un video a la vez y sin quedarse colgado
MIENTRAS la app corre en la nube, EL SISTEMA DEBE armar un solo video a la vez; si el navegador que lo arma se cierra, reintentar una vez y después mostrar el error.
Verifica: dos videos pedidos juntos se arman en fila; cerrar el navegador a mitad termina en menos de 5 minutos en MP4 o en error visible.

##### NUBE-007 · Saber si el motor está apagado o falló
CUANDO alguien abre Kads y el motor no responde, EL SISTEMA DEBE decir si está apagado, preparándose o con una falla, y qué hacer.
Verifica: apagado en orden, arranque y cierre a la fuerza muestran tres mensajes distintos; apagado, la página no vuelve a consultar sola.

##### NUBE-008 · El motor trabado se reinicia solo
SI el motor deja de atender durante 4 minutos ENTONCES EL SISTEMA DEBE reiniciarlo; esperar turno o restaurar datos no cuenta como trabado.
Verifica: motor congelado a propósito se reinicia; una restauración simulada de 20 minutos no.

##### NUBE-009 · La nube se actualiza sola desde main
CUANDO se fusiona un cambio en `main`, EL SISTEMA DEBE publicar la nube sin que nadie pulse nada, y CUANDO se sube cualquier otra rama, EL SISTEMA DEBE no compilar nada. En la nube no hay botón «Actualizar» ni Deploy Hook (D-075; reemplaza a D-041).
CUANDO la versión nueva llega con generaciones en curso, EL MOTOR VIEJO DEBE seguir atendiendo hasta 59 minutos: deja leer, guardar y cancelar, rechaza solo las generaciones nuevas diciendo cuántos trabajos faltan, y la pantalla lo muestra sin tapar nada. Al terminar el último trabajo (o a los 59 minutos) cierra toda escritura, espera las que iban en camino, guarda todo y suelta el turno: nada aceptado se pierde.
Un trabajo pagado que no alcanzó a terminar (los 59 minutos, o el motor muere) NUNCA se pide dos veces: el motor nuevo lo retoma por su número o lo deja «Por revisar».
Verifica: una fusión de prueba en `main` crea un despliegue y una rama AG no; con un video en marcha, el motor viejo lo espera y el nuevo no lo vuelve a pedir; con un proveedor falso que cuenta pedidos, un corte a los 59 minutos y una muerte brusca dejan exactamente uno; Kads en la nube no muestra «Actualizar» y la Mac y las copias instaladas sí. No verificado hasta la etapa 1: que Vercel respete `git.deploymentEnabled` con nombres de rama que llevan `/` y que apague el motor con SIGTERM esperando su hora; hasta entonces el panel sigue en «Don't build anything» (D-073) y la etapa 1 se publica a mano.

##### NUBE-010 · Una copia fuera de Supabase
CUANDO el dueño corre el comando de copia, EL SISTEMA DEBE bajar a un disco el último respaldo, comprobar que abre y anotar la fecha; con más de 7 días sin copia, avisar en Inicio.
Verifica: restaurar esa copia en una carpeta vacía sin internet; los archivos coinciden uno a uno.

#### Requisitos · al encender y abrir por etapas

##### NUBE-011 · Pasar los datos de la Mac
CUANDO el dueño importa su carpeta, EL SISTEMA DEBE subir productos, biblioteca, anuncios y terminados, comparar cantidad y tamaño, y no pisar datos que ya estén en la nube.
Verifica: importación real con recuento igual en los dos lados; repetirla sin `--reemplazar` se rechaza.

##### NUBE-012 · Cada sección aparece cuando llega su etapa
MIENTRAS no llegue su etapa, EL SISTEMA DEBE ocultar la sección en la nube y negarla a todos, también al dueño. La etapa abierta se pone en Vercel con `KADS_ETAPA`; sin valor, solo la 1. Después, el dueño marca a quién se la abre.
Verifica: por cada etapa, el menú y la API muestran solo lo abierto; un enlace a una sección cerrada responde 403 y su texto. En la Mac se ve todo, como hoy.

| Etapa | Secciones que se abren |
|---|---|
| 1. Encender y entrar | Inicio, Productos, Biblioteca, Carpetas, Saldo, Aprendizajes; Ajustes y Usuarios para el dueño |
| 2. Anuncio de imagen | Anuncios de imagen |
| 3. Landing | Landings, sin publicar en Shopify |
| 4. Video | Nuevo anuncio, Anuncios, Producción, Entrega, Editor, Progreso |
| 5. Las demás | Investigación, Embudo, Shopify, Chat de imágenes, Inspiración, S.E.P, Oficina, Sketch, Clonar video y el conector de Claude |

«Cambiar producto» abre con Video y la Fábrica en la 5. En la etapa 2, crear un anuncio «De un video» espera al video, y «Desde la investigación» usa las que vinieron de la Mac.

El embudo va en la 5: usa las fotos de una landing, pero es otra sección, con su propio generador de imágenes de pago.

##### NUBE-013 · Avisar si el motor quedó encendido sin uso
CUANDO el motor lleva 2 horas sin generaciones ni cambios, EL SISTEMA DEBE avisar al dueño en pantalla y por su Gmail, si está configurado, que sigue gastando horas incluidas; una vez por rato sin uso.
Verifica: con reloj simulado sale un aviso a las 2 horas y otro solo después de volver a usarse; sin Gmail, solo en pantalla.

##### NUBE-014 · La IA de textos es solo del dueño en la nube
MIENTRAS la IA de textos use la sesión personal del dueño, EL SISTEMA DEBE negar en la nube a las demás personas las secciones que la usan, aunque estén marcadas.
Verifica: un empleado con Nuevo anuncio marcado recibe 403 en la nube y entra en la Mac; Usuarios muestra esas secciones como «Solo tú».

##### NUBE-015 · Saber cuánto pesa lo que se descarga al encender
CUANDO los datos activos pasan de 700 MB, EL SISTEMA DEBE avisar al dueño en Inicio con el tamaño; es un aviso, no un bloqueo (Supabase gratis guarda 1 GB; D-072).
Verifica: con 710 MB simulados aparece y con 690 MB no. La etapa 4 anota cuánto tarda en encender; si pasa de 10 minutos, se corrige antes de seguir.

##### NUBE-016 · Nunca gastar más de lo ya pagado
CUANDO el uso de Kads en Vercel llega a su tope del mes, EL SISTEMA DEBE quedar pausado por Vercel antes de agotar los 20 USD incluidos, que son de toda la cuenta. El tope es 18 USD menos lo que gastan al mes los otros proyectos; si queda por debajo de 10, no se enciende y se avisa; en Supabase, Kads usa un solo proyecto en una organización gratis aparte, que al pasarse limita y no cobra (D-071, D-072).
Verifica: captura del tope de Vercel y del plan Free de Supabase antes del primer encendido; consulta semanal del uso en la etapa abierta. Ningún archivo del repositorio pide más de 8 GB, otra región, complementos ni servicios nuevos.

#### Preguntas abiertas
Ninguna.

**Capacidad:** deploy · **Kit:** `masterplan:kit-deploy` · **Actualizado:** 2026-12-15

#### Propósito
Cerrar los pendientes que el usuario puso primero. Vale para la app de la Mac, las copias instaladas y la nube.
El detalle de cada hallazgo está solo en esta Mac (`masterplan/auditoria/INFORME.md`); aquí va el comportamiento exigido.

#### Fuera de alcance
Los hallazgos ya cerrados en la ola 1 (SEG-001, 002, 004, 006, 014 a 019).

#### Requisitos · paso 1 (en el orden pedido por el usuario)

##### PRE-001 · Las rutas no distinguen mayúsculas para los permisos (cierra SEG-003)
CUANDO llega una ruta escrita con otras mayúsculas, con barra final o con caracteres codificados, EL SISTEMA DEBE aplicar el mismo permiso que a la ruta normal.
Verifica: prueba con 5 variantes por cada sección protegida; una cuenta sin la sección recibe 403 en todas.

##### PRE-002 · Las descargas de páginas ajenas no llegan a la red interna (cierra SEG-005)
CUANDO la app descarga una dirección escrita por una persona, EL SISTEMA DEBE resolver el nombre, rechazar direcciones privadas, locales y de metadatos, y repetir la revisión en cada redirección.
Verifica: prueba con IPv4 e IPv6 privadas, `localhost`, la dirección de metadatos y una redirección a ellas; todas dan el error `DIRECCION_NO_PERMITIDA`.

##### PRE-003 · El límite de intentos es por persona, no común a todos (cierra SEG-010)
MIENTRAS la app corre detrás de un proxy conocido, EL SISTEMA DEBE contar los intentos de ingreso por dirección real y por correo.
Verifica: agotar el límite con un correo y una dirección no bloquea a otra; una cabecera de dirección falsa enviada desde fuera del proxy se ignora. En la nube, la puerta le pasa al motor la dirección real dentro del pedido cifrado.

##### PRE-004 · Cabeceras de protección en todas las respuestas (cierra SEG-011)
EL SISTEMA DEBE enviar `Content-Security-Policy` con `frame-ancestors 'self'`, `X-Content-Type-Options: nosniff` y `Referrer-Policy`, y además `Strict-Transport-Security` cuando se sirve por HTTPS.
Verifica: prueba de cabeceras en `/`, `/entrar`, una ruta de la API y un archivo, en la Mac y en lo que entrega la puerta de Vercel; las pantallas abren con la consola sin avisos de CSP.

##### PRE-005 · Sin la migración de permisos, se cierra en vez de abrirse (cierra SEG-012)
SI falta la función o la columna de permisos ENTONCES EL SISTEMA DEBE negar todas las secciones a quien no sea dueño, reconocer al dueño por su `rol` y decirle qué SQL falta. Si falta la tabla de cuentas, nadie entra y la página de entrada dice qué SQL falta.
Verifica: prueba en los dos casos; en el primero un empleado recibe 403 y el dueño ve el aviso en Usuarios; en el segundo los dos ven el mensaje en la entrada.

##### PRE-006 · Una investigación con internet solo lee su propio producto (cierra SEG-020)
MIENTRAS una tarea de IA tiene acceso a internet, EL SISTEMA DEBE permitirle leer únicamente la carpeta de esa tarea y los datos del producto pedido.
Verifica: `node app/herramientas/probar-ia-con-internet.mjs` con un segundo producto que contiene una marca secreta; la marca no aparece en lo que la tarea pudo leer.

#### Requisitos · ubicados después

##### PRE-007 · Remotion y lector de HTML sin avisos críticos ni altos (cierra SEG-009 y SEG-013, paso 3)
EL SISTEMA DEBE instalar todos los paquetes de Remotion en una misma versión exacta y un lector de HTML sin avisos conocidos de severidad alta o crítica.
Verifica: `npm audit --audit-level=high` sale 0 en `app/` y `remotion/`, o cada aviso restante queda en `seguridad.md` › Excepciones; un video de prueba se exporta en Mac y en Windows.

##### PRE-008 · Las actualizaciones se comprueban antes de instalarse (cierra SEG-007, paso 3)
CUANDO una copia instalada descarga una versión, EL SISTEMA DEBE comprobar su firma con una clave pública incluida en la app y negarse a instalar si no coincide. Arma y firma el flujo de App-nube; `kads-studio` nunca tiene la clave; `npm run publicar` deja de subir paquetes sin firma.
Verifica: prueba con paquete bueno, paquete alterado y firma ausente; solo el primero se instala y los otros dejan la versión anterior funcionando.

##### PRE-009 · Las páginas ajenas se abren en un navegador protegido (cierra SEG-008, paso 2, antes de la etapa 3, Landings)
CUANDO la app abre una página ajena, EL SISTEMA DEBE usar el navegador con su protección encendida y sin dejarlo llegar a direcciones internas en Mac y Windows, y en la nube; si la máquina de la nube no permite esa protección, dejar cerradas allí las funciones que abren páginas ajenas.
Verifica: prueba que lee los argumentos de arranque por sistema; no aparece `--no-sandbox` al abrir páginas ajenas. En la nube sin protección, clonar responde que la función está cerrada.

#### Preguntas abiertas
Ninguna.

## 11. Preparar todo

Antes de la primera tarea, en la raíz del proyecto:
```bash
git rev-parse --git-dir >/dev/null 2>&1 || git init
node masterplan/plano/copiar.mjs
git add -A && git commit -m "Plano y configuración del proyecto" && git tag mp-T00
```
El `.gitignore` va antes de cualquier commit con código; si una tarea lo crea, esa tarea va primero.

## 12. Orden de construcción

55 tareas en 18 olas. Las de una misma ola no dependen entre sí; aun así, si construyes solo, hazlas en este orden.

### T01 · Una sola orden para las pruebas que ya existen
Ola 1 · requisitos BASE-001

**Hacer.** Corredor en modo prueba, sin gastar, por grupos (rapido, seguridad, nube, completo). Cada prueba dice su grupo en la primera línea; una nueva entra sola y, sin grupo, va a completo. Anotar como conocidas las que ya fallan hoy en main, con su motivo, sin arreglarlas. Copiar la herramienta de Masterplan al repo. El lint y la revisión obligatoria llegan en la ola 14.
Archivos: `package.json`, `app/herramientas/probar-todo.mjs`, `masterplan/bin/masterplan.mjs`

**Hecho cuando.**
- CUANDO se corre el grupo rápido EL SISTEMA DEBE terminar con salida 0 y la lista de pruebas con su resultado
- CUANDO aparece un archivo de prueba nuevo EL SISTEMA DEBE incluirlo sin cambiar el corredor
- CUANDO una prueba que no está entre las conocidas falla EL SISTEMA DEBE terminar con salida 1 y nombrarla
- CUANDO una prueba intenta llamar a un proveedor real EL SISTEMA DEBE detenerla, porque corre en modo prueba

**Verificar** (cada comando debe salir 0):
```bash
npm run probar -- rapido
```

**Checkpoint.**
```bash
git add package.json app/herramientas/probar-todo.mjs masterplan/bin/masterplan.mjs && git commit -m "[AG-plataforma] T01: Una sola orden para las pruebas que ya existen" && git tag mp-T01
```
Punto de retorno si la siguiente tarea sale mal: el commit inicial.

### T02 · Permisos iguales con cualquier forma de la ruta
Ola 1 · módulo seguridad · requisitos PRE-001

**Hacer.** Normalizar la ruta una sola vez antes de los porteros (mayúsculas, barra final, codificación), en un archivo común que usan la app y la puerta. Probar cada sección protegida. No tocar acceso.js.
Archivos: `app/compartido/ruta-normal.js`, `app/server/lib/permisos.js`, `app/server/index.js`, `deploy/nube/puerta.mjs`, `app/herramientas/probar-rutas-variantes.mjs`

**Hecho cuando.**
- CUANDO una cuenta sin la sección pide su ruta con 5 variantes EL SISTEMA DEBE responder 403 en todas
- CUANDO el dueño pide esas mismas variantes EL SISTEMA DEBE responder igual que a la ruta normal
- CUANDO la ruta trae una codificación inválida EL SISTEMA DEBE responder 400 sin llegar a la sección

**Verificar** (cada comando debe salir 0):
```bash
node app/herramientas/probar-rutas-variantes.mjs
node app/herramientas/probar-permisos.mjs
node app/herramientas/probar-acceso.mjs
```

**Checkpoint.**
```bash
git add app/compartido/ruta-normal.js app/server/lib/permisos.js app/server/index.js deploy/nube/puerta.mjs app/herramientas/probar-rutas-variantes.mjs && git commit -m "[AG-plataforma] T02: Permisos iguales con cualquier forma de la ruta" && git tag mp-T02
```
Punto de retorno si la siguiente tarea sale mal: `mp-T01`.

### T03 · Descargas de páginas ajenas sin llegar a la red interna
Ola 1 · módulo seguridad · requisitos PRE-002

**Hacer.** Un solo cliente de descarga: resuelve el nombre, rechaza direcciones privadas, locales y de metadatos, conecta a la dirección ya revisada y repite la revisión en cada redirección. Reemplaza el filtro de productos.js. Revisar también ganadores.js e imagen-ads. Si otro archivo descarga direcciones escritas por personas, crear una tarea que bloquee la etapa que lo usa.
Archivos: `app/server/lib/descarga-segura.js`, `app/server/lib/landings/clonar.js`, `app/server/lib/landings/mis-plantillas.js`, `app/server/lib/productos.js`, `app/herramientas/probar-descarga-segura.mjs`

**Hecho cuando.**
- CUANDO la dirección es privada, local o de metadatos, en IPv4 o IPv6 EL SISTEMA DEBE rechazarla con DIRECCION_NO_PERMITIDA
- CUANDO una dirección pública redirige a una privada EL SISTEMA DEBE rechazarla sin pedirla
- CUANDO la dirección es pública EL SISTEMA DEBE descargarla como hoy

**Verificar** (cada comando debe salir 0):
```bash
node app/herramientas/probar-descarga-segura.mjs
node app/herramientas/probar-landings.mjs
```

**Checkpoint.**
```bash
git add app/server/lib/descarga-segura.js app/server/lib/landings/clonar.js app/server/lib/landings/mis-plantillas.js app/server/lib/productos.js app/herramientas/probar-descarga-segura.mjs && git commit -m "[AG-ventas] T03: Descargas de páginas ajenas sin llegar a la red interna" && git tag mp-T03
```
Punto de retorno si la siguiente tarea sale mal: `mp-T02`.

### T04 · La investigación solo lee su propio producto
Ola 1 · módulo seguridad · requisitos PRE-006

**Hacer.** Correr las sesiones con internet en una carpeta propia de la tarea, con copia de los datos del producto pedido. No tocar claude.js: si hace falta, detenerse y reportar.
Archivos: `app/server/lib/investigacion.js`, `app/server/lib/competencia.js`, `app/server/lib/modos-investigacion/index.js`, `app/herramientas/probar-ia-con-internet.mjs`

**Hecho cuando.**
- CUANDO la tarea conoce la ruta exacta de otro producto EL SISTEMA DEBE impedir que la lea
- CUANDO la tarea investiga su producto EL SISTEMA DEBE encontrar todos los datos que hoy usa
- CUANDO la tarea termina o falla EL SISTEMA DEBE borrar su carpeta

**Verificar** (cada comando debe salir 0):
```bash
node app/herramientas/probar-ia-con-internet.mjs
node app/herramientas/probar-modos-investigacion.mjs
```

**Checkpoint.**
```bash
git add app/server/lib/investigacion.js app/server/lib/competencia.js app/server/lib/modos-investigacion/index.js app/herramientas/probar-ia-con-internet.mjs && git commit -m "[AG-investigacion] T04: La investigación solo lee su propio producto" && git tag mp-T04
```
Punto de retorno si la siguiente tarea sale mal: `mp-T03`.

### T05 · Sin la migración de permisos, se cierra
Ola 2 · depende de T02 · módulo seguridad · requisitos PRE-005

**Hacer.** Quitar la compatibilidad que abre todo cuando permisosPreparados es falso, en las tres funciones que la usan. El dueño se reconoce por su rol y ve qué SQL falta; sin tabla de cuentas, lo dice la entrada.
Archivos: `app/server/lib/acceso.js`, `app/server/lib/permisos.js`, `app/compartido/permisos.js`, `app/src/pantallas/usuarios/index.jsx`, `app/herramientas/probar-permisos.mjs`

**Hecho cuando.**
- CUANDO falta la función de permisos y entra un empleado EL SISTEMA DEBE responder 403 PERMISOS_SIN_PREPARAR en toda sección
- CUANDO falta la función y entra el dueño EL SISTEMA DEBE dejarlo entrar y mostrar en Usuarios qué SQL falta
- CUANDO falta la tabla de cuentas EL SISTEMA DEBE negar la entrada a todos y decir qué SQL falta

**Verificar** (cada comando debe salir 0):
```bash
node app/herramientas/probar-permisos.mjs
node app/herramientas/probar-acceso.mjs
node app/herramientas/probar-cuentas-locales.mjs
node app/herramientas/probar-rutas-variantes.mjs
```

**Checkpoint.**
```bash
git add app/server/lib/acceso.js app/server/lib/permisos.js app/compartido/permisos.js app/src/pantallas/usuarios/index.jsx app/herramientas/probar-permisos.mjs && git commit -m "[AG-plataforma] T05: Sin la migración de permisos, se cierra" && git tag mp-T05
```
Punto de retorno si la siguiente tarea sale mal: `mp-T04`.

### T06 · Cabeceras de protección en la app y en la puerta
Ola 2 · depende de T02 · módulo seguridad · requisitos PRE-004

**Hacer.** Una sola lista de cabeceras para la app y la puerta. La CSP parte de default-src self y suma solo lo que las pantallas usen; las landings aisladas conservan la suya. HSTS solo con HTTPS.
Archivos: `app/compartido/cabeceras.js`, `app/server/index.js`, `deploy/nube/puerta.mjs`, `app/herramientas/probar-cabeceras.mjs`

**Hecho cuando.**
- CUANDO se pide Inicio, la entrada, una ruta de la API o un archivo EL SISTEMA DEBE enviar las cabeceras de seguridad.md
- CUANDO se recorren las pantallas principales EL SISTEMA DEBE dejar la consola sin avisos de CSP
- CUANDO otra página intenta mostrar Kads adentro EL SISTEMA DEBE impedirlo

**Verificar** (cada comando debe salir 0):
```bash
node app/herramientas/probar-cabeceras.mjs
node --test app/herramientas/probar-nube.mjs
node app/herramientas/probar-landings.mjs
node app/herramientas/probar-rutas-variantes.mjs
```

**Checkpoint.**
```bash
git add app/compartido/cabeceras.js app/server/index.js deploy/nube/puerta.mjs app/herramientas/probar-cabeceras.mjs && git commit -m "[AG-plataforma] T06: Cabeceras de protección en la app y en la puerta" && git tag mp-T06
```
Punto de retorno si la siguiente tarea sale mal: `mp-T05`.

### T07 · Límite de intentos por persona
Ola 3 · depende de T05, T06 · módulo seguridad · requisitos PRE-003

**Hacer.** Dos contadores: correo con dirección, y dirección sola (seguridad.md). La puerta pone la dirección real dentro del pedido cifrado; el motor la pasa con su código de control y la app ignora cualquier otra. En la puerta, si falta la función de permisos, reconocer al dueño por su rol para que pueda actualizar, y decir qué SQL falta.
Archivos: `app/server/lib/acceso.js`, `app/server/lib/cuentas-locales.js`, `deploy/nube/puerta.mjs`, `deploy/nube/motor.mjs`, `app/herramientas/probar-limites.mjs`

**Hecho cuando.**
- CUANDO un desconocido agota el límite con un correo EL SISTEMA DEBE dejar entrar a otra persona y a ese correo desde otra dirección
- CUANDO llega una dirección falsa en una cabecera EL SISTEMA DEBE ignorarla
- CUANDO se pasa el límite EL SISTEMA DEBE responder 429 con Retry-After

**Verificar** (cada comando debe salir 0):
```bash
node app/herramientas/probar-limites.mjs
node app/herramientas/probar-acceso.mjs
node --test app/herramientas/probar-nube.mjs
node app/herramientas/probar-rutas-variantes.mjs
node app/herramientas/probar-permisos.mjs
node app/herramientas/probar-cabeceras.mjs
```

**Checkpoint.**
```bash
git add app/server/lib/acceso.js app/server/lib/cuentas-locales.js deploy/nube/puerta.mjs deploy/nube/motor.mjs app/herramientas/probar-limites.mjs && git commit -m "[AG-plataforma] T07: Límite de intentos por persona" && git tag mp-T07
```
Punto de retorno si la siguiente tarea sale mal: `mp-T06`.

### T08 · Generar en la nube sin archivo .env
Ola 4 · depende de T01, T07 · módulo nube · requisitos NUBE-001

**Hacer.** Con KADS_NUBE=1 y sin .env, cargarEnv sigue con las variables del entorno. Fuera de la nube no cambia nada. La prueba de Docker deja de escribir un .env y usa claves falsas en el entorno.
Archivos: `produccion/config.js`, `app/herramientas/probar-nube-sin-env.mjs`, `.github/workflows/probar-nube.yml`, `app/herramientas/prueba-humo.mjs`

**Hecho cuando.**
- CUANDO la app corre en la nube sin .env y con claves en el entorno EL SISTEMA DEBE producir un anuncio simulado hasta el MP4
- CUANDO falta una clave en la nube EL SISTEMA DEBE decir cuál falta y que se pone en Vercel
- CUANDO falta .env en la Mac EL SISTEMA DEBE mostrar el mensaje de hoy

**Verificar** (cada comando debe salir 0):
```bash
node app/herramientas/probar-nube-sin-env.mjs
npm run probar -- rapido
```

**Checkpoint.**
```bash
git add produccion/config.js app/herramientas/probar-nube-sin-env.mjs .github/workflows/probar-nube.yml app/herramientas/prueba-humo.mjs && git commit -m "[AG-motor-produccion] T08: Generar en la nube sin archivo .env" && git tag mp-T08
```
Punto de retorno si la siguiente tarea sale mal: `mp-T07`.

### T09 · Ajustes dice la verdad en la nube
Ola 4 · depende de T07 · módulo nube · requisitos NUBE-002

**Hacer.** En la nube, Conexiones muestra qué claves hay y que se cambian en Vercel, sin campo para escribirlas. Crear ErrorDeCarga (DESIGN.md) y usarla en las dos pantallas. Las fechas de Guardado se conectan en la tarea de avisos.
Archivos: `app/server/rutas/claves.js`, `app/src/componentes/ErrorDeCarga.jsx`, `app/src/pantallas/ajustes/Conexiones.jsx`, `app/src/pantallas/ajustes/Guardado.jsx`, `app/herramientas/probar-ajustes-nube.mjs`

**Hecho cuando.**
- CUANDO se intenta guardar una clave en la nube EL SISTEMA DEBE responder 409 CLAVES_EN_VERCEL sin crear .env
- CUANDO se abre Conexiones en la nube EL SISTEMA DEBE mostrar cuáles claves existen, nunca su valor
- CUANDO se guarda una clave en la Mac EL SISTEMA DEBE funcionar como hoy

**Verificar** (cada comando debe salir 0):
```bash
node app/herramientas/probar-ajustes-nube.mjs
node app/herramientas/probar-voz-cliente.mjs
```

**Checkpoint.**
```bash
git add app/server/rutas/claves.js app/src/componentes/ErrorDeCarga.jsx app/src/pantallas/ajustes/Conexiones.jsx app/src/pantallas/ajustes/Guardado.jsx app/herramientas/probar-ajustes-nube.mjs && git commit -m "[AG-plataforma] T09: Ajustes dice la verdad en la nube" && git tag mp-T09
```
Punto de retorno si la siguiente tarea sale mal: `mp-T08`.

### T10 · La IA de textos recibe solo lo que necesita
Ola 4 · depende de T04, T07 · módulo nube · requisitos NUBE-003

**Hacer.** Cambiar la lista de prohibidas por una lista permitida (sistema, ruta, carpeta de usuario, idioma, proxy si hace falta y la configuración de cada IA). Vale para Claude y Codex, en la Mac y en la nube.
Archivos: `app/server/lib/claude.js`, `app/server/lib/codex-rutas.js`, `app/herramientas/probar-entorno-ia.mjs`

**Hecho cuando.**
- CUANDO la app tiene claves marcadas de 5 proveedores EL SISTEMA DEBE abrir la IA sin ninguna de ellas
- CUANDO se abre una sesión normal EL SISTEMA DEBE encontrar su programa y su cuenta como hoy
- CUANDO una tarea pide una variable extra EL SISTEMA DEBE pasarla solo si el código la nombra

**Verificar** (cada comando debe salir 0):
```bash
node app/herramientas/probar-entorno-ia.mjs
node app/herramientas/probar-codex.mjs
npm run probar -- rapido
```

**Checkpoint.**
```bash
git add app/server/lib/claude.js app/server/lib/codex-rutas.js app/herramientas/probar-entorno-ia.mjs && git commit -m "[AG-plataforma] T10: La IA de textos recibe solo lo que necesita" && git tag mp-T10
```
Punto de retorno si la siguiente tarea sale mal: `mp-T09`.

### T11 · Respaldo que baja una vez y sube primero lo liviano
Ola 4 · depende de T07 · módulo nube · requisitos NUBE-004, NUBE-005

**Hacer.** Restaurar en una carpeta aparte: bajar cada bloque una vez, comprobarlo y cambiar todo al final. Al guardar, publicar primero los archivos de menos de 1 MB y los grandes en la versión siguiente. Contar GB y tiempo.
Archivos: `deploy/nube/estado.mjs`, `app/herramientas/probar-nube-respaldo.mjs`

**Hecho cuando.**
- CUANDO se restaura EL SISTEMA DEBE pedir cada bloque una sola vez
- CUANDO un bloque llega dañado EL SISTEMA DEBE dejar los datos anteriores sin cambios
- CUANDO se respalda un video de 500 MB y cambia un archivo pequeño EL SISTEMA DEBE publicar el pequeño en 10 segundos o menos

**Verificar** (cada comando debe salir 0):
```bash
node --test app/herramientas/probar-nube-respaldo.mjs
node --test app/herramientas/probar-nube.mjs
```

**Checkpoint.**
```bash
git add deploy/nube/estado.mjs app/herramientas/probar-nube-respaldo.mjs && git commit -m "[AG-plataforma] T11: Respaldo que baja una vez y sube primero lo liviano" && git tag mp-T11
```
Punto de retorno si la siguiente tarea sale mal: `mp-T10`.

### T12 · SQL nuevo para el estado del motor
Ola 4 · depende de T07 · módulo nube · requisitos NUBE-007, NUBE-010, NUBE-015

**Hacer.** Crear las columnas y funciones de datos.md. Solo agrega y se puede correr dos veces. Todo cerrado a personas y abierto a la llave de servicio.
Archivos: `deploy/supabase-motor-2.sql`, `app/herramientas/probar-permisos-sql.mjs`

**Hecho cuando.**
- CUANDO se corre dos veces sobre los tres SQL actuales EL SISTEMA DEBE terminar sin error y sin cambiar datos
- CUANDO un anónimo, un empleado o el dueño intenta leer, crear, cambiar o borrar EL SISTEMA DEBE rechazarlo en todas las tablas
- CUANDO un motor sin el turno intenta anotar su estado EL SISTEMA DEBE ignorarlo

**Verificar** (cada comando debe salir 0):
```bash
npm install --prefix /tmp/kads-sql @electric-sql/pglite@0.6.1 --no-audit --no-fund && PGLITE_PACKAGE_PATH=/tmp/kads-sql/node_modules/@electric-sql/pglite node app/herramientas/probar-permisos-sql.mjs
```

**Checkpoint.**
```bash
git add deploy/supabase-motor-2.sql app/herramientas/probar-permisos-sql.mjs && git commit -m "[AG-plataforma] T12: SQL nuevo para el estado del motor" && git tag mp-T12
```
Punto de retorno si la siguiente tarea sale mal: `mp-T11`.

### T13 · Páginas ajenas en un navegador protegido
Ola 5 · depende de T03, T07 · módulo nube · requisitos PRE-009

**Hacer.** Páginas ajenas sin --no-sandbox y con la red de Chrome pasando por un proxy local que usa descarga-segura.js, también en redirecciones, scripts y subrecursos. Al arrancar en la nube, comprobar si Chrome abre protegido; si no, cerrar esas funciones con FUNCION_CERRADA_EN_NUBE. En rutas/landings.js, decidir los archivos internos de una plantilla sobre la ruta ya resuelta. El armado de videos propios no cambia.
Archivos: `app/server/lib/landings/navegador.js`, `app/server/lib/landings/medir.js`, `app/server/lib/landings/capturas.js`, `app/server/rutas/landings.js`, `app/herramientas/probar-navegador-protegido.mjs`

**Hecho cuando.**
- CUANDO se abre una página ajena en Mac o Windows EL SISTEMA DEBE arrancar Chrome sin --no-sandbox
- CUANDO una página ajena pide o redirige a una dirección interna EL SISTEMA DEBE impedir que Chrome llegue a ella
- CUANDO la nube no admite la protección y se pide clonar EL SISTEMA DEBE responder 409 FUNCION_CERRADA_EN_NUBE sin abrir nada
- CUANDO se clona una página en la Mac EL SISTEMA DEBE dar el mismo resultado que hoy
- CUANDO se pide un archivo interno de una plantilla con %2F en la ruta EL SISTEMA DEBE responder 404

**Verificar** (cada comando debe salir 0):
```bash
node app/herramientas/probar-navegador-protegido.mjs
node app/herramientas/probar-capturas-landing.mjs
node app/herramientas/probar-clonar-aislado.mjs
```

**Checkpoint.**
```bash
git add app/server/lib/landings/navegador.js app/server/lib/landings/medir.js app/server/lib/landings/capturas.js app/server/rutas/landings.js app/herramientas/probar-navegador-protegido.mjs && git commit -m "[AG-ventas] T13: Páginas ajenas en un navegador protegido" && git tag mp-T13
```
Punto de retorno si la siguiente tarea sale mal: `mp-T12`.

### T14 · Marca antes de cada imagen de pago
Ola 5 · depende de T08, T11 · módulo nube · requisitos NUBE-005

**Hacer.** Escribir la marca de datos.md antes de crear la tarea y esperar a que el respaldo sea posterior a ella, solo en la nube: en la Mac nada cambia. Marca sin número al volver: «Por revisar», sin repetir. Vale para todo lo que pasa por kie-client. La voz y la música van en la etapa de video. En motor.mjs: crearEstado con segundoPlano, vaciar() al apagar y actualizar, y cubreDesde para saber si la marca ya quedó guardada.
Archivos: `produccion/marca-pedido.js`, `produccion/kie-client.js`, `deploy/nube/motor.mjs`, `app/herramientas/probar-marca-pedido.mjs`

**Hecho cuando.**
- CUANDO el motor se cierra con una imagen en camino EL SISTEMA DEBE retomarla al volver con un solo cobro simulado
- CUANDO el corte ocurre entre la marca y el número EL SISTEMA DEBE dejarlo «Por revisar» y no pedirlo otra vez
- CUANDO la marca no queda respaldada en 30 segundos EL SISTEMA DEBE no hacer el pedido y decirlo
- CUANDO corre en la Mac EL SISTEMA DEBE pedir, reintentar y repetir igual que hoy, sin dejar piezas bloqueadas
- CUANDO falla antes de mandar el pedido, como sin clave, EL SISTEMA DEBE no dejar marca

**Verificar** (cada comando debe salir 0):
```bash
node app/herramientas/probar-marca-pedido.mjs
node app/herramientas/probar-limites.mjs
npm run probar -- rapido
```

**Checkpoint.**
```bash
git add produccion/marca-pedido.js produccion/kie-client.js deploy/nube/motor.mjs app/herramientas/probar-marca-pedido.mjs && git commit -m "[AG-motor-produccion] T14: Marca antes de cada imagen de pago" && git tag mp-T14
```
Punto de retorno si la siguiente tarea sale mal: `mp-T13`.

### T15 · Copia en disco, comprobada
Ola 5 · depende de T11, T12 · módulo nube · requisitos NUBE-010

**Hacer.** Comando copiar-nube: pide las claves sin mostrarlas, baja el respaldo vigente, comprueba que abre y anota la fecha. Y restaurar desde esa copia sin internet. Al importar desde la Mac, anotar también el peso con kads_motor_medir antes de soltar el turno.
Archivos: `deploy/nube/respaldo.mjs`, `app/herramientas/probar-copia-nube.mjs`

**Hecho cuando.**
- CUANDO la copia termina EL SISTEMA DEBE anotar la fecha y salir con 0
- CUANDO se restaura sin internet en una carpeta vacía EL SISTEMA DEBE dejar los archivos iguales uno a uno
- CUANDO falta un bloque o la llave no es correcta EL SISTEMA DEBE salir con 1 sin anotar fecha

**Verificar** (cada comando debe salir 0):
```bash
node app/herramientas/probar-copia-nube.mjs
node --test app/herramientas/probar-nube.mjs
```

**Checkpoint.**
```bash
git add deploy/nube/respaldo.mjs app/herramientas/probar-copia-nube.mjs && git commit -m "[AG-datos-guardado] T15: Copia en disco, comprobada" && git tag mp-T15
```
Punto de retorno si la siguiente tarea sale mal: `mp-T14`.

### T16 · Secciones apagadas hasta que llegue su etapa
Ola 5 · depende de T05, T07 · módulo nube · requisitos NUBE-012, NUBE-014

**Hacer.** En la nube, KADS_ETAPA (1 a 5, sin valor = 1) decide qué secciones existen, con el mapa de specs/nube.md en app/compartido/permisos.js. Lo cerrado se niega a todos, también al dueño; un dato que comparten varias secciones se lee si una está abierta. Las de IA de textos son solo del dueño. /api/acceso/yo informa la etapa. En acceso.js no tocar la página de entrar.
Archivos: `app/server/lib/permisos.js`, `app/compartido/permisos.js`, `app/server/lib/acceso.js`, `deploy/nube/puerta.mjs`, `app/herramientas/probar-etapas.mjs`

**Hecho cuando.**
- CUANDO el dueño pide una sección de una etapa posterior en la nube EL SISTEMA DEBE responder 403 SECCION_SIN_ABRIR
- CUANDO un empleado con imágenes marcada entra en la nube EL SISTEMA DEBE responder 403 SOLO_DUENO_EN_NUBE
- CUANDO KADS_ETAPA falta o no es válida EL SISTEMA DEBE abrir solo la etapa 1
- CUANDO alguien llama al conector de Claude antes de la etapa 5 EL SISTEMA DEBE responder 404, aunque la clave sea buena
- CUANDO corre en la Mac EL SISTEMA DEBE no cambiar nada

**Verificar** (cada comando debe salir 0):
```bash
node app/herramientas/probar-etapas.mjs
node app/herramientas/probar-permisos.mjs
node app/herramientas/probar-rutas-variantes.mjs
node app/herramientas/probar-acceso.mjs
```

**Checkpoint.**
```bash
git add app/server/lib/permisos.js app/compartido/permisos.js app/server/lib/acceso.js deploy/nube/puerta.mjs app/herramientas/probar-etapas.mjs && git commit -m "[AG-plataforma] T16: Secciones apagadas hasta que llegue su etapa" && git tag mp-T16
```
Punto de retorno si la siguiente tarea sale mal: `mp-T15`.

### T17 · Descargas seguras en imágenes y tiendas
Ola 5 · depende de T03 · módulo seguridad · requisitos PRE-002

**Hacer.** Pasar por descarga-segura.js products.json de una tienda y las estructuras de imagen. Agregar al cliente la opción permitirSalto, que revisa cada redirección contra la lista de sitios permitidos. Los medios de ganadores van en T33, porque sirven video por partes.
Archivos: `app/server/lib/shopify/trabajos.js`, `app/server/lib/imagen-ads/estructuras.js`, `app/server/lib/descarga-segura.js`, `app/herramientas/probar-descarga-segura.mjs`, `app/herramientas/probar-descargas-restantes.mjs`

**Hecho cuando.**
- CUANDO la dirección o su redirección es interna EL SISTEMA DEBE rechazarla con DIRECCION_NO_PERMITIDA
- CUANDO la dirección es pública EL SISTEMA DEBE traer lo mismo que hoy
- CUANDO la descarga falla por otra causa EL SISTEMA DEBE mostrar el mensaje de hoy

**Verificar** (cada comando debe salir 0):
```bash
node app/herramientas/probar-descargas-restantes.mjs
node app/herramientas/probar-shopify.mjs
node app/herramientas/probar-imagen-ads.mjs
```

**Checkpoint.**
```bash
git add app/server/lib/shopify/trabajos.js app/server/lib/imagen-ads/estructuras.js app/server/lib/descarga-segura.js app/herramientas/probar-descarga-segura.mjs app/herramientas/probar-descargas-restantes.mjs && git commit -m "[AG-ventas] T17: Descargas seguras en imágenes y tiendas" && git tag mp-T17
```
Punto de retorno si la siguiente tarea sale mal: `mp-T16`.

### T18 · Saber si el motor está apagado, preparándose o falló
Ola 6 · depende de T12, T14 · módulo nube · requisitos NUBE-007, NUBE-008

**Hacer.** Ruta /api/nube/estado y página con tres mensajes (api.md, DESIGN.md). El motor anota su fase y su peso, y responde /vida desde que arranca. Configurar la revisión de Vercel con los valores de api.md. Anotar preparando apenas toma el turno. Con 2 o más fallas seguidas (columna fallas) mostrar falla. Un error al guardar no debe impedir que el motor suelte el turno y salga.
Archivos: `deploy/nube/puerta.mjs`, `deploy/nube/motor.mjs`, `deploy/nube/pagina-estado.mjs`, `vercel.json`, `app/herramientas/probar-estado-motor.mjs`

**Hecho cuando.**
- CUANDO el motor se apaga en orden EL SISTEMA DEBE mostrar apagado y no volver a consultar
- CUANDO está restaurando EL SISTEMA DEBE mostrar que se prepara y responder bien la revisión de vida
- CUANDO se cierra a la fuerza EL SISTEMA DEBE mostrar la falla
- CUANDO su ciclo se detiene más de un minuto EL SISTEMA DEBE responder 503 en /vida

**Verificar** (cada comando debe salir 0):
```bash
node app/herramientas/probar-estado-motor.mjs
node --test app/herramientas/probar-nube.mjs
node app/herramientas/probar-marca-pedido.mjs
node app/herramientas/probar-limites.mjs
node app/herramientas/probar-cabeceras.mjs
```

**Checkpoint.**
```bash
git add deploy/nube/puerta.mjs deploy/nube/motor.mjs deploy/nube/pagina-estado.mjs vercel.json app/herramientas/probar-estado-motor.mjs && git commit -m "[AG-plataforma] T18: Saber si el motor está apagado, preparándose o falló" && git tag mp-T18
```
Punto de retorno si la siguiente tarea sale mal: `mp-T17`.

### T19 · El menú muestra solo lo abierto
Ola 6 · depende de T16 · módulo nube · requisitos NUBE-012, NUBE-014

**Hacer.** En la nube, ocultar del menú y de Inicio las secciones cerradas; si alguien llega por un enlace, mostrar el texto de EXPERIENCE.md. Usuarios marca «Solo tú» y «Etapa N». En la Mac todo sigue igual.
Archivos: `app/src/marco/MenuLateral.jsx`, `app/src/App.jsx`, `app/src/datos/cuenta.js`, `app/src/pantallas/usuarios/index.jsx`, `app/herramientas/probar-menu-etapas.mjs`

**Hecho cuando.**
- CUANDO la nube está en etapa 2 EL SISTEMA DEBE mostrar en el menú las secciones de las etapas 1 y 2, y ninguna otra
- CUANDO se abre el enlace de una sección cerrada EL SISTEMA DEBE decir que todavía no está abierta, sin pantalla en blanco
- CUANDO la etapa no se puede leer EL SISTEMA DEBE mostrar solo la etapa 1
- CUANDO corre en la Mac EL SISTEMA DEBE mostrar el menú completo

**Verificar** (cada comando debe salir 0):
```bash
node app/herramientas/probar-menu-etapas.mjs
npm run build --prefix app
```

**Checkpoint.**
```bash
git add app/src/marco/MenuLateral.jsx app/src/App.jsx app/src/datos/cuenta.js app/src/pantallas/usuarios/index.jsx app/herramientas/probar-menu-etapas.mjs && git commit -m "[AG-diseno] T19: El menú muestra solo lo abierto" && git tag mp-T19
```
Punto de retorno si la siguiente tarea sale mal: `mp-T18`.

### T20 · Ver y resolver imágenes «Por revisar»
Ola 6 · depende de T14 · módulo nube · requisitos NUBE-005

**Hacer.** En el lote, mostrar la pieza con marca sin número y el texto de EXPERIENCE.md. La persona elige «Ya está, buscarla» o «Pedirla otra vez», que muestra el costo y pide el sí. Si el estado vive en otro archivo, detenerse y reportar.
Archivos: `app/server/rutas/imagen-ads.js`, `app/src/pantallas/imagenes-lote/Variacion.jsx`, `app/src/pantallas/imagenes-lote/Avance.jsx`, `app/herramientas/probar-imagen-por-revisar.mjs`, `produccion/generar-imagen-ads.js`

**Hecho cuando.**
- CUANDO una imagen queda con marca sin número EL SISTEMA DEBE mostrarla «Por revisar»
- CUANDO se elige pedirla otra vez EL SISTEMA DEBE mostrar el costo y esperar el sí
- CUANDO nadie decide EL SISTEMA DEBE terminar las demás y no cobrar esa
- CUANDO la búsqueda en el proveedor falla EL SISTEMA DEBE decirlo y mantener «Por revisar»

**Verificar** (cada comando debe salir 0):
```bash
node app/herramientas/probar-imagen-por-revisar.mjs
node app/herramientas/probar-imagen-ads.mjs
npm run build --prefix app
```

**Checkpoint.**
```bash
git add app/server/rutas/imagen-ads.js app/src/pantallas/imagenes-lote/Variacion.jsx app/src/pantallas/imagenes-lote/Avance.jsx app/herramientas/probar-imagen-por-revisar.mjs produccion/generar-imagen-ads.js && git commit -m "[AG-imagenes] T20: Ver y resolver imágenes «Por revisar»" && git tag mp-T20
```
Punto de retorno si la siguiente tarea sale mal: `mp-T19`.

### T51 · Las pantallas abiertas no piden lo que está cerrado
Ola 6 · depende de T16 · módulo nube · requisitos NUBE-012

**Hacer.** En la nube, los datos de una sección cerrada no se piden ni se consultan en bucle: un solo lugar en datos/api.js los da por vacíos y cerrados, sin error. Ocultar «De un video» y el botón de investigar en Anuncios de imagen, y lo de publicar en Shopify en Landings, hasta su etapa. En la Mac no cambia nada.
Archivos: `app/src/datos/api.js`, `app/src/pantallas/imagenes/Formulario.jsx`, `app/src/pantallas/imagenes/FormularioAgente.jsx`, `app/src/pantallas/landings/index.jsx`, `app/herramientas/probar-pedidos-cerrados.mjs`

**Hecho cuando.**
- CUANDO se recorre Inicio, Productos, Biblioteca, imagen y landing en su etapa EL SISTEMA DEBE no recibir ningún 403 por sección cerrada
- CUANDO una función está cerrada EL SISTEMA DEBE ocultar su botón o decir que aún no está abierta
- CUANDO un pedido abierto falla de verdad EL SISTEMA DEBE mostrar el error, no un vacío
- CUANDO corre en la Mac EL SISTEMA DEBE pedir todo como hoy

**Verificar** (cada comando debe salir 0):
```bash
node app/herramientas/probar-pedidos-cerrados.mjs
npm run build --prefix app
```

**Checkpoint.**
```bash
git add app/src/datos/api.js app/src/pantallas/imagenes/Formulario.jsx app/src/pantallas/imagenes/FormularioAgente.jsx app/src/pantallas/landings/index.jsx app/herramientas/probar-pedidos-cerrados.mjs && git commit -m "[AG-diseno] T51: Las pantallas abiertas no piden lo que está cerrado" && git tag mp-T51
```
Punto de retorno si la siguiente tarea sale mal: `mp-T20`.

### T52 · Nada corre solo en la nube antes de su etapa
Ola 6 · depende de T14, T16 · módulo nube · requisitos NUBE-005, NUBE-011, NUBE-012

**Hacer.** En la nube, cada tarea que arranca sola mira antes si su sección está abierta: retomar videos, guiones, fichas, editor y lotes de imágenes; vigilancia de investigación; seguimiento de la Oficina; Telegram; portadas; Fábrica. También lo que se retoma al abrir una pantalla, como GET …/rehacer. Un trabajo que vino a medias de la Mac queda en pausa y el dueño decide, porque la Mac podría seguirlo también. Una función común en tareas-automaticas.js. En la Mac no cambia nada.
Archivos: `app/server/lib/tareas-automaticas.js`, `app/server/index.js`, `app/server/rutas/*.js`, `app/server/lib/*.js`, `app/herramientas/probar-automaticas-nube.mjs`

**Hecho cuando.**
- CUANDO el motor arranca en la nube en etapa 1 con un video a medias EL SISTEMA DEBE no pedir nada a ningún proveedor ni a la IA
- CUANDO se abre la etapa de una sección EL SISTEMA DEBE volver a correr solo sus tareas
- CUANDO un trabajo en marcha se importó de la Mac EL SISTEMA DEBE dejarlo en pausa hasta que el dueño lo continúe
- CUANDO se agrega una tarea automática nueva sin declarar su sección EL SISTEMA DEBE fallar la prueba
- CUANDO corre en la Mac EL SISTEMA DEBE retomar todo como hoy
- CUANDO alguien abre la pantalla de un trabajo importado en pausa EL SISTEMA DEBE no retomarlo por abrirla

**Verificar** (cada comando debe salir 0):
```bash
node app/herramientas/probar-automaticas-nube.mjs
npm run probar -- rapido
```

**Checkpoint.**
```bash
git add app/server app/herramientas/probar-automaticas-nube.mjs && git commit -m "[AG-motor-produccion] T52: Nada corre solo en la nube antes de su etapa" && git tag mp-T52
```
Punto de retorno si la siguiente tarea sale mal: `mp-T51`.

### T21 · La nube se actualiza solo cuando se pide
Ola 7 · depende de T18 · módulo nube · requisitos NUBE-009

**Hacer.** Apagar los despliegues automáticos. Con trabajos en curso, «Actualizar» deja de aceptar generaciones, cuenta las que faltan y publica al terminar; se puede cancelar. Lo del enlace de despliegue se confirma en la etapa 1.
Archivos: `vercel.json`, `deploy/nube/puerta.mjs`, `deploy/nube/motor.mjs`, `app/src/marco/Actualizaciones.jsx`, `app/herramientas/probar-actualizar-nube.mjs`

**Hecho cuando.**
- CUANDO se pide actualizar con un video en marcha EL SISTEMA DEBE responder 202 y publicar al terminar
- CUANDO alguien pide otra generación mientras espera EL SISTEMA DEBE rechazarla y decir por qué
- CUANDO se cancela EL SISTEMA DEBE volver a aceptar generaciones
- CUANDO el enlace de despliegue falla EL SISTEMA DEBE decirlo y seguir funcionando

**Verificar** (cada comando debe salir 0):
```bash
node app/herramientas/probar-actualizar-nube.mjs
node --test app/herramientas/probar-nube.mjs
node app/herramientas/probar-estado-motor.mjs
node app/herramientas/probar-marca-pedido.mjs
node app/herramientas/probar-limites.mjs
```

**Checkpoint.**
```bash
git add vercel.json deploy/nube/puerta.mjs deploy/nube/motor.mjs app/src/marco/Actualizaciones.jsx app/herramientas/probar-actualizar-nube.mjs && git commit -m "[AG-plataforma] T21: La nube se actualiza solo cuando se pide" && git tag mp-T21
```
Punto de retorno si la siguiente tarea sale mal: `mp-T52`.

### T22 · Avisos de la nube en Inicio y Guardado
Ola 7 · depende de T09, T15, T18 · módulo nube · requisitos NUBE-002, NUBE-010, NUBE-015

**Hacer.** Leer /api/nube/estado solo en la nube. Avisos al dueño: más de 7 días sin copia y más de 4 GB activos. Guardado muestra el último respaldo y la última copia.
Archivos: `app/src/datos/nube.js`, `app/src/pantallas/inicio/AvisosNube.jsx`, `app/src/pantallas/inicio/index.jsx`, `app/src/pantallas/ajustes/Guardado.jsx`, `app/herramientas/probar-avisos-nube.mjs`

**Hecho cuando.**
- CUANDO pasan 8 días sin copia EL SISTEMA DEBE avisar al dueño en Inicio
- CUANDO hay 4,1 GB activos EL SISTEMA DEBE avisar, y con 3,9 no
- CUANDO el estado no carga EL SISTEMA DEBE decirlo sin ocultar Inicio
- CUANDO corre en la Mac EL SISTEMA DEBE no pedir esa ruta ni mostrar nada

**Verificar** (cada comando debe salir 0):
```bash
node app/herramientas/probar-avisos-nube.mjs
npm run build --prefix app
```

**Checkpoint.**
```bash
git add app/src/datos/nube.js app/src/pantallas/inicio/AvisosNube.jsx app/src/pantallas/inicio/index.jsx app/src/pantallas/ajustes/Guardado.jsx app/herramientas/probar-avisos-nube.mjs && git commit -m "[AG-datos-guardado] T22: Avisos de la nube en Inicio y Guardado" && git tag mp-T22
```
Punto de retorno si la siguiente tarea sale mal: `mp-T21`.

### T23 · Guía al día con el límite de gasto
Ola 7 · depende de T18 · módulo nube · requisitos NUBE-011, NUBE-016

**Hacer.** Corregir la guía: topes primero, descontando lo que gasten los otros proyectos de Vercel; organización de Supabase sin otro proyecto activo, máquina Basic, cuatro SQL, 90 a 100 horas, copia semanal, reanudar el proyecto cada mes si se pausó. Quitar lo de dejarlo siempre encendido. La prueba vigila vercel.json.
Archivos: `deploy/VERCEL-PRO-PASO-A-PASO.md`, `app/herramientas/probar-presupuesto.mjs`

**Hecho cuando.**
- CUANDO vercel.json pide más de 8 GB, otra región o un servicio nuevo EL SISTEMA DEBE fallar la prueba y decir cuál
- CUANDO alguien sigue la guía EL SISTEMA DEBE encontrar los dos topes antes de crear o encender nada
- CUANDO la organización de Supabase ya tiene otro proyecto activo, o los demás de Vercel gastan más de 8 USD EL SISTEMA DEBE encontrar la orden de detenerse y avisar

**Verificar** (cada comando debe salir 0):
```bash
node app/herramientas/probar-presupuesto.mjs
```

**Checkpoint.**
```bash
git add deploy/VERCEL-PRO-PASO-A-PASO.md app/herramientas/probar-presupuesto.mjs && git commit -m "[AG-plataforma] T23: Guía al día con el límite de gasto" && git tag mp-T23
```
Punto de retorno si la siguiente tarea sale mal: `mp-T22`.

### T53 · El editor de imágenes tampoco paga dos veces
Ola 7 · depende de T14, T20 · módulo nube · requisitos NUBE-005

**Hacer.** El editor pide la zona editada sin huella, así que no deja marca. Calcular la huella con el recorte, las referencias, el pedido y el modelo, y pasarla a generarImagen. Un pedido sin número queda «Por revisar», con el mismo aviso del lote.
Archivos: `app/server/lib/imagen-ads/editor.js`, `app/herramientas/probar-marca-editor.mjs`

**Hecho cuando.**
- CUANDO el motor muere editando una imagen EL SISTEMA DEBE dejarla «Por revisar» y no pedirla otra vez
- CUANDO se repite la misma edición con el pedido ya hecho EL SISTEMA DEBE retomarlo por su número
- CUANDO la persona cambia el pedido EL SISTEMA DEBE tratarlo como una edición nueva

**Verificar** (cada comando debe salir 0):
```bash
node app/herramientas/probar-marca-editor.mjs
node app/herramientas/probar-imagen-ads.mjs
```

**Checkpoint.**
```bash
git add app/server/lib/imagen-ads/editor.js app/herramientas/probar-marca-editor.mjs && git commit -m "[AG-imagenes] T53: El editor de imágenes tampoco paga dos veces" && git tag mp-T53
```
Punto de retorno si la siguiente tarea sale mal: `mp-T23`.

### T54 · Kads cabe en el plan gratis de Supabase
Ola 7 · depende de T21, T22, T23 · módulo nube · requisitos NUBE-015, NUBE-016

**Hacer.** Adaptar a D-071 y D-072. Guía: organización gratis aparte, sin Micro ni tope de gasto, archivos de 50 MB, qué hacer si el proyecto se pausa. Importar solo los productos (D-074), dejando la puerta para elegir más después, mostrando el peso antes de subir y sin las copias de GitHub (.anuncios-github y su caché). Límite de subida de 50 MB con mensaje claro. Avisos de peso en 700 MB, no en 4 GB. Borrar pronto las entregas temporales y las respuestas ya leídas. Medir cuánto descarga el motor encendido sin uso y al arrancar, y bajar ese gasto.
Archivos: `deploy/VERCEL-PRO-PASO-A-PASO.md`, `app/herramientas/probar-presupuesto.mjs`, `deploy/nube/respaldo.mjs`, `deploy/nube/motor.mjs`, `deploy/nube/puerta.mjs`, `deploy/supabase-motor.sql`, `app/herramientas/probar-plan-gratis.mjs`, `app/src/pantallas/inicio/AvisosNube.jsx`, `app/src/datos/nube.js`, `app/public/kads-nube.js`, `deploy/nube/estado.mjs`, `deploy/nube/comun.mjs`, `app/herramientas/probar-avisos-nube.mjs`, `app/herramientas/probar-nube.mjs`, `app/herramientas/probar-nube-cliente.mjs`, `app/herramientas/probar-nube-respaldo.mjs`, `app/herramientas/probar-limites.mjs`

**Hecho cuando.**
- CUANDO la selección pesa más de 700 MB EL SISTEMA DEBE no subir nada y decir cuánto sobra
- CUANDO alguien sube un archivo de más de 50 MB EL SISTEMA DEBE rechazarlo antes de enviarlo y decir el límite
- CUANDO una entrega temporal ya se leyó EL SISTEMA DEBE borrarla en menos de 1 hora
- CUANDO el motor lleva una hora encendido sin uso EL SISTEMA DEBE descargar de Supabase menos de 5 MB

**Verificar** (cada comando debe salir 0):
```bash
node app/herramientas/probar-plan-gratis.mjs
node app/herramientas/probar-presupuesto.mjs
node app/herramientas/probar-avisos-nube.mjs
node app/herramientas/probar-nube.mjs
node app/herramientas/probar-nube-cliente.mjs
node app/herramientas/probar-nube-respaldo.mjs
```

**Checkpoint.**
```bash
git add deploy/VERCEL-PRO-PASO-A-PASO.md app/herramientas/probar-presupuesto.mjs deploy/nube/respaldo.mjs deploy/nube/motor.mjs deploy/nube/puerta.mjs deploy/supabase-motor.sql app/herramientas/probar-plan-gratis.mjs app/src/pantallas/inicio/AvisosNube.jsx app/src/datos/nube.js app/public/kads-nube.js deploy/nube/estado.mjs deploy/nube/comun.mjs app/herramientas/probar-avisos-nube.mjs app/herramientas/probar-nube.mjs app/herramientas/probar-nube-cliente.mjs app/herramientas/probar-nube-respaldo.mjs app/herramientas/probar-limites.mjs && git commit -m "[AG-plataforma] T54: Kads cabe en el plan gratis de Supabase" && git tag mp-T54
```
Punto de retorno si la siguiente tarea sale mal: `mp-T53`.

### T55 · La nube se actualiza sola desde main, sin botón
Ola 7 · depende de T21, T54 · módulo nube · requisitos NUBE-009

**Hacer.** Aplicar D-075 en la nube: quitar git.deploymentEnabled:false de vercel.json (hoy frenaría main), esconder el botón «Actualizar» y dejar de pedir KADS_DEPLOY_HOOK. Conservar de T21 la cuenta de trabajos y el apagado que espera hasta 59 minutos, porque ahora Vercel cambia el motor sin avisar a Kads: decidir y probar qué pasa con un trabajo en marcha cuando llega una versión nueva. Corregir la guía (1.5, 6 y 7) y la spec NUBE-009. La Mac y las copias instaladas siguen con su botón.
Archivos: `vercel.json`, `deploy/nube/motor.mjs`, `deploy/nube/puerta.mjs`, `app/src/marco/Actualizaciones.jsx`, `app/src/marco/BarraArriba.jsx`, `deploy/VERCEL-PRO-PASO-A-PASO.md`, `deploy/VERCEL-SUPABASE.md`, `masterplan/specs/nube.md`, `masterplan/api.md`, `masterplan/seguridad.md`, `app/herramientas/probar-actualizar-nube.mjs`, `app/herramientas/probar-presupuesto.mjs`, `app/herramientas/probar-nube.mjs`, `app/herramientas/probar-limites.mjs`, `app/src/datos/cuenta.js`, `app/src/marco/actualizaciones.css`, `app/herramientas/probar-estado-motor.mjs`, `app/herramientas/probar-rutas-variantes.mjs`, `app/herramientas/probar-avisos-actualizaciones-ui.mjs`, `app/herramientas/probar-todo.mjs`, `masterplan/EXPERIENCE.md`, `masterplan/arquitectura.md`

**Hecho cuando.**
- CUANDO se fusiona en main EL SISTEMA DEBE publicar la nube sin que nadie pulse nada
- CUANDO se sube una rama AG EL SISTEMA DEBE no compilar
- CUANDO llega una versión nueva con un trabajo pagado en marcha EL SISTEMA DEBE terminarlo o dejarlo «Por revisar», nunca pedirlo dos veces
- CUANDO se abre Kads en la nube EL SISTEMA DEBE no mostrar el botón «Actualizar»
- CUANDO el motor espera un trabajo para apagarse EL SISTEMA DEBE dejar leer, guardar y cancelar, y rechazar solo generaciones nuevas diciendo cuántos trabajos faltan

**Verificar** (cada comando debe salir 0):
```bash
node app/herramientas/probar-actualizar-nube.mjs
node app/herramientas/probar-presupuesto.mjs
node app/herramientas/probar-nube.mjs
node app/herramientas/probar-limites.mjs
```

**Checkpoint.**
```bash
git add vercel.json deploy/nube/motor.mjs deploy/nube/puerta.mjs app/src/marco/Actualizaciones.jsx app/src/marco/BarraArriba.jsx deploy/VERCEL-PRO-PASO-A-PASO.md deploy/VERCEL-SUPABASE.md masterplan/specs/nube.md masterplan/api.md masterplan/seguridad.md app/herramientas/probar-actualizar-nube.mjs app/herramientas/probar-presupuesto.mjs app/herramientas/probar-nube.mjs app/herramientas/probar-limites.mjs app/src/datos/cuenta.js app/src/marco/actualizaciones.css app/herramientas/probar-estado-motor.mjs app/herramientas/probar-rutas-variantes.mjs app/herramientas/probar-avisos-actualizaciones-ui.mjs app/herramientas/probar-todo.mjs masterplan/EXPERIENCE.md masterplan/arquitectura.md && git commit -m "[AG-plataforma] T55: La nube se actualiza sola desde main, sin botón" && git tag mp-T55
```
Punto de retorno si la siguiente tarea sale mal: `mp-T54`.

### T24 · Etapa 1: encender y entrar a Kads en la nube
Ola 8 · depende de T10, T13, T15, T16, T17, T19, T20, T21, T22, T23, T51, T52, T54, T55 · módulo nube · requisitos NUBE-009, NUBE-010, NUBE-011, NUBE-012, NUBE-016

**Hacer.** Con el usuario: él crea cuentas, pone topes y pega claves. Fusionar y publicar solo con su «sí». Crear el proyecto de Supabase en una organización gratis (D-071) con los SQL de deploy/. Importar solo la selección de T54, recorrer Inicio, Productos y Biblioteca, conectar su Claude y su ChatGPT, actualizar, volver atrás, copiar a disco y restaurar. Anotar tiempos, GB y USD. Vercel (D-073): tras fusionar, pasar Ignored Build Step de «No construyas nada» a «Solo producción», publicar a mano la primera vez y después comprobar que main publica sola (D-075).
Archivos: `masterplan/etapas.md`

**Hecho cuando.**
- CUANDO se importa la selección EL SISTEMA DEBE mostrar los mismos productos y lotes elegidos
- CUANDO se actualiza EL SISTEMA DEBE conservar un producto recién creado
- CUANDO alguien manda una dirección falsa en x-real-ip a la puerta publicada EL SISTEMA DEBE usar la dirección verdadera
- CUANDO se vuelve a la versión anterior EL SISTEMA DEBE tardar menos de 30 minutos
- CUANDO falta uno de los dos topes EL SISTEMA DEBE no encender nada
- CUANDO se sube una rama EL SISTEMA DEBE no compilar en Vercel, y CUANDO se fusiona en main EL SISTEMA DEBE publicar la versión nueva

**Verificar** (cada comando debe salir 0):
```bash
grep -qE "^\| 1 \| pasa \|" masterplan/etapas.md
```

**Checkpoint.**
```bash
git add masterplan/etapas.md && git commit -m "[AG-plataforma] T24: Etapa 1: encender y entrar a Kads en la nube" && git tag mp-T24
```
Punto de retorno si la siguiente tarea sale mal: `mp-T55`.

### T25 · Etapa 2: un anuncio de imagen real en la nube
Ola 9 · depende de T24, T53 · módulo nube · requisitos NUBE-001, NUBE-005, NUBE-012

**Hacer.** Poner KADS_ETAPA=2, con el ChatGPT del dueño conectado en Ajustes. El dueño crea un anuncio de imagen de un producto real tras decir «sí». Regenerar una variación y descargar. Apagar y encender el motor y comprobar que ChatGPT sigue conectado. Anotar tiempo, uso del plan de ChatGPT y uso de Vercel. No hace falta clave de kie.
Archivos: `masterplan/etapas.md`

**Hecho cuando.**
- CUANDO el dueño acepta EL SISTEMA DEBE entregar la imagen hecha con su ChatGPT, sin pedirla dos veces ni gastar saldo de kie
- CUANDO se pide Landings o Nuevo anuncio EL SISTEMA DEBE responder que no está abierta
- CUANDO el dueño no acepta EL SISTEMA DEBE no pedir nada al proveedor
- CUANDO el motor se apaga y se enciende EL SISTEMA DEBE conservar la sesión de ChatGPT

**Verificar** (cada comando debe salir 0):
```bash
grep -qE "^\| 2 \| pasa \|" masterplan/etapas.md
```

**Checkpoint.**
```bash
git add masterplan/etapas.md && git commit -m "[AG-plataforma] T25: Etapa 2: un anuncio de imagen real en la nube" && git tag mp-T25
```
Punto de retorno si la siguiente tarea sale mal: `mp-T24`.

### T26 · Etapa 3: una landing real en la nube
Ola 10 · depende de T25 · módulo nube · requisitos NUBE-012, PRE-009

**Hacer.** Poner KADS_ETAPA=3. Hacer una landing desde una investigación importada, con imágenes de la cuenta de ChatGPT del dueño; verla y descargarla. Publicar en Shopify espera a la etapa 5. Comprobar si Chrome protegido abre: si no, clonar páginas ajenas queda cerrado.
Archivos: `masterplan/etapas.md`

**Hecho cuando.**
- CUANDO la landing termina EL SISTEMA DEBE mostrarla y dejarla descargar
- CUANDO Chrome protegido no abre EL SISTEMA DEBE cerrar solo clonar y medir páginas ajenas, y decirlo
- CUANDO ChatGPT no está conectado o llegó a su límite EL SISTEMA DEBE decirlo y conservar lo hecho

**Verificar** (cada comando debe salir 0):
```bash
grep -qE "^\| 3 \| pasa \|" masterplan/etapas.md
```

**Checkpoint.**
```bash
git add masterplan/etapas.md && git commit -m "[AG-plataforma] T26: Etapa 3: una landing real en la nube" && git tag mp-T26
```
Punto de retorno si la siguiente tarea sale mal: `mp-T25`.

### T27 · Un video a la vez, sin quedarse colgado
Ola 11 · depende de T26 · módulo nube · requisitos NUBE-006

**Hacer.** En la nube, la fila de trabajos pesados tiene un lugar. Si el navegador del armado se cierra, terminarlo, reintentar una vez y después mostrar el error.
Archivos: `app/server/lib/colas.js`, `produccion/ensamblar.js`, `app/herramientas/probar-armado-nube.mjs`

**Hecho cuando.**
- CUANDO se piden dos videos en la nube EL SISTEMA DEBE armar el segundo al terminar el primero
- CUANDO el navegador del armado se cierra EL SISTEMA DEBE terminar en menos de 5 minutos en MP4 o en error visible
- CUANDO corre en la Mac EL SISTEMA DEBE conservar los lugares de hoy

**Verificar** (cada comando debe salir 0):
```bash
node app/herramientas/probar-armado-nube.mjs
node app/herramientas/probar-exportar-tramos.mjs
```

**Checkpoint.**
```bash
git add app/server/lib/colas.js produccion/ensamblar.js app/herramientas/probar-armado-nube.mjs && git commit -m "[AG-motor-produccion] T27: Un video a la vez, sin quedarse colgado" && git tag mp-T27
```
Punto de retorno si la siguiente tarea sale mal: `mp-T26`.

### T28 · Marca de pago también para la voz
Ola 11 · depende de T14, T26 · módulo nube · requisitos NUBE-005

**Hacer.** Usar marca-pedido.js en los pedidos de voz de ElevenLabs. Si ya existe el audio, no pedir nada, como hoy.
Archivos: `produccion/elevenlabs-client.js`, `produccion/generar-audio.js`, `app/herramientas/probar-marca-voz.mjs`

**Hecho cuando.**
- CUANDO el motor se cierra mientras se pide la voz EL SISTEMA DEBE dejarla «Por revisar» y no pedirla otra vez sola
- CUANDO el audio ya existe EL SISTEMA DEBE usarlo sin pedir
- CUANDO corre en la Mac EL SISTEMA DEBE dar el mismo resultado que hoy

**Verificar** (cada comando debe salir 0):
```bash
node app/herramientas/probar-marca-voz.mjs
node app/herramientas/probar-voz-auto.mjs
```

**Checkpoint.**
```bash
git add produccion/elevenlabs-client.js produccion/generar-audio.js app/herramientas/probar-marca-voz.mjs && git commit -m "[AG-motor-produccion] T28: Marca de pago también para la voz" && git tag mp-T28
```
Punto de retorno si la siguiente tarea sale mal: `mp-T27`.

### T29 · Marca de pago también para la música
Ola 11 · depende de T14, T26 · módulo nube · requisitos NUBE-005

**Hacer.** Usar marca-pedido.js en los dos pedidos de Suno (generar y extender), que hoy pasan por suno-retomable.js. Mismo comportamiento que imagen y video.
Archivos: `produccion/suno-retomable.js`, `produccion/generar-musica.js`, `produccion/generar-cancion.js`, `app/herramientas/probar-marca-musica.mjs`

**Hecho cuando.**
- CUANDO el motor se cierra con una canción en camino EL SISTEMA DEBE retomarla con un solo cobro simulado
- CUANDO hay marca sin número EL SISTEMA DEBE dejarla «Por revisar» y no pedirla otra vez
- CUANDO corre en la Mac EL SISTEMA DEBE dar el mismo resultado que hoy

**Verificar** (cada comando debe salir 0):
```bash
node app/herramientas/probar-marca-musica.mjs
node app/herramientas/probar-marca-pedido.mjs
```

**Checkpoint.**
```bash
git add produccion/suno-retomable.js produccion/generar-musica.js produccion/generar-cancion.js app/herramientas/probar-marca-musica.mjs && git commit -m "[AG-motor-produccion] T29: Marca de pago también para la música" && git tag mp-T29
```
Punto de retorno si la siguiente tarea sale mal: `mp-T28`.

### T30 · Ver y resolver tomas de video «Por revisar»
Ola 11 · depende de T14, T26 · módulo nube · requisitos NUBE-005

**Hacer.** Mostrar la pieza y el texto de EXPERIENCE.md en Producción y Progreso. La persona elige «Ya está, buscarla» o «Pedirla otra vez», que muestra el costo y pide el sí. Si el estado vive en otro archivo, detenerse y reportar.
Archivos: `app/server/lib/conductor.js`, `app/server/rutas/produccion.js`, `app/src/pantallas/produccion/PanelPieza.jsx`, `app/src/pantallas/tablero/TeNecesitan.jsx`, `app/herramientas/probar-por-revisar.mjs`

**Hecho cuando.**
- CUANDO una pieza queda con marca sin número EL SISTEMA DEBE mostrarla «Por revisar» en las dos pantallas
- CUANDO se elige pedirla otra vez EL SISTEMA DEBE mostrar el costo y esperar el sí
- CUANDO nadie decide EL SISTEMA DEBE dejar detenida solo esa pieza, sin cobrar
- CUANDO la búsqueda en el proveedor falla EL SISTEMA DEBE decirlo y mantener «Por revisar»

**Verificar** (cada comando debe salir 0):
```bash
node app/herramientas/probar-por-revisar.mjs
npm run build --prefix app
```

**Checkpoint.**
```bash
git add app/server/lib/conductor.js app/server/rutas/produccion.js app/src/pantallas/produccion/PanelPieza.jsx app/src/pantallas/tablero/TeNecesitan.jsx app/herramientas/probar-por-revisar.mjs && git commit -m "[AG-motor-produccion] T30: Ver y resolver tomas de video «Por revisar»" && git tag mp-T30
```
Punto de retorno si la siguiente tarea sale mal: `mp-T29`.

### T31 · Aviso de motor encendido sin uso
Ola 11 · depende de T18, T26 · módulo nube · requisitos NUBE-013

**Hacer.** En la nube, contar 2 horas sin generaciones ni cambios; las consultas automáticas no cuentan como uso. Avisar en pantalla y por el Gmail ya integrado, si está configurado. Si notificaciones.js no existe, usar el lugar real de los avisos y reportarlo.
Archivos: `app/server/lib/aviso-sin-uso.js`, `app/server/index.js`, `app/server/lib/notificaciones.js`, `app/herramientas/probar-aviso-sin-uso.mjs`

**Hecho cuando.**
- CUANDO pasan 2 horas sin uso EL SISTEMA DEBE avisar una sola vez
- CUANDO se vuelve a usar y pasan otras 2 horas EL SISTEMA DEBE avisar de nuevo
- CUANDO no hay Gmail o el correo falla EL SISTEMA DEBE avisar solo en pantalla sin detener nada

**Verificar** (cada comando debe salir 0):
```bash
node app/herramientas/probar-aviso-sin-uso.mjs
npm run probar -- rapido
```

**Checkpoint.**
```bash
git add app/server/lib/aviso-sin-uso.js app/server/index.js app/server/lib/notificaciones.js app/herramientas/probar-aviso-sin-uso.mjs && git commit -m "[AG-plataforma] T31: Aviso de motor encendido sin uso" && git tag mp-T31
```
Punto de retorno si la siguiente tarea sale mal: `mp-T30`.

### T32 · Etapa 4: un video real en la nube
Ola 12 · depende de T27, T28, T29, T30, T31 · módulo nube · requisitos NUBE-005, NUBE-006, NUBE-015

**Hacer.** Poner KADS_ETAPA=4. Un video corto de estilo animado con saldo existente y «sí» previo. Mirar la memoria, abrir el MP4 en el celular y medir el encendido. Con los datos, decir cuántos videos caben en las horas del mes.
Archivos: `masterplan/etapas.md`

**Hecho cuando.**
- CUANDO el video termina EL SISTEMA DEBE entregar un MP4 1080x1920 que abre en el celular
- CUANDO la memoria pasa de 7 GB EL SISTEMA DEBE anotar la etapa como no pasada
- CUANDO el encendido tarda más de 10 minutos EL SISTEMA DEBE detenerse y corregir antes de seguir

**Verificar** (cada comando debe salir 0):
```bash
grep -qE "^\| 4 \| pasa \|" masterplan/etapas.md
```

**Checkpoint.**
```bash
git add masterplan/etapas.md && git commit -m "[AG-plataforma] T32: Etapa 4: un video real en la nube" && git tag mp-T32
```
Punto de retorno si la siguiente tarea sale mal: `mp-T31`.

### T33 · Descargas seguras en ganadores, conector y S.E.P
Ola 12 · depende de T26 · módulo seguridad · requisitos PRE-002

**Hacer.** Pasar por descarga-segura.js la imagen de referencia del conector, las miniaturas de S.E.P y los medios de ganadores y de la biblioteca de Meta. Estos últimos sirven video por partes: el cliente necesita entregar la respuesta en vivo y respetar Range. La página siguiente de Meta solo se pide si el sitio es el de Meta.
Archivos: `app/server/lib/conector.js`, `app/server/lib/sep.js`, `app/server/lib/ganadores.js`, `app/server/lib/meta-biblioteca.js`, `app/herramientas/probar-descargas-conector.mjs`

**Hecho cuando.**
- CUANDO el conector recibe una dirección interna EL SISTEMA DEBE rechazarla
- CUANDO la página siguiente apunta a otro sitio EL SISTEMA DEBE no pedirla ni enviar la clave
- CUANDO todo es público EL SISTEMA DEBE funcionar como hoy

**Verificar** (cada comando debe salir 0):
```bash
node app/herramientas/probar-descargas-conector.mjs
node app/herramientas/probar-conector.mjs
node app/herramientas/probar-sep.mjs
```

**Checkpoint.**
```bash
git add app/server/lib/conector.js app/server/lib/sep.js app/server/lib/ganadores.js app/server/lib/meta-biblioteca.js app/herramientas/probar-descargas-conector.mjs && git commit -m "[AG-plataforma] T33: Descargas seguras en ganadores, conector y S.E.P" && git tag mp-T33
```
Punto de retorno si la siguiente tarea sale mal: `mp-T32`.

### T34 · Etapa 5: las demás secciones, una por una
Ola 13 · depende de T32, T33 · módulo nube · requisitos NUBE-012

**Hacer.** Investigación, Embudo, Shopify, Chat de imágenes, Inspiración, S.E.P, Oficina, Sketch y Clonar video, una a la vez, solo con cuentas y saldos que el usuario ya tenga. Lo que pida pagar algo nuevo va a backlog.md y no se abre. La etapa pasa cuando cada sección quedó probada o cerrada con su motivo.
Archivos: `masterplan/etapas.md`

**Hecho cuando.**
- CUANDO una sección pasa su prueba EL SISTEMA DEBE anotarla con fecha y costo
- CUANDO una sección necesita un servicio de pago nuevo EL SISTEMA DEBE dejarla cerrada y avisar al usuario
- CUANDO una sección falla EL SISTEMA DEBE dejarla cerrada sin afectar a las demás

**Verificar** (cada comando debe salir 0):
```bash
grep -qE "^\| 5 \| pasa \|" masterplan/etapas.md
```

**Checkpoint.**
```bash
git add masterplan/etapas.md && git commit -m "[AG-plataforma] T34: Etapa 5: las demás secciones, una por una" && git tag mp-T34
```
Punto de retorno si la siguiente tarea sale mal: `mp-T33`.

### T35 · Revisión automática y reglas de código
Ola 14 · depende de T34 · módulo bases · requisitos BASE-001, BASE-005

**Hacer.** En cada cambio hacia main: lint, typecheck, grupo rápido y armado. El código es JavaScript: typecheck es node --check sobre todos los archivos. Corre solo en Linux para no gastar minutos. Excepciones de hoy congeladas. Publicar exige revisión en verde. Las importaciones prohibidas están en BASE-005.
Archivos: `.github/workflows/pruebas.yml`, `eslint.config.js`, `lint-excepciones.json`, `package*.json`, `app/herramientas/publicar-version.mjs`

**Hecho cuando.**
- CUANDO un cambio trae una falla a propósito EL SISTEMA DEBE quedar en rojo
- CUANDO se intenta publicar una versión sin revisión en verde EL SISTEMA DEBE negarse
- CUANDO aparece un catch vacío o una importación prohibida nuevos EL SISTEMA DEBE fallar el lint
- CUANDO el repositorio no cambia EL SISTEMA DEBE pasar el lint

**Verificar** (cada comando debe salir 0):
```bash
npm run lint
npm run typecheck
npm run probar -- rapido
```

**Checkpoint.**
```bash
git add .github/workflows/pruebas.yml eslint.config.js lint-excepciones.json package*.json app/herramientas/publicar-version.mjs && git commit -m "[AG-plataforma] T35: Revisión automática y reglas de código" && git tag mp-T35
```
Punto de retorno si la siguiente tarea sale mal: `mp-T34`.

### T36 · Errores sueltos registrados y reinicio solo
Ola 14 · depende de T34 · módulo bases · requisitos BASE-002

**Hacer.** Atrapar lo que nadie atrapó, guardarlo en un archivo con límite de tamaño y sin claves ni textos, esperar la escritura en curso y salir con el código que hace reiniciar.
Archivos: `app/server/lib/registro-errores.js`, `app/server/index.js`, `app/inicio/arrancar.mjs`, `app/herramientas/probar-errores-sueltos.mjs`

**Hecho cuando.**
- CUANDO ocurre un error suelto EL SISTEMA DEBE registrarlo y volver a responder en menos de 15 segundos
- CUANDO el error contiene una clave EL SISTEMA DEBE guardarlo sin ella
- CUANDO se repite 5 veces en un minuto EL SISTEMA DEBE dejar de reiniciar y mostrar el aviso

**Verificar** (cada comando debe salir 0):
```bash
node app/herramientas/probar-errores-sueltos.mjs
```

**Checkpoint.**
```bash
git add app/server/lib/registro-errores.js app/server/index.js app/inicio/arrancar.mjs app/herramientas/probar-errores-sueltos.mjs && git commit -m "[AG-plataforma] T36: Errores sueltos registrados y reinicio solo" && git tag mp-T36
```
Punto de retorno si la siguiente tarea sale mal: `mp-T35`.

### T37 · Manifiestos que no quedan a medias
Ola 14 · depende de T34 · módulo bases · requisitos BASE-004

**Hacer.** Escritor compartido del motor: archivo temporal y reemplazo en un paso, con reintento en Windows. Usarlo en manifiestos y planes de estos archivos. Los demás archivos que escriban manifiestos directo van a una tarea nueva de la ola 15.
Archivos: `produccion/escribir-seguro.js`, `produccion/rehacer-toma.js`, `produccion/video-propio.js`, `produccion/generar-videos.js`, `app/herramientas/probar-escritura-segura.mjs`

**Hecho cuando.**
- CUANDO se corta el proceso en 100 escrituras EL SISTEMA DEBE encontrar siempre el archivo completo
- CUANDO el disco está lleno EL SISTEMA DEBE conservar el archivo anterior y decirlo
- CUANDO se rehace una toma EL SISTEMA DEBE dar el mismo resultado que hoy

**Verificar** (cada comando debe salir 0):
```bash
node app/herramientas/probar-escritura-segura.mjs
npm run probar -- rapido
```

**Checkpoint.**
```bash
git add produccion/escribir-seguro.js produccion/rehacer-toma.js produccion/video-propio.js produccion/generar-videos.js app/herramientas/probar-escritura-segura.mjs && git commit -m "[AG-motor-produccion] T37: Manifiestos que no quedan a medias" && git tag mp-T37
```
Punto de retorno si la siguiente tarea sale mal: `mp-T36`.

### T38 · Ajustes que no se borran si el archivo se daña
Ola 14 · depende de T34 · módulo bases · requisitos BASE-004

**Hacer.** Si config.json es ilegible, guardar una copia con fecha antes de escribir y avisar. Cambiar producto usa el escritor seguro que la app ya tiene.
Archivos: `app/server/lib/config.js`, `app/server/lib/cambiar.js`, `app/herramientas/probar-config-danada.mjs`

**Hecho cuando.**
- CUANDO config.json está dañado y se guarda un ajuste EL SISTEMA DEBE conservar copia del dañado y avisar
- CUANDO config.json está bien EL SISTEMA DEBE guardar como hoy
- CUANDO no se puede crear la copia EL SISTEMA DEBE no escribir y decirlo

**Verificar** (cada comando debe salir 0):
```bash
node app/herramientas/probar-config-danada.mjs
```

**Checkpoint.**
```bash
git add app/server/lib/config.js app/server/lib/cambiar.js app/herramientas/probar-config-danada.mjs && git commit -m "[AG-datos-guardado] T38: Ajustes que no se borran si el archivo se daña" && git tag mp-T38
```
Punto de retorno si la siguiente tarea sale mal: `mp-T37`.

### T39 · Cambios de base de datos numerados
Ola 14 · depende de T34 · módulo bases · requisitos BASE-006

**Hacer.** Unir los cuatro SQL en una migración inicial con el mismo efecto. Se aplican a mano en el proyecto Kads, sin ramas de Supabase, que cobran aparte. La prueba comprueba el nombre del proyecto antes de aplicar.
Archivos: `supabase/migrations/20261215000000_inicial.sql`, `supabase/config.toml`, `app/herramientas/probar-migraciones.mjs`, `.github/workflows/probar-nube.yml`

**Hecho cuando.**
- CUANDO se migra una base vacía EL SISTEMA DEBE dejar las mismas tablas, funciones y permisos que los cuatro SQL
- CUANDO se corre dos veces EL SISTEMA DEBE no cambiar nada
- CUANDO el proyecto no es Kads EL SISTEMA DEBE negarse a aplicar

**Verificar** (cada comando debe salir 0):
```bash
npm install --prefix /tmp/kads-sql @electric-sql/pglite@0.6.1 --no-audit --no-fund && PGLITE_PACKAGE_PATH=/tmp/kads-sql/node_modules/@electric-sql/pglite node app/herramientas/probar-migraciones.mjs
```

**Checkpoint.**
```bash
git add supabase/migrations/20261215000000_inicial.sql supabase/config.toml app/herramientas/probar-migraciones.mjs .github/workflows/probar-nube.yml && git commit -m "[AG-plataforma] T39: Cambios de base de datos numerados" && git tag mp-T39
```
Punto de retorno si la siguiente tarea sale mal: `mp-T38`.

### T40 · Aviso de anuncios sin copia
Ola 14 · depende de T34 · módulo bases · requisitos BASE-003

**Hacer.** En la Mac y las copias instaladas, contar anuncios terminados sin respaldo y mostrar un aviso con botón para elegir dónde guardarlos. En la nube no aparece: allí vale el de la copia.
Archivos: `app/server/lib/guardado.js`, `app/server/rutas/guardado.js`, `app/src/pantallas/inicio/AvisoSinCopia.jsx`, `app/src/pantallas/inicio/index.jsx`, `app/herramientas/probar-aviso-sin-copia.mjs`

**Hecho cuando.**
- CUANDO hay anuncios terminados sin copia EL SISTEMA DEBE mostrar la cantidad y el botón
- CUANDO se respaldan EL SISTEMA DEBE quitar el aviso
- CUANDO la carpeta elegida no existe EL SISTEMA DEBE decirlo y mantener el aviso

**Verificar** (cada comando debe salir 0):
```bash
node app/herramientas/probar-aviso-sin-copia.mjs
npm run build --prefix app
```

**Checkpoint.**
```bash
git add app/server/lib/guardado.js app/server/rutas/guardado.js app/src/pantallas/inicio/AvisoSinCopia.jsx app/src/pantallas/inicio/index.jsx app/herramientas/probar-aviso-sin-copia.mjs && git commit -m "[AG-datos-guardado] T40: Aviso de anuncios sin copia" && git tag mp-T40
```
Punto de retorno si la siguiente tarea sale mal: `mp-T39`.

### T41 · Remotion y dependencias sin avisos graves
Ola 15 · depende de T35 · módulo bases · requisitos BASE-007, PRE-007

**Hacer.** Una sola versión exacta de Remotion y node-html-parser al día, según proyecto.json. Leer los cambios antes de subir. Exportar en Mac y en Windows. La prueba corre npm audit y descuenta solo las excepciones escritas en seguridad.md con motivo.
Archivos: `remotion/package*.json`, `app/package*.json`, `app/herramientas/probar-versiones.mjs`, `masterplan/seguridad.md`

**Hecho cuando.**
- CUANDO dos paquetes de Remotion tienen versión distinta o un rango EL SISTEMA DEBE fallar la prueba
- CUANDO se revisan las dependencias EL SISTEMA DEBE no encontrar avisos altos ni críticos sin excepción escrita
- CUANDO se exporta un video de prueba EL SISTEMA DEBE terminar en MP4

**Verificar** (cada comando debe salir 0):
```bash
node app/herramientas/probar-versiones.mjs
node app/herramientas/probar-landings.mjs
HUMO_FORZAR=1 node app/herramientas/prueba-humo.mjs
```

**Checkpoint.**
```bash
git add remotion/package*.json app/package*.json app/herramientas/probar-versiones.mjs masterplan/seguridad.md && git commit -m "[AG-motor-produccion] T41: Remotion y dependencias sin avisos graves" && git tag mp-T41
```
Punto de retorno si la siguiente tarea sale mal: `mp-T40`.

### T42 · La app comprueba la firma de cada versión
Ola 15 · depende de T35 · módulo bases · requisitos PRE-008

**Hacer.** Comprobar con Ed25519 de Node, sin librerías; la clave pública va en la app. La primera versión firmada la instala la app vieja sin comprobar; desde ahí se exige. La privada la crea y guarda el usuario.
Archivos: `app/server/lib/firma.js`, `app/server/lib/actualizar-publico.js`, `app/herramientas/probar-firma.mjs`

**Hecho cuando.**
- CUANDO el paquete fue alterado o no trae firma EL SISTEMA DEBE negarse y dejar la versión anterior funcionando
- CUANDO la firma es válida EL SISTEMA DEBE instalar como hoy
- CUANDO no se puede bajar la firma EL SISTEMA DEBE negarse y ofrecer reintentar

**Verificar** (cada comando debe salir 0):
```bash
node app/herramientas/probar-firma.mjs
```

**Checkpoint.**
```bash
git add app/server/lib/firma.js app/server/lib/actualizar-publico.js app/herramientas/probar-firma.mjs && git commit -m "[AG-plataforma] T42: La app comprueba la firma de cada versión" && git tag mp-T42
```
Punto de retorno si la siguiente tarea sale mal: `mp-T41`.

### T43 · Publicar solo paquetes firmados y sin lo interno
Ola 16 · depende de T42 · módulo bases · requisitos PRE-008, BASE-008

**Hacer.** Armar y firmar en App-nube con el secreto KADS_FIRMA_PRIVADA, solo desde main y nunca en cambios de terceros, y subir paquete y firma. El flujo de kads-studio deja de armar y nunca tiene la clave. Excluir masterplan/ y supabase/. Publicar solo con el «sí».
Archivos: `.github/workflows/avisar-publicacion.yml`, `instalar/.github/workflows/publicar-solo.yml`, `app/herramientas/paquete-compartir.mjs`, `app/herramientas/publicar-version.mjs`, `app/herramientas/probar-publicar-firmado.mjs`

**Hecho cuando.**
- CUANDO falta la clave o la firma EL SISTEMA DEBE detenerse sin publicar nada
- CUANDO se arma el paquete EL SISTEMA DEBE dejar fuera masterplan y supabase
- CUANDO se simula una publicación EL SISTEMA DEBE subir paquete y firma que la app acepta

**Verificar** (cada comando debe salir 0):
```bash
node app/herramientas/probar-publicar-firmado.mjs
node app/herramientas/probar-firma.mjs
```

**Checkpoint.**
```bash
git add .github/workflows/avisar-publicacion.yml instalar/.github/workflows/publicar-solo.yml app/herramientas/paquete-compartir.mjs app/herramientas/publicar-version.mjs app/herramientas/probar-publicar-firmado.mjs && git commit -m "[AG-plataforma] T43: Publicar solo paquetes firmados y sin lo interno" && git tag mp-T43
```
Punto de retorno si la siguiente tarea sale mal: `mp-T42`.

### T44 · Instaladores que comprueban la firma
Ola 16 · depende de T42 · módulo bases · requisitos PRE-008

**Hacer.** Comprobar la firma antes de abrir el paquete, en Mac y Windows, con lo que ya trae cada sistema o con el Node que instala Kads. Publicar solo con el «sí» del usuario.
Archivos: `instalar/instalar-mac.sh`, `instalar/instalar-windows.ps1`, `instalar/README.md`, `app/herramientas/probar-instaladores.mjs`

**Hecho cuando.**
- CUANDO el paquete está alterado EL SISTEMA DEBE detenerse sin tocar lo instalado
- CUANDO el paquete es bueno EL SISTEMA DEBE instalar como hoy
- CUANDO el equipo no puede comprobar la firma EL SISTEMA DEBE detenerse y explicar qué hacer

**Verificar** (cada comando debe salir 0):
```bash
node app/herramientas/probar-instaladores.mjs
```

**Checkpoint.**
```bash
git add instalar/instalar-mac.sh instalar/instalar-windows.ps1 instalar/README.md app/herramientas/probar-instaladores.mjs && git commit -m "[AG-plataforma] T44: Instaladores que comprueban la firma" && git tag mp-T44
```
Punto de retorno si la siguiente tarea sale mal: `mp-T43`.

### T45 · Un error no se disfraza de vacío
Ola 17 · depende de T44, T43 · módulo experiencia · requisitos UI-002

**Hacer.** Usar ErrorDeCarga (nació en T09) en Mis anuncios, Usuarios y la cuenta, con los estados de EXPERIENCE.md. Usuarios confirma con el Modal propio.
Archivos: `app/src/pantallas/anuncios/index.jsx`, `app/src/pantallas/usuarios/index.jsx`, `app/src/datos/cuenta.js`, `app/src/App.jsx`

**Hecho cuando.**
- CUANDO la carga falla EL SISTEMA DEBE decir qué no cargó y ofrecer Reintentar, sin el texto de lista vacía
- CUANDO vuelve la conexión y se toca Reintentar EL SISTEMA DEBE mostrar los datos
- CUANDO la lista está vacía de verdad EL SISTEMA DEBE mostrar el texto de hoy

**Verificar** (cada comando debe salir 0):
```bash
npm run lint
npm run build --prefix app
```

**Checkpoint.**
```bash
git add app/src/pantallas/anuncios/index.jsx app/src/pantallas/usuarios/index.jsx app/src/datos/cuenta.js app/src/App.jsx && git commit -m "[AG-diseno] T45: Un error no se disfraza de vacío" && git tag mp-T45
```
Punto de retorno si la siguiente tarea sale mal: `mp-T44`.

### T46 · Foco visible y textos legibles
Ola 17 · depende de T44, T43 · módulo experiencia · requisitos UI-001, UI-004

**Hacer.** Anillo de foco donde hoy se anula y --texto-3 en ayudas y fechas. Aplicar las 4 reglas de DESIGN.md. Los contrastes se comprueban con axe en la última ola.
Archivos: `app/src/componentes/Campo.css`, `app/src/pantallas/usuarios/usuarios.css`, `app/src/pantallas/chat-imagenes/chat.css`, `app/src/pantallas/nuevo/nuevo.css`, `app/src/pantallas/editor/editor.css`

**Hecho cuando.**
- CUANDO se llega con el teclado a un campo EL SISTEMA DEBE mostrar el anillo de foco
- CUANDO se muestra una ayuda o una fecha EL SISTEMA DEBE usar un color de al menos 4,5:1
- CUANDO --texto-4 se usa en un texto informativo EL SISTEMA DEBE reemplazarlo

**Verificar** (cada comando debe salir 0):
```bash
node app/herramientas/probar-diseno.cjs
npm run build --prefix app
```

**Checkpoint.**
```bash
git add app/src/componentes/Campo.css app/src/pantallas/usuarios/usuarios.css app/src/pantallas/chat-imagenes/chat.css app/src/pantallas/nuevo/nuevo.css app/src/pantallas/editor/editor.css && git commit -m "[AG-diseno] T46: Foco visible y textos legibles" && git tag mp-T46
```
Punto de retorno si la siguiente tarea sale mal: `mp-T45`.

### T47 · La entrada con la marca vigente
Ola 17 · depende de T44, T43 · módulo experiencia · requisitos UI-005

**Hacer.** Colores y letras de Gala en claro y oscuro, sin tocar la lógica de acceso. El mensaje de muchos intentos usa el texto de EXPERIENCE.md. Mover el script de la página a un archivo propio, para no depender de huellas.
Archivos: `app/server/lib/acceso.js`, `app/herramientas/probar-fuentes-entrar.mjs`

**Hecho cuando.**
- CUANDO se abre la entrada en los dos temas EL SISTEMA DEBE usar solo colores de Gala
- CUANDO se pasan los intentos EL SISTEMA DEBE decir cuántos minutos faltan
- CUANDO una letra no carga EL SISTEMA DEBE seguir siendo legible

**Verificar** (cada comando debe salir 0):
```bash
node app/herramientas/probar-fuentes-entrar.mjs
node app/herramientas/probar-acceso.mjs
```

**Checkpoint.**
```bash
git add app/server/lib/acceso.js app/herramientas/probar-fuentes-entrar.mjs && git commit -m "[AG-diseno] T47: La entrada con la marca vigente" && git tag mp-T47
```
Punto de retorno si la siguiente tarea sale mal: `mp-T46`.

### T48 · Pestañas e iconos accesibles
Ola 17 · depende de T44, T43 · módulo experiencia · requisitos UI-007

**Hacer.** Pestañas con su panel, flechas, Inicio y Fin. PestanasSeccion pasa a navegación con enlaces. Iconos de Lucide con nombre en lugar de emojis. Si una pantalla necesita su id de panel y no está en la lista, reportarlo.
Archivos: `app/src/componentes/Pestanas.jsx`, `app/src/marco/PestanasSeccion.jsx`, `app/src/pantallas/nuevo/Guiones.jsx`, `app/src/pantallas/chat-imagenes/index.jsx`, `app/src/pantallas/oficina/index.jsx`

**Hecho cuando.**
- CUANDO se usan flechas, Inicio o Fin EL SISTEMA DEBE mover la selección
- CUANDO un lector llega a una pestaña EL SISTEMA DEBE anunciar su panel
- CUANDO un icono es decorativo EL SISTEMA DEBE ocultarlo al lector

**Verificar** (cada comando debe salir 0):
```bash
npm run lint
npm run build --prefix app
```

**Checkpoint.**
```bash
git add app/src/componentes/Pestanas.jsx app/src/marco/PestanasSeccion.jsx app/src/pantallas/nuevo/Guiones.jsx app/src/pantallas/chat-imagenes/index.jsx app/src/pantallas/oficina/index.jsx && git commit -m "[AG-diseno] T48: Pestañas e iconos accesibles" && git tag mp-T48
```
Punto de retorno si la siguiente tarea sale mal: `mp-T47`.

### T49 · Carga inicial más ligera
Ola 18 · depende de T45, T46, T48 · módulo experiencia · requisitos UI-006

**Hacer.** Medir primero. Separar el dato del motor de imágenes de su pantalla, cargar el chat de la oficina cuando se abre y las letras donde se usan. Anotar KB antes y después.
Archivos: `app/src/marco/MenuLateral.jsx`, `app/src/marco/AvisoCoordinadora.jsx`, `app/src/datos/motor-imagenes.js`, `app/src/pantallas/ajustes/ChatGPTImagenes.jsx`, `app/src/main.jsx`

**Hecho cuando.**
- CUANDO se arma la interfaz EL SISTEMA DEBE pesar menos al inicio que antes, con las dos cifras anotadas
- CUANDO se abre el chat de la oficina EL SISTEMA DEBE cargarlo en ese momento
- CUANDO ese archivo no carga EL SISTEMA DEBE mostrar ErrorDeCarga

**Verificar** (cada comando debe salir 0):
```bash
npm run build --prefix app
npm run probar -- rapido
```

**Checkpoint.**
```bash
git add app/src/marco/MenuLateral.jsx app/src/marco/AvisoCoordinadora.jsx app/src/datos/motor-imagenes.js app/src/pantallas/ajustes/ChatGPTImagenes.jsx app/src/main.jsx && git commit -m "[AG-diseno] T49: Carga inicial más ligera" && git tag mp-T49
```
Punto de retorno si la siguiente tarea sale mal: `mp-T48`.

### T50 · Saltar al contenido y prueba de accesibilidad
Ola 18 · depende de T45, T46, T47, T48 · módulo experiencia · requisitos UI-003, UI-001, UI-004, UI-007

**Hacer.** Enlace «Saltar al contenido» y foco al título al navegar. Prueba con Playwright y axe de los 8 pasos de EXPERIENCE.md, en los dos temas y a 375 px, con datos simulados.
Archivos: `app/src/App.jsx`, `app/src/marco/marco.css`, `app/herramientas/probar-accesibilidad.mjs`, `app/package*.json`

**Hecho cuando.**
- CUANDO se cambia de pantalla EL SISTEMA DEBE llevar el foco al título
- CUANDO se toca Tab al abrir EL SISTEMA DEBE ofrecer «Saltar al contenido»
- CUANDO axe encuentra un fallo serio en los dos temas EL SISTEMA DEBE terminar con salida 1
- CUANDO la API falla EL SISTEMA DEBE comprobar que aparece Reintentar

**Verificar** (cada comando debe salir 0):
```bash
node app/herramientas/probar-accesibilidad.mjs
npm run lint
npm run build --prefix app
```

**Checkpoint.**
```bash
git add app/src/App.jsx app/src/marco/marco.css app/herramientas/probar-accesibilidad.mjs app/package*.json && git commit -m "[AG-diseno] T50: Saltar al contenido y prueba de accesibilidad" && git tag mp-T50
```
Punto de retorno si la siguiente tarea sale mal: `mp-T49`.

## 13. Gate de cada ola

#### Gate rápido (al integrar cada ola)
Hasta la ola 13 solo existe `npm run probar`; lint y typecheck nacen en la ola 14.

```sh
npm run lint
npm run typecheck
npm run probar -- rapido
```

#### Gate completo (al cerrar el plan)
```sh
npm ci
npm ci --prefix app && npm ci --prefix remotion
npm run lint
npm run typecheck
npm run probar -- completo          # test: unitarias, de integración y e2e en modo prueba
npm run build --prefix app
node app/herramientas/probar-accesibilidad.mjs
node app/herramientas/probar-presupuesto.mjs
node app/herramientas/probar-versiones.mjs   # incluye npm audit, con las excepciones escritas
node masterplan/bin/masterplan.mjs validar
```
En GitHub, `probar-nube.yml` en verde: arma el motor en Docker y llega al MP4 sin proveedores de pago.

#### Límite de gasto (D-045), en cada tarea
- Ninguna tarea contrata, agranda ni activa nada que cobre. Si lo necesita, se detiene, se anota en `backlog.md` y se avisa al usuario.
- Los minutos de GitHub Actions son los incluidos, sin presupuesto adicional. Mac y Windows solo se corren a mano.
- Las pruebas reales usan saldo que ya existe y piden el «sí» con el costo.

#### Lista manual del usuario
- [ ] Organización de Supabase sin otro proyecto activo y con el tope de gasto encendido
- [ ] Proyecto «Kads» en tamaño Micro, sin complementos
- [ ] Gasto mensual de los otros proyectos de Vercel anotado
- [ ] Tope con pausa en el proyecto de Kads: 18 USD menos ese gasto, y máquina de construcción Basic
- [ ] Los cuatro SQL, las variables y `KADS_CIFRADO` guardada en el gestor
- [ ] Google y el correo de administrador reservado
- [ ] Copia de la Mac en un disco
- [ ] Clave privada de la firma creada y guardada (antes de la ola 15)
- [ ] «Sí» a cada fusión en `main`: publica a las copias instaladas

## 14. Cierre

El proyecto está terminado cuando:
- las 55 tareas tienen su tag `mp-<id>`;
- el gate de la última ola sale 0 sobre una copia limpia del repositorio: `node masterplan/bin/masterplan.mjs cierre` (clona a una carpeta temporal y corre ahí el gate rápido, sin cambiar de carpeta);
- el reporte final dice cuántas desviaciones y adivinanzas hubo. Con 0 y 0, el plano se sostuvo solo; si no, cada una es un arreglo del plano, no del código.
