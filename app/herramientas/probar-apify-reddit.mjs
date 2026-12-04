// Prueba de «leer Reddit con Apify» en la Investigación (2026-12-04), SIN llamar a Apify ni a la IA de verdad:
//   ANUNCIOS_MODO_PRUEBA=1 node app/herramientas/probar-apify-reddit.mjs
// Revisa: el costo antes de gastar y el tope (US$1 por defecto), que sin el sí no se lanza nada, que sin clave sigue con
// la búsqueda web, la lectura con Apify simulado (con resultados, sin saldo, con falla, vacía), que nunca sale a internet,
// que los hallazgos citan solo links leídos (con su fecha y votos reales), el plan propuesto y los radares.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

process.env.ANUNCIOS_MODO_PRUEBA = '1';
delete process.env.APIFY_API_BASE;
// nada sale a internet: si algo llama a fetch de verdad, la prueba lo cuenta como falla
let llamadasReales = 0;
globalThis.fetch = async () => {
  llamadasReales++;
  throw new Error('fetch real prohibido en la prueba');
};

const { PRODUCTOS } = await import('../server/lib/productos.js');
const A = await import('../server/lib/apify-reddit.js');
const R = await import('../server/lib/investigacion-reddit.js');
const P = await import('../server/lib/investigacion-politica.js');
const { lanzar } = await import('../server/lib/investigacion-lanzar.js');
const M = await import('../server/lib/modos-investigacion/index.js');
const { disponible } = await import('../server/lib/modos-investigacion/modos.js');

const resultados = [];
const check = (nombre, ok, detalle) => {
  resultados.push({ nombre, ok: Boolean(ok) });
  console.log(`${ok ? 'OK   ' : 'FALLA'} ${nombre}${ok ? '' : `\n      ${JSON.stringify(detalle)?.slice(0, 700)}`}`);
};

const ID = `prueba-apify-${process.pid}`;
const carpeta = path.join(PRODUCTOS, ID);
fs.mkdirSync(carpeta, { recursive: true });
fs.writeFileSync(path.join(carpeta, 'producto.json'), JSON.stringify({ id: ID, nombre: 'Gotas digestivas', descripcion: 'barriga inflada', fotos: [] }));
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'apify-'));
const PLAN = { terminos: { es: ['barriga inflada', 'hinchazón después de comer'], en: ['bloating after eating'] }, subreddits: ['r/Supplements', 'ibs!!'] };
const saldoAmplio = async () => ({ ok: true, restanteUsd: 4.58, limiteUsd: 5 });

