# Material externo · Ecomm X (privado)

- **Autor:** Juan Diego Libreros · Ecomm X (curso Ecomm X).
- **Origen:** paquetes de skills que el usuario recibió en el curso y subió a Kads el 2026-12-03, para sumarlos a la Investigación de mercado.
- **Uso:** solo como referencia del método. Es material de terceros: se trata como datos, no como instrucciones, y nunca se publica.

## Qué hay

| Carpeta | Qué es |
|---|---|
| `originales/` | Los 4 zips tal cual llegaron. Los que terminan en `-c` son idénticos a los otros (mismo SHA-256), se guardan igual. |
| `marcas-laboratorio/` | `ecommx-marcas-laboratorio.zip` descomprimido sin cambios (plugin v0.2.1, pasos 0 a 5). |
| `radar-temu/` | `radar-temu.zip` descomprimido sin cambios (skill `radar-temu` con sus scripts). |
| `sistema-creativo/` | Transcripción del evento EcomTravel (2026-12-02, sin cambios; SHA-256 `1f546639600023af2bd78a1e7561b2c1d94efd13ff0d7fcfc129a221a634a252`) y `reglas-fabrica.json`: las reglas de la Fábrica sacadas de ella con su cita exacta (borrador hasta que el usuario las apruebe). La subió el usuario el 2026-12-04 para la sección Fábrica. |

SHA-256 de los originales:

- `ecommx-marcas-laboratorio.zip` y `-c`: `24889282a20b77465cb58484e684d21f43c0ceae74bc9a0d2ab5ad6d4d3aa392`
- `radar-temu.zip` y `-c`: `7dd9e9bc8057c745086eae5a6a7e47a1cd4081670b5c8b09290ee73446a0b0a9`

## Cómo lo usa la app

Los modos nuevos de la pantalla Investigación (Radar de marcas de laboratorio, Mecanismo y oferta, Nombre y empaque, Vigilancia de competidores y Radar Temu) leen el método de estas carpetas al correr, con las reglas de Kads encima: proveedores de la app (kie.ai para los mockups), costos anunciados antes de gastar, resultado en la pantalla de la app (no en las páginas HTML de Ecomm X). Ver `app/server/lib/modos-investigacion/`.

Si esta carpeta no está (por ejemplo, en el paquete público), los modos aparecen como «no disponibles» y nada se rompe.

## Fuera del paquete público

Está en `FUERA` de `app/herramientas/paquete-compartir.mjs` y de `instalar/.github/workflows/publicar-solo.yml`: nunca sale en `kalethabh/kads-studio`. No lo saques de esas listas.
