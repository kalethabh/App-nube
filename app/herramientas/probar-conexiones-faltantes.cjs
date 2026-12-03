// Prueba de la tarjeta «Te faltan N conexiones» de Inicio (2026-12-03), sin gastar: la app en modo prueba y las
// respuestas de /api/estado y /api/ia/estado simuladas en el navegador (nunca se lee ni se cambia una clave).
//   ANUNCIOS_MODO_PRUEBA=1 PUERTO=4471 node app/server/index.js     (en otra terminal)
//   PUERTO_PANTALLAS=4471 node app/herramientas/probar-conexiones-faltantes.cjs [carpeta-de-capturas]
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');

const base = `http://127.0.0.1:${process.env.PUERTO_PANTALLAS || 4471}`;
const capturas = process.argv[2] ? path.resolve(process.argv[2]) : null;
if (capturas) fs.mkdirSync(capturas, { recursive: true });
let fallas = 0;
const ok = (m) => console.log(`OK  ${m}`);
const mal = (m, e) => { fallas++; console.log(`MAL ${m}: ${String(e.message || e).split('\n')[0]}`); };

// Cambia solo lo que importa de las respuestas reales de la app de prueba
async function simular(p, { kie, elevenlabs, ia }) {
  await p.route('**/api/estado', async (r) => {
    const res = await r.fetch();
    const j = await res.json();
    j.claves = { ...(j.claves || {}), kie, elevenlabs };
    await r.fulfill({ response: res, json: j });
  });
  await p.route('**/api/ia/estado*', async (r) => {
    const res = await r.fetch();
    const j = res.ok() ? await res.json() : {};
    if (ia === 'sin-elegir') j.elegido = null;
    else {
      j.elegido = 'claude';
      j.motores = { ...(j.motores || {}), claude: { instalado: ia !== 'sin-instalar', sesion: ia === 'lista' ? 'ok' : 'sin-sesion', version: '2.0.0' } };
    }
    await r.fulfill({ status: 200, json: j });
  });
}

async function cerrarEncima(p) {
  const despues = p.locator('.actualizaciones-modal').getByRole('button', { name: 'Después', exact: true });
  if (await despues.waitFor({ state: 'visible', timeout: 1500 }).then(() => true, () => false)) await despues.click().catch(() => p.keyboard.press('Escape'));
  const ahoraNo = p.getByRole('button', { name: 'Ahora no', exact: true }).first();
  if (await ahoraNo.waitFor({ state: 'visible', timeout: 2500 }).then(() => true, () => false)) await ahoraNo.click().catch(() => p.keyboard.press('Escape'));
}

async function abrir(browser, tema, caso, ancho = 1440) {
  const ctx = await browser.newContext({ viewport: { width: ancho, height: 900 } });
  await ctx.addInitScript((t) => { localStorage.setItem('kads:tema', t); localStorage.setItem('kads:aviso-cuentas-cerrado', '1'); }, tema);
  const p = await ctx.newPage();
  const errores = [];
  p.on('pageerror', (e) => errores.push(String(e)));
  await simular(p, caso);
  await p.goto(`${base}/#/inicio`);
  await p.waitForTimeout(1200);
  await cerrarEncima(p);
  await p.waitForTimeout(400);
  return { ctx, p, errores };
}

