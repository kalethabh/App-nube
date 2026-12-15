# Datos · Kads Studio para clientes

El esquema actual del equipo (`deploy/supabase-*.sql`: `kads_usuarios`, reserva de administrador y funciones de permisos de Google) NO cambia y sigue en su propio proyecto de Supabase. Todo lo de abajo vive en el proyecto nuevo «clientes» (ADR-004), carpeta `supabase/migrations/`. Nombres en español y snake_case.

## Modelo de tenencia
Por negocio (`org_id`), según ADR-001. Cada fila de contenido lleva `org_id` y la base la protege con RLS. Las funciones de ayuda viven en el esquema privado `seguridad` y consultan `membresias` en cada petición (así quitar a alguien surte efecto enseguida, AUTH-007):
`seguridad.es_miembro(org_id)`, `seguridad.rol_en(org_id)`, `seguridad.org_activa(org_id)`, `seguridad.es_operador()`.
Roles de negocio: `owner` y `member`; nada más lo pide un requisito. El dueño de Kads es `operador` (tabla `operadores`); ninguna política le abre el contenido de clientes: entra por función con motivo (OBS-005). El rol vive solo en tablas, nunca en metadatos del token.
Las columnas `creado_por`, `actor_id` e `invitada_por` guardan el identificador sin llave foránea: cerrar una cuenta no bloquea ni borra contenido del negocio.
Convención: toda tabla tiene `id uuid` pk (`gen_random_uuid()`) y `creado timestamptz` (`now()`); no se repiten abajo. Toda tabla con `org_id` lo tiene `uuid` no nulo → `organizaciones(id)`.
`organizaciones` nunca se borra: al cerrar la cuenta se vacía su contenido y se anonimiza (AUTH-008), porque `pagos` y `movimientos_saldo` se conservan por obligación contable. Escrituras desde la web: siempre pasan por la API, que valida y llama a estas funciones. La base no da permiso de escritura directa a la sesión de una persona; leer sí, con RLS.
Por eso las tablas contables no tienen llave foránea de borrado hacia contenido.

## Diagrama
```mermaid
erDiagram
  organizaciones ||--o{ membresias : tiene
  perfiles ||--o{ membresias : pertenece
  organizaciones ||--o{ invitaciones : emite
  perfiles ||--o{ aceptaciones_terminos : acepta
  terminos_versiones ||--o{ aceptaciones_terminos : version
  organizaciones ||--o{ suscripciones : paga
  planes ||--o{ suscripciones : elige
  organizaciones ||--o{ claves_idempotencia : repite
  tarifas ||--o{ cotizaciones : precio
  organizaciones ||--o{ pagos : realiza
  suscripciones ||--o{ pagos : origina
  organizaciones ||--o{ saldos : bolsas
  organizaciones ||--o{ movimientos_saldo : libro
  pagos ||--o{ movimientos_saldo : abona
  organizaciones ||--o{ productos : posee
  productos ||--o{ archivos : fotos
  productos ||--o{ piezas : resultados
  productos ||--o{ guiones : guion
  organizaciones ||--o{ cotizaciones : cotiza
  cotizaciones ||--o| trabajos : acepta
  estilos ||--o{ trabajos : estilo
  trabajos ||--o{ trabajo_tomas : divide
  trabajos ||--o{ pedidos_proveedor : pide
  trabajo_tomas ||--o{ pedidos_proveedor : toma
  trabajos ||--o{ piezas : entrega
  archivos ||--o| piezas : contiene
  trabajos ||--o{ movimientos_saldo : reserva
```

## Entidades

### `perfiles` (AUTH-001)
| Columna | Tipo | Nulo | Default | Nota |
|---|---|---|---|---|
| `id` | `uuid` | no | | = `auth.users.id`, pk |
| `nombre`, `correo`, `avatar_url` | `text` | nombre y avatar sí | | datos personales |
- **Dueño:** la persona. **Al borrar el padre:** cascada desde `auth.users`.

### `organizaciones` (AUTH-001, AUTH-008)
| Columna | Tipo | Nulo | Default | Nota |
|---|---|---|---|---|
| `nombre` | `text` | sí | | se anonimiza al borrar |
| `creada_por` | `uuid` | no | | índice único parcial `origen='registro'`: un negocio inicial por persona |
| `origen` | `text` | no | `'registro'` | `registro` o `manual` |
| `estado` | `text` | no | `'activa'` | `activa`, `cerrando`, `borrada` |
| `cierre_pedido_en`, `borrar_desde` | `timestamptz` | sí | | `borrar_desde` = pedido + 30 días |
| `tope_diario_creditos` | `int` | sí | | tope por negocio; nulo = el general |
| `pausada_por_reclamo_en` | `timestamptz` | sí | | contracargo: no acepta trabajos nuevos (PAY-010) |
- **Dueño:** ella misma. **Estados:** `activa` → `cerrando` (30 días, se puede volver a `activa`) → `borrada` (terminal).

