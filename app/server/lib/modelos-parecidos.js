// Modelos parecidos cuando uno falla varias veces (pedido del usuario, 2026-12-02: «cuando un modelo falle varias
// veces, ofrece 2 modelos parecidos con la diferencia de precio, sin cambiar de modelo ni cobrar sin mi sí»).
//
//   ofertasDelAnuncio(slug)                 -> { ofertas: [oferta], veces } (solo lectura)
//   elegirModeloParecido(slug, { archivo, modelo, creditos }) -> { ok, pieza, modelo, creditos }
//
// De donde sale: el motor anota en temp/<slug>/video/fallos-modelos.json cada pedido que kie dijo que fallo, por clip
// y por modelo, sumando las corridas (produccion/fallos-modelos.js). Un clip que todavia no sale y cuyos modelos
// fallaron VECES_PARA_OFRECER veces o mas recibe una oferta: los 2 modelos mas parecidos que lo pueden hacer, con lo
// que cuesta ese clip con cada uno y la diferencia con el que fallo.
//
// Elegir NO genera ni cobra nada: solo escribe "modelo_video" en esa toma o ese B-roll del manifiesto (el mismo campo
// del estilo Agregar: produccion/modelos-elegidos.js lo pone primero en su cascada). El clip se pide recien cuando el
// usuario toca «Continuar», y con el precio que vio. Si el precio cambio, si el anuncio esta corriendo o si el clip
// tiene una tarea esperando en kie (cambiar el modelo la pediria de nuevo y se pagarian dos), no se cambia nada.
import fs from 'node:fs';
import path from 'node:path';
import { TEMP, DOLARES_POR_CREDITO } from './rutas.js';
import { leerJSON, existe, segmentoValido } from './archivos.js';
import { catalogo, nombreDeModelo, esModeloConDialogo, eleccionDelAnuncio, cascadaDeLaPieza, categoriaDeVideo } from './modelos.js';
import { MODELOS_VIDEO, RESOLUCION_VIDEO, creditosClip } from '../../../produccion/config.js';
import { motivoParaSaltar } from '../../../produccion/modelos-elegidos.js';
import { ARCHIVO_FALLOS } from '../../../produccion/fallos-modelos.js';

/** Desde cuantos pedidos fallidos de un clip se ofrecen modelos parecidos. */
export const VECES_PARA_OFRECER = 2;
/** Cuantos modelos parecidos se ofrecen. */
export const CUANTOS = 2;

// Las categorias donde el personaje habla con su boca: el parecido tiene que generar el dialogo.
const CON_DIALOGO = new Set(['objetoParlante', 'ugc', 'podcastEntrevista']);

const redondo = (x) => Math.round(x * 100) / 100;
const dolares = (cr) => redondo(cr * DOLARES_POR_CREDITO);

/** Los modelos que se pueden pedir para una pieza ("porPieza" del catalogo): [{ clave, id }]. */
function modelosPorPieza() {
  return Object.entries(catalogo().porPieza || {})
    .filter(([k, id]) => !k.startsWith('_') && typeof id === 'string' && MODELOS_VIDEO[id])
    .map(([clave, id]) => ({ clave, id }));
}

/** La toma o el B-roll del manifiesto de un clip anotado, o null (los ganchos y los pasos de continuidad no). */
function piezaDe(manifiesto, clip) {
  if (!manifiesto || !clip || clip.rol || clip.clase === 'gancho' || clip.clase === 'paso') return null;
  const lista = clip.clase === 'broll' ? manifiesto.broll : clip.clase === 'toma' ? manifiesto.tomas : null;
  if (!Array.isArray(lista)) return null;
  const p = lista.find((x) => x && String(x.n) === String(clip.n));
  return p ? { pieza: p, clase: clip.clase } : null;
}

/** Lo que cuesta un clip con un modelo (o null si ese modelo no lo puede hacer). */
function precio(id, clip, sonido) {
  if (motivoParaSaltar(id, { referencias: Boolean(clip.referencias), frameFinal: Boolean(clip.conFinal) })) return null;
  const c = creditosClip(id, Number(clip.segundos) || 0, RESOLUCION_VIDEO, { sonido, conFinal: Boolean(clip.conFinal) });
  return c.excedeTope || typeof c.creditos !== 'number' ? null : c.creditos;
}

/**
 * La oferta de un clip anotado, o null si no corresponde. `m` = manifiesto, `eleccion` = los modelos del anuncio.
 *   { archivo, n, clase, que, segundos, fallo: { id, nombre, veces, creditos, motivo }, probados: [{ id, nombre, veces }],
 *     parecidos: [{ modelo (clave), id, nombre, creditos, usd, diferencia, diferenciaUsd, dialogo }] }
 */
