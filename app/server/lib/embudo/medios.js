// (2026-12-01d) LAS FOTOS Y VIDEOS DE LA LANDING EN LA CONVERSACIÓN DE WHATSAPP.
//
// Flujo encadenado: primero se termina la landing; sus fotos y videos se copian al Embudo (landing.js) y aquí se colocan
// en los mensajes de la conversación, cada uno en la etapa donde mejor vende (el problema en Dolor, el modo de uso y
// los testimonios en Prueba, los combos en Oferta, la garantía en Cierre…). No se genera ni se paga nada.
//
// La IA que escribe la conversación ya recibe la lista y elige; `colocar` completa lo que la IA no usó (o lo hace todo
// si se pide «desde cero»), sin quitar lo que la persona eligió a mano. Lo que no cabe sin saturar el chat queda como
// «material de apoyo» (respuestas rápidas para mandar cuando el cliente pregunte). `recomendar` dice qué etapa quedó
// sin foto o video y qué conviene hacer.
import { NOMBRE_CATEGORIA } from '../landings/medios.js';

export const MAX_POR_MENSAJE = 3; // un álbum corto; más de 3 fotos seguidas se siente spam
export const MAX_POR_OBJECION = 2;
// cuántas fotos/videos (contando la imagen del embudo) admite cada mensaje según su etapa
const CUPO = { saludo: 1, dolor: 2, prueba: 3, oferta: 2, cierre: 1, seguimiento: 1 };
// a qué etapas va cada cosa que muestra la landing, en orden de preferencia ('objecion' = respuestas a objeciones)
const DESTINOS = {
  dolor: ['dolor', 'prueba'],
  uso: ['prueba', 'objecion'],
  resultado: ['prueba', 'seguimiento'],
  beneficio: ['prueba'],
  ingredientes: ['prueba', 'objecion'],
  experto: ['prueba', 'objecion'],
  testimonio: ['prueba', 'seguimiento', 'objecion'],
  confianza: ['cierre', 'objecion', 'oferta'],
  oferta: ['oferta'],
  creativo: ['saludo', 'prueba'],
  producto: ['saludo', 'oferta', 'prueba'],
  otro: ['prueba'],
};
// el orden en que se reparten: primero lo que más vende, al final las fotos de producto repetidas
const PRIORIDAD = ['dolor', 'uso', 'resultado', 'testimonio', 'beneficio', 'ingredientes', 'experto', 'confianza', 'oferta', 'creativo', 'producto', 'otro'];
// qué objeción responde cada tipo de foto
const OBJECION = {
  testimonio: /funciona|sirve|resultado|verdad|real|confi|estafa|dud|creer/i,
  resultado: /funciona|sirve|resultado|cu[aá]nto (tarda|demora)|tiempo/i,
  confianza: /confi|segur|estafa|real|pago|contra ?entrega|garant|registro|invima|env[ií]o|llega/i,
  experto: /segur|efecto|m[eé]dic|embaraz|contraindic|medicament|natural/i,
  ingredientes: /ingredient|natural|qu[eé] (tiene|contiene|trae)|qu[ií]mic|efecto/i,
  uso: /c[oó]mo se (usa|toma|aplica)|uso|dif[ií]cil|cu[aá]nto (tarda|demora)/i,
};
const SUGERIDA = Object.fromEntries(Object.entries(DESTINOS).map(([k, v]) => [k, v[0]]));

/** La lista que recibe la IA: qué es cada archivo y dónde suele vender. */
export function paraLaIA(medios = []) {
  return medios.filter((m) => !m.pesado).map((m) => ({ archivo: m.archivo, tipo: m.tipo, muestra: NOMBRE_CATEGORIA[m.categoria] || 'Otra', seccionDeLaLanding: m.seccion || null, contexto: m.contexto || '', etapaSugerida: SUGERIDA[m.categoria] || 'prueba' }));
}

