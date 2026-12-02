# Contexto · Diseño

Dueño: `diseno`. Alcance: Marca, colores, tipografía, temas claro/oscuro, logo y rediseños de pantallas.
Lo escribe solo el chat AG-diseno. Cada entrada nueva va arriba, con fecha: qué quedó terminado, cómo se probó y sus
límites (simulado o probado en la Mac), PR, pendientes reales y siguiente paso.
Entradas traídas de `CONTEXTO-PROYECTO.md` el 2026-12-01 sin cambiarles una palabra, en su orden original (lo más nuevo arriba).

---

## Versiones del 2026-11-17q al 2026-11-30b (repartidas de «Estado para retomar»)

Cada línea de abajo es un trozo de una de las tres líneas largas de «Estado para retomar» de `CONTEXTO-PROYECTO.md`, cortada en cada «Antes: `versión`», sin cambiarle nada. Lo más nuevo arriba.

Antes: `2026-11-25c`: LA FLECHA DEL MENÚ (pedido: «arregla la flecha para sacar el panel de secciones»). `marco.css`: `.menu > * { flex-shrink: 0 }` (con el menú lleno, la cabecera plegada se encogía y el «+» tapaba `.menu__plegar`); en `max-width: 1000px` el menú abierto va `position: fixed` encima de la pantalla. `App.jsx`: en ventana angosta `plegado = !abiertoAngosta` (la flecha lo abre; se cierra al cambiar de pantalla); antes se forzaba plegado y la flecha no hacía nada. Probado con Chromium a 1300 y 900 px. 
Antes: `2026-11-23b`: rediseño Ciudad creativa; ver sección siguiente.
- **Versión anterior:** `2026-11-23a` (archivo `VERSION`): TEMA «JUEGO» Y OFICINA COMPACTA CON VIDRIOS (pedido: «adapta el diseño a GTA VI sin poner GTA VI, que parezca un juego; cambia la oficina, que no se vea con tanto espacio pero que se entienda, vidrios y demás»). Estilo PROPIO inspirado en ese ambiente (noche de ciudad costera, neón de atardecer), sin nombres, logos, letras ni arte de ningún juego. (1) Tema `juego` (`[data-tema='juego']` en `tokens.css`: fondos violeta noche, acento rosa #ff4fa3 con texto oscuro encima, botón con degradado de atardecer naranja→rosa→violeta, turquesa #29f0dc para lo que se mueve, estados propios) y `estilos/tema-juego.css` (importado en main.jsx): cielo de atardecer con horizonte de palmeras y edificios en silueta y la rejilla de neón del piso detrás del contenido, títulos tipo HUD (mayúsculas, cursiva, degradado), tarjetas y barra de vidrio, botón principal con esquinas cortadas, menú tipo pausa, y la oficina en rosa (sus clases `of-*`/`o3-*` con lima de marca). `datos/tema.js`: temas juego | claro | oscuro | auto; por defecto `juego`; quien tenía `oscuro` pasa UNA vez a `juego` (`kads:tema-juego`), igual en el script de `index.html`. Ajustes › Apariencia: opción «Juego» (con su muestra); el botón de arriba alterna claro ↔ juego. (2) Oficina 3D: `LUGAR` más compacto (departamentos en x ±11,6 y z 0/±9,4, 12,4×8; coordinación y sala en el centro de 8,6×6,6; la fila nueva en z 18,6), `ANCHO` 37,6, `zMin/zMax` ±14,2 (23 con la fila nueva), cámara más cerca, estanterías y plantas del centro reubicadas; cada departamento cerrado con VIDRIO de piso a techo (afuera, hacia el centro con filo de luz, y hacia el pasillo con puerta al medio). Modo `neon` (tema Juego; index.jsx le pone `key` para rearmar): `usarPaleta` pasa los neones (`MARCA.lima`, `LIMA`) a rosa y «pasa al siguiente» a turquesa (también la leyenda), cielo y ciudad violeta, piso oscuro y más brillo. Pruebas: humo rápido 86/86, probar-oficina 11/11, abrir-pantallas sin errores en todas, capturas de Inicio, Ajustes y la oficina. 

---

## Logo, Ciudad clara y Shopify por negocios (2026-11-24l)

Implementación: [PR #200](https://github.com/kalethabh/App-nube/pull/200).
Distribución de esta versión: [v2026-11-24l](https://github.com/kalethabh/kads-studio/releases/tag/v2026-11-24l).

Pedido del usuario: mejorar el logo según la identidad de la portada oscura, conservar ese estilo como
predeterminado y hacer su versión clara; Shopify debe abrir conexiones organizadas por carpetas como
District Shop, con sus tiendas por país, sin llevar directamente a landings.

Implementado:
- `Logo.jsx` usa una única fuente SVG propia (`public/kads-icono.svg`): monograma K geométrico con degradado
  de atardecer, relieve, borde y detalle turquesa. PNG de 32/180/512 actualizados para navegador e instaladores.
- `juego` sigue siendo Ciudad oscura y predeterminada; `claro` ahora comparte composición, portada ilustrada,
  tipografía y formas, con superficies claras. Automático resuelve a `claro` o `juego`; oscuro clásico se
  conserva como opción. No se modifica el color del lienzo ni los anuncios exportados. La oficina en claro
  sigue usando su modo día. Se conserva la elección del navegador y se aplica antes de pintar.
- Shopify es centro de conexiones: carpetas persistentes, crear/renombrar/eliminar vacías, abrir negocio,
  conectar tiendas dentro de él, filtrar por país, editar/mover/desconectar. Selector con los 249 códigos de
  país, nombres en español. La carpeta es el negocio; la cuenta Shopify sigue siendo un dato independiente.
- Datos en el MISMO archivo privado de conexiones (no se leyó ni modificó el del usuario). `carpetas[]` y
  `tienda.carpetaId`; los registros antiguos sin carpeta se agrupan de forma estable por `cuenta`, sin
  alterar IDs, claves ni sesiones. La normalización se persiste con el siguiente guardado. Se valida la
  carpeta al iniciar y al completar la conexión. Borrar una carpeta con tiendas se rechaza (409).
- Nuevas rutas locales `/api/shopify/carpetas` y `/api/shopify/carpetas/:id`; operaciones de escritura con
  `soloDesdeLaApp`. `#/shopify/:carpetaId` permite abrir cada negocio directamente. Entrar a Shopify no
  carga temas/trabajos ni abre una tienda externa.
- Para conservar los trabajos, vistas previas, publicación y copias existentes, se trasladó esa interfaz a
  `#/landings/tiendas` (`TrabajosTiendas.jsx`). Acceso desde Landings → Cambios en tiendas; las entregas de
  la coordinadora enlazan allí. Los endpoints y aprobaciones de Shopify existentes se conservan.

Validación: build Vite OK (aviso preexistente de clave `slug` duplicada en el editor); prueba nueva
`probar-shopify-carpetas.mjs` **11/11**, con archivo sintético temporal, sin Shopify; regresión
`probar-shopify.mjs` **54/54** (proveedores y Shopify simulados, puerto 4496, sin gasto). Navegador Chrome:
crear y renombrar carpetas, persistencia tras recarga, mover tienda, filtrar países, eliminar carpeta vacía,
rutas separadas de Landings/Shopify, 249 países, oscuro predeterminado y claro persistido. Cinco escenarios
del script de tema previo al render correctos. Recorrido de 18 vistas (9 pantallas en ambos temas)
sin errores de página ni desborde. Capturas de escritorio y móvil (390 px) revisadas.
No se conectó ni se publicó nada en una tienda real; no se cambió la instalación personal de la Mac.


## Ciudad creativa · rediseño ilustrado (2026-11-23b)

Implementación y validación: [PR #184](https://github.com/kalethabh/App-nube/pull/184), integrado en `main`
(commit `9c2c002a0a759bf5b8bfd81ccf06f84e958543c3`). Publicada y verificada la versión
[2026-11-23b](https://github.com/kalethabh/kads-studio/releases/tag/v2026-11-23b), con el ZIP en estado `uploaded`.
La instalación personal se actualiza con el botón «Actualizar»; no fue modificada durante este trabajo.

Pedido: «Actualizate, quiero cambiar todo el diseño para que parezca videojuego, estilo gta vi», con imagen
adjunta de una portada ilustrada de ciudad costera, viñetas negras, atardecer rosa/violeta y personajes.
Se partió de `main` 101d7f7 (PR #183), conservando todas las funciones añadidas esta semana.

- Tema Juego ampliado con ilustración ORIGINAL para Kads: ciudad costera, creadores con cámara/auriculares,
  coche rosa, contornos de tinta. Arte integrado localmente en `app/public/arte/ciudad-creativa.jpg` (492 KB),
  generado con la herramienta integrada de imágenes. No usa el logo, los personajes ni el arte de un juego existente.
- Inicio: `PortadaJuego.jsx`, cartel con títulos HTML accesibles, acciones reales para crear un anuncio o entrar
  a la oficina, y tres viñetas que abren Video, Imágenes e Investigación. Conserva el dashboard completo y todos
  sus datos reales, con la actividad de producción real en el pie de la portada. Sin puntos/XP o resultados ficticios.
- Tema global: títulos Bricolage Grotesque local, superficies de tinta, marcos y sombras gráficas, botones rosa,
  neón turquesa, campos, modales, galerías, navegación, cifras, coordinadora flotante y paneles de la oficina.
  El símbolo K conserva su forma y toma los colores del tema. No se modificó el modelo 3D ni el motor de producción.
- El editor permite Juego (también oscuro) y mantiene el escenario del video en negro neutro. Claro/oscuro/auto
  siguen disponibles; no se aplican filtros al video, a la imagen del producto ni al PDF de investigación.
- Compilación Vite correcta. `probar-diseno-juego.cjs`: 19 pantallas sin errores de página, navegación de CTA,
  tres accesos a funciones, carga del arte, cambio entre claro/oscuro/juego, portada sin desbordes a 1440/1024/390,
  y movimiento reducido. Capturas de Inicio, Oficina, Estilos, Crear imágenes y Apariencia revisadas.
- Humo rápido: 85/86. Única falla: el `python3` del PATH del entorno es 3.9.6 y se requiere 3.10–3.13; no causada
  por el diseño. No se generaron anuncios ni se usaron proveedores de pago. No se actualizó la instalación personal.
- Siguiente paso: recibir la versión con «Actualizar» y usar Juego en Ajustes → Apariencia. La velocidad de
  producción y las generaciones no se alteran con este rediseño.

### Modo claro y modo oscuro (2026-11-16, versión 2026-11-16b)

- **Qué hace:** botón sol/luna en la barra de arriba (`app/src/marco/BotonTema.jsx`) y Ajustes → **Apariencia**
  (`app/src/pantallas/ajustes/Apariencia.jsx`) con Claro, Oscuro y Automático (sigue al sistema). Se guarda en el
  navegador (`localStorage` `kads:tema`); `app/index.html` lo aplica antes de pintar para que no parpadee.
- **Cómo está hecho:** `app/src/datos/tema.js` pone `<html data-tema="claro|oscuro">`. En `estilos/tokens.css`
  el oscuro es el de siempre (`:root, [data-tema='oscuro']`) y `[data-tema='claro']` redefine los colores.
  Tokens nuevos: `--tinte-rgb` (blanco u negro para velos sutiles: `rgba(var(--tinte-rgb), a)`), `--acento-fondo`
  (el lima para fondos con texto negro; `--acento` es el verde de textos/íconos, más oscuro en claro),
  `--menu-fondo-fin`, `--scroll-hover`, `--campo-foco`, `--texto-marca`, `--semaforo-sobra`, `--semaforo-justo`.
  **Regla para pantallas nuevas:** nada de blancos/negros fijos; usar los tokens. Sobre fotos o video se usa
  `--vidrio-oscuro` con texto claro y `--acento-fondo`, igual en los dos temas.
- **El editor de video** queda siempre oscuro (`forzarOscuro` en `pantallas/editor/index.jsx`) y vuelve al tema
  elegido al salir. `pantallas/competencia`, `documento.css` y el editor conservan sus colores propios.
- **Pruebas (simuladas, sin pagar):** compilación Vite; capturas de Playwright en claro de las 15 pantallas
  principales más ficha, producción y entrega de anuncios, y en oscuro para confirmar que no cambió; el editor
  se comprobó oscuro con la app en claro. Humo completo en modo prueba: **215/220**; 3 fallas son los paquetes
  Python del entorno y 2 son de costos de los simuladores (cobrado vs estimado), ajenas a este cambio (solo toca la
  interfaz) y por revisar aparte.
- **Falta confirmar en la Mac:** verlo con anuncios reales y en «Automático» cambiando el modo del sistema.