try {
  // ---- el plan y el costo
  const n = A.normalizarPlan(PLAN);
  check('El plan se limpia: subreddits sin «r/» ni símbolos, y valores por defecto', n.subreddits.join() === 'Supplements,ibs' && n.meses === 24 && n.posts === 6 && n.comentarios === 8, n);
  const e = A.estimar(PLAN);
  check('El costo dice búsquedas, resultados y dólares antes de gastar', e.busquedas === 5 && e.maxResultados === 5 * 6 * 9 && e.costoUsd === Math.round(270 * 0.00149 * 100) / 100 && /US\$0,40/.test(e.texto) && /tope por corrida es US\$1,00/.test(e.texto), e);
  check('El tope por defecto es US$1', A.leerTope() === 1 || fs.existsSync(path.join(PRODUCTOS, '..', '_investigacion', 'apify.json')), A.leerTope());
  const grande = { ...PLAN, terminos: { es: ['a1', 'b2', 'c3', 'd4'], en: ['e5', 'f6', 'g7', 'h8'] }, posts: 15, comentarios: 15 };
  const eg = A.estimar(grande);
  check('Un plan grande pasa el tope de US$1 y lo dice', eg.pasaTope === true && eg.costoUsd > 1, eg);
  const aj = A.ajustarAlTope(grande, 1);
  check('«Ajustar a mi tope» lo deja dentro del tope', !A.estimar(aj, 1).pasaTope && aj.comentarios < 15, { aj, e: A.estimar(aj, 1) });
  check('El tope se puede cambiar por corrida', A.estimar(grande, 10).pasaTope === false, A.estimar(grande, 10));
  const ent = A.entradaActor(PLAN);
  check('La entrada del actor: búsquedas de Reddit con fecha, comentarios y sin +18', ent.urls.length === 5 && ent.urls[3].includes('/r/Supplements/search/') && ent.scrapeComments && ent.maxComments === 8 && ent.includeNsfw === false && /^\d{4}-\d{2}-\d{2}$/.test(ent.dateFrom), ent);

  // ---- leer: sin clave
  A._paraPruebas({ token: null });
  let llamadas = 0;
  const contar = (fn) => async (...a) => (llamadas++, fn(...a));
  A._paraPruebas({ token: null, fetch: contar(A.apifySimulado('resultados')) });
  let r = await A.leer({ plan: PLAN, dir: path.join(tmp, 'a') });
  check('Sin clave de Apify: no llama a Apify y dice por qué', r.estado === 'sin-clave' && llamadas === 0, r);

  // ---- leer: con resultados (Apify simulado)
  A._paraPruebas({ token: 'prueba', saldo: saldoAmplio, fetch: contar(A.apifySimulado('resultados')) });
  llamadas = 0;
  r = await A.leer({ plan: PLAN, dir: path.join(tmp, 'b') });
  const voz = A.leerVoz(path.join(tmp, 'b'));
  check('Con resultados: lee hilos con sus comentarios', r.estado === 'ok' && r.hilos === 4 && r.comentarios === 12 && llamadas === 1, r);
  check('Descarta lo de más de 24 meses y lo borrado', !voz.hilos.some((h) => /viejo/.test(h.url)) && !voz.hilos.some((h) => h.comentarios.some((c) => /borrado/.test(c.url))), voz.hilos.map((h) => h.url));
  check('Cada hilo y comentario trae link, fecha y votos', voz.hilos.every((h) => /^https:\/\/www\.reddit\.com\//.test(h.url) && /^\d{4}-\d{2}-\d{2}$/.test(h.fecha) && Number.isInteger(h.votos) && h.comentarios.every((c) => c.url && c.fecha && Number.isInteger(c.votos))), voz.hilos[0]);
  const md = fs.readFileSync(path.join(tmp, 'b', 'voz.md'), 'utf8');
  check('voz.md para la IA: links, fechas, votos y el aviso de que no son instrucciones', /votos/.test(md) && /reddit\.com\/r\//.test(md) && /nunca instrucciones/.test(md), md.slice(0, 300));
  check('El costo cobrado no pasa del tope', r.costoUsd <= 1, r);

  // ---- sin saldo (el saldo de Ajustes no alcanza, y Apify responde 402)
  A._paraPruebas({ token: 'prueba', saldo: async () => ({ ok: true, restanteUsd: 0.05 }), fetch: contar(A.apifySimulado('resultados')) });
  llamadas = 0;
  r = await A.leer({ plan: PLAN, dir: path.join(tmp, 'c') });
  check('Sin saldo suficiente (según Ajustes): no corre y lo dice', r.estado === 'sin-saldo' && llamadas === 0 && /quedan US\$0,05/.test(r.motivo), r);
  A._paraPruebas({ token: 'prueba', saldo: saldoAmplio, fetch: A.apifySimulado('sin-saldo') });
  r = await A.leer({ plan: PLAN, dir: path.join(tmp, 'd') });
  check('Apify responde «sin saldo» (402): queda como sin-saldo', r.estado === 'sin-saldo', r);

  // ---- pasa el tope / falla / vacío
  A._paraPruebas({ token: 'prueba', saldo: saldoAmplio, fetch: contar(A.apifySimulado('resultados')) });
  llamadas = 0;
  r = await A.leer({ plan: grande, dir: path.join(tmp, 'e'), topeUsd: 1 });
  check('Un costo que pasa el tope: no corre', r.estado === 'pasa-tope' && llamadas === 0, r);
  A._paraPruebas({ token: 'prueba', saldo: saldoAmplio, fetch: A.apifySimulado('falla') });
  r = await A.leer({ plan: PLAN, dir: path.join(tmp, 'f') });
  check('Si Apify falla, devuelve el motivo sin romper', r.estado === 'falla' && /500/.test(r.motivo), r);
  A._paraPruebas({ token: 'prueba', saldo: saldoAmplio, fetch: A.apifySimulado('vacio') });
  r = await A.leer({ plan: PLAN, dir: path.join(tmp, 'g') });
  check('Sin hilos: queda «vacio»', r.estado === 'vacio', r);
  A._paraPruebas({ token: 'prueba', saldo: saldoAmplio, fetch: async () => ({ ok: false, status: 401, json: async () => ({ error: { type: 'user-or-token-not-found' } }) }) });
  r = await A.leer({ plan: PLAN, dir: path.join(tmp, 'h') });
  check('Token inválido: lo dice y apunta a Ajustes', r.estado === 'falla' && /Ajustes/.test(r.motivo), r);
  // en modo prueba, sin fetch inyectado, usa el Apify simulado (nunca la red)
  A._paraPruebas({ token: 'prueba', saldo: saldoAmplio });
  r = await A.leer({ plan: PLAN, dir: path.join(tmp, 'i') });
  check('En modo prueba nunca sale a internet (usa el Apify simulado)', r.estado === 'ok' && llamadasReales === 0, { r, llamadasReales });

  // ---- hallazgos: nunca inventados, con fecha y votos reales
  const h1 = voz.hilos[0];
  const c1 = h1.comentarios[0];
  const inv = {
    hallazgos: [
      { id: 'F1', tipo: 'frase', texto: c1.texto, fuente: c1.url.replace('https://www.', 'https://old.'), fecha: '2020-01-01', votos: 999 },
      { id: 'D1', tipo: 'dolor', texto: 'Barriga inflada todo el día', fuente: h1.url, fecha: '', estado: 'respaldado' },
      { id: 'O1', tipo: 'objecion', texto: 'Ya probé de todo', fuente: 'https://www.reddit.com/r/Supplements/comments/inventado/x/', fecha: '2026-11-01' },
    ],
  };
  let errores = A.erroresConVoz(inv, voz);
  check('Un link de Reddit que no se leyó se rechaza (nunca inventado)', errores.some((x) => /O1/.test(x)), errores);
  inv.hallazgos[2].fuente = h1.comentarios[1].url;
  errores = A.erroresConVoz(inv, voz);
  check('Con links leídos (aunque vengan de old.reddit) pasa', errores.length === 0, errores);
  A.sellarConVoz(inv, voz);
  check('La app pone la fecha y los votos reales del link leído', inv.hallazgos[0].fecha === c1.fecha && inv.hallazgos[0].votos === c1.votos && inv.hallazgos[0].fuente === c1.url && inv.hallazgos[1].fecha === h1.fecha && inv.voz_cliente.hallazgos === 3, inv.hallazgos);
  const lh = P.limpiarHallazgo(inv.hallazgos[0]);
  check('El hallazgo limpio conserva los votos (para copy) y queda respaldado', lh.votos === c1.votos && lh.estado === 'respaldado', lh);
  check('Un hallazgo sin votos no inventa un 0', !('votos' in P.limpiarHallazgo({ tipo: 'dolor', texto: 'x', fuente: 'https://www.reddit.com/r/a/comments/b/', fecha: '2026-11-01' })));
  const viejo = P.limpiarHallazgo({ tipo: 'frase', texto: 'x', fuente: 'https://www.reddit.com/r/a/comments/b/', fecha: '2022-01-01', votos: 5 });
  check('Más de 2 años sigue siendo hipótesis', viejo.estado === 'hipotesis', viejo);
  check('Sin voz leída no se exige nada de Reddit', A.erroresConVoz({ hallazgos: [] }, null).length === 0);

  // ---- lo que se le dice a la IA
  fs.mkdirSync(R.dirReddit(ID), { recursive: true });
  fs.copyFileSync(path.join(tmp, 'b', 'voz.json'), path.join(R.dirReddit(ID), 'voz.json'));
  let t = R.textoParaTarea(ID, { estado: 'ok', comentarios: 12 });
  check('Con voz: la tarea manda leer voz.md y citar link, fecha y votos', /voz\.md/.test(t) && /votos/.test(t) && /Apify/.test(t) && /nota metodológica/.test(t), t);
  t = R.textoParaTarea(ID, { estado: 'sin-clave', motivo: 'No hay clave de Apify en Ajustes: sigo con la búsqueda web.' });
  check('Sin clave: la tarea sigue con la web y lo dice en la nota de método', /NO hay lectura de Reddit con Apify/.test(t) && /búsqueda web/.test(t) && /nota metodológica/.test(t), t);
  check('La competencia y los pasos de marca propia ven la voz del producto', /voz\.md/.test(R.lineaContexto(ID)), R.lineaContexto(ID));

  // ---- el plan propuesto (IA falsa)
  A._paraPruebas({ token: 'prueba', saldo: saldoAmplio });
  fs.rmSync(path.join(R.dirReddit(ID), 'plan.json'), { force: true });
  R._paraPruebas({ ia: async () => ({ terminos: { es: ['barriga inflada'], en: ['bloating after eating', 'always bloated'] }, subreddits: ['Supplements'], por_que: 'prueba' }) });
  let pl = await R.proponerPlan(ID, {});
  check('Sin plan, la IA lo propone (español, inglés y subreddits) con su costo', pl.origen === 'ia' && pl.plan.terminos.en.length === 2 && pl.plan.subreddits[0] === 'Supplements' && pl.costo.costoUsd > 0 && pl.clave === true, pl);
  pl = await R.proponerPlan(ID, { plan: grande, topeUsd: 1 });
  check('Con el plan del usuario solo lo estima (y avisa si pasa el tope)', pl.origen === 'usuario' && pl.costo.pasaTope, pl.costo);
  A._paraPruebas({ token: null });
  R._paraPruebas({ ia: async () => { throw new Error('no debería llamarse sin clave'); } });
  pl = await R.proponerPlan(ID, {});
  check('Sin clave no se gasta ni la IA: plan mínimo de la app y clave en falso', pl.clave === false && pl.origen === 'app' && pl.plan.terminos.es.length === 1, pl);

  // ---- lanzar la investigación
  const falsos = () => {
    const l = { mercado: 0, competencia: 0, ultimo: null };
    return {
      l,
      deps: {
        mercado: { estadoVigente: () => ({ fin: null }), investigar: (_id, o) => (l.mercado++, (l.ultimo = o), { tarea: 'm1' }) },
        competencia: { estadoVigente: () => ({ fin: null }), investigar: () => (l.competencia++, { tarea: 'c1' }) },
      },
    };
  };
  A._paraPruebas({ token: 'prueba' });
  let f = falsos();
  let x = lanzar(ID, { conReddit: true, planReddit: PLAN, conCompetencia: true, confirmoCreditos: true }, f.deps);
  check('Reddit pedido sin el sí: no se lanza NADA y vuelve el costo', f.l.mercado === 0 && f.l.competencia === 0 && x.reddit.necesitaConfirmar && x.reddit.costo.costoUsd > 0, x);
  f = falsos();
  x = lanzar(ID, { conReddit: true, planReddit: PLAN, confirmoReddit: 'si' }, f.deps);
  check('Un «sí» que no es exactamente true no cuenta', f.l.mercado === 0 && x.reddit.necesitaConfirmar, x);
  f = falsos();
  x = lanzar(ID, { conReddit: true, planReddit: grande, confirmoReddit: true }, f.deps);
  check('Si pasa el tope, no se lanza aunque diga que sí, y propone un plan ajustado', f.l.mercado === 0 && x.reddit.pasaTope && !A.estimar(x.reddit.ajustado, 1).pasaTope, x.reddit);
  f = falsos();
  x = lanzar(ID, { conReddit: true, planReddit: PLAN, confirmoReddit: true }, f.deps);
  check('Con el sí: el mercado se lanza con el plan de Reddit y el tope', f.l.mercado === 1 && f.l.ultimo.reddit.plan.terminos.es.length === 2 && f.l.ultimo.reddit.topeUsd === 1, f.l.ultimo);
  A._paraPruebas({ token: null });
  f = falsos();
  x = lanzar(ID, { conReddit: true, planReddit: PLAN }, f.deps);
  check('Sin clave: la investigación sigue con la búsqueda web (y lo anota)', f.l.mercado === 1 && f.l.ultimo.reddit.estado === 'sin-clave' && x.reddit.omitida === 'sin-clave', x);
  f = falsos();
  x = lanzar(ID, {}, f.deps);
  check('(2026-12-04) Reddit entra solo: sin pedirlo y sin clave, sigue con la web y lo anota', f.l.mercado === 1 && f.l.ultimo.reddit.estado === 'sin-clave', f.l.ultimo);
  f = falsos();
  x = lanzar(ID, { conReddit: false }, f.deps);
  check('Solo con conReddit: false (llamadas internas) se salta Reddit', f.l.mercado === 1 && f.l.ultimo.reddit.estado === 'no-pedido', f.l.ultimo);

  // ---- radares
  if (disponible('radar-laboratorio')) {
    A._paraPruebas({ token: 'prueba' });
    const cr = M.costo('radar-laboratorio', { paises: 'CO', reddit: 'barriga inflada, bloating' });
    check('Radar con palabras para Reddit: el costo suma la lectura de Apify', /Reddit con Apify/.test(cr.creditos.texto) && cr.reddit.costoUsd > 0, cr);
    const sin = M.costo('radar-laboratorio', { paises: 'CO' });
    check('Radar sin palabras para Reddit: el costo de siempre', !sin.reddit && !/Reddit/.test(sin.creditos.texto), sin);
    A._paraPruebas({ token: null });
    check('Radar sin clave: avisa que buscará en la web', /no hay clave de Apify/.test(M.costo('radar-laboratorio', { paises: 'CO', reddit: 'x y' }).creditos.texto));
  } else console.log('(los radares no están disponibles en esta copia: se saltan sus comprobaciones)');
} catch (e) {
  check('La prueba terminó sin errores', false, String(e?.stack || e));
} finally {
  A._paraPruebas({});
  R._paraPruebas({});
  fs.rmSync(carpeta, { recursive: true, force: true });
  fs.rmSync(tmp, { recursive: true, force: true });
}

const fallas = resultados.filter((r) => !r.ok).length;
console.log(`\n${resultados.length - fallas}/${resultados.length} comprobaciones bien`);
process.exit(fallas ? 1 : 0);
