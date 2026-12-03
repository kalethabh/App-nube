// Graba el recorrido y saca las capturas de las propuestas 3D de la Oficina en torre (paso 1, fuera de la app).
//   node diseno/herramientas/grabar-torre3d.cjs [vidrio|industrial] [--solo-capturas|--solo-video] [--fps 24]
// Abre cada torre.html con ?grabar=1 (el tiempo lo avanza este script, cuadro a cuadro, así el video sale fluido
// aunque el computador sea lento) y deja en diseno/capturas/oficina-torre/propuestas-3d/<variante>/:
//   recorrido.mp4 (22 s) y torre|piso|personaje-oscuro|claro.jpg
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const RAIZ = path.join(__dirname, '../..');
const BASE = path.join(RAIZ, 'diseno/capturas/oficina-torre/propuestas-3d');
const arg = process.argv.slice(2);
const VARIANTES = arg.filter((a) => ['vidrio', 'industrial'].includes(a));
const FPS = arg.includes('--fps') ? Number(arg[arg.indexOf('--fps') + 1]) : 24;
const CHROME = fs.existsSync('/usr/bin/google-chrome') ? '/usr/bin/google-chrome' : undefined;
const ARGS = ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];

async function abrir(b, variante, q, hash, vista = { width: 1440, height: 900 }) {
  const p = await b.newPage({ viewport: vista, deviceScaleFactor: 1 });
  p.on('pageerror', (e) => console.error('  error en la página:', e.message));
  await p.goto(`file://${path.join(BASE, variante, 'torre.html')}?grabar=1&${q}#${hash}`);
  await p.waitForFunction(() => window.__listo && window.__cuadro, null, { timeout: 120000 });
  return p;
}

async function capturas(b, variante) {
  for (const tema of ['oscuro', 'claro']) {
    for (const [nombre, hash] of [['torre', 'torre'], ['piso', 'piso=video'], ['personaje', 'personaje=video']]) {
      const p = await abrir(b, variante, `captura=1&calidad=alta&tema=${tema}`, hash);
      await p.evaluate(() => window.__cuadro(1 / 30, 75)); // 2,5 s de escena: el escenario en marcha y la cámara quieta
      const f = path.join(BASE, variante, `${nombre}-${tema}.jpg`);
      await p.screenshot({ path: f, type: 'jpeg', quality: 88, timeout: 180000 });
      console.log('  ok', path.relative(RAIZ, f));
      await p.close();
    }
  }
}

async function video(b, variante) {
  const tmp = fs.mkdtempSync(path.join(require('os').tmpdir(), `torre3d-${variante}-`));
  const p = await abrir(b, variante, 'calidad=media', 'torre', { width: 1280, height: 720 });
  await p.evaluate(() => window.__cuadro(1 / 30, 30));
  await p.evaluate(() => window.__recorrido());
  const total = Math.round(22 * FPS);
  for (let i = 0; i < total; i++) {
    await p.evaluate((dt) => window.__cuadro(dt), 1 / FPS);
    await p.screenshot({ path: path.join(tmp, `c${String(i).padStart(4, '0')}.jpg`), type: 'jpeg', quality: 90, timeout: 180000 });
    if (i % FPS === 0) process.stdout.write(`  ${variante} ${Math.round((100 * i) / total)}%\r`);
  }
  await p.close();
  const out = path.join(BASE, variante, 'recorrido.mp4');
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', String(FPS), '-i', path.join(tmp, 'c%04d.jpg'), '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '20', '-preset', 'slow', '-movflags', '+faststart', out]);
  fs.rmSync(tmp, { recursive: true, force: true });
  console.log('  ok', path.relative(RAIZ, out));
}

(async () => {
  const b = await chromium.launch({ executablePath: CHROME, args: ARGS });
  for (const v of VARIANTES.length ? VARIANTES : ['vidrio', 'industrial']) {
    console.log(v);
    if (!arg.includes('--solo-video')) await capturas(b, v);
    if (!arg.includes('--solo-capturas')) await video(b, v);
  }
  await b.close();
})();
