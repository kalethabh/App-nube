// (2026-12-01c) El carrusel de la landing en el Embudo: extracción del carrusel (plantillas y landing clonada) y su uso
// en el Embudo sin generar ni pagar. Servidor aislado, producto/investigación/landing sintéticos. Sin gasto.
//   node app/herramientas/probar-embudo-landing.mjs
import fs from 'node:fs';
import path from 'node:path';
import cp from 'node:child_process';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { imagenesDelCarrusel } from '../server/lib/landings/carrusel.js';
const APP = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), RAIZ = path.dirname(APP);
const PUERTO = Number(process.env.PUERTO) || 4496, BASE = `http://127.0.0.1:${PUERTO}`;
const dir = fs.mkdtempSync(path.join(RAIZ, 'temp', '_probar-embudo-landing-'));
const envFile = path.join(RAIZ, '.env'), envPropio = !fs.existsSync(envFile);
if (envPropio) fs.writeFileSync(envFile, '# Prueba del carrusel en el Embudo: claves falsas\nKIE_API_KEY=simulada\nELEVENLABS_API_KEY=simulada\n');
let pasan = 0, productoId = null, app = null, log = null;
const embudos = [], landings = [];
const dormir = (ms) => new Promise((r) => setTimeout(r, ms));
const check = async (nombre, fn) => { await fn(); pasan++; console.log('OK ' + nombre); };
async function pedir(ruta, { metodo, json, bytes, headers = {} } = {}) { const r = await fetch(BASE + ruta, { method: metodo || (json || bytes ? 'POST' : 'GET'), headers: { ...(json ? { 'Content-Type': 'application/json' } : {}), ...headers }, body: json ? JSON.stringify(json) : bytes, signal: AbortSignal.timeout(60000) }); const data = await r.json().catch(() => null); return { st: r.status, data }; }
const png = (archivo, color, lado = 900) => { fs.mkdirSync(path.dirname(archivo), { recursive: true }); cp.execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'lavfi', '-i', `testsrc2=s=${lado}x${lado}`, '-vf', `drawbox=c=${color}:t=40`, '-frames:v', '1', archivo]); };

