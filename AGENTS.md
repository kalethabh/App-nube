# Continuidad del desarrollo de Kads Studio

Estas instrucciones son para trabajar en el desarrollo del repositorio. Si una tarea enviada por la propia app
indica «MODO APP», sigue sus instrucciones de producción; no cambies documentación ni hagas operaciones de Git
como parte de generar un anuncio.

## Antes de trabajar

- Lee `CLAUDE.md` y `contexto/indice.md`; después, solo el `contexto/<seccion>.md` de lo que vas a tocar. El contexto
  describe el estado actual, las decisiones y los pendientes. `CONTEXTO-PROYECTO.md` es una copia congelada: búscalo con Grep.
- Habla en español sencillo: el usuario no es programador.
- Conserva el diseño de Kads Studio salvo que el usuario pida modificarlo.
- **En la nube** (Claude Code en la web): antes de correr pruebas, deja listo el entorno con `bash app/inicio/preparar-nube.sh`
  (`--revisar` solo dice qué falta). Qué instala y cómo correr cada prueba en modo prueba: `PRUEBAS-EN-LA-NUBE.md`.

## Mantener y subir el contexto

Instrucción expresa del usuario del 2026-11-11: **«Sube siempre el contexto para continuar en cualquier lado».**

- Al terminar cada cambio de desarrollo, corrección o decisión relevante, registra el cambio en dos lugares
  (la sección del agente dueño). `contexto/indice.md`, `CAMBIOS.md` y `VERSION` los actualiza solo AG-contexto al cerrar el día.
  1. **La ficha `contexto/<seccion>.md` se reescribe, no crece.** Es el estado actual de la sección: cambia en su
     lugar las líneas de «Estado actual», «Decisiones vigentes» y «Pendientes»; borra lo que ya no vale. Nunca
     agregues una entrada con fecha al final. Máximo 10 KB, porque cada agente la carga entera antes de trabajar.
  2. **El detalle va a `contexto/historial/<seccion>/AAAA-MM.md`** (el mes en curso): una entrada con fecha, qué
     quedó terminado, los commits o PRs, la validación, sus límites y el siguiente paso. Ese archivo solo se agrega
     y nunca se lee entero: se busca con Grep cuando hace falta el detalle.
- Distingue siempre lo implementado de lo probado en simulación o en la Mac.
- Antes de cerrar, `node app/herramientas/revisar-contexto.mjs` debe decir «Contexto dentro de los límites».
  Si una ficha se pasa, resúmela; el límite existe para que el contexto no se coma la ventana de cada sesión.
- Guarda y sube el contexto a GitHub junto con los cambios, siguiendo el flujo de ramas y PRs del proyecto.
  No hace falta volver a pedir autorización para mantener y subir este contexto.
- Antes de decir que está subido, comprueba que el archivo actualizado está en `main`. Si la publicación queda
  bloqueada, conserva el trabajo local y explica qué falta; no afirmes que la otra conversación ya puede leerlo.
- Una conversación nueva debe poder continuar leyendo los archivos del repositorio, sin depender de mensajes
  de un chat anterior. No guardes claves, contenido de `.env`, credenciales ni anuncios personales en el contexto.

Para las demás reglas de producción, pruebas y Git, sigue `CLAUDE.md` y los acuerdos de `contexto/indice.md`.

## Formato de VERSION (2026-11-17)

`VERSION` es siempre la fecha con UNA letra como mucho (`2026-11-17q`, `2026-11-17r`…), nunca con números
(`2026-11-17p2`): las copias instaladas antes de `2026-11-17q` solo reconocen ese formato y su botón «Actualizar» no
vería la versión nueva. `npm run publicar` se niega a publicar otro formato.
