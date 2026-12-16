// grupos: rapido seguridad
// PRE-002: ninguna descarga de una dirección escrita por una persona llega a la red interna.
// Sin internet: servidores locales (127.0.0.1, puertos 4491 a 4499) y un resolvedor de nombres inyectado.
//   node app/herramientas/probar-descarga-segura.mjs
import assert from 'node:assert/strict';
import http from 'node:http';
import net from 'node:net';
import zlib from 'node:zlib';
import { descargar, direccionPermitida, ErrorDescarga } from '../server/lib/descarga-segura.js';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { bajarPagina } from '../server/lib/productos.js';

// Un "Chrome" falso (deja una marca si alguien lo lanza) para demostrar que el clonado no abre el navegador con una dirección rechazada.
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'kads-descarga-'));
const MARCA = path.join(TMP, 'chrome-lanzado');
const CHROME_FALSO = path.join(TMP, 'chrome-falso.sh');
fs.writeFileSync(CHROME_FALSO, '#!/bin/sh\nprintf \'%s\\n\' "$@" >> "$MARCADOR_CHROME"\n', { mode: 0o755 });
process.env.CHROME_PATH = CHROME_FALSO;
process.env.MARCADOR_CHROME = MARCA;
const { clonarLanding } = await import('../server/lib/landings/clonar.js');

let ok = 0;
let mal = 0;
async function caso(nombre, fn) {
  try {
    await fn();
    ok++;
    console.log(`  ok   ${nombre}`);
  } catch (e) {
    mal++;
    console.log(`  FALLA ${nombre}\n       ${e.stack?.split('\n').slice(0, 3).join('\n       ') || e}`);
  }
}
const PRUEBA = (v) => (v ? (process.env.ANUNCIOS_MODO_PRUEBA = '1') : delete process.env.ANUNCIOS_MODO_PRUEBA);
const rechaza = async (p, texto) => {
  const e = await p.then(() => null, (x) => x);
  assert.ok(e, `debía rechazar${texto ? ` (${texto})` : ''}`);
  assert.equal(e.codigo, 'DIRECCION_NO_PERMITIDA', `${texto || ''}: ${e.message}`);
  assert.equal(e.status, 400);
  assert.ok(e instanceof ErrorDescarga);
  return e;
};
// resolvedor falso: nombre -> lista de direcciones (o función que cambia con cada pregunta)
const resolvedor = (mapa, llamadas = []) => async (h) => {
  llamadas.push(h);
  const r = typeof mapa[h] === 'function' ? mapa[h](llamadas.filter((x) => x === h).length) : mapa[h];
  if (!r) throw Object.assign(new Error(`ENOTFOUND ${h}`), { code: 'ENOTFOUND' });
  return [].concat(r).map((address) => ({ address, family: address.includes(':') ? 6 : 4 }));
};

PRUEBA(false);

// ---------------------------------------------------------------- el filtro de direcciones (sin red)
const PROHIBIDAS = ['127.0.0.1', '127.1.2.3', '10.0.0.1', '10.255.255.255', '172.16.0.1', '172.31.255.1', '192.168.1.1', '169.254.169.254', '169.254.0.1', '0.0.0.0', '0.1.2.3', '100.64.0.1', '192.0.0.1', '192.0.2.1', '198.18.0.1', '198.51.100.1', '203.0.113.1', '224.0.0.1', '239.1.1.1', '240.0.0.1', '255.255.255.255',
  '::1', '::', 'fc00::1', 'fd12:3456::1', 'fe80::1', 'fe80::1ff:fe23:4567:890a', 'ff02::1', '::ffff:127.0.0.1', '::ffff:7f00:1', '::ffff:10.0.0.1', '::ffff:a00:1', '::ffff:169.254.169.254', '::127.0.0.1', '0:0:0:0:0:0:0:1', '0000:0000:0000:0000:0000:0000:0000:0001', '64:ff9b::7f00:1', '64:ff9b::a9fe:a9fe', '2002:7f00:1::1', '2002:a9fe:a9fe::1', '2001:db8::1', '2001:0:4136:e378:8000:63bf:3fff:fdd2', '100::1', 'fd00:ec2::254'];
