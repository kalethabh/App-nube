# Plan de trabajo · Kads Studio

Generado por `masterplan.mjs plan` · 2026-12-15 · fase 4 (puertas) · rigor alto · perfil react-vite-supabase-vercel

## Objetivo
Dejar Kads Studio funcionando 100 % en la nube (Vercel + Supabase) para el usuario y su equipo, con la seguridad pendiente cerrada, y después mejorar sus bases técnicas y su experiencia. Métrica de éxito: Las 5 etapas pasan su prueba real y durante 30 días los anuncios se hacen solo en la nube, sin perder uno ni pagar dos veces.
Para: El usuario y su equipo · Un equipo de hasta 10 personas y un video armándose a la vez (supuesto).
Versión elegida: recomendada.

## Flujo principal (prueba de punta a punta)
1. Entra a Kads en la nube con Google
2. Encuentra allí los productos y anuncios que tenía en la Mac
3. Hace un anuncio de imagen: ve el costo, acepta y lo descarga
4. Hace un video: revisa el guion y el costo, y sigue el avance
5. Descarga el MP4 terminado
6. Abre una sección a alguien de su equipo
7. Actualiza Kads y todo sigue en su lugar

## Fuera de alcance
- Cobros, planes, tarjetas y suscripciones: fase futura, cuando el usuario lo pida
- Abrir Kads a clientes y separar datos por negocio: junto con los cobros
- Reescribir la app o pasarla a otra base de datos: si una sola máquina no alcanza
- Que el equipo use la IA de textos en la nube: cuando haya una clave de pago por uso (backlog)
- Cambiar kie.ai por APIMart y los textos a AI Gateway: después de encender la nube (backlog)
- Sincronizar la Mac y la nube al mismo tiempo: no está previsto
- Varios motores a la vez: si hay espera por videos casi todos los días
- App móvil nativa: no está prevista; la web debe servir en celular
- Quitar la app de la Mac o las copias instaladas: no está previsto

## Módulos
| Módulo | Para qué | Tareas | Olas |
|---|---|---|---|
| seguridad | Cerrar los pendientes de la auditoría antes de la nube | — | — |
| nube | Encender la misma Kads en Vercel y Supabase, por etapas y sin perder datos | — | — |
| bases | Pruebas, errores, respaldos y versiones (ola 2) | — | — |
| experiencia | Accesibilidad, errores claros y carga (ola 3) | — | — |

## Hoja de ruta
| Tramo | Fases | Estado | Tiempo |
|---|---|---|---|
| definir | 0, 1, 2 | hecho | — |
| disenar-y-aprobar | 3, 4, 5 | en curso | ~1.1 h (lleva 1 h 04) |
| construir | 6 | pendiente | ~3.3 h |
| publicar | 7 | pendiente | ~45 min |
| operar | 8 | pendiente | ~0 min |

Tiempo restante estimado: ~5.2 h de trabajo con Claude (sin contar esperas de la persona).

## Olas
(salen de la fase 5: la ola 1 o 2 deja el esqueleto corriendo con las 8 bases; ninguna ola comparte archivos entre tareas)
## Siguiente paso
Cerrar la puerta de la fase 4 (puertas): `/masterplan:seguir`.

## Cómo se verifica
El gate (lint, typecheck, pruebas y build) se define en la fase 5 en `masterplan/plan/gate.md`.
Límites de módulos: `masterplan.mjs modulo revisar`. Instrucciones a agentes: `masterplan.mjs instruccion revisar`.
