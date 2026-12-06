// LANDING CON LA PLANTILLA DEL RETO (eCom Society) (2026-12-05). Pedido de Kaleth: «Para la creación de landing quiero
// hacerlo como lo hacen aquí en la skill con la estructura de landing, quiero poder seguir viendo la previsual y generar
// las imágenes con gpt. Quiero hacerlo tal cuál como lo hace la skill» (la skill `reto:tienda` de
// github.com/ecommaster777/reto-ecom-society, copiada sin cambios en .claude/skills/_externo/ecom-society/).
//
// La página NO se diseña: se llena la plantilla fija (29 bloques + carrusel de 7 piezas) con un datos.json que copia la
// forma de datos-ejemplo.json campo por campo. Nunca se tocan pdp-reto.css/js ni galeria-reto.css/js. Como la skill, va
// en pasos y el dueño aprueba cada uno antes de seguir:
//   1 · estructura  la IA dice qué va en cada uno de los 29 bloques para SU producto; los 3 paquetes con su margen
//                   (costo real de 1, 2 y 3 unidades + pasarela; cada paquete ≥ 60 %).
//   2 · copy        la IA escribe datos.json con las reglas de la skill `copy` y el prompt de cada foto. La previsual
//                   ya se ve (con las fotos en gris).
//   3 · fotos       se muestran cuántas imágenes y su costo; con su sí, ChatGPT (o Gemini, según Ajustes) hace cada
//                   foto con la foto del producto de referencia. Después se arma la página, se exporta el carrusel
//                   (7 piezas a 2160 px) y se vuelve a armar: el prototipo con su previsual. Aprobación 3.
//   4 · lista       (Shopify con la plantilla de la skill queda para después; hoy: descargar o «Subir a Shopify»).
// Reseñas, videos y número de clientes: como en la skill, el prototipo lleva reseñas de muestra escritas por la IA,
// marcadas; «Quitar las de muestra» deja vacías esas listas (la plantilla esconde los bloques), como pide la skill
// antes de prender anuncios. Los videos de clientes no se hacen aquí (cobrarían en kie.ai): ese bloque queda escondido.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFile } from 'node:child_process';
import { createRequire } from 'node:module';
import { RAIZ } from '../rutas.js';
import { leerJSON } from '../archivos.js';
import { escribirJSON, leerFicha, listarProductos, rutaFoto, rutaLogo } from '../productos.js';
import { modoPrueba } from '../procesos.js';
import { agente } from './plantilla.js';
import { revisarCopyReto, revisarTitulos, limpiarTitulos, ponerRuta, TITULOS_IMPORTANTES, LARGO_TITULO } from './copy-reto.js';

export const DIR_RETO = path.join(RAIZ, '.claude', 'skills', '_externo', 'ecom-society');
const PLANTILLA = path.join(DIR_RETO, 'tienda', 'plantilla');
export const retoDisponible = () => ['datos-ejemplo.json', 'pdp-reto.css', 'pdp-reto.js', 'galeria-reto.css', 'galeria-reto.js'].every((f) => fs.existsSync(path.join(PLANTILLA, f)));
export const ejemploReto = () => JSON.parse(fs.readFileSync(path.join(PLANTILLA, 'datos-ejemplo.json'), 'utf8'));
const leerPlantilla = (f) => fs.readFileSync(path.join(PLANTILLA, f), 'utf8');
const rel = (carpeta, f) => path.relative(RAIZ, path.join(carpeta, f)).replace(/\\/g, '/');
const T = (x, n = 600) => (typeof x === 'string' ? x.trim().slice(0, n) : '');

export const EQUIPO_RETO = [
  { id: 'reto-estructura', nombre: 'Emilio', rol: 'Estratega (la estructura de 29 bloques)', archivo: 'reto-estructura.json' },
  { id: 'reto-copy', nombre: 'Valeria', rol: 'Copywriter (los textos y las fotos)', archivo: 'reto-copy.json' },
  { id: 'reto-cambios', nombre: 'Valeria', rol: 'Copywriter (tus cambios)', archivo: 'reto-cambios.json' },
  { id: 'reto-revision', nombre: 'Renata', rol: 'Revisora (cada foto contra la del producto)', archivo: 'reto-revision.json' },
  // (2026-12-05d) «Plantilla ganadora» de una vez: un agente por grupo de secciones (a la vez), las fotos y un revisor
  { id: 'reto-g1', nombre: 'Valeria', rol: 'Copywriter (portada y oferta)', archivo: 'reto-g1.json' },
  { id: 'reto-g2', nombre: 'Tomás', rol: 'Copywriter (beneficios y razones)', archivo: 'reto-g2.json' },
  { id: 'reto-g3', nombre: 'Lucía', rol: 'Copywriter (prueba social y preguntas)', archivo: 'reto-g3.json' },
  { id: 'reto-g4', nombre: 'Andrés', rol: 'Copywriter (el carrusel)', archivo: 'reto-g4.json' },
  { id: 'reto-fotos', nombre: 'Mateo', rol: 'Director de fotos (una idea por foto)', archivo: 'reto-fotos-ideas.json' },
  { id: 'reto-revisor', nombre: 'Renata', rol: 'Revisora (un solo tono y las reglas de la skill copy)', archivo: 'reto-revisor.json' },
];
const Q = (id) => EQUIPO_RETO.find((q) => q.id === id);
/** Los 4 grupos de secciones de datos.json (cada uno lo escribe un agente distinto, a la vez). */
export const GRUPOS_RETO = [
  { n: 1, id: 'reto-g1', nombre: 'portada y oferta', claves: ['nombre_producto', 'marca', 'barra', 'cinta', 'prueba', 'categoria', 'titulo', 'frase', 'iconos', 'ofertas', 'texto_por_unidad', 'texto_ahorro', 'regalos_titulo', 'regalos', 'entrega', 'suscripcion', 'botones', 'desplegables'], nota: 'Tú decides la marca: colores del empaque del producto (principal, acento, fresco, tinta, fondo, blanco; en #hex) y fuentes de Google Fonts (titulos y textos). Íconos disponibles: gota, persona, corazon, check, rayo, escudo, capsula, fruta, hoja, montana, sol, vaso, frasco, mas, chat, estrella, camion.' },
  { n: 2, id: 'reto-g2', nombre: 'beneficios y razones', claves: ['bloque_oscuro', 'ingredientes', 'sientete', 'beneficios', 'razones', 'comparacion', 'garantia', 'repetir'], nota: '' },
  { n: 3, id: 'reto-g3', nombre: 'prueba social y preguntas', claves: ['resenas', 'videos', 'preguntas', 'lista_resenas', 'pie'], nota: 'Las preguntas frecuentes responden las objeciones de la investigación (también el pago contraentrega y el WhatsApp).' },
  { n: 4, id: 'reto-g4', nombre: 'carrusel', claves: ['carrusel'], nota: 'Las 7 piezas del carrusel de la galería. En la información nutrimental, solo lo que diga la ficha; sin dosis si no hay.' },
];
/** La sección donde va una foto en el ejemplo (para que el director de fotos sepa qué escena es). */
export function seccionDeFoto(ej, archivo) {
  for (const [k, v] of Object.entries(ej)) if (JSON.stringify(v).includes(`"${archivo}"`)) return k;
  return '';
}

// Los 29 bloques, tal cual los lista la skill (Paso 1).
export const BLOQUES_RETO = [
  'Barra de oferta con cuenta regresiva', 'Encabezado con logo', 'Cinta de beneficios', 'Carrusel de 7 piezas', 'Estrellas y caritas de clientes',
  'Categoría y título con el resultado', 'Una frase', 'Seis beneficios', 'Precio con ahorro', 'Tres paquetes', 'Regalos desbloqueados',
  'Fecha de entrega', 'Botón con el precio', 'Suscripción', 'Desplegables', 'Bloque oscuro con un número grande', 'Ingredientes en carrusel',
  'Reseñas con fotos de clientes', '«Siéntete mejor» con el producto sin fondo', 'Beneficios reales con fotos', 'Botón y cinta', 'Cinco razones',
  'Comparación contra otras marcas (6 puntos)', 'Garantía', 'Videos de clientes', 'La oferta otra vez', 'Preguntas frecuentes', 'Lista de reseñas',
  'Pie con advertencias y país',
];
export const ICONOS_RETO = ['gota', 'persona', 'corazon', 'check', 'rayo', 'escudo', 'capsula', 'fruta', 'hoja', 'montana', 'sol', 'vaso', 'frasco', 'mas', 'chat', 'estrella', 'camion'];
export const MARGEN_MINIMO = 0.6;
// Las fotos que no se piden a la IA: el carrusel (se exporta), el logo y el frasco sin fondo (de tu producto), las
// copias «hd» (la misma foto) y los videos (no se hacen aquí).
const RE_NO_SE_GENERA = /^fotos\/(galeria-\d+\.(png|jpg)|logo\.png|frasco\.png|principal-hd\.jpg|garantia-retrato-hd\.jpg|video-\d+\.mp4)$/;
const RE_FOTO = /^fotos\/[a-z0-9][a-z0-9-]{0,60}\.(jpg|png|mp4)$/;
// la skill: «candid iPhone photo, natural light, real skin texture, unretouched, everyday home, not a studio shot». Nada de textos.
const REALISMO_RETO = 'Candid iPhone photo, natural light, real skin texture, unretouched, everyday home, not a studio shot. No text, no captions, no logos other than the product label, no watermark.';

// ---------------------------------------------------------------- precios, moneda y margen (Paso 1)
const numero = (x) => {
  const n = Number(String(x ?? '').replace(/[^\d.,]/g, '').replace(/\.(?=\d{3}(\D|$))/g, '').replace(',', '.'));
  return Number.isFinite(n) && n > 0 ? n : null;
};
/** Monedas: Colombia (COP), Ecuador (USD) y Guatemala (GTQ). Pesos colombianos por defecto. */
export const MONEDAS_RETO = { COP: { pais: 'Colombia', idioma: 'es-CO' }, USD: { pais: 'Ecuador', idioma: 'es-EC' }, GTQ: { pais: 'Guatemala', idioma: 'es-GT' } };
/**
 * { moneda, uno, dos, tres, antes?, costoUnidad?, envio?, costos?: {uno,dos,tres}, recaudo? (o comision), devoluciones?, margenMinimo?, whatsapp? } -> limpio | null
 * El costo de cada paquete: el de una unidad por las unidades, más el envío una vez por pedido (o los 3 costos escritos).
 */
