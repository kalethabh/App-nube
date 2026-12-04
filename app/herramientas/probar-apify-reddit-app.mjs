// Prueba de «leer Reddit con Apify» con la app arrancada (2026-12-04), SIN GASTAR: modo prueba, Claude falso y Apify
// simulado (nunca sale a internet). No escribe ni lee el .env: el token falso va en el entorno de la app de prueba.
//   node app/herramientas/probar-apify-reddit-app.mjs        (PUERTO=<n>, por defecto 4496)
// Revisa las rutas: si hay clave (nunca su valor), el plan que propone la IA con su costo, que sin el sí no se lanza la
// investigación, el tope (cambiarlo y que bloquee), y que con el sí la app lee Reddit ANTES de la sesión de la IA y deja
// la voz (voz.json y voz.md) en la carpeta del producto. Al terminar deja todo como estaba.
import fs from 'node:fs';
import path from 'node:path';
import cp from 'node:child_process';
import { fileURLToPath } from 'node:url';

const APP = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const RAIZ = path.resolve(APP, '..');
const PUERTO = Number(process.env.PUERTO) || 4496;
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
  const r = await fetch(BASE + ruta, { method: o.metodo || (cuerpo !== undefined ? 'POST' : 'GET'), headers: { Accept: 'application/json', ...(cuerpo !== undefined ? { 'Content-Type': 'application/json' } : {}) }, body: cuerpo, signal: AbortSignal.timeout(120000) });
  return { st: r.status, datos: await r.json().catch(() => null) };
}

