// grupos: seguridad nube
// Prueba «Ajustes dice la verdad en la nube» (NUBE-002), siempre en modo prueba y sin proveedores reales:
//   - En la nube (KADS_NUBE=1): guardar una clave (PUT /api/claves) o traerla de la otra app (POST /api/claves/otra-app)
//     responde 409 CLAVES_EN_VERCEL y NO escribe nada (ni crea el .env); ninguna respuesta trae el valor de una clave;
//     probar una clave que ya está puesta sigue funcionando.
//   - En la Mac: todo igual que hoy (se guarda en el .env, la respuesta no trae `nube`).
//   - Las pantallas (con --ui): Conexiones muestra qué claves hay y que se cambian en Vercel, sin campo para escribirlas;
//     Guardado explica el respaldo y deja el lugar de las fechas; si la carga falla sale ErrorDeCarga con «Reintentar».
//
//   node app/herramientas/probar-ajustes-nube.mjs            (el servidor; puertos 4541 a 4543)
//   node app/herramientas/probar-ajustes-nube.mjs --ui       (además arma la interfaz en una carpeta temporal y la mira
//                                                             con un Chrome sin ventana; usa el puerto 4544.
//                                                             CAPTURAS=<carpeta> guarda las imágenes. CHROME_BIN=<ruta> si no lo encuentra)
// No lee ni escribe ningún .env de verdad: el de cada app de prueba (KADS_ENV_PRUEBA) vive en una carpeta temporal.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import crypto from 'node:crypto';
import cp from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const APP = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const RAIZ = path.resolve(APP, '..');
const CON_UI = process.argv.includes('--ui');
const P_NUBE = 4541;
const P_NUBE_SIN_ENV = 4542;
const P_MAC = 4543;
const P_UI = 4544;
const dormir = (ms) => new Promise((ok) => setTimeout(ok, ms));
let fallas = 0;
let pasan = 0;
const check = (que, ok, detalle) => {
  if (ok) pasan++;
  else fallas++;
  console.log(`${ok ? '  ok ' : '  MAL'}  ${que}${ok || detalle === undefined ? '' : `\n        ${JSON.stringify(detalle).slice(0, 700)}`}`);
  return Boolean(ok);
};
const noVerificado = (que) => console.log(`  NO VERIFICADO  ${que}`);
const titulo = (t) => console.log(`\n${t}`);

// Valores que NUNCA deben salir en una respuesta ni en una pantalla.
const SECRETO_KIE = 'SECRETOkie1234567890abcdefghijkl';
const SECRETO_APIFY = 'apify_api_SECRETOapify1234567890abcdef';
const SECRETO_TG = '123456789:SECRETOtelegram_abcdefghijklmnopqrstu';
const SECRETO_NUEVO = 'NUEVAclave1234567890abcdefghijklmn';
const SECRETO_MAC = 'apify_api_MACguardada1234567890abcdefgh';
const SECRETOS = [SECRETO_TG, 'SECRETOtelegram', SECRETO_KIE, SECRETO_APIFY, SECRETO_NUEVO, SECRETO_MAC, 'SECRETOkie', 'SECRETOapify', 'MACguardada'];
const sinSecretos = (texto) => !SECRETOS.some((s) => String(texto).includes(s));
const huella = (f) => (fs.existsSync(f) ? crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex') : null);

const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'probar-ajustes-nube-'));
const hijos = [];
const dirsDePrueba = [];
let servidorUI = null;
function limpiar() {
  for (const h of hijos) {
    try {
      process.kill(-h.pid, 'SIGTERM');
    } catch {
      try {
        h.kill();
      } catch {
        /* ya terminó */
      }
    }
  }
  try {
    servidorUI?.close();
  } catch {
    /* ya cerrado */
  }
  for (const d of dirsDePrueba) fs.rmSync(d, { recursive: true, force: true });
  fs.rmSync(TMP, { recursive: true, force: true });
}
process.on('exit', limpiar);
process.on('SIGINT', () => process.exit(130));

