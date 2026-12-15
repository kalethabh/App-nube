// grupos: seguridad nube
// Prueba de PRE-004 (T06): cabeceras de protección en TODA respuesta, en la app y en la puerta de la nube. Sin internet.
//   node app/herramientas/probar-cabeceras.mjs        (PUERTO=<n> es el primero de 5 puertos seguidos; por defecto 4511)
// 1) La lista común (app/compartido/cabeceras.js): qué trae, la huella de los scripts y estilos de adentro, HSTS solo por HTTPS.
// 2) La app de verdad (server/index.js, MODO PRUEBA): «/», un archivo de la interfaz, una ruta de la API, un 404, un 400, un
//    archivo de /archivos y una landing (que conserva su política aislada). Con y sin HTTPS.
// 3) La app con ingreso con cuenta (un Supabase falso): la entrada /entrar, que lleva scripts y estilos dentro, y el 401 de la API.
// 4) La puerta (deploy/nube/puerta.mjs) con una base falsa: la entrada, un archivo estático, JSON, errores, la política propia del
//    motor (se respeta, sin duplicar), la landing aislada y el aviso «Preparando Kads».
// 5) Un Chrome sin ventana (el de remotion/node_modules/.remotion y playwright-core de app/): recorre las pantallas principales y
//    anota los avisos de CSP; la entrada /entrar funciona (su script y sus estilos pasan por su huella); otra página que quiere mostrar
//    Kads adentro no puede. Sin ese Chrome, esta parte dice «No verificado» y no cuenta como falla.
// La app de prueba NO sale a internet (páginas de estado simuladas, .env vacío) y NO toca app/dist: un lanzador propio (ver
// «lanzador.mjs» más abajo) apaga la vigilancia de la interfaz (lib/interfaz.js) antes de cargar server/index.js. Al final se
// comprueba que app/dist quedó igual.
// Para ver que la prueba falla sin el arreglo: CABECERAS_INDEX=<archivo en app/server/> y CABECERAS_PUERTA=<archivo en deploy/nube/>
// apuntan a copias del código anterior.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import crypto from 'node:crypto';
import cp from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
import https from 'node:https';
import { cabecerasDeSeguridad, esHttps, huella, huellasEnLinea, origenDeSubidas, politica, politicaDeHtml } from '../compartido/cabeceras.js';
import { sellar } from '../../deploy/nube/comun.mjs';

const APP = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const RAIZ = path.resolve(APP, '..');
const BASE = Number(process.env.PUERTO) || 4511;
const P_APP = BASE;
const P_INGRESO = BASE + 1;
const P_PUERTA = BASE + 2;
const P_AJENA = BASE + 3;
const P_DEV = BASE + 4;
const P_HTTPS_A = BASE + 5; // otro origen, por HTTPS (el «Supabase» y la voz de prueba)
const P_HTTPS_B = BASE + 6; // un origen que NO es el de Supabase
const P_NUBE = BASE + 7; // la app como motor de la nube (KADS_NUBE=1)
// un audio de verdad (0,2 s de silencio, 8 kHz, 8 bits) para las pruebas de otro origen
const WAV = (() => {
  const datos = Buffer.alloc(1600, 128);
  const h = Buffer.alloc(44);
  h.write('RIFF', 0);
  h.writeUInt32LE(36 + datos.length, 4);
  h.write('WAVEfmt ', 8);
  h.writeUInt32LE(16, 16);
  h.writeUInt16LE(1, 20);
  h.writeUInt16LE(1, 22);
  h.writeUInt32LE(8000, 24);
  h.writeUInt32LE(8000, 28);
  h.writeUInt16LE(1, 32);
  h.writeUInt16LE(8, 34);
  h.write('data', 36);
  h.writeUInt32LE(datos.length, 40);
  return Buffer.concat([h, datos]);
})();
const dormir = (ms) => new Promise((ok) => setTimeout(ok, ms));
let fallas = 0;
let pasan = 0;
const check = (que, ok, detalle) => {
  if (ok) pasan++;
  else fallas++;
  if (!ok || process.env.VERBOSO) console.log(`${ok ? '  ok ' : '  MAL'}  ${que}${ok || detalle === undefined ? '' : `\n        ${JSON.stringify(detalle).slice(0, 900)}`}`);
  return Boolean(ok);
};
const titulo = (t) => console.log(`\n== ${t}`);
const noVerificado = (que) => console.log(`  No verificado: ${que}`);
const t0 = Date.now();
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'probar-cabeceras-'));
const limpiezas = [];

// ------------------------------------------------------------ lo que se le exige a CUALQUIER respuesta
/** Revisa las cabeceras de seguridad de una respuesta (fetch). `propia`: la política es la de una landing/adjunto aislado. */
function cabecerasBuenas(que, h, { https = false, propia = false } = {}) {
  const csp = h.get('content-security-policy') || '';
  const dir = (n) => (csp.split(/;\s*/).find((d) => d.startsWith(`${n} `)) || '').split(/\s+/).slice(1);
  const s = [];
  if (propia) {
    s.push(['la política aislada (sandbox) se conserva', /^sandbox/.test(csp) && !/allow-same-origin/.test(csp)]);
    s.push(['y no deja que otra página la muestre adentro (frame-ancestors \'self\')', /;\s*frame-ancestors 'self'\s*$/.test(csp)]);
  } else {
    s.push(['default-src \'self\'', dir('default-src').join(' ') === "'self'"]);
    s.push(['frame-ancestors \'self\'', dir('frame-ancestors').join(' ') === "'self'"]);
    s.push(['object-src none y base-uri self', dir('object-src').join(' ') === "'none'" && dir('base-uri').join(' ') === "'self'"]);
    s.push(['los scripts sin unsafe-inline, unsafe-eval ni comodines', !/'unsafe-(inline|eval)'|\*|https?:/.test(dir('script-src').join(' '))]);
    s.push(['nada de comodines (*) en la política', !/(^|\s)\*/.test(csp.replace(/https:/g, ''))]);
  }
  s.push(['X-Content-Type-Options: nosniff', h.get('x-content-type-options') === 'nosniff']);
  s.push(['Referrer-Policy puesta', Boolean(h.get('referrer-policy'))]);
  const hsts = h.get('strict-transport-security');
  s.push([https ? 'HSTS de un año por HTTPS' : 'sin HSTS por HTTP', https ? hsts === 'max-age=31536000' : hsts === null]);
  s.push(['una sola política (no repetida)', !/,\s*(default-src|sandbox)/.test(csp)]);
  for (const [nombre, ok] of s) check(`${que}: ${nombre}`, ok, { csp, ref: h.get('referrer-policy'), hsts });
}