### `membresias` (AUTH-001, AUTH-006, AUTH-007)
| Columna | Tipo | Nulo | Default | Nota |
|---|---|---|---|---|
| `org_id`, `user_id` | `uuid` | no | | único juntos; `user_id` → `perfiles` |
| `rol` | `text` | no | `'member'` | `owner`, `member` |
- **Al borrar el padre:** cascada desde `perfiles`; la salida del último `owner` la rechaza la función.

### `invitaciones` (AUTH-005)
| Columna | Tipo | Nulo | Default | Nota |
|---|---|---|---|---|
| `correo` | `text` | no | | en minúsculas; dato personal |
| `rol` | `text` | no | `'member'` | nunca `owner` |
| `token_hash` | `text` | no | | único; el token en claro solo va en el correo |
| `estado` | `text` | no | `'pendiente'` | `pendiente`, `aceptada`, `revocada` |
| `vence_en`, `usada_en` | `timestamptz` | `usada_en` sí | `now()+7 días` | un solo uso |
| `invitada_por`, `aceptada_por` | `uuid` | `aceptada_por` sí | | |
- Único parcial (`org_id`, `correo`) donde `estado='pendiente'`. **Transición:** `pendiente` → `aceptada` o `revocada`; vencida se deduce de `vence_en`.

### `terminos_versiones` y `aceptaciones_terminos` (AUTH-002)
| Columna | Tipo | Nulo | Default | Nota |
|---|---|---|---|---|
| `terminos_versiones.version` | `text` | no | | único; `publicada_en` (`timestamptz`) y `url` |
| `aceptaciones_terminos.user_id`, `version` | `uuid`, `text` | no | | único juntos; `aceptada_en timestamptz` |
- Dueño: el sistema / la persona. Las versiones no se editan; las aceptaciones no se borran mientras exista la cuenta.

### `operadores` (OBS-001, OBS-005)
| Columna | Tipo | Nulo | Default | Nota |
|---|---|---|---|---|
| `user_id` | `uuid` | no | | único; → `auth.users`; se llena a mano, dueño: el sistema |

### `registro_acciones` (OBS-005, AUTH-006)
| Columna | Tipo | Nulo | Default | Nota |
|---|---|---|---|---|
| `org_id` | `uuid` | sí | | sin llave foránea |
| `actor_id` | `uuid` | sí | | sin llave foránea; nulo si fue el sistema |
| `accion` | `text` | no | | `soporte_abrir`, `rol_cambiado`, `cierre_pedido`, `generacion_apagada`, `estilo_abierto`, `plan_cambiado`, `tarifa_publicada`, `saldo_ajustado`, `pago_devuelto` |
| `motivo` | `text` | sí | | obligatorio (10+ letras) en `soporte_abrir` |
| `detalle` | `jsonb` | no | `'{}'` | sin nombres, correos ni textos del cliente |
- Solo se inserta. Un disparador rechaza `update` y `delete` incluso del servidor. Al cerrar un negocio el `actor_id` queda como número sin perfil que lo explique.

### `planes` (PAY-001, ADR-005)
| Columna | Tipo | Nulo | Default | Nota |
|---|---|---|---|---|
| `nombre` | `text` | no | | único |
| `tipo` | `text` | no | | `plan` o `recarga` (paquetes de monto fijo) |
| `creditos` | `int` | no | | créditos por periodo, o del paquete |
| `precio_minimo`, `moneda` | `bigint`, `text(3)` | no | | en la unidad mínima de la moneda (ISO 4217); pesos (COP) en centavos; los valores los pone el usuario |
| `activo` | `boolean` | no | `false` | |
- Dueño: el operador; se desactivan, no se borran. Cambiar un precio crea otra fila.

### `tarifas` (PAY-011, GEN-001)
| Columna | Tipo | Nulo | Default | Nota |
|---|---|---|---|---|
| `version` | `int` | no | | única |
| `precios` | `jsonb` | no | | créditos por tipo de pieza, estilo y modelo; validado con esquema |
| `tasa_cop_usd` | `numeric` | no | | pesos por dólar usados para calcularla |
| `vigente_desde` | `timestamptz` | no | | |
- Dueño: el operador. Publicada no se edita ni se borra.