/** Arranca una copia de la app de prueba (nunca la de 4455) con su propio .env de prueba. */
function arrancar({ puerto, nube, envPrueba }) {
  const dir = path.join(RAIZ, 'temp', `_modo-prueba-${puerto}`);
  fs.rmSync(dir, { recursive: true, force: true });
  dirsDePrueba.push(dir);
  const env = { ...process.env };
  for (const k of Object.keys(env)) if (/^(ANTHROPIC_|CLAUDE_CODE_OAUTH|KIE_|ELEVENLABS_|APIFY_|META_|TELEGRAM_|OPENAI_|CODEX_|KADS_|GMAIL_|ANUNCIOS_DOMINIO)/i.test(k)) delete env[k];
  Object.assign(env, {
    PUERTO: String(puerto),
    KADS_ENV_PRUEBA: envPrueba,
    ANUNCIOS_MODO_PRUEBA: '1',
    ANUNCIOS_PRUEBA_LIMPIO: '1',
    ANUNCIOS_SIN_GUARDADO: '1',
    ANUNCIOS_CLAUDE_BIN: path.join(APP, 'server', 'claude', 'pruebas', 'claude-falso.js'),
    AIA_MOTOR: 'claude',
    OFICINA_SIN_SEGUIMIENTO: '1',
    NO_PROXY: '127.0.0.1,localhost',
    no_proxy: '127.0.0.1,localhost',
    ...(nube ? { KADS_NUBE: '1' } : {}),
  });
  const log = fs.createWriteStream(path.join(TMP, `app-${puerto}.log`));
  const h = cp.spawn(process.execPath, ['server/index.js'], { cwd: APP, env, stdio: ['ignore', 'pipe', 'pipe'], detached: true });
  h.stdout.pipe(log);
  h.stderr.pipe(log);
  hijos.push(h);
  return h;
}
async function esperar(puerto) {
  for (let i = 0; i < 120; i++) {
    try {
      const r = await fetch(`http://127.0.0.1:${puerto}/api/estado`, { signal: AbortSignal.timeout(3000) });
      if (r.ok && (await r.json())?.app === 'anuncios-con-ia') return true;
    } catch {
      /* todavía no */
    }
    await dormir(500);
  }
  return false;
}
const hacer = (puerto) => async (ruta, { metodo, json } = {}) => {
  const base = `http://127.0.0.1:${puerto}`;
  const r = await fetch(base + ruta, {
    method: metodo || (json !== undefined ? 'POST' : 'GET'),
    headers: { Accept: 'application/json', Origin: base, ...(json !== undefined ? { 'Content-Type': 'application/json' } : {}) },
    body: json !== undefined ? JSON.stringify(json) : undefined,
    signal: AbortSignal.timeout(30000),
  });
  const texto = await r.text();
  let datos = null;
  try {
    datos = JSON.parse(texto);
  } catch {
    /* no era JSON */
  }
  return { st: r.status, datos, texto };
};

// ---------------------------------------------------------------- los .env de prueba
const ENV_NUBE = path.join(TMP, 'nube', '.env');
const ENV_NUBE_SIN = path.join(TMP, 'nube-sin-env', '.env'); // no existe: en la nube no debe aparecer
const ENV_MAC = path.join(TMP, 'mac', '.env'); // no existe: en la Mac, guardar lo crea
fs.mkdirSync(path.dirname(ENV_NUBE), { recursive: true });
fs.mkdirSync(path.dirname(ENV_NUBE_SIN), { recursive: true });
fs.mkdirSync(path.dirname(ENV_MAC), { recursive: true });
fs.writeFileSync(ENV_NUBE, `# .env de prueba\nKIE_API_KEY=${SECRETO_KIE}\nAPIFY_TOKEN=${SECRETO_APIFY}\nTELEGRAM_BOT_TOKEN=${SECRETO_TG}\n`);
const huellaNube = huella(ENV_NUBE);

