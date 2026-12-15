# Seguridad · Kads Studio para clientes

Fase 3 · 2026-12-15 · Los detalles de las fallas de la app actual no van aquí: este archivo se sube a GitHub. Están solo en la Mac, en la auditoría local.

## Superficie

| Entrada | Quién llega | Qué la protege |
|---|---|---|
| App y API de clientes | Internet | Sesión, membresía, términos, límites y validación |
| Subida de fotos | Persona del negocio | Enlace de un solo uso, tipo y tamaño, revisión del contenido |
| Avisos de la pasarela | Internet | Firma, consulta del pago en Wompi y abono único por pago |
| Puerta de proveedores | Máquina temporal | Pase de un trabajo, rutas y modelos permitidos, presupuesto |
| Tareas programadas | Vercel | Secreto propio |
| Operación | Dueño de Kads | Tabla `operadores` y segundo paso |
| App actual del equipo | Mac y nube del equipo | PRE-001 a PRE-009. No comparte base ni claves de clientes |

## Amenazas por capacidad (STRIDE corto)

| Capacidad | Amenaza | Cómo se evita | Cómo se comprueba |
|---|---|---|---|
| Cuentas | Ver lo de otro negocio cambiando un identificador | RLS por tabla, membresía por petición y 404 | AUTH-003, 004: prueba A contra B en toda tabla y archivo |
| Cuentas | Invitación reenviada o reutilizada | Un uso, 7 días, correo verificado; el código va después de `#` para no quedar en registros | AUTH-005 |
| Cuentas | Persona retirada que sigue con sesión | La membresía se consulta en cada petición | AUTH-007 |
| Saldo | Gastar dos veces el mismo saldo | Bloqueo, libro que no se edita y `check` contra negativos | PAY-005: 20 a la vez |
| Pagos | Aviso falso, repetido o con otro monto | La firma de Wompi no cubre todo el aviso: se consulta el pago y se comparan referencia, monto y moneda; abono único | PAY-002, 003 |
| Generación | Texto o foto que da órdenes a la IA | La IA recibe esos textos como datos; corre sin claves, sin internet abierto y con archivos de un solo trabajo | GEN-004, 005 y 10 textos hostiles de prueba |
| Generación | Máquina alterada que pide más | El servidor comprueba pase, modelo y presupuesto | GEN-006 |
| Generación | Enlace que apunta a la red interna | No se aceptan enlaces de clientes; las descargas solo salen a dominios de proveedores, sin redirecciones a otros | Prueba con direcciones privadas |
| Archivos | HTML o programa disfrazado de foto | Se lee el contenido, se vuelve a crear la imagen y se sirve desde otro dominio | FILE-003 |
| Textos | Código dentro del nombre o el guion | React escapa el texto; sin HTML del cliente; el guion se valida antes de Remotion | Prueba con texto marcado |
| Abuso | Cuentas en masa o gasto disparado | Sin saldo gratis, límites, topes e interruptor | GEN-012 |
| Contenido | Imitar a una persona real o a una marca | Términos, rechazo antes de reservar y forma de reportarlo | GEN-013 |
| Operación | Mirar contenido sin dejar huella | Motivo obligatorio y registro que no se edita | OBS-005 |
| Código | Dependencia o acción comprometida | Versiones exactas, acciones fijadas por huella y revisión semanal | BASE-001, PRE-007 |

## Roles

| Rol | Quién es | Cómo se asigna |
|---|---|---|
| anónimo | Visitante sin sesión | — |
| `member` | Persona del equipo: crea productos, pide anuncios y descarga | Por invitación de un `owner` |
| `owner` | Dueño del negocio: además paga, invita, cambia roles y cierra | Al registrarse; siempre queda al menos uno |
| `operador` | Dueño de Kads: totales, costos y avisos, sin contenido de clientes | A mano en `operadores` |
| sistema | Código del servidor | Llave de servicio, solo en el servidor |

Los roles viven en tablas, nunca en datos editables de la sesión. Quien pide un anuncio gasta saldo del negocio: lo hacen `owner` y `member`.

## Matriz rol × recurso × acción
C crear · L leer · A cambiar · B borrar. Todo cambio entra por la API y una función de `datos.md`; la tabla dice quién puede lograrlo, no un permiso directo. «Propio» y «org» limitan las filas. Vacío = negado.

