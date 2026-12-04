// Revisión del sistema de diseño (marca «Gala», 2026-12-04; antes «Corte») sin producir anuncios. Usa la app en modo prueba.
//   ANUNCIOS_MODO_PRUEBA=1 PUERTO=4471 node app/server/index.js     (en otra terminal)
//   NODE_PATH=<paquetes con playwright> PUERTO_PANTALLAS=4471 PLAYWRIGHT_CHROME=<opcional> node app/herramientas/probar-diseno.cjs
// Reemplaza a probar-diseno-juego.cjs (el tema «juego» se retiró).
const { chromium } = require('playwright');
const assert = require('node:assert/strict');

const base = `http://127.0.0.1:${process.env.PUERTO_PANTALLAS || 4471}`;
const rutas = ['/inicio', '/oficina', '/nuevo', '/estilos', '/imagenes', '/imagenes/nuevo', '/investigacion', '/productos', '/tablero', '/anuncios', '/editor', '/biblioteca', '/carpetas', '/landings', '/sep', '/shopify', '/saldo', '/aprendizajes', '/ajustes', '/ajustes?seccion=apariencia', '/usuarios', '/perfil', '/componentes'];
const px = (v) => parseFloat(v) || 0;
let fallas = 0;
const ok = (m) => console.log(`OK  ${m}`);
const mal = (m, e) => { fallas++; console.log(`MAL ${m}: ${String(e.message || e).split('\n')[0]}`); };

// Cierra lo que aparece encima al abrir: el aviso de actualización («Después») y la bienvenida («Ahora no»)
async function cerrarBienvenida(p) {
  const despues = p.locator('.actualizaciones-modal').getByRole('button', { name: 'Después', exact: true });
  if (await despues.waitFor({ state: 'visible', timeout: 1500 }).then(() => true, () => false)) await despues.click().catch(() => p.keyboard.press('Escape'));
  const ahoraNo = p.getByRole('button', { name: 'Ahora no', exact: true }).first();
  if (await ahoraNo.waitFor({ state: 'visible', timeout: 2500 }).then(() => true, () => false)) await ahoraNo.click().catch(() => p.keyboard.press('Escape'));
}

