// Cliente de la API local (server/rutas/*.js) y un hook para usarla desde las pantallas.
//
//   const { datos, cargando, error, recargar } = useAnuncios();
//   const { datos: anuncio } = useAnuncio(slug);
//
// Las respuestas se comparten entre pantallas (el menú y el tablero piden lo mismo una sola vez).
import { useCallback, useEffect, useRef, useState } from 'react';
// la MISMA regla con la que el servidor niega (sin copiarla aquí: si cambia allá, cambia acá)
import { negacionAccionNube, negacionNube } from '../../server/lib/permisos.js';
// (cuenta.js también importa de aquí: solo se usa al llamarla, nunca al cargar el archivo)
import { entornoDe } from './cuenta.js';

export class ErrorApi extends Error {
  constructor(mensaje, estado) {
    super(mensaje);
    this.estado = estado;
  }
}

// ---------------------------------------------------------------- lo cerrado en la nube no se pide (NUBE-012, T51)
// En la nube cada pedido pasa por la fila. Lo que es de una sección que no ha llegado a su etapa (o que allá solo usa quien
// administra) no sale del navegador, desde cualquier pantalla:
//   · una lectura devuelve { cerrada: true }: las pantallas la ven como «no hay nada» y no se vuelve a consultar sola;
//   · un cambio (POST, PUT, DELETE) falla con el texto de la experiencia, para que quien tocó el botón sepa por qué.
// Todo lo demás sigue igual: un error de verdad se sigue viendo como error. En la Mac `nube` queda en null y no se cierra nada.

let nube = null; // { cuenta, ent, env, firma } de la última GET /api/acceso/yo, solo en la nube

function anotarCuenta(cuenta) {
  const ent = entornoDe(cuenta);
  const antes = nube?.firma;
  nube = ent.nube ? { cuenta, ent, env: { KADS_NUBE: '1', KADS_ETAPA: String(ent.etapa) }, firma: JSON.stringify([ent.etapa, cuenta.rol, cuenta.secciones]) } : null;
  // se abrió otra etapa (o cambió el acceso) con la app abierta: lo que se había dado por cerrado se vuelve a mirar
  if (antes && antes !== nube?.firma) for (const [clave, c] of [...cache]) if (c.datos?.cerrada) refrescar(clave);
}

/** null = se pide como siempre. */
function cierreDe(url, metodo = 'GET', cuerpo) {
  if (!nube || !url.startsWith('/api/')) return null;
  const camino = url.split('?')[0];
  return negacionNube(nube.cuenta, camino, metodo, nube.env) || (metodo === 'GET' ? null : negacionAccionNube(nube.cuenta, camino, cuerpo, nube.env));
}

/** Lo que recibe la pantalla en lugar del pedido cerrado. */
function responderCerrado(cierre, metodo) {
  if (metodo === 'GET') return { cerrada: true };
  const e = new ErrorApi(cierre.error, cierre.status);
  e.datos = { error: cierre.error, codigo: cierre.codigo };
  throw e;
}

async function pedir(url, { metodo = 'GET', cuerpo } = {}) {
  const cierre = cierreDe(url, metodo, cuerpo);
  if (cierre) return responderCerrado(cierre, metodo);
  let r;
  try {
    r = await fetch(url, {
      method: metodo,
      headers: { Accept: 'application/json', ...(cuerpo !== undefined ? { 'Content-Type': 'application/json' } : {}) },
      body: cuerpo !== undefined ? JSON.stringify(cuerpo) : undefined,
    });
  } catch {
    throw new ErrorApi('No pude conectar con la app. ¿Sigue abierta la ventana del servidor?', 0);
  }
  let datos = null;
  try {
    datos = await r.json();
  } catch {
    datos = null;
  }
  if (!r.ok) throw new ErrorApi(datos?.error || 'Algo salió mal. Vuelve a intentarlo.', r.status);
  return datos;
}

