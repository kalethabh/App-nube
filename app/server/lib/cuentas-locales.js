// (2026-11-30b) CUENTAS LOCALES: el ingreso con cuenta SIN Supabase. Pedido: «una base local mientras tanto, ya que no
// son más de 10 personas». Todo vive en un archivo del mismo equipo (temp/_cuentas/usuarios.json, fuera de git; en una
// app de prueba, en su carpeta de modo prueba). Se entra SIN clave: la persona escribe su nombre y su correo y le llega
// un código de 6 números (con tu Gmail, lib/correo.js). Si es nueva queda «pendiente»: esa es su solicitud, y te llega
// el aviso por correo y en el chat (lib/solicitudes.js). Tú la apruebas y eliges sus secciones en Usuarios; le llega un
// correo y su pantalla de espera entra sola.
//
//   pedirCodigo({ nombre, correo, ip, origen })     -> { ok } | { ok:false, status, error }
//   verificarCodigo({ correo, codigo, ip })         -> { ok, token, usuario } | { ok:false, status, error }
//   limitarIntento({ correo, direccion }) · ingresoCorrecto(...): el límite de intentos POR PERSONA (PRE-003), también para entrar con clave
//   sesion(token)                                   -> { usuario:{ id, correo }, rol, nombre, secciones } | null
//   cerrarSesion(token)
//   listar() · cambiar(id, { rol, secciones }) · quitar(id) · csv()
//   rolDelAdmin(): el correo del administrador (KADS_CORREO_ADMIN) entra siempre como «owner»
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import net from 'node:net';
import { TEMP, PUERTO_DE_PRUEBA } from './rutas.js';
import { SECCIONES, normalizarSecciones } from '../../compartido/permisos.js';
import { CORREO_VALIDO, enviarCorreo } from './correo.js';

const DIR = PUERTO_DE_PRUEBA ? path.join(TEMP, `_modo-prueba-${PUERTO_DE_PRUEBA}`, 'cuentas') : path.join(TEMP, '_cuentas');
const ARCHIVO = path.join(DIR, 'usuarios.json');
const MIN = 60000;
const VIDA_CODIGO = 10 * MIN;
const INTENTOS = 5;
const CODIGOS_POR_VENTANA = 3;
const INTENTOS_POR_PAREJA = 10; // correo + dirección, en la ventana (masterplan/seguridad.md › Límites de uso)
const INTENTOS_POR_DIRECCION = 30;
// Tope por correo, desde cualquier dirección: lo normal de una persona es 3 códigos cada 15 minutos (12 por hora como mucho),
// así que 20 por hora no la toca nunca; y para dejar a alguien sin código haría falta pedir 20 veces en una hora, cada vez desde
// otra dirección (cada dirección ya está limitada a 30 intentos y cada pareja a 3 códigos). Frena el correo masivo a un buzón ajeno.
const CODIGOS_POR_CORREO_Y_HORA = 20;
const HORA = 60 * MIN;
const TOPE_CONTADORES = 5000; // entradas por contador: la memoria no crece sin límite
export const CODIGO_DEMASIADOS_INTENTOS = 'DEMASIADOS_INTENTOS';
const VENTANA = 15 * MIN;
const VIDA_SESION = 30 * 24 * 60 * MIN;
const TOPE_USUARIOS = 200;
export const ROLES_LOCALES = ['owner', 'socio', 'empleado', 'pendiente', 'rechazado'];