const PERMITIDAS = ['93.184.216.34', '8.8.8.8', '172.15.0.1', '172.32.0.1', '100.63.255.255', '192.169.0.1', '2606:2800:220:1:248:1893:25c8:1946', '2a00:1450:4001:81b::200e', '::ffff:93.184.216.34', '64:ff9b::5db8:d822', '2002:5db8:d822::1'];

await caso('Direcciones privadas, locales, de metadatos y reservadas se rechazan (IPv4 e IPv6)', () => {
  for (const ip of PROHIBIDAS) assert.equal(direccionPermitida(ip), false, `debía rechazar ${ip}`);
});
await caso('Direcciones públicas (también IPv4 dentro de IPv6 y NAT64) se aceptan', () => {
  for (const ip of PERMITIDAS) assert.equal(direccionPermitida(ip), true, `debía aceptar ${ip}`);
});

// ---------------------------------------------------------------- el cliente completo
const llegadas = [];
const servidor = http.createServer((req, res) => {
  llegadas.push(`${req.headers.host}${req.url}`);
  const u = new URL(req.url, 'http://x');
  if (u.pathname === '/hola') return (res.setHeader('Content-Type', 'text/html'), res.setHeader('X-Visto', req.headers['user-agent'] || ''), res.end('<p>hola</p>'));
  if (u.pathname === '/redir') return (res.writeHead(302, { Location: u.searchParams.get('a') }), res.end());
  if (u.pathname === '/cadena') return (res.writeHead(302, { Location: `/cadena?n=${Number(u.searchParams.get('n') || 0) + 1}` }), res.end());
  if (u.pathname === '/gzip') return (res.setHeader('Content-Encoding', 'gzip'), res.end(zlib.gzipSync('a'.repeat(5000))));
  if (u.pathname === '/bomba') return (res.setHeader('Content-Encoding', 'gzip'), res.end(zlib.gzipSync(Buffer.alloc(5 * 1024 * 1024))));
  if (u.pathname === '/grande') return res.end(Buffer.alloc(300000, 97));
  if (u.pathname === '/lento') return (res.write('a'), void 0); // nunca termina
  if (u.pathname === '/403') return (res.writeHead(403), res.end('no'));
  if (u.pathname === '/503') return (res.writeHead(503), res.end('no'));
  if (u.pathname === '/404') return (res.writeHead(404), res.end('no'));
  res.end('raiz');
});
await new Promise((ok_) => servidor.listen(4491, '127.0.0.1', ok_));
const PUERTO = 4491;
const DNS = { 'publico.test': '93.184.216.34', 'interno.test': '192.168.1.5', 'meta.test': '169.254.169.254', 'mixto.test': ['93.184.216.34', '10.0.0.7'], 'v6interno.test': 'fd00::5', 'mapeado.test': '::ffff:127.0.0.1' };
const llamadas = [];
const resolver = resolvedor(DNS, llamadas);
// en modo prueba, `_prueba.dirigirA` manda la conexión ya revisada a nuestro servidor local (así una dirección "pública" funciona sin internet)
const aqui = { _prueba: { dirigirA: '127.0.0.1', permitirLocal: false } };
const conf = { resolver, ...aqui };

