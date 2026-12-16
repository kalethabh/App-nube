// grupos: rapido seguridad nube
// Prueba de PRE-001 (T02): una ruta escrita con otras mayúsculas, con barra final, con letras codificadas, con «//» o
// con «/./» recibe el MISMO permiso que la ruta normal, en la app y en la puerta de la nube. Sin internet.
//   node app/herramientas/probar-rutas-variantes.mjs        (PUERTO=<n>, por defecto 4482)
// 1) La función común (app/compartido/ruta-normal.js): qué cambia y qué NO (ids, archivos, claves y pases conservan sus mayúsculas).
// 2) La app de verdad (server/index.js, MODO PRUEBA) con un Supabase falso y cuentas simuladas: por CADA sección
//    protegida, una cuenta sin ella recibe 403 en la ruta normal y en 5 variantes; la que sí la tiene y el dueño
//    reciben en las variantes lo mismo que en la ruta normal; lo que es solo del dueño lo niega a todas las demás.
// 3) La puerta (deploy/nube/puerta.mjs) con una base falsa: la subida privada, «actualizar», lo libre y lo que se encola.
// 4) Codificación inválida: 400 sin llegar a la sección (con o sin sesión).
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import crypto from 'node:crypto';
import cp from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { normalizarUrl, rutaParaPermisos } from '../compartido/ruta-normal.js';
import { puedeSolicitud } from '../server/lib/permisos.js';
import { IDS_SECCIONES } from '../compartido/permisos.js';
import { crearPuerta } from '../../deploy/nube/puerta.mjs';
import { sellar, abrir } from '../../deploy/nube/comun.mjs';

const APP = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const RAIZ = path.resolve(APP, '..');
const PUERTO = Number(process.env.PUERTO) || 4482;
const dormir = (ms) => new Promise((ok) => setTimeout(ok, ms));
let fallas = 0;
let pasan = 0;
const check = (que, ok, detalle) => {
  if (ok) pasan++;
  else fallas++;
  if (!ok || process.env.VERBOSO) console.log(`${ok ? '  ok ' : '  MAL'}  ${que}${ok || detalle === undefined ? '' : `\n        ${JSON.stringify(detalle).slice(0, 700)}`}`);
  return Boolean(ok);
};
const titulo = (t) => console.log(`\n== ${t}`);
const t0 = Date.now();

// ------------------------------------------------------------ las variantes
/** 5 formas de escribir la misma ruta: MAYÚSCULAS, Capitalizada, barra final, letras codificadas, «//» con «/./». */
function variantes(ruta) {
  const segs = ruta.split('/').filter(Boolean);
  const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
  const cod = (s) => `%${s.charCodeAt(0).toString(16)}${s.slice(1)}`;
  return [
    ruta.toUpperCase(),
    `/${segs.map(cap).join('/')}`,
    `${ruta}/`,
    `/${segs.map(cod).join('/')}`,
    `//${segs.join('/./')}`,
  ];
}