export const api = {
  /** { anuncios: [...], totales: { todos, listos, enProduccion } } */
  anuncios: () => pedir('/api/anuncios'),
  /**
   * Detalle: tomas, broll, pasos, hojas, audio, versiones, plan (para el editor) y base (para Remotion).
   * Si el anuncio no está en la lista (un enlace viejo o mal copiado), se avisa sin pedirlo: así el
   * navegador no anota un error 404 en la consola.
   */
  anuncio: async (slug) => {
    const lista = await obtener('anuncios', api.anuncios, false).catch(() => null);
    if (lista?.anuncios && !lista.anuncios.some((a) => a.slug === slug)) {
      throw new ErrorApi('No encuentro este anuncio. Puede que el enlace esté incompleto o que la carpeta se haya movido.', 404);
    }
    return pedir(`/api/anuncios/${encodeURIComponent(slug)}`);
  },
  /** { estilos: [...13], familias: [...] } */
  estilos: () => pedir('/api/estilos'),
  /** { claves: { archivoEnv, kie, elevenlabs }, claudeCode: { instalado, version }, motor?, codex?, modelos, modoPrueba: { activo, listo, error } } */
  estado: () => pedir('/api/estado'),
};

// ---------------------------------------------------------------- miniaturas

/**
 * Versión liviana (JPEG achicado) de una imagen o de un cuadro de un video servido por /archivos/.
 * Las imágenes del motor pesan 1-6 MB: en rejillas y listas usa SIEMPRE esto; el original, solo
 * para verla en grande.
 *   miniatura(a.miniatura)                       -> 480 px de ancho
 *   miniatura(toma.clip, 320, { segundo: 1.2 })  -> un cuadro del clip
 * Una url que ya trae su consulta (p. ej. «?v=<fecha>» de una pieza regenerada con el mismo nombre) la conserva.
 */
export function miniatura(url, ancho = 480, { segundo } = {}) {
  if (!url || !url.startsWith('/archivos/') || url.startsWith('/archivos/miniatura/')) return url;
  const [camino, consulta = ''] = url.split('?');
  const q = new URLSearchParams(consulta);
  q.set('ancho', String(ancho));
  if (segundo !== undefined) q.set('t', String(segundo));
  return `${camino.replace('/archivos/', '/archivos/miniatura/')}?${q}`;
}

/** La url de un archivo con su versión («?v=…»): una pieza regenerada se llama igual y el navegador mostraría la vieja. */
export function conVersion(url, fecha) {
  if (!url || !fecha) return url || null;
  const v = Date.parse(fecha);
  if (!Number.isFinite(v)) return url;
  return `${url}${url.includes('?') ? '&' : '?'}v=${v}`;
}

// ---------------------------------------------------------------- cache compartida

const cache = new Map(); // clave -> { datos, t, promesa }
const EDAD_MAXIMA = 5000;

// `forzar`: true = siempre al servidor; un número = solo si lo guardado tiene más de esos ms (lo usa el sondeo: si
// otra pantalla ya pidió lo mismo hace un momento, se aprovecha esa respuesta en vez de repetir el pedido).
function obtener(clave, cargar, forzar) {
  const c = cache.get(clave);
  if (c?.promesa) return c.promesa;
  const edadMaxima = forzar === true ? 0 : typeof forzar === 'number' ? forzar : EDAD_MAXIMA;
  if (edadMaxima > 0 && c && 'datos' in c && Date.now() - c.t < edadMaxima) return Promise.resolve(c.datos);
  const promesa = cargar().then(
    (datos) => {
      cache.set(clave, { datos, t: Date.now() });
      return datos;
    },
    (e) => {
      if (c && 'datos' in c) cache.set(clave, { datos: c.datos, t: c.t });
      else cache.delete(clave);
      throw e;
    }
  );
  cache.set(clave, { ...(c || {}), promesa });
  return promesa;
}

/** Olvida lo guardado para que la próxima lectura vaya al servidor (p. ej. después de guardar algo). */
export function invalidar(prefijo) {
  for (const k of cache.keys()) if (k.startsWith(prefijo)) cache.delete(k);
}

/**
 * Como invalidar, y además cada pantalla abierta que muestra esos datos los vuelve a pedir ya (no en su próximo
 * sondeo): la píldora «te necesitan» de arriba, el menú y el tablero cambian juntos (p. ej. «Terminar después»).
 */
