// LA FÁBRICA · EL DIAGNÓSTICO DE UN PRODUCTO: lo que lee y en qué situación del método está.
//
// Lee (todo de solo lectura): el producto, su investigación (nivel de sofisticación, avatar y ángulos), lo que ya se
// hizo (anuncios de video por estilo, sketches y lotes de imagen) y Meta (lib/fabrica/meta.js → resumenParaFabrica de
// AG-sep). Con eso y las reglas decide la situación (S1 a S5 de Juan Diego, o «estable», K14 de Kaleth).
//
//   juntarDatos(productoId, { escenario })  -> la entrada de diagnosticar() (async: lee Meta)
//   diagnosticar(entrada, ajustes)          -> { situacion, etapa, mezcla, senales, fatigados, ganadores, avisos, bloqueo, ... }
//   PURO: diagnosticar() no lee nada, así la prueba arma cada caso a mano.
import path from 'node:path';
import { TEMP } from '../rutas.js';
import { leerJSON, listar } from '../archivos.js';
import { PRODUCTOS, leerProducto, leerFicha, urlFoto } from '../productos.js';
import { leerAjustes, reglaJD, ACCIONES_VARIACION, DECISIONES_GANADOR } from './reglas.js';
import { leerProductoFabrica } from './datos.js';
import { leerMeta } from './meta.js';

const num = (v) => (Number.isFinite(Number(v)) ? Number(v) : 0);
const r2 = (n) => Math.round(n * 100) / 100;
const coma = (n) => String(n).replace('.', ',');

// ---------------------------------------------------------------- la investigación

/** El nivel de sofisticación (Schwartz 1-5) de la investigación del producto, o null si no lo dice. */
export function nivelDeSofisticacion(productoId) {
  const textos = [];
  const inv = leerJSON(path.join(PRODUCTOS, productoId, 'investigacion', 'investigacion.json'));
  if (inv) textos.push(inv);
  // los modos nuevos de Investigación (temp/_investigacion/modos/<cid>/): las corridas de este producto
  const dirModos = path.join(TEMP, '_investigacion', 'modos');
  for (const cid of listar(dirModos)) {
    const c = leerJSON(path.join(dirModos, cid, 'corrida.json'));
    if (c?.producto !== productoId) continue;
    const r = leerJSON(path.join(dirModos, cid, 'resultado.json'));
    if (r) textos.push(r);
  }
  for (const t of textos) {
    const n = buscarNivel(t);
    if (n) return n;
  }
  return null;
}

/** Busca el bloque «escala» de sofisticación, o la frase «sofisticación … nivel N». */
export function buscarNivel(obj) {
  let hallado = null;
  const recorrer = (x) => {
    if (hallado || !x || typeof x !== 'object') return;
    if (x.tipo === 'escala' && /sofistic/i.test(String(x.titulo || '')) && Array.isArray(x.items)) {
      const n = Math.round(num(x.items[0]?.nivel));
      if (n >= 1 && n <= 5) hallado = n;
      return;
    }
    if (typeof x.sofisticacion === 'number' || /^[1-5]$/.test(String(x.sofisticacion || ''))) {
      const n = Math.round(num(x.sofisticacion));
      if (n >= 1 && n <= 5) {
        hallado = n;
        return;
      }
    }
    for (const v of Array.isArray(x) ? x : Object.values(x)) recorrer(v);
  };
  recorrer(obj);
  if (hallado) return hallado;
  const m = JSON.stringify(obj || '').match(/sofisticaci(?:o|ó)n[^0-9]{0,60}?(?:nivel|etapa|level)\s*:?\s*([1-5])\b/i);
  return m ? Number(m[1]) : null;
}

// ---------------------------------------------------------------- lo que ya se hizo

