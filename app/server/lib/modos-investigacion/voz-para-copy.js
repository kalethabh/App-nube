// «MANDAR A PARA EL COPY» (2026-12-04, AG-investigacion): la voz del cliente de una corrida queda como hallazgos del
// producto, para que la usen los anuncios de imagen, las landings, el embudo, los ganchos de video y la oficina. Vive en
// temp/_productos/<id>/investigacion/voz-cliente.json y la investigación del producto la suma al leerse
// (lib/investigacion.js: evidenciaDe, paraCopyDe y aMarkdown), sin tocar su investigacion.json.
//
//   hallazgosDeVoz(r)              los hallazgos (VD1 dolores, VS1 deseos, VO1 objeciones, VF1 frases) con fuente y fecha
//   guardarParaCopy(cid, r, { producto, tema })   escribe voz-cliente.json del producto -> { guardado }
//   vozDelProducto(id)             lo guardado, o null
//   sumarVozAEvidencia(ev, vz)     la evidencia de la investigación con la voz sumada (o solo la voz)
//   sumarVozAParaCopy(pc, vz)      el bloque «para el copy» con la voz sumada (o solo la voz)
//   vozATexto(vz)                  la voz como texto corto para las tareas de la IA
import fs from 'node:fs';
import path from 'node:path';
import { leerJSON } from '../archivos.js';
import { PRODUCTOS, escribirJSON, idValido, leerProducto, ErrorApp } from '../productos.js';
import { limpiarHallazgo } from '../investigacion-politica.js';
import { frasesDe, intensidadDe, puntaje } from './voz-cliente.js';

const MAX = { dolores: 8, deseos: 6, objeciones: 6, frases: 12, jerga: 16, evitar: 10 };
const txt = (v, n = 400) => (typeof v === 'string' || typeof v === 'number' ? String(v).replace(/\s+/g, ' ').trim().slice(0, n) : '');
const arr = (x) => (Array.isArray(x) ? x : []);
const ruta = (id) => path.join(PRODUCTOS, id, 'investigacion', 'voz-cliente.json');
const mencionesTexto = (n) => (n >= 20 ? 'muchas' : n >= 6 ? 'varias' : 'pocas');

/** La cita que respalda un hallazgo: la primera con link y fecha que no sea hipótesis (o la primera que haya). */
const respaldo = (x) => {
  const c = arr(x?.citas).find((c) => c?.fuente && c?.fecha && !c.hipotesis) || arr(x?.citas)[0] || null;
  return c ? { fuente: txt(c.fuente, 300), fecha: txt(c.fecha, 10), ...(c.hipotesis ? { estado: 'hipotesis' } : {}) } : { estado: 'hipotesis' };
};

/** Los hallazgos de la voz, con ids propios (VD, VS, VO, VF) para no chocar con los de la investigación (D, S, O, F). */
export function hallazgosDeVoz(r) {
  const v = r?.voz || {};
  const out = [];
  const meter = (tipo, prefijo, lista, max, extra = () => ({})) => {
    let n = 0;
    const vistos = new Set();
    for (const x of lista) {
      const texto = txt(x?.texto);
      if (!texto || vistos.has(texto.toLowerCase()) || n >= max) continue;
      vistos.add(texto.toLowerCase());
      n++;
      out.push({ id: `${prefijo}${n}`, tipo, texto, ...respaldo(x), ...extra(x, n) });
    }
  };
  const orden = (l) => [...arr(l)].sort((a, b) => puntaje(b) - puntaje(a));
  meter('dolor', 'VD', [v.dolor_masivo, ...orden(v.dolores)].filter(Boolean), MAX.dolores, (x, n) => ({ prioridad: n, intensidad: intensidadDe(x), menciones: Number(x?.menciones) || 0, tema: txt(x?.tema, 60) }));
  meter('deseo', 'VS', [v.deseo_masivo, ...orden(v.deseos)].filter(Boolean), MAX.deseos, (x) => ({ intensidad: intensidadDe(x), menciones: Number(x?.menciones) || 0 }));
  meter('objecion', 'VO', orden(v.objeciones), MAX.objeciones, (x) => ({ responder: txt(x?.responder, 300) }));
  // las frases: las textuales con link, primero las que no son hipótesis y las más votadas
  let n = 0;
  for (const c of frasesDe(v)) {
    if (n >= MAX.frases || !c?.fuente || !c?.fecha) continue;
    n++;
    out.push({ id: `VF${n}`, tipo: 'frase', texto: txt(c.frase), fuente: txt(c.fuente, 300), fecha: txt(c.fecha, 10), ...(c.hipotesis ? { estado: 'hipotesis' } : {}), ...(Number.isInteger(c.votos) ? { votos: c.votos } : {}), ...(c.red ? { red: c.red } : {}) });
  }
  return out;
}