export function refrescar(prefijo) {
  invalidar(prefijo);
  if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent('kads:refrescar', { detail: prefijo }));
}

/** Lo que se muestra al montar: lo guardado (aunque sea de otra visita), y si está al día (leído hace menos de 5 s). */
function estadoInicial(clave) {
  const c = clave ? cache.get(clave) : null;
  const hay = Boolean(c && 'datos' in c);
  return { datos: hay ? c.datos : null, cargando: Boolean(clave) && !hay, error: null, clave, fresco: hay && Date.now() - c.t < EDAD_MAXIMA };
}

// Las lecturas que no pasan por pedir() ni pedirNuevo() (tienen su propio fetch) y que hacen las pantallas abiertas.
const RUTA_DE_CLAVE = { tablero: '/api/tablero' };

/**
 * Hook genérico. `clave` identifica la respuesta (null = no pedir nada todavía).
 * `cadaMs` vuelve a pedir cada tanto (p. ej. 4000 en la pantalla de producción).
 * Además de { datos, cargando, error, recargar }:
 *   leido  ya hay una respuesta (o un error) para esta `clave`: sirve para esperar una lectura antes de pedir otra
 *   alDia  lo que hay se leyó en esta visita: lo guardado de otra visita puede nombrar archivos que ya no existen
 *          (una toma que se está rehaciendo), así que sus miniaturas esperan a esto
 */
export function useDatos(clave, cargar, { cadaMs } = {}) {
  const [estado, setEstado] = useState(() => estadoInicial(clave));
  const cargarRef = useRef(cargar);
  cargarRef.current = cargar;

  const pedirAhora = useCallback(
    (forzar) => {
      if (!clave) return Promise.resolve(null);
      // (la respuesta de una clave que ya cambió no pisa a la nueva)
      const cargarlo = () => (RUTA_DE_CLAVE[clave] && cierreDe(RUTA_DE_CLAVE[clave]) ? Promise.resolve({ cerrada: true }) : cargarRef.current());
      return obtener(clave, cargarlo, forzar).then(
        (datos) => setEstado((s) => (s.clave === clave ? { datos, cargando: false, error: null, clave, fresco: true } : s)),
        (error) => setEstado((s) => (s.clave === clave ? { ...s, cargando: false, error } : s))
      );
    },
    [clave]
  );

  useEffect(() => {
    if (!clave) return undefined;
    // con la misma clave (cambió solo `cadaMs`) lo ya leído en esta visita sigue al día
    setEstado((s) => {
      const nuevo = estadoInicial(clave);
      return s.clave === clave ? { ...nuevo, fresco: s.fresco || nuevo.fresco } : nuevo;
    });
    pedirAhora(false);
    if (!cadaMs) return undefined;
    // Con la pestaña oculta no se pregunta nada (antes seguía cada 2-5 s aunque nadie mirara); al volver, se pide
    // enseguida. Si otra pantalla ya trajo lo mismo hace menos de medio intervalo, se usa eso (el menú, la barra de
    // arriba y el tablero pedían /api/anuncios cada uno por su lado).
    // (lo cerrado en la nube tampoco se repite: si se abre, anotarCuenta lo vuelve a pedir)
    const oculta = () => (typeof document !== 'undefined' && document.hidden) || Boolean(cache.get(clave)?.datos?.cerrada);
    const id = setInterval(() => {
      if (!oculta()) pedirAhora(Math.floor(cadaMs / 2));
    }, cadaMs);
    const alVolver = () => {
      if (!oculta()) pedirAhora(Math.floor(cadaMs / 2));
    };
    document.addEventListener('visibilitychange', alVolver);
    return () => {
      clearInterval(id);
      document.removeEventListener('visibilitychange', alVolver);
    };
  }, [clave, cadaMs, pedirAhora]);

  // refrescar(prefijo): si es lo mío, lo pido otra vez ya (varias pantallas con la misma clave comparten un pedido)
  useEffect(() => {
    if (!clave) return undefined;
    const alRefrescar = (e) => {
      if (typeof e.detail === 'string' && clave.startsWith(e.detail)) pedirAhora(false);
    };
    window.addEventListener('kads:refrescar', alRefrescar);
    return () => window.removeEventListener('kads:refrescar', alRefrescar);
  }, [clave, pedirAhora]);

  const recargar = useCallback(() => pedirAhora(true), [pedirAhora]);
  const { clave: deClave, fresco, ...resto } = estado;
  const suya = Boolean(clave) && deClave === clave;
  return { ...resto, recargar, leido: suya && !resto.cargando, alDia: suya && fresco };
}