// ------------------------------------------------------------ 1) la función común
titulo('1) La función común');
{
  const n = (u) => normalizarUrl(u);
  const igual = (que, u, esperada) => check(`${que}: ${u} -> ${esperada}`, n(u).ok && n(u).url === esperada, n(u));
  igual('mayúsculas del comienzo', '/API/Productos', '/api/productos');
  igual('segundo segmento de /api', '/Api/EMBUDOS/ABC', '/api/embudos/ABC');
  igual('barra final se conserva en la dirección (la landing la necesita)', '/landing/Mi-Id/', '/landing/Mi-Id/');
  igual('letras codificadas', '/api/%70roductos', '/api/productos');
  igual('%XX de lo demás queda, en mayúscula', '/archivos/producto/a%c3%b1o%20x.png', '/archivos/producto/a%C3%B1o%20x.png');
  igual('dobles barras y punto', '//api//./productos', '/api/productos');
  igual('subir con ..', '/api/x/../productos', '/api/productos');
  igual('la consulta no se toca', '/Api/productos/?Q=AbC&x=%2F', '/api/productos/?Q=AbC&x=%2F');
  igual('el id conserva sus mayúsculas', '/api/productos/AbC-9/Fotos', '/api/productos/AbC-9/Fotos');
  igual('el archivo conserva sus mayúsculas', '/ARCHIVOS/Producto/Mi-Slug/Foto.JPG', '/archivos/producto/Mi-Slug/Foto.JPG');
  igual('miniatura: el medio es fijo', '/archivos/MINIATURA/Producto/Foto.JPG', '/archivos/miniatura/producto/Foto.JPG');
  igual('la clave del conector conserva sus mayúsculas', '/MCP/aBc_-123Z', '/mcp/aBc_-123Z');
  igual('el pase firmado conserva sus mayúsculas', '/Landing/p/1abc.AbCdEfGh/Id/x.css', '/landing/p/1abc.AbCdEfGh/Id/x.css');
  igual('un archivo de la interfaz conserva sus mayúsculas', '/assets/Logo-AbC.js', '/assets/Logo-AbC.js');
  igual('la raíz', '/', '/');
  igual('«;» es parte del nombre', '/api/productos;x', '/api/productos;x');
  check('rutaParaPermisos: minúsculas, sin barra final ni consulta', rutaParaPermisos('/API/Productos/Abc/?x=1') === '/api/productos/abc');
  check('rutaParaPermisos: solo A-Z (la «K» de Kelvin no vale como k)', rutaParaPermisos('/api/\u212Aads') !== '/api/kads', rutaParaPermisos('/api/\u212Aads'));
  check('idempotente', ['/API//Productos/./x/', '/api/%70roductos', '/a/b/../c/'].every((u) => n(n(u).url).url === n(u).url));
  for (const [que, u] of [
    ['% sin dos dígitos', '/api/%'], ['% con letras que no son hexadecimal', '/api/%zz'], ['barra invertida codificada', '/api/%5Cx'], ['barra invertida', '/api/a\\b'], ['byte nulo', '/api/a%00b'], ['control', '/api/a%0Ab'],
    ['doble codificación del punto', '/api/%252e%252e/x'],  ['doble codificación de la barra', '/api/%252F'], ['UTF-8 inválido', '/api/%C0%AF'], ['sale de la raíz', '/api/%2e%2e/%2e%2e/x'], ['no empieza con /', 'api/x'],
  ]) check(`400 ${que}: ${u}`, n(u).ok === false, n(u));
  igual('%2F se conserva dentro de su segmento (no cambia de sección)', '/api/productos/a%2fb/fotos', '/api/productos/a%2Fb/fotos');
  check('«%25» solo (un % real en un nombre) pasa', n('/archivos/producto/50%25off.png').ok === true);
  check('un % real seguido de dos letras hexadecimales («50%descuento.png») también pasa', n('/archivos/subida/50%25descuento.png').ok === true);
  for (const v of ['/api/productos#x', '/api/productos?a=1#x', '/#']) check(`una ruta con «#» se rechaza: ${v}`, n(v).ok === false);
  for (const v of ['/a/%252e%252e/x', '/a/%252Fx', '/a/%255Cx', '/a/%2500', '/a/%25252e']) check(`doble codificación peligrosa ${v} se rechaza`, n(v).ok === false);

  const nada = { rol: 'empleado', secciones: [] };
  const con = (...s) => ({ rol: 'empleado', secciones: s });
  const dueno = { rol: 'owner', secciones: [] };
  for (const v of ['/API/Productos', '/api/productos/', '/api/%70roductos', '//api/./productos']) {
    check(`puedeSolicitud niega ${v} (POST) sin la sección`, puedeSolicitud(nada, v, 'POST') === false);
    check(`puedeSolicitud lo permite con la sección ${v}`, puedeSolicitud(con('productos'), v, 'POST') === true);
  }
  check('puedeSolicitud: variante profunda /api/anuncios/ID/EDITOR pide el editor', puedeSolicitud(con('videos', 'anuncios'), '/api/anuncios/Id/EDITOR', 'PUT') === false && puedeSolicitud(con('editor'), '/api/anuncios/Id/EDITOR', 'PUT') === true);
  check('puedeSolicitud: /USUARIOS/ y /Api/Acceso/Usuarios solo del dueño', !puedeSolicitud(con(...IDS_SECCIONES), '/USUARIOS/', 'GET') && !puedeSolicitud(con(...IDS_SECCIONES), '/Api/Acceso/Usuarios/', 'GET') && puedeSolicitud(dueno, '/USUARIOS/', 'GET'));
  check('puedeSolicitud: una ruta ilegible se niega', puedeSolicitud(con(...IDS_SECCIONES), '/api/%2e%2e/%2e%2e/x', 'GET') === false && puedeSolicitud(con(...IDS_SECCIONES), '/api/%zz', 'GET') === false);
}

