// (2026-12-01d) TODAS LAS FOTOS Y VIDEOS DE UNA LANDING TERMINADA, para el Embudo de WhatsApp.
//
// El carrusel (carrusel.js) era solo la galería. Aquí se recoge todo lo que se ve en la página, en el orden en que se
// lee (galería, beneficios, testimonios, modo de uso, ingredientes, oferta, videos…), y cada medio se etiqueta con lo
// que muestra («categoria»), para que la conversación de WhatsApp lo ponga en la etapa donde mejor vende.
//
//   mediosDeLanding(carpeta) -> [{ archivo, bytes, tipo:'imagen'|'video', seccion, categoria, contexto, carrusel }]
//
// Solo cuentan archivos locales de la carpeta de la landing (ni placeholders, ni data:, ni enlaces externos, ni ..),
// sin duplicados; las imágenes muy chicas (iconos, flechas, avatares de 22 px) se saltan. Sin IA y sin costo.
import fs from 'node:fs';
import path from 'node:path';
import { parse } from 'node-html-parser';
import { imagenesDelCarrusel } from './carrusel.js';

const EXT_IMAGEN = /\.(png|jpe?g|webp|avif)$/i;
const EXT_VIDEO = /\.(mp4|webm|mov|m4v|gif)$/i; // el GIF se pasa a MP4 al copiarlo (WhatsApp lo envía como video)
const MIN_BYTES = 6 * 1024;
const MAX_VIDEO = 64 * 1024 * 1024; // más que esto no tiene sentido copiarlo para un chat
export const MAX_MEDIOS = 40;

// Lo que muestra cada sección de las plantillas propias (AMUNA y CEN marcan sus secciones con data-seccion)
export const CATEGORIA_DE_SECCION = Object.freeze({
  galeria: 'producto', creativo: 'creativo', creativos: 'creativo', dolor: 'dolor', 'titulo-y-beneficios': 'beneficio',
  comparacion: 'beneficio', 'comparacion-costo': 'beneficio', ingredientes: 'ingredientes', pasos: 'uso', ruta: 'resultado',
  encuesta: 'resultado', 'testimonio-destacado': 'testimonio', 'ellas-cuentan': 'testimonio', experiencias: 'testimonio',
  'experiencias-fotos': 'testimonio', historias: 'testimonio', resenas: 'testimonio', cuidado: 'experto',
  'medico-asesor': 'experto', profesionales: 'experto', 'registro-sanitario': 'confianza', 'compra-clara': 'confianza',
  'aviso-pedido': 'confianza', oferta: 'oferta',
});
// Secciones cuyas imágenes no sirven en un chat (avatares de la barra social, logos del pie, barras fijas)
const IGNORAR = new Set(['prueba-social', 'pie', 'barra-fija', 'barra-superior', 'franja']);

export const NOMBRE_CATEGORIA = Object.freeze({
  producto: 'Producto', dolor: 'Problema', beneficio: 'Beneficio', ingredientes: 'Ingredientes', uso: 'Modo de uso',
  resultado: 'Resultados', testimonio: 'Testimonio', experto: 'Profesional', confianza: 'Confianza', oferta: 'Oferta',
  creativo: 'Creativo', otro: 'Otra',
});

// Para landings clonadas (sin data-seccion): se adivina por las clases, el id y el título cercano
const PISTAS = [
  ['testimonio', /testimon|review|rese[ñn]a|opini[oó]n|cliente|ugc|experienc|historia|stories|valoraci/i],
  ['uso', /paso|how.?to|modo.de.uso|c[oó]mo.(se.)?usa|step|instruc|aplica/i],
  ['ingredientes', /ingredient|f[oó]rmula|componente|contiene/i],
  ['dolor', /dolor|problema|pain|sufr|cansad|molest/i],
  ['resultado', /antes|despu[eé]s|before|after|resultado|result|transforma/i],
  ['experto', /m[eé]dic|doctor|dermat|especialista|expert|profesional|nutricion/i],
  ['confianza', /garant[ií]a|invima|registro|certific|guarantee|pago.contra|contraentrega/i],
  ['oferta', /oferta|combo|precio|price|bundle|offer|descuento|unidades|kit/i],
  ['beneficio', /benefici|ventaja|feature|por.qu[eé]|compar/i],
  ['producto', /product|producto|gallery|galer[ií]a|media|carrusel|carousel|slider|swiper|hero/i],
];

