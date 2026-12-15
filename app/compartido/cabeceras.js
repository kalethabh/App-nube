// LAS CABECERAS DE PROTECCIÓN (PRE-004, SEG-011): una sola lista para la app (app/server/index.js) y para la puerta de la
// nube (deploy/nube/puerta.mjs). Valores en masterplan/seguridad.md, sección «Cabeceras».
//
//   Content-Security-Policy    default-src 'self' y frame-ancestors 'self', más solo lo que las pantallas usan de verdad
//   X-Content-Type-Options     nosniff
//   Referrer-Policy            same-origin
//   Strict-Transport-Security  un año, SOLO si la conexión es HTTPS (por HTTP un navegador la ignora y no tiene sentido)
//
// Cómo se usa: se ponen al comienzo de cada respuesta y la ruta que necesite otra política (las landings y plantillas
// ajenas con `sandbox`, los adjuntos HTML/SVG de Oficina e Investigación) la cambia con su propio setHeader: gana la suya.
// En la puerta, lo que mande el motor reemplaza lo de aquí al copiarse las cabeceras, así que nunca se duplica.
//
// Las páginas que arma el servidor con scripts o estilos dentro del HTML (la entrada /entrar, el aviso de la puerta) no
// llevan 'unsafe-inline': su política recibe la HUELLA (sha256) de cada bloque, calculada del propio HTML que se envía.
// Quien escriba una página nueva con scripts dentro no tiene que hacer nada; si el contenido cambia, la huella cambia.
//
// Qué pantalla pide cada permiso: ver la tabla de `ORIGENES` más abajo (archivo:línea de cada uso) y
// masterplan/specs/seguridad-previa.md › PRE-004. Lo que queda más abierto de lo ideal está marcado «ABIERTO».
import crypto from 'node:crypto';
import fs from 'node:fs';

export const UN_ANO = 31536000;

// Cada fuente con la pantalla que la necesita. «Probado» = quitarla hace saltar un aviso de CSP al recorrer las pantallas en
// un Chrome sin ventana (probar-cabeceras.mjs); «por el código» = lo pide el código de la pantalla pero la prueba no la
// ejercita (necesita datos reales). Lo que ninguna pantalla pide no se pone: frame-src, worker-src y manifest-src quedan en
// su valor por omisión ('self', o el de script-src), y la interfaz armada no trae ni trabajadores ni WebAssembly ni eval.
const ORIGENES = {
  // 'self': todo lo del propio servidor.
  // data:  probado: el ruido de fondo en estilos/base.css:57 (se ve en Inicio y en todo el marco);
  //        también imagenes-simulacion.js:39 (vistas simuladas).
  // blob:  probado: las vistas previas de lo que se sube (imagenes/ZonaImagenes.jsx:77, imagenes/Formulario.jsx:316,
  //        nuevo/PasoProducto.jsx:110, productos/NuevoProducto.jsx:24, cambiar/index.jsx:39, landings/index.jsx:366…).
  // https: ABIERTO. Por el código: la miniatura de cada anuncio de Meta en S.E.P. llega con la dirección que da Meta
  //        (sep/index.jsx:201 desde server/lib/sep.js:345) y su servidor de imágenes cambia de nombre; no hay una lista
  //        fija que se pueda comprobar sin una cuenta de Meta. Lo de Inspiración pasa por /api/ganadores/media (la app).
  img: ["'self'", 'data:', 'blob:', 'https:'],
  // video y audio: 'self' (todo lo que va por /archivos) y blob: por el código: la música que se sube en el editor se escucha
  // desde un blob (editor/estado.js:249).
  // https: ABIERTO y PROVISIONAL (hasta ver el dominio real): las muestras de voz de ElevenLabs se oyen desde la dirección
  // preview_url que da ElevenLabs (server/lib/voces.js:107), de otro dominio, también en la Mac. Cuando se vea cuál es el
  // dominio de verdad, se cambia por ese nombre exacto.
  media: ["'self'", 'blob:', 'https:'],
  // peticiones de la interfaz: solo a sí misma (más, en la nube, el origen exacto de Supabase: ver origenDeSubidas). blob: por el código: el editor lee el audio subido para dibujar su onda
  // (editor/ondas.js:16, desde editor/index.jsx:1465).
  connect: ["'self'", 'blob:'],
  // letras: solo las propias (assets/ de la interfaz y /entrar-fuentes de la entrada). Ninguna va como data:.
  font: ["'self'"],
};

/** sha256 en base64 de un texto, con el formato de la política: 'sha256-…' */
export const huella = (texto) => `'sha256-${crypto.createHash('sha256').update(texto, 'utf8').digest('base64')}'`;

