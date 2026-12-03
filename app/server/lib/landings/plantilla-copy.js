// PLANTILLA DE LANDING PARA EL MÉTODO DE COPY DEL USUARIO (2026-12-03, AG-ventas).
//
// Pedido del usuario: «deja preparadas las landings para el método de copy que está haciendo la cuenta B. Plantilla con
// títulos de sección "beneficio principal + tiempo de transformación + deseo central", y cada sección con la instrucción
// de la imagen que muestra ese título. Cuando la cuenta B entregue el cerebro de copy, solo se conecta.»
//
// Este módulo NO escribe copy: arma el esqueleto de la landing (qué secciones lleva, en qué orden, qué fórmula sigue cada
// título y qué muestra cada imagen) con los datos que ya trae la investigación del producto. Lo que falta queda marcado
// «[falta dato: …]», nunca inventado (regla 1 del método, .claude/skills/anuncios-imagen-ads/estructuras/metodo-copy-usuario.md).
//
//   SECCIONES                                  → las secciones, alineadas con las partes `landing` del agente de copy
//   armarPlantillaCopy({ producto, pc, precio }) → la plantilla con lo que hay (pc = paraCopyDe de la investigación)
//   conectarCerebro(plantilla, paquete)        → la misma plantilla con los textos del cerebro de copy (cuenta B)
//   briefParaIA(plantilla)                     → el bloque que lee la IA que reescribe la landing
//   plantillaDeProducto(productoId, { precio }) → todo junto para un producto de la app (lo usa la ruta y adaptar)
//
// FORMA DEL PAQUETE DEL CEREBRO (lib/copy/paquete.js de la cuenta B, rama ag/copy/metodo-usuario):
//   { faltan_datos: [], partes: [{ destino: 'landing'|'imagen_landing'|'resena'|'embudo', seccion, bloque_oferta,
//     opciones: [{ titulo: '**…** …', subtitulo, deseo, tiempo, deseo_basico, respaldo, instruccion_visual: { quien,
//     que_se_ve, donde, emocion, texto } }], falta_dato? }] }
// Para conectarlo basta con que el cerebro deje ese JSON en temp/_productos/<id>/copy/paquete.json (RUTA_PAQUETE):
// plantillaDeProducto lo lee solo. Mientras no exista, la plantilla sale de la investigación.
import fs from 'node:fs';
import path from 'node:path';
import { TEMP } from '../rutas.js';

export const faltaDato = (que) => `[falta dato: ${que}]`;
export const FALTA_DATO = /\[falta dato: [^\]]+\]/i;
/** Dónde deja el cerebro de copy el paquete de un producto (relativo a temp/_productos/<id>/). */
export const RUTA_PAQUETE = path.join('copy', 'paquete.json');

/**
 * Las secciones de la landing, en orden. `foco` dice de qué parte de la investigación sale el título;
 * `imagen` es la instrucción de lo que se ve, con {marcas} que se llenan con el producto y el avatar.
 * Nunca antes y después de la misma persona (Meta lo rechaza; regla del usuario).
 */
