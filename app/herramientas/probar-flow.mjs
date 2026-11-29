// Prueba de las imágenes con TU CUENTA DE GEMINI en Google Flow (2026-11-29d: app/server/lib/flow/), SIN Google y SIN
// GASTAR NADA: un Flow FALSO local (flow-falso.mjs), Chromium sin ventana, un Codex falso para el respaldo de ChatGPT y la
// app en modo prueba.
//   node app/herramientas/probar-flow.mjs        (PUERTO=<n>, por defecto 4497; la parte en proceso usa PUERTO+1)
// Revisa: genera y baja la imagen con Nano Banana Pro, 1 salida, las referencias y la proporción (recorta 4:5); una a la
// vez; tope diario, «actividad inusual», filtro, costo en créditos (no pulsa Generar) y sin sesión; las landings siguen
// con ChatGPT cuando Flow se cae; Ajustes (estado, revisar, elegir); la puerta interna (token, rutas fuera de la app);
// un lote de anuncios de imagen hecho con Flow y otro que sigue con ChatGPT al llegar al tope; el costo dice «sin costo».
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import cp from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { arrancarFlowFalso } from './flow-falso.mjs';

const APP = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const RAIZ = path.resolve(APP, '..');
const PUERTO = Number(process.env.PUERTO) || 4497;
const PUERTO_LOCAL = PUERTO + 1;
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
const t0 = Date.now();
const CHROME = process.env.KADS_FLOW_CHROME || ['/opt/pw-browsers/chromium-1243/chrome-linux64/chrome', '/usr/bin/chromium', '/usr/bin/google-chrome'].find((c) => fs.existsSync(c));
if (!CHROME) {
  console.log('  (sin Chromium en este equipo: no se puede probar Flow)');
  process.exit(0);
}
const TMP = fs.mkdtempSync(path.join(RAIZ, 'temp', '_probar-flow-'));
const ffmpeg = (args) => cp.execFileSync('ffmpeg', ['-v', 'error', '-y', ...args]);
const medir = (f) => cp.execFileSync('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height', '-of', 'csv=p=0', f]).toString().trim().split(',').map(Number);
const FOTO = path.join(TMP, 'producto.png');
ffmpeg(['-f', 'lavfi', '-i', 'color=c=0xcc3355:s=640x640', '-frames:v', '1', FOTO]);

// el Codex falso (el respaldo de ChatGPT): una imagen de 9x16 sin tocar la cuenta
const CODEX_FALSO = path.join(TMP, 'codex-falso.mjs');
fs.writeFileSync(CODEX_FALSO, `import fs from 'node:fs'; import path from 'node:path'; import { execFileSync } from 'node:child_process';
let e = ''; process.stdin.on('data', (d) => (e += d)); process.stdin.on('end', () => {
  const hilo = 'hilo-' + Date.now() + '-' + Math.random().toString(36).slice(2, 7);
  console.log(JSON.stringify({ type: 'thread.started', thread_id: hilo }));
  const dir = path.join(process.env.CODEX_HOME, 'generated_images', hilo); fs.mkdirSync(dir, { recursive: true });
  const ruta = path.join(dir, 'img.png');
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'lavfi', '-i', 'color=c=0x22aa55:s=1024x1024', '-frames:v', '1', ruta]);
  console.log(JSON.stringify({ type: 'item.completed', item: { type: 'agent_message', text: ruta } }));
});`);
const CODEX_HOME = path.join(TMP, 'codex-home');
fs.mkdirSync(CODEX_HOME, { recursive: true });

const flow = await arrancarFlowFalso({ dir: path.join(TMP, 'falso') });

