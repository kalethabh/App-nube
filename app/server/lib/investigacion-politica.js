// REGLAS DE LA INVESTIGACIÓN (2026-12-02, encargo E8): cuánto cuesta, cuándo sigue vigente y qué evidencia deja.
//
//   · Costo: la competencia (TrendTrack) gasta créditos del usuario. Nunca se lanza sin que él confirme el estimado.
//   · Vigencia: una investigación de menos de N días (30 por defecto, cambiable por producto) del mismo producto y país
//     se reutiliza; rehacerla es un botón explícito («Actualizar investigación»).
//   · Evidencia: `hallazgos[]` (dolores, deseos, objeciones y frases textuales del cliente), cada uno con fuente y
//     fecha. Lo que no tiene fuente o fecha queda como «hipotesis». La lee AG-copy con `evidenciaDe`.
//
// Todo lo de aquí es puro (no llama a TrendTrack ni a la IA); lo prueban probar-investigacion-costo.mjs.
import path from 'node:path';
import { leerJSON } from './archivos.js';
import { PRODUCTOS, escribirJSON, idValido } from './productos.js';

export const VIGENCIA_DIAS = 30;
export const VIGENCIA_MAX = 365;
/** Créditos de TrendTrack de una investigación completa de la competencia (lo que ya decía la pantalla: 450 a 650). */
export const CREDITOS = { min: 450, max: 650 };
export const PAIS_POR_DEFECTO = 'Colombia';
const DIA = 24 * 3600 * 1000;

// ---------------------------------------------------------------- costo

/** El estimado que se le muestra al usuario antes de confirmar. */
export function estimarCreditos({ brandtracker = false } = {}) {
  return {
    min: CREDITOS.min,
    max: CREDITOS.max,
    brandtracker: Boolean(brandtracker),
    texto: `Entre ${CREDITOS.min} y ${CREDITOS.max} créditos de TrendTrack${brandtracker ? ', más lo que cueste agregar la marca a tu brandtracker' : ''}.`,
  };
}

// ---------------------------------------------------------------- vigencia

const rutaPolitica = (id) => path.join(PRODUCTOS, id, 'investigacion', 'politica.json');

/** Los días que dura vigente una investigación de este producto (1 a 365; sin cambio, 30). */
export function leerVigenciaDias(id) {
  if (!idValido(id)) return VIGENCIA_DIAS;
  const n = Number(leerJSON(rutaPolitica(id))?.vigenciaDias);
  return Number.isInteger(n) && n >= 1 && n <= VIGENCIA_MAX ? n : VIGENCIA_DIAS;
}

/** Cambia esos días (1 a 365). Devuelve el valor guardado. */
export function guardarVigenciaDias(id, dias) {
  const n = Math.round(Number(dias));
  if (!idValido(id) || !Number.isFinite(n) || n < 1 || n > VIGENCIA_MAX) {
    const e = new Error(`Los días de vigencia van de 1 a ${VIGENCIA_MAX}.`);
    e.status = 400;
    throw e;
  }
  escribirJSON(rutaPolitica(id), { vigenciaDias: n });
  return n;
}

const limpioPais = (p) => String(p || '').trim().toLocaleLowerCase('es').normalize('NFD').replace(/[̀-ͯ]/g, '') || PAIS_POR_DEFECTO.toLowerCase();
export const mismoPais = (a, b) => limpioPais(a) === limpioPais(b);

/** ¿Sigue vigente? `fin` es la fecha en que terminó (ISO); `pais` el de la investigación hecha; `pedido`, el que se pide.
 *  -> { hay, vigente, mismoPais, edadDias, dias, fecha } */
export function vigencia({ fin, pais, pedido, dias = VIGENCIA_DIAS, ahora = Date.now() } = {}) {
  const t = fin ? Date.parse(fin) : NaN;
  if (!Number.isFinite(t)) return { hay: false, vigente: false, mismoPais: false, edadDias: null, dias, fecha: null };
  const edadDias = Math.max(0, Math.floor((ahora - t) / DIA));
  const igual = mismoPais(pais, pedido);
  return { hay: true, vigente: edadDias < dias && igual, mismoPais: igual, edadDias, dias, fecha: new Date(t).toISOString() };
}

// ---------------------------------------------------------------- evidencia para copy

export const TIPOS_HALLAZGO = ['dolor', 'deseo', 'objecion', 'frase'];
const PREFIJO = { dolor: 'D', deseo: 'S', objecion: 'O', frase: 'F' };
const FECHA = /^\d{4}-\d{2}-\d{2}$/;
const txt = (v, n) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, n);
const fechaIso = (v) => {
  const s = txt(v, 40);
  if (FECHA.test(s) && Number.isFinite(Date.parse(s))) return s;
  const t = Date.parse(s);
  return Number.isFinite(t) ? new Date(t).toISOString().slice(0, 10) : '';
};

/** (AG-investigacion, 2026-12-02) Una fuente de más de 2 años ya no cuenta como respaldo: queda como hipótesis.
 *  Valor por defecto mientras el usuario no diga otro (pregunta 2 del hilo «AG-investigacion»). */
export const ANTIGUEDAD_MAX_DIAS = 730;

/** ¿Esta fecha (AAAA-MM-DD) es demasiado vieja para respaldar algo? Una fecha del futuro tampoco vale. */
export function fechaVencida(fecha, ahora = Date.now()) {
  const t = Date.parse(fecha);
  if (!Number.isFinite(t)) return true;
  return t > ahora + DIA || ahora - t > ANTIGUEDAD_MAX_DIAS * DIA;
}