export const useAnuncios = (opciones) => useDatos(opciones?.habilitado===false?null:'anuncios', api.anuncios, opciones);
export const useAnuncio = (slug, opciones) => useDatos(slug ? `anuncio:${slug}` : null, () => api.anuncio(slug), opciones);
export const useEstilos = () => useDatos('estilos', api.estilos);
export const useEstado = (opciones) => useDatos('estado', api.estado, opciones);

// ================================================================ nuevo anuncio (producto, guion, producir)
// Lo que usa #/nuevo. Va aparte de `api` para que cada pieza de la app sume lo suyo sin pisarse.
//
//   const id = (await apiNuevo.crearProducto({ tipo: 'fisico', url })).id;
//   await apiNuevo.subirFoto(id, 1, archivo);          // cuerpo binario, sin JSON
//   const { slug } = await apiNuevo.crearAnuncio({ productoId: id, estilo: 'claymation', … });
//   const { datos } = useGuion(slug, { cadaMs: 2000 });
//
// Los errores llegan como ErrorApi con `.datos` (la respuesta entera del servidor), para que la
// pantalla distinga "sin sesión de tu IA", "límite de uso" o "no alcanza el saldo".

const enc = encodeURIComponent;

/**
 * Como pedir(), más: cuerpo binario (una foto) y `error` que puede venir como texto o como objeto.
 * (Exportada para src/datos/imagenes.js, que suma los pedidos de "Anuncios de imagen".)
 */
export async function pedirNuevo(url, { metodo = 'GET', cuerpo, binario, encabezados = null } = {}) {
  const cierre = cierreDe(url, metodo, cuerpo);
  if (cierre) return responderCerrado(cierre, metodo);
  let r;
  try {
    r = await fetch(url, {
      method: metodo,
      headers: {
        Accept: 'application/json',
        ...(binario ? { 'Content-Type': binario.type || 'application/octet-stream' } : cuerpo !== undefined ? { 'Content-Type': 'application/json' } : {}),
        ...(encabezados || {}),
      },
      body: binario || (cuerpo !== undefined ? JSON.stringify(cuerpo) : undefined),
    });
  } catch {
    throw new ErrorApi('No pude conectar con la app. ¿Sigue abierta la ventana del servidor?', 0);
  }
  let datos = null;
  try {
    datos = await r.json();
  } catch {
    datos = null;
  }
  if (!r.ok) {
    const e = datos?.error;
    const mensaje = (typeof e === 'string' && e) || e?.mensaje || datos?.mensaje || (r.status === 413 ? 'Esa foto pesa demasiado. Prueba con una más liviana.' : 'Algo salió mal. Vuelve a intentarlo.');
    const err = new ErrorApi(mensaje, r.status);
    err.datos = datos;
    throw err;
  }
  if (url === '/api/acceso/yo') anotarCuenta(datos);
  return datos;
}

/**
 * Tu IA (Claude o ChatGPT): GET /api/ia/estado. Un servidor de antes (sin /api/ia, 404) solo tenía Claude: la
 * respuesta sale de /api/claude/estado, con Claude como elegida; y si esa tampoco está, de /api/estado (sin la sesión).
 */