// ------------------------------------------------------------ 1. el motor de Flow, en este proceso
async function enProceso() {
  Object.assign(process.env, {
    PUERTO: String(PUERTO_LOCAL),
    ANUNCIOS_MODO_PRUEBA: '1',
    KADS_FLOW_URL: flow.url,
    KADS_FLOW_HEADLESS: '1',
    KADS_FLOW_CHROME: CHROME,
    ANUNCIOS_CODEX_BIN: CODEX_FALSO,
    AIA_CODEX_HOME: CODEX_HOME,
  });
  const { generarConFlow } = await import('../server/lib/flow/generar.js');
  const { cerrarNavegador } = await import('../server/lib/flow/navegador.js');
  const marcas = (e) => Object.keys(e || {}).filter((k) => e[k] === true);
  try {
    flow.escenario('ok');
    let destino = path.join(TMP, 'a-4x5.png');
    let r = await generarConFlow({ prompt: 'una botella en una mesa', referencias: [FOTO], aspecto: '4:5', rutaDestino: destino, plazoMs: 60000 });
    const p = flow.pedidos.at(-1);
    check('Genera con Nano Banana Pro, 1 salida, la referencia y el prompt', r.modeloReal === 'Nano Banana Pro (Google Flow)' && r.creditos === 0 && p?.modelo === 'Nano Banana Pro' && p.salidas === '1' && p.archivos?.[0] === 'producto.png' && p.prompt === 'una botella en una mesa', { r, p });
    const [w, h] = medir(destino);
    check('Pide 3:4 (lo más cercano a 4:5) y la deja recortada en 4:5', p?.ratio === '3:4' && Math.abs(w / h - 0.8) < 0.01, { ratio: p?.ratio, w, h });
    r = await generarConFlow({ prompt: 'otra', referencias: [], aspecto: '2.1' === '' ? '' : '9:16', rutaDestino: path.join(TMP, 'a-9x16.png'), modelo: '2.1', plazoMs: 60000 });
    check('Con el modelo 2.1 elige Nano Banana 2.1', flow.pedidos.at(-1)?.modelo === 'Nano Banana 2.1' && /2\.1/.test(r.modeloReal), flow.pedidos.at(-1));

    // una a la vez
    const n0 = flow.pedidos.length;
    const tiempos = [];
    await Promise.all([1, 2, 3].map(async (i) => {
      const ini = Date.now();
      await generarConFlow({ prompt: `cola ${i}`, aspecto: '1:1', rutaDestino: path.join(TMP, `cola-${i}.png`), plazoMs: 60000 });
      tiempos.push([ini, Date.now()]);
    }));
    const fines = tiempos.map((t) => t[1]).sort((a, b) => a - b);
    check('Tres pedidos a la vez se hacen de a uno (en cola)', flow.pedidos.length - n0 === 3 && fines[1] - fines[0] > 900 && fines[2] - fines[1] > 900, { fines: fines.map((f) => f - fines[0]) });

    for (const [esc, marca, texto] of [['limite', 'limite', /tope diario/], ['bloqueo', 'bloqueo', /actividad inusual/], ['filtro', 'contenido', /filtro/], ['sinsesion', 'sinSesion', /sesión/]]) {
      flow.escenario(esc);
      try {
        await generarConFlow({ prompt: esc, aspecto: '1:1', rutaDestino: path.join(TMP, `${esc}.png`), plazoMs: 30000 });
        check(`«${esc}»: se detiene con su aviso`, false, 'no falló');
      } catch (e) {
        check(`«${esc}»: se detiene con su aviso (${marca})`, e?.[marca] === true && texto.test(e.message) && !fs.existsSync(path.join(TMP, `${esc}.png`)), { marcas: marcas(e), m: e.message });
      }
    }
    flow.escenario('costo');
    const antesCosto = flow.pedidos.length;
    try {
      await generarConFlow({ prompt: 'costo', aspecto: '1:1', rutaDestino: path.join(TMP, 'costo.png'), plazoMs: 30000 });
      check('Con costo en créditos no genera', false);
    } catch (e) {
      check('Si Flow muestra un costo en créditos, NO pulsa Generar y lo avisa', e?.costo === true && flow.pedidos.length === antesCosto && /créditos/.test(e.message), { marcas: marcas(e), pedidos: flow.pedidos.length - antesCosto });
    }
    const fallos = path.join(RAIZ, 'temp', `_modo-prueba-${PUERTO_LOCAL}`, 'flow', 'fallos');
    check('Cada fallo deja una captura para ver qué cambió', fs.existsSync(fallos) && fs.readdirSync(fallos).filter((f) => f.endsWith('.png')).length >= 4);

    // las landings: con Flow y, si se cae, siguen con ChatGPT
    const { elegirMotorImagenesLandings } = await import('../server/lib/motor-imagenes.js');
    elegirMotorImagenesLandings('flow');
    const { generarImagenLanding } = await import('../server/lib/landings/imagen.js');
    flow.escenario('ok');
    r = await generarImagenLanding({ prompt: 'landing', referencias: [FOTO], aspecto: '2:3', rutaDestino: path.join(TMP, 'landing-1.png') });
    const [lw, lh] = medir(path.join(TMP, 'landing-1.png'));
    check('Landing con tu cuenta de Gemini (y recortada a 2:3)', r.motor === 'flow' && Math.abs(lw / lh - 2 / 3) < 0.01, { r, lw, lh });
    flow.escenario('limite');
    r = await generarImagenLanding({ prompt: 'landing 2', referencias: [FOTO], aspecto: '1:1', rutaDestino: path.join(TMP, 'landing-2.png') });
    check('Al llegar al tope de Flow, la landing sigue con ChatGPT', r.motor === 'chatgpt' && fs.existsSync(path.join(TMP, 'landing-2.png')), r);
    const antesLanding = flow.pedidos.length;
    flow.escenario('ok');
    r = await generarImagenLanding({ prompt: 'landing 3', aspecto: '1:1', rutaDestino: path.join(TMP, 'landing-3.png') });
    check('…y no vuelve a insistir con Flow durante un rato', r.motor === 'chatgpt' && flow.pedidos.length === antesLanding, r);
  } finally {
    await cerrarNavegador();
  }
}

