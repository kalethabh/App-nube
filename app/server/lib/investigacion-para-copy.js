// EL BLOQUE «PARA EL COPY» DE LA INVESTIGACIÓN (AG-investigacion, 2026-12-02, rama ag/investigacion/metodo-usuario).
//
// La investigación de mercado sigue el método del usuario (.claude/skills/investigacion-mercado/SKILL.md): avatar con
// nombre, dolores priorizados, deseos, tiempos de transformación, frases textuales del cliente, jerga del país y
// ángulos. Todo eso va, además de en el PDF, en un bloque `para_el_copy` en la raíz de investigacion.json, para que
// AG-copy (lib/copy) lo lea directo sin buscar en tablas. Forma que escribe la IA (tarea-investigacion-mercado.md):
//
//   para_el_copy: {
//     avatar:   { nombre, apodo, edad, ciudades, ocupacion, quien_compra, momento, fuente, fecha, estado },
//     deseo_central: { texto, hallazgos: ['S1','F2'] },
//     dolores:  [{ id: 'D1', prioridad: 1, menciones: 'muchas|varias|pocas', intensidad: 1..10, por_que }],
//     deseos:   ['S1', 'S2', ...]            (los ids de hallazgos, del más al menos importante)
//     frases:   ['F1', 'F3', ...]            (las mejores frases textuales para el copy, en orden)
//     tiempos:  [{ id: 'T1', resultado, tiempo, origen: cliente|competencia|estudio|etiqueta, fuente, fecha, estado }],
//     jerga:    [{ dice, significa, usar_en, fuente, fecha, estado }],
//     angulos:  [{ id: 'A1', nombre, tipo: resultado|mecanismo|emocion|oferta|urgencia|segmento, dolor: 'D1',
//                  deseo: 'S1', frase: 'F2', tiempo: 'T1', faceta, idea, por_que }],
//     evitar:   [{ no_decir, decir }]
//   }
//
// paraCopyDe(inv) lo devuelve limpio y RESUELTO: cada id trae su texto, fuente, fecha y estado, así copy no tiene que
// cruzar nada. Lo que no tiene fuente, fecha o tiene fuente de más de 2 años queda «hipotesis». Las investigaciones
// viejas (sin el bloque) devuelven uno armado desde lo que hay, con `origen: 'respaldo'` y todo como hipótesis.
// erroresParaCopy(inv) es lo que la revisión le exige a una investigación NUEVA. Todo es puro: no llama a nada.
import { evidenciaDe, respaldoDe } from './investigacion-politica.js';

/** Los tipos de ángulo son los mismos del cerebro de copy (lib/copy/contrato.js ANGULOS). */
export const TIPOS_ANGULO = Object.freeze(['resultado', 'mecanismo', 'emocion', 'oferta', 'urgencia', 'segmento']);
export const ORIGENES_TIEMPO = Object.freeze(['cliente', 'competencia', 'estudio', 'etiqueta']);
export const MENCIONES = Object.freeze(['muchas', 'varias', 'pocas']);
/** Lo mínimo de una investigación nueva. Los ángulos son 5 por defecto (pregunta 4 del hilo). */
export const MIN_PARA_COPY = Object.freeze({ dolores: 4, deseos: 3, frases: 3, tiempos: 1, jerga: 5, angulos: 5 });

const txt = (v, n = 300) => (typeof v === 'string' || typeof v === 'number' ? String(v).replace(/\s+/g, ' ').trim().slice(0, n) : '');
const lista = (v) => (Array.isArray(v) ? v : []);
const ref = (v) => txt(v, 12);