const TMP = fs.mkdtempSync(path.join(RAIZ, 'temp', '_probar-apify-'));
const AJUSTES = path.join(RAIZ, 'temp', '_investigacion', 'apify.json');
const ajustesAntes = fs.existsSync(AJUSTES) ? fs.readFileSync(AJUSTES) : null;
const env = { ...process.env };
for (const k of Object.keys(env)) if (/^(ANTHROPIC_|CLAUDE_CODE_OAUTH|KIE_|ELEVENLABS_|OPENAI_|CODEX_|APIFY_)/i.test(k)) delete env[k];
Object.assign(env, { PUERTO: String(PUERTO), ANUNCIOS_MODO_PRUEBA: '1', ANUNCIOS_PRUEBA_LIMPIO: '1', ANUNCIOS_SIN_GUARDADO: '1', ANUNCIOS_CLAUDE_BIN: path.join(APP, 'server', 'claude', 'pruebas', 'claude-falso.js'), AIA_MOTOR: 'claude', APIFY_TOKEN: 'token-falso-de-prueba', ANUNCIOS_APIFY_SIMULADO: 'resultados' });
const log = fs.createWriteStream(path.join(TMP, 'app.log'));
const app = cp.spawn(process.execPath, ['server/index.js'], { cwd: APP, env, stdio: ['ignore', 'pipe', 'pipe'], detached: true });
app.stdout.pipe(log);
app.stderr.pipe(log);
let producto = null;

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

  let r = await pedir('/api/productos', { json: { nombre: 'Gotas Reddit', tipo: 'fisico', descripcion: 'Gotas para la barriga inflada.' } });
  producto = r.datos?.id;
  if (!check('Se crea el producto', r.st === 201 && producto, r)) return;
  const dir = path.join(RAIZ, 'temp', '_productos', producto);
  cp.execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'lavfi', '-i', 'color=c=0x3355cc:s=400x400', '-frames:v', '1', path.join(dir, 'fotos', '1.png')]);
  const pj = JSON.parse(fs.readFileSync(path.join(dir, 'producto.json'), 'utf8'));
  fs.writeFileSync(path.join(dir, 'producto.json'), JSON.stringify({ ...pj, fotos: ['fotos/1.png'] }));

  r = await pedir('/api/investigacion/apify/tope', { metodo: 'PUT', json: { topeUsd: 1 } });
  r = await pedir(`/api/investigacion/${producto}`);
  check('La investigación dice si hay clave de Apify y el tope (sin el valor del token)', r.st === 200 && r.datos?.reddit?.clave === true && r.datos.reddit.topeUsd === 1 && !JSON.stringify(r.datos).includes('token-falso'), r.datos?.reddit);

  r = await pedir(`/api/investigacion/${producto}/reddit/plan`, { json: {} });
  const plan = r.datos?.plan;
  check('La IA propone el plan (español, inglés, subreddits) y la app muestra su costo', r.st === 200 && r.datos.origen === 'ia' && plan?.terminos?.en?.length >= 1 && plan.subreddits.length >= 1 && r.datos.costo?.costoUsd > 0 && /US\$/.test(r.datos.costo.texto), r.datos);
  check('El plan trae el saldo de Apify (simulado)', r.datos?.saldo?.restanteUsd > 0, r.datos?.saldo);

  r = await pedir(`/api/investigacion/${producto}`, { json: { conReddit: true, planReddit: plan } });
  check('Sin el sí: no se lanza la investigación y vuelve el costo', r.st === 200 && r.datos?.tarea === null && r.datos?.reddit?.necesitaConfirmar === true, r.datos);
  r = await pedir(`/api/investigacion/${producto}`);
  check('… y la tarea sigue sin empezar', r.datos?.tarea?.estado === 'sin', r.datos?.tarea);

  r = await pedir('/api/investigacion/apify/tope', { metodo: 'PUT', json: { topeUsd: 0.1 } });
  check('El tope se cambia (US$0,10)', r.st === 200 && r.datos?.topeUsd === 0.1, r);
  r = await pedir(`/api/investigacion/${producto}`, { json: { conReddit: true, planReddit: plan, confirmoReddit: true } });
  check('Con un costo que pasa el tope no se lanza aunque diga que sí', r.datos?.tarea === null && r.datos?.reddit?.pasaTope === true, r.datos);
  r = await pedir('/api/investigacion/apify/tope', { metodo: 'PUT', json: { topeUsd: 99 } });
  check('Un tope fuera de rango se rechaza', r.st === 400, r);
  await pedir('/api/investigacion/apify/tope', { metodo: 'PUT', json: { topeUsd: 1 } });

  r = await pedir(`/api/investigacion/${producto}`, { json: { conReddit: true, planReddit: plan, confirmoReddit: true } });
  check('Con el sí: se lanza', r.st === 202 && r.datos?.tarea, r.datos);
  const hasta = Date.now() + 90000;
  let t = null;
  while (Date.now() < hasta) {
    t = (await pedir(`/api/investigacion/${producto}`)).datos?.tarea;
    if (t?.reddit?.estado && t.reddit.estado !== 'leyendo') break;
    await dormir(500);
  }
  check('Lee Reddit ANTES de la sesión de la IA y lo cuenta en el progreso', t?.reddit?.estado === 'ok' && t.reddit.hilos > 0 && (t.progreso || []).some((p) => /Reddit leído/.test(p)), t);
  const voz = path.join(dir, 'investigacion', 'reddit');
  check('Deja voz.json y voz.md en la carpeta del producto, con el plan confirmado', fs.existsSync(path.join(voz, 'voz.json')) && fs.existsSync(path.join(voz, 'voz.md')) && fs.existsSync(path.join(voz, 'plan.json')));
  r = await pedir(`/api/investigacion/${producto}/reddit`);
  check('GET …/reddit resume la última lectura', r.datos?.ultima?.hay === true && r.datos.ultima.hilos > 0, r.datos);
  // que termine la sesión falsa antes de borrar
  const fin = Date.now() + 60000;
  while (Date.now() < fin && (await pedir(`/api/investigacion/${producto}`)).datos?.tarea?.estado === 'investigando') await dormir(700);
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
  await dormir(500);
  if (producto) fs.rmSync(path.join(RAIZ, 'temp', '_productos', producto), { recursive: true, force: true });
  if (ajustesAntes) fs.writeFileSync(AJUSTES, ajustesAntes);
  else fs.rmSync(AJUSTES, { force: true });
  if (!fallas) fs.rmSync(TMP, { recursive: true, force: true });
  else console.log(`(registro de la app: ${path.join(TMP, 'app.log')})`);
  console.log(`\n${pasan}/${pasan + fallas} comprobaciones bien`);
  process.exit(fallas ? 1 : 0);
}