// ------------------------------------------------------------ 2. la app: Ajustes, la puerta interna y un lote con Flow
async function conLaApp() {
  const ENV = path.join(RAIZ, '.env');
  const envPropio = !fs.existsSync(ENV);
  if (envPropio) fs.writeFileSync(ENV, '# Lo escribió probar-flow.mjs: claves falsas.\nKIE_API_KEY=simulada\nELEVENLABS_API_KEY=simulada\n');
  const env = { ...process.env };
  for (const k of Object.keys(env)) if (/^(ANTHROPIC_|CLAUDE_CODE_OAUTH|KIE_|ELEVENLABS_|OPENAI_|CODEX_|FALSO_|KADS_SUPABASE)/i.test(k)) delete env[k];
  Object.assign(env, { PUERTO: String(PUERTO), ANUNCIOS_MODO_PRUEBA: '1', ANUNCIOS_PRUEBA_LIMPIO: '1', ANUNCIOS_SIN_GUARDADO: '1', ANUNCIOS_CLAUDE_BIN: path.join(APP, 'server', 'claude', 'pruebas', 'claude-falso.js'), AIA_MOTOR: 'claude', OFICINA_SIN_SEGUIMIENTO: '1', KADS_FLOW_URL: flow.url, KADS_FLOW_HEADLESS: '1', KADS_FLOW_CHROME: CHROME, KADS_FLOW_LATIDO_MS: '300', ANUNCIOS_CODEX_BIN: CODEX_FALSO, AIA_CODEX_HOME: CODEX_HOME, NO_PROXY: '127.0.0.1,localhost', no_proxy: '127.0.0.1,localhost' });
  const log = fs.createWriteStream(path.join(TMP, 'app.log'));
  const app = cp.spawn(process.execPath, ['server/index.js'], { cwd: APP, env, stdio: ['ignore', 'pipe', 'pipe'], detached: true });
  app.stdout.pipe(log);
  app.stderr.pipe(log);
  const creados = { producto: null, lotes: [] };
  async function pedir(ruta, o = {}) {
    const cuerpo = o.json !== undefined ? JSON.stringify(o.json) : o.cuerpo;
    const r = await fetch(BASE + ruta, { method: o.metodo || (cuerpo !== undefined ? 'POST' : 'GET'), headers: { Accept: 'application/json', Origin: BASE, ...(o.json !== undefined ? { 'Content-Type': 'application/json' } : {}), ...(o.headers || {}) }, body: cuerpo, signal: AbortSignal.timeout(120000) });
    const tipo = r.headers.get('content-type') || '';
    return { st: r.status, datos: tipo.includes('json') ? await r.json().catch(() => null) : null };
  }
  async function esperarLote(lote) {
    for (let i = 0; i < 300; i++) {
      const d = (await pedir(`/api/imagen-ads/${lote}`)).datos;
      if (['listo', 'error'].includes(d?.conductor?.estado) || (d?.conductor?.estado === 'pausado' && d?.conductor?.motivo !== 'detenido')) return d;
      await dormir(1000);
    }
    return null;
  }
  const modelosDelLote = (lote) => {
    const textos = [];
    const recorrer = (d) => {
      for (const e of fs.readdirSync(d, { withFileTypes: true })) {
        const p = path.join(d, e.name);
        if (e.isDirectory()) recorrer(p);
        else if (/log-modelos.*\.json$/.test(e.name)) textos.push(fs.readFileSync(p, 'utf8'));
      }
    };
    recorrer(path.join(RAIZ, 'temp', lote));
    return textos.join('\n');
  };
  try {
    let arriba = false;
    for (let i = 0; i < 120 && !arriba; i++) {
      try {
        arriba = (await pedir('/api/flow/estado')).st === 200;
      } catch {
        await dormir(500);
      }
    }
    if (!check('La app de prueba arranca', arriba)) return;
    let r = await pedir('/api/flow/estado');
    check('Ajustes ve Chrome y la sesión sin revisar', r.datos?.navegador?.chrome === true && r.datos.sesion === 'sin-revisar' && r.datos.modelo === 'pro', r.datos);
    r = await pedir('/api/flow/ajustes', { metodo: 'PUT', json: { imagenes: 'flow', landings: 'flow', modelo: 'pro' } });
    check('Elegir tu cuenta de Gemini para anuncios de imagen y landings', r.datos?.motores?.imagenes === 'flow' && r.datos.motores.landings === 'flow', r.datos);
    r = await pedir('/api/flow/ajustes', { metodo: 'PUT', json: { imagenes: 'kie' } });
    check('kie.ai no se puede elegir para anuncios de imagen', r.st === 400, r);
    flow.escenario('sinsesion');
    r = await pedir('/api/flow/revisar', { json: {} });
    check('Revisar sin sesión lo dice', r.datos?.sesion === 'sin-sesion', r.datos);
    flow.escenario('ok');
    r = await pedir('/api/flow/revisar', { json: {} });
    check('Revisar con sesión: conectada', r.datos?.sesion === 'ok', r.datos);
    r = await pedir('/api/imagen-ads/opciones');
    check('El formulario dice «sin costo» con tu cuenta de Gemini', r.datos?.costo?.conFlow === true && r.datos.costo.dolaresPorImagen === 0, r.datos?.costo);

    // la puerta interna
    r = await pedir('/api/flow/generar', { json: { prompt: 'x', rutaDestino: path.join(TMP, 'x.png') } });
    check('La puerta interna sin token no existe (404)', r.st === 404, r.st);
    const tok = (await pedir('/api/flow/__prueba-token')).datos;
    r = await pedir('/api/flow/generar', { json: { prompt: 'x', rutaDestino: path.join(os.tmpdir(), 'fuera.png') }, headers: { 'x-kads-flow': tok.token } });
    check('…con token, una ruta fuera de la app se rechaza (400)', r.st === 400, r);
    const { generarConFlowRemoto } = await import('../../produccion/flow-cliente.js');
    const res = await generarConFlowRemoto({ ...tok, modelo: 'pro' }, { prompt: 'desde el motor', referencias: [FOTO], aspecto: '1:1', rutaDestino: path.join(TMP, 'remota.png') });
    check('El motor pide una imagen por la puerta interna (con latidos mientras espera)', res.modeloReal === 'Nano Banana Pro (Google Flow)' && fs.existsSync(path.join(TMP, 'remota.png')), res);

    // un lote de anuncios de imagen con Flow
    r = await pedir('/api/productos', { json: { nombre: 'Gotas Flow', tipo: 'fisico', descripcion: 'Gotas de vitaminas para el cabello.' } });
    creados.producto = r.datos?.id;
    await pedir(`/api/productos/${creados.producto}/fotos/1`, { metodo: 'PUT', cuerpo: fs.readFileSync(FOTO), headers: { 'Content-Type': 'image/png' } });
    const unLote = async (cantidad, estructuras) => {
      const c = await pedir('/api/imagen-ads', { json: { productoId: creados.producto, fotoProducto: 1, datos: { nombre: 'Gotas Flow', pais: 'Colombia', idioma: 'es' }, formatos: ['1:1'], logo: null, usarInvestigacion: false, cantidad, modo: 'nuevos', estructuras } });
      const lote = c.datos?.lote;
      if (!lote) return { c };
      creados.lotes.push(lote);
      await pedir(`/api/imagen-ads/${lote}/generar`, { json: { costoMaximoConfirmado: 0 } });
      return { lote, vista: await esperarLote(lote) };
    };
    const n0 = flow.pedidos.length;
    let { lote, vista } = await unLote(2, ['F33', 'F35']);
    check('Un lote de 2 con tu cuenta de Gemini termina', vista?.conductor?.estado === 'listo', vista?.conductor);
    check('…sus 2 imágenes las hizo Flow con Nano Banana Pro, de a una', flow.pedidos.length - n0 === 2 && flow.pedidos.slice(n0).every((p) => p.modelo === 'Nano Banana Pro' && p.salidas === '1') && /Google Flow/.test(modelosDelLote(lote)), { pedidos: flow.pedidos.slice(n0) });
    flow.escenario('limite');
    ({ lote, vista } = await unLote(1, ['F36']));
    check('Al llegar al tope de Flow, el lote sigue con ChatGPT y termina', vista?.conductor?.estado === 'listo' && /gpt-image/.test(modelosDelLote(lote)), { conductor: vista?.conductor, modelos: modelosDelLote(lote).slice(0, 300) });
    flow.escenario('ok');
  } finally {
    try {
      process.kill(-app.pid, 'SIGTERM');
      await dormir(1500);
      process.kill(-app.pid, 'SIGKILL');
    } catch {
      /* ya cerró */
    }
    for (const l of creados.lotes) if (l) fs.rmSync(path.join(RAIZ, 'temp', l), { recursive: true, force: true });
    if (creados.producto) fs.rmSync(path.join(RAIZ, 'temp', '_productos', creados.producto), { recursive: true, force: true });
    if (envPropio) fs.rmSync(ENV, { force: true });
  }
}

try {
  console.log('\n  El motor de Flow (en este proceso)');
  await enProceso();
  console.log('\n  La app (Ajustes, la puerta interna y los lotes)');
  await conLaApp();
} catch (e) {
  check('La prueba no se cae', false, String(e?.stack || e));
} finally {
  await flow.cerrar();
  for (const p of [PUERTO, PUERTO_LOCAL]) fs.rmSync(path.join(RAIZ, 'temp', `_modo-prueba-${p}`), { recursive: true, force: true });
  if (fallas) console.log(`\n  Carpeta de la prueba (con el registro de la app): ${TMP}`);
  else fs.rmSync(TMP, { recursive: true, force: true });
  console.log(`\n  ${pasan} bien, ${fallas} mal · ${Math.round((Date.now() - t0) / 1000)} s\n`);
  process.exit(fallas ? 1 : 0);
}
