// Cuantas veces fallo cada modelo de video en cada clip de un anuncio, sumando
// las corridas: video/fallos-modelos.json. Lo escribe generar-videos.js al
// terminar cada corrida (bien o mal) y lo lee la app (lib/modelos-parecidos.js)
// para ofrecer, cuando un modelo fallo varias veces en un clip, dos modelos
// parecidos con su diferencia de precio. Aqui no se cambia ningun modelo ni se
// pide nada a kie: solo se anota.
//
//   { actualizado: ISO,
//     clips: { "<archivo del clip>": {
//       id, n, clase, tipo, descripcion, segundos, conFinal, referencias,
//       modelos: { "<id de kie>": { veces, clase, motivo, ultimo: ISO } } } } }
//
// Solo cuentan los pedidos que kie recibio y dijo que fallaron (no cobran). Lo
// que sigue en kie, lo pagado sin bajar y la creacion incierta no son fallos
// del modelo y no se anotan, ni la clave, el saldo o el limite de velocidad de kie. Un clip que sale bien se borra del
// archivo; uno cuya ultima creacion se perdio queda con "incierta" (la app no ofrece pedir otro).
import fs from 'node:fs';
import path from 'node:path';

export const ARCHIVO_FALLOS = 'fallos-modelos.json';

const leer = (ruta) => {
  try {
    const d = JSON.parse(fs.readFileSync(ruta, 'utf8'));
    return d && typeof d === 'object' && d.clips && typeof d.clips === 'object' ? d : { clips: {} };
  } catch {
    return { clips: {} };
  }
};

/** Lo anotado de un anuncio (dirVideo = temp/<slug>/video). Nunca lanza. */
export const leerFallosModelos = (dirVideo) => leer(path.join(dirVideo, ARCHIVO_FALLOS));

// Lo que no es culpa del modelo (otro modelo fallaria igual): la clave, el saldo, el limite de velocidad de kie.
const NO_ES_DEL_MODELO = /\b(401|402|429)\b|too many requests|rate.?limit|insufficient|not enough (credits?|balance)|saldo|api.?key|unauthori[sz]ed|IP whitelist/i;

/**
 * Un pedido fallido de esta corrida, en memoria (se guarda todo junto al final
 * con guardarFallosModelos). `corrida` es un Map que vive en el ctx del motor.
 */
export function anotarFalloDeModelo(corrida, trabajo, modelo, error, clase = null) {
  if (!corrida || !trabajo?.archivo || !modelo) return;
  if (NO_ES_DEL_MODELO.test(`${error?.failCode ?? ''} ${error?.failMsg ?? ''} ${error?.message ?? error ?? ''}`)) return;
  let c = corrida.get(trabajo.archivo);
  if (!c) {
    c = {
      id: trabajo.id ?? null,
      n: trabajo.n ?? null,
      clase: trabajo.clase ?? null,
      tipo: trabajo.tipo ?? null,
      descripcion: trabajo.descripcion ?? null,
      segundos: trabajo.segundos ?? null,
      conFinal: Boolean(trabajo.imagenFinal),
      referencias: Array.isArray(trabajo.rutasReferencias) || trabajo.tipo === 'R' || trabajo.clase === 'gancho',
      ...(trabajo.rol ? { rol: trabajo.rol } : {}),
      modelos: {},
    };
    corrida.set(trabajo.archivo, c);
  }
  const m = (c.modelos[modelo] ||= { veces: 0 });
  m.veces += 1;
  m.clase = clase;
  m.motivo = String(error?.failMsg || error?.message || error || '').split(/\r?\n/)[0].slice(0, 240) || null;
  m.ultimo = new Date().toISOString();
}

/**
 * Al final de una corrida: suma lo de esta corrida a lo anotado antes y borra
 * los clips que salieron (`hechos`: archivos de los clips generados). Si no
 * queda nada, borra el archivo. Nunca lanza: anotar no puede frenar al motor.
 */
export function guardarFallosModelos(dirVideo, corrida, hechos = [], inciertos = []) {
  try {
    const ruta = path.join(dirVideo, ARCHIVO_FALLOS);
    const d = leer(ruta);
    for (const [archivo, c] of corrida || []) {
      const antes = d.clips[archivo];
      const modelos = { ...(antes?.modelos || {}) };
      for (const [id, m] of Object.entries(c.modelos)) {
        modelos[id] = { ...m, veces: (Number(modelos[id]?.veces) || 0) + m.veces };
      }
      d.clips[archivo] = { ...c, modelos };
    }
    // la creacion se perdio (kie pudo crearla y cobrarla): mientras sea asi, la app no ofrece pedir otra
    for (const archivo of inciertos) if (d.clips[archivo]) d.clips[archivo].incierta = new Date().toISOString();
    for (const archivo of hechos) delete d.clips[archivo];
    if (!Object.keys(d.clips).length) {
      fs.rmSync(ruta, { force: true });
      return;
    }
    fs.mkdirSync(dirVideo, { recursive: true });
    fs.writeFileSync(ruta, JSON.stringify({ actualizado: new Date().toISOString(), clips: d.clips }, null, 2) + '\n', 'utf8');
  } catch (e) {
    console.error(`  (no pude anotar los fallos de modelos: ${e?.message || e})`);
  }
}