### `suscripciones` (PAY-001, PAY-007, PAY-008)
| Columna | Tipo | Nulo | Default | Nota |
|---|---|---|---|---|
| `plan_id` | `uuid` | no | | → `planes` restringir |
| `estado` | `text` | no | `'pendiente'` | `pendiente`, `activa`, `en_mora`, `pausada`, `cancelada` |
| `periodo_inicio`, `periodo_fin` | `timestamptz` | sí | | periodo vigente |
| `pasarela`, `ref_externa` | `text` | sí | | único juntos; referencia de la tarjeta en la pasarela, nunca la tarjeta |
| `cancelar_al_final` | `boolean` | no | `false` | conserva el plan hasta `periodo_fin` |
| `cobros_fallidos`, `proximo_cobro_en` | `int`, `timestamptz` | próximo sí | `0` | reintentos a los 2 y 5 días |
- Escribe solo el servidor. **Transiciones:** `pendiente` → `activa` ⇄ `en_mora` → `pausada` → `activa` al pagar; cualquiera → `cancelada` (terminal). Una suscripción vigente por negocio (índice único parcial).

### `pagos` (PAY-001, PAY-009, PAY-010, OBS-007)
| Columna | Tipo | Nulo | Default | Nota |
|---|---|---|---|---|
| `suscripcion_id` | `uuid` | sí | | nulo en recargas |
| `tipo` | `text` | no | | `plan`, `recarga` |
| `monto_minimo`, `monto_devuelto`, `moneda` | `bigint`, `bigint`, `text(3)` | no | `0` en devuelto | unidad mínima; `check (monto_devuelto <= monto_minimo)` |
| `creditos` | `int` | no | | créditos que compra |
| `estado` | `text` | no | `'pendiente'` | `pendiente`, `aprobado`, `rechazado`, `devuelto`, `reclamado` |
| `pasarela`, `ref_pasarela` | `text` | ref sí | | único juntos; llega al crear el pago en Wompi |
| `referencia`, `periodo` | `text`, `date` | periodo sí | | referencia única que envía Kads; cada reintento usa otra |
| `devolucion_medio`, `comprobante` | `text` | sí | | `wompi` o `transferencia` |
| `clave_idem` | `text` | no | | único |
- Escribe solo el servidor. No guarda datos de tarjeta. **Al borrar el padre:** restringir (se conserva). **Transiciones:** `pendiente` → `aprobado` o `rechazado`; `aprobado` → `devuelto` o `reclamado`; `reclamado` → `aprobado` si se gana. Nunca vuelve a `pendiente`.

### `eventos_webhook` (PAY-002, PAY-003)
| Columna | Tipo | Nulo | Default | Nota |
|---|---|---|---|---|
| `pasarela`, `evento_id` | `text` | no | | único juntos; Wompi no trae identificador, así que `evento_id` = pago y estado |
| `tipo`, `payload` | `text`, `jsonb` | no | | el cuerpo ya verificado con firma |
| `estado` | `text` | no | `'recibido'` | `recibido`, `procesado`, `ignorado`, `fallido` |
| `procesado_en` | `timestamptz` | sí | | |

### `saldos` (GEN-002, PAY-004 a PAY-006)
| Columna | Tipo | Nulo | Default | Nota |
|---|---|---|---|---|
| `org_id`, `bolsa` | `uuid`, `text` | no | | pk juntos; `bolsa` = `plan`, `gracia` o `recarga` |
| `creditos` | `int` | no | `0` | `check (creditos >= 0)` |
| `vence_en` | `timestamptz` | sí | | fin del periodo en `plan`; 7 días en `gracia`; nulo en `recarga` |
| `actualizado_en` | `timestamptz` | no | `now()` | |
- Resumen del libro, solo lo cambian las funciones de saldo; el cuadre diario lo compara con la suma de `movimientos_saldo`. Se gasta en orden `gracia`, `plan`, `recarga`. Una bolsa vencida no cuenta aunque la tarea diaria no haya corrido. Si una reserva se devuelve con su periodo ya vencido, va a `gracia`.

