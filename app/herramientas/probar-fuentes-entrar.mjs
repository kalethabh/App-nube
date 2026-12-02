// Prueba de LAS LETRAS DE LA PÁGINA PARA ENTRAR (lib/fuentes-entrar.js, rutas/fuentes-entrar.js y pagina() de lib/acceso.js):
// la app en MODO PRUEBA con cuentas locales prendidas (su propio .env de prueba) y una persona «de fuera» (por un proxy).
//   node app/herramientas/probar-fuentes-entrar.mjs            (PUERTO=<n>, por defecto 4497; necesita app/dist armado)
//   CAPTURAS=<carpeta> node app/herramientas/probar-fuentes-entrar.mjs   además guarda entrar-oscuro.png y entrar-claro.png
// Revisa: /entrar trae las @font-face de Geist y Bricolage Grotesque (solo latín) y las precarga; los woff2 se sirven sin
// sesión y con caché; nada fuera de la lista sale del disco; y en el navegador las dos letras quedan cargadas de verdad.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import cp from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const APP = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const RAIZ = path.resolve(APP, '..');
const PUERTO = Number(process.env.PUERTO) || 4497;
const BASE = `http://127.0.0.1:${PUERTO}`;
const DIR_PRUEBA = path.join(RAIZ, 'temp', `_modo-prueba-${PUERTO}`);
const CAPTURAS = process.env.CAPTURAS ? path.resolve(process.env.CAPTURAS) : null;
const dormir = (ms) => new Promise((ok) => setTimeout(ok, ms));
let fallas = 0;
let pasan = 0;
const check = (que, ok, detalle) => {
  if (ok) pasan++;
  else fallas++;
  console.log(`${ok ? '  ok ' : '  MAL'}  ${que}${ok || detalle === undefined ? '' : `\n        ${JSON.stringify(detalle).slice(0, 700)}`}`);
  return Boolean(ok);
};

const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'probar-fuentes-entrar-'));
const ENV_PRUEBA = path.join(TMP, '.env');
fs.writeFileSync(ENV_PRUEBA, '# .env de prueba\nKIE_API_KEY=simulada\nELEVENLABS_API_KEY=simulada\n');
fs.rmSync(DIR_PRUEBA, { recursive: true, force: true });
const env = { ...process.env };
for (const k of Object.keys(env)) if (/^(ANTHROPIC_|CLAUDE_CODE_OAUTH|KIE_|ELEVENLABS_|OPENAI_|CODEX_|KADS_|GMAIL_|ANUNCIOS_DOMINIO)/i.test(k)) delete env[k];
Object.assign(env, { PUERTO: String(PUERTO), KADS_ENV_PRUEBA: ENV_PRUEBA, ANUNCIOS_MODO_PRUEBA: '1', ANUNCIOS_PRUEBA_LIMPIO: '1', ANUNCIOS_SIN_GUARDADO: '1', ANUNCIOS_CLAUDE_BIN: path.join(APP, 'server', 'claude', 'pruebas', 'claude-falso.js'), AIA_MOTOR: 'claude', OFICINA_SIN_SEGUIMIENTO: '1', NO_PROXY: '127.0.0.1,localhost', no_proxy: '127.0.0.1,localhost' });
const log = fs.createWriteStream(path.join(TMP, 'app.log'));
const app = cp.spawn(process.execPath, ['server/index.js'], { cwd: APP, env, stdio: ['ignore', 'pipe', 'pipe'], detached: true });
app.stdout.pipe(log);
app.stderr.pipe(log);
const t0 = Date.now();

// otra persona: llega por un proxy (como en un servidor o un túnel), así nunca cuenta como «tu computador»
const FUERA = { 'X-Forwarded-For': '203.0.113.7' };
async function pedir(ruta, { metodo, json, fuera = false, accept = 'application/json' } = {}) {
  const r = await fetch(BASE + ruta, {
    method: metodo || (json !== undefined ? 'POST' : 'GET'),
    redirect: 'manual',
    headers: { Accept: accept, Origin: BASE, ...(json !== undefined ? { 'Content-Type': 'application/json' } : {}), ...(fuera ? FUERA : {}) },
    body: json !== undefined ? JSON.stringify(json) : undefined,
    signal: AbortSignal.timeout(30000),
  });
  const bytes = Buffer.from(await r.arrayBuffer());
  let datos = null;
  try {
    datos = JSON.parse(bytes.toString('utf8'));
  } catch {
    /* html o woff2 */
  }
  return { st: r.status, datos, texto: bytes.toString('utf8'), bytes, tipo: r.headers.get('content-type') || '', cache: r.headers.get('cache-control') || '' };
}

