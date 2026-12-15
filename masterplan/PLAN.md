# Plan de trabajo · Kads Studio

Generado por `masterplan.mjs plan` · 2026-12-15 · fase 4 (puertas) · rigor alto · perfil react-vite-supabase-vercel

## Objetivo
Llevar Kads Studio completa a la nube (Vercel + Supabase) conservando lo que ya funciona y, después, cobrarla a clientes. Métrica de éxito: Supuesto por confirmar: clientes que pagan y vuelven a producir un anuncio en su segundo mes.
Para: Negocios de e-commerce de Latinoamérica que se registran y pagan solos; antes, el usuario y su equipo · Supuesto por confirmar: 100 clientes de pago en 6 meses.
Versión elegida: recomendada.

## Flujo principal (prueba de punta a punta)
1. Se registra con Google y Kads le crea su espacio de negocio, separado de los demás
2. Elige un plan, paga y recibe su saldo del mes
3. Crea su primer producto con fotos y datos
4. Genera un anuncio de imagen: ve el costo, acepta y lo descarga
5. Elige uno de los 3 estilos de video, revisa el guion y ve el costo antes de producir
6. Sigue el avance y descarga el MP4 terminado
7. Invita a alguien de su equipo, que entra solo a ese espacio
8. Recarga saldo o cambia de plan cuando se le acaba

## Fuera de alcance
- Landings, embudo de WhatsApp y Shopify para clientes: después de 20 clientes activos; el equipo propio las conserva
- S.E.P y conexión con Meta para clientes: cuando se confirme qué permisos exige Meta
- Los otros estilos de video y Agregar o Clonar videos: se abren uno a uno al medir el costo real de los 3 primeros
- Oficina virtual, Fábrica, Sketch e investigación completa para clientes: después de estabilizar imagen y video
- App móvil nativa: se revisa con 100 clientes activos; la web debe funcionar en celular
- Otros idiomas en la interfaz: cuando haya demanda fuera de los países de habla hispana
- Que el cliente conecte sus propias claves o su cuenta de ChatGPT o Claude: no está previsto
- Quitar la app de la Mac o las copias instaladas: no está previsto

## Módulos
| Módulo | Para qué | Tareas | Olas |
|---|---|---|---|
| cuentas | Registro, espacio separado por negocio, equipo y permisos | — | — |
| saldo | Planes, pagos, saldo prepagado, recargas y topes de gasto | — | — |
| catalogo | Productos, biblioteca y archivos de cada negocio | — | — |
| generacion | Fila de trabajos, motores y proveedores de IA sin cobrar dos veces | — | — |
| imagen | Anuncios de imagen de principio a fin | — | — |
| video | Guion, producción y entrega en 3 estilos | — | — |
| operacion | Panel del dueño: clientes, costos, errores y respaldos | — | — |

## Hoja de ruta
| Tramo | Fases | Estado | Tiempo |
|---|---|---|---|
| definir | 0, 1, 2 | hecho | — |
| disenar-y-aprobar | 3, 4, 5 | en curso | ~1.1 h (lleva 45 min) |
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
