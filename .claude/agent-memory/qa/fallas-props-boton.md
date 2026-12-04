---
name: fallas-props-boton
description: Boton usa `disabled` (no `deshabilitado`); Interruptor sí usa `deshabilitado`. Un botón «Sí, gastar» con la prop equivocada queda activo
metadata:
  type: feedback
---

`<Boton>` (app/src/componentes/Boton.jsx) solo se desactiva con `disabled` o `cargando`. Cualquier otra prop pasa por `...resto` al DOM sin efecto. `<Interruptor>` y `<CampoTexto>` usan otros nombres (`deshabilitado`, `disabled`), y por eso se confunden.

**Why:** en la rama ag/investigacion/apify-reddit (2026-12-04), el «Sí, gastar hasta US$X» de la ventana de Reddit llevaba `deshabilitado={pasaTope || vacio}`. Seguía activo con un costo mayor que el tope y con el plan vacío. El servidor frenaba el cobro, pero el usuario pasaba por la ventana de TrendTrack antes de ver el error, o no veía nada si el plan estaba vacío.

**How to apply:** en cada ventana de costo nueva, busca `<Boton` con `deshabilitado=` (`grep -n "<Boton" -A6 | grep deshabilitado`) y compruébalo en Playwright con `isDisabled()`. Las ventanas del tope solo se ven con un tope bajo: con US$1, el plan más grande de Reddit cuesta US$0,80 y nunca lo pasa. Para probarlo, cambia el tope con PUT /api/investigacion/apify/tope y borra temp/_investigacion/apify.json al terminar. Ver también [[pruebas-con-forma-real]].
