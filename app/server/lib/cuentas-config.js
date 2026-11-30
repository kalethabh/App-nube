// (2026-11-28d) «CUENTAS Y ACCESOS» EN AJUSTES. El usuario no veía el ingreso con Google ni el panel de Usuarios: solo se
// prendían con KADS_SUPABASE_URL y KADS_SUPABASE_ANON en el entorno de un servidor. Ahora también se prenden desde la
// app (en tu Mac o en el servidor): se pegan la dirección y la clave PÚBLICA (anon) del Supabase propio de Kads, se
// prueban gratis y se guardan en el .env (lib/claves.js). lib/acceso.js las toma en vivo, sin reiniciar.
//
//   estadoCuentas(req)          -> { activo, origen, url, puedeCambiar, local, callback, google, base, permisos }
//   probarSupabase(url, anon)   -> { ok, motivo?, google, base, permisos }      (consultas gratis, no cambia nada)
//   encenderCuentas(url, anon)  -> lo de arriba; solo si la base de Kads ya está preparada (si no, nadie podría entrar)
//   apagarCuentas()             -> quita las líneas del .env (Supabase y cuentas locales)
//   encenderLocal(correo)       -> (2026-11-30b) cuentas locales, sin Supabase (lib/cuentas-locales.js)
//
// Nunca se guarda ni se acepta la clave secreta (service_role / sb_secret_…): esa da poder total sobre la base.
import { guardarVariables } from './claves.js';
import { PUERTO_DE_PRUEBA } from './rutas.js';
import { configAcceso, esLocal, recargarConfigAcceso } from './acceso.js';
import { origenAcceso } from './acceso-google.js';

const URL_VALIDA = /^https:\/\/[a-z0-9-]{6,63}\.supabase\.co$/;
const URL_DE_PRUEBA = /^http:\/\/127\.0\.0\.1:\d{2,5}$/;

export function limpiarUrl(u) {
  const v = String(u || '').trim().replace(/\/+$/, '').replace(/\/(rest|auth)\/v1.*$/, '');
  if (URL_VALIDA.test(v.toLowerCase())) return v.toLowerCase();
  if (PUERTO_DE_PRUEBA && URL_DE_PRUEBA.test(v)) return v; // el Supabase falso de las pruebas
  return null;
}

/** La clave pública (anon o sb_publishable_…). null si no parece una, o si es la SECRETA. */
export function revisarAnon(k) {
  const v = String(k || '').trim();
  if (!/^[A-Za-z0-9_\-.]{20,2000}$/.test(v)) return { ok: false, motivo: 'Esa no parece la clave pública (anon) de Supabase.' };
  if (/^sb_secret_/i.test(v)) return { ok: false, motivo: 'Esa es la clave SECRETA. Pega la pública: «anon public» o «publishable».' };
  const partes = v.split('.');
  if (partes.length === 3) {
    try {
      const datos = JSON.parse(Buffer.from(partes[1], 'base64url').toString());
      if (datos.role === 'service_role') return { ok: false, motivo: 'Esa es la clave SECRETA (service_role). Pega la pública: «anon public».' };
    } catch {
      /* no es un JWT legible: Supabase dirá si sirve */
    }
  }
  return { ok: true, valor: v };
}

async function pedir(url, anon, ruta, metodo = 'GET') {
  try {
    const r = await fetch(`${url}${ruta}`, {
      method: metodo,
      headers: { apikey: anon, ...(metodo === 'POST' ? { 'Content-Type': 'application/json' } : {}) },
      body: metodo === 'POST' ? '{}' : undefined,
      signal: AbortSignal.timeout(12000),
    });
    let datos = null;
    try {
      datos = await r.json();
    } catch {
      /* sin cuerpo */
    }
    return { status: r.status, datos };
  } catch {
    return { status: 0, datos: null };
  }
}

/** Prueba la dirección y la clave sin cambiar nada: ¿responde?, ¿Google activado?, ¿la base de Kads preparada? */
export async function probarSupabase(urlCruda, anonCruda) {
  const url = limpiarUrl(urlCruda);
  if (!url) return { ok: false, motivo: 'La dirección debe ser la de tu proyecto: https://xxxxxxxx.supabase.co' };
  const anon = revisarAnon(anonCruda);
  if (!anon.ok) return { ok: false, motivo: anon.motivo };
  const ajustes = await pedir(url, anon.valor, '/auth/v1/settings');
  if (ajustes.status === 0) return { ok: false, motivo: 'No pude conectar con esa dirección. Revisa que esté bien escrita.' };
  if (ajustes.status === 401 || ajustes.status === 403) return { ok: false, motivo: 'Supabase no aceptó esa clave. Copia la «anon public» de Project Settings › API.' };
  if (ajustes.status !== 200) return { ok: false, motivo: `Supabase respondió con un error (${ajustes.status}).` };
  // las funciones de la base de Kads solo las puede usar alguien con sesión: con la clave pública responden 401/403 si
  // existen y 404 si falta correr el SQL. Ninguna de las dos consultas cambia nada.
  const [base, permisos] = await Promise.all([pedir(url, anon.valor, '/rest/v1/rpc/kads_mi_rol', 'POST'), pedir(url, anon.valor, '/rest/v1/rpc/kads_mi_acceso', 'POST')]);
  if([base,permisos].some(r=>![401,403,404].includes(r.status)))return {ok:false,motivo:'No pude comprobar los permisos de la base. Supabase respondió con un error; no se activaron las cuentas.'};
  const admin=await pedir(url,anon.valor,'/rest/v1/rpc/kads_estado_acceso','POST');
  return {
    ok: true,
    administradorPreparado:admin.status===200 && admin.datos?.[0]?.administrador_preparado===true,
    administradorCreado:admin.status===200 && admin.datos?.[0]?.administrador_creado===true,
    url,
    google: ajustes.datos?.external?.google === true,
    base: [401,403].includes(base.status),
    permisos: [401,403].includes(permisos.status),
  };
}

