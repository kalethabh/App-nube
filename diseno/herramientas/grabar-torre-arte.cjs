// Capturas y video del recorrido de la muestra con arte de la Oficina en torre (fuera de la app).
//   node diseno/herramientas/grabar-torre-arte.cjs [--solo-capturas|--solo-video] [--fps 24]
// Abre sitio/index.html con ?grabar=1 (el tiempo lo avanza este script cuadro a cuadro) y deja en
// diseno/capturas/oficina-torre/arte/: recorrido.mp4 (22 s) y torre|piso|personaje|decision-oscuro|claro.jpg
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const RAIZ = path.join(__dirname, '../..');
const ARTE = path.join(RAIZ, 'diseno/capturas/oficina-torre/arte');
const PAGINA = path.join(ARTE, 'sitio/index.html');
const arg = process.argv.slice(2);
const FPS = arg.includes('--fps') ? Number(arg[arg.indexOf('--fps') + 1]) : 24;
const CHROME = fs.existsSync('/usr/bin/google-chrome') ? '/usr/bin/google-chrome' : undefined;
const solo = arg.find((a) => !a.startsWith('--') && !/^\d+$/.test(a));

async function abrir(b, q, hash, vista = { width: 1440, height: 900 }) {
  const p = await b.newPage({ viewport: vista, deviceScaleFactor: 1 });
  p.on('pageerror', (e) => console.error('  error en la página:', e.message));
  await p.goto(`file://${PAGINA}?grabar=1&${q}#${hash}`);
  await p.waitForFunction(() => window.__listo && window.__cuadro, null, { timeout: 60000 });
  return p;
}

async function capturas(b) {
  for (const tema of ['oscuro', 'claro']) {
    for (const [nombre, hash] of [['torre', 'torre'], ['piso', 'piso=video'], ['personaje', 'ficha=video'], ['decision', 'decision=coordinacion']]) {
      if (solo && solo !== nombre) continue;
      const p = await abrir(b, `calidad=alta&tema=${tema}`, hash);
      await p.evaluate(() => window.__cuadro(1 / 30, 75));
      const f = path.join(ARTE, `${nombre}-${tema}.jpg`);
      await p.screenshot({ path: f, type: 'jpeg', quality: 88 });
      console.log('  ok', path.relative(RAIZ, f));
      await p.close();
    }
  }
}

async function video(b) {
  const tmp = fs.mkdtempSync(path.join(require('os').tmpdir(), 'torre-arte-'));
  const p = await abrir(b, 'calidad=alta', 'torre', { width: 1280, height: 720 });
  await p.evaluate(() => window.__precargar());
  await p.evaluate(() => window.__cuadro(1 / 30, 30));
  await p.evaluate(() => window.__recorrido());
  const total = Math.round(22 * FPS);
  for (let i = 0; i < total; i++) {
    await p.evaluate((dt) => window.__cuadro(dt), 1 / FPS);
    await p.screenshot({ path: path.join(tmp, `c${String(i).padStart(4, '0')}.jpg`), type: 'jpeg', quality: 90 });
    if (i % FPS === 0) process.stdout.write(`  ${Math.round((100 * i) / total)}%\r`);
  }
  await p.close();
  const out = path.join(ARTE, 'recorrido.mp4');
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', String(FPS), '-i', path.join(tmp, 'c%04d.jpg'), '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '20', '-preset', 'slow', '-movflags', '+faststart', out]);
  fs.rmSync(tmp, { recursive: true, force: true });
  console.log('  ok', path.relative(RAIZ, out));
}

(async () => {
  const b = await chromium.launch({ executablePath: CHROME, args: ['--autoplay-policy=no-user-gesture-required'] });
  if (!arg.includes('--solo-video')) await capturas(b);
  if (!arg.includes('--solo-capturas')) await video(b);
  await b.close();
})();
