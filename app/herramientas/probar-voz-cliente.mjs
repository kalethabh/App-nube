// Prueba del modo «Voz del cliente» de la Investigación (2026-12-04), SIN GASTAR: modo prueba, Claude falso y Apify
// simulado (nunca sale a internet). No lee ni escribe el .env: el token falso de Apify va en el entorno de la app de prueba.
//   ANUNCIOS_MODO_PRUEBA=1 node app/herramientas/probar-voz-cliente.mjs        (PUERTO=<n>, por defecto 4498)
// Revisa: la validación (dolor y deseo masivo, listas, lenguaje, cada cita con su link, links de Reddit leídos), el sellado
// (fecha y votos reales de lo leído, lo de más de 2 años como hipótesis, orden por menciones), el costo sin clave, y con
// la app arrancada: el sí antes de leer Reddit, el tope, la lectura antes de la sesión y un link inventado que se corrige.
import fs from 'node:fs';
import path from 'node:path';
import cp from 'node:child_process';
import { fileURLToPath } from 'node:url';

process.env.ANUNCIOS_MODO_PRUEBA = '1';
const APP = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const RAIZ = path.resolve(APP, '..');
const PUERTO = Number(process.env.PUERTO) || 4498;
const BASE = `http://127.0.0.1:${PUERTO}`;
const dormir = (ms) => new Promise((ok) => setTimeout(ok, ms));
let fallas = 0;
let pasan = 0;
const check = (que, ok, detalle) => {
  if (ok) pasan++;
  else fallas++;
  console.log(`${ok ? '  ok ' : '  MAL'}  ${que}${ok || detalle === undefined ? '' : `\n        ${JSON.stringify(detalle).slice(0, 900)}`}`);
  return Boolean(ok);
};
async function pedir(ruta, o = {}) {
  const cuerpo = o.json !== undefined ? JSON.stringify(o.json) : undefined;
  const r = await fetch(BASE + ruta, { method: o.metodo || (cuerpo !== undefined ? 'POST' : 'GET'), headers: { Accept: 'application/json', ...(cuerpo !== undefined ? { 'Content-Type': 'application/json' } : {}) }, body: cuerpo, signal: AbortSignal.timeout(60000) });
  return { st: r.status, datos: await r.json().catch(() => null) };
}

// ---------------------------------------------------------------- sin app
const apify = await import('../server/lib/apify-reddit.js');
const { erroresVoz, sellarVoz } = await import('../server/lib/modos-investigacion/voz-cliente.js');
const M = await import('../server/lib/modos-investigacion/index.js');
const { MODOS, disponible, aPublico } = await import('../server/lib/modos-investigacion/modos.js');

const URL1 = 'https://www.reddit.com/r/Bloating/comments/p1/hilo/';
const voz = { fecha: '2026-12-04', desde: '2024-12-04', hilos: [{ url: URL1, fecha: '2026-11-01', votos: 87, titulo: 't', comentarios: [{ url: `${URL1}c1/`, fecha: '2026-11-02', votos: 12, texto: 'me siento como un globo' }] }] };
const cita = (fuente, fecha = '2026-10-01') => ({ frase: 'frase real', fuente, fecha });
const item = (texto, menciones, f = 'https://foro.ejemplo.co/1') => ({ texto, menciones, citas: [cita(f)] });
const buena = () => ({
  voz: {
    dolor_masivo: { texto: 'Barriga inflada', menciones: 9, citas: [cita(URL1, '2020-01-01')] },
    deseo_masivo: { texto: 'Sentirse liviana', menciones: 7, citas: [cita('https://foro.ejemplo.co/2')] },
    dolores: [item('a', 2), item('b', 9, `${URL1}c1/`), item('c', 5)],
    deseos: [item('d', 1), item('e', 4)],
    objeciones: [],
    ya_probo: [],
    lenguaje: ['globo', 'hinchada', 'bloated', 'inflada', 'panza'].map((palabra, k) => ({ palabra, significado: 's', menciones: k, ejemplo: cita(k ? 'https://foro.ejemplo.co/3' : URL1) })),
  },
});

