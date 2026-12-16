// DESCARGA SEGURA (PRE-002). El único cliente que baja una dirección escrita por una persona o sacada de una página
// ajena (landings, plantillas, página del producto). Que nada llegue a la red de la casa, a la propia PC ni a los
// metadatos de la nube:
//
//   · solo http y https, sin usuario ni clave en la dirección;
//   · resuelve el nombre UNA vez por salto, rechaza si CUALQUIERA de sus respuestas es privada, local, de enlace
//     local, de metadatos o reservada (IPv4, IPv6, IPv4 dentro de IPv6, NAT64 y 6to4) y conecta a esa MISMA dirección
//     revisada (la función `lookup` del socket devuelve la lista ya revisada: nunca se vuelve a preguntar al DNS, así
//     el nombre no puede cambiar entre la revisión y la conexión);
//   · cada redirección vuelve a pasar por lo mismo, con un máximo;
//   · tiempo máximo (de todo el pedido, redirecciones y cuerpo incluidos) y tamaño máximo (ya descomprimido);
//   · sin proxy del entorno (un proxy resolvería el nombre por su cuenta, sin que lo revisemos).
//
// Las formas raras de escribir una IP (2130706433, 0177.0.0.1, 0x7f.1, 127.1) las normaliza el analizador de URL de
// Node a su forma de puntos antes de llegar aquí; aun así lo que llega a `direccionPermitida` es solo una IP ya normal.
//
// SOLO EN PRUEBAS: con ANUNCIOS_MODO_PRUEBA=1 (el modo prueba de la app, que nunca se usa en producción) se deja pasar
// la propia máquina (127.0.0.0/8 y ::1) para que las pruebas usen tiendas falsas en 127.0.0.1. Nada más se abre (ni
// 10.x, ni 192.168.x, ni metadatos). Y `opciones._prueba` ({ permitirLocal, dirigirA }) solo se lee en ese modo.
import dns from 'node:dns';
import http from 'node:http';
import https from 'node:https';
import net from 'node:net';
import zlib from 'node:zlib';
import { pipeline } from 'node:stream';

export class ErrorDescarga extends Error {
  constructor(mensaje, { status = 400, codigo = 'DIRECCION_NO_PERMITIDA', ...extra } = {}) {
    super(mensaje);
    this.name = 'ErrorDescarga';
    this.status = status;
    this.codigo = codigo;
    Object.assign(this, extra);
  }
}
const noPermitida = (mensaje) => new ErrorDescarga(mensaje);

const MSG_NO_ES_INTERNET = 'esa dirección no es una página de internet';
const MSG_REDIRIGE = 'la página redirige a una dirección que no es de internet';
// (en la nube, KADS_NUBE=1, la excepción de pruebas nunca vale, aunque alguien deje ANUNCIOS_MODO_PRUEBA puesto)
const modoPrueba = () => process.env.ANUNCIOS_MODO_PRUEBA === '1' && process.env.KADS_NUBE !== '1';

// ---------------------------------------------------------------- qué direcciones se permiten

/** [a,b,c,d] -> 'loopback' | 'prohibida' | null (null = pública). */
function claseV4([a, b, c]) {
  if (a === 127) return 'loopback';
  if (a === 0 || a === 10) return 'prohibida';
  if (a === 100 && b >= 64 && b <= 127) return 'prohibida'; // CGNAT
  if (a === 169 && b === 254) return 'prohibida'; // enlace local y metadatos
  if (a === 172 && b >= 16 && b <= 31) return 'prohibida';
  if (a === 192 && b === 0 && (c === 0 || c === 2)) return 'prohibida';
  if (a === 192 && b === 88 && c === 99) return 'prohibida';
  if (a === 192 && b === 168) return 'prohibida';
  if (a === 198 && (b === 18 || b === 19)) return 'prohibida';
  if (a === 198 && b === 51 && c === 100) return 'prohibida';
  if (a === 203 && b === 0 && c === 113) return 'prohibida';
  if (a >= 224) return 'prohibida'; // multidifusión y reservadas (incluye 255.255.255.255)
  return null;
}

/** '1.2.3.4' -> [1,2,3,4] solo si es la forma normal de puntos (cuatro números decimales sin ceros de relleno). */
function partesV4(s) {
  const m = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(s);
  if (!m) return null;
  const p = m.slice(1).map(Number);
  if (p.some((n, i) => n > 255 || (m[i + 1].length > 1 && m[i + 1][0] === '0'))) return null;
  return p;
}

