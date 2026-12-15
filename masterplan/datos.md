# Datos · Kads Studio en la nube

Fases 3 y 4 · 2026-12-15 · Solo lo que cambia. El esquema actual (`deploy/supabase-*.sql`) se conserva.

## Dónde vive cada cosa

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

## Cambios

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

## Marca de un pedido de pago
Vive junto al archivo de salida, en el `.kie-pendiente.json` que el motor ya usa, y en uno igual para voz. Hoy se escribe al recibir el número; ahora también antes:

| Contenido | Significa | Al volver de un corte |
|---|---|---|
| `{ huella, intento }` | Se iba a pedir | «Por revisar»; solo una persona decide repetir |
| `{ huella, taskId }` | Pedido aceptado | Se retoma por su número |
| No existe | No se pidió, o ya terminó | Se puede pedir |

En la nube, el respaldo sube primero los archivos de menos de 1 MB y publica; los grandes van en la versión siguiente. El supervisor anota la hora del último respaldo fuera de los datos respaldados, y el motor espera a que sea posterior a su marca antes de pedir. En la Mac basta escribirla en el disco. Los índices actuales alcanzan para un equipo: la limpieza revisa 100 filas por minuto.

**Fechas:** se guardan en UTC y se muestran en la hora del navegador.

## Cambios de estado

| Dato | De → a | Cuándo |
|---|---|---|
| Pedido | pendiente → trabajando → listo | Camino normal |
| Pedido | pendiente o trabajando → incierto | Se cerró el motor o la página; nunca se repite solo |
| Cuenta | pendiente → socio, empleado o rechazado | Lo decide el dueño |
| Motor | apagado → preparando → listo → apagado | Encender y apagar en orden |

## Qué pasa al borrar

| Se borra | Efecto |
|---|---|
| Una persona en Supabase Auth | Se borra su fila de `kads_usuarios`; sus anuncios quedan, porque son del equipo |
| Un pedido | Se borran sus tramos |
| Un producto o anuncio | Va a la papelera de la app, como hoy |

## Retención

| Dato | Cuánto |
|---|---|
| Pedidos, tramos y archivos en tránsito | 24 horas después de vencer |
| Respaldos | El vigente, los 30 más recientes y el último de cada día durante 7 días |
| Copia en el disco | La decide el usuario; se aconseja guardar las 4 últimas |
| Cuentas rechazadas o retiradas | Hasta que el dueño las elimine |
| Registros de Vercel | Lo que dé el plan. Sin claves, correos ni textos de anuncios |

Datos personales: correo y nombre de quien entra, y las fotos que suba. Para borrar a alguien por completo se elimina en Supabase Auth y sale de los respaldos de la nube cuando vencen: 7 días, o más si casi no hubo cambios. Las copias en disco las borra el usuario.

## Migraciones
Al encender se pegan los tres SQL y uno nuevo, `deploy/supabase-motor-2.sql`, con lo de arriba. BASE-006 los pasa a `supabase/migrations/` sin cambiar su efecto.

## Recuperación
Si cae el motor, los pedidos pagados y los textos pierden como máximo 10 segundos; un archivo grande que no terminó de subir se vuelve a bajar del proveedor o a armar. Se pierden hasta 7 días si se pierde Supabase entero y se usa la copia del disco. Se ensaya en la etapa 1 y después cada 3 meses.
