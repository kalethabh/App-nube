// Pantallas de «Nuevo producto» (#/productos) y «Renombrar carpeta» (#/carpetas/<id>), con capturas en oscuro y claro.
//   ANUNCIOS_MODO_PRUEBA=1 PUERTO=4471 node app/server/index.js     (en otra terminal)
//   PUERTO_PANTALLAS=4471 [CAPTURAS=<carpeta>] node app/herramientas/probar-carpetas-productos-ui.cjs
// Crea un producto y dos carpetas de mentira (nombres con «zz prueba») y los quita al terminar.
const { chromium } = require('playwright');
const fs = require('node:fs');
const path = require('node:path');

const base = `http://127.0.0.1:${process.env.PUERTO_PANTALLAS || 4471}`;
const RAIZ = path.resolve(__dirname, '..', '..');
const CAPTURAS = process.env.CAPTURAS || '';
const sufijo = Math.random().toString(16).slice(2, 6);
const NOMBRE = `Zz prueba ${sufijo}`;
let fallas = 0;
// una foto de producto de verdad si hay (se ve mejor en las capturas); si no, el ícono de la app
const FOTO = (() => {
  const d = path.join(RAIZ, 'temp/_productos');
  for (const x of fs.existsSync(d) ? fs.readdirSync(d) : []) {
    const f = path.join(d, x, 'fotos');
    const una = fs.existsSync(f) && fs.readdirSync(f).find((n) => /^1\.(png|jpe?g|webp)$/.test(n));
    if (una) return path.join(f, una);
  }
  return path.join(RAIZ, 'app/public/kads-icono-180.png');
})();
const ok = (c, m, x) => { console.log(`${c ? 'OK ' : 'MAL'} ${m}${c ? '' : ' ' + JSON.stringify(x ?? '')}`); if (!c) fallas++; };

function limpiar() {
  for (const [dir, archivo] of [['_productos', 'producto.json'], ['_carpetas', 'carpeta.json']]) {
    const d = path.join(RAIZ, 'temp', dir);
    if (!fs.existsSync(d)) continue;
    for (const x of fs.readdirSync(d)) {
      try {
        const j = JSON.parse(fs.readFileSync(path.join(d, x, archivo), 'utf8'));
        if (String(j.nombre || '').toLowerCase().includes(`zz prueba ${sufijo}`)) fs.rmSync(path.join(d, x), { recursive: true, force: true });
      } catch {}
    }
  }
}