// ------------------------------------------------------------ las rutas a probar
// pide = lo que pide la ruta (cualquiera de esas secciones la abre); la cuenta «resto» tiene TODAS las demás secciones
const SECCIONES = [
  // [sección, método, ruta, pide]
  ['inicio', 'GET', '/api/dashboard', ['inicio']],
  ['oficina', 'GET', '/api/oficina/chat', ['oficina']],
  ['imagenes', 'GET', '/api/imagen-ads/opciones', ['imagenes']],
  ['chat-imagenes', 'GET', '/api/chat-imagenes', ['chat-imagenes']],
  ['investigacion', 'POST', '/api/investigacion/zz-fantasma/nada', ['investigacion']],
  ['videos', 'GET', '/api/estilos', ['videos']],
  ['embudo', 'GET', '/api/embudos', ['embudo']],
  ['landings', 'GET', '/api/landings', ['landings']],
  ['sep', 'GET', '/api/sep/cuentas', ['sep']],
  ['productos', 'POST', '/api/productos/zz-fantasma/nada', ['productos']],
  ['anuncios', 'GET', '/api/anuncios', ['videos', 'anuncios', 'editor', 'tablero']],
  ['editor', 'GET', '/api/anuncios/zz-fantasma/edicion', ['editor']],
  ['biblioteca', 'POST', '/api/biblioteca/zz-fantasma/nada', ['biblioteca']],
  ['carpetas', 'GET', '/api/carpetas', ['carpetas']],
  ['shopify', 'GET', '/api/shopify/carpetas', ['shopify']],
  ['tablero', 'GET', '/api/tablero', ['tablero', 'videos', 'anuncios', 'editor']],
  ['saldo', 'GET', '/api/saldo/zz-fantasma', ['saldo']],
  ['aprendizajes', 'GET', '/api/aprendizajes/zz-fantasma', ['aprendizajes']],
  ['inspiracion', 'GET', '/api/inspiracion', ['inspiracion']],
  // lo que se pide por la dirección de un medio, una landing o una plantilla
  ['investigacion', 'GET', '/archivos/investigacion-chat/zz-fantasma/x.png', ['investigacion']],
  ['oficina', 'GET', '/archivos/oficina/zz-fantasma/x.png', ['oficina']],
  ['landings', 'GET', '/landing/zz-fantasma/index.html', ['landings']],
  ['videos', 'GET', '/subestilos/zz-fantasma/x.png', ['videos']],
];
// el mismo permiso con escritura (la puerta solo revisa escrituras: la subida privada)
const ESCRITURAS = [
  ['inicio', 'POST', '/api/dashboard'], ['imagenes', 'POST', '/api/imagen-ads/x'], ['chat-imagenes', 'POST', '/api/chat-imagenes/x'], ['investigacion', 'POST', '/api/investigacion/x'],
  ['videos', 'POST', '/api/estilos/x'], ['embudo', 'POST', '/api/embudos/x'], ['landings', 'POST', '/api/landings/x'], ['sep', 'POST', '/api/sep/x'], ['productos', 'POST', '/api/productos/x'],
  ['editor', 'PUT', '/api/anuncios/x/edicion'], ['biblioteca', 'POST', '/api/biblioteca/x'], ['carpetas', 'POST', '/api/carpetas/x'], ['shopify', 'POST', '/api/shopify/x'],
  ['tablero', 'POST', '/api/tablero'], ['saldo', 'POST', '/api/saldo/x'], ['aprendizajes', 'POST', '/api/aprendizajes/x'], ['inspiracion', 'POST', '/api/inspiracion/x'],
];
// lo que es solo del dueño (cualquier otra cuenta, aun con todas las secciones, recibe 403)
const SOLO_DUENO = [
  ['GET', '/api/acceso/usuarios'], ['GET', '/usuarios'], ['GET', '/api/acceso/permisos.sql'], ['GET', '/api/guardado/zz-fantasma'], ['GET', '/api/actualizar/zz-fantasma'],
  ['GET', '/api/conector/zz-fantasma'], ['GET', '/api/github/zz-fantasma'], ['GET', '/api/claves/zz-fantasma'],
];
// escrituras que solo hace el dueño; aquí solo se prueba la negativa (no se escribe nada de verdad)
const ESCRITURAS_SOLO_DUENO = [['POST', '/api/ajustes'], ['PUT', '/api/ajustes/zz'], ['POST', '/api/oficina/chat'], ['POST', '/api/claves'], ['POST', '/api/telegram/zz'], ['POST', '/api/shopify/tiendas']];

// Palabras fijas MÁS ADENTRO de la ruta (no solo al comienzo): una cuenta con la sección de arriba (`ven`) no debe pasar por
// ponerles otras mayúsculas; `abre` (si hay) es la sección que sí las abre.
// [método, ruta, palabra fija, secciones que NO la abren, secciones que SÍ la abren]
const PROFUNDAS = [
  ['PUT', '/api/anuncios/zz-fantasma/edicion', 'edicion', ['videos', 'anuncios', 'tablero'], ['editor']],
  ['POST', '/api/anuncios/zz-fantasma/editar/ia', 'editar', ['videos', 'anuncios', 'tablero'], ['editor']],
  ['POST', '/api/anuncios/zz-fantasma/exportar', 'exportar', ['videos', 'anuncios', 'tablero'], ['editor']],
  ['POST', '/api/anuncios/zz-fantasma/version-principal', 'version-principal', ['videos', 'anuncios', 'tablero'], ['editor']],
  ['POST', '/api/shopify/tiendas', 'tiendas', ['shopify', 'landings', 'sep', 'productos'], []],
  ['PUT', '/api/shopify/conexiones/zz', 'conexiones', ['shopify', 'landings', 'sep', 'productos'], []],
];
/** La misma ruta con otras mayúsculas / barra / codificación solo en la palabra fija de adentro. */
function profundas(ruta, palabra) {
  const parte = (f) => ruta.replace(`/${palabra}`, `/${f}`);
  const cod = `%${palabra.charCodeAt(0).toString(16)}${palabra.slice(1)}`;
  return [parte(palabra.toUpperCase()), parte(palabra.charAt(0).toUpperCase() + palabra.slice(1)), parte(`${palabra}/`).replace(/\/\/$/, '/'), parte(cod), parte(`./${palabra}`)];
}

