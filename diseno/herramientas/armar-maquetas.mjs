// Arma las maquetas HTML autocontenidas de las direcciones A, B y C (Inicio, Nuevo anuncio y Anuncios de imagen),
// con las fuentes incrustadas, sus tokens oscuro/claro, sus iconos y sus tres animaciones.
//   FUENTES_DIR=<carpeta con node_modules de @fontsource-variable> node diseno/herramientas/armar-maquetas.mjs
// Antes: node diseno/herramientas/armar-logos.mjs (los logos se incrustan desde propuestas/<letra>/logo.svg).
// En la maqueta: #inicio, #nuevo, #imagenes eligen la pantalla; ?tema=claro|oscuro; ?captura=1 oculta la guía.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DIRECCIONES } from './direcciones.mjs';

const AQUI = path.dirname(fileURLToPath(import.meta.url));
const FUENTES = process.env.FUENTES_DIR || '/tmp/fuentes';
const PROPUESTAS = path.join(AQUI, '../propuestas');

// ---------- iconos (cuadrícula de 24) ----------
const ICONOS = {
  inicio: { t: 'M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z', a: 'M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z' },
  video: { t: 'M3 6h12v12H3z M15 10l6-3v10l-6-3', a: 'M3 6h12v12H3z' },
  imagen: { t: 'M3 5h18v14H3z M3 16l5-5 4 4 3-3 6 6 M16 7.5a1.5 1.5 0 1 1 0 3a1.5 1.5 0 0 1 0-3z', a: 'M3 5h18v14H3z' },
  lupa: { t: 'M11 4a7 7 0 1 1 0 14a7 7 0 0 1 0-14z M16.5 16.5 21 21', a: 'M11 4a7 7 0 1 1 0 14a7 7 0 0 1 0-14z' },
  landing: { t: 'M3 4h18v16H3z M3 9h18 M9 9v11', a: 'M3 4h18v5H3z' },
  chat: { t: 'M4 5h16v11H9l-5 4z M8 9.5h8 M8 12.5h5', a: 'M4 5h16v11H9l-5 4z' },
  pelicula: { t: 'M4 4h16v16H4z M8 4v16 M16 4v16 M4 9h4 M4 15h4 M16 9h4 M16 15h4', a: 'M8 4h8v16H8z' },
  caja: { t: 'M12 3 20 7.5v9L12 21 4 16.5v-9z M4 7.5 12 12l8-4.5 M12 12v9', a: 'M12 3 20 7.5 12 12 4 7.5z' },
  libros: { t: 'M5 4h3v16H5z M10 4h3v16h-3z M15 5.5l2.9-.8 3.6 14.5-2.9.8z', a: 'M5 4h3v16H5z' },
  grafica: { t: 'M4 20V11 M10 20V5 M16 20v-6 M3 20h18', a: 'M8.5 5h3v15h-3z' },
  oficina: { t: 'M5 21V5l7-2v18 M12 8h7v13 M8 8h1 M8 12h1 M8 16h1 M15 12h1 M15 16h1 M3 21h18', a: 'M5 5l7-2v18H5z' },
  ajustes: { t: 'M12 9a3 3 0 1 1 0 6a3 3 0 0 1 0-6z M12 2.5v3 M12 18.5v3 M2.5 12h3 M18.5 12h3 M5.3 5.3l2.1 2.1 M16.6 16.6l2.1 2.1 M5.3 18.7l2.1-2.1 M16.6 7.4l2.1-2.1', a: 'M12 9a3 3 0 1 1 0 6a3 3 0 0 1 0-6z' },
  mas: { t: 'M12 5v14 M5 12h14' },
  chispa: { t: 'M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z M19 16l.7 1.8 1.8.7-1.8.7L19 21l-.7-1.8-1.8-.7 1.8-.7z', a: 'M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z' },
  check: { t: 'M5 12.5l4.5 4.5L19 7' },
  flecha: { t: 'M5 12h14 M13 6l6 6-6 6' },
  sol: { t: 'M12 8a4 4 0 1 1 0 8a4 4 0 0 1 0-8z M12 2v2.5 M12 19.5V22 M2 12h2.5 M19.5 12H22 M4.9 4.9l1.8 1.8 M17.3 17.3l1.8 1.8 M4.9 19.1l1.8-1.8 M17.3 6.7l1.8-1.8', a: 'M12 8a4 4 0 1 1 0 8a4 4 0 0 1 0-8z' },
  luna: { t: 'M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z', a: 'M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z' },
  subir: { t: 'M12 16V4 M7 9l5-5 5 5 M4 15v5h16v-5' },
  reloj: { t: 'M12 3a9 9 0 1 1 0 18a9 9 0 0 1 0-18z M12 7v5l3 2', a: 'M12 3a9 9 0 1 1 0 18a9 9 0 0 1 0-18z' },
  copiar: { t: 'M8 8h12v12H8z M4 16V4h12', a: 'M8 8h12v12H8z' },
  trofeo: { t: 'M7 4h10v5a5 5 0 0 1-10 0z M7 6H4v1a3 3 0 0 0 3 3 M17 6h3v1a3 3 0 0 1-3 3 M12 14v4 M8 21h8 M9 18h6', a: 'M7 4h10v5a5 5 0 0 1-10 0z' },
  play: { t: 'M8 5v14l11-7z', a: 'M8 5v14l11-7z' },
};
function icono(nombre, dir, extra = '') {
  const i = ICONOS[nombre];
  const { trazo, extremo, union, duotono } = dir.iconos;
  const area = duotono && i.a ? `<path d="${i.a}" fill="currentColor" fill-opacity="0.16" stroke="none"/>` : '';
  return `<svg class="icono ${extra}" viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="${trazo}" stroke-linecap="${extremo}" stroke-linejoin="${union}">${area}<path d="${i.t}"/></svg>`;
}