/** La ruta local de un archivo dentro de la carpeta, o null. */
function local(carpeta, src, video) {
  const s = String(src || '').trim().split(/[?#]/)[0];
  if (!s || /^(data:|blob:|gris:|https?:|\/\/)/i.test(s)) return null;
  const esVideo = EXT_VIDEO.test(s);
  if (!esVideo && !EXT_IMAGEN.test(s)) return null;
  if (video && !esVideo) return null;
  let rel;
  try { rel = decodeURIComponent(s).replace(/^\.?\//, ''); } catch { return null; }
  const abs = path.resolve(carpeta, rel);
  if (!abs.startsWith(path.resolve(carpeta) + path.sep)) return null;
  try {
    const st = fs.statSync(abs);
    if (!st.isFile() || st.size < (esVideo ? 1024 : MIN_BYTES) || st.size > MAX_VIDEO) return null;
    return { archivo: path.relative(carpeta, abs).split(path.sep).join('/'), bytes: st.size, tipo: esVideo ? 'video' : 'imagen' };
  } catch {
    return null;
  }
}

const primeraDeSrcset = (v) => String(v || '').split(',')[0]?.trim().split(/\s+/)[0] || '';
const limpio = (t, max) => String(t || '').replace(/\s+/g, ' ').trim().slice(0, max);

/** La sección de la landing a la que pertenece un nodo, con su categoría y un poco de texto para entender qué muestra. */
function ubicar(nodo) {
  let marcada = null, pista = '', contenedor = null;
  for (let p = nodo.parentNode; p && p.tagName; p = p.parentNode) {
    const s = p.getAttribute?.('data-seccion');
    if (s && !marcada) marcada = s;
    if (!contenedor && /^(ARTICLE|FIGURE|LI)$/.test(p.tagName)) contenedor = p;
    if (!marcada) pista += ` ${p.getAttribute?.('class') || ''} ${p.getAttribute?.('id') || ''} ${p.getAttribute?.('aria-label') || ''}`;
    if (marcada) {
      const t = p.querySelector('h1, h2, h3');
      return { seccion: marcada, categoria: CATEGORIA_DE_SECCION[marcada] || 'otro', titulo: limpio(t?.text, 90), contenedor };
    }
    if (/^(SECTION|MAIN|BODY)$/.test(p.tagName)) {
      const t = p.tagName === 'SECTION' ? p.querySelector('h1, h2, h3') : null;
      const texto = `${pista} ${t?.text || ''} ${nodo.getAttribute?.('alt') || ''}`;
      const cat = PISTAS.find(([, re]) => re.test(texto))?.[0] || 'otro';
      return { seccion: null, categoria: cat, titulo: limpio(t?.text, 90), contenedor };
    }
  }
  return { seccion: null, categoria: 'otro', titulo: '', contenedor };
}

// (2026-12-05b) La plantilla del Reto dibuja la página con JavaScript (el index.html solo trae <div id="pdp">): sus fotos
// y videos salen de datos.json, sección por sección. Lo de muestra (reseñas, caras y videos de clientes) no va al embudo.
const SECCION_RETO = {
  galeria: 'producto', img_paquete: 'oferta', ofertas: 'oferta', regalos: 'oferta', ingredientes: 'ingredientes', beneficios: 'beneficio',
  razones: 'beneficio', comparacion: 'beneficio', bloque_oscuro: 'resultado', sientete: 'resultado', garantia: 'confianza',
  desplegables: 'uso', repetir: 'producto', iconos: 'beneficio', resenas: 'testimonio', prueba: 'testimonio', lista_resenas: 'testimonio', videos: 'testimonio',
};
const MUESTRAS_RETO = new Set(['resenas', 'prueba', 'lista_resenas', 'videos']);
/** ¿Es una landing de la plantilla del Reto? (datos.json + la llamada a PDPReto en el index.html) */
export const esReto = (carpeta) => fs.existsSync(path.join(carpeta, 'datos.json')) && fs.existsSync(path.join(carpeta, 'index.html')) && fs.readFileSync(path.join(carpeta, 'index.html'), 'utf8').includes('PDPReto.render');
export function mediosDeReto(carpeta) {
  let d;
  let muestras = true;
  try {
    d = JSON.parse(fs.readFileSync(path.join(carpeta, 'datos.json'), 'utf8'));
    muestras = JSON.parse(fs.readFileSync(path.join(carpeta, 'landing.json'), 'utf8'))?.reto?.muestras !== false;
  } catch {
    return [];
  }
  const lista = [];
  const vistos = new Set();
  for (const [k, v] of Object.entries(d || {})) {
    if (k === 'carrusel' || k === 'marca' || k === 'pie' || (muestras && MUESTRAS_RETO.has(k))) continue;
    const titulo = limpio([v?.titulo, v?.titulo_acento].filter((x) => typeof x === 'string').join(' '), 90);
    const rutas = [...new Set(JSON.stringify(v).match(/"fotos\/[^"]+"/g)?.map((x) => x.slice(1, -1)) || [])];
    for (const r of rutas) {
      if (lista.length >= MAX_MEDIOS) break;
      if (/-hd\./.test(r) || vistos.has(r)) continue;
      const m = local(carpeta, r, false) || local(carpeta, r, true);
      if (!m) continue;
      vistos.add(r);
      lista.push({ ...m, seccion: k, categoria: SECCION_RETO[k] || 'otro', contexto: titulo, carrusel: k === 'galeria' });
    }
  }
  return lista;
}

/** Todas las fotos y videos de la landing terminada, en orden de lectura. */
export function mediosDeLanding(carpeta) {
  const html = path.join(carpeta, 'index.html');
  if (!fs.existsSync(html)) return [];
  if (esReto(carpeta)) return mediosDeReto(carpeta);
  const raiz = parse(fs.readFileSync(html, 'utf8'));
  const carrusel = new Set(imagenesDelCarrusel(carpeta).map((i) => i.archivo));
  const vistos = new Set();
  const lista = [];
  for (const n of raiz.querySelectorAll('img, video, source, [data-src]')) {
    if (lista.length >= MAX_MEDIOS) break;
    const enVideo = n.tagName === 'VIDEO' || (n.tagName === 'SOURCE' && n.parentNode?.tagName === 'VIDEO');
    const fuentes = enVideo ? [n.getAttribute('src')] : [n.getAttribute('data-src'), n.getAttribute('src'), primeraDeSrcset(n.getAttribute('srcset'))];
    for (const src of fuentes.filter(Boolean)) {
      const m = local(carpeta, src, enVideo);
      if (!m || vistos.has(m.archivo)) continue;
      const u = ubicar(n);
      if (u.seccion && IGNORAR.has(u.seccion)) break;
      vistos.add(m.archivo);
      const categoria = carrusel.has(m.archivo) && u.categoria === 'otro' ? 'producto' : u.categoria;
      const alt = limpio(n.getAttribute('alt') || n.getAttribute('aria-label'), 120);
      const cuerpo = u.contenedor ? limpio(u.contenedor.text, 160) : '';
      lista.push({ ...m, seccion: u.seccion, categoria, contexto: limpio([u.titulo, alt, cuerpo].filter(Boolean).join(' · '), 240), carrusel: carrusel.has(m.archivo) });
      break; // un nodo aporta un solo medio (su fuente principal)
    }
  }
  return lista;
}
