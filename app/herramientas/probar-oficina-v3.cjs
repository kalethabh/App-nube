// Prueba de la Oficina v3 (la torre en Three.js) dentro de la app: abre #/oficina con datos de trabajo simulados
// (GET /api/oficina interceptado, nada se genera), revisa que la escena arranque, que los estados lleguen a la escena
// (Video trabajando, pisos en rojo, el ascensor sube al empezar un encargo) y que tocar un piso o un agente abra sus
// paneles. Deja capturas en la carpeta que le pases.
//   ANUNCIOS_MODO_PRUEBA=1 PUERTO=4471 node app/server/index.js   (en otra terminal, con app/dist compilado)
//   node app/herramientas/probar-oficina-v3.cjs [carpeta-capturas]
const { chromium } = require('playwright');
const fs = require('node:fs');
const path = require('node:path');

const PUERTO = process.env.PUERTO_PANTALLAS || '4471';
const BASE = `http://127.0.0.1:${PUERTO}`;
const SALIDA = process.argv[2] || null;
const ESCALA = Number(process.env.ESCALA_CAPTURAS || 1);
const resultados = [];
const check = (nombre, ok, detalle) => {
  resultados.push(Boolean(ok));
  console.log(`${ok ? 'OK   ' : 'FALLA'} ${nombre}${ok ? '' : `\n      ${JSON.stringify(detalle)?.slice(0, 400)}`}`);
};

/** Pone a trabajar a algunos agentes sobre la respuesta real (vacía en modo prueba). */
function simular(base, fase) {
  const d = JSON.parse(JSON.stringify(base));
  const ag = (id) => d.agentes.find((a) => a.id === id);
  const trabajar = (id, titulo, detalle, en = 'trabajando') => {
    const a = ag(id);
    if (!a) return;
    a.enEstacion = en;
    a.estado = 'trabajando';
    a.ahora = [{ titulo, detalle, href: '#/anuncios' }];
  };
  const hecho = (id, n) => {
    const a = ag(id);
    if (a) a.hechos = Array.from({ length: n }, (_, i) => ({ titulo: `Pieza ${i + 1}`, cuando: new Date().toISOString() }));
  };
  hecho('guion', 1);
  trabajar('v-plan', 'Crema de colágeno · Pixar', 'Escena 2 de 5');
  trabajar('i-generacion', 'Lote de 6 imágenes', 'Imagen 3 de 6');
  trabajar('i-revision', 'Lote de 6 imágenes', 'Revisando 2 de 6', 'revisando');
  trabajar('l-copy', 'Landing Sérum', 'Cambió 8 textos');
  const w = ag('w-flujos');
  if (w) {
    w.enEstacion = 'error';
    w.ahora = [{ titulo: 'Flujo de bienvenida', detalle: 'Se frenó: falta el número' }];
  }
  const v = ag('coordinacion');
  if (v) {
    v.estado = 'te-necesita';
    v.necesita = [{ titulo: 'Anuncio Pixar de la crema', detalle: 'Cuesta $1,20. ¿Lo produzco?', href: '#/oficina' }];
  }
  if (fase === 1.5) {
    // Julián espera tu aprobación dentro del mismo encargo
    const p = ag('v-plan');
    Object.assign(p, { enEstacion: 'esperando', estado: 'te-necesita', ahora: [], necesita: [{ titulo: 'Revisa el plan' }] });
  }
  if (fase >= 1.7) {
    // relevo dentro de la cadena: Julián termina y empieza Lucía (sin ascensor)
    hecho('v-plan', 1);
    Object.assign(ag('v-plan'), { enEstacion: 'libre', estado: 'libre', ahora: [], necesita: [] });
    trabajar('arte', 'Crema de colágeno · Pixar', 'Imagen 1 de 6');
  }
  if (fase >= 2) {
    // Video termina su encargo (entrega a Coordinación) y entra uno nuevo a Investigación (sube del lobby)
    hecho('arte', 1);
    Object.assign(ag('arte'), { enEstacion: 'libre', estado: 'libre', ahora: [] });
    trabajar('r-competencia', 'Mercado de cremas', 'Leyendo 3 de 8');
  }
  if (fase >= 3) {
    // «Dale»: Valentina ya no tiene el pendiente
    v.estado = 'libre';
    v.necesita = [];
  }
  // la prueba no depende de que esta copia ya tenga los nombres puestos (sin la bienvenida de la primera vez)
  d.configurada = true;
  return d;
}

