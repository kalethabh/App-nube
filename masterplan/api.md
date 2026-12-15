# API · Kads Studio en la nube

Fases 3 y 4 · 2026-12-15 · Las rutas de la app no cambian de forma. Solo lo nuevo o distinto.

## Reglas
- Todo entra por la puerta, en el mismo dominio, con la sesión en cookie `HttpOnly`. Se conserva el formato de error de la app: `{ "error": "texto para la persona" }`.
- Lo nuevo agrega `codigo` al lado de `error`; las pantallas viejas lo ignoran.
- La app y el motor salen siempre en la misma versión, así que no hay versiones de API. La pantalla abierta pide recargar al cambiar la versión, como hoy.

## Rutas nuevas

| Ruta | Permiso | Respuesta | Errores | Límite | Requisito |
|---|---|---|---|---|---|
| `GET /api/nube/estado` | Cualquiera ve `estado`; el dueño ve todo | `{ estado: "apagado"\|"preparando"\|"listo"\|"falla", desde, respaldo, copiaExterna, gb }` | 429; 503 si Supabase no responde | 120 por minuto y dirección | NUBE-002, 007, 010 |
| `GET /api/nube/vigilar` | `CRON_SECRET`, comparado en tiempo constante | `{ aviso: "cayo"\|"volvio"\|null }`; repetirla no repite el correo | 401; 503 | Cada 5 minutos | NUBE-013 |

Las dos las contesta la puerta sin pasar por el motor, así que responden aunque esté apagado. En la Mac no existen y la interfaz no las pide.

## Rutas que cambian

| Ruta | Cambio | Requisito |
|---|---|---|
| `PUT /api/claves` y `POST /api/claves/otra-app` | En la nube: 409 `CLAVES_EN_VERCEL`, sin escribir | NUBE-002 |
| `POST /api/landings/:id/medir` y las demás de `rutas/landings.js` que abren una página ajena | Sin navegador protegido: 409 `FUNCION_CERRADA_EN_NUBE` | PRE-009 |
| Cualquiera que descargue una dirección | 400 `DIRECCION_NO_PERMITIDA` | PRE-002 |
| `POST /api/acceso/entrar` y `/registro` | 429 `DEMASIADOS_INTENTOS` con `Retry-After` | PRE-003 |
| Sección protegida sin migración | 403 `PERMISOS_SIN_PREPARAR` | PRE-005 |
| Sección con IA de textos, en la nube y sin ser dueño | 403 `SOLO_DUENO_EN_NUBE` | NUBE-014 |
| `POST /api/actualizar/publica` y `/api/github/actualizar` | En la nube, con trabajos en curso: 202 `{ esperando: n }` y publica al terminar | NUBE-009 |

## Entre la puerta y el motor
El pedido cifrado suma `ip`. El supervisor la entrega a la app en `x-kads-ip` junto al código de control de ese arranque; sin el código correcto, la app ignora la cabecera. La puerta ya descarta las cabeceras `x-kads-` que lleguen de internet.

Revisión de vida: `GET /vida` en el supervisor, puerto interno 8080, sin salida a internet. Responde 200 si su ciclo avanzó en el último minuto, también mientras espera turno o restaura; si no, 503. La consulta Vercel con [`livenessProbe`](https://vercel.com/docs/daemons/config-reference) en `vercel.json`: cada 30 segundos, 5 de espera y 6 fallas seguidas para reiniciar.

## Comando
`node deploy/nube/respaldo.mjs copiar-nube <carpeta>`: baja, comprueba y anota la fecha. Pide las claves sin mostrarlas. Sale con 0 solo si la copia abre completa.

## Repetir sin duplicar
Un pedido que quedó incierto no se repite solo: la respuesta trae `revisar: true`. Los pedidos a proveedores se retoman por su número guardado.
