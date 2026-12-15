// EL PASE DE UNA LANDING (2026-12-14). Las landings se sirven aisladas (rutas/landings.js): desde ahí el navegador no manda la
// cookie de la sesión, así que con el ingreso con cuenta sus imágenes y estilos no abrirían. Quien ya entró recibe un
// enlace con un pase firmado que vale 2 horas, solo para ver ESA landing: /landing/p/<pase>/<id>/…
import crypto from 'node:crypto';

const SECRETO = crypto.randomBytes(32); // (al reiniciar la app los pases viejos dejan de servir y se piden otros solos)
const VALE_MS = 2 * 3600000;
const RE = /^\/landing\/p\/([0-9a-z]+)\.([\w-]{43})\/((?:plantilla\/)?[\w-]+)(\/.*)$/;
const firma = (vence, recurso) => crypto.createHmac('sha256', SECRETO).update(`${vence}|${recurso}`).digest('base64url');

/** La dirección con pase de una de /landing/<recurso>/… (recurso: <id> o plantilla/<pid>). */
export function conPase(recurso, resto) {
  const vence = (Date.now() + VALE_MS).toString(36);
  return `/landing/p/${vence}.${firma(vence, recurso)}/${recurso}/${resto}`;
}

/** null si la dirección no lleva pase; si lo lleva, { vale, url } con la dirección sin él. */
export function leerPase(url) {
  if (!String(url).startsWith('/landing/p/')) return null;
  const m = RE.exec(url);
  if (!m) return { vale: false, url: null };
  const [, vence, dada, recurso, resto] = m;
  const vale = parseInt(vence, 36) > Date.now() && crypto.timingSafeEqual(Buffer.from(dada), Buffer.from(firma(vence, recurso)));
  return { vale, url: `/landing/${recurso}${resto}` };
}