try {
  PRUEBA(true);
  await caso('Una dirección pública simulada sí funciona (estado, cabeceras, cuerpo, dirección final)', async () => {
    const r = await descargar(`http://publico.test:${PUERTO}/hola`, { ...conf, headers: { 'User-Agent': 'Prueba/1' } });
    assert.equal(r.status, 200);
    assert.equal(r.ok, true);
    assert.equal(r.headers.get('content-type'), 'text/html');
    assert.equal(r.headers.get('x-visto'), 'Prueba/1');
    assert.equal(r.cuerpo.toString(), '<p>hola</p>');
    assert.equal(r.url, `http://publico.test:${PUERTO}/hola`);
    assert.equal(r.cortado, false);
    assert.equal(llegadas.at(-1), `publico.test:${PUERTO}/hola`); // el servidor vio el nombre en Host
  });
  await caso('Un 404 vuelve como respuesta (ok=false), no como error', async () => {
    const r = await descargar(`http://publico.test:${PUERTO}/404`, conf);
    assert.equal(r.status, 404);
    assert.equal(r.ok, false);
  });
  await caso('Las respuestas comprimidas se descomprimen', async () => {
    const r = await descargar(`http://publico.test:${PUERTO}/gzip`, conf);
    assert.equal(r.cuerpo.length, 5000);
  });
  await caso('Redirección entre direcciones públicas funciona y devuelve la dirección final', async () => {
    const r = await descargar(`http://publico.test:${PUERTO}/redir?a=${encodeURIComponent('/hola')}`, conf);
    assert.equal(r.status, 200);
    assert.equal(r.url, `http://publico.test:${PUERTO}/hola`);
  });

  // ---- lo que debe rechazar (con el modo prueba prendido pero sin permiso de red local: la protección real)
  for (const [nombre, url] of [
    ['localhost', 'http://localhost:4491/hola'], ['sub.localhost', 'http://app.localhost:4491/'], ['127.0.0.1', 'http://127.0.0.1:4491/hola'], ['10/8', 'http://10.1.2.3/'], ['172.16/12', 'http://172.16.5.5/'], ['192.168/16', 'http://192.168.0.10/'],
    ['169.254.169.254 (metadatos)', 'http://169.254.169.254/latest/meta-data/'], ['metadatos de Google', 'http://metadata.google.internal/computeMetadata/v1/'], ['::1', 'http://[::1]:4491/'], ['fc00::/7', 'http://[fd00::1]/'], ['fe80::/10', 'http://[fe80::1]/'],
    ['::ffff:127.0.0.1', 'http://[::ffff:127.0.0.1]:4491/'], ['::ffff:7f00:1', 'http://[::ffff:7f00:1]:4491/'], ['0.0.0.0', 'http://0.0.0.0:4491/'], ['decimal (2130706433)', 'http://2130706433:4491/'], ['octal (0177.0.0.1)', 'http://0177.0.0.1:4491/'], ['hexadecimal (0x7f.1)', 'http://0x7f.1:4491/'], ['corta (127.1)', 'http://127.1:4491/'],
    ['con usuario y clave', 'http://usuario:clave@publico.test/'], ['file://', 'file:///etc/passwd'], ['ftp://', 'ftp://93.184.216.34/x'], ['javascript:', 'javascript:alert(1)'], ['sin sentido', 'esto no es una dirección'],
    ['nombre que resuelve a privada', 'http://interno.test/'], ['nombre que resuelve a metadatos', 'http://meta.test/'], ['nombre que resuelve a IPv6 privada', 'http://v6interno.test/'], ['nombre que resuelve a ::ffff:127.0.0.1', 'http://mapeado.test/'],
    ['nombre con una privada entre sus respuestas', 'http://mixto.test/'],
  ]) {
    await caso(`Rechaza ${nombre}`, async () => {
      const antes = llegadas.length;
      const e = await rechaza(descargar(url, conf), url);
      assert.match(e.message, /\S/);
      assert.equal(llegadas.length, antes, 'no debió llegar nada al servidor');
    });
  }
  await caso('Un nombre que no existe da un error normal (no se confunde con una dirección prohibida)', async () => {
    const e = await descargar('http://no-existe.test/', conf).then(() => null, (x) => x);
    assert.equal(e?.code, 'ENOTFOUND');
    assert.match(e.message, /no encontré/);
  });
  await caso('Rechaza la IP privada aunque no haya resolvedor inyectado (resolvedor real, sin salir a internet)', async () => {
    PRUEBA(false);
    await rechaza(descargar('http://127.0.0.1:4491/hola', {}), 'sin resolvedor');
    PRUEBA(true);
  });

  // ---- redirecciones: se revisan una por una
  for (const [nombre, destino] of [['127.0.0.1', `http://127.0.0.1:${PUERTO}/hola`], ['localhost', `http://localhost:${PUERTO}/hola`], ['metadatos', 'http://169.254.169.254/latest/meta-data/'], ['10.0.0.5', 'http://10.0.0.5/'], ['[::1]', `http://[::1]:${PUERTO}/`], ['un nombre que resuelve a privada', 'http://interno.test/'], ['file://', 'file:///etc/passwd'], ['decimal', `http://2130706433:${PUERTO}/hola`]]) {
    await caso(`Una redirección a ${nombre} se rechaza`, async () => {
      const antes = llegadas.length;
      const e = await rechaza(descargar(`http://publico.test:${PUERTO}/redir?a=${encodeURIComponent(destino)}`, conf), destino);
      assert.match(e.message, /redirige/);
      assert.equal(llegadas.length, antes + 1, 'solo llegó el primer pedido, no el de la redirección');
    });
  }
  await caso('Una cadena de redirecciones larga se corta con un máximo', async () => {
    const e = await descargar(`http://publico.test:${PUERTO}/cadena`, { ...conf, maxRedirecciones: 3 }).then(() => null, (x) => x);
    assert.ok(e);
    assert.equal(e.codigo, 'DEMASIADAS_REDIRECCIONES');
    assert.match(e.message, /demasiadas/);
  });

  // ---- permitirSalto: una lista de sitios que se aplica a la dirección inicial y a cada redirección
  const soloPublico = (u) => u.hostname === 'publico.test';
  await caso('permitirSalto: sin la opción nada cambia; con ella, una dirección permitida baja igual', async () => {
    assert.equal((await descargar(`http://publico.test:${PUERTO}/hola`, conf)).status, 200);
    const llamados = [];
    const r = await descargar(`http://publico.test:${PUERTO}/hola`, { ...conf, permitirSalto: (u) => (llamados.push(u.href), soloPublico(u)) });
    assert.equal(r.status, 200);
    assert.deepEqual(llamados, [`http://publico.test:${PUERTO}/hola`]);
  });
  await caso('permitirSalto: una dirección inicial fuera de la lista se rechaza sin conectar', async () => {
    const antes = llegadas.length;
    await rechaza(descargar(`http://interno.test:${PUERTO}/hola`, { ...conf, permitirSalto: soloPublico }), 'inicial');
    assert.equal(llegadas.length, antes);
  });
  await caso('permitirSalto: una redirección a un sitio público pero fuera de la lista se rechaza', async () => {
    const antes = llegadas.length;
    const e = await rechaza(descargar(`http://publico.test:${PUERTO}/redir?a=${encodeURIComponent(`http://otro.test:${PUERTO}/hola`)}`, { ...conf, resolver: resolvedor({ ...DNS, 'otro.test': '93.184.216.35' }), permitirSalto: soloPublico }), 'redirección');
    assert.match(e.message, /redirige/);
    assert.equal(llegadas.length, antes + 1, 'solo llegó el primer pedido');
  });
  await caso('permitirSalto: una redirección dentro de la lista sigue; si lanza o devuelve algo falso, se rechaza', async () => {
    const r = await descargar(`http://publico.test:${PUERTO}/redir?a=${encodeURIComponent(`http://publico.test:${PUERTO}/hola`)}`, { ...conf, permitirSalto: soloPublico });
    assert.equal(r.status, 200);
    await rechaza(descargar(`http://publico.test:${PUERTO}/hola`, { ...conf, permitirSalto: () => { throw new Error('x'); } }), 'lanza');
    await rechaza(descargar(`http://publico.test:${PUERTO}/hola`, { ...conf, permitirSalto: () => undefined }), 'falso');
  });
  await caso('permitirSalto: una lista que lo permite todo no abre la red interna (la revisión de IP sigue)', async () => {
    await rechaza(descargar(`http://publico.test:${PUERTO}/redir?a=${encodeURIComponent('http://10.0.0.5/')}`, { ...conf, permitirSalto: () => true }), '10.0.0.5');
  });

  // ---- el nombre no puede cambiar entre la revisión y la conexión
  await caso('Un nombre se resuelve UNA vez por salto y se conecta a esa misma dirección (sin volver a preguntar)', async () => {
    const cuenta = [];
    const cambiante = resolvedor({ 'cambia.test': (n) => (n === 1 ? '93.184.216.34' : '10.0.0.7') }, cuenta);
    const r = await descargar(`http://cambia.test:${PUERTO}/hola`, { resolver: cambiante, ...aqui });
    assert.equal(r.status, 200);
    assert.equal(cuenta.length, 1, `se preguntó ${cuenta.length} veces`);
  });
  await caso('Si el nombre primero era público y luego privado, la conexión usa la revisada (la pública), nunca la nueva', async () => {
    // el servidor local solo se alcanza porque la dirección revisada se manda a 127.0.0.1 con dirigirA; la privada nunca se toca
    const cuenta = [];
    const cambiante = resolvedor({ 'cambia.test': (n) => (n === 1 ? '93.184.216.34' : '192.168.9.9') }, cuenta);
    const r = await descargar(`http://cambia.test:${PUERTO}/hola`, { resolver: cambiante, ...aqui });
    assert.equal(r.cuerpo.toString(), '<p>hola</p>');
  });
  await caso('Si el nombre primero era privado y luego público, se rechaza igual (la primera respuesta manda)', async () => {
    const cambiante = resolvedor({ 'cambia2.test': (n) => (n === 1 ? '10.0.0.7' : '93.184.216.34') });
    await rechaza(descargar(`http://cambia2.test:${PUERTO}/hola`, { resolver: cambiante, ...aqui }), 'privada primero');
  });

  // ---- tiempo, tamaño
  await caso('Con tope de tamaño: rechaza lo que pasa del máximo (error "grande")', async () => {
    const e = await descargar(`http://publico.test:${PUERTO}/grande`, { ...conf, tope: 1000 }).then(() => null, (x) => x);
    assert.ok(e);
    assert.equal(e.grande, true);
    assert.equal(e.codigo, 'DESCARGA_GRANDE');
  });
  await caso('Con cortar: devuelve solo el principio y avisa (cortado)', async () => {
    const r = await descargar(`http://publico.test:${PUERTO}/grande`, { ...conf, tope: 1000, cortar: true });
    assert.equal(r.cuerpo.length, 1000);
    assert.equal(r.cortado, true);
  });
  await caso('Una bomba de compresión (5 MB que vienen en unos pocos bytes) también respeta el tope', async () => {
    const e = await descargar(`http://publico.test:${PUERTO}/bomba`, { ...conf, tope: 100000 }).then(() => null, (x) => x);
    assert.equal(e?.codigo, 'DESCARGA_GRANDE');
  });
  await caso('Un servidor que nunca termina se corta por tiempo (con el texto en español)', async () => {
    const t0 = Date.now();
    const e = await descargar(`http://publico.test:${PUERTO}/lento`, { ...conf, tiempoMs: 600 }).then(() => null, (x) => x);
    assert.ok(e);
    assert.equal(e.codigo, 'DESCARGA_LENTA');
    assert.match(e.message, /tardó demasiado/);
    assert.ok(Date.now() - t0 < 3000);
  });

  // ---- el apagón del permiso de red local: sin modo prueba, ni la excepción ni `_prueba` sirven
  await caso('Fuera de modo prueba, 127.0.0.1 se rechaza y `_prueba` no abre nada', async () => {
    PRUEBA(false);
    await rechaza(descargar(`http://127.0.0.1:${PUERTO}/hola`, { _prueba: { permitirLocal: true } }), '127 sin modo prueba');
    await rechaza(descargar(`http://publico.test:${PUERTO}/hola`, { resolver: resolvedor({ 'publico.test': '127.0.0.1' }), _prueba: { permitirLocal: true, dirigirA: '127.0.0.1' } }), 'nombre a 127');
    await rechaza(descargar(`http://localhost:${PUERTO}/hola`, {}), 'localhost');
    assert.equal(direccionPermitida('127.0.0.1'), false);
    PRUEBA(true);
  });
  await caso('En modo prueba (como las pruebas de landings) 127.0.0.1 y localhost sí pasan, pero 10.x, 192.168.x y los metadatos no', async () => {
    const r = await descargar(`http://127.0.0.1:${PUERTO}/hola`, {});
    assert.equal(r.status, 200);
    const l = await descargar(`http://localhost:${PUERTO}/hola`, {});
    assert.equal(l.status, 200);
    await rechaza(descargar('http://169.254.169.254/', {}), 'metadatos en modo prueba');
    await rechaza(descargar('http://10.0.0.1/', {}), '10.x en modo prueba');
    assert.equal(direccionPermitida('::1'), true);
    assert.equal(direccionPermitida('fd00::1'), false);
  });

  // ---- un proxy de entorno no puede saltarse la revisión
  await caso('La descarga no usa un proxy del entorno (el proxy resolvería el nombre sin que lo revisemos)', async () => {
    const viejo = { u: process.env.NODE_USE_ENV_PROXY, h: process.env.HTTP_PROXY, h2: process.env.http_proxy };
    process.env.NODE_USE_ENV_PROXY = '1';
    process.env.HTTP_PROXY = process.env.http_proxy = 'http://127.0.0.1:4499'; // nadie escucha ahí
    try {
      const r = await descargar(`http://publico.test:${PUERTO}/hola`, conf);
      assert.equal(r.status, 200);
    } finally {
      for (const [k, v] of [['NODE_USE_ENV_PROXY', viejo.u], ['HTTP_PROXY', viejo.h], ['http_proxy', viejo.h2]]) v === undefined ? delete process.env[k] : (process.env[k] = v);
    }
  });

  // ---- los llamadores
  await caso('productos.bajarPagina (la página de un producto): fuera de modo prueba no baja nada de la red interna', async () => {
    PRUEBA(false);
    const antes = llegadas.length;
    const r = await bajarPagina(`http://127.0.0.1:${PUERTO}/hola`);
    PRUEBA(true);
    assert.equal(r.ok, false);
    assert.match(r.motivo, /no es una página de internet/);
    assert.equal(llegadas.length, antes);
  });
  await caso('productos.bajarPagina: una página pública que redirige a la red interna se rechaza', async () => {
    // (en modo prueba el 127.0.0.1 se deja pasar, así que se prueba con el de metadatos)
    const r = await bajarPagina(`http://127.0.0.1:${PUERTO}/redir?a=${encodeURIComponent('http://169.254.169.254/latest/meta-data/')}`);
    assert.equal(r.ok, false);
    assert.match(r.motivo, /redirige a una dirección que no es de internet/);
  });
  await caso('productos.bajarPagina sigue bajando una tienda falsa local en modo prueba', async () => {
    const r = await bajarPagina(`http://127.0.0.1:${PUERTO}/hola`);
    assert.equal(r.ok, true);
    assert.match(r.texto, /hola/);
  });

  // ---- clonar: una dirección rechazada no llega a Chrome
  await caso('un DNS más lento que el plazo da DESCARGA_LENTA y no deja el pedido colgado', async () => {
    const antes = llegadas.length;
    const lento = () => new Promise((r) => setTimeout(() => r([{ address: '127.0.0.1', family: 4 }]), 400));
    const e = await descargar(`http://lento.ejemplo.com:${PUERTO}/hola`, { resolver: lento, tiempoMs: 100 }).then(() => null, (x) => x);
    assert.equal(e?.codigo, 'DESCARGA_LENTA');
    assert.equal(llegadas.length, antes, 'salió un pedido después de vencido el plazo');
  });
  const clonar = (url, fiel) => clonarLanding({ url, carpeta: path.join(TMP, `c${Math.random().toString(36).slice(2)}`), fiel });
  for (const fiel of [true, false]) {
    await caso(`clonarLanding (${fiel ? 'fiel' : 'liviana'}): una dirección interna corta el clonado y Chrome no se lanza`, async () => {
      PRUEBA(false);
      fs.rmSync(MARCA, { force: true });
      const antes = llegadas.length;
      const e = await rechaza(clonar(`http://127.0.0.1:${PUERTO}/hola`, fiel), 'clonar 127');
      PRUEBA(true);
      assert.match(e.message, /no es una página de internet/);
      assert.equal(fs.existsSync(MARCA), false, 'Chrome se lanzó');
      assert.equal(llegadas.length, antes);
    });
    await caso(`clonarLanding (${fiel ? 'fiel' : 'liviana'}): una redirección a los metadatos corta el clonado y Chrome no se lanza`, async () => {
      fs.rmSync(MARCA, { force: true });
      const e = await rechaza(clonar(`http://127.0.0.1:${PUERTO}/redir?a=${encodeURIComponent('http://169.254.169.254/latest/meta-data/')}`, fiel), 'clonar redirección');
      assert.match(e.message, /redirige/);
      assert.equal(fs.existsSync(MARCA), false, 'Chrome se lanzó');
    });
  }
  await caso('clonarLanding liviana: con una dirección permitida (127.0.0.1 en modo prueba) Chrome SÍ se lanza (el filtro no lo estorba)', async () => {
    fs.rmSync(MARCA, { force: true });
    await clonar(`http://127.0.0.1:${PUERTO}/hola`, false).catch(() => {}); // el Chrome falso no devuelve página: aquí solo importa que se lanzó
    assert.equal(fs.existsSync(MARCA), true);
  });

  // ---- auditoría: cierres
  await caso('Una respuesta 101 (Upgrade) no deja el pedido colgado', async () => {
    const raro = net.createServer((sock) => (sock.on('error', () => {}), sock.once('data', () => sock.write('HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\n\r\n')))).listen(4492, '127.0.0.1');
    await new Promise((x) => raro.once('listening', x));
    try {
      const t0 = Date.now();
      const e = await Promise.race([descargar(`http://publico.test:4492/`, { ...conf, tiempoMs: 60000 }).then(() => null, (x) => x), new Promise((x) => setTimeout(() => x('COLGADO'), 2500))]);
      assert.notEqual(e, 'COLGADO', 'el pedido quedó colgado');
      assert.ok(e instanceof Error);
      assert.ok(Date.now() - t0 < 2500);
    } finally {
      raro.closeAllConnections?.();
      raro.close();
    }
  });
  await caso('Un servidor que cierra sin responder no cuelga el pedido', async () => {
    const cierra = net.createServer((sock) => (sock.on('error', () => {}), sock.once('data', () => sock.destroy()))).listen(4492, '127.0.0.1');
    await new Promise((x) => cierra.once('listening', x));
    try {
      const e = await Promise.race([descargar(`http://publico.test:4492/`, { ...conf, tiempoMs: 60000 }).then(() => null, (x) => x), new Promise((x) => setTimeout(() => x('COLGADO'), 2500))]);
      assert.ok(e instanceof Error && e !== 'COLGADO');
    } finally {
      cierra.close();
    }
  });
  await caso('Dominios normales que terminan en letras (abc.de, cafe.cc, deadbeef.com) NO se toman por una IP rara', async () => {
    const res = resolvedor({ 'abc.de': '93.184.216.34', 'cafe.cc': '93.184.216.34', 'deadbeef.com': '93.184.216.34', 'a1.b2.example': '93.184.216.34' });
    for (const h of ['abc.de', 'cafe.cc', 'deadbeef.com', 'a1.b2.example']) {
      const r = await descargar(`http://${h}:${PUERTO}/hola`, { resolver: res, ...aqui });
      assert.equal(r.status, 200, h);
    }
  });
  await caso('Con KADS_NUBE=1 la excepción de modo prueba no vale (ni la propia máquina ni `_prueba`)', async () => {
    process.env.KADS_NUBE = '1';
    try {
      assert.equal(direccionPermitida('127.0.0.1'), false);
      await rechaza(descargar(`http://127.0.0.1:${PUERTO}/hola`, {}), '127 en la nube');
      await rechaza(descargar(`http://localhost:${PUERTO}/hola`, {}), 'localhost en la nube');
      await rechaza(descargar(`http://publico.test:${PUERTO}/hola`, { resolver: resolvedor({ 'publico.test': '127.0.0.1' }), _prueba: { dirigirA: '127.0.0.1' } }), 'nombre a 127 en la nube');
    } finally {
      delete process.env.KADS_NUBE;
    }
  });
  await caso('Con varias direcciones, IPv4 va primero (como app/server/index.js)', async () => {
    const mk = (host, texto) => new Promise((ok_, mal_) => { const sv = http.createServer((q, r) => r.end(texto)); sv.once('error', mal_); sv.listen(4493, host, () => ok_(sv)); });
    let v6;
    try {
      v6 = await mk('::1', 'SEIS');
    } catch {
      console.log('       (sin ::1 en esta máquina: se salta)');
      return;
    }
    const v4 = await mk('127.0.0.1', 'CUATRO');
    try {
      const r = await descargar('http://orden.test:4493/', { resolver: resolvedor({ 'orden.test': ['::1', '127.0.0.1'] }) });
      assert.equal(r.cuerpo.toString(), 'CUATRO');
    } finally {
      for (const sv of [v4, v6]) (sv.closeAllConnections(), sv.close());
    }
  });
  for (const fiel of [true, false]) {
    const modo = fiel ? 'fiel' : 'liviana';
    await caso(`clonarLanding (${modo}): fallar cerrado: demasiadas redirecciones no abre Chrome`, async () => {
      fs.rmSync(MARCA, { force: true });
      const e = await clonar(`http://127.0.0.1:${PUERTO}/cadena`, fiel).then(() => null, (x) => x);
      assert.ok(e, 'debía fallar');
      assert.equal(e.codigo, 'DEMASIADAS_REDIRECCIONES');
      assert.equal(fs.existsSync(MARCA), false, 'Chrome se lanzó');
    });
    await caso(`clonarLanding (${modo}): fallar cerrado: un fallo de DNS no abre Chrome`, async () => {
      fs.rmSync(MARCA, { force: true });
      const e = await clonar('http://no-existe.invalid/', fiel).then(() => null, (x) => x);
      assert.ok(e, 'debía fallar');
      assert.equal(fs.existsSync(MARCA), false, 'Chrome se lanzó');
    });
  }
  for (const ruta of ['403', '503']) {
    await caso(`clonarLanding liviana: una tienda que responde ${ruta} (la revisión sí terminó) sigue pasando a Chrome`, async () => {
      fs.rmSync(MARCA, { force: true });
      await clonar(`http://127.0.0.1:${PUERTO}/${ruta}`, false).catch(() => {});
      assert.equal(fs.existsSync(MARCA), true);
    });
  }
  await caso('clonarLanding liviana: a Chrome se le pasa la dirección FINAL ya aprobada, no la original', async () => {
    fs.rmSync(MARCA, { force: true });
    await clonar(`http://127.0.0.1:${PUERTO}/redir?a=${encodeURIComponent('/hola')}`, false).catch(() => {});
    const args = fs.readFileSync(MARCA, 'utf8').split('\n');
    assert.ok(args.includes(`http://127.0.0.1:${PUERTO}/hola`), args.join(' | '));
    assert.ok(!args.some((a) => a.includes('/redir')));
  });
} finally {
  PRUEBA(false);
  fs.rmSync(TMP, { recursive: true, force: true });
  servidor.closeAllConnections();
  servidor.close();
}
console.log(`\n  ${ok} bien, ${mal} mal`);
process.exit(mal ? 1 : 0);
