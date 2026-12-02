// OFICINA · APROBAR ANTES DE GASTAR (2026-12-02, P0 «validar la acción completa antes de ejecutarla»).
//
// Lo que la coordinadora produce (y cobra) pasa por aquí. Tres reglas:
//   1. La aprobación queda AMARRADA a lo que viste: cuando te dice el costo, se guarda la huella de esa versión del
//      encargo (el guion o el pedido de imágenes) y el costo máximo. Al aprobar se vuelve a calcular: si cambió algo o
//      cuesta más, no produce y te muestra el costo nuevo.
//   2. Un «dale» con VARIOS pendientes no adivina: si el mensaje no nombra uno solo, pide elegir (aunque la IA haya
//      escogido uno). El botón «Dale» manda exactamente cuál (su id y su huella) y no pasa por la IA.
//      (2026-12-02, «Dale» con huella) La huella que viaja con el «Dale» es la de la OFERTA que se mostró: la versión del
//      encargo + su costo máximo + qué otros pendientes había (huellaDeOferta). Si cambió el encargo, el costo o apareció
//      (o se fue) otro pendiente, no coincide: no se produce y la coordinadora vuelve a preguntar con lo de ahora. Un
//      «dale» escrito en el chat se amarra igual a lo que había cuando lo mandaste (enviar() guarda esas huellas).
//   3. NO SE COBRA DOS VECES: antes de arrancar, el encargo queda «aprobando» (en el mismo instante, sin esperas), así un
//      segundo «dale» (repetido, doble toque, la IA que lo pide dos veces) no pasa. Si la app se reinicia a mitad de
//      camino, nunca reintenta sola algo pagado: si la producción ya existía, sigue; si no, vuelve a esperar tu sí.
// Además, cada acción del chat se revisa contra su lista de datos obligatorios antes de hacerla (validarAccion).
//
// Las funciones reciben lo que necesitan (d: leer y guardar el chat, producir, calcular lo actual, ver si hay
// producción) para poder probarlas sin la app: app/herramientas/probar-oficina-aprobaciones.mjs.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { TEMP } from './rutas.js';
import { leerJSON } from './archivos.js';

const ahora = () => new Date().toISOString();
const dinero = (n) => `US$${(Math.round(Number(n) * 100) / 100).toFixed(2)}`;
const MARGEN = 0.001; // redondeo del costo

// quién está aprobando: este proceso (su pid y cuándo arrancó). Otro proceso que lee el mismo chat (una herramienta, una
// prueba) no toca lo que este tiene a medio camino.
export const ESTE_PROCESO = `${process.pid}@${Date.now().toString(36)}`;
const VIEJO_MS = 30 * 60000; // «aprobando» por más de esto: ese arranque ya no sigue en ningún lado
/** ¿El proceso que dejó algo «aprobando» sigue vivo? (el propio, sí; otro, si su pid responde) */
export function sigueVivo(quien) {
  if (!quien) return false;
  if (quien === ESTE_PROCESO) return true;
  const pid = Number(String(quien).split('@')[0]);
  if (!Number.isInteger(pid) || pid <= 0 || pid === process.pid) return false;
  try {
    process.kill(pid, 0);
    return true;
  } catch (e) {
    return e?.code === 'EPERM';
  }
}

// ---------------------------------------------------------------- la huella de una versión

/** JSON con las claves ordenadas (la misma cosa da siempre el mismo texto). */
function estable(x) {
  if (Array.isArray(x)) return `[${x.map(estable).join(',')}]`;
  if (x && typeof x === 'object') return `{${Object.keys(x).sort().map((k) => `${JSON.stringify(k)}:${estable(x[k])}`).join(',')}}`;
  return JSON.stringify(x ?? null);
}
export const huellaDe = (x) => crypto.createHash('sha256').update(estable(x)).digest('hex').slice(0, 16);