/** El bloque para el copy, limpio y resuelto. `null` si no hay investigación. */
export function paraCopyDe(inv, { ahora = Date.now() } = {}) {
  if (!inv || typeof inv !== 'object') return null;
  const ev = evidenciaDe(inv);
  const porId = new Map(ev.hallazgos.map((h) => [h.id, h]));
  const pc = inv.para_el_copy && typeof inv.para_el_copy === 'object' ? inv.para_el_copy : null;
  if (!pc) return respaldoViejo(inv, ev);

  const hallazgo = (id, tipo) => {
    const h = porId.get(ref(id));
    return h && (!tipo || h.tipo === tipo) ? h : null;
  };

  const a = pc.avatar || {};
  const avatar = {
    nombre: txt(a.nombre, 80),
    apodo: txt(a.apodo, 160),
    edad: txt(a.edad, 40),
    ciudades: txt(a.ciudades, 160),
    ocupacion: txt(a.ocupacion, 120),
    quien_compra: txt(a.quien_compra, 160),
    momento: txt(a.momento, 240),
    ...respaldoDe(a, ahora),
  };

  const deseoCentral = {
    texto: txt(pc.deseo_central?.texto ?? inv.claves?.deseo_central, 400),
    hallazgos: lista(pc.deseo_central?.hallazgos).map(ref).filter((id) => porId.has(id)),
  };

  // dolores: los de hallazgos, en el orden de prioridad que dio la investigación (1 = el más fuerte)
  const vistos = new Set();
  const dolores = lista(pc.dolores)
    .map((d, i) => {
      const h = hallazgo(d?.id, 'dolor');
      if (!h || vistos.has(h.id)) return null;
      vistos.add(h.id);
      const intensidad = Math.round(Number(d?.intensidad));
      const prioridad = Math.round(Number(d?.prioridad));
      return {
        ...h,
        prioridad: Number.isFinite(prioridad) && prioridad >= 1 ? prioridad : i + 1,
        menciones: MENCIONES.includes(d?.menciones) ? d.menciones : '',
        intensidad: Number.isFinite(intensidad) && intensidad >= 1 && intensidad <= 10 ? intensidad : null,
        por_que: txt(d?.por_que, 300),
      };
    })
    .filter(Boolean)
    .sort((x, y) => x.prioridad - y.prioridad);

  const porIds = (ids, tipo) => [...new Set(lista(ids).map(ref))].map((id) => hallazgo(id, tipo)).filter(Boolean);
  const deseos = porIds(pc.deseos, 'deseo');
  const frases = porIds(pc.frases, 'frase');

  const tiempos = lista(pc.tiempos)
    .map((t, i) => {
      const resultado = txt(t?.resultado, 160);
      const tiempo = txt(t?.tiempo, 60);
      if (!resultado || !tiempo) return null;
      const origen = ORIGENES_TIEMPO.includes(t?.origen) ? t.origen : 'cliente';
      return { id: ref(t?.id) || `T${i + 1}`, resultado, tiempo, origen, ...respaldoDe(t, ahora) };
    })
    .filter(Boolean);
  const tiempoPorId = new Map(tiempos.map((t) => [t.id, t]));

  const jerga = lista(pc.jerga)
    .map((j) => {
      const dice = txt(j?.dice, 80);
      if (!dice) return null;
      return { dice, significa: txt(j?.significa, 160), usar_en: txt(j?.usar_en, 160), ...respaldoDe(j, ahora) };
    })
    .filter(Boolean);

  const angulos = lista(pc.angulos)
    .map((g, i) => {
      const nombre = txt(g?.nombre, 80);
      if (!nombre) return null;
      const dolor = hallazgo(g?.dolor, 'dolor');
      const deseo = hallazgo(g?.deseo, 'deseo');
      const frase = hallazgo(g?.frase, 'frase');
      const tiempo = tiempoPorId.get(ref(g?.tiempo)) || null;
      const apoyos = [dolor, deseo, frase].filter(Boolean);
      return {
        id: ref(g?.id) || `A${i + 1}`,
        nombre,
        tipo: TIPOS_ANGULO.includes(g?.tipo) ? g.tipo : 'resultado',
        dolor,
        deseo,
        frase,
        tiempo,
        faceta: txt(g?.faceta, 120),
        idea: txt(g?.idea, 300),
        por_que: txt(g?.por_que, 300),
        // un ángulo es «respaldado» si al menos uno de sus hallazgos lo está
        estado: apoyos.some((h) => h.estado === 'respaldado') ? 'respaldado' : 'hipotesis',
      };
    })
    .filter(Boolean);

  const evitar = lista(pc.evitar)
    .map((e) => ({ no_decir: txt(e?.no_decir, 160), decir: txt(e?.decir, 160) }))
    .filter((e) => e.no_decir);

  return { origen: 'investigacion', pais: txt(inv.pais, 60), avatar, deseo_central: deseoCentral, dolores, deseos, frases, objeciones: ev.objeciones, tiempos, jerga, angulos, evitar };
}

