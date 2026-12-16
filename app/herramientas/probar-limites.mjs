// grupos: rapido seguridad nube
// Prueba de PRE-003 (T07): el límite de intentos para entrar es POR PERSONA, no común a todos, también en la nube. Sin internet.
//   node app/herramientas/probar-limites.mjs        (PUERTO=<n> es el primero de 3 puertos seguidos; por defecto 4481, de 4481 a 4489)
// 1) La dirección: de dónde sale (solo la creíble), el bloque /64 de IPv6 y qué cabeceras se ignoran.
// 2) Los contadores: 10 por pareja de correo y dirección y 30 por dirección en 15 minutos, nunca por correo solo; un ingreso correcto
//    reinicia la pareja y no la dirección; la ventana vence con un reloj simulado; tope de memoria y limpieza.
// 3) La app de verdad en MODO PRUEBA, con un Supabase falso: entrar con clave, registro, y las cuentas locales (pedir código y verificar).
//    Los pedidos llegan por loopback con el código de control del motor y la dirección de cada persona, como los entrega el motor.
// 4) La puerta de la nube y el motor (bases falsas): la puerta pone la dirección real en el pedido cifrado y descarta lo que traiga
//    «x-kads-» desde internet; el motor la pasa a la app con su código de control. Y sin la función de permisos en la base, la puerta
//    reconoce al dueño por su rol (llega a «Actualizar» y se le dice que la nube se actualiza sola) y un empleado no.
// La app de prueba NO sale a internet y usa su propio .env (el del repositorio no se toca). Los temporales se borran al terminar.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import crypto from 'node:crypto';
import cp from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

const APP = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const RAIZ = path.resolve(APP, '..');
const BASE = Number(process.env.PUERTO) || 4481;
const P_CLAVE = BASE; // la app con Supabase (entrar con clave)
const P_LOCAL = BASE + 1; // la app con cuentas locales
const dormir = (ms) => new Promise((ok) => setTimeout(ok, ms));
let fallas = 0;
let pasan = 0;
const check = (que, ok, detalle) => {
  if (ok) pasan++;
  else fallas++;
  console.log(`${ok ? '  ok ' : '  MAL'}  ${que}${ok || detalle === undefined ? '' : `\n        ${JSON.stringify(detalle).slice(0, 700)}`}`);
  return Boolean(ok);
};

const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'probar-limites-'));
const ENV_PRUEBA = path.join(TMP, '.env');
fs.writeFileSync(ENV_PRUEBA, '# .env de prueba\nKIE_API_KEY=simulada\nELEVENLABS_API_KEY=simulada\n');
const CONTROL = crypto.randomBytes(32).toString('hex'); // el código de control de «este arranque del motor»
const hijos = [];
const carpetasDePrueba = [P_CLAVE, P_LOCAL, BASE + 2].map((p) => path.join(RAIZ, 'temp', `_modo-prueba-${p}`));
function limpiar() {
  for (const h of hijos) {
    try {
      process.kill(-h.pid, 'SIGKILL');
    } catch {
      /* ya terminó */
    }
  }
  fs.rmSync(TMP, { recursive: true, force: true });
  for (const c of carpetasDePrueba) fs.rmSync(c, { recursive: true, force: true });
}
process.on('exit', limpiar);

// El entorno de ESTE proceso para importar los módulos de la app sin tocar el .env del repositorio ni la carpeta de siempre.
for (const k of Object.keys(process.env)) if (/^(ANTHROPIC_|CLAUDE_CODE_OAUTH|KIE_|ELEVENLABS_|OPENAI_|CODEX_|KADS_|GMAIL_|ANUNCIOS_DOMINIO)/i.test(k)) delete process.env[k];
Object.assign(process.env, { PUERTO: String(BASE + 2), KADS_ENV_PRUEBA: ENV_PRUEBA, ANUNCIOS_MODO_PRUEBA: '1', ANUNCIOS_PRUEBA_LIMPIO: '1', ANUNCIOS_SIN_GUARDADO: '1', OFICINA_SIN_SEGUIMIENTO: '1', NO_PROXY: '127.0.0.1,localhost', no_proxy: '127.0.0.1,localhost' });

const locales = await import(pathToFileURL(path.join(APP, 'server/lib/cuentas-locales.js')).href);
const acceso = await import(pathToFileURL(path.join(APP, 'server/lib/acceso.js')).href);
const tiene = (o, n) => typeof o?.[n] === 'function';

