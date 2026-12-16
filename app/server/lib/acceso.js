// EL INGRESO CON CUENTA (2026-11-25a). Pedido: cuentas, dueño y aprobar a los demás en la app en un servidor.
// (2026-11-25b) Kads usa su PROPIO proyecto de Supabase: «el Centro de Control es una cosa y la app Kads es otra, no se
// debe mezclar nada». Los roles van en `kads_usuarios` (deploy/supabase-kads.sql).
//
// Solo se prende con KADS_SUPABASE_URL y KADS_SUPABASE_ANON (la clave anónima, la pública) en el servidor. Sin ellas
// (la app en tu Mac) todo queda como siempre: sin ingreso.
//
//   · el ingreso lo hace el servidor contra Supabase (/auth/v1/token) y guarda la sesión en dos cookies httpOnly;
//   · cada pedido se revisa: sesión válida (/auth/v1/user, en caché 60 s; si venció, se renueva sola) y su rol
//     (`kads_mi_rol()`, en caché 30 s). El correo de Google reservado puede reclamar el primer `owner`; los demás, `pendiente` hasta que el dueño
//     los apruebe en /usuarios. `pendiente` y `rechazado` no ven nada;
//   · CAMBIAR lo delicado (ajustes, claves, conexiones, actualizar, guardado, GitHub, conectar tiendas) es solo del
//     dueño, y lo revisa el servidor (no solo la pantalla). La lista y el cambio de roles los revisa además la base (funciones
//     security definer que exigen ser dueño).
//   · quedan afuera del ingreso, con su propia llave: el conector de Claude (/mcp/<clave>) y el botón de Chrome
//     (/api/inspiracion/importar, con su código de emparejamiento).
import { leerPase } from './landings/pase.js';
import crypto from 'node:crypto';
import fs from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import {RAIZ} from './rutas.js';
import { SECCIONES, IDS_SECCIONES,normalizarSecciones,entornoNube } from '../../compartido/permisos.js';
import { puedeSolicitud,negacionNube,permisosSinPreparar,SQL_PERMISOS,CODIGO_PERMISOS_SIN_PREPARAR,MENSAJE_PERMISOS_SIN_PREPARAR } from './permisos.js';
import { registrarGoogle,volverSeguro,origenAcceso } from './acceso-google.js';
import { leerDelEnv } from './claves.js';
import { DOMINIO, PUERTA } from './servidor.js';
import { anotarAdmin, avisarSolicitud, nombreAdmin } from './solicitudes.js';
import * as locales from './cuentas-locales.js';
import { CSS_FUENTES, ETIQUETAS_PRECARGA } from './fuentes-entrar.js';

// (2026-11-28d) También se prende desde Ajustes › Cuentas y accesos (lib/cuentas-config.js), que guarda las dos en el
// .env: en tu Mac el servidor no carga el .env en su entorno, así que aquí se lee aparte. Lo del entorno (systemd,
// Vercel) manda y no se cambia desde la app. Se aplica en vivo (recargarConfigAcceso), sin reiniciar.
let URL_SB = '';
let ANON = '';
let ORIGEN = null; // 'servidor' | 'ajustes' | null
// (2026-11-30b) CUENTAS LOCALES (lib/cuentas-locales.js): sin Supabase, con KADS_CUENTAS=local y KADS_CORREO_ADMIN
let MODO = null; // 'supabase' | 'local' | null
let ADMIN_LOCAL = '';
const limpiarUrl = (u) => String(u || '').trim().replace(/\/+$/, '');
export function recargarConfigAcceso() {
  const delServidor = Boolean(String(process.env.KADS_SUPABASE_URL || '').trim() && String(process.env.KADS_SUPABASE_ANON || '').trim());
  URL_SB = limpiarUrl(delServidor ? process.env.KADS_SUPABASE_URL : leerDelEnv('KADS_SUPABASE_URL'));
  ANON = String((delServidor ? process.env.KADS_SUPABASE_ANON : leerDelEnv('KADS_SUPABASE_ANON')) || '').trim();
  ORIGEN = URL_SB && ANON ? (delServidor ? 'servidor' : 'ajustes') : null;
  if (!ORIGEN) URL_SB = ANON = '';
  // cuentas locales: del entorno (un servidor) o del .env (Ajustes). Supabase del servidor manda sobre todo.
  const localServidor = String(process.env.KADS_CUENTAS || '').trim() === 'local' && String(process.env.KADS_CORREO_ADMIN || '').trim();
  const localAjustes = leerDelEnv('KADS_CUENTAS') === 'local' && leerDelEnv('KADS_CORREO_ADMIN');
  ADMIN_LOCAL = '';
  if (ORIGEN === 'servidor') MODO = 'supabase';
  else if (localServidor || localAjustes) {
    MODO = 'local';
    ORIGEN = localServidor ? 'servidor' : 'ajustes';
    ADMIN_LOCAL = String(localServidor ? process.env.KADS_CORREO_ADMIN : leerDelEnv('KADS_CORREO_ADMIN')).trim().toLowerCase();
    URL_SB = ANON = '';
  } else MODO = ORIGEN ? 'supabase' : null;
  usuarios?.clear?.();
  rolesCache?.clear?.();
}
export const accesoActivo = () => MODO === 'local' || Boolean(URL_SB && ANON);
export const modoAcceso = () => (accesoActivo() ? MODO : null);
export const correoAdminLocal = () => ADMIN_LOCAL;
locales.usarAdmin(() => ADMIN_LOCAL);
/** La clave pública en uso, SOLO para lib/cuentas-config.js (probar Supabase); nunca sale hacia el navegador. */
export const leerClaveAcceso = () => ANON;
/** De dónde sale la configuración ('servidor' | 'ajustes' | null) y la dirección (la clave nunca sale de aquí). */
export const configAcceso = () => ({ activo: accesoActivo(), modo: modoAcceso(), origen: ORIGEN, url: URL_SB || null, admin: ADMIN_LOCAL || null });

