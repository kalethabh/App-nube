// ESCALAR ESTE GANADOR (2026-12-03, pedido del usuario a AG-imagenes): «En un anuncio de imagen ganador, un botón que
// crea N variaciones con el mismo ángulo de venta pero cambiando modelo, escenario, pose y composición, con el bloque
// "Tratamiento completo x3 $[precio]" resaltado sin exagerar. Muestra el costo antes de generar».
//
// Cómo funciona (sin la IA de texto, como «solo títulos» del chat): la app copia el V##.json del ganador en N
// variaciones nuevas del MISMO lote. Cada una lleva:
//   - los mismos textos (titular, promesa y ángulo de venta) y el bloque de oferta con el precio real
//     (`bloqueOferta` del cerebro de copy: «Tratamiento completo x3 $139.900»); sin precio en el producto no se inventa
//     ninguno y el bloque queda como esté en la base;
//   - su combinación de modelo, escenario, pose y composición (CAMBIOS, en rotación: nunca dos iguales en el lote,
//     así tampoco se paga dos veces la misma imagen);
//   - `variante_de` el ganador (su imagen va como referencia, entrada/variantes/V03.png) y `app_rapido: 'escalar'`,
//     que el motor convierte en RAPIDO_ESCALAR (produccion/imagen-ads.js).
// Funciona en los lotes de siempre, los rápidos, los «Desde 0» y los del chat; no en los de plantillas (esos se dibujan
// en la computadora). La ruta cobra solo con el costo confirmado (`accion: 'escalar'` en costo.js).
//
//   planEscalar(carpeta, brief, { v, cantidad })    lo que se va a hacer (para mostrarlo antes de pagar, sin escribir)
//   escalarGanador(carpeta, brief, { v, cantidad }) lo escribe: plan.json, V##.json y brief.cantidad
//   imagenesDeEscalar(brief, cantidad)              cuántas imágenes cobra (las variaciones × los tamaños del lote)
import fs from 'node:fs';
import path from 'node:path';
import { leerJSON, existe } from '../archivos.js';
import { ErrorApp } from '../productos.js';
import { bloqueOferta } from '../copy/contrato.js';
import { R, RE_V, FORMATOS, idsDelLote, piezaId, guardarJSON, MAXIMO_VARIACIONES } from './disco.js';
import { leerEstado } from './estado.js';
import { entradaCopyDelLote } from './copy-lote.js';
import { indiceTitular } from './intencion.js';

export const MAXIMO_ESCALAR = 10;

