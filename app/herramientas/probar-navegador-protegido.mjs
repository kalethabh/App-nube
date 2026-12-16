// grupos: seguridad nube
// Prueba de PRE-009: las páginas ajenas se abren en un Chrome con su protección encendida y sin poder llegar a direcciones
// internas. Usa el Chrome real de la app y servidores locales (sin internet): un sitio "público" simulado y un servidor
// "interno" que anota cada conexión que le llega.
//   node app/herramientas/probar-navegador-protegido.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createRequire } from 'node:module';
import express from 'express';

process.env.ANUNCIOS_MODO_PRUEBA = '1';
delete process.env.KADS_NUBE;
const AQUI = path.dirname(fileURLToPath(import.meta.url));
const RAIZ = path.resolve(AQUI, '..', '..');
const { argumentosDeArranque, htmlArmado, htmlArmadoAislado, rutaDelNavegador } = await import('../server/lib/landings/navegador.js');
const { banderasDeChrome, argumentosLighthouse } = await import('../server/lib/landings/medir.js');
const { iniciarProxy } = await import('../server/lib/landings/proxy-navegador.js');

let fallos = 0;
const ok = (n) => console.log(`  ok   ${n}`);
const mal = (n, e) => (fallos++, console.log(`  FALLA ${n}\n       ${String(e?.message || e).split('\n')[0].slice(0, 300)}`));
async function prueba(n, f) {
  try {
    await f();
    ok(n);
  } catch (e) {
    mal(n, e);
  }
}
const esperar = (ms) => new Promise((r) => setTimeout(r, ms));
const P_INTERNO = 4551, P_PUBLICO = 4552, P_TUNEL = 4553, P_PLANTILLAS = 4555, P_NUBE = 4556, P_CAPTURA = 4557, P_VENTANAS = 4558, P_AMONTONADO = 4559;
const sinComentarios = (t) => t.split('\n').filter((l) => !/^\s*(\/\/|\*|\/\*)/.test(l)).map((l) => l.replace(/\s\/\/.*$/, '')).join('\n');

// ------------------------------------------------------------ 1. los argumentos, por sistema
await prueba('Los argumentos de arranque no llevan --no-sandbox en Mac, Windows ni Linux, y toda la red va por el proxy', () => {
  for (const plataforma of ['darwin', 'win32', 'linux']) {
    const a = argumentosDeArranque({ plataforma, puertoProxy: 4999, url: 'http://x.test/', extra: ['--no-sandbox', '--proxy-server=direct://', '--host-resolver-rules=x', '--disable-web-security', '--lang=es'] });
    assert.ok(!a.some((x) => /sandbox/.test(x)), `${plataforma}: ${a}`);
    assert.ok(a.includes('--proxy-server=http://127.0.0.1:4999') && a.filter((x) => /^--proxy-server/.test(x)).length === 1);
    assert.ok(a.includes('--proxy-bypass-list=<-loopback>') && a.includes('--disable-quic'));
    assert.ok(a.some((x) => /^--force-webrtc-ip-handling-policy=disable_non_proxied_udp/.test(x)));
    assert.ok(a.includes('--lang=es') && !a.includes('--disable-web-security') && a.at(-2) === '--dump-dom' && a.at(-1) === 'http://x.test/');
    assert.equal(a.includes('--disable-dev-shm-usage'), plataforma === 'linux');
  }
  const l = banderasDeChrome({ puertoProxy: 4999 });
  assert.ok(!/sandbox/.test(l) && /--proxy-server=http:\/\/127\.0\.0\.1:4999/.test(l) && /<-loopback>/.test(l));
  const lh = argumentosLighthouse({ direccion: 'https://x.test/', salida: '/tmp/s.json', puertoProxy: 4999 });
  assert.ok(!lh.join(' ').includes('sandbox'));
  for (const f of ['navegador.js', 'medir.js', 'proxy-navegador.js']) assert.ok(!/--no-sandbox|--disable-setuid-sandbox/.test(sinComentarios(fs.readFileSync(path.join(AQUI, '..', 'server', 'lib', 'landings', f), 'utf8'))), f);
});

if (!rutaDelNavegador()) {
  console.log('  --   Sin navegador no se puede probar lo demás.');
  process.exit(1);
}