(async () => {
  const browser = await chromium.launch({ headless: true, ...(process.env.PLAYWRIGHT_CHROME ? { executablePath: process.env.PLAYWRIGHT_CHROME } : {}) });
  try {
    // 1. Falta todo: tres filas, cada una con su botón
    for (const tema of ['oscuro', 'claro']) {
      const { ctx, p, errores } = await abrir(browser, tema, { kie: false, elevenlabs: false, ia: 'sin-instalar' });
      try {
        const t = p.locator('.ini-faltan');
        await t.waitFor({ state: 'visible', timeout: 5000 });
        assert.equal(await t.locator('.ini-faltan__titulo').innerText(), 'Te faltan 3 conexiones para crear');
        assert.deepEqual(await t.locator('.ini-faltan__nombre').allInnerTexts(), ['kie.ai', 'ElevenLabs', 'Claude']);
        assert.equal(await t.getByRole('link', { name: 'Poner la clave' }).count(), 2);
        assert.equal(await t.getByRole('link', { name: 'Poner la clave' }).first().getAttribute('href'), '#/ajustes?seccion=conexiones');
        assert.equal(await t.getByRole('button', { name: 'Instalar' }).count(), 1);
        assert.deepEqual(errores, []);
        if (capturas) await t.screenshot({ path: path.join(capturas, `${tema}-faltan-3.png`) });
        if (capturas) {
          await cerrarEncima(p);
          await p.locator('.bienvenida, [role="dialog"]').first().waitFor({ state: 'hidden', timeout: 4000 }).catch(() => p.keyboard.press('Escape'));
          await p.screenshot({ path: path.join(capturas, `${tema}-inicio.png`) });
        }
        ok(`${tema}: faltan las tres, con su botón`);
      } catch (e) { mal(`${tema} faltan 3`, e); }
      await ctx.close();
    }

    // 2. Solo falta iniciar sesión: una fila y «Iniciar sesión»
    {
      const { ctx, p, errores } = await abrir(browser, 'oscuro', { kie: true, elevenlabs: true, ia: 'sin-sesion' });
      try {
        const t = p.locator('.ini-faltan');
        await t.waitFor({ state: 'visible', timeout: 5000 });
        assert.equal(await t.locator('.ini-faltan__titulo').innerText(), 'Te falta 1 conexión para crear');
        assert.equal(await t.getByRole('button', { name: 'Iniciar sesión' }).count(), 1);
        assert.deepEqual(errores, []);
        ok('solo falta la sesión de tu IA');
      } catch (e) { mal('sin sesión', e); }
      await ctx.close();
    }

    // 3. Sin IA elegida: «Elegir mi IA»
    {
      const { ctx, p } = await abrir(browser, 'oscuro', { kie: true, elevenlabs: false, ia: 'sin-elegir' });
      try {
        const t = p.locator('.ini-faltan');
        await t.waitFor({ state: 'visible', timeout: 5000 });
        assert.deepEqual(await t.locator('.ini-faltan__nombre').allInnerTexts(), ['ElevenLabs', 'Tu IA']);
        assert.equal(await t.getByRole('link', { name: 'Elegir mi IA' }).count(), 1);
        ok('sin IA elegida: pide elegirla');
      } catch (e) { mal('sin elegir', e); }
      await ctx.close();
    }

    // 4. Todo conectado: la tarjeta no aparece
    {
      const { ctx, p, errores } = await abrir(browser, 'claro', { kie: true, elevenlabs: true, ia: 'lista' });
      try {
        await p.waitForTimeout(800);
        assert.equal(await p.locator('.ini-faltan').count(), 0);
        assert.deepEqual(errores, []);
        ok('todo conectado: no hay tarjeta');
      } catch (e) { mal('todo conectado', e); }
      await ctx.close();
    }

    // 5. Celular: sin desborde
    for (const tema of ['oscuro', 'claro']) {
      const { ctx, p } = await abrir(browser, tema, { kie: false, elevenlabs: false, ia: 'sin-sesion' }, 390);
      try {
        const t = p.locator('.ini-faltan');
        await t.waitFor({ state: 'visible', timeout: 5000 });
        const ancho = await p.evaluate(() => document.documentElement.scrollWidth);
        assert.ok(ancho <= 390, `la página mide ${ancho}px`);
        if (capturas) await t.screenshot({ path: path.join(capturas, `${tema}-celular.png`) });
        ok(`${tema} 390 px: sin desborde`);
      } catch (e) { mal(`${tema} celular`, e); }
      await ctx.close();
    }
  } finally {
    await browser.close();
  }
  console.log(fallas ? `\n${fallas} fallas` : '\nTodo bien');
  process.exit(fallas ? 1 : 0);
})();
