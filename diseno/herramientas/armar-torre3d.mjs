// Arma las dos propuestas 3D de la Oficina en torre (paso 1, fuera de la app): un HTML autocontenido por variante.
//   node diseno/herramientas/armar-torre3d.mjs [--api http://127.0.0.1:4471]
//   → diseno/capturas/oficina-torre/propuestas-3d/<variante>/torre.html
// Guarda dentro una instantánea REAL de GET /api/oficina y del chat (del servidor en modo prueba) y las portadas que usa
// el escenario de prueba. Abierta sola, la página usa esa instantánea; con ?api=<url> lee la app en vivo cada 3 s.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
const AQUI = path.dirname(fileURLToPath(import.meta.url));
const RAIZ = path.join(AQUI, '../..');
const require = createRequire(path.join(RAIZ, 'app/package.json'));
const esbuild = require('esbuild');
const SALIDA = path.join(RAIZ, 'diseno/capturas/oficina-torre/propuestas-3d');
const API = process.argv.includes('--api') ? process.argv[process.argv.indexOf('--api') + 1] : 'http://127.0.0.1:4471';
const FS = path.join(RAIZ, 'app/node_modules/@fontsource-variable');
const b64 = (f) => fs.readFileSync(f).toString('base64');
const fuente = (fam, f) => `@font-face{font-family:'${fam}';src:url(data:font/woff2;base64,${b64(f)}) format('woff2');font-weight:100 900;font-display:block}`;
const FUENTES = fuente('Bricolage Grotesque', path.join(FS, 'bricolage-grotesque/files/bricolage-grotesque-latin-wght-normal.woff2'))
  + fuente('Geist', path.join(FS, 'geist/files/geist-latin-wght-normal.woff2'))
  + fuente('Geist Mono', path.join(FS, 'geist-mono/files/geist-mono-latin-wght-normal.woff2'));

const json = async (u) => (await fetch(u)).json();
const oficina = await json(`${API}/api/oficina`);
const chat = (await json(`${API}/api/oficina/chat`)).mensajes || [];
// las portadas que el escenario pone en las pantallas
const imagenes = {};
const video = oficina.produccion?.departamentos?.find((d) => d.id === 'video');
for (const t of (video?.trabajos || []).filter((x) => x.estado === 'listo').slice(0, 6)) {
  const slug = (t.href || '').match(/#\/anuncio\/([^/]+)/)?.[1];
  if (!slug) continue;
  const url = `/archivos/anuncio/${encodeURIComponent(slug)}/portada.jpg`;
  const r = await fetch(`${API}${url}`);
  if (r.ok) imagenes[url] = `data:image/jpeg;base64,${Buffer.from(await r.arrayBuffer()).toString('base64')}`;
}

const { outputFiles } = await esbuild.build({
  entryPoints: [path.join(AQUI, 'torre3d/main.js')], bundle: true, minify: true, write: false, format: 'iife', target: 'es2020',
  nodePaths: [path.join(RAIZ, 'app/node_modules')], legalComments: 'none',
});
const js = outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
const css = fs.readFileSync(path.join(AQUI, 'torre3d/pagina.css'), 'utf8');
const datos = `window.__INSTANTANEA=${JSON.stringify(oficina)};window.__CHAT=${JSON.stringify(chat.slice(-8))};window.__IMAGENES=${JSON.stringify(imagenes)};`.replace(/<\/script/gi, '<\\/script');

const CUERPO = `<canvas id="escena"></canvas>
<header class="marca panel"><span class="logo">K</span><div><h1>Oficina · <span id="titulo-var"></span></h1><div id="fuente"></div></div></header>
<div class="herr"><button class="btn lima" id="recorrido">▶ Recorrido</button><button class="btn" id="girar">Girar</button><button class="btn" id="tema">Claro</button><button class="btn" id="calidad">Calidad</button></div>
<nav id="directorio" class="panel"></nav>
<aside id="lateral" class="panel" hidden>
  <div class="l-cab"><i id="l-tono"></i><div><h2 id="l-titulo"></h2><div id="l-sub"></div></div></div>
  <div class="sec">Así avanza un encargo</div>
  <div class="flujo"><span>Guion</span>→<span>Plan</span>→<span>Imágenes</span>→<span>Producción</span>→<span>Edición</span>→<span>Revisión</span></div>
  <div class="sec">Puestos</div><div id="l-estaciones"></div>
  <div class="sec">Chat del piso</div><div id="l-chat"></div>
  <div class="escribir"><input placeholder="Escríbele a Valentina…" disabled><button class="btn lima" disabled>Enviar</button></div>
  <button class="btn" id="volver">← Ver la torre entera</button>
</aside>
<div id="decision" class="panel" hidden>
  <div class="d-piso"></div><div class="d-tit"></div><div class="d-det"></div>
  <div class="huella">Al tocar «Dale» queda tu huella con la hora: nada se gasta sin ella.</div>
  <div class="d-bot"><button class="btn lima" data-cerrar>Dale</button><button class="btn" data-cerrar>Ahora no</button></div>
</div>
<div class="leyenda panel"><span><span class="vivo"></span>trabajando</span><span>◷ en espera</span><span>✓ listos</span><span style="color:var(--rojo)">■ te necesita</span></div>
<div class="nav"><button class="btn" id="bajar">▼ Piso</button><button class="btn" id="subir">▲ Piso</button></div>`;

for (const [dir, variante, titulo] of [['vidrio', 'vidrio', 'Torre de vidrio'], ['industrial', 'industrial', 'Torre industrial']]) {
  const html = `<!doctype html><html lang="es" data-tema="oscuro"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Oficina 3D · ${titulo}</title>
<style>${FUENTES}${css}</style></head><body>${CUERPO}<script>window.__VARIANTE=${JSON.stringify(variante)};${datos}</script><script>${js}</script></body></html>`;
  fs.mkdirSync(path.join(SALIDA, dir), { recursive: true });
  fs.writeFileSync(path.join(SALIDA, dir, 'torre.html'), html);
  console.log('ok', dir, Math.round(html.length / 1024), 'KB', Object.keys(imagenes).length, 'portadas');
}
