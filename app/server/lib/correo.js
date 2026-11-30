// (2026-11-30b) LOS CORREOS DE KADS, enviados con TU Gmail. Pedido: «que cada persona solicite acceso por un correo y
// que a mí me llegue la notificación». Se usa el SMTP de Google con una CONTRASEÑA DE APLICACIÓN (gratis: se crea en
// myaccount.google.com/apppasswords, con la verificación en dos pasos prendida). Queda en el .env (GMAIL_CORREO y
// GMAIL_CLAVE_APP) y nunca sale hacia el navegador ni va en un correo.
//
//   gmailListo() · correoDeGmail() · guardarGmail(correo, clave) · quitarGmail()
//   enviarCorreo({ para, asunto, titulo, parrafos, boton? })  -> { ok, error? }   (nunca tira)
//   probarGmail(para)                                          -> { ok, error? }   (manda uno de prueba)
//
// En MODO PRUEBA nunca sale nada: cada correo queda en temp/_modo-prueba-<puerto>/correos/ (lo leen las pruebas).
import fs from 'node:fs';
import path from 'node:path';
import { TEMP, PUERTO_DE_PRUEBA } from './rutas.js';
import { guardarVariables, leerClave } from './claves.js';
import { modoPrueba } from './procesos.js';

export const CORREO_VALIDO = /^[^\s@<>"',;]{1,64}@[a-z0-9-]+(\.[a-z0-9-]+)+$/i;
const DIR_PRUEBA = path.join(TEMP, `_modo-prueba-${PUERTO_DE_PRUEBA || 'principal'}`, 'correos');

export const correoDeGmail = () => leerClave('GMAIL_CORREO') || null;
const claveDeGmail = () => leerClave('GMAIL_CLAVE_APP') || null;
export const gmailListo = () => modoPrueba() || Boolean(correoDeGmail() && claveDeGmail());

/** La contraseña de aplicación de Google: 16 letras (Google la muestra en 4 grupos con espacios). */
function limpiarClaveApp(c) {
  const v = String(c || '').replace(/\s+/g, '');
  return /^[a-z]{16}$/i.test(v) ? v.toLowerCase() : null;
}

export async function guardarGmail(correoCrudo, claveCruda) {
  const correo = String(correoCrudo || '').trim().toLowerCase();
  if (!CORREO_VALIDO.test(correo)) return { ok: false, motivo: 'Escribe tu correo de Gmail completo.' };
  const clave = limpiarClaveApp(claveCruda);
  if (!clave) return { ok: false, motivo: 'La contraseña de aplicación son 16 letras (Google las muestra en 4 grupos). No es la clave de tu cuenta.' };
  await guardarVariables({ GMAIL_CORREO: correo, GMAIL_CLAVE_APP: clave });
  transporte = null;
  return { ok: true, correo };
}

export async function quitarGmail() {
  await guardarVariables({ GMAIL_CORREO: null, GMAIL_CLAVE_APP: null });
  transporte = null;
  return { ok: true };
}

let transporte = null;
async function elTransporte() {
  if (transporte) return transporte;
  const { default: nodemailer } = await import('nodemailer');
  transporte = nodemailer.createTransport({
    host: 'smtp.gmail.com',
    port: 465,
    secure: true,
    auth: { user: correoDeGmail(), pass: claveDeGmail() },
    connectionTimeout: 15000,
    greetingTimeout: 15000,
    socketTimeout: 20000,
  });
  return transporte;
}

const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const limpio = (t, n = 400) => String(t ?? '').replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, n);