titulo('Arranque (modo prueba, sin proveedores reales)');
arrancar({ puerto: P_NUBE, nube: true, envPrueba: ENV_NUBE });
arrancar({ puerto: P_NUBE_SIN_ENV, nube: true, envPrueba: ENV_NUBE_SIN });
arrancar({ puerto: P_MAC, nube: false, envPrueba: ENV_MAC });
const listas = await Promise.all([P_NUBE, P_NUBE_SIN_ENV, P_MAC].map(esperar));
check('Las tres apps de prueba arrancan (nube, nube sin .env y Mac)', listas.every(Boolean), listas);
if (!listas.every(Boolean)) {
  console.log(fs.existsSync(path.join(TMP, `app-${P_NUBE}.log`)) ? fs.readFileSync(path.join(TMP, `app-${P_NUBE}.log`), 'utf8').slice(-1500) : '');
  process.exit(1);
}
const nube = hacer(P_NUBE);
const nubeSin = hacer(P_NUBE_SIN_ENV);
const mac = hacer(P_MAC);

// ---------------------------------------------------------------- en la nube
titulo('1) En la nube: qué claves hay, sin su valor');
let r = await nube('/api/claves');
check('GET /api/claves dice que es la nube y qué claves existen', r.st === 200 && r.datos?.nube === true && r.datos.kie === true && r.datos.apify === true && r.datos.elevenlabs === false, r);
check('...y ningún valor de clave viaja en la respuesta', sinSecretos(r.texto), r.texto);
r = await nube('/api/estado');
check('GET /api/estado trae las claves como sí o no, nunca el valor', r.st === 200 && r.datos?.claves?.kie === true && sinSecretos(r.texto));

titulo('2) En la nube: guardar una clave responde 409 y no escribe nada');
r = await nube('/api/claves', { metodo: 'PUT', json: { kie: SECRETO_NUEVO } });
check('PUT /api/claves responde 409 CLAVES_EN_VERCEL con el texto de la experiencia', r.st === 409 && r.datos?.codigo === 'CLAVES_EN_VERCEL' && r.datos?.error === 'En la nube, las claves se cambian en Vercel.', r);
check('...sin repetir lo que se mandó', sinSecretos(r.texto), r.texto);
check('...y el .env que ya había queda byte por byte igual', huella(ENV_NUBE) === huellaNube);
r = await nubeSin('/api/claves', { metodo: 'PUT', json: { kie: SECRETO_NUEVO, elevenlabs: SECRETO_NUEVO } });
check('Sin .env: PUT también responde 409 CLAVES_EN_VERCEL', r.st === 409 && r.datos?.codigo === 'CLAVES_EN_VERCEL', r);
check('...y NO se crea el .env', !fs.existsSync(ENV_NUBE_SIN));
r = await nubeSin('/api/claves', { metodo: 'PUT', json: {} });
check('Aunque el pedido venga vacío o malo, en la nube sigue siendo 409 (no se revisa ni se prueba nada)', r.st === 409 && r.datos?.codigo === 'CLAVES_EN_VERCEL', r);
r = await nubeSin('/api/claves/otra-app', { metodo: 'POST', json: { todas: true } });
check('POST /api/claves/otra-app responde 409 CLAVES_EN_VERCEL', r.st === 409 && r.datos?.codigo === 'CLAVES_EN_VERCEL', r);
check('...y NO se crea el .env', !fs.existsSync(ENV_NUBE_SIN));
r = await nubeSin('/api/claves/otra-app');
check('GET /api/claves/otra-app en la nube dice que no hay otra app (no revisa carpetas)', r.st === 200 && r.datos?.encontrada === false, r);
check('Después de todo eso, el .env con claves sigue igual y el otro no existe', huella(ENV_NUBE) === huellaNube && !fs.existsSync(ENV_NUBE_SIN));

titulo('3) En la nube: probar una clave que ya está puesta sigue funcionando');
r = await nube('/api/claves/probar', { json: { cual: 'apify' } });
check('POST /api/claves/probar con la clave de Apify ya puesta responde ok (simulado)', r.st === 200 && r.datos?.ok === true, r);
check('...sin devolver la clave', sinSecretos(r.texto), r.texto);
r = await nube('/api/claves/probar', { json: { cual: 'nada' } });
check('Probar algo que no existe sigue dando 400', r.st === 400, r);

