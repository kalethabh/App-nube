// Capturas de las maquetas de la Oficina en torre: torre entera, un piso por dentro y un personaje de cerca, en oscuro y claro.
//   node diseno/herramientas/capturar-torre.cjs [1-maqueta 2-corte 3-lineas]
const path = require('node:path');
const fs = require('node:fs');
const { chromium } = require(path.join(__dirname, '../../app/node_modules/playwright-core'));
const BASE = path.join(__dirname, '../capturas/oficina-torre/propuestas');
const DIRS = process.argv.length > 2 ? process.argv.slice(2) : fs.readdirSync(BASE).filter((d) => fs.existsSync(path.join(BASE, d, 'maqueta.html')));
const DPR = Number(process.env.DPR || 2);
(async () => {
  const b = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROME || '/usr/bin/google-chrome' });
  let mal = 0;
  for (const d of DIRS) for (const tema of ['oscuro', 'claro']) for (const vista of ['torre', 'piso', 'personaje']) {
    const ctx = await b.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: DPR });
    const p = await ctx.newPage();
    p.on('pageerror', (e) => { mal++; console.log('ERROR', d, tema, vista, String(e).slice(0, 200)); });
    await p.goto(`file://${path.join(BASE, d, 'maqueta.html')}?tema=${tema}&captura=1#${vista}`);
    await p.waitForTimeout(500);
    const f = path.join(BASE, d, `${tema}-${vista}.jpg`);
    await p.screenshot({ path: f, type: 'jpeg', quality: 86 });
    console.log('ok', path.relative(BASE, f));
    await ctx.close();
  }
  await b.close();
  process.exit(mal ? 1 : 0);
})();
