// Prueba las maquetas de las direcciones A, B y C y guarda sus capturas en propuestas/<letra>/capturas/.
//   node diseno/herramientas/probar-maquetas.cjs            (todas)  ·  node diseno/herramientas/probar-maquetas.cjs B
//   SIN_CAPTURAS=1 prueba sin reescribir las capturas.
// Comprueba: sin errores en la consola, las dos fuentes cargadas, las 3 pantallas, el cambio de tema, que cada
// animación se mueva y que con «reducir movimiento» todo quede visible.
const path = require('node:path');
const fs = require('node:fs');
const assert = require('node:assert/strict');
const { chromium } = require(path.join(__dirname, '../../app/node_modules/playwright-core'));

const PROPUESTAS = path.join(__dirname, '../propuestas');
const LETRAS = process.argv[2] ? process.argv[2].split(',') : ['A', 'B', 'C'];
const FAMILIAS = { A: ['Bricolage Grotesque', 'Geist'], B: ['Fraunces', 'Instrument Sans'], C: ['Unbounded', 'Onest'] };
const CAPTURAS = [['oscuro', 'inicio', 'inicio'], ['oscuro', 'nuevo', 'nuevo-anuncio'], ['oscuro', 'imagenes', 'anuncios-imagen'], ['claro', 'inicio', 'inicio-claro'], ['claro', 'nuevo', 'nuevo-anuncio-claro'], ['claro', 'imagenes', 'anuncios-imagen-claro']];
const url = (l, q, h) => `file://${path.join(PROPUESTAS, l, 'maqueta.html')}?${q}#${h}`;
const transformDe = (p, sel, pseudo = null) => p.evaluate(([s, ps]) => getComputedStyle(document.querySelector(s), ps).transform, [sel, pseudo]);