/** La jerga (palabras exactas y jerga por país) y lo que se evita (palabras que la gente no usa). */
function jergaYEvitar(v) {
  const jerga = [];
  const vista = new Set();
  const poner = (dice, significa, usar_en, ej) => {
    const d = txt(dice, 80);
    if (!d || vista.has(d.toLowerCase()) || jerga.length >= MAX.jerga) return;
    vista.add(d.toLowerCase());
    jerga.push({ dice: d, significa: txt(significa, 160), usar_en: txt(usar_en, 160), fuente: txt(ej?.fuente, 300), fecha: txt(ej?.fecha, 10), ...(ej?.hipotesis || !ej?.fuente ? { estado: 'hipotesis' } : {}) });
  };
  for (const x of arr(v.lenguaje)) poner(x?.palabra, x?.significado, 'títulos, ganchos y mensajes', x?.ejemplo);
  for (const x of arr(v.jerga)) poner(x?.palabra, x?.significa, x?.pais ? `en ${x.pais}` : '', x?.ejemplo);
  const evitar = arr(v.no_usan).map((x) => ({ no_decir: txt(x?.palabra, 160), decir: txt(x?.dicen, 160) })).filter((x) => x.no_decir).slice(0, MAX.evitar);
  return { jerga, evitar };
}

/** Guarda la voz de una corrida como hallazgos del producto. Reemplaza lo que se haya mandado antes. */
export function guardarParaCopy(cid, r, { producto, tema = '' } = {}) {
  if (!idValido(producto) || !leerProducto(producto)) throw new ErrorApp(404, 'No encuentro ese producto.');
  if (!r?.voz) throw new ErrorApp(409, 'Esta investigación todavía no tiene la voz del cliente.');
  const v = r.voz;
  const hallazgos = hallazgosDeVoz(r);
  const { jerga, evitar } = jergaYEvitar(v);
  const guardado = {
    cid,
    tema: txt(tema, 160),
    fecha: new Date().toISOString(),
    hallazgos,
    dolor_masivo: txt(v.dolor_masivo?.texto),
    deseo_masivo: txt(v.deseo_masivo?.texto),
    antes: arr(v.antes_despues?.antes).map((x) => txt(x?.expresion, 160)).filter(Boolean).slice(0, 6),
    despues: arr(v.antes_despues?.despues).map((x) => txt(x?.expresion, 160)).filter(Boolean).slice(0, 6),
    emociones: arr(v.emociones).map((x) => txt(x?.emocion, 60)).filter(Boolean).slice(0, 6),
    jerga,
    evitar,
  };
  fs.mkdirSync(path.dirname(ruta(producto)), { recursive: true });
  escribirJSON(ruta(producto), guardado);
  return { guardado: { producto, hallazgos: hallazgos.length, jerga: jerga.length, evitar: evitar.length, fecha: guardado.fecha } };
}

export function vozDelProducto(id) {
  if (!idValido(id)) return null;
  const vz = leerJSON(ruta(id));
  return vz && Array.isArray(vz.hallazgos) && vz.hallazgos.length ? vz : null;
}

const separar = (hallazgos, origen) => ({
  hallazgos,
  dolores: hallazgos.filter((h) => h.tipo === 'dolor'),
  deseos: hallazgos.filter((h) => h.tipo === 'deseo'),
  objeciones: hallazgos.filter((h) => h.tipo === 'objecion'),
  frases: hallazgos.filter((h) => h.tipo === 'frase'),
  origen,
});
const limpios = (vz) => arr(vz?.hallazgos).map((h, i) => limpiarHallazgo(h, i)).filter(Boolean);

/** La evidencia de la investigación con la voz del cliente sumada (sin investigación, solo la voz). */
export function sumarVozAEvidencia(ev, vz) {
  if (!vz) return ev;
  const extra = limpios(vz);
  const ids = new Set((ev?.hallazgos || []).map((h) => h.id));
  return separar([...(ev?.hallazgos || []), ...extra.filter((h) => !ids.has(h.id))], ev ? ev.origen : 'voz-cliente');
}