async function navegador() {
  let chromium;
  try {
    ({ chromium } = createRequire(path.join(APP, 'package.json'))('playwright'));
  } catch {
    try {
      ({ chromium } = await import('playwright'));
    } catch {
      console.log('  (sin Playwright: se salta la parte del navegador)');
      return;
    }
  }
  const nav = await chromium.launch();
  try {
    for (const esquema of ['dark', 'light']) {
      const ctx = await nav.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: CAPTURAS ? 2 : 1, colorScheme: esquema, extraHTTPHeaders: FUERA });
      const pag = await ctx.newPage();
      const fuentes = [];
      pag.on('response', (r) => {
        if (r.url().includes('/entrar-fuentes/')) fuentes.push(r.status());
      });
      await pag.goto(`${BASE}/entrar`, { waitUntil: 'networkidle' });
      const estado = await pag.evaluate(async () => {
        await document.fonts.ready;
        const cargadas = [...document.fonts].filter((f) => f.status === 'loaded').map((f) => f.family.replace(/["']/g, ''));
        return {
          cargadas,
          geist: document.fonts.check('15px "Geist Variable"'),
          bricolage: document.fonts.check('800 26px "Bricolage Grotesque Variable"'),
          cuerpo: getComputedStyle(document.body).fontFamily,
          titulo: getComputedStyle(document.querySelector('h1')).fontFamily,
        };
      });
      const nombre = esquema === 'dark' ? 'oscuro' : 'claro';
      check(`En ${nombre}: Geist queda cargada y es la letra del texto`, estado.cargadas.includes('Geist Variable') && estado.geist && /Geist/.test(estado.cuerpo), estado);
      check(`En ${nombre}: Bricolage Grotesque queda cargada y es la del título`, estado.cargadas.includes('Bricolage Grotesque Variable') && estado.bricolage && /Bricolage/.test(estado.titulo), estado);
      check(`En ${nombre}: los archivos de letra responden 200`, fuentes.length >= 2 && fuentes.every((s) => s === 200), fuentes);
      if (CAPTURAS) {
        fs.mkdirSync(CAPTURAS, { recursive: true });
        await pag.screenshot({ path: path.join(CAPTURAS, `entrar-${nombre}.png`) });
      }
      await ctx.close();
    }
  } finally {
    await nav.close();
  }
}

async function principal() {
  let arriba = false;
  for (let i = 0; i < 120 && !arriba; i++) {
    try {
      arriba = (await pedir('/api/acceso/yo')).st === 200;
    } catch {
      await dormir(500);
    }
  }
  if (!check('La app de prueba arranca', arriba)) return;
  let r = await pedir('/api/cuentas/local', { metodo: 'PUT', json: { correoAdmin: 'dueno@kads.co' } });
  check('Se prenden las cuentas locales (solo en el .env de prueba)', r.st === 200, r.datos);

  r = await pedir('/entrar', { fuera: true, accept: 'text/html' });
  const caras = r.texto.match(/@font-face\s*\{[^}]*\}/g) || [];
  check('/entrar responde sin sesión', r.st === 200 && /<h1>/.test(r.texto), r.st);
  check('Trae las @font-face de Geist y de Bricolage Grotesque', caras.some((c) => /'Geist Variable'/.test(c)) && caras.some((c) => /'Bricolage Grotesque Variable'/.test(c)), caras.length);
  check('Solo latín y latín extendido (4 caras, nada de cirílico ni vietnamita)', caras.length === 4 && caras.every((c) => /-latin(-ext)?-wght-normal\.woff2/.test(c)), caras.map((c) => /\/entrar-fuentes\/([^)]+)/.exec(c)?.[1]));
  check('Las caras apuntan a /entrar-fuentes/ (nunca a ./files ni a internet)', caras.every((c) => /url\(\/entrar-fuentes\/[\w.-]+\.woff2\)/.test(c)) && !/fonts\.googleapis|fonts\.gstatic/.test(r.texto), caras);
  const precargas = r.texto.match(/<link rel="preload" href="\/entrar-fuentes\/[\w.-]+\.woff2" as="font" type="font\/woff2" crossorigin>/g) || [];
  check('Precarga las dos letras de latín para que no salte al cargar', precargas.length === 2, precargas);

  const urls = caras.map((c) => /url\((\/entrar-fuentes\/[^)]+)\)/.exec(c)?.[1]).filter(Boolean);
  let bien = 0;
  for (const u of urls) {
    const f = await pedir(u, { fuera: true, accept: '*/*' });
    if (f.st === 200 && /font\/woff2/.test(f.tipo) && f.bytes.subarray(0, 4).toString('latin1') === 'wOF2' && /max-age=\d+/.test(f.cache)) bien++;
    else check(`Se sirve ${u}`, false, { st: f.st, tipo: f.tipo, cache: f.cache });
  }
  check('Los woff2 se sirven sin sesión, como font/woff2 y con caché', urls.length === 4 && bien === 4, { urls: urls.length, bien });

  r = await pedir('/entrar-fuentes/geist-cyrillic-wght-normal.woff2', { fuera: true, accept: '*/*' });
  check('Un woff2 fuera de la lista no se sirve', r.st === 404 || r.st === 302, r.st);
  for (const malo of ['/entrar-fuentes/..%2Fpackage.json', '/entrar-fuentes/%2e%2e%2f%2e%2e%2f.env', '/entrar-fuentes/../../.env']) {
    r = await pedir(malo, { fuera: true, accept: '*/*' });
    check(`Nada del disco sale por ${malo}`, r.st !== 200 || !/KIE_API_KEY|"name"/.test(r.texto), { st: r.st, inicio: r.texto.slice(0, 80) });
  }
  r = await pedir('/entrar-fuentes/geist-latin-wght-normal.woff', { fuera: true });
  check('Una ruta parecida que no es woff2 sigue pidiendo cuenta', r.st === 401 || r.st === 302, r.st);
  r = await pedir('/api/estilos', { fuera: true });
  check('Sin sesión, la API sigue en 401', r.st === 401, r.st);

  await navegador();
}

try {
  await principal();
} catch (e) {
  check('La prueba no se cae', false, String(e?.stack || e));
} finally {
  try {
    process.kill(-app.pid, 'SIGTERM');
    await dormir(1500);
    process.kill(-app.pid, 'SIGKILL');
  } catch {
    /* ya cerró */
  }
  fs.rmSync(DIR_PRUEBA, { recursive: true, force: true });
  if (fallas) console.log(`\n  Registro de la app: ${path.join(TMP, 'app.log')}`);
  else fs.rmSync(TMP, { recursive: true, force: true });
  console.log(`\n  ${pasan} bien, ${fallas} mal · ${Math.round((Date.now() - t0) / 1000)} s\n`);
  process.exit(fallas ? 1 : 0);
}
