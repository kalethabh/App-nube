---
name: fallas-marco-permisos
description: Al mover pantallas fuera del menú o cambiar rutas/redirecciones, probar cuentas de empleado con secciones sueltas y ventanas angostas (paneles de la barra tapados por el menú)
metadata:
  type: feedback
---

Cuando un cambio saca entradas del menú, cambia rutas o mueve algo a la barra de arriba:
- Probar con cuentas de empleado simuladas (page.route de /api/acceso/yo con {activo:true, rol:'empleado', secciones:[...]}) una sección por vez. En la fase 3 (2026-12-02) una cuenta con solo 'tablero' quedó bloqueada (#/tablero redirige a #/anuncios, que pide 'anuncios') y cuentas con solo editor/shopify/chat-imagenes/carpetas quedaron sin ninguna entrada en el menú. El modo local ({activo:false}) lo deja pasar todo y lo esconde.
- Paneles que bajan desde la barra: .barra tiene z-index 20 y backdrop-filter; .menu tiene z 30. Todo lo que cuelga de la barra queda debajo del menú lateral en 390-800 px. Medir con elementFromPoint en 390, 660 y 800.
- probar-diseno.cjs puede quedar colgado si corre en paralelo con otros Playwright; correrlo solo.

**Why:** abrir-pantallas y probar-diseno pasaban en verde con esas dos fallas.
**How to apply:** en todo cambio del marco (menú, barra, rutas), sumar estas dos pruebas. Ver [[fallas-diseno-temas]].