const hash = (t) => crypto.createHash('sha256').update(String(t)).digest('hex');
let reloj = Date.now;
const ahora = () => reloj();
/** Solo para las pruebas: un reloj simulado (sin argumento vuelve al de verdad). */
export function usarReloj(fn) {
  reloj = typeof fn === 'function' ? fn : Date.now;
}
const limpio = (t, n = 80) => String(t ?? '').replace(/[\u0000-\u001f\u007f<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n);
const correoLimpio = (c) => String(c || '').trim().toLowerCase().slice(0, 160);

let adminCorreo = () => '';
/** lib/acceso.js le dice cuál es el correo del administrador (del .env o del entorno). */
export function usarAdmin(fn) {
  adminCorreo = () => correoLimpio(fn());
}
const esAdmin = (correo) => Boolean(adminCorreo()) && correoLimpio(correo) === adminCorreo();

function leer() {
  try {
    const d = JSON.parse(fs.readFileSync(ARCHIVO, 'utf8'));
    return {
      usuarios: Array.isArray(d.usuarios) ? d.usuarios : [],
      sesiones: Array.isArray(d.sesiones) ? d.sesiones : [],
      codigos: Array.isArray(d.codigos) ? d.codigos : [],
    };
  } catch {
    return { usuarios: [], sesiones: [], codigos: [] };
  }
}
function guardar(d) {
  fs.mkdirSync(DIR, { recursive: true });
  const t = ahora();
  const limpioD = {
    usuarios: d.usuarios.slice(-TOPE_USUARIOS),
    sesiones: d.sesiones.filter((s) => s.vence > t).slice(-500),
    codigos: d.codigos.filter((c) => c.vence > t).slice(-300),
  };
  const tmp = `${ARCHIVO}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(limpioD, null, 2), { mode: 0o600 });
  fs.renameSync(tmp, ARCHIVO);
}

// ---------------------------------------------------------------- el límite de intentos POR PERSONA (PRE-003)
// Dos contadores en memoria, con ventana deslizante de 15 minutos: la PAREJA correo + dirección (10) y la DIRECCIÓN sola (30).
// Nunca se cuenta por correo solo: así nadie bloquea a otra persona escribiendo su correo. La dirección de IPv6 se cuenta por
// bloque /64. Un intento frenado no se anota (no alarga la espera). Cada contador tiene tope y se limpia solo.
const parejas = new Map(); // `${correo}|${bloque}` -> [momentos]
const direcciones = new Map(); // bloque -> [momentos]
const envios = new Map(); // `${correo}|${bloque}` -> [momentos]: los códigos que se mandan por correo
const enviosPorCorreo = new Map(); // correo -> [momentos], en la última hora
let ultimaLimpieza = 0;

function gruposIPv6(t) {
  let texto = t;
  const cola = texto.slice(texto.lastIndexOf(':') + 1);
  if (cola.includes('.')) {
    const [a, b, c, d] = cola.split('.').map(Number);
    texto = `${texto.slice(0, texto.lastIndexOf(':') + 1)}${((a << 8) | b).toString(16)}:${((c << 8) | d).toString(16)}`;
  }
  const [izq, der] = texto.split('::');
  const l = izq ? izq.split(':') : [];
  const r = der ? der.split(':') : [];
  return [...l, ...Array(der === undefined ? 0 : 8 - l.length - r.length).fill('0'), ...r].map((g) => parseInt(g, 16));
}
/** La «dirección» que se cuenta: una IPv4 tal cual, una IPv6 por su bloque /64; cualquier otra cosa, un solo cubo común. */
export function bloqueDeDireccion(ip) {
  const t = String(ip ?? '').trim().toLowerCase().replace(/%.*$/, '');
  if (net.isIPv4(t)) return t;
  if (!net.isIPv6(t)) return 'sin-direccion';
  const g = gruposIPv6(t);
  if (g.length !== 8 || g.some((x) => !Number.isInteger(x))) return 'sin-direccion';
  if (g.slice(0, 5).every((x) => x === 0) && g[5] === 0xffff) return `${g[6] >> 8}.${g[6] & 255}.${g[7] >> 8}.${g[7] & 255}`;
  return `${g.slice(0, 4).map((x) => x.toString(16)).join(':')}::/64`;
}

function vigentes(mapa, clave, t, ventana = VENTANA) {
  const lista = mapa.get(clave);
  if (!lista) return null;
  const v = lista.filter((x) => x > t - ventana);
  if (!v.length) {
    mapa.delete(clave);
    return null;
  }
  if (v.length !== lista.length) mapa.set(clave, v);
  return v;
}
function anotar(mapa, clave, t, ventana = VENTANA) {
  const v = vigentes(mapa, clave, t, ventana) || [];
  v.push(t);
  mapa.delete(clave); // al final: lo más viejo queda primero y sale primero si se llena
  mapa.set(clave, v);
  while (mapa.size > TOPE_CONTADORES) mapa.delete(mapa.keys().next().value);
}
/** Lo que falta (ms) para poder anotar uno más, o 0 si todavía cabe. */
function falta(v, limite, t, ventana = VENTANA) {
  return v && v.length >= limite ? v[v.length - limite] + ventana - t : 0;
}
/** Quita lo vencido (cada medio minuto con uso, y cada minuto por su cuenta). */
function barrer(t = ahora(), forzar = false) {
  if (!forzar && t - ultimaLimpieza < 30000 && t >= ultimaLimpieza) return;
  ultimaLimpieza = t;
  for (const [mapa, ventana] of [[parejas, VENTANA], [direcciones, VENTANA], [envios, VENTANA], [enviosPorCorreo, HORA]]) for (const clave of [...mapa.keys()]) vigentes(mapa, clave, t, ventana);
}
setInterval(() => barrer(ahora(), true), MIN).unref();

const frenado = (ms, texto) => {
  const segundos = Math.max(1, Math.ceil(ms / 1000));
  const minutos = Math.max(1, Math.ceil(segundos / 60));
  return { ok: false, status: 429, codigo: CODIGO_DEMASIADOS_INTENTOS, segundos, minutos, error: texto(minutos) };
};
const unidad = (n) => `${n} ${n === 1 ? 'minuto' : 'minutos'}`;
const llaveDePareja = (correo, bloque) => `${correoLimpio(correo)}|${bloque}`;

/** Anota un intento de ingreso (entrar, registrarse, pedir un código o verificarlo). { ok:true } o { ok:false, status:429, codigo, segundos, minutos, error }. */
export function limitarIntento({ correo, direccion } = {}) {
  if (direccion === null) return { ok: true }; // sin dirección creíble (un servidor detrás de un proxy): nada que contar con una dirección común
  const t = ahora();
  barrer(t);
  const bloque = bloqueDeDireccion(direccion);
  const clave = llaveDePareja(correo, bloque);
  const espera = Math.max(falta(vigentes(parejas, clave, t), INTENTOS_POR_PAREJA, t), falta(vigentes(direcciones, bloque, t), INTENTOS_POR_DIRECCION, t));
  if (espera > 0) return frenado(espera, (n) => `Demasiados intentos. Prueba de nuevo en ${unidad(n)}.`);
  anotar(parejas, clave, t);
  anotar(direcciones, bloque, t);
  return { ok: true };
}
/** Entró bien: la pareja vuelve a empezar. La dirección NO (30 intentos buenos o malos siguen siendo 30). */
export function ingresoCorrecto({ correo, direccion } = {}) {
  if (direccion === null) return;
  parejas.delete(llaveDePareja(correo, bloqueDeDireccion(direccion)));
}
/** Cuántos códigos se mandan: 3 por pareja (correo + dirección) en 15 minutos y 20 por correo en una hora, desde cualquier dirección. */
export function limitarEnvio({ correo, direccion } = {}) {
  const t = ahora();
  barrer(t);
  const c = correoLimpio(correo);
  const clave = direccion === null ? null : llaveDePareja(c, bloqueDeDireccion(direccion));
  const porPareja = clave === null ? 0 : falta(vigentes(envios, clave, t), CODIGOS_POR_VENTANA, t);
  const porCorreo = falta(vigentes(enviosPorCorreo, c, t, HORA), CODIGOS_POR_CORREO_Y_HORA, t, HORA);
  if (porPareja > 0 || porCorreo > 0) {
    return porCorreo >= porPareja
      ? frenado(porCorreo, (n) => `Demasiados intentos. Prueba de nuevo en ${unidad(n)}.`)
      : frenado(porPareja, (n) => `Ya te mandé 3 códigos. Espera ${unidad(n)} o usa el último que te llegó.`);
  }
  if (clave !== null) anotar(envios, clave, t);
  anotar(enviosPorCorreo, c, t, HORA);
  return { ok: true };
}
/** Solo para las pruebas: cuánto ocupan los contadores. */
export const estadoLimites = () => ({ parejas: parejas.size, direcciones: direcciones.size, envios: envios.size + enviosPorCorreo.size, tope: TOPE_CONTADORES });

/** Le manda un código de 6 números a su correo. */
export async function pedirCodigo({ nombre, correo, ip = '', origen = '' }) {
  const c = correoLimpio(correo);
  const n = limpio(nombre);
  if (!CORREO_VALIDO.test(c)) return { ok: false, status: 400, error: 'Escribe tu correo completo.' };
  const d = leer();
  const existe = d.usuarios.find((u) => u.correo === c);
  if (!existe && !esAdmin(c) && !n) return { ok: false, status: 400, error: 'Escribe tu nombre (es tu primera vez).' };
  const intento = limitarIntento({ correo: c, direccion: ip });
  if (!intento.ok) return intento;
  const envio = limitarEnvio({ correo: c, direccion: ip });
  if (!envio.ok) return envio;
  const t = ahora();
  const codigo = String(crypto.randomInt(0, 1000000)).padStart(6, '0');
  d.codigos = d.codigos.filter((x) => x.correo !== c);
  d.codigos.push({ correo: c, hash: hash(`${c}:${codigo}`), vence: t + VIDA_CODIGO, intentos: 0, nombre: n || null, origen: limpio(origen, 200) || null });
  guardar(d);
  const r = await enviarCorreo({
    para: c,
    asunto: `Tu código para entrar a Kads Studio: ${codigo}`,
    titulo: `Tu código: ${codigo}`,
    parrafos: ['Escríbelo en la página de Kads Studio para entrar. Vence en 10 minutos.', 'Si no lo pediste tú, ignora este correo.'],
  });
  if (!r.ok) return { ok: false, status: 503, error: `No pude enviarte el código: ${r.error}` };
  return { ok: true };
}

/** Revisa el código. Si está bien, abre una sesión (y si la persona es nueva, queda pendiente: su solicitud). */
export async function verificarCodigo({ correo, codigo, ip = '' }) {
  const c = correoLimpio(correo);
  const intento = limitarIntento({ correo: c, direccion: ip });
  if (!intento.ok) return intento;
  const cod = String(codigo || '').replace(/\D/g, '');
  const d = leer();
  const k = d.codigos.find((x) => x.correo === c);
  if (!k || k.vence <= ahora() || k.intentos >= INTENTOS) return { ok: false, status: 401, error: 'Ese código venció. Pide uno nuevo.' };
  const bien = cod.length === 6 && crypto.timingSafeEqual(Buffer.from(hash(`${c}:${cod}`)), Buffer.from(k.hash));
  if (!bien) {
    k.intentos += 1;
    guardar(d);
    return { ok: false, status: 401, error: k.intentos >= INTENTOS ? 'Te equivocaste 5 veces: pide un código nuevo.' : 'Ese código no es. Revisa el último correo.' };
  }
  // un código se usa una sola vez
  d.codigos = d.codigos.map((x) => (x.correo === c ? { ...x, vence: 0, hash: '' } : x));
  let u = d.usuarios.find((x) => x.correo === c);
  let nuevo = false;
  if (!u) {
    nuevo = true;
    u = { id: crypto.randomUUID(), correo: c, nombre: k.nombre || c.split('@')[0], rol: esAdmin(c) ? 'owner' : 'pendiente', secciones: [], creado: new Date().toISOString(), origen: k.origen || null };
    d.usuarios.push(u);
  } else if (k.origen) u.origen = k.origen;
  const token = crypto.randomBytes(32).toString('base64url');
  d.sesiones.push({ hash: hash(token), id: u.id, vence: ahora() + VIDA_SESION });
  guardar(d);
  ingresoCorrecto({ correo: c, direccion: ip });
  return { ok: true, token, nuevo, usuario: paraLaPantalla(u) };
}

const rolDe = (u) => (esAdmin(u.correo) ? 'owner' : ROLES_LOCALES.includes(u.rol) && u.rol !== 'owner' ? u.rol : 'pendiente');
const paraLaPantalla = (u) => ({ id: u.id, correo: u.correo, nombre: u.nombre, rol: rolDe(u), secciones: normalizarSecciones(u.secciones), creado: u.creado || null, aprobado: u.aprobado || null });

/** La sesión de una cookie: { usuario, rol, nombre, secciones } | null. */
export function sesion(token) {
  if (!token || typeof token !== 'string' || token.length > 200) return null;
  const d = leer();
  const h = hash(token);
  const s = d.sesiones.find((x) => x.hash === h && x.vence > ahora());
  if (!s) return null;
  const u = d.usuarios.find((x) => x.id === s.id);
  if (!u) return null;
  return { usuario: { id: u.id, correo: u.correo }, rol: rolDe(u), nombre: u.nombre, secciones: normalizarSecciones(u.secciones), permisosPreparados: true };
}

export function cerrarSesion(token) {
  if (!token) return;
  const d = leer();
  const h = hash(String(token));
  const antes = d.sesiones.length;
  d.sesiones = d.sesiones.filter((s) => s.hash !== h);
  if (d.sesiones.length !== antes) guardar(d);
}

/** Para Usuarios: los pendientes primero, después el resto por nombre. */
export function listar() {
  const orden = { pendiente: 0, owner: 1, socio: 2, empleado: 3, rechazado: 4 };
  const lista = leer().usuarios.map(paraLaPantalla);
  if (adminCorreo() && !lista.some((u) => u.correo === adminCorreo())) lista.push({ id: 'admin', correo: adminCorreo(), nombre: 'Tú (administrador)', rol: 'owner', secciones: [], creado: null });
  return lista.sort((a, b) => (orden[a.rol] ?? 9) - (orden[b.rol] ?? 9) || String(a.nombre).localeCompare(String(b.nombre)));
}

const nombresDe = (secciones) => SECCIONES.filter((s) => secciones.includes(s.id)).map((s) => s.nombre);

/** Aprobar, rechazar o cambiar las secciones. Avisa por correo a la persona cuando la apruebas o la rechazas. */
export async function cambiar(id, { rol, secciones }, { enlace = null } = {}) {
  if (!['socio', 'empleado', 'pendiente', 'rechazado'].includes(rol)) return { ok: false, status: 400, error: 'Ese rol no existe.' };
  const d = leer();
  const u = d.usuarios.find((x) => x.id === String(id));
  if (!u) return { ok: false, status: 404, error: 'No encuentro esa persona.' };
  if (esAdmin(u.correo)) return { ok: false, status: 400, error: 'El administrador no se cambia aquí.' };
  const antes = rolDe(u);
  u.rol = rol;
  if (secciones !== undefined) u.secciones = normalizarSecciones(secciones);
  const aprobada = ['socio', 'empleado'].includes(rol) && !['socio', 'empleado'].includes(antes);
  if (aprobada) u.aprobado = new Date().toISOString();
  guardar(d);
  let correo = null;
  if (aprobada) {
    const secs = nombresDe(u.secciones);
    correo = await enviarCorreo({
      para: u.correo,
      asunto: 'Ya tienes acceso a Kads Studio',
      titulo: `¡Listo, ${u.nombre}! Ya tienes acceso`,
      parrafos: [secs.length ? `Puedes usar: ${secs.join(', ')}.` : 'El administrador te dio acceso. Pronto elegirá tus secciones.', 'Si tenías la página de espera abierta, entra sola. Si no, abre Kads Studio y entra con tu correo.'],
      boton: u.origen || enlace ? { url: `${u.origen || enlace}/`, texto: 'Entrar a Kads Studio' } : null,
    });
  } else if (rol === 'rechazado' && antes !== 'rechazado') {
    correo = await enviarCorreo({
      para: u.correo,
      asunto: 'Tu solicitud a Kads Studio',
      titulo: 'Tu solicitud no fue aprobada',
      parrafos: ['El administrador de Kads Studio no aprobó tu acceso por ahora. Si crees que es un error, escríbele directamente.'],
    });
  }
  return { ok: true, usuario: paraLaPantalla(u), correo: correo ? { ok: correo.ok, error: correo.error || null } : null };
}

/** Quitar a alguien: se borra y se cierran sus sesiones. */
export function quitar(id) {
  const d = leer();
  const u = d.usuarios.find((x) => x.id === String(id));
  if (!u) return { ok: false, status: 404, error: 'No encuentro esa persona.' };
  if (esAdmin(u.correo)) return { ok: false, status: 400, error: 'No puedes quitarte a ti.' };
  d.usuarios = d.usuarios.filter((x) => x.id !== u.id);
  d.sesiones = d.sesiones.filter((s) => s.id !== u.id);
  d.codigos = d.codigos.filter((c) => c.correo !== u.correo);
  guardar(d);
  return { ok: true };
}

/** La lista en CSV (se abre en Google Sheets o Excel). */
export function csv() {
  const celda = (v) => {
    let t = String(v ?? '');
    if (/^[=+\-@\t\r]/.test(t)) t = `'${t}`; // que la hoja no lo tome como fórmula
    return `"${t.replace(/"/g, '""')}"`;
  };
  const filas = [['Nombre', 'Correo', 'Rol', 'Secciones', 'Pidió acceso', 'Aprobado']];
  for (const u of listar()) filas.push([u.nombre, u.correo, u.rol, nombresDe(u.secciones).join(' · '), u.creado || '', u.aprobado || '']);
  return `﻿${filas.map((f) => f.map(celda).join(',')).join('\r\n')}\r\n`;
}