// ------------------------------------------------------------ 2. servidores
let conexionesInternas = 0;
const pedidosInternos = [];
const interno = http.createServer((q, r) => (pedidosInternos.push(q.url), r.writeHead(200, { 'Content-Type': q.url.includes('script') ? 'text/javascript' : 'text/html' }).end(q.url.includes('script') ? 'document.documentElement.dataset.interno="1"' : '<p>interno</p>')));
interno.on('connection', () => conexionesInternas++);
const pedidosPublicos = [];
let conexionesTunel = 0;
const tunel = net.createServer((s) => (conexionesTunel++, s.on('error', () => {}), s.end()));
const pagina = (BASE, PUB, REDIR, TUNEL) => `<!doctype html><html><head><meta charset="utf-8"><title>p</title><link rel="stylesheet" href="${BASE}/css"><script src="${BASE}/script.js"></script></head>
<body><h1>Hola ${'x'.repeat(300)}</h1><img src="${BASE}/img"><img src="${REDIR}"><iframe src="${BASE}/iframe"></iframe>
<script src="${PUB}/s.js"></script><link rel="stylesheet" href="${PUB}/css"><img src="${PUB}/img">
<script>
const d = document.documentElement.dataset;
fetch('${BASE}/fetch', { mode: 'no-cors' }).catch(() => {});
fetch('${PUB}/fetch', { mode: 'no-cors' }).then(() => (d.fetchPublico = '1')).catch(() => {});
fetch('${TUNEL}/https', { mode: 'no-cors' }).catch(() => {});
try { new WebSocket('${BASE.replace('http', 'ws')}/ws'); } catch {}
const x = new XMLHttpRequest(); x.open('GET', '${BASE}/xhr'); x.send();
new Image().src = 'http://localhost:${P_INTERNO}/localhost';
new Image().src = 'http://[::1]:${P_INTERNO}/ipv6';
d.corrio = '1';
</script></body></html>`;
const MARCA = 'FIN-DE-LA-REDIRECCION';
function sitioPublico(host) {
  return http.createServer((q, r) => {
    pedidosPublicos.push(q.url);
    const u = q.url;
    const pub = `http://${host}`;
    if (u.startsWith('/ataque-ip')) return r.writeHead(200, { 'Content-Type': 'text/html' }).end(pagina(`http://127.0.0.1:${P_INTERNO}`, pub, `${pub}/redir-ip`, `https://127.0.0.1:${P_INTERNO}`));
    if (u.startsWith('/ataque-nombre')) return r.writeHead(200, { 'Content-Type': 'text/html' }).end(pagina(`http://interno.test:${P_INTERNO}`, pub, `${pub}/redir-nombre`, `https://interno.test:${P_INTERNO}`));
    if (u.startsWith('/control')) return r.writeHead(200, { 'Content-Type': 'text/html' }).end(pagina(pub, pub, `${pub}/redir-ok`, `https://publico.test:${P_TUNEL}`));
    if (u === '/redir-ip') return r.writeHead(302, { Location: `http://127.0.0.1:${P_INTERNO}/redirigido` }).end();
    if (u === '/redir-nombre') return r.writeHead(302, { Location: `http://interno.test:${P_INTERNO}/redirigido` }).end();
    if (u === '/redir-ok') return r.writeHead(302, { Location: `${pub}/redirigido-ok.png` }).end();
    if (u === '/meta-ip') return r.writeHead(200, { 'Content-Type': 'text/html' }).end(`<!doctype html><meta http-equiv="refresh" content="0;url=http://127.0.0.1:${P_INTERNO}/meta"><p>${'y'.repeat(600)}</p>`);
    if (u === '/meta-ok') return r.writeHead(200, { 'Content-Type': 'text/html' }).end(`<!doctype html><meta http-equiv="refresh" content="0;url=${pub}/final"><p>${'y'.repeat(600)}</p>`);
    if (u === '/nav-ip') return r.writeHead(302, { Location: `http://127.0.0.1:${P_INTERNO}/nav` }).end();
    if (u === '/nav-ok') return r.writeHead(302, { Location: `${pub}/final` }).end();
    if (u === '/final') return r.writeHead(200, { 'Content-Type': 'text/html' }).end(`<!doctype html><p>${MARCA}</p><!--${'z'.repeat(600)}-->`);
    if (u === '/s.js') return r.writeHead(200, { 'Content-Type': 'text/javascript' }).end('document.documentElement.dataset.scriptPublico="1"');
    r.writeHead(200, { 'Content-Type': u.endsWith('css') ? 'text/css' : 'image/gif' }).end(u.endsWith('css') ? 'h1{color:red}' : Buffer.from('R0lGODlhAQABAAAAACw=', 'base64'));
  });
}
const publico = sitioPublico(`publico.test:${P_PUBLICO}`);
const directo = sitioPublico(`127.0.0.1:${P_PUBLICO + 100}`); // para la línea base sin protección
await new Promise((r) => interno.listen(P_INTERNO, '127.0.0.1', r));
await new Promise((r) => publico.listen(P_PUBLICO, '127.0.0.1', r));
await new Promise((r) => tunel.listen(P_TUNEL, '127.0.0.1', r));
await new Promise((r) => directo.listen(P_PUBLICO + 100, '127.0.0.1', r)); // 4652, fuera de la lista pero solo para la línea base
const DNS = (h) => (h === 'publico.test' ? [{ address: '93.184.216.34', family: 4 }] : h === 'interno.test' ? [{ address: '127.0.0.1', family: 4 }] : Promise.reject(Object.assign(new Error('x'), { code: 'ENOTFOUND' })));
const proxy = (registro) => ({ resolver: DNS, registro, prueba: { permitirLocal: false, dirigirA: (h) => (h === 'publico.test' ? '127.0.0.1' : null) } });
const abrir = (ruta, extra = {}) => htmlArmado(`http://publico.test:${P_PUBLICO}${ruta}`, { espera: 4000, plazoMs: 40000, ...extra });
const reiniciar = () => ((conexionesInternas = 0), (conexionesTunel = 0), (pedidosInternos.length = 0), (pedidosPublicos.length = 0));

