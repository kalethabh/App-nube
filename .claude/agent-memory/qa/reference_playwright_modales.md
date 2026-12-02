---
name: playwright-modales-y-webgl
description: Al abrir pantallas con Playwright propio, cerrar la bienvenida y el modal de Nombres de la Oficina; la escena 3D arma con swiftshader
metadata:
  type: reference
---

- La bienvenida tapa los clics: copiar `cerrarBienvenida` de app/herramientas/probar-diseno.cjs («Después» y «Ahora no»).
- #/oficina abre el modal «Bienvenido a tu oficina virtual» la primera vez; Escape (2-3 veces) lo cierra.
- La escena 3D arma en Chromium sin GPU con `--use-gl=swiftshader --enable-webgl --ignore-gpu-blocklist`; los «GL Driver Message» son ruido.
- Los 404 de /archivos/miniatura/anuncio/... en la nube son medios que no existen en este equipo, no fallas del cambio.
