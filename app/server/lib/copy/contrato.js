// EL CONTRATO DEL CEREBRO DE COPY (2026-12-02, encargo E9 de AG-copy).
//
// Un solo módulo escribe los textos que venden para imágenes, landings, embudo y ganchos de video. Cada sección le
// pasa la MISMA entrada y recibe la MISMA salida; la sección decide después dónde pone cada texto.
//
// ENTRADA (normalizarEntrada la limpia y la completa):
//   {
//     destino: 'imagen' | 'landing' | 'embudo' | 'gancho',
//     seccion: 'hero' | 'dolor' | 'beneficios' | 'ingredientes' | 'uso' | 'oferta' | ... (solo landing y embudo),
//     cantidad: 1..12 opciones,
//     pais: 'Colombia' (por defecto),
//     producto: { nombre, que_es, zona, resultado, mecanismo, tiempo, dosis },
//     oferta:   { precio: '$189.900', unidades: 3, texto, garantia, sellos: [] },
//     investigacion: { hallazgos: [{ id, tipo: dolor|deseo|objecion|frase, texto, fuente, fecha, estado }] }
//   }
//   La investigación sigue la forma de AG-investigacion (hallazgos[] en la raíz, ids D1/S1/O1/F1, estado
//   «respaldado» o «hipotesis»). Si llega una investigación vieja (puntos_dolor, deseo_central, lenguaje),
//   hallazgosDeInvestigacion la convierte con los mismos ids y todo queda como «hipotesis».
//
// SALIDA (la escribe la tarea app/server/claude/tarea-copy.md, la revisa detector.js):
//   {
//     destino, mecanismo: 'el único enemigo o mecanismo del lote (método Mayaverra)',
//     bloque_oferta: 'Tratamiento completo x3 $189.900' (imagen y landing hero/oferta; null en el resto),
//     opciones: [{ id: 'C1', titulo, subtitulo, angulo, deseo, tiempo,
//                  respaldo: { hallazgos: ['D1','F2'], explicacion },
//                  instruccion_visual: { quien, que_se_ve, donde, emocion, texto } }]
//   }
//   O, si falta algo que no se puede inventar: { bloqueo: { motivo, faltan: [] } }.

export const DESTINOS = Object.freeze(['imagen', 'landing', 'embudo', 'gancho']);
export const ANGULOS = Object.freeze(['resultado', 'mecanismo', 'emocion', 'oferta', 'urgencia', 'segmento']);
export const TIPOS_HALLAZGO = Object.freeze(['dolor', 'deseo', 'objecion', 'frase']);
const PREFIJO = { dolor: 'D', deseo: 'S', objecion: 'O', frase: 'F' };

/** Límites de largo para que se lea en un celular (palabras y caracteres). */
export const LIMITES = Object.freeze({
  imagen: { titulo: { palabras: 7, letras: 45 }, subtitulo: { min: 8, palabras: 16, letras: 110 } },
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

/** Precio en formato colombiano: 189900 → «$189.900». Deja tal cual un texto que ya traiga «$». */
export function formatoPrecio(p) {
  const s = txt(p);
  if (!s) return '';
  if (/\$/.test(s)) return s.replace(/\s+/g, '');
  const n = Number(s.replace(/[^\d]/g, ''));
  return n ? `$${n.toLocaleString('es-CO').replace(/,/g, '.')}` : '';
}

/** El bloque de oferta fijo del usuario: «Tratamiento completo x3 $[precio]». '' si no hay precio real. */
export function bloqueOferta(oferta) {
  const precio = formatoPrecio(oferta?.precio);
  const unidades = Number(oferta?.unidades) || 3;
  return precio ? `Tratamiento completo x${unidades} ${precio}` : '';
}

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
  };
  const faltan = [];
  if (!destino) faltan.push(`destino (uno de: ${DESTINOS.join(', ')})`);
  if (!entrada.producto.nombre) faltan.push('el nombre del producto');
  if (!entrada.investigacion.hallazgos.length) faltan.push('la investigación del producto (dolores, deseos y frases del cliente)');
  if (destino && llevaOferta(entrada) && !entrada.oferta.precio) faltan.push('el precio real del tratamiento x3');
  if (['landing', 'embudo'].includes(destino) && !entrada.seccion) faltan.push('la sección de la landing o el paso del embudo');
  return { entrada, faltan };
}