(async () => {
  const browser = await chromium.launch({ headless: true, ...(process.env.PLAYWRIGHT_CHROME ? { executablePath: process.env.PLAYWRIGHT_CHROME } : {}) });
  try {
    // 1. Todas las pantallas abren en los dos temas, sin errores ni restos de la Ciudad creativa
    for (const tema of ['oscuro', 'claro']) {
      const ctx = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
      await ctx.addInitScript((t) => localStorage.setItem('kads:tema', t), tema);
      const p = await ctx.newPage();
      const errores = [];
      const pedidos = [];
      p.on('pageerror', (e) => errores.push(String(e)));
      p.on('request', (r) => pedidos.push(r.url()));
      for (const ruta of rutas) {
        try {
          await p.goto(`${base}/#${ruta}`);
          await p.waitForTimeout(ruta === '/oficina' ? 3000 : 700);
          await cerrarBienvenida(p);
          assert.equal(await p.getByText('Esta pantalla tuvo un problema', { exact: true }).count(), 0, 'pantalla rota');
          assert.equal(await p.locator('html').getAttribute('data-tema'), tema); // #/editor sin anuncio es la lista (el editor de un anuncio sí se fuerza a oscuro)
          assert.equal(await p.locator('.ciudad-portada, .ciudad-mision').count(), 0, 'queda la portada de la Ciudad');
          assert.deepEqual(errores, []);
          ok(`${tema} ${ruta}`);
        } catch (e) { mal(`${tema} ${ruta}`, e); errores.length = 0; }
      }
      try {
        assert.ok(!pedidos.some((u) => /ciudad-creativa|tema-juego/.test(u)), 'se pidió un archivo de la Ciudad');
        ok(`${tema}: no se pide ningún archivo de la Ciudad creativa`);
      } catch (e) { mal(`${tema} archivos`, e); }
      await ctx.close();
    }

    // 2. Quien tenía el tema «juego» (o un valor raro) pasa a oscuro sin error
    for (const viejo of ['juego', 'neon-raro']) {
      const ctx = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
      await ctx.addInitScript((v) => { if (!sessionStorage.getItem('listo')) { localStorage.setItem('kads:tema', v); localStorage.setItem('kads:tema-juego', '1'); sessionStorage.setItem('listo', '1'); } }, viejo);
      const p = await ctx.newPage();
      const errores = [];
      p.on('pageerror', (e) => errores.push(String(e)));
      try {
        await p.goto(`${base}/#/inicio`);
        await p.waitForTimeout(800);
        assert.equal(await p.locator('html').getAttribute('data-tema'), 'oscuro');
        assert.equal(await p.evaluate(() => localStorage.getItem('kads:tema')), 'oscuro');
        assert.equal(await p.evaluate(() => localStorage.getItem('kads:tema-juego')), null);
        await p.reload();
        await p.waitForTimeout(500);
        assert.equal(await p.locator('html').getAttribute('data-tema'), 'oscuro');
        assert.deepEqual(errores, []);
        ok(`tema guardado «${viejo}» → oscuro, sin error`);
      } catch (e) { mal(`migración ${viejo}`, e); }
      await ctx.close();
    }

    // 3. Predeterminado, automático, Apariencia y el botón de tema
    {
      const ctx = await browser.newContext({ viewport: { width: 1440, height: 1000 }, colorScheme: 'light' });
      const p = await ctx.newPage();
      try {
        await p.goto(`${base}/#/inicio`);
        await p.waitForTimeout(600);
        assert.equal(await p.locator('html').getAttribute('data-tema'), 'oscuro', 'sin nada guardado, el oscuro es el predeterminado');
        await cerrarBienvenida(p);
        await p.goto(`${base}/#/ajustes?seccion=apariencia`);
        await p.waitForTimeout(800);
        await cerrarBienvenida(p);
        const opciones = await p.locator('.apariencia [role="radio"]').allTextContents();
        assert.equal(opciones.length, 3, `opciones: ${opciones.join(' | ')}`);
        assert.ok(!opciones.join(' ').match(/Ciudad|Juego/i), 'queda la opción de la Ciudad');
        await p.locator('.apariencia [role="radio"]', { hasText: 'Automático' }).click();
        await p.waitForTimeout(300);
        assert.equal(await p.locator('html').getAttribute('data-tema'), 'claro', 'automático con el computador en claro');
        await p.locator('.apariencia [role="radio"]', { hasText: 'Oscuro' }).click();
        await p.waitForTimeout(300);
        await p.getByRole('button', { name: 'Cambiar a modo claro' }).click();
        await p.waitForTimeout(300);
        assert.equal(await p.locator('html').getAttribute('data-tema'), 'claro');
        await p.getByRole('button', { name: 'Cambiar a modo oscuro' }).click();
        await p.waitForTimeout(300);
        assert.equal(await p.locator('html').getAttribute('data-tema'), 'oscuro');
        ok('oscuro predeterminado, Apariencia con 3 opciones, automático y botón de tema');
      } catch (e) { mal('temas', e); }
      await ctx.close();
    }

    // 4. Fuentes, esquinas, tamaño táctil y movimiento en el catálogo
    {
      const ctx = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
      const p = await ctx.newPage();
      try {
        await p.goto(`${base}/#/componentes`);
        await p.waitForTimeout(1200);
        await cerrarBienvenida(p);
        await p.evaluate(() => document.fonts.ready);
        const fuentes = await p.evaluate(() => [...document.fonts].filter((f) => f.status === 'loaded').map((f) => f.family.replace(/["']/g, '')));
        for (const f of ['Jost Variable', 'Bodoni Moda Variable']) assert.ok(fuentes.includes(f), `no cargó ${f}`);
        assert.match(await p.evaluate(() => getComputedStyle(document.body).fontFamily), /^"?Jost Variable/);
        assert.match(await p.locator('.cabecera-pagina__titulo, h1').first().evaluate((e) => getComputedStyle(e).fontFamily), /^"?Bodoni Moda Variable/);
        ok('fuentes: Jost en la interfaz y Bodoni Moda en los títulos');

        // Cada ficha de tokens.css existe de verdad en los dos temas (un comentario mal cerrado las borra sin avisar)
        const nombresFichas = [...new Set([...require('node:fs').readFileSync(require('node:path').join(__dirname, '../src/estilos/tokens.css'), 'utf8').matchAll(/^\s*(--[a-z0-9-]+)\s*:/gim)].map((m) => m[1]))];
        for (const tema of ['oscuro', 'claro']) {
          const faltan = await p.evaluate(([t, n]) => { document.documentElement.dataset.tema = t; const c = getComputedStyle(document.documentElement); return n.filter((x) => !c.getPropertyValue(x).trim()); }, [tema, nombresFichas]);
          assert.deepStrictEqual(faltan, [], `fichas sin valor en ${tema}: ${faltan.join(', ')}`);
        }
        ok(`fichas: las ${nombresFichas.length} de tokens.css tienen valor en oscuro y en claro`);

        const radios = await p.$$eval('.boton, .tarjeta, .campo__entrada, .chip, .insignia, .modal__caja, .pestanas__item', (els) => els.map((e) => [e.className.split(' ')[0], getComputedStyle(e).borderTopLeftRadius]));
        const grandes = radios.filter(([, r]) => parseFloat(r) > 2);
        assert.deepEqual(grandes, [], 'esquinas de más de 2 px (Gala es recta)');
        assert.equal(await p.locator('.punto').first().evaluate((e) => getComputedStyle(e).borderTopLeftRadius), '50%');
        ok(`esquinas: ${radios.length} piezas con 2 px o menos; los puntos de estado, redondos`);

        const bajos = await p.$$eval('.pagina .boton', (els) => els.filter((e) => e.offsetParent).map((e) => {
          const r = e.getBoundingClientRect();
          const extra = getComputedStyle(e, '::before');
          const alto = extra.content !== 'none' && extra.position === 'absolute' ? Math.max(r.height, r.height - parseFloat(extra.top) - parseFloat(extra.bottom)) : r.height;
          return [e.textContent.trim().slice(0, 20), Math.round(alto)];
        }).filter(([, a]) => a < 44));
        assert.deepEqual(bajos, [], 'botones con zona de toque de menos de 44 px');
        ok('todos los botones del catálogo se tocan en 44 px o más');

        const primario = p.locator('.boton--primario').first();
        const antes = await primario.evaluate((e) => getComputedStyle(e).backgroundColor);
        await primario.hover();
        await p.waitForTimeout(500);
        const luego = await primario.evaluate((e) => getComputedStyle(e).backgroundColor);
        assert.notEqual(antes, luego, 'el botón principal no responde al pasar el mouse');
        assert.notEqual(await p.locator('.punto--latido').first().evaluate((e) => getComputedStyle(e, '::before').animationName), 'none');
        ok('movimiento: el botón principal cambia de fondo al pasar el mouse y el punto en vivo late');
      } catch (e) { mal('catálogo', e); }
      await ctx.close();
    }

    // 4b. Regla de Gala: Bodoni Moda solo en títulos y cifras grandes (20 px o más), nunca en botones, tablas ni menú
    {
      const ctx = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
      const p = await ctx.newPage();
      try {
        const malos = [];
        for (const ruta of ['/componentes', '/inicio', '/nuevo', '/estilos', '/investigacion', '/anuncios', '/productos', '/imagenes', '/ajustes']) {
          await p.goto(`${base}/#${ruta}`);
          await p.waitForTimeout(1200);
          await cerrarBienvenida(p);
          const lista = await p.evaluate(() => {
            const fuera = [];
            for (const e of document.querySelectorAll('body *')) {
              if (!e.offsetParent || e.closest('[data-tema="oscuro"].editor, svg, canvas')) continue;
              const propio = [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
              if (!propio) continue;
              const cs = getComputedStyle(e);
              if (!/Bodoni/i.test(cs.fontFamily.split(',')[0])) continue;
              const chico = parseFloat(cs.fontSize) < 20;
              const prohibido = e.closest('button, .boton, table, nav, .menu, .chip, .insignia, label');
              if (chico || prohibido) fuera.push(`${e.tagName.toLowerCase()}.${String(e.className).split(' ')[0]} ${Math.round(parseFloat(cs.fontSize))}px «${e.textContent.trim().slice(0, 24)}»`);
            }
            return fuera;
          });
          for (const x of lista) malos.push(`${ruta}: ${x}`);
        }
        assert.deepEqual(malos, [], 'Bodoni Moda en texto chico, botones, tablas o menú');
        ok('Bodoni Moda solo en títulos y cifras de 20 px o más (9 pantallas)');
      } catch (e) { mal('regla de letras de Gala', e); }
      await ctx.close();
    }

    // 5. Con «reducir movimiento» nada queda invisible
    {
      const ctx = await browser.newContext({ viewport: { width: 1440, height: 1000 }, reducedMotion: 'reduce' });
      const p = await ctx.newPage();
      try {
        await p.goto(`${base}/#/componentes`);
        await p.waitForTimeout(700);
        const opac = await p.$$eval('.escalonado > *', (els) => els.map((e) => getComputedStyle(e).opacity));
        assert.ok(opac.length > 0 && opac.every((o) => o === '1'), `entrada escalonada: ${opac.join(',')}`);
        assert.equal(await p.locator('.punto--latido').first().evaluate((e) => getComputedStyle(e, '::before').animationName), 'none');
        ok('reducir movimiento: todo visible y el punto en vivo quieto');
      } catch (e) { mal('reducir movimiento', e); }
      await ctx.close();
    }
  } finally {
    await browser.close();
  }
  console.log(fallas ? `\n${fallas} fallas` : '\nTodo bien');
  process.exit(fallas ? 1 : 0);
})();