(async () => {
  const b = await chromium.launch();
  try {
    for (const tema of ['oscuro', 'claro']) {
      const ctx = await b.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: CAPTURAS ? 2 : 1 });
      await ctx.addInitScript((t) => window.localStorage.setItem('kads:tema', t), tema);
      const p = await ctx.newPage();
      const errs = [];
      p.on('pageerror', (e) => errs.push(String(e)));
      const foto = async (n) => CAPTURAS && p.screenshot({ path: path.join(CAPTURAS, `${tema}-${n}.png`) });
      const cerrarAvisos = async () => { for (const t of ['Después', 'Ahora no']) { const x = p.getByRole('button', { name: t, exact: true }).first(); if (await x.isVisible().catch(() => false)) await x.click().catch(() => {}); } };
      const nombreProd = `${NOMBRE} ${tema}`;

      // 1. Nuevo producto
      await p.goto(`${base}/#/productos`); await p.waitForTimeout(2500); await cerrarAvisos();
      for (let i = 0; i < 4 && (await p.locator('.modal-velo').count()); i++) { await p.keyboard.press('Escape'); await p.waitForTimeout(300); }
      await foto('1-productos-boton');
      await p.getByRole('button', { name: 'Nuevo producto' }).first().click(); await p.waitForTimeout(500);
      ok(await p.locator('.modal').count() === 1, `[${tema}] «Nuevo producto» abre la ventana`);
      const crear = p.locator('.modal').getByRole('button', { name: 'Crear producto' });
      ok(await crear.isDisabled(), `[${tema}] Sin nombre no deja crear`);
      await p.locator('.modal').getByLabel('Nombre').fill(nombreProd);
      await p.locator('.modal input[type=file]').setInputFiles(FOTO);
      await p.locator('.modal').getByLabel('Link de su página').fill('aguaje.example.com');
      await p.waitForTimeout(800);
      ok(await p.locator('.pr-nuevo__foto img').evaluate((i) => i.naturalWidth > 0), `[${tema}] Se ve la foto elegida`);
      await foto('2-nuevo-producto');
      await crear.click(); await p.waitForTimeout(2000);
      ok(await p.locator('.modal').count() === 0, `[${tema}] Al crear se cierra la ventana`);
      ok(await p.locator('.aviso', { hasText: 'creado' }).count() >= 1, `[${tema}] Avisa que se creó, con «Hacerle un anuncio»`, await p.locator('.aviso').allInnerTexts());
      const fila = p.locator('.pr-producto', { hasText: nombreProd });
      ok(await fila.count() === 1, `[${tema}] El producto nuevo sale en la lista`);
      ok(await fila.locator('.pr-foto img').count() === 1, `[${tema}] Con su foto`);
      ok(await fila.getByRole('link', { name: 'Nuevo video' }).count() === 1, `[${tema}] Queda abierto con sus atajos`);
      await fila.scrollIntoViewIfNeeded();
      await fila.locator('.pr-foto img').evaluate((i) => i.complete || new Promise((r) => (i.onload = r)));
      ok(await fila.locator('.pr-foto img').evaluate((i) => i.naturalWidth > 0), `[${tema}] La foto se carga`);
      await foto('3-producto-creado');

      // 2. Renombrar carpeta
      const r = await p.evaluate(async (n) => {
        const h = { 'Content-Type': 'application/json' };
        const a = await (await fetch('/api/carpetas', { method: 'POST', headers: h, body: JSON.stringify({ nombre: `${n} A` }) })).json();
        const b2 = await (await fetch('/api/carpetas', { method: 'POST', headers: h, body: JSON.stringify({ nombre: `${n} B` }) })).json();
        return { a: a.id, b: b2.id };
      }, `${NOMBRE} ${tema}`);
      await p.goto(`${base}/#/carpetas/${r.a}`); await p.waitForTimeout(2000); await cerrarAvisos();
      await foto('4-carpeta-titulo');
      await p.getByRole('button', { name: 'Renombrar la carpeta' }).click(); await p.waitForTimeout(300);
      const campo = p.getByLabel('Nombre nuevo de la carpeta');
      ok(await campo.inputValue() === `${NOMBRE} ${tema} A`, `[${tema}] El campo trae el nombre actual`);
      await campo.fill(`${NOMBRE} ${tema} B`);
      await foto('5-renombrar');
      await p.getByRole('button', { name: 'Guardar', exact: true }).click(); await p.waitForTimeout(1000);
      ok(await p.locator('.aviso', { hasText: 'Ya tienes una carpeta' }).count() >= 1, `[${tema}] No deja repetir el nombre de otra carpeta`);
      await campo.fill(`${NOMBRE} ${tema} Aguaje`);
      await p.getByRole('button', { name: 'Guardar', exact: true }).click(); await p.waitForTimeout(1200);
      ok((await p.locator('h1').innerText()).includes(`${NOMBRE} ${tema} Aguaje`), `[${tema}] El título cambia al nombre nuevo`);
      await foto('6-renombrada');
      await p.goto(`${base}/#/carpetas`); await p.waitForTimeout(1500);
      ok(await p.locator('.cp-tarjeta', { hasText: `${NOMBRE} ${tema} Aguaje` }).count() === 1, `[${tema}] La lista de carpetas muestra el nombre nuevo`);
      ok(!errs.length, `[${tema}] Sin errores en la página`, errs);
      await ctx.close();
    }
  } finally {
    await b.close();
    limpiar();
  }
  console.log(fallas ? `\n${fallas} fallas` : '\nTodo bien');
  process.exit(fallas ? 1 : 0);
})();
