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
  return c ? { fuente: txt(c.fuente, 300), fecha: txt(c.fecha, 10), ...fraseDe(c), ...(c.hipotesis ? { estado: 'hipotesis' } : {}) } : { estado: 'hipotesis' };
};
/** La frase real (tal cual) y su traducción: el `texto` de un dolor o deseo es un resumen, la frase es lo que dijo la gente. */
const fraseDe = (c) => (c?.frase ? { frase: txt(c.frase, 240), ...(txt(c.traduccion) ? { traduccion: txt(c.traduccion, 240) } : {}), idioma: txt(c.traduccion) || (txt(c.idioma) && !/^es/i.test(c.idioma)) ? 'otro' : 'es' } : {});
/** Una expresión con cuántas personas la dicen y su fuente. */
const expresion = (x, campo) => (txt(x?.[campo]) ? { texto: txt(x[campo], 160), menciones: Number(x?.menciones) || 0, ...(x?.ejemplo?.fuente ? { fuente: txt(x.ejemplo.fuente, 300), fecha: txt(x.ejemplo.fecha, 10) } : {}) } : null);
const porMenciones = (l) => l.filter(Boolean).sort((a, b) => b.menciones - a.menciones);
/** «Colombia» y «CO» son el mismo país; «todos» o vacío vale para todos. */
const mismoPais = (a, b) => {
  const n = (x) => String(x || '').trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const A = n(a);
  const B = n(b);
  if (!A || A === 'todos' || !B) return true;
  const CODIGOS = { co: 'colombia', mx: 'mexico', pe: 'peru', ar: 'argentina', cl: 'chile', ec: 'ecuador', es: 'espana', us: 'estados unidos', ve: 'venezuela', gt: 'guatemala', cr: 'costa rica', pa: 'panama', bo: 'bolivia', py: 'paraguay', uy: 'uruguay', do: 'republica dominicana', pr: 'puerto rico' };
  const nombre = (x) => CODIGOS[x] || x;
  return nombre(A) === nombre(B);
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
  const todas = frasesDe(v);
  const otra = (c) => fraseDe(c).idioma === 'otro';
  const dichas = new Set();
  for (const c of [...todas.filter((c) => !otra(c)), ...todas.filter(otra)]) {
    const clave = txt(c?.frase).toLowerCase();
    if (n >= MAX.frases || !c?.fuente || !c?.fecha || dichas.has(clave)) continue;
    dichas.add(clave);
    n++;
    out.push({ id: `VF${n}`, tipo: 'frase', texto: txt(c.frase), ...fraseDe(c), fuente: txt(c.fuente, 300), fecha: txt(c.fecha, 10), ...(c.hipotesis ? { estado: 'hipotesis' } : {}), ...(Number.isInteger(c.votos) ? { votos: c.votos } : {}), ...(c.red ? { red: c.red } : {}) });
  }
  return out;
}

/** La jerga (palabras exactas y jerga por país) y lo que se evita (palabras que la gente no usa). */
function jergaYEvitar(v) {
  const jerga = [];
  const vista = new Set();
  const poner = (dice, significa, usar_en, ej, { pais = '', idioma = '' } = {}) => {
    const d = txt(dice, 80);
    if (!d || vista.has(d.toLowerCase()) || jerga.length >= MAX.jerga) return;
    vista.add(d.toLowerCase());
    jerga.push({ dice: d, significa: txt(significa, 160), usar_en: txt(usar_en, 160), ...(txt(pais) ? { pais: txt(pais, 40) } : {}), ...(txt(idioma) ? { idioma: txt(idioma, 4).toLowerCase() } : {}), fuente: txt(ej?.fuente, 300), fecha: txt(ej?.fecha, 10), ...(ej?.hipotesis || !ej?.fuente ? { estado: 'hipotesis' } : {}) });
  };
  // primero la jerga por país (para que el tope no la deje fuera), después el resto del lenguaje
  for (const x of arr(v.jerga)) poner(x?.palabra, x?.significa, x?.pais ? `en ${x.pais}` : '', x?.ejemplo, { pais: x?.pais, idioma: x?.idioma });
  for (const x of arr(v.lenguaje)) poner(x?.palabra, x?.significado, 'títulos, ganchos y mensajes', x?.ejemplo, { idioma: x?.idioma || (txt(x?.ejemplo?.traduccion) ? 'en' : '') });
  const evitar = arr(v.no_usan).map((x) => ({ no_decir: txt(x?.palabra, 160), decir: txt(x?.dicen, 160) })).filter((x) => x.no_decir).slice(0, MAX.evitar);
  return { jerga, evitar };
}

