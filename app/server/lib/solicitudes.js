// (2026-11-29b) LAS SOLICITUDES DE ACCESO. El administrador es uno solo (reserva de Google en Supabase); los
// demás entran con Google o con su correo y quedan «pendientes»: eso es su solicitud. Aquí:
//   · se recuerda el nombre del administrador, para decirle a quien espera «tu solicitud le llegó a <nombre>»;
//   · cada solicitud NUEVA se avisa UNA vez: la coordinadora te escribe en el chat de la oficina (y, si tienes Telegram
//     vinculado, te llega allá también, como todo lo que ella escribe). La app además muestra un aviso y el contador.
//     (2026-11-30b) Y te llega un CORREO con tu Gmail, si lo conectaste (lib/correo.js).
//   anotarAdmin(nombre) · nombreAdmin() · avisarSolicitud({ id, correo, nombre }) · solicitudesAvisadas()
// Una app de prueba (otro puerto) guarda lo suyo aparte y no le escribe al chat de verdad.
import fs from 'node:fs';
import path from 'node:path';
import { TEMP, PUERTO_DE_PRUEBA } from './rutas.js';

const DIR = PUERTO_DE_PRUEBA ? path.join(TEMP, `_modo-prueba-${PUERTO_DE_PRUEBA}`, 'cuentas') : path.join(TEMP, '_cuentas');
const ARCHIVO = path.join(DIR, 'solicitudes.json');

function leer() {
  try {
    const d = JSON.parse(fs.readFileSync(ARCHIVO, 'utf8'));
    return { admin: typeof d.admin === 'string' ? d.admin : null, avisadas: Array.isArray(d.avisadas) ? d.avisadas : [] };
  } catch {
    return { admin: null, avisadas: [] };
  }
}
function guardar(d) {
  fs.mkdirSync(DIR, { recursive: true });
  const tmp = `${ARCHIVO}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(d, null, 2));
  fs.renameSync(tmp, ARCHIVO);
}
const limpio = (t, max = 80) => String(t || '').replace(/[\u0000-\u001f\u007f<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);

/** El administrador se anota cada vez que entra (si cambió su nombre). */
export function anotarAdmin(nombre) {
  const n = limpio(nombre);
  if (!n) return;
  const d = leer();
  if (d.admin === n) return;
  guardar({ ...d, admin: n });
}

export const nombreAdmin = () => leer().admin;
export const solicitudesAvisadas = () => leer().avisadas;

const enCurso = new Set();
/** Una solicitud nueva (alguien quedó pendiente): se avisa una sola vez por persona. Nunca tira. */
export async function avisarSolicitud({ id, correo, nombre, correoAdmin = null, enlace = null }) {
  const clave = String(id || '');
  if (!clave || enCurso.has(clave)) return false;
  const d = leer();
  if (d.avisadas.some((a) => a.id === clave)) return false;
  enCurso.add(clave);
  try {
    const quien = limpio(nombre) || limpio(correo) || 'Alguien';
    const mail = limpio(correo, 120);
    guardar({ ...d, avisadas: [...d.avisadas, { id: clave, correo: mail, nombre: quien, fecha: new Date().toISOString() }].slice(-300) });
    // (2026-11-30b) y por correo, con tu Gmail (Ajustes › Cuentas y accesos), si está conectado
    const { enviarCorreo, correoDeGmail } = await import('./correo.js');
    const para = correoAdmin || correoDeGmail();
    if (para) {
      enviarCorreo({
        para,
        asunto: `🔔 ${quien} pidió acceso a Kads Studio`,
        titulo: `${quien} pidió acceso`,
        parrafos: [`${quien}${mail && mail !== quien ? ` (${mail})` : ''} quiere usar Kads Studio.`, 'Apruébalo y elige las secciones que puede usar en Usuarios. Cuando lo apruebes, le llega un correo y su pantalla entra sola.'],
        boton: enlace ? { url: enlace, texto: 'Revisar la solicitud' } : null,
      }).then((r) => !r.ok && console.warn(`[solicitudes] el correo al administrador no salió: ${r.error}`));
    }
    if (!PUERTO_DE_PRUEBA) {
      const { avisarEnChat } = await import('./oficina-chat.js');
      avisarEnChat(`🔔 ${quien}${mail && mail !== quien ? ` (${mail})` : ''} pidió acceso a Kads Studio. Apruébalo y elige sus secciones en Usuarios y accesos.`, [{ tipo: 'usuarios', titulo: 'Revisar la solicitud', href: '#/usuarios', ok: true }]);
    }
    return true;
  } catch (e) {
    console.error('[solicitudes]', e?.message || e);
    return false;
  } finally {
    enCurso.delete(clave);
  }
}