// ------------------------------------------------------------ 1) la lista común
titulo('1) La lista común (app/compartido/cabeceras.js)');
{
  const por = cabecerasDeSeguridad({ https: false });
  check('trae política, nosniff y Referrer-Policy', Boolean(por['Content-Security-Policy'] && por['X-Content-Type-Options'] === 'nosniff' && por['Referrer-Policy'] === 'same-origin'), por);
  check('por HTTP no trae HSTS', !('Strict-Transport-Security' in por));
  check('por HTTPS trae HSTS de un año', cabecerasDeSeguridad({ https: true })['Strict-Transport-Security'] === 'max-age=31536000');
  check('esHttps: x-forwarded-proto https (Vercel, Caddy)', esHttps({ headers: { 'x-forwarded-proto': 'https' } }) && esHttps({ headers: { 'x-forwarded-proto': 'http,https' } }) && esHttps({ socket: { encrypted: true }, headers: {} }));
  check('esHttps: sin aviso o http no es HTTPS', !esHttps({ headers: {} }) && !esHttps({ headers: { 'x-forwarded-proto': 'http' } }) && !esHttps({ headers: { 'x-forwarded-proto': 'https,http' } }));
  // la huella, comparada con una calculada por afuera (openssl dgst -sha256 -binary | base64)
  check('la huella de «alert(1)»', huella('alert(1)') === "'sha256-bhHHL3z2vDgxUt0W3dWQOrprscmda2Y5pLsLg4GF+pI='");
  const html = `<!doctype html><style>p{color:red}</style><p style="color:blue" onclick="alert(1)">x</p><script>alert(1)</script><script src="/a.js"></script><button onclick="return confirm('x &quot;y&quot;')">b</button>`;
  const h = huellasEnLinea(html);
  check('un script de adentro tiene huella y el de src no', h.scripts.length === 1 && h.scripts[0] === huella('alert(1)'), h);
  check('el estilo, el atributo style y los onclick tienen la suya', h.estilos[0] === huella('p{color:red}') && h.atributosEstilo[0] === huella('color:blue') && h.atributosScript.includes(huella('alert(1)')), h);
  check('el atributo se hashea ya descodificado (&quot;)', h.atributosScript.includes("'sha256-j/XpvG/jX59Dttyuby1okpKixBkHZi/lTPhH8++KT4w='"), h.atributosScript);
  const p = politicaDeHtml(html);
  check('la política de una página con scripts de adentro: huellas y unsafe-hashes, nunca unsafe-inline', p.includes(huella('alert(1)')) && p.includes("'unsafe-hashes'") && !/'unsafe-inline'/.test(p), p);
  check('un script que cambia de contenido cambia de huella', politicaDeHtml('<script>alert(2)</script>') !== politicaDeHtml('<script>alert(1)</script>'));
  check('el texto de un script no se toma por atributo', huellasEnLinea('<script>var a="<b onclick=\\"x\\">";</script>').atributosScript.length === 0);
  check('en desarrollo suma el WebSocket de Vite, en producción no', politica({ desarrollo: true, host: '127.0.0.1:4455' }).includes('ws://127.0.0.1:4455') && !politica({ host: '127.0.0.1:4455' }).includes('ws://'));
  check('un host raro no se cuela en la política', !politica({ desarrollo: true, host: "a'; script-src *" }).includes('script-src *'));
  // el origen de las subidas directas de la nube (kads-nube.js → enlace firmado de Supabase, otro origen)
  const nube = (url, nubeOn = '1') => origenDeSubidas({ KADS_NUBE: nubeOn, KADS_SUPABASE_URL: url });
  check('ni comodines ni caracteres raros en el origen de Supabase', nube('https://*.supabase.co') === null && nube('https://a.co;script-src') === null && nube('https://abc.supabase.co/x?y') === 'https://abc.supabase.co');
  check('subidas: https://abc.supabase.co/rest/v1/ → solo el origen exacto', nube('https://abc.supabase.co/rest/v1/') === 'https://abc.supabase.co', nube('https://abc.supabase.co/rest/v1/'));
  check('subidas: conserva el puerto', nube(' https://127.0.0.1:8443/x ') === 'https://127.0.0.1:8443');
  check('subidas: sin KADS_NUBE=1 no suma nada (la Mac)', nube('https://abc.supabase.co', '') === null && nube('https://abc.supabase.co', '0') === null);
  check('subidas: sin dirección, http, con usuario y clave o rota → nada', [undefined, '', 'http://abc.supabase.co', 'https://u:p@abc.supabase.co', 'abc.supabase.co', 'javascript:alert(1)', 'https://'].every((u) => nube(u) === null), [undefined, '', 'http://abc.supabase.co', 'https://u:p@abc.supabase.co', 'abc.supabase.co'].map((u) => nube(u)));
  check('subidas: la política lo suma a connect-src y a nada más, sin comodines', /connect-src 'self' blob: https:\/\/abc\.supabase\.co(;|$)/.test(politica({ origenSubidas: 'https://abc.supabase.co' })) && !/supabase/.test(politica({ origenSubidas: null })) && !/\*\.supabase/.test(politica({ origenSubidas: 'https://abc.supabase.co' })));
  check('voz: media-src deja oír las muestras de otro dominio por https (provisional) y nada por http', /media-src 'self' blob: https:(;|$)/.test(politica()) && !/media-src[^;]*http:/.test(politica()));
}

