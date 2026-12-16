// PROXY LOCAL DEL NAVEGADOR (PRE-009). Un servidor efímero en 127.0.0.1 por el que pasa TODA la red de un Chrome que abre
// una página ajena. Aplica la misma regla que descarga-segura.js (PRE-002): resuelve el nombre una sola vez, rechaza si
// cualquiera de sus respuestas es privada, local, de enlace local, de metadatos o reservada, y conecta a esa MISMA
// dirección ya revisada. Como el navegador vuelve a preguntarle por cada redirección, script, imagen o iframe, ninguno
// llega a una dirección interna.
//
//   iniciarProxy({ permitidos, resolver, prueba }) -> { puerto, bloqueados, cerrar() }
//     permitidos: ['127.0.0.1:4455'] direcciones exactas (solo IP:puerto de la propia app) a las que sí se deja llegar,
//                 p. ej. el servidor de un solo uso que sirve una página ya bajada.
//     rutasPropias: ['/landing/'] si se pone, a las direcciones de `permitidos` solo se llega por http y a esas rutas (no a /api/).
//     registro:   un arreglo donde el proxy anota lo que rechazó (para pruebas).
//     resolver:   (nombre) => [{address, family}]; por defecto el DNS del sistema (se inyecta en pruebas).
//     prueba:     { permitirLocal, dirigirA(nombre) }; SOLO se lee con ANUNCIOS_MODO_PRUEBA=1 y fuera de la nube.
import dns from 'node:dns';
import http from 'node:http';
import net from 'node:net';
import { pipeline } from 'node:stream';
import { direccionPermitida } from '../descarga-segura.js';

const modoPrueba = () => process.env.ANUNCIOS_MODO_PRUEBA === '1' && process.env.KADS_NUBE !== '1';
const NOMBRES_INTERNOS = /(^|\.)(localhost|local|internal|localdomain|home\.arpa|lan|intranet)$/i;
const SALTA = new Set(['proxy-connection', 'proxy-authorization', 'connection', 'keep-alive', 'te', 'trailer', 'upgrade', 'transfer-encoding']);
const resolverDelSistema = (host) => dns.promises.lookup(host, { all: true, verbatim: true });

class Rechazo extends Error {}

/** -> [{address, family}] ya revisadas; lanza Rechazo si algo no es de internet. */
async function revisar(host, port, { permitidos, resolver, prueba }) {
  host = String(host).replace(/^\[|\]$/g, '').replace(/\.$/, '');
  if (!host || !(port >= 1 && port <= 65535)) throw new Rechazo('destino no válido');
  if (net.isIP(host) && permitidos.includes(`${host}:${port}`)) return Object.assign([{ address: host, family: net.isIP(host) }], { propia: true });
  const opciones = { _prueba: prueba ? { permitirLocal: prueba.permitirLocal } : null };
  if (net.isIP(host)) {
    if (!direccionPermitida(host, opciones)) throw new Rechazo('dirección interna');
    return [{ address: host, family: net.isIP(host) }];
  }
  if (/^[0-9a-fx.]+$/i.test(host) && /^(\d+|0x[0-9a-f]*)$/i.test(host.split('.').pop())) throw new Rechazo('dirección interna');
  if (NOMBRES_INTERNOS.test(host)) throw new Rechazo('nombre interno');
  let lista;
  try {
    lista = await (resolver || resolverDelSistema)(host);
  } catch {
    throw new Rechazo('sin dirección');
  }
  const ips = [].concat(lista || []).map((x) => (typeof x === 'string' ? { address: x, family: net.isIP(x) } : x)).filter((x) => x?.address);
  if (!ips.length) throw new Rechazo('sin dirección');
  if (!ips.every((x) => direccionPermitida(x.address, opciones))) throw new Rechazo('dirección interna');
  const ordenadas = [...ips.filter((x) => x.family !== 6), ...ips.filter((x) => x.family === 6)];
  const destino = prueba?.dirigirA?.(host);
  return destino ? [{ address: destino, family: net.isIP(destino) }] : ordenadas;
}

