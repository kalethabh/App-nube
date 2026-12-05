// EL CONTRATO DEL CEREBRO DE COPY (2026-12-02, encargo E9 de AG-copy).
//
// Un solo módulo escribe los textos que venden para imágenes, landings, embudo y ganchos de video. Cada sección le
// pasa la MISMA entrada y recibe la MISMA salida; la sección decide después dónde pone cada texto.
//
// ENTRADA (normalizarEntrada la limpia y la completa):
//   {
//     destino: 'imagen' (pauta de Meta) | 'imagen_landing' (imágenes de la landing) | 'landing' (títulos de la landing)
//              | 'embudo' (WhatsApp) | 'gancho' (video) | 'resena' (reseñas con frases reales de clientes),
//     angulo_campana: 'resultado' | 'mecanismo' | ... (imagen: el ángulo de la campaña; todos los títulos van a él),
//     promesa_anuncio: 'la promesa del anuncio que trae a la persona' (landing hero: tiene que repetirla),
//     seccion: 'hero' | 'dolor' | 'beneficios' | 'ingredientes' | 'uso' | 'oferta' | ... (solo landing y embudo),
//     cantidad: 1..12 opciones,
//     pais: 'Colombia' (por defecto),
//     producto: { nombre, que_es, zona, resultado, mecanismo, tiempo, dosis },
//     oferta:   { precio: '$189.900', unidades: 3, texto, garantia, sellos: [] },
//     investigacion: { hallazgos: [{ id, tipo: dolor|deseo|objecion|frase, texto, fuente, fecha, estado }] }
//                    o el bloque «para el copy» de AG-investigacion (paraCopyDe(productoId), PR #286) tal cual:
//                    { avatar, deseo_central, dolores[], deseos[], frases[], objeciones[], tiempos[], jerga[], angulos[], evitar[] }
//   }
//   Del bloque «para el copy» también salen entrada.avatar, entrada.deseo_central, entrada.tiempos, entrada.jerga y
//   entrada.evitar (la tarea los usa; el detector usa deseo_central en imagen_landing y las frases en resena).
//   Método completo del usuario: .claude/skills/anuncios-imagen-ads/estructuras/metodo-copy-usuario.md
//   La investigación sigue la forma de AG-investigacion (hallazgos[] en la raíz, ids D1/S1/O1/F1, estado
//   «respaldado» o «hipotesis»). Si llega una investigación vieja (puntos_dolor, deseo_central, lenguaje),
//   hallazgosDeInvestigacion la convierte con los mismos ids y todo queda como «hipotesis».
//
// SALIDA (la escribe la tarea app/server/claude/tarea-copy.md, la revisa detector.js):
//   {
//     destino, mecanismo: 'el único enemigo o mecanismo del lote (método Mayaverra)',
//     bloque_oferta: 'Tratamiento completo x3 $189.900' (imagen y landing hero/oferta; null en el resto),
//     opciones: [{ id: 'C1', titulo, subtitulo, angulo, deseo, tiempo, deseo_basico (opcional, uno de DESEOS_BASICOS),
//                  respaldo: { hallazgos: ['D1','F2'], explicacion },
//                  instruccion_visual: { quien, que_se_ve, donde, emocion, texto } }]
//   }
//   O, si falta algo que no se puede inventar: { bloqueo: { motivo, faltan: [] } }.

export const DESTINOS = Object.freeze(['imagen', 'imagen_landing', 'landing', 'embudo', 'gancho', 'resena']);
/** Los 8 deseos básicos (guía maestra de landing del usuario): de qué deseo profundo tira cada texto. */
export const DESEOS_BASICOS = Object.freeze(['vivir_mas', 'comer_beber', 'sin_miedo_ni_dolor', 'atraer_pareja', 'comodidad', 'ganar_estar_a_la_altura', 'proteger_a_los_suyos', 'aprobacion_social']);
/** De dónde puede salir una frase real de cliente para una reseña (la fuente del hallazgo tiene que nombrar una). */
export const FUENTES_RESENA = /reddit|amazon|tiktok|ebay|mercado ?libre|facebook|instagram|youtube|trustpilot|google|rese[ñn]a|comentario|foro|whatsapp|shopify|temu|aliexpress|walmart/i;
export const ANGULOS = Object.freeze(['resultado', 'mecanismo', 'emocion', 'oferta', 'urgencia', 'segmento']);
export const TIPOS_HALLAZGO = Object.freeze(['dolor', 'deseo', 'objecion', 'frase']);
const PREFIJO = { dolor: 'D', deseo: 'S', objecion: 'O', frase: 'F' };