export const SECCIONES = Object.freeze([
  {
    id: 'hero', nombre: 'Portada', para: 'Lo primero que ve: la promesa del anuncio que la trajo.', foco: 'tiempo', n: 0, oferta: true,
    imagen: { quien: '{avatar}, sola, mirando a cámara', que_se_ve: 'el resultado ya logrado: {beneficio}, con {producto} en la mano', donde: 'su vida diaria, luz natural', emocion: 'alivio y seguridad: {deseo}' },
  },
  {
    id: 'dolor', nombre: 'El problema', para: 'Nombra el dolor como lo dice el cliente y promete el cambio.', foco: 'dolor', n: 0,
    imagen: { quien: '{avatar}', que_se_ve: 'el momento exacto del dolor: {dolor}', donde: 'el lugar donde le pasa', emocion: 'frustración contenida, sin dramatizar' },
  },
  {
    id: 'beneficios', nombre: 'Beneficios', para: 'Lo que cambia y en cuánto tiempo, en sus palabras.', foco: 'tiempo', n: 1,
    imagen: { quien: '{avatar}', que_se_ve: '{beneficio} en una escena cotidiana', donde: 'casa, calle o trabajo', emocion: '{deseo}' },
  },
  {
    id: 'uso', nombre: 'Cómo se usa', para: 'La rutina corta que da el resultado.', foco: 'tiempo', n: 2,
    imagen: { quien: 'las manos de {avatar}', que_se_ve: '{producto} en uso, paso a paso{dosis}', donde: 'baño o tocador, fondo limpio', emocion: 'facilidad' },
  },
  {
    id: 'resenas', nombre: 'Reseñas', para: 'Solo frases reales de clientes, palabra por palabra.', foco: 'frase', n: 0,
    imagen: { quien: 'una clienta del perfil del avatar (escena ilustrativa, nunca la identidad del autor)', que_se_ve: 'lo que dice la reseña: {frase}', donde: 'su día a día', emocion: 'satisfacción tranquila' },
  },
  {
    id: 'oferta', nombre: 'Oferta', para: 'El tratamiento completo x3 con su precio real.', foco: 'tiempo', n: 0, oferta: true,
    imagen: { quien: 'sin personas', que_se_ve: 'los 3 frascos de {producto} juntos, con el sello del tratamiento completo', donde: 'superficie clara, luz de estudio', emocion: 'confianza' },
  },
]);

const txt = (v, n = 200) => (typeof v === 'string' || typeof v === 'number' ? String(v).replace(/\s+/g, ' ').trim().slice(0, n) : '');
const sinNegrita = (s) => txt(s, 400).replace(/\*\*/g, '');
const llenar = (plantilla, datos) => plantilla.replace(/\{(\w+)\}/g, (_, k) => datos[k] ?? '');

/** Precio en formato colombiano: 189900 → «$189.900». */
export function formatoPrecio(p) {
  const s = txt(p);
  if (!s) return '';
  const n = Number(s.replace(/[^\d]/g, ''));
  return n ? `$${n.toLocaleString('es-CO').replace(/,/g, '.')}` : '';
}
export const bloqueOferta = (precio) => `Tratamiento completo x3 ${formatoPrecio(precio) || faltaDato('precio')}`;

/** Los datos que usa la plantilla, sacados del bloque «para el copy» de la investigación (paraCopyDe). */
function datosDe(pc, producto) {
  const tiempos = (pc?.tiempos || []).filter((t) => t.resultado && t.tiempo);
  const deseo = txt(pc?.deseo_central?.texto, 160) || txt(pc?.deseos?.[0]?.texto, 160);
  const avatar = [pc?.avatar?.nombre, pc?.avatar?.apodo].filter(Boolean).join(', ') || txt(pc?.avatar?.quien_compra, 120);
  return {
    tiempos,
    deseo,
    avatar,
    dolores: (pc?.dolores || []).map((d) => txt(d.texto, 160)).filter(Boolean),
    frases: (pc?.frases || []).filter((f) => f.estado === 'respaldado' && f.fuente).map((f) => ({ texto: txt(f.texto, 300), fuente: txt(f.fuente, 120) })),
    producto: txt(producto?.nombre, 80),
    dosis: txt(producto?.dosis, 80),
    beneficio: txt(pc?.beneficio_principal, 160),
  };
}

/** El título de una sección con la fórmula: **beneficio** + tiempo + deseo central. Lo que no hay → «[falta dato: …]». */
function tituloDe(sec, d) {
  const t = d.tiempos[sec.n] || d.tiempos[0] || null;
  // sin tiempos (investigaciones de antes del método): el beneficio principal de la portada, sin tiempo
  const beneficio = t?.resultado || (sec.n === 0 ? d.beneficio : '');
  const partes = {
    beneficio: beneficio || faltaDato('beneficio principal'),
    tiempo: t?.tiempo || faltaDato('tiempo'),
    deseo: d.deseo || faltaDato('deseo central'),
  };
  return { ...partes, texto: `**${partes.beneficio}** en ${partes.tiempo}: ${partes.deseo}` };
}