(async () => {
  const b = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROME || '/usr/bin/google-chrome' });
  let fallas = 0;
  const ok = (msg) => console.log(`OK  ${msg}`);
  const mal = (msg, e) => { fallas++; console.log(`MAL ${msg}: ${e.message.split('\n')[0]}`); };
  for (const L of LETRAS) {
    const dirCapturas = path.join(PROPUESTAS, L, 'capturas');
    fs.mkdirSync(dirCapturas, { recursive: true });
    // 1. Pantallas, fuentes, errores y capturas
    for (const [tema, pantalla, nombre] of CAPTURAS) {
      const p = await b.newPage({ viewport: { width: 1440, height: 960 } });
      const errores = [];
      p.on('pageerror', (e) => errores.push(String(e)));
      p.on('console', (m) => { if (m.type() === 'error') errores.push(m.text()); });
      p.on('requestfailed', (r) => errores.push(`no cargó ${r.url().slice(0, 80)}`));
      try {
        await p.goto(url(L, `tema=${tema}&captura=1`, pantalla));
        await p.evaluate(() => document.fonts.ready);
        await p.waitForTimeout(1500);
        const cargadas = await p.evaluate(() => [...document.fonts].filter((f) => f.status === 'loaded').map((f) => f.family));
        for (const fam of FAMILIAS[L]) assert.ok(cargadas.includes(fam), `falta la fuente ${fam}`);
        assert.equal(await p.locator(`.pantalla--activa[data-pantalla="${pantalla}"]`).count(), 1, 'la pantalla no se abrió');
        assert.equal(await p.locator('html').getAttribute('data-tema'), tema);
        const desbordes = await p.$$eval('.pantalla--activa .crear__principal, .pantalla--activa .estilos, .pantalla--activa .cifras, .pantalla--activa .caminos, .pantalla--activa .modos', (els) => els.filter((e) => { const der = e.getBoundingClientRect().right; return [...e.querySelectorAll('*')].some((c) => !c.closest('.esquina') && c.getBoundingClientRect().right > der + 1); }).map((e) => e.className)); // las esquinas de «Encuadre» esperan fuera a propósito
        assert.deepEqual(desbordes, [], 'contenido que se sale de su columna');
        const alto = await p.evaluate(() => document.documentElement.scrollHeight);
        await p.setViewportSize({ width: 1440, height: Math.max(960, alto) });
        await p.waitForTimeout(300);
        // Todo lo que se toca mide al menos 44 px de alto (y de ancho los botones de solo icono)
        const chicos = await p.$$eval('.pantalla--activa a, .pantalla--activa button, .lateral a, .barra-arriba button', (els) => els.filter((e) => e.offsetParent && !e.closest('.mini-ficha') && !e.matches('.tarjeta--camino, .estilo, .modo, .mini-ficha')).map((e) => [e.textContent.trim().slice(0, 24) || e.getAttribute('aria-label'), Math.round(e.getBoundingClientRect().height)]).filter(([, h]) => h < 44));
        assert.deepEqual(chicos, [], 'objetivos de menos de 44 px');
        if (!process.env.SIN_CAPTURAS) await p.screenshot({ path: path.join(dirCapturas, `${nombre}.png`) });
        assert.deepEqual(errores, []);
        ok(`${L} ${tema} ${pantalla} (fuentes ${FAMILIAS[L].join(' + ')})`);
      } catch (e) { mal(`${L} ${tema} ${pantalla}`, e); }
      await p.close();
    }
    // 2. Cambio de tema y navegación
    {
      const p = await b.newPage({ viewport: { width: 1440, height: 960 } });
      try {
        await p.goto(url(L, '', 'inicio'));
        await p.click('#cambiar-tema');
        assert.equal(await p.locator('html').getAttribute('data-tema'), 'claro');
        await p.click('.nav__item[data-destino="imagenes"]');
        await p.waitForTimeout(400);
        assert.equal(await p.locator('.pantalla--activa').getAttribute('data-pantalla'), 'imagenes');
        assert.equal(await p.locator('.nav__item--activo').getAttribute('aria-current'), 'page');
        ok(`${L} cambia de tema y de pantalla`);
      } catch (e) { mal(`${L} tema y navegación`, e); }
      await p.close();
    }
    // 3. Las animaciones se mueven
    {
      const p = await b.newPage({ viewport: { width: 1440, height: 960 } });
      try {
        await p.goto(url(L, 'captura=1', 'inicio'));
        await p.waitForTimeout(100);
        const alEntrar = await p.evaluate(() => getComputedStyle(document.querySelector('.pantalla--activa .cifra')).opacity);
        await p.waitForTimeout(1200);
        const despues = await p.evaluate(() => getComputedStyle(document.querySelector('.pantalla--activa .cifra')).opacity);
        assert.ok(Number(alEntrar) < 1 && Number(despues) === 1, `entrada: ${alEntrar} → ${despues}`);
        const barra = await transformDe(p, '.barra > span', '::after');
        assert.notEqual(barra, 'none', 'el brillo de la barra no se mueve');
        if (L === 'A') {
          const antes = await transformDe(p, '.cabecera .boton--principal', '::after');
          await p.hover('.cabecera .boton--principal');
          await p.waitForTimeout(500);
          const luego = await transformDe(p, '.cabecera .boton--principal', '::after');
          assert.notEqual(antes, luego, 'el barrido no cambió');
        }
        if (L === 'B') {
          const sub = await transformDe(p, '.subrayado svg');
          assert.ok(sub === 'none' || sub === 'matrix(1, 0, 0, 1, 0, 0)', `subrayado sin terminar: ${sub}`);
          await p.hover('.tarjeta--camino');
          await p.waitForTimeout(450);
          assert.match(await transformDe(p, '.tarjeta--camino'), /matrix\(1, 0, 0, 1, 0, -4\)/);
        }
        if (L === 'C') {
          const valores = await p.$$eval('.pantalla--activa .cifra__valor', (els) => els.map((e) => e.textContent.replace(/\u00a0/g, ' ')));
          assert.deepEqual(valores, ['18', '64', '3', 'US$ 117,53']);
          const digitos = await p.$$eval('.pantalla--activa .digito', (els) => els.map((e) => getComputedStyle(e).transform));
          assert.ok(digitos.length > 0 && digitos.every((t) => t === 'none'), 'los dígitos no llegaron a su lugar');
          assert.notEqual(await transformDe(p, '.cabecera ~ * .vivo__punto, .vivo__punto', '::before'), 'none');
          await p.hover('.tarjeta--camino');
          await p.waitForTimeout(400);
          assert.equal(await transformDe(p, '.tarjeta--camino .esquina--ai'), 'matrix(1, 0, 0, 1, 0, 0)');
        }
        ok(`${L} las 3 animaciones se mueven`);
      } catch (e) { mal(`${L} animaciones`, e); }
      await p.close();
    }
    // 4. Con «reducir movimiento» todo queda visible y quieto
    {
      const ctx = await b.newContext({ viewport: { width: 1440, height: 960 }, reducedMotion: 'reduce' });
      const p = await ctx.newPage();
      try {
        await p.goto(url(L, 'captura=1', 'inicio'));
        await p.waitForTimeout(300);
        const opacidades = await p.$$eval('.pantalla--activa .aparece', (els) => els.map((e) => getComputedStyle(e).opacity));
        assert.ok(opacidades.every((o) => o === '1'), 'hay bloques invisibles');
        ok(`${L} con reducir movimiento todo se ve`);
      } catch (e) { mal(`${L} reducir movimiento`, e); }
      await ctx.close();
    }
  }
  await b.close();
  console.log(fallas ? `\n${fallas} fallas` : '\nTodo bien');
  process.exit(fallas ? 1 : 0);
})();