### `movimientos_saldo` (GEN-009, GEN-010, PAY-003 a PAY-006, OBS-007)
| Columna | Tipo | Nulo | Default | Nota |
|---|---|---|---|---|
| `tipo` | `text` | no | | `abono_plan`, `recarga`, `reserva`, `cobro`, `devolucion`, `vencimiento`, `ajuste`, `reverso` (dinero devuelto) |
| `bolsa` | `text` | no | | `plan`, `gracia` o `recarga`; un trabajo pagado con dos bolsas deja un movimiento por bolsa |
| `creditos` | `int` | no | | con signo: reserva y vencimiento restan; `cobro` va en 0 |
| `creditos_cobrados` | `int` | sí | | solo en `cobro`: lo realmente gastado |
| `trabajo_id`, `pago_id`, `periodo` | `uuid`, `uuid`, `date` | sí | | referencias; trabajo sin llave foránea |
| `clave_idem` | `text` | no | | único: un movimiento por hecho |
| `motivo`, `creado_por` | `text`, `uuid` | sí | | `motivo` obligatorio en `ajuste` |
- Solo se inserta; `update` y `delete` rechazados por disparador. Disponible = suma de `creditos`. Para todo trabajo cerrado: reservas = cobro + devoluciones.
- Moneda: no lleva; son créditos (1 crédito = 0,01 USD de precio de venta).

### `productos` (FILE-001, FILE-005)
| Columna | Tipo | Nulo | Default | Nota |
|---|---|---|---|---|
| `nombre`, `descripcion` | `text` | no, sí | | |
| `datos` | `jsonb` | no | `'{}'` | precio y datos que escribe la persona (IMG-002) |
| `creado_por` | `uuid` | no | | |
| `version` | `int` | no | `1` | edición simultánea |
| `eliminado_en`, `borrar_despues` | `timestamptz` | sí | | papelera: `borrar_despues` = +30 días |
- **Al borrar el padre:** cascada desde `organizaciones` solo en la purga. **Estados:** activo → en papelera → purgado o restaurado.

### `archivos` (FILE-002, FILE-003, FILE-006, FILE-007)
| Columna | Tipo | Nulo | Default | Nota |
|---|---|---|---|---|
| `producto_id`, `trabajo_id` | `uuid` | sí | | → `productos` y `trabajos`, `set null` |
| `rol_archivo` | `text` | no | | `foto_producto`, `intermedio`, `resultado` |
| `bucket`, `ruta` | `text` | no | | único juntos; ruta `<org_id>/…` |
| `mime`, `bytes`, `huella` | `text`, `bigint`, `text` | huella sí | | `huella` = SHA-256; vacía hasta revisar |
| `estado` | `text` | no | `'pendiente'` | `pendiente`, `en_revision`, `listo`, `rechazado`, `borrado` |
| `fijado` | `boolean` | no | `false` | evita el borrado de intermedios |
| `copia_r2_en`, `borrar_despues` | `timestamptz` | sí | | copia nocturna; `borrar_despues` = fin del trabajo + 30 días |
- **Transiciones:** `pendiente` → `en_revision` → `listo` o `rechazado`; cualquiera → `borrado`.

### `piezas` (IMG-003, VID-005, FILE-005)
| Columna | Tipo | Nulo | Default | Nota |
|---|---|---|---|---|
| `producto_id`, `trabajo_id`, `archivo_id` | `uuid` | `trabajo_id` no | | `archivo_id` → `archivos` restringir |
| `tipo` | `text` | no | | `imagen`, `video` |
| `nombre_descarga` | `text` | no | | nombre legible |
| `creditos_costo` | `int` | no | | lo cobrado por esta pieza |
| `eliminado_en`, `borrar_despues` | `timestamptz` | sí | | papelera 30 días |

### `guiones` (VID-001)
| Columna | Tipo | Nulo | Default | Nota |
|---|---|---|---|---|
| `producto_id`, `estilo_id` | `uuid`, `text` | no | | |
| `contenido` | `jsonb` | no | | tomas, texto y voz editables |
| `estado`, `version` | `text`, `int` | no | `'borrador'`, `1` | `borrador` → `aprobado`; editar con otra `version` da `CONFLICTO` |
| `tokens_entrada`, `tokens_salida` | `int` | sí | | para medir el costo del texto (ADR-007) |
| `creado_por` | `uuid` | no | | |

### `cotizaciones` (GEN-001, GEN-003)
| Columna | Tipo | Nulo | Default | Nota |
|---|---|---|---|---|
| `tipo`, `producto_id`, `guion_id` | `text`, `uuid`, `uuid` | guion sí | | `imagenes`, `guion`, `video`, `toma` |
| `parametros`, `desglose` | `jsonb` | no | | lo cotizado; el servidor recalcula, no confía en el navegador |
| `creditos`, `tarifa_version` | `int` | no | | costo exacto y tarifa usada |
| `vence_en` | `timestamptz` | no | `now()+15 min` | |
| `aceptada_en` | `timestamptz` | sí | | |
| `creado_por` | `uuid` | no | | |