| Recurso | anónimo | member | owner | operador | sistema |
|---|---|---|---|---|---|
| `perfiles` | | L equipo, A propio | L equipo, A propio | | CLAB |
| `organizaciones` | | L org | L org, A nombre, cierre | | CLA |
| `membresias` | | L org, B propia | L org, A, B | | CLAB |
| `invitaciones` | | | L org, C, B | | CLAB |
| `terminos_versiones` | L publicadas | L publicadas | L publicadas | L, C | CL |
| `aceptaciones_terminos` | | L propia, C | L propia, C | | CLA |
| `operadores` | | | | L propio | CLB |
| `registro_acciones` | | | | L | CL |
| `planes` | L activos | L activos | L activos | CLA | CLA |
| `tarifas` | | | | CL | CL |
| `suscripciones` | | | L org, C, A cancelar | | CLA |
| `pagos` | | | L org, C | A devolver y reclamo | CLA |
| `eventos_webhook` | | | | | CLA |
| `saldos` | | L org | L org | A ajuste | CLA |
| `movimientos_saldo` | | | L org | C ajuste | CL |
| `productos` | | CLA org, papelera | CLA org, papelera | | CLAB |
| `archivos` | | CL org | CL org | | CLAB |
| `piezas` | | L org, papelera | L org, papelera | | CLAB |
| `guiones` | | LA org | LA org | | CLAB |
| `cotizaciones` | | CL org | CL org | | CLAB |
| `trabajos` | | CL org, cancelar, aprobar | CL org, cancelar, aprobar | L por función, sin contenido | CLAB |
| `trabajo_tomas` | | L org | L org | | CLAB |
| `pedidos_proveedor` | | | | | CLAB |
| `estilos` | | L abiertos | L abiertos | LA | CLA |
| `configuracion_operacion` | | | | LA | CLA |
| `claves_idempotencia` | | | | | CLAB |
| `avisos_operacion` | | | | LA | CLA |

## Políticas RLS por tabla
- RLS activo en todas las tablas. Se quita todo permiso a `anon` y `authenticated`, y después se concede solo la lectura de abajo.
- Ninguna política de escritura para la sesión de una persona: insertar, cambiar o borrar directo en la base falla siempre.
- Una política filtra filas, no columnas. Por eso los permisos de lectura se conceden por columna: `trabajos` excluye costos, máquina, latido y pase; `guiones` excluye tokens; `suscripciones` y `pagos` excluyen referencias de la pasarela; `operadores` y `estilos` exponen solo lo indicado.
- La API lee con la sesión de la persona, para que RLS también la limite. La llave de servicio se usa solo para ejecutar las funciones.
- Las funciones están en un esquema que la API pública de Supabase no expone, con `search_path` fijo y ejecución solo para el servidor. Cada una vuelve a comprobar persona, negocio y rol.

```sql
create policy productos_leer on productos for select to authenticated
  using ((select seguridad.es_miembro(org_id)));
revoke all on trabajos from anon, authenticated;
grant select (id, org_id, tipo, estado, etapa, tomas_total, tomas_listas, version,
  creditos_reservados, creditos_cobrados, error_codigo, error_id, creado) on trabajos to authenticated;
```

| Tabla | Política de lectura | Condición |
|---|---|---|
| `perfiles` | `perfiles_leer` | Es su fila o comparten negocio |
| `organizaciones` | `organizaciones_leer` | Es miembro |
| `membresias` | `membresias_leer` | Es miembro |
| `invitaciones` | `invitaciones_leer` | Es `owner`; sin la huella del código |
| `terminos_versiones` | `terminos_leer` | Está publicada; también anónimo |
| `aceptaciones_terminos` | `aceptaciones_leer` | Es suya |
| `operadores` | `operadores_leer` | Es su fila |
| `registro_acciones` | `registro_leer` | Es operador |
| `planes` | `planes_leer` | Está activo; también anónimo |
| `tarifas` | `tarifas_leer` | Es operador |
| `suscripciones` | `suscripciones_leer` | Es `owner` |
| `pagos` | `pagos_leer` | Es `owner` |
| `eventos_webhook` | ninguna | Solo sistema |
| `saldos` | `saldos_leer` | Es miembro |
| `movimientos_saldo` | `movimientos_leer` | Es `owner` |
| `productos` | `productos_leer` | Es miembro |
| `archivos` | `archivos_leer` | Es miembro |
| `piezas` | `piezas_leer` | Es miembro |
| `guiones` | `guiones_leer` | Es miembro |
| `cotizaciones` | `cotizaciones_leer` | Es miembro |
| `trabajos` | `trabajos_leer` | Es miembro |
| `trabajo_tomas` | `tomas_leer` | Es miembro |
| `pedidos_proveedor` | ninguna | Solo sistema |
| `estilos` | `estilos_leer` | Está abierto, o es operador |
| `configuracion_operacion` | `config_leer` | Es operador |
| `claves_idempotencia` | ninguna | Solo sistema |
| `avisos_operacion` | `avisos_leer` | Es operador |
| Archivos de Supabase | ninguna | Solo enlaces temporales del servidor |

