// Arma la muestra de la Oficina en torre CON ARTE (fuera de la app): una página + el arte liviano al lado.
//   node diseno/herramientas/armar-torre-arte.mjs [--api http://127.0.0.1:4471] [--rehacer-arte]
//   → diseno/capturas/oficina-torre/arte/sitio/index.html  y  sitio/arte/ (WebP, bucle WebM/MP4 sin audio, máscara)
// El arte sale de diseno/capturas/oficina-torre/arte/muestra/ (lo generado con arte-torre.mjs; aquí no se genera ni se
// cobra nada): se pasa a WebP, el bucle se comprime y se le quita el audio, y se saca la máscara del fondo del piso
// para el tema oscuro. La página carga el arte del piso solo cuando entras o pasas el mouse por encima.
// Datos: instantánea de GET /api/oficina y del chat (app en modo prueba en --api); si la app no responde, reusa la
// instantánea guardada en la propuesta 3D (propuestas-3d/vidrio/torre.html).
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
const AQUI = path.dirname(fileURLToPath(import.meta.url));
const RAIZ = path.join(AQUI, '../..');
const require = createRequire(path.join(RAIZ, 'app/package.json'));
const esbuild = require('esbuild');
const ARTE = path.join(RAIZ, 'diseno/capturas/oficina-torre/arte');
const MUESTRA = path.join(ARTE, 'muestra');
const SITIO = path.join(ARTE, 'sitio');
const arg = process.argv.slice(2);
const API = arg.includes('--api') ? arg[arg.indexOf('--api') + 1] : 'http://127.0.0.1:4471';
const REHACER = arg.includes('--rehacer-arte');

