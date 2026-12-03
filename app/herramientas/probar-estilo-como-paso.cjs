// El estilo como paso 2 de Nuevo anuncio (2026-12-02, AG-video-creativo). Modo prueba, sin gastar:
//   ANUNCIOS_MODO_PRUEBA=1 PUERTO=4471 node app/server/index.js     (en otra terminal)
//   NODE_PATH=<paquetes con playwright> PUERTO_PANTALLAS=4471 node app/herramientas/probar-estilo-como-paso.cjs
// Usa el producto de prueba `vitaldrops-d183` (o el de PRODUCTO_PRUEBA). Comprueba: el enlace viejo a #/estilos lleva
// al paso de estilo, no hay pestaña «Estilos», 3 pasos arriba, un solo botón lima, elegir y volver sin perder nada,
// el subestilo desde el detalle, Clonar, Sketch y Agregar desde el paso 2.
const { chromium } = require('playwright');
const base = `http://127.0.0.1:${process.env.PUERTO_PANTALLAS || 4471}`;
const PRODUCTO = process.env.PRODUCTO_PRUEBA || 'vitaldrops-d183';
let fallas = 0;
const ok = (c, m, x) => { console.log(`${c ? 'OK ' : 'MAL'} ${m}${c ? '' : ' ' + JSON.stringify(x ?? '')}`); if (!c) fallas++; };
const limas = (p) => p.locator('main .boton--primario:visible').count();
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 1440, height: 1000 } });
  const p = await ctx.newPage();
  const errs = []; p.on('pageerror', (e) => errs.push(String(e)));
  const cerrar = async () => { for (const t of ['Después', 'Ahora no']) { const x = p.getByRole('button', { name: t, exact: true }).first(); if (await x.isVisible().catch(() => false)) await x.click().catch(() => {}); } };
  // 1. enlace viejo
  await p.goto(`${base}/#/estilos?estilo=crochet`); await p.waitForTimeout(2500); await cerrar();
  ok(/#\/nuevo\?paso=estilo&estilo=crochet$/.test(p.url()), 'El enlace viejo #/estilos?estilo=crochet lleva al paso de estilo', p.url());
  ok(await p.locator('.eg').count() === 1, 'Se ve la galería de estilos');
  ok(await p.locator('.eg-tarjeta--sel').count() === 1 && /Crochet/.test(await p.locator('.eg-tarjeta--sel').innerText()), 'Crochet viene marcado');
  ok(await p.getByRole('tab', { name: 'Estilos' }).count() + await p.locator('.pestanas >> text=Estilos').count() === 0, 'Ya no hay pestaña «Estilos»');
  ok(await limas(p) === 1, 'Un solo botón lima en el paso 2 sin producto', await limas(p));
  await p.goto(`${base}/#/estilos`); await p.waitForTimeout(1500);
  ok(/#\/nuevo\?paso=estilo$/.test(p.url()), 'El enlace viejo #/estilos lleva al paso de estilo', p.url());
  // 2. #/nuevo abre el paso 1 directo
  await p.goto(`${base}/#/inicio`); await p.waitForTimeout(800);
  await p.goto(`${base}/#/nuevo`); await p.waitForTimeout(2500); await cerrar();
  for (let i = 0; i < 5 && await p.locator('.modal-velo').count(); i++) { await cerrar(); await p.keyboard.press('Escape'); await p.waitForTimeout(500); }
  await p.locator('main').getByRole('link', { name: 'Crear anuncio de video' }).first().click(); await p.waitForTimeout(2500);
  ok(await p.locator('.nv-form').count() === 1, '«Crear anuncio de video» abre directo el paso 1 (Tu producto)');
  ok(await p.locator('.nv-paso').count() === 3, 'Arriba se ven 3 pasos', await p.locator('.nv-paso').count());
  ok(await limas(p) === 1, 'Un solo botón lima en el paso 1', await limas(p));
  // sin producto: ir al estilo, elegir, volver al paso 1 y otra vez al 2 (qa: antes caía en las carpetas)
  await p.locator('.nv-pasos button', { hasText: 'Estilo' }).click(); await p.waitForTimeout(1500);
  await p.locator('.eg-tarjeta', { hasText: 'Claymation' }).locator('.miniatura').first().click(); await p.waitForTimeout(300);
  await p.locator('.nv-pasos button', { hasText: 'Tu producto' }).click(); await p.waitForTimeout(1200);
  ok(await p.locator('.nv-form').count() === 1, 'Sin producto, volver al paso 1 deja el formulario (no las carpetas)', p.url());
  await p.locator('.nv-pasos button', { hasText: 'Estilo' }).click(); await p.waitForTimeout(1200);
  ok(await p.locator('.eg-tarjeta--sel', { hasText: 'Claymation' }).count() === 1, 'Sin producto, lo elegido se queda al ir y volver');
  await p.goto(`${base}/#/estilos`); await p.waitForTimeout(2500);
  await p.locator('.eg-tarjeta', { hasText: 'Crochet' }).locator('.miniatura').first().click(); await p.waitForTimeout(300);
  await p.getByRole('button', { name: 'Siguiente: tu producto' }).click(); await p.waitForTimeout(1200);
  ok(await p.locator('.nv-form').count() === 1, 'Desde el enlace viejo, «Siguiente: tu producto» abre el formulario', p.url());
  await p.locator('.nv-pasos button', { hasText: 'Estilo' }).click(); await p.waitForTimeout(1200);
  ok(await p.locator('.eg-tarjeta--sel', { hasText: 'Crochet' }).count() === 1, 'Y Crochet sigue elegido al volver');
  // 3. con producto: elegir, volver y seguir
  await p.goto(`${base}/#/nuevo?producto=${PRODUCTO}&paso=estilo`); await p.waitForTimeout(3000); await cerrar();
  const clay = p.locator('.eg-tarjeta', { hasText: 'Claymation' }).locator('.miniatura').first();
  await clay.click(); await p.waitForTimeout(300);
  ok(await p.locator('.eg-tarjeta--sel', { hasText: 'Claymation' }).count() === 1, 'Tocar Claymation lo elige');
  ok(await limas(p) === 1, 'Un solo botón lima en el paso 2', await limas(p));
  // subestilo desde el detalle (Skeleton)
  await p.locator('.eg-tarjeta', { hasText: 'Esqueleto' }).locator('.eg-ver').first().click(); await p.waitForTimeout(500);
  const sub = p.locator('.modal .eg-sub').nth(1);
  const nombreSub = (await sub.innerText()).trim();
  await sub.click(); await p.waitForTimeout(300);
  ok(await p.locator('.modal .eg-sub[aria-checked="true"]').innerText().then((t) => t.trim()) === nombreSub, 'El subestilo se elige desde el detalle', nombreSub);
  await p.keyboard.press('Escape'); await p.waitForTimeout(300);
  ok(await p.locator('.eg-tarjeta--sel', { hasText: 'Esqueleto' }).count() === 1, 'Elegir un subestilo marca el estilo');
  // volver al paso 1 y otra vez al 2: lo elegido se queda
  await p.getByRole('button', { name: /Tu producto/ }).last().click(); await p.waitForTimeout(800);
  ok(await p.locator('.nv-form').count() === 1, 'Vuelve al paso 1');
  await p.locator('.nv-pasos button', { hasText: 'Estilo' }).click(); await p.waitForTimeout(1200);
  ok(await p.locator('.eg-tarjeta--sel', { hasText: 'Claymation' }).count() === 1 && await p.locator('.eg-tarjeta--sel', { hasText: 'Esqueleto' }).count() === 1, 'Al volver al paso 2 siguen Claymation y Esqueleto elegidos');
  // paso 3 (ajustes): el subestilo está puesto
  await p.getByRole('button', { name: 'Siguiente: ajustes' }).click(); await p.waitForTimeout(1200);
  ok(/paso=ajustes/.test(p.url()), 'Siguiente lleva a los ajustes (paso 3)', p.url());
  ok(await p.locator('.nv-paso--activo').innerText().then((t) => /Guion/.test(t)), 'El indicador marca el paso 3');
  ok(await p.locator('.nv-subestilos__item.miniatura--seleccionada', { hasText: nombreSub }).count() === 1, 'En los ajustes queda el subestilo elegido', nombreSub);
  ok(await limas(p) === 1, 'Un solo botón lima en los ajustes (en la barra de abajo)', await limas(p));
  await p.getByRole('button', { name: 'Estilo', exact: false }).filter({ hasText: /^Estilo$/ }).first().click().catch(() => {});
  // 4. especiales
  await p.goto(`${base}/#/nuevo?producto=${PRODUCTO}&paso=estilo`); await p.waitForTimeout(2500);
  await p.locator('.eg-tarjeta', { hasText: 'Clonar un video' }).locator('.miniatura').first().click(); await p.waitForTimeout(500);
  await p.locator('.modal').getByRole('button', { name: 'Subir el video a clonar' }).click(); await p.waitForTimeout(800);
  ok(await p.getByText('El video que quieres clonar').count() > 0, 'Clonar un video vuelve al paso 1 a pedir el video');
  await p.locator('.nv-pasos button', { hasText: 'Estilo' }).click(); await p.waitForTimeout(1200);
  await p.locator('.es2-filtros').getByText('Especiales').click(); await p.waitForTimeout(300);
  await p.locator('.eg-tarjeta', { hasText: 'Sketch de comedia' }).locator('.miniatura').first().click(); await p.waitForTimeout(500);
  await p.locator('.modal').getByRole('button', { name: 'Ir al Sketch de comedia' }).click(); await p.waitForTimeout(1000);
  ok(/#\/sketch$/.test(p.url()), 'El Sketch de comedia se abre desde el paso 2', p.url());
  await p.goto(`${base}/#/nuevo?producto=${PRODUCTO}&paso=estilo`); await p.waitForTimeout(2500);
  await p.locator('.es2-filtros').getByText('Desde tu video').click(); await p.waitForTimeout(300);
  ok(await p.locator('.eg-tarjeta', { hasText: 'Agregar' }).count() === 1, '«Agregar» está en el paso 2');
  ok(errs.length === 0, 'Sin errores en la página', errs);
  console.log(fallas ? `${fallas} fallas` : 'todo bien');
  await b.close();
  process.exit(fallas ? 1 : 0);
})();
