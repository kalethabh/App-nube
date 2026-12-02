// Capturas de la fase 2 (sistema de diseño): Inicio, Nuevo anuncio y #/componentes, en oscuro y claro, a 1440 y 1280.
//   ANUNCIOS_MODO_PRUEBA=1 PUERTO=4471 node app/server/index.js   (en otra terminal)
//   node diseno/herramientas/capturar-fase2.cjs <antes|despues>
// Los temas: «antes» usa el predeterminado de entonces (juego) y su claro; «despues», oscuro y claro.
const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');

const fase = process.argv[2] || 'despues';
const PUERTO = process.env.PUERTO_PANTALLAS || '4471';
const SALIDA = path.join(__dirname, '..', 'capturas', 'fase-2', fase);
const PANTALLAS = [
  ['inicio', '/inicio'],
  ['nuevo-anuncio', '/nuevo'],
  ['componentes', '/componentes'],
];
const TEMAS = fase === 'antes' ? [['oscuro', 'juego'], ['claro', 'claro']] : [['oscuro', 'oscuro'], ['claro', 'claro']];
const ANCHOS = [1440, 1280];

(async () => {
  fs.mkdirSync(SALIDA, { recursive: true });
  const b = await chromium.launch();
  let mal = 0;
  for (const [nombreTema, tema] of TEMAS) {
    for (const ancho of ANCHOS) {
      const ctx = await b.newContext({ viewport: { width: ancho, height: 900 }, deviceScaleFactor: 1 });
      await ctx.addInitScript((t) => {
        localStorage.setItem('kads:tema', t);
        localStorage.setItem('kads:tema-juego', '1');
      }, tema);
      for (const [nombre, ruta] of PANTALLAS) {
        const p = await ctx.newPage();
        const errores = [];
        p.on('pageerror', (e) => errores.push(String(e).slice(0, 200)));
        await p.goto(`http://127.0.0.1:${PUERTO}/#${ruta}`, { waitUntil: 'load' });
        await p.waitForTimeout(2500);
        // la bienvenida de la primera vez tapa la pantalla: se cierra con «Ahora no»
        const ahoraNo = p.getByRole('button', { name: 'Ahora no' });
        if (await ahoraNo.count()) {
          await ahoraNo.first().click();
          await p.waitForTimeout(800);
        }
        const archivo = path.join(SALIDA, `${nombre}-${nombreTema}-${ancho}.jpg`);
        await p.screenshot({ path: archivo, fullPage: nombre === 'componentes', type: 'jpeg', quality: 82 });
        const roto = await p.getByText('Esta pantalla tuvo un problema').count();
        if (roto || errores.length) mal++;
        console.log(`${roto || errores.length ? 'MAL' : 'OK '} ${nombre} ${nombreTema} ${ancho} ${errores.join(' | ')}`);
        await p.close();
      }
      await ctx.close();
    }
  }
  await b.close();
  process.exit(mal ? 1 : 0);
})();
