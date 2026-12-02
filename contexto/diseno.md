# Diseño y experiencia (dueño: `diseno`)

Identidad de marca, sistema de diseño (`app/src/estilos/`, `app/src/componentes/`, `app/src/marco/`, fuentes, logo, `DISENO.md`) y presentación de todas las pantallas. La lógica y `app/server/` son de cada sección.

## Estado actual de la app (antes del rediseño)

- Tema predeterminado «juego» (Ciudad creativa: rosa/violeta, portada ilustrada) y su versión clara; tema «oscuro» clásico con lima `#9DF626`. Títulos en Bricolage Grotesque y texto en Inter (genérica). Unos 443 colores escritos a mano en las pantallas. No existe `DISENO.md`.

## Rediseño por fases

| Fase | Qué | Estado |
|---|---|---|
| 1 | Auditoría y 3 direcciones de marca | Hecha (2026-12-01, encargo E2, rama `ag/diseno/fase-1-identidad`); espera la elección del usuario |
| 2 | Sistema de diseño (tokens, fuentes, componentes, `#/componentes`, `DISENO.md`) | Pendiente |
| 3 | Marco: menú, barra superior, transiciones, avisos | Pendiente |
| 4 | Pantallas por grupos: Crear → Tu contenido → Seguimiento y Ajustes → Oficina | Pendiente |
| 5 | Pulido | Pendiente |

## Fase 1 (2026-12-01, E2)

- `diseno/capturas/antes/`: 18 pantallas en oscuro (tema juego) y claro, más 3 del oscuro clásico, JPG a 1440 px.
- `diseno/propuestas/auditoria.md`: problemas por pantalla con prioridad. Los altos: nombres del menú que no coinciden con las pantallas («Progreso» abre «Mis anuncios», «Nuevo anuncio» abre «Anuncios de video»), el botón flotante de Valentina tapa contenido, «Crear anuncios de imagen» sin dónde elegir el producto, «Borrar carpeta» con el mismo peso que «Abrir», Anuncios sin miniaturas, S.E.P con 8 controles antes del primer dato.
- `diseno/propuestas/A|B|C/`: logo e isotipo SVG (texto en trazos), `tokens.css` oscuro/claro, `README.md`, `maqueta.html` autocontenida (Inicio, Nuevo anuncio, Anuncios de imagen; fuentes incrustadas) y `capturas/` PNG.
  - A «Corte»: negro, blanco y lima; Bricolage Grotesque + Geist.
  - B «Taller»: crema, tinta y coral; Fraunces + Instrument Sans.
  - C «Señal»: azul noche, cobalto y naranja; Unbounded + Onest.
  - Las 6 fuentes: SIL OFL 1.1, verificada en el `LICENSE` de cada paquete `@fontsource-variable`.
- `diseno/propuestas/comparacion.md`: tabla y recomendación (A con la «señal en vivo» de C).
- Herramientas en `diseno/herramientas/` (fuera de `app/`): `capturar-pantallas.cjs` (capturas de la app en modo prueba), `armar-logos.mjs`, `direcciones.mjs` + `armar-maquetas.mjs` (generan logos, maquetas, tokens y fichas desde una sola configuración; necesitan `FUENTES_DIR` con los paquetes de fuentes y `opentype.js`), `probar-maquetas.cjs` (prueba y capturas).
- Pruebas: `node diseno/herramientas/probar-maquetas.cjs` → 27/27 (sin errores de consola, 2 fuentes cargadas, pantallas, tema y navegación, las 3 animaciones de cada dirección se mueven, nada se sale de su columna, todo lo que se toca mide 44 px o más, con «reducir movimiento» todo visible; `SIN_CAPTURAS=1` prueba sin reescribir las PNG). Contraste AA verificado para todos los colores de texto sobre fondo, tarjetas y botón. `capturar-pantallas.cjs` → 36/36 pantallas abren sin errores.
- Revisión `qa`: primero «no listo» (subrayado de B en 600 ms, cifras de C que cambiaban el texto en 700 ms y objetivos de menos de 44 px); corregido: subrayado en 400 ms, C pasó a «Cifras que ruedan» (dígitos con transform y opacity, 300 ms) y todos los objetivos a 44 px. Excepción escrita en las fichas: los indicadores de trabajo en curso se repiten en bucle.
- No se tocó `app/`.

## Pendiente del usuario

1. Elegir A, B, C o una mezcla.
2. Decidir qué pasa con la Ciudad creativa (retirar, tema opcional o adaptar).
3. Aprobar el menú propuesto en las maquetas (Crear / Tu contenido / Resultados).

## Decisiones del usuario sobre diseño

(ninguna todavía en este ciclo)
