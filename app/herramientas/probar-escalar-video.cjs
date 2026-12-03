// «Escalar este video ganador» (2026-12-03, AG-video-creativo). Modo prueba, sin gastar:
//   ANUNCIOS_MODO_PRUEBA=1 PUERTO=4471 node app/server/index.js     (en otra terminal)
//   NODE_PATH=<paquetes con playwright> PUERTO_PANTALLAS=4471 ANUNCIO_PRUEBA=<slug terminado> node app/herramientas/probar-escalar-video.cjs
// Con CAPTURAS=<carpeta> deja las capturas en oscuro y en claro. Comprueba: la API dice si se puede y el costo por
// variación, un cantado no se escala, el botón está en la entrega, la ventana muestra lo que queda igual, lo que cambia
// en cada variación y el costo (que sigue a la cantidad), y crear deja N anuncios nuevos con su brief (escalar.de) sin
// tocar el brief del original. Al final borra los anuncios de la prueba.
const { chromium } = require('playwright');
const fs = require('node:fs');
const path = require('node:path');
const base = `http://127.0.0.1:${process.env.PUERTO_PANTALLAS || 4471}`;
const RAIZ = path.resolve(__dirname, '..', '..');
const TEMP = path.join(RAIZ, 'temp');
const elegir = () => {
  if (process.env.ANUNCIO_PRUEBA) return process.env.ANUNCIO_PRUEBA;
  for (const s of fs.readdirSync(TEMP).sort().reverse()) {
    const b = (() => { try { return JSON.parse(fs.readFileSync(path.join(TEMP, s, 'app', 'brief.json'), 'utf8')); } catch { return null; } })();
    if (b?.estilo && !['musical', 'historias-musicales'].includes(b.estilo) && b.familia !== 'cambiar-audio' && !b.escalar && fs.existsSync(path.join(TEMP, s, 'manifiesto.json')) && fs.existsSync(path.join(TEMP, s, 'app', 'conductor.json'))) return s;
  }
  return null;
};
const SLUG = elegir();
const CAPTURAS = process.env.CAPTURAS ? path.resolve(process.env.CAPTURAS) : null;
let fallas = 0;
const ok = (c, m, x) => { console.log(`${c ? 'OK ' : 'MAL'} ${m}${c ? '' : ' ' + JSON.stringify(x ?? '')}`); if (!c) fallas++; };
const api = (ruta, op = {}) => fetch(`${base}${ruta}`, { ...op, headers: { Origin: base, 'Content-Type': 'application/json', ...(op.headers || {}) } }).then(async (r) => ({ status: r.status, json: await r.json().catch(() => null) }));

