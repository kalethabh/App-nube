// grupos: rapido seguridad
// PRE-002 (T17): las descargas de tiendas, estructuras de imagen y ganadores pasan por el cliente seguro.
// Sin internet: servidores locales (127.0.0.1, puertos 4571 a 4573). En modo prueba 127.0.0.1 está permitido; lo interno de verdad
// (169.254.x, 10.x) nunca.
//   node app/herramientas/probar-descargas-restantes.mjs
import assert from 'node:assert/strict';
import http from 'node:http';
process.env.ANUNCIOS_MODO_PRUEBA = '1';
delete process.env.KADS_NUBE;
const { unProducto } = await import('../server/lib/shopify/trabajos.js');
const { bajarEstructura, sitioPermitido } = await import('../server/lib/imagen-ads/estructuras.js');
const { ErrorDescarga } = await import('../server/lib/descarga-segura.js');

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

// ------------------------------------------------------------ servidor de tienda falsa
const golpes = [];
const tienda = http.createServer((req, res) => {
  golpes.push(req.url);
  if (req.url.startsWith('/publica/products.json')) {
    res.setHeader('Content-Type', 'application/json');
    return res.end(JSON.stringify({ products: [{ handle: 'mi-producto' }] }));
  }
  if (req.url.startsWith('/a-interna/products.json')) {
    res.writeHead(302, { Location: 'http://169.254.169.254/latest/meta-data/' });
    return res.end();
  }
  if (req.url.startsWith('/a-vacia/products.json')) {
    res.setHeader('Content-Type', 'application/json');
    return res.end('no es json');
  }
  if (req.url.startsWith('/img/ok')) return res.end(Buffer.alloc(3000, 7));
  if (req.url.startsWith('/img/a-otro')) {
    res.writeHead(302, { Location: 'http://otro.test:4571/img/ok' });
    return res.end();
  }
  if (req.url.startsWith('/img/a-interna')) {
    res.writeHead(302, { Location: 'http://169.254.169.254/latest/meta-data/' });
    return res.end();
  }
  if (req.url.startsWith('/img/grande')) return res.end(Buffer.alloc(300, 1));
  res.writeHead(404).end();
});
await new Promise((r) => tienda.listen(4571, '127.0.0.1', r));

// Si alguien volviera a usar fetch directo, esta vigilancia lo delata.
const fetchOriginal = globalThis.fetch;
let usosDeFetch = 0;
globalThis.fetch = (...a) => {
  usosDeFetch++;
  return fetchOriginal(...a);
};

console.log('Shopify (products.json de la tienda que escribe la persona)');
await caso('una tienda pública simulada devuelve su producto, como hoy', async () => {
  assert.equal(await unProducto({ tienda: 'http://127.0.0.1:4571/publica' }), 'mi-producto');
});
await caso('una dirección interna se rechaza sin conectar (devuelve null, como cualquier fallo)', async () => {
  const t0 = Date.now();
  assert.equal(await unProducto({ tienda: 'http://169.254.169.254' }), null);
  assert.equal(await unProducto({ tienda: 'http://10.0.0.5' }), null);
  assert.ok(Date.now() - t0 < 2000, 'debía rechazar sin intentar conectar');
});
await caso('una redirección a una dirección interna se rechaza', async () => {
  assert.equal(await unProducto({ tienda: 'http://127.0.0.1:4571/a-interna' }), null);
  assert.ok(golpes.some((g) => g.startsWith('/a-interna/')), 'la tienda sí recibió el pedido');
});
await caso('una respuesta que no es JSON o un error de red devuelven null, como hoy', async () => {
  assert.equal(await unProducto({ tienda: 'http://127.0.0.1:4571/a-vacia' }), null);
  assert.equal(await unProducto({ tienda: 'http://127.0.0.1:4579' }), null);
});
await caso('no usa fetch directo', () => assert.equal(usosDeFetch, 0));