/**
 * (2026-11-28d) ¿Es la propia app en este computador? (no un servidor, ni un pedido que llega por un proxy). Solo así
 * /entrar ofrece «Apagar el ingreso en este computador», para no quedar afuera si Supabase falla.
 */
export function esLocal(req) {
  if (DOMINIO || PUERTA || process.env.KADS_URL_PUBLICA || process.env.KADS_BIND_HOST === '0.0.0.0') return false;
  if (req.headers['x-forwarded-for'] || req.headers['x-forwarded-host'] || req.headers.forwarded) return false;
  const host = String(req.headers.host || '').toLowerCase().replace(/:\d+$/, '');
  const ip = String(req.socket?.remoteAddress || '');
  return ['127.0.0.1', 'localhost'].includes(host) && /^(127\.|::1$|::ffff:127\.)/.test(ip);
}
const apagableAqui = (req) => ORIGEN === 'ajustes' && esLocal(req);

/**
 * (PRE-003) La dirección de quien pide, para contar sus intentos. Es la del socket, salvo que el pedido llegue por loopback
 * con el código de control de este arranque (KADS_CONTROL_MOTOR): solo entonces se cree la que trae `x-kads-ip`, que es la
 * que puso la puerta de la nube (o el proxy propio, con ese mismo código). Ninguna otra cabecera de dirección se cree nunca.
 * En un servidor (hay dominio, dirección pública o se escucha en todas las interfaces), lo que llega por loopback o por una red
 * privada (la de Docker, por ejemplo) es el proxy y no una persona: sin dirección creíble devuelve null y no se cuenta nada con ella.
 */
const LOOPBACK = new Set(['127.0.0.1', '::1', '::ffff:127.0.0.1']);
const sinMapeo = (ip) => String(ip || '').replace(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/i, '$1');
const enServidor = () => Boolean(DOMINIO || PUERTA || process.env.KADS_URL_PUBLICA || process.env.KADS_BIND_HOST === '0.0.0.0');
function esDeRedPropia(ip) {
  const t = String(ip || '').toLowerCase();
  if (net.isIPv4(t)) {
    const [a, b] = t.split('.').map(Number);
    return a === 127 || a === 10 || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || (a === 169 && b === 254) || (a === 100 && b >= 64 && b <= 127) || a === 0;
  }
  return t === '::1' || t === '::' || /^f[cd][0-9a-f]{2}:/.test(t) || /^fe[89ab][0-9a-f]:/.test(t);
}
function direccionDe(req) {
  const socket = String(req.socket?.remoteAddress || '');
  const esperado = Buffer.from(String(process.env.KADS_CONTROL_MOTOR || ''));
  const dado = req.headers?.['x-kads-control'];
  const ip = req.headers?.['x-kads-ip'];
  if (LOOPBACK.has(socket) && esperado.length === 64 && typeof dado === 'string' && Buffer.byteLength(dado) === 64 && crypto.timingSafeEqual(Buffer.from(dado), esperado) && typeof ip === 'string' && net.isIP(ip)) return sinMapeo(ip);
  if (enServidor() && (LOOPBACK.has(socket) || esDeRedPropia(sinMapeo(socket)))) return null;
  return sinMapeo(socket);
}
/** Responde 429 con el tiempo que falta (Retry-After en segundos; el texto, en minutos). */
const frenar = (res, r) => res.set({ 'Retry-After': String(r.segundos), 'Cache-Control': 'no-store' }).status(429).json({ error: r.error, codigo: r.codigo, minutos: r.minutos });

export const ROLES = ['owner', 'socio', 'empleado', 'pendiente', 'rechazado'];
const CON_ACCESO = new Set(['owner', 'socio', 'empleado']);

// lo que solo CAMBIA el dueño (leerlo, sí: la interfaz lo consulta al abrir, y nunca trae el valor de una clave):
// ajustes, claves, la IA conectada, actualizar, guardado, GitHub, el conector, Telegram y conectar o quitar tiendas
const SOLO_DUENO_ESCRIBIR = [/^\/api\/(ajustes|actualizar|claves|claude|ia|github|guardado|conector|telegram|_nube|anuncios-github|cuentas|flow)(\/|$)/, /^\/api\/shopify\/(tiendas|conexiones)(\/|$)/];
// lo que no pide ingreso: la página de entrar y sus pedidos
const LIBRES = [/^\/entrar$/, /^\/api\/acceso\/(entrar|registro|salir|apagar-local|codigo|verificar|google(?:\/callback)?)$/, /^\/kads-icono\.svg$/, /^\/favicon\.(ico|svg|png)$/, /^\/entrar-fuentes\/[\w.-]+\.woff2$/];

const C_SESION = 'kads_sesion';
const C_LOCAL = 'kads_local';
const C_REFRESCO = 'kads_refresco';

function cookies(req) {
  const out = {};
  for (const parte of String(req.headers.cookie || '').split(';')) {
    const i = parte.indexOf('=');
    if (i > 0)try{out[parte.slice(0, i).trim()] = decodeURIComponent(parte.slice(i + 1).trim());}catch{}
  }
  return out;
}
const segura = (req) => String(req.headers['x-forwarded-proto'] || '').includes('https') || req.secure;
function ponerCookies(req, res, s) {
  const base = `Path=/; HttpOnly; SameSite=Lax${segura(req) ? '; Secure' : ''}`;
  res.append('Set-Cookie', `${C_SESION}=${encodeURIComponent(s.access_token)}; ${base}; Max-Age=${60 * 60 * 24 * 30}`);
  res.append('Set-Cookie', `${C_REFRESCO}=${encodeURIComponent(s.refresh_token)}; ${base}; Max-Age=${60 * 60 * 24 * 30}`);
}
function borrarCookies(req, res) {
  const base = `Path=/; HttpOnly; SameSite=Lax${segura(req) ? '; Secure' : ''}; Max-Age=0`;
  res.append('Set-Cookie', `${C_SESION}=; ${base}`);
  res.append('Set-Cookie', `${C_REFRESCO}=; ${base}`);
  res.append('Set-Cookie', `${C_LOCAL}=; ${base}`);
}
function ponerCookieLocal(req, res, token) {
  res.append('Set-Cookie', `${C_LOCAL}=${encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=Lax${segura(req) ? '; Secure' : ''}; Max-Age=${60 * 60 * 24 * 30}`);
}