// ---------------------------------------------------------------- en la Mac
titulo('4) En la Mac: todo igual que hoy');
r = await mac('/api/claves');
check('GET /api/claves no trae `nube` (la respuesta es la de siempre)', r.st === 200 && !('nube' in (r.datos || {})) && r.datos.kie === false && r.datos.apify === false, r);
r = await mac('/api/claves', { metodo: 'PUT', json: { apify: 'abc' } });
check('Una clave mal copiada se rechaza con 400, como antes', r.st === 400 && r.datos?.cual === 'apify', r);
check('...y no se crea el .env', !fs.existsSync(ENV_MAC));
r = await mac('/api/claves', { metodo: 'PUT', json: { apify: SECRETO_MAC } });
check('Una clave buena se guarda (200) y dice cuál quedó', r.st === 200 && r.datos?.apify === true, r);
check('...sin devolver la clave', sinSecretos(r.texto), r.texto);
check('...en el .env de prueba, como siempre', fs.existsSync(ENV_MAC) && fs.readFileSync(ENV_MAC, 'utf8').includes(`APIFY_TOKEN=${SECRETO_MAC}`));
r = await mac('/api/claves');
check('Después, GET /api/claves la muestra como puesta y sigue sin `nube`', r.datos?.apify === true && !('nube' in r.datos) && sinSecretos(r.texto), r);
r = await mac('/api/claves/probar', { json: { cual: 'apify' } });
check('Probarla funciona', r.st === 200 && r.datos?.ok === true, r);

