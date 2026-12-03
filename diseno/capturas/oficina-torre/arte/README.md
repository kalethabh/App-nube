# Oficina en torre con arte · muestra (sin construir en la app)

Arte generado con kie.ai (gasto aprobado por Kaleth: 102 créditos, US$0,51) + una capa viva que lee lo mismo que la
Oficina de hoy (`GET /api/oficina`).

- `muestra/`: el arte original (torre de noche y de día, piso de Video quieto y su bucle de 6 s, hoja de Andrés).
- `sitio/index.html`: la página para recorrer (ábrela en el navegador; necesita la carpeta `sitio/arte/` al lado).
- `recorrido.mp4` (22 s) y capturas `torre|piso|personaje|decision-oscuro|claro.jpg`.

Qué es de verdad: nombres, puestos, contadores, portadas y chat salen de la app en modo prueba (instantánea). Lo que se
ve trabajando es el escenario de prueba (`diseno/herramientas/torre3d/escenario.js`). Solo el piso de Video tiene arte
por dentro en esta muestra.

Rehacer: `node diseno/herramientas/armar-torre-arte.mjs [--api <app en modo prueba>]` y
`node diseno/herramientas/grabar-torre-arte.cjs`. Generar más arte: `node diseno/herramientas/arte-torre.mjs --solo-plan`
(y solo con el sí de Kaleth, `--si` en su Mac).