/**
 * (2026-11-30b) Con cuentas locales, en tu propio computador entras siempre como administrador (sin código), para no
 * quedar nunca afuera. Un pedido que llega por un proxy o un túnel nunca cuenta como «tu computador».
 */
const duenoAqui = (req) => MODO === 'local' && esLocal(req) && !req.headers['cf-connecting-ip'] && !req.headers['x-real-ip'] && !req.headers['true-client-ip'];
const sesionDueno = () => ({ usuario: { id: 'admin', correo: ADMIN_LOCAL }, rol: 'owner', nombre: nombreAdmin() || ADMIN_LOCAL, secciones: [], permisosPreparados: true, local: true });

async function sb(ruta, { metodo = 'GET', token = null, cuerpo } = {}) {
  const r = await fetch(`${URL_SB}${ruta}`, {
    method: metodo,
    headers: { apikey: ANON, ...(token ? {Authorization:`Bearer ${token}`} : {}), ...(cuerpo !== undefined ? { 'Content-Type': 'application/json' } : {}) },
    body: cuerpo !== undefined ? JSON.stringify(cuerpo) : undefined,
    signal: AbortSignal.timeout(15000),
  });
  const texto = await r.text();
  let datos = null;
  try {
    datos = texto ? JSON.parse(texto) : null;
  } catch {
    datos = { mensaje: texto.slice(0, 200) };
  }
  const espera = Number(r.headers.get('retry-after'));
  return { ok: r.ok, status: r.status, datos, espera: Number.isFinite(espera) && espera > 0 ? Math.min(Math.ceil(espera), 3600) : 0 };
}

const hashDe = (t) => crypto.createHash('sha256').update(String(t)).digest('hex');
const usuarios = new Map(); // hash(token) -> { usuario, hasta }
const rolesCache = new Map(); // id -> { rol, nombre, hasta }
recargarConfigAcceso();
const venceEn = (token) => {
  try {
    return JSON.parse(Buffer.from(String(token).split('.')[1], 'base64url').toString()).exp * 1000;
  } catch {
    return 0;
  }
};

async function usuarioDe(token) {
  if (!token) return null;
  if (venceEn(token) < Date.now() + 5000) return null;
  const h = hashDe(token);
  const c = usuarios.get(h);
  if (c && c.hasta > Date.now()) return c.usuario;
  const r = await sb('/auth/v1/user', { token });
  if (!r.ok || !r.datos?.id) return null;
  const usuario = { id: r.datos.id, correo: r.datos.email || '' };
  usuarios.set(h, { usuario, hasta: Date.now() + 60000 });
  if (usuarios.size > 500) usuarios.delete(usuarios.keys().next().value);
  return usuario;
}

// PRE-005: lo que la base contesta cuando algo NO existe (función, tabla o columna) frente a un fallo pasajero.
// Solo lo primero cuenta como «falta la migración»; un 5xx, un 429 o un corte de red nunca (se reintenta y nada se recuerda).
const SQL_CUENTAS = 'deploy/supabase-kads.sql';
const CODIGO_CUENTAS_SIN_PREPARAR = 'CUENTAS_SIN_PREPARAR';
const faltaEnBase = (r) => !r.ok && (r.status === 404 || ['PGRST202', 'PGRST205', '42883', '42P01', '42703'].includes(String(r.datos?.code || '')));
const errorCuentasSinPreparar = () => Object.assign(new Error(`Falta preparar la base de datos: corre ${SQL_CUENTAS} en Supabase.`), { status: 503, codigo: CODIGO_CUENTAS_SIN_PREPARAR });
/** Una llamada a la base que nunca lanza: un corte o un tiempo agotado vuelve como «no ok», sin detalles internos. */
const sbSeguro = (ruta, o) => sb(ruta, o).catch(() => ({ ok: false, status: 0, datos: null }));

/** Su rol en Kads; la base verifica la reserva del administrador y registra a los demás como pendientes. */
async function rolDe(usuario, token) {
  const c = rolesCache.get(usuario.id);
  if (c && c.hasta > Date.now()) return c;
  let r = await sbSeguro('/rest/v1/rpc/kads_mi_acceso', { metodo: 'POST', token, cuerpo: {} });
  // Falta la función o la columna de permisos (deploy/supabase-permisos-google.sql): el rol se lee con la función vieja, solo para
  // reconocer al dueño; quien no lo sea queda sin secciones (permisos.js lo cierra). Un fallo pasajero no llega aquí.
  const permisosPreparados = !faltaEnBase(r);
  if (!permisosPreparados) r = await sbSeguro('/rest/v1/rpc/kads_mi_rol', { metodo: 'POST', token, cuerpo: {} });
  const fila = Array.isArray(r.datos) ? r.datos[0] : r.datos;
  if (!r.ok || !fila?.rol) {
    // sin la tabla o la función de cuentas (deploy/supabase-kads.sql) nadie entra y se dice qué SQL falta
    if (faltaEnBase(r)) throw errorCuentasSinPreparar();
    const e = new Error('No pude leer tu rol en Supabase.');
    e.status = 503;
    throw e;
  }
  const v = { rol: fila.rol, nombre: fila.nombre || usuario.correo, secciones:normalizarSecciones(fila.secciones),permisosPreparados,hasta: Date.now() + 30000 };
  // (2026-11-29b) el nombre del administrador (para «tu solicitud le llegó a…») y el aviso de cada solicitud nueva
  if (fila.rol === 'owner') anotarAdmin(fila.nombre || usuario.correo);
  else if (fila.rol === 'pendiente') enlaceAdmin().then((e) => avisarSolicitud({ id: usuario.id, correo: usuario.correo, nombre: fila.nombre, correoAdmin: leerDelEnv('KADS_CORREO_ADMIN') || process.env.KADS_CORREO_ADMIN || null, enlace: `${e}/#/usuarios` })).catch(() => {});
  rolesCache.set(usuario.id, v);
  return v;
}