**Pruebas:** `supabase/tests/<tabla>.test.sql` por cada tabla, con persona A (`owner` y `member`), persona B de otro negocio, operador y anónimo: lectura permitida, lectura ajena con 0 filas, columnas prohibidas y toda escritura directa rechazada. `supabase/tests/funciones/` repite cada función con otro negocio y otro rol. Una prueba general falla si aparece una tabla sin RLS o sin archivo de prueba.

## Secretos por entorno
Los escribe el usuario en Vercel o en `.env`. Nunca van al chat, al código ni a la máquina temporal.

| Secreto | Dónde vive | Local y pruebas |
|---|---|---|
| Llave de servicio de Supabase «clientes» | Vercel, variable sensible, proyecto de clientes | Base desechable |
| APIMart, segundo proveedor y ElevenLabs | Igual; solo la lee la puerta de proveedores. Llaves distintas de las del equipo | Simulador |
| AI Gateway | Identidad del proyecto en Vercel o llave con presupuesto | Simulador |
| Wompi: llave privada, secreto de avisos y secreto de integridad | Igual; solo módulo `saldo` | Modo de prueba |
| Resend, Sentry, R2 y tareas programadas | Igual | Simulador |

Vista previa y producción usan bases y llaves distintas. Cambio de llave: al irse alguien con acceso, ante una sospecha y cada 12 meses. Una prueba busca claves marcadas en el paquete web y en la máquina.

## Validación y límites

| Regla | Valor |
|---|---|
| Cuerpo JSON | 100 KB; avisos de pasarela 256 KB |
| Peticiones | 120 lecturas y 30 escrituras por minuto y persona; contadores en la base |
| Sin sesión | 60 por minuto y dirección, más protección de Vercel |
| Fotos | JPG, PNG o WebP, 20 MB, 50 megapíxeles, 10 por producto |
| Textos | Nombre 120, descripción 4.000, guion 6.000 letras |
| Trabajos | 20 pedidos por hora, 2 videos a la vez por negocio y tope diario |
| Duración de la máquina | Máximo 2 horas por intento; después se cierra y se trata como caída |

## Headers y transporte
- HTTPS y HSTS de un año. Cookies `HttpOnly`, `Secure` y `SameSite=Lax`; las escrituras comprueban además el origen.
- CSP sin código en línea: `default-src 'self'`; la página de pago de Wompi solo en las rutas de pago; imágenes y video también desde el dominio de archivos; `frame-ancestors 'none'`; `object-src 'none'`; `base-uri 'none'`.
- `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer` y `Permissions-Policy` sin micrófono ni ubicación.
- Respuestas con datos de personas: `Cache-Control: private, no-store`.

## Privacidad
Esto es un diseño técnico, no un concepto legal. Se factura en Colombia: aplica la Ley 1581 de 2012; con clientes de otros países pueden aplicar otras. Antes de abrir, un profesional revisa política y términos.

- **Qué se guarda:** nombre, correo, productos, fotos, textos, piezas y pagos. Sin tarjetas. Plazos en `datos.md` › Datos personales y retención.
- **A quién se envía:** fotos y textos a los proveedores de imagen, video, voz y textos, solo para ese trabajo, sin nombre ni correo. La política los nombra y avisa que procesan fuera del país.
- **Derechos:** ver, corregir, descargar y borrar. Exportar y cerrar desde Cuenta; lo demás por el correo de soporte.
- **Personas en las fotos:** el cliente declara tener permiso para usarlas.
- **Entrenamiento:** Kads no usa contenido de clientes para entrenar ni como ejemplo para otros. No verificado: qué hace APIMart con lo recibido y cuánto lo guarda; se pregunta en el mismo permiso escrito de ADR-006.

## Si algo sale mal
1. Apagar la generación y, si hace falta, la entrada.
2. Cambiar la llave afectada y cerrar sesiones.
3. Revisar el registro, avisar a los negocios afectados y conservar evidencia.
4. Restaurar solo después de saber la causa.

Plazos y autoridades de aviso: No verificado; los define la revisión legal antes de abrir.

## Excepciones

| Excepción | Por qué | Hasta cuándo |
|---|---|---|
| La app actual sigue sin separación por negocio | Solo la usa el equipo propio | Mientras no entren clientes |
| SEG-008 sigue abierta | No afecta a clientes: su app no comparte ese servidor | Paso 4, antes del primer cliente |
| Respaldo diario y no minuto a minuto | Cuesta desde 100 USD más al mes | 20 clientes de pago |
