// Pantalla del «Logo» de un producto (#/productos), con capturas en oscuro y claro.
//   ANUNCIOS_MODO_PRUEBA=1 PUERTO=4471 node app/server/index.js     (en otra terminal)
//   PUERTO_PANTALLAS=4471 [CAPTURAS=<carpeta>] node app/herramientas/probar-logo-producto-ui.cjs
// Crea un producto de mentira («Zz logo …») y lo quita al terminar, con lo que haya mandado a la papelera.
const { chromium } = require('playwright');
const fs = require('node:fs');
const path = require('node:path');

const base = `http://127.0.0.1:${process.env.PUERTO_PANTALLAS || 4471}`;
const RAIZ = path.resolve(__dirname, '..', '..');
const CAPTURAS = process.env.CAPTURAS || '';
const sufijo = Math.random().toString(16).slice(2, 6);
// un logo de mentira con color (se ve en los dos temas); si no hay ffmpeg o fuente, el ícono de la app
const LOGO = (() => {
  const f = path.join(require('node:os').tmpdir(), `zz-logo-${sufijo}.png`);
  try {
    const fuente = require('node:child_process').execSync('fc-list : file', { encoding: 'utf8' }).split('\n').map((l) => l.split(':')[0]).find((l) => /bold/i.test(l));
    require('node:child_process').execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', '-f', 'lavfi', '-i', 'color=c=0x00000000:s=480x140,format=rgba', '-vf', `drawbox=x=0:y=20:w=100:h=100:color=0xE4572E@1:t=fill,drawtext=fontfile=${fuente}:text='MARCA':fontsize=72:fontcolor=0xE4572E:x=120:y=34`, '-frames:v', '1', f]);
    return f;
  } catch {
    return path.join(RAIZ, 'app/public/kads-icono-512.png');
  }
})();
let fallas = 0;
const ok = (c, m, x) => { console.log(`${c ? 'OK ' : 'MAL'} ${m}${c ? '' : ' ' + JSON.stringify(x ?? '')}`); if (!c) fallas++; };

(async () => {
  const b = await chromium.launch();
  const creados = [];
  try {
    for (const tema of ['oscuro', 'claro']) {
      const ctx = await b.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: CAPTURAS ? 2 : 1 });
      await ctx.addInitScript((t) => window.localStorage.setItem('kads:tema', t), tema);
      const p = await ctx.newPage();
      const errs = [];
      p.on('pageerror', (e) => errs.push(String(e)));
      const foto = async (n) => CAPTURAS && p.screenshot({ path: path.join(CAPTURAS, `${tema}-${n}.png`) });
      const nombre = `Zz logo ${sufijo} ${tema}`;
      await p.goto(`${base}/#/inicio`); await p.waitForTimeout(1200);
      const id = await p.evaluate(async (n) => (await (await fetch('/api/productos', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ nombre: n }) })).json()).id, nombre);
      creados.push(id);
      await p.goto(`${base}/#/productos`); await p.waitForTimeout(2500);
      for (let i = 0; i < 4 && (await p.locator('.modal-velo').count()); i++) { await p.keyboard.press('Escape'); await p.waitForTimeout(300); }
      const fila = p.locator('.pr-producto', { hasText: nombre });
      await fila.locator('.pr-producto__cabeza').click(); await p.waitForTimeout(400);
      ok(await fila.locator('.pr-logo', { hasText: 'Sin logo' }).count() === 1, `[${tema}] Sin logo se dice y ofrece «Subir logo»`);
      await fila.scrollIntoViewIfNeeded(); await foto('1-sin-logo');
      await fila.locator('.pr-logo input[type=file]').setInputFiles(LOGO); await p.waitForTimeout(1500);
      const img = fila.locator('.pr-logo__vista img');
      ok(await img.count() === 1 && (await img.evaluate((i) => i.complete || new Promise((r) => (i.onload = r))), await img.evaluate((i) => i.naturalWidth > 0)), `[${tema}] Al subirlo se ve el logo`);
      ok(fs.existsSync(path.join(RAIZ, 'temp/_productos', id, 'logo.png')), `[${tema}] Queda en temp/_productos/<id>/logo.png`);
      ok(await fila.getByRole('button', { name: 'Cambiar logo' }).count() === 1, `[${tema}] El botón pasa a «Cambiar logo»`);
      await foto('2-con-logo');
      await fila.getByRole('button', { name: 'Quitar el logo' }).click(); await p.waitForTimeout(1200);
      ok(await fila.locator('.pr-logo', { hasText: 'Sin logo' }).count() === 1, `[${tema}] «Quitar» lo saca`);
      await p.locator('.aviso', { hasText: 'Logo enviado a la papelera' }).getByRole('button', { name: 'Deshacer' }).click(); await p.waitForTimeout(1500);
      ok(await fila.locator('.pr-logo__vista img').count() === 1, `[${tema}] «Deshacer» lo devuelve`);
      ok(!errs.length, `[${tema}] Sin errores en la página`, errs);
      await ctx.close();
    }
  } finally {
    await b.close();
    for (const id of creados) fs.rmSync(path.join(RAIZ, 'temp/_productos', id), { recursive: true, force: true });
    const pap = path.join(RAIZ, 'temp/_papelera');
    for (const x of fs.existsSync(pap) ? fs.readdirSync(pap) : []) {
      try { if (String(JSON.parse(fs.readFileSync(path.join(pap, x, 'elemento.json'), 'utf8')).detalle).startsWith(`Zz logo ${sufijo}`)) fs.rmSync(path.join(pap, x), { recursive: true, force: true }); } catch {}
    }
  }
  console.log(fallas ? `\n${fallas} fallas` : '\nTodo bien');
  process.exit(fallas ? 1 : 0);
})();