/** Con una sesión recién abierta: si faltan las cuentas en la base, el error que la entrada muestra; si no (o si el fallo es pasajero), null. */
async function cuentasSinPreparar(accessToken) {
  try {
    const usuario = await usuarioDe(accessToken);
    if (usuario) await rolDe(usuario, accessToken);
  } catch (e) {
    if (e.codigo === CODIGO_CUENTAS_SIN_PREPARAR) return e;
  }
  return null;
}

/** La sesión del pedido (renovándola si venció): { usuario, rol, nombre, token } | null. */
async function sesionDe(req, res) {
  const ck = cookies(req);
  if (MODO === 'local') {
    if (duenoAqui(req)) return sesionDueno();
    return locales.sesion(ck[C_LOCAL]);
  }
  let token = ck[C_SESION];
  let usuario = await usuarioDe(token);
  if (!usuario && ck[C_REFRESCO]) {
    const r = await sb('/auth/v1/token?grant_type=refresh_token', { metodo: 'POST', cuerpo: { refresh_token: ck[C_REFRESCO] } });
    if (r.ok && r.datos?.access_token) {
      ponerCookies(req, res, r.datos);
      token = r.datos.access_token;
      usuario = await usuarioDe(token);
    }
  }
  if (!usuario) return null;
  const { rol, nombre,secciones,permisosPreparados } = await rolDe(usuario, token);
  return { usuario, rol, nombre,secciones,permisosPreparados,token };
}

const esApi = (req) => req.path.startsWith('/api/') || req.path.startsWith('/archivos/');

/** El portero: va después del chequeo de host y antes de todas las rutas. */
export async function porteroAcceso(req, res, next) {
  if (!accesoActivo()) return next();
  if (LIBRES.some((r) => r.test(req.path)) || req.desdeExtension === true || req.path.startsWith('/mcp/')) return next();
  // (2026-12-14) una landing aislada no manda la cookie: sus archivos entran con el pase de esa landing (landings/pase.js)
  const pase = leerPase(req.url);
  if (pase && !pase.url) return res.status(404).end();
  if (pase && !pase.vale) return res.redirect(302, pase.url);
  if (pase && ['GET', 'HEAD'].includes(req.method)) {
    req.url = pase.url;
    req.conPase = true;
    res.set('Cache-Control', 'private, no-store');
    return next();
  }
  let s;
  try {
    s = await sesionDe(req, res);
  } catch (e) {
    return esApi(req) ? res.status(e.status || 503).json({ error: e.message, ...(e.codigo ? { codigo: e.codigo } : {}) }) : res.status(e.status || 503).type('html').send(pagina('Kads Studio', `<p>${esc(e.message)}</p>`, { req }));
  }
  if (!s) {
    if (esApi(req)) return res.status(401).json({ error: 'Tu sesión terminó: vuelve a entrar.', entrar: '/entrar' });
    return res.redirect(302, `/entrar?volver=${encodeURIComponent(req.originalUrl || '/')}`);
  }
  req.cuenta = s;
  if (req.path === '/api/acceso/yo') return next();
  if (!CON_ACCESO.has(s.rol)) {
    // (2026-11-29b) pendiente = su solicitud está enviada; rechazado = no se aprobó
    const admin = nombreAdmin();
    const rechazado = s.rol === 'rechazado';
    const msg = rechazado
      ? `${admin || 'El administrador'} no aprobó tu acceso a Kads Studio. Si crees que es un error, escríbele.`
      : `Tu solicitud para usar Kads Studio le llegó ${admin ? `a ${admin}` : 'al administrador'}. Cuando te apruebe y elija tus secciones, podrás entrar.`;
    if (esApi(req)) return res.status(403).json({ error: msg, solicitud: rechazado ? 'rechazada' : 'enviada' });
    return res.status(403).type('html').send(pagina(rechazado ? 'Solicitud no aprobada' : 'Solicitud enviada', `<p>${esc(msg)}</p>${rechazado ? '' : '<p class="suave">Te puede tomar un rato. Esta página se revisa sola: cuando te apruebe, entras sin hacer nada.</p><a class="google" href="/">Revisar de nuevo</a>'}<p class="suave">Entraste como ${esc(s.usuario.correo)}.</p><form method="post" action="/api/acceso/salir"><button class="sec">Salir</button></form>${ESPERA}`));
  }
  // PRE-005: sin la migración de permisos, quien no es dueño no entra a ninguna sección (el dueño sí: se reconoce por su rol)
  if (permisosSinPreparar(s, req.path, req.method)) {
    if (esApi(req) || req.path.startsWith('/landing/')) return res.status(403).json({ error: MENSAJE_PERMISOS_SIN_PREPARAR, codigo: CODIGO_PERMISOS_SIN_PREPARAR });
    return res.status(403).type('html').send(pagina('Falta preparar la base', `<p>${esc(MENSAJE_PERMISOS_SIN_PREPARAR)}</p><form method="post" action="/api/acceso/salir"><button class="sec">Salir</button></form>`));
  }
  // NUBE-012 y NUBE-014: en la nube, lo de una etapa posterior se niega a todos (también al dueño) y la IA de textos es solo del dueño.
  // En la Mac, en un servidor propio y en las copias instaladas no hace nada (sin KADS_NUBE ni VERCEL).
  const deNube = negacionNube(s, req.path, req.method);
  if (deNube) {
    if (esApi(req) || req.path.startsWith('/landing/')) return res.status(deNube.status).json({ error: deNube.error, codigo: deNube.codigo });
    return res.status(deNube.status).type('html').send(pagina('Acceso restringido', `<p>${esc(deNube.error)}</p><a href="/">Volver a mis secciones</a>`));
  }
  if (s.rol !== 'owner') {
    const escribe = !['GET', 'HEAD', 'OPTIONS'].includes(req.method);
    if ((escribe && SOLO_DUENO_ESCRIBIR.some((r) => r.test(req.path))) || req.path.startsWith('/api/acceso/usuarios') || req.path === '/usuarios') {
      if (esApi(req)) return res.status(403).json({ error: 'Esto solo lo puede hacer el dueño de la cuenta.' });
      return res.status(403).type('html').send(pagina('Solo el dueño', '<p>Esto solo lo puede hacer el dueño de la cuenta.</p><p><a href="/">Volver a la app</a></p>'));
    }
  }
  if(!puedeSolicitud(s,req.path,req.method)){const error='No tienes permiso para esta sección. Pide acceso al administrador.';return esApi(req) || req.path.startsWith('/landing/')?res.status(403).json({error}):res.status(403).type('html').send(pagina('Acceso restringido',`<p>${error}</p><a href="/">Volver a mis secciones</a>`));}
  res.set('Cache-Control','private, no-store');
  next();
}

