// Tareas que arrancan SOLAS (T52, NUBE-005 / NUBE-011 / NUBE-012): la lista de todas, con la sección a la que pertenece
// cada una, y la función común que decide si pueden correr.
//
// En la nube (KADS_NUBE=1 o VERCEL=1, app/compartido/permisos.js):
//   1. Una tarea sola NO corre si su sección todavía no llegó a su etapa (KADS_ETAPA). Ni pide nada a un proveedor ni a la IA,
//      ni toca el estado de nada: queda tal cual hasta que se abra.
//   2. Lo que vino A MEDIAS de la Mac (NUBE-011) queda EN PAUSA hasta que el dueño decida: la Mac podría seguirlo también y
//      se pagaría dos veces. Lo que empezó en la nube sí se retoma al encender el motor (que se apaga y se enciende a menudo).
// En la Mac, en un servidor propio y en las copias instaladas nada de esto hace nada (todo devuelve «puede correr»).
//
// CÓMO SE DISTINGUE LO IMPORTADO. La lista vive en temp/_nube/importado.json: las claves `anuncio:<carpeta>`, `producto:<id>` y
// `vigilancia:<id>` de todo lo que vino de la Mac. Todo lo que está en la lista es de la Mac; lo que nace después tiene otro nombre.
//   · La escribe LA IMPORTACIÓN (deploy/nube/respaldo.mjs, importarNube), siempre nueva, y NUNCA sube la que hubiera en la carpeta de la
//     Mac (la sustituye al subir; la carpeta no se toca). Se calcula EN CADA PASADA del respaldo, de los archivos que esa pasada recorrió
//     (`listaDeRutas`), así algo creado mientras suben los archivos grandes también entra en la lista (T52-1).
//   · Red de seguridad: si el archivo falta (una importación anterior a este cambio, o un temp/ sin él), el motor hace la foto de lo que
//     hay en su primer arranque. Si el archivo está dañado, se pausa todo (ante la duda, pausa) y el arranque lo rehace con lo que hay,
//     dejando todo eso en pausa, y lo avisa en el registro.
// La salida de la pausa es una decisión del dueño sobre ESE trabajo (Continuar, Reintentar, pedir una pieza, activar la vigilancia):
// esa acción llama a `liberarImportado(clave)` y desde ahí el trabajo es de la nube.
//
// CÓMO SE DECLARA UNA TAREA NUEVA. Una tarea que arranca sola (un temporizador, un barrido al abrir, algo que se retoma al abrir una
// pantalla) tiene que estar en TAREAS con su sección y llamar a `puedeCorrerSola('<id>')` / `estadoTarea('<id>', { clave })` antes de
// hacer nada. app/herramientas/probar-automaticas-nube.mjs lee el código y FALLA si encuentra una que no está aquí.
import fs from 'node:fs';
import path from 'node:path';
import { entornoNube, seccionAbierta, funcionAbierta } from '../../compartido/permisos.js';
import { TEMP } from './rutas.js';

/**
 * `seccion` (id de ETAPA_SECCION) o `funcion` (id de ETAPA_FUNCION): lo que tiene que estar abierto para que corra en la nube.
 * `exenta`: no necesita sección y por qué (no gasta ni a un proveedor ni a la IA, o solo sigue lo que una tarea ya guardada puso a correr).
 * `soloMac`: es de la Mac y en la nube NO corre nunca (motivo 'solo-mac'). `guardia` puede ser una lista de archivos.
 * `sitios`: dónde nace (archivo → { intervalo, retraso, llamada }), lo que la prueba cuenta en el código para no dejar pasar una nueva.
 * `guardia`: el archivo donde se consulta (la prueba lo busca por el id). `pendiente`: la guardia aún no está aplicada en ese archivo.
 * `clave`: si distingue lo importado de la Mac, qué tipo de clave usa.
 */