/** La plantilla armada con lo que hay. `pc` = el bloque «para el copy» resuelto (lib/investigacion.js paraCopyDe). */
export function armarPlantillaCopy({ producto = {}, pc = null, precio = '' } = {}) {
  const d = datosDe(pc, producto);
  const faltan = new Set();
  const secciones = SECCIONES.map((sec) => {
    const titulo = tituloDe(sec, d);
    const marcas = {
      avatar: d.avatar || 'la persona del avatar',
      producto: d.producto || 'el producto',
      beneficio: titulo.beneficio,
      deseo: titulo.deseo,
      dolor: d.dolores[0] || faltaDato('dolor principal'),
      frase: d.frases[0] ? `«${d.frases[0].texto}»` : faltaDato('frases reales de clientes'),
      dosis: d.dosis ? ` (${d.dosis})` : '',
    };
    const imagen = Object.fromEntries(Object.entries(sec.imagen).map(([k, v]) => [k, llenar(v, marcas)]));
    imagen.texto = `Muestra literalmente «${sinNegrita(titulo.texto)}»: ${imagen.que_se_ve}. Sin antes y después de la misma persona.`;
    const s = {
      id: sec.id, nombre: sec.nombre, para: sec.para,
      titulo: titulo.texto,
      partes: { beneficio: titulo.beneficio, tiempo: titulo.tiempo, deseo: titulo.deseo },
      subtitulo: '',
      imagen,
      bloque_oferta: sec.oferta ? bloqueOferta(precio) : null,
      origen: 'plantilla',
    };
    if (sec.id === 'resenas') {
      s.titulo = d.frases.length ? `**${d.frases[0].texto}**` : faltaDato('frases reales de clientes');
      s.partes = null;
      s.resenas = d.frases.slice(0, 3);
    }
    for (const m of JSON.stringify(s).match(/\[falta dato: [^\]]+\]/g) || []) faltan.add(m.slice(13, -1));
    return s;
  });
  return { origen: 'plantilla', formula: 'beneficio principal + tiempo de transformación + deseo central', faltan_datos: [...faltan], secciones };
}

/**
 * Pone los textos del cerebro de copy (cuenta B) sobre la plantilla. Toma la primera opción de cada sección de la
 * landing y guarda las otras como alternativas; las reseñas solo si el cerebro trae frases reales. Lo que el paquete no
 * trae se queda como estaba. Devuelve una plantilla nueva (no cambia la de entrada).
 */
export function conectarCerebro(plantilla, paquete) {
  const partes = Array.isArray(paquete?.partes) ? paquete.partes : [];
  if (!partes.length) return plantilla;
  const de = (destino, seccion) => partes.find((p) => p?.destino === destino && (seccion == null || p?.seccion === seccion));
  const imagenes = (Array.isArray(de('imagen_landing')?.opciones) ? de('imagen_landing').opciones : []).filter(Boolean);
  let usadas = 0;
  const secciones = plantilla.secciones.map((s) => {
    if (s.id === 'resenas') {
      const r = de('resena');
      const ops = (Array.isArray(r?.opciones) ? r.opciones : []).filter((o) => txt(o?.titulo));
      if (!ops.length) return { ...s, falta_dato: txt(r?.falta_dato) || s.falta_dato };
      return { ...s, origen: 'cerebro', titulo: txt(ops[0].titulo, 300), resenas: ops.map((o) => ({ texto: sinNegrita(o.titulo), fuente: txt(o.subtitulo, 120) })) };
    }
    const p = de('landing', s.id);
    const op = Array.isArray(p?.opciones) ? p.opciones.find((o) => txt(o?.titulo)) : null;
    if (!op) return s;
    const iv = op.instruccion_visual || {};
    const imagen = txt(iv.que_se_ve) ? { quien: txt(iv.quien), que_se_ve: txt(iv.que_se_ve, 300), donde: txt(iv.donde), emocion: txt(iv.emocion), texto: txt(iv.texto, 400) } : s.imagen;
    // las 3 imágenes de landing del cerebro (título = beneficio, subtítulo = tiempo + deseo) van a las primeras secciones
    const extra = imagenes[usadas] && ['hero', 'beneficios', 'uso'].includes(s.id) ? imagenes[usadas++] : null;
    return {
      ...s,
      origen: 'cerebro',
      titulo: txt(op.titulo, 300),
      subtitulo: txt(op.subtitulo, 300),
      partes: { beneficio: s.partes?.beneficio || '', tiempo: txt(op.tiempo) || s.partes?.tiempo || '', deseo: txt(op.deseo) || s.partes?.deseo || '' },
      alternativas: (p.opciones || []).filter((o) => o !== op && txt(o?.titulo)).map((o) => txt(o.titulo, 300)),
      imagen,
      imagen_con_texto: extra ? { titulo: txt(extra.titulo, 200), subtitulo: txt(extra.subtitulo, 300) } : null,
      bloque_oferta: s.bloque_oferta ? txt(p.bloque_oferta) || s.bloque_oferta : null,
    };
  });
  const faltan = Array.isArray(paquete.faltan_datos) ? paquete.faltan_datos.map((f) => txt(f)).filter(Boolean) : plantilla.faltan_datos;
  return { ...plantilla, origen: 'cerebro', faltan_datos: faltan, secciones };
}