// ============================================================ 1) la dirección
console.log('\n1) La dirección de quien pide');
const fake = (socket, headers = {}) => ({ socket: { remoteAddress: socket }, headers });
const direccionDe = acceso._paraPruebas?.direccionDe;
check('Existe la función que decide la dirección', typeof direccionDe === 'function');
if (typeof direccionDe === 'function') {
  process.env.KADS_CONTROL_MOTOR = CONTROL;
  const c = (extra = {}) => ({ 'x-kads-control': CONTROL, ...extra });
  check('Por loopback, con el código correcto: se cree la dirección del motor', direccionDe(fake('127.0.0.1', c({ 'x-kads-ip': '203.0.113.5' }))) === '203.0.113.5');
  check('También si el socket es ::1 o ::ffff:127.0.0.1', direccionDe(fake('::1', c({ 'x-kads-ip': '203.0.113.5' }))) === '203.0.113.5' && direccionDe(fake('::ffff:127.0.0.1', c({ 'x-kads-ip': '203.0.113.5' }))) === '203.0.113.5');
  check('Sin código: se ignora (queda la dirección del socket)', direccionDe(fake('127.0.0.1', { 'x-kads-ip': '203.0.113.5' })) === '127.0.0.1');
  check('Con un código malo del mismo largo: se ignora', direccionDe(fake('127.0.0.1', { 'x-kads-control': 'a'.repeat(64), 'x-kads-ip': '203.0.113.5' })) === '127.0.0.1');
  check('Con un código de otro largo: se ignora', direccionDe(fake('127.0.0.1', { 'x-kads-control': CONTROL.slice(0, 63), 'x-kads-ip': '203.0.113.5' })) === '127.0.0.1');
  check('Desde fuera (no loopback), aunque traiga el código correcto: se ignora', direccionDe(fake('198.51.100.9', c({ 'x-kads-ip': '203.0.113.5' }))) === '198.51.100.9');
  check('Una dirección que no es una dirección: se ignora', ['999.1.1.1', 'a, b', '1.2.3.4, 5.6.7.8', '', 'localhost', '1.2.3.4/32'].every((x) => direccionDe(fake('127.0.0.1', c({ 'x-kads-ip': x }))) === '127.0.0.1'));
  check('Las demás cabeceras de dirección nunca se creen', direccionDe(fake('127.0.0.1', c({ 'x-real-ip': '7.7.7.7', 'x-forwarded-for': '8.8.8.8', 'cf-connecting-ip': '9.9.9.9', 'true-client-ip': '6.6.6.6' }))) === '127.0.0.1');
  check('Una IPv4 que llega como ::ffff:a.b.c.d se cuenta como la IPv4', direccionDe(fake('::ffff:198.51.100.9')) === '198.51.100.9');
  delete process.env.KADS_CONTROL_MOTOR;
  check('Sin código de control en el entorno, nunca se cree (vacío no es igual a vacío)', direccionDe(fake('127.0.0.1', { 'x-kads-control': '', 'x-kads-ip': '203.0.113.5' })) === '127.0.0.1' && direccionDe(fake('127.0.0.1', { 'x-kads-ip': '203.0.113.5' })) === '127.0.0.1');
  process.env.KADS_CONTROL_MOTOR = 'corto';
  check('Un código de control corto en el entorno no sirve', direccionDe(fake('127.0.0.1', { 'x-kads-control': 'corto', 'x-kads-ip': '203.0.113.5' })) === '127.0.0.1');
  delete process.env.KADS_CONTROL_MOTOR;
  // En un servidor (detrás de un proxy o de Docker) lo que llega por loopback o por la red privada es el proxy, no la persona:
  // sin dirección creíble no hay dirección que contar (null).
  process.env.KADS_URL_PUBLICA = 'https://kads.invalid';
  process.env.KADS_CONTROL_MOTOR = CONTROL;
  const c2 = { 'x-kads-control': CONTROL, 'x-kads-ip': '203.0.113.5' };
  check('Servidor: por loopback sin dirección creíble, no hay dirección', direccionDe(fake('127.0.0.1', {})) === null && direccionDe(fake('::1', {})) === null && direccionDe(fake('::ffff:127.0.0.1', {})) === null);
  check('Servidor: la red de Docker y las redes privadas tampoco son una persona', ['172.17.0.2', '172.18.0.5', '::ffff:172.18.0.5', '10.0.0.4', '192.168.1.9', '169.254.1.1', '100.64.0.7', 'fd00::1', 'fe80::1'].every((x) => direccionDe(fake(x, {})) === null));
  check('Servidor: con una cabecera falsa o un código malo sigue sin dirección', direccionDe(fake('127.0.0.1', { 'x-kads-ip': '203.0.113.5' })) === null && direccionDe(fake('172.18.0.5', { ...c2, 'x-kads-control': 'a'.repeat(64) })) === null && direccionDe(fake('127.0.0.1', { 'x-real-ip': '7.7.7.7', 'x-forwarded-for': '8.8.8.8' })) === null);
  check('Servidor: con el código correcto por loopback, la dirección creíble', direccionDe(fake('127.0.0.1', c2)) === '203.0.113.5');
  check('Servidor: una conexión directa desde una dirección pública es esa dirección', direccionDe(fake('198.51.100.9', {})) === '198.51.100.9' && direccionDe(fake('::ffff:198.51.100.9', {})) === '198.51.100.9');
  delete process.env.KADS_URL_PUBLICA;
  check('En tu computador (no servidor) el loopback sigue siendo una dirección', direccionDe(fake('127.0.0.1', {})) === '127.0.0.1');
  delete process.env.KADS_CONTROL_MOTOR;
}