export const TAREAS = Object.freeze([
  // ------------------------------------------------------------------------- con sección: nada de esto corre antes de su etapa
  { id: 'retomar-produccion', seccion: 'videos', clave: 'anuncio', guardia: 'app/server/lib/conductor.js', sitios: { 'app/server/rutas/produccion.js': { llamada: 1 } },
    que: 'Al abrir el motor, cada video en marcha sigue en su paso (retomarTodo).' },
  { id: 'retomar-lotes-imagen', seccion: 'imagenes', clave: 'anuncio', guardia: 'app/server/lib/conductor.js', sitios: {},
    que: 'Lo mismo para los lotes de anuncios de imagen (retomarTodo, familia imagen-ads).' },
  { id: 'barrido-pedidos-imagen', seccion: 'imagenes', clave: 'anuncio', guardia: 'app/server/lib/imagen-ads/lotes.js', sitios: { 'app/server/rutas/imagen-ads.js': { retraso: 1 } },
    que: 'A los 15 s de arrancar, y también al abrir un lote (GET /api/imagen-ads/:lote), reabre los lotes con pedidos de regenerar sin terminar. La guardia está DENTRO de asegurarPedidos, con la clave del lote: cubre el barrido y la lectura. Lo importado sale de la pausa con una acción expresa de la persona: «Continuar» (POST /api/imagen-ads/:lote/continuar) o cualquier «Regenerar» / «Otra vez» / «Más imágenes» (reabrir → continuar).' },
  { id: 'retomar-video-propio', seccion: 'videos', clave: 'anuncio', guardia: 'app/server/rutas/video-propio.js', sitios: {},
    que: 'Al abrir un video propio que quedó «preparando» (GET /api/videos-propios/:slug), se vuelve a preparar (ffmpeg y, con subtítulos, ElevenLabs). Lo importado de la Mac se queda en pausa; se sigue con POST /api/videos-propios/:slug/continuar. Pendiente para la etapa 4: el botón «Continuar» en la pantalla del editor de videos propios (hoy no lo tiene).' },
  { id: 'retomar-guiones', seccion: 'videos', clave: 'anuncio', guardia: 'app/server/lib/anuncios-nuevos.js', sitios: { 'app/server/rutas/guion.js': { retraso: 1, llamada: 1 } },
    que: 'Los guiones que quedaron escribiéndose siguen en su conversación de la IA (retomarGuiones).' },
  { id: 'retomar-fichas', seccion: 'productos', clave: 'producto', guardia: 'app/server/lib/productos.js', sitios: { 'app/server/rutas/productos.js': { retraso: 1, llamada: 1 } },
    que: 'Las fichas de producto que quedaron analizándose siguen en su conversación de la IA (retomarFichas).' },
  { id: 'retomar-editor', seccion: 'editor', clave: 'anuncio', guardia: 'app/server/rutas/editor.js', sitios: { 'app/server/rutas/editor.js': { retraso: 1, llamada: 1 } },
    que: 'Exportaciones y piezas por regenerar que quedaron a medias, y la cola de pedidos (retomar del editor).' },
  { id: 'editor-al-abrir', seccion: 'editor', clave: 'anuncio', guardia: 'app/server/rutas/editor.js', sitios: {},
    que: 'GET /api/anuncios/:slug/rehacer: al abrir la pantalla, vigila el lote en marcha y arranca la cola de piezas.' },
  { id: 'vigilancia-investigacion', seccion: 'investigacion', clave: 'vigilancia', guardia: 'app/server/lib/modos-investigacion/index.js', sitios: { 'app/server/lib/modos-investigacion/index.js': { intervalo: 1 }, 'app/server/rutas/investigacion-modos.js': { llamada: 1 } },
    que: 'Cada 5 min mira las vigilancias diarias y lanza la del día aceptando sola el costo de TrendTrack (revisarVigilancias).' },
  { id: 'telegram', seccion: 'oficina', guardia: 'app/server/lib/telegram.js', sitios: { 'app/server/lib/telegram.js': { retraso: 1 } },
    que: 'Al abrir el motor (y al activarlo) pregunta a Telegram cada pocos segundos y le pasa los mensajes a la coordinadora.' },
  { id: 'seguimiento-oficina', seccion: 'oficina', guardia: 'app/server/lib/oficina-chat.js', sitios: { 'app/server/lib/oficina-chat.js': { intervalo: 1 } },
    que: 'Cada 15 s revisa lo que la coordinadora encargó, avisa y sigue con lo que quedó pendiente (puede pedir el guion a la IA).' },
  { id: 'portadas-estilos', seccion: 'videos', guardia: 'app/server/lib/portadas-estilos.js', sitios: { 'app/server/index.js': { llamada: 1 }, 'app/server/lib/portadas-estilos.js': { retraso: 1 } },
    que: 'A los 90 s de arrancar hace con ChatGPT Imágenes las portadas de Estilos que faltan.' },
  { id: 'revision-fabrica', funcion: 'fabrica', guardia: 'app/server/lib/fabrica/revision-diaria.js', sitios: { 'app/server/lib/fabrica/revision-diaria.js': { intervalo: 1, retraso: 1 }, 'app/server/rutas/fabrica.js': { llamada: 1 } },
    que: 'Una vez al día revisa los productos de la Fábrica (programarRevision).' },
  { id: 'revisar-cambiar', seccion: 'videos', clave: 'anuncio', guardia: 'app/server/lib/cambiar.js', sitios: { 'app/server/rutas/cambiar.js': { llamada: 1 } },
    que: '«Cambiar producto»: al abrir marca como pausado lo que quedó a medias, o vigila su proceso suelto (revisarAlAbrir).' },
  { id: 'revisar-sketch', funcion: 'sketch', clave: 'anuncio', guardia: 'app/server/lib/sketch.js', sitios: { 'app/server/rutas/sketch.js': { llamada: 1 } },
    que: 'Sketch de comedia: al abrir marca como pausado lo que quedó a medias (revisarAlAbrir).' },

  // ------------------------------------------------------------------------- exentas: no gastan, o solo siguen lo que una tarea de arriba ya puso a correr
  { id: 'mando-del-conductor', exenta: 'Latido del mando y reparto de la fila cada 3 s: solo mueve anuncios que ya pasaron por retomar-produccion o que el dueño inició.', sitios: { 'app/server/lib/conductor.js': { intervalo: 2 } } },
  { id: 'espera-del-plan-de-ia', exenta: 'Vuelve a la fila un anuncio que esperaba que se renovara el plan de la IA; solo nace de un paso en marcha o de retomar-produccion.', sitios: { 'app/server/lib/conductor.js': { retraso: 1 } } },
  { id: 'seguimiento-de-lotes-del-editor', exenta: 'Mira el lote o la cola de piezas de un anuncio; solo nace de un lote ya iniciado (retomar-editor, editor-al-abrir o un pedido del dueño).', sitios: { 'app/server/rutas/editor.js': { intervalo: 2 } } },
  { id: 'seguimiento-de-procesos-sueltos', exenta: 'Lee el registro de un proceso ya vivo (Cambiar producto, Sketch, trabajos aislados de investigación); no inicia nada.',
    sitios: { 'app/server/lib/cambiar.js': { intervalo: 2 }, 'app/server/lib/sketch.js': { intervalo: 1 }, 'app/server/lib/modos-investigacion/aislada.js': { intervalo: 1, retraso: 1 } } },
  { id: 'copias-y-sincronizacion', soloMac: 'Copias a GitHub, sincronización de la biblioteca y bajada de anuncios de GitHub: son de la Mac. sinGit() solo las apaga en modo prueba, así que en la nube se frenan aquí (el respaldo de la nube es el del motor). Tampoco corren a mano en la nube.',
    guardia: ['app/server/lib/guardado.js', 'app/server/lib/biblioteca.js', 'app/server/lib/anuncios-github.js'],
    sitios: { 'app/server/lib/guardado.js': { intervalo: 1, retraso: 1 }, 'app/server/lib/anuncios-github.js': { intervalo: 1, retraso: 1 }, 'app/server/lib/biblioteca.js': { intervalo: 1, retraso: 2 }, 'app/server/lib/actualizar-github.js': { retraso: 1 } } },
  { id: 'vigilancias-de-la-app', exenta: 'Vigilan la propia app (interfaz, versión, salud, cuentas, ocupación, latidos de una respuesta abierta); no usan a ningún proveedor.',
    sitios: { 'app/server/index.js': { llamada: 1 }, 'app/server/lib/interfaz.js': { intervalo: 1, retraso: 1 }, 'app/server/lib/version.js': { intervalo: 1, retraso: 1 }, 'app/server/lib/cuentas-locales.js': { intervalo: 1 }, 'app/server/lib/ocupada.js': { intervalo: 1 }, 'app/server/lib/salud.js': { intervalo: 1 }, 'app/server/rutas/salud.js': { intervalo: 1 }, 'app/server/rutas/oficina.js': { intervalo: 1 }, 'app/server/lib/flow/interno.js': { intervalo: 1 } } },
  { id: 'plazos-y-limpieza', exenta: 'Plazos de un proceso ya lanzado, cierres de navegadores en reposo y borrado de temporales; solo nacen de algo que ya está corriendo.',
    sitios: { 'app/server/lib/claude.js': { intervalo: 1, retraso: 1 }, 'app/server/lib/claude-login.js': { retraso: 1 }, 'app/server/lib/codex.js': { intervalo: 1, retraso: 5 }, 'app/server/lib/instalar-motor.js': { retraso: 1 }, 'app/server/lib/flow/navegador.js': { retraso: 1 }, 'app/server/lib/landings/capturas.js': { retraso: 1 }, 'app/server/lib/plantillas/render.js': { retraso: 1 }, 'app/server/lib/plantillas/trabajador.mjs': { retraso: 1 }, 'app/server/lib/imagen-ads/editor.js': { retraso: 1 }, 'app/server/lib/imagen-ads/propias.js': { retraso: 1 }, 'app/server/rutas/estado.js': { retraso: 1 }, 'app/server/rutas/reemplazo.js': { retraso: 1 } } },
  { id: 'calentar-plantillas', exenta: 'Arma el dibujante local de las plantillas de imagen (navegador propio, sin proveedor ni IA).', sitios: { 'app/server/rutas/imagen-ads.js': { retraso: 1 } } },
  { id: 'vigilar-ahora', exenta: 'Es una orden del dueño (POST …/vigilancia/ahora, con su sí al costo), no una tarea que arranque sola; es una sola corrida y NO libera la vigilancia diaria importada (eso solo lo hace guardarVigilancia, al volver a aceptar el costo diario).', sitios: { 'app/server/rutas/investigacion-modos.js': { llamada: 1 } } },
]);

