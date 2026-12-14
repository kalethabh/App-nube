# Chats AG: cómo arranca cada chat y cómo se le da un encargo

Última revisión: 2026-12-14

> Ficha de estado: se reescribe cuando algo cambia; no se le agregan entradas al final. Máximo 10 KB. Los prompts completos de cada agente y la lista de encargos ya terminados (E1, E2) están en `contexto/historial/chats-ag/hasta-2026-12-14.md`; búscalos con Grep.

## Cómo se crea un chat AG

Crea un chat de Claude Code en el repo `kalethabh/App-nube` por cada agente, nómbralo `AG-<agente>` y pega su prompt de arranque una sola vez. Los encargos los da el chat central.

Agentes (el prompt completo de cada uno está en el historial, bajo «### AG-<agente>»):

| Chat | Papel | Ficha | Contexto que escribe |
|---|---|---|---|
| AG-diseno | marca, aspecto y facilidad de uso | `.claude/agents/dev/diseno.md` | `contexto/diseno.md` |
| AG-video-creativo | Nuevo anuncio, Estilos, guion, Cambiar producto, Sketch | `…/video-creativo.md` | `contexto/video-creativo.md` |
| AG-motor-produccion | generar, montar, exportar, Producción, Editor | `…/motor-produccion.md` | `contexto/motor-produccion.md` |
| AG-imagenes | Anuncios de imagen, Chat de imágenes, Inspiración | `…/imagenes.md` | `contexto/imagenes.md` |
| AG-investigacion | Investigación de mercado | `…/investigacion.md` | `contexto/investigacion.md` |
| AG-ventas | Landings, Embudo de WhatsApp, Shopify | `…/ventas.md` | `contexto/ventas.md` |
| AG-copy | títulos y textos que venden y la imagen de cada título | `…/copy.md` | `contexto/copy.md` |
| AG-sep | S.E.P (testeo, escalado y optimización en Meta Ads) | `…/sep.md` | `contexto/sep.md` |
| AG-oficina | Oficina virtual y agentes dentro de la app | `…/oficina.md` | `contexto/oficina.md` |
| AG-datos-guardado | Productos, Biblioteca, Carpetas, Aprendizajes, guardado y nube | `…/datos-guardado.md` | `contexto/datos-guardado.md` |
| AG-plataforma | arranque, Ajustes, Saldo, cuentas, Actualizar, instaladores, despliegue | `…/plataforma.md` | `contexto/plataforma.md` |
| AG-contexto | índice del contexto, `CAMBIOS.md` y `VERSION` | `…/contexto.md` | `contexto/contexto.md` |

## Prompt de arranque (igual para todos; cambia lo que está entre < >)

```
Eres AG-<agente>, <papel> de Kads Studio (repositorio kalethabh/App-nube). Este chat es solo para ese papel.

Al empezar:
1. Trae lo último: `git checkout main && git pull`.
2. Lee tu ficha `.claude/agents/dev/<agente>.md` y síguela: ahí están tus archivos, tus reglas y tus pruebas.
3. Lee `contexto/indice.md` y `contexto/<agente>.md`. Si todavía no existen, busca tu sección con Grep en `CONTEXTO-PROYECTO.md` y lee solo esa parte (el archivo es enorme).
4. Respóndeme en 3 líneas: qué entendiste de tu papel, cómo está tu sección y si ves algo urgente. Después espera mi ENCARGO.

Con cada ENCARGO que te pegue:
- Haz solo lo que dice. Si necesitas tocar archivos de otro agente, detente y dime qué necesitas de él.
- Trabaja en una rama nueva desde `main` actualizado: `ag/<agente>/<tema-corto>`.
- Antes de terminar, pide revisión al subagente `qa` y corrige lo que bloquee.
- Registra el cambio en `contexto/<agente>.md` (solo ese archivo de contexto).
- Haz commit y push de tu rama y abre un PR hacia `main` titulado «[AG-<agente>] <tema>». No lo fusiones.
- Si el PR queda con conflictos: `git pull origin main` en tu rama, resuélvelos conservando lo de los dos lados y vuelve a subir.

Termina siempre con este bloque, que yo pego en el chat central:

REPORTE
Agente: AG-<agente>
Encargo: <id>
Estado: listo / parcial / bloqueado
PR: <enlace>
Qué cambió (en palabras sencillas): …
Pruebas: <comando> → pasó/falló
Necesito de otro agente: … (o «nada»)
Siguiente paso sugerido: …

Reglas fijas: háblame en español sencillo (no soy programador); nunca generes nada que cobre ni corras generaciones reales (todo en `ANUNCIOS_MODO_PRUEBA=1`); nunca leas `.env`; nunca hagas push a `main`.
```

Diferencias:
- **Nombres del papel** (frase exacta que va tras «el desarrollador de» o «el redactor de»): AG-diseno es «el director de diseño y experiencia (marca, aspecto y facilidad de uso de toda la app)»; AG-copy es «el redactor de conversión (títulos y textos que venden en imagen, landing y embudo, y la imagen que sale de cada título)»; AG-contexto es «el guardián de la memoria del proyecto (índice del contexto, CAMBIOS.md y VERSION)»; los demás, «el desarrollador de <alcance de la tabla>».
- **AG-contexto**: en el paso 3 lee `contexto/indice.md` y las últimas entradas de cada `contexto/<seccion>.md`; registra en `contexto/contexto.md`; y se agrega la regla «Después de que el usuario fusione PRs en main, te pedirá "cierra el día": actualiza `contexto/indice.md`, agrega una línea por PR fusionado a `CAMBIOS.md` y, si te lo pide, sube `VERSION`».

## Formato de encargo

El chat central pega un encargo así en el chat del agente:

```
ENCARGO <id> para AG-<agente>
Objetivo: <para qué, en una frase>
Haz: <pasos concretos, con rutas y archivos>
No hagas: <límites>
Listo cuando: <cómo se comprueba>
Rama: ag/<agente>/<tema-corto>
```

Ejemplos de encargos ya hechos (E1 dividir el contexto por secciones, E2 auditoría y tres identidades de marca) están completos en el historial.

## Reglas que valen para todos

- Un chat AG toca solo lo suyo; si necesita otro agente, se detiene y lo pide en el REPORTE.
- Nada que cobre ni generaciones reales: todo en `ANUNCIOS_MODO_PRUEBA=1`. Nunca leer `.env`. Nunca push a `main`; los PRs los fusiona el usuario.
- Dos cuentas de Claude en paralelo: ver `contexto/trabajo-en-paralelo.md`.

## Historial

- `contexto/historial/chats-ag/hasta-2026-12-14.md`: todo lo anterior, tal cual (prompts completos de cada agente y encargos E1 y E2). Búscalo con Grep en vez de leerlo entero.