// ============================================================ 2) los contadores
console.log('\n2) Los contadores');
const hayLimite = tiene(locales, 'limitarIntento') && tiene(locales, 'ingresoCorrecto') && tiene(locales, 'bloqueDeDireccion') && tiene(locales, 'usarReloj');
check('Existen los contadores en cuentas-locales.js', hayLimite);
if (hayLimite) {
  let t = 1_700_000_000_000;
  locales.usarReloj(() => t);
  const MIN = 60000;
  const A = '203.0.113.10';
  const B = '203.0.113.11';
  const intentar = (correo, dir) => locales.limitarIntento({ correo, direccion: dir });
  const gastar = (correo, dir, n) => {
    let r;
    for (let i = 0; i < n; i++) r = intentar(correo, dir);
    return r;
  };

  check('Una pareja tiene 10 intentos en 15 minutos', gastar('v@x.co', A, 10).ok === true);
  let r = intentar('v@x.co', A);
  check('El 11 se frena: 429, DEMASIADOS_INTENTOS, y los minutos que faltan', r.ok === false && r.status === 429 && r.codigo === 'DEMASIADOS_INTENTOS' && r.minutos === 15 && r.segundos === 900 && /15 minutos/.test(r.error), r);
  check('Otro correo desde la misma dirección entra', intentar('otra@x.co', A).ok === true);
  check('Ese correo desde otra dirección entra', intentar('v@x.co', B).ok === true);
  check('El correo se compara sin importar mayúsculas ni espacios', intentar('  V@X.co ', A).ok === false);
  t += 4 * MIN;
  r = intentar('v@x.co', A);
  check('Faltan menos minutos con el paso del tiempo (11 en vez de 15)', r.ok === false && r.minutos === 11, r);
  t += 11 * MIN - 1000;
  check('Un segundo antes de vencer, sigue frenado', intentar('v@x.co', A).ok === false);
  t += 1500;
  check('Al vencer la ventana (reloj simulado), vuelve a poder', intentar('v@x.co', A).ok === true);
  check('…y tiene otra vez sus 10', gastar('v@x.co', A, 9).ok === true && intentar('v@x.co', A).ok === false);

  // la dirección sola: 30
  const C = '203.0.113.20';
  let todos = true;
  for (let i = 0; i < 30; i++) todos = todos && intentar(`persona${i}@x.co`, C).ok;
  check('Una dirección tiene 30 intentos aunque cambie de correo', todos);
  r = intentar('nueva@x.co', C);
  check('El 31 de esa dirección se frena aunque el correo sea nuevo', r.ok === false && r.status === 429 && r.codigo === 'DEMASIADOS_INTENTOS', r);
  check('Otra dirección no se entera', intentar('nueva@x.co', B).ok === true);
  check('Un intento frenado no alarga el castigo: no cuenta', (t += 14 * MIN, intentar('nueva@x.co', C).ok === false) && (t += 1 * MIN + 1000, intentar('nueva@x.co', C).ok === true));

  // ingreso correcto: reinicia la pareja, no la dirección
  t += 20 * MIN;
  const D = '203.0.113.30';
  gastar('ana@x.co', D, 9);
  locales.ingresoCorrecto({ correo: 'ana@x.co', direccion: D });
  check('Un ingreso correcto reinicia la pareja (vuelve a tener 10)', gastar('ana@x.co', D, 10).ok === true && intentar('ana@x.co', D).ok === false);
  t += 20 * MIN;
  const E = '203.0.113.40';
  for (let i = 0; i < 29; i++) intentar(`uno${i}@x.co`, E);
  locales.ingresoCorrecto({ correo: 'uno0@x.co', direccion: E });
  check('…pero no reinicia la dirección (le queda 1 de 30)', intentar('otro@x.co', E).ok === true && intentar('otro2@x.co', E).ok === false);

  // IPv6 por bloque /64
  t += 20 * MIN;
  check('IPv6: dos direcciones del mismo /64 son el mismo bloque', locales.bloqueDeDireccion('2001:db8:1:2:aaaa:bbbb:cccc:dddd') === locales.bloqueDeDireccion('2001:DB8:1:2::1'));
  check('IPv6: otro /64 es otro bloque', locales.bloqueDeDireccion('2001:db8:1:2::1') !== locales.bloqueDeDireccion('2001:db8:1:3::1'));
  check('IPv4 queda igual y ::ffff:a.b.c.d es la misma IPv4', locales.bloqueDeDireccion('203.0.113.10') === '203.0.113.10' && locales.bloqueDeDireccion('::ffff:203.0.113.10') === '203.0.113.10');
  const v6 = (i) => `2001:db8:55:66:${(i + 1).toString(16)}::${(i + 7).toString(16)}`;
  let seis = true;
  for (let i = 0; i < 10; i++) seis = seis && intentar('v6@x.co', v6(i)).ok;
  check('IPv6: 10 intentos desde direcciones distintas del mismo /64 agotan la pareja', seis && intentar('v6@x.co', '2001:db8:55:66:ffff::1').ok === false);
  check('IPv6: otro /64 no se entera', intentar('v6@x.co', '2001:db8:55:67::1').ok === true);
  check('Con una dirección rara o vacía no se rompe y se cuenta junta', intentar('r@x.co', '').ok === true && intentar('r@x.co', undefined).ok === true && gastar('r@x.co', 'no-es-ip', 8).ok === true && intentar('r@x.co', '').ok === false);

  // memoria: tope y limpieza sola
  t += 20 * MIN;
  const antes = locales.estadoLimites?.();
  check('Hay forma de ver cuánto ocupan los contadores', Boolean(antes) && Number.isFinite(antes.parejas) && Number.isFinite(antes.direcciones));
  for (let i = 0; i < 60000; i++) intentar(`inundar${i}@x.co`, `10.${(i >> 8) & 255}.${i & 255}.${i % 250}`);
  const lleno = locales.estadoLimites?.();
  check('Inundar con correos y direcciones no hace crecer la memoria sin tope', Boolean(lleno) && lleno.parejas <= lleno.tope && lleno.direcciones <= lleno.tope && lleno.tope <= 20000, lleno);
  t += 16 * MIN;
  intentar('despues@x.co', B);
  const vacio = locales.estadoLimites?.();
  check('Pasada la ventana, los contadores se limpian solos', Boolean(vacio) && vacio.parejas <= 1 && vacio.direcciones <= 1, vacio);
  // sin dirección creíble (servidor detrás de un proxy): no se cuenta nada con una dirección común
  t += 20 * MIN;
  const estadoAntes = locales.estadoLimites();
  let sin = true;
  for (let i = 0; i < 200; i++) sin = sin && locales.limitarIntento({ correo: 'comun@x.co', direccion: null }).ok === true;
  locales.ingresoCorrecto({ correo: 'comun@x.co', direccion: null });
  check('Sin dirección creíble, ni la pareja ni la dirección se frenan (200 intentos seguidos)', sin && JSON.stringify(locales.estadoLimites()) === JSON.stringify(estadoAntes), [estadoAntes, locales.estadoLimites()]);
  check('Existe el contador de códigos enviados', tiene(locales, 'limitarEnvio'));
  // los códigos que se mandan: 3 por pareja en 15 minutos y un tope amplio por correo
  if (tiene(locales, 'limitarEnvio')) {
    const envio = (correo, dir) => locales.limitarEnvio({ correo, direccion: dir });
    let ok3 = true;
    for (let i = 0; i < 3; i++) ok3 = ok3 && envio('cod@x.co', A).ok;
    check('Códigos: 3 por pareja en 15 minutos', ok3 && envio('cod@x.co', A).ok === false);
    check('…y otra dirección sí recibe el suyo', envio('cod@x.co', B).ok === true);
    t += 16 * MIN;
    let hasta = 0;
    let r2 = { ok: true };
    for (let i = 0; i < 40 && r2.ok; i++) {
      r2 = envio('amplio@x.co', `203.0.114.${i + 1}`);
      if (r2.ok) hasta++;
    }
    check('Códigos: un tope amplio por correo desde cualquier dirección (20 por hora)', hasta === 20, hasta);
    check('…se frena con 429, DEMASIADOS_INTENTOS y los minutos', r2.ok === false && r2.status === 429 && r2.codigo === 'DEMASIADOS_INTENTOS' && r2.minutos >= 1 && r2.minutos <= 60, r2);
    check('…y otro correo no se entera', envio('otro-amplio@x.co', '203.0.114.1').ok === true);
    t += 61 * MIN;
    check('…y a la hora vuelve', envio('amplio@x.co', '203.0.114.1').ok === true);
    t += 61 * MIN;
    let propio = true;
    for (let i = 0; i < 4; i++) {
      for (let j = 0; j < 3; j++) propio = propio && envio('legit@x.co', A).ok;
      t += 15 * MIN + 1000;
    }
    check('Quien pide sus 3 códigos de cada 15 minutos, durante una hora, nunca topa con el tope por correo (12 < 20)', propio);
    t += 61 * MIN;
    let nulo = true;
    for (let i = 0; i < 20; i++) nulo = nulo && envio('sindir@x.co', null).ok;
    check('Sin dirección creíble los códigos se frenan solo por el tope por correo', nulo && envio('sindir@x.co', null).ok === false);
  }
  locales.usarReloj();
}