/** El correo con el diseño de Kads (simple: los correos se ven en cualquier cliente). */
function html({ titulo, parrafos = [], boton = null }) {
  const p = parrafos.map((x) => `<p style="margin:0 0 14px;font-size:15px;line-height:1.5;color:#3b2a44">${esc(x)}</p>`).join('');
  const b = boton?.url ? `<p style="margin:22px 0 6px"><a href="${esc(boton.url)}" style="display:inline-block;padding:13px 22px;border-radius:6px;background:#ff73b8;color:#1c0b1a;font-weight:800;text-decoration:none;border:2px solid #1c0b1a">${esc(boton.texto || 'Abrir Kads Studio')}</a></p><p style="margin:0;font-size:12px;color:#8a7592">Si el botón no abre, copia esta dirección: ${esc(boton.url)}</p>` : '';
  return `<!doctype html><html><body style="margin:0;background:#f5eff8;padding:24px 12px;font-family:Inter,Segoe UI,Roboto,Helvetica,Arial,sans-serif"><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center"><table role="presentation" width="100%" style="max-width:480px;background:#fff9fd;border:1px solid #e3d3ea;border-radius:8px;padding:26px" cellpadding="0" cellspacing="0"><tr><td><p style="margin:0 0 12px;font:600 11px/1.4 Menlo,monospace;letter-spacing:.12em;text-transform:uppercase;color:#087c79">Kads Studio</p><h1 style="margin:0 0 16px;font-size:22px;line-height:1.2;color:#291930">${esc(titulo)}</h1>${p}${b}</td></tr></table></td></tr></table></body></html>`;
}

/** Envía un correo. Nunca tira: { ok, error? }. */
export async function enviarCorreo({ para, asunto, titulo, parrafos = [], boton = null }) {
  const destino = String(para || '').trim().toLowerCase();
  if (!CORREO_VALIDO.test(destino)) return { ok: false, error: 'Ese correo no es válido.' };
  const datos = { para: destino, asunto: limpio(asunto, 160), titulo: limpio(titulo, 160), parrafos: parrafos.map((x) => limpio(x, 1200)), boton: boton?.url ? { url: String(boton.url).slice(0, 600), texto: limpio(boton.texto, 60) } : null };
  if (modoPrueba()) {
    try {
      fs.mkdirSync(DIR_PRUEBA, { recursive: true });
      fs.writeFileSync(path.join(DIR_PRUEBA, `${Date.now()}-${Math.random().toString(36).slice(2, 8)}.json`), JSON.stringify({ ...datos, fecha: new Date().toISOString() }, null, 2));
      return { ok: true, prueba: true };
    } catch (e) {
      return { ok: false, error: e.message };
    }
  }
  if (!correoDeGmail() || !claveDeGmail()) return { ok: false, error: 'Falta conectar tu Gmail en Ajustes › Cuentas y accesos.' };
  try {
    const t = await elTransporte();
    await t.sendMail({
      from: { name: 'Kads Studio', address: correoDeGmail() },
      to: destino,
      subject: datos.asunto,
      text: [datos.titulo, '', ...datos.parrafos, ...(datos.boton ? ['', `${datos.boton.texto || 'Abrir Kads Studio'}: ${datos.boton.url}`] : [])].join('\n'),
      html: html(datos),
    });
    return { ok: true };
  } catch (e) {
    transporte = null;
    const m = String(e?.message || e);
    console.error('[correo]', m.replace(/pass\S*/gi, '…'));
    if (/535|Username and Password not accepted|BadCredentials/i.test(m)) return { ok: false, error: 'Google no aceptó tu correo y tu contraseña de aplicación. Créala de nuevo en myaccount.google.com/apppasswords.' };
    if (/ETIMEDOUT|ECONNREFUSED|ENOTFOUND|EAI_AGAIN|timeout/i.test(m)) return { ok: false, error: 'No pude conectar con Gmail (¿sin internet?).' };
    return { ok: false, error: 'Gmail no envió el correo.' };
  }
}

/** Un correo de prueba (Ajustes › «Enviarme un correo de prueba»). */
export function probarGmail(para) {
  return enviarCorreo({
    para: para || correoDeGmail(),
    asunto: 'Kads Studio: tu Gmail quedó conectado',
    titulo: 'Tu Gmail quedó conectado',
    parrafos: ['Desde ahora Kads Studio te avisa por aquí cuando alguien pida acceso, y le manda a cada persona su código para entrar y el aviso cuando la apruebes.'],
  });
}

/** (solo las pruebas) los correos guardados en modo prueba, del más viejo al más nuevo */
export function _correosDePrueba() {
  try {
    return fs.readdirSync(DIR_PRUEBA).sort().map((f) => JSON.parse(fs.readFileSync(path.join(DIR_PRUEBA, f), 'utf8')));
  } catch {
    return [];
  }
}