/** Los anuncios de este producto por estilo: { porEstilo: { ugc: 2, ... }, terminados: [{ slug, estilo, fecha }] } */
export async function formatosHechos(productoId) {
  const porEstilo = {};
  const terminados = [];
  try {
    const { listarAnunciosNuevos } = await import('../anuncios-nuevos.js');
    for (const a of listarAnunciosNuevos()) {
      if (a.productoId !== productoId || !a.estilo) continue;
      porEstilo[a.estilo] = (porEstilo[a.estilo] || 0) + 1;
      if (a.estado === 'listo' || a.estado === 'produciendo') terminados.push({ slug: a.slug, estilo: a.estilo, estiloNombre: a.estiloNombre || a.estilo, titulo: a.titulo, estado: a.estado, fecha: a.fecha || null });
    }
    // ¿Acepta Más ganchos? (las mismas condiciones que la entrega del anuncio)
    const { porQueNo } = await import('../ganchos.js');
    for (const t of terminados) if (t.estado === 'listo') t.gancheable = !porQueNo(t.slug);
  } catch {
    /* sin anuncios */
  }
  try {
    const { listarSketches } = await import('../sketch.js');
    const n = listarSketches().filter((s) => s.productoId === productoId).length;
    if (n) porEstilo.sketch = (porEstilo.sketch || 0) + n;
  } catch {
    /* sin sketches */
  }
  try {
    const lotes = await import('../imagen-ads/lotes.js');
    const { carpetaDe } = await import('../imagen-ads/disco.js');
    const n = lotes.lotesDeEstaApp().filter((l) => lotes.leerBrief(carpetaDe(l))?.productoId === productoId).length;
    if (n) porEstilo.estatico = n;
  } catch {
    /* sin lotes */
  }
  // (AG-imagenes) el estático marcado con «Me funciona» que se puede escalar (G1 con Escalar este ganador)
  let ganadorEstatico = null;
  try {
    const { ganadorEstatico: buscar } = await import('../imagen-ads/desde-fabrica.js');
    ganadorEstatico = await buscar(productoId);
  } catch {
    /* sin ganador estático */
  }
  return { porEstilo, terminados, ganadorEstatico };
}

/** Todo lo que la Fábrica necesita de un producto, para diagnosticar(). */
export async function juntarDatos(productoId, { escenario = null } = {}) {
  const p = leerProducto(productoId);
  const ficha = leerFicha(productoId);
  const fab = leerProductoFabrica(productoId);
  const ajustes = leerAjustes();
  const fotos = (p?.fotos || []).map((f) => Number(String(f).match(/(\d+)\./)?.[1])).filter(Number.isInteger);
  let investigacion = { tiene: false, nivel: null, avatar: null, angulos: [] };
  try {
    const inv = await import('../investigacion.js');
    const vig = inv.estadoVigente(productoId);
    const pc = vig.fin ? inv.paraCopyDe(productoId) : null;
    investigacion = {
      tiene: Boolean(vig.fin),
      fecha: vig.fin || null,
      nivel: vig.fin ? nivelDeSofisticacion(productoId) : null,
      avatar: pc?.avatar?.nombre ? pc.avatar : null,
      angulos: (pc?.angulos || []).map((a) => ({ id: a.id, nombre: a.nombre, tipo: a.tipo, idea: a.idea || '', frase: a.frase?.texto || '' })),
    };
  } catch {
    /* sin investigación */
  }
  // escalar horizontal: los públicos candidatos (los segmentos de la investigación) y el avatar que ya está en uso
  const usado = investigacion.avatar?.nombre || null;
  const avatares = investigacion.angulos.filter((x) => x.tipo === 'segmento').map((x) => x.nombre).filter((x) => x && x !== usado);
  const meta = fab.campanas.length ? await leerMeta({ cuenta: fab.cuenta, campanas: fab.campanas, umbralFatiga: ajustes.fatigaFrecuencia, escenario, avatares, avataresUsados: usado ? [usado] : [], producto: { id: productoId, nombre: ficha?.nombre || p?.nombre || productoId } }) : { disponible: false, motivo: fab.sinCampanas ? 'producto-nuevo' : 'sin-campanas', anuncios: [] };
  return {
    producto: { id: productoId, nombre: ficha?.nombre || p?.nombre || productoId, foto: fotos.length ? urlFoto(productoId, fotos[0]) : null },
    fabrica: fab,
    investigacion,
    hechos: await formatosHechos(productoId),
    meta,
    hoy: new Date().toISOString(),
  };
}

// ---------------------------------------------------------------- el diagnóstico (puro)