// lo que define un anuncio de video que se va a producir (el guion, no lo que la app anota al costado)
const DEL_GUION = ['manifiesto.json', 'app/letras.json', 'app/guion.json', 'cancion/peticion.json'];

/** La versión de un anuncio de video: su guion y lo que pediste (estilo, producto, duración). */
export function huellaDeVideo(slug) {
  const dir = path.join(TEMP, slug);
  const brief = leerJSON(path.join(dir, 'app', 'brief.json')) || {};
  const partes = DEL_GUION.map((f) => {
    try {
      return [f, crypto.createHash('sha256').update(fs.readFileSync(path.join(dir, f))).digest('hex')];
    } catch {
      return [f, null];
    }
  });
  return huellaDe({ partes, estilo: brief.estilo ?? null, productoId: brief.productoId ?? null, duracion: brief.duracion ?? null });
}

/** La versión de un lote de imágenes: su pedido entero (cantidad, formatos, modelo, referencias, textos). */
export const huellaDeLote = (brief) => huellaDe(brief || null);

/**
 * (2026-12-02) El costo de un video en un solo número: costoDelAnuncio da `dolares` como rango { min, max } (a veces un
 * número). Se toma el MÁXIMO, lo más que puede costar (igual que el conector). null si no es un número válido.
 */
export function dolaresMaximos(c) {
  const d = c?.dolares;
  const n = typeof d === 'number' ? d : d && typeof d === 'object' ? Number(d.max) : NaN;
  return Number.isFinite(n) && n >= 0 ? n : null;
}

/**
 * Lo que vale HOY un encargo: { huella, costo } (costo null = no se pudo calcular). Solo lee: no genera ni cobra.
 */
export async function actualDe(e) {
  if (e.tipo === 'imagenes') {
    const lotes = await import('./imagen-ads/lotes.js');
    const { carpetaDe } = await import('./imagen-ads/disco.js');
    const brief = lotes.leerBrief(carpetaDe(e.lote));
    if (!brief) return { huella: null, costo: null };
    const { costoDeImagenAds } = await import('./costo-estimado.js');
    const { costoMaximoDeLaAccion } = await import('./imagen-ads/costo.js');
    const costo = costoMaximoDeLaAccion(await costoDeImagenAds(), brief, null);
    return { huella: huellaDeLote(brief), costo: Number.isFinite(costo) ? costo : null };
  }
  const { costoDelAnuncio } = await import('./costo-estimado.js');
  const c = await costoDelAnuncio(e.slug, { esperarMs: 90000 });
  const costo = c?.disponible ? dolaresMaximos(c) : null;
  return { huella: huellaDeVideo(e.slug), costo };
}

/**
 * La huella de lo que se MOSTRÓ para aprobar: este encargo, su versión, su costo máximo y los otros que esperaban tu sí
 * en ese momento. Cambia si cambia cualquiera de esas cosas.
 */
export function huellaDeOferta(e, encargos = []) {
  const otros = encargos.filter((x) => x.estado === 'espera-si' && x.id !== e.id).map((x) => String(x.id)).sort();
  return huellaDe({ id: e.id, version: e.huella ?? null, costoMax: e.costoMax ?? e.costo ?? null, otros });
}

/** Lo que espera tu sí, como lo ve la pantalla: { id, titulo, costo, huella } (huella = la de la oferta). */
export const pendientesDe = (encargos = []) => encargos.filter((e) => e.estado === 'espera-si').map((e) => ({ id: e.id, titulo: e.titulo, costo: e.costoMax ?? e.costo, huella: huellaDeOferta(e, encargos) }));

/** Las huellas de lo que esperaba tu sí en este momento: { id: huella } (lo que viste al mandar un mensaje). */
export const huellasVistas = (encargos = []) => Object.fromEntries(pendientesDe(encargos).map((p) => [p.id, p.huella]));