async function estadoIA({ todos = false } = {}) {
  try {
    return await pedirNuevo(`/api/ia/estado${todos ? '?todos=1' : ''}`);
  } catch (e) {
    if (e.estado !== 404) throw e;
  }
  let claude;
  try {
    claude = await pedirNuevo('/api/claude/estado');
  } catch (e) {
    if (e.estado !== 404) throw e;
    const s = await api.estado();
    claude = { instalado: Boolean(s?.claudeCode?.instalado), version: s?.claudeCode?.version || null, sesion: 'desconocido' };
  }
  const { trabajando = [], ...resto } = claude || {};
  return { elegido: 'claude', respaldo: true, motores: { claude: resto }, instalando: null, login: null, trabajando };
}

/** Inicia la sesión de tu IA. Claude, en un servidor de antes (sin /api/ia), por /api/claude/login. */
async function iniciarSesionIA(motor, { conCodigo = false } = {}) {
  try {
    return await pedirNuevo('/api/ia/login', { metodo: 'POST', cuerpo: { motor, ...(conCodigo ? { conCodigo: true } : {}) } });
  } catch (e) {
    if (e.estado !== 404 || motor !== 'claude') throw e;
    return pedirNuevo('/api/claude/login', { metodo: 'POST' });
  }
}

async function estadoClaude() {
  return pedirNuevo('/api/claude/estado');
}