// Lo que cambia en cada variación. `es` va a la pantalla; `en`, al modelo de imagen. La modelo es siempre del mismo
// público de la base (no se cambia a quién le vende): cambian la cara, el pelo, el tono de piel y la ropa.
export const CAMBIOS = Object.freeze({
  modelo: [
    { es: 'Otra mujer, piel trigueña y pelo castaño ondulado', en: 'a different woman of the same target audience (same age range and body type the base ad sells to), tan skin, wavy brown hair' },
    { es: 'Otra mujer, piel morena y pelo negro recogido', en: 'a different woman of the same target audience (same age range and body type the base ad sells to), brown skin, black hair tied back' },
    { es: 'Otra mujer, piel clara y pelo liso claro', en: 'a different woman of the same target audience (same age range and body type the base ad sells to), fair skin, straight light-brown hair' },
    { es: 'Otra mujer, piel morena oscura y pelo rizado', en: 'a different woman of the same target audience (same age range and body type the base ad sells to), dark brown skin, curly hair' },
    { es: 'Otra mujer, piel canela y pelo corto', en: 'a different woman of the same target audience (same age range and body type the base ad sells to), cinnamon skin, short hair' },
  ],
  escenario: [
    { es: 'Habitación con luz de ventana', en: 'a bright bedroom with soft window light' },
    { es: 'Baño de casa, luz de mañana', en: 'a clean home bathroom with morning light' },
    { es: 'Sala con plantas', en: 'a cozy living room with plants' },
    { es: 'Parque al aire libre', en: 'an outdoor park on a sunny day' },
    { es: 'Frente al espejo de un vestier', en: 'in front of a fitting-room mirror' },
    { es: 'Terraza al atardecer', en: 'a terrace at golden hour' },
    { es: 'Cocina luminosa', en: 'a bright, tidy kitchen' },
  ],
  pose: [
    { es: 'De perfil, de pie', en: 'standing in profile' },
    { es: 'De espaldas, mirando por encima del hombro', en: 'from behind, looking back over her shoulder' },
    { es: 'Selfie en el espejo con el celular', en: 'a mirror selfie holding her phone' },
    { es: 'Tres cuartos, mano en la cadera', en: 'three-quarter view, one hand on her hip' },
    { es: 'Caminando hacia la cámara', en: 'walking towards the camera' },
    { es: 'Sentada, sonriendo con el producto', en: 'seated, smiling and holding the product' },
  ],
  composicion: [
    { es: 'Persona a la izquierda, producto a la derecha', en: 'the person on the left half, the product large on the right half, the headline across the top' },
    { es: 'Persona de fondo completo, producto adelante', en: 'the person fills the whole background, the product in the foreground at the bottom right, the headline over the top area' },
    { es: 'Titular arriba, persona al centro, producto abajo', en: 'the headline in the top band, the person centered in the middle, the product and the offer in the bottom band' },
    { es: 'Primer plano de la zona del cuerpo y producto a un lado', en: 'a close-up of the body area of the result taking most of the frame, the product on one side' },
    { es: 'Foto tipo celular con franjas de texto', en: 'a casual phone-photo look with the headline in a top strip and the offer in a bottom strip' },
  ],
});

/** Cuántas imágenes cobra: cada variación en los tamaños del lote (en el chat, una por variación). */
export function imagenesDeEscalar(brief, cantidad) {
  const n = Math.max(0, Math.min(MAXIMO_ESCALAR, Number(cantidad) || 0));
  return brief?.chat ? n : n * Math.max(1, (brief?.formatos || ['1:1']).length);
}

/** El bloque de oferta con el precio real del producto («Tratamiento completo x3 $139.900»), o ''. */
export function bloqueDelLote(brief) {
  try {
    return bloqueOferta(entradaCopyDelLote(brief).oferta) || '';
  } catch {
    return '';
  }
}

/** La pieza terminada del ganador que sirve de referencia (el cuadrado; en el chat, la que pidió el usuario). */
function piezaDelGanador(carpeta, brief, v) {
  const est = leerEstado(carpeta);
  const preferido = brief?.chat?.aspectos?.[v];
  for (const f of [preferido, ...FORMATOS].filter(Boolean)) {
    const pieza = piezaId(v, f);
    if (est?.piezas?.[pieza]?.fase === 'final' && existe(R.img(carpeta, pieza))) return { pieza, aspecto: f };
    if (!brief?.chat) break; // fuera del chat, solo el cuadrado (de él salen los otros tamaños)
  }
  return null;
}

/** Cuántas variaciones escaladas tiene ya este ganador (para seguir la rotación sin repetir combinaciones). */
function yaEscaladas(plan, v) {
  return (plan?.variaciones || []).filter((x) => x?.intencion === 'escalar' && x?.variante_de === v).length;
}

/** La combinación i (desde `desde`): cada eje rota con su propio paso, así no se repite en 10 seguidas. */
export function combinacion(i) {
  const k = (lista, paso) => lista[(i * paso) % lista.length];
  return { modelo: k(CAMBIOS.modelo, 1), escenario: k(CAMBIOS.escenario, 3), pose: k(CAMBIOS.pose, 5), composicion: k(CAMBIOS.composicion, 2) };
}