/** Una investigación sin el bloque: lo que se pueda armar desde la portada y los hallazgos, todo como hipótesis. */
function respaldoViejo(inv, ev) {
  const hip = (h) => ({ ...h, estado: 'hipotesis' });
  const [nombre, ...resto] = txt(inv.portada?.avatar, 200).split(',');
  return {
    origen: 'respaldo',
    pais: txt(inv.pais, 60),
    avatar: { nombre: txt(nombre, 80), apodo: txt(resto.join(','), 160), edad: '', ciudades: '', ocupacion: '', quien_compra: txt(inv.portada?.quien_compra, 160), momento: '', fuente: '', fecha: '', estado: 'hipotesis' },
    deseo_central: { texto: txt(inv.claves?.deseo_central, 400), hallazgos: [] },
    dolores: ev.dolores.map((h, i) => ({ ...hip(h), prioridad: h.prioridad || i + 1, menciones: '', intensidad: null, por_que: '' })),
    deseos: ev.deseos.map(hip),
    frases: ev.frases.map(hip),
    objeciones: ev.objeciones.map(hip),
    tiempos: [],
    jerga: [],
    angulos: [],
    evitar: [],
  };
}

/** Lo que le falta al bloque «para el copy» de una investigación NUEVA (las viejas se siguen viendo sin él). */
export function erroresParaCopy(inv) {
  if (!inv?.para_el_copy || typeof inv.para_el_copy !== 'object') return ['Falta "para_el_copy" en la raíz del JSON: avatar, dolores priorizados, deseos, frases, tiempos, jerga, ángulos y lo que se evita (parte «Para el copy» de la tarea).'];
  const pc = paraCopyDe(inv);
  const crudo = inv.para_el_copy;
  const e = [];
  if (!pc.avatar.nombre || !pc.avatar.apodo) e.push('"para_el_copy.avatar": lleva "nombre" (típico del país) y "apodo" (ej. «la que se siente inflada todo el día»).');
  if (!pc.deseo_central.texto) e.push('"para_el_copy.deseo_central.texto": la frase del deseo central.');
  const m = MIN_PARA_COPY;
  const falta = (campo, hay, min, que) => hay < min && e.push(`"para_el_copy.${campo}": van al menos ${min} ${que} (hay ${hay}).`);
  falta('dolores', pc.dolores.length, m.dolores, 'dolores con el "id" de un dolor de "hallazgos" y su "prioridad" (1 = el más fuerte)');
  falta('deseos', pc.deseos.length, m.deseos, 'ids de deseos de "hallazgos"');
  falta('frases', pc.frases.length, m.frases, 'ids de frases textuales de "hallazgos"');
  falta('tiempos', pc.tiempos.length, m.tiempos, 'tiempos de transformación con "resultado" y "tiempo"');
  falta('jerga', pc.jerga.length, m.jerga, 'palabras o expresiones del país ("dice" y "significa")');
  falta('angulos', pc.angulos.length, m.angulos, 'ángulos con "nombre" y al menos un "dolor" o "deseo" que exista en "hallazgos"');
  const prios = pc.dolores.map((d) => d.prioridad);
  if (new Set(prios).size !== prios.length) e.push('"para_el_copy.dolores": cada dolor tiene una "prioridad" distinta (1, 2, 3…).');
  const idsDolor = lista(crudo.dolores).map((d) => ref(d?.id));
  const repetidos = idsDolor.filter((id, i) => id && idsDolor.indexOf(id) !== i);
  if (repetidos.length) e.push(`"para_el_copy.dolores": ${[...new Set(repetidos)].join(', ')} está repetido (cada dolor va una sola vez).`);
  const malos = idsDolor.filter((id) => !pc.dolores.some((d) => d.id === id)).length;
  if (malos > 0) e.push(`"para_el_copy.dolores": ${malos} no apuntan a un dolor que exista en "hallazgos" (usa sus ids: D1, D2…).`);
  const sinApoyo = pc.angulos.filter((g) => !g.dolor && !g.deseo).map((g) => g.id);
  if (sinApoyo.length) e.push(`"para_el_copy.angulos": ${sinApoyo.join(', ')} no se apoyan en ningún dolor o deseo de "hallazgos".`);
  const tiposAng = new Set(pc.angulos.map((g) => g.tipo));
  if (pc.angulos.length >= m.angulos && tiposAng.size < 3) e.push('"para_el_copy.angulos": usa al menos 3 tipos distintos (resultado, mecanismo, emocion, oferta, urgencia, segmento).');
  if (pc.tiempos.length && !pc.tiempos.some((t) => t.estado === 'respaldado')) e.push('"para_el_copy.tiempos": al menos uno con "fuente" y "fecha" reales de los últimos 2 años (si solo hay de la competencia, márcalo "origen": "competencia").');
  return e.slice(0, 10);
}

