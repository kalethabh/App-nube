---
name: paso-1-radar-productos
description: Paso 1 del ecosistema de marcas de laboratorio de Ecomm X. Encuentra suplementos y productos de belleza fabricables en laboratorio (polvos, cápsulas, gomitas, gotas, cremas, sérums) que escalan en EE. UU. y Reino Unido, con Kalodata y TrendTrack, para crear una marca propia. Úsala cuando el usuario pida "radar de marcas de laboratorio", "qué suplemento o producto de belleza lanzo con marca propia", "qué marca de suplementos puedo replicar" o "empecemos el ecosistema de marcas". No la uses para Temu, Amazon, productos demostrables, gadgets, hogar, carro, mascotas, importación ni dropshipping, que tienen sus propias skills.
---

# Radar de productos · paso 1

Objetivo: una lista corta (8 a 12) de productos fabricables en laboratorio con demanda probada en EE. UU. o Reino Unido y espacio en los países de destino del usuario. Termina cuando el usuario elige uno.

Antes de empezar, lee las reglas globales en `${CLAUDE_PLUGIN_ROOT}/skills/paso-0-ecosistema-marcas/SKILL.md` si no lo hiciste en esta conversación.

## Arranque

1. Pregunta solo lo que falte, en una sola interacción: países de destino; si hay categorías que priorizar o excluir. Por defecto: suplementos y belleza fabricables (polvos, sobres, cápsulas, gomitas, gotas, cremas, sérums, parches). Fuera de alcance: aparatos (láser, LED, EMS, cepillos eléctricos) y ropa; se listan aparte, sin puntaje.
2. Anuncia el costo estimado (150 a 450 créditos de TrendTrack, menos de 1 de Kalodata) y arranca.

## Proceso

**A. Criba barata en Kalodata (TikTok Shop, US y GB).** `product_rank` por categoría y por palabras de problema ("bloating", "lymphatic", "hair growth", "sleep", "menopause", "gut", "skin"), últimos 30 días; `category_search` para ubicar categorías. Anota ventas, crecimiento y formato. Si Kalodata no responde (corre en la computadora del usuario), dilo y sigue solo con TrendTrack.

**B. Confirmación en TrendTrack (Meta y tiendas propias).**
- `product_launch_radar` y `search_shops` con `limit` 10, ordenados por ventas, incluyendo la categoría madre (por ejemplo "Beauty & Fitness" o "Health"). Cobran 4 créditos por resultado: no repitas búsquedas que se pisan.
- Por candidato, conteos con `search_ads` (`keywords=[producto, problema]`, `keyword_mode=all`, `limit=1`, ~2 créditos): anuncios activos en el origen y en cada país de destino con `ad_countries`.
- Para cada candidato fuerte, busca por el problema sin filtros (regla global 4) para no perder al líder del canal.

**C. Marcas consolidadas de referencia.** Lista aparte las marcas con más de USD 100.000 de ingresos estimados en 30 días, más de 30 anuncios activos y crecimiento de anuncios mayor a 10 % en 30 días, con mercado principal en EE. UU. o Reino Unido. Son las candidatas a la investigación profunda del paso 2.

## Puntaje (0 a 10)

| Criterio | Puntos | Cómo se mide |
|---|---|---|
| Demanda | 0–3 | Ventas en TikTok Shop e ingresos estimados de tiendas |
| Aceleración | 0–3 | Crecimiento de ventas, de anuncios o de tráfico en 30 días |
| Validación cruzada | 0–2 | Señal en Meta y en TikTok Shop a la vez |
| Espacio en el país de destino | 0–2 | Pocos anuncios activos en el idioma local, o solo pruebas recientes |

El puntaje mide la fuerza de la evidencia, no el encaje con la operación del usuario. Por cada candidato: formato, precio, líder por canal, nivel de sofisticación (Schwartz 1–5), Dato e Inferencia separados y el porqué del puntaje.

## Entregable

Página HTML con la plantilla Ecomm X (lee `${CLAUDE_PLUGIN_ROOT}/skills/paso-0-ecosistema-marcas/references/estilo-entregables.md`):
- Título con el hallazgo y su cifra ("Drenaje linfático y PDRN encabezan el radar…").
- Fila de métricas: candidatos, puntaje máximo, países medidos, créditos usados.
- Filtros por categoría y por estado (océano azul, competido, mecanismo nuevo).
- Una tarjeta por candidato, ordenadas por puntaje.
- Tabla de marcas consolidadas de referencia.
- Sección "Limitaciones y notas": cifras redondas del radar de lanzamientos (son orden de magnitud), conteos inflados (por ejemplo, clínicas en "lymphatic drainage"), copy frente a video, alcance subestimado fuera de la UE.

Cierra con la recomendación de 1 a 3 productos para el paso 2, los créditos usados y la pregunta de cuál elige. Pasa el checklist de auditoría antes de entregar.

## Trampas

- Los ingresos del radar de lanzamientos salen redondos (precio × unidades enteras).
- Datos incoherentes (millones de ingresos con pocas visitas al mes): descarta la señal y dilo.
- La búsqueda por copy no lee el video: un producto puede vender mucho y tener 0 resultados por copy.