console.log('Estructuras de imagen (la lista de sitios vale para la dirección y para cada redirección)');
const TABLA = { 'publico.test': '93.184.216.34', 'otro.test': '93.184.216.35' };
const DNS = async (h) => {
  if (!TABLA[h]) throw Object.assign(new Error(h), { code: 'ENOTFOUND' });
  return [{ address: TABLA[h], family: 4 }];
};
const aqui = { resolver: DNS, _prueba: { dirigirA: '127.0.0.1', permitirLocal: false } };
const codigo = (p) => p.then(() => null, (e) => e);
// para probar sin internet se baja por http de un sitio simulado; la lista real (solo https de medias.trendtrack.io) se prueba aparte
const listaDePrueba = (u) => u.protocol === 'http:' && u.hostname === 'publico.test';
await caso('la lista real: solo https de medias.trendtrack.io', () => {
  assert.equal(sitioPermitido(new URL('https://medias.trendtrack.io/a.png')), true);
  for (const x of ['http://medias.trendtrack.io/a.png', 'https://otro.io/a.png', 'https://medias.trendtrack.io.malo.io/a.png', 'https://169.254.169.254/']) assert.equal(sitioPermitido(new URL(x)), false, x);
});
await caso('con la lista real, una dirección fuera de ella se rechaza sin conectar', async () => {
  const antes = golpes.length;
  const e = await codigo(bajarEstructura(new URL('http://127.0.0.1:4571/img/ok')));
  assert.equal(e?.codigo, 'DIRECCION_NO_PERMITIDA');
  assert.equal(golpes.length, antes);
});
await caso('una descarga pública simulada baja la imagen, como hoy', async () => {
  const d = await bajarEstructura(new URL('http://publico.test:4571/img/ok'), { ...aqui, permitirSalto: listaDePrueba });
  assert.equal(d.length, 3000);
});
await caso('una redirección a otro sitio fuera de la lista se rechaza', async () => {
  const e = await codigo(bajarEstructura(new URL('http://publico.test:4571/img/a-otro'), { ...aqui, permitirSalto: listaDePrueba }));
  assert.ok(e instanceof ErrorDescarga);
  assert.equal(e.codigo, 'DIRECCION_NO_PERMITIDA');
});
await caso('una redirección a una dirección interna se rechaza (aunque la lista lo dejara pasar)', async () => {
  const e = await codigo(bajarEstructura(new URL('http://publico.test:4571/img/a-interna'), { ...aqui, permitirSalto: () => true }));
  assert.equal(e?.codigo, 'DIRECCION_NO_PERMITIDA');
});
await caso('un 404 da null y un error de red da el error de red (asegurarReferencia los vuelve false)', async () => {
  assert.equal(await bajarEstructura(new URL('http://publico.test:4571/img/no-hay'), { ...aqui, permitirSalto: listaDePrueba }), null);
  const e = await codigo(bajarEstructura(new URL('http://publico.test:4571/img/ok'), { resolver: DNS.bind(null), permitirSalto: (u) => u.protocol === 'http:' && u.hostname === 'nadie.test' }));
  assert.equal(e?.codigo, 'DIRECCION_NO_PERMITIDA');
  const f = await codigo(bajarEstructura(new URL('http://nadie.test/'), { resolver: DNS, permitirSalto: () => true }));
  assert.equal(f?.code, 'ENOTFOUND');
});
await caso('el tope de tamaño se respeta (se rechaza lo que se pasa)', async () => {
  const e = await codigo(bajarEstructura(new URL('http://publico.test:4571/img/grande'), { ...aqui, permitirSalto: listaDePrueba, tope: 100 }));
  assert.equal(e?.codigo, 'DESCARGA_GRANDE');
});
// (las descargas de ganadores y de la biblioteca de Meta se revisan en otra tarea)

tienda.close();
globalThis.fetch = fetchOriginal;
console.log(`\n${ok} bien, ${mal} mal`);
process.exit(mal ? 1 : 0);