(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const ctx = await b.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: ESCALA });
  await ctx.addInitScript(() => {
    try {
      localStorage.setItem('oficina:motor', 'torre');
      localStorage.setItem('oficina:recorrido-visto', '1');
      localStorage.setItem('oficina:calidad3d', 'medium');
    } catch {}
  });
  const base = await (await fetch(`${BASE}/api/oficina`)).json();
  let fase = 1;
  await ctx.route('**/api/oficina', (r) => r.fulfill({ json: simular(base, fase) }));
  // sin la bienvenida de la primera vez (la de Ajustes)
  await ctx.route('**/api/ajustes', async (r) => {
    if (r.request().method() !== 'GET') return r.continue();
    const res = await r.fetch();
    const j = await res.json();
    return r.fulfill({ response: res, json: { ...j, bienvenidaVista: true } });
  });
  const p = await ctx.newPage();
  const errores = [];
  p.on('pageerror', (e) => errores.push(String(e).slice(0, 300)));
  p.on('console', (m) => m.type() === 'error' && !/favicon|404|net::/.test(m.text()) && errores.push(m.text().slice(0, 300)));
  const foto = async (nombre) => {
    if (!SALIDA) return;
    fs.mkdirSync(SALIDA, { recursive: true });
    await p.screenshot({ path: path.join(SALIDA, `${nombre}.png`) });
  };
  await p.goto(`${BASE}/#/oficina`, { waitUntil: 'load' });
  await p.waitForSelector('.of-t3__escena[data-listo="true"]', { timeout: 60000 }).catch(() => {});
  const listo = await p.$('.of-t3__escena[data-listo="true"]');
  check('La torre 3D arranca dentro de la Oficina', Boolean(listo), errores);
  if (!listo) {
    await foto('00-fallo');
    await b.close();
    process.exit(1);
  }
  // cierra la bienvenida si aparece
  const omitir = p.getByRole('button', { name: /Más tarde|Cerrar|Omitir/ });
  if (await omitir.count()) await omitir.first().click().catch(() => {});
  await p.waitForTimeout(4500);
  const est = () => p.evaluate(() => window.__oficinaV3?.depurar());
  let e = await est();
  check('Con WebGL (no la vista compatible)', (await p.getAttribute('.of-t3__escena', 'data-renderer')) === 'webgl');
  check('Los pisos que te necesitan laten en rojo (Coordinación por el «Dale» y WhatsApp por el error)', e.alerta.includes(8) && e.alerta.includes(6), e.alerta);
  check('En Video, Julián teclea (writing)', e.fases['video-2'] === 'writing', e.fases);
  check('En los demás pisos, quien trabaja se marca activo', ['i-generacion', 'i-revision', 'l-copy'].every((x) => e.activos.includes(x)), e.activos);
  const etiquetas = await p.$$eval('.of-t3__etiquetas [data-piso]', (l) => l.map((x) => ({ id: x.dataset.piso, op: x.style.opacity, t: x.style.transform })));
  check('Las 8 etiquetas de piso están junto a la torre', etiquetas.length === 8 && etiquetas.filter((x) => x.op === '1').length >= 7, etiquetas);
  check('La etiqueta de Coordinación dice «Te necesita»', /te necesita/i.test(await p.locator('[data-piso="coordinacion"]').innerText()));
  await foto('01-torre');

  // dentro del mismo encargo (espera de aprobación y relevo) el ascensor no se mueve
  fase = 1.5;
  await p.waitForFunction(() => window.__oficinaV3?.depurar().alerta.includes(2), null, { timeout: 12000 }).catch(() => {});
  fase = 1.7;
  await p.waitForFunction(() => window.__oficinaV3?.depurar().fases['video-3'] === 'writing', null, { timeout: 12000 }).catch(() => {});
  e = await est();
  check('Una espera de aprobación y el relevo de Julián a Lucía no mueven el ascensor', e.fases['video-3'] === 'writing' && e.viajes === 0, e);
  // Video entrega y entra un encargo a Investigación
  fase = 2;
  await p.waitForFunction(() => window.__oficinaV3?.depurar().viajes > 0, null, { timeout: 12000 }).catch(() => {});
  e = await est();
  check('Video termina: el ascensor lleva el resultado a Coordinación, y sube el encargo nuevo de Investigación', e.viajes === 2, e);
  await p.waitForTimeout(2600);
  await foto('02-ascensor');
  await p.waitForFunction(() => window.__oficinaV3?.depurar().viajes === 0, null, { timeout: 60000 }).catch(() => {});
  e = await est();
  check('Los viajes terminan y el ascensor queda quieto', e.viajes === 0, e);
  fase = 3;
  await p.waitForFunction(() => !window.__oficinaV3?.depurar().alerta.includes(8), null, { timeout: 12000 }).catch(() => {});
  e = await est();
  check('Después del «Dale», Coordinación deja de latir en rojo', !e.alerta.includes(8), e.alerta);
  fase = 2;

  // entrar a Video desde su etiqueta: panel del departamento con su cadena
  await p.locator('[data-piso="video"]').click();
  await p.waitForTimeout(2200);
  e = await est();
  check('Tocar Video entra al estudio', e.vista === 'video', e.vista);
  check('Se abre el panel de Video con su cadena («Así avanza un encargo»)', (await p.locator('.of-lateral').innerText()).match(/Así avanza|Video/i));
  await foto('03-video');

  // tocar a Lucía en la escena: su panel con la hoja
  const pos = await p.evaluate(() => {
    const e = window.__oficinaV3;
    return e ? true : false;
  });
  if (pos) {
    // el agente se elige desde la lista del panel (la escena enfoca su puesto)
    const lucia = p.locator('.of-lateral').getByText(/Lucía/).first();
    if (await lucia.count()) await lucia.click();
    await p.waitForTimeout(2200);
    e = await est();
    check('Elegir a Lucía enfoca su puesto en el estudio', e.agente === 'video-3', e.agente);
    check('Su panel muestra su hoja de personaje', (await p.locator('.of-panel__hoja').count()) > 0);
    await foto('04-lucia');
  }
  // otro piso: Imagen por dentro
  await p.getByRole('button', { name: 'Piso de arriba' }).click();
  await p.waitForTimeout(2400);
  e = await est();
  check('La flecha de arriba lleva a Imagen (piso abierto)', e.vista === 'piso' && e.piso === 3, e);
  await foto('05-imagen');
  // Imagen por dentro: su estudio detallado, con su gente trabajando según la app
  check('Imagen se arma por dentro con sus 6 agentes de la app', e.detalle === 3 && e.gente.includes('i-generacion') && e.gente.length === 6, e.gente);
  check('Isabella teclea y Martín explica (revisando), como dice la app', e.fasesPiso?.[3]?.['i-generacion'] === 'writing' && e.fasesPiso?.[3]?.['i-revision'] === 'talking', e.fasesPiso?.[3]);
  const isabella = p.locator('.of-lateral').getByText(/Isabella/).first();
  if (await isabella.count()) await isabella.click();
  await p.waitForTimeout(2200);
  e = await est();
  check('Elegir a Isabella enfoca su puesto en el piso de Imagen', e.agente === 'i-generacion' && e.vista === 'piso' && e.piso === 3, { agente: e.agente, vista: e.vista, piso: e.piso });
  await foto('06-isabella');
  // los demás pisos, de abajo arriba: cada uno con su interior y su equipo
  const equipos = { lobby: 2, investigacion: 5, landing: 6, whatsapp: 6, analisis: 5, coordinacion: 1 };
  const malos = [];
  for (const [id, n] of Object.entries(equipos)) {
    await p.evaluate((x) => window.__oficinaV3.ver(x), id);
    await p.waitForTimeout(1400);
    const d = await est();
    if (d.detalle !== ['lobby', 'video', 'imagen', 'investigacion', 'landing', 'whatsapp', 'analisis', 'coordinacion'].indexOf(id) + 1 || d.gente.length !== n) malos.push({ id, detalle: d.detalle, gente: d.gente });
  }
  check('Los otros pisos (Lobby, Investigación, Landing, WhatsApp, Análisis y Coordinación) se arman por dentro con su gente', !malos.length, malos);
  await foto('07-coordinacion');
  await p.evaluate(() => window.__oficinaV3.ver('torre'));
  await p.waitForTimeout(1500);
  e = await est();
  check('De vuelta en la torre ningún piso queda abierto por dentro', e.detalle === null && e.vista === 'torre', e.detalle);
  await p.locator('[data-piso="imagen"]').click();
  await p.waitForTimeout(1500);
  // voto de imagen: Imagen destella (solo que no rompa)
  await p.evaluate(() => window.dispatchEvent(new CustomEvent('kads:oficina-voto', { detail: { voto: 'bien' } })));
  await p.keyboard.press('Escape');
  await p.waitForTimeout(2000);
  e = await est();
  check('Esc vuelve a la torre', e.vista === 'torre', e.vista);
  check('Sin errores en la página', !errores.length, errores);
  await b.close();
  const mal = resultados.filter((x) => !x).length;
  console.log(`\n${resultados.length - mal}/${resultados.length} bien`);
  process.exit(mal ? 1 : 0);
})();