// ---------------------------------------------------------------- las pantallas
async function pantallas() {
  titulo('5) Las pantallas (interfaz armada en una carpeta temporal, un Chrome sin ventana)');
  const buscarChrome = () => {
    if (process.env.CHROME_BIN && fs.existsSync(process.env.CHROME_BIN)) return process.env.CHROME_BIN;
    const hallar = (d, prof = 0) => {
      if (prof > 5 || !fs.existsSync(d)) return null;
      for (const n of fs.readdirSync(d)) {
        const p = path.join(d, n);
        if (/^chrome-headless-shell(\.exe)?$/.test(n) && fs.statSync(p).isFile()) return p;
        if (fs.statSync(p).isDirectory()) {
          const x = hallar(p, prof + 1);
          if (x) return x;
        }
      }
      return null;
    };
    return hallar(path.join(RAIZ, 'remotion', 'node_modules', '.remotion'));
  };
  const exe = buscarChrome();
  if (!exe) return noVerificado('no encuentro un Chrome (remotion/node_modules/.remotion); pon CHROME_BIN con la ruta de uno.');
  let chromium;
  try {
    ({ chromium } = createRequire(path.join(APP, 'package.json'))('playwright-core'));
  } catch {
    return noVerificado('falta playwright-core en app/node_modules.');
  }
  const dist = path.join(TMP, 'dist');
  const armado = cp.spawnSync('npx', ['--no-install', 'vite', 'build', '--outDir', dist, '--emptyOutDir'], { cwd: APP, encoding: 'utf8', timeout: 240000 });
  if (!check('La interfaz se arma en la carpeta temporal', armado.status === 0 && fs.existsSync(path.join(dist, 'index.html')), (armado.stdout + armado.stderr).slice(-600))) return;

  // un servidor: los archivos de la interfaz armada y, hacia la app de prueba que toque, todo lo de /api
  let destino = P_NUBE;
  const tipos = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.json': 'application/json', '.png': 'image/png' };
  servidorUI = http.createServer((req, res) => {
    if (req.url.startsWith('/api/') || req.url.startsWith('/archivos/')) {
      const p = http.request({ host: '127.0.0.1', port: destino, path: req.url, method: req.method, headers: { ...req.headers, host: `127.0.0.1:${destino}`, origin: `http://127.0.0.1:${destino}` } }, (rr) => {
        res.writeHead(rr.statusCode, rr.headers);
        rr.pipe(res);
      });
      p.on('error', () => {
        res.statusCode = 502;
        res.end('{}');
      });
      req.pipe(p);
      return;
    }
    let f = path.join(dist, decodeURIComponent(req.url.split('?')[0]));
    if (!f.startsWith(dist) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) f = path.join(dist, 'index.html');
    res.setHeader('Content-Type', tipos[path.extname(f)] || 'application/octet-stream');
    fs.createReadStream(f).pipe(res);
  });
  await new Promise((ok) => servidorUI.listen(P_UI, '127.0.0.1', ok));
  const BASE = `http://127.0.0.1:${P_UI}`;
  const CAPTURAS = process.env.CAPTURAS ? path.resolve(process.env.CAPTURAS) : null;
  if (CAPTURAS) fs.mkdirSync(CAPTURAS, { recursive: true });

  const nav = await chromium.launch({ executablePath: exe });
  const abrir = async (esquema, ancho) => {
    const ctx = await nav.newContext({ viewport: { width: ancho, height: ancho < 600 ? 900 : 1000 }, colorScheme: esquema, deviceScaleFactor: 1 });
    // la app elige su tema con lo guardado en el navegador (por defecto oscuro): se pide el claro de verdad
    await ctx.addInitScript((t) => {
      try {
        localStorage.setItem('kads:tema', t);
      } catch {
        /* sin almacenamiento */
      }
    }, esquema === 'light' ? 'claro' : 'oscuro');
    // La ventana de «Actualizaciones» se abre sola si alguien edita el servidor mientras corre la prueba: aquí no se prueba, no debe tapar los clics.
    await ctx.addInitScript(() => document.addEventListener('DOMContentLoaded', () => document.head.appendChild(Object.assign(document.createElement('style'), { textContent: '.modal-velo{display:none!important}' }))));
    return { ctx, pag: await ctx.newPage() };
  };
  const ir = async (pag, seccion, esperarTexto) => {
    await pag.goto(`${BASE}/#/ajustes?seccion=${seccion}`, { waitUntil: 'domcontentloaded' });
    await pag.waitForSelector('#' + seccion, { timeout: 20000 }).catch(() => {});
    if (esperarTexto) await pag.getByText(esperarTexto, { exact: false }).first().waitFor({ timeout: 20000 }).catch(() => {});
    await dormir(400);
  };
  // `seccion` = solo lo de dentro de la sección de Ajustes (el menú de la izquierda también dice «Falta» de ElevenLabs)
  const lo = (pag, id) =>
    pag.evaluate((id) => {
      const raiz = (id && document.getElementById(id)) || document.body;
      const ancho = document.documentElement.clientWidth;
      // solo lo de la sección: la fila de pestañas de Ajustes se desliza de lado a propósito (ya era así antes)
      const culpables = [...raiz.querySelectorAll('*')].filter((e) => e.getBoundingClientRect().right > ancho + 1 && !e.closest('[aria-hidden="true"]')).slice(0, 3).map((e) => `${e.tagName.toLowerCase()}.${String(e.className).slice(0, 40)}`);
      return { texto: raiz.innerText, claves: document.querySelectorAll('input[type=password], input[placeholder*="Pega"]').length, desborde: culpables.length > 0, culpables };
    }, id);
  // a veces la app abre sola una ventana encima (un aviso de la app, ajeno a esta prueba): se anota y se cierra
  const cerrarVentana = async (pag) => {
    const txt = await pag.locator('.modal-velo').first().innerText({ timeout: 500 }).catch(() => null);
    if (!txt) return;
    console.log(`  (una ventana de la app estaba encima y se cerró: ${txt.slice(0, 120).replace(/\n/g, ' | ')})`);
    await pag.keyboard.press('Escape');
    await dormir(300);
  };
  try {
    for (const [esquema, ancho] of [['light', 1280], ['dark', 1280], ['light', 375]]) {
      const etiqueta = `${esquema} ${ancho}px`;
      // --- nube: Conexiones
      destino = P_NUBE;
      let { ctx, pag } = await abrir(esquema, ancho);
      await ir(pag, 'conexiones', 'se cambian en Vercel');
      let v = await lo(pag, 'conexiones');
      check(`[${etiqueta}] Nube › Conexiones: dice que las claves se cambian en Vercel`, /En la nube, las claves se cambian en Vercel\./.test(v.texto), v.texto.slice(0, 300));
      check(`[${etiqueta}] ...sin ningún campo para escribir una clave`, v.claves === 0, v.claves);
      check(`[${etiqueta}] ...muestra «Guardada» (kie y Apify) y «Falta» (ElevenLabs), sin ningún valor`, (v.texto.match(/Guardada/g) || []).length >= 2 && /Falta/.test(v.texto) && sinSecretos(v.texto));
      check(`[${etiqueta}] ...y no queda ninguna guía de «pega aquí» ni «archivo .env»`, !/Pégalo aquí|archivo \.env/.test(v.texto));
      if (ancho < 600) check(`[${etiqueta}] ...sin desbordar a los lados`, !v.desborde, v.culpables);
      if (CAPTURAS) await pag.screenshot({ path: path.join(CAPTURAS, `conexiones-nube-${esquema}-${ancho}.png`), fullPage: true });
      // probar una clave puesta, desde la pantalla
      const probar = pag.getByRole('button', { name: /Probar/ }).first();
      if (await probar.count()) {
        await cerrarVentana(pag);
        await probar.click();
        await pag.getByText(/funciona/i).first().waitFor({ timeout: 15000 }).catch(() => {});
        v = await lo(pag, 'conexiones');
        check(`[${etiqueta}] ...«Probar» una clave puesta responde que funciona`, /funciona/i.test(v.texto) && sinSecretos(v.texto), v.texto.slice(-300));
      }
      await ctx.close();

      // --- nube: Guardado
      ({ ctx, pag } = await abrir(esquema, ancho));
      await ir(pag, 'guardado', 'se respaldan solos');
      v = await lo(pag, 'guardado');
      check(`[${etiqueta}] Nube › Guardado: explica que los datos se respaldan solos`, /se respaldan solos/.test(v.texto), v.texto.slice(0, 300));
      check(`[${etiqueta}] ...deja el lugar de las dos fechas`, (await pag.locator('[data-lugar="fecha-respaldo"]').count()) === 1 && (await pag.locator('[data-lugar="fecha-copia-disco"]').count()) === 1);
      check(`[${etiqueta}] ...y no ofrece elegir carpeta ni «Guardar ahora»`, !/Guardar configuración|Guardar ahora|Elegir carpeta|Dónde guardar/.test(v.texto), v.texto.slice(0, 300));
      if (ancho < 600) check(`[${etiqueta}] ...sin desbordar a los lados`, !v.desborde, v.culpables);
      if (CAPTURAS) await pag.screenshot({ path: path.join(CAPTURAS, `guardado-nube-${esquema}-${ancho}.png`), fullPage: true });
      await ctx.close();

      // --- Mac: como hoy
      destino = P_MAC;
      ({ ctx, pag } = await abrir(esquema, ancho));
      await ir(pag, 'conexiones', 'Clave de kie.ai');
      v = await lo(pag, 'conexiones');
      if (ancho < 600) console.log(`  (informativo) Mac › Conexiones a ${ancho}px: ${v.desborde ? 'ya desbordaba: ' + JSON.stringify(v.culpables) : 'no desborda'}`);
      check(`[${etiqueta}] Mac › Conexiones: siguen los campos para pegar la clave`, v.claves >= 3 && !/se cambian en Vercel/.test(v.texto), { campos: v.claves });
      if (CAPTURAS && ancho === 1280 && esquema === 'light') await pag.screenshot({ path: path.join(CAPTURAS, `conexiones-mac-${esquema}-${ancho}.png`), fullPage: true });
      await ctx.close();
      ({ ctx, pag } = await abrir(esquema, ancho));
      await ir(pag, 'guardado', 'Dónde guardar');
      v = await lo(pag, 'guardado');
      if (ancho < 600) console.log(`  (informativo) Mac › Guardado a ${ancho}px: ${v.desborde ? 'ya desbordaba: ' + JSON.stringify(v.culpables) : 'no desborda'}`);
      check(`[${etiqueta}] Mac › Guardado: sigue lo de siempre (dónde guardar y Guardar ahora)`, /Dónde guardar los archivos/.test(v.texto) && /Guardar ahora/.test(v.texto) && !/se respaldan solos/.test(v.texto), v.texto.slice(0, 200));
      await ctx.close();

      // --- Telegram: la misma clave por el mismo envoltorio
      destino = P_NUBE;
      ({ ctx, pag } = await abrir(esquema, ancho));
      await ir(pag, 'telegram', 'se cambian en Vercel');
      v = await lo(pag, 'telegram');
      check(`[${etiqueta}] Nube › Telegram: sin campo para el token, dice que se cambia en Vercel y no manda «Pégalo aquí»`, v.claves === 0 && /En la nube, las claves se cambian en Vercel\./.test(v.texto) && !/Pégalo aquí/.test(v.texto) && sinSecretos(v.texto), v.texto.slice(0, 400));
      const probarTg = pag.locator('#telegram').getByRole('button', { name: /Probar/ }).first();
      if (await probarTg.count()) {
        await cerrarVentana(pag);
        await probarTg.click();
        await pag.getByText(/funciona/i).first().waitFor({ timeout: 15000 }).catch(() => {});
        v = await lo(pag, 'telegram');
        check(`[${etiqueta}] ...«Probar» el token ya puesto sigue funcionando`, /funciona/i.test(v.texto) && sinSecretos(v.texto), v.texto.slice(-300));
      } else check(`[${etiqueta}] ...tiene su botón «Probar»`, false);
      if (CAPTURAS) await pag.screenshot({ path: path.join(CAPTURAS, `telegram-nube-${esquema}-${ancho}.png`), fullPage: true });
      await ctx.close();
      destino = P_MAC;
      ({ ctx, pag } = await abrir(esquema, ancho));
      await ir(pag, 'telegram', 'Clave de Telegram');
      v = await lo(pag, 'telegram');
      check(`[${etiqueta}] Mac › Telegram: sigue el campo para pegar el token y el paso «Pégalo aquí abajo»`, v.claves === 1 && /Pégalo aquí abajo/.test(v.texto) && !/se cambian en Vercel/.test(v.texto), v.texto.slice(0, 300));
      await ctx.close();

      // --- «queda solo en este computador» nunca se ve, ni un instante, en la nube (se frena /api/claves 1,2 s para dar tiempo a verlo)
      const vigilar = () => {
        window.__visto = [];
        const mira = () => {
          const t = document.documentElement.textContent || '';
          for (const f of ['queda solo en este computador', 'Pégalo aquí']) if (t.includes(f) && !window.__visto.includes(f)) window.__visto.push(f);
        };
        new MutationObserver(mira).observe(document, { childList: true, subtree: true, characterData: true });
        setInterval(mira, 25);
      };
      for (const [seccion, destinoDe, enNube] of [['conexiones', P_NUBE, true], ['telegram', P_NUBE, true], ['conexiones', P_MAC, false]]) {
        destino = destinoDe;
        ({ ctx, pag } = await abrir(esquema, ancho));
        await pag.addInitScript(vigilar);
        await pag.route('**/api/claves', async (rt) => {
          await dormir(1200);
          await rt.continue();
        });
        await ir(pag, seccion, enNube ? 'se cambian en Vercel' : null);
        if (!enNube) await pag.waitForSelector(`#${seccion} input[type=password]`, { timeout: 15000 }).catch(() => {});
        await dormir(300);
        const visto = await pag.evaluate(() => window.__visto);
        if (enNube) check(`[${etiqueta}] ${seccion} en la nube: la guía «queda solo en este computador» / «Pégalo aquí» no se ve ni un instante`, visto.length === 0, visto);
        else if (seccion === 'conexiones' && esquema === 'light' && ancho === 1280) check(`[${etiqueta}] ${seccion} en la Mac: la guía sí aparece cuando ya se sabe que no es la nube`, visto.includes('queda solo en este computador'), visto);
        await ctx.close();
      }

      // --- cuando GET /api/claves falla en la Mac: solo falla lo que necesita ese dato
      destino = P_MAC;
      for (const seccion of ['conexiones', 'guardado']) {
        ({ ctx, pag } = await abrir(esquema, ancho));
        let caida = true;
        await pag.route('**/api/claves', (rt) => (caida ? rt.fulfill({ status: 500, contentType: 'application/json', body: '{"error":"x"}' }) : rt.continue()));
        await ir(pag, seccion, 'No pudimos cargar');
        await dormir(500);
        v = await lo(pag, seccion);
        const queSale = seccion === 'conexiones' ? 'la clave de kie.ai' : 'dónde corre Kads';
        check(`[${etiqueta}] ${seccion}: si falla GET /api/claves sale «No pudimos cargar ${queSale}» con «Reintentar»`, v.texto.includes(`No pudimos cargar ${queSale}. Revisa tu conexión y vuelve a intentar.`) && (await pag.getByRole('button', { name: 'Reintentar' }).count()) >= 1, v.texto.slice(0, 300));
        if (seccion === 'conexiones') {
          check(`[${etiqueta}] ...las demás conexiones siguen a la vista (videos, voz, Apify, Meta, saldo)`, ['Videos, música e imágenes de los videos', 'Voz', 'Investigación: Apify (Reddit)', 'Inspiración: Biblioteca de anuncios de Meta', 'Tu saldo de kie.ai'].every((t) => v.texto.includes(t)), v.texto.slice(0, 300));
          check(`[${etiqueta}] ...y no se ofrece ningún campo de clave ni la guía «pega aquí», porque no se sabe si es la nube`, v.claves === 0 && !/Pégalo aquí|queda solo en este computador/.test(await pag.evaluate(() => document.getElementById('conexiones').textContent)), v.claves);
        } else {
          check(`[${etiqueta}] ...el guardado de la Mac sigue a la vista (dónde guardar, Guardar ahora)`, /Dónde guardar los archivos/.test(v.texto) && /Guardar ahora/.test(v.texto), v.texto.slice(0, 300));
        }
        if (CAPTURAS) await pag.screenshot({ path: path.join(CAPTURAS, `error-${seccion}-${esquema}-${ancho}.png`), fullPage: true });
        if (esquema === 'light' && ancho === 1280) {
          caida = false;
          await pag.getByRole('button', { name: 'Reintentar' }).first().click();
          await pag.waitForSelector(seccion === 'conexiones' ? '#conexiones input[type=password]' : '#guardado form', { timeout: 15000 }).catch(() => {});
          await pag.waitForFunction(() => !document.body.innerText.includes('No pudimos cargar'), null, { timeout: 15000 }).catch(() => {});
          v = await lo(pag, seccion);
          check(`[${etiqueta}] ${seccion}: «Reintentar» trae la pantalla de la Mac completa`, !/No pudimos cargar/.test(v.texto) && (seccion === 'conexiones' ? v.claves >= 3 : /Dónde guardar los archivos/.test(v.texto)), v.texto.slice(0, 300));
        }
        await ctx.close();
      }

      // --- GET /api/claves falla en la nube: ErrorDeCarga, nunca un campo ni «Falta»
      destino = P_NUBE;
      ({ ctx, pag } = await abrir(esquema, ancho));
      await pag.route('**/api/claves', (rt) => rt.fulfill({ status: 500, contentType: 'application/json', body: '{"error":"x"}' }));
      await ir(pag, 'conexiones', 'No pudimos cargar');
      await dormir(500);
      v = await lo(pag, 'conexiones');
      check(`[${etiqueta}] Nube con GET /api/claves caído: ErrorDeCarga donde va la clave, sin campos ni «Pégalo aquí»`, /No pudimos cargar la clave de kie\.ai/.test(v.texto) && v.claves === 0 && !/Pégalo aquí|queda solo en este computador/.test(await pag.evaluate(() => document.getElementById('conexiones').textContent)), v.texto.slice(0, 300));
      await ctx.close();
    }
  } finally {
    await nav.close();
  }
}
if (CON_UI) await pantallas();
else console.log('\n(Las pantallas se miran con --ui: arma la interfaz en una carpeta temporal.)');

console.log(`\n${fallas ? 'FALLÓ' : 'Todo bien'}: ${pasan} bien, ${fallas} mal.`);
process.exit(fallas ? 1 : 0);
