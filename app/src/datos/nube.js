// Estado de la nube para el dueño (NUBE-002, NUBE-010 y NUBE-015, T22): cuándo fue el último respaldo y la última copia en el disco,
// cuánto pesan los datos activos y los avisos que salen de ahí. Solo se pregunta en la nube y solo si quien mira es el dueño:
// en la Mac, en un servidor propio y para el equipo no se pide nada ni se muestra nada.
//
// Cuánto se consulta (consultar no es un gasto, pero tampoco se hace sin necesidad):
//   · una vez al abrir Inicio o Guardado (las dos pantallas comparten la misma lectura);
//   · después, como mucho una cada 10 minutos, y solo con la pestaña visible (useDatos no pregunta con la pestaña oculta);
//   · lo leído hace menos de 5 minutos se reutiliza: ir de Inicio a Guardado y volver no consulta otra vez;
//   · si el servidor pide esperar (429 con Retry-After) no se vuelve a preguntar hasta que pase ese tiempo.
import { ErrorApi, useDatos } from './api.js';
import { entornoDe, useCuenta } from './cuenta.js';
import { fechaCompleta, fechaRelativa } from './formato.js';

export const CADA_MS = 10 * 60 * 1000; // sondeo con la pestaña visible
export const REUSO_MS = 5 * 60 * 1000; // lo leído hace menos que esto no se vuelve a pedir
export const DIAS_SIN_COPIA = 7; // más de 7 días sin copia en el disco: aviso (NUBE-010)
// Más de 700 MB activos: aviso (NUBE-015, D-072). Supabase gratis guarda 1 GB y Kads baja todo lo activo cada vez que enciende.
// Un MB son 1.048.576 bytes. La puerta manda `gb` con tres decimales hacia abajo (700 MB = 0,683 GB), así que 700 MB justos no avisan y 701 sí.
export const MB_AVISO = 700;
export const GB_AVISO = MB_AVISO / 1024;
const DIA = 864e5;
const URL_ESTADO = '/api/nube/estado';

export const TEXTO_SIN_RESPALDO = 'Sin respaldo todavía';
export const TEXTO_SIN_COPIA = 'Todavía no hay copia en tu disco.';
export const AYUDA_COPIA = 'Sigue «La copia semanal a un disco» en la guía de la nube.';

const fechaEn = (v) => {
  const t = typeof v === 'string' ? Date.parse(v) : NaN;
  return Number.isFinite(t) ? t : null;
};

/** Lo que contesta GET /api/nube/estado, ya ordenado. `completo` = vino lo del dueño (el equipo solo recibe `estado`). */
export function normalizarEstado(raw) {
  const r = raw && typeof raw === 'object' ? raw : {};
  const gb = typeof r.gb === 'number' && Number.isFinite(r.gb) && r.gb >= 0 ? r.gb : null;
  return {
    estado: typeof r.estado === 'string' ? r.estado : null,
    completo: 'copiaExterna' in r && 'respaldo' in r,
    respaldo: fechaEn(r.respaldo),
    copia: fechaEn(r.copiaExterna),
    gb,
  };
}

/** Los GB que manda la puerta, en MB para decirlos (0,693 GB -> 710 MB). */
export const megasDe = (gb) => Math.round(gb * 1024);
const numeroMb = (gb) => new Intl.NumberFormat('es', { maximumFractionDigits: 0 }).format(megasDe(gb));

/**
 * Los avisos de Inicio: [{ id: 'copia' | 'peso', texto, ayuda? }]. Sin lo del dueño no hay ninguno.
 * Más de 7 días sin copia (o ninguna copia hecha) y más de 700 MB (690 MB no avisa; 710 MB sí). Una fecha o un peso que no se conoce
 * (null) no inventa un aviso de peso; una copia que nunca se hizo sí avisa.
 */
export function avisosDeLaNube(info, ahora = Date.now()) {
  if (!info?.completo) return [];
  const avisos = [];
  if (info.copia === null) {
    avisos.push({ id: 'copia', texto: 'Todavía no guardas ninguna copia en tu disco.', ayuda: AYUDA_COPIA });
  } else {
    const ms = ahora - info.copia;
    if (ms > DIAS_SIN_COPIA * DIA) {
      const n = Math.floor(ms / DIA);
      avisos.push({
        id: 'copia',
        texto: n > DIAS_SIN_COPIA ? `Hace ${n} días que no guardas una copia en tu disco.` : `Hace más de ${DIAS_SIN_COPIA} días que no guardas una copia en tu disco.`,
        ayuda: AYUDA_COPIA,
      });
    }
  }
  if (info.gb !== null && info.gb > GB_AVISO) {
    avisos.push({
      id: 'peso',
      texto: `Tus datos activos pesan ${numeroMb(info.gb)} MB y el plan gratis de Supabase guarda 1 GB. Kads tarda más en encender y puede quedarse sin lugar: quita lo que ya no uses.`,
    });
  }
  return avisos;
}

