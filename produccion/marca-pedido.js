// La MARCA de un pedido de pago (requisito NUBE-005, tarea T14): un corte del motor nunca hace pagar dos veces una
// imagen o un clip.
//
// Vive junto al archivo de salida, en el mismo "<destino>.kie-pendiente.json" que kie-client.js ya usaba, y tiene dos
// formas (masterplan/datos.md, "Marca de un pedido de pago"):
//
//   { huella, intento }   se IBA a pedir (todavia no hay numero de tarea). Al volver de un corte: «Por revisar».
//   { huella, taskId }    el proveedor la acepto: se retoma por su numero (lo de siempre).
//   (no existe)           no se pidio, o ya termino: se puede pedir.
//
// SOLO EN LA NUBE (KADS_NUBE=1; decision D-068). En la Mac, Windows y servidores propios no se escribe ninguna marca sin
// numero ni existe POR_REVISAR: el comportamiento es el de siempre (reintentos, cascada y repetir a mano).
//
// Quien llama escribe primero la marca con `anotarIntento` y SOLO despues crea la tarea. En la nube el disco es temporal (si
// el motor muere, lo que no se respaldo se pierde), asi que antes de pedir se espera a que el respaldo sea posterior a la
// marca: el supervisor (deploy/nube/motor.mjs) deja en un archivo FUERA de lo respaldado la hora hasta la que "todo lo
// escrito antes ya esta en la ultima version" (informe().cubreDesde de estado.mjs) y este proceso la lee. Si no pasa en
// 30 segundos, no se pide nada.
//
// Una sola fase en el disco: la marca existe desde ANTES de la espera. Si el proceso muere durante esa espera, al volver
// (con el disco restaurado) no se puede saber si ya alcanzo a pedir: queda «Por revisar». Distinguir "esperando" de "mandado"
// exigiria respaldar tambien ese segundo paso antes de pedir (otra espera de un ciclo de respaldo, unos 5 s por pedido);
// se prefiere la falsa alarma ocasional: pagar dos veces es peor.
//
// La marca se crea de forma EXCLUSIVA (enlace duro, falla si ya existe): dos procesos que pidan la misma pieza a la vez nunca
// salen los dos.
//
// Sin dependencias del resto del motor: lo importan kie-client.js y las pruebas.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

export const POR_REVISAR = 'POR_REVISAR';
export const MARCA_SIN_RESPALDO = 'MARCA_SIN_RESPALDO';

/**
 * Cuanto se espera en la nube a que el respaldo cubra la marca. Objeto exportado y mutable solo para que las pruebas lo
 * acorten; en produccion siempre vale 30 s (NUBE-005).
 */
export const ESPERA_RESPALDO = { maxMs: 30000, cadaMs: 250 };

const dormir = (ms) => new Promise((r) => setTimeout(r, ms));

/** El archivo de la marca de un destino. */
export const rutaMarca = (rutaDestino) => `${rutaDestino}.kie-pendiente.json`;

/** En la nube (el supervisor pone KADS_NUBE=1 al arrancar la app) hay que esperar al respaldo; en la Mac no. */
export const enNube = () => process.env.KADS_NUBE === '1';

// ---------------------------------------------------------------- leer y escribir

/** La marca de ese archivo (cualquiera de las dos formas), o null si no hay o no se entiende. */
export function leerMarca(archivo) {
  try {
    const m = JSON.parse(fs.readFileSync(archivo, 'utf8'));
    return m && typeof m === 'object' && !Array.isArray(m) && m.huella ? m : null;
  } catch {
    return null;
  }
}

/** true si es una marca de «se iba a pedir»: hay intento y todavia no hay numero de tarea. */
export const esMarcaSinNumero = (m) => Boolean(m && typeof m === 'object' && m.intento && !(typeof m.taskId === 'string' && m.taskId));

/** Escritura atomica: primero a un temporal y despues rename, para que un corte no deje un JSON a medias. Lanza si falla. */
export function escribirMarcaAtomica(archivo, datos) {
  const texto = JSON.stringify(datos, null, 2);
  fs.mkdirSync(path.dirname(archivo), { recursive: true });
  const temporal = `${archivo}.parcial`;
  fs.writeFileSync(temporal, texto);
  try {
    fs.renameSync(temporal, archivo);
  } catch (e) {
    // Windows: el destino puede estar tomado un instante. Se escribe directo (no atomico, pero el JSON es chico).
    try {
      fs.writeFileSync(archivo, texto);
      fs.rmSync(temporal, { force: true });
    } catch {
      fs.rmSync(temporal, { force: true });
      throw e;
    }
  }
}