/** Lo que valida la ruta antes de mostrar o de escribir. -> { n, ad, pz, plan, antes } */
function validar(carpeta, brief, { v, cantidad }) {
  if (brief?.plantillas) throw new ErrorApp(409, 'Los lotes de plantillas no se escalan: haz uno nuevo con esta imagen en «Variantes».');
  if (!RE_V.test(String(v || ''))) throw new ErrorApp(400, 'Elige la imagen ganadora que quieres escalar.');
  const n = Number(cantidad);
  if (!Number.isInteger(n) || n < 1 || n > MAXIMO_ESCALAR) throw new ErrorApp(400, `Elige de 1 a ${MAXIMO_ESCALAR} variaciones.`);
  const antes = Number(brief?.cantidad) || 0;
  if (antes + n > MAXIMO_VARIACIONES) throw new ErrorApp(400, `Un lote llega hasta ${MAXIMO_VARIACIONES} imágenes (este ya tiene ${antes}).`);
  const ad = leerJSON(R.v(carpeta, v));
  if (!ad) throw new ErrorApp(404, `No encuentro el anuncio de ${v}.`);
  const pz = piezaDelGanador(carpeta, brief, v);
  if (!pz) throw new ErrorApp(409, `${v} todavía no está lista: espera a que termine para escalarla.`);
  const plan = leerJSON(R.plan(carpeta)) || { cantidad: 0, proporciones: ['1:1'], variaciones: [] };
  const enPlan = new Set((plan.variaciones || []).map((x) => x?.id));
  if (!brief?.chat && !idsDelLote(antes).every((x) => enPlan.has(x))) throw new ErrorApp(409, 'Este lote todavía está armando su plan: espera a que termine.');
  return { n, ad, pz, plan, antes };
}

/** Lo que se va a hacer, para la pantalla (no escribe nada). */
export function planEscalar(carpeta, brief, { v, cantidad }) {
  const { n, ad, plan } = validar(carpeta, brief, { v, cantidad });
  const desde = yaEscaladas(plan, v);
  const i = indiceTitular(ad);
  const bloque = bloqueDelLote(brief);
  return {
    base: v,
    titular: i >= 0 ? String(ad.text_layers[i]?.text || '') : String((plan.variaciones || []).find((x) => x?.id === v)?.titular || ''),
    angulo: String((plan.variaciones || []).find((x) => x?.id === v)?.angulo || ''),
    bloque,
    sinOferta: !bloque,
    imagenes: imagenesDeEscalar(brief, n),
    variaciones: Array.from({ length: n }, (_, j) => {
      const c = combinacion(desde + j);
      return { modelo: c.modelo.es, escenario: c.escenario.es, pose: c.pose.es, composicion: c.composicion.es };
    }),
  };
}

const ES_OFERTA = /\boffer\b|\boferta\b|\bprice\b|\bprecio\b|\bx\s?3\b|tratamiento completo/i;
// «resaltado sin exagerar»: la misma regla que usa el cerebro de copy y DESDE0 (Z5 OFFER)
export const ESTILO_OFERTA =
  'a clean highlighted badge or ribbon in the brand color with high-contrast text, clearly legible on a phone, ' +
  'smaller than the headline; no starbursts, explosions, flashing effects or fake urgency';

/** El bloque de oferta en las capas de texto: reemplaza el que haya o lo suma abajo. */
function conBloque(capas, bloque) {
  const lista = Array.isArray(capas) ? capas.map((t) => ({ ...t })) : [];
  if (!bloque) return lista;
  const capa = { reference_function: 'offer block', reference_position: 'bottom area or a corner badge, never covering the product or the face', text: bloque, text_style: ESTILO_OFERTA };
  const j = lista.findIndex((t) => ES_OFERTA.test(String(t?.reference_function || '')) || ES_OFERTA.test(String(t?.text || '')));
  if (j >= 0) lista[j] = { ...lista[j], text: bloque, text_style: ESTILO_OFERTA };
  else lista.push(capa);
  return lista;
}

