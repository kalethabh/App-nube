---
name: fallas-diseno-temas
description: Fallas que se repiten al cambiar temas/tokens o borrar archivos de diseño (pruebas de otras secciones que leen el archivo borrado, contraste de texto fijo sobre --acento)
metadata:
  type: feedback
---

Al revisar cambios de diseño (tokens, temas), buscar siempre:
- Pruebas de otras secciones que leen con fs un archivo que se borró (p. ej. app/herramientas/probar-oficina.mjs leía estilos/tema-juego.css y quedó con ENOENT en la fase 2, 2026-12-02). Grep del nombre del archivo en app/herramientas y .claude/agents.
- Texto con color fijo (#fff) o --texto-sobre-acento sobre background: var(--acento): al cambiar el tema predeterminado o el --acento del claro (verde hondo #3d7a0c), el contraste cae (blanco/lima 1,3:1; negro/#3d7a0c 3,8:1). Grep `background: var(--acento)` en pantallas.
- Variables --ciudad-* quedaron sin definir pero con fallback: no rompen, solo verificar el fallback.

- Si la rama va atrás de main, una prueba puede fallar solo por código viejo: probar sobre la fusión simulada (git merge-tree --write-tree + commit-tree + worktree, con symlinks a app/, remotion/ y node_modules de la raíz) antes de culpar al cambio. En el #273, probar-oficina dio 12/14 en la rama y 22/22 fusionado.

- Los avisos de key de React solo salen en modo desarrollo: abrir-pantallas (que usa dist/) no los ve. Para verlos, levantar otro servidor con `ANUNCIOS_MODO_PRUEBA=1 PUERTO=4473 node app/server/index.js --dev` y escuchar la consola con Playwright (fase 4: el índice de Ajustes devolvía `[titulo, <button key>]` y el título no tenía key). Al terminar, detenerlo por su PID (`kill <pid>`), no con pkill.
- Textos de estados vacíos compartidos por varios tipos (generacion/index.jsx, TIPOS): revisar el género/número para cada tipo («Crea el primero» no sirve para «landing» ni concuerda con «carpetas»).
- «Un solo botón lima» con variante condicional (primario si hay elementos, secundario si está vacío): comprobar que la condición use la MISMA lista que decide el estado vacío (la filtrada por estilo/carpeta), no la lista cruda. Fase 4 «Tu contenido»: Subir música usaba `datos?.audios?.length` y el vacío `audios` filtrado → dos limas al filtrar por un estilo sin música.
- Mover CSS entre hojas: Vite parte el CSS por pantalla (lazy) y una hoja importada desde marco/ (p. ej. oficina.css vía AvisoCoordinadora) va al bundle principal y carga siempre. Al moverla a una hoja de pantalla, sus reglas pasan a ir DESPUÉS de las globales y el orden cambia según desde qué pantalla se llega. Probar con un detector en Playwright que busque, en los elementos reales, reglas de otra hoja con la misma especificidad y la misma propiedad (#293 estilos-enc, 2026-12-02: cero conflictos, pero hay que mirarlo, no suponerlo).

**Why:** en la fase 2 del rediseño las dos cosas pasaron y el build y abrir-pantallas igual pasaban.
**How to apply:** en todo cambio de tokens.css/tema.js, además del build, correr las pruebas que mencionan el archivo tocado y el grep de contraste.
