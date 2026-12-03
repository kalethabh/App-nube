---
name: fallas-enlace-nuevo
description: #/nuevo sin consulta muestra las carpetas de Anuncios de video, no el paso «Tu producto»; para crear un producto el enlace va con crear=1 o inicio=1
metadata:
  type: feedback
---

`enlace.nuevo()` (#/nuevo a secas) abre las carpetas de «Anuncios de video» (EntradaGeneracion en app/src/pantallas/generacion/index.jsx). Al formulario «Tu producto» solo se llega con una consulta «directa»: `enlace.nuevo({ crear: '1' })` (la usa el botón «Crear anuncio de video») o `{ inicio: '1' }`.

**Why:** 2026-12-02, rama ag/imagenes/sin-producto-nuevo: el botón «Crear mi producto» iba a #/nuevo. El agente lo dio por probado porque «el clic lleva a #/nuevo», pero nunca miró qué se veía al llegar.

Se repitió el 2026-12-03 (rama ag/video-creativo/estilo-como-paso): `actualizarUrl` de nuevo/index.jsx solo conserva producto/paso/anuncios/estilo, así que volver al paso 1 sin producto deja `#/nuevo` (o `?estilo=X`, que tampoco es «directo») y cae en las carpetas, perdiendo lo elegido. La prueba del agente solo usaba un producto ya creado.

Arreglado en 19b6412b: `actualizarUrl` pone `crear=1` cuando no hay producto ni anuncios. En el entorno de prueba de la nube «Tu IA» está sin conectar, así que «Continuar» del paso 1 no crea producto: lo que pasa tras `alCrear` solo se revisa leyendo el código.

**How to apply:** cuando un botón prometa llevar a un paso, comprueba en Playwright qué hay en pantalla al llegar (el h1, el formulario), no solo el hash. Vale para cualquier ruta que pase por EntradaGeneracion (imagenes, embudo, landings, sketch, cambiar).