// ---------- arte de ejemplo (sin fotos externas) ----------
const PRODUCTOS = [
  { id: 'aguaje', nombre: 'Aguaje Complex 3 en 1', corto: 'AGUAJE', tapa: '#3B2A1E', cuerpo: '#E9C46A', etiqueta: '#7A3E1D', pais: 'Colombia' },
  { id: 'vital', nombre: 'VitalDrops', corto: 'VITAL', tapa: '#1F4D3A', cuerpo: '#F4EBD0', etiqueta: '#2F7A57', pais: 'Colombia' },
  { id: 'cayena', nombre: 'Cayenne Pepper 12 en 1', corto: 'CAYENNE', tapa: '#5A1414', cuerpo: '#F7E3D4', etiqueta: '#C0392B', pais: 'Colombia' },
  { id: 'oxi', nombre: 'OxiPure Mullein', corto: 'OXIPURE', tapa: '#1E3A2F', cuerpo: '#DCEFD8', etiqueta: '#3E8E5C', pais: 'Ecuador' },
  { id: 'canela', nombre: 'Canela de Ceylán', corto: 'CANELA', tapa: '#4A2A12', cuerpo: '#F3DFC4', etiqueta: '#A0522D', pais: 'Guatemala' },
];
const P = Object.fromEntries(PRODUCTOS.map((p) => [p.id, p]));
function frasco(p, w = 56) {
  const h = Math.round(w * 1.6);
  return `<svg viewBox="0 0 60 96" width="${w}" height="${h}" aria-hidden="true"><rect x="19" y="4" width="22" height="13" rx="3" fill="${p.tapa}"/><rect x="21" y="15" width="18" height="6" fill="${p.tapa}" opacity="0.8"/><rect x="8" y="20" width="44" height="72" rx="11" fill="${p.cuerpo}"/><rect x="8" y="40" width="44" height="32" fill="${p.etiqueta}"/><text x="30" y="57.5" text-anchor="middle" font-family="Arial, sans-serif" font-weight="700" font-size="7.2" fill="#fff" letter-spacing="0.3">${p.corto}</text><text x="30" y="66" text-anchor="middle" font-family="Arial, sans-serif" font-size="4.6" fill="#fff" opacity="0.85">60 cápsulas</text><rect x="13" y="24" width="5" height="62" rx="2.5" fill="#fff" opacity="0.35"/></svg>`;
}
// Miniatura de video 9:16: escena de color + frasco + estilo y duración
function miniaturaVideo(p, estilo, dur, tono) {
  return `<div class="mini" style="--m1:${tono[0]};--m2:${tono[1]}"><span class="mini__estilo">${estilo}</span><div class="mini__arte">${frasco(p, 46)}</div><span class="mini__dur">${dur}</span><span class="mini__play">${'<svg viewBox="0 0 24 24" width="16" height="16"><path d="M8 5v14l11-7z" fill="currentColor"/></svg>'}</span></div>`;
}
// Anuncio estático de ejemplo (variación de imagen)
function anuncioImagen(p, titular, angulo, estado, tono, i) {
  const cuerpo = estado === 'generando'
    ? `<div class="aviso-img aviso-img--cargando"><div class="brillo"></div><span>Generando…</span></div>`
    : estado === 'cola'
      ? `<div class="aviso-img aviso-img--cola"><span>En cola</span></div>`
      : `<div class="aviso-img" style="--m1:${tono[0]};--m2:${tono[1]}"><p class="aviso-img__titular">${titular}</p><div class="aviso-img__arte">${frasco(p, i === 0 ? 58 : 44)}</div><div class="aviso-img__oferta"><b>Tratamiento completo x3</b><span>$139.900</span></div><p class="aviso-img__pie">Pago contra entrega · Envío gratis</p></div>`;
  const insignia = estado === 'listo' ? '<span class="insignia insignia--ok">Lista</span>' : estado === 'generando' ? '<span class="insignia insignia--vivo">Generando</span>' : '<span class="insignia">En cola</span>';
  return `<figure class="variacion">${cuerpo}<figcaption><span>${angulo}</span>${insignia}</figcaption></figure>`;
}

// ---------- pantallas ----------
function navegacion(dir) {
  const grupo = (titulo, items) => `<p class="nav__grupo">${titulo}</p>${items.map(([ic, txt, destino, extra]) => `<a class="nav__item" href="#${destino}" data-destino="${destino}">${icono(ic, dir)}<span>${txt}</span>${extra ? `<span class="nav__cuenta">${extra}</span>` : ''}</a>`).join('')}`;
  return `<nav class="nav" aria-label="Principal">
${grupo('', [['inicio', 'Inicio', 'inicio']])}
${grupo('Crear', [['video', 'Anuncio de video', 'nuevo'], ['imagen', 'Anuncios de imagen', 'imagenes'], ['lupa', 'Investigación', 'x'], ['landing', 'Landings', 'x'], ['chat', 'Embudo de WhatsApp', 'x']])}
${grupo('Tu contenido', [['pelicula', 'Mis anuncios', 'x', '20'], ['caja', 'Productos', 'x'], ['libros', 'Biblioteca', 'x']])}
${grupo('Resultados', [['grafica', 'Meta Ads (S.E.P)', 'x'], ['oficina', 'Oficina', 'x']])}
</nav>`;
}

function pantallaInicio(dir) {
  const enProduccion = [
    ['aguaje', 'UGC · testimonio', 'Montando el video', 72, '4 min'],
    ['vital', 'Estilo Pixar', 'Generando clips · 8 de 14', 45, '12 min'],
    ['cayena', 'Podcast', 'Escribiendo el guion', 12, '18 min'],
  ];
  const listos = [
    ['oxi', 'Claymation', '1:04', ['#3E8E5C', '#123B2A']],
    ['canela', 'UGC', '0:39', ['#C77D3F', '#4A2A12']],
    ['aguaje', 'Zack D Films', '1:40', ['#E9A23B', '#5B2A12']],
    ['vital', 'Realista', '1:11', ['#2F7A57', '#0E2A1F']],
  ];
  const cifras = [
    ['Anuncios este mes', 18, '', '+5 frente a noviembre'],
    ['Imágenes este mes', 64, '', '12 esta semana'],
    ['En producción', 3, '', 'el próximo en 4 min'],
    ['Invertido', 117.53, 'US$ ', 'de US$ 300 este mes'],
  ];
  const resaltado = dir.portada.saludo.replace(dir.portada.resaltar, `<em>${dir.portada.resaltar}${dir.nombre === 'Taller' ? '<span class="subrayado"><svg viewBox="0 0 120 12" preserveAspectRatio="none"><path d="M2 8 C 20 2, 40 12, 60 6 S 100 3, 118 7" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"/></svg></span>' : ''}</em>`);
  return `<section class="pantalla" data-pantalla="inicio" aria-labelledby="t-inicio">
  <header class="cabecera aparece">
    <div>
      <p class="etiqueta-seccion">Martes 1 de diciembre</p>
      <h1 class="titulo-pantalla" id="t-inicio">${resaltado}</h1>
      <p class="bajada">Tienes 3 anuncios en producción. El próximo termina en unos 4 minutos.</p>
    </div>
    <div class="cabecera__acciones">
      <a class="boton boton--secundario" href="#imagenes">${icono('imagen', dir)}Anuncios de imagen</a>
      <a class="boton boton--principal" href="#nuevo">${icono('mas', dir)}Crear anuncio</a>
    </div>
  </header>

  <div class="caminos">
    ${[
      ['video', 'Anuncio de video', 'De tu producto a un video que vende, con guion, voces y montaje.', '6 a 18 min', 'nuevo'],
      ['imagen', 'Anuncios de imagen', 'Variaciones de un anuncio que ya te funciona, listas para Meta.', '5 en 2 min', 'imagenes'],
      ['lupa', 'Investigación de mercado', 'Qué quiere tu cliente, qué le duele y con qué mensajes venderle.', '1 por producto', 'inicio'],
    ].map(([ic, t, d, tiempo, destino]) => `<a class="tarjeta tarjeta--camino tarjeta--interactiva aparece" href="#${destino}">${esquinas(dir)}<span class="camino__icono">${icono(ic, dir)}</span><span class="tarjeta__titulo">${t}</span><span class="tarjeta__texto">${d}</span><span class="camino__pie">${icono('reloj', dir)}${tiempo}<span class="camino__ir">${icono('flecha', dir)}</span></span></a>`).join('')}
  </div>

  <div class="cifras">
    ${cifras.map(([n, v, pre, nota]) => `<div class="tarjeta cifra aparece"><p class="cifra__nombre">${n}</p><p class="cifra__valor" data-valor="${pre}${formatear(v)}">${dir.nombre === 'Señal' ? [...`${pre}${formatear(v)}`].map((ch, d) => `<span class="digito" style="--d:${d}">${ch === ' ' ? '&nbsp;' : ch}</span>`).join('') : `${pre}${formatear(v)}`}</p><p class="cifra__nota">${nota}</p></div>`).join('')}
  </div>

  <div class="dos-columnas">
    <section class="tarjeta panel aparece" aria-labelledby="t-prod">
      <div class="panel__cabeza"><h2 class="seccion__titulo" id="t-prod">En producción</h2><span class="vivo"><span class="vivo__punto"></span>3 trabajando</span></div>
      <ul class="lista-prod">
        ${enProduccion.map(([id, estilo, paso, pct, falta]) => `<li class="prod"><div class="prod__frasco">${frasco(P[id], 30)}</div><div class="prod__info"><p class="prod__nombre">${P[id].nombre}<span>${estilo}</span></p><p class="prod__paso">${paso}</p><div class="barra" role="progressbar" aria-valuenow="${pct}" aria-valuemin="0" aria-valuemax="100" aria-label="${P[id].nombre}"><span style="--pct:${pct}"></span></div></div><p class="prod__falta">${icono('reloj', dir)}${falta}</p></li>`).join('')}
      </ul>
    </section>
    <section class="tarjeta panel aparece" aria-labelledby="t-listos">
      <div class="panel__cabeza"><h2 class="seccion__titulo" id="t-listos">Listos para publicar</h2><a class="enlace" href="#inicio">Ver los 20</a></div>
      <div class="rejilla-mini">
        ${listos.map(([id, estilo, dur, tono]) => `<a class="mini-ficha tarjeta--interactiva" href="#inicio">${esquinas(dir)}${miniaturaVideo(P[id], estilo, dur, tono)}<span class="mini-ficha__nombre">${P[id].nombre}</span></a>`).join('')}
      </div>
    </section>
  </div>
</section>`;
}

