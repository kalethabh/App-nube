// (2026-12-01c) CARRUSEL DE LA LANDING: las imágenes de la galería/carrusel principal de una landing terminada, para
// reutilizarlas en el Embudo sin generar ni pagar imágenes nuevas.
//
// Se leen del index.html final de temp/_landings/<id>/ (lo que se ve), en este orden de preferencia:
//   1. la galería de las plantillas propias (AMUNA y CEN): [data-seccion="galeria"] con sus miniaturas data-src;
//   2. en una landing clonada, el primer carrusel (.kc-carrusel o Swiper/Slick/Splide/Flickity…) que esté dentro de la
//      galería del producto, o si no, el primero de la página con al menos dos imágenes;
// Solo cuentan los archivos locales de la carpeta de la landing (ni placeholders grises, ni data:, ni enlaces externos),
// sin duplicados y de un tamaño razonable (los iconos y avatares chiquitos se saltan).
//
//   imagenesDelCarrusel(carpeta) -> [{ archivo, bytes }]   (archivo relativo a la carpeta de la landing)
//   guardarCarrusel(carpeta)     -> lo mismo, y lo deja en carrusel.json para el registro
import fs from 'node:fs';
import path from 'node:path';
import { parse } from 'node-html-parser';

const EXT = /\.(png|jpe?g|webp|avif)$/i;
const MIN_BYTES = 6 * 1024; // menos que esto suele ser un icono, una flecha o un avatar de 22 px
const MAX = 20;
const CARRUSEL = /(^|[\s_-])(kc-carrusel|swiper|slick|splide|flickity|glide|owl-carousel|carousel|slider|slideshow)([\s_-]|$)/i;
const GALERIA = /(product|producto|gallery|galeria|media)/i;

/** La ruta local de una imagen dentro de la carpeta, o null. */
function local(carpeta, src) {
  const s = String(src || '').trim().split(/[?#]/)[0];
  if (!s || /^(data:|blob:|gris:|https?:|\/\/)/i.test(s) || !EXT.test(s)) return null;
  let rel;
  try {
    rel = decodeURIComponent(s).replace(/^\.?\//, '');
  } catch {
    return null;
  }
  const abs = path.resolve(carpeta, rel);
  if (!abs.startsWith(path.resolve(carpeta) + path.sep)) return null;
  try {
    const st = fs.statSync(abs);
    if (!st.isFile() || st.size < MIN_BYTES) return null;
    return { archivo: path.relative(carpeta, abs).split(path.sep).join('/'), bytes: st.size };
  } catch {
    return null;
  }
}

const primeraDeSrcset = (v) => String(v || '').split(',')[0]?.trim().split(/\s+/)[0] || '';

/** Las fuentes candidatas de un nodo: el data-src de las miniaturas y el src/srcset de sus imágenes, en orden. */
function fuentesDe(nodo) {
  const out = [];
  for (const n of nodo.querySelectorAll('[data-src], img, source')) {
    out.push(n.getAttribute('data-src'), n.getAttribute('data-zoom'), n.getAttribute('src'), primeraDeSrcset(n.getAttribute('data-srcset')), primeraDeSrcset(n.getAttribute('srcset')));
  }
  return out.filter(Boolean);
}

function recoger(carpeta, nodo) {
  const vistas = new Set();
  const lista = [];
  for (const src of fuentesDe(nodo)) {
    const im = local(carpeta, src);
    if (!im || vistas.has(im.archivo)) continue;
    vistas.add(im.archivo);
    lista.push(im);
    if (lista.length >= MAX) break;
  }
  return lista;
}

const dentroDeGaleria = (n) => {
  for (let p = n; p && p.tagName; p = p.parentNode) if (GALERIA.test(p.getAttribute?.('class') || '') || GALERIA.test(p.getAttribute?.('id') || '')) return true;
  return false;
};

export function imagenesDelCarrusel(carpeta) {
  const html = path.join(carpeta, 'index.html');
  if (!fs.existsSync(html)) return [];
  // (2026-12-05b) la plantilla del Reto: las 7 piezas exportadas del carrusel (datos.json › galeria)
  if (fs.existsSync(path.join(carpeta, 'datos.json')) && fs.readFileSync(html, 'utf8').includes('PDPReto.render')) {
    try {
      const d = JSON.parse(fs.readFileSync(path.join(carpeta, 'datos.json'), 'utf8'));
      return (Array.isArray(d.galeria) ? d.galeria : []).map((g) => local(carpeta, g)).filter(Boolean).slice(0, MAX);
    } catch {
      return [];
    }
  }
  const raiz = parse(fs.readFileSync(html, 'utf8'));
  // 1. las plantillas propias marcan su galería
  const galeria = raiz.querySelector('[data-seccion="galeria"]');
  if (galeria) {
    const l = recoger(carpeta, galeria);
    if (l.length) return l;
  }
  // 2. los carruseles de una landing clonada: primero el de la galería del producto
  const carruseles = raiz.querySelectorAll('[class]').filter((n) => CARRUSEL.test(n.getAttribute('class') || ''));
  const conImagenes = [];
  for (const c of carruseles) {
    if (conImagenes.some((x) => x.nodo === c || x.nodo.querySelectorAll('*').includes(c))) continue; // el de afuera ya lo cubre
    const l = recoger(carpeta, c);
    if (l.length >= 2) conImagenes.push({ nodo: c, lista: l, galeria: dentroDeGaleria(c) });
  }
  return (conImagenes.find((x) => x.galeria) || conImagenes[0])?.lista || [];
}

export function guardarCarrusel(carpeta) {
  const imagenes = imagenesDelCarrusel(carpeta);
  fs.writeFileSync(path.join(carpeta, 'carrusel.json'), JSON.stringify({ fecha: new Date().toISOString(), imagenes }, null, 2));
  return imagenes;
}