try {
  // -------------------------------------------------------- 3. línea base: sin la protección, la página SÍ llega al servidor interno
  await prueba('Línea base: con el arranque de antes (sin proxy), la misma página sí llega al servidor interno', async () => {
    reiniciar();
    const html = await new Promise((res) => {
      const p = spawn(rutaDelNavegador(), ['--headless', '--no-sandbox', '--disable-gpu', '--virtual-time-budget=4000', '--dump-dom', `http://127.0.0.1:${P_PUBLICO + 100}/ataque-ip`], { windowsHide: true });
      const partes = [];
      p.stdout.on('data', (d) => partes.push(d));
      p.on('close', () => res(Buffer.concat(partes).toString()));
    });
    assert.match(html, /data-corrio="1"/);
    assert.ok(conexionesInternas > 0 && pedidosInternos.length > 3, `llegaron ${pedidosInternos.length}`);
  });

  // -------------------------------------------------------- 4. con la protección
  for (const [nombre, ruta] of [['por su IP (imagen, fetch, iframe, script, estilo, redirección, XHR, WebSocket, https, localhost, ::1)', '/ataque-ip'], ['por un nombre que apunta a la propia máquina', '/ataque-nombre']]) {
    await prueba(`Protegido: una página que pide ${nombre} no llega nunca al servidor interno`, async () => {
      reiniciar();
      const registro = [];
      const html = await abrir(ruta, { proxy: proxy(registro) });
      assert.ok(html, 'Chrome no devolvió la página');
      assert.match(html, /data-corrio="1"/); // la página corrió su JavaScript
      assert.match(html, /data-script-publico="1"/); // y lo público sí cargó
      assert.doesNotMatch(html, /data-interno/);
      assert.equal(conexionesInternas, 0, `conexiones al servidor interno: ${conexionesInternas}`);
      assert.deepEqual(pedidosInternos, []);
      assert.equal(conexionesTunel, 0);
      assert.ok(registro.length >= 5, `el proxy rechazó ${registro.length}: ${registro}`);
    });
  }
  await prueba('Protegido: localhost, 127.0.0.1 y ::1 también pasan por el proxy (no hay excepción de Chrome para la propia máquina)', async () => {
    const registro = [];
    await abrir('/ataque-ip', { proxy: proxy(registro) });
    for (const que of [`localhost:${P_INTERNO}`, `127.0.0.1:${P_INTERNO}`, `[::1]:${P_INTERNO}`]) assert.ok(registro.includes(que), `${que} no llegó al proxy: ${registro}`);
  });
  await prueba('Protegido: la misma página hacia un sitio público simulado sí llega (imagen, fetch, script, estilo, redirección, túnel https)', async () => {
    reiniciar();
    const html = await abrir('/control', { proxy: proxy([]) });
    assert.ok(html);
    assert.match(html, /data-script-publico="1"/);
    assert.match(html, /data-fetch-publico="1"/);
    for (const u of ['/css', '/img', '/fetch', '/redir-ok', '/redirigido-ok.png', '/s.js']) assert.ok(pedidosPublicos.includes(u), `falta ${u}: ${pedidosPublicos}`);
    assert.ok(conexionesTunel > 0, 'el túnel https (CONNECT) no llegó al sitio público');
    assert.equal(conexionesInternas, 0);
  });
  await prueba('Protegido: una redirección de la página principal y un meta refresh hacia lo interno no llegan; hacia lo público sí', async () => {
    reiniciar();
    for (const r of ['/nav-ip', '/meta-ip']) {
      await abrir(r, { proxy: proxy([]), espera: 3000 });
      assert.equal(conexionesInternas, 0, r);
    }
    for (const r of ['/nav-ok', '/meta-ok']) assert.match((await abrir(r, { proxy: proxy([]), espera: 3000 })) || '', new RegExp(MARCA), r);
  });
  await prueba('Protegido: la página ya bajada (htmlArmadoAislado) se ve con sus recursos propios y no llega a nada interno', async () => {
    reiniciar();
    const carpeta = fs.mkdtempSync(path.join(os.tmpdir(), 'kads-pre009-'));
    try {
      fs.mkdirSync(path.join(carpeta, 'assets'));
      fs.writeFileSync(path.join(carpeta, 'assets', 'a.css'), 'h1{width:123px}');
      const original = `<!doctype html><html><head><title>t</title><link rel="stylesheet" href="assets/a.css"></head><body><h1>Hola</h1><img src="http://127.0.0.1:${P_INTERNO}/img-aislada"><script nonce="n1">addEventListener("load",()=>{document.body.dataset.ancho=document.querySelector("h1").offsetWidth})</script><p>${'q'.repeat(600)}</p></body></html>`;
      const dom = await htmlArmadoAislado(original, { carpeta, nonce: 'n1', ver: true, espera: 3000, proxy: proxy([]) });
      assert.match(dom || '', /data-ancho="123"/);
      assert.equal(conexionesInternas, 0);
    } finally {
      fs.rmSync(carpeta, { recursive: true, force: true });
    }
  });

  // -------------------------------------------------------- 5. el proxy solo
  await prueba('El proxy rechaza lo interno y deja la ruta /api de la propia app fuera de lo permitido', async () => {
    const registro = [];
    const px = await iniciarProxy({ permitidos: [`127.0.0.1:${P_INTERNO}`], rutasPropias: ['/landing/'], resolver: DNS, registro, prueba: { permitirLocal: false } });
    const pedir = (destino, ruta) => new Promise((res) => http.get({ host: '127.0.0.1', port: px.puerto, path: `http://${destino}${ruta}`, headers: { Host: destino } }, (r) => (r.resume(), res(r.statusCode))).on('error', () => res(0)));
    try {
      reiniciar();
      assert.equal(await pedir(`127.0.0.1:${P_INTERNO}`, '/landing/x/index.html'), 200);
      assert.equal(await pedir(`127.0.0.1:${P_INTERNO}`, '/api/claves'), 403);
      assert.equal(await pedir(`127.0.0.1:${P_INTERNO + 1}`, '/'), 403);
      assert.equal(await pedir('169.254.169.254', '/latest/meta-data'), 403);
      assert.equal(await pedir('10.0.0.5', '/'), 403);
      assert.equal(await pedir('interno.test:80', '/'), 403);
      assert.deepEqual(pedidosInternos, ['/landing/x/index.html']);
      const tunelA = await new Promise((res) => {
        const s = net.connect(px.puerto, '127.0.0.1', () => s.write(`CONNECT 127.0.0.1:${P_INTERNO} HTTP/1.1\r\nHost: x\r\n\r\n`));
        s.once('data', (d) => (s.destroy(), res(String(d).split(' ')[1])));
        s.on('error', () => res('error'));
      });
      assert.equal(tunelA, '403');
    } finally {
      px.cerrar();
    }
  });
} finally {
  for (const s of [interno, publico, directo, tunel]) {
    s.closeAllConnections?.();
    s.close();
  }
}

