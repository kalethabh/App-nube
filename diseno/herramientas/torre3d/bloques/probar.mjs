// Abre la prueba de la torre 3D en Chromium sin servidor (sirve la carpeta con rutas de
// Playwright y three desde app/node_modules), saca capturas y, con --video, graba el
// recorrido cuadro a cuadro y lo arma con ffmpeg.
// Uso: node probar.mjs <carpeta-del-sitio> <carpeta-salida> [--video] [--ancho 1280 --alto 720] [--fps 30]
import { createRequire } from 'module';
import fs from 'fs';
import path from 'path';
import { execFileSync } from 'child_process';

const raiz = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../../../..');
const require = createRequire(path.join(raiz, 'package.json'));
const { chromium } = require('playwright');
const [sitio, salida] = process.argv.slice(2);
const arg = (n, d) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d; };
const VIDEO = process.argv.includes('--video');
const ancho = Number(arg('--ancho', 1280)), alto = Number(arg('--alto', 720)), fps = Number(arg('--fps', 30));
const THREE_DIR = path.join(raiz, 'app/node_modules/three');
const tipos = { '.js': 'text/javascript', '.html': 'text/html', '.glb': 'model/gltf-binary', '.webp': 'image/webp', '.css': 'text/css' };
fs.mkdirSync(salida, { recursive: true });

const nav = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const pag = await nav.newPage({ viewport: { width: ancho, height: alto }, deviceScaleFactor: 1 });
const errores = [];
pag.on('pageerror', (e) => errores.push(String(e)));
pag.on('console', (m) => { if (m.type() === 'error') errores.push(m.text()); });
await pag.route('**/*', (r) => {
  const u = new URL(r.request().url());
  let f = null;
  if (u.hostname === 'sitio') f = path.join(sitio, decodeURIComponent(u.pathname) === '/' ? 'index.html' : decodeURIComponent(u.pathname));
  else if (u.hostname === 'cdn.jsdelivr.net' && u.pathname.startsWith('/npm/three@')) f = path.join(THREE_DIR, u.pathname.replace(/^\/npm\/three@[^/]+\//, ''));
  else if (u.hostname.includes('fonts.')) return r.fulfill({ status: 200, body: '', contentType: 'text/css' });
  else return r.abort();
  if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: 'no' });
  r.fulfill({ body: fs.readFileSync(f), contentType: tipos[path.extname(f)] || 'application/octet-stream' });
});

if (!VIDEO) {
  await pag.goto('http://sitio/index.html' + (arg('--nivel') ? '?nivel=' + arg('--nivel') : ''));
  await pag.waitForFunction(() => !document.getElementById('cargando'), null, { timeout: 240000 });
  await pag.waitForTimeout(2500);
  await pag.screenshot({ path: `${salida}/torre.jpg`, quality: 88 });
  const caja = await pag.evaluate(() => [innerWidth, innerHeight]);
  await pag.mouse.move(caja[0] * 0.5, caja[1] * 0.62);
  await pag.waitForTimeout(800);
  await pag.screenshot({ path: `${salida}/torre-piso-marcado.jpg`, quality: 88 });
  await pag.click('#entrar');
  await pag.waitForFunction(() => window.__modo === 'piso', null, { timeout: 120000 });
  await pag.waitForTimeout(1500);
  await pag.screenshot({ path: `${salida}/piso.jpg`, quality: 88 });
  await pag.click('[data-ag="guion"]');
  await pag.waitForTimeout(3000);
  await pag.screenshot({ path: `${salida}/mateo.jpg`, quality: 88 });
} else {
  await pag.goto('http://sitio/index.html?grabar=1&ao=1&nivel=' + arg('--nivel', 0) + (arg('--dur') ? '&dur=' + arg('--dur') : ''));
  await pag.waitForFunction(() => window.__listo === true, null, { timeout: 240000 });
  await pag.waitForTimeout(600);
  const cuadros = path.join(salida, 'cuadros');
  fs.mkdirSync(cuadros, { recursive: true });
  let i = 0;
  for (;;) {
    const t = i / fps;
    const sigue = await pag.evaluate((x) => window.__cuadro(x), t);
    await pag.screenshot({ path: path.join(cuadros, `c${String(i).padStart(5, '0')}.jpg`), quality: 92 });
    if (i % 60 === 0) console.log('cuadro', i, t.toFixed(1));
    i++;
    if (!sigue) break;
  }
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', String(fps), '-i', path.join(cuadros, 'c%05d.jpg'), '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '20', '-movflags', '+faststart', path.join(salida, 'torre-3d-recorrido.mp4')]);
  console.log('video:', path.join(salida, 'torre-3d-recorrido.mp4'));
}
console.log(errores.length ? `errores:\n${errores.join('\n')}` : 'sin errores');
await nav.close();
