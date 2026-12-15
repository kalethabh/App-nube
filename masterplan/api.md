# API · Kads para clientes

Fase 3 · 2026-12-15 · Solo operaciones nuevas. Las rutas de la app actual no cambian, salvo lo exigido por PRE-001 a PRE-006.

## Convenciones
- Base `/api/v1`, en el mismo dominio de la app de clientes. Todo viaja en JSON, salvo archivos, que van directo al almacén.
- El negocio va en la ruta: `/negocios/:org/…`. El servidor comprueba la membresía en cada petición; nunca confía en un `org_id` del cuerpo.
- Fechas ISO 8601 en UTC. Créditos en enteros. Dinero en la unidad mínima con su moneda. Costos internos en millonésimas de USD.
- Listas por cursor: `?despues=<cursor>&limite=20`, máximo 100; devuelven `{ items, siguiente }`.
- Cada operación tiene su esquema zod en `clientes/src/shared/contratos/`, usado por la web y el servidor. Los campos desconocidos se rechazan.

## Autenticación

| Quién llama | Cómo se identifica |
|---|---|
| Persona | Sesión de Supabase, comprobada en el servidor en cada petición |
| Máquina temporal | Pase del trabajo: aleatorio, vence, guardado solo como huella y válido para un único trabajo e intento |
| Wompi | Firma del aviso, más consulta del pago en Wompi |
| Tarea programada | Secreto propio en la cabecera `Authorization`, comparado en tiempo constante |
| Dueño de Kads | Sesión y pertenencia a `operadores`, con segundo paso de verificación |

## Formato de error

```json
{ "error": { "codigo": "SALDO_INSUFICIENTE", "mensaje": "Te faltan 120 créditos.", "campos": {}, "requestId": "…" } }
```

| Código | HTTP | Cuándo |
|---|---|---|
| `NO_AUTENTICADO` | 401 | Sin sesión, pase o firma válida |
| `SIN_PERMISO` | 403 | Es miembro, pero su rol no alcanza |
| `TERMINOS_PENDIENTES` | 403 | Falta aceptar la versión vigente |
| `NO_ENCONTRADO` | 404 | No existe o es de otro negocio; no se distingue |
| `CONFLICTO` | 409 | El estado cambió |
| `COTIZACION_VENCIDA` | 409 | Pasaron 15 minutos |
| `ULTIMO_DUENO` | 409 | El negocio quedaría sin dueño |
| `SALDO_INSUFICIENTE` | 402 | No alcanza el saldo |
| `PRESUPUESTO_AGOTADO` | 402 | El trabajo llegó a su reserva (solo máquina) |
| `INVITACION_VENCIDA` | 410 | Usada o vencida |
| `VALIDACION` | 422 | Entrada inválida |
| `CONTENIDO_NO_PERMITIDO` | 422 | Incumple los términos |
| `LIMITE` | 429 | Demasiadas peticiones; incluye `Retry-After` |
| `GENERACION_PAUSADA` | 503 | Interruptor general o tope diario |
| `INTERNO` | 500 | Error no controlado, registrado con el mismo `requestId` |

## Reglas comunes
Salvo que la fila diga otra cosa: autenticación de persona, términos aceptados, 120 lecturas y 30 escrituras por minuto y persona, y 10 s de tiempo máximo.
Errores posibles en todas: `NO_AUTENTICADO`, `NO_ENCONTRADO`, `VALIDACION`, `LIMITE`, `INTERNO`.
«Idempotente con clave» exige la cabecera `Idempotency-Key`: la misma clave y cuerpo devuelven la misma respuesta durante 24 horas; con otro cuerpo, `CONFLICTO`.
Roles: `owner` (dueño del negocio) y `member`.

## Endpoints

### Cuentas