// la imagen del embudo ocupa lugar solo si ya está hecha (si no, la foto real de la landing va primero)
const adjuntosCon = (listas) => (m) => (m.imagen && (!listas || listas.includes(m.imagen)) ? 1 : 0) + (m.medios?.length || 0);

/** Coloca en la conversación los medios que todavía no están en ningún mensaje ni objeción.
 *  rehacer: true vuelve a repartir todo desde cero (las imágenes del embudo de cada mensaje se conservan).
 *  imagenesListas: las imágenes del embudo ya generadas (las pedidas pero no hechas no ocupan cupo). */
export function colocar({ mensajes = [], objeciones = [] }, medios = [], { rehacer = false, imagenesListas = null } = {}) {
  const adjuntos = adjuntosCon(imagenesListas);
  const validos = new Map(medios.map((m) => [m.archivo, m]));
  const ms = mensajes.map((m) => ({ ...m, medios: rehacer ? [] : (m.medios || []).filter((a) => validos.has(a)) }));
  const os = objeciones.map((o) => ({ ...o, medios: rehacer ? [] : (o.medios || []).filter((a) => validos.has(a)) }));
  const usados = new Set([...ms, ...os].flatMap((x) => x.medios));
  const cat = (a) => validos.get(a)?.categoria || 'otro';
  const pendientes = medios
    .filter((m) => !usados.has(m.archivo) && !m.pesado)
    .map((m, i) => ({ m, i }))
    .sort((a, b) => PRIORIDAD.indexOf(a.m.categoria) - PRIORIDAD.indexOf(b.m.categoria) || a.i - b.i)
    .map(({ m }) => m);
  let colocados = 0;
  const extra = [];
  for (const m of pendientes) {
    let puesto = false;
    for (const destino of DESTINOS[m.categoria] || DESTINOS.otro) {
      if (destino === 'objecion') {
        const re = OBJECION[m.categoria];
        const o = re && os.find((x) => re.test(`${x.objecion} ${x.respuesta}`) && x.medios.length < MAX_POR_OBJECION && !x.medios.some((a) => cat(a) === m.categoria));
        if (o) { o.medios.push(m.archivo); puesto = true; break; }
        continue;
      }
      const deEtapa = ms.filter((x) => x.etapa === destino);
      const candidatos = (destino === 'saludo' ? deEtapa.slice(0, 1) : deEtapa)
        .filter((x) => adjuntos(x) < CUPO[destino])
        // en cada etapa, como mucho 2 del mismo tipo (1 fuera de Prueba): que no sean 6 reseñas seguidas
        .filter(() => deEtapa.flatMap((x) => x.medios).filter((a) => cat(a) === m.categoria).length < (destino === 'prueba' ? 2 : 1))
        .sort((a, b) => adjuntos(a) - adjuntos(b));
      if (candidatos[0]) { candidatos[0].medios.push(m.archivo); puesto = true; break; }
    }
    if (puesto) colocados++; else extra.push(m.archivo);
  }
  // también es apoyo lo pesado (WhatsApp no lo envía): se ofrece para recortarlo
  for (const m of medios) if (m.pesado && !extra.includes(m.archivo) && !usados.has(m.archivo)) extra.push(m.archivo);
  return { mensajes: ms, objeciones: os, extra, colocados };
}

