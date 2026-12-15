# Arquitectura · Kads Studio en la nube

Fases 3 y 4 · 2026-12-15 · Alcance según D-035: solo la herramienta, para el usuario y su equipo. Sin cobros ni clientes.

## Idea
No se construye otra app. La misma Kads corre en Vercel y guarda en Supabase. Esa pieza ya existe, pero solo se probó en
simulación. El plano cierra la seguridad pendiente, corrige lo que fallaría con uso real, enciende por etapas y después mejora.

## Cómo encaja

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

## Decisiones

### ADR-001 · Se usa la nube ya construida
- **Opciones:** (a) encender lo construido; (b) una app nueva con base de datos completa; (c) un servidor alquilado.
- **Decisión:** (a). Conserva todas las secciones y no reescribe nada. (b) tenía sentido para separar clientes, que ya no están en este plano. (c) cuesta aparte. Si la nube falla, la salida de emergencia es la Mac, que sigue funcionando.
- **Costo aceptado:** hay una sola máquina. Si se reinicia, Kads se detiene unos minutos. Vercel ofrece estas máquinas en beta pública.
- **Se revisa si:** más de una persona espera por videos casi todos los días, o Kads se abre a clientes.

### ADR-002 · Corregir antes de encender
Lectura del código el 2026-12-15. Los dos primeros impedirían usarla o gastarían de más:
1. `cargarEnv()` (`produccion/config.js:20`) se detiene si no hay archivo `.env`, y en la nube nunca lo hay. Comprobado ejecutándolo. → NUBE-001
2. Al encender, `restaurar()` (`deploy/nube/estado.mjs`) baja cada bloque para comprobarlo y otra vez para escribirlo. → NUBE-004
3. El respaldo se publica cuando termina de subir todo; un video grande demora el número de un pedido ya pagado. → NUBE-005
4. `entornoHijo()` (`app/server/lib/claude.js:60`) quita algunas claves por nombre y deja pasar las demás. → NUBE-003
5. La puerta no pasa la dirección real de quien entra; el límite de intentos sería común a todos. → PRE-003