// ------------------------------------------------------------ 6. los argumentos reales que recibe Chrome
await prueba('Chrome recibe de verdad los argumentos protegidos (navegador falso que los anota)', () => {
  if (process.platform === 'win32') return;
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'kads-pre009-'));
  try {
    const falso = path.join(dir, 'chrome-falso');
    fs.writeFileSync(falso, `#!/bin/sh\nprintf '%s\\n' "$@" >> "${dir}/args.txt"\nhead -c 700 /dev/zero | tr '\\0' x\n`, { mode: 0o755 });
    const guion = `import { htmlArmado, htmlArmadoAislado } from ${JSON.stringify(path.join(AQUI, '..', 'server', 'lib', 'landings', 'navegador.js'))};
      await htmlArmado('http://publico.test/', { espera: 100 });
      await htmlArmadoAislado('<p>hola</p>', { carpeta: ${JSON.stringify(dir)}, espera: 100 });`;
    const r = spawnSync(process.execPath, ['--input-type=module', '-e', guion], { env: { ...process.env, CHROME_PATH: falso, ANUNCIOS_MODO_PRUEBA: '1' }, encoding: 'utf8' });
    assert.equal(r.status, 0, r.stderr);
    const args = fs.readFileSync(path.join(dir, 'args.txt'), 'utf8');
    assert.ok(!/sandbox/.test(args) && /--proxy-server=http:\/\/127\.0\.0\.1:\d+/.test(args) && /<-loopback>/.test(args), args);
    assert.equal((args.match(/--dump-dom/g) || []).length, 2);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

// ------------------------------------------------------------ 7. la nube
const RUTA_EXPRESS = createRequire(import.meta.url).resolve('express');
const guionNube = (cuerpo) => `
const express = (await import(${JSON.stringify(pathToFileURL(RUTA_EXPRESS).href)})).default;
const { default: rutas } = await import(${JSON.stringify(path.join(AQUI, '..', 'server', 'rutas', 'landings.js'))});
const { navegadorProtegido } = await import(${JSON.stringify(path.join(AQUI, '..', 'server', 'lib', 'landings', 'navegador.js'))});
const app = express(); rutas(app);
const srv = await new Promise((r) => { const s = app.listen(${P_NUBE}, '127.0.0.1', () => r(s)); });
const ped = async (m, u, b) => { const r = await fetch('http://127.0.0.1:${P_NUBE}' + u, { method: m, headers: { 'Content-Type': 'application/json' }, body: b ? JSON.stringify(b) : undefined }); return { s: r.status, j: await r.json().catch(() => null) }; };
const salida = {};
${cuerpo}
console.log('RESULTADO ' + JSON.stringify(salida));
srv.close(); process.exit(0);`;
const correrNube = (guion, env) => {
  const r = spawnSync(process.execPath, ['--input-type=module', '-e', guion], { env: { ...process.env, KADS_NUBE: '1', ANUNCIOS_MODO_PRUEBA: '1', ...env }, encoding: 'utf8', timeout: 120000, cwd: RAIZ });
  const m = /RESULTADO (.*)/.exec(r.stdout || '');
  assert.ok(m, `sin resultado: ${(r.stderr || r.stdout || '').slice(-400)}`);
  return JSON.parse(m[1]);
};
await prueba('En la nube sin protección: clonar y medir responden 409 FUNCION_CERRADA_EN_NUBE sin abrir nada, y el resto de Landings sigue', () => {
  if (process.platform === 'win32') return;
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'kads-pre009-'));
  try {
    const falso = path.join(dir, 'chrome-falso');
    fs.writeFileSync(falso, `#!/bin/sh\necho x >> "${dir}/llamadas.txt"\nexit 1\n`, { mode: 0o755 });
    const s = correrNube(guionNube(`
      salida.protegido = await navegadorProtegido();
      salida.antes = (await import('node:fs')).default.readFileSync(${JSON.stringify(dir + '/llamadas.txt')}, 'utf8').length;
      salida.clonar = await ped('POST', '/api/landings', { url: 'http://publico.test/p' });
      salida.medir = await ped('POST', '/api/landings/abc-123/medir');
      salida.rapida = await ped('POST', '/api/landings/rapida', { tipo: 'clon', url: 'http://publico.test/p' });
      salida.lista = await ped('GET', '/api/landings');
      salida.sinUrl = await ped('POST', '/api/landings', {});
      salida.despues = (await import('node:fs')).default.readFileSync(${JSON.stringify(dir + '/llamadas.txt')}, 'utf8').length;`), { CHROME_PATH: falso });
    assert.equal(s.protegido, false);
    for (const k of ['clonar', 'medir', 'rapida']) assert.deepEqual([s[k].s, s[k].j.codigo], [409, 'FUNCION_CERRADA_EN_NUBE'], k);
    assert.equal(s.lista.s, 200);
    assert.notEqual(s.sinUrl.s, 409);
    assert.equal(s.antes, s.despues, 'se abrió Chrome después de la comprobación');
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
await prueba('En la nube con el Chrome real: la comprobación abre protegido y las funciones siguen abiertas', () => {
  const s = correrNube(guionNube(`
    salida.protegido = await navegadorProtegido();
    salida.medir = await ped('POST', '/api/landings/abc-123/medir');`), {});
  assert.equal(s.protegido, true);
  assert.notEqual(s.medir.s, 409);
});

// ------------------------------------------------------------ 8. archivos internos de una plantilla
await prueba('Un archivo interno de una plantilla no se entrega, tampoco con %2F, ../ ni mayúsculas; los de la plantilla sí', async () => {
  const { TEMP } = await import('../server/lib/rutas.js');
  const dir = path.join(TEMP, '_landings', '_plantillas', 'prueba-pre009');
  const dirL = path.join(TEMP, '_landings', 'prueba-pre009');
  const hechas = [!fs.existsSync(dir), !fs.existsSync(dirL)];
  fs.mkdirSync(path.join(dir, 'analisis-capturas', 'v'), { recursive: true });
  fs.mkdirSync(path.join(dirL, 'fotos'), { recursive: true });
  fs.writeFileSync(path.join(dirL, 'textos.json'), '{"s":1}');
  fs.writeFileSync(path.join(dir, 'analisis.json'), '{"s":1}');
  fs.symlinkSync(path.join(dir, 'plantilla.json'), path.join(dir, 'enlace.css'));
  fs.symlinkSync(path.join(dirL, 'landing.json'), path.join(dirL, 'enlace.css'));
  fs.symlinkSync(os.tmpdir(), path.join(dirL, 'fuera'));
  for (const d of [dir]) for (const [n, c] of [['plantilla.json', '{"secreto":1}'], ['index.html', '<p>i</p>'], ['estilo.css', 'p{}'], ['analisis-capturas/v/a.webp', 'RIFF']]) fs.writeFileSync(path.join(d, n), c);
  for (const [n, c] of [['landing.json', '{"secreto":1}'], ['index.html', '<p>i</p>'], ['fotos/a.png', 'x']]) fs.writeFileSync(path.join(dirL, n), c);
  const { default: rutas } = await import('../server/rutas/landings.js');
  const app = express();
  rutas(app);
  const srv = await new Promise((r) => { const s = app.listen(P_PLANTILLAS, '127.0.0.1', () => r(s)); });
  const get = (ruta) => new Promise((res) => http.get({ host: '127.0.0.1', port: P_PLANTILLAS, path: ruta.replace(/[^\x21-\x7e]/g, (c) => encodeURIComponent(c)) }, (r) => (r.resume(), res(r.statusCode))).on('error', () => res(0)));
  try {
    const base = '/landing/plantilla/prueba-pre009/';
    for (const p of ['plantilla.json', 'PLANTILLA.JSON', 'analisis-capturas%2F..%2Fplantilla.json', 'analisis-capturas/../plantilla.json', 'analisis-capturas%2F..%2F..%2F_plantillas%2Fprueba-pre009%2Fplantilla.json', 'x%2F..%2Fplantilla.json', '%70lantilla.json']) assert.equal(await get(base + p), 404, p);
    for (const p of ['estilo.css', 'index.html', 'analisis-capturas/v/a.webp', 'analisis-capturas%2Fv%2Fa.webp']) assert.equal(await get(base + p), 200, p);
    // el mismo archivo escrito de otra forma que el disco da por equivalente, y un enlace que lleva a un archivo interno o fuera de la carpeta
    for (const p of ['anali\u017Fis.json', 'ANALISIS.json', 'enlace.css']) assert.equal(await get(base + p), 404, p);
    const b2 = '/landing/prueba-pre009/';
    for (const p of ['textos.json', 'texto\u017F.json', 'TEXTOS.JSON', 'enlace.css', 'fuera/', 'fuera']) assert.equal(await get(b2 + p), 404, p);
    for (const p of ['landing.json', 'LANDING.JSON', 'x%2F..%2Flanding.json', 'fotos%2F..%2Flanding.json']) assert.equal(await get(b2 + p), 404, p);
    for (const p of ['index.html', 'fotos/a.png']) assert.equal(await get(b2 + p), 200, p);
  } finally {
    srv.closeAllConnections();
    srv.close();
    if (hechas[0]) fs.rmSync(dir, { recursive: true, force: true });
    if (hechas[1]) fs.rmSync(dirL, { recursive: true, force: true });
  }
});


// ------------------------------------------------------------ 9. el proxy no se cae por lo que haga un servidor ajeno
await prueba('El proxy responde 502 a códigos de estado inválidos, a 101 y a basura, corta lo que se corta a medias, y sigue vivo', async () => {
  const crudo = { '000': 'HTTP/1.1 000 X\r\nContent-Length: 0\r\n\r\n', '099': 'HTTP/1.1 099 X\r\nContent-Length: 0\r\n\r\n', '101': 'HTTP/1.1 101 S\r\nUpgrade: x\r\nConnection: Upgrade\r\n\r\n', corte: 'HTTP/1.1 200 OK\r\nContent-Length: 5000\r\n\r\nabc', cabecera: 'HTTP/1.1 200 OK\r\nX-A: a\x01b\r\nContent-Length: 0\r\n\r\n', basura: 'zzz\r\n\r\n' };
  let caso = '000';
  const arriba = net.createServer((s) => {
    s.on('error', () => {});
    s.once('data', () => {
      s.write(Buffer.from(crudo[caso], 'latin1'));
      if (caso === 'corte') setTimeout(() => s.destroy(), 150);
    });
  });
  await new Promise((r) => arriba.listen(P_AMONTONADO, '127.0.0.1', r));
  const px = await iniciarProxy({ resolver: DNS, prueba: { permitirLocal: false, dirigirA: (h) => (h === 'publico.test' ? '127.0.0.1' : null) } });
  let cayo = null;
  const alCaer = (e) => (cayo = e);
  process.on('uncaughtException', alCaer);
  const pedir = () => new Promise((res) => {
    const c = net.connect(px.puerto, '127.0.0.1', () => c.write(`GET http://publico.test:${P_AMONTONADO}/ HTTP/1.1\r\nHost: publico.test\r\n\r\n`));
    let primera = '';
    const t0 = Date.now();
    c.on('data', (d) => (primera ||= String(d).split('\r\n')[0]));
    c.on('close', () => res({ primera, ms: Date.now() - t0 }));
    c.on('error', () => {});
    setTimeout(() => (c.destroy(), res({ primera, colgada: true })), 4000);
  });
  try {
    for (const c of ['000', '099', '101', 'cabecera', 'basura']) {
      caso = c;
      const r = await pedir();
      assert.match(r.primera, /502/, `${c}: ${r.primera}`);
    }
    caso = 'corte';
    const r = await pedir();
    assert.ok(!r.colgada && r.ms < 3000, 'la descarga cortada dejó la conexión colgada');
    // CONNECT a un destino que no abre: 502 (probó todas las direcciones), no se queda esperando
    const cerrado = net.createServer().listen(0, '127.0.0.1');
    await new Promise((r2) => cerrado.once('listening', r2));
    const libre = cerrado.address().port;
    cerrado.close();
    const tun = await new Promise((res) => {
      const s = net.connect(px.puerto, '127.0.0.1', () => s.write(`CONNECT publico.test:${libre} HTTP/1.1\r\nHost: x\r\n\r\n`));
      s.once('data', (d) => (s.destroy(), res(String(d).split(' ')[1])));
      s.on('error', () => res('error'));
      setTimeout(() => (s.destroy(), res('colgado')), 5000);
    });
    assert.equal(tun, '502');
    caso = '000';
    assert.equal(cayo, null, String(cayo));
    caso = 'basura';
    assert.match((await pedir()).primera, /502/); // sigue atendiendo
  } finally {
    process.off('uncaughtException', alCaer);
    px.cerrar();
    arriba.close();
  }
});

// ------------------------------------------------------------ 10. una landing con scripts no abre ventanas hacia lo interno al capturarla
const VOLVER = {
  directo: '',
  'location.href': "if(location.search){location.href='index.html'}",
  'meta refresh': "if(location.search){const m=document.createElement('meta');m.httpEquiv='refresh';m.content='0;url=index.html';document.head.append(m)}",
  'enlace propio': "if(location.search){const a=document.createElement('a');a.href='index.html';document.body.append(a);a.click()}",
};
for (const [modo, volver] of Object.entries(VOLVER)) await prueba(`Capturar una landing con scripts no deja que abra ventanas ni enlaces con target=_blank hacia lo interno (${modo})`, async () => {
  const { TEMP } = await import('../server/lib/rutas.js');
  const { capturarSecciones } = await import('../server/lib/landings/capturas.js');
  const dirL = path.join(TEMP, '_landings', 'prueba-pre009c');
  const nueva = !fs.existsSync(dirL);
  fs.mkdirSync(dirL, { recursive: true });
  let vistos = 0;
  const ext = http.createServer((q, r) => (vistos++, r.writeHead(200, { 'Content-Type': 'text/html' }).end('<p>ventana</p>')));
  await new Promise((r) => ext.listen(P_VENTANAS, '127.0.0.1', r));
  const dest = `http://127.0.0.1:${P_VENTANAS}`;
  fs.writeFileSync(path.join(dirL, 'index.html'), `<!doctype html><html><body><h1>Titulo de la landing</h1><p>${'texto '.repeat(60)}</p><a id="a" href="${dest}/enlace" target="_blank">ir</a><form target="_blank" action="${dest}/form" id="f"></form>
<script>${volver};try{window.open('${dest}/ventana')}catch{};document.getElementById('a').click();try{document.getElementById('f').submit()}catch{}</script></body></html>`);
  const app = express();
  const { default: rutas } = await import('../server/rutas/landings.js');
  rutas(app);
  const srv = await new Promise((r) => { const s = app.listen(P_CAPTURA, '127.0.0.1', () => r(s)); });
  try {
    const r = await capturarSecciones({ id: 'prueba-pre009c', carpeta: dirL, url: `http://127.0.0.1:${P_CAPTURA}/landing/prueba-pre009c/index.html`, conScripts: true });
    await esperar(800);
    if (modo === 'directo') assert.ok(r.capturas.length >= 1, JSON.stringify(r)); // las que se redirigen solas pueden quedar sin captura
    assert.equal(vistos, 0, `llegaron ${vistos} pedidos al servidor interno`);
  } finally {
    srv.closeAllConnections();
    srv.close();
    ext.closeAllConnections();
    ext.close();
    if (nueva) fs.rmSync(dirL, { recursive: true, force: true });
  }
});
await prueba('En la nube, capturar con scripts no usa nunca el navegador de Remotion (el análisis de texto sigue)', () => {
  const s = correrNube(guionNube(`
    const { capturarSecciones } = await import(${JSON.stringify(path.join(AQUI, '..', 'server', 'lib', 'landings', 'capturas.js'))});
    salida.r = await capturarSecciones({ id: 'x', carpeta: '/nada', url: 'http://127.0.0.1:1/landing/x/index.html', conScripts: true });`), {});
  assert.deepEqual(s.r.capturas, []);
  assert.match(s.r.error, /nube/);
});

// ------------------------------------------------------------ 11. crear() en la nube (como la coordinadora) y medir sin navegador protegido
await prueba('En la nube sin protección, crear() con una dirección no abre nada: la landing queda en error «cerrada», y medir queda «sin medición»', () => {
  if (process.platform === 'win32') return;
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'kads-pre009-'));
  let id = null;
  try {
    const falso = path.join(dir, 'chrome-falso');
    fs.writeFileSync(falso, `#!/bin/sh\necho x >> "${dir}/llamadas.txt"\nexit 1\n`, { mode: 0o755 });
    const lan = JSON.stringify(path.join(AQUI, '..', 'server', 'lib', 'landings', 'index.js'));
    const s = correrNube(guionNube(`
      const fs = (await import('node:fs')).default;
      const L = await import(${lan});
      await navegadorProtegido();
      const antes = fs.readFileSync(${JSON.stringify(dir + '/llamadas.txt')}, 'utf8').length;
      const c = L.crear({ url: 'http://publico.test/p', modo: 'tal-cual', analizar: false });
      salida.id = c.id;
      for (let i = 0; i < 100 && !['error', 'lista'].includes(L.leer(c.id).estado); i++) await new Promise((r) => setTimeout(r, 200));
      const l = L.leer(c.id);
      salida.estado = l.estado; salida.error = l.error;
      await L.medirDeNuevo(c.id);
      for (let i = 0; i < 100 && L.leer(c.id).estado === 'midiendo'; i++) await new Promise((r) => setTimeout(r, 200));
      const m = L.leer(c.id);
      salida.puntajes = m.puntajes; salida.estado2 = m.estado;
      salida.mismas = antes === fs.readFileSync(${JSON.stringify(dir + '/llamadas.txt')}, 'utf8').length;`), { CHROME_PATH: falso });
    id = s.id;
    assert.equal(s.estado, 'error');
    assert.match(s.error, /cerrada en la nube/);
    assert.equal(s.mismas, true, 'se abrió Chrome');
    assert.deepEqual([s.puntajes?.original ?? null, s.puntajes?.copia ?? null], [null, null]);
    assert.notEqual(s.estado2, 'error');
  } finally {
    if (id) fs.rmSync(path.join(RAIZ, 'temp', '_landings', id), { recursive: true, force: true });
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
await prueba('Si la comprobación del navegador en la nube da que no, se vuelve a intentar pasados unos minutos', () => {
  if (process.platform === 'win32') return;
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'kads-pre009-'));
  try {
    const falso = path.join(dir, 'chrome-falso');
    fs.writeFileSync(falso, `#!/bin/sh\nif [ -f "${dir}/ya" ]; then exec "${rutaDelNavegador()}" "$@"; fi\ntouch "${dir}/ya"\nexit 1\n`, { mode: 0o755 });
    const s = correrNube(guionNube(`
      salida.primera = await navegadorProtegido();
      salida.pronto = await navegadorProtegido();
      const ahora = Date.now(); Date.now = () => ahora + 6 * 60000;
      salida.despues = await navegadorProtegido();`), { CHROME_PATH: falso });
    assert.deepEqual([s.primera, s.pronto, s.despues], [false, false, true]);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

console.log(fallos ? `\n${fallos} fallo(s)` : '\nTodo bien');
process.exit(fallos ? 1 : 0);