/** Lo que la coordinadora contesta cuando el «dale» no coincide con lo de ahora: te vuelve a preguntar. */
export function textoOtraVez(e, encargos = []) {
  const esperando = encargos.filter((x) => x.estado === 'espera-si');
  if (esperando.length > 1) return `Algo cambió desde que lo viste, así que no arranqué nada. ${textoElegir(esperando)}`;
  if (e?.estado === 'espera-si') return `Algo cambió desde que lo viste, así que no lo arranqué. Ahora ${e.titulo} sale ${dinero(e.costoMax ?? e.costo)}. ¿Le doy?`;
  return 'Eso ya no está esperando tu sí, así que no arranqué nada.';
}

/** Los campos que lleva un encargo cuando te dice el costo (la oferta que apruebas). */
export const oferta = ({ huella, costo }) => ({ estado: 'espera-si', huella, costo, costoMax: costo, costoAvisado: ahora() });

// ---------------------------------------------------------------- «dale» con varios pendientes

const normal = (t) =>
  String(t ?? '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[«»"“”'‘’()]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

/** Los pendientes que el mensaje nombra (por su título o su id). */
export function nombrados(texto, pendientes) {
  const t = normal(texto);
  return pendientes.filter((e) => {
    const titulo = normal(e.titulo);
    return (titulo.length >= 4 && t.includes(titulo)) || (e.id && t.includes(normal(e.id)));
  });
}

/**
 * ¿Este mensaje aprueba ESTE pendiente sin dudas? Con uno solo esperando, sí. Con varios, solo si el mensaje nombra
 * ese y ningún otro. -> { ok: true } | { ok: false, texto } (lo que la coordinadora le contesta: que elija).
 */
export function decideElDale({ texto, pendientes, id }) {
  const esperando = (pendientes || []).filter((e) => e.estado === 'espera-si');
  if (esperando.length <= 1) return { ok: true };
  const n = nombrados(texto, esperando);
  if (n.length === 1 && n[0].id === id) return { ok: true };
  return { ok: false, texto: textoElegir(esperando) };
}

export const textoElegir = (esperando) =>
  `Tengo ${esperando.length} cosas esperando tu sí: ${esperando.map((e, i) => `${i + 1}) ${e.titulo} · ${dinero(e.costoMax ?? e.costo)}`).join('; ')}. ¿Cuál produzco? Toca su «Dale» o dímela por su nombre.`;

// ---------------------------------------------------------------- aprobar y producir

/**
 * Aprueba y produce un encargo que espera tu sí. Nunca tira.
 *   d: { leerChat, guardarChat, cambiar(id, cambios), producir(e), actual(e) -> { huella, costo }, hayProduccion(e), registrar(x) }
 *   origen: 'boton' | 'chat' · mensajeId: el mensaje tuyo que lo aprobó · huella: la de la oferta que viste
 *   (huellaDeOferta; el botón la manda y el chat la guarda al recibir tu mensaje) · exigir: sin huella tampoco pasa
 * -> { ok: true, e } | { ok: false, motivo: 'no-existe'|'ya'|'sin-costo'|'cambio'|'precio'|'no-se-pudo'|'error', texto }
 */
