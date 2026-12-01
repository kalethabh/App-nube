// (2026-12-01c) Las imágenes del carrusel de una landing terminada, copiadas al Embudo del mismo producto.
// (2026-12-01d) Ahora se copian TODAS sus fotos y videos (landings/medios.js), con lo que muestra cada uno, para que la
// conversación de WhatsApp los ponga donde mejor venden. El carrusel sigue siendo la parte de la galería (pestaña Imágenes).
// Sin IA y sin costo: solo se copian (WebP/AVIF → PNG y WebM/MOV/GIF → MP4 con ffmpeg, para enviarlos por WhatsApp).
// Viven en temp/_embudo-<id>/landing/NN-<hash>.<ext>, así que el embudo no depende de que la landing siga.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFile } from 'node:child_process';
import { listar as listarLandings, carpetaDe as carpetaLanding } from '../landings/index.js';
import { mediosDeLanding } from '../landings/medios.js';

export const RE_IMAGEN_LANDING = /^\d{2}-[a-f0-9]{8}\.(png|jpe?g|webp|avif|mp4|webm|mov|m4v|gif)$/;
export const LIMITE_WHATSAPP = 16 * 1024 * 1024; // WhatsApp no envía videos de más de 16 MB

/** Las landings terminadas de un producto que tienen fotos o videos, la más reciente primero. */
export function landingsDelProducto(productoId) {
  return listarLandings().landings
    .filter((l) => l.productoId === productoId && l.estado === 'lista' && !l.trabajando)
    .map((l) => {
      let medios = [];
      try { medios = mediosDeLanding(carpetaLanding(l.id)); } catch { /* carpeta incompleta */ }
      return { id: l.id, titulo: l.titulo || l.id, creado: l.creado, actualizado: l.actualizado || l.creado, cantidad: medios.filter((m) => m.carrusel).length, fotos: medios.filter((m) => m.tipo === 'imagen').length, videos: medios.filter((m) => m.tipo === 'video').length };
    })
    .filter((l) => l.fotos + l.videos > 0);
}

/** En qué punto está la landing del producto: 'lista' (terminada, con fotos o videos), 'sin-medios' (terminada pero
 *  sin fotos locales), 'en-proceso' (se está haciendo) o 'sin' (no hay landing de este producto). */
export function estadoLandingDelProducto(productoId) {
  const todas = listarLandings().landings.filter((l) => l.productoId === productoId);
  if (landingsDelProducto(productoId).length) return 'lista';
  if (todas.some((l) => l.trabajando || !['lista', 'error'].includes(l.estado))) return 'en-proceso';
  return todas.some((l) => l.estado === 'lista') ? 'sin-medios' : 'sin';
}

async function ffmpeg() {
  try {
    const { comprobarFfmpeg } = await import('../imagen-ads/local.js');
    return (await comprobarFfmpeg())?.bin || null;
  } catch {
    return null;
  }
}

const correr = (bin, args, timeout = 60000) => new Promise((ok) => execFile(bin, args, { timeout }, (err) => ok(!err)));
const ok = (f) => fs.existsSync(f) && fs.statSync(f).size > 0;

/** Copia todas las fotos y videos de la landing a la carpeta del embudo.
 *  Devuelve { id, titulo, fecha, imagenes:[carrusel], medios:[{archivo, origen, tipo, categoria, seccion, contexto, carrusel, bytes, pesado}] }. */
export async function copiarLanding(carpetaEmbudo, landingId, productoId) {
  const l = landingsDelProducto(productoId).find((x) => x.id === landingId);
  if (!l) return null;
  const origen = carpetaLanding(landingId);
  const lista = mediosDeLanding(origen);
  if (!lista.length) return null;
  const destino = path.join(carpetaEmbudo, 'landing');
  fs.mkdirSync(destino, { recursive: true });
  let bin;
  const medios = [];
  for (const [k, m] of lista.entries()) {
    const abs = path.join(origen, m.archivo);
    const ext = path.extname(abs).toLowerCase().replace('.jpeg', '.jpg');
    const base = `${String(k + 1).padStart(2, '0')}-${crypto.createHash('sha1').update(fs.readFileSync(abs)).digest('hex').slice(0, 8)}`;
    let nombre = `${base}${ext}`;
    if (['.webp', '.avif'].includes(ext)) {
      bin ??= await ffmpeg();
      const png = path.join(destino, `${base}.png`);
      if (ok(png) || (bin && (await correr(bin, ['-v', 'error', '-y', '-i', abs, '-frames:v', '1', png])) && ok(png))) nombre = `${base}.png`;
    } else if (['.webm', '.mov', '.m4v', '.gif'].includes(ext)) {
      bin ??= await ffmpeg();
      const mp4 = path.join(destino, `${base}.mp4`);
      const args = ['-v', 'error', '-y', '-i', abs, '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '26', '-pix_fmt', 'yuv420p', '-vf', 'scale=trunc(iw/2)*2:trunc(ih/2)*2', '-movflags', '+faststart', ...(ext === '.gif' ? ['-an'] : ['-c:a', 'aac']), mp4];
      if (ok(mp4) || (bin && (await correr(bin, args, 180000)) && ok(mp4))) nombre = `${base}.mp4`;
    }
    const final = path.join(destino, nombre);
    if (!fs.existsSync(final)) fs.copyFileSync(abs, final);
    const bytes = fs.statSync(final).size;
    medios.push({ archivo: `landing/${nombre}`, origen: m.archivo, tipo: m.tipo, categoria: m.categoria, seccion: m.seccion, contexto: m.contexto, carrusel: m.carrusel, bytes, pesado: m.tipo === 'video' && bytes > LIMITE_WHATSAPP });
  }
  return { id: l.id, titulo: l.titulo, fecha: new Date().toISOString(), imagenes: medios.filter((m) => m.carrusel && m.tipo === 'imagen').map((m) => ({ archivo: m.archivo, origen: m.origen })), medios };
}

/** Borra las copias que ya no usa ni la landing vinculada, ni ninguna sección (ni su imagen anterior), ni la conversación. */
export function limpiarCopias(carpetaEmbudo, e) {
  const dir = path.join(carpetaEmbudo, 'landing');
  if (!fs.existsSync(dir)) return;
  const conv = e.conversacion || {};
  const enUso = new Set([
    ...(e.landing?.imagenes || []).map((i) => i.archivo), ...(e.landing?.medios || []).map((i) => i.archivo),
    ...Object.values(e.imagenes || {}).flatMap((i) => [i?.archivo, i?.previa?.archivo]),
    ...[...(conv.mensajes || []), ...(conv.objeciones || [])].flatMap((m) => m?.medios || []),
  ].filter(Boolean));
  for (const f of fs.readdirSync(dir)) if (RE_IMAGEN_LANDING.test(f) && !enUso.has(`landing/${f}`)) fs.rmSync(path.join(dir, f), { force: true });
}