const PORID = new Map(TAREAS.map((t) => [t.id, t]));
export const tareaDeclarada = (id) => PORID.get(id) || null;

export const MENSAJE_IMPORTADO =
  'Esto vino a medias de tu Mac y queda en pausa: si la Mac también lo siguiera, se pagaría dos veces. Cuando quieras que siga aquí, tócalo («Continuar» o «Reintentar»): lo que ya está hecho no se vuelve a pagar.';

export const claveAnuncio = (slug) => `anuncio:${slug}`;
export const claveProducto = (id) => `producto:${id}`;
export const claveVigilancia = (cid) => `vigilancia:${cid}`;

// ---------------------------------------------------------------------------------------------------------------------
// Lo que había al llegar de la Mac: temp/_nube/importado.json

const rutaInventario = (temp) => path.join(temp, '_nube', 'importado.json');
const ls = (dir) => {
  try {
    return fs.readdirSync(dir, { withFileTypes: true }).filter((e) => e.isDirectory() && !e.name.startsWith('.')).map((e) => e.name);
  } catch {
    return [];
  }
};

/** Las claves de todo lo que hay ahora en temp/ (carpetas de anuncios y lotes, fichas de producto y vigilancias de investigación). */
export function clavesPresentes(temp = TEMP) {
  const claves = [];
  for (const n of ls(temp)) if (n !== '_productos' && n !== '_nube' && n !== '_investigacion') claves.push(claveAnuncio(n));
  for (const n of ls(path.join(temp, '_productos'))) claves.push(claveProducto(n));
  for (const n of ls(path.join(temp, '_investigacion', 'modos'))) claves.push(claveVigilancia(n));
  return claves;
}

