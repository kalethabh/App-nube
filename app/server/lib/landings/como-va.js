// (2026-12-05e) «Cómo va tu landing»: lo que está haciendo cada parte de una landing de las dos pestañas, en palabras
// simples y una línea por paso, el tiempo que lleva, lo que falta (por lo que tardaron las anteriores) y, al terminar,
// un resumen de 3 líneas. Lo leen el panel de Landings y la coordinadora de la Oficina («¿cómo va la landing?").
// Cada parte (landing.json › partes) guarda solo datos: estado, desde, segundos, y lo que decidió su agente.

const META_SEGUNDOS = 600; // la meta de Kaleth: 10 minutos (el estimado mientras no hay landings anteriores)

const duracion = (s) => {
  const n = Math.max(0, Math.round(Number(s) || 0));
  return n < 60 ? `${n} s` : `${Math.floor(n / 60)} min${n % 60 ? ` ${n % 60} s` : ''}`;
};
const corto = (t, n = 150) => {
  // comillas tipográficas: "frase" → “frase”
  const x = String(t || '').replace(/\s+/g, ' ').trim().replace(/"([^"]+)"/g, '“$1”');
  return x.length > n ? `${x.slice(0, n - 1).trimEnd()}…` : x;
};
const NUMERO_AGENTE = { g1: 1, g2: 2, g3: 3, g4: 4, 'reto-g1': 1, 'reto-g2': 2, 'reto-g3': 3, 'reto-g4': 4 };

function imagenes(l) {
  const e = Array.isArray(l.imagenesEstado) ? l.imagenesEstado : [];
  return { total: e.length, listas: e.filter((x) => x.estado === 'lista').length, fallas: e.filter((x) => x.estado === 'error').length };
}

/** La línea de una parte, en palabras simples. */
export function lineaDeParte(p, l) {
  const n = NUMERO_AGENTE[p.id];
  const que = String(p.nombre || '').replace(/^Textos · /, '');
  const est = p.estado;
  if (p.id === 'lectura') {
    const frases = p.frases ? ` y ${p.frases} ${p.frases === 1 ? 'frase' : 'frases'} ${p.reddit ? 'de Reddit' : 'de tus clientes'}` : '';
    return p.investigacion ? `Leí la investigación de ${p.producto}${frases}` : `${p.producto} no tiene investigación: no invento textos`;
  }
  if (p.id === 'copia') {
    if (est === 'lista') return `Copié la estructura de la landing${p.secciones ? ` (${p.secciones} secciones)` : ''}`;
    if (est === 'trabajando') return 'Copiando la landing tal cual…';
    if (est === 'error') return 'No pude copiar la landing';
    return 'Copiar la landing tal cual';
  }
  if (n) {
    if (est === 'lista') return `Agente ${n}: ${p.decision ? corto(p.decision) : `terminó ${que}`}`;
    if (est === 'trabajando') return `Agente ${n} escribiendo ${que}…`;
    if (est === 'error') return `Agente ${n} no pudo con ${que}`;
    return `Agente ${n}: ${que}`;
  }
  if (p.id === 'ideas' || p.id === 'reto-fotos') {
    if (est === 'lista') return `Pensé ${p.fotos ? `${p.fotos} ${p.fotos === 1 ? 'foto' : 'fotos'}` : 'las fotos'} con tu producto, gente de Colombia y estilo celular`;
    if (est === 'trabajando') return 'Pensando qué fotos necesita la página…';
    if (est === 'error') return 'No salieron las ideas de las fotos';
    return 'Pensar las fotos de la página';
  }
  if (p.id === 'imagenes') {
    const i = imagenes(l);
    if (est === 'lista') return i.fallas ? `${i.listas} de ${i.total} imágenes listas con GPT (${i.fallas} no salieron)` : `${i.listas || i.total} imágenes listas con GPT`;
    if (est === 'trabajando') return i.total ? `Generando ${i.total} imágenes con GPT (${i.listas} de ${i.total})` : 'Generando las imágenes con GPT…';
    if (est === 'error') return 'Las imágenes con GPT no salieron';
    return 'Imágenes con GPT: esperan las ideas';
  }
  if (p.id === 'revisor' || p.id === 'reto-revisor') {
    if (est === 'lista') return `Revisor: ${p.decision ? corto(p.decision) : 'unificó el tono y revisó las reglas de Meta'}`;
    if (est === 'trabajando') return 'Revisor unificando el tono y revisando las reglas de Meta…';
    if (est === 'error') return 'El revisor no pudo terminar';
    return 'Revisor: unificar tono y revisar reglas de Meta';
  }
  if (p.id === 'armado') {
    if (est === 'lista') return 'Armé la página y el carrusel de 7 piezas';
    if (est === 'trabajando') return 'Armando la página y el carrusel de 7 piezas…';
    if (est === 'error') return 'No pude armar la página';
    return 'Armar la página y el carrusel';
  }
  return que || p.id;
}

