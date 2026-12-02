// Las tres direcciones de marca de la fase 1. Cada una define sus tokens (oscuro y claro), sus fuentes,
// su estilo de iconos, sus textos de portada y sus tres animaciones. armar-maquetas.mjs las convierte en HTML.

export const DIRECCIONES = {
  A: {
    nombre: 'Corte',
    concepto: 'La sala de edición de Kads: negro de estudio, blanco de pantalla y un lima que solo aparece donde hay que actuar, como el corte que frena el scroll.',
    fuentes: {
      titulo: { familia: 'Bricolage Grotesque', paquete: '@fontsource-variable/bricolage-grotesque', archivo: 'bricolage-grotesque-latin-opsz-normal.woff2', pesos: '200 800' },
      texto: { familia: 'Geist', paquete: '@fontsource-variable/geist', archivo: 'geist-latin-wght-normal.woff2', pesos: '100 900' },
    },
    iconos: { trazo: 1.75, extremo: 'square', union: 'miter', duotono: false, descripcion: 'Lineales de 1,75 px con esquinas vivas y extremos rectos, en una cuadrícula de 24 px. El lima solo en el icono del elemento activo.' },
    tokens: {
      comun: {
        '--radio-s': '2px', '--radio-m': '4px', '--radio-l': '4px', '--radio-boton': '2px', '--radio-pildora': '2px',
        '--peso-titulo': '760', '--tracking-titulo': '-0.025em', '--caso-titulo': 'none', '--titulo-estilo': 'normal',
        '--dur-rapida': '150ms', '--dur-media': '260ms', '--dur-lenta': '400ms',
        '--curva-salida': 'cubic-bezier(0.22, 1, 0.36, 1)', '--curva-entrada': 'cubic-bezier(0.64, 0, 0.78, 0)',
        '--borde-ancho': '1px',
      },
      oscuro: {
        '--fondo': '#0A0A0B', '--superficie': '#131315', '--superficie-2': '#1B1B1E', '--borde': '#2A2A2E', '--borde-fuerte': '#3A3A40',
        '--texto': '#F4F4F2', '--texto-2': '#A1A1A6', '--acento': '#9DF626', '--acento-fondo': '#9DF626', '--sobre-acento': '#0A0A0B',
        '--acento-suave': 'rgba(157, 246, 38, 0.12)', '--acento-2': '#F4F4F2', '--ok': '#9DF626', '--aviso': '#F5C451', '--error': '#FF5D5D',
        '--sombra': '0 1px 0 rgba(255,255,255,0.04) inset, 0 12px 32px rgba(0,0,0,0.45)', '--logo-acento': '#9DF626', '--marca-tinta': '#F4F4F2',
      },
      claro: {
        '--fondo': '#FAFAF7', '--superficie': '#FFFFFF', '--superficie-2': '#F1F1EC', '--borde': '#E3E3DC', '--borde-fuerte': '#CFCFC6',
        '--texto': '#0A0A0B', '--texto-2': '#5C5C63', '--acento': '#3D7A0C', '--acento-fondo': '#9DF626', '--sobre-acento': '#0A0A0B',
        '--acento-suave': 'rgba(157, 246, 38, 0.22)', '--acento-2': '#0A0A0B', '--ok': '#3D7A0C', '--aviso': '#8A5C00', '--error': '#C62828',
        '--sombra': '0 1px 2px rgba(10,10,11,0.06), 0 10px 28px rgba(10,10,11,0.07)', '--logo-acento': '#3D7A0C', '--marca-tinta': '#0A0A0B',
      },
    },
    portada: { saludo: 'Buenas noches, Kaleth', resaltar: 'Kaleth' },
    animaciones: [
      { id: 'barrido', nombre: 'Barrido lima', que: 'Al pasar el mouse por el botón principal, una franja de luz lo cruza de izquierda a derecha (transform, 400 ms).' },
      { id: 'escalonada', nombre: 'Entrada escalonada', que: 'Al abrir una pantalla, los bloques suben 8 px y aparecen uno detrás de otro cada 40 ms (transform y opacity, 260 ms).' },
      { id: 'pulso', nombre: 'Progreso y señal en vivo', que: 'Las barras de «En producción» llevan un brillo que avanza en bucle y el punto «en vivo» emite ondas que se abren (tomado de C); dice que la app está trabajando.' },
    ],
    css: `
.marca-fondo { background: radial-gradient(900px 400px at 85% -10%, var(--acento-suave), transparent 60%); }
.boton--principal { position: relative; overflow: hidden; }
.boton--principal::after { content: ''; position: absolute; inset: 0; background: linear-gradient(100deg, transparent 30%, rgba(255,255,255,0.65) 50%, transparent 70%); transform: translateX(-120%); }
.boton--principal:hover::after { transform: translateX(120%); transition: transform var(--dur-lenta) var(--curva-salida); }
.titulo-pantalla em { font-style: normal; color: var(--acento); }
.tarjeta--camino { border-top: 2px solid transparent; }
.tarjeta--camino:hover { border-top-color: var(--acento-fondo); }
.nav__item--activo { box-shadow: inset 2px 0 0 var(--acento-fondo); }
.cifra__valor { font-family: var(--fuente-titulo); }
/* El punto «en vivo» de la dirección C: ondas que se abren y se desvanecen */
.vivo .vivo__punto { animation: none; }
.vivo .vivo__punto::before, .vivo .vivo__punto::after { content: ''; position: absolute; inset: 0; border-radius: 50%; border: 1.5px solid var(--acento); animation: onda 1.8s var(--curva-salida) infinite; }
.vivo .vivo__punto::after { animation-delay: 0.9s; }
@keyframes onda { from { transform: scale(1); opacity: 0.9; } to { transform: scale(3.2); opacity: 0; } }
`,
  },

  B: {
    nombre: 'Taller',
    concepto: 'Un estudio creativo de autor: papel crema, tinta y un coral cálido. Se siente hecho a mano por gente que sabe vender, no por una máquina.',
    fuentes: {
      titulo: { familia: 'Fraunces', paquete: '@fontsource-variable/fraunces', archivo: 'fraunces-latin-full-normal.woff2', pesos: '100 900', italica: 'fraunces-latin-wght-italic.woff2' },
      texto: { familia: 'Instrument Sans', paquete: '@fontsource-variable/instrument-sans', archivo: 'instrument-sans-latin-wght-normal.woff2', pesos: '400 700' },
    },
    iconos: { trazo: 1.4, extremo: 'round', union: 'round', duotono: false, descripcion: 'Lineales finos de 1,4 px con extremos y uniones redondeadas, como dibujados con estilógrafo. Sin rellenos; el coral solo en el activo.' },
    tokens: {
      comun: {
        '--radio-s': '10px', '--radio-m': '16px', '--radio-l': '24px', '--radio-boton': '999px',
        '--peso-titulo': '560', '--tracking-titulo': '-0.015em', '--caso-titulo': 'none', '--titulo-estilo': 'normal',
        '--dur-rapida': '180ms', '--dur-media': '320ms', '--dur-lenta': '400ms',
        '--curva-salida': 'cubic-bezier(0.16, 1, 0.3, 1)', '--curva-entrada': 'cubic-bezier(0.7, 0, 0.84, 0)',
        '--borde-ancho': '1px',
      },
      oscuro: {
        '--fondo': '#14120F', '--superficie': '#1D1A16', '--superficie-2': '#26221D', '--borde': '#36302A', '--borde-fuerte': '#4A4239',
        '--texto': '#F3ECE0', '--texto-2': '#B3A895', '--acento': '#FF8566', '--acento-fondo': '#C8432D', '--sobre-acento': '#FFF8EE',
        '--acento-suave': 'rgba(255, 133, 102, 0.12)', '--acento-2': '#A9BE97', '--ok': '#A9BE97', '--aviso': '#E9B45A', '--error': '#FF6B5B',
        '--sombra': '0 1px 0 rgba(255,240,220,0.04) inset, 0 14px 36px rgba(0,0,0,0.4)', '--logo-acento': '#FF8566', '--marca-tinta': '#F3ECE0',
      },
      claro: {
        '--fondo': '#F6F1E8', '--superficie': '#FFFCF6', '--superficie-2': '#EFE7DA', '--borde': '#E0D5C3', '--borde-fuerte': '#CDBFA9',
        '--texto': '#1C1A17', '--texto-2': '#6B6255', '--acento': '#B33A25', '--acento-fondo': '#C8432D', '--sobre-acento': '#FFF8EE',
        '--acento-suave': 'rgba(200, 67, 45, 0.10)', '--acento-2': '#55693F', '--ok': '#55693F', '--aviso': '#8A5A00', '--error': '#B3261E',
        '--sombra': '0 1px 2px rgba(60,40,20,0.06), 0 14px 32px rgba(60,40,20,0.08)', '--logo-acento': '#C8432D', '--marca-tinta': '#1C1A17',
      },
    },
    portada: { saludo: 'Buenas noches, Kaleth', resaltar: 'Kaleth' },
    animaciones: [
      { id: 'subrayado', nombre: 'Subrayado a mano', que: 'La palabra clave del título se subraya con un trazo ondulado que se dibuja de izquierda a derecha (transform, 400 ms, una vez).' },
      { id: 'levantar', nombre: 'Tarjeta que se levanta', que: 'Al pasar el mouse, las tarjetas suben 4 px y su sombra cálida aparece, como una hoja que se despega de la mesa (transform y opacity, 320 ms).' },
      { id: 'hoja', nombre: 'Cambio de página', que: 'Al cambiar de pantalla, el contenido entra deslizándose 12 px desde abajo con un fundido, como pasar la hoja de un cuaderno.' },
    ],
    css: `
.marca-fondo { background-image: radial-gradient(rgba(120, 90, 60, 0.07) 1px, transparent 1px); background-size: 18px 18px; }
[data-tema='oscuro'] .marca-fondo { background-image: radial-gradient(rgba(255, 230, 200, 0.035) 1px, transparent 1px); }
.titulo-pantalla, .seccion__titulo, .cifra__valor, .tarjeta__titulo { font-variation-settings: 'SOFT' 100, 'WONK' 0; }
.titulo-pantalla em { font-style: italic; color: var(--acento); position: relative; display: inline-block; }
.subrayado { position: absolute; left: 0; right: 0; bottom: -0.12em; height: 0.28em; overflow: hidden; }
.subrayado svg { width: 100%; height: 100%; display: block; transform: translateX(-101%); animation: dibujar var(--dur-lenta) var(--curva-salida) 150ms forwards; }
@keyframes dibujar { to { transform: translateX(0); } }
.tarjeta { position: relative; transition: transform var(--dur-media) var(--curva-salida); }
.tarjeta::after { content: ''; position: absolute; inset: 0; border-radius: inherit; box-shadow: 0 18px 40px rgba(60, 35, 15, 0.16); opacity: 0; transition: opacity var(--dur-media) var(--curva-salida); pointer-events: none; }
[data-tema='oscuro'] .tarjeta::after { box-shadow: 0 18px 40px rgba(0, 0, 0, 0.5); }
.tarjeta--interactiva:hover { transform: translateY(-4px); }
.tarjeta--interactiva:hover::after { opacity: 1; }
.cifra__valor { font-family: var(--fuente-titulo); font-weight: 520; }
.etiqueta-seccion { font-family: var(--fuente-titulo); font-style: italic; text-transform: none; letter-spacing: 0; font-size: 15px; }
`,
  },

  C: {
    nombre: 'Señal',
    concepto: 'La sala de control de tus campañas: azul noche, cobalto eléctrico y un naranja de grabación. Todo se ve en vivo, medible y bajo control.',
    fuentes: {
      titulo: { familia: 'Unbounded', paquete: '@fontsource-variable/unbounded', archivo: 'unbounded-latin-wght-normal.woff2', pesos: '200 900' },
      texto: { familia: 'Onest', paquete: '@fontsource-variable/onest', archivo: 'onest-latin-wght-normal.woff2', pesos: '100 900' },
    },
    iconos: { trazo: 1.6, extremo: 'round', union: 'round', duotono: true, descripcion: 'Duotono: trazo de 1,6 px más un relleno del mismo color al 16 %. Se leen rápido a 16 px y dan peso a la navegación.' },
    tokens: {
      comun: {
        '--radio-s': '6px', '--radio-m': '10px', '--radio-l': '14px', '--radio-boton': '8px',
        '--peso-titulo': '600', '--tracking-titulo': '-0.01em', '--caso-titulo': 'none', '--titulo-estilo': 'normal',
        '--dur-rapida': '140ms', '--dur-media': '240ms', '--dur-lenta': '380ms',
        '--curva-salida': 'cubic-bezier(0.2, 0.9, 0.1, 1)', '--curva-entrada': 'cubic-bezier(0.7, 0, 0.9, 0.2)',
        '--borde-ancho': '1px',
      },
      oscuro: {
        '--fondo': '#080B18', '--superficie': '#0F1428', '--superficie-2': '#161D38', '--borde': '#232B4D', '--borde-fuerte': '#33406E',
        '--texto': '#EEF1FF', '--texto-2': '#9AA3C7', '--acento': '#7C93FF', '--acento-fondo': '#3F5CF5', '--sobre-acento': '#FFFFFF',
        '--acento-suave': 'rgba(77, 107, 255, 0.14)', '--acento-2': '#FF7A1A', '--ok': '#3DDC97', '--aviso': '#FFB020', '--error': '#FF4D6D',
        '--sombra': '0 0 0 1px rgba(124,147,255,0.04), 0 16px 40px rgba(0,0,0,0.5)', '--logo-acento': '#FF7A1A', '--marca-tinta': '#EEF1FF',
      },
      claro: {
        '--fondo': '#F3F5FB', '--superficie': '#FFFFFF', '--superficie-2': '#E9EDF8', '--borde': '#D6DCEE', '--borde-fuerte': '#B9C2E0',
        '--texto': '#0B1030', '--texto-2': '#4F5876', '--acento': '#2E4BF0', '--acento-fondo': '#2E4BF0', '--sobre-acento': '#FFFFFF',
        '--acento-suave': 'rgba(46, 75, 240, 0.09)', '--acento-2': '#A84305', '--ok': '#0A7350', '--aviso': '#875500', '--error': '#C8183C',
        '--sombra': '0 1px 2px rgba(11,16,48,0.06), 0 12px 30px rgba(11,16,48,0.08)', '--logo-acento': '#A84305', '--marca-tinta': '#0B1030',
      },
    },
    portada: { saludo: 'Buenas noches, Kaleth', resaltar: 'Kaleth' },
    animaciones: [
      { id: 'rueda', nombre: 'Cifras que ruedan', que: 'Al abrir Inicio, cada dígito de las cifras sube a su lugar uno detrás de otro, como un marcador que gira (transform y opacity, 300 ms por dígito, 30 ms entre uno y otro).' },
      { id: 'senal', nombre: 'Señal en vivo', que: 'El indicador «en producción» emite ondas que se abren y se desvanecen (transform y opacity), como un punto de grabación.' },
      { id: 'encuadre', nombre: 'Encuadre', que: 'Al pasar el mouse por una tarjeta, aparecen cuatro esquinas de cámara que se cierran sobre ella, como enfocar una toma (transform, 240 ms).' },
    ],
    css: `
.marca-fondo { background-image: linear-gradient(var(--borde) 1px, transparent 1px), linear-gradient(90deg, var(--borde) 1px, transparent 1px); background-size: 48px 48px; background-position: -1px -1px; }
.marca-fondo::before { content: ''; position: absolute; inset: 0; background: radial-gradient(1000px 500px at 80% -20%, var(--acento-suave), transparent 60%), linear-gradient(180deg, transparent, var(--fondo) 85%); pointer-events: none; }
[data-tema='claro'] .marca-fondo { background-image: linear-gradient(rgba(46,75,240,0.06) 1px, transparent 1px), linear-gradient(90deg, rgba(46,75,240,0.06) 1px, transparent 1px); }
.titulo-pantalla em { font-style: normal; color: var(--acento); }
.cifra__valor { font-family: var(--fuente-titulo); font-weight: 600; letter-spacing: -0.02em; overflow: hidden; }
.digito { display: inline-block; }
.pantalla--activa .digito { animation: rueda var(--dur-media) var(--curva-salida) backwards; animation-delay: calc(200ms + var(--d, 0) * 30ms); }
@keyframes rueda { from { transform: translateY(70%); opacity: 0; } }
.etiqueta-seccion { letter-spacing: 0.14em; }
.tarjeta--interactiva { position: relative; }
.tarjeta--interactiva .esquina { position: absolute; width: 14px; height: 14px; border: 2px solid var(--acento); opacity: 0; transition: transform var(--dur-media) var(--curva-salida), opacity var(--dur-rapida) linear; pointer-events: none; }
.esquina--ai { top: -5px; left: -5px; border-right: 0; border-bottom: 0; transform: translate(-6px, -6px); }
.esquina--ad { top: -5px; right: -5px; border-left: 0; border-bottom: 0; transform: translate(6px, -6px); }
.esquina--bi { bottom: -5px; left: -5px; border-right: 0; border-top: 0; transform: translate(-6px, 6px); }
.esquina--bd { bottom: -5px; right: -5px; border-left: 0; border-top: 0; transform: translate(6px, 6px); }
.tarjeta--interactiva:hover .esquina { opacity: 1; transform: translate(0, 0); }
.vivo { color: var(--acento-2); }
.vivo .vivo__punto { background: var(--acento-2); }
.vivo .vivo__punto::before, .vivo .vivo__punto::after { content: ''; position: absolute; inset: 0; border-radius: 50%; border: 1.5px solid var(--acento-2); animation: onda 1.8s var(--curva-salida) infinite; }
.vivo .vivo__punto::after { animation-delay: 0.9s; }
@keyframes onda { from { transform: scale(1); opacity: 0.9; } to { transform: scale(3.2); opacity: 0; } }
.nav__item--activo { background: var(--acento-suave); color: var(--texto); }
.nav__item--activo .icono { color: var(--acento); }
`,
  },
};