/** Límites de largo para que se lea en un celular (palabras y caracteres). */
export const LIMITES = Object.freeze({
  imagen: { titulo: { palabras: 7, letras: 45 }, subtitulo: { min: 8, palabras: 16, letras: 110 } },
  imagen_landing: { titulo: { palabras: 9, letras: 60 }, subtitulo: { min: 6, palabras: 18, letras: 130 } },
  resena: { titulo: { palabras: 45, letras: 280 }, subtitulo: { min: 0, palabras: 12, letras: 90 } },
  landing: { titulo: { palabras: 10, letras: 65 }, subtitulo: { min: 5, palabras: 22, letras: 150 } },
  embudo: { titulo: { palabras: 12, letras: 80 }, subtitulo: { min: 4, palabras: 40, letras: 260 } },
  gancho: { titulo: { palabras: 14, letras: 90 }, subtitulo: { min: 0, palabras: 10, letras: 70 } },
});

const txt = (v) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim() : typeof v === 'number' ? String(v) : '');
const fecha = (v) => (/^\d{4}-\d{2}-\d{2}$/.test(txt(v)) ? txt(v) : '');

/**
 * La lista de hallazgos de una investigación. Prefiere `hallazgos[]` (la forma nueva de AG-investigacion); si no está,
 * la arma desde los campos viejos de investigacion.json, con ids estables y estado «hipotesis».
 */
export function hallazgosDeInvestigacion(inv) {
  if (!inv || typeof inv !== 'object') return [];
  if (esParaCopy(inv)) inv = { hallazgos: [...(inv.dolores || []), ...(inv.deseos || []), ...(inv.frases || []), ...(inv.objeciones || [])] };
  if (Array.isArray(inv.hallazgos) && inv.hallazgos.length) {
    const vistos = new Set();
    return inv.hallazgos
      .map((h) => {
        const tipo = TIPOS_HALLAZGO.includes(h?.tipo) ? h.tipo : null;
        const texto = txt(h?.texto);
        const id = txt(h?.id);
        if (!tipo || !texto || !/^[A-Za-z]{1,3}\d{1,3}$/.test(id) || vistos.has(id)) return null;
        vistos.add(id);
        const fuente = txt(h?.fuente), f = fecha(h?.fecha);
        const estado = h?.estado === 'respaldado' && fuente && f ? 'respaldado' : 'hipotesis';
        return { id, tipo, texto, fuente, fecha: f, estado };
      })
      .filter(Boolean);
  }
  // investigación vieja: se arma con lo que trae, todo como hipótesis (no tiene fuente ni fecha por hallazgo)
  const out = [];
  const n = { dolor: 0, deseo: 0, objecion: 0, frase: 0 };
  const poner = (tipo, texto, fuente = '') => {
    const t = txt(texto);
    if (!t || out.some((h) => h.texto === t)) return;
    n[tipo] += 1;
    out.push({ id: `${PREFIJO[tipo]}${n[tipo]}`, tipo, texto: t, fuente: txt(fuente), fecha: '', estado: 'hipotesis' });
  };
  const dc = inv.deseo_central;
  poner('deseo', typeof dc === 'string' ? dc : dc?.frase, 'investigacion.deseo_central');
  poner('deseo', inv.beneficio_principal, 'investigacion.beneficio_principal');
  for (const d of Array.isArray(inv.puntos_dolor) ? inv.puntos_dolor : []) {
    poner('dolor', typeof d === 'string' ? d : d?.dolor, 'investigacion.puntos_dolor');
    if (d?.sentimiento) poner('frase', d.sentimiento, 'investigacion.puntos_dolor.sentimiento');
  }
  for (const o of Array.isArray(inv.objeciones) ? inv.objeciones : []) poner('objecion', typeof o === 'string' ? o : o?.objecion || o?.texto, 'investigacion.objeciones');
  for (const l of Array.isArray(inv.lenguaje) ? inv.lenguaje : []) poner('frase', typeof l === 'string' ? l : l?.patron || l?.frase, 'investigacion.lenguaje');
  return out;
}

