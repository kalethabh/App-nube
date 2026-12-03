// Capturas de la Oficina dentro de la app, antes (3D) y después (torre con arte), con el escenario de prueba encima de
// /api/oficina. Uso: ANUNCIOS_MODO_PRUEBA=1 PUERTO=4477 node app/server/index.js (otra terminal) y
//   node diseno/herramientas/capturar-torre-app.mjs <carpeta> [todo|antes|despues]
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
import { aplicarEscenario } from './torre3d/escenario.js';
const BASE = 'http://127.0.0.1:4477';
const OUT = process.argv[2] || '/tmp/claude-0/cap';
const t0 = Date.now();
const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
async function abrir(tema, motor, w = 1600, h = 950) {
  const ctx = await b.newContext({ viewport: { width: Number(process.env.ANCHO || w), height: h }, deviceScaleFactor: 1 });
  await ctx.addInitScript(([tema, motor]) => { localStorage.setItem('oficina:recorrido-visto', '1'); localStorage.setItem('oficina:motor', motor); localStorage.setItem('kads:tema', tema);  }, [tema, motor]);
  const p = await ctx.newPage();
  await p.route('**/api/oficina', async (r) => {
    const res = await r.fetch(); const j = await res.json();
    j.configurada = true;
    await r.fulfill({ response: res, json: aplicarEscenario(j, 6 + (Date.now() - t0) / 1000) });
  });
  p.on('pageerror', (e) => console.log('ERROR', e.message));
  await p.goto(`${BASE}/#/oficina`);
  const despues = p.locator('.actualizaciones-modal').getByRole('button', { name: 'Después', exact: true });
  if (await despues.waitFor({ state: 'visible', timeout: 2500 }).then(() => true, () => false)) await despues.click().catch(() => p.keyboard.press('Escape'));
  const ahoraNo = p.getByRole('button', { name: 'Ahora no', exact: true }).first();
  if (await ahoraNo.waitFor({ state: 'visible', timeout: 3500 }).then(() => true, () => false)) await ahoraNo.click().catch(() => p.keyboard.press('Escape'));
  await p.waitForTimeout(motor === '3d' ? 7000 : 3000);
  return { ctx, p };
}
const modo = process.argv[3] || 'todo';
for (const tema of ['oscuro', 'claro']) {
  if (modo === 'todo' || modo === 'antes') { const { ctx, p } = await abrir(tema, '3d'); await p.screenshot({ path: `${OUT}/antes-${tema}.jpg`, quality: 85 }); await ctx.close(); }
  if (modo === 'todo' || modo === 'despues') {
    const { ctx, p } = await abrir(tema, 'torre');
    await p.screenshot({ path: `${OUT}/despues-torre-${tema}.jpg`, quality: 85 });
    await p.locator('.of-torre__et', { hasText: 'Anuncios de video' }).click();
    await p.waitForTimeout(1500);
    await p.screenshot({ path: `${OUT}/despues-piso-${tema}.jpg`, quality: 85 });
    {
      await p.locator('.of-torre__pu').first().click({ force: true }); await p.waitForTimeout(1200);
      await p.screenshot({ path: `${OUT}/despues-agente-${tema}.jpg`, quality: 85 });
    }
    await ctx.close();
  }
}
await b.close();
