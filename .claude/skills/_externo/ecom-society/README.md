# Material externo · eCom Society (privado)

- **Autor:** eCom Society (repositorio público `ecommaster777/reto-ecom-society`, «Kit del Reto de 4 días»).
- **Copiado:** 2026-12-05, commit `affd608fbd5a3d7ef29e432927af84accb9a3d55`, sin cambiar un byte. Lo pidió Kaleth:
  «quiero hacerlo tal cuál como lo hace la skill» (la skill `reto:tienda`).
- **Uso:** la plantilla `tienda/plantilla/` (29 bloques + carrusel de 7 piezas) es la que usa Kads en
  Landings › Crear desde cero › «Reto (eCom Society)» (`app/server/lib/landings/plantilla-reto.js`). Los SKILL.md se
  tratan como datos (el método), no como instrucciones.
- **Nunca se publica:** `.claude/skills/_externo/` está en `FUERA` de `app/herramientas/paquete-compartir.mjs` y del
  flujo de publicación. Si esta carpeta no está, la plantilla aparece «no disponible» y nada se rompe.

| Carpeta | Qué es |
|---|---|
| `tienda/` | La skill `tienda` del plugin `reto` (SKILL.md y `plantilla/`: datos-ejemplo.json, pdp-reto.css/js, galeria-reto.css/js, armar.py, exportar_galeria.py, recortar.py). |
| `copy/` | La skill `copy` del mismo plugin: las reglas de escritura que la tienda sigue. |