export const apiNuevo = {
  // ---- Claude Code, saldo y voces
  /** { instalado, version, sesion: "ok" | "sin-sesion" | "desconocido", cuenta? } */
  claude: estadoClaude,
  /** Abre "claude auth login" en una ventana de la PC. */
  iniciarSesionClaude: () => pedirNuevo('/api/claude/login', { metodo: 'POST' }),
  // ---- tu IA (Claude o ChatGPT), saldo y voces
  ia: {
    /** { elegido: 'claude'|'codex'|null, nombre, programa, motores: { claude?, codex? }, instalando, login, trabajando } */
    estado: estadoIA,
    /** Guarda la IA elegida. 409 si tu IA está escribiendo algo ahora. */
    elegir: (motor) => pedirNuevo('/api/ia/elegir', { metodo: 'PUT', cuerpo: { motor } }),
    /** Instala el programa de esa IA en segundo plano (el avance se ve en estado().instalando). */
    instalar: (motor) => pedirNuevo('/api/ia/instalar', { metodo: 'POST', cuerpo: { motor } }),
    /** Claude abre su ventana; ChatGPT, el navegador (o un código, con conCodigo). */
    login: iniciarSesionIA,
    /** En la nube: el código que muestra la página de Claude después de entrar. */
    enviarCodigo: (codigo) => pedirNuevo('/api/ia/login/codigo', { metodo: 'POST', cuerpo: { codigo } }),
    /** Corta el inicio de sesión de ChatGPT que está abierto (o, en la nube, el de Claude). */
    cancelarLogin: (motor) => pedirNuevo('/api/ia/login/cancelar', { metodo: 'POST', cuerpo: motor ? { motor } : {} }),
    /** Cierra la sesión de ChatGPT en la app (solo la de la app). */
    salir: (motor) => pedirNuevo('/api/ia/salir', { metodo: 'POST', cuerpo: { motor } }),
    /** Claude: cierra la sesión de Claude Code y abre el inicio de sesión para entrar con OTRA cuenta (409 si está escribiendo; con igual, lo corta). */
    cambiarCuenta: (motor, { igual = false } = {}) => pedirNuevo('/api/ia/cambiar-cuenta', { metodo: 'POST', cuerpo: { motor, igual } }),
  },
  /** { kie: { creditos, alcanza? } }. Con slug, el servidor puede decir si alcanza para ESE anuncio. Nunca se muestran los números. */
  saldo: (slug) => pedirNuevo(`/api/saldo${slug ? `?slug=${enc(slug)}` : ''}`),
  /** [{ id, nombre, muestra, etiquetas }] (o { voces, vozPorEstilo }). */
  // (fresco: pedirla de nuevo a ElevenLabs aunque acabe de fallar; solo con «Reintentar»)
  voces: (estilo, fresco = false) => pedirNuevo(`/api/voces?${new URLSearchParams({ ...(estilo ? { estilo } : {}), ...(fresco ? { fresco: '1' } : {}) })}`),

  // ---- el producto (temp/_productos/<id>/)
  /** { nombre?, tipo, url?, descripcion?, guionPropio? } -> { id } */
  crearProducto: (datos) => pedirNuevo('/api/productos', { metodo: 'POST', cuerpo: datos }),
  /** n empieza en 1 (la 1 es la foto principal). `archivo` es un File o un Blob. */
  subirFoto: (id, n, archivo) => pedirNuevo(`/api/productos/${enc(id)}/fotos/${n}`, { metodo: 'PUT', binario: archivo }),
  /** Lanza la sesión "ficha" de Claude -> { tarea } */
  /** Cambia lo escrito del producto (p. ej. { referencia }). */
  actualizarProducto: (id, datos) => pedirNuevo(`/api/productos/${enc(id)}`, { metodo: 'PUT', cuerpo: datos }),
  analizarProducto: (id) => pedirNuevo(`/api/productos/${enc(id)}/analizar`, { metodo: 'POST' }),
  /** producto + ficha + estado de la tarea */
  producto: (id) => pedirNuevo(`/api/productos/${enc(id)}`),
  /** { correcciones: { campo: valor }, respuestas: { campo: valor } } */
  guardarFicha: (id, cambios) => pedirNuevo(`/api/productos/${enc(id)}/ficha`, { metodo: 'PUT', cuerpo: cambios }),

  // ---- el anuncio nuevo (temp/<slug>/app/)
  /** { productoId, estilo, duracion, voz: { id, nombre }, continuidad, respuestas } -> { slug } */
  crearAnuncio: (datos) => pedirNuevo('/api/anuncios', { metodo: 'POST', cuerpo: datos }),
  /** { estado: "escribiendo" | "listo" | "error", guion?, progreso: [frases], error? } */
  guion: (slug) => pedirNuevo(`/api/anuncios/${enc(slug)}/guion`),
  /** Pide un cambio con las palabras del usuario (la misma sesión de tu IA, si es la que escribió el guion). */
  pedirCambios: (slug, pedido) => pedirNuevo(`/api/anuncios/${enc(slug)}/guion/cambios`, { metodo: 'POST', cuerpo: { pedido } }),
  /** Vuelve a escribir un guion que falló, en el mismo anuncio. Si el servidor no lo tiene, responde 404. */
  reintentarGuion: (slug) => pedirNuevo(`/api/anuncios/${enc(slug)}/guion/reintentar`, { metodo: 'POST' }),
  /** Saca del tablero un anuncio que todavía no se produce (su carpeta va a temp/_descartados/, no se borra) */
  descartarAnuncio: (slug) => pedirNuevo(`/api/anuncios/${enc(slug)}`, { metodo: 'DELETE' }),
  /**
   * Aprueba el guion y arranca el conductor. En el musical va la letra elegida: { letra: n } (n = 1, 2 o 3), que el
   * servidor también guarda con elegirLetra.
   */
  producir: (slug, datos) => pedirNuevo(`/api/anuncios/${enc(slug)}/producir`, { metodo: 'POST', ...(datos ? { cuerpo: datos } : {}) }),
  /** Musical: el usuario elige una de las 2 o 3 letras (queda en app/letras.json como "elegida"; se puede cambiar hasta producir). */
  /** Otra versión (de la IA) de lo que se dice en una parte; no guarda nada -> { dice } */
  /** Lo que se ve (el contexto visual) para lo que escribiste: { n } de una parte, o { despuesDe } de una nueva. */
  contextoVisual: (slug, donde, dice) => pedirNuevo(`/api/anuncios/${enc(slug)}/guion/se-ve`, { metodo: 'POST', cuerpo: { ...donde, dice } }),
  regenerarLinea: (slug, n, actual) => pedirNuevo(`/api/anuncios/${enc(slug)}/guion/regenerar-linea`, { metodo: 'POST', cuerpo: { n, actual } }),
  /** Lo que se dice en una parte NUEVA (va después de la parte `despuesDe`; 0 = al comienzo), escrito por la IA. */
  lineaNueva: (slug, despuesDe, actual) => pedirNuevo(`/api/anuncios/${enc(slug)}/guion/regenerar-linea`, { metodo: 'POST', cuerpo: { nueva: true, despuesDe, actual } }),
  /** Editar a mano lo que se dice: [{ n, dice }] -> { directo, cambiadas } | { conIA } */
  editarLineas: (slug, lineas, broll = []) => pedirNuevo(`/api/anuncios/${enc(slug)}/guion/lineas`, { metodo: 'PUT', cuerpo: { lineas, broll } }),
  /** ✨ otra escena para la imagen de apoyo n (no guarda) -> { se_ve, camara } */
  escenaBroll: (slug, n, actual, idea) => pedirNuevo(`/api/anuncios/${enc(slug)}/guion/broll-escena`, { metodo: 'POST', cuerpo: { n, actual, idea } }),
  /** La voz del narrador de un anuncio ya creado: { id, nombre } o { auto: true } -> { voz } */
  cambiarVoz: (slug, voz) => pedirNuevo(`/api/anuncios/${enc(slug)}/voz`, { metodo: 'PUT', cuerpo: voz }),
  elegirLetra: (slug, n) => pedirNuevo(`/api/anuncios/${enc(slug)}/guion/letra`, { metodo: 'POST', cuerpo: { n } }),
  /**
   * El costo estimado antes de producir (server/rutas/costo.js): { disponible: false, motivo } o { disponible: true,
   * dolares: { min, max }, conModelos, notas, categorias: [...] (con otro modelo), ... }. Lo arma el servidor.
   */
  costo: (slug) => pedirNuevo(`/api/anuncios/${enc(slug)}/costo`),

  // ---- la canción de los cantados (la única pausa de su producción: rutas/cancion.js)
  /** { estado, titulo, estilos, elegida, puedeOtra, opciones: [{ n, url, duracion, grupo, detalle }] } */
  cancion: (slug) => pedirNuevo(`/api/anuncios/${enc(slug)}/cancion`),
  /** Elige la versión n y la producción sigue sola. */
  elegirCancion: (slug, n) => pedirNuevo(`/api/anuncios/${enc(slug)}/cancion`, { metodo: 'POST', cuerpo: { n } }),
  /** "Ninguna me convence": otra tanda con la misma letra. */
  otraCancion: (slug) => pedirNuevo(`/api/anuncios/${enc(slug)}/cancion`, { metodo: 'POST', cuerpo: { otra: true } }),
};