export function limpiarPreciosReto(x) {
  if (!x || typeof x !== 'object') return null;
  const moneda = MONEDAS_RETO[x.moneda] ? x.moneda : 'COP';
  const p = { moneda, uno: numero(x.uno), dos: numero(x.dos), tres: numero(x.tres), antes: numero(x.antes) };
  if (!p.uno || !p.dos || !p.tres) return null;
  const unidad = numero(x.costoUnidad);
  const envio = numero(x.envio) || 0;
  let c = x.costos && typeof x.costos === 'object' ? { uno: numero(x.costos.uno), dos: numero(x.costos.dos), tres: numero(x.costos.tres) } : null;
  if (unidad) {
    c = { uno: unidad + envio, dos: unidad * 2 + envio, tres: unidad * 3 + envio };
    p.costoUnidad = unidad;
    p.envio = envio;
  }
  p.costos = c && c.uno && c.dos && c.tres ? c : null;
  // (2026-12-05c) Kaleth: el margen «sobre lo que de verdad se cobra»: la comisión de recaudo contraentrega y las
  // devoluciones (o la tasa de entrega real del producto) salen de Ajustes › Ventas; `comision` es el nombre viejo.
  const pc = (v, max) => {
    const n = Number(v);
    return v !== '' && v !== null && v !== undefined && Number.isFinite(n) && n >= 0 && n <= max ? n : null;
  };
  p.recaudo = pc(x.recaudo ?? x.comision ?? x.pasarela, 50) ?? 0;
  p.devoluciones = pc(x.devoluciones, 90) ?? 0;
  p.margenMinimo = pc(x.margenMinimo, 95) ?? MARGEN_MINIMO * 100;
  if (x.fuenteDevoluciones === 'real') p.fuenteDevoluciones = 'real';
  p.whatsapp = String(x.whatsapp || '').replace(/\D/g, '').slice(0, 15);
  if (p.whatsapp.length < 8) p.whatsapp = '';
  return p;
}
export const formato = (moneda, v) => {
  if (moneda === 'COP') return `$${Math.round(v).toLocaleString('es-CO').replace(/,/g, '.')}`;
  const n = (Math.round(v * 100) / 100).toFixed(2);
  return moneda === 'GTQ' ? `Q${n}` : `$${n}`;
};
/** Los nombres de los 3 paquetes (el tercero, el destacado, lleva su precio). */
export const nombresOfertas = (p) => ['1 unidad', '2 unidades', `Tratamiento completo x3 ${formato(p?.moneda || 'COP', p?.tres || 0)}`];
/**
 * El margen de un paquete sobre lo que de verdad se cobra (contraentrega), por cada pedido despachado:
 *   cobrado = precio × entrega (entrega = 1 − devoluciones)
 *   margen  = (cobrado − recaudo % de lo cobrado − costo del producto × entrega − envío) / cobrado
 * El producto devuelto vuelve a la bodega (se paga solo el de los entregados); el envío se paga en todos los pedidos.
 */
export function margenPaquete(p, k, unidades) {
  const precio = p[k];
  if (!p.costos || !precio) return null;
  const envio = p.costoUnidad ? p.envio || 0 : 0;
  const producto = p.costoUnidad ? p.costoUnidad * unidades : p.costos[k];
  const entrega = 1 - (p.devoluciones ?? 0) / 100;
  const cobrado = precio * entrega;
  if (cobrado <= 0) return null;
  return (cobrado - (cobrado * (p.recaudo ?? p.comision ?? 0)) / 100 - producto * entrega - envio) / cobrado;
}
/** Los 3 paquetes con su margen (margenPaquete). ok = el mínimo de Ajustes › Ventas (60 % por defecto) o más. */
export function paquetesReto(p) {
  const nombres = nombresOfertas(p);
  const minimo = (p.margenMinimo ?? MARGEN_MINIMO * 100) / 100;
  return [['uno', 1], ['dos', 2], ['tres', 3]].map(([k, unidades], i) => {
    const precio = p[k];
    const margen = margenPaquete(p, k, unidades);
    return { nombre: nombres[i], unidades, destacado: i === 2, precio, antes: p.antes ? p.antes * unidades : unidades > 1 ? p.uno * unidades : null, costo: p.costos?.[k] ?? null, margen: margen === null ? null : Math.round(margen * 1000) / 10, ok: margen === null ? null : margen >= minimo - 1e-9, minimo: Math.round(minimo * 1000) / 10 };
  });
}

