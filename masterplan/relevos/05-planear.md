# Relevo · Fase 5 · Planear (cierra Diseñar y aprobar)

**Proyecto:** Kads Studio · **Tipo:** herramienta interna · **Perfil:** react-vite-supabase-vercel · **Fecha:** 2026-12-15

## Estado (lo escribe `masterplan.mjs relevo`; no lo edites)
- Tareas: 0/45 hechas
- Siguiente ola libre: 1 → T01, T02, T03, T04 (`masterplan.mjs ola 1`)
- Evidencia: 7 archivo(s) en masterplan/evidencia/
- Decisiones nuevas (20):
  - D-040: Copia semanal fuera de Supabase, porque sus copias diarias no incluyen los archivos
  - D-041: La nube se publica solo con «Actualizar», no con cada fusión
  - D-042: En la nube, las secciones con IA de textos son solo del dueño: los términos de Anthropic y ChatGPT no permiten compartir la cuenta. Se abren
  - D-043: Antes de cada pedido de pago se guarda en la nube una marca de intento; con duda queda «Por revisar» y no se repite solo
  - D-044: Segunda y última vuelta: 0 BLOCKER; se corrigieron los 9 MAJOR y 6 MINOR del revisor y los 5 hallazgos y 5 ítems del crítico. Sin otra vuelt
  - D-045: Presupuesto obligatorio para todo el plano: solo Vercel Pro con su uso incluido y Supabase Pro con un proyecto Micro, el de Kads. Sin cómput
  - D-046: Diseño aprobado por el usuario («Sí, así»), con la restricción D-045
  - D-047: Por D-045 pasan a fase futura: motor siempre encendido y su vigilante, APIMart (D-005), AI Gateway (D-007), más de 3 personas haciendo video
  - D-048: Tope de 18 USD con pausa en el proyecto de Vercel y tope de gasto encendido en Supabase, los dos antes del primer encendido; unas 90 a 100 h
  - D-049: El tope de Vercel para Kads es 18 USD menos lo que gasten los otros proyectos de la cuenta, porque los 20 incluidos son de todos; con menos 
  - D-050: Plan de construcción: 4 pasos en el orden pedido. Revisión única del plan: 0 BLOCKER; se corrigieron los 7 MAJOR y 5 MINOR, sin otra vuelta,
  - D-051: Los paquetes para copias instaladas se arman y firman en el repositorio privado; el público nunca tiene la clave
  - … y 8 anteriores en decisiones.log

## Fase cerrada
Diseño aprobado por el usuario con costo adicional 0 (D-045, D-046). Plan revisado y `validar` sin hallazgos.

## Contexto que el script no sabe
- **Orden nuevo (D-054):** imagen, landing y después video. La lista vigente es `masterplan/PLAN.md`; la de arriba es anterior.
- La ola 1 está en la rama `ag/plataforma/nube-ola-1` (carpeta `App-nube-ola-1`), construida casi toda y sin integrar. Las olas
  siguientes esperan el «sí» del usuario.
- Ninguna tarea puede contratar, agrandar ni activar algo que cobre: se detiene, va a `backlog.md` y se avisa.
- No encender la nube antes de la ola 8: sin T08 no genera nada.
- Los 20 USD de Vercel son de toda la cuenta; hay que mirar cuánto gastan los otros proyectos.
- Cada fusión en `main` publica a las copias instaladas y pide el «sí» del usuario. T04 toca archivos de la cuenta B: correr
  `quien-trabaja.mjs --chequear` antes.
- `masterplan/plano/` es una copia generada para otras IA. **No correr `copiar.mjs` aquí:** trae su propio `CLAUDE.md` y `AGENTS.md`.

## Qué sigue
Fase 6, ola 1: T01 a T04. Antes, rama y `[RESERVA]` según `contexto/trabajo-en-paralelo.md`.

## Qué leer primero
1. `masterplan/plan/tareas.json` — la tarea que toca
2. `masterplan/plan/gate.md` — límite de gasto y lista del usuario
3. `masterplan/arquitectura.md`
4. `contexto/plataforma.md`

## Preguntas abiertas
Ninguna bloquea la ola 1. Para la ola 8 hacen falta dos datos del usuario: si la organización de Supabase ya tiene otro proyecto
activo, y cuánto gastan al mes sus otros proyectos de Vercel.

## Para seguir
Con autonomía continua (`/masterplan:seguir auto`) la sesión siguiente se lanza sola. Si no, abre una sesión nueva en esta carpeta y escribe:

```
/masterplan:seguir
```