function leerTexto(archivo) {
  try {
    return fs.readFileSync(archivo, 'utf8');
  } catch {
    return null;
  }
}

/**
 * Crea la marca SOLO si no existe (devuelve false si ya existia). Se escribe completa a un temporal y se enlaza al nombre
 * final: nadie ve un archivo a medias y el enlace falla si el nombre ya esta tomado, aunque dos procesos lo intenten a la vez.
 */
function crearExclusiva(archivo, datos) {
  const texto = JSON.stringify(datos, null, 2);
  fs.mkdirSync(path.dirname(archivo), { recursive: true });
  const temporal = `${archivo}.${datos.intento.id}.parcial`;
  fs.writeFileSync(temporal, texto);
  try {
    fs.linkSync(temporal, archivo);
    return true;
  } catch (e) {
    if (e.code === 'EEXIST') return false;
    if (!['EPERM', 'ENOSYS', 'ENOTSUP', 'EXDEV', 'EMLINK'].includes(e.code)) throw e;
    // Un sistema de archivos sin enlaces duros: creacion exclusiva directa (no atomica en el contenido, pero si en el nombre).
    try {
      fs.writeFileSync(archivo, texto, { flag: 'wx' });
      return true;
    } catch (x) {
      if (x.code === 'EEXIST') return false;
      throw x;
    }
  } finally {
    fs.rmSync(temporal, { force: true });
  }
}

/** Borra la marca (con reintentos: en Windows el archivo puede estar tomado un instante). */
export function borrarMarca(archivo) {
  for (let i = 0; i < 5; i++) {
    try {
      fs.rmSync(archivo, { force: true });
      return;
    } catch {
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 100 * (i + 1));
    }
  }
}

// ---------------------------------------------------------------- la hora del respaldo (solo en la nube)

/**
 * La hora (ms) hasta la que el respaldo ya cubre lo escrito, segun el archivo que deja el supervisor
 * (KADS_RESPALDO_HORA). null si no hay archivo, no se entiende o no hay ninguna hora todavia.
 */
export function horaCubierta() {
  const archivo = process.env.KADS_RESPALDO_HORA;
  if (!archivo) return null;
  try {
    const n = Number(JSON.parse(fs.readFileSync(archivo, 'utf8'))?.cubreDesde);
    return Number.isFinite(n) && n > 0 ? n : null;
  } catch {
    return null;
  }
}

function errorSinRespaldo(maxMs, hayHora) {
  const err = new Error(
    `No se pidio nada: la marca de este pedido no quedo respaldada en la nube en ${Math.round(maxMs / 1000)} segundos` +
      `${hayHora ? ' (el respaldo no avanzo)' : ' (el respaldo no esta reportando su hora)'}.\n` +
      '  No se cobro nada. Vuelve a intentarlo en un momento; si se repite, revisa el estado del respaldo en la nube.'
  );
  return Object.assign(err, {
    codigo: MARCA_SIN_RESPALDO,
    marcaSinRespaldo: true,
    noSeCobro: true, // para quien llama: el intento se puede devolver, no se gasto nada
  });
}

/** true si el error es "la marca no se respaldo a tiempo y no se pidio nada". */
export const esSinRespaldo = (e) => Boolean(e?.marcaSinRespaldo);

/**
 * Espera a que el respaldo cubra lo escrito hasta `escritaEn`. Devuelve los ms que espero. Lanza MARCA_SIN_RESPALDO si en
 * `maxMs` no pasa. `hora` y `reloj` se pueden cambiar solo en pruebas.
 */
export async function esperarRespaldo(escritaEn, { maxMs = ESPERA_RESPALDO.maxMs, cadaMs = ESPERA_RESPALDO.cadaMs, hora = horaCubierta } = {}) {
  const desde = Date.now();
  let vista = null;
  for (;;) {
    vista = hora();
    if (vista !== null && vista > escritaEn) return Date.now() - desde;
    if (Date.now() - desde >= maxMs) throw errorSinRespaldo(maxMs, vista !== null);
    await dormir(cadaMs);
  }
}

// ---------------------------------------------------------------- antes de pedir

/**
 * Antes de crear una tarea que se cobra: deja `{ huella, intento }` en el disco y, en la nube, espera a que el respaldo la
 * cubra. Devuelve { id, esperadoMs, nube }. Si no se pudo escribir o la nube no la respaldo a tiempo, LANZA y no se debe
 * pedir nada (MARCA_SIN_RESPALDO borra la marca: no se pidio, no hay nada que revisar).
 */