/** Guarda la voz de una corrida como hallazgos del producto. Reemplaza lo que se haya mandado antes. */
export function guardarParaCopy(cid, r, { producto, tema = '', pais = '' } = {}) {
  if (!idValido(producto) || !leerProducto(producto)) throw new ErrorApp(404, 'No encuentro ese producto.');
  if (!r?.voz) throw new ErrorApp(409, 'Esta investigación todavía no tiene la voz del cliente.');
  const v = r.voz;
  const hallazgos = hallazgosDeVoz(r);
  const { jerga, evitar } = jergaYEvitar(v);
  const guardado = {
    cid,
    tema: txt(tema, 160),
    pais: txt(pais, 80),
    fecha: new Date().toISOString(),
    hallazgos,
    dolor_masivo: txt(v.dolor_masivo?.texto),
    deseo_masivo: txt(v.deseo_masivo?.texto),
    antes: porMenciones(arr(v.antes_despues?.antes).map((x) => expresion(x, 'expresion'))).slice(0, 6),
    despues: porMenciones(arr(v.antes_despues?.despues).map((x) => expresion(x, 'expresion'))).slice(0, 6),
    emociones: porMenciones(arr(v.emociones).map((x) => expresion(x, 'emocion'))).slice(0, 6),
    // lo que ya probó y por qué no le sirvió (para el mecanismo y el «enemigo»), cuándo esperaba ver el cambio y en qué momentos le pesa
    ya_probo: [...arr(v.ya_probo)].sort((a, b) => puntaje(b) - puntaje(a)).filter((x) => txt(x?.texto)).slice(0, 6).map((x) => ({ texto: txt(x.texto, 200), por_que_no_sirvio: txt(x.por_que_no_sirvio, 240), menciones: Number(x.menciones) || 0, ...respaldo(x) })),
    tiempos: porMenciones(arr(v.tiempos).map((x) => expresion(x, 'expresion'))).slice(0, 6),
    momentos: porMenciones(arr(v.momentos).map((x) => expresion(x, 'expresion'))).slice(0, 6),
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
  const crudo = new Map(arr(vz.hallazgos).map((h) => [h.id, h]));
  // limpiarHallazgo deja solo lo común: le devolvemos lo que dijo la gente (frase, traducción, idioma) y cómo responder
  const conVoz = (h) => {
    const c = crudo.get(h.id) || {};
    return { ...h, ...(c.frase && c.frase !== h.texto ? { dicen: c.frase } : {}), ...(c.traduccion ? { traduccion: c.traduccion } : {}), ...(c.idioma ? { idioma: c.idioma } : {}), ...(c.responder ? { responder: c.responder } : {}) };
  };
  const ev = separar(limpios(vz).map(conVoz), 'voz-cliente');
  const base = pc?.dolores?.length || 0;
  const dolores = ev.dolores.map((h, i) => {
    const c = crudo.get(h.id) || {};
    return { ...h, prioridad: base + i + 1, menciones: mencionesTexto(Number(c.menciones) || 0), intensidad: Number.isInteger(c.intensidad) ? c.intensidad : null, por_que: c.tema ? `Tema: ${c.tema}` : '' };
  });
  const vozCliente = { fecha: vz.fecha, tema: vz.tema, pais: vz.pais || '', dolor_masivo: vz.dolor_masivo, deseo_masivo: vz.deseo_masivo, antes: vz.antes || [], despues: vz.despues || [], emociones: vz.emociones || [], ya_probo: vz.ya_probo || [], tiempos: vz.tiempos || [], momentos: vz.momentos || [] };
  // los tiempos que dice la gente («a la semana») sirven para el título beneficio + tiempo + deseo
  const tiempos = arr(vz.tiempos).map((t) => ({ texto: typeof t === 'string' ? t : t.texto, fuente: t.fuente || '', fecha: t.fecha || '', ...(t.fuente ? {} : { estado: 'hipotesis' }) })).filter((t) => t.texto);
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
      tiempos,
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
    tiempos: [...arr(pc.tiempos), ...tiempos],
    evitar: [...pc.evitar, ...arr(vz.evitar)],
    voz_cliente: vozCliente,
  };
}