const ENTIDADES = { '&quot;': '"', '&#34;': '"', '&apos;': "'", '&#39;': "'", '&lt;': '<', '&gt;': '>', '&amp;': '&' };
const sinEntidades = (t) => t.replace(/&(?:quot|apos|lt|gt|amp|#34|#39);|&#x([0-9a-f]+);|&#(\d+);/gi, (m, h, d) => ENTIDADES[m.toLowerCase()] ?? String.fromCodePoint(h ? parseInt(h, 16) : parseInt(d, 10)));

/**
 * Las huellas de lo que lleva dentro un HTML: los <script> sin src, los <style>, y los atributos on…="" y style="".
 * -> { scripts, estilos, atributosScript, atributosEstilo } (listas de 'sha256-…', sin repetir)
 */
export function huellasEnLinea(html) {
  const texto = String(html || '');
  const grupo = () => new Set();
  const r = { scripts: grupo(), estilos: grupo(), atributosScript: grupo(), atributosEstilo: grupo() };
  for (const m of texto.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script\s*>/gi)) if (!/\bsrc\s*=/i.test(m[1]) && m[2].trim()) r.scripts.add(huella(m[2]));
  for (const m of texto.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style\s*>/gi)) if (m[1].trim()) r.estilos.add(huella(m[1]));
  // los atributos solo se miran dentro de las etiquetas de apertura (no en el texto de un <script> o <style>)
  const sinBloques = texto.replace(/<(script|style)\b[\s\S]*?<\/\1\s*>/gi, (b) => b.slice(0, b.indexOf('>') + 1));
  for (const etiqueta of sinBloques.matchAll(/<[a-zA-Z][^>]*>/g)) {
    for (const a of etiqueta[0].matchAll(/\s(on[a-z]+|style)\s*=\s*(?:"([^"]*)"|'([^']*)')/gi)) {
      const valor = sinEntidades(a[2] ?? a[3] ?? '');
      if (!valor.trim()) continue;
      (a[1].toLowerCase() === 'style' ? r.atributosEstilo : r.atributosScript).add(huella(valor));
    }
  }
  return Object.fromEntries(Object.entries(r).map(([k, v]) => [k, [...v]]));
}

/**
 * La política. `huellas`: lo que devuelve huellasEnLinea (o varias juntas). `desarrollo`: Vite con recarga en vivo (ws://host).
 * `estricto`: una página que se envía entera y lleva sus estilos dentro (la entrada, el aviso de la puerta): sus <style> se
 * permiten solo por huella. Sin `estricto` (la interfaz), los <style> insertados por la propia pantalla pasan: ABIERTO,
 * porque investigacion/Documento.jsx:292 pone un <style> con el color y la fecha de la hoja de impresión (PDF) y su texto
 * cambia en cada informe, así que no tiene huella fija. Los atributos style="" NO se permiten en la interfaz (React los
 * escribe por el DOM, que la política no bloquea).
 */
export function politica({ huellas = null, desarrollo = false, host = '', estricto = false, origenSubidas = null } = {}) {
  const h = { scripts: [], estilos: [], atributosScript: [], atributosEstilo: [], ...(huellas || {}) };
  const ws = desarrollo && /^[a-z0-9.\-:\[\]]+$/i.test(host) ? [`ws://${host}`] : [];
  const lista = (nombre, ...partes) => `${nombre} ${partes.flat().join(' ')}`;
  const d = [
    lista('default-src', "'self'"),
    lista('base-uri', "'self'"),
    lista('object-src', "'none'"),
    lista('frame-ancestors', "'self'"),
    lista('form-action', "'self'"),
    lista('script-src', "'self'", h.scripts),
    lista('style-src', "'self'", h.estilos),
    ...(estricto ? [] : [lista('style-src-elem', "'self'", "'unsafe-inline'")]),
    lista('img-src', ORIGENES.img),
    lista('media-src', ORIGENES.media),
    lista('font-src', ORIGENES.font),
    lista('connect-src', ORIGENES.connect, ws, origenSubidas ? [origenSubidas] : []),
  ];
  if (h.atributosScript.length) d.push(lista('script-src-attr', "'unsafe-hashes'", h.atributosScript));
  if (h.atributosEstilo.length) d.push(lista('style-src-attr', "'unsafe-hashes'", h.atributosEstilo));
  return d.join('; ');
}

/**
 * Las subidas grandes de la nube (app/public/kads-nube.js, un PUT de un cuerpo de 1 MB o más) van directo a un enlace firmado
 * del Supabase de Kads, que es OTRO origen (deploy/nube/comun.mjs, subirFirmado). Solo en la nube (KADS_NUBE=1) se suma ese
 * origen EXACTO a connect-src, sacado de KADS_SUPABASE_URL con new URL().origin. Si falta, no es una dirección https válida o
 * trae usuario y clave, no se suma nada. Nunca un comodín como *.supabase.co.
 */