/** ¿Es el bloque «para el copy» de AG-investigacion (paraCopyDe)? */
export const esParaCopy = (inv) => !!inv && typeof inv === 'object' && !Array.isArray(inv.hallazgos) && ['dolores', 'deseos', 'frases'].some((k) => Array.isArray(inv[k]));

/** Lo que el bloque «para el copy» trae además de los hallazgos (avatar, deseo central, tiempos, jerga, qué evitar). */
export function extrasParaCopy(inv) {
  if (!esParaCopy(inv)) return {};
  const lista = (xs) => (Array.isArray(xs) ? xs : []).filter((x) => x && typeof x === 'object');
  const a = inv.avatar && typeof inv.avatar === 'object' ? inv.avatar : null;
  return {
    avatar: a ? { nombre: txt(a.nombre), apodo: txt(a.apodo), edad: txt(a.edad), ocupacion: txt(a.ocupacion), momento: txt(a.momento) } : null,
    deseo_central: txt(inv.deseo_central?.texto ?? inv.deseo_central) || null,
    tiempos: lista(inv.tiempos).map((t) => ({ id: /^T\d{1,3}$/.test(txt(t.id)) ? txt(t.id) : undefined, resultado: txt(t.resultado), tiempo: txt(t.tiempo), origen: txt(t.origen), estado: t.estado === 'respaldado' ? 'respaldado' : 'hipotesis' })).filter((t) => t.tiempo),
    jerga: lista(inv.jerga).map((j) => ({ dice: txt(j.dice), significa: txt(j.significa) })).filter((j) => j.dice),
    evitar: lista(inv.evitar).map((x) => ({ no_decir: txt(x.no_decir), decir: txt(x.decir) })).filter((x) => x.no_decir),
  };
}

/** Las frases reales de clientes que sirven para una reseña: tipo frase, respaldadas y de una fuente pública. */
export const frasesParaResena = (hallazgos) => (hallazgos || []).filter((h) => h.tipo === 'frase' && h.estado === 'respaldado' && FUENTES_RESENA.test(h.fuente));

/** Precio en formato colombiano: 189900 → «$189.900». Deja tal cual un texto que ya traiga «$». */
export function formatoPrecio(p) {
  const s = txt(p);
  if (!s) return '';
  if (/\$/.test(s)) return s.replace(/\s+/g, '');
  const n = Number(s.replace(/[^\d]/g, ''));
  return n ? `$${n.toLocaleString('es-CO').replace(/,/g, '.')}` : '';
}

/** El bloque de oferta fijo del usuario: «Tratamiento completo x3 $[precio]». '' si no hay precio real. */
export function bloqueOferta(oferta, { conFaltaDato = false } = {}) {
  const precio = formatoPrecio(oferta?.precio);
  const unidades = Number(oferta?.unidades) || 3;
  if (!precio) return conFaltaDato ? `Tratamiento completo x${unidades} ${faltaDato('precio')}` : '';
  return `Tratamiento completo x${unidades} ${precio}`;
}

/**
 * «Falta dato» (regla 1 del agente, 2026-12-02): en landing, imágenes de landing, reseñas y WhatsApp, lo que la
 * investigación no trae (el tiempo, el precio) no se inventa ni bloquea: se escribe la marca «[falta dato: …]».
 * La pauta de Meta (imagen) sigue bloqueándose sin precio, porque esa imagen sale publicada tal cual.
 */