/** La voz como texto corto, para el markdown de la investigación que leen las tareas de la IA. */
export function vozATexto(vz) {
  if (!vz) return '';
  const marca = (h) => (h.estado === 'hipotesis' ? ' (hipótesis)' : '');
  const dicho = (h) => (h.frase && h.frase !== h.texto ? ` · dicen: «${h.frase}»${h.traduccion ? ` (${h.traduccion})` : ''}` : '');
  const linea = (h) => `- [${h.id}] ${h.tipo === 'frase' ? '' : 'resumen: '}${h.tipo === 'frase' ? `«${h.texto}»${h.traduccion ? ` (en otro idioma, solo referencia: ${h.traduccion})` : ''}` : h.texto}${h.menciones ? ` · ${h.menciones} personas` : ''}${h.intensidad ? ` · intensidad ${h.intensidad}/10` : ''}${h.tipo === 'frase' ? '' : dicho(h)}${h.fuente ? ` · ${h.fuente} (${h.fecha || 's/f'})` : ''}${marca(h)}`;
  const de = (t) => arr(vz.hallazgos).filter((h) => h.tipo === t);
  const exp = (l) => arr(l).map((x) => (typeof x === 'string' ? `«${x}»` : `«${x.texto}»${x.menciones ? ` (${x.menciones} personas)` : ''}`)).join(' · ');
  const pais = vz.pais || '';
  const L = [`## Voz del cliente (mandada a «Para el copy» el ${String(vz.fecha).slice(0, 10)}${vz.tema ? `, sobre «${vz.tema}»` : ''}${pais ? `, para ${pais}` : ''}; frases reales con su link)`];
  L.push('El «resumen» lo escribió la investigación; lo que va en «dicen» y en las frases es lo que dijo la gente.');
  if (vz.dolor_masivo) L.push(`Dolor masivo: ${vz.dolor_masivo}`);
  if (vz.deseo_masivo) L.push(`Deseo masivo: ${vz.deseo_masivo}`);
  if (de('dolor').length) L.push('Dolores (del más fuerte al menos):', ...de('dolor').map(linea));
  if (de('deseo').length) L.push('Deseos:', ...de('deseo').map(linea));
  if (de('objecion').length) L.push('Objeciones:', ...de('objecion').map((h) => `${linea(h)}${h.responder ? ` → responder: ${h.responder}` : ''}`));
  if (arr(vz.ya_probo).length) L.push('Ya probó y no le sirvió:', ...vz.ya_probo.map((x) => `- ${x.texto}${x.por_que_no_sirvio ? ` porque ${x.por_que_no_sirvio}` : ''}${x.menciones ? ` · ${x.menciones} personas` : ''}${x.frase ? ` · dicen: «${x.frase}»` : ''}${x.fuente ? ` · ${x.fuente} (${x.fecha || 's/f'})` : ''}`));
  if (de('frase').length) L.push('Frases textuales: cítalas tal cual solo si están en español; las de otro idioma son referencia (van traducidas):', ...de('frase').map(linea));
  if (arr(vz.antes).length) L.push(`Cómo describe el «antes»: ${exp(vz.antes)}`);
  if (arr(vz.despues).length) L.push(`Cómo describe el «después»: ${exp(vz.despues)}`);
  if (arr(vz.emociones).length) L.push(`Emociones: ${exp(vz.emociones)}`);
  if (arr(vz.tiempos).length) L.push(`En cuánto tiempo espera o notó el cambio (con sus palabras): ${exp(vz.tiempos)}`);
  if (arr(vz.momentos).length) L.push(`Cuándo y dónde le pesa (escenas para la imagen): ${exp(vz.momentos)}`);
  const jerga = arr(vz.jerga);
  const suya = jerga.filter((j) => (!j.idioma || j.idioma === 'es') && (!j.pais || mismoPais(j.pais, pais)));
  const otraPais = jerga.filter((j) => j.pais && !mismoPais(j.pais, pais));
  const otroIdioma = jerga.filter((j) => j.idioma && j.idioma !== 'es' && !j.pais);
  const pal = (j) => `«${j.dice}»${j.significa ? ` (${j.significa})` : ''}`;
  if (suya.length) L.push(`Palabras de la gente${pais ? ` en ${pais}` : ''}: ${suya.map(pal).join(', ')}`);
  if (otraPais.length) L.push(`Jerga de otro país (no la uses${pais ? ` en ${pais}` : ''}): ${otraPais.map((j) => `${pal(j)} [${j.pais}]`).join(', ')}`);
  if (otroIdioma.length) L.push(`En inglés (solo referencia, no la copies): ${otroIdioma.map(pal).join(', ')}`);
  if (arr(vz.evitar).length) L.push(`No digas (suena a marca): ${vz.evitar.map((e) => `«${e.no_decir}»${e.decir ? ` → di «${e.decir}»` : ''}`).join(', ')}`);
  return L.join('\n');
}