### `trabajos` (GEN-002 a GEN-014, VID-003, OBS-002)
| Columna | Tipo | Nulo | Default | Nota |
|---|---|---|---|---|
| `cotizacion_id` | `uuid` | no | | único: una cotización, un trabajo |
| `clave_idem` | `text` | no | | único con `org_id` |
| `tipo`, `estilo_id`, `producto_id` | `text`, `text`, `uuid` | estilo sí | | |
| `estado` | `text` | no | `'en_cola'` | ver abajo |
| `etapa`, `tomas_total`, `tomas_listas`, `version` | `text`, `int` | etapa sí | `0` | avance (GEN-014); `version` protege el visto bueno |
| `revisar_antes_de` | `timestamptz` | sí | | 7 días para revisar; se avisa al primero y al sexto |
| `creditos_reservados`, `creditos_cobrados` | `int` | cobrados sí | | |
| `intentos`, `siguiente_intento_en` | `int`, `timestamptz` | siguiente sí | `0` | máximo 3 en total (1 + 2 reintentos) |
| `latido_en`, `maquina_id` | `timestamptz`, `text` | sí | | sin latido 3 min = suelto |
| `huella_pase`, `pase_vence_en` | `text`, `timestamptz` | sí | | solo la huella del pase |
| `revision_pedida` | `boolean` | no | `true` | falso = «Hacerlo todo» |
| `costo_proveedor`, `costo_maquina`, `costo_texto` | `bigint` | no | `0` | micro-USD enteros (OBS-002) |
| `error_codigo`, `error_id` | `text` | sí | | `SIN_MEMORIA`, `PRESUPUESTO_AGOTADO`… |
| `cancelada_en`, `cerrado_en`, `terminado_en`, `creado_por` | `timestamptz`, `uuid` | sí | | `cerrado_en` = saldo liquidado |
- **Estados:** `en_cola` → `preparando` → `en_curso` → `terminado`. Con revisión: `en_curso` → `esperando_revision` (la máquina se cierra) → `en_cola` al aprobar. `en_cola`, `preparando` o `en_curso` → `fallado`; cualquiera no final → `cancelando` → `cancelado`. Finales: `terminado`, `fallado`, `cancelado`. Un suelto vuelve a `en_cola` (hasta 2 veces); aprobar la revisión no gasta intento. Sin revisión en 7 días se cancela solo: se cobra lo ya hecho y se devuelve el resto.
- **Lo que la persona puede leer:** la sesión solo tiene permiso sobre las columnas de avance, créditos y error. `costo_*`, `maquina_id`, `huella_pase`, `pase_vence_en` y `latido_en` son del servidor.
- **Al borrar el padre:** restringir mientras haya movimientos sin liquidar; en la purga se borran junto con el negocio.

### `trabajo_tomas` (GEN-008, VID-006, IMG-004)
| Columna | Tipo | Nulo | Default | Nota |
|---|---|---|---|---|
| `trabajo_id`, `indice` | `uuid`, `int` | no | | único juntos |
| `tipo` | `text` | no | | `imagen`, `clip`, `voz`, `musica` |
| `estado` | `text` | no | `'pendiente'` | `pendiente`, `pedida`, `lista`, `fallida`, `incierta` |
| `archivo_id`, `creditos` | `uuid`, `int` | archivo sí | | parte del cobro de esa toma |
- **Al borrar el padre:** cascada. Sirve para retomar sin repetir lo ya hecho y para cobrar solo lo pagado al cancelar.

### `pedidos_proveedor` (GEN-006, GEN-007)
| Columna | Tipo | Nulo | Default | Nota |
|---|---|---|---|---|
| `trabajo_id`, `toma_id` | `uuid` | toma sí | | |
| `proveedor`, `operacion` | `text` | no | | por la puerta de proveedores |
| `clave_idem` | `text` | no | | único: mismo hecho, mismo pedido |
| `huella_pedido` | `text` | no | | SHA-256 del contenido enviado |
| `estado` | `text` | no | `'registrado'` | `registrado`, `enviado`, `aceptado`, `listo`, `fallido`, `incierto` |
| `id_externo` | `text` | sí | | para buscarlo antes de repetir |
| `costo_estimado`, `costo_real` | `bigint` | real sí | | micro-USD |
- Se inserta ANTES de enviar. `incierto` no se reenvía solo; si en 24 horas no se aclara, Kads devuelve esos créditos, asume el costo y deja aviso. Solo el servidor.