| Operación | Permiso | Entrada | Salida | Errores propios | Idempotencia y límite | Requisitos |
|---|---|---|---|---|---|---|
| `GET /yo` | persona, sin exigir términos | — | persona, negocios, rol y términos pendientes; crea el negocio la primera vez | — | Sí, por persona | AUTH-001 |
| `POST /yo/terminos` | persona, sin exigir términos | `version` | fecha de aceptación | `CONFLICTO` si no es la vigente | Sí, por versión | AUTH-002 |
| `PATCH /negocios/:org` | owner | `nombre` | negocio | `SIN_PERMISO` | Sí | AUTH-003 |
| `GET /negocios/:org/miembros` | miembro | — | personas, rol e invitaciones (solo para `owner`) | — | Lectura | AUTH-005 |
| `POST /negocios/:org/invitaciones` | owner | `correo`, `rol` | invitación | `SIN_PERMISO` | Con clave; 20 al día por negocio | AUTH-005 |
| `DELETE /negocios/:org/invitaciones/:id` | owner | — | 204 | `SIN_PERMISO` | Sí | AUTH-005 |
| `POST /invitaciones/aceptar` | persona con ese correo verificado | `codigo` | negocio y rol | `INVITACION_VENCIDA`, `SIN_PERMISO` | Sí; 10 por hora y persona | AUTH-005 |
| `PATCH /negocios/:org/miembros/:id` | owner | `rol` | miembro | `ULTIMO_DUENO`, `SIN_PERMISO` | Sí | AUTH-006 |
| `DELETE /negocios/:org/miembros/:id` | owner, o la propia persona | — | 204 | `ULTIMO_DUENO`, `SIN_PERMISO` | Sí | AUTH-006, 007 |
| `POST /negocios/:org/cierre` | owner | `nombre` escrito para confirmar | fecha de borrado | `SIN_PERMISO` | Sí | AUTH-008 |
| `DELETE /negocios/:org/cierre` | owner | — | negocio activo | `CONFLICTO` si ya se borró | Sí | AUTH-008 |
| `GET /negocios/:org/exportar` | owner | — | enlace a un archivo con sus datos | `SIN_PERMISO` | 1 por día; 60 s | AUTH-008 |

### Saldo y pagos

| Operación | Permiso | Entrada | Salida | Errores propios | Idempotencia y límite | Requisitos |
|---|---|---|---|---|---|---|
| `GET /planes` | público | — | planes y recargas con precio y moneda | — | Lectura; 60 por minuto y dirección | PAY-001 |
| `GET /negocios/:org/saldo` | miembro | — | disponible, reservado, del plan y de gracia con vencimiento, y de recargas | — | Lectura | PAY-004, 006 |
| `GET /negocios/:org/movimientos` | owner | cursor | movimientos | `SIN_PERMISO` | Lectura | PAY-004 |
| `POST /negocios/:org/compras` | owner | `tipo` (`plan` o `recarga`), `codigo` | dirección de pago segura | `SIN_PERMISO`, `CONFLICTO` | Con clave; 10 por hora | PAY-001 |
| `GET /negocios/:org/compras/:id` | owner | — | `confirmando`, `pagada` o `rechazada` | `SIN_PERMISO` | Lectura | PAY-002 |
| `GET /negocios/:org/suscripcion` | owner | — | plan, estado y próxima fecha | `SIN_PERMISO` | Lectura | PAY-007 |
| `POST /negocios/:org/suscripcion/cancelar` | owner | — | fecha de fin | `SIN_PERMISO` | Sí | PAY-008 |

### Productos y archivos

| Operación | Permiso | Entrada | Salida | Errores propios | Idempotencia y límite | Requisitos |
|---|---|---|---|---|---|---|
| `GET /negocios/:org/productos` | miembro | cursor, `papelera` | productos | — | Lectura | FILE-001, 005 |
| `POST /negocios/:org/productos` | miembro | `nombre` (1–120), `descripcion` (1–4.000), `datos`, `fotos` (1–10 archivos listos) | producto | `CONFLICTO` si una foto no está lista | Con clave | FILE-001 |
| `GET /negocios/:org/productos/:id` | miembro | — | producto y fotos | — | Lectura | FILE-001 |
| `PATCH /negocios/:org/productos/:id` | miembro | campos, `version` | producto | `CONFLICTO` | Sí, por versión | FILE-001 |
| `DELETE /negocios/:org/productos/:id` | miembro | — | 204, a la papelera | — | Sí | FILE-005 |
| `POST /negocios/:org/productos/:id/restaurar` | miembro | — | producto | — | Sí | FILE-005 |
| `POST /negocios/:org/archivos` | miembro | `nombre`, `tipo`, `bytes` (hasta 20 MB) | id y enlace de subida de un solo uso | — | Con clave; 100 por hora | FILE-002 |
| `POST /negocios/:org/archivos/:id/revisar` | miembro | — | `listo` o `rechazado` con la razón | `CONFLICTO` si no terminó de subir | Sí; 30 s | FILE-003 |
| `GET /negocios/:org/archivos/:id/enlace` | miembro | `descargar` | enlace de 10 minutos | — | Lectura | AUTH-004, FILE-004 |