/** Cuánto tarda una landing de este tipo: el promedio de las últimas 5 terminadas (sin ninguna, la meta). */
export function estimado(l, historial = []) {
  const tipo = l.modo === 'reto' ? 'reto' : 'clon';
  const t = historial
    .filter((x) => x && x.id !== l.id && x.rapida && x.estado === 'lista' && Number(x.tiempo?.segundos) > 0 && (x.modo === 'reto' ? 'reto' : 'clon') === tipo)
    .sort((a, b) => String(b.tiempo.inicio || '').localeCompare(String(a.tiempo.inicio || '')))
    .slice(0, 5)
    .map((x) => Number(x.tiempo.segundos));
  return t.length ? Math.round(t.reduce((a, b) => a + b, 0) / t.length) : META_SEGUNDOS;
}

function resumen(l, lineas, segundos) {
  const lectura = (l.partes || []).find((p) => p.id === 'lectura');
  const prod = lectura?.producto || l.titulo || 'tu producto';
  const copia = (l.partes || []).find((p) => p.id === 'copia');
  const i = imagenes(l);
  let host = '';
  try {
    host = l.url ? new URL(l.url).hostname.replace(/^www\./, '') : '';
  } catch {
    /* sin dirección */
  }
  const hizo = l.modo === 'reto'
    ? `Hice la landing de ${prod} con la plantilla ganadora: 29 bloques con textos de 4 agentes y su revisor, ${i.listas} fotos con tu producto y el carrusel de 7.`
    : `Cloné ${host || 'la landing'} para ${prod}: ${copia?.secciones ? `${copia.secciones} secciones` : 'la misma estructura'} con tus textos, precios${l.rapida?.whatsapp ? ', WhatsApp' : ''} y fecha, y ${i.listas} ${i.listas === 1 ? 'imagen nueva' : 'imágenes nuevas'}.`;
  const faltas = [];
  // (2026-12-06) sin WhatsApp en Ajustes › Ventas la landing sale sin botón: se dice en «qué faltó»
  if (l.whatsappInfo && !l.whatsappInfo.numero) faltas.push(`el WhatsApp de ${l.whatsappInfo.pais} (la landing salió sin botón de WhatsApp)`);
  if (i.fallas) faltas.push(`${i.fallas} ${i.fallas === 1 ? 'imagen no salió' : 'imágenes no salieron'}`);
  const conError = lineas.filter((x) => x.estado === 'error' && x.id !== 'imagenes').map((x) => x.texto.replace(/^No pude /, '').replace(/^No /, ''));
  if (conError.length) faltas.push(...conError.slice(0, 2));
  if (lectura && !lectura.frases) faltas.push('frases de Reddit en la investigación (las palabras salen de la investigación)');
  if (l.modo === 'reto' && l.reto?.muestras !== false) faltas.push('reseñas y videos de clientes reales (van de muestra, marcados)');
  const falto = faltas.length ? `Faltó: ${faltas.join('; ')}.` : 'No faltó ningún dato.';
  const tardo = l.estado === 'error' ? `Se detuvo a los ${duracion(segundos)}: ${corto(l.error, 160)}` : `Tardó ${duracion(segundos)}.`;
  return [hizo, falto, tardo];
}

/** El panel entero: líneas, tiempo y, al terminar, el resumen. null si la landing no es de las dos pestañas. */
export function comoVa(l, historial = [], ahora = Date.now()) {
  if (!l?.rapida || !Array.isArray(l.partes) || !l.partes.length) return null;
  const lineas = l.partes.map((p) => ({ id: p.id, estado: p.estado === 'trabajando' || p.estado === 'lista' || p.estado === 'error' ? p.estado : 'espera', texto: lineaDeParte(p, l) }));
  const inicio = Date.parse(l.tiempo?.inicio || l.creado || '') || ahora;
  const terminada = l.estado === 'lista' || l.estado === 'error';
  const segundos = l.estado === 'lista' && Number.isFinite(l.tiempo?.segundos) ? l.tiempo.segundos : Math.max(0, Math.round((ahora - inicio) / 1000));
  const total = estimado(l, historial);
  return {
    inicio: new Date(inicio).toISOString(),
    terminada,
    segundos,
    estimado: total,
    falta: terminada ? 0 : Math.max(0, total - segundos),
    lineas,
    resumen: terminada ? resumen(l, lineas, segundos) : null,
  };
}

/** Lo mismo en texto, para la coordinadora de la Oficina. */
export function comoVaTexto(l, historial = [], ahora = Date.now()) {
  const c = comoVa(l, historial, ahora);
  if (!c) return '';
  const signo = { lista: '✓', trabajando: '⟳', error: '✗', espera: '·' };
  const cabeza = c.terminada ? (c.resumen || []).join(' ') : `Lleva ${duracion(c.segundos)}; ${c.falta ? faltaTexto(c.falta) : 'ya casi'}.`;
  return [cabeza, ...(c.terminada ? [] : c.lineas.map((x) => `${signo[x.estado]} ${x.texto}`))].join('\n');
}

/** «faltan unos 5 min» / «falta menos de 1 min» */
export function faltaTexto(s) {
  return s < 60 ? 'falta menos de 1 min' : `faltan unos ${Math.round(s / 60)} min`;
}

export { duracion as duracionTexto };