export async function iniciarProxy({ permitidos = [], rutasPropias = null, resolver = null, prueba = null, maxConexiones = 256, registro = [] } = {}) {
  const pruebaActiva = modoPrueba() ? prueba : null;
  const ctx = { permitidos, resolver, prueba: pruebaActiva };
  const sockets = new Set();
  const bloqueados = registro; // (lo rechazado, para pruebas)
  const seguir = (s) => {
    sockets.add(s);
    s.once('close', () => sockets.delete(s));
    s.on('error', () => {});
    return s;
  };
  // nada de lo que haga una página o un servidor ajeno puede salir de aquí como excepción
  const cortar = (...ss) => ss.forEach((s) => { try { s?.destroy(); } catch { /* ya cerrado */ } });
  const responder = (res, codigo, texto = '') => {
    try {
      if (res.headersSent) return res.destroy();
      res.writeHead(codigo, { 'Content-Length': Buffer.byteLength(texto) }).end(texto);
    } catch {
      cortar(res);
    }
  };
  const manejarHttp = async (req, res) => {
    let u;
    try {
      u = new URL(req.url);
      if (u.protocol !== 'http:') throw new Error('solo http');
    } catch {
      return responder(res, 400);
    }
    let ips;
    try {
      ips = await revisar(u.hostname, Number(u.port || 80), ctx);
    } catch (e) {
      bloqueados.push(`${u.hostname}:${u.port || 80}`);
      return responder(res, 403, e instanceof Rechazo ? 'bloqueado' : 'error');
    }
    if (ips.propia && rutasPropias && !rutasPropias.some((r) => u.pathname.startsWith(r))) {
      bloqueados.push(`${u.hostname}:${u.port}${u.pathname}`);
      return responder(res, 403, 'bloqueado');
    }
    const headers = {};
    for (const [k, v] of Object.entries(req.headers)) if (!SALTA.has(k)) headers[k] = v;
    const lookup = (_n, o, cb) => {
      if (typeof o === 'function') (cb = o), (o = {});
      return o?.all ? cb(null, ips.map((x) => ({ address: x.address, family: x.family }))) : cb(null, ips[0].address, ips[0].family);
    };
    const salida = http.request({ hostname: u.hostname.replace(/^\[|\]$/g, ''), port: u.port || 80, path: `${u.pathname}${u.search}`, method: req.method, headers, lookup, agent: new http.Agent({ keepAlive: false }), timeout: 60000 }, (r) => {
      try {
        const codigo = r.statusCode;
        // solo respuestas normales: un código fuera de 200-599 o un cambio de protocolo (101) no son una página
        if (!(codigo >= 200 && codigo <= 599)) {
          cortar(r);
          return responder(res, 502);
        }
        const h = {};
        for (const [k, v] of Object.entries(r.headers)) if (!SALTA.has(k)) h[k] = v;
        res.writeHead(codigo, h);
        // si la descarga se corta a medias, la respuesta al navegador también (no se queda esperando)
        pipeline(r, res, () => cortar(r, res));
      } catch {
        cortar(r, res);
      }
    });
    salida.on('timeout', () => cortar(salida));
    salida.on('upgrade', (_r, socket) => {
      cortar(socket);
      responder(res, 502);
    });
    salida.on('error', () => responder(res, 502));
    res.on('close', () => cortar(salida));
    req.on('error', () => cortar(salida));
    pipeline(req, salida, () => {});
  };
  const servidor = http.createServer((req, res) => {
    res.on('error', () => {});
    req.on('error', () => {});
    manejarHttp(req, res).catch(() => responder(res, 502));
  });
  servidor.on('clientError', (_e, s) => cortar(s));
  servidor.on('upgrade', (_req, s) => s.end('HTTP/1.1 502 Bad Gateway\r\nContent-Length: 0\r\n\r\n'));
  servidor.on('connection', (s) => {
    if (sockets.size >= maxConexiones) return cortar(s);
    seguir(s);
  });
  const manejarConnect = async (req, cliente, cabeza) => {
    const fin = (linea) => {
      try {
        cliente.end(`HTTP/1.1 ${linea}\r\nContent-Length: 0\r\n\r\n`);
      } catch {
        cortar(cliente);
      }
    };
    let u;
    try {
      u = new URL(`http://${req.url}`);
    } catch {
      return fin('400 Bad Request');
    }
    let ips;
    try {
      ips = await revisar(u.hostname, Number(u.port || 0), ctx);
    } catch {
      bloqueados.push(`${u.hostname}:${u.port}`);
      return fin('403 Forbidden');
    }
    if (ips.propia && rutasPropias) return fin('403 Forbidden'); // un túnel esconde la ruta: a lo propio solo por http
    const conectar = (i) => {
      if (cliente.destroyed) return;
      if (i >= ips.length) return fin('502 Bad Gateway');
      let abierto = false;
      let siguiente = false;
      const s = seguir(net.connect({ host: ips[i].address, port: Number(u.port), family: ips[i].family || undefined, timeout: 15000 }));
      // el plazo vencido o un error antes de conectar prueban la siguiente dirección (o responden 502 si no hay más)
      s.once('timeout', () => cortar(s));
      s.once('close', () => {
        if (abierto) return cortar(cliente);
        if (!siguiente) (siguiente = true), conectar(i + 1);
      });
      s.once('connect', () => {
        abierto = true;
        try {
          s.setTimeout(120000);
          cliente.setTimeout(120000);
          s.on('timeout', () => cortar(s));
          cliente.on('timeout', () => cortar(cliente));
          cliente.write('HTTP/1.1 200 Connection Established\r\n\r\n');
          if (cabeza?.length) s.write(cabeza);
          s.pipe(cliente);
          cliente.pipe(s);
          cliente.once('close', () => cortar(s));
        } catch {
          cortar(s, cliente);
        }
      });
    };
    conectar(0);
  };
  servidor.on('connect', (req, cliente, cabeza) => {
    cliente.on('error', () => {});
    manejarConnect(req, cliente, cabeza).catch(() => cortar(cliente));
  });
  await new Promise((ok, mal) => servidor.once('error', mal).listen(0, '127.0.0.1', ok));
  return {
    puerto: servidor.address().port,
    bloqueados,
    cerrar() {
      for (const s of sockets) s.destroy();
      servidor.close();
    },
  };
}
