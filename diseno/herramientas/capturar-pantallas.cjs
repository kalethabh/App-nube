// Capturas de las pantallas de la app en modo prueba, en oscuro (tema «juego», el predeterminado) y claro.
//   ANUNCIOS_MODO_PRUEBA=1 PUERTO=4471 node app/server/index.js        (en otra terminal)
//   node diseno/herramientas/capturar-pantallas.cjs <carpeta-salida> [rutas…]   (por defecto diseno/capturas/antes y todas)
//   PUERTO_PANTALLAS=4471 cambia el puerto; PLAYWRIGHT_CHROME=<ruta> usa otro Chrome
const path = require('node:path');
const fs = require('node:fs');
const { chromium } = require(path.join(__dirname, '../../app/node_modules/playwright-core'));

const TODAS = ['/inicio', '/oficina', '/productos', '/embudo-whatsapp', '/landings', '/shopify', '/sep', '/tablero', '/nuevo', '/imagenes', '/imagenes/nuevo', '/investigacion', '/inspiracion', '/anuncios', '/editor', '/biblioteca', '/ajustes', '/aprendizajes'];
const RUTAS = process.argv.length > 3 ? process.argv.slice(3) : TODAS;
const TEMAS = { oscuro: process.env.TEMA_OSCURO || 'oscuro', claro: 'claro' }; // (2026-12-02) sin tema «juego»; TEMA_OSCURO=juego simula a quien lo tenía guardado
const PUERTO = process.env.PUERTO_PANTALLAS || '4471';
const SALIDA = path.resolve(process.argv[2] || path.join(__dirname, '../capturas/antes'));
const ALTO_MAX = 2200;

(async () => {
  fs.mkdirSync(SALIDA, { recursive: true });
  const b = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROME || '/usr/bin/google-chrome' });
  let mal = 0;
  for (const [nombre, tema] of Object.entries(TEMAS)) {
    for (const ruta of RUTAS) {
      const ctx = await b.newContext({ viewport: { width: 1440, height: 900 } });
      await ctx.addInitScript((t) => { localStorage.setItem('kads:tema', t); }, tema);
      const p = await ctx.newPage();
      const errores = [];
      p.on('pageerror', (e) => errores.push(String(e).slice(0, 160)));
      await p.goto(`http://127.0.0.1:${PUERTO}/#${ruta}`, { waitUntil: 'load' });
      await p.waitForTimeout(ruta === '/oficina' ? 4000 : 1800);
      // El aviso de actualización y la bienvenida aparecen un poco después de cargar: se cierran («Después», «Ahora no»)
      const despues = p.locator('.actualizaciones-modal').getByRole('button', { name: 'Después', exact: true });
      if (await despues.waitFor({ state: 'visible', timeout: 1500 }).then(() => true, () => false)) await despues.click().catch(() => p.keyboard.press('Escape'));
      const ahoraNo = p.getByRole('button', { name: 'Ahora no', exact: true }).first();
      if (await ahoraNo.waitFor({ state: 'visible', timeout: 3000 }).then(() => true, () => false)) {
        await ahoraNo.click({ timeout: 3000 }).catch(() => p.keyboard.press('Escape'));
      }
      await p.waitForTimeout(500);
      const alto = await p.evaluate(() => Math.max(document.documentElement.scrollHeight, document.body.scrollHeight));
      const archivo = path.join(SALIDA, `${nombre}${ruta.replace(/\//g, '-')}.jpg`);
      // Se agranda la ventana al alto de la página (hasta ALTO_MAX) para que el menú lateral fijo no se corte
      await p.setViewportSize({ width: 1440, height: Math.min(Math.max(alto, 900), ALTO_MAX) });
      await p.waitForTimeout(400);
      await p.screenshot({ path: archivo, type: 'jpeg', quality: 62 });
      const roto = await p.getByText('Esta pantalla tuvo un problema').count();
      if (roto || errores.length) mal++;
      console.log(`${roto || errores.length ? 'MAL' : 'OK '} ${nombre} ${ruta} ${errores.join(' | ')}`);
      await ctx.close();
    }
  }
  await b.close();
  process.exit(mal ? 1 : 0);
})();
