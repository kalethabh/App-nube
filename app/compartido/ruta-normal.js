// LA RUTA NORMAL (PRE-001): una sola forma de escribir cada dirección, antes de decidir permisos.
// Express enruta SIN distinguir mayúsculas y acepta la barra final, pero los porteros comparaban el texto tal cual:
// `/API/Productos/` llegaba a la sección de productos sin pasar por su permiso. Este archivo lo usan la app
// (app/server/index.js, y el calculo de permisos de lib/permisos.js) y la puerta de la nube (deploy/nube/puerta.mjs).
//
// Qué hace y qué NO hace (a propósito):
//  - Resuelve lo que cambia la ruta sin cambiar su sentido: «//», «/./», «/../», letras escritas con %XX
//    (%70 = p) y la barra final se ignora para decidir permisos.
//  - Pasa a minúsculas SOLO las partes fijas del comienzo (`/api/<módulo>`, `/archivos/<medio>`, y el primer
//    segmento de /landing, /mcp, /entrar y /usuarios). Lo demás (ids, nombres de archivo, la clave de /mcp/<clave>,
//    el pase firmado de /landing/p/…, la consulta después de «?») conserva sus mayúsculas: cambiarlas rompería la app.
//  - Para decidir un permiso, `rutaParaPermisos` compara todo en minúsculas (solo A-Z): así lo que Express acepta
//    en cualquier mayúscula recibe el mismo permiso que la ruta normal.
//  - Lo que no se puede leer con seguridad se rechaza (`ok:false`) y el servidor responde 400 sin llegar a la
//    sección: % sin dos dígitos, UTF-8 inválido, «\» (también como %5C, que en Windows separa carpetas), caracteres de
//    control, doble codificación («%252e») y «..» que sale de la raíz.
//  - «%2F» NO se rechaza ni se descodifica: queda tal cual dentro de su segmento, como siempre. El enrutador de Express
//    compara el texto sin descodificar, así que no puede cambiar de sección; solo llega descodificado a un parámetro
//    (un id o un nombre de archivo), donde cada ruta ya cuida de no salir de su carpeta (lo prueba probar-acceso.mjs).
// «;» y otros signos se dejan como son: Express los trata como parte del nombre, no coinciden con ninguna sección y
// el portero los niega por defecto (solo el dueño).

const MAX = 8192;
const PRIMEROS_FIJOS = new Set(['api', 'archivos', 'landing', 'mcp', 'entrar', 'usuarios']);
const minuscula = (t) => t.replace(/[A-Z]/g, (c) => c.toLowerCase());

/** @returns {{ok:true,url:string,ruta:string}|{ok:false,motivo:string}} url = dirección limpia (con su consulta); ruta = solo el camino, en minúsculas y sin barra final. */
export function normalizarUrl(url) {
  const malo = (motivo) => ({ ok: false, motivo });
  if (typeof url !== 'string' || url.length > MAX) return malo('La dirección no es válida.');
  if (url === '*') return { ok: true, url, ruta: url };
  if (!url.startsWith('/')) return malo('La dirección no es válida.');
  // «#» nunca viaja en un pedido de navegador, y quien lo reenvia lo recorta: lo que se reviso no seria lo que se pide
  if (url.includes('#')) return malo('La dirección no es válida.');
  const q = url.indexOf('?');
  const camino = q < 0 ? url : url.slice(0, q);
  const consulta = q < 0 ? '' : url.slice(q);
  if (/[\\\u0000-\u001f\u007f]/.test(camino)) return malo('La dirección tiene caracteres no permitidos.');
  const pila = [];
  const partes = camino.split('/');
  let barraFinal = false;
  for (let i = 1; i < partes.length; i++) {
    const ultimo = i === partes.length - 1;
    let seg = partes[i];
    if (/%(?![0-9a-fA-F]{2})/.test(seg)) return malo('La dirección tiene una codificación inválida.');
    // solo se descodifican las letras, cifras y - . _ ~ (las que no cambian el sentido); el resto queda como %XX en mayúscula
    seg = seg.replace(/%([0-9a-fA-F]{2})/g, (m, h) => {
      const c = String.fromCharCode(parseInt(h, 16));
      return /[A-Za-z0-9\-._~]/.test(c) ? c : `%${h.toUpperCase()}`;
    });
    if (/%(5C|[01][0-9A-F]|7F)/.test(seg)) return malo('La dirección tiene una codificación inválida.');
    // solo lo peligroso al descodificar otra vez (. / \ % y controles): «50%descuento.png» es un nombre normal
    if (/%25(2[EF5]|5C|[01][0-9A-F]|7F)/i.test(seg)) return malo('La dirección está codificada dos veces.');
    try {
      decodeURIComponent(seg);
    } catch {
      return malo('La dirección tiene una codificación inválida.');
    }
    if (seg === '' || seg === '.') {
      if (ultimo) barraFinal = true;
      continue;
    }
    if (seg === '..') {
      if (!pila.length) return malo('La dirección sale de la raíz.');
      pila.pop();
      if (ultimo) barraFinal = true;
      continue;
    }
    pila.push(seg);
  }
  if (pila.length && PRIMEROS_FIJOS.has(minuscula(pila[0]))) {
    pila[0] = minuscula(pila[0]);
    if (pila[0] === 'api' && pila[1]) pila[1] = minuscula(pila[1]);
    if (pila[0] === 'archivos' && pila[1]) {
      pila[1] = minuscula(pila[1]);
      if (pila[1] === 'miniatura' && pila[2]) pila[2] = minuscula(pila[2]);
    }
  }
  const limpio = `/${pila.join('/')}`;
  const ruta = minuscula(limpio);
  return { ok: true, url: (barraFinal && pila.length ? `${limpio}/` : limpio) + consulta, ruta };
}

/** El camino para decidir permisos (minúsculas, sin barra final ni consulta), o null si no se puede leer con seguridad. */
export function rutaParaPermisos(ruta) {
  const r = normalizarUrl(String(ruta ?? ''));
  return r.ok ? r.ruta : null;
}

/** Filtro de Express: deja req.url en su forma normal (así el enrutador y los porteros ven lo mismo) o responde 400. */
export function normalizarRuta(req, res, next) {
  const r = normalizarUrl(req.url);
  if (!r.ok) return res.status(400).json({ error: r.motivo });
  if (r.url !== req.url) req.url = r.url;
  next();
}