### `estilos` (VID-007)
| Columna | Tipo | Nulo | Default | Nota |
|---|---|---|---|---|
| `id`, `nombre` | `text` | no | | `id` es la pk (no `uuid`) |
| `abierto` | `boolean` | no | `false` | solo con 10+ producciones medidas |
| `abierto_en` | `timestamptz` | sí | | |

### `configuracion_operacion` (GEN-011, GEN-012)
| Columna | Tipo | Nulo | Default | Nota |
|---|---|---|---|---|
| `id` | `int` | no | `1` | una sola fila |
| `generacion_activa` | `boolean` | no | `false` | motor apagado por defecto |
| `tope_diario_micro_usd` | `bigint` | no | `0` | gasto total por día |
| `maquinas_max`, `videos_por_negocio` | `int` | no | `0`, `2` | turnos |
| `cambiado_por`, `cambiado_en` | `uuid`, `timestamptz` | sí | | |

### `claves_idempotencia` (GEN-003, PAY-001)
| Columna | Tipo | Nulo | Default | Nota |
|---|---|---|---|---|
| `org_id`, `operacion`, `clave` | `uuid`, `text`, `text` | no | | único juntos |
| `huella_cuerpo`, `respuesta` | `text`, `jsonb` | respuesta sí | | otro cuerpo con la misma clave = `CONFLICTO` |
| `vence_en` | `timestamptz` | no | `now()+24 h` | se borra al vencer |
- Solo el servidor.

### `avisos_operacion` (OBS-004, OBS-007)
| Columna | Tipo | Nulo | Default | Nota |
|---|---|---|---|---|
| `tipo` | `text` | no | | `cuadre`, `cola_quieta`, `fallas`, `gasto`, `costo_alto`, `copia_pendiente`, `pedido_incierto`, `tasa_dolar` |
| `detalle` | `jsonb` | no | | cifras, nunca contenido |
| `resuelto_en` | `timestamptz` | sí | | |
## Dinero y fechas
Créditos: `int` (1 = 0,01 USD de precio de venta). Costos reales: `bigint` en micro-USD. Dinero de pasarela: `bigint` en la unidad mínima de la moneda con `moneda` ISO propia; hoy solo COP. Nunca `float`. Fechas `timestamptz` en UTC; la interfaz las muestra en la zona del navegador; el cuadre y el tope diario cortan a las 00:00 UTC.
Las recargas no vencen mientras el negocio no se cierre (supuesto de `arquitectura.md`).

## Índices
| Índice | Tabla | Columnas | Consulta que sirve |
|---|---|---|---|
| `membresias_usuario` | `membresias` | `user_id`, `org_id` | «¿a qué negocios pertenezco?», base de RLS |
| `productos_lista` | `productos` | `org_id`, `creado desc` donde `eliminado_en is null` | lista de productos |
| `archivos_ruta` | `archivos` | `bucket`, `ruta` (único) | descargar por ruta |
| `archivos_sin_copia` | `archivos` | `creado` donde `estado='listo'` y `copia_r2_en is null` | copia nocturna y aviso de FILE-006 |
| `archivos_a_borrar` | `archivos` | `borrar_despues` donde `borrar_despues is not null` | purga diaria |
| `piezas_producto` | `piezas` | `org_id`, `producto_id`, `creado desc` | galería del producto |
| `cotizaciones_vigentes` | `cotizaciones` | `org_id`, `vence_en` | validar y limpiar |
| `trabajos_cola` | `trabajos` | `estado`, `siguiente_intento_en`, `creado` | tomar el siguiente (`skip locked`) |
| `trabajos_org` | `trabajos` | `org_id`, `creado desc` | lista y avance del negocio |
| `trabajos_latido` | `trabajos` | `latido_en` donde estado en (`preparando`,`en_curso`) | recoger sueltos |
| `trabajos_activos_org` | `trabajos` | `org_id`, `tipo` donde estado no es final | máximo 2 videos por negocio |
| `tomas_trabajo` | `trabajo_tomas` | `trabajo_id`, `indice` (único) | retomar y mostrar piezas |
| `pedidos_trabajo` | `pedidos_proveedor` | `trabajo_id`, `estado` | presupuesto usado y pedidos inciertos |
| `movimientos_org` | `movimientos_saldo` | `org_id`, `creado desc` | historial y cuadre |
| `movimientos_trabajo` | `movimientos_saldo` | `trabajo_id` | reserva = cobro + devolución |
| `pagos_dia` | `pagos` | `creado`, `estado` | cuadre diario con la pasarela |
| `invitaciones_correo` | `invitaciones` | `correo`, `estado` | aceptar invitación |
| `registro_org` | `registro_acciones` | `org_id`, `creado desc` | revisar accesos de soporte |