check('El modo existe, es propio de Kads y está disponible sin el material privado ni TrendTrack', MODOS['voz-cliente']?.propio && disponible('voz-cliente') && aPublico('voz-cliente').trendtrack === false);
check('Un resultado completo pasa la validación (con la voz leída)', erroresVoz(buena(), voz).length === 0, erroresVoz(buena(), voz));
let r = buena();
delete r.voz.deseo_masivo;
check('Sin deseo masivo no pasa', erroresVoz(r).some((e) => /deseo_masivo/.test(e)));
r = buena();
r.voz.dolores = r.voz.dolores.slice(0, 2);
check('Con menos de 3 dolores no pasa', erroresVoz(r).some((e) => /voz\.dolores/.test(e)));
r = buena();
r.voz.lenguaje = r.voz.lenguaje.slice(0, 3);
check('Con menos de 5 palabras de la gente no pasa', erroresVoz(r).some((e) => /lenguaje/.test(e)));
r = buena();
r.voz.dolores[0].citas[0].fuente = 'sin link';
check('Una cita sin link no pasa', erroresVoz(r).some((e) => /Sin link no es cita/.test(e)));
r = buena();
r.voz.dolores[0].citas[0].fuente = 'https://www.reddit.com/r/Inventado/comments/zzz/x/';
check('Con voz leída: un link de Reddit que no se leyó no pasa', erroresVoz(r, voz).some((e) => /no está en lo leído/.test(e)));
check('Sin voz leída (búsqueda web) ese mismo link no se puede comprobar y no frena', !erroresVoz(r, null).some((e) => /no está en lo leído/.test(e)));
for (const f of ['https://m.reddit.com/r/X/comments/zzz/inv/', 'https://new.reddit.com/r/X/comments/zzz/inv/', 'https://redd.it/zzz']) {
  r = buena();
  r.voz.dolores[2].citas[0].fuente = f;
  check(`Con voz leída: ${f.split('/')[2]} tampoco se cuela si no se leyó`, erroresVoz(r, voz).some((e) => /no está en lo leído/.test(e)));
}
r = buena();
delete r.voz.dolores[0].citas[0].fecha;
r.voz.deseos[0].citas[0].fecha = 'hace 3 años';
check('Una cita sin fecha AAAA-MM-DD no pasa', erroresVoz(r).some((e) => /AAAA-MM-DD/.test(e)));
const sinVotosIA = sellarVoz({ voz: { ...buena().voz, deseo_masivo: { texto: 'x', citas: [{ frase: 'f', fuente: 'https://www.reddit.com/r/X/comments/q/y/', fecha: '2026-11-01', votos: 9999 }, { frase: 'g', fuente: 'https://foro.ejemplo.co/z' }] } } }, null, { hoy: Date.parse('2026-12-04') });
check('Los votos que escribe la IA no se muestran (solo los leídos con Apify)', sinVotosIA.voz.deseo_masivo.citas[0].votos === undefined, sinVotosIA.voz.deseo_masivo.citas[0]);
check('Una cita sin fecha queda como hipótesis', sinVotosIA.voz.deseo_masivo.citas[1].hipotesis === true);
const s = sellarVoz(buena(), voz, { hoy: Date.parse('2026-12-04') });
const c0 = s.voz.dolor_masivo.citas[0];
check('El sello pone la fecha y los votos reales de lo leído (no los de la IA)', c0.fecha === '2026-11-01' && c0.votos === 87 && c0.origen === 'reddit-apify' && c0.hipotesis === false, c0);
const vieja = sellarVoz({ voz: { ...buena().voz, deseo_masivo: { texto: 'x', citas: [cita('https://foro.ejemplo.co/9', '2022-01-01')] } } }, voz, { hoy: Date.parse('2026-12-04') });
check('Lo de hace más de 2 años queda como hipótesis', vieja.voz.deseo_masivo.citas[0].hipotesis === true);
check('Las listas quedan ordenadas por menciones y cuenta las citas de Reddit', s.voz.dolores.map((x) => x.menciones).join() === '9,5,2' && s.voz.citas.reddit_apify === 3 && s.voz.citas.total >= 10, s.voz.citas);
apify._paraPruebas({ token: null });
const sinClave = M.costo('voz-cliente', { tema: 'barriga inflada', reddit: 'bloating, barriga inflada' });
check('Sin clave de Apify: no hay costo de Reddit y avisa que sigue con la web', sinClave.reddit?.sinClave === true && /web/.test(sinClave.reddit.texto) && sinClave.creditos.max === 0, sinClave);
apify._paraPruebas({});

