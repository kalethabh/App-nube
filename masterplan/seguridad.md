# Seguridad · Kads Studio en la nube

Fases 3 y 4 · 2026-12-15 · Las fallas concretas no se describen aquí porque este archivo va a GitHub; están en la auditoría local de la Mac.

## Entradas

| Entrada | Quién llega | Qué la protege |
|---|---|---|
| Puerta de Vercel | Internet | Dominio fijo, mismo origen, sesión, sección permitida y límites |
| Subidas | Persona con sección | Enlace de un solo uso, 50 MB, 2 horas, ruta y persona fijas |
| Conector de Claude e importación de Chrome | Internet, con su clave | Apagados por defecto, clave propia y costo aceptado |
| Motor | Nadie desde fuera | No tiene puerto público; solo toma pedidos cifrados de la fila |

## Amenazas (STRIDE corto)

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

## Roles

| Rol | Puede |
|---|---|
| anónimo | Ver la entrada y pedir acceso |
| `pendiente`, `rechazado` | Nada más que ver su estado |
| `empleado`, `socio` | Solo las secciones que el dueño les marque; en la nube, nunca las de IA de textos (NUBE-014) |
| `owner` | Todo lo que su etapa tenga abierto: usuarios y Ajustes (y, en la Mac y las copias instaladas, Actualizar; en la nube no hay botón). Es uno solo y exige Google verificado |
| sistema | Puerta y motor, con la llave de servicio |

Los roles se cambian solo por la función `kads_cambiar_acceso`, que comprueba en la base que pide el dueño.

## Matriz rol × recurso × acción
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

## Secretos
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

## Límites de uso

| Qué | Límite |
|---|---|
| Entrar | En 15 minutos: 10 por cada pareja de correo y dirección, y 30 por dirección. Nunca por correo solo, para que nadie bloquee a otro |
| Estado del motor | 120 por minuto y dirección |
| Pedidos sin cuenta aprobada | 30 por minuto y dirección, aunque sean varias cuentas, con un cuerpo de hasta 16 KB; lo demás se rechaza antes de guardarlo |
| Pedidos con cuenta aprobada | 600 por minuto y persona |
| Subidas | 30 a la vez por persona |
| Generaciones de pago | Las filas actuales, siempre con costo aceptado |

## Cabeceras
`Content-Security-Policy` con `default-src 'self'` y `frame-ancestors 'self'`, más lo que las pantallas usen de verdad; `X-Content-Type-Options: nosniff`; `Referrer-Policy: same-origin`; `Strict-Transport-Security` de un año en HTTPS. Las landings clonadas siguen aisladas, con su propia política.

## Excepciones aceptadas
- Las capturas de landings en la Mac siguen con el lanzador de Remotion, como antes; ahora con red y ventanas limitadas. En la nube no se capturan landings con programas propios. Pasarlas al navegador protegido está en `backlog.md`.
- La clave de la firma vive como secreto de GitHub en App-nube y no en `kads-studio`: protege si alguien toma `kads-studio` o su token, no si toma la cuenta completa de GitHub. App-nube es público (D-059); sus secretos no se pueden leer y los cambios de terceros corren sin ellos. Esa cuenta debe tener verificación en dos pasos.
- La puerta y el motor usan la llave de servicio, que se salta las políticas. Por eso la sección se revisa dos veces.
- Todas las personas con una sección comparten lo que hay en ella.
- La clave vieja del conector queda en el historial de git; ya no sirve.