// ============================================================ 3) la app de verdad
console.log('\n3) La app (Supabase falso y cuentas locales)');
const ANON = `eyJhbGciOiJIUzI1NiJ9.${Buffer.from(JSON.stringify({ role: 'anon' })).toString('base64url')}.firma`;
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
const jwt = (id) => `${b64({ alg: 'none' })}.${b64({ sub: id, exp: Math.floor(Date.now() / 1000) + 3600 })}.firma`;
const personas = new Map([
  ['victima@x.co', { id: '11111111-1111-1111-1111-111111111111', clave: 'clave-buena' }],
  ['otra@x.co', { id: '22222222-2222-2222-2222-222222222222', clave: 'clave-otra' }],
  ['ana@x.co', { id: '33333333-3333-3333-3333-333333333333', clave: 'clave-ana' }],
  ['dueno@x.co', { id: '44444444-4444-4444-4444-444444444444', clave: 'clave-dueno' }],
]);
const supa = http.createServer(async (req, res) => {
  let cuerpo = '';
  for await (const p of req) cuerpo += p;
  const b = cuerpo ? JSON.parse(cuerpo) : {};
  const u = new URL(req.url, 'http://x');
  const json = (st, d) => {
    res.writeHead(st, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(d));
  };
  if (req.headers.apikey !== ANON) return json(401, { message: 'sin apikey' });
  if (u.pathname === '/auth/v1/token' && u.searchParams.get('grant_type') === 'password') {
    if (b.email === 'limite@x.co') {
      res.setHeader('Retry-After', '120');
      return json(429, { error_code: 'over_request_rate_limit', msg: 'Request rate limit reached' });
    }
    if (b.email === 'limite2@x.co') return json(429, { error_code: 'over_request_rate_limit' });
    const c = personas.get(b.email);
    return c && c.clave === b.password ? json(200, { access_token: jwt(c.id), refresh_token: `r-${c.id}`, token_type: 'bearer' }) : json(400, { error: 'invalid_grant' });
  }
  if (u.pathname === '/auth/v1/signup') return json(422, { msg: 'User already registered' });
  const id = (() => {
    try {
      return JSON.parse(Buffer.from(String(req.headers.authorization || '').replace(/^Bearer /, '').split('.')[1], 'base64url').toString()).sub;
    } catch {
      return null;
    }
  })();
  const correo = [...personas].find(([, c]) => c.id === id)?.[0];
  if (u.pathname === '/auth/v1/user') return id && correo ? json(200, { id, email: correo }) : json(401, { msg: 'bad jwt' });
  if (['/rest/v1/rpc/kads_mi_acceso', '/rest/v1/rpc/kads_mi_rol'].includes(u.pathname)) return json(200, [{ rol: correo === 'dueno@x.co' ? 'owner' : 'empleado', nombre: correo, secciones: [] }]);
  json(404, { message: 'no existe' });
});
await new Promise((ok) => supa.listen(0, '127.0.0.1', ok));

function arrancar(puerto, extra) {
  const env = { ...process.env, PUERTO: String(puerto), KADS_CONTROL_MOTOR: CONTROL, ANUNCIOS_CLAUDE_BIN: path.join(APP, 'server', 'claude', 'pruebas', 'claude-falso.js'), AIA_MOTOR: 'claude', ...extra };
  const log = fs.createWriteStream(path.join(TMP, `app-${puerto}.log`));
  const h = cp.spawn(process.execPath, ['server/index.js'], { cwd: APP, env, stdio: ['ignore', 'pipe', 'pipe'], detached: true });
  h.stdout.pipe(log);
  h.stderr.pipe(log);
  hijos.push(h);
  return h;
}
// «Llega por la puerta»: por loopback, con el código de control y la dirección de la persona (lo que hace el motor).
async function pedir(puerto, ruta, { json, ip, control = true, cabeceras = {} } = {}) {
  const r = await fetch(`http://127.0.0.1:${puerto}${ruta}`, {
    method: json !== undefined ? 'POST' : 'GET',
    redirect: 'manual',
    headers: { Accept: 'application/json', Origin: `http://127.0.0.1:${puerto}`, 'X-Forwarded-For': '203.0.113.200', ...(json !== undefined ? { 'Content-Type': 'application/json' } : {}), ...(ip ? { 'x-kads-ip': ip } : {}), ...(ip && control ? { 'x-kads-control': control === true ? CONTROL : control } : {}), ...cabeceras },
    body: json !== undefined ? JSON.stringify(json) : undefined,
    signal: AbortSignal.timeout(30000),
  });
  const texto = await r.text();
  let datos = null;
  try {
    datos = JSON.parse(texto);
  } catch {
    /* html */
  }
  return { st: r.status, datos, texto, espera: r.headers.get('retry-after'), cookies: (r.headers.getSetCookie?.() || []).length };
}
const entrar = (ip, correo, clave, o = {}) => pedir(P_CLAVE, '/api/acceso/entrar', { json: { correo, clave }, ip, ...o });
const esperaOk = (r, max = 900) => /^\d+$/.test(r.espera || '') && Number(r.espera) >= 1 && Number(r.espera) <= max;
const es429 = (r, max = 900) => r.st === 429 && r.datos?.codigo === 'DEMASIADOS_INTENTOS' && esperaOk(r, max) && Number.isFinite(r.datos?.minutos) && r.datos.minutos >= 1 && r.datos.minutos <= max / 60 && /Demasiados intentos\. Prueba de nuevo en \d+ minutos?\./.test(r.datos?.error || '');

async function esperarApp(puerto, ruta) {
  for (let i = 0; i < 120; i++) {
    try {
      if ([200, 302, 401].includes((await fetch(`http://127.0.0.1:${puerto}${ruta}`, { redirect: 'manual', signal: AbortSignal.timeout(2000) })).status)) return true;
    } catch {
      await dormir(500);
    }
  }
  return false;
}