/** Lo que muestra Ajustes › Cuentas y accesos. */
export async function estadoCuentas(req) {
  const c = configAcceso();
  let callback = null;
  try {
    callback = `${origenAcceso(req)}/api/acceso/google/callback`;
  } catch {
    callback = null;
  }
  const { gmailListo, correoDeGmail } = await import('./correo.js');
  const out = { modo: c.modo, admin: c.admin, gmail: { conectado: gmailListo(), correo: correoDeGmail() }, activo: c.activo, origen: c.origen, url: c.url, puedeCambiar: c.origen !== 'servidor', local: esLocal(req), puedeApagar:c.origen==='ajustes' && esLocal(req), callback, google: null, base: null, permisos: null };
  if (c.activo && c.modo === 'supabase') {
    const { leerClaveAcceso } = await import('./acceso.js');
    const p = await probarSupabase(c.url, leerClaveAcceso());
    if (p.ok) Object.assign(out, { google: p.google, base: p.base, permisos: p.permisos, administradorPreparado:p.administradorPreparado, administradorCreado:p.administradorCreado });
    else out.problema = p.motivo;
  }
  return out;
}

/** Prende el ingreso con cuenta (en vivo). Solo si la base ya está lista: si no, nadie podría entrar. */
export async function encenderCuentas(urlCruda, anonCruda) {
  if (configAcceso().origen === 'servidor') return { ok: false, status: 409, motivo: 'En este servidor la configura su instalación: no se cambia desde la app.' };
  const p = await probarSupabase(urlCruda, anonCruda);
  if (!p.ok) return { ...p, status: 400 };
  if (!p.base || !p.permisos || !p.administradorPreparado) return { ...p, ok: false, status: 409, motivo: 'Falta preparar los accesos: descarga el SQL con el correo de Google del administrador, ejecútalo en Supabase y vuelve a revisar.' };
  if(!p.administradorCreado && !p.google)return {...p,ok:false,status:409,motivo:'Activa Google antes de prender las cuentas: el primer administrador debe verificar su correo con Google.'};
  await guardarVariables({ KADS_SUPABASE_URL: p.url, KADS_SUPABASE_ANON: revisarAnon(anonCruda).valor, KADS_CUENTAS: null });
  recargarConfigAcceso();
  return { ...p, ok: true };
}

/** Apaga el ingreso guardado desde la app (el de un servidor no se toca). */
export async function apagarCuentas(req) {
  if(!req || !esLocal(req))return {ok:false,status:409,motivo:'El ingreso solo se apaga desde la app en su propio computador. En un servidor se mantiene la protección de acceso.'};
  if (configAcceso().origen === 'servidor') return { ok: false, status: 409, motivo: 'En este servidor la configura su instalación: no se cambia desde la app.' };
  await guardarVariables({ KADS_SUPABASE_URL: null, KADS_SUPABASE_ANON: null, KADS_CUENTAS: null });
  recargarConfigAcceso();
  return { ok: true };
}

/**
 * (2026-11-30b) Prende las CUENTAS LOCALES (lib/cuentas-locales.js): sin Supabase, con tu correo de administrador. Pide
 * tu Gmail conectado antes (sin él no se pueden mandar los códigos y nadie más podría entrar).
 */
export async function encenderLocal(correoCrudo) {
  if (configAcceso().origen === 'servidor') return { ok: false, status: 409, motivo: 'En este servidor la configura su instalación: no se cambia desde la app.' };
  const { CORREO_VALIDO, gmailListo } = await import('./correo.js');
  const correo = String(correoCrudo || '').trim().toLowerCase();
  if (!CORREO_VALIDO.test(correo)) return { ok: false, status: 400, motivo: 'Escribe tu correo de administrador completo.' };
  if (!gmailListo()) return { ok: false, status: 409, motivo: 'Primero conecta tu Gmail: con él les llega el código a las personas y te llegan los avisos.' };
  await guardarVariables({ KADS_CUENTAS: 'local', KADS_CORREO_ADMIN: correo, KADS_SUPABASE_URL: null, KADS_SUPABASE_ANON: null });
  recargarConfigAcceso();
  return { ok: true, admin: correo };
}