/** El bloque como texto corto, para el markdown que leen los lotes y el chat de la investigación. */
export function paraCopyATexto(pc) {
  if (!pc) return '';
  const marca = (x) => (x?.estado === 'respaldado' ? '' : ' (hipótesis)');
  const L = [];
  L.push(`Avatar: ${[pc.avatar.nombre, pc.avatar.apodo].filter(Boolean).join(', ')}${pc.avatar.quien_compra ? ` · compra: ${pc.avatar.quien_compra}` : ''}`);
  if (pc.deseo_central.texto) L.push(`Deseo central: ${pc.deseo_central.texto}`);
  if (pc.dolores.length) L.push('Dolores (del más fuerte al menos):', ...pc.dolores.map((d) => `  ${d.prioridad}. [${d.id}] ${d.texto}${marca(d)}`));
  if (pc.deseos.length) L.push('Deseos:', ...pc.deseos.map((d) => `  - [${d.id}] ${d.texto}${marca(d)}`));
  if (pc.frases.length) L.push('Frases textuales del cliente:', ...pc.frases.map((f) => `  - [${f.id}] ${f.texto}${marca(f)}`));
  if (pc.tiempos.length) L.push('Tiempos de transformación:', ...pc.tiempos.map((t) => `  - [${t.id}] ${t.resultado}: ${t.tiempo} (${t.origen})${marca(t)}`));
  if (pc.jerga.length) L.push(`Jerga del país: ${pc.jerga.map((j) => `«${j.dice}»${j.significa ? ` = ${j.significa}` : ''}`).join(' · ')}`);
  if (pc.angulos.length) L.push('Ángulos:', ...pc.angulos.map((g) => `  - [${g.id}] ${g.nombre} (${g.tipo})${[g.dolor?.id, g.deseo?.id, g.frase?.id, g.tiempo?.id].filter(Boolean).length ? ` ← ${[g.dolor?.id, g.deseo?.id, g.frase?.id, g.tiempo?.id].filter(Boolean).join(', ')}` : ''}${g.idea ? `: ${g.idea}` : ''}`));
  if (pc.evitar.length) L.push(`Evita → usa: ${pc.evitar.map((x) => `«${x.no_decir}» → «${x.decir}»`).join(' · ')}`);
  return L.join('\n');
}
