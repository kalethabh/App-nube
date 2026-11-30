// Prueba de las CUENTAS LOCALES (2026-11-30b: lib/cuentas-locales.js, lib/correo.js, lib/acceso.js), sin internet y
// sin Supabase: la app en MODO PRUEBA con su propio .env (KADS_ENV_PRUEBA); los correos no salen, quedan en
// temp/_modo-prueba-<puerto>/correos/.
//   node app/herramientas/probar-cuentas-locales.mjs        (PUERTO=<n>, por defecto 4498)
// «Otra persona» = un pedido que llega por un proxy (X-Forwarded-For): nunca cuenta como tu computador.
// Revisa: conectar el Gmail (la clave nunca vuelve) y prender el modo con tu correo; tú entras sin código en tu
// computador; otra persona pide su código (le llega el correo), el malo da 401 y a los 5 intentos se bloquea, el bueno
// la deja «pendiente» (y te llega el correo de solicitud, una sola vez); su espera se revisa sola; la apruebas con 2
// secciones (le llega el correo) y entra sola; ve solo sus secciones; los cambios se ven en el próximo pedido; rechazar,
// quitar (sus sesiones se cierran), el CSV y salir; apagar.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import cp from 'node:child_process';
import { fileURLToPath } from 'node:url';

const APP = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const RAIZ = path.resolve(APP, '..');
const PUERTO = Number(process.env.PUERTO) || 4498;
const BASE = `http://127.0.0.1:${PUERTO}`;
const DIR_PRUEBA = path.join(RAIZ, 'temp', `_modo-prueba-${PUERTO}`);
const dormir = (ms) => new Promise((ok) => setTimeout(ok, ms));
let fallas = 0;
let pasan = 0;
const check = (que, ok, detalle) => {
  if (ok) pasan++;
  else fallas++;
  console.log(`${ok ? '  ok ' : '  MAL'}  ${que}${ok || detalle === undefined ? '' : `\n        ${JSON.stringify(detalle).slice(0, 700)}`}`);
  return Boolean(ok);
};

const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'probar-cuentas-locales-'));
const ENV_PRUEBA = path.join(TMP, '.env');
const ENV_INICIAL = '# .env de prueba\nKIE_API_KEY=simulada\nELEVENLABS_API_KEY=simulada\nOTRA_COSA=se-queda\n';
fs.writeFileSync(ENV_PRUEBA, ENV_INICIAL);
fs.rmSync(DIR_PRUEBA, { recursive: true, force: true });
const env = { ...process.env };
for (const k of Object.keys(env)) if (/^(ANTHROPIC_|CLAUDE_CODE_OAUTH|KIE_|ELEVENLABS_|OPENAI_|CODEX_|KADS_|GMAIL_|ANUNCIOS_DOMINIO)/i.test(k)) delete env[k];
Object.assign(env, { PUERTO: String(PUERTO), KADS_ENV_PRUEBA: ENV_PRUEBA, ANUNCIOS_MODO_PRUEBA: '1', ANUNCIOS_PRUEBA_LIMPIO: '1', ANUNCIOS_SIN_GUARDADO: '1', ANUNCIOS_CLAUDE_BIN: path.join(APP, 'server', 'claude', 'pruebas', 'claude-falso.js'), AIA_MOTOR: 'claude', OFICINA_SIN_SEGUIMIENTO: '1', NO_PROXY: '127.0.0.1,localhost', no_proxy: '127.0.0.1,localhost' });
const log = fs.createWriteStream(path.join(TMP, 'app.log'));
const app = cp.spawn(process.execPath, ['server/index.js'], { cwd: APP, env, stdio: ['ignore', 'pipe', 'pipe'], detached: true });
app.stdout.pipe(log);
app.stderr.pipe(log);
const t0 = Date.now();