export async function aprobar(id, { origen = 'chat', mensajeId = null, huella = null, exigir = false } = {}, d) {
  const c = d.leerChat();
  const e = c.encargos.find((x) => x.id === id);
  if (!e) return { ok: false, motivo: 'no-existe', texto: 'No encuentro eso entre lo que sigo.' };
  if (e.estado === 'aprobando') return { ok: false, motivo: 'ya', texto: `Ya estoy arrancando ${e.titulo}: no lo arranco otra vez.` };
  if (['produciendo', 'listo'].includes(e.estado) || d.hayProduccion(e)) return { ok: false, motivo: 'ya', texto: `${e.titulo} ya se está produciendo: no lo arranco otra vez.` };
  if (e.estado !== 'espera-si') return { ok: false, motivo: 'sin-costo', texto: 'Todavía no te dije el costo de eso.' };
  // (2026-12-02) lo que viste: esta versión, este costo y estos otros pendientes. Si no coincide, vuelve a preguntar.
  const vista = huellaDeOferta(e, c.encargos);
  if ((huella || exigir) && huella !== vista) return { ok: false, motivo: 'cambio', texto: textoOtraVez(e, c.encargos) };
  // la reserva: en este mismo instante (sin esperas entre leer y guardar), así un segundo «dale» ya la encuentra
  Object.assign(e, { estado: 'aprobando', aprobandoDesde: ahora(), aprobandoPor: d.proceso || ESTE_PROCESO });
  d.guardarChat(c);
  const volver = (cambios, r) => {
    d.cambiar(id, { estado: 'espera-si', aprobandoDesde: null, aprobandoPor: null, ...cambios });
    return r;
  };
  try {
    const act = await d.actual(e);
    if (act?.costo == null || !act.huella) return volver({}, { ok: false, motivo: 'no-se-pudo', texto: `No pude confirmar el costo de ${e.titulo} ahora. Dame un momento y me dices otra vez.` });
    const tope = Number(e.costoMax ?? e.costo);
    const cambio = !e.huella || act.huella !== e.huella; // (sin huella: un pendiente de antes de esta versión, se confirma otra vez)
    const subio = !(act.costo <= tope + MARGEN);
    if (cambio || subio) {
      const motivo = cambio ? 'cambio' : 'precio';
      const texto = cambio ? `${e.titulo} cambió desde que te di el costo: ahora sale ${dinero(act.costo)}. ¿Le doy?` : `El precio de ${e.titulo} subió: ahora sale ${dinero(act.costo)} (te había dicho ${dinero(tope)}). ¿Le doy?`;
      return volver(oferta(act), { ok: false, motivo, texto });
    }
    await d.producir({ ...e, costo: tope });
    const aprobacion = { encargoId: id, huella: vista, version: act.huella, costoMax: tope, origen, mensajeId, fecha: ahora() };
    d.cambiar(id, { estado: 'produciendo', aprobado: aprobacion.fecha, aprobandoDesde: null, aprobandoPor: null, aprobacion });
    try {
      d.registrar?.(aprobacion);
    } catch {
      /* el registro no frena la producción */
    }
    return { ok: true, e: { ...e, estado: 'produciendo', aprobacion } };
  } catch (err) {
    // si ya arrancó (el error vino después), no vuelve a esperar: queda produciéndose
    if (d.hayProduccion(e)) {
      d.cambiar(id, { estado: 'produciendo', aprobandoDesde: null, aprobandoPor: null });
      return { ok: true, e };
    }
    return volver({}, { ok: false, motivo: 'error', texto: err?.message || 'No pude arrancarlo.' });
  }
}

/**
 * Lo que quedó «aprobando» porque la app se apagó a mitad de camino (el proceso que lo aprobaba ya no existe).
 * Nunca vuelve a producir solo: con producción ya creada -> sigue «produciendo»; sin ella -> espera tu sí otra vez y
 * te avisa. Lo que este proceso (u otro vivo) está aprobando ahora mismo no se toca. -> [{ id, estado, aviso }]
 */
export function recuperar(d) {
  const c = d.leerChat();
  const hechos = [];
  const vivo = d.vivo || sigueVivo;
  for (const e of c.encargos) {
    if (e.estado !== 'aprobando') continue;
    const reciente = Date.now() - Date.parse(e.aprobandoDesde || 0) < VIEJO_MS;
    if (reciente && vivo(e.aprobandoPor)) continue;
    if (d.hayProduccion(e)) {
      Object.assign(e, { estado: 'produciendo', aprobandoDesde: null, aprobandoPor: null });
      hechos.push({ id: e.id, estado: 'produciendo' });
    } else {
      Object.assign(e, { estado: 'espera-si', aprobandoDesde: null, aprobandoPor: null });
      hechos.push({ id: e.id, estado: 'espera-si', aviso: `La app se reinició justo cuando iba a arrancar ${e.titulo}: no arrancó nada ni se cobró. Si todavía lo quieres, dale otra vez (${dinero(e.costoMax ?? e.costo)}).` });
    }
  }
  if (hechos.length) d.guardarChat(c);
  return hechos;
}