/** El bloque que lee la IA que reescribe la landing: la fórmula de los títulos y la imagen de cada sección. */
export function briefParaIA(plantilla) {
  if (!plantilla?.secciones?.length) return '';
  const L = [
    `TÍTULOS DE SECCIÓN (método de copy del usuario${plantilla.origen === 'cerebro' ? ', escritos por su cerebro de copy: úsalos tal cual' : ''}):`,
    '- Cada título de sección (no botones, precios ni textos chicos) sigue la fórmula: beneficio principal + tiempo de transformación + deseo central, en el largo que tiene ese título en la plantilla. Lo que va entre ** es lo destacado (en la página va sin los asteriscos).',
    '- Donde diga «[falta dato: …]» NO inventes: escribe el título sin esa parte, de forma general y verdadera.',
    '- La imagen de cada sección muestra lo que dice su título (abajo, «Imagen»). Nunca antes y después de la misma persona.',
  ];
  for (const s of plantilla.secciones) {
    L.push(`· ${s.nombre}: ${s.titulo}${s.subtitulo ? ` / ${s.subtitulo}` : ''}${s.bloque_oferta ? ` · oferta: ${s.bloque_oferta}` : ''}`);
    if (s.resenas?.length) L.push(`  Reseñas reales (palabra por palabra): ${s.resenas.map((r) => `«${r.texto}» (${r.fuente})`).join(' · ')}`);
    L.push(`  Imagen: ${s.imagen.quien}; ${s.imagen.que_se_ve}; ${s.imagen.donde}; emoción: ${s.imagen.emocion}.`);
  }
  return L.join('\n');
}

/** El paquete que dejó el cerebro de copy para este producto, o null. */
export function paqueteGuardado(productoId) {
  if (!/^[\w-]+$/.test(String(productoId || ''))) return null;
  try {
    return JSON.parse(fs.readFileSync(path.join(TEMP, '_productos', productoId, RUTA_PAQUETE), 'utf8'));
  } catch {
    return null;
  }
}

/** La plantilla de un producto de la app: su investigación + el paquete del cerebro si ya existe. null si no hay investigación. */
export async function plantillaDeProducto(productoId, { precio = '' } = {}) {
  const { listarProductos, leerFicha } = await import('../productos.js');
  const prod = listarProductos().find((p) => p.id === productoId);
  if (!prod) return null;
  let pc = null;
  try {
    pc = (await import('../investigacion.js')).paraCopyDe(productoId);
  } catch {
    pc = null;
  }
  if (!pc) return null;
  if (!pc.beneficio_principal) {
    try {
      const inv = JSON.parse(fs.readFileSync(path.join(TEMP, '_productos', productoId, 'investigacion', 'investigacion.json'), 'utf8'));
      pc = { ...pc, beneficio_principal: inv?.claves?.beneficio_principal || inv?.beneficio_principal || '' };
    } catch {
      /* sin beneficio principal */
    }
  }
  const ficha = leerFicha(productoId) || {};
  const plantilla = armarPlantillaCopy({ producto: { nombre: prod.nombre, dosis: ficha.comoSeUsa || '' }, pc, precio });
  const paquete = paqueteGuardado(productoId);
  return paquete ? conectarCerebro(plantilla, paquete) : plantilla;
}