const galletas = (r) => (r.headers.getSetCookie?.() || []).map((c) => c.split(';')[0]).filter((c) => !/=$/.test(c)).join('; ');
async function pedir(ruta, { metodo, json, galleta, accept = 'application/json', cabeceras = {} } = {}) {
  const r = await fetch(BASE + ruta, {
    method: metodo || (json !== undefined ? 'POST' : 'GET'),
    redirect: 'manual',
    headers: { Accept: accept, Origin: BASE, ...(json !== undefined ? { 'Content-Type': 'application/json' } : {}), ...(galleta ? { Cookie: galleta } : {}), ...cabeceras },
    body: json !== undefined ? JSON.stringify(json) : undefined,
    signal: AbortSignal.timeout(30000),
  });
  const texto = await r.text();
  let datos = null;
  try {
    datos = JSON.parse(texto);
  } catch {
    /* html o csv */
  }
  return { st: r.status, datos, texto, donde: r.headers.get('location'), galleta: galletas(r), tipo: r.headers.get('content-type') || '' };
}
// otra persona: llega por un proxy (como en un servidor o un túnel)
const FUERA = { 'X-Forwarded-For': '203.0.113.7' };
const deFuera = (ruta, o = {}) => pedir(ruta, { ...o, cabeceras: { ...FUERA, ...(o.cabeceras || {}) } });
const envAhora = () => fs.readFileSync(ENV_PRUEBA, 'utf8');
const correos = () => {
  try {
    return fs.readdirSync(path.join(DIR_PRUEBA, 'correos')).sort().map((f) => JSON.parse(fs.readFileSync(path.join(DIR_PRUEBA, 'correos', f), 'utf8')));
  } catch {
    return [];
  }
};
const codigoDe = (para) => (correos().filter((c) => c.para === para).at(-1)?.titulo.match(/(\d{6})/) || [])[1];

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
  let r = await pedir('/api/acceso/yo');
  check('Apagado: la app abre sin pedir cuenta', r.datos?.activo === false, r.datos);

  // ---- tu Gmail
  r = await pedir('/api/cuentas/gmail', { metodo: 'PUT', json: { correo: 'yo@gmail.com', clave: 'mi-clave-normal' } });
  check('Una clave que no es de aplicación se rechaza', r.st === 400 && /16 letras/.test(r.datos?.error || ''), r);
  r = await pedir('/api/cuentas/gmail', { metodo: 'PUT', json: { correo: 'Yo@Gmail.com', clave: 'abcd efgh ijkl mnop' } });
  check('Se conecta tu Gmail (correo + contraseña de aplicación)', r.st === 200 && envAhora().includes('GMAIL_CORREO=yo@gmail.com') && envAhora().includes('GMAIL_CLAVE_APP=abcdefghijklmnop'), r);
  r = await pedir('/api/cuentas/estado');
  check('El estado dice tu Gmail y nunca la contraseña', r.datos?.gmail?.correo === 'yo@gmail.com' && !r.texto.includes('abcdefghijklmnop'), r.datos?.gmail);
  r = await pedir('/api/cuentas/gmail/probar', { json: {} });
  check('«Enviarme un correo de prueba» manda uno', r.st === 200 && correos().some((c) => c.para === 'yo@gmail.com' && /conectado/.test(c.asunto)), r);

  // ---- prender
  r = await pedir('/api/cuentas/local', { metodo: 'PUT', json: { correoAdmin: 'no-es-correo' } });
  check('Sin un correo válido no se prende', r.st === 400 && !envAhora().includes('KADS_CUENTAS'), r);
  r = await pedir('/api/cuentas/local', { metodo: 'PUT', json: { correoAdmin: 'Dueno@Kads.co' } });
  check('Se prenden las cuentas locales con tu correo', r.st === 200 && envAhora().includes('KADS_CUENTAS=local') && envAhora().includes('KADS_CORREO_ADMIN=dueno@kads.co'), r);
  r = await pedir('/api/acceso/yo');
  check('Tú, en tu computador, entras como administrador sin código', r.datos?.activo === true && r.datos?.modo === 'local' && r.datos?.rol === 'owner', r.datos);
  r = await pedir('/api/estilos');
  check('…y usas la app como siempre', r.st === 200, r.st);

  // ---- otra persona
  r = await deFuera('/', { accept: 'text/html' });
  check('Otra persona sin sesión va a /entrar', r.st === 302 && /^\/entrar/.test(r.donde || ''), { st: r.st, donde: r.donde });
  r = await deFuera('/entrar', { accept: 'text/html' });
  check('/entrar pide nombre y correo (sin clave ni Google)', r.st === 200 && /Enviarme el código/.test(r.texto) && !/Continuar con Google/.test(r.texto) && !/type="password"/.test(r.texto), r.st);
  r = await deFuera('/api/estilos');
  check('Sin sesión, la API le da 401', r.st === 401, r.st);
  r = await deFuera('/api/acceso/codigo', { json: { correo: 'ana@correo.co' } });
  check('La primera vez pide el nombre', r.st === 400 && /nombre/.test(r.datos?.error || ''), r);
  r = await deFuera('/api/acceso/codigo', { json: { nombre: 'Ana Pérez', correo: 'Ana@Correo.co' } });
  const cod1 = codigoDe('ana@correo.co');
  check('Le llega el código a su correo', r.st === 200 && /^\d{6}$/.test(cod1 || ''), { r: r.datos, cod1 });
  const malo = cod1 === '000000' ? '111111' : '000000';
  r = await deFuera('/api/acceso/verificar', { json: { correo: 'ana@correo.co', codigo: malo } });
  check('Un código malo da 401', r.st === 401 && !r.galleta, r);
  for (let i = 0; i < 4; i++) r = await deFuera('/api/acceso/verificar', { json: { correo: 'ana@correo.co', codigo: malo } });
  r = await deFuera('/api/acceso/verificar', { json: { correo: 'ana@correo.co', codigo: cod1 } });
  check('A los 5 intentos el código se bloquea (ni el bueno sirve)', r.st === 401 && /código nuevo|venció/.test(r.datos?.error || ''), r);
  await deFuera('/api/acceso/codigo', { json: { nombre: 'Ana Pérez', correo: 'ana@correo.co' } });
  const cod2 = codigoDe('ana@correo.co');
  r = await deFuera('/api/acceso/verificar', { json: { correo: 'ana@correo.co', codigo: `${cod2.slice(0, 3)} ${cod2.slice(3)}` } });
  const ana = r.galleta;
  check('Con el código bueno entra (con espacio en medio también)', r.st === 200 && /kads_local=/.test(ana) && r.datos?.rol === 'pendiente', r);
  r = await deFuera('/api/acceso/verificar', { json: { correo: 'ana@correo.co', codigo: cod2 } });
  check('El código se usa una sola vez', r.st === 401, r.st);
  r = await deFuera('/api/acceso/codigo', { json: { nombre: 'Ana', correo: 'ana@correo.co' } });
  r = await deFuera('/api/acceso/codigo', { json: { nombre: 'Ana', correo: 'ana@correo.co' } });
  check('A los 3 códigos en 15 minutos, espera', r.st === 429, r.st);

  r = await deFuera('/api/acceso/yo', { galleta: ana });
  check('Queda «pendiente»: esa es su solicitud', r.datos?.rol === 'pendiente' && r.datos?.correo === 'ana@correo.co', r.datos);
  r = await deFuera('/', { galleta: ana, accept: 'text/html' });
  check('Ve «Solicitud enviada», que se revisa sola', r.st === 403 && /Solicitud enviada/.test(r.texto) && /setInterval/.test(r.texto) && /api\/acceso\/yo/.test(r.texto), r.st);
  r = await deFuera('/api/estilos', { galleta: ana });
  check('Pendiente no ve nada (403)', r.st === 403, r.st);
  await dormir(500);
  const aviso = correos().filter((c) => c.para === 'dueno@kads.co' && /pidió acceso/.test(c.asunto));
  check('Te llega el correo de la solicitud, con el botón a Usuarios', aviso.length === 1 && /Ana Pérez/.test(aviso[0].asunto) && /#\/usuarios$/.test(aviso[0].boton?.url || ''), aviso);
  // vuelve a entrar con otro código: el aviso no se repite
  await dormir(100);
  fs.rmSync(path.join(DIR_PRUEBA, 'correos'), { recursive: true, force: true });

  // ---- tú lo apruebas
  r = await pedir('/api/acceso/usuarios');
  const fila = r.datos?.usuarios?.find((u) => u.correo === 'ana@correo.co');
  check('En Usuarios aparece Ana, pendiente y primera', r.st === 200 && fila?.rol === 'pendiente' && r.datos.usuarios[0].correo === 'ana@correo.co' && r.datos.usuarios.some((u) => u.rol === 'owner'), r.datos);
  r = await deFuera('/api/acceso/usuarios', { galleta: ana });
  check('Ana no puede ver la lista (solo el dueño)', r.st === 403, r.st);
  r = await pedir(`/api/acceso/usuarios/${fila?.id}`, { metodo: 'PUT', json: { rol: 'empleado', secciones: ['imagenes', 'investigacion', 'no-existe'] } });
  check('Una sección que no existe se rechaza', r.st === 400, r.st);
  r = await pedir(`/api/acceso/usuarios/${fila?.id}`, { metodo: 'PUT', json: { rol: 'empleado', secciones: ['imagenes', 'investigacion'] } });
  check('La apruebas como empleada con 2 secciones', r.st === 200 && r.datos?.correo?.ok === true, r);
  const aprobada = correos().filter((c) => c.para === 'ana@correo.co' && /Ya tienes acceso/.test(c.asunto));
  check('A ella le llega el correo «Ya tienes acceso», con sus secciones y el enlace', aprobada.length === 1 && /Anuncios de imagen/.test(aprobada[0].parrafos.join(' ')) && /Investigación de mercado/.test(aprobada[0].parrafos.join(' ')) && /^http:\/\/127\.0\.0\.1:\d+\/$/.test(aprobada[0].boton?.url || ''), aprobada);
  r = await deFuera('/api/acceso/yo', { galleta: ana });
  check('Su espera ve el cambio en el siguiente pedido (entra sola)', r.datos?.rol === 'empleado' && r.datos?.secciones?.join() === 'imagenes,investigacion', r.datos);
  r = await deFuera('/api/investigacion', { galleta: ana });
  const r2 = await deFuera('/api/landings', { galleta: ana });
  check('Ve sus secciones (200) y no las otras (403)', r.st === 200 && r2.st === 403, [r.st, r2.st]);
  r = await deFuera('/api/ajustes', { metodo: 'PUT', json: {}, galleta: ana });
  check('No cambia ajustes (solo el dueño)', r.st === 403, r.st);
  const antes = await deFuera('/api/imagen-ads/lotes', { galleta: ana });
  await pedir(`/api/acceso/usuarios/${fila?.id}`, { metodo: 'PUT', json: { rol: 'empleado', secciones: ['landings'] } });
  r = await deFuera('/api/landings', { galleta: ana });
  const r3 = await deFuera('/api/imagen-ads/lotes', { galleta: ana });
  check('Le cambias secciones y se ve en el próximo pedido', antes.st !== 403 && r.st !== 403 && r3.st === 403, [antes.st, r.st, r3.st]);
  check('Cambiar secciones no le manda otro correo de aprobada', correos().filter((c) => /Ya tienes acceso/.test(c.asunto)).length === 1);

  // ---- CSV, rechazar, quitar, salir
  r = await pedir('/api/acceso/usuarios.csv', { accept: 'text/csv' });
  check('La lista se descarga en CSV (para Google Sheets)', r.st === 200 && /text\/csv/.test(r.tipo) && /"Ana Pérez","ana@correo.co","empleado","Landings"/.test(r.texto), r.texto.slice(0, 300));
  r = await deFuera('/api/acceso/usuarios.csv', { galleta: ana });
  check('Ana no descarga el CSV', r.st === 403, r.st);
  r = await pedir(`/api/acceso/usuarios/${fila?.id}`, { metodo: 'PUT', json: { rol: 'rechazado', secciones: [] } });
  check('La rechazas y le llega un correo amable', r.st === 200 && correos().some((c) => c.para === 'ana@correo.co' && /no fue aprobada/.test(c.titulo)), r);
  r = await deFuera('/', { galleta: ana, accept: 'text/html' });
  check('Rechazada ve «Solicitud no aprobada»', r.st === 403 && /no aprobó/.test(r.texto), r.st);
  r = await pedir(`/api/acceso/usuarios/${fila?.id}`, { metodo: 'DELETE' });
  check('La quitas', r.st === 200, r);
  r = await deFuera('/api/acceso/yo', { galleta: ana });
  check('…y su sesión se cerró', r.st === 401, r.st);
  // alguien más entra y sale
  await deFuera('/api/acceso/codigo', { json: { nombre: 'Luis', correo: 'luis@correo.co' } });
  r = await deFuera('/api/acceso/verificar', { json: { correo: 'luis@correo.co', codigo: codigoDe('luis@correo.co') } });
  const luis = r.galleta;
  r = await deFuera('/api/acceso/salir', { json: {}, galleta: luis });
  const r4 = await deFuera('/api/acceso/yo', { galleta: luis });
  check('Salir cierra la sesión', r.st === 200 && r4.st === 401, [r.st, r4.st]);
  // el administrador desde afuera: con su código, como dueño
  await deFuera('/api/acceso/codigo', { json: { correo: 'dueno@kads.co' } });
  r = await deFuera('/api/acceso/verificar', { json: { correo: 'dueno@kads.co', codigo: codigoDe('dueno@kads.co') } });
  check('Tú desde otro equipo entras con tu código, como administrador', r.st === 200 && r.datos?.rol === 'owner', r);
  r = await deFuera('/entrar', { cabeceras: { 'CF-Connecting-IP': '198.51.100.3', 'X-Forwarded-For': '' }, accept: 'text/html' });
  check('Un pedido por un túnel (Cloudflare) nunca cuenta como tu computador', r.st === 200 && /Enviarme el código/.test(r.texto), r.st);
  check('Ningún correo ni respuesta tiene tu contraseña de Gmail', !JSON.stringify(correos()).includes('abcdefghijklmnop'));

  // ---- apagar
  r = await pedir('/api/cuentas', { metodo: 'DELETE' });
  check('Apagar quita las cuentas locales y deja lo demás', r.st === 200 && !envAhora().includes('KADS_CUENTAS') && envAhora().startsWith(ENV_INICIAL), envAhora());
  r = await pedir('/api/acceso/yo');
  check('Apagado, vuelve a abrir sin cuenta', r.datos?.activo === false, r.datos);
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
