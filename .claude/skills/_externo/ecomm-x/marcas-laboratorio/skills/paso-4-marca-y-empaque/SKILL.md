---
name: paso-4-marca-y-empaque
description: Paso 4 del ecosistema de marcas de laboratorio de Ecomm X. Crea la marca de un suplemento o producto de belleza propio como una agencia de branding (referencia de EE. UU. o Reino Unido, nombres para aprobar, título premium del empaque y mockup fotorrealista en Higgsfield) y, solo si se pide, la identidad completa y el manual. Úsala cuando el usuario pida naming, empaque, packaging o el mockup de su producto de marca propia, o comparta una marca o un empaque como referencia para ella. No la uses para creativos de anuncios ni para productos importados de Temu o Amazon.
---

# Marca y empaque · paso 4

Este paso sigue el prompt maestro de agencia de branding (`references/prompt-maestro.md`) con las reglas del ecosistema encima. Lee las reglas globales en `${CLAUDE_PLUGIN_ROOT}/skills/paso-0-ecosistema-marcas/SKILL.md` si no lo hiciste en esta conversación.

## Reglas de este paso

1. **La referencia es un líder de EE. UU. o Reino Unido.** Si el usuario no trae una, propón 2 o 3 líderes de la categoría o de otra categoría con un empaque admirado (por ejemplo, gomitas o bebidas en polvo DTC). Nunca uses competidores locales como referencia.
2. **Inspiración sin imitación.** Toma los principios (un color fuerte, nombre protagonista, mascota simple, ritual diario…), nunca sus activos (logo, mascota, combinación de colores reconocible, composición exacta, frases).
3. **Nombres antes que cualquier visual**, aprobados por el usuario.
4. **Título del frente premium**, aprobado por el usuario. Dice qué es el producto (categoría o formato) en 2 a 4 palabras, coherente con la marca. Sin claims, sin slogans, sin beneficios. Jerarquía fija: nombre → título → dato de credibilidad (por ejemplo "4 plantas · 1.500 mg por sobre") → sabor o variante → cantidad.
5. **Solo el mockup del producto** hasta que el usuario pida más (identidad, logo, aplicaciones, manual).
6. **Revisa cada imagen antes de mostrarla** (ver `references/higgsfield.md`).
7. **Pide aprobación en cada hito** y no avances sin ella.

## Secuencia

**A. Referencia y análisis (corto).** Investiga la marca de referencia con búsqueda web (fuentes con link) y, si hay imagen, lee su empaque. Entrega en el chat: 5 principios que explican la marca, qué es transferible y qué no se replica, y 3 a 5 oportunidades de diferenciación frente a los empaques de la categoría. Distingue observación de interpretación.

**B. Naming → aprobación.** Propón 8 a 12 nombres en una tabla: nombre, idea, pronunciación, personalidad y riesgo preliminar. Haz una búsqueda web de cada finalista ("<nombre>" company, "<nombre>" suplemento, "<nombre>" marca + país): descarta los que ya use una empresa de salud o bienestar y dilo. Marca 3 favoritos con su porqué. Aclara que falta la verificación oficial (en Colombia, la SIC, clases 5 y 32; dominios; Instagram) y que no afirmas que ninguno esté libre. Pide la aprobación con una pregunta de selección múltiple.

**C. Título del frente → aprobación.** Propón 3 títulos premium para el nombre aprobado, con su lectura (cuál entiende mejor el público local, cuál suena más premium). Puede ir en la misma pregunta que el naming si el usuario prefiere avanzar rápido.

**D. Mockup del producto → aprobación.** Un mockup por nombre aprobado (o 2 a 4 variantes de color si el usuario las pide) con el formato del brief del paso 3 (bolsa, caja, frasco) y sus unidades (sobres, sticks). Muéstralos en una galería, con una línea crítica por imagen y tu recomendación. Reporta los créditos de Higgsfield usados.

**E. Solo si el usuario lo pide:** rutas creativas completas, identidad definitiva, sistema de empaques, aplicaciones y manual, siguiendo las fases 2 a 6 del prompt maestro, siempre con estas reglas encima.

## Qué no hacer

- No generar tableros de identidad, logos sueltos ni escenas de uso sin que los pidan.
- No poner en el empaque "piernas livianas", "adiós a…", "elimina…", "quema…" ni ninguna promesa.
- No inventar dosis, ingredientes ni certificaciones: usa los del brief del paso 3 y márcalos como de ejemplo hasta que el laboratorio confirme.
- No presentar un mockup como arte final de impresión.
