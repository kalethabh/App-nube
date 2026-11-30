// (2026-11-30b) CUENTAS LOCALES: el ingreso con cuenta SIN Supabase. Pedido: «una base local mientras tanto, ya que no
// son más de 10 personas». Todo vive en un archivo del mismo equipo (temp/_cuentas/usuarios.json, fuera de git; en una
// app de prueba, en su carpeta de modo prueba). Se entra SIN clave: la persona escribe su nombre y su correo y le llega
// un código de 6 números (con tu Gmail, lib/correo.js). Si es nueva queda «pendiente»: esa es su solicitud, y te llega
// el aviso por correo y en el chat (lib/solicitudes.js). Tú la apruebas y eliges sus secciones en Usuarios; le llega un
// correo y su pantalla de espera entra sola.
//
//   pedirCodigo({ nombre, correo, ip, origen })     -> { ok } | { ok:false, status, error }
//   verificarCodigo({ correo, codigo })             -> { ok, token, usuario } | { ok:false, status, error }
//   sesion(token)                                   -> { usuario:{ id, correo }, rol, nombre, secciones } | null
//   cerrarSesion(token)
//   listar() · cambiar(id, { rol, secciones }) · quitar(id) · csv()
//   rolDelAdmin(): el correo del administrador (KADS_CORREO_ADMIN) entra siempre como «owner»
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { TEMP, PUERTO_DE_PRUEBA } from './rutas.js';
import { SECCIONES, normalizarSecciones } from '../../compartido/permisos.js';
import { CORREO_VALIDO, enviarCorreo } from './correo.js';

const DIR = PUERTO_DE_PRUEBA ? path.join(TEMP, `_modo-prueba-${PUERTO_DE_PRUEBA}`, 'cuentas') : path.join(TEMP, '_cuentas');
const ARCHIVO = path.join(DIR, 'usuarios.json');
const MIN = 60000;
const VIDA_CODIGO = 10 * MIN;
const INTENTOS = 5;
const CODIGOS_POR_VENTANA = 3;
const VENTANA = 15 * MIN;
const VIDA_SESION = 30 * 24 * 60 * MIN;
const TOPE_USUARIOS = 200;
export const ROLES_LOCALES = ['owner', 'socio', 'empleado', 'pendiente', 'rechazado'];

const hash = (t) => crypto.createHash('sha256').update(String(t)).digest('hex');
const ahora = () => Date.now();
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
    codigos: d.codigos.filter((c) => c.vence > t || (c.envios || []).some((e) => e > t - VENTANA)).slice(-300),
  };
  const tmp = `${ARCHIVO}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(limpioD, null, 2), { mode: 0o600 });
  fs.renameSync(tmp, ARCHIVO);
}

// por IP: que nadie pida códigos sin parar (en memoria; se reinicia con la app)
const porIp = new Map();
function limiteIp(ip) {
  const t = ahora();
  const lista = (porIp.get(ip) || []).filter((x) => x > t - VENTANA);
  if (lista.length >= 10) return false;
  lista.push(t);
  porIp.set(ip, lista);
  if (porIp.size > 1000) porIp.delete(porIp.keys().next().value);
  return true;
}

/** Le manda un código de 6 números a su correo. */
export async function pedirCodigo({ nombre, correo, ip = '', origen = '' }) {
  const c = correoLimpio(correo);
  const n = limpio(nombre);
  if (!CORREO_VALIDO.test(c)) return { ok: false, status: 400, error: 'Escribe tu correo completo.' };
  const d = leer();
  const existe = d.usuarios.find((u) => u.correo === c);
  if (!existe && !esAdmin(c) && !n) return { ok: false, status: 400, error: 'Escribe tu nombre (es tu primera vez).' };
  if (!limiteIp(ip || '?')) return { ok: false, status: 429, error: 'Pediste muchos códigos. Espera unos minutos.' };
  const t = ahora();
  const previo = d.codigos.find((x) => x.correo === c);
  const envios = (previo?.envios || []).filter((e) => e > t - VENTANA);
  if (envios.length >= CODIGOS_POR_VENTANA) return { ok: false, status: 429, error: 'Ya te mandé 3 códigos. Espera 15 minutos o usa el último que te llegó.' };
  const codigo = String(crypto.randomInt(0, 1000000)).padStart(6, '0');
  d.codigos = d.codigos.filter((x) => x.correo !== c);
  d.codigos.push({ correo: c, hash: hash(`${c}:${codigo}`), vence: t + VIDA_CODIGO, intentos: 0, envios: [...envios, t], nombre: n || null, origen: limpio(origen, 200) || null });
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
export async function verificarCodigo({ correo, codigo }) {
  const c = correoLimpio(correo);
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