export function ofertaDelClip(archivo, clip, m, eleccion, dirVideo) {
  const pp = piezaDe(m, clip);
  if (!pp) return null;
  // ya salio, o tiene una tarea esperando en kie: nada que ofrecer
  if (dirVideo && (existe(path.join(dirVideo, archivo)) || existe(path.join(dirVideo, `${archivo}.kie-pendiente.json`)))) return null;
  const probados = Object.entries(clip.modelos || {})
    .map(([id, x]) => ({ id, nombre: nombreDeModelo(id) || id, veces: Number(x?.veces) || 0, ultimo: x?.ultimo || '', motivo: x?.motivo || null }))
    .filter((x) => x.veces > 0);
  const total = probados.reduce((s, x) => s + x.veces, 0);
  if (total < VECES_PARA_OFRECER) return null;
  // el ultimo intento se perdio al crear (kie pudo crearlo y cobrarlo): no se ofrece pedir otro
  if (clip.incierta) return null;
  const piezaConClase = { ...pp.pieza, clase: pp.clase, ...(pp.clase === 'broll' ? { tipo: 'broll' } : {}) };
  const categoria = categoriaDeVideo(m, piezaConClase);
  const sonido = categoria === 'brollHablado' ? false : undefined;
  const pideDialogo = CON_DIALOGO.has(categoria) && pp.clase !== 'broll';
  // La comparacion es contra lo que pasa si NO eliges nada: «Continuar» vuelve a pedir el clip con el primer modelo
  // de su cascada que lo puede hacer. Ese es «el que fallo» de la tarjeta, con SUS fallos y SU precio.
  const cascadaHoy = cascadaDeLaPieza(eleccion, m, piezaConClase);
  const primeroHoy = cascadaHoy.find((id) => precio(id, clip, sonido) !== null) ?? cascadaHoy[0];
  const delPrimero = probados.find((x) => x.id === primeroHoy);
  // ya elegiste otro modelo y todavia no se probo: no se vuelve a ofrecer hasta que falle
  if (!delPrimero) return null;
  const fallo = delPrimero;
  const costoFallo = precio(fallo.id, clip, sonido);
  const yaFallaron = new Set(probados.map((x) => x.id));
  const dialogoFallo = esModeloConDialogo(fallo.id);
  const candidatos = modelosPorPieza()
    .filter(({ id }) => !yaFallaron.has(id) && id !== primeroHoy)
    .map(({ clave, id }) => ({ clave, id, creditos: precio(id, clip, sonido), dialogo: esModeloConDialogo(id) === true }))
    .filter((x) => x.creditos !== null && (!pideDialogo || x.dialogo));
  // mas parecido: primero los que hacen lo mismo con el habla que el que fallo; despues el precio mas cercano; a igual
  // distancia, el mas barato
  const base = costoFallo ?? 0;
  candidatos.sort(
    (a, b) =>
      Number(b.dialogo === Boolean(dialogoFallo)) - Number(a.dialogo === Boolean(dialogoFallo)) ||
      Math.abs(a.creditos - base) - Math.abs(b.creditos - base) ||
      a.creditos - b.creditos
  );
  const parecidos = candidatos.slice(0, CUANTOS).map((x) => {
    const diferencia = costoFallo === null ? null : redondo(x.creditos - costoFallo);
    return {
      modelo: x.clave,
      id: x.id,
      nombre: nombreDeModelo(x.id) || x.id,
      creditos: x.creditos,
      usd: dolares(x.creditos),
      diferencia,
      diferenciaUsd: diferencia === null ? null : dolares(diferencia),
      dialogo: x.dialogo,
    };
  });
  if (!parecidos.length) return null;
  const que = pp.clase === 'broll' ? `el B-roll ${clip.n}` : `la toma ${clip.n}`;
  return {
    archivo,
    n: clip.n,
    clase: pp.clase,
    que,
    segundos: clip.segundos ?? null,
    veces: total,
    // con «Continuar» (sin elegir nada) se vuelve a pedir con este, por este precio
    fallo: { id: fallo.id, nombre: fallo.nombre, veces: fallo.veces, creditos: costoFallo, usd: costoFallo === null ? null : dolares(costoFallo), motivo: fallo.motivo },
    probados: probados.map(({ id, nombre, veces }) => ({ id, nombre, veces })),
    parecidos,
  };
}