### Generación, imagen y video

| Operación | Permiso | Entrada | Salida | Errores propios | Idempotencia y límite | Requisitos |
|---|---|---|---|---|---|---|
| `GET /estilos` | persona | — | estilos abiertos y qué piden | — | Lectura | VID-007 |
| `POST /negocios/:org/cotizaciones` | miembro | `tipo` (`imagenes`, `guion`, `video`, `toma`) y sus datos | créditos, detalle, versión de tarifa y vencimiento | `CONTENIDO_NO_PERMITIDO`, `CONFLICTO` | Con clave | GEN-001, 013, PAY-011, IMG-001 |
| `POST /negocios/:org/generaciones` | miembro | `cotizacion` | generación en fila | `COTIZACION_VENCIDA`, `SALDO_INSUFICIENTE`, `GENERACION_PAUSADA` | Con clave y única por cotización; 20 por hora | GEN-002, 003, 012 |
| `GET /negocios/:org/generaciones` | miembro | cursor, producto, tipo | generaciones | — | Lectura | GEN-014 |
| `GET /negocios/:org/generaciones/:id` | miembro | — | estado, etapa, piezas, créditos y causa si falló | — | Lectura; la web pregunta cada 5 s mientras corre | GEN-014, IMG-003, 004 |
| `POST /negocios/:org/generaciones/:id/cancelar` | miembro | — | estado | `CONFLICTO` si ya terminó | Sí | GEN-010 |
| `GET /negocios/:org/guiones/:id` | miembro | — | guion y versión | — | Lectura | VID-001 |
| `PATCH /negocios/:org/guiones/:id` | miembro | `lineas`, `version` | guion | `CONFLICTO` | Sí, por versión | VID-001 |
| `POST /negocios/:org/generaciones/:id/aprobar-imagenes` | miembro | `version` | vuelve a la fila para hacer los clips | `CONFLICTO` | Sí, por versión | VID-003 |
| `GET /negocios/:org/piezas` | miembro | cursor, producto, `papelera` | piezas | — | Lectura | FILE-004, 005 |
| `DELETE /negocios/:org/piezas/:id` | miembro | — | 204, a la papelera | — | Sí | FILE-005 |
| `POST /negocios/:org/piezas/:id/restaurar` | miembro | — | pieza | `CONFLICTO` si ya se borró | Sí | FILE-005 |

En pantalla, una generación se llama «anuncio» y vive en `/trabajos`; en la base es una fila de `trabajos`.
El guion también se cotiza, porque la IA de textos cobra. Rehacer una toma es una cotización `toma` (VID-006).

### Máquina temporal (solo con pase del trabajo)

| Operación | Entrada | Salida | Errores propios | Idempotencia y límite | Requisitos |
|---|---|---|---|---|---|
| `GET /trabajador/trabajo` | — | encargo y enlaces solo de sus archivos | — | Lectura | GEN-004 |
| `POST /trabajador/latido` | etapa, hechas, total | seguir, cancelar o pausar | — | Sí; cada 30 s | GEN-008, 014 |
| `POST /trabajador/archivos` | nombre, tipo, huella | enlace de subida dentro de su carpeta | `VALIDACION` | Por huella | GEN-004 |
| `POST /trabajador/proveedores/:proveedor/*` | pedido del motor, con su clave de pieza | respuesta del proveedor | `PRESUPUESTO_AGOTADO`, `CONFLICTO` si quedó incierto | Por clave de pieza; lista cerrada de rutas y modelos | GEN-005, 006, 007 |
| `POST /trabajador/terminar` | piezas con huella, o causa del fallo | cobro y devolución | `CONFLICTO` si el intento ya no es el vigente | Sí, por intento | GEN-009, IMG-004 |

