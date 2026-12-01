// (2026-12-01b) Las imágenes del carrusel de una landing terminada, copiadas al Embudo del mismo producto.
// Sin IA y sin costo: solo se copian (y, si vienen en WebP/AVIF, se pasan a PNG con ffmpeg para enviarlas por
// WhatsApp). Viven en temp/_embudo-<id>/landing/NN-<hash>.<ext>, así que el embudo no depende de que la landing siga.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFile } from 'node:child_process';
import { listar as listarLandings, carpetaDe as carpetaLanding } from '../landings/index.js';
import { imagenesDelCarrusel } from '../landings/carrusel.js';

export const RE_IMAGEN_LANDING = /^\d{2}-[a-f0-9]{8}\.(png|jpe?g|webp|avif)$/;

/** Las landings terminadas de un producto que tienen carrusel, la más reciente primero. */
export function landingsDelProducto(productoId) {
  return listarLandings().landings
    .filter((l) => l.productoId === productoId && l.estado === 'lista' && !l.trabajando)
    .map((l) => {
      let cantidad = 0;
      try { cantidad = imagenesDelCarrusel(carpetaLanding(l.id)).length; } catch { /* carpeta incompleta */ }
      return { id: l.id, titulo: l.titulo || l.id, creado: l.creado, actualizado: l.actualizado || l.creado, cantidad };
    })
    .filter((l) => l.cantidad > 0);
}

async function ffmpeg() {
  try {
    const { comprobarFfmpeg } = await import('../imagen-ads/local.js');
    return (await comprobarFfmpeg())?.bin || null;
  } catch {
    return null;
  }
}

const correr = (bin, args) => new Promise((ok) => execFile(bin, args, { timeout: 60000 }, (err) => ok(!err)));

/** Copia el carrusel de la landing a la carpeta del embudo. Devuelve { id, titulo, fecha, imagenes:[{archivo, origen}] }. */
export async function copiarCarrusel(carpetaEmbudo, landingId, productoId) {
  const l = landingsDelProducto(productoId).find((x) => x.id === landingId);
  if (!l) return null;
  const origen = carpetaLanding(landingId);
  const lista = imagenesDelCarrusel(origen);
  if (!lista.length) return null;
  const destino = path.join(carpetaEmbudo, 'landing');
  fs.mkdirSync(destino, { recursive: true });
  let bin;
  const imagenes = [];
  for (const [k, im] of lista.entries()) {
    const abs = path.join(origen, im.archivo);
    const ext = path.extname(abs).toLowerCase().replace('.jpeg', '.jpg');
    const base = `${String(k + 1).padStart(2, '0')}-${crypto.createHash('sha1').update(fs.readFileSync(abs)).digest('hex').slice(0, 8)}`;
    let nombre = `${base}${ext}`;
    if (['.webp', '.avif'].includes(ext)) {
      bin ??= await ffmpeg();
      const png = path.join(destino, `${base}.png`);
      if (fs.existsSync(png) || (bin && (await correr(bin, ['-v', 'error', '-y', '-i', abs, '-frames:v', '1', png])) && fs.existsSync(png) && fs.statSync(png).size > 0)) nombre = `${base}.png`;
    }
    if (!fs.existsSync(path.join(destino, nombre))) fs.copyFileSync(abs, path.join(destino, nombre));
    imagenes.push({ archivo: `landing/${nombre}`, origen: im.archivo });
  }
  return { id: l.id, titulo: l.titulo, fecha: new Date().toISOString(), imagenes };
}

/** Borra las copias que ya no usa ni el carrusel vinculado ni ninguna sección (ni su imagen anterior). */
export function limpiarCopias(carpetaEmbudo, e) {
  const dir = path.join(carpetaEmbudo, 'landing');
  if (!fs.existsSync(dir)) return;
  const enUso = new Set([...(e.landing?.imagenes || []).map((i) => i.archivo), ...Object.values(e.imagenes || {}).flatMap((i) => [i?.archivo, i?.previa?.archivo])].filter(Boolean));
  for (const f of fs.readdirSync(dir)) if (RE_IMAGEN_LANDING.test(f) && !enUso.has(`landing/${f}`)) fs.rmSync(path.join(dir, f), { force: true });
}