// (2026-11-30b) la página de espera se revisa sola cada 10 s: cuando el administrador aprueba, entra a la app
const ESPERA = `<script>setInterval(async()=>{try{const r=await fetch('/api/acceso/yo',{cache:'no-store'});const d=await r.json();if(['owner','socio','empleado'].includes(d.rol))location.replace('/');}catch{}},10000);</script>`;

// ---------------------------------------------------------------- las páginas (sin la interfaz: se ven sin sesión)
const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
function pagina(titulo, cuerpo, { req = null } = {}) {
  // (2026-11-28d; 2026-12-02 fase 4 del rediseño) con la marca de la app, «Corte»: negro, blanco y lima, esquinas de
  // 2-4 px y el logo de Kads, en oscuro o claro según el computador (antes: rosa de la «Ciudad creativa»)
  // (2026-12-02) con sus letras de verdad, servidas por la app (lib/fuentes-entrar.js)
  // (2026-12-04 marca Gala) grafito, marfil y oro viejo; Bodoni Moda solo en el título y Jost en todo lo demás
  const apagar = req && apagableAqui(req)
    ? `<form class="local" method="post" action="/api/acceso/apagar-local" onsubmit="return confirm('¿Apagar el ingreso con cuenta en este computador? La app vuelve a abrir sin pedir cuenta.')"><p class="suave">¿No puedes entrar? Esto solo aparece en tu propio computador.</p><button class="sec">Apagar el ingreso en este computador</button></form>`
    : '';
  return `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(titulo)} · Kads Studio</title><link rel="icon" href="/kads-icono.svg">${ETIQUETAS_PRECARGA}
<style>${CSS_FUENTES}
:root{--bg:#121214;--fg:#f3eee3;--suave:#bdb6a8;--linea:rgba(240,230,210,.14);--acento:#c9a66b;--acento-hover:#d8b77f;--acento-texto:#d4b47c;--sobre:#16161a;--tarjeta:#18181b;--campo:#1f1f23;--error:#f2716a;color-scheme:dark}
@media (prefers-color-scheme:light){:root{--bg:#fffdf8;--fg:#16161a;--suave:#4a463f;--linea:rgba(22,22,26,.15);--acento:#8a6a35;--acento-hover:#765a2c;--acento-texto:#8a6a35;--sobre:#fffdf8;--tarjeta:#fffefb;--campo:#f4efe4;--error:#b3261e;color-scheme:light}}
*{box-sizing:border-box}body{margin:0;min-height:100vh;display:grid;grid-template-columns:minmax(0,1fr);place-items:center;background:var(--bg);color:var(--fg);font:15px/1.5 'Jost Variable',Jost,system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;padding:24px 16px}
main{min-width:0;overflow-wrap:anywhere;width:100%;max-width:420px;background:var(--tarjeta);border:1px solid var(--linea);border-top:1px solid var(--acento);border-radius:0;padding:32px 28px}
.marca{display:flex;align-items:center;gap:12px;margin-bottom:20px}.marca img{width:40px;height:40px;border-radius:0}.marca span{font-weight:600;font-size:13px;letter-spacing:.16em;text-transform:uppercase}.marca span b{color:var(--acento-texto);font-weight:600}
h1{font-family:'Bodoni Moda Variable','Bodoni Moda',Didot,'Times New Roman',serif;font-size:30px;font-weight:500;letter-spacing:-.01em;line-height:1.1;margin:0}.suave{color:var(--suave);font-size:14px}
label{display:grid;gap:6px;margin-top:14px;font-size:14px;font-weight:600}input,select{font:inherit;min-height:44px;padding:10px 12px;border:1px solid var(--linea);border-radius:0;background:var(--campo);color:var(--fg)}input:focus,select:focus,button:focus-visible,.google:focus-visible{outline:2px solid var(--acento);outline-offset:2px}
button,.google{font:600 14px/1 inherit;font-family:inherit;margin-top:18px;width:100%;min-height:44px;padding:13px;border:0;border-radius:0;background:var(--acento);color:var(--sobre);cursor:pointer;transition:background .15s}
button:hover,.google:hover{background:var(--acento-hover)}button.sec{background:transparent;color:var(--fg);border:1px solid var(--linea);margin-top:8px}button.sec:hover{background:var(--campo)}a{color:var(--acento-texto)}
.google{display:flex;align-items:center;justify-content:center;gap:10px;text-decoration:none}.google svg{flex:none;background:#fff;border-radius:50%;padding:2px}
.o{display:flex;align-items:center;gap:10px;margin:20px 0 0;color:var(--suave);font-size:13px}.o::before,.o::after{content:'';flex:1;height:1px;background:var(--linea)}
.error{color:var(--error);font-size:14px;min-height:1.2em;margin:10px 0 0}.local{margin-top:24px;padding-top:14px;border-top:1px solid var(--linea)}
@media (prefers-reduced-motion:reduce){*{transition:none!important}}</style></head>
<body><main><div class="marca"><img src="/kads-icono.svg" alt=""><span>Kads <b>Studio</b></span></div><h1>${esc(titulo)}</h1>${cuerpo}${apagar}</main></body></html>`;
}