// ---------------------------------------------------------------- con la app
const TMP = fs.mkdtempSync(path.join(RAIZ, 'temp', '_probar-voz-'));
const AJUSTES = path.join(RAIZ, 'temp', '_investigacion', 'apify.json');
const ajustesAntes = fs.existsSync(AJUSTES) ? fs.readFileSync(AJUSTES) : null;
const env = { ...process.env };
for (const k of Object.keys(env)) if (/^(ANTHROPIC_|CLAUDE_CODE_OAUTH|KIE_|ELEVENLABS_|OPENAI_|CODEX_|APIFY_)/i.test(k)) delete env[k];
Object.assign(env, { PUERTO: String(PUERTO), ANUNCIOS_MODO_PRUEBA: '1', ANUNCIOS_PRUEBA_LIMPIO: '1', ANUNCIOS_SIN_GUARDADO: '1', ANUNCIOS_SIN_VIGILANCIA: '1', ANUNCIOS_CLAUDE_BIN: path.join(APP, 'server', 'claude', 'pruebas', 'claude-falso.js'), AIA_MOTOR: 'claude', APIFY_TOKEN: 'token-falso-de-prueba', ANUNCIOS_APIFY_SIMULADO: 'resultados' });
const log = fs.createWriteStream(path.join(TMP, 'app.log'));
const app = cp.spawn(process.execPath, ['server/index.js'], { cwd: APP, env, stdio: ['ignore', 'pipe', 'pipe'], detached: true });
app.stdout.pipe(log);
app.stderr.pipe(log);
const creadas = [];
const lanzar = async (cuerpo) => {
  const x = await pedir('/api/investigacion/modos/voz-cliente', { json: cuerpo });
  const cid = typeof x.datos?.corrida === 'string' ? x.datos.corrida : x.datos?.corrida?.id;
  if (cid) creadas.push(cid);
  return { ...x, cid };
};
async function terminar(cid) {
  const hasta = Date.now() + 120000;
  let d = null;
  while (Date.now() < hasta) {
    d = (await pedir(`/api/investigacion/modos/corrida/${cid}`)).datos;
    if (d?.corrida && d.corrida.estado !== 'investigando') return d;
    await dormir(600);
  }
  return d;
}