try {
  arrancar(P_CLAVE, { KADS_SUPABASE_URL: `http://127.0.0.1:${supa.address().port}`, KADS_SUPABASE_ANON: ANON, KADS_PUERTA: 'puerta.prueba', KADS_URL_PUBLICA: `http://127.0.0.1:${P_CLAVE}` });
  arrancar(P_LOCAL, { KADS_CUENTAS: 'local', KADS_CORREO_ADMIN: 'dueno@kads.co', KADS_URL_PUBLICA: `http://127.0.0.1:${P_LOCAL}` });
  const arribaA = await esperarApp(P_CLAVE, '/entrar');
  const arribaB = await esperarApp(P_LOCAL, '/api/acceso/yo');
  check('Las dos apps de prueba arrancan', arribaA && arribaB);

  if (arribaA) {
    console.log('  -- entrar con clave');
    const A = '198.51.100.10';
    const B = '198.51.100.11';
    let r;
    for (let i = 0; i < 10; i++) r = await entrar(A, 'victima@x.co', 'mala');
    check('Los primeros 10 intentos malos dan 401 normal', r.st === 401 && /incorrectos/.test(r.datos?.error || ''), r);
    r = await entrar(A, 'victima@x.co', 'mala');
    check('El 11 da 429 con Retry-After, DEMASIADOS_INTENTOS y los minutos', es429(r), r);
    r = await entrar(A, 'victima@x.co', 'clave-buena');
    check('Con esa pareja agotada, ni la clave buena entra', es429(r) && !r.cookies, r);
    r = await entrar(B, 'otra@x.co', 'clave-otra');
    check('Otra persona (otro correo y otra dirección) entra', r.st === 200 && r.cookies >= 2, r);
    r = await entrar(A, 'otra@x.co', 'clave-otra');
    check('Otro correo desde la misma dirección entra', r.st === 200, r);
    r = await entrar(B, 'victima@x.co', 'clave-buena');
    check('Ese mismo correo desde otra dirección entra', r.st === 200 && r.cookies >= 2, r);

    // en un servidor, sin dirección creíble (sin el código de control) no hay nada que contar: ni se frena a todos juntos
    // por la dirección del proxy, ni sirve una cabecera inventada. (Entrar con clave queda sin freno propio, como antes.)
    const F = '192.0.2.50';
    for (let i = 0; i < 12; i++) r = await entrar(`192.0.2.${100 + i}`, 'ana@x.co', 'mala', { control: false });
    check('Servidor sin dirección creíble: no se aplica el contador común (el intento 12 sigue siendo un 401 normal)', r.st === 401 && !r.espera, r);
    for (let i = 0; i < 12; i++) r = await entrar(`192.0.2.${150 + i}`, 'dueno@x.co', 'mala', { control: 'b'.repeat(64) });
    check('…tampoco con un código malo', r.st === 401 && !r.espera, r);
    for (let i = 0; i < 35; i++) r = await entrar(undefined, `rotando${i}@x.co`, 'mala', { cabeceras: { 'x-real-ip': `192.0.2.${i + 1}`, 'x-forwarded-for': `192.0.2.${i + 20}`, 'cf-connecting-ip': `192.0.2.${i + 40}`, 'true-client-ip': `192.0.2.${i + 60}` } });
    check('…ni con otras cabeceras de dirección (35 correos distintos desde el proxy: ningún 429 común)', r.st === 401 && !r.espera, r);
    r = await entrar('192.0.2.77', 'otra@x.co', 'clave-otra', { control: false });
    check('…y quien entra por ese proxy no queda bloqueado por lo de los demás', r.st === 200, r);
    // un 429 de Supabase se responde como 429, no como «clave incorrecta»
    r = await entrar('192.0.2.88', 'limite@x.co', 'cualquiera');
    check('Un 429 de Supabase se responde 429 «Demasiados intentos», con su Retry-After', r.st === 429 && r.datos?.codigo === 'DEMASIADOS_INTENTOS' && r.espera === '120' && r.datos?.minutos === 2 && /Demasiados intentos\. Prueba de nuevo en 2 minutos\./.test(r.datos?.error || '') && !/incorrectos/.test(r.texto), r);
    r = await entrar('192.0.2.89', 'limite2@x.co', 'cualquiera');
    check('…y sin Retry-After de Supabase, espera 1 minuto', r.st === 429 && r.datos?.codigo === 'DEMASIADOS_INTENTOS' && r.espera === '60' && r.datos?.minutos === 1 && /en 1 minuto\./.test(r.datos?.error || ''), r);
    r = await entrar(F, 'ana@x.co', 'clave-ana');
    check('Quien trae la dirección bien (con el código) no paga por lo anterior', r.st === 200, r);

    // la dirección sola: 30
    const C = '198.51.100.20';
    for (let i = 0; i < 30; i++) r = await entrar(C, `desconocido${i}@x.co`, 'mala');
    check('Una dirección hace 30 intentos con 30 correos distintos', r.st === 401, r);
    r = await entrar(C, 'nuevo@x.co', 'mala');
    check('El 31 de esa dirección da 429 aunque el correo sea nuevo', es429(r), r);
    r = await entrar(C, 'victima@x.co', 'clave-buena');
    check('…y no deja entrar desde ahí a nadie más', es429(r), r);
    r = await entrar('198.51.100.21', 'victima@x.co', 'clave-buena');
    check('Otra dirección sigue entrando', r.st === 200, r);

    // éxito: reinicia la pareja, no la dirección
    const E = '198.51.100.30';
    for (let i = 0; i < 9; i++) await entrar(E, 'ana@x.co', 'mala');
    r = await entrar(E, 'ana@x.co', 'clave-ana');
    check('El décimo intento, bueno, entra', r.st === 200, r);
    let reinicio = true;
    for (let i = 0; i < 10; i++) reinicio = reinicio && (await entrar(E, 'ana@x.co', 'mala')).st === 401;
    check('Un ingreso correcto reinicia la pareja (10 más)', reinicio);
    for (let i = 0; i < 10; i++) r = await entrar(E, `otro${i}@x.co`, 'mala');
    r = await entrar(E, 'nuevo@x.co', 'mala');
    check('…y la dirección no se reinicia: llevaba 30 y el 31 se frena', r.st === 429 && es429(r), r);
    const G = '198.51.100.40';
    for (let i = 0; i < 25; i++) await entrar(G, `suelto${i}@x.co`, 'mala');
    r = await entrar(G, 'ana@x.co', 'clave-ana');
    check('Entrar bien no reinicia la dirección (el intento 26 cuenta)', r.st === 200, r);
    for (let i = 0; i < 4; i++) r = await entrar(G, `suelto${i + 25}@x.co`, 'mala');
    r = await entrar(G, 'ana@x.co', 'clave-ana');
    check('…y a los 30 de la dirección ya no entra nadie desde ahí', es429(r), r);

    // el registro también cuenta
    const H = '198.51.100.50';
    for (let i = 0; i < 10; i++) r = await pedir(P_CLAVE, '/api/acceso/registro', { json: { nombre: 'Yo', correo: 'victima@x.co', clave: 'abcdef' }, ip: H });
    check('El registro responde normal mientras hay intentos', r.st === 400, r);
    r = await pedir(P_CLAVE, '/api/acceso/registro', { json: { nombre: 'Yo', correo: 'victima@x.co', clave: 'abcdef' }, ip: H });
    check('El registro también se frena (429 con Retry-After)', es429(r), r);
    r = await pedir(P_CLAVE, '/api/acceso/registro', { json: { nombre: 'Otro', correo: 'victima@x.co', clave: 'abcdef' }, ip: '198.51.100.51' });
    check('…sin frenar a otra dirección', r.st === 400, r);
    r = await pedir(P_CLAVE, '/api/acceso/entrar', { json: { correo: 'victima@x.co' }, ip: H });
    check('Un pedido incompleto (sin clave) da 400 y no gasta intentos', r.st === 400, r);
  }

  if (arribaB) {
    console.log('  -- cuentas locales (código por correo)');
    const A = '198.51.100.60';
    const B = '198.51.100.61';
    let r;
    const codigo = (ip, correo) => pedir(P_LOCAL, '/api/acceso/codigo', { json: { nombre: 'Persona', correo }, ip });
    const verificar = (ip, correo, cod) => pedir(P_LOCAL, '/api/acceso/verificar', { json: { correo, codigo: cod }, ip });
    for (let i = 0; i < 3; i++) r = await codigo(A, 'victima@correo.co');
    check('Pedir los primeros 3 códigos funciona', r.st === 200, r);
    r = await codigo(A, 'victima@correo.co');
    check('El cuarto se frena con 429', r.st === 429, r);
    r = await codigo(B, 'victima@correo.co');
    check('Pero ese correo desde otra dirección sí recibe su código (nadie lo bloquea desde afuera)', r.st === 200, r);
    r = await codigo(A, 'otra@correo.co');
    check('Otra persona desde la misma dirección también', r.st === 200, r);
    for (let i = 0; i < 6; i++) r = await verificar(A, 'victima@correo.co', '000000');
    r = await verificar(A, 'victima@correo.co', '000000');
    check('Los intentos de verificar también cuentan: se llega al 429 con Retry-After', es429(r), r);
    for (let i = 0; i < 30; i++) r = await codigo('198.51.100.62', `p${i}@correo.co`);
    r = await codigo('198.51.100.62', 'nuevo@correo.co');
    check('Una dirección que pide códigos para 31 correos se frena (30 por dirección)', es429(r), r);
    r = await codigo(B, 'nuevo@correo.co');
    check('Otra dirección no se entera', r.st === 200, r);
    for (let i = 0; i < 12; i++) r = await pedir(P_LOCAL, '/api/acceso/verificar', { json: { correo: 'x@correo.co', codigo: '000000' }, ip: `192.0.2.${i + 1}`, control: false });
    check('Servidor sin dirección creíble: los intentos de verificar no se cuentan con la dirección del proxy', r.st === 401, r);
    // códigos: tope amplio por correo desde cualquier dirección (20 por hora)
    let hechos = 0;
    for (let i = 0; i < 20; i++) hechos += (await codigo(`203.0.113.${i + 1}`, 'blanco@correo.co')).st === 200 ? 1 : 0;
    check('Veinte direcciones distintas piden código para un correo: todas lo reciben', hechos === 20, hechos);
    r = await codigo('203.0.113.99', 'blanco@correo.co');
    check('La vigésima primera se frena (429 con Retry-After y minutos, hasta una hora)', es429(r, 3600), r);
    r = await codigo('203.0.113.99', 'otro-blanco@correo.co');
    check('Otro correo desde esa dirección no se entera', r.st === 200, r);
    let buenos = 0;
    for (let i = 0; i < 25; i++) {
      r = await pedir(P_LOCAL, '/api/acceso/codigo', { json: { nombre: 'Sin dirección', correo: 'proxy@correo.co' }, ip: '192.0.2.5', control: false });
      if (r.st === 200) buenos++;
    }
    check('Sin dirección creíble, los códigos se frenan solo por el tope por correo (20 y luego 429)', buenos === 20 && es429(r, 3600), { buenos, r });
  }
} finally {
  supa.close();
}