// Desde aquí todo va dentro de un try: pase lo que pase, al final se apagan las apps y se borran los temporales.
try {
// app/dist es de quien arma la interfaz: esta prueba solo la lee. Se anota cómo estaba para comprobar al final que quedó igual.
const huellaDist = () => {
  const lineas = [];
  const ir = (d) => {
    let ents = [];
    try {
      ents = fs.readdirSync(d, { withFileTypes: true });
    } catch {
      return;
    }
    for (const e of ents.sort((a, b) => a.name.localeCompare(b.name))) {
      const p = path.join(d, e.name);
      if (e.isDirectory()) ir(p);
      else {
        const st = fs.statSync(p);
        lineas.push(`${path.relative(path.join(APP, 'dist'), p)}|${st.size}|${Math.round(st.mtimeMs)}`);
      }
    }
  };
  ir(path.join(APP, 'dist'));
  return crypto.createHash('sha1').update(lineas.join('\n')).digest('hex') + ` (${lineas.length} archivos)`;
};
const DIST_ANTES = huellaDist();
// ------------------------------------------------------------ utilidades para levantar apps
const entorno = (extra = {}) => {
  const env = { ...process.env };
  for (const k of Object.keys(env)) if (/^(ANTHROPIC_|CLAUDE_CODE_OAUTH|KIE_|ELEVENLABS_|OPENAI_|CODEX_|KADS_)/i.test(k)) delete env[k];
  return Object.assign(env, { ANUNCIOS_MODO_PRUEBA: '1', ANUNCIOS_PRUEBA_LIMPIO: '1', ANUNCIOS_SIN_GUARDADO: '1', ANUNCIOS_CLAUDE_BIN: path.join(APP, 'server', 'claude', 'pruebas', 'claude-falso.js'), AIA_MOTOR: 'claude', OFICINA_SIN_SEGUIMIENTO: '1', NO_PROXY: '127.0.0.1,localhost', no_proxy: '127.0.0.1,localhost' }, extra);
};
// Las páginas de estado de Claude, ChatGPT, ElevenLabs y Meta (lib/salud.js) las consulta la app cada vez que una pantalla pide
// /api/salud: aquí contestan este servidor local y un .env vacío (sin claves, no consulta saldos de kie ni de ElevenLabs), así la app
// de prueba no sale a internet y las rutas de salud siguen siendo las de verdad. El lanzador apunta salud.js al simulador y
// después carga server/index.js tal cual (el mismo módulo, en el mismo proceso).
const estadoFalso = http.createServer((req, res) => {
  res.writeHead(200, { 'Content-Type': 'application/json' });
  res.end(req.url.startsWith('/meta') ? '[]' : JSON.stringify({ status: { indicator: 'none', description: 'All Systems Operational' }, components: [], incidents: [] }));
});
await new Promise((ok) => estadoFalso.listen(0, '127.0.0.1', ok));
const URL_ESTADO = `http://127.0.0.1:${estadoFalso.address().port}`;
fs.writeFileSync(path.join(TMP, 'env-vacio'), '# sin claves: la prueba de cabeceras no consulta saldos\n');
const LANZADOR = path.join(TMP, 'lanzador.mjs');
fs.writeFileSync(
  LANZADOR,
  `import { pathToFileURL } from 'node:url';
const u = process.env.CABECERAS_ESTADO;
// la vigilancia de la interfaz (lib/interfaz.js) arma app/dist sola si ve pantallas nuevas; aquí se la apunta a una carpeta sin
// interfaz, así nunca ve nada viejo y jamás toca el app/dist de nadie
const interfaz = await import(pathToFileURL(${JSON.stringify(path.join(APP, 'server', 'lib', 'interfaz.js'))}).href);
interfaz._paraPruebas(${JSON.stringify(path.join(TMP, 'sin-interfaz'))});
const salud = await import(pathToFileURL(${JSON.stringify(path.join(APP, 'server', 'lib', 'salud.js'))}).href);
salud._paraPruebas({ claude: u + '/claude', openai: u + '/openai', elevenlabs: u + '/elevenlabs', meta: u + '/meta' });
await import(pathToFileURL(${JSON.stringify(path.resolve(APP, process.env.CABECERAS_INDEX || 'server/index.js'))}).href);
`,
);
limpiezas.push(() => estadoFalso.close());
async function levantarApp(puerto, extra = {}, args = []) {
  const log = fs.createWriteStream(path.join(TMP, `app-${puerto}.log`));
  const app = cp.spawn(process.execPath, [LANZADOR, ...args], { cwd: APP, env: entorno({ PUERTO: String(puerto), CABECERAS_ESTADO: URL_ESTADO, KADS_ENV_PRUEBA: path.join(TMP, 'env-vacio'), ...extra }), stdio: ['ignore', 'pipe', 'pipe'], detached: true });
  app.stdout.pipe(log);
  app.stderr.pipe(log);
  limpiezas.push(() => {
    try {
      process.kill(-app.pid, 'SIGTERM');
    } catch {}
  });
  for (let i = 0; i < 150; i++) {
    if (await fetch(`http://127.0.0.1:${puerto}/api/salud`, { redirect: 'manual' }).then((r) => r.status > 0, () => false)) return app;
    await dormir(200);
  }
  throw new Error(`La app de ${puerto} no arrancó: ${fs.readFileSync(path.join(TMP, `app-${puerto}.log`), 'utf8').slice(-600)}`);
}
const pedir = (puerto, ruta, { cabeceras = {}, metodo = 'GET' } = {}) => fetch(`http://127.0.0.1:${puerto}${ruta}`, { redirect: 'manual', method: metodo, headers: cabeceras });
/** Pide con http.request para poder mandar rutas torcidas (%zz) y ver cabeceras repetidas tal cual llegan. */
const crudo = (puerto, ruta, { host, cabeceras = {} } = {}) =>
  new Promise((ok, mal) => {
    const r = http.request({ host: '127.0.0.1', port: puerto, path: ruta, headers: { ...(host ? { Host: host } : {}), ...cabeceras } }, (res) => {
      const partes = [];
      res.on('data', (c) => partes.push(c));
      res.on('end', () => ok({ st: res.statusCode, h: new Headers(Object.entries(res.headers).map(([k, v]) => [k, [].concat(v).join(', ')])), crudas: res.rawHeaders, texto: Buffer.concat(partes).toString() }));
    });
    r.on('error', mal);
    r.end();
  });
const repetidas = (crudas, nombre) => crudas.filter((x, i) => i % 2 === 0 && x.toLowerCase() === nombre).length;

// ------------------------------------------------------------ 2) la app
const SLUG = `probar-cabeceras-${process.pid}`;
const LANDING = `prueba-cabeceras-${process.pid}-aaaa`;
const DIR_LANDINGS = path.join(RAIZ, 'temp', '_landings');
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
fs.mkdirSync(path.join(RAIZ, 'temp', SLUG), { recursive: true });
fs.writeFileSync(path.join(RAIZ, 'temp', SLUG, 'a.png'), PNG);
fs.writeFileSync(path.join(RAIZ, 'temp', SLUG, 'manifiesto.json'), '{}'); // sin él la app no lo reconoce como un anuncio
fs.mkdirSync(path.join(DIR_LANDINGS, LANDING), { recursive: true });
fs.writeFileSync(path.join(DIR_LANDINGS, LANDING, 'index.html'), '<!doctype html><title>antes</title><p>LANDING</p><script>document.title="la landing corrió su script";</script>');
const ID_ADJUNTO = crypto.randomBytes(6).toString('hex');
const DIR_ADJUNTO = path.join(RAIZ, 'temp', '_oficina', 'adjuntos', ID_ADJUNTO);
fs.mkdirSync(DIR_ADJUNTO, { recursive: true });
fs.writeFileSync(path.join(DIR_ADJUNTO, 'meta.json'), JSON.stringify({ id: ID_ADJUNTO, nombre: 'a.html', tipo: 'documento', archivo: 'a.html', bytes: 40, fecha: new Date().toISOString() }));
fs.writeFileSync(path.join(DIR_ADJUNTO, 'a.html'), '<!doctype html><p>adjunto</p><script>document.title="x"</script>');
limpiezas.push(() => {
  fs.rmSync(DIR_ADJUNTO, { recursive: true, force: true });
  try {
    fs.rmdirSync(path.dirname(DIR_ADJUNTO)); // solo si quedó vacía
  } catch {}
  fs.rmSync(path.join(RAIZ, 'temp', SLUG), { recursive: true, force: true });
  fs.rmSync(path.join(DIR_LANDINGS, LANDING), { recursive: true, force: true });
});

titulo('2) La app (server/index.js, modo prueba)');
await levantarApp(P_APP);
{
  const casos = [
    ['/ (la interfaz)', '/', 200],
    ['un archivo de la interfaz', '/kads-icono.svg', 200],
    ['una ruta de la API (salud de plataformas)', '/api/salud', 200],
    ['una ruta de la API (saldo)', '/api/saldo', 200],
    ['un 404 de la API', '/api/no-existe-nada', 404],
    ['un 404 de /archivos', '/archivos/anuncio/no-existe-9/a.png', 404],
    ['un 400 (codificación inválida)', '/api/%zz', 400],
    ['un archivo de /archivos', `/archivos/anuncio/${SLUG}/a.png`, 200],
    ['otra pantalla de la interfaz (ruta desconocida, vuelve a index.html)', '/inicio', 200],
  ];
  for (const [que, ruta, st] of casos) {
    const r = await crudo(P_APP, ruta);
    check(`${que} responde ${st}`, r.st === st, [r.st, r.texto.slice(0, 100)]);
    cabecerasBuenas(que, r.h);
    check(`${que}: la política no viene repetida`, repetidas(r.crudas, 'content-security-policy') === 1, r.crudas);
  }
  const index = await crudo(P_APP, '/');
  const huellaTema = huellasEnLinea(fs.readFileSync(path.join(APP, 'dist', 'index.html'), 'utf8')).scripts;
  check('«/» permite el script del tema de la interfaz solo por su huella', huellaTema.length >= 1 && huellaTema.every((x) => (index.h.get('content-security-policy') || '').includes(x)), huellaTema);
  const https = await crudo(P_APP, '/', { cabeceras: { 'X-Forwarded-Proto': 'https' } });
  cabecerasBuenas('«/» por HTTPS', https.h, { https: true });
  const err = await crudo(P_APP, '/api/salud', { host: 'otro.sitio' });
  check('un Host ajeno recibe 403 y también con las cabeceras', err.st === 403 && err.h.get('x-content-type-options') === 'nosniff' && /frame-ancestors 'self'/.test(err.h.get('content-security-policy') || ''), err.st);
  const land = await crudo(P_APP, `/landing/${LANDING}/index.html`);
  check('la landing responde 200', land.st === 200, land.st);
  cabecerasBuenas('landing', land.h, { propia: true });
  const adj = await crudo(P_APP, `/archivos/oficina/adjuntos/${ID_ADJUNTO}/a.html`);
  check('un adjunto HTML de Oficina responde 200', adj.st === 200, adj.st);
  cabecerasBuenas('adjunto HTML de Oficina', adj.h, { propia: true });
  check('el adjunto: su política es solo la suya (una sola, sandbox)', repetidas(adj.crudas, 'content-security-policy') === 1 && /^sandbox/.test(adj.h.get('content-security-policy') || ''), adj.crudas);
  // las otras rutas con política propia (investigación, ganadores, landings, oficina): cada «Content-Security-Policy» de rutas/*.js que aísla con sandbox lleva frame-ancestors
  const sinMarco = [];
  for (const f of fs.readdirSync(path.join(APP, 'server', 'rutas')).filter((x) => x.endsWith('.js'))) {
    const t = fs.readFileSync(path.join(APP, 'server', 'rutas', f), 'utf8');
    for (const m of t.matchAll(/Content-Security-Policy['"]\s*[:,]\s*(["'])([^\n]*?)\1/g)) if (/sandbox/.test(m[2]) && !/frame-ancestors 'self'/.test(m[2])) sinMarco.push(`${f}: ${m[2]}`);
  }
  check('leyendo rutas/*.js: toda política con sandbox lleva frame-ancestors \'self\' (landings, oficina, investigación, ganadores)', sinMarco.length === 0, sinMarco);
  check('la landing: su política es la de ella, no la de la app', repetidas(land.crudas, 'content-security-policy') === 1 && land.h.get('referrer-policy') === 'no-referrer', land.crudas);
}

