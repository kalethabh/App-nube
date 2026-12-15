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
- **Opciones:** (a) encender lo construido; (b) una app nueva con base de datos completa; (c) un servidor alquilado (Contabo).
- **Decisión:** (a). Conserva todas las secciones y no reescribe nada. (b) tenía sentido para separar clientes, que ya no están en este plano. (c) queda preparado como salida de emergencia.
- **Costo aceptado:** hay una sola máquina. Si se reinicia, Kads se detiene unos minutos. Vercel ofrece estas máquinas en beta pública.
- **Se revisa si:** más de una persona espera por videos casi todos los días, o Kads se abre a clientes.

### ADR-002 · Corregir antes de encender
Lectura del código el 2026-12-15. Los dos primeros impedirían usarla o gastarían de más:
1. `cargarEnv()` (`produccion/config.js:20`) se detiene si no hay archivo `.env`, y en la nube nunca lo hay. Comprobado ejecutándolo. → NUBE-001
2. Al encender, `restaurar()` (`deploy/nube/estado.mjs`) baja cada bloque para comprobarlo y otra vez para escribirlo. → NUBE-004
3. El respaldo se publica cuando termina de subir todo; un video grande demora el número de un pedido ya pagado. → NUBE-005
4. `entornoHijo()` (`app/server/lib/claude.js:60`) quita algunas claves por nombre y deja pasar las demás. → NUBE-003
5. La puerta no pasa la dirección real de quien entra; el límite de intentos sería común a todos. → PRE-003

### ADR-003 · El motor se enciende a mano hasta probar el video
- **Decisión:** sigue el modo pruebas (D-004): apagado por defecto y uso adicional en 0. Siempre encendido se decide al pasar la etapa 3, con el costo a la vista y el «sí» del usuario.
- **Mientras tanto:** conviene tener hasta 5 GB de anuncios activos, porque cada encendido los vuelve a bajar. Es una recomendación con aviso (NUBE-015). Si la Mac tiene más, los anuncios viejos se quedan en la copia del disco.