## Operaciones atómicas
Cada función es `security definer` con `search_path` fijo; solo las ejecuta el servidor de la API, que les pasa la persona ya comprobada; ninguna se ofrece a la sesión del navegador. Todas devuelven el resultado anterior si se repiten con la misma clave.

| Función | Toca | Garantía ante dos llamadas a la vez |
|---|---|---|
| `crear_cuenta_inicial` | `perfiles`, `organizaciones`, `membresias` | Candado por persona y único parcial: queda un negocio (AUTH-001) |
| `aceptar_terminos` | `aceptaciones_terminos` | Único (persona, versión): una fila |
| `invitar` | `invitaciones` | Único parcial por correo pendiente |
| `aceptar_invitacion` | `invitaciones`, `membresias` | Bloquea la invitación; solo el correo verificado; la segunda recibe 410 |
| `cambiar_rol_o_quitar` | `membresias`, `registro_acciones` | Bloquea el negocio y cuenta dueños: `ULTIMO_DUENO` aun con dos salidas a la vez |
| `pedir_cierre_negocio` / `cancelar_cierre_negocio` | `organizaciones`, `registro_acciones` | Estado condicional; bloquea trabajos nuevos |
| `borrar_negocios_vencidos` | contenido, `archivos`, `perfiles` | Por negocio en una transacción; los archivos de `<org_id>/` se borran después y se reintentan |
| `reservar_y_crear_trabajo` (servidor) | `cotizaciones`, `saldos`, `movimientos_saldo`, `trabajos` | Bloquea la cotización y las bolsas en orden fijo (gracia, plan, recarga); vigente, negocio activo, términos aceptados, generación encendida y tope: 20 llamadas con saldo para una crean un trabajo; la repetida devuelve el mismo |
| `tomar_siguiente_trabajo` | `trabajos`, `configuracion_operacion` | `for update skip locked`; reparte por negocio, máximo 2 videos por negocio y tope total; apagar surte efecto en la siguiente toma |
| `registrar_latido` | `trabajos`, `trabajo_tomas` | Solo con la huella del pase vigente; sube avance sin retroceder |
| `recoger_trabajos_sueltos` (cada minuto) | `trabajos` | Sin latido en 3 minutos: vuelve a `en_cola` hasta 2 veces; después `fallado` y liquida |
| `registrar_pedido` | `trabajos`, `pedidos_proveedor` | Bloquea el trabajo: suma de estimados no pasa de lo reservado (`PRESUPUESTO_AGOTADO`); misma clave devuelve el pedido existente |
| `resolver_pedido` | `pedidos_proveedor`, `trabajo_tomas` | Pasa a `listo`, `fallido` o `incierto`; nunca vuelve a `registrado` |
| `liquidar_trabajo` (también al cancelar) | `trabajos`, `movimientos_saldo`, `saldos` | Una vez por trabajo (`cerrado_en`): cobro + devolución = reservas; si se repite no hace nada |
| `pausar_para_revision` / `aprobar_revision` | `trabajos` | Estado condicional; sin visto bueno no hay clips |
| `recibir_evento_pasarela` | `eventos_webhook`, `pagos`, `suscripciones`, `movimientos_saldo`, `saldos` | Recibe lo consultado en Wompi, no el aviso; único (pasarela, pago y estado) y abono único por pago: ni el aviso repetido ni la revisión propia abonan dos veces |
| `abonar_plan_del_periodo` | `suscripciones`, `movimientos_saldo`, `saldos` | Clave `abono:<suscripcion>:<periodo>`: un abono por periodo |
| `vencer_creditos_plan` | `movimientos_saldo`, `saldos` | Al vencer resta lo no gastado de `plan` o `gracia`; clave por bolsa y periodo |
| `cobrar_periodo` | `suscripciones`, `pagos` | Un solo pago pendiente o aprobado por suscripción y periodo; reintenta solo si el anterior quedó rechazado, y Wompi rechaza una referencia repetida |
| `marcar_reclamo` | `pagos`, `organizaciones`, `registro_acciones` | Solo operador; pausa o reanuda el negocio |
| `cancelar_suscripcion` | `suscripciones` | Marca `cancelar_al_final`; repetir no cambia nada |
| `devolver_pago` | `pagos`, `movimientos_saldo`, `saldos`, `registro_acciones` | Bloquea pago y bolsas; solo retira créditos sin usar; tope = lo pagado; por fuera exige comprobante |
| `ajustar_saldo` | `movimientos_saldo`, `saldos`, `registro_acciones` | Exige operador, motivo y clave |
| `publicar_tarifa` / `guardar_plan` / `publicar_terminos` | `tarifas`, `planes`, `terminos_versiones`, `registro_acciones` | Solo operador; crean una versión, no editan la anterior |
| `guardar_producto` / `guardar_guion` | `productos`, `guiones` | Términos al día, negocio activo y `version` igual; si no, `CONFLICTO` |
| `cancelar_revisiones_vencidas` | `trabajos`, saldo | Estado condicional; liquida una vez |
| `cuadrar_dia` | `avisos_operacion` | Compara `pagos` aprobados, libro y `saldos`; cada diferencia deja un aviso |
| `confirmar_subida` | `archivos` | Solo desde `pendiente`; `rechazado` si no es imagen |
| `mover_a_papelera` / `restaurar` / `purgar_papelera` | `productos`, `piezas`, `archivos` | Pone o quita `eliminado_en` y `borrar_despues`; la purga borra a los 30 días y tras 30 días de un trabajo borra intermedios no fijados |
| `abrir_contenido_con_motivo` (servidor) | `registro_acciones` | Exige operador y motivo (si no, 422); guarda el registro y devuelve un acceso de 30 minutos que el servidor exige antes de leer contenido |
| `abrir_estilo` | `estilos`, `registro_acciones` | Bloquea la fila y cuenta 10+ producciones medidas; si no, rechaza |
| `apagar_generacion` | `configuracion_operacion`, `registro_acciones` | Una sola fila; efecto en menos de 1 minuto |
| `resumen_del_dia`, `estado_generacion` | lectura | La primera solo operador, devuelve totales sin contenido; la segunda devuelve solo encendido o apagado |