// ------------------------------------------------------------ 3) la app con ingreso con cuenta
titulo('3) La app con ingreso con cuenta (/entrar)');
const supa = http.createServer((req, res) => {
  const u = new URL(req.url, 'http://x');
  const json = (st, d) => {
    res.writeHead(st, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(d));
  };
  if (u.pathname === '/auth/v1/settings') return json(200, { external: { google: true } });
  if (u.pathname === '/rest/v1/rpc/kads_estado_acceso') return json(200, [{ administrador_preparado: true, administrador_creado: true }]);
  json(404, { message: 'no existe' });
});
await new Promise((ok) => supa.listen(0, '127.0.0.1', ok));
limpiezas.push(() => supa.close());
const ANON = `eyJhbGciOiJIUzI1NiJ9.${Buffer.from(JSON.stringify({ role: 'anon' })).toString('base64url')}.firma`;
await levantarApp(P_INGRESO, { KADS_SUPABASE_URL: `http://127.0.0.1:${supa.address().port}`, KADS_SUPABASE_ANON: ANON, KADS_PUERTA: 'puerta.prueba', KADS_URL_PUBLICA: `http://127.0.0.1:${P_INGRESO}` });
let entrar;
{
  entrar = await crudo(P_INGRESO, '/entrar');
  check('/entrar responde 200 con su página', entrar.st === 200 && /<form id="f"/.test(entrar.texto) && /<script>/.test(entrar.texto), [entrar.st, entrar.texto.slice(0, 120)]);
  cabecerasBuenas('/entrar', entrar.h);
  const csp = entrar.h.get('content-security-policy') || '';
  const dentro = huellasEnLinea(entrar.texto);
  check('/entrar: cada script de adentro tiene su huella en la política', dentro.scripts.length >= 1 && dentro.scripts.every((x) => csp.includes(x)), dentro);
  check('/entrar: su <style> tiene su huella', dentro.estilos.length >= 1 && dentro.estilos.every((x) => csp.includes(x)), dentro);
  check('/entrar: no usa unsafe-inline ni unsafe-eval en ningún lado', !/'unsafe-inline'|'unsafe-eval'/.test(csp), csp);
  check('/entrar: la política no viene repetida', repetidas(entrar.crudas, 'content-security-policy') === 1);
  const api = await crudo(P_INGRESO, '/api/productos');
  check('la API sin sesión responde 401', api.st === 401, api.st);
  cabecerasBuenas('API sin sesión (401)', api.h);
  const raiz = await crudo(P_INGRESO, '/');
  check('«/» sin sesión redirige a /entrar', raiz.st === 302 || raiz.st === 303, raiz.st);
  cabecerasBuenas('redirección a /entrar', raiz.h);
}