/** IPv6 en texto -> 8 grupos de 16 bits, o null si no es una IPv6 válida. */
function gruposV6(texto) {
  let s = String(texto).toLowerCase();
  if (s.includes('%') || !net.isIPv6(s)) return null;
  const ultimo = s.slice(s.lastIndexOf(':') + 1);
  if (ultimo.includes('.')) {
    const v4 = partesV4(ultimo);
    if (!v4) return null;
    s = `${s.slice(0, s.lastIndexOf(':') + 1)}${((v4[0] << 8) | v4[1]).toString(16)}:${((v4[2] << 8) | v4[3]).toString(16)}`;
  }
  const [izq, der, sobra] = s.split('::');
  if (sobra !== undefined) return null;
  const a = izq ? izq.split(':') : [];
  const b = der !== undefined && der ? der.split(':') : [];
  const faltan = 8 - a.length - b.length;
  if ((der === undefined && faltan !== 0) || faltan < (der === undefined ? 0 : 1)) return null;
  const g = [...a, ...Array(der === undefined ? 0 : faltan).fill('0'), ...b].map((x) => parseInt(x, 16));
  return g.length === 8 && g.every((n) => Number.isInteger(n) && n >= 0 && n <= 0xffff) ? g : null;
}
const v4De = (hi, lo) => [hi >> 8, hi & 255, lo >> 8, lo & 255];

function claseV6(g) {
  const ceros = (desde, hasta) => g.slice(desde, hasta).every((n) => n === 0);
  if (ceros(0, 8)) return 'prohibida'; // ::
  if (ceros(0, 7) && g[7] === 1) return 'loopback'; // ::1
  if (ceros(0, 5) && g[5] === 0xffff) return claseV4(v4De(g[6], g[7])); // ::ffff:a.b.c.d (IPv4 dentro de IPv6)
  if (ceros(0, 6)) return 'prohibida'; // ::a.b.c.d (compatible, en desuso)
  if (g[0] === 0x64 && g[1] === 0xff9b && ceros(2, 6)) return claseV4(v4De(g[6], g[7])) === null ? null : 'prohibida'; // NAT64: vale lo que valga el IPv4 de dentro
  if (g[0] === 0x2002) return claseV4(v4De(g[1], g[2])) === null ? null : 'prohibida'; // 6to4: idem
  if ((g[0] & 0xe000) !== 0x2000) return 'prohibida'; // fuera de 2000::/3: fc00::/7, fe80::/10, ff00::/8, 100::/64, 64:ff9b:1::/48...
  if (g[0] === 0x2001 && g[1] === 0) return 'prohibida'; // Teredo
  if (g[0] === 0x2001 && g[1] === 0xdb8) return 'prohibida'; // documentación
  if (g[0] === 0x2001 && g[1] >= 0x10 && g[1] <= 0x2f) return 'prohibida'; // ORCHID
  return null;
}

/** 'loopback' | 'prohibida' | null (pública) | 'invalida' */
function clase(ip) {
  const s = String(ip || '').trim();
  const v4 = partesV4(s);
  if (v4) return claseV4(v4);
  const v6 = gruposV6(s);
  if (v6) return claseV6(v6);
  return 'invalida';
}

function localPermitido(opciones) {
  if (!modoPrueba()) return false; // fuera del modo prueba nada abre la propia máquina
  return opciones?._prueba?.permitirLocal ?? true;
}

/** ¿Se puede conectar a esta IP? (`opciones` solo importa en modo prueba). */
export function direccionPermitida(ip, opciones = {}) {
  const c = clase(ip);
  if (c === null) return true;
  return c === 'loopback' && localPermitido(opciones);
}

const NOMBRES_INTERNOS = /(^|\.)(localhost|local|internal|localdomain|home\.arpa|lan|intranet)$/i;

// ---------------------------------------------------------------- resolver y revisar

const resolverDelSistema = (host) => dns.promises.lookup(host, { all: true, verbatim: true });