/**
 * Las claves de lo que hay en temp/ a partir de las RUTAS de los archivos (`raiz/temp/<carpeta>/…`), sin mirar el disco: es lo que usa la
 * importación en cada pasada del respaldo, con los archivos que esa pasada recorrió. Mismas reglas que `clavesPresentes`.
 */
export function clavesDeRutas(rutas) {
  const claves = new Set();
  for (const ruta of rutas) {
    const p = String(ruta).split('/');
    if (p[0] !== 'raiz' || p[1] !== 'temp' || p.length < 4 || !p[2] || p[2].startsWith('.')) continue; // un archivo suelto en temp/ no es un trabajo
    if (p[2] === '_nube') continue;
    if (p[2] === '_productos') {
      if (p.length >= 5 && p[3] && !p[3].startsWith('.')) claves.add(claveProducto(p[3]));
    } else if (p[2] === '_investigacion') {
      if (p[3] === 'modos' && p.length >= 6 && p[4] && !p[4].startsWith('.')) claves.add(claveVigilancia(p[4]));
    } else claves.add(claveAnuncio(p[2]));
  }
  return [...claves];
}
/** La lista de lo que viene de la Mac según los archivos que se suben (la escribe la importación). */
export const listaDeRutas = (rutas, { creado = new Date().toISOString(), origen = 'importacion' } = {}) => ({ version: 1, origen, creado, claves: clavesDeRutas(rutas).sort(), liberadas: [] });
export const textoDeLista = (lista) => JSON.stringify(lista, null, 2) + '\n';