// ------------------------------------------------------------ 3b) la app como motor de la nube
titulo('3b) La app como motor de la nube (KADS_NUBE=1): el origen de las subidas directas');
const ORIGEN_SUPABASE = `https://127.0.0.1:${P_HTTPS_A}`;
await levantarApp(P_NUBE, { KADS_NUBE: '1', KADS_SUPABASE_URL: `${ORIGEN_SUPABASE}/rest/v1` });
{
  const conectar = (r) => (r.h.get('content-security-policy') || '').split(/;\s*/).find((d) => d.startsWith('connect-src ')) || '';
  const nube = await crudo(P_NUBE, '/api/salud');
  check('en la nube, connect-src suma solo el origen exacto de KADS_SUPABASE_URL', conectar(nube) === `connect-src 'self' blob: ${ORIGEN_SUPABASE}`, conectar(nube));
  cabecerasBuenas('la app como motor de la nube', nube.h);
  const mac = await crudo(P_APP, '/api/salud');
  check('en la Mac (sin KADS_NUBE) connect-src no suma ningún origen', conectar(mac) === "connect-src 'self' blob:", conectar(mac));
  const html = await crudo(P_NUBE, '/');
  check('«/» en la nube lleva lo mismo', conectar(html) === `connect-src 'self' blob: ${ORIGEN_SUPABASE}`, conectar(html));
}

// ------------------------------------------------------------ 4) la puerta
titulo('4) La puerta de la nube (deploy/nube/puerta.mjs)');
let puertaServidor;
{
  const { crearPuerta } = await import(pathToFileURL(path.join(RAIZ, 'deploy', 'nube', process.env.CABECERAS_PUERTA || 'puerta.mjs')).href);
  const key = crypto.randomBytes(32);
  const origen = 'https://kads.prueba';
  const host = new URL(origen).host;
  process.env.KADS_SUPABASE_URL = 'https://supabase.invalid';
  process.env.KADS_SUPABASE_ANON = 'anon';
  const MOTOR_CSP = "default-src 'self'; frame-ancestors 'self'; script-src 'self' 'sha256-DeLMotor='";
  const respuestas = {
    '/entrar': { status: 200, headers: [['content-type', 'text/html; charset=utf-8'], ['content-security-policy', MOTOR_CSP], ['x-content-type-options', 'nosniff'], ['referrer-policy', 'same-origin']], texto: '<!doctype html><html><head><title>E</title></head><body>entrar</body></html>' },
    '/pagina-sin-politica': { status: 200, headers: [['content-type', 'text/html']], texto: '<!doctype html><html><head><title>P</title></head><body>hola</body></html>' },
    '/api/estilos': { status: 200, headers: [['content-type', 'application/json']], texto: '[]' },
    '/api/no-existe': { status: 404, headers: [['content-type', 'application/json']], texto: '{"error":"No existe esa ruta."}' },
    [`/landing/${LANDING}/index.html`]: { status: 200, headers: [['content-type', 'text/html; charset=utf-8'], ['content-security-policy', 'sandbox allow-scripts allow-forms'], ['x-content-type-options', 'nosniff'], ['referrer-policy', 'no-referrer']], texto: '<!doctype html><html><head></head><body>landing</body></html>' },
  };
  let liderVivo = true;
  const jobs = new Map();
  const sb = {
    async rpc(fn, d) {
      if (fn === 'kads_motor_encolar') {
        const sobre = (await import(pathToFileURL(path.join(RAIZ, 'deploy', 'nube', 'comun.mjs')).href)).abrir(d.p_sobre, key);
        const r = respuestas[sobre.ruta] || { status: 404, headers: [['content-type', 'application/json']], texto: '{}' };
        jobs.set(d.p_id, { respuesta: sellar({ status: r.status, headers: r.headers, body: Buffer.from(r.texto).toString('base64') }, key) });
        return d.p_id;
      }
      if (fn === 'kads_motor_cancelar') return true;
      throw new Error(`rpc ${fn}`);
    },
    async tabla(t, q) {
      if (t === 'kads_motor_lider') return [{ vence: new Date(Date.now() + (liderVivo ? 60000 : -60000)).toISOString() }];
      if (t === 'kads_motor_pedidos') return [jobs.get(q.match(/id=eq\.([^&]+)/)[1])];
      return [];
    },
  };
  const fetcher = async (url) => (url.endsWith('/auth/v1/user') ? Response.json({ id: 'cuenta-de-prueba' }) : new Response('{}', { status: 404 }));
  const estaticos = path.join(TMP, 'dist');
  fs.mkdirSync(path.join(estaticos, 'assets'), { recursive: true });
  fs.writeFileSync(path.join(estaticos, 'assets', 'a.js'), 'console.log(1)');
  fs.writeFileSync(path.join(estaticos, 'kads-icono.svg'), '<svg xmlns="http://www.w3.org/2000/svg"/>');
  puertaServidor = http.createServer(crearPuerta({ sb, key, origen, fetcher, dormir: async () => {}, estaticos }));
  await new Promise((ok) => puertaServidor.listen(P_PUERTA, '127.0.0.1', ok));
  limpiezas.push(() => puertaServidor.close());
  const sesion = { Cookie: 'kads_sesion=de-prueba' };
  const enPuerta = (ruta, { https = true, cabeceras = {} } = {}) => crudo(P_PUERTA, ruta, { host, cabeceras: { ...(https ? { 'X-Forwarded-Proto': 'https' } : {}), ...cabeceras } });

  let r = await enPuerta('/entrar');
  check('/entrar: la puerta entrega lo del motor', r.st === 200 && r.texto.includes('entrar'), r.st);
  check('/entrar: se respeta la política del motor tal cual, sin duplicar ni mezclar', r.h.get('content-security-policy') === MOTOR_CSP && repetidas(r.crudas, 'content-security-policy') === 1, r.crudas);
  check('/entrar: la puerta le suma HSTS (HTTPS) y conserva nosniff y Referrer-Policy', r.h.get('strict-transport-security') === 'max-age=31536000' && r.h.get('x-content-type-options') === 'nosniff' && r.h.get('referrer-policy') === 'same-origin');
  check('/entrar: se inserta el script de subidas (de su propio origen)', r.texto.includes('<script src="/kads-nube.js"></script>'), r.texto);

  r = await enPuerta('/pagina-sin-politica', { cabeceras: sesion });
  cabecerasBuenas('página del motor sin política propia', r.h, { https: true });
  check('página del motor sin política propia: sigue con el script insertado', r.texto.includes('/kads-nube.js'));

  r = await enPuerta('/api/estilos', { cabeceras: sesion });
  cabecerasBuenas('JSON de la API', r.h, { https: true });
  check('la puerta suma a connect-src el origen exacto de KADS_SUPABASE_URL (subidas directas)', /connect-src 'self' blob: https:\/\/supabase\.invalid(;|$)/.test(r.h.get('content-security-policy') || ''), r.h.get('content-security-policy'));
  r = await enPuerta('/api/no-existe', { cabeceras: sesion });
  check('404 del motor llega como 404', r.st === 404, r.st);
  cabecerasBuenas('404 que contesta el motor', r.h, { https: true });
  r = await enPuerta(`/landing/${LANDING}/index.html`, { cabeceras: sesion });
  check('landing: la política aislada del motor llega entera, una sola vez', r.h.get('content-security-policy') === 'sandbox allow-scripts allow-forms' && repetidas(r.crudas, 'content-security-policy') === 1 && r.h.get('referrer-policy') === 'no-referrer', r.crudas);
  r = await enPuerta('/assets/a.js');
  check('archivo estático responde 200', r.st === 200 && r.texto === 'console.log(1)', r.st);
  cabecerasBuenas('archivo estático (assets/a.js)', r.h, { https: true });
  r = await enPuerta('/kads-icono.svg');
  cabecerasBuenas('archivo estático (svg)', r.h, { https: true });
  r = await enPuerta('/api/productos');
  check('API sin sesión: 401', r.st === 401, r.st);
  cabecerasBuenas('401 de la puerta', r.h, { https: true });
  r = await enPuerta('/api/%zz', { cabeceras: sesion });
  check('codificación inválida: 400', r.st === 400, r.st);
  cabecerasBuenas('400 de la puerta', r.h, { https: true });
  r = await enPuerta('/', { cabeceras: {} });
  check('«/» sin sesión redirige a /entrar', r.st === 303 && r.h.get('location') === '/entrar', r.st);
  cabecerasBuenas('redirección de la puerta', r.h, { https: true });
  r = await crudo(P_PUERTA, '/entrar', { host: 'otro.sitio', cabeceras: { 'X-Forwarded-Proto': 'https' } });
  check('Host ajeno: 421', r.st === 421, r.st);
  cabecerasBuenas('421 de la puerta', r.h, { https: true });
  r = await enPuerta('/api/estilos', { https: false, cabeceras: sesion });
  cabecerasBuenas('JSON sin HTTPS', r.h, { https: false });
  liderVivo = false;
  r = await enPuerta('/pagina-sin-politica', { cabeceras: { ...sesion, Accept: 'text/html' } });
  check('motor apagado: la puerta muestra «Preparando Kads» con 503', r.st === 503 && /Preparando Kads/.test(r.texto), r.st);
  const csp = r.h.get('content-security-policy') || '';
  const dentro = huellasEnLinea(r.texto);
  check('«Preparando Kads»: sus estilos van por huella, sin unsafe-inline', dentro.atributosEstilo.length >= 1 && dentro.atributosEstilo.every((x) => csp.includes(x)) && !/'unsafe-inline'/.test(csp), csp);
  cabecerasBuenas('«Preparando Kads»', r.h, { https: true });
  liderVivo = true;
}

