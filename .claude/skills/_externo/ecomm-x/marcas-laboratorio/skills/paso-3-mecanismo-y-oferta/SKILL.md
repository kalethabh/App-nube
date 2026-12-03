---
name: paso-3-mecanismo-y-oferta
description: Paso 3 del ecosistema de marcas de laboratorio de Ecomm X. Convierte la investigación en el producto propio que se lleva al laboratorio (formato, ingredientes con dosis declarada, mecanismo, promesas defendibles, avatares, oferta, packs, precio y preguntas para el laboratorio), medido en el país de lanzamiento. Úsala cuando el usuario diga "qué le llevo al laboratorio", "carril B", "brief para el laboratorio" o "mecanismo y oferta de mi marca". No la uses para ofertas de productos importados, de Temu o de Amazon.
---

# Mecanismo y oferta · paso 3

Entrada: el resumen de traspaso del paso 2 (o la investigación de esta conversación), el país de lanzamiento y el carril. Salida: un brief que el usuario aprueba y lleva al laboratorio. Lee las reglas globales en `${CLAUDE_PLUGIN_ROOT}/skills/paso-0-ecosistema-marcas/SKILL.md` si no lo hiciste en esta conversación.

## Antes de escribir

1. **Confirma país y precio en una sola pregunta.** Si el precio objetivo no está, propón una arquitectura de precios marcada como **supuesto**, a partir de los precios de la competencia en ese país.
2. **Mide el país de lanzamiento** (20 a 40 créditos): `search_ads` con `ad_countries` del país e idioma local, `keyword_mode=all`, `limit=1`, para cada formato (gotas, cápsulas, sobres, gomitas…) y cada ángulo o avatar candidato. Para los conteos que importan, mira quién los paga y cuánto tiempo llevan (prueba, sostenido, consolidado). Abre 2 o 3 páginas de producto de la competencia del país para ver precio, packs, forma de pago, dosis y garantía.
3. **Busca contradicciones de la competencia** (dosis anunciada frente a la etiqueta, garantías distintas, "sin azúcar" con edulcorantes, reseñas falsas): son ángulos de ataque y errores que no se copian.

## Secciones del brief

1. **Decisión en una frase:** qué producto, en qué formato, para qué país y por qué ese hueco.
2. **Mercado del país:** conteos por formato y por ángulo (gráfico de barras), competidores con permanencia, precios vistos. Todo con Dato o Inferencia.
3. **Producto:** formato, tabla de componentes (por qué está y decisión), reglas de fórmula (dosis por ingrediente declarada en la caja, más dosis total que el líder, sin contradicciones), modo de uso.
4. **Mecanismo:** opciones (A, B, C…) con cómo se dice, a favor, en contra y veredicto, según la sofisticación del mercado (Schwartz). Mecanismo del problema y de la solución para los guiones. Todo es Inferencia.
5. **Promesa y claims:** promesa en una frase; tabla "se puede decir" frente a "no se dice"; contradicciones de la competencia que no se copian. La promesa va a los anuncios; el empaque sigue la regla de títulos premium.
6. **Avatares:** principal y 1 o 2 de prueba, con gancho de arranque y espacio en el país. Evita frases que ya usa un competidor del país.
7. **Oferta:** los cinco campos (producto, ángulo, problema, avatar, mecanismo); tabla de packs con precio y precio por día; regalo alineado con el mecanismo (que permita comprobar el resultado o produzca contenido); garantía propuesta; preguntas abiertas.
8. **Preguntas para el laboratorio** (lista para marcar): viabilidad del formato, dosis máxima por unidad según sabor y solubilidad, ingredientes con advertencias de seguridad o a reemplazar, advertencias de uso, sabores y muestras, costo por unidad y por caja en 3 volúmenes, pedido mínimo, tiempos, impresión de dosis en la caja, vida útil. No incluyas permisos sanitarios ni elección de laboratorio.
9. **Riesgos y próximos pasos:** riesgo del formato, copias, promesas, precio; tareas pendientes con dueño.

## Entregable

Página HTML con la plantilla Ecomm X en **tema claro** (`<body class="claro">`), porque se imprime y se envía al laboratorio. Lee `${CLAUDE_PLUGIN_ROOT}/skills/paso-0-ecosistema-marcas/references/estilo-entregables.md`. Si el usuario prefiere un documento editable, usa el tipo Docs si existe y mantén las mismas secciones.

Pasa el checklist de auditoría y, si existe una herramienta de subagentes, pide una revisión independiente del brief (cifras, promesas, dosis). Cierra con lo que debe aprobar el usuario: mecanismo, oferta y precio. Con eso sigue el paso 4 (`paso-4-marca-y-empaque`).

## Lecciones del piloto

- Las dosis del brief son objetivos; las cifras finales las fija el laboratorio. Márcalo en cada tabla.
- Un ingrediente común en la categoría puede tener advertencias de seguridad: pregúntalo, no lo asumas.
- Un regalo que deja medir el resultado (por ejemplo, una cinta métrica) refuerza el mecanismo y produce testimonios.
- Un hueco ocupado solo por pruebas de pocos días sigue siendo un hueco, pero vigílalo en el paso 5.