function pantallaNuevo(dir) {
  const estilos = [
    ['UGC', 'Una persona real habla a cámara con su propia voz.', '30–60 s', '4,80', ['#D98C5F', '#5A2E1A'], true],
    ['Estilo Pixar', 'Animación 3D cálida con narrador que explica el mecanismo.', '60–100 s', '9,60', ['#F2B33D', '#7A3B12']],
    ['Claymation', 'Plastilina en stop-motion, curiosa y fácil de recordar.', '45–80 s', '8,20', ['#E07A5F', '#3D405B']],
    ['Podcast', 'Dos anfitriones conversan y el producto entra como consejo.', '40–70 s', '5,40', ['#6C5B7B', '#1F1A2E']],
    ['Entrevista callejera', 'Preguntas incómodas en la calle y una confesión.', '30–50 s', '5,10', ['#4F7CAC', '#162B44']],
    ['Realista con narrador', 'Antes y después reales contados por alguien cercano.', '60–90 s', '7,90', ['#7FA37A', '#1D3324']],
    ['Objeto que habla', 'El producto o un ingrediente habla en primera persona.', '30–50 s', '6,30', ['#E86A92', '#4A1530']],
    ['Sketch de comedia', 'Una escena de telenovela con remate y link.', '45–75 s', '7,40', ['#B5838D', '#3B1F2B']],
  ];
  const pasos = ['Producto', 'Estilo', 'Detalles', 'Revisar y producir'];
  return `<section class="pantalla" data-pantalla="nuevo" aria-labelledby="t-nuevo">
  <header class="cabecera cabecera--simple aparece">
    <div>
      <p class="etiqueta-seccion">Crear · Anuncio de video</p>
      <h1 class="titulo-pantalla" id="t-nuevo">Nuevo anuncio</h1>
    </div>
    <ol class="pasos" aria-label="Pasos">
      ${pasos.map((p, i) => `<li class="paso ${i === 0 ? 'paso--hecho' : i === 1 ? 'paso--actual' : ''}" ${i === 1 ? 'aria-current="step"' : ''}><span class="paso__n">${i === 0 ? icono('check', dir) : i + 1}</span>${p}</li>`).join('')}
    </ol>
  </header>
  <div class="crear">
    <div class="crear__principal">
      <div class="tarjeta elegido aparece">
        <div class="elegido__frasco">${frasco(P.aguaje, 34)}</div>
        <div><p class="elegido__etq">Producto</p><p class="elegido__nombre">Aguaje Complex 3 en 1</p><p class="elegido__meta">Colombia · Investigación lista · 14 anuncios hechos</p></div>
        <button class="boton boton--fantasma" type="button">Cambiar</button>
      </div>
      <div class="bloque aparece">
        <h2 class="seccion__titulo">¿Cómo quieres que se vea?</h2>
        <p class="bajada bajada--chica">Elige un estilo. Puedes cambiarlo antes de producir; no se cobra nada hasta que apruebes el costo.</p>
      </div>
      <div class="estilos" role="radiogroup" aria-label="Estilo del anuncio">
        ${estilos.map(([n, d, dur, costo, tono, sel]) => `<button type="button" role="radio" aria-checked="${sel ? 'true' : 'false'}" class="estilo tarjeta tarjeta--interactiva aparece ${sel ? 'estilo--elegido' : ''}">${esquinas(dir)}<span class="estilo__arte" style="--m1:${tono[0]};--m2:${tono[1]}">${frasco(P.aguaje, 30)}${sel ? `<span class="estilo__check">${icono('check', dir)}</span>` : ''}</span><span class="estilo__nombre">${n}</span><span class="estilo__texto">${d}</span><span class="estilo__pie"><span>${icono('reloj', dir)}${dur}</span><span>desde US$ ${costo}</span></span></button>`).join('')}
      </div>
      <div class="tarjeta agregar aparece">
        <span class="agregar__icono">${icono('subir', dir)}</span>
        <div><p class="agregar__titulo">¿Ya tienes un video que vende?</p><p class="tarjeta__texto">Súbelo y lo rehacemos para tu producto, con la misma estructura o en el estilo que elijas.</p></div>
        <button class="boton boton--secundario" type="button">Subir video</button>
      </div>
    </div>
    <aside class="crear__resumen">
      <div class="tarjeta resumen aparece">
        <p class="seccion__titulo">Tu anuncio</p>
        <dl class="resumen__lista">
          <div><dt>Producto</dt><dd>Aguaje Complex 3 en 1</dd></div>
          <div><dt>Estilo</dt><dd>UGC · testimonio</dd></div>
          <div><dt>Duración</dt><dd>0:45</dd></div>
          <div><dt>Idioma</dt><dd>Español (Colombia)</dd></div>
          <div><dt>Avatar</dt><dd>Mujer 35-45, natural</dd></div>
        </dl>
        <div class="resumen__costo"><p>Costo estimado</p><p class="resumen__valor">US$ 4,80</p><p class="nota">Te mostramos el costo exacto antes de generar. Saldo: US$ 182,47.</p></div>
        <a class="boton boton--principal boton--ancho" href="#nuevo">Seguir: detalles${icono('flecha', dir)}</a>
      </div>
    </aside>
  </div>
</section>`;
}