async function principal() {
  let arriba = false;
  for (let i = 0; i < 120 && !arriba; i++) {
    try {
      arriba = (await pedir('/api/estilos')).st === 200;
    } catch {
      await dormir(500);
    }
  }
  if (!check('La app de prueba arranca', arriba)) return;
  await pedir('/api/investigacion/apify/tope', { metodo: 'PUT', json: { topeUsd: 1 } });

  let x = await pedir('/api/investigacion/modos');
  check('La portada de Investigación trae «Voz del cliente», disponible y sin TrendTrack', x.datos?.modos?.some((m) => m.modo === 'voz-cliente' && m.disponible && m.trendtrack === false), x.datos?.modos);

  const opciones = { tema: 'barriga inflada después de comer', publico: 'mujeres de 30 a 50', paises: 'Colombia', reddit: 'bloating, barriga inflada', subreddits: 'Bloating, Supplements' };
  x = await lanzar({ opciones });
  check('Con palabras para Reddit: sin el sí no empieza (428) y el costo dice cuánto cuesta Apify', x.st === 428 && /Apify/.test(x.datos?.creditos?.texto || '') && !x.cid, x);

  await pedir('/api/investigacion/apify/tope', { metodo: 'PUT', json: { topeUsd: 0.1 } });
  x = await lanzar({ opciones, confirmoCreditos: true });
  check('Si el costo pasa el tope no empieza aunque diga que sí (409)', x.st === 409 && /tope/.test(x.datos?.error || '') && !x.cid, x);
  await pedir('/api/investigacion/apify/tope', { metodo: 'PUT', json: { topeUsd: 1 } });

  x = await lanzar({ opciones: { ...opciones, tema: `${opciones.tema} (inventa un link)` }, confirmoCreditos: true });
  check('Con el sí empieza (202)', x.st === 202 && x.cid, x);
  const d = await terminar(x.cid);
  const v = d?.resultado?.voz;
  check('Lee Reddit antes de la sesión y lo cuenta en el progreso', (d?.corrida?.progreso || []).some((p) => /Reddit leído/.test(p.texto || p)), d?.corrida?.progreso);
  check('El link inventado se corrige y termina lista', d?.corrida?.estado === 'lista' && !d.resultado?.incompleta && v, d?.corrida);
  const citas = v ? [v.dolor_masivo, v.deseo_masivo, ...v.dolores, ...v.deseos].flatMap((i) => i.citas || []) : [];
  const deReddit = citas.filter((c) => c.origen === 'reddit-apify');
  check('Las citas de Reddit quedan con la fecha y los votos reales (no la fecha falsa de la IA)', deReddit.length >= 3 && deReddit.every((c) => c.fecha !== '2020-01-01' && Number.isInteger(c.votos) && c.hipotesis === false), deReddit.slice(0, 2));
  check('Los dolores van ordenados por menciones', v && v.dolores.every((c, i, a) => !i || Number(a[i - 1].menciones) >= Number(c.menciones)), v?.dolores?.map((c) => c.menciones));
  check('El resultado guarda la lectura de Reddit (hilos y costo)', d?.resultado?.reddit?.estado === 'ok' && d.resultado.reddit.hilos > 0, d?.resultado?.reddit);

  x = await lanzar({ opciones: { tema: 'insomnio', paises: 'México' } });
  check('Sin palabras para Reddit no cuesta nada: empieza sin pedir el sí', x.st === 202 && x.cid, x);
  const d2 = await terminar(x.cid);
  check('…y termina lista con la búsqueda web', d2?.corrida?.estado === 'lista' && d2.resultado?.voz?.citas?.reddit_apify === 0, d2?.corrida);
  const v2 = d2?.resultado?.voz;
  const citas2 = v2 ? [v2.dolor_masivo, v2.deseo_masivo, ...v2.dolores, ...v2.deseos].flatMap((i) => i.citas || []) : [];
  check('Una cita web de hace más de 2 años queda como hipótesis', citas2.some((c) => c.hipotesis === true), citas2.map((c) => c.fecha));
}

try {
  await principal();
} catch (e) {
  check('La prueba terminó sin errores', false, String(e?.stack || e));
} finally {
  try {
    process.kill(-app.pid, 'SIGTERM');
  } catch {
    /* ya cerró */
  }
  await dormir(800);
  for (const cid of creadas) fs.rmSync(path.join(M.DIR, cid), { recursive: true, force: true });
  if (ajustesAntes) fs.writeFileSync(AJUSTES, ajustesAntes);
  else fs.rmSync(AJUSTES, { force: true });
  fs.rmSync(path.join(RAIZ, 'temp', `_modo-prueba-${PUERTO}`), { recursive: true, force: true });
  if (!fallas) fs.rmSync(TMP, { recursive: true, force: true });
  else console.log(`(registro de la app: ${path.join(TMP, 'app.log')})`);
  console.log(`\n${pasan}/${pasan + fallas} comprobaciones bien`);
  process.exit(fallas ? 1 : 0);
}