/** Qué falta: etapas sin foto ni video, sin videos, sin testimonios, videos pesados… y qué conviene hacer. */
export function recomendar({ mensajes = [], objeciones = [] }, medios = [], { imagenesListas = [], landing = 'lista', extra = [] } = {}) {
  const out = [];
  if (landing !== 'lista') {
    out.push({ etapa: null, tipo: 'landing', texto: landing === 'incompleta' ? 'Este embudo trajo solo el carrusel de tu landing. Tráela completa para sumar a la conversación todas sus fotos y videos (sin costo).' : landing === 'por-traer' ? 'Tu landing ya está lista: tráela para que sus fotos y videos se repartan en la conversación (sin costo).' : landing === 'en-proceso' ? 'Tu landing todavía se está haciendo. Cuando quede lista, sus fotos y videos se suman solos a esta conversación (sin costo).' : landing === 'sin-medios' ? 'Tu landing terminada no tiene fotos ni videos propios para enviar por WhatsApp. Agrégale fotos (galería, testimonios, modo de uso) y vuelve a traerla.' : 'Primero termina la landing de este producto: sus fotos y videos son los que se envían en esta conversación, sin generar ni pagar nada nuevo.' });
    return out;
  }
  const conAlgo = (etapa) => mensajes.some((m) => m.etapa === etapa && ((m.imagen && imagenesListas.includes(m.imagen)) || m.medios?.length));
  const FALTA = {
    saludo: 'El saludo va sin foto. Una foto del producto en el primer mensaje da confianza: agrégala a la galería de la landing o genera la imagen Hero del embudo.',
    dolor: 'La etapa Dolor va sin foto: tu landing no muestra el problema. Genera la imagen «Punto de dolor» en la pestaña Imágenes (verás el costo antes de pagar) o agrega a la landing una sección del problema con foto.',
    prueba: 'La etapa Prueba va sin fotos ni videos, y es donde más venden. Suma a la landing fotos del modo de uso, de resultados o de clientes reales.',
    oferta: 'La oferta va sin foto. Una imagen de los combos (1, 2 o 3 unidades) ayuda a elegir; las plantillas de landing la traen en la sección de oferta.',
    cierre: 'El cierre va sin una imagen de confianza. Una foto de la garantía, el pago contra entrega o el registro sanitario quita el miedo a comprar.',
  };
  for (const [etapa, texto] of Object.entries(FALTA)) if (mensajes.some((m) => m.etapa === etapa) && !conAlgo(etapa)) out.push({ etapa, tipo: 'falta', texto });
  if (medios.length && !medios.some((m) => m.tipo === 'video')) out.push({ etapa: 'prueba', tipo: 'video', texto: 'Tu landing no tiene videos. Un video corto de uso o de un cliente real (10 a 30 s) en la etapa Prueba suele convencer más que una foto. Puedes hacerlo en Nuevo anuncio y luego agregarlo a la landing.' });
  if (medios.length && !medios.some((m) => m.categoria === 'testimonio')) out.push({ etapa: 'prueba', tipo: 'testimonio', texto: 'No hay fotos de clientes en la landing. Cuando tengas testimonios reales (con permiso), agrégalos: van en Prueba, en un seguimiento y en la objeción «¿sí funciona?». No los inventamos.' });
  if (mensajes.some((m) => m.etapa === 'seguimiento') && !mensajes.some((m) => m.etapa === 'seguimiento' && (m.medios?.length || m.imagen))) out.push({ etapa: 'seguimiento', tipo: 'idea', texto: 'Idea: un testimonio o un resultado en el segundo seguimiento le da al cliente un motivo nuevo para responder.' });
  for (const m of medios.filter((x) => x.pesado)) out.push({ etapa: null, tipo: 'pesado', archivo: m.archivo, texto: `El video ${m.archivo.slice(8)} pesa ${(m.bytes / 1048576).toFixed(1)} MB y WhatsApp acepta hasta 16 MB: recórtalo o comprímelo antes de usarlo.` });
  const sinLugar = extra.filter((a) => !medios.find((m) => m.archivo === a)?.pesado).length;
  if (sinLugar) out.push({ etapa: null, tipo: 'apoyo', texto: `${sinLugar} ${sinLugar === 1 ? 'foto quedó' : 'fotos o videos quedaron'} como material de apoyo para no saturar el chat: mándalos cuando el cliente pregunte (salen en las respuestas rápidas al exportar).` });
  if (!objeciones.some((o) => o.medios?.length) && medios.some((m) => ['testimonio', 'confianza', 'experto'].includes(m.categoria))) out.push({ etapa: null, tipo: 'idea', texto: 'Idea: agrega una objeción de confianza («¿es seguro comprar?» o «¿sí funciona?»); se le asignará sola una foto de garantía o de un cliente.' });
  return out;
}
