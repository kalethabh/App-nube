# Oficina en torre con arte · muestra (sin construir en la app)

Arte generado con kie.ai (gastos aprobados por Kaleth y corridos en su Mac: muestra US$0,51, 34 hojas US$2,04, 10 hojas
rehechas + 8 pisos + 8 bucles hasta US$3,24) + una capa viva que lee lo mismo que la Oficina de hoy (`GET /api/oficina`).

- `muestra/`: el arte original. Torre de noche y de día; los 8 pisos por dentro (`piso-<id>.jpg`, el de Video es
  `piso-video-v2`) con su bucle de 6 s; las hojas de personaje de los 35 agentes (`personaje-<id>.jpg`, y `-v2` las 10
  rehechas para que nadie se parezca a nadie).
- `sitio/index.html`: la página para recorrer (ábrela en el navegador; necesita la carpeta `sitio/arte/` al lado).
- `todo-junto.jpg`: torre de noche y de día, los 8 pisos y las 35 hojas en una sola imagen.
- `pisos-todos.jpg`: los 8 pisos dentro de la página (tema oscuro), con la etiqueta de cada agente sobre su persona.
- `recorrido.mp4` (22 s) y capturas `torre|piso|personaje|decision-oscuro|claro.jpg`.

Qué es de verdad: nombres, puestos, contadores, portadas y chat salen de la app en modo prueba (instantánea). Lo que se
ve trabajando es el escenario de prueba (`diseno/herramientas/torre3d/escenario.js`).

Límites del arte: algunos agentes no salieron en su piso (Julián en Video; Isabella y Martín en Imagen; Matías en
Análisis) y hay personas repetidas; esos agentes llevan «No sale en el dibujo» en el panel. Los monitores miran a la
gente (de espaldas a la cámara) y en Análisis, Landing e Imagen se colaron objetos de Video.

Rehacer: `node diseno/herramientas/armar-torre-arte.mjs [--api <app en modo prueba>]`,
`node diseno/herramientas/grabar-torre-arte.cjs` y `python3 diseno/herramientas/todo-junto-torre.py`. Generar más arte:
`node diseno/herramientas/arte-torre.mjs --solo-plan` (y solo con el sí de Kaleth, `--si` en su Mac). Si se regenera un
piso, hay que volver a medir dónde quedó cada persona (`PUESTOS` en `diseno/herramientas/torre-arte/geometria.js`).