export const faltaDato = (que) => `[falta dato: ${que}]`;
export const FALTA_DATO = /\[falta dato: [^\]]+\]/i;
export const conFaltaDato = (e) => ['landing', 'imagen_landing', 'embudo', 'resena'].includes(e?.destino);

/** Qué destinos y secciones llevan el bloque de oferta. */
export const llevaOferta = (e) => e.destino === 'imagen' || (e.destino === 'landing' && ['hero', 'oferta'].includes(e.seccion));

/** La entrada limpia. Devuelve { entrada, faltan }: si faltan cosas que no se pueden inventar, la tarea se bloquea. */
export function normalizarEntrada(crudo = {}) {
  const destino = DESTINOS.includes(crudo.destino) ? crudo.destino : null;
  const p = crudo.producto || {};
  const o = crudo.oferta || {};
  const entrada = {
    destino,
    seccion: txt(crudo.seccion) || null,
    cantidad: Math.min(12, Math.max(1, Number(crudo.cantidad) || 5)),
    pais: txt(crudo.pais) || 'Colombia',
    producto: {
      nombre: txt(p.nombre), que_es: txt(p.que_es || p.queEs), zona: txt(p.zona), resultado: txt(p.resultado),
      mecanismo: txt(p.mecanismo), tiempo: txt(p.tiempo), dosis: txt(p.dosis),
    },
    oferta: {
      precio: formatoPrecio(o.precio), unidades: Number(o.unidades) || 3, texto: txt(o.texto), garantia: txt(o.garantia),
      sellos: (Array.isArray(o.sellos) ? o.sellos : []).map(txt).filter(Boolean),
    },
    investigacion: { hallazgos: hallazgosDeInvestigacion(crudo.investigacion) },
    angulo_campana: ANGULOS.includes(crudo.angulo_campana) ? crudo.angulo_campana : null,
    promesa_anuncio: txt(crudo.promesa_anuncio) || null,
    avatar: null, deseo_central: null, tiempos: [], jerga: [], evitar: [],
  };
  Object.assign(entrada, Object.fromEntries(Object.entries(extrasParaCopy(crudo.investigacion)).filter(([, v]) => v != null)));
  if (!entrada.deseo_central && txt(crudo.deseo_central)) entrada.deseo_central = txt(crudo.deseo_central);
  const faltan = [];
  if (!destino) faltan.push(`destino (uno de: ${DESTINOS.join(', ')})`);
  if (!entrada.producto.nombre) faltan.push('el nombre del producto');
  if (!entrada.investigacion.hallazgos.length) faltan.push('la investigación del producto (dolores, deseos y frases del cliente)');
  // lo que falta y se marca «[falta dato: …]» en vez de bloquear
  entrada.faltan_datos = [];
  if (!entrada.oferta.precio) entrada.faltan_datos.push('precio');
  if (!entrada.producto.tiempo && !entrada.tiempos.length) entrada.faltan_datos.push('tiempo');
  if (destino && llevaOferta(entrada) && !entrada.oferta.precio && !conFaltaDato(entrada)) faltan.push('el precio real del tratamiento x3');
  if (['landing', 'embudo'].includes(destino) && !entrada.seccion) faltan.push('la sección de la landing o el paso del embudo');
  if (destino === 'imagen' && !entrada.investigacion.hallazgos.some((h) => h.tipo === 'dolor')) faltan.push('los puntos de dolor de la investigación (cada título de pauta nace de uno)');
  if (destino === 'imagen_landing' && !entrada.deseo_central && !entrada.investigacion.hallazgos.some((h) => h.tipo === 'deseo')) faltan.push('el deseo central del avatar');
  if (destino === 'resena') entrada.cantidad = Math.min(entrada.cantidad, Math.max(1, frasesParaResena(entrada.investigacion.hallazgos).length));
  if (destino === 'resena' && !frasesParaResena(entrada.investigacion.hallazgos).length) faltan.push('frases reales de clientes con su fuente (Reddit, Amazon, TikTok, eBay…) en el bloque «para el copy» de la investigación');
  return { entrada, faltan };
}