try {
  // ---------------------------------------------------------------- 1. extracción, sin servidor
  const plantilla = path.join(dir, 'amuna');
  for (const n of [1, 2, 3]) png(path.join(plantilla, `assets/galeria-0${n}.png`), ['red', 'green', 'blue'][n - 1]);
  png(path.join(plantilla, 'assets/icono.png'), 'white', 16);
  fs.writeFileSync(path.join(plantilla, 'index.html'), `<html><body><section class="galeria" data-seccion="galeria"><div class="g-principal"><img id="gMain" src="assets/galeria-01.png"></div><div class="g-mini">
    <button data-src="assets/galeria-01.png"><img src="assets/galeria-01.png"></button><button data-src="assets/galeria-02.png"><img src="assets/galeria-02.png"></button>
    <button data-src="data:image/svg+xml,gris"><img src="data:image/svg+xml,gris"></button><button data-src="assets/galeria-03.png"><img src="assets/galeria-03.png"></button>
    <button data-src="assets/icono.png"><img src="assets/icono.png"></button><button data-src="../../secreto.png"><img src="https://otra.com/x.png"></button></div></section>
    <div class="swiper"><img src="assets/galeria-02.png"><img src="assets/galeria-03.png"></div></body></html>`);
  await check('Plantilla: la galería en orden, sin duplicados, placeholders, iconos ni rutas de afuera', () => assert.deepEqual(imagenesDelCarrusel(plantilla).map((i) => i.archivo), ['assets/galeria-01.png', 'assets/galeria-02.png', 'assets/galeria-03.png']));

  const clonada = path.join(dir, 'clonada');
  for (const n of [1, 2, 3, 4]) png(path.join(clonada, `assets/a${n}.png`), 'yellow');
  fs.writeFileSync(path.join(clonada, 'index.html'), `<html><body><div class="kc-carrusel testimonios"><img src="assets/a1.png"><img src="assets/a2.png"></div>
    <div class="product__media-gallery"><ul class="kc-carrusel slider"><li><img srcset="assets/a3.png 600w, assets/a1.png 300w"></li><li><img data-src="assets/a4.png" src="assets/a4.png"></li></ul></div></body></html>`);
  await check('Landing clonada: prefiere el carrusel de la galería del producto (y lee srcset)', () => assert.deepEqual(imagenesDelCarrusel(clonada).map((i) => i.archivo), ['assets/a3.png', 'assets/a4.png']));
  const sinCarrusel = path.join(dir, 'sin');
  png(path.join(sinCarrusel, 'assets/sola.png'), 'black');
  fs.writeFileSync(path.join(sinCarrusel, 'index.html'), '<html><body><img src="assets/sola.png"></body></html>');
  await check('Sin carrusel no inventa uno', () => assert.deepEqual(imagenesDelCarrusel(sinCarrusel), []));

  // ---------------------------------------------------------------- 2. el Embudo, con servidor aislado
  const env = { ...process.env };
  for (const k of Object.keys(env)) if (/^(ANTHROPIC_|CLAUDE_CODE_OAUTH|KIE_|ELEVENLABS_|OPENAI_|CODEX_)/i.test(k)) delete env[k];
  Object.assign(env, { PUERTO: String(PUERTO), ANUNCIOS_MODO_PRUEBA: '1', ANUNCIOS_BIBLIOTECA_PRUEBA: '1', ANUNCIOS_NO_RETOMAR: '1', ANUNCIOS_PRUEBA_LIMPIO: '1', ANUNCIOS_SIN_GUARDADO: '1', ANUNCIOS_CLAUDE_BIN: path.join(APP, 'server/claude/pruebas/claude-falso.js'), AIA_MOTOR: 'claude' });
  log = fs.createWriteStream(path.join(dir, 'servidor.log'));
  app = cp.spawn(process.execPath, ['server/index.js'], { cwd: APP, env, stdio: ['ignore', 'pipe', 'pipe'], detached: true }); app.stdout.pipe(log); app.stderr.pipe(log);
  let arriba = false; for (let i = 0; i < 80 && !arriba; i++) { try { arriba = (await pedir('/api/estilos')).st === 200; } catch { /* arrancando */ } if (!arriba) await dormir(300); }
  assert.ok(arriba, 'el servidor no arrancó');
  productoId = (await pedir('/api/productos', { json: { nombre: 'Producto sintético Carrusel', tipo: 'fisico' } })).data.id; assert.ok(productoId);
  const pd = path.join(RAIZ, 'temp/_productos', productoId), foto = path.join(dir, 'foto.png');
  png(foto, 'green', 640);
  await pedir(`/api/productos/${productoId}/fotos/1`, { metodo: 'PUT', bytes: fs.readFileSync(foto), headers: { 'Content-Type': 'image/png' } });
  fs.writeFileSync(path.join(pd, 'ficha.json'), JSON.stringify({ nombre: 'Producto sintético Carrusel', queEs: 'Serum de prueba', beneficios: ['Aplicación sencilla'], publico: 'Adultos' }));
  const secciones = ['hero', 'dolor', 'beneficios', 'ingredientes', 'uso'];
  const inv = { producto: 'Producto sintético Carrusel', pais: 'Colombia', fecha: '2026-12-01', veredicto: { viable: 'si', texto: 'Prueba' }, alertas: ['Investigación sintética, no real'], deseo_central: { frase: 'Cuidado cotidiano' }, beneficio_principal: 'Aplicación sencilla', puntos_dolor: [1, 2, 3].map((n) => ({ dolor: 'Rutina ' + n, intensidad: 5 })), avatar: { nombre: 'Persona de prueba' }, titulos: Array.from({ length: 6 }, (_, i) => ({ titulo: 'Título ' + i, apoyo: 'Apoyo' })), fuentes: [], embudo: Object.fromEntries(secciones.map((s) => [s, [1, 2].map((n) => ({ titulo: `${s}: mensaje ${n}`, subtitulo: `Propuesta de valor ${s} ${n}`, elementos: [`Contenido ${s} documentado`] }))])) };
  fs.mkdirSync(path.join(pd, 'investigacion'), { recursive: true }); fs.writeFileSync(path.join(pd, 'investigacion/investigacion.json'), JSON.stringify(inv));

  // un embudo creado ANTES de la landing
  let antes = (await pedir('/api/embudos', { json: { productoId } })).data; embudos.push(antes.id);
  await check('Sin landing terminada, el embudo nace sin carrusel', () => assert.equal(antes.landing, null, JSON.stringify(antes).slice(0, 300)));
  let r = await pedir(`/api/embudos/${antes.id}/landings`);
  await check('No lista landings que no existen', () => assert.deepEqual(r.data.landings, []));

  // una landing terminada del producto (como la deja la app), con galería WebP y un placeholder gris
  const lid = `carrusel-prueba-${Date.now().toString(16)}`; landings.push(lid);
  const ld = path.join(RAIZ, 'temp/_landings', lid);
  for (const n of [1, 2, 3]) { png(path.join(dir, `g${n}.png`), ['red', 'green', 'blue'][n - 1]); cp.execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', path.join(dir, `g${n}.png`), path.join(ld, `assets/galeria-0${n}.webp`)].map((x) => (x.endsWith('.webp') ? (fs.mkdirSync(path.dirname(x), { recursive: true }), x) : x))); }
  png(path.join(ld, 'assets/galeria-04.png'), 'purple');
  fs.writeFileSync(path.join(ld, 'index.html'), `<html><body><section data-seccion="galeria"><img id="gMain" src="assets/galeria-01.webp"><div>${[1, 2, 3].map((n) => `<button data-src="assets/galeria-0${n}.webp"><img src="assets/galeria-0${n}.webp"></button>`).join('')}<button data-src="data:image/svg+xml,gris"></button><button data-src="assets/galeria-04.png"><img src="assets/galeria-04.png"></button></div></section></body></html>`);
  fs.writeFileSync(path.join(ld, 'landing.json'), JSON.stringify({ id: lid, url: null, modo: 'crear', productoId, titulo: 'Landing sintética', creado: new Date().toISOString(), estado: 'lista', progreso: [] }));
  // otra landing de OTRO producto: no debe aparecer
  const ajena = `carrusel-ajena-${Date.now().toString(16)}`; landings.push(ajena);
  fs.mkdirSync(path.join(RAIZ, 'temp/_landings', ajena, 'assets'), { recursive: true });
  png(path.join(RAIZ, 'temp/_landings', ajena, 'assets/x.png'), 'red');
  fs.writeFileSync(path.join(RAIZ, 'temp/_landings', ajena, 'index.html'), '<section data-seccion="galeria"><img src="assets/x.png"></section>');
  fs.writeFileSync(path.join(RAIZ, 'temp/_landings', ajena, 'landing.json'), JSON.stringify({ id: ajena, productoId: 'otro-producto', titulo: 'Ajena', creado: new Date().toISOString(), estado: 'lista' }));

  r = await pedir(`/api/embudos/${antes.id}/landings`);
  await check('Lista solo las landings terminadas de ESTE producto, con su número de imágenes', () => { assert.deepEqual(r.data.landings.map((l) => [l.id, l.cantidad]), [[lid, 4]]); assert.equal(r.data.vinculada, null); });
  r = await pedir(`/api/embudos/${antes.id}/landing`, { json: { version: antes.version, landingId: ajena } });
  await check('Rechaza una landing de otro producto', () => assert.equal(r.st, 404));

  // al crear un embudo con la landing ya terminada, el carrusel llega solo
  const nuevo = (await pedir('/api/embudos', { json: { productoId } })).data; embudos.push(nuevo.id);
  const ed = path.join(RAIZ, `temp/_embudo-${nuevo.id}`);
  await check('Un embudo nuevo trae solo el carrusel de la última landing del producto', () => { assert.equal(nuevo.landing?.id, lid); assert.equal(nuevo.landing.imagenes.length, 4); });
  await check('Las WebP pasan a PNG para WhatsApp; el resto se copia tal cual, en orden', () => { assert.deepEqual(nuevo.landing.imagenes.map((i) => path.extname(i.archivo)), ['.png', '.png', '.png', '.png']); for (const i of nuevo.landing.imagenes) assert.equal(fs.readFileSync(path.join(ed, i.archivo)).subarray(1, 4).toString(), 'PNG'); assert.deepEqual(nuevo.landing.imagenes.map((i) => i.numero), [1, 2, 3, 4]); });
  await check('No se creó ningún trabajo ni presupuesto (sin generar, sin costo)', () => { const j = JSON.parse(fs.readFileSync(path.join(ed, 'embudo.json'))); assert.deepEqual(j.trabajos, {}); assert.deepEqual(j.presupuestos, {}); assert.equal(nuevo.trabajo, null); assert.ok(!fs.existsSync(path.join(ed, 'trabajos'))); });
  const img = await fetch(BASE + nuevo.landing.imagenes[0].url);
  await check('Las imágenes se pueden abrir y descargar', async () => { assert.equal(img.status, 200); const d = await fetch(`${BASE}${nuevo.landing.imagenes[1].url}?descargar=1&nombre=carrusel-02.png`); assert.equal(d.status, 200); assert.match(d.headers.get('content-disposition') || '', /carrusel-02\.png/); });
  r = await fetch(`${BASE}/api/embudos/${nuevo.id}/landing/..%2F..%2Fembudo.json`);
  await check('No sirve archivos fuera de las copias del carrusel', () => assert.equal(r.status, 404));

  // usar una imagen del carrusel en una sección
  let e = nuevo;
  r = await pedir(`/api/embudos/${e.id}/imagen-landing`, { json: { version: e.version, seccion: 'hero', archivo: e.landing.imagenes[0].archivo } });
  assert.equal(r.st, 200, JSON.stringify(r.data)); e = r.data;
  const hero = e.secciones.find((s) => s.id === 'hero');
  await check('Una imagen del carrusel queda como la imagen de la sección, al día y sin costo', () => { assert.equal(hero.imagen.origen, 'landing'); assert.equal(hero.imagen.desactualizada, false); assert.equal(e.landing.imagenes[0].usadaEn[0], 'hero'); assert.equal(e.trabajo, null); });
  if (process.env.EMBUDO_UI) {
    // capturas de la interfaz (escritorio y celular) en la carpeta que diga EMBUDO_UI
    const { chromium } = await import('playwright-core');
    const nav = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined, channel: process.env.CHROME_PATH ? undefined : 'chrome' });
    try {
      for (const [nombre, vp] of [['escritorio', { width: 1280, height: 900 }], ['celular', { width: 390, height: 844 }]]) {
        const pg = await nav.newPage({ viewport: vp });
        const errores = []; pg.on('pageerror', (x) => errores.push(String(x)));
        await pg.route('**/api/ajustes', async (route) => { try { const res = await route.fetch(); await route.fulfill({ response: res, json: { ...await res.json(), bienvenidaVista: true } }); } catch { /* cierre */ } });
        await pg.goto(`${BASE}/#/embudo-whatsapp/${e.id}`); await pg.waitForSelector('.em-landing__lista img', { timeout: 15000 }).catch(async (x) => { await pg.screenshot({ path: path.join(process.env.EMBUDO_UI, 'fallo.png') }); throw new Error(`${x.message.split('\n')[0]} · errores: ${errores.join(' | ')}`); });
        const sec = pg.locator('.em-landing'); await sec.scrollIntoViewIfNeeded(); await pg.waitForTimeout(400);
        await sec.screenshot({ path: path.join(process.env.EMBUDO_UI, `carrusel-${nombre}.png`) });
        await pg.locator('#seccion-hero').screenshot({ path: path.join(process.env.EMBUDO_UI, `hero-${nombre}.png`) });
        // (la barra superior de la app ya se pasa unos píxeles en 390: es anterior; aquí se mide el panel nuevo)
        const ancho = await pg.evaluate(() => Math.max(...[...document.querySelectorAll('.em-landing, .em-landing *')].map((n) => Math.round(n.getBoundingClientRect().right))));
        await check(`Interfaz (${nombre}): carrusel visible, sin errores ni desborde`, () => { assert.deepEqual(errores, []); assert.ok(ancho <= vp.width + 1, `ancho ${ancho}`); });
        await pg.close();
      }
    } finally { await nav.close(); }
  }
  r = await pedir(`/api/embudos/${e.id}/imagen-landing`, { json: { version: e.version - 1, seccion: 'dolor', archivo: e.landing.imagenes[1].archivo } });
  await check('Respeta la versión del embudo (otra ventana)', () => assert.equal(r.st, 409));
  r = await pedir(`/api/embudos/${e.id}/imagen-landing`, { json: { version: e.version, seccion: 'dolor', archivo: 'landing/99-deadbeef.png' } });
  await check('Rechaza imágenes que no están en el carrusel vinculado', () => assert.equal(r.st, 404));
  e = (await pedir(`/api/embudos/${e.id}`, { metodo: 'PUT', json: { version: e.version, estilo: 'Otro estilo' } })).data;
  await check('Cambiar el diseño no marca como desactualizada la imagen de la landing', () => assert.equal(e.secciones.find((s) => s.id === 'hero').imagen.desactualizada, false));

  // generar una imagen de verdad (simulada) y luego cambiarla por la de la landing y volver
  e = (await pedir(`/api/embudos/${e.id}`, { metodo: 'PUT', json: { version: e.version, avatar: { modo: 'sin' }, seleccion: Object.fromEntries(e.secciones.map((x) => [x.id, x.opciones[0].id])) } })).data;
  const q = (await pedir(`/api/embudos/${e.id}/presupuesto`, { json: { version: e.version, secciones: ['dolor'] } })).data; assert.ok(q.token, JSON.stringify(q));
  r = await pedir(`/api/embudos/${e.id}/generar`, { json: { token: q.token, version: q.version } }); assert.equal(r.st, 200, JSON.stringify(r.data));
  for (let i = 0; i < 120; i++) { e = (await pedir(`/api/embudos/${e.id}`)).data; if (!(e.trabajos || []).some((t) => t.estado === 'generando')) break; await dormir(500); }
  const generada = e.secciones.find((s) => s.id === 'dolor').imagen;
  assert.ok(generada?.trabajoId, 'no se generó la imagen simulada');
  e = (await pedir(`/api/embudos/${e.id}/imagen-landing`, { json: { version: e.version, seccion: 'dolor', archivo: e.landing.imagenes[2].archivo } })).data;
  await check('Reemplazar una imagen generada la guarda para volver a ella', () => { const d = e.secciones.find((s) => s.id === 'dolor').imagen; assert.equal(d.origen, 'landing'); assert.equal(d.tienePrevia, true); assert.equal(d.previa, undefined); });
  const qc = await pedir(`/api/embudos/${e.id}`, { metodo: 'PUT', json: { version: e.version, correcciones: { dolor: 'Agranda el producto' } } });
  e = qc.data;
  const qCorr = await pedir(`/api/embudos/${e.id}/presupuesto`, { json: { version: e.version, secciones: ['dolor'], corregir: true } });
  await check('Corregir una imagen de la landing pasa por presupuesto (se confirma antes de pagar)', () => { assert.equal(qCorr.st, 200, JSON.stringify(qCorr.data)); assert.equal(qCorr.data.cantidad, 1); assert.ok(qCorr.data.importe > 0); });
  e = (await pedir(`/api/embudos/${e.id}/imagen-landing`, { json: { version: e.version, seccion: 'dolor', archivo: null } })).data;
  await check('«Volver a la imagen generada» la recupera tal cual', () => { const d = e.secciones.find((s) => s.id === 'dolor').imagen; assert.equal(d.origen, undefined); assert.equal(d.archivo, generada.archivo); });
  e = (await pedir(`/api/embudos/${e.id}/imagen-landing`, { json: { version: e.version, seccion: 'hero', archivo: null } })).data;
  await check('Quitar la de la landing sin generada previa deja la sección vacía', () => assert.equal(e.secciones.find((s) => s.id === 'hero').imagen, null));

  // corregir una imagen de la landing de verdad (proveedor simulado): la usa como imagen anterior a editar
  e = (await pedir(`/api/embudos/${e.id}/imagen-landing`, { json: { version: e.version, seccion: 'beneficios', archivo: e.landing.imagenes[3].archivo } })).data;
  e = (await pedir(`/api/embudos/${e.id}`, { metodo: 'PUT', json: { version: e.version, correcciones: { beneficios: 'Más contraste' } } })).data;
  const qb = (await pedir(`/api/embudos/${e.id}/presupuesto`, { json: { version: e.version, secciones: ['beneficios'], corregir: true } })).data;
  r = await pedir(`/api/embudos/${e.id}/generar`, { json: { token: qb.token, version: qb.version } }); assert.equal(r.st, 200, JSON.stringify(r.data));
  for (let i = 0; i < 120; i++) { e = (await pedir(`/api/embudos/${e.id}`)).data; if (!(e.trabajos || []).some((t) => t.estado === 'generando')) break; await dormir(500); }
  await check('La corrección confirmada edita la imagen de la landing y la reemplaza por la corregida', () => { const b = e.secciones.find((s) => s.id === 'beneficios').imagen; assert.ok(b.trabajoId, JSON.stringify(e.trabajo)); assert.equal(b.origen, undefined); const j = JSON.parse(fs.readFileSync(path.join(ed, 'trabajos', b.trabajoId, 'trabajo.json'))); assert.match(j.piezas[0].anterior, /^landing\/04-[a-f0-9]{8}\.png$/); });

  // al terminar una landing nueva, el embudo que no tenía carrusel lo recibe solo
  // (el servidor es otro proceso: se prueba con su misma función, contra los mismos archivos y el mismo puerto de prueba)
  Object.assign(process.env, { PUERTO: String(PUERTO), ANUNCIOS_MODO_PRUEBA: '1', ANUNCIOS_SIN_GUARDADO: '1' });
  const { landingTerminada } = await import('../server/lib/embudo/index.js');
  const n = await landingTerminada(lid, productoId);
  antes = (await pedir(`/api/embudos/${antes.id}`)).data;
  // (2026-12-01d) el que ya estaba vinculado a ESTA misma landing también se actualiza (por si se rehízo): 2 embudos
  await check('Al terminar una landing, los embudos del producto sin landing (o con esa misma) la reciben', () => { assert.equal(n, 2); assert.equal(antes.landing?.id, lid); assert.equal(antes.landing.imagenes.length, 4); });
  r = await pedir(`/api/embudos/${antes.id}/landing`, { json: { version: antes.version, landingId: null } });
  await check('Se puede desvincular la landing y se borran las copias que nadie usa', () => { assert.equal(r.data.landing, null); const d = path.join(RAIZ, `temp/_embudo-${antes.id}/landing`); assert.deepEqual(fs.existsSync(d) ? fs.readdirSync(d) : [], []); });

  console.log(`\n${pasan}/${pasan} OK · sin gasto`);
} catch (err) {
  console.error(err); process.exitCode = 1; console.error('Registro de prueba:', path.join(dir, 'servidor.log'));
} finally {
  if (app) { try { process.kill(-app.pid, 'SIGTERM'); } catch { app.kill('SIGTERM'); } await dormir(250); }
  log?.end();
  if (!process.exitCode) fs.rmSync(dir, { recursive: true, force: true });
  if (productoId) fs.rmSync(path.join(RAIZ, 'temp/_productos', productoId), { recursive: true, force: true });
  for (const id of embudos) fs.rmSync(path.join(RAIZ, `temp/_embudo-${id}`), { recursive: true, force: true });
  for (const id of landings) fs.rmSync(path.join(RAIZ, 'temp/_landings', id), { recursive: true, force: true });
  fs.rmSync(path.join(RAIZ, 'temp', `_modo-prueba-${PUERTO}`), { recursive: true, force: true });
  if (envPropio) fs.rmSync(envFile, { force: true });
}