## Datos personales y retención
| Dato | Tabla.columna | Retención | Borrado |
|---|---|---|---|
| Nombre, correo, avatar | `perfiles.*` | Mientras exista la cuenta | Al cerrar: borrado a los 30 días; exportación como JSON por la función del servidor |
| Correo invitado | `invitaciones.correo` | Hasta el uso o 30 días tras vencer | Se vacía al borrar o vencer |
| Aceptación de términos | `aceptaciones_terminos` | Mientras exista la cuenta, y después como prueba de consentimiento sin datos de contacto | Se desliga de la persona al cerrar |
| Fotos y textos del negocio | `archivos`, `productos`, `guiones` | Hasta que se borre o se cierre la cuenta | Papelera 30 días; al cerrar, 30 días y purga |
| Quién hizo qué | `registro_acciones.actor_id` | Con el registro | No se edita; sin perfil que lo identifique tras el cierre |
| Pagos y libro | `pagos`, `movimientos_saldo`, `suscripciones` | 10 años desde el último documento ([Ley 962 de 2005, art. 28](https://www.funcionpublica.gov.co/eva/gestornormativo/norma.php?i=17004)); lo confirma el contador | Se conservan sin nombre ni correo |
| Cuerpo de avisos | `eventos_webhook.payload` | 90 días (supuesto) | `payload` se vacía, queda `evento_id` |

## Archivos (Storage)
Buckets privados `productos` (fotos, 20 MB, JPG, PNG, WebP), `resultados` (imágenes y MP4 finales) y `intermedios` (archivos de paso de un trabajo). Ruta `<org_id>/<producto_o_trabajo>/<archivo>`. Sin políticas de lectura ni escritura para el navegador: el servidor emite enlaces de subida (un solo uso) y de descarga (máximo 10 minutos) tras comprobar membresía. Las máquinas temporales suben y bajan solo bajo el prefijo de su trabajo. Copia nocturna a R2 de lo `listo`; `copia_r2_en` registra cuándo.
## Semilla
`supabase/seed.sql` carga solo datos falsos: dos negocios A y B, una persona dueña y una miembro en cada uno, un operador, planes y precios de ejemplo marcados «prueba», estilos cerrados salvo los tres iniciales de prueba, términos `v0-prueba`, saldos y movimientos de ejemplo, un trabajo por estado y un proveedor simulado. Nada de datos reales ni de claves.

## Backups
- Respaldo diario de la base: el que incluye Supabase Pro, con 7 días (consultado el 2026-12-15).
- Copia cada hora de `movimientos_saldo`, `saldos`, `pagos`, `suscripciones` y `eventos_webhook` a R2.
- Copia nocturna de archivos a R2; pieza lista sin copia en 24 horas dispara `copia_pendiente`.
- Restauración de prueba de base y archivos en los 30 días anteriores a la apertura y cada trimestre (OBS-006); se documenta en `docs/restauracion.md`. La primera fecha la fija el maestro de obra en el paso 6.