La puerta guarda el pedido antes de enviarlo. Si el proveedor no contesta, queda `incierto` y se busca por su identificador antes de repetir.
Los archivos grandes no pasan por la puerta: se mandan como enlaces temporales.

### Operación (solo dueño de Kads)

| Operación | Entrada | Salida | Idempotencia | Requisitos |
|---|---|---|---|---|
| `GET /operacion/resumen` | rango de fechas | clientes, ingresos, costo, margen y fallas | Lectura | OBS-001, 002 |
| `GET /operacion/trabajos` | estado, cursor | trabajos sin su contenido | Lectura | OBS-004 |
| `PATCH /operacion/interruptor` | encendido, tope diario, motivo | estado | Sí | GEN-012 |
| `GET /operacion/avisos` y `PATCH /operacion/avisos/:id` | resuelto | avisos | Sí | OBS-004, 007 |
| `POST /operacion/planes`, `/operacion/tarifas` y `/operacion/terminos` | nueva versión | versión publicada | Con clave | PAY-001, 011, AUTH-002 |
| `PATCH /operacion/estilos/:id` | abierto | estilo; `CONFLICTO` si faltan mediciones | Sí | VID-007 |
| `POST /operacion/negocios/:org/acceso` | motivo | acceso de lectura por 30 minutos | Con clave | OBS-005 |
| `POST /operacion/negocios/:org/ajustes` | créditos, motivo | movimiento | Con clave | PAY-004 |
| `PATCH /operacion/pagos/:id/reclamo` | abierto, ganado o perdido; motivo | pago | Sí | PAY-010 |
| `POST /operacion/pagos/:id/devolver` | monto, motivo y comprobante si fue por fuera | devolución | Con clave | PAY-009 |

Con un acceso vigente, las lecturas de ese negocio aceptan al operador y dejan registro; nunca las escrituras.
Quien no es dueño de Kads recibe 404 en todas.

### Salud y tareas programadas

| Operación | Qué hace | Requisitos |
|---|---|---|
| `GET /salud` | Responde si la web y la base funcionan, sin detalles | OBS-004 |
| `GET /tareas/despachar` | Cada minuto: abre máquinas pendientes y recoge trabajos sin latido. Cada 10 minutos consulta en Wompi los pagos pendientes | GEN-008, 011, PAY-002 |
| `GET /tareas/diaria` | Cuadre, vencimientos, papelera, retención, copias y cobros del día (UTC) | PAY-006, 007, OBS-007, FILE-005, 006, 007, AUTH-008 |
| `GET /tareas/horaria` | Copia del libro de saldo y avisos | OBS-004, 006 |

Cada tarea toma un turno en la base: dos ejecuciones a la vez hacen el trabajo una sola vez.

## Webhooks entrantes

| Proveedor | Eventos | Firma | Idempotencia | Función |
|---|---|---|---|---|
| Wompi | `transaction.updated` | SHA-256 de los campos que indica el aviso, la hora y el secreto; luego se consulta el pago en Wompi | Pago y estado, únicos juntos | `POST /avisos/pagos`: comprueba, guarda, responde 200 y procesa aparte |

En la primera versión no se usan avisos de los proveedores de imagen: en APIMart no se encontró firma y la de kie.ai no cubre el contenido. Se consulta el estado.

## Webhooks salientes
Ninguno en la primera versión.

## CORS
Solo el dominio de la app de clientes. La API no acepta otros orígenes ni credenciales desde ellos.

## Observabilidad
Se registra identificador, persona, negocio, ruta sin parámetros, estado y duración. Nunca cuerpos, textos, fotos, correos, enlaces firmados, pases ni claves.
