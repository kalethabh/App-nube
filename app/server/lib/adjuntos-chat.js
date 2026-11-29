// (2026-11-29e) Los archivos que se le pasan a un chat de la app (la oficina, la investigación de mercado): imagen, PDF,
// Word/texto y (si el chat lo acepta) un video. Cada uno en <base>/<id>/ con su meta.json. Sacado de lib/oficina-chat.js
// para que los dos chats guarden igual.
//
//   guardarAdjunto(base, bytes, nombre, { videos }) -> meta { id, nombre, tipo, archivo, bytes, fecha }
//   metaDe(base, id) -> meta | null       rutaDe(base, id, archivo) -> ruta | null (archivo o su texto.md)
//   RE_ADJUNTO
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { leerJSON } from './archivos.js';
import { escribirJSON, ErrorApp } from './productos.js';

export const RE_ADJUNTO = /^[a-f0-9]{12}$/;
const limpio = (t, n = 2000) => String(t ?? '').replace(/\r/g, '').trim().slice(0, n);
const esVideo = (b) => b.length > 12 && b.slice(4, 8).toString('latin1') === 'ftyp' && /^(isom|iso\d|mp4\d|mp41|mp42|qt {2}|M4V |avc1|dash)/.test(b.slice(8, 12).toString('latin1'));

export function metaDe(base, id) {
  if (!RE_ADJUNTO.test(String(id || ''))) return null;
  const m = leerJSON(path.join(base, id, 'meta.json'));
  return m?.id === id ? m : null;
}

export function rutaDe(base, id, archivo) {
  const m = metaDe(base, id);
  return m && (archivo === m.archivo || archivo === 'texto.md') ? path.join(base, id, archivo) : null;
}

/** Guarda un archivo (hasta lo que deje la ruta): imagen normalizada, PDF, Word/texto (con su texto.md) o video. */
export async function guardarAdjunto(base, bytes, nombre = '', { videos = true } = {}) {
  if (!Buffer.isBuffer(bytes) || !bytes.length) throw new ErrorApp(400, 'No llegó ningún archivo.');
  const id = crypto.randomBytes(6).toString('hex');
  const dir = path.join(base, id);
  const original = limpio(nombre, 120).replace(/[\\/:*?"<>|\u0000-\u001f]+/g, ' ').trim() || 'archivo';
  const ext = (path.extname(original).slice(1) || '').toLowerCase();
  const { formatoDeBytes } = await import('./productos.js');
  let meta = null;
  fs.mkdirSync(dir, { recursive: true });
  try {
    if (esVideo(bytes) || ['mp4', 'mov', 'webm', 'm4v'].includes(ext)) {
      if (!videos) throw new ErrorApp(400, 'Aquí no se pueden pasar videos: sube una imagen, un PDF, un Word o un texto.');
      const archivo = `archivo.${['mov', 'webm', 'm4v'].includes(ext) ? ext : 'mp4'}`;
      fs.writeFileSync(path.join(dir, archivo), bytes);
      meta = { tipo: 'video', archivo };
    } else if (formatoDeBytes(bytes)) {
      const { normalizarImagen } = await import('./imagen-ads/local.js');
      const abs = await normalizarImagen(bytes, path.join(dir, 'archivo'), formatoDeBytes(bytes));
      meta = { tipo: 'imagen', archivo: path.basename(abs) };
    } else {
      const { investigacionATexto } = await import('./imagen-ads/biblioteca-referencias.js');
      const r = investigacionATexto(bytes, original);
      if (!r) throw new ErrorApp(400, 'No pude leer ese archivo. Pásamelo como imagen, PDF, Word (.docx) o texto.');
      if (r.pdf) {
        fs.writeFileSync(path.join(dir, 'archivo.pdf'), bytes);
        meta = { tipo: 'pdf', archivo: 'archivo.pdf' };
      } else {
        const archivo = `archivo.${ext === 'docx' ? 'docx' : ['md', 'csv', 'txt', 'json', 'html'].includes(ext) ? ext : 'txt'}`;
        fs.writeFileSync(path.join(dir, archivo), bytes);
        fs.writeFileSync(path.join(dir, 'texto.md'), r.texto.slice(0, 200000));
        meta = { tipo: 'documento', archivo };
      }
    }
  } catch (e) {
    fs.rmSync(dir, { recursive: true, force: true });
    throw e;
  }
  meta = { id, nombre: original, ...meta, bytes: bytes.length, fecha: new Date().toISOString() };
  escribirJSON(path.join(dir, 'meta.json'), meta);
  return meta;
}