function pantallaImagenes(dir) {
  const modos = [
    ['copiar', 'Desde un anuncio que funciona', 'Sube un ganador y hacemos variaciones que conservan lo que lo hace vender.', true],
    ['lupa', 'Desde tu investigación', 'Usamos los dolores y deseos de tu cliente ya investigados.'],
    ['trofeo', 'Estructuras ganadoras', 'Formatos probados (antes y después, testimonio, comparación).'],
  ];
  const variaciones = [
    [P.aguaje, 'Curvas que se notan en 30 días', 'Antes y después', 'listo', ['#F2C9A0', '#C2703D']],
    [P.aguaje, 'Lo que mi nutricionista no me dijo', 'Testimonio', 'listo', ['#F6E3C6', '#9C5B2E']],
    [P.aguaje, '', 'Comparación', 'generando'],
    [P.aguaje, '', 'Dolor directo', 'cola'],
    [P.aguaje, '', 'Prueba social', 'cola'],
  ];
  return `<section class="pantalla" data-pantalla="imagenes" aria-labelledby="t-img">
  <header class="cabecera aparece">
    <div>
      <p class="etiqueta-seccion">Crear · Imagen</p>
      <h1 class="titulo-pantalla" id="t-img">Anuncios de imagen</h1>
      <p class="bajada">Elige tu producto y cómo crearlos. Revisas cada imagen antes de descargarla.</p>
    </div>
  </header>
  <div class="crear crear--imagen">
    <div class="crear__principal">
      <div class="tarjeta formulario aparece">
        <p class="campo__nombre">Producto</p>
        <div class="productos" role="radiogroup" aria-label="Producto">
          ${['aguaje', 'vital', 'cayena', 'oxi'].map((id, i) => `<button type="button" role="radio" aria-checked="${i === 0}" class="producto ${i === 0 ? 'producto--elegido' : ''}">${frasco(P[id], 22)}<span>${P[id].nombre}</span></button>`).join('')}
          <button type="button" class="producto producto--nuevo">${icono('mas', dir)}<span>Nuevo</span></button>
        </div>
        <p class="campo__nombre">¿Cómo quieres crearlos?</p>
        <div class="modos" role="radiogroup" aria-label="Modo">
          ${modos.map(([ic, t, d, sel]) => `<button type="button" role="radio" aria-checked="${!!sel}" class="modo tarjeta--interactiva ${sel ? 'modo--elegido' : ''}">${esquinas(dir)}<span class="modo__icono">${icono(ic, dir)}</span><span class="modo__titulo">${t}</span><span class="modo__texto">${d}</span></button>`).join('')}
        </div>
        <div class="subida">${icono('subir', dir)}<div><p class="subida__titulo">anuncio-ganador-aguaje.jpg</p><p class="nota">Subido · 1080 × 1080 · el que más vendió en noviembre</p></div><button class="boton boton--fantasma" type="button">Cambiar</button></div>
        <div class="fila-campos">
          <div><p class="campo__nombre">Cuántos</p><div class="segmentos">${[3, 5, 8, 10].map((n) => `<button type="button" class="${n === 5 ? 'segmento--elegido' : ''}" aria-pressed="${n === 5}">${n}</button>`).join('')}</div></div>
          <div><p class="campo__nombre">Formato</p><div class="segmentos">${['Cuadrado 1:1', '1:1 + vertical 9:16'].map((n, i) => `<button type="button" class="${i === 0 ? 'segmento--elegido' : ''}" aria-pressed="${i === 0}">${n}</button>`).join('')}</div></div>
        </div>
        <label class="campo"><span class="campo__nombre">Oferta <small>va tal cual en la imagen</small></span><input value="Tratamiento completo x3 $139.900"></label>
        <div class="formulario__pie"><p class="nota">Con tu cuenta de ChatGPT: sin costo por imagen.</p><a class="boton boton--principal" href="#imagenes">${icono('chispa', dir)}Crear 5 anuncios</a></div>
      </div>
    </div>
    <aside class="crear__resumen">
      <div class="tarjeta panel aparece">
        <div class="panel__cabeza"><h2 class="seccion__titulo">Vista previa</h2><span class="vivo"><span class="vivo__punto"></span>2 de 5 listas</span></div>
        <div class="variaciones">${variaciones.map(([p, t, a, e, tono], i) => anuncioImagen(p, t, a, e, tono, i)).join('')}</div>
      </div>
    </aside>
  </div>
</section>`;
}

function esquinas(dir) {
  return dir.nombre === 'Señal' ? '<span class="esquina esquina--ai"></span><span class="esquina esquina--ad"></span><span class="esquina esquina--bi"></span><span class="esquina esquina--bd"></span>' : '';
}
function formatear(v) {
  return Number.isInteger(v) ? String(v) : v.toFixed(2).replace('.', ',');
}