export function origenDeSubidas(env = process.env) {
  if (String(env.KADS_NUBE || '') !== '1') return null;
  try {
    const u = new URL(String(env.KADS_SUPABASE_URL || '').trim());
    return u.protocol === 'https:' && !u.username && !u.password && /^[a-z0-9.-]+$/i.test(u.hostname) ? u.origin : null;
  } catch {
    return null;
  }
}

/** ¿La conexión llegó por HTTPS? (directo o detrás de un proxy como Caddy o Vercel que lo avisa) */
export function esHttps(req) {
  if (req?.socket?.encrypted) return true;
  const h = req?.headers || {};
  return /(^|,\s*)https\s*$/i.test(String(h['x-forwarded-proto'] || '')) || /(^|;\s*)proto=https/i.test(String(h.forwarded || ''));
}

/** La lista completa de cabeceras de una respuesta. `https`: si se sirve por HTTPS (entonces suma HSTS). */
export function cabecerasDeSeguridad({ https = false, ...opciones } = {}) {
  return {
    'Content-Security-Policy': politica(opciones),
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'same-origin',
    ...(https ? { 'Strict-Transport-Security': `max-age=${UN_ANO}` } : {}),
  };
}

/** Pone las cabeceras en la respuesta. Lo que otra parte ponga después con el mismo nombre las reemplaza (no se duplican). */
export function aplicarCabeceras(res, opciones = {}) {
  const lista = cabecerasDeSeguridad(opciones);
  for (const [k, v] of Object.entries(lista)) res.setHeader(k, v);
  return lista['Content-Security-Policy'];
}

/** Las huellas de varias listas juntas (el índice de la interfaz + lo que lleve el HTML de una respuesta). */
export function juntarHuellas(...listas) {
  const salida = { scripts: [], estilos: [], atributosScript: [], atributosEstilo: [] };
  for (const l of listas) for (const k of Object.keys(salida)) for (const x of l?.[k] || []) if (!salida[k].includes(x)) salida[k].push(x);
  return salida;
}

/** La política de una página que se envía entera como texto: con las huellas de lo que lleva dentro. */
export const politicaDeHtml = (html, opciones = {}) => politica({ estricto: true, ...opciones, huellas: juntarHuellas(opciones.huellas, huellasEnLinea(html)) });

/** Las huellas de un archivo HTML (la interfaz armada), recalculadas solo si el archivo cambió. */
const memoria = new Map();
export function huellasDeArchivo(archivo) {
  let st;
  try {
    st = fs.statSync(archivo);
  } catch {
    return juntarHuellas();
  }
  const antes = memoria.get(archivo);
  if (antes && antes.mtimeMs === st.mtimeMs && antes.size === st.size) return antes.huellas;
  const huellas = huellasEnLinea(fs.readFileSync(archivo, 'utf8'));
  memoria.set(archivo, { mtimeMs: st.mtimeMs, size: st.size, huellas });
  return huellas;
}

/**
 * El middleware de Express (app/server/index.js): pone las cabeceras a TODA respuesta, también a los errores y a los 400.
 * Si una ruta envía un HTML entero con scripts o estilos dentro (res.send / res.end con el texto) sin haber cambiado la
 * política, la política se rehace con las huellas de ese HTML. `indice`: la interfaz armada (app/dist/index.html), cuyo
 * script del tema se permite por su huella; en desarrollo Vite arma su HTML con res.end y se cubre igual.
 */
export function middlewareCabeceras({ indice = null, desarrollo = false, origenSubidas = origenDeSubidas() } = {}) {
  return (req, res, next) => {
    const base = indice ? huellasDeArchivo(indice) : null;
    const opciones = { https: esHttps(req), desarrollo, host: String(req.headers.host || ''), huellas: base, origenSubidas };
    const original = aplicarCabeceras(res, opciones);
    const terminar = res.end.bind(res);
    res.end = (chunk, ...resto) => {
      try {
        if ((typeof chunk === 'string' || Buffer.isBuffer(chunk)) && !res.headersSent && res.getHeader('Content-Security-Policy') === original && /text\/html/i.test(String(res.getHeader('Content-Type') || ''))) {
          const html = chunk.toString('utf8');
          if (html.length < 2_000_000) res.setHeader('Content-Security-Policy', politicaDeHtml(html, { ...opciones, estricto: !desarrollo })); // en desarrollo Vite mete sus <style> al vuelo
        }
      } catch {
        /* nunca romper una respuesta por calcular una cabecera: queda la política base */
      }
      return terminar(chunk, ...resto);
    };
    next();
  };
}