// ============================================================ 4) la puerta y el motor
console.log('\n4) La puerta y el motor');
const { crearPuerta } = await import(pathToFileURL(path.join(RAIZ, 'deploy/nube/puerta.mjs')).href);
const { ejecutarPedido } = await import(pathToFileURL(path.join(RAIZ, 'deploy/nube/motor.mjs')).href);
const { sellar, abrir, pedirLocal } = await import(pathToFileURL(path.join(RAIZ, 'deploy/nube/comun.mjs')).href);
const key = crypto.randomBytes(32);
const ORIGEN = 'https://kads-prueba.vercel.app';
const HOST = 'kads-prueba.vercel.app';
process.env.KADS_SUPABASE_URL = 'https://supabase.invalid';
process.env.KADS_SUPABASE_ANON = 'anon-falsa';
const levantar = async (fn) => {
  const s = http.createServer(fn);
  await new Promise((r) => s.listen(0, '127.0.0.1', r));
  return { url: `http://127.0.0.1:${s.address().port}`, cerrar: () => new Promise((r) => s.close(r)) };
};
function baseFalsa() {
  const jobs = new Map();
  return {
    jobs,
    async rpc(fn, d) {
      if (fn === 'kads_motor_encolar') {
        jobs.set(d.p_id, { id: d.p_id, sobre: d.p_sobre, estado: 'pendiente' });
        return d.p_id;
      }
      if (fn === 'kads_motor_contestar') {
        const p = jobs.get(d.p_id);
        p.respuesta = d.p_sobre;
        p.estado = 'listo';
        return true;
      }
      throw new Error(fn);
    },
    async tabla(t, q) {
      if (t === 'kads_motor_lider') return [{ vence: new Date(Date.now() + 90000).toISOString() }];
      if (t === 'kads_motor_pedidos') return [jobs.get(q.match(/id=eq\.([^&]+)/)[1])];
      return [];
    },
  };
}
{
  const sb = baseFalsa();
  let llegada = null;
  const motor = await levantar((req, res) => {
    llegada = { url: req.url, headers: req.headers };
    res.setHeader('Content-Type', 'application/json');
    res.end('{"ok":true}');
  });
  const control = crypto.randomBytes(32).toString('hex');
  const hechos = new Set();
  const timer = setInterval(() => {
    for (const p of sb.jobs.values()) {
      if (p.estado !== 'pendiente' || hechos.has(p.id)) continue;
      hechos.add(p.id);
      p.estado = 'trabajando';
      ejecutarPedido({ pedido: p, sb, key, dueno: crypto.randomUUID(), cerca: 1, control, estado: { guardar: async () => {} }, urlLocal: motor.url, origen: ORIGEN }).catch(() => {});
    }
  }, 2);
  const fetcher = (rol) => async (url) => {
    if (url.endsWith('/auth/v1/user')) return Response.json({ id: 'persona-1' });
    if (url.endsWith('/rpc/kads_mi_acceso')) return typeof rol.acceso === 'function' ? rol.acceso() : Response.json([{ rol: rol.acceso, secciones: [] }]);
    if (url.endsWith('/rpc/kads_mi_rol')) {
      rol.llamadasRol = (rol.llamadasRol || 0) + 1;
      return Response.json([{ rol: rol.rol }]);
    }
    throw new Error(url);
  };
  const cfg = { acceso: () => Response.json({ code: 'PGRST202', message: 'Could not find the function' }, { status: 404 }), rol: 'owner' };
  const puerta = await levantar(crearPuerta({ sb, key, origen: ORIGEN, fetcher: fetcher(cfg), dormir: async () => new Promise((r) => setTimeout(r, 1)), estaticos: path.join(TMP, 'sin-estaticos') }));
  const pedirPuerta = (ruta, { metodo = 'GET', headers = {} } = {}) => pedirLocal(puerta.url + ruta, { method: metodo, headers: { host: HOST, cookie: 'kads_sesion=prueba', origin: ORIGEN, ...headers } });
  const ultimo = () => [...sb.jobs.values()].at(-1);
  try {
    // la dirección real va dentro del pedido cifrado
    let r = await pedirPuerta('/api/acceso/entrar', { metodo: 'POST', headers: { 'x-real-ip': '198.51.100.77' } });
    let sobre = abrir(ultimo().sobre, key);
    check('La puerta pone la dirección real (x-real-ip de Vercel) dentro del pedido cifrado', r.status === 200 && sobre.ip === '198.51.100.77', { st: r.status, ip: sobre.ip });
    check('El motor la entrega a la app con su código de control', llegada?.headers['x-kads-ip'] === '198.51.100.77' && llegada?.headers['x-kads-control'] === control, llegada?.headers);
    r = await pedirPuerta('/api/acceso/entrar', { metodo: 'POST', headers: { 'x-real-ip': '198.51.100.78', 'x-kads-ip': '1.2.3.4', 'x-kads-control': 'a'.repeat(64) } });
    sobre = abrir(ultimo().sobre, key);
    check('Un x-kads-ip y un x-kads-control que llegan de internet no pasan: ni en el pedido ni hacia la app', sobre.ip === '198.51.100.78' && !(sobre.headers || []).some(([k]) => k.startsWith('x-kads-')) && llegada?.headers['x-kads-ip'] === '198.51.100.78' && llegada?.headers['x-kads-control'] === control, { sobre: sobre.headers, llegada: llegada?.headers });
    r = await pedirPuerta('/api/acceso/entrar', { metodo: 'POST', headers: { 'x-real-ip': '2001:db8::7' } });
    sobre = abrir(ultimo().sobre, key);
    check('Una dirección IPv6 pasa tal cual', sobre.ip === '2001:db8::7' && llegada?.headers['x-kads-ip'] === '2001:db8::7', sobre.ip);
    r = await pedirPuerta('/api/acceso/entrar', { metodo: 'POST', headers: { 'x-real-ip': '1.2.3.4, 5.6.7.8' } });
    sobre = abrir(ultimo().sobre, key);
    check('Una cabecera que no es una sola dirección no se pasa', sobre.ip === undefined && llegada?.headers['x-kads-ip'] === undefined && llegada?.headers['x-kads-control'] === undefined, { ip: sobre.ip, llegada: llegada?.headers });

    // el motor, con un pedido a mano: lo que traiga «x-kads-» dentro se borra
    {
      const id = crypto.randomUUID();
      const p = { id, sobre: sellar({ ruta: '/api/acceso/entrar', metodo: 'POST', headers: [['x-kads-ip', '9.9.9.9'], ['X-Kads-Control', 'c'.repeat(64)], ['accept', '*/*']], ip: '198.51.100.79' }, key) };
      sb.jobs.set(id, { ...p, estado: 'trabajando' });
      await ejecutarPedido({ pedido: p, sb, key, dueno: crypto.randomUUID(), cerca: 1, control, estado: { guardar: async () => {} }, urlLocal: motor.url, origen: ORIGEN });
      check('El motor borra cualquier x-kads- que traiga el pedido y pone solo el suyo', llegada?.headers['x-kads-ip'] === '198.51.100.79' && llegada?.headers['x-kads-control'] === control, llegada?.headers);
      const id2 = crypto.randomUUID();
      const p2 = { id: id2, sobre: sellar({ ruta: '/api/acceso/entrar', metodo: 'POST', headers: [['x-kads-ip', '9.9.9.9'], ['x-kads-control', 'c'.repeat(64)]] }, key) };
      sb.jobs.set(id2, { ...p2, estado: 'trabajando' });
      await ejecutarPedido({ pedido: p2, sb, key, dueno: crypto.randomUUID(), cerca: 1, control, estado: { guardar: async () => {} }, urlLocal: motor.url, origen: ORIGEN });
      check('Sin dirección en el pedido, el motor no manda ni dirección ni código', llegada?.headers['x-kads-ip'] === undefined && llegada?.headers['x-kads-control'] === undefined, llegada?.headers);
    }

    // la dirección y el código solo van a las rutas que cuentan intentos
    {
      const ir = async (ruta, metodo = 'POST') => {
        const id = crypto.randomUUID();
        const p = { id, sobre: sellar({ ruta, metodo, headers: [['accept', '*/*']], ip: '198.51.100.80' }, key) };
        sb.jobs.set(id, { ...p, estado: 'trabajando' });
        await ejecutarPedido({ pedido: p, sb, key, dueno: crypto.randomUUID(), cerca: 1, control, estado: { guardar: async () => {} }, urlLocal: motor.url, origen: ORIGEN });
        return llegada?.headers;
      };
      let h = await ir('/api/acceso/registro');
      check('Va en /api/acceso/registro', h['x-kads-ip'] === '198.51.100.80' && h['x-kads-control'] === control, h);
      h = await ir('/api/acceso/entrar?volver=%2F');
      check('Va en /api/acceso/entrar aunque lleve consulta', h['x-kads-ip'] === '198.51.100.80' && h['x-kads-control'] === control, h);
      h = await ir('/api/acceso/entrar#x');
      check('El motor decide con la ruta que de verdad va a pedir (sin «#»)', h['x-kads-ip'] === '198.51.100.80' && h['x-kads-control'] === control, h);
      h = await ir('/api/acceso/codigo');
      const h2 = await ir('/api/acceso/verificar');
      check('Va en /api/acceso/codigo y /api/acceso/verificar', h['x-kads-ip'] && h2['x-kads-ip'] && h2['x-kads-control'] === control, [h, h2]);
      let sin = true;
      for (const [ruta, metodo] of [['/api/estado', 'GET'], ['/api/acceso/yo', 'GET'], ['/api/acceso/usuarios', 'GET'], ['/api/acceso/salir', 'POST'], ['/api/acceso/entrar/otra', 'POST'], ['/api/ajustes', 'PUT'], ['/entrar', 'GET'], ['/api/acceso/google/callback', 'GET']]) {
        const x = await ir(ruta, metodo);
        sin = sin && x['x-kads-ip'] === undefined && x['x-kads-control'] === undefined;
      }
      check('En cualquier otra ruta no va ni la dirección ni el código', sin);
    }
    // la puerta no reenvía lo interno del motor, venga como venga escrito
    {
      const antes = sb.jobs.size;
      const codigos = [];
      for (const ruta of ['/__kads_motor', '/__KADS_MOTOR', '//__kads_motor', '/./__kads_motor', '/__kads_otra?x=1', '/__Kads_']) codigos.push((await pedirPuerta(ruta, { headers: { 'x-kads-control': control } })).status);
      const conAlmohadilla = [];
      for (const ruta of ['/api/acceso/entrar#x', '/api/acceso/entrar?a=1#x', '/#x']) conAlmohadilla.push(await new Promise((listo, fallo) => {
        // pedido crudo: fetch recorta el «#» antes de mandarlo
        const u = new URL(puerta.url);
        const q = http.request({ host: u.hostname, port: u.port, path: ruta, method: 'POST', headers: { host: HOST, cookie: 'kads_refresco=x', origin: ORIGEN, 'content-length': 0 } }, (x) => { x.resume(); listo(x.statusCode); });
        q.setTimeout(4000, () => { q.destroy(); listo('sin respuesta'); });
        q.on('error', fallo).end();
      }));
      check('La puerta rechaza con 400 una ruta con «#» y no la encola', conAlmohadilla.every((c) => c === 400) && sb.jobs.size === antes, { conAlmohadilla, nuevos: sb.jobs.size - antes });
      check('La puerta responde 404 a cualquier ruta /__kads_ y no la encola', codigos.every((c) => c === 404) && sb.jobs.size === antes, { codigos, nuevos: sb.jobs.size - antes });
    }

    // sin la función de permisos en la base (el contador empieza aquí: los pedidos de arriba ya miraron si la cuenta está aprobada)
    cfg.llamadasRol = 0;
    r = await pedirPuerta('/api/actualizar/publica', { metodo: 'POST' });
    let d = await r.json().catch(() => ({}));
    check('Sin la función de permisos, el dueño (por su rol) llega a «Actualizar» y se le dice que la nube se actualiza sola (409, sin encolar)', r.status === 409 && d.codigo === 'SE_ACTUALIZA_SOLA' && cfg.llamadasRol === 1, { st: r.status, d, llamadasRol: cfg.llamadasRol });
    cfg.rol = 'empleado';
    r = await pedirPuerta('/api/actualizar/publica', { metodo: 'POST' });
    d = await r.json().catch(() => ({}));
    check('Un empleado no actualiza, y se le dice qué SQL falta', r.status === 403 && d.codigo === 'PERMISOS_SIN_PREPARAR' && /deploy\/supabase-permisos-google\.sql/.test(d.error || ''), { st: r.status, d });
    cfg.rol = 'pendiente';
    r = await pedirPuerta('/api/actualizar/publica', { metodo: 'POST' });
    check('Un pendiente tampoco', r.status === 403);
    cfg.rol = 'owner';
    cfg.acceso = () => Response.json({ message: 'boom' }, { status: 500 });
    cfg.llamadasRol = 0;
    r = await pedirPuerta('/api/actualizar/publica', { metodo: 'POST' });
    check('Un fallo pasajero de la base (500) no se toma por «falta el SQL»: nadie actualiza', r.status === 403 && cfg.llamadasRol === 0, { st: r.status, llamadasRol: cfg.llamadasRol });
    cfg.acceso = () => Response.json({ code: '42883', message: 'function does not exist' }, { status: 400 });
    r = await pedirPuerta('/api/actualizar/publica', { metodo: 'POST' });
    check('Con el código 42883 (función inexistente) el dueño también se reconoce', r.status === 409 && cfg.llamadasRol === 1, { st: r.status, llamadasRol: cfg.llamadasRol });
    cfg.acceso = 'owner';
    cfg.llamadasRol = 0;
    r = await pedirPuerta('/api/actualizar/publica', { metodo: 'POST' });
    check('Con la función presente todo sigue igual y no se pregunta por el rol viejo', r.status === 409 && cfg.llamadasRol === 0, { st: r.status, llamadasRol: cfg.llamadasRol });
    cfg.acceso = 'empleado';
    r = await pedirPuerta('/api/actualizar/publica', { metodo: 'POST' });
    d = await r.json().catch(() => ({}));
    check('Con la función presente, un empleado sigue sin actualizar (mensaje de siempre)', r.status === 403 && d.codigo === undefined && /administrador/.test(d.error || ''), { st: r.status, d });
  } finally {
    clearInterval(timer);
    await puerta.cerrar();
    await motor.cerrar();
  }
}

console.log(`\n${fallas ? `FALLAN ${fallas}` : 'Todo bien'}: ${pasan} pasan, ${fallas} fallan.`);
limpiar();
process.exit(fallas ? 1 : 0);