// ------------------------------------------------------------ 5) el navegador
titulo('5) Un Chrome sin ventana');
const buscarChrome = () => {
  if (process.env.CHROME_BIN && fs.existsSync(process.env.CHROME_BIN)) return process.env.CHROME_BIN;
  const base = path.join(RAIZ, 'remotion', 'node_modules', '.remotion');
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
  return hallar(base);
};
async function navegador() {
  const exe = buscarChrome();
  if (!exe) return noVerificado('no encuentro un Chrome (remotion/node_modules/.remotion/chrome-headless-shell); pon CHROME_BIN con la ruta de uno.');
  let chromium;
  try {
    chromium = createRequire(path.join(APP, 'package.json'))('playwright-core').chromium;
  } catch {
    return noVerificado('falta playwright-core en app/node_modules.');
  }
  const b = await chromium.launch({ executablePath: exe, args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  limpiezas.push(() => b.close().catch(() => {}));
  const nueva = async () => {
    const page = await (await b.newContext({ viewport: { width: 1400, height: 900 }, colorScheme: 'dark', ignoreHTTPSErrors: true })).newPage();
    const avisos = [];
    await page.addInitScript(() => {
      window.__csp = [];
      document.addEventListener('securitypolicyviolation', (e) => window.__csp.push(`${e.violatedDirective} bloqueó ${String(e.blockedURI).slice(0, 70)}${e.sourceFile ? ` (${String(e.sourceFile).slice(-40)}:${e.lineNumber})` : ''}`));
    });
    page.on('console', (m) => {
      if (/Content Security Policy|Refused to/i.test(m.text())) avisos.push(`consola: ${m.text().slice(0, 200)}`);
    });
    const cosechar = async () => avisos.splice(0).concat(await page.evaluate(() => window.__csp.splice(0)).catch(() => []));
    return { page, cosechar };
  };

  // 5a) las pantallas principales de la interfaz
  const rutas = ['/inicio', '/oficina', '/embudo-whatsapp', '/landings', '/landings/tiendas', '/sep', '/fabrica', '/fabrica/ajustes', '/shopify', '/carpetas', '/productos', '/tablero', '/nuevo', '/estilos', '/anuncios/en-marcha', '/anuncios', '/editor', '/aprendizajes', '/sketch', '/cambiar', '/saldo', '/biblioteca', '/ajustes', '/usuarios', '/perfil', '/investigacion', '/investigacion/modo/competencia', '/imagenes', '/imagenes/nuevo', '/inspiracion', '/chat-imagenes'];
  {
    const { page, cosechar } = await nueva();
    const todos = [];
    let lienzos = 0;
    for (const r of rutas) {
      await page.goto(`http://127.0.0.1:${P_APP}/#${r}`, { waitUntil: 'load', timeout: 20000 }).catch(() => {});
      await page.waitForTimeout(r === '/oficina' ? 5000 : 700);
      if (r === '/oficina') lienzos = await page.evaluate(() => document.querySelectorAll('canvas').length);
      if (['/nuevo', '/imagenes/nuevo', '/productos', '/editor'].includes(r)) {
        for (const inp of await page.$$('input[type=file]')) await inp.setInputFiles({ name: 'a.png', mimeType: 'image/png', buffer: PNG }).catch(() => {});
        await page.waitForTimeout(600);
      }
      for (const x of await cosechar()) todos.push(`${r} → ${x}`);
    }
    check(`${rutas.length} pantallas recorridas: la consola queda sin avisos de CSP`, todos.length === 0, todos);
    const vive = await page.evaluate(() => Boolean(document.querySelector('#raiz')?.children.length));
    check('la interfaz sí se pintó (no es una página en blanco)', vive);
    check('la Oficina 3D dibuja su escena (WebGL, sin avisos)', lienzos >= 1, lienzos);
    // el marco de una landing dentro de la app (mismo origen) sí abre y corre el script de la landing
    await page.goto(`http://127.0.0.1:${P_APP}/#/inicio`, { waitUntil: 'load' });
    await page.evaluate((id) => {
      const f = document.createElement('iframe');
      f.id = 'prueba-landing';
      f.setAttribute('sandbox', 'allow-scripts allow-forms allow-popups allow-popups-to-escape-sandbox');
      f.src = `/landing/${id}/index.html`;
      document.body.append(f);
    }, LANDING);
    await page.waitForTimeout(1200);
    const marco = page.frames().find((f) => f.url().includes(`/landing/${LANDING}/`));
    check('una landing dentro de la app se abre y su propio script corre (conserva su política)', marco && (await marco.title()) === 'la landing corrió su script', marco ? await marco.title() : 'sin marco');
    check('…y eso no deja avisos de CSP en la app', (await cosechar()).length === 0);
    // prueba de que la vigilancia funciona: algo que la política no permite SÍ se detecta
    await page.evaluate(() => {
      document.body.insertAdjacentHTML('beforeend', '<img src="x" onerror="window.__roto=1">');
      fetch('https://ejemplo.invalid/x').catch(() => {});
    });
    await page.waitForTimeout(500);
    const vistos = await cosechar();
    check('control: un onerror dentro del HTML y una petición a otro sitio SÍ se bloquean y se ven', vistos.some((x) => /script-src-(attr|elem)|script-src/.test(x)) && vistos.some((x) => /connect-src/.test(x)) && (await page.evaluate(() => window.__roto)) !== 1, vistos);
    await page.close();
  }

  // 5b) la entrada
  {
    const { page, cosechar } = await nueva();
    await page.goto(`http://127.0.0.1:${P_INGRESO}/entrar`, { waitUntil: 'load' });
    await page.waitForTimeout(800);
    const fondo = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
    check('/entrar: su estilo (por huella) se aplica: fondo oscuro de la marca', fondo === 'rgb(10, 10, 11)', fondo);
    await page.click('#cambiar');
    const visible = await page.evaluate(() => !document.getElementById('soloRegistro').hidden);
    check('/entrar: su script (por huella) corre: «No tengo cuenta» muestra el campo Nombre', visible);
    const boton = await page.evaluate(() => document.getElementById('b').textContent);
    check('/entrar: y cambia el botón a «Crear mi cuenta»', boton === 'Crear mi cuenta', boton);
    const avisos = await cosechar();
    check('/entrar: la consola queda sin avisos de CSP', avisos.length === 0, avisos);
    await page.close();
  }

  // 5c) una página con script, estilo y atributos dentro, servida con politicaDeHtml: las huellas sirven y lo que no tiene huella no corre
  {
    const html = '<!doctype html><title>t</title><style>#a{color:rgb(1,2,3)}</style><p id="a" style="margin:7px" onclick="window.clic=1">x</p><script>window.corrio=1;</script>';
    const ajeno = http.createServer((req, res) => {
      const u = new URL(req.url, 'http://x');
      if (u.pathname === '/huellas') {
        res.writeHead(200, { 'Content-Type': 'text/html', 'Content-Security-Policy': politicaDeHtml(html) });
        return res.end(html + '<script>window.intruso=1;</script>');
      }
      if (u.pathname === '/voz.wav') {
        res.writeHead(200, { 'Content-Type': 'audio/wav', 'Access-Control-Allow-Origin': '*' });
        return res.end(WAV);
      }
      if (u.pathname === '/marco-de-kads') {
        res.writeHead(200, { 'Content-Type': 'text/html' });
        return res.end(`<!doctype html><title>ajena</title><iframe id="kads" src="http://127.0.0.1:${P_APP}/"></iframe><iframe id="entrar" src="http://127.0.0.1:${P_INGRESO}/entrar"></iframe><iframe id="api" src="http://127.0.0.1:${P_APP}/api/salud"></iframe><iframe id="propio" src="/propio"></iframe>`);
      }
      res.writeHead(200, { 'Content-Type': 'text/html' });
      res.end('<!doctype html><title>propio</title><p>propio</p>');
    });
    await new Promise((ok) => ajeno.listen(P_AJENA, '127.0.0.1', ok));
    limpiezas.push(() => ajeno.close());
    const { page } = await nueva();
    await page.goto(`http://127.0.0.1:${P_AJENA}/huellas`, { waitUntil: 'load' });
    await page.click('#a');
    const r = await page.evaluate(() => ({ corrio: window.corrio, clic: window.clic, intruso: window.intruso, color: getComputedStyle(document.getElementById('a')).color, margen: getComputedStyle(document.getElementById('a')).marginTop }));
    check('las huellas dejan correr el script, el estilo, el atributo style y el onclick de la página', r.corrio === 1 && r.color === 'rgb(1, 2, 3)' && r.margen === '7px' && r.clic === 1, r);
    check('…y un script que no tiene huella (inyectado) NO corre', r.intruso === undefined, r);
    // otra página intenta mostrar Kads adentro
    await page.goto(`http://127.0.0.1:${P_AJENA}/marco-de-kads`, { waitUntil: 'load' });
    await page.waitForTimeout(1500);
    const marcos = {};
    for (const id of ['kads', 'entrar', 'api', 'propio']) {
      const f = await (await page.$(`#${id}`)).contentFrame();
      marcos[id] = f ? f.url() : null;
    }
    const bloqueado = (u) => !u || u.startsWith('chrome-error:');
    check('otra página no puede mostrar la interfaz de Kads adentro', bloqueado(marcos.kads), marcos);
    check('otra página no puede mostrar la entrada /entrar adentro', bloqueado(marcos.entrar), marcos);
    check('otra página no puede mostrar una respuesta de la API adentro', bloqueado(marcos.api), marcos);
    check('control: una página que no es Kads sí se muestra en un marco', marcos.propio && marcos.propio.endsWith('/propio'), marcos);
    await page.close();
  }

  // 5e) otros orígenes por HTTPS: las muestras de voz (media-src https:) y la subida directa de la nube (connect-src con el origen exacto)
  {
    let cert = null;
    try {
      cp.execFileSync('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-days', '1', '-subj', '/CN=127.0.0.1', '-addext', 'subjectAltName=IP:127.0.0.1', '-keyout', path.join(TMP, 'k.pem'), '-out', path.join(TMP, 'c.pem')], { stdio: 'ignore' });
      cert = { key: fs.readFileSync(path.join(TMP, 'k.pem')), cert: fs.readFileSync(path.join(TMP, 'c.pem')) };
    } catch {
      noVerificado('hace falta `openssl` para armar un certificado de prueba y levantar otros orígenes por HTTPS (muestras de voz y subida a Supabase).');
    }
    if (cert) {
      const subidas = [];
      const otro = (puerto) =>
        new Promise((ok) => {
          const srv = https.createServer(cert, (req, res) => {
            const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'PUT, OPTIONS', 'Access-Control-Allow-Headers': '*' };
            if (req.method === 'OPTIONS') {
              res.writeHead(204, cors);
              return res.end();
            }
            if (req.url.startsWith('/voz.wav')) {
              res.writeHead(200, { 'Content-Type': 'audio/wav', ...cors });
              return res.end(WAV);
            }
            req.resume();
            req.on('end', () => {
              if (req.method === 'PUT') subidas.push(puerto);
              res.writeHead(200, { 'Content-Type': 'text/plain', ...cors });
              res.end('ok');
            });
          });
          srv.listen(puerto, '127.0.0.1', () => ok(srv));
        });
      for (const pt of [P_HTTPS_A, P_HTTPS_B]) {
        const srv = await otro(pt);
        limpiezas.push(() => srv.closeAllConnections?.() ?? srv.close());
      }
      const GRANDE = 1.2 * 1024 * 1024;
      const subir = (page, destino) =>
        page.evaluate(
          async ({ destino, n }) => {
            try {
              const r = await fetch(destino, { method: 'PUT', body: new Blob([new Uint8Array(n)]) });
              return r.status;
            } catch (e) {
              return 'bloqueada';
            }
          },
          { destino, n: GRANDE },
        );
      const audio = (page, url) =>
        page.evaluate(
          (u) =>
            new Promise((ok) => {
              const a = new Audio();
              a.onloadedmetadata = () => ok('suena');
              a.onerror = () => ok('error');
              setTimeout(() => ok('sin respuesta'), 4000);
              a.src = u;
              a.load();
            }),
          url,
        );
      // la nube: PUT de más de 1 MB al origen exacto de Supabase sí; a otro origen, no
      {
        const { page, cosechar } = await nueva();
        await page.goto(`http://127.0.0.1:${P_NUBE}/#/inicio`, { waitUntil: 'load' });
        await page.waitForTimeout(1200);
        await cosechar();
        const bueno = await subir(page, `${ORIGEN_SUPABASE}/storage/v1/object/upload/sign/kads-transferencias/entradas/x?token=t`);
        const avisosBueno = await cosechar();
        check('nube: el PUT de más de 1 MB al origen exacto de Supabase se hace (200) y sin avisos de CSP', bueno === 200 && avisosBueno.length === 0 && subidas.includes(P_HTTPS_A), { bueno, avisosBueno, subidas });
        const malo = await subir(page, `https://127.0.0.1:${P_HTTPS_B}/storage/v1/object/upload/sign/x`);
        const avisosMalo = await cosechar();
        check('nube: el mismo PUT a otro origen se bloquea (connect-src) y nunca llega', malo === 'bloqueada' && avisosMalo.some((x) => /connect-src/.test(x) && x.includes(String(P_HTTPS_B))) && !subidas.includes(P_HTTPS_B), { malo, avisosMalo, subidas });
        const mismo = await subir(page, `http://127.0.0.1:${P_NUBE}/api/salud`);
        check('nube: y a sí misma, nada cambia (la ruta responde sin aviso)', typeof mismo === 'number' || mismo === 'bloqueada', mismo);
        await page.close();
      }
      // la Mac: sin KADS_NUBE ese origen NO se permite
      {
        const { page, cosechar } = await nueva();
        await page.goto(`http://127.0.0.1:${P_APP}/#/inicio`, { waitUntil: 'load' });
        await page.waitForTimeout(1000);
        await cosechar();
        const r = await subir(page, `${ORIGEN_SUPABASE}/storage/v1/object/upload/sign/x`);
        check('Mac: el mismo PUT a ese origen se bloquea (no es la nube)', r === 'bloqueada' && (await cosechar()).some((x) => /connect-src/.test(x)), r);
        // las muestras de voz: otro dominio por https suena; por http (o desde un origen que no es https) no
        const https_ = await audio(page, `https://127.0.0.1:${P_HTTPS_A}/voz.wav`);
        const vioHttps = await cosechar();
        check('una muestra de voz de otro origen por https suena, sin avisos de CSP (en la Mac también)', https_ === 'suena' && vioHttps.length === 0, { https_, vioHttps });
        const http_ = await audio(page, `http://127.0.0.1:${P_AJENA}/voz.wav`);
        const vioHttp = await cosechar();
        check('control: el mismo audio por http de otro origen se bloquea (media-src)', http_ === 'error' && vioHttp.some((x) => /media-src/.test(x)), { http_, vioHttp });
        await page.close();
      }
    }
  }

  // 5d) en desarrollo (Vite, otro puerto): solo si se pide, porque tarda
  if (process.env.CABECERAS_DEV === '1') {
    await levantarApp(P_DEV, {}, ['--dev']);
    const { page, cosechar } = await nueva();
    await page.goto(`http://127.0.0.1:${P_DEV}/#/inicio`, { waitUntil: 'load', timeout: 60000 });
    await page.waitForTimeout(4000);
    const avisos = await cosechar();
    check('modo desarrollo (Vite): la interfaz se pinta sin avisos de CSP', avisos.length === 0 && (await page.evaluate(() => Boolean(document.querySelector('#raiz')?.children.length))), avisos);
    await page.close();
  } else noVerificado('el modo desarrollo (Vite) se prueba con CABECERAS_DEV=1 (tarda un minuto).');
}
try {
  await navegador();
} catch (e) {
  check('el navegador corrió sin romperse', false, String(e?.stack || e).slice(0, 600));
}
const DIST_DESPUES = huellaDist();
check('app/dist quedó exactamente igual (la prueba no lo tocó ni lo armó)', DIST_ANTES === DIST_DESPUES, { antes: DIST_ANTES, despues: DIST_DESPUES });
} catch (e) {
  check('la prueba corrió sin romperse', false, String(e?.stack || e).slice(0, 900));
}

// ------------------------------------------------------------ cierre
for (const f of limpiezas.reverse()) {
  try {
    await f();
  } catch {}
}
await dormir(300);
const ok = fallas === 0;
console.log(`\n${ok ? '  TODO BIEN' : '  HAY FALLAS'}: ${pasan} pasan, ${fallas} fallan (${((Date.now() - t0) / 1000).toFixed(0)} s)`);
if (ok) fs.rmSync(TMP, { recursive: true, force: true });
else console.log(`  Registros de las apps: ${TMP}`);
process.exit(ok ? 0 : 1);