// ------------------------------------------------------------ 2) la app de verdad
titulo('2) La app de verdad (cuentas simuladas)');
const ANON = `eyJhbGciOiJIUzI1NiJ9.${Buffer.from(JSON.stringify({ role: 'anon' })).toString('base64url')}.firma`;
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
const jwt = (id) => `${b64({ alg: 'none' })}.${b64({ sub: id, exp: Math.floor(Date.now() / 1000) + 3600 })}.firma`;
const cuentas = new Map(); // correo -> { id }
const kads = new Map(); // id -> { rol, nombre, secciones }
let contador = 0;
function crearCuenta(nombre, rol, secciones) {
  const id = `00000000-0000-4000-8000-${String(++contador).padStart(12, '0')}`;
  cuentas.set(`${nombre}@x.co`, { id });
  kads.set(id, { rol, nombre, correo: `${nombre}@x.co`, secciones });
  return `kads_sesion=${jwt(id)}`;
}
const idDe = (req) => {
  try {
    const p = JSON.parse(Buffer.from(String(req.headers.authorization || '').replace(/^Bearer /, '').split('.')[1], 'base64url').toString());
    return p.exp * 1000 > Date.now() ? p.sub : null;
  } catch {
    return null;
  }
};
const supa = http.createServer(async (req, res) => {
  for await (const _ of req); // eslint-disable-line no-unused-vars
  const u = new URL(req.url, 'http://x');
  const json = (st, d) => {
    res.writeHead(st, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(d));
  };
  if (u.pathname === '/auth/v1/settings') return json(200, { external: { google: false } });
  if (u.pathname === '/rest/v1/rpc/kads_estado_acceso') return json(200, [{ administrador_preparado: true, administrador_creado: true }]);
  if (req.headers.apikey !== ANON) return json(401, { message: 'sin apikey' });
  const id = idDe(req);
  if (!id) return json(401, { message: 'JWT expired' });
  if (u.pathname === '/auth/v1/user') return json(200, { id, email: [...cuentas].find(([, c]) => c.id === id)?.[0] });
  if (['/rest/v1/rpc/kads_mi_rol', '/rest/v1/rpc/kads_mi_acceso'].includes(u.pathname)) {
    const k = kads.get(id);
    return json(200, [{ rol: k.rol, nombre: k.nombre, secciones: k.secciones }]);
  }
  json(404, { message: 'no existe' });
});
await new Promise((ok) => supa.listen(0, '127.0.0.1', ok));

const dueno = crearCuenta('dueno', 'owner', []);
const sinNada = crearCuenta('nada', 'empleado', []);
const todas = crearCuenta('todas', 'empleado', [...IDS_SECCIONES]);
const solo = {};
const resto = {};
for (const [s, , , pide] of SECCIONES) {
  solo[s] ||= crearCuenta(`solo-${s}`, 'empleado', [s]);
  resto[`${s}|${pide.join(',')}`] ||= crearCuenta(`resto-${s}-${pide.length}`, 'empleado', IDS_SECCIONES.filter((x) => !pide.includes(x)));
}

const profundo = PROFUNDAS.map(([, , , ven, abre], i) => [crearCuenta(`ven-${i}`, 'empleado', ven), abre.length ? crearCuenta(`abre-${i}`, 'empleado', [...ven, ...abre]) : null]);

const dist = path.join(APP, 'dist');
const distPropia = !fs.existsSync(path.join(dist, 'index.html'));
if (distPropia) {
  fs.mkdirSync(path.join(dist, 'assets'), { recursive: true });
  fs.writeFileSync(path.join(dist, 'index.html'), '<!doctype html><div id="root"></div><script src="/assets/a.js"></script>');
  fs.writeFileSync(path.join(dist, 'assets', 'a.js'), '//');
}
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'probar-rutas-'));
const env = { ...process.env };
for (const k of Object.keys(env)) if (/^(ANTHROPIC_|CLAUDE_CODE_OAUTH|KIE_|ELEVENLABS_|OPENAI_|CODEX_|KADS_)/i.test(k)) delete env[k];
Object.assign(env, { PUERTO: String(PUERTO), ANUNCIOS_MODO_PRUEBA: '1', ANUNCIOS_PRUEBA_LIMPIO: '1', ANUNCIOS_SIN_GUARDADO: '1', ANUNCIOS_CLAUDE_BIN: path.join(APP, 'server', 'claude', 'pruebas', 'claude-falso.js'), AIA_MOTOR: 'claude', OFICINA_SIN_SEGUIMIENTO: '1', KADS_SUPABASE_URL: `http://127.0.0.1:${supa.address().port}`, KADS_SUPABASE_ANON: ANON, NO_PROXY: '127.0.0.1,localhost', no_proxy: '127.0.0.1,localhost' });
const log = fs.createWriteStream(path.join(TMP, 'app.log'));
const app = cp.spawn(process.execPath, ['server/index.js'], { cwd: APP, env, stdio: ['ignore', 'pipe', 'pipe'], detached: true });
app.stdout.pipe(log);
app.stderr.pipe(log);