export async function anotarIntento({ archivo, huella, modelo = null }) {
  // Fuera de la nube no hay marca sin numero (D-068): nada que escribir ni que esperar.
  if (!enNube()) return { id: null, esperadoMs: 0, nube: false, escrita: false };
  const id = crypto.randomUUID();
  const creado = new Date().toISOString();
  const rutaDestino = archivo.replace(/\.kie-pendiente\.json$/, '');
  const datos = { huella, modelo, creado, intento: { id, creado, pid: process.pid } };
  const sinMarca = (e) =>
    Object.assign(new Error(`No se pidio nada: no pude anotar el pedido en ${path.basename(archivo)} (${e.message}). No se cobro nada.`), {
      codigo: MARCA_SIN_RESPALDO,
      marcaSinRespaldo: true,
      noSeCobro: true,
      causa: e,
    });
  // Sin ningun await entre mirar y crear: la creacion es exclusiva (falla si el archivo ya existe), asi que dos procesos que
  // piden la misma pieza a la vez no salen los dos: el que pierde ve la marca del otro y queda «Por revisar».
  for (let vuelta = 0; ; vuelta++) {
    let creada;
    try {
      creada = crearExclusiva(archivo, datos);
    } catch (e) {
      throw sinMarca(e);
    }
    if (creada) break;
    const texto = leerTexto(archivo);
    if (texto === null) continue; // desaparecio entre medias: se intenta de nuevo
    const previa = leerMarca(archivo);
    // Ya hay una marca de ESTE mismo pedido (sin numero, o con numero de otro proceso en marcha): no se pide otra.
    if (previa && previa.huella === huella) throw errorPorRevisar(rutaDestino, previa);
    if (vuelta >= 4) throw sinMarca(new Error('el archivo de la marca cambia sin parar'));
    // Una marca vieja de OTRO pedido (o ilegible): se aparta con un rename (atomico) y se comprueba que era esa; si por
    // casualidad era una marca nueva de otro proceso, se devuelve a su sitio.
    const aparte = `${archivo}.${id}.vieja`;
    try {
      fs.renameSync(archivo, aparte);
    } catch (e) {
      if (e.code === 'ENOENT') continue;
      throw sinMarca(e);
    }
    if (leerTexto(aparte) !== texto) {
      try {
        fs.linkSync(aparte, archivo);
      } catch {
        // otro proceso ya puso una: se vuelve a mirar abajo
      }
    }
    fs.rmSync(aparte, { force: true });
  }
  const escritaEn = Date.now(); // despues de escribirla: el respaldo debe empezar DESPUES de este instante
  try {
    const esperadoMs = await esperarRespaldo(escritaEn);
    return { id, esperadoMs, nube: true, escrita: true };
  } catch (e) {
    quitarIntento(archivo, id);
    throw e;
  }
}

/** Borra la marca solo si sigue siendo la de ese intento (no pisa una marca mas nueva). */
export function quitarIntento(archivo, id) {
  const m = leerMarca(archivo);
  if (m && esMarcaSinNumero(m) && m.intento?.id === id) borrarMarca(archivo);
}

// ---------------------------------------------------------------- al volver: «Por revisar»

/**
 * El error de una marca sin numero encontrada al volver de un corte. Forma EXACTA (la pantalla la lee):
 *   e.codigo       'POR_REVISAR'
 *   e.porRevisar   true
 *   e.message      texto claro en español, para mostrar tal cual
 *   e.rutaDestino  el archivo que se iba a generar
 *   e.rutaMarca    el archivo de la marca
 *   e.huella, e.modelo, e.desde (ISO: cuando se anoto el intento), e.intentoId
 *   e.creacionIncierta  true: los llamadores que ya cortan sus cascadas por una creacion incierta (generar-imagenes.js,
 *                       generar-videos.js) tambien cortan esta, sin pedir otra.
 *   e.sinResultado  true
 * El error de MARCA_SIN_RESPALDO (la nube no respaldo la marca en 30 s y no se pidio nada) trae: e.codigo, e.marcaSinRespaldo,
 * e.noSeCobro = true y un mensaje que empieza por «No se pidio nada».
 */
