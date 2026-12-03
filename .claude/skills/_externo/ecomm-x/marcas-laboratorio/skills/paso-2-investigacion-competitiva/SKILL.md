---
name: paso-2-investigacion-competitiva
description: Paso 2 del ecosistema de marcas de laboratorio de Ecomm X. Investigación competitiva en 6 etapas con TrendTrack y Kalodata (investigación maestra, ganadores, hooks, saturación de ángulos, avatares y validación por país) de una marca de suplementos o belleza que se quiere replicar con marca propia. Úsala cuando el usuario pida investigar o desarmar una marca de suplementos o belleza, pegue un link de TrendTrack de una marca de esas categorías, o diga "sigue", "etapa N" o "haz todas las etapas" dentro de esa investigación. No la uses para productos de Temu o Amazon, productos demostrables, gadgets ni investigaciones de importación o dropshipping.
---

# Investigación competitiva · paso 2

Desarma una marca de referencia (o un producto de esa marca) y su mercado, y dice qué se puede llevar a cada país de destino. Lee las reglas globales en `${CLAUDE_PLUGIN_ROOT}/skills/paso-0-ecosistema-marcas/SKILL.md` si no lo hiciste en esta conversación.

## Reglas propias de este paso

1. **Ritmo.** Por defecto, una etapa por turno: entrégala completa y pregunta si sigues. Si el usuario dice "haz todas las etapas", usa el modo continuo.
2. **Cobertura completa.** Cada etapa lleva todas sus secciones. Si falta un dato, investígalo; si no existe, dilo. Nunca entregues una versión resumida.
3. **Evidencia por anuncio:** ID (facebook_…), fechas, anuncios del guion o del creativo, días al aire, alcance o impresiones y link al medio (Media URL).
4. **Inglés con traducción** al lado.
5. **Saturación por país de destino.** En las etapas 3 y 4, cada gancho y cada ángulo lleva la saturación en el origen y en cada país de destino, medidas por separado con `ad_countries={"include":["CO"]}` (unos 2 créditos por medición). Usa la fatiga del origen como pronóstico.
6. **Competidores sin huecos** (regla global 4) antes de nombrar referencias.
7. **Línea de cobertura** al cierre de cada etapa: canales, países y búsquedas revisadas, y las que no.
8. **Corrige errores de etapas anteriores** al inicio de la etapa siguiente y dilo.

## Etapas

0. Arranque: países de destino, búsqueda de competidores por problema, `brief_competitor`, brandtracker (pide permiso antes de agregar), gemelas y clones.
1. Investigación maestra (11 secciones, incluye el mapa de formatos por canal).
2. Ganadores: solo evidencia de escala (3 de 5 señales).
3. Base de hooks (40 a 50, marca y competidores, 12 categorías).
4. Mapa de saturación de ángulos (origen y cada país).
5. Avatares (6 a 9, con saturación por país).
6. Validación por país (un análisis por cada país, con permanencia: prueba, sostenido, consolidado).

El detalle de cada etapa está en `references/etapas.md`. Las herramientas, recetas, costos, trampas, limitaciones y riesgos están en `references/herramientas.md`: léelo antes de la primera búsqueda.

## Modo continuo ("haz todas las etapas")

Corre las etapas que faltan en el mismo turno, en orden. Recolecta primero los datos de varias etapas a la vez (por ejemplo, todos los conteos de ángulos en origen y en cada país) para ahorrar llamadas. Al terminar, escribe el resumen de traspaso.

## Entregable: una página viva

Una sola página HTML por producto, con la plantilla Ecomm X (`${CLAUDE_PLUGIN_ROOT}/skills/paso-0-ecosistema-marcas/references/estilo-entregables.md`). Cada etapa es una sección nueva; republica el mismo artifact al terminar cada etapa para que el usuario tenga un solo link.

Componentes por etapa:
- Etapa 1: fila de métricas de la marca, tabla de competidores con el líder por canal, tarjetas de anuncios top, escala de Schwartz, tabla de formatos por canal.
- Etapa 2: tarjeta por ganador (métricas, gancho con traducción, estructura en píldoras, razón de escala, links).
- Etapa 3: tarjetas de hooks con filtros por fuente, categoría, saturación y país.
- Etapa 4: barras de saturación por ángulo, una por país (verde baja, ámbar media, rojo alta).
- Etapa 5: tarjetas de avatar con su saturación por país.
- Etapa 6: grilla de cruce por país (ya existe, parecido, no existe, sin verificar) y veredicto por país.

En el chat, al cerrar cada etapa: 2 o 3 líneas con el hallazgo principal, limitaciones, riesgos de promesas, línea de cobertura, créditos usados y "¿Sigo con la etapa N?". No repitas en el chat lo que ya dice la página.

## Resumen de traspaso

Al terminar la etapa 6 (o la 5), escribe un archivo .md: marca y mercado por canal, oferta y contradicciones, ganadores con IDs y links, estructura base, saturación en el origen y por país, avatares, validación por país, hipótesis y combinación recomendada, riesgos y límites, y el siguiente paso. Separa datos de inferencias. Envíalo como archivo y recomienda seguir en un chat nuevo adjuntándolo. Si el usuario adjunta uno al empezar, úsalo y no repitas búsquedas.

Antes de cerrar el paso, pregunta por el carril (A: validar con genérico; B: producto propio) y pasa el checklist de `${CLAUDE_PLUGIN_ROOT}/skills/paso-0-ecosistema-marcas/references/auditoria.md`.