// ---------------------------------------------------------------- la forma de datos.json (igual al ejemplo)
const permitidoVacio = (ruta) => /^(whatsapp|ofertas\[\d\]\.(antes|ahorro|etiqueta|etiqueta_color|regalo)|regalos\[\d\]\.antes)$/.test(ruta);
const LARGO_VARIABLE = { 'preguntas.items': [6, 8], 'pie.links': [1, 10], 'pie.legal': [1, 6], 'videos.items': [0, 3], 'resenas.items': [0, 3], 'resenas.fotos': [0, 5], 'lista_resenas.items': [0, 3], 'prueba.caras': [0, 4], 'desplegables': [3, 8], 'carrusel.p7.ingredientes': [1, 8] };
/** Las diferencias de forma entre d y el ejemplo (mismos campos, mismas cantidades, íconos válidos, rutas de fotos). */
export function diferenciasDeForma(d, ej = ejemploReto(), ruta = '') {
  const errores = [];
  const ver = (a, e, r) => {
    if (errores.length > 40) return;
    if (Array.isArray(e)) {
      if (!Array.isArray(a)) return errores.push(`${r}: tiene que ser una lista (como en el ejemplo).`);
      const clave = r.replace(/\[\d+\]/g, '');
      const [min, max] = LARGO_VARIABLE[clave] || [e.length, e.length];
      if (a.length < min || a.length > max) errores.push(`${r}: lleva ${min === max ? min : `de ${min} a ${max}`} elementos (tiene ${a.length}).`);
      a.forEach((x, i) => ver(x, e[Math.min(i, e.length - 1)] ?? e[0], `${r}[${i}]`));
      return;
    }
    if (e && typeof e === 'object') {
      if (!a || typeof a !== 'object' || Array.isArray(a)) return errores.push(`${r || 'datos'}: tiene que ser un objeto como en el ejemplo.`);
      for (const k of Object.keys(e)) ver(a[k], e[k], r ? `${r}.${k}` : k);
      return;
    }
    if (typeof e === 'number') {
      if (typeof a !== 'number' || !Number.isFinite(a)) errores.push(`${r}: tiene que ser un número.`);
      return;
    }
    if (typeof e === 'string') {
      if (typeof a !== 'string') return errores.push(`${r}: falta (texto).`);
      if (!a.trim() && e.trim() && !permitidoVacio(r)) return errores.push(`${r}: está vacío.`);
      if (/^fotos\//.test(e) && !RE_FOTO.test(a)) errores.push(`${r}: tiene que ser una foto «fotos/nombre.jpg» (minúsculas, sin espacios).`);
      if (/\.icono$/.test(r) && !ICONOS_RETO.includes(a)) errores.push(`${r}: «${a}» no es un ícono disponible (${ICONOS_RETO.join(', ')}).`);
      if (/\{\{|\[falta|XX|Lorem/i.test(a)) errores.push(`${r}: quedó una variable o un texto de relleno.`);
      if (/—/.test(a)) errores.push(`${r}: sin guiones largos (—), regla de la skill copy.`);
      if (/<\/(?!b>)/i.test(a)) errores.push(`${r}: sin etiquetas HTML (solo <b>…</b>).`);
    }
  };
  ver(d, ej, ruta);
  return errores;
}

/** Lo que pone el código (no la IA): precios de los paquetes, la fecha de la oferta, el carrusel exportado y sin videos. */
export function normalizarDatos(datos, { precios, fin, nombreProducto } = {}) {
  const d = JSON.parse(JSON.stringify(datos || {}));
  if (precios && Array.isArray(d.ofertas)) {
    const fmt = (v) => formato(precios.moneda, v);
    paquetesReto(precios).forEach((pq, i) => {
      const o = d.ofertas[i];
      if (!o || typeof o !== 'object') return;
      o.unidades = pq.unidades;
      o.variante = i;
      o.precio = fmt(pq.precio);
      o.antes = pq.antes && pq.antes > pq.precio ? fmt(pq.antes) : '';
      o.ahorro = o.antes ? `${T(d.texto_ahorro, 60) || 'Ahorra'} ${fmt(pq.antes - pq.precio)}` : '';
      o.por_unidad = `${fmt(pq.precio / pq.unidades)} ${T(d.texto_por_unidad, 40) || 'por unidad'}`;
    });
    // los 3 paquetes del negocio: 1 unidad · 2 unidades · «Tratamiento completo x3 $precio», el destacado
    const nombres = nombresOfertas(precios);
    d.ofertas.forEach((o, i) => o && typeof o === 'object' && (o.nombre = nombres[i] || o.nombre));
    const [o1, o2, o3] = d.ofertas;
    if (o3 && o2) {
      o3.etiqueta = T(o3.etiqueta, 40) || T(o2.etiqueta, 40) || 'Más vendido';
      o2.etiqueta = ''; // el destacado es solo el tercero
      o3.etiqueta_color = o3.etiqueta_color || 'fresco';
      if (!T(o3.regalo) && T(o2.regalo)) [o3.regalo, o2.regalo] = [o2.regalo, ''];
    }
    if (o1 && typeof o1 === 'object') o1.etiqueta = o1.etiqueta || '';
    d.oferta_elegida = 2;
    const m = MONEDAS_RETO[precios.moneda] || MONEDAS_RETO.COP;
    d.idioma = m.idioma;
    if (d.pie && typeof d.pie === 'object') d.pie.pais = `${m.pais} (${precios.moneda} ${precios.moneda === 'GTQ' ? 'Q' : '$'}) ⌄`;
    d.whatsapp = precios.whatsapp || '';
  }
  if (fin && d.barra && typeof d.barra === 'object') d.barra.fin = fin;
  if (nombreProducto && !T(d.nombre_producto)) d.nombre_producto = nombreProducto;
  d.galeria = [1, 2, 3, 4, 5, 6, 7].map((n) => `fotos/galeria-${n}.png`);
  if (d.marca && typeof d.marca === 'object') {
    d.marca.logo = 'fotos/logo.png';
    d.marca.producto_sin_fondo = 'fotos/frasco.png';
  }
  // los videos de clientes: el póster es una foto y el video sale de esa foto (sin costo); se marcan de muestra
  if (d.videos && typeof d.videos === 'object' && Array.isArray(d.videos.items)) d.videos.items = d.videos.items.slice(0, 3).map((v, i) => ({ ...v, video: `fotos/video-${i + 1}.mp4`, poster: `fotos/video-${i + 1}.jpg` }));
  return d;
}

/** Las fotos que hay que hacer (las que usa datos.json, menos las que no se generan). */
export function fotosParaGenerar(d) {
  const usadas = new Set(JSON.stringify(d).match(/"fotos\/[^"]+"/g)?.map((x) => x.slice(1, -1)) || []);
  return [...usadas].filter((f) => RE_FOTO.test(f) && !RE_NO_SE_GENERA.test(f) && !f.endsWith('.mp4')).sort();
}

// ---------------------------------------------------------------- armar.py, en JavaScript (mismo HTML)
const fuentes = (d) => {
  const f = d.marca?.fuentes || {};
  const fam = (n, w) => `family=${encodeURIComponent(String(n || 'Inter')).replace(/%20/g, '+')}:wght@${w}`;
  return `https://fonts.googleapis.com/css2?${fam(f.titulos, '600;800')}&${fam(f.textos, '400;500;700')}&display=block`;
};
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const paginaHtml = (d, css, js, raiz, llamada) => `<!doctype html>
<html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(d.nombre_producto || d.marca?.nombre || 'Landing')}</title>
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="${esc(fuentes(d))}" rel="stylesheet">
<style>html,body{margin:0}${css}</style></head>
<body><div id="${raiz}"></div>
<script id="datos" type="application/json">${JSON.stringify(d).replace(/</g, '\\u003c')}</script>
<script>${js}</script>
<script>${llamada}</script>
</body></html>`;
/** El JavaScript de armar.py (respaldo cuando no hay Python en el computador). */
function armarRetoJs(d, carpeta) {
  const datosJs = "JSON.parse(document.getElementById('datos').textContent)";
  fs.writeFileSync(path.join(carpeta, 'index.html'), paginaHtml(d, leerPlantilla('pdp-reto.css'), leerPlantilla('pdp-reto.js'), 'pdp', `PDPReto.render(document.getElementById('pdp'), ${datosJs});`));
  if (d.carrusel) fs.writeFileSync(path.join(carpeta, 'galeria.html'), paginaHtml(d, leerPlantilla('galeria-reto.css'), leerPlantilla('galeria-reto.js'), 'gal', `document.fonts.ready.then(()=>0);GaleriaReto.render(document.getElementById('gal'), ${datosJs});`));
}
const PYTHON = process.platform === 'win32' ? 'python' : 'python3';
const python = (args, timeout = 120000) =>
  new Promise((ok, mal) => execFile(PYTHON, ['-E', ...args], { timeout, windowsHide: true, cwd: PLANTILLA }, (e, out, err) => (e ? mal(new Error(String(err || e.message).trim().split('\n').pop())) : ok(String(out)))));

/**
 * Deja index.html (la página) y galeria.html (las 7 piezas) en la carpeta con el armar.py de la skill, sin tocarlo.
 * Si el computador no tiene Python, lo hace el mismo armado en JavaScript. Devuelve 'python' o 'js'.
 * Con «tema» además copia la plantilla al tema de Shopify (la función a_shopify de armar.py).
 */
export async function armarReto(d, carpeta, { tema, archivo = 'datos-previsual.json' } = {}) {
  const datos = path.join(carpeta, archivo);
  fs.writeFileSync(datos, JSON.stringify(d, null, 1));
  try {
    await python([path.join(PLANTILLA, 'armar.py'), datos, carpeta, ...(tema ? [tema] : [])]);
    return 'python';
  } catch (e) {
    if (tema) throw new Error(`armar.py no pudo preparar el tema de Shopify: ${e.message}`);
    armarRetoJs(d, carpeta);
    return 'js';
  }
}

/** exportar_galeria.py: las 7 piezas a 2160 x 2160 (ventana de 1080 al doble) -> fotos/galeria-N.png */
export async function exportarGaleria(carpeta, url) {
  // Primero el exportar_galeria.py de la skill (usa el Google Chrome del computador).
  if (!modoPrueba() || process.env.RETO_EXPORTAR_PY) {
    try {
      await python([path.join(PLANTILLA, 'exportar_galeria.py'), carpeta], 900000);
      if ([1, 2, 3, 4, 5, 6, 7].every((n) => fs.existsSync(path.join(carpeta, 'fotos', `galeria-${n}.png`)))) return 'python';
    } catch {
      /* sin Chrome o sin Python: lo hace el navegador de la app */
    }
  }
  return exportarGaleriaJs(carpeta, url);
}
async function exportarGaleriaJs(carpeta, url) {
  const { rutaDelNavegador } = await import('./navegador.js');
  const bin = rutaDelNavegador();
  if (!bin) throw new Error('No encontré el navegador para exportar el carrusel.');
  const cargar = createRequire(path.join(RAIZ, 'remotion', 'package.json'));
  const { openBrowser } = cargar('@remotion/renderer');
  const browser = await openBrowser('chrome', { browserExecutable: bin, logLevel: 'error', chromiumOptions: { headless: true } });
  try {
    const page = await browser.newPage({ context: () => null, logLevel: 'error', indent: false, pageIndex: 0, onBrowserLog: () => {}, onLog: () => {} });
    await page.setViewport({ width: 1080, height: 1080, deviceScaleFactor: 2 });
    for (let n = 1; n <= 7; n++) {
      // (una carga nueva por pieza: la plantilla lee el #número al dibujarse)
      await page.goto({ url: `${url}?pieza=${n}#${n}`, timeout: 30000, options: { waitUntil: 'load' } });
      await page.evaluate('document.fonts.ready');
      await new Promise((r) => setTimeout(r, modoPrueba() ? 300 : 1200));
      const png = await page._client().send('Page.captureScreenshot', { format: 'png', clip: { x: 0, y: 0, width: 1080, height: 1080, scale: 1 } });
      fs.writeFileSync(path.join(carpeta, 'fotos', `galeria-${n}.png`), Buffer.from((png?.value || png).data, 'base64'));
    }
  } finally {
    await browser.close({ silent: true }).catch(() => {});
  }
}

const ffmpeg = (args) => new Promise((ok, mal) => execFile('ffmpeg', ['-v', 'error', '-y', ...args], { timeout: 60000 }, (e) => (e ? mal(e) : ok())));
/** Un gris de muestra para cada foto que falta (la previsual del copy se ve completa, con la medida de cada foto). */
async function fotosEnGris(d, carpeta) {
  const dir = path.join(carpeta, 'fotos');
  fs.mkdirSync(dir, { recursive: true });
  const gris = path.join(dir, '_gris.jpg');
  if (!fs.existsSync(gris)) await ffmpeg(['-f', 'lavfi', '-i', 'color=c=0xd9d6d0:s=800x800', '-frames:v', '1', gris]).catch(() => fs.writeFileSync(gris, ''));
  for (const f of new Set(JSON.stringify(d).match(/"fotos\/[^"]+\.(jpg|png)"/g)?.map((x) => x.slice(1, -1)) || [])) {
    const destino = path.join(carpeta, f);
    if (RE_FOTO.test(f) && !fs.existsSync(destino)) fs.copyFileSync(gris, destino);
  }
}

// ---------------------------------------------------------------- lo de muestra (solo en el prototipo)
const MUESTRA = 'de muestra';
/** Copia de los datos con lo de muestra marcado (la previsual): datos.json queda limpio para Shopify. */
export function marcarMuestras(datos) {
  const d = JSON.parse(JSON.stringify(datos));
  const sufijo = (s) => (T(s) && !s.includes(MUESTRA) ? `${s} · ${MUESTRA}` : s);
  if (d.resenas?.items?.length) d.resenas.verificada = 'Reseña de muestra';
  if (d.prueba && T(d.prueba.texto)) d.prueba.texto = sufijo(d.prueba.texto);
  if (d.lista_resenas?.items?.length) d.lista_resenas.linea = sufijo(d.lista_resenas.linea);
  if (d.videos?.items?.length) d.videos.sub = `Videos ${MUESTRA}: cámbialos por los de tus clientes`;
  return d;
}
/** Deja vacías las reseñas, los videos, el testimonio y el número de clientes de muestra (la plantilla esconde esos bloques). */
export function sinMuestras(d) {
  if (d.resenas) {
    d.resenas.items = [];
    d.resenas.verificada = '';
  }
  if (d.videos) d.videos.items = [];
  if (d.lista_resenas) d.lista_resenas.items = [];
  if (d.prueba) d.prueba.texto = '';
  d.galeria = (d.galeria || []).filter((g) => !/galeria-4\./.test(g));
  if (d.carrusel?.p4) delete d.carrusel.p4;
  return d;
}
/** Los videos de clientes de muestra, sin costo: cada póster (video-N.jpg) a un video de 8 s sin voz con un acercamiento lento. */
async function videosDeMuestra(d, carpeta) {
  for (const v of d.videos?.items || []) {
    const poster = path.join(carpeta, v.poster || '');
    const video = path.join(carpeta, v.video || '');
    if (!RE_FOTO.test(v.poster || '') || !RE_FOTO.test(v.video || '') || !fs.existsSync(poster) || fs.statSync(poster).size < 1000) continue;
    await ffmpeg(['-i', poster, '-vf', "scale=720:1280:force_original_aspect_ratio=increase,crop=720:1280,zoompan=z='min(zoom+0.0008,1.12)':d=240:s=720x1280:fps=30", '-frames:v', '240', '-an', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', video]).catch(() => {});
  }
}

// ---------------------------------------------------------------- los pasos
/**
 * El motor del paso a paso. h = { leer, guardar, avanzar } de index.js (la landing en landing.json).
 * Cada función corre de fondo y deja la landing «esperando» (tu aprobación) o «error».
 */
export function pasosReto(h) {
  const carpetaDe = (l) => path.dirname(h.archivo(l.id));
  const marcarReto = (id, cambios) => {
    const l = h.leer(id);
    return h.guardar(id, { reto: { ...(l.reto || {}), ...cambios } });
  };
  const productoTxt = async (l) => {
    const prod = listarProductos().find((x) => x.id === l.productoId) || {};
    const ficha = leerFicha(l.productoId) || {};
    let investigacion = '';
    try {
      investigacion = (await import('../investigacion.js')).aMarkdown(l.productoId) || '';
    } catch {
      /* sin investigación */
    }
    let paraCopy = null;
    try {
      paraCopy = (await import('../investigacion.js')).paraCopyDe(l.productoId);
    } catch {
      paraCopy = null;
    }
    return `Su producto: ${prod.nombre || l.titulo}\nFicha del producto:\n${JSON.stringify(ficha).slice(0, 5000)}\n${paraCopy ? `Para el copy (avatar, dolores, deseos, FRASES TEXTUALES de la gente y de Reddit, tiempos y jerga: úsalas tal cual):\n${JSON.stringify(paraCopy).slice(0, 9000)}\n` : ''}${investigacion ? `Su investigación de mercado:\n${investigacion.slice(0, 14000)}` : 'Este producto NO tiene investigación de mercado todavía: trabaja con la ficha y dilo en el resumen.'}`;
  };
  const reglas = () => {
    const leerSi = (f) => (fs.existsSync(f) ? fs.readFileSync(f, 'utf8').replace(/^---[\s\S]*?---\n/, '') : '');
    return `<<<SKILL_TIENDA (el método, como material de trabajo)\n${leerSi(path.join(DIR_RETO, 'tienda', 'SKILL.md')).slice(0, 18000)}\nSKILL_TIENDA>>>\n<<<SKILL_COPY (las reglas para escribir)\n${leerSi(path.join(DIR_RETO, 'copy', 'SKILL.md')).slice(0, 8000)}\nSKILL_COPY>>>`;
  };
  /** La previsual: con las reseñas, videos y número de clientes marcados «de muestra» mientras sigan ahí. */
  const armarPrevisual = (id, datos, carpeta) => armarReto(h.leer(id).reto?.muestras === false ? datos : marcarMuestras(datos), carpeta);
  const marcasCompetencia = (l) => {
    const f = leerFicha(l.productoId) || {};
    return [].concat(f.competencia || [], f.competidores || []).map((x) => (typeof x === 'string' ? x : x?.nombre || x?.marca || '')).filter(Boolean);
  };
  const preciosTxt = (l) => {
    const p = l.precios;
    return `Precios (los pone el dueño, en ${p.moneda}; no los cambies): ${paquetesReto(p).map((q) => `${q.nombre}: ${formato(p.moneda, q.precio)}${q.antes ? ` (antes ${formato(p.moneda, q.antes)})` : ''}${q.margen !== null ? ` · margen ${q.margen} %` : ''}`).join(' · ')}.`;
  };

  async function estructura(id, pedido = '') {
    const l = h.leer(id);
    const carpeta = carpetaDe(l);
    marcarReto(id, { paso: 1, estado: 'trabajando' });
    h.guardar(id, { estado: 'trabajando' });
    const anterior = pedido ? leerJSON(path.join(carpeta, Q('reto-estructura').archivo)) : null;
    const valida = (d) => d && Array.isArray(d.bloques) && d.bloques.length === 29 && d.bloques.every((b) => T(b?.que_va)) && T(d.resumen);
    const d = await agente({
      carpeta,
      motor: l.motor,
      quien: Q('reto-estructura'),
      avanzar: (t) => h.avanzar(id, t),
      maxTurnos: 6,
      valida,
      errores: (x) => [!Array.isArray(x?.bloques) || x.bloques.length !== 29 ? 'Escribe los 29 bloques en "bloques" (en orden).' : '', ...(x?.bloques || []).map((b, i) => (T(b?.que_va) ? '' : `bloques[${i}].que_va está vacío.`)), T(x?.resumen) ? '' : 'Falta "resumen".'].filter(Boolean),
      prompt: `PLANTILLA RETO · PASO 1 (la estructura).\n${await productoTxt(l)}\n${preciosTxt(l)}\n${l.prompt ? `Lo que pidió el dueño: ${l.prompt}\n` : ''}${reglas()}
La estructura es FIJA (29 bloques, en este orden): ${BLOQUES_RETO.map((b, i) => `${i + 1} ${b}`).join(' · ')}.
Los 3 paquetes también son fijos: ${nombresOfertas(l.precios).join(' · ')} (el tercero es el destacado). Se paga contraentrega (al recibir) y hay botón de WhatsApp además del de compra: tenlo en cuenta en la barra, la cinta, la entrega y las preguntas.
Para CADA bloque di, en una línea corta y concreta, lo que va a ir para ESTE producto (sin el texto final todavía): qué beneficio, qué ingredientes o componentes, qué escena, qué regalos, qué preguntas…
${anterior ? `Tu propuesta anterior:\n${JSON.stringify(anterior).slice(0, 6000)}\nEl dueño pidió estos cambios (ajusta solo eso): ${pedido}\n` : ''}Escribe ${rel(carpeta, Q('reto-estructura').archivo)}: { "bloques": [ { "n": 1, "que_va": "…" } … 29 ], "regalos": ["…", "…", "…"], "avisos": ["lo que el dueño tiene que revisar: regla sanitaria de su país, etiqueta del proveedor…"], "resumen": "…" }`,
    });
    marcarReto(id, { paso: 1, estado: 'esperando', estructura: { bloques: d.bloques.slice(0, 29).map((b, i) => ({ n: i + 1, bloque: BLOQUES_RETO[i], que_va: T(b.que_va, 300) })), regalos: (d.regalos || []).map((x) => T(x, 120)).filter(Boolean).slice(0, 3), avisos: (d.avisos || []).map((x) => T(x, 240)).filter(Boolean).slice(0, 5), resumen: T(d.resumen, 800) }, paquetes: paquetesReto(l.precios) });
    h.guardar(id, { estado: 'esperando' });
    h.avanzar(id, 'Paso 1 listo: revisa la estructura y apruébala.');
  }

  async function copy(id, pedido = '') {
    const l = h.leer(id);
    const carpeta = carpetaDe(l);
    const ej = ejemploReto();
    marcarReto(id, { paso: 2, estado: 'trabajando' });
    h.guardar(id, { estado: 'trabajando' });
    const anterior = pedido ? leerJSON(path.join(carpeta, 'datos.json')) : null;
    const quien = Q(pedido ? 'reto-cambios' : 'reto-copy');
    const opciones = { precios: l.precios, fin: l.reto?.fin, nombreProducto: l.titulo };
    const listo = (x) => {
      if (!x || typeof x !== 'object' || !x.datos) return ['Escribe { "datos": {…}, "fotos": [ … ], "resumen": "…" }.'];
      const d = normalizarDatos(x.datos, opciones);
      const errores = diferenciasDeForma(d, ej);
      const conPrompt = new Map((Array.isArray(x.fotos) ? x.fotos : anterior ? [] : []).map((f) => [String(f?.archivo || ''), T(f?.prompt, 3000)]));
      const viejas = new Map((leerJSON(path.join(carpeta, 'reto-fotos.json'))?.fotos || []).map((f) => [f.archivo, f.prompt]));
      for (const f of fotosParaGenerar(d)) if (!conPrompt.get(f) && !viejas.get(f)) errores.push(`fotos: falta el prompt de «${f}».`);
      if (!T(x.resumen)) errores.push('Falta "resumen".');
      if (!errores.length) errores.push(...revisarCopyReto(d, { marcas: marcasCompetencia(l) }), ...(anterior && !x.titulos ? [] : revisarTitulos(x.titulos, d)));
      return errores;
    };
    const x = await agente({
      carpeta,
      motor: l.motor,
      quien,
      avanzar: (t) => h.avanzar(id, t),
      maxTurnos: 12,
      timeoutMs: 25 * 60000,
      valida: (y) => listo(y).length === 0,
      errores: listo,
      prompt: `PLANTILLA RETO · PASO 2 (el copy).\n${await productoTxt(l)}\n${preciosTxt(l)}\n${l.prompt ? `Lo que pidió el dueño: ${l.prompt}\n` : ''}La estructura aprobada:\n${JSON.stringify(l.reto?.estructura || {}).slice(0, 7000)}\n${reglas()}
Escribe datos.json de la página: el MISMO JSON del ejemplo de abajo (todos los campos, mismas cantidades: 6 íconos, 3 ofertas, 3 ingredientes, 3 reseñas con foto, 4 beneficios, 5 razones, 6 filas de comparación, 6 a 8 preguntas frecuentes, 3 reseñas de lista, y el bloque "carrusel" con sus 7 piezas) con TODOS los textos reemplazados por los de esta marca, siguiendo la skill copy. Colores de la marca: los del empaque del producto (principal, acento, fresco, tinta, fondo, blanco; en #hex). Fuentes: de Google Fonts (titulos y textos). Íconos disponibles: ${ICONOS_RETO.join(', ')}. Las fotos van con rutas «fotos/nombre.jpg»: conserva los nombres del ejemplo o cámbialos si la escena es otra (minúsculas, sin espacios). Los precios, la fecha de la oferta, la galería, el logo, el frasco y los videos los pone la app: déjalos como en el ejemplo. Reseñas, caritas y número de clientes: de muestra, como dice la skill (la app los marca y el dueño los cambia por reales antes de prender anuncios). En la información nutrimental del carrusel, solo lo que diga la ficha; sin dosis si no hay.
El negocio del dueño: vende en ${MONEDAS_RETO[l.precios.moneda]?.pais || 'Colombia'}, se paga contraentrega (al recibir) y también atiende por WhatsApp: dilo donde ayude a vender (barra, cinta, entrega, desplegables, preguntas y el pie), sin inventar tiempos de entrega que no estén en la ficha. Los clientes y las reseñas de muestra son de ${MONEDAS_RETO[l.precios.moneda]?.pais || 'Colombia'} (nombres y ciudades de allá).
TÍTULOS: en una sola línea de celular (unas ${LARGO_TITULO} letras como máximo), arrancando por el resultado. Los títulos de sección siguen la fórmula del dueño «beneficio principal + tiempo + deseo» cuando quepa en una línea (el tiempo y el deseo, con las palabras de la gente). Para los titulares importantes (${TITULOS_IMPORTANTES.join(', ')}) da 2 opciones en "titulos": [ { "ruta": "titulo", "opciones": ["…", "…"], "recomendada": 0, "porque": "…" } … ]; en datos va la recomendada. El código revisa: largo, muletillas de IA, promesas de salud, «tu <condición>» (Meta), otras marcas, cruces y asteriscos.
Además, en "fotos", el prompt en inglés de CADA foto que use la página (menos galeria-*, logo.png, frasco.png, principal-hd.jpg, garantia-retrato-hd.jpg y los .mp4; los pósteres video-N.jpg SÍ: un cliente mirando a la cámara de su celular como en un video selfie): quién sale (gente de ${MONEDAS_RETO[l.precios.moneda]?.pais || 'Colombia'} de la edad del cliente ideal), qué hace, dónde, con el producto real (la foto del producto va de referencia en todas). Fotos de celular reales, nada de textos dentro. capsulas-macro-hd.jpg: el producto o su contenido de cerca sobre el color principal. otra-marca.jpg: un envase genérico sin marca.
${anterior ? `El datos.json actual:\n${JSON.stringify(anterior).slice(0, 18000)}\nEl dueño pidió estos cambios (ajusta solo eso y deja el resto igual): ${pedido}\nEn "fotos" pon solo las fotos nuevas o las que cambien.\n` : `<<<EJEMPLO\n${JSON.stringify(ej)}\nEJEMPLO>>>\n`}Escribe ${rel(carpeta, quien.archivo)}: { "datos": { …el JSON completo… }, "titulos": [ …las 2 opciones… ], "fotos": [ { "archivo": "fotos/principal.jpg", "prompt": "…" } … ], "resumen": "…" }`,
    });
    const datos = normalizarDatos(x.datos, opciones);
    escribirJSON(path.join(carpeta, 'datos.json'), datos);
    const titulos = x.titulos ? limpiarTitulos(x.titulos, datos) : limpiarTitulos(l.reto?.copy?.titulos, datos);
    const previas = new Map((leerJSON(path.join(carpeta, 'reto-fotos.json'))?.fotos || []).map((f) => [f.archivo, f]));
    const nuevas = new Map((x.fotos || []).map((f) => [String(f.archivo), T(f.prompt, 3000)]));
    const fotos = fotosParaGenerar(datos).map((archivo) => {
      const antes = previas.get(archivo);
      const prompt = nuevas.get(archivo) || antes?.prompt || '';
      return { archivo, prompt, hecha: Boolean(antes?.hecha && antes.prompt === prompt && fs.existsSync(path.join(carpeta, archivo))) };
    });
    escribirJSON(path.join(carpeta, 'reto-fotos.json'), { fotos });
    if (l.reto?.muestras === false) {
      sinMuestras(datos);
      escribirJSON(path.join(carpeta, 'datos.json'), datos);
    }
    await prepararFijas(l, carpeta);
    await fotosEnGris(datos, carpeta);
    await armarPrevisual(id, datos, carpeta);
    // ya con el prototipo hecho: el carrusel lleva textos, así que se vuelve a exportar
    if (pedido && l.reto?.paso >= 3 && fs.existsSync(path.join(carpeta, 'fotos', 'galeria-1.png')) && fs.statSync(path.join(carpeta, 'fotos', 'galeria-1.png')).size > 1000) {
      await exportarGaleria(carpeta, h.url(id, 'galeria.html')).catch((e) => h.avanzar(id, `El carrusel no se pudo exportar (${String(e?.message || e).slice(0, 100)}).`));
      await armarPrevisual(id, datos, carpeta);
    }
    const faltan = fotos.filter((f) => !f.hecha);
    marcarReto(id, { paso: l.reto?.paso >= 3 && pedido ? 3 : 2, estado: 'esperando', copy: { resumen: T(x.resumen, 800), titulos }, muestras: l.reto?.muestras !== false, fotos: { total: fotos.length, faltan: faltan.length } });
    h.guardar(id, { estado: 'esperando' });
    h.avanzar(id, pedido ? 'Listo: cambié lo que pediste. Mira la previsual.' : 'Paso 2 listo: el copy ya se ve en la previsual (las fotos en gris).');
    if (pedido && l.reto?.paso >= 3 && faltan.length) h.avanzar(id, `Tus cambios necesitan ${faltan.length} foto${faltan.length === 1 ? '' : 's'} nueva${faltan.length === 1 ? '' : 's'}: confírmalas para hacerlas.`);
  }

  // el logo y el frasco sin fondo salen de tu producto (no de la IA): el logo de Productos y la foto recortada con rembg
  async function prepararFijas(l, carpeta) {
    fs.mkdirSync(path.join(carpeta, 'fotos'), { recursive: true });
    const foto = rutaFoto(l.productoId, 1);
    const logo = rutaLogo(l.productoId);
    if (logo) fs.copyFileSync(logo, path.join(carpeta, 'fotos', 'logo.png'));
    if (foto) {
      let sinFondo = null;
      if (!modoPrueba()) {
        try {
          const { recortar } = await import('../imagen-ads/recorte-producto.js');
          sinFondo = await recortar(foto, path.dirname(foto));
        } catch {
          sinFondo = null;
        }
      }
      if (sinFondo && fs.existsSync(sinFondo)) fs.copyFileSync(sinFondo, path.join(carpeta, 'fotos', 'frasco.png'));
      else await ffmpeg(['-i', foto, path.join(carpeta, 'fotos', 'frasco.png')]).catch(() => {});
    }
  }

  /** Lo que se va a generar y lo que cuesta, para la confirmación (Paso 3). */
  async function costoFotos(id) {
    const l = h.leer(id);
    const carpeta = carpetaDe(l);
    const fotos = (leerJSON(path.join(carpeta, 'reto-fotos.json'))?.fotos || []).filter((f) => !f.hecha);
    const sinLogo = !rutaLogo(l.productoId);
    const total = fotos.length + (sinLogo ? 1 : 0);
    let motor = { motor: 'chatgpt', nombre: 'ChatGPT', listo: modoPrueba() };
    if (!modoPrueba()) motor = await (await import('./imagen.js')).motorLandingListo();
    const { MOTORES_IMAGEN } = await import('../motor-imagenes.js');
    return { total, fotos: fotos.map((f) => f.archivo), sinLogo, motor: motor.nombre, listo: Boolean(motor.listo), mensaje: motor.mensaje || '', costo: 0, costoTexto: MOTORES_IMAGEN[motor.motor]?.texto || 'Sin costo por imagen.', minutos: Math.max(2, Math.ceil((total * (motor.motor === 'flow' ? 1.5 : 1.2)) / (motor.motor === 'flow' ? 1 : 3))) };
  }

  async function fotos(id) {
    const l = h.leer(id);
    const carpeta = carpetaDe(l);
    const plan = await costoFotos(id);
    if (!plan.listo) throw Object.assign(new Error('motor'), { publico: plan.mensaje || 'Conecta ChatGPT en Ajustes › Conexiones para hacer las fotos.' });
    marcarReto(id, { paso: 3, estado: 'trabajando' });
    h.guardar(id, { estado: 'trabajando' });
    const archivoFotos = path.join(carpeta, 'reto-fotos.json');
    const lista = leerJSON(archivoFotos)?.fotos || [];
    const datos = leerJSON(path.join(carpeta, 'datos.json'));
    const foto = rutaFoto(l.productoId, 1);
    const referencias = foto ? [foto] : [];
    const estados = lista.map((f) => ({ id: f.archivo.replace(/^fotos\//, ''), estado: f.hecha ? 'lista' : 'en-cola' }));
    const actualizar = (archivo, c) => {
      Object.assign(estados.find((s) => s.id === archivo.replace(/^fotos\//, '')) || {}, c);
      h.guardar(id, { imagenesEstado: estados.map((s) => ({ ...s })) });
    };
    h.guardar(id, { imagenesEstado: estados });
    h.avanzar(id, `${plan.motor} está haciendo ${plan.total} fotos con tu producto…`);
    const { procesarImagenes } = await import('./personas.js');
    const hacer = async (f) => {
      if (f.hecha) return;
      actualizar(f.archivo, { estado: 'generando' });
      const destino = path.join(carpeta, f.archivo);
      const crudo = path.join(carpeta, '_crudo', `${path.basename(f.archivo, path.extname(f.archivo))}.png`);
      try {
        fs.mkdirSync(path.dirname(crudo), { recursive: true });
        if (modoPrueba()) {
          if (!foto) throw new Error('El producto no tiene foto.');
          fs.copyFileSync(foto, crudo);
        } else {
          const { generarImagenLanding } = await import('./imagen.js');
          await generarImagenLanding({ prompt: `${f.prompt}\n\n${REALISMO_RETO}\nThe product must look exactly like the reference photo (same container, shape, colors and label).`, referencias, aspecto: /^fotos\/ugc-/.test(f.archivo) ? '2:3' : '1:1', rutaDestino: crudo });
        }
        await ffmpeg(['-i', crudo, ...(f.archivo.endsWith('.jpg') ? ['-q:v', '3'] : []), destino]);
        f.hecha = true;
        escribirJSON(archivoFotos, { fotos: lista });
        actualizar(f.archivo, { estado: 'lista' });
      } catch (e) {
        actualizar(f.archivo, { estado: 'error', error: String(e?.message || e).slice(0, 160) });
        h.avanzar(id, `La foto ${f.archivo} no salió (${String(e?.message || e).slice(0, 100)}): queda en gris.`);
      } finally {
        fs.rmSync(crudo, { force: true });
      }
    };
    await procesarImagenes(lista, hacer);
    // Renata revisa cada foto contra la del producto (producto igual, sin textos con errores); las malas se rehacen una vez (sin costo)
    const malasRevision = await revisarFotos(l, carpeta, lista, foto);
    if (malasRevision.length) {
      h.avanzar(id, `Renata vio ${malasRevision.length} foto${malasRevision.length === 1 ? '' : 's'} con problemas: las rehago una vez.`);
      for (const m of malasRevision) {
        const f = lista.find((x) => x.archivo === m.archivo);
        if (!f) continue;
        f.hecha = false;
        f.problema = m.problema;
        await hacer(f);
      }
      const siguen = await revisarFotos(l, carpeta, lista.filter((f) => malasRevision.some((m) => m.archivo === f.archivo)), foto);
      for (const f of lista) f.problema = siguen.find((m) => m.archivo === f.archivo)?.problema || '';
      escribirJSON(archivoFotos, { fotos: lista });
      for (const m of siguen) actualizar(m.archivo, { estado: 'revisar', error: m.problema });
      if (siguen.length) h.avanzar(id, `Revisa ${siguen.length === 1 ? 'esta foto' : 'estas fotos'} en la previsual: ${siguen.map((m) => `${m.archivo.replace(/^fotos\//, '')} (${m.problema})`).join(' · ').slice(0, 400)}`);
    }
    // sin logo en Productos: la IA de imágenes hace el logo con el nombre de la marca
    if (plan.sinLogo && !modoPrueba()) {
      try {
        const { generarImagenLanding } = await import('./imagen.js');
        await generarImagenLanding({ prompt: `A clean, premium wordmark logo for the brand "${T(datos?.marca?.nombre, 40)}", in the color ${T(datos?.marca?.colores?.principal, 10) || '#111111'}, centered on a plain white background. Only the brand name, no other text, no mockup.`, referencias: [], aspecto: '3:2', rutaDestino: path.join(carpeta, 'fotos', 'logo.png') });
      } catch (e) {
        h.avanzar(id, `El logo no salió (${String(e?.message || e).slice(0, 80)}): súbelo en Productos.`);
      }
    }
    fs.rmSync(path.join(carpeta, '_crudo'), { recursive: true, force: true });
    // las copias «hd» del carrusel (la skill: principal-hd y garantia-retrato-hd = la misma foto en grande)
    for (const [hd, base] of [['principal-hd.jpg', 'principal.jpg'], ['garantia-retrato-hd.jpg', 'garantia-retrato.jpg']]) {
      const b = path.join(carpeta, 'fotos', base);
      if (fs.existsSync(b)) fs.copyFileSync(b, path.join(carpeta, 'fotos', hd));
    }
    await videosDeMuestra(datos, carpeta);
    h.avanzar(id, 'Armo la página y exporto las 7 piezas del carrusel…');
    await fotosEnGris(datos, carpeta);
    await armarPrevisual(id, datos, carpeta);
    try {
      await exportarGaleria(carpeta, h.url(id, 'galeria.html'));
    } catch (e) {
      h.avanzar(id, `El carrusel no se pudo exportar (${String(e?.message || e).slice(0, 100)}).`);
    }
    await armarPrevisual(id, datos, carpeta);
    const malas = estados.filter((s) => s.estado === 'error').length;
    marcarReto(id, { paso: 3, estado: 'esperando', fotos: { total: lista.length, faltan: lista.filter((f) => !f.hecha).length } });
    h.guardar(id, { estado: 'esperando' });
    h.avanzar(id, malas ? `Prototipo armado, con ${malas} foto${malas === 1 ? '' : 's'} en gris. Revísalo en la previsual.` : 'Paso 3 listo: revisa el prototipo en la previsual (también en celular) y apruébalo.');
  }

  /** Renata: cada foto hecha contra la del producto. Devuelve [{ archivo, problema }] de las que no sirven. */
  async function revisarFotos(l, carpeta, lista, foto) {
    const hechas = lista.filter((f) => f.hecha && fs.existsSync(path.join(carpeta, f.archivo)));
    if (!hechas.length || !foto) return [];
    try {
      const x = await agente({
        carpeta,
        motor: l.motor,
        quien: Q('reto-revision'),
        avanzar: () => {},
        leer: [foto, ...hechas.map((f) => path.join(carpeta, f.archivo))],
        maxTurnos: 8,
        valida: (y) => y && Array.isArray(y.fotos) && T(y.resumen),
        prompt: `PLANTILLA RETO · REVISIÓN DE FOTOS.
La foto del producto (la referencia): ${path.relative(RAIZ, foto).replace(/\\/g, '/')}
Las fotos de la página: ${hechas.map((f) => `${rel(carpeta, f.archivo)} (pedida: ${f.prompt.slice(0, 160)})`).join(' · ')}
Ábrelas con Read. Una foto NO sirve si: el producto no es igual al de la referencia (otro envase, otra forma, otros colores, etiqueta distinta o ilegible), tiene textos con errores o letras inventadas, la persona tiene manos o cara deformes, o no es lo que se pidió. Señala solo defectos visibles.
Escribe ${rel(carpeta, Q('reto-revision').archivo)}: { "fotos": [ { "archivo": "fotos/…", "ok": false, "problema": "qué está mal, corto" } …solo las que NO sirven… ], "resumen": "…" }`,
      });
      return (x.fotos || []).filter((f) => f && f.ok === false && hechas.some((h2) => h2.archivo === f.archivo)).map((f) => ({ archivo: f.archivo, problema: T(f.problema, 160) || 'no se parece al producto' }));
    } catch {
      return [];
    }
  }

  /** Elige una de las 2 opciones de un titular importante y vuelve a armar la previsual. */
  async function elegirTitulo(id, ruta, opcion) {
    const l = h.leer(id);
    const carpeta = carpetaDe(l);
    const t = (l.reto?.copy?.titulos || []).find((x) => x.ruta === ruta);
    if (!t || !t.opciones?.[opcion]) throw Object.assign(new Error('titulo'), { status: 400, publico: 'Esa opción no existe.' });
    const d = leerJSON(path.join(carpeta, 'datos.json'));
    if (!d || !ponerRuta(d, ruta, t.opciones[opcion])) throw Object.assign(new Error('titulo'), { status: 409, publico: 'No encontré ese título en la página.' });
    escribirJSON(path.join(carpeta, 'datos.json'), d);
    const titulos = l.reto.copy.titulos.map((x) => (x.ruta === ruta ? { ...x, elegida: opcion } : x));
    marcarReto(id, { copy: { ...l.reto.copy, titulos } });
    await armarPrevisual(id, d, carpeta);
    return h.leer(id);
  }

  /** Paso 4: el producto con 3 variantes y la plantilla en un tema NUEVO sin publicar, con su link de vista previa. */
  async function shopify(id, tiendaId) {
    const l = h.leer(id);
    const carpeta = carpetaDe(l);
    marcarReto(id, { shopify: { ...(l.reto?.shopify || {}), estado: 'subiendo', error: null } });
    try {
      const d = leerJSON(path.join(carpeta, 'datos.json'));
      const limpio = sinMuestras(JSON.parse(JSON.stringify(d)));
      const { subirRetoAShopify } = await import('./shopify-reto.js');
      const r = await subirRetoAShopify({ tiendaId, carpeta, datos: limpio, titulo: l.titulo, paquetes: paquetesReto(l.precios), moneda: l.precios.moneda, fotoProducto: rutaFoto(l.productoId, 1), armar: armarReto, avanzar: (t) => h.avanzar(id, t) });
      marcarReto(id, { shopify: { ...r, estado: 'sin-publicar' } });
      h.avanzar(id, `Listo en Shopify, SIN publicar: revisa la vista previa (${r.vista}).${r.aviso ? ` ${r.aviso}` : ''}`);
    } catch (e) {
      marcarReto(id, { shopify: { ...(h.leer(id).reto?.shopify || {}), estado: 'error', error: e?.publico || String(e?.message || e).slice(0, 300) } });
      h.avanzar(id, `Shopify no salió: ${e?.publico || String(e?.message || e).slice(0, 200)}`);
    } finally {
      // armar.py con el tema también reescribe index.html (sin las marcas): la previsual vuelve a quedar como antes
      const d = leerJSON(path.join(carpeta, 'datos.json'));
      if (d) await armarPrevisual(id, d, carpeta);
    }
  }

  async function publicar(id) {
    const s2 = h.leer(id).reto?.shopify;
    if (!s2?.tema?.id || s2.estado !== 'sin-publicar') throw Object.assign(new Error('publicar'), { status: 409, publico: 'Primero sube la página a Shopify y revisa la vista previa.' });
    const { publicarRetoEnShopify } = await import('./shopify-reto.js');
    await publicarRetoEnShopify({ tiendaId: s2.tienda.id, temaId: s2.tema.id });
    marcarReto(id, { shopify: { ...s2, estado: 'publicado', publicado: new Date().toISOString() } });
    h.avanzar(id, `Publicado: el tema «${s2.tema.nombre}» ya es el de tu tienda.`);
    return h.leer(id);
  }

  /** «Quitar las de muestra» (la skill, antes de prender anuncios). */
  async function quitarMuestras(id) {
    const l = h.leer(id);
    const carpeta = carpetaDe(l);
    const d = leerJSON(path.join(carpeta, 'datos.json'));
    if (!d) throw Object.assign(new Error('Esta landing todavía no tiene su copy.'), { status: 409, publico: 'Esta landing todavía no tiene su copy.' });
    sinMuestras(d);
    escribirJSON(path.join(carpeta, 'datos.json'), d);
    marcarReto(id, { muestras: false });
    await armarPrevisual(id, d, carpeta);
    h.avanzar(id, 'Quité las reseñas, los videos, el testimonio y el número de clientes de muestra.');
    return h.leer(id);
  }


  /** (2026-12-06) Cambia la fecha de fin de la oferta de una landing ya hecha (la cuenta regresiva de la barra). */
  async function cambiarFin(id, fin) {
    const l = h.leer(id);
    const carpeta = carpetaDe(l);
    const d = leerJSON(path.join(carpeta, 'datos.json'));
    if (!d || l.estado === 'trabajando') throw Object.assign(new Error('Primero que termine la landing.'), { status: 409, publico: 'Primero que termine la landing.' });
    const finIso = finElegido(fin);
    if (!finIso) throw Object.assign(new Error('Fecha inválida.'), { status: 400, publico: 'Elige una fecha de hoy en adelante (máximo un año).' });
    if (d.barra && typeof d.barra === 'object') d.barra.fin = finIso;
    escribirJSON(path.join(carpeta, 'datos.json'), d);
    marcarReto(id, { fin: finIso });
    await armarPrevisual(id, d, carpeta);
    const enShopify = ['sin-publicar', 'publicado'].includes(h.leer(id).reto?.shopify?.estado);
    h.avanzar(id, `La oferta ahora termina el ${finIso.slice(0, 10)}.${enShopify ? ' En Shopify sigue la fecha anterior hasta que la subas otra vez.' : ''}`);
    return h.leer(id);
  }

  // ---------------------------------------------------------------- (2026-12-05d) «Plantilla ganadora»: todo de una vez
  // Kaleth: sin preguntas en el camino; textos con agentes independientes EN PARALELO (uno por grupo de secciones) y un
  // revisor al final; las fotos a la vez que los textos; avance por partes; una sola revisión al final (el prototipo).
  /** Marca una parte del trabajo (lo que la pantalla muestra en orden) y su tiempo. */
  const parte = (id, clave, cambios) => {
    const l = h.leer(id);
    const partes = (l.partes || []).map((p) => (p.id === clave ? { ...p, ...cambios, ...(cambios.estado === 'trabajando' ? { desde: Date.now() } : cambios.estado === 'lista' || cambios.estado === 'error' ? { segundos: p.desde ? Math.round((Date.now() - p.desde) / 1000) : null } : {}) } : p));
    h.guardar(id, { partes });
  };
  // (2026-12-05e) la frase de «Cómo va tu landing» de cada agente: la suya o, si no la dio, lo principal que escribió
  function decisionDe(y, g) {
    const propia = T(y?.decision, 300);
    if (propia) return propia;
    const d = y?.datos || {};
    if (g.id === 'reto-g1' && T(d.titulo)) return `Título principal: «${T(d.titulo, 90)}»`;
    const b = Array.isArray(d.beneficios?.items) ? d.beneficios.items : [];
    if (g.id === 'reto-g2' && b.length) return `${b.length} beneficios, empezando por «${T(b[0]?.t, 70)}»`;
    if (g.id === 'reto-g3' && Array.isArray(d.preguntas?.items)) return `${d.preguntas.items.length} preguntas frecuentes y las reseñas de muestra`;
    if (g.id === 'reto-g4' && d.carrusel && typeof d.carrusel === 'object') return `Carrusel de ${Object.keys(d.carrusel).filter((k) => /^p\d+$/.test(k)).length} piezas${T(d.carrusel.p2?.titulo) ? `, con «${T(d.carrusel.p2.titulo, 60)}»` : ''}`;
    return '';
  }

  async function rapido(id) {
    const inicio = Date.now();
    const l = h.leer(id);
    const carpeta = carpetaDe(l);
    const ej = ejemploReto();
    const opciones = { precios: l.precios, fin: l.reto?.fin, nombreProducto: l.titulo };
    const pais = MONEDAS_RETO[l.precios.moneda]?.pais || 'Colombia';
    h.guardar(id, { estado: 'trabajando', partes: [...(l.partes || []).filter((p) => p.id === 'lectura'), ...GRUPOS_RETO.map((g) => ({ id: g.id, nombre: `Textos · ${g.nombre}`, estado: 'en-cola' })), { id: 'reto-fotos', nombre: 'Fotos (las ideas)', estado: 'en-cola' }, { id: 'imagenes', nombre: 'Fotos con tu producto', estado: 'en-cola' }, { id: 'reto-revisor', nombre: 'Revisión del tono y las reglas', estado: 'en-cola' }, { id: 'armado', nombre: 'Armar la página y el carrusel', estado: 'en-cola' }] });
    marcarReto(id, { paso: 3, estado: 'trabajando', rapida: true });
    const base = `${await productoTxt(l)}\n${preciosTxt(l)}\n${l.prompt ? `Lo que pidió el dueño: ${l.prompt}\n` : ''}El negocio: vende en ${pais}, se paga contraentrega (al recibir) y atiende por WhatsApp. Los 3 paquetes son fijos: ${nombresOfertas(l.precios).join(' · ')} (el tercero es el destacado).`;
    const reglasCopy = `${reglas()}\nTÍTULOS: una sola línea de celular (unas ${LARGO_TITULO} letras como máximo), arrancando por el resultado. Los títulos de sección siguen la fórmula del dueño «beneficio principal + tiempo + deseo» cuando quepa en una línea. Usa las PALABRAS TEXTUALES de la investigación y de Reddit. Sin muletillas de IA, sin promesas de salud (cura, elimina, garantiza…), sin «tu <condición>» (Meta), sin nombrar otras marcas, sin cruces ni asteriscos. Reseñas, caritas y número de clientes: de muestra (nombres y ciudades de ${pais}); la app las marca. Las rutas de las fotos («fotos/…») quedan EXACTAMENTE como en el ejemplo.`;
    await prepararFijas(l, carpeta);
    // 1 · las ideas de las fotos (en paralelo con los textos) y, apenas estén, las fotos con ChatGPT, todas a la vez
    const fotosDelEjemplo = fotosParaGenerar(normalizarDatos(structuredClone(ej), opciones));
    const imagenes = (async () => {
      parte(id, 'reto-fotos', { estado: 'trabajando' });
      const x = await agente({
        carpeta, motor: l.motor, quien: Q('reto-fotos'), avanzar: (t) => h.avanzar(id, t), maxTurnos: 6,
        valida: (y) => y && Array.isArray(y.fotos) && fotosDelEjemplo.every((f) => y.fotos.some((z) => z?.archivo === f && T(z.prompt))) && T(y.resumen),
        errores: (y) => fotosDelEjemplo.filter((f) => !(y?.fotos || []).some((z) => z?.archivo === f && T(z.prompt))).map((f) => `fotos: falta el prompt de «${f}».`),
        prompt: `PLANTILLA RETO · RÁPIDA · FOTOS.\n${base}\nCada foto de la página y la sección donde va (del ejemplo de la skill):\n${fotosDelEjemplo.map((f) => `${f}\t${seccionDeFoto(ej, f)}`).join('\n')}\nEscribe el prompt en inglés de CADA una: quién sale (gente de ${pais} de la edad del cliente ideal), qué hace, dónde, con el producto real (la foto del producto va de referencia en todas). Fotos reales de celular, nada de textos dentro. Los pósteres video-N.jpg: un cliente mirando a la cámara de su celular como en un video selfie. capsulas-macro-hd.jpg: el producto o su contenido de cerca. otra-marca.jpg: un envase genérico sin marca.\nEscribe ${rel(carpeta, Q('reto-fotos').archivo)}: { "fotos": [ { "archivo": "fotos/…", "prompt": "…" } … ], "resumen": "…" }`,
      });
      parte(id, 'reto-fotos', { estado: 'lista', fotos: fotosDelEjemplo.length });
      const lista = fotosDelEjemplo.map((archivo) => ({ archivo, prompt: T(x.fotos.find((z) => z.archivo === archivo)?.prompt, 3000), hecha: false }));
      escribirJSON(path.join(carpeta, 'reto-fotos.json'), { fotos: lista });
      parte(id, 'imagenes', { estado: 'trabajando' });
      await hacerFotos(id, l, carpeta, lista, { limite: 8 });
      parte(id, 'imagenes', { estado: 'lista' });
      return lista;
    })();
    imagenes.catch(() => {}); // si falla antes que los textos no tumba la app; el error llega al await de abajo
    // 2 · los textos: un agente por grupo de secciones, todos a la vez
    const grupos = Promise.all(GRUPOS_RETO.map(async (g) => {
      parte(id, g.id, { estado: 'trabajando' });
      const sub = Object.fromEntries(g.claves.map((k) => [k, ej[k]]));
      const errores = (y) => {
        if (!y?.datos || typeof y.datos !== 'object') return ['Escribe { "datos": {…solo tus campos…}, "resumen": "…" }.'];
        const d = normalizarDatos({ ...structuredClone(ej), ...Object.fromEntries(g.claves.map((k) => [k, y.datos[k]])) }, opciones);
        const parcial = Object.fromEntries(g.claves.map((k) => [k, d[k]]));
        const e = diferenciasDeForma(parcial, sub);
        if (!e.length) e.push(...revisarCopyReto(parcial, { marcas: marcasCompetencia(l) }));
        if (!T(y.resumen)) e.push('Falta "resumen".');
        return e;
      };
      const y = await agente({
        carpeta, motor: l.motor, quien: Q(g.id), avanzar: (t) => h.avanzar(id, t), maxTurnos: 10, timeoutMs: 20 * 60000,
        valida: (z) => errores(z).length === 0, errores,
        prompt: `PLANTILLA RETO · RÁPIDA · GRUPO ${g.n} (${g.nombre}). Otros agentes escriben las demás partes a la vez: tú SOLO las tuyas.\n${base}\n${reglasCopy}\n${g.nota}\nTus campos de datos.json, con la MISMA forma y cantidades del ejemplo y todos los textos reemplazados por los de esta marca:\n<<<EJEMPLO\n${JSON.stringify(sub)}\nEJEMPLO>>>\nEscribe ${rel(carpeta, Q(g.id).archivo)}: { "datos": { …solo tus campos… }, "resumen": "…", "decision": "<una sola frase simple para el dueño, sin palabras técnicas: lo principal que decidiste y de dónde salió, ej. Título principal: Curvas que se notan en 8 semanas, con la frase de Reddit \"quiero que me quede bien el jean\">" }`,
      });
      parte(id, g.id, { estado: 'lista', decision: decisionDe(y, g) });
      return Object.fromEntries(g.claves.map((k) => [k, y.datos[k]]));
    }));
    let datos;
    try {
      const partesTexto = await grupos;
      datos = normalizarDatos({ ...structuredClone(ej), ...Object.assign({}, ...partesTexto) }, opciones);
      // 3 · el revisor: un solo tono y las reglas de la skill copy en toda la página
      parte(id, 'reto-revisor', { estado: 'trabajando' });
      const errores = (y) => {
        if (!y?.datos) return ['Escribe { "datos": {…el JSON completo…}, "resumen": "…" }.'];
        const d = normalizarDatos(y.datos, opciones);
        const e = diferenciasDeForma(d, ej);
        if (!e.length) e.push(...revisarCopyReto(d, { marcas: marcasCompetencia(l) }));
        if (!T(y.resumen)) e.push('Falta "resumen".');
        return e;
      };
      const r = await agente({
        carpeta, motor: l.motor, quien: Q('reto-revisor'), avanzar: (t) => h.avanzar(id, t), maxTurnos: 10, timeoutMs: 20 * 60000,
        valida: (z) => errores(z).length === 0, errores,
        prompt: `PLANTILLA RETO · RÁPIDA · REVISOR. Cuatro agentes escribieron cada uno una parte de la página a la vez. Tú la lees entera y la dejas como si la hubiera escrito una sola persona: el mismo tono, sin repetir ideas ni frases entre secciones, el mismo nombre del producto y la marca, y TODAS las reglas de la skill copy. Cambia solo lo necesario; la forma y las cantidades no se tocan.\n${base}\n${reglasCopy}\n<<<DATOS\n${JSON.stringify(datos)}\nDATOS>>>\nEscribe ${rel(carpeta, Q('reto-revisor').archivo)}: { "datos": { …el JSON completo… }, "cambios": ["qué unificaste, corto"], "resumen": "…", "decision": "<una sola frase simple para el dueño con lo que unificaste o corregiste, ej. Dejé un solo tono cercano y quité \"elimina\" de beneficios por las reglas de Meta>" }`,
      });
      datos = normalizarDatos(r.datos, opciones);
      parte(id, 'reto-revisor', { estado: 'lista', decision: T(r.decision, 300) || (Array.isArray(r.cambios) && r.cambios.length ? `${r.cambios.length} ${r.cambios.length === 1 ? 'ajuste' : 'ajustes'}: ${T(r.cambios[0], 140)}` : '') });
      escribirJSON(path.join(carpeta, 'datos.json'), datos);
      marcarReto(id, { copy: { resumen: T(r.resumen, 800), titulos: [] }, muestras: true });
      await fotosEnGris(datos, carpeta);
      await armarPrevisual(id, datos, carpeta);
      h.avanzar(id, 'Los textos ya se ven en la previsual; terminan las fotos.');
    } catch (e) {
      await imagenes.catch(() => {});
      throw e;
    }
    const lista = await imagenes;
    // 4 · armar: los videos de muestra, la página y el carrusel
    parte(id, 'armado', { estado: 'trabajando' });
    for (const [hd, b] of [['principal-hd.jpg', 'principal.jpg'], ['garantia-retrato-hd.jpg', 'garantia-retrato.jpg']]) {
      const f = path.join(carpeta, 'fotos', b);
      if (fs.existsSync(f)) fs.copyFileSync(f, path.join(carpeta, 'fotos', hd));
    }
    await videosDeMuestra(datos, carpeta);
    await fotosEnGris(datos, carpeta);
    await armarPrevisual(id, datos, carpeta);
    try {
      await exportarGaleria(carpeta, h.url(id, 'galeria.html'));
    } catch (e) {
      h.avanzar(id, `El carrusel no se pudo exportar (${String(e?.message || e).slice(0, 100)}).`);
    }
    await armarPrevisual(id, datos, carpeta);
    parte(id, 'armado', { estado: 'lista' });
    const segundos = Math.round((Date.now() - inicio) / 1000);
    marcarReto(id, { paso: 4, estado: 'esperando', fotos: { total: lista.length, faltan: lista.filter((f) => !f.hecha).length } });
    h.guardar(id, { estado: 'lista', tiempo: { inicio: new Date(inicio).toISOString(), segundos } });
    h.avanzar(id, `Lista en ${Math.floor(segundos / 60)} min ${segundos % 60} s. Revisa el prototipo en celular y escritorio.`);
  }

  /** Las fotos de la lista con ChatGPT (o Gemini), varias a la vez, y la revisión de Renata (rehace una vez las malas). */
  async function hacerFotos(id, l, carpeta, lista, { limite = 3 } = {}) {
    const foto = rutaFoto(l.productoId, 1);
    let listo = { listo: modoPrueba(), nombre: 'ChatGPT' };
    if (!modoPrueba()) listo = await (await import('./imagen.js')).motorLandingListo();
    if (!listo.listo) throw Object.assign(new Error('motor'), { publico: listo.mensaje || 'Conecta ChatGPT en Ajustes › Conexiones para hacer las fotos.' });
    const archivoFotos = path.join(carpeta, 'reto-fotos.json');
    const estados = lista.map((f) => ({ id: f.archivo.replace(/^fotos\//, ''), estado: f.hecha ? 'lista' : 'en-cola' }));
    const actualizar = (archivo, c) => {
      Object.assign(estados.find((s) => s.id === archivo.replace(/^fotos\//, '')) || {}, c);
      h.guardar(id, { imagenesEstado: estados.map((s) => ({ ...s })) });
    };
    h.guardar(id, { imagenesEstado: estados });
    const hacer = async (f) => {
      if (f.hecha) return;
      actualizar(f.archivo, { estado: 'generando' });
      const destino = path.join(carpeta, f.archivo);
      const crudo = path.join(carpeta, '_crudo', `${path.basename(f.archivo, path.extname(f.archivo))}.png`);
      try {
        fs.mkdirSync(path.dirname(crudo), { recursive: true });
        if (modoPrueba()) {
          if (!foto) throw new Error('El producto no tiene foto.');
          fs.copyFileSync(foto, crudo);
        } else {
          const { generarImagenLanding } = await import('./imagen.js');
          await generarImagenLanding({ prompt: `${f.prompt}\n\n${REALISMO_RETO}\nThe product must look exactly like the reference photo (same container, shape, colors and label).`, referencias: foto ? [foto] : [], aspecto: /^fotos\/ugc-/.test(f.archivo) ? '2:3' : '1:1', rutaDestino: crudo });
        }
        await ffmpeg(['-i', crudo, ...(f.archivo.endsWith('.jpg') ? ['-q:v', '3'] : []), destino]);
        f.hecha = true;
        escribirJSON(archivoFotos, { fotos: lista });
        actualizar(f.archivo, { estado: 'lista' });
      } catch (e) {
        actualizar(f.archivo, { estado: 'error', error: String(e?.message || e).slice(0, 160) });
      } finally {
        fs.rmSync(crudo, { force: true });
      }
    };
    const { procesarImagenes } = await import('./personas.js');
    await procesarImagenes(lista, hacer, limite);
    const malas = await revisarFotos(l, carpeta, lista, foto);
    if (malas.length) {
      h.avanzar(id, `Renata vio ${malas.length} foto${malas.length === 1 ? '' : 's'} con problemas: las rehago una vez.`);
      const rehacer = lista.filter((f) => malas.some((m) => m.archivo === f.archivo));
      for (const f of rehacer) f.hecha = false;
      await procesarImagenes(rehacer, hacer, limite);
      const siguen = await revisarFotos(l, carpeta, rehacer, foto);
      for (const m of siguen) actualizar(m.archivo, { estado: 'revisar', error: m.problema });
    }
    fs.rmSync(path.join(carpeta, '_crudo'), { recursive: true, force: true });
  }

  return { estructura, copy, fotos, costoFotos, quitarMuestras, cambiarFin, elegirTitulo, shopify, publicar, rapido };
}

/** La fecha de fin de la oferta: la que pone el dueño (AAAA-MM-DD) o en 7 días. */
export function finDeOferta(x) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(x || ''));
  if (m && !Number.isNaN(Date.parse(`${m[0]}T23:59:59`))) return `${m[0]}T23:59:59`;
  const d = new Date(Date.now() + 7 * 86400000);
  return `${d.toISOString().slice(0, 10)}T23:59:59`;
}
/** (2026-12-06) La fecha que el dueño elige después, en la landing hecha: 'AAAA-MM-DD' de hoy a un año -> ISO, o null. */
export function finElegido(x) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(x || '').trim());
  if (!m) return null;
  const fin = new Date(`${m[0]}T23:59:59`);
  if (Number.isNaN(fin.getTime()) || fin.getFullYear() !== Number(m[1]) || fin.getMonth() + 1 !== Number(m[2]) || fin.getDate() !== Number(m[3])) return null;
  if (fin.getTime() < Date.now() || fin.getTime() > Date.now() + 366 * 86400000) return null;
  return `${m[0]}T23:59:59`;
}
export const idCorto = () => crypto.randomBytes(3).toString('hex');
