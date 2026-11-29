// Prueba de «Cuentas y accesos» en Ajustes (2026-11-28d: lib/cuentas-config.js, rutas/acceso.js), sin internet: un
// Supabase falso en este proceso y la app en MODO PRUEBA SIN las variables KADS_SUPABASE_* en su entorno (como en tu
// Mac), con su propio .env de prueba (KADS_ENV_PRUEBA).
//   node app/herramientas/probar-cuentas.mjs        (PUERTO=<n>, por defecto 4496)
// Revisa: apagado no pide cuenta; probar no cambia nada y rechaza la clave secreta, una dirección mala o una clave
// mala; sin la base preparada no se prende; prender guarda solo esas dos líneas y pide entrar EN VIVO (sin reiniciar);
// /entrar con Google y la salida de emergencia solo en el propio computador (no por un proxy); el primero queda
// administrador, aprueba a otra persona con sus secciones; un no administrador no lo apaga; apagar quita las líneas.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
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
  console.log(`${ok ? '  ok ' : '  MAL'}  ${que}${ok || detalle === undefined ? '' : `\n        ${JSON.stringify(detalle).slice(0, 700)}`}`);
  return Boolean(ok);
};

// ------------------------------------------------------------ el Supabase falso
const ANON = 'sb_publishable_falsa_0123456789';
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
const jwt = (o) => `${b64({ alg: 'none' })}.${b64(o)}.firma`;
const SECRETA = jwt({ role: 'service_role', iss: 'supabase' });
const cuentas = new Map([
  ['dueno@x.co', { id: '11111111-1111-1111-1111-111111111111', clave: 'clave-dueno', nombre: 'Dueña' }],
  ['ana@x.co', { id: '22222222-2222-2222-2222-222222222222', clave: 'clave-ana', nombre: 'Ana' }],
  ['luis@x.co', { id: '33333333-3333-3333-3333-333333333333', clave: 'clave-luis', nombre: 'Luis' }],
]);
const kads = new Map([['11111111-1111-1111-1111-111111111111',{rol:'owner',nombre:'Dueña',correo:'dueno@x.co',secciones:[]}]]);
let sinSql = true, falloRpc=0, permisosAusentes=false, adminPreparado=true, googleActivo=true;
const sesion = (correo) => ({ access_token: jwt({ sub: cuentas.get(correo).id, exp: Math.floor(Date.now() / 1000) + 3600 }), refresh_token: `r-${correo}`, token_type: 'bearer' });
const idDe = (req) => {
  try {
    const p = JSON.parse(Buffer.from(String(req.headers.authorization || '').replace(/^Bearer /, '').split('.')[1], 'base64url').toString());
    return p.sub && p.exp * 1000 > Date.now() ? p.sub : null;
  } catch {
    return null;
  }
};
const supa = http.createServer(async (req, res) => {
  let cuerpo = '';
  for await (const p of req) cuerpo += p;
  const b = cuerpo ? JSON.parse(cuerpo) : {};
  const u = new URL(req.url, 'http://x');
  const json = (st, d) => {
    res.writeHead(st, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(d));
  };
  if(req.headers.authorization===`Bearer ${ANON}`)return json(401,{message:'Una publishable key no es un JWT'});
  if (req.headers.apikey !== ANON) return json(401, { message: 'Invalid API key' });
  if (u.pathname === '/auth/v1/settings') return json(200, { external: { google: googleActivo, email: true } });
  if (u.pathname === '/auth/v1/token' && u.searchParams.get('grant_type') === 'password') {
    const c = cuentas.get(b.email);
    return c && c.clave === b.password ? json(200, sesion(b.email)) : json(400, { error: 'invalid_grant' });
  }
  if (u.pathname === '/auth/v1/logout') return json(204, {});
  const id = idDe(req);
  const correo = [...cuentas].find(([, c]) => c.id === id)?.[0];
  if (u.pathname === '/auth/v1/user') return id ? json(200, { id, email: correo }) : json(401, { msg: 'bad jwt' });
  if(u.pathname.startsWith('/rest/v1/rpc/') && falloRpc)return json(falloRpc,{message:'error de la base'});
  if (u.pathname.startsWith('/rest/v1/rpc/') && (sinSql || permisosAusentes && u.pathname.endsWith('/kads_mi_acceso'))) return json(404, { code: 'PGRST202', message: 'Could not find the function' });
  if(u.pathname==='/rest/v1/rpc/kads_estado_acceso')return json(200,[{administrador_preparado:adminPreparado,administrador_creado:false}]);
  if (!id) return json(401, { message: 'permission denied for function' });
  const esDueno = kads.get(id)?.rol === 'owner';
  if (['/rest/v1/rpc/kads_mi_rol', '/rest/v1/rpc/kads_mi_acceso'].includes(u.pathname)) {
    if (!kads.has(id)) kads.set(id, { rol: [...kads.values()].some((k) => k.rol === 'owner') ? 'pendiente' : 'owner', nombre: cuentas.get(correo).nombre, correo, secciones: [] });
    return json(200, [{ rol: kads.get(id).rol, nombre: kads.get(id).nombre, secciones: kads.get(id).secciones }]);
  }
  if (u.pathname === '/rest/v1/rpc/kads_lista_accesos') return esDueno ? json(200, [...kads].map(([i, k]) => ({ id: i, ...k }))) : json(403, { message: 'Solo el administrador' });
  if (u.pathname === '/rest/v1/rpc/kads_cambiar_acceso') {
    if (!esDueno) return json(403, { message: 'Solo el administrador' });
    Object.assign(kads.get(b.p_usuario), { rol: b.p_rol, secciones: b.p_secciones });
    return json(204, null);
  }
  json(404, { message: 'no existe' });
});
await new Promise((ok) => supa.listen(0, '127.0.0.1', ok));
const SUPA = `http://127.0.0.1:${supa.address().port}`;