/** Fuente, fecha y estado de cualquier afirmación: sin fuente, sin fecha o con fecha vencida, es «hipotesis». */
export function respaldoDe(x, ahora = Date.now()) {
  const fuente = txt(x?.fuente, 300);
  const fecha = fechaIso(x?.fecha);
  const respaldado = Boolean(fuente) && Boolean(fecha) && !fechaVencida(fecha, ahora) && x?.estado !== 'hipotesis';
  return { fuente, fecha, estado: respaldado ? 'respaldado' : 'hipotesis' };
}

/** Limpia un hallazgo. Sin fuente, sin fecha o con una fuente de más de 2 años, es «hipotesis» (nunca se presenta
 *  como hecho). `prioridad` (1 = el más fuerte) es opcional y solo la usan los dolores. */
export function limpiarHallazgo(h, indice = 0, ahora = Date.now()) {
  const tipo = TIPOS_HALLAZGO.includes(h?.tipo) ? h.tipo : null;
  const texto = txt(h?.texto, 400);
  if (!tipo || !texto) return null;
  const r = respaldoDe(h, ahora);
  const prioridad = Number(h?.prioridad);
  const votos = h?.votos == null || h.votos === '' ? NaN : Number(h.votos);
  return {
    id: txt(h?.id, 12) || `${PREFIJO[tipo]}${indice + 1}`,
    tipo,
    texto,
    ...r,
    ...(Number.isInteger(prioridad) && prioridad >= 1 && prioridad <= 50 ? { prioridad } : {}),
    // (2026-12-04) los votos de Reddit cuando el hallazgo sale de un hilo leído con Apify (la app los sella)
    ...(Number.isInteger(votos) && h?.fuente && /reddit\.com/i.test(String(h.fuente)) ? { votos } : {}),
  };
}

const separar = (hallazgos) => ({
  hallazgos,
  dolores: hallazgos.filter((h) => h.tipo === 'dolor'),
  deseos: hallazgos.filter((h) => h.tipo === 'deseo'),
  objeciones: hallazgos.filter((h) => h.tipo === 'objecion'),
  frases: hallazgos.filter((h) => h.tipo === 'frase'),
});

/** La evidencia de una investigación, separada y normalizada. Las viejas (sin `hallazgos`) arman un respaldo desde
 *  las claves de la portada, todo como hipótesis. */
export function evidenciaDe(inv) {
  if (!inv) return null;
  const crudos = Array.isArray(inv.hallazgos) ? inv.hallazgos : null;
  if (crudos) {
    const porTipo = {};
    const l = crudos.map((h) => {
      const t = TIPOS_HALLAZGO.includes(h?.tipo) ? h.tipo : null;
      if (t) porTipo[t] = (porTipo[t] || 0) + 1;
      return limpiarHallazgo(h, (porTipo[t] || 1) - 1);
    });
    return { ...separar(l.filter(Boolean)), origen: 'investigacion' };
  }
  const respaldo = [
    ...(inv.claves?.deseo_central ? [{ tipo: 'deseo', texto: inv.claves.deseo_central }] : []),
    ...((inv.claves?.puntos_dolor || []).map((t) => ({ tipo: 'dolor', texto: t }))),
  ];
  const porTipo = {};
  const l = respaldo.map((h) => limpiarHallazgo({ ...h, estado: 'hipotesis' }, (porTipo[h.tipo] = (porTipo[h.tipo] || 0) + 1) - 1));
  return { ...separar(l.filter(Boolean)), origen: 'respaldo' };
}

export const MIN_HALLAZGOS = { dolor: 4, deseo: 3, objecion: 3, frase: 5 };
export const MIN_FRASES_RESPALDADAS = 3;

/** Lo que le falta a `hallazgos` (se exige en las investigaciones NUEVAS; las viejas se siguen viendo). */
export function erroresEvidencia(inv) {
  if (!Array.isArray(inv?.hallazgos)) return ['Falta "hallazgos" en la raíz del JSON: dolores, deseos, objeciones y frases textuales del cliente, cada uno con fuente y fecha (parte 3c de la tarea).'];
  const errores = [];
  const ev = evidenciaDe(inv);
  const nombre = { dolor: 'dolores', deseo: 'deseos', objecion: 'objeciones', frase: 'frases textuales' };
  for (const t of TIPOS_HALLAZGO) {
    const n = ev.hallazgos.filter((h) => h.tipo === t).length;
    if (n < MIN_HALLAZGOS[t]) errores.push(`"hallazgos": van al menos ${MIN_HALLAZGOS[t]} ${nombre[t]} (hay ${n}).`);
  }
  const respaldadas = ev.frases.filter((h) => h.estado === 'respaldado').length;
  if (respaldadas < MIN_FRASES_RESPALDADAS) errores.push(`"hallazgos": al menos ${MIN_FRASES_RESPALDADAS} frases textuales con "fuente" (url) y "fecha" (AAAA-MM-DD) de los últimos 2 años (hay ${respaldadas}). Lo que no tiene fuente va como hipótesis, no como frase del cliente.`);
  const ids = ev.hallazgos.map((h) => h.id);
  if (new Set(ids).size !== ids.length) errores.push('"hallazgos": cada "id" es único (D1, D2, S1, O1, F1…).');
  const sinTipo = (inv.hallazgos || []).length - ev.hallazgos.length;
  if (sinTipo > 0) errores.push(`"hallazgos": ${sinTipo} sin "tipo" válido (dolor, deseo, objecion o frase) o sin "texto".`);
  return errores.slice(0, 8);
}