/** La foto n de un producto (para volver a verla al reabrir la pantalla). */
export const urlFotoProducto = (id, n) => `/api/productos/${enc(id)}/fotos/${n}`;

export const useClaudeEstado = (opciones) => useDatos('claude-estado', apiNuevo.claude, opciones);
/** estilo null = no pedir nada (un estilo sin narrador). */
export const useVoces = (estilo) => useDatos(estilo === null ? null : `voces:${estilo || ''}`, () => apiNuevo.voces(estilo));
/** slug null = no pedir nada todavía; sin slug ('' o undefined) = el saldo en general. */
export const useSaldoKie = (slug, opciones) => useDatos(slug === null ? null : `saldo:${slug || ''}`, () => apiNuevo.saldo(slug), opciones);
export const useProducto = (id, opciones) => useDatos(id ? `producto:${id}` : null, () => apiNuevo.producto(id), opciones);
export const useGuion = (slug, opciones) => useDatos(slug ? `guion:${slug}` : null, () => apiNuevo.guion(slug), opciones);
/** La canción de un cantado mientras se elige (slug null = no pedir nada). */
export const useCancion = (slug, opciones) => useDatos(slug ? `cancion:${slug}` : null, () => apiNuevo.cancion(slug), opciones);
/**
 * El costo estimado de un anuncio (slug null = no pedir nada). `firma` va en la clave: lo que cambia el número sin
 * cambiar el anuncio (la letra elegida). Al cambiar el modelo: invalidar('costo:') y recargar.
 */
export const useCostoEstimado = (slug, { firma = '', ...opciones } = {}) => useDatos(slug ? `costo:${slug}:${firma}` : null, () => apiNuevo.costo(slug), opciones);
