# Contexto · Diseño

Dueño: `diseno`. Alcance: Marca, colores, tipografía, temas claro/oscuro, logo y rediseños de pantallas.
Lo escribe solo el chat AG-diseno. Cada entrada nueva va arriba, con fecha: qué quedó terminado, cómo se probó y sus
límites (simulado o probado en la Mac), PR, pendientes reales y siguiente paso.
Entradas traídas de `CONTEXTO-PROYECTO.md` el 2026-12-01 sin cambiarles una palabra, en su orden original (lo más nuevo arriba).

---

## Rediseño 2026-12 (AG-diseno): estado y fases

Identidad de marca, sistema de diseño (`app/src/estilos/`, `app/src/componentes/`, `app/src/marco/`, fuentes, logo, `DISENO.md`) y presentación de todas las pantallas. La lógica y `app/server/` son de cada sección.

### Estado de la app antes de la fase 2

- Tema predeterminado «juego» (Ciudad creativa: rosa/violeta, portada ilustrada) y su versión clara; tema «oscuro» clásico con lima `#9DF626`. Títulos en Bricolage Grotesque y texto en Inter (genérica). Unos 443 colores escritos a mano en las pantallas. No existe `DISENO.md`.

### Rediseño por fases

| Fase | Qué | Estado |
|---|---|---|
| 1 | Auditoría y 3 direcciones de marca | Hecha (2026-12-01, E2, PR #271). El usuario eligió A (E4) |
| 2 | Sistema de diseño (tokens, fuentes, componentes, `#/componentes`, `DISENO.md`) y retiro del tema juego | Hecha en PR (2026-12-02, E4), espera fusión después del #271 |
| 3 | Marco: menú, barra superior, transiciones, avisos | Pendiente |
| 4 | Pantallas por grupos: Crear → Tu contenido → Seguimiento y Ajustes → Oficina | Pendiente |
| 5 | Pulido | Pendiente |

### Fase 1 (2026-12-01, E2)

- `diseno/capturas/antes/`: 18 pantallas en oscuro (tema juego) y claro, más 3 del oscuro clásico, JPG a 1440 px.
- `diseno/propuestas/auditoria.md`: problemas por pantalla con prioridad. Los altos: nombres del menú que no coinciden con las pantallas («Progreso» abre «Mis anuncios», «Nuevo anuncio» abre «Anuncios de video»), el botón flotante de Valentina tapa contenido, «Crear anuncios de imagen» sin dónde elegir el producto, «Borrar carpeta» con el mismo peso que «Abrir», Anuncios sin miniaturas, S.E.P con 8 controles antes del primer dato.
- `diseno/propuestas/A|B|C/`: logo e isotipo SVG (texto en trazos), `tokens.css` oscuro/claro, `README.md`, `maqueta.html` autocontenida (Inicio, Nuevo anuncio, Anuncios de imagen; fuentes incrustadas) y `capturas/` PNG.
  - A «Corte»: negro, blanco y lima; Bricolage Grotesque + Geist.
  - B «Taller»: crema, tinta y coral; Fraunces + Instrument Sans.
  - C «Señal»: azul noche, cobalto y naranja; Unbounded + Onest.
  - Las 6 fuentes: SIL OFL 1.1, verificada en el `LICENSE` de cada paquete `@fontsource-variable`.
- `diseno/propuestas/comparacion.md`: tabla y recomendación (A con la «señal en vivo» de C).
- Herramientas en `diseno/herramientas/` (fuera de `app/`): `capturar-pantallas.cjs` (capturas de la app en modo prueba), `armar-logos.mjs`, `direcciones.mjs` + `armar-maquetas.mjs` (generan logos, maquetas, tokens y fichas desde una sola configuración; necesitan `FUENTES_DIR` con los paquetes de fuentes y `opentype.js`), `probar-maquetas.cjs` (prueba y capturas).
- Pruebas: `node diseno/herramientas/probar-maquetas.cjs` → 27/27 (sin errores de consola, 2 fuentes cargadas, pantallas, tema y navegación, las 3 animaciones de cada dirección se mueven, nada se sale de su columna, todo lo que se toca mide 44 px o más, con «reducir movimiento» todo visible; `SIN_CAPTURAS=1` prueba sin reescribir las PNG). Contraste AA verificado para todos los colores de texto sobre fondo, tarjetas y botón. `capturar-pantallas.cjs` → 36/36 pantallas abren sin errores.
- Revisión `qa`: primero «no listo» (subrayado de B en 600 ms, cifras de C que cambiaban el texto en 700 ms y objetivos de menos de 44 px); corregido: subrayado en 400 ms, C pasó a «Cifras que ruedan» (dígitos con transform y opacity, 300 ms) y todos los objetivos a 44 px. Excepción escrita en las fichas: los indicadores de trabajo en curso se repiten en bucle.
- No se tocó `app/`.

### 2026-12-02 · E4 fase 2: sistema de diseño de la marca A (rama `ag/diseno/fase-2-sistema`)

- `app/src/estilos/tokens.css` reescrito con la marca A «Corte»: colores de oscuro (predeterminado) y claro, lima plano sin degradados ni brillos, escala de radios `--r-0` (0), `--r-1` (2 px), `--r-2` (4 px) y `--r-redondo` (solo avatares y puntos de estado); los nombres viejos (`--r-xs` … `--r-pill`) apuntan a la escala nueva para no romper pantallas. Espacios en rejilla de 4, sombras más sobrias, duraciones 150/260/400 ms, `--escalon` 40 ms, `--dur-vivo`, `--objetivo-minimo` 44 px, `--campo-fondo`, `--acento-2`, `--error-rgb`. Se borró el bloque del tema juego y la «Ciudad · día» del claro.
- Fuentes: Bricolage Grotesque (títulos) y Geist (texto, `@fontsource-variable/geist` nuevo), Geist Mono para números; Inter queda instalada solo para el editor de imágenes. Licencia SIL OFL 1.1 verificada en el `LICENSE` del paquete.
- `base.css`: fondo plano (sin focos de color ni grano), títulos con el peso y espaciado de tokens, escalonado con `--escalon`, animación `onda-vivo`.
- Componentes: Botón primario y de marca en lima plano con el «barrido lima» al pasar el mouse; sin brillos en tarjetas, pestañas, interruptor ni modales; radios escritos a mano pasados a tokens (Avisos, Esqueleto, EstadoVacío, Página, Pestañas, Insignia, Interruptor, Miniatura, CostoAnuncio). Nuevo `EnVivo.jsx` (punto con ondas, el «en vivo» de C).
- Logo: `app/public/kads-icono.svg` es el isotipo A (K blanca con el corte lima, radio 4/64) y se regeneraron los PNG de 32, 180 y 512.
- Catálogo `#/componentes`: colores de la marca, esquinas, movimiento (con `EnVivo`) y tipografía nuevos.
- `DISENO.md` (raíz): la guía completa de la marca y el sistema.
- Tema juego retirado: se borraron `estilos/tema-juego.css`, `pantallas/inicio/PortadaJuego.jsx`, `public/arte/` (ilustración) y `app/herramientas/probar-diseno-juego.cjs`. `datos/tema.js` e `index.html` solo aceptan oscuro, claro y auto; «juego» o cualquier valor desconocido pasa a oscuro y se borra `kads:tema-juego`. Ajustes → Apariencia: Oscuro, Claro, Automático. Botón de la barra y la Oficina alternan claro ↔ oscuro (la escena 3D no se tocó; su modo «neón» queda sin uso).
- Pruebas: `npm run build` pasó; `abrir-pantallas.cjs` 21/21 OK; `diseno/herramientas/probar-tema.cjs` 5/5 (juego, oscuro, claro, basura y vacío); `diseno/herramientas/capturar-fase2.cjs` 12/12 antes y 12/12 después (Inicio, Nuevo anuncio y `#/componentes`, oscuro y claro, 1440 y 1280) en `diseno/capturas/fase-2/`.
- Revisión `qa`: primero «no listo» (probar-oficina leía `tema-juego.css` borrado; burbujas de los chats de Imágenes e Investigación, el botón principal del menú de cuenta y el aviso de la Oficina con texto ilegible sobre el acento). Corregido: probar-oficina comprueba que el archivo ya no existe (12/14; las 2 fallas de salas «Próximamente» ya estaban en `main`), las burbujas y botones usan `--acento-fondo` con `--texto-sobre-acento`, y Shopify perdió la sombra violeta.
- Pendientes de la Ciudad creativa fuera de `app/src`: la página de entrar (`app/server/lib/acceso.js`, de `plataforma`) sigue rosa y violeta; la escena 3D de la Oficina (no se tocó) ya no usa su modo neón y se ve con la noche del tema oscuro, avisar a `oficina`.
- Límites: quedan radios y colores escritos a mano dentro de las pantallas (se limpian en la fase 4); el menú y la barra no cambiaron (fase 3). Probado solo en modo prueba en la nube, no en la Mac.

### Decisiones del usuario sobre diseño (2026-12-02, encargo E4)

- Marca: **A · Corte** (Bricolage Grotesque + Geist; negro, blanco y lima `#9DF626`), con el punto «en vivo» de C (ondas que se abren).
- La Ciudad creativa (tema «juego», portada rosa ilustrada) **se retira por completo**. Quedan dos temas, oscuro y claro de la marca A; el oscuro es el predeterminado.
- **Menos redondez:** esquinas casi rectas, radios de 0 a 4 px en tarjetas, botones, campos, chips y modales; solo los avatares y los puntos de estado siguen redondos.
- El menú nuevo de las maquetas **no está aprobado todavía**: va en la fase 3.

### 2026-12-02 · E4 (PR #271 al día)

- Dirección A con esquinas de 0/2/4 px: tarjetas 4, botones, campos, chips y pasos 2; el isotipo pasa de radio 16 a 4 (sobre 64). Maqueta y capturas de A actualizadas; se agregó el punto «en vivo» con ondas de C a la maqueta A.
- `contexto/diseno.md` unido con la versión del PR #270 (cabecera e historial de ese PR + esta sección).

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