// 1. el arte liviano
fs.mkdirSync(path.join(SITIO, 'arte'), { recursive: true });
const falta = (f) => REHACER || !fs.existsSync(path.join(SITIO, 'arte', f));
const ff = (...a) => execFileSync('ffmpeg', ['-y', '-loglevel', 'error', ...a]);
// el original de cada pieza puede estar en .png (lo generado) o .jpg (lo que va al repo, más liviano)
const fuenteDe = (n) => [`${n}.png`, `${n}.jpg`].map((f) => path.join(MUESTRA, f)).find((f) => fs.existsSync(f));
const enMuestra = fs.readdirSync(MUESTRA);
const nombres = (re) => [...new Set(enMuestra.filter((f) => re.test(f)).map((f) => f.replace(/\.(png|jpg)$/, '')))];
const pisos = nombres(/^piso-[a-z0-9-]+\.(png|jpg)$/).filter((n) => !['piso-video', 'piso-video-v2', 'piso-imagen', 'piso-analisis', 'piso-whatsapp'].includes(n)); // los que se reemplazaron por versiones rehechas
const hojas = nombres(/^personaje-[a-z0-9-]+\.(png|jpg)$/);
for (const [n, ancho] of [['torre-noche', 2400], ['torre-dia', 2400], ...pisos.map((n) => [n, 1920]), ...hojas.map((n) => [n, 1400])]) {
  if (falta(`${n}.webp`)) ff('-i', fuenteDe(n), '-vf', `scale=${ancho}:-2:flags=lanczos`, '-c:v', 'libwebp', '-quality', '82', '-compression_level', '6', path.join(SITIO, 'arte', `${n}.webp`));
}
for (const n of pisos) {
  const bucle = path.join(MUESTRA, `${n}-bucle.mp4`);
  if (fs.existsSync(bucle)) {
    if (falta(`${n}-bucle.webm`)) ff('-i', bucle, '-an', '-c:v', 'libvpx-vp9', '-b:v', '0', '-crf', '38', '-row-mt', '1', path.join(SITIO, 'arte', `${n}-bucle.webm`));
    if (falta(`${n}-bucle.mp4`)) ff('-i', bucle, '-an', '-c:v', 'libx264', '-crf', '28', '-preset', 'slow', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', path.join(SITIO, 'arte', `${n}-bucle.mp4`));
  }
  if (falta(`${n}-mascara.png`)) execFileSync('python3', [path.join(AQUI, 'torre-arte/mascara.py'), fuenteDe(n), path.join(SITIO, 'arte', `${n}-mascara.png`)], { stdio: 'inherit' });
}
// lo del piso de Video de la muestra que ya no se usa
for (const v of ['piso-video', 'piso-video-v2', 'piso-imagen', 'piso-analisis', 'piso-whatsapp']) for (const f of [`${v}.webp`, `${v}-bucle.webm`, `${v}-bucle.mp4`, `${v}-mascara.png`]) fs.rmSync(path.join(SITIO, 'arte', f), { force: true });

// 2. los datos (instantánea)
let oficina, chat, imagenes = {};
try {
  const json = async (u) => { const r = await fetch(u); if (!r.ok) throw new Error(String(r.status)); return r.json(); };
  oficina = await json(`${API}/api/oficina`);
  chat = (await json(`${API}/api/oficina/chat`)).mensajes || [];
  const video = oficina.produccion?.departamentos?.find((d) => d.id === 'video');
  for (const t of (video?.trabajos || []).filter((x) => x.estado === 'listo').slice(0, 6)) {
    const slug = (t.href || '').match(/#\/anuncio\/([^/]+)/)?.[1];
    if (!slug) continue;
    const url = `/archivos/anuncio/${encodeURIComponent(slug)}/portada.jpg`;
    const r = await fetch(`${API}${url}`);
    if (r.ok) imagenes[url] = `data:image/jpeg;base64,${Buffer.from(await r.arrayBuffer()).toString('base64')}`;
  }
  console.log('datos: app en', API);
} catch {
  const h = fs.readFileSync(path.join(RAIZ, 'diseno/capturas/oficina-torre/propuestas-3d/vidrio/torre.html'), 'utf8');
  const tomar = (k, sig) => JSON.parse(h.slice(h.indexOf(`window.${k}=`) + k.length + 8, h.indexOf(`;window.${sig}=`)));
  oficina = tomar('__INSTANTANEA', '__CHAT'); chat = tomar('__CHAT', '__IMAGENES');
  imagenes = JSON.parse(h.slice(h.indexOf('window.__IMAGENES=') + 18, h.indexOf(';</script>', h.indexOf('window.__IMAGENES='))));
  console.log('datos: la app no respondió en', API, '→ instantánea de la propuesta 3D');
}

// 3. la página
// la máscara va dentro de la página: el navegador no aplica una máscara de otro archivo si la página se abre sola (file://)
const mascaras = Object.fromEntries(fs.readdirSync(path.join(SITIO, 'arte')).filter((f) => f.endsWith('-mascara.png')).map((f) => [`arte/${f}`, `data:image/png;base64,${fs.readFileSync(path.join(SITIO, 'arte', f)).toString('base64')}`]));
const FS = path.join(RAIZ, 'app/node_modules/@fontsource-variable');
const b64 = (f) => fs.readFileSync(f).toString('base64');
const fuente = (fam, f) => `@font-face{font-family:'${fam}';src:url(data:font/woff2;base64,${b64(f)}) format('woff2');font-weight:100 900;font-display:block}`;
const FUENTES = fuente('Bricolage Grotesque', path.join(FS, 'bricolage-grotesque/files/bricolage-grotesque-latin-wght-normal.woff2'))
  + fuente('Geist', path.join(FS, 'geist/files/geist-latin-wght-normal.woff2'))
  + fuente('Geist Mono', path.join(FS, 'geist-mono/files/geist-mono-latin-wght-normal.woff2'));
const { outputFiles } = await esbuild.build({
  entryPoints: [path.join(AQUI, 'torre-arte/main.js')], bundle: true, minify: true, write: false, format: 'iife', target: 'es2020', legalComments: 'none',
});
const js = outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
const css = fs.readFileSync(path.join(AQUI, 'torre3d/pagina.css'), 'utf8') + fs.readFileSync(path.join(AQUI, 'torre-arte/arte.css'), 'utf8');
const datos = `window.__INSTANTANEA=${JSON.stringify(oficina)};window.__CHAT=${JSON.stringify(chat.slice(-8))};window.__IMAGENES=${JSON.stringify(imagenes)};window.__MASCARAS=${JSON.stringify(mascaras)};`.replace(/<\/script/gi, '<\\/script');
const CUERPO = `<div id="escena">
  <div id="torre" class="caja"><img class="arte" id="img-torre" alt="La torre de la oficina en corte"><svg id="contornos" viewBox="0 0 1600 900" preserveAspectRatio="none"></svg><div id="capsulas"></div></div>
  <div id="etiquetas" class="caja"></div>
  <div id="piso" class="caja" hidden><img class="arte" id="img-piso" alt="El piso por dentro"><video id="vid-piso" muted loop playsinline preload="none"></video><div id="pantalla"></div><div id="puestos"></div><div id="estado-piso"></div></div>
</div>
<header class="marca panel"><span class="logo">K</span><div><h1>Oficina · <span id="titulo-var">Torre con arte</span></h1><div id="fuente"></div></div></header>
<div class="herr"><button class="btn lima" id="recorrido">▶ Recorrido</button><button class="btn" id="tema">Claro</button><button class="btn" id="calidad">Calidad</button></div>
<nav id="directorio" class="panel"></nav>
<aside id="lateral" class="panel" hidden>
  <div class="l-cab"><i id="l-tono"></i><div><h2 id="l-titulo"></h2><div id="l-sub"></div></div></div>
  <div class="sec" id="l-flujo-sec">Así avanza un encargo</div>
  <div class="flujo" id="l-flujo"></div>
  <div class="sec">Puestos</div><div id="l-estaciones"></div>
  <div class="sec">Chat con Valentina</div><div id="l-chat"></div>
  <div class="escribir"><input placeholder="Escríbele a Valentina…" disabled><button class="btn lima" disabled>Enviar</button></div>
  <button class="btn" id="volver">← Ver la torre entera</button>
</aside>
<div id="sin-arte" class="panel" hidden></div>
<div id="ficha" class="panel" hidden></div>
<div id="decision" class="panel" hidden>
  <div class="d-piso"></div><div class="d-tit"></div><div class="d-det"></div>
  <div class="huella"></div>
  <div class="d-bot"><button class="btn lima" data-dale>Dale</button><button class="btn" data-cerrar>Ahora no</button></div>
</div>
<div class="leyenda panel"><span><span class="vivo"></span>trabajando</span><span>◷ en espera</span><span>✓ listos</span><span style="color:var(--rojo)">■ te necesita</span></div>
<div class="nav"><button class="btn" id="bajar">▼ Piso</button><button class="btn" id="subir">▲ Piso</button></div>`;
const html = `<!doctype html><html lang="es" data-tema="oscuro"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Oficina en torre con arte</title>
<link rel="preload" as="image" href="arte/torre-noche.webp"><style>${FUENTES}${css}</style></head><body>${CUERPO}<script>${datos}</script><script>${js}</script></body></html>`;
fs.writeFileSync(path.join(SITIO, 'index.html'), html);
const peso = fs.readdirSync(path.join(SITIO, 'arte')).map((f) => `${f} ${Math.round(fs.statSync(path.join(SITIO, 'arte', f)).size / 1024)} KB`);
console.log('ok sitio/index.html', Math.round(html.length / 1024), 'KB ·', peso.join(' · '));