### ADR-004 · Proveedores e IA de textos, como hoy
kie.ai y ElevenLabs siguen al encender. Claude o Codex usan la sesión que el usuario conecta, como ya decidió. El cambio a APIMart (D-005) y AI Gateway (D-007) siguen vigentes, pero van en `backlog.md`: no hacen falta para que la nube funcione y mezclarlos dificulta saber qué falló.
**Límite comprobado:** los [términos de Anthropic](https://www.anthropic.com/legal/consumer-terms) no permiten poner la cuenta a disposición de otras personas, y los de ChatGPT tampoco (2026-12-13, en `contexto/plataforma.md`). Por eso, en la nube, las secciones con IA de textos son solo del dueño (NUBE-014): `imagenes`, `chat-imagenes`, `videos`, `embudo`, `landings`, `sep`, `investigacion`, `oficina` e `inspiracion`. El equipo usa las demás: productos, anuncios, editor, biblioteca, carpetas, progreso. Para abrirlas hace falta una clave de pago por uso, que es D-007.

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

## Costo mensual aproximado
Sin contar generaciones, que se pagan aparte como hoy.

| Concepto | Modo pruebas | 1× siempre encendida | 10× más videos |
|---|---|---|---|
| Vercel Pro, con 20 USD de uso incluido | 20 | 20 | 20 |
| Memoria, 8 GB | incluida hasta unas 118 h | 124 | 124 |
| Procesador y web | incluido | 7–23 | 70–230 |
| Uso incluido | — | −20 | −20 |
| Supabase Pro y proyecto adicional | 25–35 | 25–35 | 25–35 |
| Archivos y descargas extra (hasta 1 TB) | 0 | 0 | 0–87 |
| **Total USD** | **45–55** | **156–182** | **219–476** |

Es cálculo, no medición. A 10×, una sola máquina quizá no alcance; se mide en la etapa 3. No verificado: minutos de construcción que gasta cada actualización.
Fuentes, 2026-12-15: [precios de Vercel](https://vercel.com/pricing) (0,0212 USD por GB-hora y 0,128 por hora de procesador), [descargas de Supabase](https://supabase.com/docs/guides/platform/manage-your-usage/egress) (250 GB y luego 0,09 por GB), [espacio](https://supabase.com/docs/guides/platform/manage-your-usage/storage-size) (100 GB y luego 0,0213), [límites del motor](https://vercel.com/docs/daemons/limits). El proyecto adicional de unos 10 USD sale de la guía del 14-12.

## Riesgos

| Riesgo | Qué lo reduce | Paso |
|---|---|---|
| Pagar dos veces tras un corte | NUBE-005: la marca se guarda antes de pedir; si hay duda, «Por revisar» | 2 |
| Perder todos los datos, o notar un daño después de 7 días | NUBE-010 con aviso semanal, papelera de la app, llave en el gestor de contraseñas, restauración ensayada | 2 |
| La cuenta sube sola | Tope de Vercel, NUBE-004, NUBE-015 | 2 |
| El tope de Vercel apaga Kads a mitad de mes | Avisos al 50, 75 y 100 %; lo respaldado se conserva | 2 |
| El video no cabe en 8 GB | Pico medido de 5,0 GB, NUBE-006, prueba real en la etapa 3 | 2 |
| Encender tarda demasiado | NUBE-004, NUBE-015 y tiempo medido en la etapa 3 | 2 |
| Un video largo demora la actualización | NUBE-009 publica sola al terminar | 2 |
| Licencia de Remotion: es gratis [hasta 3 personas](https://www.remotion.dev/docs/license); con 4, mínimo 100 USD al mes (2026-12-15) | Contar a quienes hacen videos antes de la etapa 3 | 2 |
| Cambia o falla el motor en beta de Vercel | Contabo preparado y la copia de NUBE-010 | 2 |
| Una página ajena ataca la máquina que tiene claves | PRE-002, PRE-006, PRE-009; si no hay protección, Landings sigue cerrada en la nube | 1 y 2 |
| Un cambio dañado llega a las copias instaladas | BASE-001 y PRE-008; antes de eso, humo y `qa` en cada cambio | 3 |
| Se trabaja a la vez en la Mac y en la nube | ADR-006; importar no pisa datos | 2 |

## Orden de construcción

| Paso | Qué incluye | Termina cuando |
|---|---|---|
| 1. Seguridad pendiente | PRE-001 a PRE-006 | Sus pruebas pasan y `qa` dice «listo» |
| 2. Kads en la nube | NUBE-001 a 010, 014 y 015 en código; el usuario crea las cuentas y pega las claves; NUBE-011, NUBE-012 por etapas; PRE-009 antes de la etapa 4; NUBE-013 si se deja siempre encendida | Las 5 etapas tienen su prueba real anotada |
| 3. Ola 2, bases | BASE-001 a 008, PRE-007, PRE-008 | Un cambio con falla a propósito no se puede publicar |
| 4. Ola 3, experiencia | UI-001 a 007 | Teclado, contraste y errores pasan su prueba |

Cada paso se fusiona con el «sí» del usuario, porque fusionar publica a las copias instaladas.

**Lista para encender (la hace el usuario):** tope de gasto · proyecto «Kads» · los cuatro SQL, incluido `supabase-motor-2.sql` · archivos de hasta 2 GB · variables en Vercel · `KADS_CIFRADO` en el gestor · Google · correo de administrador reservado · copia de la Mac en un disco.

## Asumí esto
Corrígelo en una línea si no es así.
1. «100 % en la nube» es para ti y tu equipo; las cuentas separadas por negocio quedan para la fase futura, junto con los cobros.
2. Entran todas las secciones de hoy, abiertas una etapa a la vez. Las que usan IA de textos, solo para ti.
3. Hasta 3 personas hacen videos, para no pagar la licencia de Remotion.
4. kie.ai sigue mientras se enciende la nube; APIMart se cambia después.
5. La Biblioteca deja de sincronizarse con tu otra app (IA-VID-AUTOMATIC) desde la nube, porque allí no viaja su repositorio.

## Non-Goals
Están en `proyecto.json`.

**Fase futura:** cobros, planes y clientes. Sin diseñar ni investigar ahora. Lo escrito antes del cambio de alcance está en el commit `13563f12`.