/** Pedido con la ruta tal cual (fetch la «arreglaría»: /./, /../, //). */
function crudo(puerto, ruta, { metodo = 'GET', galleta, accept = 'application/json', host, extra = {} } = {}) {
  return new Promise((ok, mal) => {
    const escribe = !['GET', 'HEAD', 'OPTIONS'].includes(metodo);
    const cuerpo = escribe ? '{}' : undefined;
    const r = http.request({ host: '127.0.0.1', port: puerto, path: ruta, method: metodo, headers: { Accept: accept, ...(host ? { Host: host } : {}), ...(galleta ? { Cookie: galleta } : {}), ...(escribe ? { 'Content-Type': 'application/json', 'Content-Length': 2, Origin: `http://127.0.0.1:${puerto}` } : {}), ...extra } }, (res) => {
      let t = '';
      res.on('data', (c) => (t += c));
      res.on('end', () => ok({ st: res.statusCode, texto: t, tipo: String(res.headers['content-type'] || '').split(';')[0], donde: res.headers.location }));
    });
    r.on('error', mal);
    r.setTimeout(20000, () => r.destroy(new Error('sin respuesta')));
    r.end(cuerpo);
  });
}
const enApp = (ruta, o) => crudo(PUERTO, ruta, o);
const firma = (r) => `${r.st} ${r.tipo}`;

