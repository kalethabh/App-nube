# API · Kads Studio en la nube

Fases 3 y 4 · 2026-12-15 · Las rutas de la app no cambian de forma. Solo lo nuevo o distinto.

## Reglas
- Todo entra por la puerta, en el mismo dominio, con la sesión en cookie `HttpOnly`. Se conserva el formato de error de la app: `{ "error": "texto para la persona" }`.
- Lo nuevo agrega `codigo` al lado de `error`; las pantallas viejas lo ignoran.
- La app y el motor salen siempre en la misma versión, así que no hay versiones de API. La pantalla abierta pide recargar al cambiar la versión, como hoy.

## Ruta nueva

| Ruta | Permiso | Respuesta | Errores | Límite | Requisito |
|---|---|---|---|---|---|
| `GET /api/nube/estado` | Cualquiera ve `estado`; el dueño ve todo | `{ estado: "apagado"\|"preparando"\|"listo"\|"falla", desde, respaldo, copiaExterna, gb }` | 429; 503 si Supabase no responde | 120 por minuto y dirección | NUBE-002, 007, 010 |

La contesta la puerta sin pasar por el motor, así que responde aunque esté apagado. En la Mac no existe y la interfaz no la pide.

## Rutas que cambian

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

## Entre la puerta y el motor
El pedido cifrado suma `ip`. El supervisor la entrega a la app en `x-kads-ip` junto al código de control de ese arranque; sin el código correcto, la app ignora la cabecera. La puerta ya descarta las cabeceras `x-kads-` que lleguen de internet.

Revisión de vida: `GET /vida` en el supervisor, puerto interno 8080, sin salida a internet. Responde 200 si su ciclo avanzó en el último minuto, también mientras espera turno o restaura, y además mira que la app conteste (le pregunta cada 15 s con 5 s de espera; un minuto seguido sin respuesta es 503, y mientras arranca solo cuenta tras su propio tope); si no, 503. La consulta Vercel con [`livenessProbe`](https://vercel.com/docs/daemons/config-reference) en `vercel.json`: cada 30 segundos, 5 de espera y 6 fallas seguidas para reiniciar.

`GET /__kads_motor` (solo por loopback y con el código de control) contesta `{ ocupado, faltan }`: `faltan` cuenta nombres únicos de anuncios activos, en fila o con un proceso (uno que solo espera la renovación del plan de la IA no cuenta: se retoma al arrancar), más 1 si algo más impide reiniciar (en la nube: toda sesión de IA, fichas, guiones, video propio, chats de imágenes, investigaciones, edición y exportación de anuncios, landings, embudo, cambiar, sketch). «Actualizar» lo usa para contar, y vuelve a contar después de guardar y antes de llamar al enlace. El apagado del motor usa la misma cuenta: con la app sana espera hasta 59 min; si la app ya terminó, o pasan 2 minutos seguidos sin una respuesta buena (`KADS_SIN_APP_MS` solo puede acortarlos), cierra la app, guarda y suelta el turno sin esperar más. Mientras «Actualizar» espera, una generación nueva se «sondea» primero en la app (`x-kads-sondeo: 1` + el código de control; contesta 204 después de sus porteros de ingreso y permiso y antes de cualquier ruta): quien no tiene sesión o permiso recibe su 401/403, sin el número de trabajos; si la app no contesta, un 503 corto.

## Comando
`node deploy/nube/respaldo.mjs copiar-nube <carpeta>`: baja, comprueba y anota la fecha. Pide las claves sin mostrarlas. Sale con 0 solo si la copia abre completa.

## Repetir sin duplicar
Un pedido que quedó incierto no se repite solo: la respuesta trae `revisar: true`. Los pedidos a proveedores se retoman por su número guardado.