const LOGO_GOOGLE = '<svg width="20" height="20" viewBox="0 0 48 48" aria-hidden="true"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3 0 5.8 1.1 7.9 3l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3 0 5.8 1.1 7.9 3l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg>';

const PAGINA_ENTRAR = (volver, req = null) =>
  pagina(
    'Entra a tu cuenta',
    `<p class="suave">Entra con Google o con tu correo. Si eres nuevo, el administrador aprueba tu acceso.</p>
<a class="google" href="/api/acceso/google?volver=${encodeURIComponent(volver)}">${LOGO_GOOGLE}<span>Continuar con Google</span></a><p class="o">o con tu correo</p>
<form id="f"><div id="soloRegistro" hidden><label>Nombre<input id="nombre" autocomplete="name"></label></div>
<label>Correo<input id="correo" type="email" autocomplete="email" required></label>
<label>Clave<input id="clave" type="password" autocomplete="current-password" required minlength="6"></label>
<p class="error" id="err" role="alert"></p><button class="sec" id="b">Entrar</button><button type="button" class="sec" id="cambiar">No tengo cuenta: crear una</button></form>
<script>
let registro=false;const $=(i)=>document.getElementById(i);
$('cambiar').onclick=()=>{registro=!registro;$('soloRegistro').hidden=!registro;$('b').textContent=registro?'Crear mi cuenta':'Entrar';$('cambiar').textContent=registro?'Ya tengo cuenta: entrar':'No tengo cuenta: crear una';$('err').textContent='';};
$('f').onsubmit=async(e)=>{e.preventDefault();$('err').textContent='';$('b').disabled=true;
try{const r=await fetch('/api/acceso/'+(registro?'registro':'entrar'),{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({nombre:$('nombre').value,correo:$('correo').value,clave:$('clave').value})});
const d=await r.json().catch(()=>({}));if(!r.ok){$('err').textContent=d.error||'No se pudo.';return;}
if(d.aviso){$('err').textContent=d.aviso;return;}location.href=${JSON.stringify(volver).replace(/</g,'\\u003c')};}
catch{$('err').textContent='Sin conexión con la app.';}finally{$('b').disabled=false;}};
</script>`,
    { req },
  );

// (2026-11-30b) cuentas locales: sin clave, con un código que llega al correo
const PAGINA_ENTRAR_LOCAL = (volver, req = null) =>
  pagina(
    'Entra a Kads Studio',
    `<p class="suave">Te llega un código a tu correo para entrar. Si es tu primera vez, el administrador aprueba tu acceso.</p>
<form id="f1"><label>Tu nombre<input id="nombre" autocomplete="name" maxlength="80"></label>
<label>Tu correo<input id="correo" type="email" autocomplete="email" required maxlength="160"></label>
<p class="error" id="err1" role="alert"></p><button id="b1">Enviarme el código</button></form>
<form id="f2" hidden><p class="suave" id="donde"></p><label>El código (6 números)<input id="codigo" inputmode="numeric" autocomplete="one-time-code" pattern="[0-9 ]{6,7}" maxlength="7" required></label>
<p class="error" id="err2" role="alert"></p><button id="b2">Entrar</button><button type="button" class="sec" id="otro">Usar otro correo o pedir otro código</button></form>
<script>
const $=(i)=>document.getElementById(i);const post=(u,b)=>fetch(u,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(b)}).then(async r=>({ok:r.ok,d:await r.json().catch(()=>({}))}));
$('f1').onsubmit=async(e)=>{e.preventDefault();$('err1').textContent='';$('b1').disabled=true;
try{const {ok,d}=await post('/api/acceso/codigo',{nombre:$('nombre').value,correo:$('correo').value});if(!ok){$('err1').textContent=d.error||'No se pudo.';return;}
$('f1').hidden=true;$('f2').hidden=false;$('donde').textContent='Te mandé un código a '+$('correo').value.trim()+'. Revisa también «Spam» o «Promociones».';$('codigo').focus();}
catch{$('err1').textContent='Sin conexión con la app.';}finally{$('b1').disabled=false;}};
$('f2').onsubmit=async(e)=>{e.preventDefault();$('err2').textContent='';$('b2').disabled=true;
try{const {ok,d}=await post('/api/acceso/verificar',{correo:$('correo').value,codigo:$('codigo').value});if(!ok){$('err2').textContent=d.error||'No se pudo.';return;}
location.href=${JSON.stringify(volver).replace(/</g, '\\u003c')};}catch{$('err2').textContent='Sin conexión con la app.';}finally{$('b2').disabled=false;}};
$('otro').onclick=()=>{$('f2').hidden=true;$('f1').hidden=false;$('codigo').value='';$('err2').textContent='';};
</script>`,
    { req },
  );

/** La dirección de Kads con la que llegó la persona (para el botón del correo), o null si no se puede saber bien. */
function origenDe(req) {
  try {
    return origenAcceso(req);
  } catch {
    const host = String(req.headers['x-forwarded-host'] || req.headers.host || '').split(',')[0].trim();
    const proto = String(req.headers['x-forwarded-proto'] || (req.secure ? 'https' : 'http')).split(',')[0].trim();
    return /^[a-z0-9.\-:[\]]{1,200}$/i.test(host) && /^https?$/.test(proto) ? `${proto}://${host}` : null;
  }
}
/** El enlace para el administrador: la dirección pública si la hay; si no, la app en su propio computador. */
async function enlaceAdmin() {
  if (process.env.KADS_URL_PUBLICA) return String(process.env.KADS_URL_PUBLICA).replace(/\/+$/, '');
  if (PUERTA) return `https://${PUERTA}`;
  if (DOMINIO) return `https://${DOMINIO}`;
  const { PUERTO } = await import('./rutas.js');
  return `http://127.0.0.1:${PUERTO}`;
}

