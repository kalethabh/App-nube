# S.E.P (testeo, escalado y optimización)

Dueño: `sep`. Alcance: la pantalla S.E.P, `lib/sep.js`, `lib/sep-plan.js`, `rutas/sep.js` y que sus decisiones pidan variaciones a imágenes y video.

## Por qué tiene agente propio (2026-12-02)

El usuario dijo que el ciclo testeo → escalado → optimización es una de las dos partes que más dinero le dan. Antes estaba dentro de `ventas`.

## Dónde está lo anterior

Las entradas del S.E.P hasta 2026-12-02 siguen en `contexto/ventas.md` (busca «S.E.P») y en «Estado para retomar» de `contexto/general.md`. Lo nuevo se registra aquí.

## Pendientes conocidos

- Las reglas del usuario piden mirar ventanas de 3, 5 y 14 días; `lib/sep.js` usa 7, 14, 30 y 90. Propuesta escrita y probada (abajo), esperando el sí del usuario.
- S.E.P fase 2: llenar solo el corte del día con los pedidos de iComfly.
- Que «escalar» y «variar» pidan solas las variaciones a `imagenes` y `video-creativo`.

## Propuesta de ventanas 3/5/14 y revisión anuncio → conjunto → campaña (2026-12-02, AG-sep, SIN APLICAR)

Rama `ag/sep/ventanas`. Es solo una propuesta: la app sigue decidiendo como antes. Nada la llama todavía.

- `app/server/lib/sep-ventanas.js` (nuevo, no conectado): `ventanas(serie)` saca de la serie diaria que ya trae `sep.js` las sumas de 3, 5 y 14 días (sin llamadas nuevas a Meta); `decidirVentanas(a, obj)` decide con las tres; `revisarDeAbajoArriba(anuncios, obj)` agrupa por conjunto y campaña.
- Reglas propuestas (objetivo = el ROAS y CPA de la pantalla):
  - probando: en 14 días menos de 3 compras y menos de 2 CPA de gasto.
  - pausar: malo en 3 Y en 5 días (ROAS < 60 % del objetivo, CPA > 160 % del máximo o sin compras con 2 CPA gastados) y tampoco bueno en 14. Un mal día suelto no apaga.
  - escalar: 3 y 5 días ≥ 120 % del objetivo, 14 días ≥ objetivo, ≥ 5 compras en 14, alguna en 3 y frecuencia < 2,5.
  - variar: bueno en 14 días pero bajo el objetivo en 5 (caída confirmada) o frecuencia ≥ 2,5.
  - sostener: lo demás; si solo 3 días salen mal, lo dice y pide mirarlo mañana.
  - conjunto: se apaga solo si TODOS sus anuncios están para pausar; si no, se apagan esos anuncios. Campaña: solo si TODOS sus conjuntos. El gasto diario (promedio de 5 días) de lo apagado va a lo que está para escalar.
- Tabla con 5 anuncios simulados (objetivo ROAS 2; antes = `decidir()` de hoy con 30 días, el rango por defecto):

| # | Anuncio | ROAS 30 d | 14 d | 5 d | 3 d | Antes | Después |
|---|---|---|---|---|---|---|---|
| 1 | Ganador que se cae | 3,53 | 3 | 1,2 | 0,67 | escalar | variar |
| 2 | Mal día suelto | 2,8 | 2,57 | 2 | 0,67 | escalar | sostener |
| 3 | Dejó de vender (14 días sin ventas) | 2,84 | 0 | 0 | 0 | sostener | pausar |
| 4 | Despegó tarde | 1,33 | 2,86 | 4 | 4 | sostener | escalar |
| 5 | Nunca rindió | 0,67 | 0,57 | 0 | 0 | pausar | pausar |

  Niveles: conjuntos B y D se apagan enteros; A y C siguen; ninguna campaña se apaga (la de «Pruebas» tiene ROAS 1,11 en 30 días y a ojo se apagaría, pero adentro está «Despegó tarde»). Se liberan ~25/día que van a «Despegó tarde».
- Prueba: `node app/herramientas/probar-sep-ventanas.mjs` (19/19; `--tabla` imprime la tabla). `probar-sep.mjs` sigue 30/30 (no se tocó `sep.js`).
- Para aplicarla si el usuario dice sí: en `sep.js` pedir siempre al menos `last_14d` para la serie, agregar `adset_id` a los campos (hoy se agrupa por nombre de conjunto), usar `decidirVentanas` en `informe()` y mostrar en la pantalla las 3 ventanas y el bloque de conjuntos/campañas. Lo visual lo revisa `diseno`.
- Preguntas al usuario: (1) ¿aprueba los umbrales? (2) Las acciones de `decidir()` dicen «súbele el presupuesto 20–30 %», pero su método del copiloto dice «escalar = duplicar, nunca +20 %»: la propuesta usa duplicar; ¿se cambia también en las decisiones de hoy? (3) Las compras de los últimos 3 días pueden llegar tarde a Meta (atribución): ¿se deja la ventana de 3 días solo como aviso los primeros días o decide igual? (4) ¿«Una campaña nueva no se toca en sus primeros 3 días» se vuelve regla (forzar «probando»)? Hoy la propuesta no conoce la fecha de creación.

### Entrega a la cuenta B (2026-12-02)

El S.E.P pasó a la cuenta B (estrategia, ver `contexto/trabajo-en-paralelo.md`). AG-sep se detuvo: el PR #280 queda abierto, sin fusionar, para que la cuenta B lo retome.
- Hecho: `lib/sep-ventanas.js` (sin conectar) y `herramientas/probar-sep-ventanas.mjs`. Pruebas: probar-sep-ventanas 19/19 y probar-sep 30/30 en modo prueba; qa dijo «listo».
- Preguntas del usuario sin responder: los umbrales; «escalar» (+20–30 % o duplicar); si la ventana de 3 días decide o solo avisa; si una campaña nueva no se toca sus primeros 3 días.
- Falta tocar al aplicarla: `lib/sep.js` (serie de al menos 14 días, `adset_id` en los campos, `decidirVentanas` en `informe()`, exigir `campanaId`), `rutas/sep.js` si cambia la respuesta, `pantallas/sep/` (3 ventanas y bloque de conjuntos y campañas, con revisión de `diseno`), `lib/sep-plan.js` si «escalar» cambia en el copiloto, y `probar-sep.mjs`.