### ADR-003 · El motor se enciende a mano y solo con lo incluido
- **Límite del usuario (D-045):** solo Vercel Pro con su uso incluido y Supabase Pro con un proyecto Micro. Nada que cobre aparte.
- **Consecuencia:** la memoria cuesta 0,17 USD por hora, así que los 20 USD incluidos alcanzan para unas **90 a 100 horas al mes, cerca de 3 al día**. Kads no puede quedar encendida todo el día. Se enciende para trabajar y se apaga al terminar.
- **Cómo se cumple:** un tope en el proyecto de Vercel con pausa automática: 18 USD menos lo que gasten al mes los otros proyectos de la misma cuenta, porque los 20 son de todos. No se pone pausa a toda la cuenta, para no apagar los otros proyectos. [Cuenta desde el primer dólar](https://vercel.com/docs/spend-management) y, al pausar, [también se detiene el motor](https://vercel.com/docs/daemons/managing-daemons). No es instantáneo; por eso 18 y no 20. Cada dólar que gasten otros proyectos quita unas 6 horas de motor. Al empezar el mes siguiente se reanuda a mano.
- **Mientras tanto:** conviene tener hasta 5 GB de anuncios activos, porque cada encendido los vuelve a bajar. Es una recomendación con aviso (NUBE-015). Si la Mac tiene más, los anuncios viejos se quedan en la copia del disco.
- **Construcción:** máquina Basic fija (0,007 USD por minuto), no la automática, que puede elegir una más cara. Se guardan las 2 últimas imágenes del motor, porque el espacio también descuenta del uso incluido (0,10 USD por GB al mes).

### ADR-004 · Proveedores e IA de textos, como hoy
kie.ai y ElevenLabs siguen al encender. Claude o Codex usan la sesión que el usuario conecta, como ya decidió. El cambio a APIMart (D-005) y AI Gateway (D-007) quedan como fase futura, porque son proveedores que cobran aparte (D-045).
**Límite comprobado:** los [términos de Anthropic](https://www.anthropic.com/legal/consumer-terms) no permiten poner la cuenta a disposición de otras personas, y los de ChatGPT tampoco (2026-12-13, en `contexto/plataforma.md`). Por eso, en la nube, las secciones con IA de textos son solo del dueño (NUBE-014): `imagenes`, `chat-imagenes`, `videos`, `embudo`, `landings`, `sep`, `investigacion`, `oficina` e `inspiracion`. El equipo usa las demás: productos, anuncios, editor, biblioteca, carpetas, progreso. Abrirlas al equipo necesita una clave de pago por uso: fase futura.

### ADR-005 · La copia de seguridad sale de Supabase
El respaldo vive en un solo lugar, y las copias diarias de Supabase [no incluyen los archivos](https://supabase.com/docs/guides/platform/backups). Por eso NUBE-010 baja una copia a un disco. Abrirla exige `KADS_CIFRADO`: si se pierde esa llave, no hay recuperación.

### ADR-006 · Una sola casa para los datos
Después de importar, se trabaja en la nube y la Mac queda como archivo. No hay sincronización entre las dos. Las copias instaladas de otras personas no cambian.

## Entornos

| Entorno | Dónde | Datos y proveedores |
|---|---|---|
| Local | Mac, `127.0.0.1:4455`, modo prueba | Simulados |
| Pruebas | GitHub Actions con Docker | Desechables y simulados |
| Producción | Vercel y el proyecto «Kads» de Supabase | Reales |

Vercel no ofrece motor en las vistas previas, así que no hay un cuarto entorno: lo reemplaza Docker en GitHub Actions y la etapa 1 con datos de ejemplo.
**Publicar:** pruebas en verde → fusión con el «sí» (también llega a las copias instaladas) → SQL nuevo, si lo hay → «Actualizar». Los cambios de base primero agregan y solo quitan en una versión posterior.
**Volver atrás:** Vercel regresa a la versión anterior; los datos siguen. Se ensaya en la etapa 1, con meta de 30 minutos. Si los datos se dañan, hay versiones de los últimos 7 días.

## Tiempos máximos

| Servicio | Límite | Al vencer |
|---|---|---|
| Cuentas de Supabase | 10 s | Error claro, sin dar acceso |
| Pedido de la puerta | 770 s | «Revisa su estado antes de repetirlo» |
| Imagen y video de kie.ai | 30 y 45 min | Se retoma por su número, no se paga otro |
| Cierre ordenado del motor | 59 min | Se corta y retoma al volver |

## Costo mensual
Costo adicional: **0 USD**. Las generaciones salen del saldo que ya tienes en kie.ai y ElevenLabs, siempre con el costo a la vista y tu «sí».

| Concepto | 1× (uso previsto) | 10× más videos |
|---|---|---|
| Vercel Pro, con 20 USD de uso | 20 | 20, se pausa al llegar al tope |
| Supabase Pro, con un proyecto Micro | 25 | 25 |
| Complementos y otros servicios | 0 | 0 |
| **Total USD** | **45** | **45** |
| Horas de motor al mes | unas 90 a 100 | las mismas: no alcanzan |

Reparto previsto de los 20 USD: motor 15 a 17, construcción e imágenes 1 a 2, web 1. Es cálculo, no medición; la etapa 1 lo mide.
**Condición en Supabase:** el plan incluye crédito para [un solo proyecto Micro por organización](https://supabase.com/docs/guides/platform/manage-your-usage/compute). Si en esa organización ya hay otro proyecto activo, el de Kads sumaría unos 10 USD al mes. Se revisa antes de crearlo; si pasa, se avisa y no se crea.
**Al pasar los límites de Supabase** (100 GB guardados, 250 GB de descarga) con el [tope encendido](https://supabase.com/docs/guides/platform/cost-control), no cobra: limita el servicio hasta el ciclo siguiente.
Fuentes, 2026-12-15: [precios de Vercel](https://vercel.com/pricing), [tope por proyecto](https://vercel.com/docs/spend-management), [construcción](https://vercel.com/docs/builds/managing-builds), [imágenes](https://vercel.com/docs/container-registry/limits-and-pricing), [límites del motor](https://vercel.com/docs/daemons/limits).

## Riesgos

| Riesgo | Qué lo reduce | Paso |
|---|---|---|
| Pagar dos veces tras un corte | NUBE-005: la marca se guarda antes de pedir; si hay duda, «Por revisar» | 2 |
| Perder todos los datos, o notar un daño después de 7 días | NUBE-010 con aviso semanal, papelera de la app, llave en el gestor de contraseñas, restauración ensayada | 2 |
| La cuenta sube sola | NUBE-016: los dos topes se ponen antes de encender | 2 |
| Las horas incluidas se acaban a mitad de mes | NUBE-013, avisos de Vercel, y la Mac mientras tanto; lo respaldado se conserva | 2 |
| Kads sumaría un segundo proyecto pagado en Supabase | Revisar la organización antes de crearlo | 2 |
| El video no cabe en 8 GB | Pico medido de 5,0 GB, NUBE-006, prueba real en la etapa 4 | 2 |
| Encender tarda demasiado | NUBE-004, NUBE-015 y tiempo medido en las etapas 1 y 4 | 2 |
| Un video largo demora la actualización | NUBE-009 publica sola al terminar | 2 |
| Licencia de Remotion: es gratis [hasta 3 personas](https://www.remotion.dev/docs/license); con 4 cobra (2026-12-15) | Máximo 3 personas hacen videos | 2 |
| Cambia o falla el motor en beta de Vercel | Volver a la Mac con la copia de NUBE-010 | 2 |
| Una página ajena ataca la máquina que tiene claves | PRE-002, PRE-006, PRE-009; si no hay protección, Landings sigue cerrada en la nube | 1 y 2 |
| Un cambio dañado llega a las copias instaladas | BASE-001 y PRE-008; antes de eso, humo y `qa` en cada cambio | 3 |
| Horas gastadas con el motor olvidado antes de la etapa 4 | El tope lo apaga; el aviso llega con el video (NUBE-013) | 2 |
| Se trabaja a la vez en la Mac y en la nube | ADR-006; importar no pisa datos | 2 |

## Orden de construcción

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

**Lista para encender (la hace el usuario):** gasto de los otros proyectos de Vercel revisado · tope con pausa en el proyecto de Kads (18 USD menos ese gasto) · máquina de construcción Basic · organización de Supabase sin otro proyecto activo y con tope de gasto · proyecto «Kads» · los cuatro SQL, incluido `supabase-motor-2.sql` · archivos de hasta 2 GB · variables en Vercel · `KADS_CIFRADO` en el gestor · Google · correo de administrador reservado · copia de la Mac en un disco.

## Asumí esto
Corrígelo en una línea si no es así.
1. «100 % en la nube» es para ti y tu equipo; las cuentas separadas por negocio quedan para la fase futura, junto con los cobros.
2. Entran todas las secciones de hoy, abiertas una etapa a la vez. Las que usan IA de textos, solo para ti.
3. En la nube solo tú haces videos. Contando a quienes los hacen en la Mac, son máximo 3, para no pagar la licencia de Remotion.
4. kie.ai sigue, sin proveedores nuevos (D-045).
5. La Biblioteca deja de sincronizarse con tu otra app (IA-VID-AUTOMATIC) desde la nube, porque allí no viaja su repositorio.

## Non-Goals
Están en `proyecto.json`.

**Fase futura:** cobros, planes y clientes, y todo lo de `backlog.md` que cueste más. Sin diseñar ni investigar ahora. Lo escrito antes del cambio de alcance está en el commit `13563f12`.