// ---------- estilos comunes (todo sale de los tokens) ----------
const CSS_BASE = `
*, *::before, *::after { box-sizing: border-box; }
html, body { margin: 0; }
body { background: var(--fondo); color: var(--texto); font-family: var(--fuente-texto); font-size: 15px; line-height: 1.5; -webkit-font-smoothing: antialiased; }
a { color: inherit; text-decoration: none; }
button { font: inherit; color: inherit; background: none; border: 0; cursor: pointer; padding: 0; text-align: inherit; }
:focus-visible { outline: 2px solid var(--acento); outline-offset: 2px; border-radius: 6px; }
.icono { flex: none; }
.app { display: grid; grid-template-columns: 252px 1fr; min-height: 100vh; }
.lateral { position: sticky; top: 0; height: 100vh; display: flex; flex-direction: column; gap: 16px; padding: 20px 14px; border-right: var(--borde-ancho) solid var(--borde); background: var(--superficie); }
.lateral__logo { display: block; padding: 4px 8px 8px; color: var(--marca-tinta); }
.lateral__logo svg { height: 36px; width: auto; display: block; }
.nav { display: flex; flex-direction: column; gap: 2px; overflow: auto; }
.nav__grupo { margin: 14px 10px 6px; font-size: 11px; font-weight: 600; letter-spacing: 0.1em; text-transform: uppercase; color: var(--texto-2); }
.nav__grupo:empty { display: none; }
.nav__item { display: flex; align-items: center; gap: 12px; min-height: 44px; padding: 0 10px; border-radius: var(--radio-s); color: var(--texto-2); font-weight: 500; transition: background var(--dur-rapida) linear, color var(--dur-rapida) linear; }
.nav__item:hover { background: var(--superficie-2); color: var(--texto); }
.nav__item--activo { background: var(--superficie-2); color: var(--texto); }
.nav__item--activo .icono { color: var(--acento); }
.nav__cuenta { margin-left: auto; font-size: 12px; color: var(--texto-2); background: var(--superficie-2); border-radius: var(--radio-pildora); padding: 1px 8px; }
.lateral__pie { margin-top: auto; display: flex; align-items: center; gap: 10px; padding: 10px; border-top: var(--borde-ancho) solid var(--borde); }
.avatar { width: 34px; height: 34px; border-radius: 50%; display: grid; place-items: center; background: var(--acento-fondo); color: var(--sobre-acento); font-weight: 700; font-family: var(--fuente-titulo); }
.lateral__pie p { margin: 0; font-size: 13px; line-height: 1.3; } .lateral__pie small { color: var(--texto-2); }
.lateral__pie .icono-boton { margin-left: auto; }
.principal { position: relative; min-width: 0; }
.marca-fondo { position: absolute; inset: 0 0 auto 0; height: 420px; pointer-events: none; }
.barra-arriba { position: sticky; top: 0; z-index: 5; display: flex; align-items: center; gap: 12px; height: 60px; padding: 0 36px; background: color-mix(in srgb, var(--fondo) 82%, transparent); backdrop-filter: blur(10px); border-bottom: var(--borde-ancho) solid var(--borde); }
.barra-arriba__ruta { font-size: 14px; color: var(--texto-2); } .barra-arriba__ruta b { color: var(--texto); font-weight: 600; }
.barra-arriba__der { margin-left: auto; display: flex; align-items: center; gap: 10px; }
.icono-boton { width: 44px; height: 44px; display: grid; place-items: center; border-radius: var(--radio-s); border: var(--borde-ancho) solid var(--borde); color: var(--texto-2); transition: color var(--dur-rapida) linear, border-color var(--dur-rapida) linear; }
.icono-boton:hover { color: var(--texto); border-color: var(--borde-fuerte); }
.contenido { position: relative; max-width: 1200px; margin: 0 auto; padding: 36px 36px 64px; }
.vivo { display: inline-flex; align-items: center; gap: 8px; font-size: 13px; font-weight: 500; color: var(--acento); }
.vivo__punto { position: relative; width: 8px; height: 8px; border-radius: 50%; background: var(--acento); }
.vivo--chip { padding: 0 12px; height: 32px; border-radius: var(--radio-pildora); border: var(--borde-ancho) solid var(--borde); color: var(--texto); }
.cabecera { display: flex; align-items: flex-end; justify-content: space-between; gap: 24px; margin-bottom: 28px; }
.cabecera--simple { align-items: center; }
.cabecera__acciones { display: flex; gap: 10px; flex-wrap: wrap; }
.etiqueta-seccion { margin: 0 0 8px; font-size: 12px; font-weight: 600; letter-spacing: 0.08em; text-transform: uppercase; color: var(--texto-2); }
.titulo-pantalla { margin: 0; font-family: var(--fuente-titulo); font-weight: var(--peso-titulo); letter-spacing: var(--tracking-titulo); text-transform: var(--caso-titulo); font-size: 44px; line-height: 1.05; }
.bajada { margin: 10px 0 0; color: var(--texto-2); font-size: 16px; max-width: 60ch; }
.bajada--chica { font-size: 14px; margin-top: 4px; }
.seccion__titulo { margin: 0; font-family: var(--fuente-titulo); font-weight: var(--peso-titulo); letter-spacing: var(--tracking-titulo); font-size: 19px; }
.boton { display: inline-flex; align-items: center; justify-content: center; gap: 8px; min-height: 44px; padding: 0 18px; border-radius: var(--radio-boton); font-weight: 600; font-size: 15px; white-space: nowrap; transition: transform var(--dur-rapida) var(--curva-salida), background var(--dur-rapida) linear, border-color var(--dur-rapida) linear; }
.boton:active { transform: scale(0.97); }
.boton--principal { background: var(--acento-fondo); color: var(--sobre-acento); }
.boton--secundario { border: var(--borde-ancho) solid var(--borde-fuerte); background: var(--superficie); }
.boton--secundario:hover { border-color: var(--texto-2); }
.boton--fantasma { color: var(--texto-2); padding: 0 12px; min-height: 44px; } .boton--fantasma:hover { color: var(--texto); background: var(--superficie-2); }
.boton--ancho { width: 100%; }
.enlace { display: inline-flex; align-items: center; min-height: 44px; padding: 0 4px; color: var(--acento); font-size: 14px; font-weight: 600; }
.nota { margin: 6px 0 0; font-size: 13px; color: var(--texto-2); }
.tarjeta { background: var(--superficie); border: var(--borde-ancho) solid var(--borde); border-radius: var(--radio-m); box-shadow: var(--sombra); }
.tarjeta__titulo { font-family: var(--fuente-titulo); font-weight: var(--peso-titulo); font-size: 19px; letter-spacing: var(--tracking-titulo); }
.tarjeta__texto { color: var(--texto-2); font-size: 14px; }
.caminos { display: grid; grid-template-columns: repeat(3, 1fr); gap: 16px; margin-bottom: 16px; }
.tarjeta--camino { display: flex; flex-direction: column; gap: 6px; padding: 20px; min-height: 172px; transition: transform var(--dur-media) var(--curva-salida), border-color var(--dur-rapida) linear; }
.camino__icono { width: 40px; height: 40px; display: grid; place-items: center; border-radius: var(--radio-s); background: var(--acento-suave); color: var(--acento); margin-bottom: 8px; }
.camino__pie { margin-top: auto; display: flex; align-items: center; gap: 6px; font-size: 13px; color: var(--texto-2); padding-top: 10px; }
.camino__pie .icono { width: 16px; height: 16px; }
.camino__ir { margin-left: auto; color: var(--texto); transition: transform var(--dur-media) var(--curva-salida); }
.tarjeta--camino:hover .camino__ir { transform: translateX(4px); }
.cifras { display: grid; grid-template-columns: repeat(4, 1fr); gap: 16px; margin-bottom: 16px; }
.cifra { padding: 18px 20px; }
.cifra__nombre { margin: 0; font-size: 13px; color: var(--texto-2); font-weight: 500; }
.cifra__valor { margin: 6px 0 2px; font-size: 32px; line-height: 1.1; font-variant-numeric: tabular-nums; }
.cifra__nota { margin: 0; font-size: 13px; color: var(--texto-2); }
.dos-columnas { display: grid; grid-template-columns: 1.1fr 1fr; gap: 16px; }
.panel { padding: 20px; }
.panel__cabeza { display: flex; align-items: center; justify-content: space-between; gap: 12px; min-height: 44px; margin-bottom: 10px; }
.lista-prod { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; }
.prod { display: grid; grid-template-columns: 44px 1fr auto; gap: 14px; align-items: center; padding: 14px 0; border-top: var(--borde-ancho) solid var(--borde); }
.prod:first-child { border-top: 0; padding-top: 4px; }
.prod__frasco { width: 44px; height: 56px; display: grid; place-items: center; border-radius: var(--radio-s); background: var(--superficie-2); }
.prod__nombre { margin: 0; font-weight: 600; display: flex; gap: 8px; align-items: baseline; flex-wrap: wrap; } .prod__nombre span { font-weight: 400; color: var(--texto-2); font-size: 13px; }
.prod__paso { margin: 2px 0 8px; font-size: 13px; color: var(--texto-2); }
.prod__falta { margin: 0; display: flex; align-items: center; gap: 6px; font-size: 13px; color: var(--texto-2); } .prod__falta .icono { width: 16px; height: 16px; }
.barra { position: relative; height: 6px; border-radius: var(--radio-pildora); background: var(--superficie-2); overflow: hidden; }
.barra > span { position: absolute; inset: 0; border-radius: inherit; background: var(--acento-fondo); transform-origin: left; transform: scaleX(calc(var(--pct) / 100)); overflow: hidden; }
.barra > span::after { content: ''; position: absolute; inset: 0; background: linear-gradient(90deg, transparent, rgba(255,255,255,0.55), transparent); transform: translateX(-100%); animation: avanza 1.8s var(--curva-salida) infinite; }
@keyframes avanza { to { transform: translateX(100%); } }
.vivo__punto { animation: late 1.6s ease-in-out infinite; }
@keyframes late { 50% { transform: scale(0.7); opacity: 0.6; } }
.rejilla-mini { display: grid; grid-template-columns: repeat(4, 1fr); gap: 12px; }
.mini-ficha { position: relative; display: flex; flex-direction: column; gap: 8px; }
.mini-ficha__nombre { font-size: 13px; font-weight: 600; line-height: 1.3; }
.mini { position: relative; aspect-ratio: 9 / 16; border-radius: var(--radio-s); overflow: hidden; background: linear-gradient(160deg, var(--m1), var(--m2)); display: grid; place-items: center; }
.mini__arte { transform: translateY(6px); filter: drop-shadow(0 8px 12px rgba(0,0,0,0.35)); }
.mini__estilo, .mini__dur { position: absolute; font-size: 11px; font-weight: 600; color: #fff; background: rgba(0,0,0,0.45); padding: 2px 7px; border-radius: 6px; }
.mini__estilo { top: 8px; left: 8px; } .mini__dur { bottom: 8px; right: 8px; font-variant-numeric: tabular-nums; }
.mini__play { position: absolute; bottom: 8px; left: 8px; width: 26px; height: 26px; border-radius: var(--radio-pildora); display: grid; place-items: center; background: rgba(255,255,255,0.9); color: #111; }
.pasos { display: flex; gap: 6px; list-style: none; margin: 0; padding: 4px; border-radius: var(--radio-pildora); border: var(--borde-ancho) solid var(--borde); background: var(--superficie); }
.paso { display: flex; align-items: center; gap: 8px; padding: 6px 14px 6px 6px; border-radius: var(--radio-pildora); font-size: 14px; color: var(--texto-2); }
.paso__n { width: 26px; height: 26px; border-radius: var(--radio-pildora); display: grid; place-items: center; font-size: 13px; font-weight: 700; background: var(--superficie-2); }
.paso__n .icono { width: 15px; height: 15px; }
.paso--hecho { color: var(--texto); } .paso--hecho .paso__n { background: var(--acento-suave); color: var(--acento); }
.paso--actual { background: var(--superficie-2); color: var(--texto); font-weight: 600; } .paso--actual .paso__n { background: var(--acento-fondo); color: var(--sobre-acento); }
.crear { display: grid; grid-template-columns: minmax(0, 1fr) 340px; gap: 20px; align-items: start; }
.crear--imagen { grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); }
.crear__principal { display: flex; flex-direction: column; gap: 16px; min-width: 0; }
.crear__resumen { position: sticky; top: 84px; }
.elegido { display: flex; align-items: center; gap: 16px; padding: 14px 16px; }
.elegido__frasco { width: 48px; height: 60px; display: grid; place-items: center; border-radius: var(--radio-s); background: var(--superficie-2); }
.elegido__etq { margin: 0; font-size: 12px; color: var(--texto-2); } .elegido__nombre { margin: 0; font-weight: 700; font-size: 16px; } .elegido__meta { margin: 0; font-size: 13px; color: var(--texto-2); }
.elegido .boton { margin-left: auto; }
.bloque { padding-top: 6px; }
.estilos { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 12px; }
.estilo { display: flex; flex-direction: column; gap: 6px; padding: 10px 10px 14px; text-align: left; transition: transform var(--dur-media) var(--curva-salida), border-color var(--dur-rapida) linear; }
.estilo:hover { border-color: var(--borde-fuerte); }
.estilo--elegido { border-color: var(--acento); box-shadow: 0 0 0 1px var(--acento), var(--sombra); }
.estilo__arte { position: relative; height: 92px; border-radius: var(--radio-s); background: linear-gradient(160deg, var(--m1), var(--m2)); display: grid; place-items: center; margin-bottom: 4px; }
.estilo__check { position: absolute; top: 8px; right: 8px; width: 24px; height: 24px; border-radius: var(--radio-pildora); display: grid; place-items: center; background: var(--acento-fondo); color: var(--sobre-acento); }
.estilo__check .icono { width: 15px; height: 15px; }
.estilo__nombre { font-weight: 700; font-size: 15px; padding: 0 2px; }
.estilo__texto { font-size: 13px; color: var(--texto-2); padding: 0 2px; line-height: 1.4; }
.estilo__pie { margin-top: auto; padding: 6px 2px 0; display: flex; flex-wrap: wrap; justify-content: space-between; gap: 2px 6px; font-size: 12px; color: var(--texto-2); }
.estilo__pie span { white-space: nowrap; display: inline-flex; align-items: center; gap: 4px; } .estilo__pie .icono { width: 14px; height: 14px; }
.agregar { display: flex; align-items: center; gap: 16px; padding: 16px; border-style: dashed; box-shadow: none; }
.agregar__icono, .modo__icono { width: 40px; height: 40px; flex: none; display: grid; place-items: center; border-radius: var(--radio-s); background: var(--acento-suave); color: var(--acento); }
.agregar__titulo { margin: 0; font-weight: 700; } .agregar .tarjeta__texto { margin: 2px 0 0; } .agregar .boton { margin-left: auto; }
.resumen { padding: 20px; }
.resumen__lista { margin: 14px 0; display: flex; flex-direction: column; }
.resumen__lista div { display: flex; justify-content: space-between; gap: 12px; padding: 9px 0; border-top: var(--borde-ancho) solid var(--borde); font-size: 14px; }
.resumen__lista dt { color: var(--texto-2); } .resumen__lista dd { margin: 0; font-weight: 600; text-align: right; }
.resumen__costo { padding: 14px; border-radius: var(--radio-s); background: var(--superficie-2); margin-bottom: 14px; }
.resumen__costo p { margin: 0; font-size: 13px; color: var(--texto-2); }
.resumen__costo .resumen__valor { font-family: var(--fuente-titulo); font-size: 28px; font-weight: var(--peso-titulo); color: var(--texto); margin: 2px 0; }
.formulario { padding: 22px; display: flex; flex-direction: column; }
.campo__nombre { margin: 18px 0 8px; font-size: 14px; font-weight: 600; } .campo__nombre small { font-weight: 400; color: var(--texto-2); margin-left: 6px; }
.formulario > .campo__nombre:first-child { margin-top: 0; }
.productos { display: flex; gap: 8px; flex-wrap: wrap; }
.producto { display: inline-flex; align-items: center; gap: 8px; height: 44px; padding: 0 12px 0 6px; border-radius: var(--radio-s); border: var(--borde-ancho) solid var(--borde); font-size: 14px; background: var(--superficie); }
.producto svg { height: 34px; width: auto; }
.producto--elegido { border-color: var(--acento); background: var(--acento-suave); font-weight: 600; }
.producto--nuevo { color: var(--texto-2); padding-left: 12px; border-style: dashed; }
.modos { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; }
.modo { position: relative; display: flex; flex-direction: column; gap: 4px; padding: 14px; border-radius: var(--radio-m); border: var(--borde-ancho) solid var(--borde); background: var(--superficie); transition: border-color var(--dur-rapida) linear, transform var(--dur-media) var(--curva-salida); }
.modo:hover { border-color: var(--borde-fuerte); }
.modo--elegido { border-color: var(--acento); box-shadow: 0 0 0 1px var(--acento); }
.modo__icono { margin-bottom: 6px; } .modo__titulo { font-weight: 700; font-size: 14px; line-height: 1.3; } .modo__texto { font-size: 12.5px; color: var(--texto-2); line-height: 1.4; }
.subida { display: flex; align-items: center; gap: 12px; margin-top: 12px; padding: 10px 12px; border-radius: var(--radio-s); background: var(--superficie-2); }
.subida .icono { color: var(--acento); } .subida__titulo { margin: 0; font-weight: 600; font-size: 14px; } .subida .nota { margin: 0; } .subida .boton { margin-left: auto; }
.fila-campos { display: flex; gap: 24px; flex-wrap: wrap; }
.segmentos { display: inline-flex; padding: 3px; gap: 2px; border-radius: var(--radio-s); background: var(--superficie-2); }
.segmentos button { min-height: 44px; min-width: 44px; padding: 0 14px; border-radius: calc(var(--radio-s) - 2px); font-size: 14px; color: var(--texto-2); font-weight: 500; }
.segmentos .segmento--elegido { background: var(--superficie); color: var(--texto); font-weight: 600; box-shadow: 0 1px 3px rgba(0,0,0,0.18); }
.campo { display: block; margin-top: 4px; } .campo .campo__nombre { display: block; }
.campo input { width: 100%; height: 44px; padding: 0 14px; border-radius: var(--radio-s); border: var(--borde-ancho) solid var(--borde); background: var(--fondo); color: var(--texto); font: inherit; }
.formulario__pie { display: flex; align-items: center; justify-content: space-between; gap: 12px; margin-top: 22px; padding-top: 16px; border-top: var(--borde-ancho) solid var(--borde); }
.formulario__pie .nota { margin: 0; }
.variaciones { display: grid; grid-template-columns: repeat(2, 1fr); gap: 12px; }
.variacion { margin: 0; display: flex; flex-direction: column; gap: 8px; }
.variacion:first-child { grid-column: span 2; }
.variacion:first-child .aviso-img { aspect-ratio: 16 / 10; }
.variacion figcaption { display: flex; justify-content: space-between; align-items: center; font-size: 13px; color: var(--texto-2); }
.aviso-img { position: relative; aspect-ratio: 1; border-radius: var(--radio-s); overflow: hidden; background: linear-gradient(150deg, var(--m1), var(--m2)); display: flex; flex-direction: column; align-items: center; padding: 14px; color: #1a1209; }
.aviso-img__titular { margin: 0; font-family: Georgia, 'Times New Roman', serif; font-weight: 700; font-size: 17px; line-height: 1.15; text-align: center; max-width: 18ch; }
.aviso-img__arte { margin: auto 0; filter: drop-shadow(0 10px 14px rgba(0,0,0,0.3)); }
.aviso-img__oferta { display: flex; gap: 8px; align-items: center; background: #1a1209; color: #fff; border-radius: 6px; padding: 5px 10px; font-size: 12px; } .aviso-img__oferta span { color: #FFD66B; font-weight: 700; }
.aviso-img__pie { margin: 6px 0 0; font-size: 10.5px; opacity: 0.85; }
.aviso-img--cargando, .aviso-img--cola { aspect-ratio: 16 / 10; background: var(--superficie-2); color: var(--texto-2); justify-content: center; font-size: 13px; }
.brillo { position: absolute; inset: 0; background: linear-gradient(100deg, transparent 20%, var(--acento-suave) 50%, transparent 80%); transform: translateX(-100%); animation: avanza 1.4s linear infinite; }
.insignia { font-size: 12px; font-weight: 600; padding: 2px 8px; border-radius: var(--radio-pildora); background: var(--superficie-2); color: var(--texto-2); }
.insignia--ok { background: var(--acento-suave); color: var(--acento); }
.insignia--vivo { color: var(--acento-2); }
.pantalla { display: none; }
/* La entrada usa «translate» (no «transform») para no pisar los efectos al pasar el mouse */
.pantalla--activa { display: block; animation: entra var(--dur-media) var(--curva-salida); }
@keyframes entra { from { opacity: 0; translate: 0 12px; } }
.aparece { opacity: 0; translate: 0 8px; }
.pantalla--activa .aparece { animation: sube var(--dur-media) var(--curva-salida) forwards; animation-delay: calc(var(--i, 0) * 40ms); }
@keyframes sube { to { opacity: 1; translate: 0 0; } }
.guia { position: fixed; right: 20px; bottom: 20px; z-index: 10; width: 320px; padding: 14px 16px; border-radius: var(--radio-m); background: var(--superficie); border: var(--borde-ancho) solid var(--borde-fuerte); box-shadow: var(--sombra); font-size: 13px; }
.guia__cabeza { display: flex; justify-content: space-between; align-items: center; margin-bottom: 6px; }
.guia__cabeza b { font-family: var(--fuente-titulo); font-size: 14px; }
.guia ol { margin: 0; padding-left: 18px; color: var(--texto-2); } .guia li { margin: 4px 0; } .guia li b { color: var(--texto); font-weight: 600; }
.guia .boton { padding: 0 12px; font-size: 13px; }
body.captura .guia { display: none; }
@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after { animation-duration: 1ms !important; animation-delay: 0ms !important; animation-iteration-count: 1 !important; transition-duration: 1ms !important; }
  .aparece { opacity: 1; translate: 0 0; animation: none !important; }
  .barra > span::after, .brillo { display: none; }
}
`;

