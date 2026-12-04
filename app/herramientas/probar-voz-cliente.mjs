// Prueba del modo «Voz del cliente» de la Investigación (2026-12-04), SIN GASTAR: modo prueba, Claude falso y Apify
// simulado (nunca sale a internet). No lee ni escribe el .env: el token falso de Apify va en el entorno de la app de prueba.
//   ANUNCIOS_MODO_PRUEBA=1 node app/herramientas/probar-voz-cliente.mjs        (PUERTO=<n>, por defecto 4498)
// Revisa: el costo por fuente antes de gastar (Reddit, Amazon, YouTube y TikTok; tope de US$2), cada lector de Apify con la
// forma real de cada actor, una fuente que falla sin frenar a las demás, la validación (dolor y deseo masivo con
// frecuencia, intensidad y 3 frases; ranking por tema; mapa de lenguaje; cada cita con su link y los links leídos), el
// sellado (fecha y likes reales, hipótesis, orden por frecuencia × intensidad), «Mandar a Para el copy» (los hallazgos del
// producto que leen imágenes, landings, embudo y ganchos) y, con la app arrancada, el sí antes de leer, el tope y la corrida.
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
const F = await import('../server/lib/apify-fuentes.js');
const { erroresVoz, sellarVoz, frasesDe } = await import('../server/lib/modos-investigacion/voz-cliente.js');
const VC = await import('../server/lib/modos-investigacion/voz-para-copy.js');
const M = await import('../server/lib/modos-investigacion/index.js');
const INV = await import('../server/lib/investigacion.js');
const { PRODUCTOS } = await import('../server/lib/productos.js');
const { MODOS, disponible, aPublico } = await import('../server/lib/modos-investigacion/modos.js');

check('El modo existe, es propio de Kads, va en su pestaña y está disponible sin TrendTrack', MODOS['voz-cliente']?.propio && disponible('voz-cliente') && aPublico('voz-cliente').trendtrack === false && aPublico('voz-cliente').pestana === true);

// el costo, por fuente
const PLAN = { terminos: { es: ['barriga inflada'], en: ['bloated belly'] }, pais: 'Colombia' };
let e = F.estimar(PLAN);
check('El costo sale por fuente (Reddit, Amazon, YouTube y TikTok) con cuántos resultados', Object.keys(e.fuentes).join() === 'reddit,amazon,youtube,tiktok' && Object.values(e.fuentes).every((x) => x.resultados > 0 && x.costoUsd > 0) && e.resultados > 100, e);
check('Con las cuatro fuentes cabe en el tope por defecto de US$2', e.topeUsd === 2 && !e.pasaTope && e.costoUsd <= 2 && /US\$2,00/.test(e.texto), e.texto);
check('Con un tope de US$0,10 pasa el tope', F.estimar(PLAN, 0.1).pasaTope === true);
check('Solo con las fuentes elegidas', Object.keys(F.estimar({ ...PLAN, fuentes: ['amazon', 'tiktok'] }).fuentes).join() === 'amazon,tiktok');
check('Solo en español: Amazon busca en amazon.es y no en amazon.com', /amazon\.es/.test(F.estimar({ terminos: { es: ['barriga inflada'] } }).fuentes.amazon.detalle) && !/amazon\.com/.test(F.estimar({ terminos: { es: ['barriga inflada'] } }).fuentes.amazon.detalle));

// fechas y links
check('Lee la fecha de Amazon en inglés y en español', F.fechaDe('Reviewed in the United States on June 1, 2026') === '2026-06-01' && F.fechaDe('Revisado en España el 3 de marzo de 2026') === '2026-03-03');
F._paraPruebas({ ahora: Date.parse('2026-12-04T12:00:00Z') });
check('La fecha relativa de YouTube queda aproximada', F.fechaRelativa('3 months ago') === '2026-09-04' && F.fechaRelativa('hace 2 semanas') === '2026-11-20');
F._paraPruebas({});
check('Reconoce el link de cada red', ['https://old.reddit.com/r/x/', 'https://www.amazon.es/gp/customer-reviews/R1', 'https://youtu.be/abc', 'https://www.tiktok.com/@a/video/1'].map(F.fuenteDeUrl).join() === 'reddit,amazon,youtube,tiktok');
check('Un link de YouTube con otros parámetros es el mismo comentario', F.claveUrl('https://youtube.com/watch?lc=C1&v=V1&t=3s') === F.claveUrl('https://www.youtube.com/watch?v=V1&lc=C1'));