export function errorPorRevisar(rutaDestino, marca) {
  const archivo = rutaMarca(rutaDestino);
  const nombre = path.basename(rutaDestino);
  const err = new Error(
    `${nombre} quedo «Por revisar»: el motor se corto justo al pedirla y no se sabe si kie.ai alcanzo a crear la tarea (y cobrarla). ` +
      'No se pidio otra, para no pagar dos veces.\n' +
      '  Mira en el historial de kie.ai si aparece. Mientras una persona no decida repetirla, esta pieza no se vuelve a pedir.'
  );
  return Object.assign(err, {
    codigo: POR_REVISAR,
    porRevisar: true,
    creacionIncierta: true,
    sinResultado: true,
    rutaDestino,
    rutaMarca: archivo,
    huella: marca?.huella ?? null,
    modelo: marca?.modelo ?? null,
    desde: marca?.intento?.creado ?? marca?.creado ?? null,
    intentoId: marca?.intento?.id ?? null,
  });
}

/** true si el error es el de una marca «Por revisar». */
export const esPorRevisar = (e) => Boolean(e?.porRevisar) || e?.codigo === POR_REVISAR;

/**
 * Como esta ese destino: null (sin marca), { estado: 'por-revisar', ... } (marca sin numero) o { estado: 'aceptado', taskId, ... }
 * (el proveedor la acepto; se retoma sola). Para que la pantalla muestre una lista sin tocar nada.
 */
export function estadoDeMarca(rutaDestino) {
  const archivo = rutaMarca(rutaDestino);
  const m = leerMarca(archivo);
  if (!m) return null;
  const comun = { rutaDestino, rutaMarca: archivo, huella: m.huella, modelo: m.modelo ?? null };
  if (esMarcaSinNumero(m)) return { estado: 'por-revisar', ...comun, desde: m.intento?.creado ?? m.creado ?? null, intentoId: m.intento?.id ?? null };
  if (typeof m.taskId === 'string' && m.taskId) return { estado: 'aceptado', ...comun, taskId: m.taskId, desde: m.creado ?? null };
  return null;
}

/** Las marcas «Por revisar» de una carpeta (sin entrar en subcarpetas): [{ rutaDestino, ... }]. */
export function buscarPorRevisar(carpeta) {
  let nombres = [];
  try {
    nombres = fs.readdirSync(carpeta);
  } catch {
    return [];
  }
  const salida = [];
  for (const n of nombres) {
    if (!n.endsWith('.kie-pendiente.json')) continue;
    const e = estadoDeMarca(path.join(carpeta, n.slice(0, -'.kie-pendiente.json'.length)));
    if (e?.estado === 'por-revisar') salida.push(e);
  }
  return salida;
}

/**
 * Resolver un «Por revisar»: OLVIDAR la marca, para que el proximo intento pueda pedir otra vez (y cobrar otra vez, si la
 * primera si se creo). Solo con una orden explicita de una persona: { orden: 'olvidar' }. Nunca se llama sola.
 *
 *   olvidarMarca(rutaDestino, { orden: 'olvidar', huella?, intentoId? })
 *     -> { olvidada: true, huella, modelo, desde }
 *     -> { olvidada: false, motivo: 'sin-marca' | 'tiene-numero' | 'otra-marca' }   (no se toco nada)
 *   Sin la orden lanza un Error con codigo ORDEN_FALTANTE. `huella` / `intentoId` (opcionales) deben coincidir con la marca
 *   que la persona vio: si el archivo cambio entre tanto, no se borra nada ('otra-marca').
 */
export function olvidarMarca(rutaDestino, { orden = null, huella = null, intentoId = null } = {}) {
  if (orden !== 'olvidar') {
    throw Object.assign(new Error("olvidarMarca solo se ejecuta con una orden explicita: { orden: 'olvidar' }."), { codigo: 'ORDEN_FALTANTE' });
  }
  const archivo = rutaMarca(rutaDestino);
  const m = leerMarca(archivo);
  if (!m) return { olvidada: false, motivo: 'sin-marca' };
  if (!esMarcaSinNumero(m)) return { olvidada: false, motivo: 'tiene-numero' };
  if ((huella && m.huella !== huella) || (intentoId && m.intento?.id !== intentoId)) return { olvidada: false, motivo: 'otra-marca' };
  borrarMarca(archivo);
  console.log(`  ..  ${path.basename(rutaDestino)}: la marca «Por revisar» (${m.intento?.id || 'sin id'}) se olvido por orden explicita; el proximo pedido puede cobrar otra vez`);
  return { olvidada: true, huella: m.huella, modelo: m.modelo ?? null, desde: m.intento?.creado ?? m.creado ?? null };
}