function fuenteBase64(paquete, archivo) {
  const ruta = path.join(FUENTES, 'node_modules', paquete, 'files', archivo);
  return fs.readFileSync(ruta).toString('base64');
}
function fontFace(f, estilo = 'normal', archivo = f.archivo) {
  return `@font-face { font-family: '${f.familia}'; font-style: ${estilo}; font-display: swap; font-weight: ${f.pesos}; src: url(data:font/woff2;base64,${fuenteBase64(f.paquete, archivo)}) format('woff2'); }`;
}
const vars = (o) => Object.entries(o).map(([k, v]) => `${k}: ${v};`).join(' ');

function armar(letra, dir) {
  const logo = fs.readFileSync(path.join(PROPUESTAS, letra, 'logo.svg'), 'utf8').replace(/<title>.*?<\/title>\n?/, '').replace(/ width="\d+" height="\d+"/, '');
  const caras = [fontFace(dir.fuentes.titulo), fontFace(dir.fuentes.texto)];
  if (dir.fuentes.titulo.italica) caras.push(fontFace(dir.fuentes.titulo, 'italic', dir.fuentes.titulo.italica));
  const css = `${caras.join('\n')}
:root { --radio-pildora: 999px; --fuente-titulo: '${dir.fuentes.titulo.familia}', Georgia, serif; --fuente-texto: '${dir.fuentes.texto.familia}', system-ui, sans-serif; ${vars(dir.tokens.comun)} }
[data-tema='oscuro'] { color-scheme: dark; ${vars(dir.tokens.oscuro)} }
[data-tema='claro'] { color-scheme: light; ${vars(dir.tokens.claro)} }
${CSS_BASE}
${dir.css}`;
  const js = `
(() => {
  const html = document.documentElement;
  const q = new URLSearchParams(location.search);
  if (q.get('tema')) html.dataset.tema = q.get('tema');
  if (q.get('captura')) document.body.classList.add('captura');
  const NOMBRES = { inicio: 'Inicio', nuevo: 'Nuevo anuncio', imagenes: 'Anuncios de imagen' };
  function mostrar() {
    const id = (location.hash || '#inicio').slice(1);
    const destino = NOMBRES[id] ? id : 'inicio';
    document.querySelectorAll('.pantalla').forEach((p) => {
      const activa = p.dataset.pantalla === destino;
      p.classList.toggle('pantalla--activa', false);
      if (activa) { void p.offsetWidth; p.classList.add('pantalla--activa'); p.querySelectorAll('.aparece').forEach((el, i) => el.style.setProperty('--i', i)); }
    });
    document.querySelectorAll('.nav__item').forEach((a) => {
      const si = a.dataset.destino === destino;
      a.classList.toggle('nav__item--activo', si);
      if (si) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
    });
    document.querySelector('.barra-arriba__ruta').innerHTML = '<b>' + NOMBRES[destino] + '</b>';
    window.scrollTo(0, 0);
  }
  addEventListener('hashchange', mostrar);
  document.querySelectorAll('a[href="#x"]').forEach((a) => a.addEventListener('click', (e) => e.preventDefault()));
  const tema = document.getElementById('cambiar-tema');
  const pintarTema = () => { const claro = html.dataset.tema === 'claro'; tema.innerHTML = claro ? tema.dataset.luna : tema.dataset.sol; tema.setAttribute('aria-label', claro ? 'Cambiar a oscuro' : 'Cambiar a claro'); };
  tema.addEventListener('click', () => { html.dataset.tema = html.dataset.tema === 'claro' ? 'oscuro' : 'claro'; pintarTema(); });
  document.getElementById('repetir').addEventListener('click', mostrar);
  pintarTema();
  mostrar();
})();`;
  return `<!DOCTYPE html>
<html lang="es" data-tema="oscuro">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Kads Studio · Dirección ${letra} «${dir.nombre}» · maqueta</title>
<style>${css}</style>
</head>
<body>
<div class="app">
  <aside class="lateral">
    <a class="lateral__logo" href="#inicio" aria-label="Kads Studio, inicio">${logo}</a>
    <a class="boton boton--principal" href="#nuevo">${icono('mas', dir)}Crear anuncio</a>
    ${navegacion(dir)}
    <div class="lateral__pie"><span class="avatar">K</span><p>Kaleth<br><small>Administrador</small></p><a class="icono-boton" href="#x" aria-label="Ajustes">${icono('ajustes', dir)}</a></div>
  </aside>
  <main class="principal">
    <div class="marca-fondo" aria-hidden="true"></div>
    <div class="barra-arriba">
      <p class="barra-arriba__ruta"><b>Inicio</b></p>
      <div class="barra-arriba__der">
        <span class="vivo vivo--chip"><span class="vivo__punto"></span>3 en producción</span>
        <button class="icono-boton" id="cambiar-tema" type="button" data-sol='${icono('sol', dir)}' data-luna='${icono('luna', dir)}'></button>
      </div>
    </div>
    <div class="contenido">
      ${pantallaInicio(dir)}
      ${pantallaNuevo(dir)}
      ${pantallaImagenes(dir)}
    </div>
  </main>
</div>
<aside class="guia" aria-label="Animaciones de esta dirección">
  <div class="guia__cabeza"><b>Dirección ${letra} · ${dir.nombre}</b><button class="boton boton--secundario" id="repetir" type="button">Repetir entrada</button></div>
  <ol>${dir.animaciones.map((a) => `<li><b>${a.nombre}:</b> ${a.que}</li>`).join('')}</ol>
</aside>
<script>${js}</script>
</body>
</html>
`;
}

