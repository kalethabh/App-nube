# Copy de venta (títulos, textos e instrucción visual)

Dueño: `copy`. Alcance: el cerebro de copy que comparten Anuncios de imagen, Landings y Embudo de WhatsApp (y los ganchos de video), y el detector de texto genérico.

## Por qué existe (2026-12-02)

Pedido del usuario: los títulos y textos de las landings, del embudo de WhatsApp y de los anuncios de imagen salen genéricos, sin intención de compra y sin tomar bien la investigación de mercado; como las imágenes salen de esos textos, también salen genéricas. Debe trabajar como él (sus reglas de titulares) y con el método de Mayaverra (`.claude/skills/anuncios-imagen-ads/estructuras/mayaverra-manual.md`).

## Estado

- Todavía no existe el módulo compartido (`app/server/lib/copy/`): hoy cada sección escribe sus textos por su cuenta (`lib/imagen-ads/titulos.js` y `titulares.js`, `lib/embudo/textos.js`, `lib/landings/textos-js.js`).
- Pendiente: primer encargo después de los diagnósticos E7 (2026-12-02).