// ---------------------------------------------------------------- el registro de aprobaciones

const REGISTRO = path.join(TEMP, '_oficina', 'aprobaciones.json');
/** Cada aprobación: qué, qué versión, cuánto como máximo, cuándo y con qué mensaje (las últimas 300). */
export function registrar(x, archivo = REGISTRO) {
  const r = leerJSON(archivo);
  const lista = Array.isArray(r?.aprobaciones) ? r.aprobaciones : [];
  lista.push(x);
  fs.mkdirSync(path.dirname(archivo), { recursive: true });
  const tmp = `${archivo}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify({ aprobaciones: lista.slice(-300) }, null, 2));
  fs.renameSync(tmp, archivo);
}

// ---------------------------------------------------------------- cada acción, con lo obligatorio

const texto = (v) => typeof v === 'string' && v.trim().length > 0;
const textoONada = (v) => v === undefined || v === null || typeof v === 'string';
const numeroONada = (v) => v === undefined || v === null || v === '' || Number.isFinite(Number(v));
const listaDeTextos = (v) => Array.isArray(v) && v.length > 0 && v.every(texto);

/** Lo obligatorio de cada acción: [campo, comprobación, qué falta]. */
export const ESQUEMAS = {
  'crear-anuncio': [['productoId', texto, 'el producto'], ['estilo', texto, 'el estilo'], ['cantidad', numeroONada, 'la cantidad (un número)'], ['video', textoONada, 'el video']],
  investigar: [['productoId', texto, 'el producto']],
  recrear: [['slug', texto, 'el anuncio'], ['productoId', texto, 'el producto']],
  cantar: [['slug', texto, 'el anuncio']],
  editar: [['slug', texto, 'el anuncio'], ['pedido', texto, 'qué cambiar']],
  seguir: [['slug', texto, 'el anuncio']],
  producir: [['id', texto, 'qué producir']],
  imagenes: [['productoId', texto, 'el producto'], ['cantidad', numeroONada, 'la cantidad (un número)'], ['referencia', textoONada, 'la referencia']],
  cancelar: [['id', texto, 'qué cancelar']],
  landing: [['url', texto, 'la dirección de la landing']],
  'subir-landing': [['landing', texto, 'la landing'], ['tienda', texto, 'la tienda']],
  shopify: [['pedido', texto, 'qué cambiar en la tienda'], ['tienda', (v, a) => texto(v) || listaDeTextos(a.tiendas), 'la tienda']],
  'copiar-tienda': [['origen', texto, 'la tienda de origen'], ['destinos', (v) => v === 'todas' || texto(v) || listaDeTextos(v), 'las tiendas de destino'], ['que', (v) => ['partes', 'tema', 'producto'].includes(v), 'qué copiar (partes, tema o producto)']],
  regla: [['texto', texto, 'la regla']],
};

/** null si la acción está completa; si no, qué le falta (en palabras). */
export function validarAccion(a) {
  if (!a || typeof a !== 'object' || Array.isArray(a)) return 'la acción vino vacía';
  const esquema = ESQUEMAS[a.tipo];
  if (!esquema) return `no sé hacer «${String(a.tipo ?? '').slice(0, 40) || 'sin tipo'}»`;
  const faltan = esquema.filter(([campo, ok]) => !ok(a[campo], a)).map(([, , que]) => que);
  return faltan.length ? `falta ${faltan.join(', ')}` : null;
}