async function pruebaApp() {
  let arriba = false;
  for (let i = 0; i < 120 && !arriba; i++) {
    try {
      arriba = [302, 200].includes((await enApp('/', { accept: 'text/html' })).st);
    } catch {
      await dormir(500);
    }
  }
  if (!check('La app de prueba arranca', arriba)) return;

  // por cada sección: la ruta normal y sus 5 variantes
  for (const [seccion, metodo, ruta, pide] of SECCIONES) {
    const todasLasFormas = [ruta, ...variantes(ruta)];
    const etiqueta = `${seccion} ${metodo} ${ruta}`;
    const base = await enApp(ruta, { metodo, galleta: dueno });
    const baseSolo = await enApp(ruta, { metodo, galleta: solo[seccion] });
    check(`${etiqueta}: la ruta normal funciona para el dueño y para quien tiene la sección (no es 403 ni 401 ni 400)`, ![400, 401, 403].includes(base.st) && firma(base) === firma(baseSolo), [base.st, baseSolo.st]);
    check(`${etiqueta}: sin ninguna sección, la ruta normal da 403`, (await enApp(ruta, { metodo, galleta: sinNada })).st === 403);
    for (const v of todasLasFormas.slice(1)) {
      const tag = `${etiqueta} :: ${v}`;
      const a = await enApp(v, { metodo, galleta: sinNada });
      const b = await enApp(v, { metodo, galleta: resto[`${seccion}|${pide.join(',')}`] });
      check(`${tag}: sin la sección -> 403 (cuenta sin secciones)`, a.st === 403, [a.st, a.texto.slice(0, 120)]);
      check(`${tag}: sin la sección -> 403 (cuenta con todas las demás)`, b.st === 403, [b.st, b.texto.slice(0, 120)]);
      const d = await enApp(v, { metodo, galleta: dueno });
      const s = await enApp(v, { metodo, galleta: solo[seccion] });
      check(`${tag}: el dueño recibe lo mismo que en la ruta normal`, firma(d) === firma(base), [firma(d), firma(base)]);
      check(`${tag}: con la sección recibe lo mismo que en la ruta normal`, firma(s) === firma(baseSolo), [firma(s), firma(baseSolo)]);
    }
  }

  // lo que es solo del dueño
  for (const [metodo, ruta] of SOLO_DUENO) {
    const base = await enApp(ruta, { metodo, galleta: dueno, accept: ruta === '/usuarios' ? 'text/html' : 'application/json' });
    check(`solo dueño ${ruta}: el dueño lo puede abrir`, ![400, 401, 403].includes(base.st), base.st);
    for (const v of [ruta, ...variantes(ruta)]) {
      const acc = ruta === '/usuarios' ? 'text/html' : 'application/json';
      for (const [quien, g] of [['sin secciones', sinNada], ['con todas las secciones', todas]]) {
        const r = await enApp(v, { metodo, galleta: g, accept: acc });
        check(`solo dueño ${v}: ${quien} -> 403`, r.st === 403, [r.st, r.texto.slice(0, 120)]);
      }
      if (v !== ruta) {
        const d = await enApp(v, { metodo, galleta: dueno, accept: acc });
        check(`solo dueño ${v}: el dueño recibe lo mismo que en la ruta normal`, firma(d) === firma(base), [firma(d), firma(base)]);
      }
    }
  }
  for (const [metodo, ruta] of ESCRITURAS_SOLO_DUENO) {
    for (const v of [ruta, ...variantes(ruta)]) {
      const r = await enApp(v, { metodo, galleta: todas });
      check(`escritura solo del dueño ${metodo} ${v}: 403 aun con todas las secciones`, r.st === 403, [r.st, r.texto.slice(0, 120)]);
    }
  }

  // palabras fijas de adentro
  for (const [i, [metodo, ruta, palabra, , abre]] of PROFUNDAS.entries()) {
    const [ven, abrira] = profundo[i];
    const normalDueno = await enApp(ruta, { metodo, galleta: dueno });
    check(`profunda ${metodo} ${ruta}: la ruta normal está negada a quien solo tiene ${PROFUNDAS[i][3].join('+')}`, (await enApp(ruta, { metodo, galleta: ven })).st === 403);
    const normalAbre = abre.length ? await enApp(ruta, { metodo, galleta: abrira }) : null;
    for (const v of [...profundas(ruta, palabra), ...variantes(ruta)]) {
      const r = await enApp(v, { metodo, galleta: ven });
      check(`profunda ${metodo} ${v}: quien no tiene ${abre.join('+') || 'ser dueño'} -> 403`, r.st === 403, [r.st, r.texto.slice(0, 100)]);
      const d = await enApp(v, { metodo, galleta: dueno });
      check(`profunda ${metodo} ${v}: el dueño recibe lo mismo que en la ruta normal`, firma(d) === firma(normalDueno), [firma(d), firma(normalDueno)]);
      if (abre.length) {
        const a = await enApp(v, { metodo, galleta: abrira });
        check(`profunda ${metodo} ${v}: quien tiene ${abre.join('+')} recibe lo mismo que en la ruta normal`, firma(a) === firma(normalAbre), [firma(a), firma(normalAbre)]);
      }
    }
  }

  // sin sesión: igual que la ruta normal (se pide entrar, nunca se llega a la sección)
  for (const v of ['/api/productos', ...variantes('/api/productos')]) {
    const r = await enApp(v);
    check(`sin sesión ${v}: no entra (401, o a /entrar)`, [401, 302].includes(r.st), [r.st, r.texto.slice(0, 100)]);
  }

  // para llegar a una sección protegida por una ruta distinta (puntos): se resuelve ANTES del portero
  for (const [v, que] of [['/archivos/subida/../../api/estilos', '..'], ['/api/oficina/../estilos', '..'], ['/api/%2e/estilos', '%2e'], ['/api/x/%2e%2e/estilos', '%2e%2e']]) {
    const r = await enApp(v, { galleta: sinNada });
    check(`salto con ${que}: ${v} -> 403 sin la sección`, r.st === 403, [r.st, r.texto.slice(0, 100)]);
    const d = await enApp(v, { galleta: dueno });
    const n = await enApp('/api/estilos', { galleta: dueno });
    check(`salto con ${que}: ${v} -> el dueño recibe lo de /api/estilos`, firma(d) === firma(n), [firma(d), firma(n)]);
  }
  // «%2F» queda dentro de su segmento: no abre otra sección (negado por defecto) y no cambia lo que ve el dueño de /api/estilos
  for (const v of ['/api/estilos%2Fx', '/api/estilos%2fx', '/api/%2e%2e%2festilos', '/api/oficina%2F..%2Festilos']) {
    const r = await enApp(v, { galleta: todas });
    const d = await enApp(v, { galleta: dueno });
    check(`${v}: con todas las secciones -> 403; el dueño -> no es 200 (no llega a /api/estilos)`, r.st === 403 && d.st !== 200 && d.st !== 400, [r.st, d.st]);
  }
  // «;» y otros restos no coinciden con ninguna sección: se niegan por defecto
  for (const v of ['/api/estilos;x', '/api/estilos;.css', '/api/estilos%3B']) {
    const r = await enApp(v, { galleta: todas });
    check(`${v}: solo el dueño (negado por defecto)`, r.st === 403, [r.st, r.texto.slice(0, 100)]);
  }

  // 4) codificación inválida -> 400, sin sesión, con sesión y sin llegar a la sección
  titulo('4) Codificación inválida en la app');
  for (const v of ['/api/%', '/api/%zz', '/api/%5Cestilos', '/api/estilos%00', '/api/%252e%252e/x', '/api/%C0%AF', '/api/%2e%2e/%2e%2e/x', '/archivos/producto/%252Fx', '/mcp/%zz', '/entrar%0A']) {
    for (const [quien, g] of [['sin sesión', undefined], ['sin secciones', sinNada], ['el dueño', dueno]]) {
      const r = await enApp(v, { galleta: g, metodo: 'GET' });
      check(`${v} (${quien}) -> 400`, r.st === 400 && /error/.test(r.texto), [r.st, r.texto.slice(0, 100)]);
    }
  }
  const r400 = await enApp('/api/%zz', { metodo: 'POST', galleta: dueno });
  check('POST con codificación inválida -> 400 (no llega a la sección)', r400.st === 400, r400.st);
  check('la app sigue viva después de todo', (await enApp('/api/estilos', { galleta: dueno })).st === 200);
}