/** -> { host, ips: [{address, family}] } ya revisadas. Lanza DIRECCION_NO_PERMITIDA. */
async function revisar(url, { resolver, opciones, enRedireccion }) {
  const malo = () => noPermitida(enRedireccion ? MSG_REDIRIGE : MSG_NO_ES_INTERNET);
  if (!/^https?:$/.test(url.protocol)) throw malo();
  if (url.username || url.password) throw malo();
  const host = url.hostname.replace(/^\[|\]$/g, '').replace(/\.$/, '');
  if (!host) throw malo();
  if (net.isIP(host)) {
    if (!direccionPermitida(host, opciones)) throw malo();
    return { host, ips: [{ address: host, family: net.isIP(host) }] };
  }
  // una IP escrita de forma rara que el analizador no pudo normalizar: no se le pregunta al DNS (getaddrinfo la leería a su manera)
  // (solo si el último tramo es un número o 0x…: así abc.de o cafe.cc no se toman por una IP)
  if (/^[0-9a-fx.]+$/i.test(host) && /^(\d+|0x[0-9a-f]*)$/i.test(host.split('.').pop())) throw malo();
  if (NOMBRES_INTERNOS.test(host) && !(modoPrueba() && /(^|\.)localhost$/i.test(host) && localPermitido(opciones))) throw malo();
  let lista;
  try {
    lista = await (resolver || resolverDelSistema)(host);
  } catch (e) {
    throw Object.assign(new Error(`no encontré la dirección ${host}`), { code: e.code || 'ENOTFOUND', cause: e });
  }
  const ips = [].concat(lista || []).map((x) => (typeof x === 'string' ? { address: x, family: net.isIP(x) } : x)).filter((x) => x?.address);
  if (!ips.length) throw Object.assign(new Error(`no encontré la dirección ${host}`), { code: 'ENOTFOUND' });
  // si UNA sola respuesta es interna se rechaza todo: no se deja que el sistema elija luego "la otra"
  if (!ips.every((x) => direccionPermitida(x.address, opciones))) throw malo();
  return { host, ips: ordenarV4Primero(ips) };
}

// IPv4 primero (como app/server/index.js con dns.setDefaultResultOrder('ipv4first')); el orden relativo se conserva
const ordenarV4Primero = (ips) => [...ips.filter((x) => x.family !== 6), ...ips.filter((x) => x.family === 6)];

// ---------------------------------------------------------------- bajar

const REDIRECCIONES = new Set([301, 302, 303, 307, 308]);

function cabecerasDe(raw) {
  const h = new Headers();
  for (let i = 0; i < raw.length; i += 2) {
    try {
      h.append(raw[i], raw[i + 1]);
    } catch {
      /* cabecera rara: se salta */
    }
  }
  return h;
}

function decodificador(res) {
  const e = String(res.headers['content-encoding'] || '').toLowerCase().trim();
  if (e === 'gzip' || e === 'x-gzip') return zlib.createGunzip();
  if (e === 'deflate') return zlib.createInflate();
  if (e === 'br') return zlib.createBrotliDecompress();
  return null;
}

/**
 * Baja una dirección de forma segura.
 * @param {string|URL} direccion
 * @param {object} [o]
 * @param {object} [o.headers]        cabeceras del pedido (User-Agent, Accept...)
 * @param {number} [o.tope]           bytes máximos del cuerpo YA descomprimido (40 MB por defecto)
 * @param {boolean} [o.cortar]        si se pasa del tope: false (por defecto) lanza error `grande`; true devuelve el principio con `cortado: true`
 * @param {number} [o.tiempoMs]       tiempo máximo de TODO el pedido (30 s por defecto)
 * @param {number} [o.maxRedirecciones] 5 por defecto
 * @param {Function} [o.permitirSalto] (URL) => boolean; se llama con la dirección inicial y con cada redirección, antes de resolver o conectar.
 *                                    Si devuelve falso o lanza, DIRECCION_NO_PERMITIDA. Sin esta opción nada cambia.
 * @param {Function} [o.resolver]     (nombre) => [{address, family}]; para pruebas (por defecto, el DNS del sistema)
 * @returns {Promise<{status, ok, headers: Headers, url: string, cuerpo: Buffer, cortado: boolean}>}
 */
