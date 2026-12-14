# Contexto · Registro de AG-contexto

Dueño: `contexto`. Cada entrada nueva va arriba, con fecha: qué quedó terminado, cómo se probó y sus límites, PR, pendientes reales y siguiente paso.

---

## Kads se queda local: decisión y la investigación de Vercel (2026-12-03) — REEMPLAZADA el 2026-12-14 (Kads pasa a Vercel + Supabase; ver `contexto/plataforma.md`)

Rama `ag/contexto/kads-local`. Pedido del usuario: escribir en `contexto/plataforma.md` (archivo de AG-plataforma, por excepción) la decisión del 2026-12-02 (local, sin Vercel, Supabase ni Google), la investigación con sus dos niveles y costos, y lo que sigue sirviendo (cuentas locales con código al correo y panel Usuarios). El índice lo recoge en Plataforma y Pausas. No se tocó `deploy/` ni `vercel.json`. Solo texto. Revisó `qa`.

---

## Registrar la fase 4 «Resultados»: se cierra la fase 4 (2026-12-02)

Rama `ag/contexto/registrar-resultados`.

- `CAMBIOS.md`: línea del #304 arriba de «### Sin publicar todavía». `VERSION` sigue en `2026-12-01h`.
- `contexto/indice.md`: la fase 4 del rediseño queda cerrada; el primer pendiente pasa a ser la Oficina en torre (paso 1: 3 propuestas con capturas, sin construir hasta que el usuario elija).
- Límites: solo texto. Revisó `qa`.

---

## Cómo preparar el entorno de la nube, en AGENTS.md y el índice (2026-12-02)

Rama `ag/contexto/preparar-nube`. Pedido del usuario.

- `AGENTS.md` y `contexto/indice.md` (Probar sin gastar) nombran `bash app/inicio/preparar-nube.sh` y `PRUEBAS-EN-LA-NUBE.md`.
- `contexto/trabajo-en-paralelo.md` §5.4 ya no manda a borrar la rama: GitHub la borra sola al fusionar (`delete_branch_on_merge` activado, comprobado con `gh api`). El índice dice lo mismo.
- Límites: solo texto. Revisó `qa`.

---

## Registrar la fase 4 «Tu contenido» y lo fusionado después del #297 (2026-12-02)

Rama `ag/contexto/registrar-tu-contenido`.

- `CAMBIOS.md`: seis líneas nuevas arriba de «### Sin publicar todavía» (#296, #298, #299, #300, #301, #302). `VERSION` sigue en `2026-12-01h`.
- `contexto/indice.md`: estado de diseño (fase 4 «Tu contenido»), oficina, imágenes y plataforma; decisión del usuario: crear productos sin pasar por un anuncio queda para después; pendientes al día (fase 4 «Resultados»). El enlace del formulario de imágenes quedó resuelto en el #302.
- Límites: solo texto. Revisó `qa`.
- Siguiente: registrar la fase 4 «Resultados» cuando se fusione.

---

## Registrar la fase 4 «Crear» y lo fusionado el 2026-12-02 (2026-12-02)

Rama `ag/contexto/registrar-fase-4`.

- `CAMBIOS.md`: nueva sección «### Sin publicar todavía» arriba (con ###, para que el modal de Actualizar no la tome como versión), con una línea por PR fusionado desde `2026-12-01h` (#263, #269 a #275, #277 a #285, #287 a #289, #291 a #295). `VERSION` no cambió (sigue `2026-12-01h`); al publicar, esa sección pasa a la versión nueva.
- `contexto/indice.md`: fecha, estado general, decisiones vigentes (fusión por los hilos, dos cuentas, marca Corte) y los 10 pendientes al día.
- El #292 se confirmó antes de fusionar: «En producción» y «N en producción» siguen; capturas en `diseno/capturas/fase-4/despues-en-produccion/`.
- Límites: solo texto; no hay código que probar. Revisó `qa`.
- Siguiente: registrar la fase 4 «Tu contenido» y el #296 cuando se fusionen.

---

## E1 · Contexto dividido por secciones (2026-12-01)

Rama `ag/contexto/dividir-contexto`, apilada sobre el PR #269 (equipo de agentes): conviene fusionar primero el #269.

- `CONTEXTO-PROYECTO.md` (2126 líneas, 390 KB) se repartió en `contexto/` por bloques de título: un archivo por cada agente de sección, más `general.md` para lo que vale para todas las secciones. Las tres líneas larguísimas de «Estado para retomar» (79, 13 y 92 KB, versiones 2026-11-17q a 2026-11-30b) se cortaron en cada «Antes: `versión`» en 137 trozos, y cada trozo quedó en su sección.
- Comprobado con un script (`python3`): 2123 líneas enteras más 3 cortadas = 2126. Las líneas enteras aparecen igual y las mismas veces, y los trozos, unidos en orden, dan exactas las 3 líneas originales. No se perdió ni se cambió nada; solo se agregaron cabeceras.
- `contexto/indice.md` reescrito (70 líneas, sin marcadores [FALTA]). Ninguna entrada tenía más de un mes, así que `contexto/historial/` solo tiene un README.
- `CONTEXTO-PROYECTO.md` sigue completo, con una nota arriba: está congelado y ya no se escribe ahí.
- `AGENTS.md` y la regla 7 de `CLAUDE.md` ahora dicen «registra el cambio en `contexto/<seccion>.md`». También cambió la primera línea de `CLAUDE.md`, que mandaba leer `CONTEXTO-PROYECTO.md`. La ficha de `contexto` quedó al día.
- Límites: solo se cambiaron archivos de texto; no hay código, así que no se construyó la app. Revisó `qa`.
- Pendiente de otro agente (AG-plataforma), antes de fusionar o junto con este PR: `app/herramientas/paquete-compartir.mjs` y `instalar/.github/workflows/publicar-solo.yml` excluyen `CONTEXTO-PROYECTO.md` del paquete público, pero no la carpeta `contexto/`.
- Pendiente menor: las fichas de `imagenes` y `plataforma`, y `contexto/chats-ag.md`, todavía dicen «busca con Grep en `CONTEXTO-PROYECTO.md`». Funciona, pero ya no hace falta.