/** La lista nueva de lo que hay en `temp` (la usa el primer arranque del motor). */
export function listaNueva(temp, { ahora = () => new Date().toISOString(), origen = 'importacion' } = {}) {
  return { version: 1, origen, creado: ahora(), claves: clavesPresentes(temp), liberadas: [] };
}
/** Dónde va dentro de la carpeta de Kads. */
export const RUTA_IMPORTADO = 'temp/_nube/importado.json';

const cache = new Map(); // ruta -> { firma, claves: Set | null }

function leerInventario(temp) {
  const ruta = rutaInventario(temp);
  let st;
  try {
    st = fs.statSync(ruta);
  } catch {
    return null;
  }
  const firma = `${st.mtimeMs}:${st.size}`;
  const previo = cache.get(ruta);
  if (previo?.firma === firma) return previo.dato;
  let dato;
  try {
    const j = JSON.parse(fs.readFileSync(ruta, 'utf8'));
    dato = Array.isArray(j?.claves) ? { claves: new Set(j.claves.map(String)), liberadas: Array.isArray(j.liberadas) ? j.liberadas : [], creado: j.creado || null, origen: j.origen || null } : { dañado: true };
  } catch {
    dato = { dañado: true }; // no se sabe qué vino de la Mac: todo en pausa
  }
  cache.set(ruta, { firma, dato });
  return dato;
}