/** Escribe las N variaciones del ganador en el lote. -> { base, ids, nuevas: [{ v, aspecto, ...combinación }], bloque } */
export function escalarGanador(carpeta, brief, { v, cantidad }) {
  const { n, ad, pz, plan, antes } = validar(carpeta, brief, { v, cantidad });
  const bloque = bloqueDelLote(brief);
  const desde = yaEscaladas(plan, v);
  const xBase = (plan.variaciones || []).find((y) => y?.id === v) || {};
  const ids = idsDelLote(antes + n).slice(antes);
  // la imagen del ganador va como referencia (el motor la busca en entrada/variantes/<base>.png)
  fs.mkdirSync(path.join(carpeta, 'entrada', 'variantes'), { recursive: true });
  fs.copyFileSync(R.img(carpeta, pz.pieza), path.join(carpeta, 'entrada', 'variantes', `${v}.png`));
  const { variante_de: _a, ganadora: _g, ...limpia } = xBase;
  const baseVisual = String(ad.visual_prompt || '').trim();
  const nuevas = ids.map((id, j) => {
    const c = combinacion(desde + j);
    const copia = structuredClone(ad);
    copia.ad_info = { ...(copia.ad_info || {}), variation_id: id };
    copia.text_layers = conBloque(copia.text_layers, bloque);
    copia.visual_prompt =
      `THE WINNING BASE AD (keep its sales angle, promise and texts; its person, setting, pose and layout are replaced below):\n${baseVisual}\n\n` +
      `THIS VARIATION (${j + 1} of ${n}) CHANGES:\n- MODEL: ${c.modelo.en}\n- SETTING: ${c.escenario.en}\n- POSE: ${c.pose.en}\n- COMPOSITION: ${c.composicion.en}`;
    copia.app_rapido = 'escalar';
    copia.app_intencion = 'escalar';
    delete copia.app_desde0;
    delete copia.app_plantilla;
    guardarJSON(R.v(carpeta, id), copia);
    return {
      entrada: {
        ...limpia,
        id,
        fuente: 'escalar',
        variante_de: v,
        intencion: 'escalar',
        nivel: 'B',
        variables: ['modelo', 'escenario', 'pose', 'composicion'],
        concepto: `Escalar ${v}: mismo ángulo de venta, ${c.modelo.es.toLowerCase()}, ${c.escenario.es.toLowerCase()}, ${c.pose.es.toLowerCase()}; ${c.composicion.es.toLowerCase()}`.slice(0, 400),
        escena: `${c.escenario.en}; ${c.pose.en}`,
        camara: c.composicion.en,
      },
      nueva: { v: id, aspecto: pz.aspecto, modelo: c.modelo.es, escenario: c.escenario.es, pose: c.pose.es, composicion: c.composicion.es },
    };
  });
  const quitar = new Set(ids);
  plan.variaciones = [...(plan.variaciones || []).filter((y) => !quitar.has(y?.id)), ...nuevas.map((x) => x.entrada)];
  plan.variaciones.sort((a, b) => String(a.id).localeCompare(String(b.id), 'en', { numeric: true }));
  plan.cantidad = plan.variaciones.length;
  guardarJSON(R.plan(carpeta), plan);
  brief.cantidad = antes + n;
  if (brief.chat) brief.chat = { ...brief.chat, aspectos: { ...(brief.chat.aspectos || {}), ...Object.fromEntries(nuevas.map((x) => [x.nueva.v, x.nueva.aspecto])) } };
  brief.escalados = [...(Array.isArray(brief.escalados) ? brief.escalados : []), { base: v, ids, bloque: bloque || null, fecha: new Date().toISOString() }];
  guardarJSON(R.brief(carpeta), brief);
  return { base: v, ids, nuevas: nuevas.map((x) => x.nueva), bloque, sinOferta: !bloque };
}