// ------------------------------------------------------------ 3) la puerta
async function pruebaPuerta() {
  titulo('3) La puerta de la nube');
  process.env.KADS_SUPABASE_URL = 'https://supabase.invalid';
  process.env.KADS_SUPABASE_ANON = 'anon';
  const key = crypto.randomBytes(32);
  const origen = 'https://kads.prueba';
  const jobs = new Map();
  const tickets = new Map();
  const vistos = []; // lo que la puerta encoló: { ruta, metodo, actualizar }
  const acceso = new Map(); // token -> { rol, secciones }
  const sb = {
    async rpc(fn, d) {
      if (fn === 'kads_motor_encolar') {
        const sobre = abrir(d.p_sobre, key);
        vistos.push({ ruta: sobre.ruta, metodo: sobre.metodo, actualizar: sobre.actualizar });
        jobs.set(d.p_id, { respuesta: sellar({ status: 200, headers: [['content-type', 'text/plain']], body: Buffer.from('ok').toString('base64') }, key) });
        return d.p_id;
      }
      if (fn === 'kads_motor_nueva_subida') {
        tickets.set(d.p_id, { ruta: d.p_ruta, metodo: d.p_metodo });
        return true;
      }
      if (fn === 'kads_motor_cancelar') return true;
      throw new Error(`rpc ${fn}`);
    },
    async tabla(t, q) {
      if (t === 'kads_motor_lider') return [{ vence: new Date(Date.now() + 60000).toISOString() }];
      if (t === 'kads_motor_pedidos') return [jobs.get(q.match(/id=eq\.([^&]+)/)[1])];
      return [];
    },
    async subirFirmado() {
      return 'https://almacen.invalid/subir';
    },
  };
  const fetcher = async (url, o = {}) => {
    const token = String(o.headers?.Authorization || '').replace('Bearer ', '');
    if (url.endsWith('/auth/v1/user')) return acceso.has(token) ? Response.json({ id: `id-${token}` }) : new Response('{}', { status: 401 });
    if (url.endsWith('/rpc/kads_mi_acceso')) return Response.json(acceso.get(token));
    throw new Error(url);
  };
  const srv = http.createServer(crearPuerta({ sb, key, origen, fetcher, dormir: async () => {}, estaticos: null }));
  await new Promise((ok) => srv.listen(0, '127.0.0.1', ok));
  const puerto = srv.address().port;
  const host = new URL(origen).host;
  const sesion = (nombre, rol, secciones) => {
    acceso.set(nombre, { rol, secciones });
    return `kads_sesion=${nombre}`;
  };
  const pDueno = sesion('dueno', 'owner', []);
  const pNada = sesion('nada', 'empleado', []);
  const pTodas = sesion('todas', 'empleado', [...IDS_SECCIONES]);
  const enPuerta = (ruta, o = {}) => crudo(puerto, ruta, { host, ...o, extra: { Origin: origen, ...(o.extra || {}) } });
  const subida = (galleta, ruta, metodo, endpoint = '/api/nube/subida') =>
    new Promise((ok, mal) => {
      const cuerpo = JSON.stringify({ ruta, metodo, bytes: 2000000 });
      const r = http.request({ host: '127.0.0.1', port: puerto, path: endpoint, method: 'POST', headers: { Host: host, Cookie: galleta, Origin: origen, 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(cuerpo) } }, (res) => {
        let t = '';
        res.on('data', (c) => (t += c));
        res.on('end', () => ok({ st: res.statusCode, texto: t }));
      });
      r.on('error', mal);
      r.end(cuerpo);
    });

  // la subida privada: por cada sección, ruta normal y 5 variantes
  for (const [seccion, metodo, ruta] of ESCRITURAS) {
    const conSolo = sesion(`solo-${seccion}`, 'empleado', [seccion]);
    const conResto = sesion(`resto-${seccion}`, 'empleado', IDS_SECCIONES.filter((x) => x !== seccion));
    check(`puerta ${seccion}: la ruta normal con la sección -> 200`, (await subida(conSolo, ruta, metodo)).st === 200);
    for (const v of [ruta, ...variantes(ruta)]) {
      const a = await subida(pNada, v, metodo);
      const b = await subida(conResto, v, metodo);
      check(`puerta ${seccion} ${metodo} ${v}: sin la sección -> 403`, a.st === 403 && b.st === 403, [a.st, b.st]);
      const s = await subida(conSolo, v, metodo);
      const d = await subida(pDueno, v, metodo);
      check(`puerta ${seccion} ${metodo} ${v}: con la sección y el dueño -> 200`, s.st === 200 && d.st === 200, [s.st, d.st]);
      const ultimo = [...tickets.values()].pop();
      check(`puerta ${seccion} ${v}: el ticket queda con la ruta normal`, ultimo?.ruta === (normalizarUrl(v).url), ultimo);
    }
  }
  // solo del dueño
  for (const [metodo, ruta] of [['POST', '/api/guardado/x'], ['POST', '/api/claves'], ['PUT', '/api/ajustes/x'], ['POST', '/api/acceso/usuarios'], ['POST', '/api/oficina/chat']]) {
    for (const v of [ruta, ...variantes(ruta)]) {
      const r = await subida(pTodas, v, metodo);
      check(`puerta solo dueño ${metodo} ${v}: con todas las secciones -> 403`, r.st === 403, r.st);
      check(`puerta solo dueño ${metodo} ${v}: el dueño -> 200`, (await subida(pDueno, v, metodo)).st === 200);
    }
  }
  // la subida misma en otras formas, y destinos que no valen
  for (const e of ['/API/nube/subida', '/api/nube/subida/', '/api/%6eube/subida', '//api/./nube/subida', '/Api/Nube/Subida']) {
    const r = await subida(pNada, '/api/productos/x', 'POST', e);
    check(`puerta ${e}: es la subida (403 sin sección, no se encola)`, r.st === 403, r.st);
    check(`puerta ${e}: con la sección responde 200`, (await subida(sesion('solo-productos', 'empleado', ['productos']), '/api/productos/x', 'POST', e)).st === 200);
  }
  for (const d of ['/API/Nube/otra', '/api/nube/otra/', '/%61pi/%6eube/x', '/api/%zz', 'api/x']) {
    const r = await subida(pDueno, d, 'POST');
    check(`puerta subida a ${d}: rechazada (400)`, r.st === 400, [r.st, r.texto.slice(0, 80)]);
  }

  // lo que se encola llega con la ruta normal; «actualizar» sigue siendo del dueño; lo libre sigue libre
  const antes = vistos.length;
  let r = await enPuerta('/API/Estilos/', { galleta: pTodas });
  check('puerta: con sesión, /API/Estilos/ se encola', r.st === 200 && vistos.length === antes + 1);
  check('puerta: lo encolado lleva la ruta con las partes fijas en minúscula y la barra final', vistos.at(-1).ruta === '/api/estilos/', vistos.at(-1));
  r = await enPuerta('/api/%65stilos/Id-AbC?Q=X', { galleta: pTodas });
  check('puerta: lo encolado conserva ids y consulta', vistos.at(-1).ruta === '/api/estilos/Id-AbC?Q=X', vistos.at(-1));
  for (const v of ['/api/estilos', ...variantes('/api/estilos')]) {
    const n = vistos.length;
    r = await enPuerta(v);
    check(`puerta sin sesión ${v}: 401, no se encola`, r.st === 401 && vistos.length === n, r.st);
  }
  for (const v of ['/api/actualizar/publica', ...variantes('/api/actualizar/publica')]) {
    const n = vistos.length;
    r = await enPuerta(v, { metodo: 'POST', galleta: pTodas });
    check(`puerta ${v}: quien no es dueño -> 403, no se encola`, r.st === 403 && vistos.length === n, [r.st, vistos.length - n]);
    r = await enPuerta(v, { metodo: 'POST', galleta: pDueno });
    check(`puerta ${v}: el dueño -> 409 «se actualiza sola» (D-075), no se encola`, r.st === 409 && vistos.length === n, [r.st, vistos.length - n]);
  }
  r = await enPuerta('/ENTRAR');
  check('puerta: /ENTRAR (libre) se atiende igual que /entrar', r.st === 200 && vistos.at(-1).ruta === '/entrar', [r.st, vistos.at(-1)]);
  // codificación inválida: 400 sin encolar
  for (const v of ['/api/%', '/api/%zz', '/api/%5Cestilos', '/api/%252e%252e/x', '/api/%C0%AF', '/api/%2e%2e/%2e%2e/x']) {
    for (const g of [undefined, pNada, pDueno]) {
      const n = vistos.length;
      r = await enPuerta(v, { galleta: g });
      check(`puerta ${v}: 400 sin encolar`, r.st === 400 && vistos.length === n, [r.st, vistos.length - n]);
    }
  }
  await new Promise((ok) => srv.close(ok));
}

async function cierre() {
  try {
    process.kill(-app.pid, 'SIGTERM');
  } catch {
    /* ya cerró */
  }
  supa.close();
  if (distPropia) fs.rmSync(dist, { recursive: true, force: true });
  fs.rmSync(path.join(RAIZ, 'temp', `_modo-prueba-${PUERTO}`), { recursive: true, force: true });
  if (fallas) console.log(`\n  Registro de la app: ${path.join(TMP, 'app.log')}`);
  else fs.rmSync(TMP, { recursive: true, force: true });
  console.log(`\n  ${pasan} bien, ${fallas} mal · ${Math.round((Date.now() - t0) / 1000)} s\n`);
  process.exit(fallas ? 1 : 0);
}

try {
  await pruebaApp();
  await pruebaPuerta();
} catch (e) {
  check(`la prueba terminó sin error: ${e?.stack || e}`, false);
} finally {
  await cierre();
}