// ------------------------------------------------------------ la app, con su propio .env
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'probar-cuentas-'));
const ENV_PRUEBA = path.join(TMP, '.env');
const ENV_INICIAL = '# .env de prueba\nKIE_API_KEY=simulada\nELEVENLABS_API_KEY=simulada\nOTRA_COSA=se-queda\n';
fs.writeFileSync(ENV_PRUEBA, ENV_INICIAL);
const env = { ...process.env };
for (const k of Object.keys(env)) if (/^(ANTHROPIC_|CLAUDE_CODE_OAUTH|KIE_|ELEVENLABS_|OPENAI_|CODEX_|KADS_|ANUNCIOS_DOMINIO)/i.test(k)) delete env[k];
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
    /* html */
  }
  return { st: r.status, datos, texto, donde: r.headers.get('location'), galleta: galletas(r) };
}
const envAhora = () => fs.readFileSync(ENV_PRUEBA, 'utf8');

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

  // apagado: como siempre
  let r = await pedir('/api/acceso/yo');
  check('Sin configurar, el ingreso está apagado', r.datos?.activo === false, r.datos);
  r = await pedir('/api/cuentas/estado');
  check('El estado dice apagado, que se puede cambiar desde la app y que es este computador', r.datos?.activo === false && r.datos.puedeCambiar === true && r.datos.local === true && /\/api\/acceso\/google\/callback$/.test(r.datos.callback || ''), r.datos);
  r = await pedir('/', { accept: 'text/html' });
  check('Apagado, la app abre sin pedir cuenta', r.st === 200, r.st);
  r = await pedir('/api/acceso/permisos.sql');
  check('El SQL se descarga antes de prender (para preparar la base)', r.st === 200 && /kads_mi_acceso/.test(r.texto), r.st);

  // probar no cambia nada
  r = await pedir('/api/cuentas/probar', { json: { url: 'https://ejemplo.com', anon: ANON } });
  check('Una dirección que no es de Supabase se rechaza', r.datos?.ok === false && /supabase\.co/.test(r.datos.motivo), r.datos);
  r = await pedir('/api/cuentas/probar', { json: { url: SUPA, anon: SECRETA } });
  check('La clave SECRETA (service_role) se rechaza', r.datos?.ok === false && /SECRETA/.test(r.datos.motivo), r.datos);
  r = await pedir('/api/cuentas/probar', { json: { url: SUPA, anon: 'sb_secret_abcdefghijklmnopqrstuvwxyz' } });
  check('…también la nueva (sb_secret_)', r.datos?.ok === false && /SECRETA/.test(r.datos.motivo), r.datos);
  r = await pedir('/api/cuentas/probar', { json: { url: SUPA, anon: 'otra-clave-publica-que-no-es' } });
  check('Una clave que Supabase no acepta lo dice', r.datos?.ok === false && /no aceptó/.test(r.datos.motivo), r.datos);
  r = await pedir('/api/cuentas/probar', { json: { url: SUPA, anon: ANON } });
  check('Con la base sin preparar: conecta, ve Google y dice que falta el SQL', r.datos?.ok === true && r.datos.google === true && r.datos.base === false && r.datos.permisos === false, r.datos);
  check('Probar no tocó el .env', envAhora() === ENV_INICIAL);

  r = await pedir('/api/cuentas', { metodo: 'PUT', json: { url: SUPA, anon: ANON } });
  check('Sin la base preparada no se prende (nadie podría entrar)', r.st === 409 && /SQL/.test(r.datos?.error || ''), r);
  check('…y el .env sigue igual', envAhora() === ENV_INICIAL);

  r=await pedir('/api/cuentas/sql',{json:{correoAdmin:"bad'; select 1;--@x.co"}});check('El SQL no acepta un correo que intente inyectar instrucciones',r.st===400,r.st);
  r=await pedir('/api/cuentas/sql',{json:{correoAdmin:'Dueno@X.co'}});check('El SQL reserva el correo normalizado y exige identidad Google verificada',r.st===200 && r.texto.includes("'dueno@x.co'") && r.texto.includes('auth.identities') && !r.texto.includes(ANON),r.st);
  sinSql=false;falloRpc=500;
  r=await pedir('/api/cuentas/probar',{json:{url:SUPA,anon:ANON}});check('Un error 500 no se presenta como una base lista',r.datos?.ok===false,r.datos);
  r=await pedir('/api/cuentas',{metodo:'PUT',json:{url:SUPA,anon:ANON}});check('El error de la base no activa cuentas ni cambia su configuración',r.st===400 && envAhora()===ENV_INICIAL,r.st);
  falloRpc=0;permisosAusentes=true;
  r=await pedir('/api/cuentas',{metodo:'PUT',json:{url:SUPA,anon:ANON}});check('No activa cuentas si faltan los permisos por sección',r.st===409 && envAhora()===ENV_INICIAL,r.st);
  permisosAusentes=false;adminPreparado=false;
  r=await pedir('/api/cuentas',{metodo:'PUT',json:{url:SUPA,anon:ANON}});check('No activa cuentas sin administrador reservado',r.st===409 && envAhora()===ENV_INICIAL,r.st);
  adminPreparado=true;googleActivo=false;
  r=await pedir('/api/cuentas',{metodo:'PUT',json:{url:SUPA,anon:ANON}});check('Sin Google no se activa una instalación que aún no tiene administrador',r.st===409 && envAhora()===ENV_INICIAL,r.st);
  googleActivo=true;
  // prender
  sinSql = false;
  r = await pedir('/api/cuentas/probar', { json: { url: SUPA, anon: ANON } });
  check('Con el SQL corrido, la prueba ve la base y los permisos', r.datos?.ok === true && r.datos.base === true && r.datos.permisos === true, r.datos);
  r = await pedir('/api/cuentas', { metodo: 'PUT', json: { url: SUPA, anon: ANON } });
  check('Prender responde bien', r.st === 200 && r.datos?.ok === true, r);
  const tras = envAhora();
  check('El .env guarda solo esas dos líneas y conserva lo demás', tras.includes(`KADS_SUPABASE_URL=${SUPA}\n`) && tras.includes(`KADS_SUPABASE_ANON=${ANON}\n`) && tras.startsWith(ENV_INICIAL), tras);
  r = await pedir('/', { accept: 'text/html' });
  check('En vivo (sin reiniciar), la app pide entrar', r.st === 302 && /^\/entrar/.test(r.donde || ''), r);
  r = await pedir('/api/productos');
  check('…y la API dice que falta la sesión', r.st === 401, r.st);
  r = await pedir('/entrar', { accept: 'text/html' });
  check('/entrar trae «Continuar con Google», el logo y la salida de emergencia local', r.st === 200 && r.texto.includes('Continuar con Google') && r.texto.includes('/kads-icono.svg') && r.texto.includes('Apagar el ingreso en este computador'), r.st);
  r = await pedir('/entrar', { accept: 'text/html', cabeceras: { 'X-Forwarded-For': '203.0.113.9' } });
  check('Por un proxy (otra persona), /entrar NO ofrece apagar', r.st === 200 && !r.texto.includes('Apagar el ingreso'), r.st);
  r = await pedir('/api/acceso/apagar-local', { json: {}, cabeceras: { 'X-Forwarded-For': '203.0.113.9' } });
  check('…ni deja apagarlo', r.st === 403, r);
  r = await pedir('/kads-icono.svg', { accept: 'image/svg+xml' });
  check('El logo de /entrar se ve sin sesión', r.st === 200, r.st);

  // el administrador y otra persona
  r = await pedir('/api/acceso/entrar', { json: { correo: 'dueno@x.co', clave: 'clave-dueno' } });
  const dueno = r.galleta;
  r = await pedir('/api/acceso/yo', { galleta: dueno });
  check('El administrador existente conserva su rol', r.datos?.activo === true && r.datos.rol === 'owner', r.datos);
  r = await pedir('/api/cuentas/estado', { galleta: dueno });
  check('El estado muestra prendido desde Ajustes, con Google y la base lista (sin la clave)', r.datos?.activo === true && r.datos.origen === 'ajustes' && r.datos.google === true && r.datos.base === true && r.datos.permisos === true && !JSON.stringify(r.datos).includes(ANON), r.datos);
  r = await pedir('/api/acceso/entrar', { json: { correo: 'ana@x.co', clave: 'clave-ana' } });
  const ana = r.galleta;
  r = await pedir('/api/acceso/yo', { galleta: ana });
  check('La segunda persona queda pendiente', r.datos?.rol === 'pendiente', r.datos);
  // (2026-11-29b) su solicitud: la ve como «enviada» con el nombre del administrador, y se avisa UNA vez
  r = await pedir('/', { accept: 'text/html', galleta: ana });
  check('Pendiente: ve «Solicitud enviada… le llegó a Dueña» y puede revisar de nuevo', r.st === 403 && r.texto.includes('Solicitud enviada') && r.texto.includes('le llegó a Dueña') && r.texto.includes('Revisar de nuevo'), r.st);
  r = await pedir('/api/productos', { galleta: ana });
  check('…y la API dice lo mismo', r.st === 403 && r.datos?.solicitud === 'enviada' && /le llegó a Dueña/.test(r.datos.error || ''), r.datos);
  await dormir(300);
  const archivoSolicitudes = path.join(RAIZ, 'temp', `_modo-prueba-${PUERTO}`, 'cuentas', 'solicitudes.json');
  const sol = JSON.parse(fs.readFileSync(archivoSolicitudes, 'utf8'));
  check('La solicitud de Ana se anotó una sola vez (y el nombre del administrador)', sol.admin === 'Dueña' && sol.avisadas.filter((x) => x.correo === 'ana@x.co').length === 1 && sol.avisadas.length === 1, sol);
  r = await pedir('/usuarios', { accept: 'text/html', galleta: dueno });
  check('La página vieja /usuarios lleva a la pantalla de la app', r.st === 302 && r.donde === '/#/usuarios', r);
  r = await pedir('/api/acceso/usuarios', { galleta: dueno });
  const idAna = r.datos?.usuarios?.find((u) => u.correo === 'ana@x.co')?.id;
  check('El administrador ve a Ana en la lista', r.st === 200 && Boolean(idAna) && r.datos.permisosPreparados === true, r.datos);
  r = await pedir(`/api/acceso/usuarios/${idAna}`, { metodo: 'PUT', galleta: dueno, json: { rol: 'empleado', secciones: ['imagenes', 'landings'] } });
  check('La aprueba con dos secciones', r.st === 200, r);
  r = await pedir('/api/acceso/yo', { galleta: ana });
  check('Ana entra con esas secciones', r.datos?.rol === 'empleado' && r.datos.secciones?.join(',') === 'imagenes,landings', r.datos);
  // rechazar a otra persona: ve «Solicitud no aprobada»
  r = await pedir('/api/acceso/entrar', { json: { correo: 'luis@x.co', clave: 'clave-luis' } });
  const luis = r.galleta;
  await pedir('/api/acceso/yo', { galleta: luis });
  r = await pedir('/api/acceso/usuarios', { galleta: dueno });
  const idLuis = r.datos?.usuarios?.find((u) => u.correo === 'luis@x.co')?.id;
  await pedir(`/api/acceso/usuarios/${idLuis}`, { metodo: 'PUT', galleta: dueno, json: { rol: 'rechazado', secciones: [] } });
  r = await pedir('/', { accept: 'text/html', galleta: luis });
  check('Rechazado: ve «Solicitud no aprobada» (sin «Revisar de nuevo»)', r.st === 403 && r.texto.includes('Solicitud no aprobada') && !r.texto.includes('Revisar de nuevo'), r.st);
  const sol2 = JSON.parse(fs.readFileSync(archivoSolicitudes, 'utf8'));
  check('Cada solicitud se avisó una vez (Ana y Luis), por más pedidos que hicieran', sol2.avisadas.length === 2, sol2.avisadas);
  r = await pedir('/api/cuentas', { metodo: 'DELETE', galleta: ana });
  check('Una persona que no es administradora no puede apagarlo', r.st === 403, r);
  r = await pedir('/api/cuentas/probar', { galleta: ana, json: { url: SUPA, anon: ANON } });
  check('…ni cambiar la conexión', r.st === 403, r.st);

  // la salida de emergencia en este computador
  r = await pedir('/api/acceso/apagar-local', { json: {} });
  check('En este computador, «Apagar el ingreso» funciona sin sesión', r.st === 200 && r.datos?.ok === true, r);
  r = await pedir('/api/acceso/yo');
  check('…queda apagado en vivo', r.datos?.activo === false, r.datos);
  check('…y el .env vuelve a como estaba', envAhora() === ENV_INICIAL, envAhora());
  r = await pedir('/api/acceso/apagar-local', { json: {} });
  check('Apagado, la salida de emergencia ya no hace nada', r.st === 403, r.st);

  // prender y apagar desde Ajustes (el administrador)
  await pedir('/api/cuentas', { metodo: 'PUT', json: { url: SUPA, anon: ANON } });
  r = await pedir('/api/acceso/entrar', { json: { correo: 'dueno@x.co', clave: 'clave-dueno' } });
  const adminFinal=r.galleta;
  const remoto=await pedir('/api/cuentas',{metodo:'DELETE',galleta:adminFinal,cabeceras:{'X-Forwarded-For':'203.0.113.9'}});
  check('Ni el administrador puede dejar la app abierta apagando cuentas desde un proxy',remoto.st===409 && envAhora().includes('KADS_SUPABASE_URL='),remoto.st);
  r = await pedir('/api/cuentas', { metodo: 'DELETE', galleta: adminFinal });
  check('El administrador lo apaga desde Ajustes', r.st === 200 && envAhora() === ENV_INICIAL, r);
  r = await pedir('/api/cuentas', { metodo: 'PUT', json: { url: SUPA, anon: ANON }, cabeceras: { Origin: 'https://sitio-malo.com' } });
  check('Otro sitio no puede prenderlo', r.st === 403 && envAhora() === ENV_INICIAL, r.st);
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
  supa.close();
  fs.rmSync(path.join(RAIZ, 'temp', `_modo-prueba-${PUERTO}`), { recursive: true, force: true });
  if (fallas) console.log(`\n  Registro de la app: ${path.join(TMP, 'app.log')}`);
  else fs.rmSync(TMP, { recursive: true, force: true });
  console.log(`\n  ${pasan} bien, ${fallas} mal · ${Math.round((Date.now() - t0) / 1000)} s\n`);
  process.exit(fallas ? 1 : 0);
}
