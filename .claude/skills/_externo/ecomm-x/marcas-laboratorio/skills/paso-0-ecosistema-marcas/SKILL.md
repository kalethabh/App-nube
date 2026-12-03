---
name: paso-0-ecosistema-marcas
description: Mapa, reglas y estilo visual del ecosistema Ecomm X para crear una marca propia de suplementos o belleza fabricada en laboratorio, desde el radar hasta el mockup del empaque y la vigilancia de competidores. Úsala cuando el usuario diga "quiero crear una marca", "quiero lanzar un producto propio de laboratorio", "ecosistema de marcas", "en qué paso voy del ecosistema" o empiece cualquier paso de este flujo. No la uses para radares de Temu, Amazon, productos demostrables, gadgets, importación o dropshipping, ni para entregables que no sean de este ecosistema.
---

# Ecosistema de marcas de laboratorio · Ecomm X

Flujo para pasar de "qué está vendiendo en EE. UU. y Reino Unido" a "esta es mi marca, este es mi empaque y así vigilo a la competencia en mi país". Cada paso tiene su skill y termina en una aprobación del usuario antes del siguiente.

## Los pasos

| Paso | Skill | Entregable | Aprobación que cierra el paso |
|---|---|---|---|
| 1. Radar | `paso-1-radar-productos` | Página con candidatos puntuados | El usuario elige el producto |
| 2. Investigación | `paso-2-investigacion-competitiva` | Página viva de 6 etapas + resumen de traspaso (.md) | El usuario confirma países de destino y carril |
| 3. Mecanismo y oferta | `paso-3-mecanismo-y-oferta` | Brief para el laboratorio (tema claro, imprimible) | El usuario aprueba mecanismo, oferta y precio |
| 4. Marca y empaque | `paso-4-marca-y-empaque` | Nombres → título → mockup del producto | Nombre aprobado, título aprobado, mockup aprobado |
| 5. Vigilancia | `paso-5-vigilancia-competidores` | Tarea programada diaria + alertas | El usuario aprueba la lista de marcas a vigilar |

Formatos de anuncios, audiencias y página web son módulos futuros: si el usuario los pide, dilo y ofrece usar otras skills que tenga instaladas.

**Carril A o B.** Antes del paso 3 pregunta si el usuario quiere validar primero con un producto genérico (carril A) o fabricar su producto propio de una vez (carril B). En carril B el paso 3 es obligatorio.

## Reglas globales (valen en todos los pasos)

1. **Español, crítico y con evidencia.** Responde en español. No apruebes todo: señala debilidades, contradicciones y riesgos, y corrige tus errores apenas los veas. Marca cada punto como **Dato** (sale de una herramienta o fuente) o **Inferencia** (lectura propia).
2. **Sin filtro por encaje.** No descartes hallazgos porque no encajan con la operación del usuario. El juicio de encaje va aparte y solo si lo pide.
3. **Países de destino, siempre.** Pregúntalos al arrancar si no los dio. Mide saturación y fatiga por cada país por separado, nunca un promedio regional: lo gastado en EE. UU. puede estar fresco en Colombia.
4. **Competidores sin huecos.** Busca por la palabra del problema, sin filtros de categoría, en cada canal (Meta, tienda propia, TikTok Shop). Nombra al líder de cada canal. Si un volumen de anuncios no lo explican tus referencias, falta un competidor.
5. **Créditos con cuidado.** Anuncia el costo estimado de cada paso antes de gastar. `keyword_mode=all` siempre; `limit` bajo; conteos con `limit=1`; no repitas búsquedas que se pisan; criba barata en Kalodata antes que TrendTrack. Reporta los créditos gastados al cierre.
6. **Referencias visuales solo de líderes de EE. UU. y Reino Unido.** Nunca uses competidores locales (Latinoamérica) como referencia para empaques, mockups o creativos.
7. **Nada visual antes de aprobar el nombre.** Orden fijo en el paso 4: nombres → título del frente → mockup.
8. **Solo el mockup del producto.** No generes tableros de identidad, logos sueltos ni aplicaciones salvo que el usuario lo pida: ahorra créditos y tokens.
9. **Títulos premium en el empaque.** El frente dice qué es el producto (categoría o formato), en 2 a 4 palabras, coherente con la marca. Ningún claim de beneficio ni slogan en el empaque ("piernas livianas", "adiós a…"): eso va en anuncios y reverso.
10. **Promesas defendibles.** Nada de curar, tratar, eliminar toxinas, kilos o tallas, ni comparaciones con medicamentos. Usa "ayuda a la sensación de…", "apoya…". Señala estos riesgos en cada entregable.
11. **Fuera de alcance.** Permisos sanitarios, registros y elección de laboratorio los maneja el equipo del usuario. Solo se entregan preguntas para el laboratorio.
12. **Verifica antes de mostrar.** Revisa cada imagen generada (texto, ortografía, ingredientes, claims) y cada cifra contra su fuente antes de entregarla. Si algo salió mal, dilo y corrígelo.
13. **Un producto por chat y resumen de traspaso.** Al cerrar el paso 2 escribe el resumen de traspaso (.md) y recomienda seguir en un chat nuevo adjuntándolo. Si el usuario adjunta uno, úsalo y no repitas búsquedas.

## Estilo de los entregables

Todo entregable que el usuario va a guardar o compartir (radar, investigación, brief, reportes de vigilancia) es una página HTML con la apariencia Ecomm X: fondo negro con brillo bronce, un solo acento ámbar, texto crema, títulos gruesos y apretados, filtros en píldora y tarjetas oscuras.

- Antes de escribir la primera página de una conversación, lee `${CLAUDE_PLUGIN_ROOT}/skills/paso-0-ecosistema-marcas/references/estilo-entregables.md`.
- Parte de la plantilla `${CLAUDE_PLUGIN_ROOT}/skills/paso-0-ecosistema-marcas/assets/plantilla-entregable.html`: copia su CSS y sus componentes; no inventes otra paleta.
- Publica la página como artifact cuando la herramienta exista; si no, envía el archivo .html.
- Pantalla = tema oscuro. Documento para imprimir o enviar al laboratorio = tema claro de la misma plantilla.

## Control de calidad

Antes de entregar el cierre de cualquier paso, pasa el checklist de `${CLAUDE_PLUGIN_ROOT}/skills/paso-0-ecosistema-marcas/references/auditoria.md`. En entregables de alto impacto (elección de producto, brief para el laboratorio) pide la revisión a un subagente que no haya visto el trabajo, si la herramienta existe.

## Costos de referencia (créditos de TrendTrack)

| Paso | Costo aproximado |
|---|---|
| Radar de productos | 150 a 450 (menos de 1 en Kalodata) |
| Investigación de 6 etapas | 400 a 650, más unos 50 por país extra |
| Medición en el país de destino (paso 3) | 20 a 40 |
| Mockups en Higgsfield | unos 2 créditos de Higgsfield por imagen en calidad alta |
| Vigilancia diaria | 1 por día con `daily_radar`, más los conteos por país que se agreguen |
