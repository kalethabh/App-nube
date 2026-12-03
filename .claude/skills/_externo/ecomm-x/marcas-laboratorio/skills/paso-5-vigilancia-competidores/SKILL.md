---
name: paso-5-vigilancia-competidores
description: Paso 5 del ecosistema de marcas de laboratorio de Ecomm X. Vigila cada día con TrendTrack los anuncios de los competidores de una marca propia de suplementos o belleza, en EE. UU., Reino Unido y cada país de destino, y deja una tarea programada con alertas. Úsala cuando el usuario diga "vigila a los competidores de mi marca", "monitoreo diario de competidores" o "avísame si la competencia de mi marca lanza algo". No la uses para radares diarios de Temu, Amazon o productos demostrables.
---

# Vigilancia de competidores · paso 5

Lee las reglas globales en `${CLAUDE_PLUGIN_ROOT}/skills/paso-0-ecosistema-marcas/SKILL.md` si no lo hiciste en esta conversación.

## Montaje (una vez por marca)

1. **Lista de vigilancia.** Propón 5 a 10 marcas a partir del paso 2 y del paso 3: la referencia de EE. UU. o Reino Unido, el líder de cada canal y los competidores directos del país de destino (incluidos los entrantes en prueba). El usuario la aprueba.
2. **Brandtracker.** Revisa cuáles ya están (`list_tracked_brands`). Pide permiso antes de agregar las que faltan (`add_to_brandtracker`, cuesta créditos) y explica que sin eso no hay transcripciones ni radar diario.
3. **Palabras del país.** Define 3 a 6 búsquedas por país en el idioma local (problema, formato, mecanismo y los huecos del brief), cada una con `keyword_mode=all`.
4. **Tarea programada.** Con las herramientas de tareas programadas de la sesión (búscalas con la búsqueda de herramientas), crea una tarea diaria a una hora que el usuario elija, con la aprobación del usuario. El mensaje de la tarea debe ser autosuficiente: marcas, países, búsquedas, umbrales y formato de salida. Llámalo "tarea programada" al hablar con el usuario. Di qué modo de aprobación quedó.

## Qué hace cada corrida diaria

1. `daily_radar` (1 crédito plano): actividad de las marcas seguidas.
2. Por país de destino: `search_ads` con `ad_countries`, `sort_by=newest`, `status=active`, `limit` 5 a 10, por cada búsqueda del país.
3. Compara con la corrida anterior (guarda un archivo de estado con IDs ya vistos si la tarea puede escribir archivos; si no, usa la fecha de inicio de cada anuncio).

## Alertas (solo si pasa algo)

| Alerta | Umbral |
|---|---|
| Nuevo entrante en un hueco del brief | Primer anuncio de un anunciante nuevo en una búsqueda del país |
| Prueba que se consolida | Un anunciante de prueba cumple 14 días o duplica anuncios |
| Ángulo o formato nuevo de un líder | Gancho o formato que no estaba en la investigación |
| Clon | Copy traducido literal o uso del nombre de la marca de referencia |
| Escala | Un creativo suma varias versiones en 7 días |

Cada alerta: qué pasó, evidencia (ID, fecha, días, link al medio, landing), por qué importa para la marca del usuario y qué hacer.

## Entregables

- Corrida diaria sin alertas: una línea ("sin cambios relevantes", créditos usados).
- Corrida con alertas o resumen semanal: página HTML con la plantilla Ecomm X (`${CLAUDE_PLUGIN_ROOT}/skills/paso-0-ecosistema-marcas/references/estilo-entregables.md`), con tarjetas por alerta y filtros por país y tipo de alerta.

## Costo

Unos 1 a 15 créditos por día según el número de búsquedas por país. Propón el presupuesto mensual al montar la tarea.