/** El bloque «para el copy» con la voz sumada: sus dolores van después de los de la investigación. */
export function sumarVozAParaCopy(pc, vz) {
  if (!vz) return pc;
  const ev = separar(limpios(vz), 'voz-cliente');
  const crudo = new Map(arr(vz.hallazgos).map((h) => [h.id, h]));
  const base = pc?.dolores?.length || 0;
  const dolores = ev.dolores.map((h, i) => {
    const c = crudo.get(h.id) || {};
    return { ...h, prioridad: base + i + 1, menciones: mencionesTexto(Number(c.menciones) || 0), intensidad: Number.isInteger(c.intensidad) ? c.intensidad : null, por_que: c.tema ? `Tema: ${c.tema}` : '' };
  });
  const vozCliente = { fecha: vz.fecha, tema: vz.tema, dolor_masivo: vz.dolor_masivo, deseo_masivo: vz.deseo_masivo, antes: vz.antes || [], despues: vz.despues || [], emociones: vz.emociones || [] };
  if (!pc) {
    return {
      origen: 'voz-cliente',
      pais: '',
      avatar: { nombre: '', apodo: '', edad: '', ciudades: '', ocupacion: '', quien_compra: '', momento: '', fuente: '', fecha: '', estado: 'hipotesis' },
      deseo_central: { texto: vz.deseo_masivo || '', hallazgos: ev.deseos.slice(0, 1).map((h) => h.id) },
      dolores,
      deseos: ev.deseos,
      frases: ev.frases,
      objeciones: ev.objeciones,
      tiempos: [],
      jerga: arr(vz.jerga),
      angulos: [],
      evitar: arr(vz.evitar),
      voz_cliente: vozCliente,
    };
  }
  return {
    ...pc,
    dolores: [...pc.dolores, ...dolores],
    deseos: [...pc.deseos, ...ev.deseos],
    frases: [...pc.frases, ...ev.frases],
    objeciones: [...(pc.objeciones || []), ...ev.objeciones],
    jerga: [...pc.jerga, ...arr(vz.jerga)],
    evitar: [...pc.evitar, ...arr(vz.evitar)],
    voz_cliente: vozCliente,
  };
}

/** La voz como texto corto, para el markdown de la investigación que leen las tareas de la IA. */
export function vozATexto(vz) {
  if (!vz) return '';
  const marca = (h) => (h.estado === 'hipotesis' ? ' (hipótesis)' : '');
  const linea = (h) => `- [${h.id}] ${h.texto}${h.menciones ? ` · ${h.menciones} personas` : ''}${h.intensidad ? ` · intensidad ${h.intensidad}/10` : ''}${h.fuente ? ` · ${h.fuente} (${h.fecha || 's/f'})` : ''}${marca(h)}`;
  const de = (t) => arr(vz.hallazgos).filter((h) => h.tipo === t);
  const L = [`## Voz del cliente (mandada a «Para el copy» el ${String(vz.fecha).slice(0, 10)}${vz.tema ? `, sobre «${vz.tema}»` : ''}; frases reales con su link)`];
  if (vz.dolor_masivo) L.push(`Dolor masivo: ${vz.dolor_masivo}`);
  if (vz.deseo_masivo) L.push(`Deseo masivo: ${vz.deseo_masivo}`);
  if (de('dolor').length) L.push('Dolores (del más fuerte al menos):', ...de('dolor').map(linea));
  if (de('deseo').length) L.push('Deseos:', ...de('deseo').map(linea));
  if (de('objecion').length) L.push('Objeciones:', ...de('objecion').map((h) => `${linea(h)}${h.responder ? ` → responder: ${h.responder}` : ''}`));
  if (de('frase').length) L.push('Frases textuales (úsalas tal cual):', ...de('frase').map(linea));
  if (arr(vz.antes).length) L.push(`Cómo describe el «antes»: ${vz.antes.join(' · ')}`);
  if (arr(vz.despues).length) L.push(`Cómo describe el «después»: ${vz.despues.join(' · ')}`);
  if (arr(vz.emociones).length) L.push(`Emociones: ${vz.emociones.join(', ')}`);
  if (arr(vz.jerga).length) L.push(`Palabras de la gente: ${vz.jerga.map((j) => `«${j.dice}»${j.significa ? ` (${j.significa})` : ''}`).join(', ')}`);
  if (arr(vz.evitar).length) L.push(`No digas (suena a marca): ${vz.evitar.map((e) => `«${e.no_decir}»${e.decir ? ` → di «${e.decir}»` : ''}`).join(', ')}`);
  return L.join('\n');
}