/** Las sumas de una ventana sobre varios anuncios. */
function sumar(anuncios, k) {
  const de = (a) => (k === 'v2' ? a.lectura?.v2 : a.ventanas?.[k]);
  const s = (c) => anuncios.reduce((t, a) => t + num(de(a)?.[c]), 0);
  const gasto = s('gasto');
  const compras = s('compras');
  const vistas = s('vistasPagina');
  const carritos = s('carritos');
  const imp = s('impresiones');
  return { gasto: r2(gasto), compras, cpa: compras ? r2(gasto / compras) : null, vistasPagina: vistas, carritos, conversion: vistas ? r2((compras / vistas) * 100) : null, carritoACompra: carritos ? r2(compras / carritos) : null, ctr: imp ? r2((s('clics') / imp) * 100) : null };
}
const ETAPAS = ['TOFU', 'MOFU', 'BOFU'];
const TEXTO_SITUACION = {
  S1: 'Producto nuevo o sin ventas',
  S2: 'Te ven pero no te creen',
  S3: 'Te quieren pero dudan',
  S4: 'Vende, pero se está cansando',
  S5: 'Temporada de oferta',
  estable: 'Vende estable',
};

/**
 * La situación del producto, con sus señales. Orden (si se cumplen varias): S5 (lo prende Kaleth), y después la
 * primera de S1 a S4 en el orden del documento (embudo de arriba abajo, E4). Ninguna → «estable» (K14).
 */