export async function descargar(direccion, o = {}) {
  const { headers = {}, tope = 40 * 1024 * 1024, cortar = false, tiempoMs = 30000, maxRedirecciones = 5, resolver = null, permitirSalto = null } = o;
  const pruebaActiva = modoPrueba() && o._prueba ? o._prueba : null;
  const opciones = { _prueba: pruebaActiva };
  let url;
  try {
    url = new URL(String(direccion instanceof URL ? direccion.href : direccion).trim());
  } catch {
    throw noPermitida('la dirección no es válida');
  }
  let vencio = false;
  let actual = null; // el pedido o la respuesta en curso, para cortarlos si se acaba el tiempo
  let cancelarEspera = null; // rechaza la espera de la respuesta cuando se acaba el plazo, pase lo que pase con el socket
  const reloj = setTimeout(() => {
    vencio = true;
    cancelarEspera?.(lenta());
    try {
      actual?.destroy();
    } catch {
      /* ya cerrado */
    }
  }, tiempoMs);
  try {
    for (let salto = 0; ; salto++) {
      if (vencio) throw lenta();
      if (permitirSalto) {
        let bien = false;
        try {
          bien = Boolean(permitirSalto(new URL(url.href)));
        } catch {
          bien = false;
        }
        if (!bien) throw noPermitida(salto > 0 ? MSG_REDIRIGE : MSG_NO_ES_INTERNET);
      }
      const { host, ips } = await revisar(url, { resolver, opciones, enRedireccion: salto > 0 });
      if (vencio) throw lenta(); // el DNS pudo tardar más que el plazo: sin esto el pedido quedaría sin reloj
      // la lista ya revisada es lo único que el socket puede usar (no se vuelve a resolver nada)
      const destino = pruebaActiva?.dirigirA ? [{ address: pruebaActiva.dirigirA, family: net.isIP(pruebaActiva.dirigirA) }] : ips;
      const lookup = (_nombre, opts, cb) => {
        if (typeof opts === 'function') (cb = opts), (opts = {});
        const lista = opts?.family ? destino.filter((x) => x.family === opts.family) : destino;
        if (!lista.length) return cb(Object.assign(new Error('sin dirección'), { code: 'ENOTFOUND' }));
        return opts?.all ? cb(null, lista.map((x) => ({ address: x.address, family: x.family }))) : cb(null, lista[0].address, lista[0].family);
      };
      const lib = url.protocol === 'https:' ? https : http;
      const res = await new Promise((listo, fallo) => {
        const req = lib.request(
          {
            protocol: url.protocol,
            hostname: host,
            port: url.port || undefined,
            path: `${url.pathname}${url.search}`,
            method: 'GET',
            headers: { 'Accept-Encoding': 'gzip, deflate, br', ...headers },
            lookup,
            agent: new lib.Agent({ keepAlive: false }), // un agente propio: el global puede mandar por un proxy del entorno
          },
          listo,
        );
        actual = req;
        cancelarEspera = fallo;
        req.once('error', fallo);
        // una respuesta 101 (Upgrade) no es una página: se corta; y un cierre sin respuesta no deja la espera colgada
        req.once('upgrade', (_r, socket) => {
          socket.destroy();
          fallo(new Error('el servidor quiso cambiar de protocolo'));
        });
        req.once('close', () => fallo(new Error('el servidor cerró la conexión sin responder')));
        req.end();
      });
      actual = res;
      const destinoRedireccion = REDIRECCIONES.has(res.statusCode) ? res.headers.location : null;
      if (destinoRedireccion) {
        res.destroy(); // el cuerpo de una redirección no hace falta
        if (salto >= maxRedirecciones) throw new ErrorDescarga('la página redirige demasiadas veces', { status: 400, codigo: 'DEMASIADAS_REDIRECCIONES' });
        try {
          url = new URL(destinoRedireccion, url);
        } catch {
          throw noPermitida(MSG_REDIRIGE);
        }
        continue;
      }
      // ---- el cuerpo
      const cabeceras = cabecerasDe(res.rawHeaders);
      const largo = Number(res.headers['content-length'] || 0);
      if (!cortar && largo > tope && !decodificador(res)) {
        res.destroy();
        throw grande();
      }
      const dec = decodificador(res);
      let flujo = res;
      if (dec) {
        pipeline(res, dec, (err) => err && dec.destroy(err));
        flujo = dec;
        actual = dec;
      }
      const partes = [];
      let total = 0;
      let cortado = false;
      try {
        for await (const trozo of flujo) {
          total += trozo.length;
          if (total > tope) {
            if (!cortar) throw grande();
            partes.push(trozo.subarray(0, trozo.length - (total - tope)));
            cortado = true;
            break;
          }
          partes.push(trozo);
        }
      } finally {
        res.destroy();
        dec?.destroy();
      }
      return { status: res.statusCode, ok: res.statusCode >= 200 && res.statusCode < 300, headers: cabeceras, url: url.href, cuerpo: Buffer.concat(partes), cortado };
    }
  } catch (e) {
    if (vencio) throw lenta();
    throw e;
  } finally {
    clearTimeout(reloj);
  }
}

const lenta = () => new ErrorDescarga('la página tardó demasiado en responder', { status: 504, codigo: 'DESCARGA_LENTA' });
const grande = () => new ErrorDescarga('demasiado grande', { status: 413, codigo: 'DESCARGA_GRANDE', grande: true });