// cada lector, con la forma real de cada actor (Apify simulado)
const DIR_F = fs.mkdtempSync(path.join(RAIZ, 'temp', '_probar-voz-f-'));
F._paraPruebas({ token: 'falso', saldo: async () => ({ ok: true, restanteUsd: 5 }) });
let lr = await F.leer({ plan: PLAN, dir: DIR_F });
const vf = F.leerVoz(DIR_F);
check('Lee las cuatro fuentes y deja voz.json y voz.md', lr.estado === 'ok' && ['reddit', 'amazon', 'youtube', 'tiktok'].every((f) => lr.fuentes[f]?.estado === 'ok' && lr.fuentes[f].comentarios > 0) && fs.existsSync(path.join(DIR_F, 'voz.md')), lr);
check('Lo leído cuesta menos que el estimado', lr.costoUsd > 0 && lr.costoUsd <= e.costoUsd, [lr.costoUsd, e.costoUsd]);
const todos = (vf?.hilos || []).flatMap((h) => h.comentarios.map((c) => ({ ...c, fuente: h.fuente })));
check('Descarta lo de fuera del periodo (12 meses) y los comentarios del dueño del canal', !todos.some((c) => /3 años|3 years|Gracias por ver/.test(c.texto)) && todos.every((c) => c.fecha >= vf.desde), todos.filter((c) => c.fecha < vf.desde).slice(0, 2));
check('Cada reseña o comentario trae su link, fecha y likes', todos.every((c) => /^https:\/\//.test(c.url) && /^\d{4}-\d{2}-\d{2}$/.test(c.fecha) && Number.isInteger(c.votos)) && todos.some((c) => c.fuente === 'youtube' && c.fechaAprox), todos.slice(0, 2));
const md = fs.readFileSync(path.join(DIR_F, 'voz.md'), 'utf8');
check('voz.md trae cada fuente con su link para que la IA cite', ['amazon.com/gp/customer-reviews', 'amazon.es/gp/customer-reviews', 'youtube.com/watch?v=', 'tiktok.com/@', 'reddit.com/r/'].every((x) => md.includes(x)));
const unYt = vf.hilos.find((h) => h.fuente === 'youtube').comentarios[0];
check('datoDeVoz encuentra un comentario de YouTube leído (likes reales)', F.datoDeVoz(vf, unYt.url.replace('www.', ''))?.votos === unYt.votos);

lr = await F.leer({ plan: PLAN, dir: fs.mkdtempSync(path.join(RAIZ, 'temp', '_probar-voz-f-')) });
process.env.ANUNCIOS_APIFY_FALLA_FUENTE = 'tiktok';
const DIR_F2 = fs.mkdtempSync(path.join(RAIZ, 'temp', '_probar-voz-f-'));
lr = await F.leer({ plan: PLAN, dir: DIR_F2 });
delete process.env.ANUNCIOS_APIFY_FALLA_FUENTE;
check('Si TikTok falla, las otras fuentes siguen y TikTok queda con su motivo', lr.estado === 'ok' && lr.fuentes.tiktok.estado === 'falla' && /Apify respondió 500/.test(lr.fuentes.tiktok.motivo) && lr.fuentes.amazon.estado === 'ok', lr.fuentes);
check('voz.md dice qué fuente no se pudo leer', /TikTok \(NO se pudo/.test(fs.readFileSync(path.join(DIR_F2, 'voz.md'), 'utf8')));
F._paraPruebas({ token: 'falso', saldo: async () => ({ ok: true, restanteUsd: 0.2 }) });
lr = await F.leer({ plan: PLAN });
check('Sin saldo suficiente no lee nada y lo dice', lr.estado === 'sin-saldo' && /le quedan US\$0,20/.test(lr.motivo), lr);
F._paraPruebas({ token: null });
lr = await F.leer({ plan: PLAN });
check('Sin clave no lee nada y lo dice', lr.estado === 'sin-clave' && Object.values(lr.fuentes).every((x) => x.estado === 'sin-clave'), lr);
F._paraPruebas({});

// la validación
const URL_YT = unYt.url;
const URL_AMZ = vf.hilos.find((h) => h.fuente === 'amazon').comentarios[0].url;
const URL_RD = vf.hilos.find((h) => h.fuente === 'reddit').comentarios[0].url;
const URL_TT = vf.hilos.find((h) => h.fuente === 'tiktok').comentarios[0].url;
const cita = (fuente, fecha = '2026-10-01') => ({ frase: 'frase real', fuente, fecha });
const item = (texto, menciones, intensidad, tema, f = 'https://foro.ejemplo.co/1') => ({ texto, menciones, intensidad, tema, citas: [cita(f)] });
const ej = (f = 'https://foro.ejemplo.co/3') => ({ ejemplo: cita(f) });
const buena = () => ({
  voz: {
    dolor_masivo: { texto: 'Barriga inflada', menciones: 9, intensidad: 9, citas: [cita(URL_RD, '2020-01-01'), cita(URL_YT), cita(URL_AMZ)] },
    deseo_masivo: { texto: 'Sentirse liviana', menciones: 7, intensidad: 7, citas: [cita(URL_TT), cita('https://foro.ejemplo.co/2'), cita('https://foro.ejemplo.co/4')] },
    dolores: [item('a', 20, 2, 'Cómo se ve'), item('b', 9, 9, 'Cómo se ve', URL_AMZ), item('c', 5, 5, 'Vida social')],
    deseos: [item('d', 1, 3, 'Cómo se ve'), item('e', 4, 'alta', 'Confianza')],
    objeciones: [{ ...item('f', 3, 4, 'Dinero'), responder: 'r' }],
    ya_probo: [],
    lenguaje: ['globo', 'hinchada', 'bloated', 'inflada', 'panza', 'pesada', 'food baby', 'embarazada'].map((palabra, k) => ({ palabra, significado: 's', menciones: k, ...ej(k ? undefined : URL_YT) })),
    antes_despues: { antes: [{ expresion: 'x', ...ej() }, { expresion: 'y', ...ej() }], despues: [{ expresion: 'z', ...ej() }, { expresion: 'w', ...ej() }] },
    emociones: [{ emocion: 'vergüenza', menciones: 4, ...ej() }, { emocion: 'frustración', menciones: 3, ...ej() }],
    jerga: [{ pais: 'CO', palabra: 'barriga', significa: 'abdomen', ...ej() }],
    no_usan: [{ palabra: 'inflamación', dicen: 'inflada' }, { palabra: 'bienestar', dicen: 'liviana' }, { palabra: 'distensión', dicen: 'globo' }],
  },
});
check('Un resultado completo pasa la validación (con lo leído de las cuatro fuentes)', erroresVoz(buena(), vf).length === 0, erroresVoz(buena(), vf));
let r = buena();
r.voz.dolor_masivo.citas = r.voz.dolor_masivo.citas.slice(0, 2);
check('El dolor masivo lleva 3 frases reales', erroresVoz(r).some((x) => /dolor_masivo" lleva 3 frases/.test(x)));
r = buena();
delete r.voz.deseo_masivo.intensidad;
delete r.voz.deseo_masivo.menciones;
check('El deseo masivo lleva frecuencia e intensidad', erroresVoz(r).some((x) => /deseo_masivo.menciones/.test(x)) && erroresVoz(r).some((x) => /deseo_masivo.intensidad/.test(x)));
r = buena();
delete r.voz.dolores[1].tema;
delete r.voz.dolores[2].intensidad;
check('Cada dolor lleva su tema y su intensidad', erroresVoz(r).some((x) => /dolores\[1\]\.tema/.test(x)) && erroresVoz(r).some((x) => /dolores\[2\]\.intensidad/.test(x)));
r = buena();
r.voz.no_usan = r.voz.no_usan.slice(0, 2);
r.voz.antes_despues.despues = [];
r.voz.lenguaje = r.voz.lenguaje.slice(0, 5);
check('El mapa de lenguaje pide 8 palabras, antes y después, y 3 palabras que no usan', ['lenguaje', 'antes_despues', 'no_usan'].every((k) => erroresVoz(r).some((x) => x.includes(`voz.${k}`))), erroresVoz(r));
for (const [que, f] of [['Amazon', 'https://www.amazon.com/gp/customer-reviews/RINVENTADA'], ['YouTube', 'https://www.youtube.com/watch?v=inventado&lc=x'], ['TikTok', 'https://www.tiktok.com/@nadie/video/1'], ['Reddit', 'https://redd.it/zzz']]) {
  r = buena();
  r.voz.dolores[2].citas[0].fuente = f;
  check(`Con ${que} leído, un link suyo que no se leyó no pasa`, erroresVoz(r, vf).some((x) => /no está en lo leído/.test(x)));
}
const vf2 = F.leerVoz(DIR_F2);
r = buena();
r.voz.dolores[2].citas[0].fuente = 'https://www.tiktok.com/@nadie/video/1';
check('Si TikTok no se pudo leer, un link de TikTok de la búsqueda web no frena', !erroresVoz(r, vf2).some((x) => /no está en lo leído/.test(x)), erroresVoz(r, vf2));
r = buena();
r.voz.dolores[0].citas[0].fuente = 'sin link';
check('Una cita sin link no pasa', erroresVoz(r).some((x) => /Sin link no es cita/.test(x)));
r = buena();
delete r.voz.dolores[0].citas[0].fecha;
check('Una cita sin fecha AAAA-MM-DD no pasa', erroresVoz(r).some((x) => /AAAA-MM-DD/.test(x)));

// el sello
const s = sellarVoz(buena(), vf, { hoy: Date.parse('2026-12-04') });
const c0 = s.voz.dolor_masivo.citas[0];
const cYt = s.voz.dolor_masivo.citas[1];
check('El sello pone la fecha y los votos reales de Reddit (no los de la IA)', c0.fecha !== '2020-01-01' && Number.isInteger(c0.votos) && c0.origen === 'reddit-apify' && c0.hipotesis === false, c0);
check('…y los likes reales de YouTube, con la fecha aproximada', cYt.origen === 'youtube-apify' && cYt.votos === unYt.votos && cYt.fechaAprox === true && cYt.red === 'youtube', cYt);
check('Ordena el ranking por frecuencia × intensidad (9×9 antes que 20×2, y 20×2 antes que 5×5)', s.voz.dolores.map((x) => x.texto).join('') === 'bac', s.voz.dolores.map((x) => [x.texto, x.menciones, x.intensidad]));
check('Convierte «alta» en una intensidad de 1 a 10', s.voz.deseos.find((x) => x.texto === 'e').intensidad === 8);
check('Cuenta las citas de cada fuente', s.voz.citas.apify >= 4 && s.voz.citas.por_fuente.youtube >= 2 && s.voz.citas.por_fuente.amazon >= 2, s.voz.citas);
const sinVotosIA = sellarVoz({ voz: { ...buena().voz, deseo_masivo: { texto: 'x', citas: [{ frase: 'f', fuente: 'https://www.youtube.com/watch?v=otro', fecha: '2026-11-01', votos: 9999, likes: 9 }, { frase: 'g', fuente: 'https://foro.ejemplo.co/z' }] } } }, null, { hoy: Date.parse('2026-12-04') });
check('Los votos y likes que escribe la IA no se muestran', sinVotosIA.voz.deseo_masivo.citas[0].votos === undefined && sinVotosIA.voz.deseo_masivo.citas[0].likes === undefined);
check('Una cita sin fecha queda como hipótesis', sinVotosIA.voz.deseo_masivo.citas[1].hipotesis === true);
const vieja = sellarVoz({ voz: { ...buena().voz, deseo_masivo: { texto: 'x', citas: [cita('https://foro.ejemplo.co/9', '2022-01-01')] } } }, vf, { hoy: Date.parse('2026-12-04') });
check('Lo de hace más de 2 años queda como hipótesis', vieja.voz.deseo_masivo.citas[0].hipotesis === true);
check('Las frases reales salen sin repetir y las hipótesis al final', frasesDe(vieja.voz).at(-1).hipotesis === true && new Set(frasesDe(s.voz).map((c) => c.frase + c.fuente)).size === frasesDe(s.voz).length);

// «Mandar a Para el copy»
const h = VC.hallazgosDeVoz(s);
check('Los hallazgos de la voz llevan ids propios que el cerebro de copy acepta', h.length > 5 && h.every((x) => /^V[DSOF]\d{1,3}$/.test(x.id)) && h.some((x) => x.tipo === 'frase' && /^https/.test(x.fuente)), h.slice(0, 3));
check('El primer dolor es el dolor masivo', h.find((x) => x.tipo === 'dolor').texto === 'Barriga inflada');

// el costo sin clave
F._paraPruebas({ token: null });
const sinClave = M.costo('voz-cliente', { tema: 'barriga inflada', en: 'bloated belly' });
check('Sin clave de Apify: no hay costo y avisa que sigue con la web', sinClave.apify?.sinClave === true && /web/.test(sinClave.apify.texto) && sinClave.creditos.max === 0, sinClave);
F._paraPruebas({});
for (const d of [DIR_F, DIR_F2]) fs.rmSync(d, { recursive: true, force: true });
for (const d of fs.readdirSync(path.join(RAIZ, 'temp')).filter((x) => x.startsWith('_probar-voz-f-'))) fs.rmSync(path.join(RAIZ, 'temp', d), { recursive: true, force: true });

// ---------------------------------------------------------------- con la app
const TMP = fs.mkdtempSync(path.join(RAIZ, 'temp', '_probar-voz-'));
const AJUSTES = path.join(RAIZ, 'temp', '_investigacion', 'apify.json');
const ajustesAntes = fs.existsSync(AJUSTES) ? fs.readFileSync(AJUSTES) : null;
const env = { ...process.env };
for (const k of Object.keys(env)) if (/^(ANTHROPIC_|CLAUDE_CODE_OAUTH|KIE_|ELEVENLABS_|OPENAI_|CODEX_|APIFY_)/i.test(k)) delete env[k];
Object.assign(env, { PUERTO: String(PUERTO), ANUNCIOS_MODO_PRUEBA: '1', ANUNCIOS_PRUEBA_LIMPIO: '1', ANUNCIOS_SIN_GUARDADO: '1', ANUNCIOS_SIN_VIGILANCIA: '1', ANUNCIOS_CLAUDE_BIN: path.join(APP, 'server', 'claude', 'pruebas', 'claude-falso.js'), AIA_MOTOR: 'claude', APIFY_TOKEN: 'token-falso-de-prueba', ANUNCIOS_APIFY_SIMULADO: 'resultados', ANUNCIOS_APIFY_FALLA_FUENTE: 'tiktok' });
const log = fs.createWriteStream(path.join(TMP, 'app.log'));
const app = cp.spawn(process.execPath, ['server/index.js'], { cwd: APP, env, stdio: ['ignore', 'pipe', 'pipe'], detached: true });
app.stdout.pipe(log);
app.stderr.pipe(log);
const creadas = [];
const productos = [];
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

  let x = await pedir('/api/investigacion/modos?modo=voz-cliente');
  check('La pestaña pide sus corridas y el modo viene marcado como pestaña', x.st === 200 && x.datos?.modos?.some((m) => m.modo === 'voz-cliente' && m.pestana && m.disponible), x.datos?.modos);

  const opciones = { tema: 'barriga inflada después de comer', en: 'bloated belly', publico: 'mujeres de 30 a 50', paises: 'Colombia', idiomas: 'es,en', meses: 12, tope: 2, fuentes: 'reddit,amazon,youtube,tiktok' };
  x = await pedir(`/api/investigacion/modos/voz-cliente/costo?${new URLSearchParams(opciones)}`);
  check('El costo antes de gastar trae cada fuente, cuántos resultados y el total', x.st === 200 && Object.keys(x.datos?.apify?.fuentes || {}).length === 4 && x.datos.apify.resultados > 100 && x.datos.apify.costoUsd <= 2, x.datos);

  x = await lanzar({ opciones });
  check('Sin el sí no empieza (428) y trae el costo de Apify por fuente', x.st === 428 && x.datos?.apify?.fuentes?.amazon && !x.cid, x);
  x = await lanzar({ opciones: { ...opciones, tope: 0.1 }, confirmoCreditos: true });
  check('Si el costo pasa el tope no empieza aunque diga que sí (409)', x.st === 409 && /tope/.test(x.datos?.error || '') && !x.cid, x);
  x = await lanzar({ opciones: { ...opciones, en: '' }, confirmoCreditos: true });
  check('Con inglés pero sin las palabras en inglés pide escribirlas (400)', x.st === 400 && /inglés/.test(x.datos?.error || ''), x);

  x = await lanzar({ opciones: { ...opciones, tema: `${opciones.tema} (inventa un link)` }, confirmoCreditos: true });
  check('Con el sí empieza (202)', x.st === 202 && x.cid, x);
  const d = await terminar(x.cid);
  const v = d?.resultado?.voz;
  check('Lee con Apify antes de la sesión y lo cuenta en el progreso', (d?.corrida?.progreso || []).some((p) => /Leído con Apify: Reddit \d+, Amazon \d+, YouTube \d+/.test(p.texto || p)), d?.corrida?.progreso);
  check('TikTok falló (simulado) y lo dice; las demás fuentes sí se leyeron', d?.corrida?.apify?.fuentes?.tiktok?.estado === 'falla' && d.corrida.apify.fuentes.amazon.estado === 'ok', d?.corrida?.apify);
  check('El link inventado se corrige y termina lista', d?.corrida?.estado === 'lista' && !d.resultado?.incompleta && v, d?.corrida);
  const citas = v ? [v.dolor_masivo, v.deseo_masivo, ...v.dolores, ...v.deseos].flatMap((i) => i.citas || []) : [];
  const leidas = citas.filter((c) => /-apify$/.test(c.origen || ''));
  check('Las citas leídas quedan con la fecha y los likes reales, de varias fuentes', leidas.length >= 5 && leidas.every((c) => c.fecha !== '2020-01-01' && Number.isInteger(c.votos)) && new Set(leidas.map((c) => c.red)).size >= 3, leidas.slice(0, 3));
  check('El ranking va ordenado por frecuencia × intensidad', v && v.dolores.every((c, i, a) => !i || a[i - 1].menciones * a[i - 1].intensidad >= c.menciones * c.intensidad), v?.dolores?.map((c) => [c.menciones, c.intensidad]));
  check('El resultado guarda lo leído con Apify (fuentes y costo)', d?.resultado?.apify?.fuentes?.reddit?.estado === 'ok' && d.resultado.apify.costoUsd > 0, d?.resultado?.apify);

  x = await pedir('/api/investigacion/modos?modo=voz-cliente');
  check('La pestaña lista la corrida', x.datos?.corridas?.some((c) => c.id === d?.corrida?.id));

  // «Mandar a Para el copy»
  x = await pedir(`/api/investigacion/modos/corrida/${d?.corrida?.id}/para-copy`, { json: {} });
  check('Sin producto pide elegirlo (400)', x.st === 400 && /producto/.test(x.datos?.error || ''), x);
  const prod = await pedir('/api/productos', { json: { nombre: 'Producto de prueba voz' } });
  const pid = prod.datos?.id;
  if (pid) productos.push(pid);
  x = await pedir(`/api/investigacion/modos/corrida/${d?.corrida?.id}/para-copy`, { json: { producto: pid } });
  check('Con producto guarda la voz como hallazgos del producto', x.st === 200 && x.datos?.guardado?.hallazgos > 5, x);
  x = await pedir(`/api/investigacion/${pid}/evidencia`);
  check('La evidencia del producto (la que leen los lotes de imágenes) ya trae la voz', x.st === 200 && x.datos?.dolores?.some((h) => /^VD/.test(h.id)) && x.datos.frases.some((h) => h.estado === 'respaldado'), x.datos);
  x = await pedir(`/api/investigacion/${pid}/para-copy`);
  check('«Para el copy» (landings, embudo, ganchos) trae la voz, su jerga y lo que se evita', x.st === 200 && x.datos?.voz_cliente?.dolor_masivo && x.datos.jerga.length >= 5 && x.datos.evitar.length >= 3, x.datos);
  const mdInv = INV.aMarkdown(pid) || '';
  check('El texto de la investigación que leen las tareas trae la voz del cliente', /Voz del cliente/.test(mdInv) && /Dolor masivo/.test(mdInv) && /No digas/.test(mdInv), mdInv.slice(0, 300));
  check('El dolor lleva la frase real de la gente, no solo el resumen', /\[VD1\] resumen: .* dicen: «/.test(mdInv) && x.datos?.dolores?.some((h) => /^VD/.test(h.id) && h.dicen), mdInv.split('\n').find((l) => l.includes('[VD1]')));
  check('La jerga de otro país y las palabras en inglés quedan marcadas para no usarlas', /Jerga de otro país \(no la uses en Colombia\): «la panza»/.test(mdInv) && /En inglés \(solo referencia/.test(mdInv) && !/Palabras de la gente en Colombia:[^\n]*bloated/.test(mdInv), mdInv.split('\n').filter((l) => /Jerga|inglés|Palabras/.test(l)));
  check('En «Para el copy» cada frase lleva su idioma (las de otro idioma con traducción y al final, sin repetir), los deseos lo que dice la gente y las objeciones cómo responderlas', (() => { const vf = (x.datos?.frases || []).filter((h) => /^VF/.test(h.id)); const i = vf.findIndex((h) => h.idioma === 'otro'); return vf.length >= 5 && vf.every((h) => h.idioma) && vf.filter((h) => h.idioma === 'otro').every((h) => h.traduccion) && (i === -1 || vf.slice(i).every((h) => h.idioma === 'otro')) && new Set(vf.map((h) => h.texto)).size === vf.length; })() && x.datos.objeciones?.some((h) => /^VO/.test(h.id) && h.responder) && x.datos.deseos?.some((h) => /^VS/.test(h.id) && h.dicen), x.datos?.frases?.slice(-3));
  check('Guarda lo que ya probó, los tiempos y los momentos, y el antes con cuántas personas', /Ya probó y no le sirvió/.test(mdInv) && /a la semana/.test(mdInv) && /frente al espejo/.test(mdInv) && /personas\)/.test(mdInv) && x.datos?.tiempos?.length >= 2, mdInv.slice(-900));
  x = await pedir(`/api/investigacion/modos/corrida/${d?.corrida?.id}`);
  check('La corrida recuerda a qué producto se mandó', x.datos?.corrida?.paraCopy?.producto === pid, x.datos?.corrida?.paraCopy);

  x = await lanzar({ opciones: { tema: 'insomnio', paises: 'México', fuentes: 'ninguna' } });
  check('Sin fuentes de Apify no cuesta nada: empieza sin pedir el sí', x.st === 202 && x.cid, x);
  const d2 = await terminar(x.cid);
  check('…y termina lista con la búsqueda web', d2?.corrida?.estado === 'lista' && d2.resultado?.voz?.citas?.apify === 0, d2?.corrida);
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
  for (const id of productos) fs.rmSync(path.join(PRODUCTOS, id), { recursive: true, force: true });
  if (ajustesAntes) fs.writeFileSync(AJUSTES, ajustesAntes);
  else fs.rmSync(AJUSTES, { force: true });
  fs.rmSync(path.join(RAIZ, 'temp', `_modo-prueba-${PUERTO}`), { recursive: true, force: true });
  if (!fallas) fs.rmSync(TMP, { recursive: true, force: true });
  else console.log(`(registro de la app: ${path.join(TMP, 'app.log')})`);
  console.log(`\n${pasan}/${pasan + fallas} comprobaciones bien`);
  process.exit(fallas ? 1 : 0);
}