// tokens.css listo para copiar a app/src/estilos/ en la fase 2 (sin las fuentes incrustadas)
function tokensCss(letra, dir) {
  const linea = (o) => Object.entries(o).map(([k, v]) => `  ${k}: ${v};`).join('\n');
  return `/* Kads Studio · Dirección ${letra} «${dir.nombre}» · tokens (fase 1, propuesta)
   Tipografías: ${dir.fuentes.titulo.familia} (${dir.fuentes.titulo.paquete}) y ${dir.fuentes.texto.familia} (${dir.fuentes.texto.paquete}), SIL OFL 1.1. */
:root {
  --fuente-titulo: '${dir.fuentes.titulo.familia}', Georgia, serif;
  --fuente-texto: '${dir.fuentes.texto.familia}', system-ui, sans-serif;
${linea(dir.tokens.comun)}
}
[data-tema='oscuro'] {
  color-scheme: dark;
${linea(dir.tokens.oscuro)}
}
[data-tema='claro'] {
  color-scheme: light;
${linea(dir.tokens.claro)}
}
`;
}
const NOMBRE_TOKEN = {
  '--fondo': 'Fondo', '--superficie': 'Tarjetas', '--superficie-2': 'Tarjeta hundida', '--borde': 'Bordes', '--texto': 'Texto', '--texto-2': 'Texto secundario',
  '--acento': 'Acento (texto, iconos, foco)', '--acento-fondo': 'Botón principal', '--sobre-acento': 'Texto sobre el botón', '--acento-2': 'Segundo color',
  '--ok': 'Bien', '--aviso': 'Aviso', '--error': 'Error',
};
function ficha(letra, dir) {
  const filas = Object.keys(NOMBRE_TOKEN).map((k) => `| ${NOMBRE_TOKEN[k]} | \`${k}\` | \`${dir.tokens.oscuro[k]}\` | \`${dir.tokens.claro[k]}\` |`).join('\n');
  const f = (x, rol) => `| ${rol} | **${x.familia}** | \`${x.paquete}\` | SIL Open Font License 1.1 (uso comercial libre; verificada en el \`LICENSE\` del paquete) |`;
  const c = dir.tokens.comun;
  return `# Dirección ${letra} · «${dir.nombre}»

${dir.concepto}

![Inicio](capturas/inicio.png)

## Archivos

- \`logo.svg\` (isotipo + logotipo, el texto va en trazos; toma el color del texto donde se use) e \`isotipo.svg\`.
- \`tokens.css\`: los colores y medidas para oscuro y claro.
- \`maqueta.html\`: Inicio, Nuevo anuncio y Anuncios de imagen. Ábrelo con doble clic; el botón de arriba a la derecha cambia de tema y el menú cambia de pantalla.
- \`capturas/\`: las tres pantallas en oscuro y en claro, a 1440 px.

## Paleta

| Uso | Token | Oscuro | Claro |
|---|---|---|---|
${filas}

Todas las combinaciones de texto sobre fondo y de texto sobre el botón principal pasan AA (4,5:1 o más).

## Tipografía

| Rol | Familia | Paquete | Licencia |
|---|---|---|---|
${f(dir.fuentes.titulo, 'Títulos')}
${f(dir.fuentes.texto, 'Texto')}

Títulos en peso ${c['--peso-titulo']}, espaciado ${c['--tracking-titulo']}, en minúsculas normales (sin mayúsculas sostenidas).

## Forma

Radios ${c['--radio-s']} / ${c['--radio-m']} / ${c['--radio-l']}; botones con radio ${c['--radio-boton']}. Duraciones ${c['--dur-rapida']} / ${c['--dur-media']} / ${c['--dur-lenta']} con la curva \`${c['--curva-salida']}\`.

## Iconos

${dir.iconos.descripcion}

## Las 3 animaciones

${dir.animaciones.map((a, i) => `${i + 1}. **${a.nombre}.** ${a.que}`).join('\n')}

Todas usan solo \`transform\`/\`translate\` y \`opacity\`, duran entre 150 y 400 ms y se apagan con «reducir movimiento» del sistema. Excepción a propósito: los indicadores de trabajo en curso (el brillo de las barras de progreso y el punto «en vivo») se repiten en bucle mientras algo se está produciendo. Los cambios de color al pasar el mouse son fundidos de 150 ms, no movimiento.

## Capturas

| | Oscuro | Claro |
|---|---|---|
| Inicio | ![](capturas/inicio.png) | ![](capturas/inicio-claro.png) |
| Nuevo anuncio | ![](capturas/nuevo-anuncio.png) | ![](capturas/nuevo-anuncio-claro.png) |
| Anuncios de imagen | ![](capturas/anuncios-imagen.png) | ![](capturas/anuncios-imagen-claro.png) |
`;
}

for (const [letra, dir] of Object.entries(DIRECCIONES)) {
  fs.writeFileSync(path.join(PROPUESTAS, letra, 'tokens.css'), tokensCss(letra, dir));
  fs.writeFileSync(path.join(PROPUESTAS, letra, 'README.md'), ficha(letra, dir));
  const html = armar(letra, dir);
  const destino = path.join(PROPUESTAS, letra, 'maqueta.html');
  fs.writeFileSync(destino, html);
  console.log(`OK ${letra} «${dir.nombre}»: maqueta.html (${Math.round(html.length / 1024)} KB)`);
}