(async () => {
  if (!SLUG) { console.log('MAL No hay un anuncio terminado en temp/ (o pasa ANUNCIO_PRUEBA)'); process.exit(1); }
  console.log(`Anuncio: ${SLUG}`);
  const briefAntes = fs.readFileSync(path.join(TEMP, SLUG, 'app', 'brief.json'), 'utf8');
  const escaladoRuta = path.join(TEMP, SLUG, 'app', 'escalado.json');
  const escaladoAntes = fs.existsSync(escaladoRuta) ? fs.readFileSync(escaladoRuta, 'utf8') : null;
  // 1. la API
  const e = await api(`/api/anuncios/${SLUG}/escalar`);
  ok(e.status === 200 && e.json?.sePuede === true, 'La API dice que este anuncio se puede escalar', e.json);
  ok(e.json?.costo?.disponible === true && e.json.costo.dolares > 0, 'Trae el costo estimado por variación', e.json?.costo);
  ok(Array.isArray(e.json?.ejes) && e.json.ejes.length === e.json.maximo && new Set(e.json.ejes.map((x) => x.lugar)).size === e.json.maximo, 'Cada variación cambia a otro lugar distinto', e.json?.ejes);
  const cantado = fs.readdirSync(TEMP).find((s) => { try { const b = JSON.parse(fs.readFileSync(path.join(TEMP, s, 'app', 'brief.json'), 'utf8')); return (b.familia === 'cambiar-audio' || ['musical', 'historias-musicales'].includes(b.estilo)) && fs.existsSync(path.join(TEMP, s, 'manifiesto.json')); } catch { return false; } });
  if (cantado) {
    const c = await api(`/api/anuncios/${cantado}/escalar`);
    ok(c.json?.sePuede === false && /cantados/.test(c.json?.motivo || ''), 'Un cantado no se escala (su gancho es la canción)', c.json);
    const cp = await api(`/api/anuncios/${cantado}/escalar`, { method: 'POST', body: JSON.stringify({ cuantos: 2 }) });
    ok(cp.status === 409, 'Y la API no lo deja crear', cp.status);
  }
  const malo = await api('/api/anuncios/no-existe-123/escalar', { method: 'POST', body: JSON.stringify({ cuantos: 2 }) });
  ok(malo.status === 409 || malo.status === 404, 'Un anuncio que no existe no se escala', malo.status);

  // 2. la pantalla
  const b = await chromium.launch();
  const creados = [];
  for (const tema of CAPTURAS ? ['oscuro', 'claro'] : ['oscuro']) {
    const ctx = await b.newContext({ viewport: { width: 1440, height: 1000 }, colorScheme: tema === 'claro' ? 'light' : 'dark' });
    await ctx.addInitScript((t) => { try { localStorage.setItem('tema', t); localStorage.setItem('aia-tema', t); } catch {} }, tema);
    const p = await ctx.newPage();
    const errs = []; p.on('pageerror', (x) => errs.push(String(x)));
    await p.goto(`${base}/#/anuncio/${SLUG}`); await p.waitForTimeout(3500);
    for (let i = 0; i < 5 && await p.locator('.modal-velo').count(); i++) { for (const t of ['Después', 'Ahora no']) { const x = p.getByRole('button', { name: t, exact: true }).first(); if (await x.isVisible().catch(() => false)) await x.click().catch(() => {}); } await p.keyboard.press('Escape'); await p.waitForTimeout(400); }
    await p.evaluate((t) => document.documentElement.setAttribute('data-tema', t), tema).catch(() => {});
    const boton = p.getByRole('button', { name: 'Escalar este video ganador' });
    ok(await boton.count() === 1, `[${tema}] La entrega tiene «Escalar este video ganador»`);
    if (CAPTURAS) { fs.mkdirSync(CAPTURAS, { recursive: true }); await p.setViewportSize({ width: 1440, height: 2600 }); await p.waitForTimeout(600); const r = await boton.boundingBox(); await p.screenshot({ path: path.join(CAPTURAS, `entrega-${tema}.png`), clip: { x: Math.max(0, r.x - 40), y: Math.max(0, r.y - 520), width: r.width + 80, height: 640 } }); await p.setViewportSize({ width: 1440, height: 1000 }); await p.waitForTimeout(300); }
    await boton.click(); await p.waitForTimeout(800);
    const modal = p.locator('.modal');
    ok(await modal.getByText('Se queda igual').count() === 1, `[${tema}] La ventana dice lo que se queda igual`);
    ok(await modal.locator('.ent-escalar__lista li').count() === 3, `[${tema}] Por defecto, 3 variaciones con lo que cambia en cada una`, await modal.locator('.ent-escalar__lista li').count());
    const costo3 = await modal.locator('.ent-escalar__costo').innerText();
    ok(/por variación/.test(costo3) && /3 variaciones/.test(costo3), `[${tema}] Muestra el costo antes de crear`, costo3);
    await modal.getByRole('button', { name: 'Una más' }).click(); await p.waitForTimeout(200);
    ok(await modal.locator('.ent-escalar__lista li').count() === 4 && /4 variaciones/.test(await modal.locator('.ent-escalar__costo').innerText()), `[${tema}] El costo y la lista siguen a la cantidad`);
    await modal.getByRole('button', { name: 'Una menos' }).click(); await modal.getByRole('button', { name: 'Una menos' }).click(); await p.waitForTimeout(200);
    ok(await modal.getByRole('button', { name: 'Crear 2 variaciones' }).count() === 1, `[${tema}] El botón dice cuántas crea`);
    ok(await p.locator('.modal .boton--primario:visible').count() === 1, `[${tema}] Un solo botón lima en la ventana`);
    if (CAPTURAS) await p.screenshot({ path: path.join(CAPTURAS, `ventana-${tema}.png`) });
    if (tema === 'oscuro') {
      await modal.getByRole('button', { name: 'Crear 2 variaciones' }).click(); await p.waitForTimeout(2500);
      ok(/#\/anuncios/.test(p.url()), 'Al crear, lleva a Mis anuncios', p.url());
      const es = fs.existsSync(escaladoRuta) ? JSON.parse(fs.readFileSync(escaladoRuta, 'utf8')) : null;
      const nuevos = (es?.slugs || []).slice(-2);
      creados.push(...nuevos);
      ok(nuevos.length === 2 && nuevos.every((s) => fs.existsSync(path.join(TEMP, s, 'app', 'brief.json'))), 'Se crearon 2 anuncios nuevos', nuevos);
      const bs = nuevos.map((s) => JSON.parse(fs.readFileSync(path.join(TEMP, s, 'app', 'brief.json'), 'utf8')));
      ok(bs.every((x) => x.escalar?.de === SLUG) && bs[0].escalar.n !== bs[1].escalar.n, 'Cada una sabe de qué anuncio sale y qué número es', bs.map((x) => x.escalar));
      ok(bs.every((x) => !x.avatar), 'Sin el avatar del original (la persona cambia)');
      ok(fs.readFileSync(path.join(TEMP, SLUG, 'app', 'brief.json'), 'utf8') === briefAntes, 'El brief del original no se toca');
      await p.goto(`${base}/#/anuncio/${SLUG}`); await p.waitForTimeout(3000);
      ok(await p.locator('.ent-escalar__hechas a').count() >= 2, 'La entrega lista las variaciones hechas');
    }
    ok(!errs.length, `[${tema}] Sin errores en la página`, errs);
    await ctx.close();
  }
  await b.close();
  // limpieza: los anuncios de la prueba y el registro del original
  for (const s of creados) fs.rmSync(path.join(TEMP, s), { recursive: true, force: true });
  if (escaladoAntes === null) fs.rmSync(escaladoRuta, { force: true });
  else fs.writeFileSync(escaladoRuta, escaladoAntes);
  console.log(fallas ? `\n${fallas} fallas` : '\nTodo bien');
  process.exit(fallas ? 1 : 0);
})().catch((x) => { console.error(x); process.exit(1); });