export function diagnosticar(e, a = leerAjustes()) {
  const avisos = [];
  const base = { producto: e.producto, temporada: Boolean(e.fabrica?.temporada), investigacion: e.investigacion, hechos: e.hechos, metaDisponible: Boolean(e.meta?.disponible), simulado: Boolean(e.meta?.simulado) };

  // K8: sin investigación no arranca
  if (!e.investigacion?.tiene) return { ...base, bloqueo: { tipo: 'sin-investigacion', regla: 'K8', texto: 'Este producto no tiene investigación. La Fábrica no arranca sin ella: hazla primero (te muestra su costo antes de empezar).' }, situacion: null, avisos };
  // K12 + F4: nivel 4 de sofisticación, el cambio es de producto
  if (e.investigacion.nivel === 4) return { ...base, bloqueo: { tipo: 'nivel-4', regla: 'F4', regla2: 'K12', texto: 'Revisa el producto: la competencia ya vende un componente superior. Ni el mejor anuncio lo arregla, así que la Fábrica no propone gasto.' }, situacion: null, avisos };
  // K7: sin campañas elegidas (y sin decir que es nuevo) no se puede leer Meta
  if (!e.fabrica?.campanas?.length && !e.fabrica?.sinCampanas && !e.fabrica?.temporada) return { ...base, bloqueo: { tipo: 'elegir-campanas', regla: 'K7', texto: 'Elige qué campañas de Meta son de este producto, o dime que todavía no tiene campañas.' }, situacion: null, avisos };
  if (e.fabrica?.campanas?.length && !e.meta?.disponible && !e.fabrica?.temporada) return { ...base, bloqueo: { tipo: 'sin-meta', regla: 'K9', texto: e.meta?.motivo === 'sin-lectura' ? 'Todavía no puedo leer tus campañas de Meta en detalle.' : 'No pude leer tus campañas de Meta. Revisa la conexión en Ajustes › Conexiones.' }, situacion: null, avisos };

  const anuncios = e.meta?.anuncios || [];
  // K2 (método de Juan Diego): con la lectura del S.E.P (contrato v2) decide el promedio de los 2 días completos desde
  // el último cambio; lo que no los tiene espera. Sin ella (modo anterior), deciden 5 y 14 días y lo nuevo espera.
  const lectura2 = Number(e.meta?.version) >= 2 ? e.meta?.reglas?.modo !== 'anterior' : anuncios.some((x) => x.lectura);
  const diasNuevo = a.diasNuevo;
  const espera = (x) => (lectura2 ? x.decision?.tipo === 'esperando' || !x.lectura?.completa : x.nuevo || (Number.isFinite(x.dias?.anuncio) && x.dias.anuncio < diasNuevo));
  const maduros = anuncios.filter((x) => !espera(x));
  const v3 = sumar(anuncios, 'v3');
  const v5 = sumar(anuncios, 'v5');
  const v14 = sumar(anuncios, 'v14');
  const v2 = lectura2 ? sumar(maduros, 'v2') : null;
  const decide = v2 || v5; // la ventana corta que decide
  const fatigados = maduros.filter((x) => num(x.frecuencia7) > a.fatigaFrecuencia).map((x) => ({ id: x.id, nombre: x.nombre, frecuencia7: x.frecuencia7 }));
  const ganadores = maduros.filter((x) => DECISIONES_GANADOR.includes(x.decision?.tipo)).map((x) => ({ id: x.id, nombre: x.nombre, frecuencia7: num(x.frecuencia7), tipo: x.decision.tipo, avatares: x.decision?.avatares || null }));
  const retencion = anuncios.map((x) => x.retencion3s).filter((x) => Number.isFinite(x));
  const retencion3s = retencion.length ? r2(retencion.reduce((s, x) => s + x, 0) / retencion.length) : null;
  const cpaSube = decide.cpa !== null && v14.cpa !== null && decide.cpa > v14.cpa;
  const senales = { v2, v3, v5, v14, decide: v2 ? 'v2' : 'v5', retencion3s, cpaSube, nuevos: anuncios.length - maduros.length, anuncios: anuncios.length };
  if (v2) {
    if (senales.nuevos) avisos.push({ regla: 'K2', texto: `${senales.nuevos} anuncio${senales.nuevos === 1 ? '' : 's'} sin sus 2 días completos desde el último cambio: esperando la lectura, no se decide con ${senales.nuevos === 1 ? 'él' : 'ellos'}.` });
  } else {
    // modo anterior: los 3 días solo avisan
    if (v3.cpa !== null && v5.cpa !== null && v3.cpa > v5.cpa) avisos.push({ regla: 'K2', texto: `Los últimos 3 días el costo por compra subió a ${coma(v3.cpa)} (aviso: deciden 5 y 14 días).` });
    if (senales.nuevos) avisos.push({ regla: 'K2', texto: `${senales.nuevos} anuncio${senales.nuevos === 1 ? '' : 's'} con menos de ${diasNuevo} días: no se toca${senales.nuevos === 1 ? '' : 'n'} todavía.` });
  }

  // K18: el diagnóstico de las dos familias del S.E.P (creativo u oferta)
  const conProblema = (p) => maduros.filter((x) => x.familias?.problema === p || x.familias?.problema === 'ambos' || (p === 'creativo' && x.decision?.tipo === 'renovar') || (p === 'oferta' && x.decision?.tipo === 'revisar-oferta'));
  const problemaCreativo = conProblema('creativo').map((x) => ({ id: x.id, nombre: x.nombre }));
  const problemaOferta = conProblema('oferta').map((x) => ({ id: x.id, nombre: x.nombre }));
  if (problemaCreativo.length) avisos.push({ regla: 'K18', texto: `Problema de creativo en ${problemaCreativo.map((x) => `«${x.nombre}»`).join(', ')}: la gente no se detiene, pero quien entra sí quiere comprar. Esta semana van creativos nuevos.` });
  if (problemaOferta.length) avisos.push({ regla: 'K18', texto: `Problema de oferta en ${problemaOferta.map((x) => `«${x.nombre}»`).join(', ')}: se detienen y hacen clic, pero no compran. Revisa la landing, el combo o el precio (no es de creativos).` });

  // K16: cada ganador necesita al menos 1 variación hecha antes de que su frecuencia pase el umbral de fatiga
  const hoy = e.hoy || new Date().toISOString();
  const variaciones = Object.values(e.fabrica?.producidas || {}).filter((p) => ACCIONES_VARIACION.includes(p?.accion));
  const sinReemplazo = ganadores
    .filter((g) => {
      const visto = e.fabrica?.ganadoresVistos?.[g.id] || hoy;
      return !variaciones.some((p) => String(p.fecha || '') >= String(visto).slice(0, 10));
    })
    .map((g) => ({ ...g, pasado: g.frecuencia7 > a.fatigaFrecuencia }));
  for (const g of sinReemplazo) {
    avisos.push({ regla: 'K16', texto: g.pasado ? `«${g.nombre}» es ganador y ya pasó la frecuencia ${coma(a.fatigaFrecuencia)} (va en ${coma(g.frecuencia7)}) sin reemplazo: hazle una variación ya.` : `«${g.nombre}» es ganador y no tiene reemplazo: hazle una variación antes de que su frecuencia pase ${coma(a.fatigaFrecuencia)} (va en ${coma(g.frecuencia7)}).` });
  }

  // escalar horizontal (A1): el S.E.P propone abrir conjuntos nuevos, uno por público
  const hz = e.meta?.producto?.horizontal;
  if (hz?.proponer) avisos.push({ regla: 'A1', texto: `El S.E.P propone abrir conjuntos nuevos${(hz.conjuntos || []).length ? ` para ${(hz.conjuntos || []).map((c) => `«${c.avatar}»`).join(' y ')}` : ''}: el plan trae 3 videos nuevos por público, cada público en su propio conjunto.` });

  const cumple = {
    S1: e.fabrica?.sinCampanas || v14.compras === 0,
    S2: v14.conversion !== null && v14.conversion < 1 && decide.conversion !== null && decide.conversion < 1 && cpaSube,
    S3: v14.carritoACompra !== null && v14.carritoACompra < a.carritosACompra && decide.carritoACompra !== null && decide.carritoACompra < a.carritosACompra,
    S4: v14.compras > 0 && cpaSube && fatigados.length > 0,
  };
  let situacion = e.fabrica?.temporada ? 'S5' : ['S1', 'S2', 'S3', 'S4'].find((s) => cumple[s]) || 'estable';
  const tambien = ['S1', 'S2', 'S3', 'S4'].filter((s) => cumple[s] && s !== situacion);
  for (const s of tambien) avisos.push({ regla: s, texto: `También se ve: ${TEXTO_SITUACION[s].toLowerCase()} (${s}).` });
  if (situacion === 'S3' || tambien.includes('S3')) avisos.push({ regla: 'S3', texto: 'Revisa tu oferta y tu checkout: muchos carritos y pocas compras suelen ser la oferta, el envío o la garantía.' });
  if (fatigados.length) avisos.push({ regla: 'K1', texto: `Fatiga en ${fatigados.map((f) => `«${f.nombre}» (frecuencia ${coma(f.frecuencia7)})`).join(', ')}.` });

  const mezcla = a.mezcla[situacion] || a.mezcla.estable;
  const etapa = ETAPAS[mezcla.indexOf(Math.max(...mezcla))];
  const reglaSituacion = situacion === 'estable' ? 'K14' : situacion;
  return {
    ...base,
    bloqueo: null,
    situacion,
    situacionTexto: TEXTO_SITUACION[situacion],
    reglaSituacion,
    citaSituacion: reglaJD(situacion)?.citas?.[0] || '',
    etapa,
    mezcla,
    reglaMezcla: situacion === 'S1' ? 'S1' : 'K3',
    senales,
    fatigados,
    ganadores,
    sinReemplazo,
    problemaCreativo,
    problemaOferta,
    avisos,
    // qué toca: nuevos ganchos, un formato nuevo, reciclar un guion ganador (S4, G1, G2, G3, K15, K16, K18) y abrir
    // públicos nuevos (escalar horizontal del S.E.P, A1)
    toca: {
      nuevosGanchos: situacion === 'S1' || situacion === 'S4' || fatigados.length > 0 || problemaCreativo.length > 0,
      nuevoFormato: situacion === 'S4' || concentrado(e.hechos?.porEstilo) || problemaCreativo.length > 0,
      reciclar: (situacion === 'S4' || situacion === 'estable' || ganadores.length > 0 || problemaCreativo.length > 0) && (e.hechos?.terminados || []).length > 0,
      horizontal: Boolean(e.meta?.producto?.horizontal?.proponer) || ganadores.some((g) => g.tipo === 'escalar-horizontal'),
    },
    // escalar horizontal del S.E.P (por producto): los públicos que propone, uno por conjunto
    horizontal: e.meta?.producto?.horizontal?.proponer ? { texto: e.meta.producto.horizontal.texto || '', publicos: (e.meta.producto.horizontal.conjuntos || []).map((c) => c.avatar).filter(Boolean) } : null,
  };
}

/** G3: más de la mitad de lo hecho está en un solo formato. */
export function concentrado(porEstilo = {}) {
  const v = Object.values(porEstilo || {});
  const total = v.reduce((s, x) => s + x, 0);
  return total >= 3 && Math.max(...v) / total > 0.5;
}