/** «12 de diciembre, 10:30 · hace 3 h» (con más de una semana, solo la fecha). null si no hay fecha. */
export function textoDeFecha(t) {
  if (t === null || t === undefined) return null;
  const iso = new Date(t).toISOString();
  const reciente = Date.now() - t < 7 * DIA;
  return reciente ? `${fechaCompleta(iso)} · ${fechaRelativa(iso)}` : fechaCompleta(iso);
}

/** Qué decir cuando el estado no carga: { tipo: 'espera' | 'sql' | 'general', texto? }. */
export function descripcionDelError(error) {
  if (error?.estado === 429) {
    const min = Math.max(1, Math.ceil((Number(error.espera) || 60) / 60));
    return { tipo: 'espera', texto: `Demasiadas consultas. Prueba de nuevo en ${min} ${min === 1 ? 'minuto' : 'minutos'}.` };
  }
  if (error?.datos?.codigo === 'SQL_SIN_PREPARAR' && typeof error.datos.error === 'string') return { tipo: 'sql', texto: error.datos.error };
  return { tipo: 'general' };
}

/**
 * El lector con memoria: `pedir()` hace la consulta de verdad (devuelve { estado, cabeceras, datos } o lanza ErrorApi).
 * Se separa para poder probarlo sin red ni reloj.
 */
export function crearLector({ pedir, ahora = Date.now, reusoMs = REUSO_MS } = {}) {
  let ultimo = null; // { t, datos }
  let noAntesDe = 0; // 429: hasta cuándo esperar
  let esperaTotal = 0;
  return async function leer() {
    const t = ahora();
    if (ultimo && t - ultimo.t < reusoMs) return ultimo.datos;
    if (t < noAntesDe) {
      const e = new ErrorApi('Demasiadas consultas. Prueba de nuevo en un momento.', 429);
      e.espera = Math.ceil((noAntesDe - t) / 1000) || esperaTotal;
      throw e;
    }
    try {
      const datos = await pedir();
      ultimo = { t: ahora(), datos };
      return datos;
    } catch (e) {
      if (e?.estado === 429) {
        esperaTotal = Number(e.espera) > 0 ? Number(e.espera) : 60;
        noAntesDe = ahora() + esperaTotal * 1000;
      }
      throw e;
    }
  };
}

/**
 * Solo el dueño pregunta, así que tiene que venir lo del dueño. Si la puerta no pudo reconocer la sesión contesta como a cualquiera
 * ({estado}, con 200): eso es un fallo que se dice y se reintenta, no una lectura buena que tape los avisos y las fechas.
 */
export function exigirCompleto(datos) {
  if (normalizarEstado(datos).completo) return datos;
  throw new ErrorApi('No pude confirmar tu sesión para leer el estado de la nube.', 503);
}

async function pedirEstado() {
  let r;
  try {
    r = await fetch(URL_ESTADO, { headers: { Accept: 'application/json' }, cache: 'no-store' });
  } catch {
    throw new ErrorApi('No pude conectar con Kads.', 0);
  }
  let datos = null;
  try {
    datos = await r.json();
  } catch {
    datos = null;
  }
  if (!r.ok) {
    const e = new ErrorApi(typeof datos?.error === 'string' ? datos.error : 'No pude leer el estado de la nube.', r.status);
    e.datos = datos;
    const espera = Number.parseInt(r.headers.get('Retry-After') || '', 10);
    if (r.status === 429) e.espera = Number.isFinite(espera) && espera > 0 ? espera : 60;
    throw e;
  }
  return exigirCompleto(datos);
}

const leerEstado = crearLector({ pedir: pedirEstado });

/**
 * El estado de la nube para esta persona.
 *   fase: 'cargando' (todavía no se sabe quién es) | 'fuera' (la Mac o un servidor propio: nada) | 'equipo' (en la nube, sin ser dueño: nada)
 *         | 'leyendo' | 'error' (no cargó y no hay nada anterior que mostrar) | 'listo'
 * Con una lectura anterior buena, un fallo posterior no la esconde: sigue 'listo' con lo último que se supo.
 */
export function useEstadoNube() {
  const cuenta = useCuenta();
  const ent = entornoDe(cuenta);
  const dueno = Boolean(cuenta) && ent.nube && cuenta.rol === 'owner';
  const lectura = useDatos(dueno ? 'nube-estado' : null, leerEstado, { cadaMs: CADA_MS });
  const info = dueno && lectura.datos ? normalizarEstado(lectura.datos) : null;
  let fase;
  if (!cuenta) fase = 'cargando';
  else if (!ent.nube) fase = 'fuera';
  else if (!dueno) fase = 'equipo';
  else if (lectura.datos) fase = info.completo ? 'listo' : 'equipo';
  else if (lectura.error) fase = 'error';
  else fase = 'leyendo';
  return {
    fase,
    info,
    avisos: fase === 'listo' ? avisosDeLaNube(info) : [],
    error: fase === 'error' ? lectura.error : null,
    recargar: lectura.recargar,
  };
}