function escribirInventario(temp, valor) {
  const ruta = rutaInventario(temp);
  fs.mkdirSync(path.dirname(ruta), { recursive: true });
  const tmp = `${ruta}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(valor, null, 2) + '\n', 'utf8');
  fs.renameSync(tmp, ruta);
  cache.delete(ruta);
}

/**
 * Nube: si todavía no se anotó qué había, lo anota ahora (la foto de lo que llegó de la Mac). Se llama al arrancar el motor, antes de
 * que corra ninguna tarea; `esImportado` también la hace sola si nadie la había hecho. Devuelve { nube, creado, claves }.
 */
export function prepararTareasAutomaticas({ ent = entornoNube(), temp = TEMP, ahora = () => new Date().toISOString() } = {}) {
  if (!ent?.nube) return { nube: false, creado: false, claves: 0 };
  const actual = leerInventario(temp);
  if (actual && !actual.dañado) return { nube: true, creado: false, claves: actual.claves?.size ?? 0 };
  // Dañada: no se sabe qué vino de la Mac. Se rehace con TODO lo que hay (queda todo en pausa) y se avisa; lo que nazca después sí corre.
  if (actual?.dañado) console.warn('[nube] La lista de lo que vino de la Mac (temp/_nube/importado.json) estaba dañada: la rehice con todo lo que hay ahora, y todo eso queda en pausa hasta que lo continúes.');
  const lista = listaNueva(temp, { ahora, origen: actual?.dañado ? 'reconstruida' : 'primer-arranque' });
  escribirInventario(temp, lista);
  return { nube: true, creado: true, claves: lista.claves.length, rehecha: Boolean(actual?.dañado) };
}

/** ¿Esto vino de la Mac y sigue sin que el dueño lo haya continuado? Siempre false fuera de la nube. */
export function esImportado(clave, { ent = entornoNube(), temp = TEMP } = {}) {
  if (!ent?.nube || !clave) return false;
  let inv = leerInventario(temp);
  if (!inv) {
    try {
      prepararTareasAutomaticas({ ent, temp });
    } catch {
      return true; // no se pudo anotar qué vino de la Mac: ante la duda, pausa
    }
    inv = leerInventario(temp);
  }
  if (!inv || inv.dañado) return true;
  return inv.claves.has(String(clave));
}

/** El dueño decidió seguir ESTE trabajo en la nube: sale de la pausa (queda anotado en `liberadas`). Nada fuera de la nube. */
export function liberarImportado(clave, { ent = entornoNube(), temp = TEMP, ahora = () => new Date().toISOString() } = {}) {
  if (!ent?.nube || !clave) return false;
  const inv = leerInventario(temp);
  if (!inv || inv.dañado || !inv.claves.has(String(clave))) return false;
  const claves = [...inv.claves].filter((c) => c !== String(clave));
  escribirInventario(temp, { version: 1, origen: inv.origen, creado: inv.creado, claves, liberadas: [...inv.liberadas, { clave: String(clave), en: ahora() }].slice(-500) });
  return true;
}

/** Lo que sigue en pausa por venir de la Mac (para mostrarlo o probarlo). */
export function importadosEnPausa({ ent = entornoNube(), temp = TEMP } = {}) {
  if (!ent?.nube) return [];
  const inv = leerInventario(temp);
  return inv?.claves ? [...inv.claves] : [];
}

// ---------------------------------------------------------------------------------------------------------------------
// La función común

/**
 * ¿Puede correr ahora esta tarea? → { correr, motivo }:
 *   correr:true                       en la Mac siempre; en la nube, si su sección está abierta y (con `clave`) no es una pausa por importación
 *   correr:false, motivo:'sin-abrir'  nube: su sección todavía no llegó a su etapa (no se toca nada)
 *   correr:false, motivo:'solo-mac'   nube: es una tarea de la Mac (copias a GitHub, biblioteca): no corre
 *   correr:false, motivo:'importado'  nube: vino a medias de la Mac (`clave`) y el dueño aún no lo continuó
 * Una tarea sin declarar en TAREAS lanza error: es un descuido de quien programa, no algo para ignorar.
 */
export function estadoTarea(id, { clave = null, ent = entornoNube(), temp = TEMP } = {}) {
  const t = PORID.get(id);
  if (!t) throw new Error(`Tarea automática sin declarar: «${id}». Agrégala a TAREAS en app/server/lib/tareas-automaticas.js con su sección.`);
  if (!ent?.nube || t.exenta) return { correr: true, motivo: null };
  if (t.soloMac) return { correr: false, motivo: 'solo-mac' };
  const abierta = t.seccion ? seccionAbierta(t.seccion, ent) : t.funcion ? funcionAbierta(t.funcion, ent) : false;
  if (!abierta) return { correr: false, motivo: 'sin-abrir' };
  if (clave && esImportado(clave, { ent, temp })) return { correr: false, motivo: 'importado' };
  return { correr: true, motivo: null };
}

export const puedeCorrerSola = (id, opciones) => estadoTarea(id, opciones).correr;

export const _paraPruebas = { rutaInventario, leerInventario, limpiarCache: () => cache.clear() };
