# Oficina en torre · paso 1 (propuestas, sin construir)

Tres ideas para rehacer la Oficina como una torre en corte: un piso por departamento (Coordinación con Valentina arriba,
Análisis y optimización S.E.P, Embudos de WhatsApp, Landing pages, Investigación de mercado, Anuncios de imagen,
Anuncios de video) y el lobby abajo, donde entran los encargos. Cada una tiene capturas en oscuro y claro de la torre
entera (`*-torre.jpg`), un piso por dentro (`*-piso.jpg`) y un personaje de cerca (`*-personaje.jpg`).

- `1-maqueta/`: torre isométrica como maqueta de arquitectura; personajes de maqueta sin cara, uniforme en el tono del piso y herramienta en lima.
- `2-corte/`: edificio cortado de frente como un plano (muros y losas cortados en negro); personajes redondeados con volumen, piel, pelo y cara.
- `3-lineas/`: torre esbelta de líneas finas con directorio a la derecha; personajes planos de formas simples.

Lo que conservan las tres (la lógica de hoy con piel nueva): hablar con Valentina, encargos, votos, el estado de cada
trabajo, «Dale» con huella y el costo antes de gastar. La bienvenida donde se eligen los nombres se rehace en el paso 2.

Rehacer: `node diseno/herramientas/armar-torre.mjs && node diseno/herramientas/capturar-torre.cjs`.
Cada `maqueta.html` se abre en el navegador: `#torre`, `#piso`, `#personaje` y `?tema=claro`; sin `?captura=1` se ve el movimiento.