/** Las ofertas de un anuncio, en el orden de sus clips. Solo lectura; nunca lanza por datos rotos. */
export function ofertasDelAnuncio(slug) {
  if (!segmentoValido(slug)) return { ofertas: [], veces: VECES_PARA_OFRECER };
  const carpeta = path.join(TEMP, slug);
  const dirVideo = path.join(carpeta, 'video');
  const fallos = leerJSON(path.join(dirVideo, ARCHIVO_FALLOS));
  const m = leerJSON(path.join(carpeta, 'manifiesto.json'));
  if (!fallos?.clips || typeof fallos.clips !== 'object' || !m) return { ofertas: [], veces: VECES_PARA_OFRECER };
  const eleccion = eleccionDelAnuncio(slug);
  const ofertas = [];
  for (const [archivo, clip] of Object.entries(fallos.clips)) {
    try {
      const o = ofertaDelClip(archivo, clip, m, eleccion, dirVideo);
      if (o) ofertas.push(o);
    } catch (e) {
      console.error(`  [modelos-parecidos] ${slug}/${archivo}: ${e?.message || e}`);
    }
  }
  const orden = (o) => (o.clase === 'toma' ? 0 : 1) * 10000 + (Number(o.n) || 0);
  ofertas.sort((a, b) => orden(a) - orden(b));
  return { ofertas, veces: VECES_PARA_OFRECER };
}

class ErrorParecido extends Error {
  constructor(mensaje, status = 409) {
    super(mensaje);
    this.status = status;
  }
}

/**
 * El sí del usuario: `modelo` (clave de "porPieza") para el clip `archivo`, con el precio que vio (`creditos`). Escribe
 * "modelo_video" en esa pieza del manifiesto y lo anota en app/modelos-parecidos.json. No genera ni cobra nada.
 * `enMarcha`: si el anuncio esta corriendo ahora (lo dice el conductor).
 */
export function elegirModeloParecido(slug, { archivo, modelo, creditos } = {}, { enMarcha = false } = {}) {
  if (!segmentoValido(slug)) throw new ErrorParecido('No encuentro ese anuncio.', 404);
  if (enMarcha) throw new ErrorParecido('El anuncio se está haciendo ahora. Espera a que se detenga para cambiar el modelo de un clip.');
  const { ofertas } = ofertasDelAnuncio(slug);
  const oferta = ofertas.find((o) => o.archivo === archivo);
  if (!oferta) throw new ErrorParecido('Ese clip ya no necesita otro modelo (salió, o tiene una tarea esperando en kie.ai).');
  const elegido = oferta.parecidos.find((p) => p.modelo === modelo);
  if (!elegido) throw new ErrorParecido('Ese modelo ya no está entre los parecidos para este clip. Vuelve a mirar las opciones.');
  if (typeof creditos !== 'number' || Math.abs(creditos - elegido.creditos) > 0.001) {
    throw new ErrorParecido(`El precio cambió: ahora ${oferta.que} con ${elegido.nombre} cuesta ${elegido.creditos} créditos. Revísalo y vuelve a elegir.`);
  }
  const carpeta = path.join(TEMP, slug);
  const ruta = path.join(carpeta, 'manifiesto.json');
  const crudo = fs.readFileSync(ruta, 'utf8');
  const m = JSON.parse(crudo.replace(/^﻿/, ''));
  const pp = piezaDe(m, { clase: oferta.clase, n: oferta.n });
  if (!pp) throw new ErrorParecido('No encuentro ese clip en el manifiesto.', 404);
  const antes = pp.pieza.modelo_video ?? null;
  pp.pieza.modelo_video = elegido.modelo;
  const sangria = (/^\uFEFF?\{\r?\n(\s+)"/.exec(crudo) || [])[1] ?? '  ';
  const tmp = `${ruta}.tmp-${process.pid}`;
  fs.writeFileSync(tmp, JSON.stringify(m, null, sangria) + (crudo.endsWith('\n') ? '\n' : ''));
  fs.renameSync(tmp, ruta);
  // para el informe y para saber que lo eligio el usuario (no la app)
  const dirApp = path.join(carpeta, 'app');
  const rutaHistorial = path.join(dirApp, 'modelos-parecidos.json');
  const historial = leerJSON(rutaHistorial);
  const lista = Array.isArray(historial?.elegidos) ? historial.elegidos : [];
  lista.push({ fecha: new Date().toISOString(), archivo, que: oferta.que, fallo: oferta.fallo.id, vecesFallo: oferta.veces, antes, modelo: elegido.id, creditos: elegido.creditos, diferencia: elegido.diferencia });
  fs.mkdirSync(dirApp, { recursive: true });
  fs.writeFileSync(rutaHistorial, JSON.stringify({ elegidos: lista.slice(-50) }, null, 2) + '\n', 'utf8');
  return { ok: true, que: oferta.que, modelo: elegido.id, nombre: elegido.nombre, creditos: elegido.creditos, usd: elegido.usd };
}