/** Las rutas del ingreso (rutas/acceso.js). */
export function rutasAcceso(appBase, json) {
  // (2026-11-28d) las rutas quedan registradas siempre y responden solo con el ingreso prendido (se prende o apaga en
  // vivo desde Ajustes › Cuentas y accesos)
  const activo = (req, res, next) => (accesoActivo() ? next() : esApi(req) ? res.status(404).json({ error: 'El ingreso con cuenta está apagado.' }) : res.redirect(302, '/'));
  const app = Object.fromEntries(['get', 'post', 'put', 'delete'].map((m) => [m, (ruta, ...h) => appBase[m](ruta, activo, ...h)]));
  appBase.get('/api/acceso/yo', (req, res, next) => (accesoActivo() ? next() : res.json({ activo: false })));
  // la salida de emergencia en tu propio computador: apaga el ingreso guardado desde Ajustes (nunca el de un servidor)
  appBase.post('/api/acceso/apagar-local', async (req, res) => {
    if (!apagableAqui(req)) return res.status(403).json({ error: 'Esto solo se puede hacer en la app de tu propio computador.' });
    const { apagarCuentas } = await import('./cuentas-config.js');
    await apagarCuentas(req);
    borrarCookies(req, res);
    if (String(req.headers.accept || '').includes('text/html') || req.is('application/x-www-form-urlencoded')) return res.redirect(303, '/');
    res.json({ ok: true });
  });
  registrarGoogle(app,{url:()=>URL_SB,sb,ponerCookies,pagina});
  app.get('/entrar', (req, res) => {
    const volver = volverSeguro(req.query.volver);
    if (duenoAqui(req)) return res.redirect(302, volver);
    res.set('Cache-Control', 'no-store').type('html').send((MODO === 'local' ? PAGINA_ENTRAR_LOCAL : PAGINA_ENTRAR)(volver, req));
  });
  // (2026-11-30b) cuentas locales: pedir el código y entrar con él
  const soloLocal = (req, res, next) => (MODO === 'local' ? next() : res.status(404).json({ error: 'Aquí se entra con tu cuenta de Supabase.' }));
  app.post('/api/acceso/codigo', soloLocal, json, async (req, res) => {
    const r = await locales.pedirCodigo({ nombre: req.body?.nombre, correo: req.body?.correo, ip: direccionDe(req), origen: origenDe(req) });
    if (r.codigo === locales.CODIGO_DEMASIADOS_INTENTOS) return frenar(res, r);
    res.set('Cache-Control', 'no-store').status(r.ok ? 200 : r.status || 400).json(r.ok ? { ok: true } : { error: r.error });
  });
  app.post('/api/acceso/verificar', soloLocal, json, async (req, res) => {
    const r = await locales.verificarCodigo({ correo: req.body?.correo, codigo: req.body?.codigo, ip: direccionDe(req) });
    if (r.codigo === locales.CODIGO_DEMASIADOS_INTENTOS) return frenar(res, r);
    if (!r.ok) return res.status(r.status || 401).json({ error: r.error });
    ponerCookieLocal(req, res, r.token);
    // la persona nueva queda pendiente: esa es su solicitud (te llega por correo y en el chat, una sola vez)
    if (r.usuario.rol === 'pendiente') avisarSolicitud({ id: r.usuario.id, correo: r.usuario.correo, nombre: r.usuario.nombre, correoAdmin: ADMIN_LOCAL, enlace: `${await enlaceAdmin()}/#/usuarios` }).catch(() => {});
    if (r.usuario.rol === 'owner') anotarAdmin(r.usuario.nombre);
    res.set('Cache-Control', 'no-store').json({ ok: true, rol: r.usuario.rol });
  });
  app.post('/api/acceso/entrar', json, async (req, res) => {
    if (MODO === 'local') return res.status(400).json({ error: 'Aquí se entra con un código que llega a tu correo.' });
    const correo = String(req.body?.correo || '').trim().toLowerCase();
    const clave = String(req.body?.clave || '');
    if (!correo || !clave) return res.status(400).json({ error: 'Escribe tu correo y tu clave.' });
    const direccion = direccionDe(req);
    const limite = locales.limitarIntento({ correo, direccion });
    if (!limite.ok) return frenar(res, limite);
    const r = await sb('/auth/v1/token?grant_type=password', { metodo: 'POST', cuerpo: { email: correo, password: clave } });
    if (r.status === 429) {
      // Supabase también frena: se dice igual que el límite propio, no como una clave incorrecta
      const segundos = r.espera || 60;
      const minutos = Math.max(1, Math.ceil(segundos / 60));
      return frenar(res, { segundos, minutos, codigo: 'DEMASIADOS_INTENTOS', error: `Demasiados intentos. Prueba de nuevo en ${minutos} ${minutos === 1 ? 'minuto' : 'minutos'}.` });
    }
    if (!r.ok || !r.datos?.access_token) return res.status(401).json({ error: /confirm/i.test(JSON.stringify(r.datos || '')) ? 'Confirma tu correo primero (revisa tu bandeja).' : 'Correo o clave incorrectos.' });
    const sinCuentas = await cuentasSinPreparar(r.datos.access_token);
    if (sinCuentas) return res.status(503).json({ error: sinCuentas.message, codigo: sinCuentas.codigo }); // nadie entra: no se guarda la sesión
    ponerCookies(req, res, r.datos);
    locales.ingresoCorrecto({ correo, direccion }); // entró bien: su pareja vuelve a empezar (la dirección, no)
    res.json({ ok: true });
  });
  app.post('/api/acceso/registro', json, async (req, res) => {
    if (MODO === 'local') return res.status(400).json({ error: 'Aquí se entra con un código que llega a tu correo.' });
    const correo = String(req.body?.correo || '').trim().toLowerCase();
    const clave = String(req.body?.clave || '');
    const nombre = String(req.body?.nombre || '').trim().slice(0, 80);
    if (!nombre || !correo || clave.length < 6) return res.status(400).json({ error: 'Escribe tu nombre, tu correo y una clave de al menos 6 letras.' });
    const limite = locales.limitarIntento({ correo, direccion: direccionDe(req) });
    if (!limite.ok) return frenar(res, limite);
    const r = await sb('/auth/v1/signup', { metodo: 'POST', cuerpo: { email: correo, password: clave, data: { nombre } } });
    if (!r.ok) return res.status(400).json({ error: /registered|exists/i.test(JSON.stringify(r.datos || '')) ? 'Ese correo ya tiene cuenta: usa «Entrar».' : 'No pude crear la cuenta.' });
    if (!r.datos?.access_token) return res.json({ ok: true, aviso: 'Listo. Confirma tu correo (revisa tu bandeja) y después entra.' });
    const sinCuentas = await cuentasSinPreparar(r.datos.access_token);
    if (sinCuentas) return res.status(503).json({ error: sinCuentas.message, codigo: sinCuentas.codigo });
    ponerCookies(req, res, r.datos);
    res.json({ ok: true });
  });
  app.post('/api/acceso/salir', async (req, res) => {
    const t = cookies(req)[C_SESION];
    if (MODO === 'local') locales.cerrarSesion(cookies(req)[C_LOCAL]);
    else if (t) await sb('/auth/v1/logout', { metodo: 'POST', token: t }).catch(() => {});
    borrarCookies(req, res);
    if (String(req.headers.accept || '').includes('text/html') || req.is('application/x-www-form-urlencoded')) return res.redirect(303, '/entrar');
    res.json({ ok: true });
  });
  app.get('/api/acceso/yo', (req, res) => {
    const s = req.cuenta;
    res.set('Cache-Control', 'no-store').json({ activo: true, modo: MODO, correo: s?.usuario?.correo || null, nombre: s?.nombre || null, rol: s?.rol || null,secciones:s?.secciones || [],permisosPreparados:s?.permisosPreparados,...(entornoNube().nube?{etapa:entornoNube().etapa}:{}) });
  });
  appBase.get('/api/acceso/permisos.sql',(req,res)=>res.type('application/sql').attachment('kads-permisos.sql').send(['supabase-kads.sql','supabase-permisos-google.sql'].map(f=>fs.readFileSync(path.join(RAIZ,'deploy',f),'utf8')).join('\n\n')));
  app.get('/api/acceso/configuracion',async(req,res)=>{if(MODO==='local')return res.json({modo:'local',googleHabilitado:false});const r=await sb('/auth/v1/settings').catch(()=>({}));res.json({callback:`${origenAcceso(req)}/api/acceso/google/callback`,googleHabilitado:r.datos?.external?.google===true});});
  // (2026-11-28d) el panel de Usuarios ahora es una pantalla de la app (pantallas/usuarios)
  app.get('/usuarios', (req, res) => res.redirect(302, '/#/usuarios'));
  // (2026-11-30b) cuentas locales: la lista, el CSV y quitar
  app.get('/api/acceso/usuarios.csv', (req, res) => {
    if (MODO !== 'local') return res.status(404).json({ error: 'El CSV es de las cuentas locales.' });
    res.set('Cache-Control', 'no-store').type('text/csv; charset=utf-8').attachment('kads-usuarios.csv').send(locales.csv());
  });
  app.delete('/api/acceso/usuarios/:id', (req, res) => {
    if (MODO !== 'local') return res.status(404).json({ error: 'Con Supabase, quita a la persona desde Supabase.' });
    const r = locales.quitar(req.params.id);
    res.status(r.ok ? 200 : r.status || 400).json(r.ok ? { ok: true } : { error: r.error });
  });
  app.get('/api/acceso/usuarios', async (req, res) => {
    if (MODO === 'local') return res.set('Cache-Control', 'no-store').json({ usuarios: locales.listar(), permisosPreparados: true, secciones: SECCIONES, modo: 'local' });
    let r = await sbSeguro('/rest/v1/rpc/kads_lista_accesos', { metodo: 'POST', token: req.cuenta.token, cuerpo: {} });
    const permisosPreparados=!faltaEnBase(r);if(!permisosPreparados)r=await sbSeguro('/rest/v1/rpc/kads_lista_usuarios',{metodo:'POST',token:req.cuenta.token,cuerpo:{}});
    if (!r.ok) return res.status(r.status === 403 ? 403 : 502).json({ error: 'No pude leer los usuarios en Supabase.' });
    res.json({ usuarios: r.datos || [],permisosPreparados,secciones:SECCIONES,...(permisosPreparados?{}:{falta:SQL_PERMISOS,codigo:CODIGO_PERMISOS_SIN_PREPARAR}) });
  });
  app.put('/api/acceso/usuarios/:id', json, async (req, res) => {
    const rol = String(req.body?.rol || '');
    if (!['socio', 'empleado', 'pendiente', 'rechazado'].includes(rol)) return res.status(400).json({ error: 'Ese rol no existe.' });
    const secciones=req.body?.secciones;
    if(secciones!==undefined && (!Array.isArray(secciones) || secciones.some(s=>!IDS_SECCIONES.includes(s))))return res.status(400).json({error:'Elige solo secciones válidas.'});
    if (MODO === 'local') {
      const r = await locales.cambiar(req.params.id, { rol, secciones }, { enlace: await enlaceAdmin() });
      return res.status(r.ok ? 200 : r.status || 400).json(r.ok ? { ok: true, correo: r.correo } : { error: r.error });
    }
    const r = await sb(`/rest/v1/rpc/${secciones===undefined?'kads_cambiar_rol':'kads_cambiar_acceso'}`, { metodo: 'POST', token: req.cuenta.token, cuerpo: { p_usuario: req.params.id, p_rol: rol,...(secciones===undefined?{}:{p_secciones:normalizarSecciones(secciones)}) } });
    if (!r.ok) return faltaEnBase(r) ? res.status(503).json({ error: MENSAJE_PERMISOS_SIN_PREPARAR, codigo: CODIGO_PERMISOS_SIN_PREPARAR }) : res.status(400).json({ error: r.datos?.message || 'No se pudo guardar el acceso.' });
    rolesCache.delete(req.params.id);
    res.json({ ok: true });
  });
}

export const _paraPruebas = { cookies, venceEn,PAGINA_ENTRAR,direccionDe };
