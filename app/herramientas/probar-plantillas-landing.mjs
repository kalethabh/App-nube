// Prueba de MIS PLANTILLAS DE LANDING (lib/landings/mis-plantillas.js, 2026-12-01), sin internet: la app en MODO PRUEBA con
// el Claude falso.
//   node app/herramientas/probar-plantillas-landing.mjs        (PUERTO=<n>, por defecto 4494)
// Revisa: validaciones, subir un HTML (avisa lo que falta), el análisis que APRENDE (fórmulas, estilo, estrategias), la
// vista aislada, crear una landing con la plantilla TAL CUAL (doctype, comentarios, letra y estructura idénticos; solo
// cambian textos e imagen del producto; usa lo aprendido y los precios), las estrategias de las otras plantillas,
// guardar una landing como plantilla (con sus imágenes) y borrar.
import fs from 'node:fs';
import path from 'node:path';
import cp from 'node:child_process';
import http from 'node:http';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const APP = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const RAIZ = path.resolve(APP, '..');
const PUERTO = Number(process.env.PUERTO) || 4494;
const BASE = `http://127.0.0.1:${PUERTO}`;
const dormir = (ms) => new Promise((ok) => setTimeout(ok, ms));
let fallas = 0;
let pasan = 0;
const check = (que, ok, detalle) => {
  if (ok) pasan++;
  else fallas++;
  console.log(`${ok ? '  ok ' : '  MAL'}  ${que}${ok || detalle === undefined ? '' : `\n        ${JSON.stringify(detalle).slice(0, 900)}`}`);
  return Boolean(ok);
};
const creados = { producto: null, landings: [], plantillas: [] };
async function pedir(ruta, o = {}) {
  const cuerpo = o.json !== undefined ? JSON.stringify(o.json) : o.cuerpo;
  const headers = { Accept: 'application/json', ...(o.json !== undefined ? { 'Content-Type': 'application/json' } : {}), ...(o.headers || {}) };
  const r = await fetch(BASE + ruta, { method: o.metodo || (cuerpo !== undefined ? 'POST' : 'GET'), headers, body: cuerpo, signal: AbortSignal.timeout(60000) });
  const texto = await r.text();
  let datos = null;
  try {
    datos = JSON.parse(texto);
  } catch {
    /* no es JSON */
  }
  if (r.ok && datos?.id && o.metodo !== 'DELETE') {
    if (ruta.startsWith('/api/landings/plantillas')) creados.plantillas.push(datos.id);
    if (ruta === '/api/landings/crear-con-plantilla') creados.landings.push(datos.id);
  }
  return { st: r.status, datos, texto, h: r.headers };
}
async function esperar(seg, leer, listo) {
  const hasta = Date.now() + seg * 1000;
  let u = null;
  while (Date.now() < hasta) {
    u = await leer();
    if (listo(u)) return u;
    await dormir(400);
  }
  return u;
}
const subirHtml = (nombre, html) => pedir(`/api/landings/plantillas?nombre=${encodeURIComponent(nombre)}`, { cuerpo: html, headers: { 'Content-Type': 'text/html; charset=utf-8' } });
const plantillaDe = async (id) => (await pedir('/api/landings/plantillas')).datos?.plantillas?.find((p) => p.id === id);
const leerLanding = async (id) => (await pedir(`/api/landings/${id}`)).datos;

const TMP = fs.mkdtempSync(path.join(RAIZ, 'temp', '_probar-plantillas-'));
cp.execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'lavfi', '-i', 'color=c=0x33aa55:s=640x640', '-frames:v', '1', path.join(TMP, 'producto.png')]);

const PLANTILLA = `<!DOCTYPE html>
<html lang="es"><head><meta charset="utf-8"><title>MARCAORIGINAL</title>
<!-- comentario del diseñador: no tocar -->
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Playfair+Display&display=swap">
<style>body{font-family:'Playfair Display',serif}.hero h1{font-size:32px}</style>
</head><body>
<section class="hero" id="inicio"><h1>MARCAORIGINAL: duerme en 7 noches</h1><img class="foto-producto" src="https://cdn.ejemplo.invalid/frasco.jpg" alt="MARCAORIGINAL frasco" width="600" height="600"><p>Sin pastillas y sin levantarte cansada.</p><a class="btn" href="#comprar">Quiero el mío</a></section>
<section class="beneficios"><h2>Por qué funciona</h2><ul><li>Melatonina natural</li><li>Sabor suave</li></ul><img src="img/falta.png" alt="icono"></section>
<section class="oferta" id="comprar"><h2>Lleva 2 y ahorra</h2><p class="precio">$99.900</p></section>
</body></html>
`;

// ------------------------------------------------------------ la app
const ENV = path.join(RAIZ, '.env');
const envPropio = !fs.existsSync(ENV);
if (envPropio) fs.writeFileSync(ENV, '# Lo escribió probar-plantillas-landing.mjs: claves falsas.\nKIE_API_KEY=simulada\nELEVENLABS_API_KEY=simulada\n');
const env = { ...process.env };
for (const k of Object.keys(env)) if (/^(ANTHROPIC_|CLAUDE_CODE_OAUTH|KIE_|ELEVENLABS_|OPENAI_|CODEX_|LANDINGS_)/i.test(k)) delete env[k];
const PUERTO_TIENDA = PUERTO + 7;
Object.assign(env, { ANUNCIOS_PLANTILLA_BASE_URL: `http://127.0.0.1:${PUERTO_TIENDA}/`, PUERTO: String(PUERTO), ANUNCIOS_MODO_PRUEBA: '1', ANUNCIOS_PRUEBA_LIMPIO: '1', ANUNCIOS_SIN_GUARDADO: '1', ANUNCIOS_CLAUDE_BIN: path.join(APP, 'server', 'claude', 'pruebas', 'claude-falso.js'), AIA_MOTOR: 'claude', OFICINA_SIN_SEGUIMIENTO: '1', NO_PROXY: '127.0.0.1,localhost', no_proxy: '127.0.0.1,localhost' });
const log = fs.createWriteStream(path.join(TMP, 'app.log'));
const app = cp.spawn(process.execPath, ['server/index.js'], { cwd: APP, env, stdio: ['ignore', 'pipe', 'pipe'], detached: true });
app.stdout.pipe(log);
app.stderr.pipe(log);
const t0 = Date.now();

// (2026-12-01) una plantilla como la de SCION: el HTML trae poco y el resto lo dibuja su JavaScript desde un archivo de datos
const SHELL = `<!doctype html>
<html lang="es"><head><meta charset="utf-8"><title>MARCAORIGINAL</title>
<link rel="stylesheet" href="estilos.css">
<script src="tienda-data.js" defer></script>
<script src="dibuja.js" defer></script>
</head><body><main><section class="hero"><h1>MARCAORIGINAL Roll-On</h1><p>Cuidado diario de MARCAORIGINAL.</p></section><div id="app"></div></main></body></html>
`;
const DATOS = `// Editable product data. Amounts in COP.
const TIENDA = {
  seller: "MARCAORIGINAL Colombia",
  combos: [
    { quantity: 1, label: "Prueba MARCAORIGINAL", price: 79900, compareAt: 99900 },
    { quantity: 3, label: 'Tratamiento completo con MARCAORIGINAL', price: 149900 },
  ],
  slides: [ { src: "carrusel/01-formula.png", thumb: "carrusel/01-formula-thumb.png", alt: "Fórmula de MARCAORIGINAL" } ],
  faq: [ { q: "¿Cuándo veo resultados? TEXTO-DESDE-DATOS", a: 'Desde la semana 4 de uso diario de MARCAORIGINAL.' } ],
  reviews: [ { name: "Laura P.", body: \`Me encantó MARCAORIGINAL, lo uso todos los días.\` } ],
};
`;
const DIBUJA = `(() => {
  const app = document.getElementById('app');
  const el = (t, txt) => { const e = document.createElement(t); e.textContent = txt; return e; };
  for (const c of TIENDA.combos) app.append(el('p', c.label + ' · $' + c.price));
  for (const s of TIENDA.slides) { const i = new Image(); i.src = s.src; i.alt = s.alt; app.append(i); }
  for (const f of TIENDA.faq) app.append(el('h3', f.q), el('p', f.a));
  app.append(el('button', 'Pedir y pagar al recibir'));
  if (/^\\d+$/.test('12')) app.dataset.ok = '1';
})();
`;
const PNG = () => fs.readFileSync(path.join(TMP, 'producto.png'));
const tiendaLocal = http.createServer((req, res) => {
  const u = req.url.split('?')[0];
  const mapa = { '/': [SHELL, 'text/html'], '/estilos.css': ['body{font-family:Georgia}', 'text/css'], '/tienda-data.js': [DATOS, 'text/javascript'], '/dibuja.js': [DIBUJA, 'text/javascript'] };
  if (mapa[u]) return res.writeHead(200, { 'Content-Type': mapa[u][1] }).end(mapa[u][0].replace('</body>', '<!-- relleno para pasar los 2 KB que pide el clonador fiel -->' + ' '.repeat(2100) + '</body>'));
  if (/^\/carrusel\/.+\.png$/.test(u)) return res.writeHead(200, { 'Content-Type': 'image/png' }).end(PNG());
  res.writeHead(404).end();
});
await new Promise((ok) => tiendaLocal.listen(PUERTO_TIENDA, '127.0.0.1', ok));
const TIENDA_URL = `http://127.0.0.1:${tiendaLocal.address().port}/`;

async function conDatos(prod) {
  // la carpeta entera, archivo por archivo (como lo hace la app)
  let r = await pedir(`/api/landings/plantillas?nombre=SCION%20de%20prueba&carpeta=1&analizar=no`, { cuerpo: SHELL, headers: { 'Content-Type': 'text/html' } });
  const pid = r.datos?.id;
  check('(Carpeta) Guarda el HTML de la carpeta', r.st === 200 && pid && r.datos.origen?.tipo === 'carpeta', r.datos);
  r = await pedir(`/api/landings/plantillas/${pid}/archivos?ruta=${encodeURIComponent('../fuera.js')}`, { metodo: 'PUT', cuerpo: 'x', headers: { 'Content-Type': 'application/octet-stream' } });
  check('(Carpeta) No deja escribir fuera de la plantilla', r.st === 400, r.datos);
  r = await pedir(`/api/landings/plantillas/${pid}/archivos?ruta=plantilla.json`, { metodo: 'PUT', cuerpo: '{}', headers: { 'Content-Type': 'application/octet-stream' } });
  check('(Carpeta) No deja pisar los archivos de la app', r.st === 400, r.datos);
  for (const [ruta, cuerpo] of [['estilos.css', 'body{font-family:Georgia}'], ['tienda-data.js', DATOS], ['dibuja.js', DIBUJA], ['carrusel/01-formula.png', PNG()], ['carrusel/01-formula-thumb.png', PNG()]]) r = await pedir(`/api/landings/plantillas/${pid}/archivos?ruta=${encodeURIComponent(ruta)}`, { metodo: 'PUT', cuerpo, headers: { 'Content-Type': 'application/octet-stream' } });
  const datos = r.datos?.piezas?.datos || [];
  check('(Carpeta) Encuentra su archivo de datos (no el código que solo dibuja)', r.st === 200 && datos.find((d) => d.archivo === 'tienda-data.js')?.tipo === 'datos' && datos.find((d) => d.archivo === 'tienda-data.js')?.precios === 3 && datos.find((d) => d.archivo === 'tienda-data.js')?.imagenes === 2 && !datos.some((d) => d.archivo === 'dibuja.js') && r.datos.piezas.textos > r.datos.piezas.textosHtml + 6 && !r.datos.piezas.faltan.length, r.datos?.piezas);
  r = await pedir(`/landing/plantilla/${pid}/tienda-data.js`);
  check('(Carpeta) Se ve con sus archivos', r.st === 200 && r.texto === DATOS);
  r = await pedir(`/api/landings/plantillas/${pid}/analizar`, { json: {} });
  const p = await esperar(120, () => plantillaDe(pid), (x) => x && !x.trabajando && x.estado !== 'analizando');
  check('(Carpeta) Aprende también de los textos de su archivo de datos', p?.analisis?.vocabulario?.includes('DATOS-LEIDOS'), [p?.analisisError, p?.analisis?.vocabulario]);

  r = await pedir('/api/landings/crear-con-plantilla', { json: { plantillaId: pid, productoId: prod, precios: { uno: '89900', dos: '152900', tres: '199900' } } });
  const l = await esperar(180, () => leerLanding(r.datos?.id), (d) => ['lista', 'error'].includes(d?.estado));
  const dir = path.join(RAIZ, 'temp', '_landings', l?.id || 'x');
  const js = fs.existsSync(path.join(dir, 'tienda-data.js')) ? fs.readFileSync(path.join(dir, 'tienda-data.js'), 'utf8') : '';
  let valido = false;
  try { new vm.Script(js); valido = Boolean(js); } catch { /* inválido */ }
  check('(Carpeta) La landing queda lista con todos sus archivos', l?.estado === 'lista' && fs.existsSync(path.join(dir, 'estilos.css')) && fs.existsSync(path.join(dir, 'dibuja.js')) && !fs.existsSync(path.join(dir, 'plantilla.json')), [l?.estado, l?.error]);
  check('(Carpeta) Reescribe los textos del archivo de datos en su lugar (comillas dobles, simples y `plantilla`)', valido && /seller: "Sueño Profundo Colombia"/.test(js) && /label: 'Tratamiento completo con Sueño Profundo'/.test(js) && /body: `Me encantó Sueño Profundo/.test(js) && !/MARCAORIGINAL/.test(js), js.slice(0, 700));
  check('(Carpeta) Cambia los precios que pide la IA, en su campo y sin tocar las cantidades', /price: 89900, compareAt: 99900/.test(js) && /quantity: 3, label: '[^']*', price: 89900/.test(js) && l?.adaptada?.datos?.precios === 2, [l?.adaptada, js.match(/combos:[\s\S]*?\]/)?.[0]]);
  check('(Carpeta) Cambia la imagen del carrusel (y su miniatura) por una sola nueva', /src: "assets\/ia-\d+-[a-f0-9]+\.png", thumb: "assets\/ia-\d+-[a-f0-9]+\.png"/.test(js) && js.match(/src: "(assets[^"]+)"/)?.[1] === js.match(/thumb: "(assets[^"]+)"/)?.[1], js.match(/slides:[^\n]*/)?.[0]);
  check('(Carpeta) El código que dibuja la página no cambia su lógica', fs.readFileSync(path.join(dir, 'dibuja.js'), 'utf8').includes("if (/^\\d+$/.test('12')) app.dataset.ok = '1';") && l?.fidelidad?.identica === true, l?.fidelidad);
  return pid;
}

async function desdeLandingConDatos() {
  let r = await pedir('/api/landings', { json: { url: TIENDA_URL, modo: 'tal-cual', motor: 'claude', analizar: false } });
  const id = r.datos?.id;
  if (id) creados.landings.push(id);
  const l = await esperar(180, () => leerLanding(id), (d) => ['lista', 'error'].includes(d?.estado));
  check('(URL) Clona la landing que se dibuja con JavaScript', l?.estado === 'lista', [l?.estado, l?.error]);
  r = await pedir('/api/landings/plantillas/desde-landing', { json: { landingId: id, nombre: 'Desde la URL', analizar: false } });
  const dir = path.join(RAIZ, 'temp', '_landings', '_plantillas', r.datos?.id || 'x');
  const html = fs.existsSync(path.join(dir, 'original.html')) ? fs.readFileSync(path.join(dir, 'original.html'), 'utf8') : '';
  check('(URL) «Guardar como plantilla» baja su archivo de datos y sus imágenes a la plantilla', r.st === 200 && fs.readFileSync(path.join(dir, 'tienda-data.js'), 'utf8') === DATOS && fs.existsSync(path.join(dir, 'carrusel', '01-formula.png')) && /src="tienda-data\.js"/.test(html) && r.datos?.piezas?.datos?.some((d) => d.archivo === 'tienda-data.js'), [r.st, r.datos?.piezas, r.datos?.avisos]);
  return r.datos?.id;
}

// (2026-12-01h) las dos formas del pedido: clonar tal cual PARA un producto, y crear desde cero sobre la base (SCION)
const leerJs = (id) => { const f = path.join(RAIZ, 'temp', '_landings', id || 'x', 'tienda-data.js'); return fs.existsSync(f) ? fs.readFileSync(f, 'utf8') : ''; };
const jsValido = (js) => { try { new vm.Script(js); return Boolean(js); } catch { return false; } };
async function clonarParaProducto(prod) {
  let r = await pedir('/api/landings', { json: { url: TIENDA_URL, modo: 'clon-producto' } });
  check('(Clonar para producto) Pide el producto', r.st === 400, r);
  r = await pedir('/api/landings', { json: { url: TIENDA_URL, modo: 'clon-producto', productoId: prod, precios: { uno: '89900', dos: '152900', tres: '199900' } } });
  const id = r.datos?.id;
  if (id) creados.landings.push(id);
  const l = await esperar(240, () => leerLanding(id), (d) => ['lista', 'error'].includes(d?.estado));
  const js = leerJs(id);
  check('(Clonar para producto) Queda lista, clonada tal cual y con estructura idéntica', l?.estado === 'lista' && l?.modo === 'plantilla' && l?.clonadaDe === TIENDA_URL && l?.fidelidad?.identica === true, [l?.estado, l?.error, l?.fidelidad, l?.progreso]);
  check('(Clonar para producto) Reescribe su archivo de datos para el producto (sin romperlo)', jsValido(js) && /Sueño Profundo/.test(js) && !/MARCAORIGINAL/.test(js) && /price: 89900/.test(js), js.slice(0, 500));
  const pls = (await pedir('/api/landings/plantillas')).datos?.plantillas || [];
  const pl = pls.find((x) => x.id === l?.plantillaPropia?.id);
  if (pl) creados.plantillas.push(pl.id);
  check('(Clonar para producto) Aprende sus textos y queda también en «Con mi plantilla»', pl?.analisis?.formulas?.length > 0 && pl?.origen?.landingId === id && l?.analisis?.secciones?.length > 0, [pl?.estado, pl?.analisisError]);
}

async function crearDesdeCero(prod) {
  let r = await pedir('/api/landings/plantilla-base');
  check('(Desde cero) La base es la plantilla SCION (aquí, la tienda local)', r.st === 200 && r.datos?.url === TIENDA_URL && r.datos?.plantilla === null, r.datos);
  r = await pedir('/api/landings/crear-desde-cero', { json: { productoId: prod } });
  check('(Desde cero) Sin investigación de mercado no empieza', r.st === 409 && /investigación/.test(r.datos?.error || ''), r);
  const pd = path.join(RAIZ, 'temp', '_productos', prod, 'investigacion');
  fs.mkdirSync(pd, { recursive: true });
  fs.writeFileSync(path.join(pd, 'investigacion.json'), JSON.stringify({ producto: 'Sueño Profundo', pais: 'Colombia', veredicto: { viable: 'si', texto: 'Prueba' }, alertas: ['Investigación sintética'] }));
  const ids = [];
  for (const k of [1, 2]) {
    r = await pedir('/api/landings/crear-desde-cero', { json: { productoId: prod, precios: { uno: '89900', dos: '152900', tres: '199900' } } });
    ids.push(r.datos?.id);
    if (r.datos?.id) creados.landings.push(r.datos.id);
    const l = await esperar(240, () => leerLanding(r.datos?.id), (d) => ['lista', 'error'].includes(d?.estado));
    const js = leerJs(l?.id);
    if (k === 1) {
      check('(Desde cero) Trae la base la primera vez y la landing sale de ella, idéntica', l?.estado === 'lista' && l?.desdeCero === true && l?.plantillaPropia?.base === true && l?.fidelidad?.identica === true && (l?.progreso || []).some((t) => /base/.test(t)), [l?.estado, l?.error, l?.progreso]);
      check('(Desde cero) Escribe el archivo de datos con el producto de la investigación', jsValido(js) && /Sueño Profundo/.test(js) && !/MARCAORIGINAL/.test(js), js.slice(0, 400));
    } else check('(Desde cero) La segunda vez reutiliza la base (no la trae de nuevo)', l?.estado === 'lista' && !(l?.progreso || []).some((t) => /solo la primera vez/.test(t)), l?.progreso);
  }
  const bases = ((await pedir('/api/landings/plantillas')).datos?.plantillas || []).filter((x) => x.base === true);
  for (const b of bases) creados.plantillas.push(b.id);
  check('(Desde cero) Una sola plantilla base, ya aprendida', bases.length === 1 && bases[0].analisis?.formulas?.length > 0, bases.map((b) => [b.id, b.estado]));
}

async function principal() {
  let arriba = false;
  for (let i = 0; i < 120 && !arriba; i++) {
    try {
      arriba = (await pedir('/api/estilos')).st === 200;
    } catch {
      await dormir(500);
    }
  }
  if (!check('La app de prueba arranca', arriba)) return;
  let r = await pedir('/api/productos', { json: { nombre: 'Sueño Profundo', tipo: 'fisico', descripcion: 'Unas gotas de melatonina para dormir mejor.' } });
  const prod = r.datos?.id;
  creados.producto = prod;
  await pedir(`/api/productos/${prod}/fotos/1`, { metodo: 'PUT', cuerpo: fs.readFileSync(path.join(TMP, 'producto.png')), headers: { 'Content-Type': 'image/png' } });

  // validaciones
  r = await subirHtml('Vacía', '   ');
  check('Sin HTML: lo pide', r.st === 400, r.datos);
  r = await subirHtml('Texto', 'hola, esto no es una página');
  check('Algo que no es una página: lo rechaza', r.st === 400 && /html/i.test(r.datos?.error || ''), r.datos);
  r = await pedir('/api/landings/crear-con-plantilla', { json: { plantillaId: 'no-existe-123', productoId: prod } });
  check('Crear con una plantilla que no existe: 404', r.st === 404, r.datos);

  // subir la plantilla
  r = await subirHtml('Gotas MARCA', PLANTILLA);
  const pid = r.datos?.id;
  check('Sube el HTML como plantilla', r.st === 200 && pid && r.datos.piezas?.textos >= 8 && r.datos.piezas?.imagenes === 2, r.datos);
  check('Avisa el archivo local que no vino', (r.datos?.avisos || []).some((a) => /img\/falta\.png/.test(a)), r.datos?.avisos);
  const carpetaP = path.join(RAIZ, 'temp', '_landings', '_plantillas', pid || 'x');
  check('Guarda el HTML original byte a byte', fs.existsSync(path.join(carpetaP, 'original.html')) && fs.readFileSync(path.join(carpetaP, 'original.html'), 'utf8') === PLANTILLA);
  let p = await esperar(90, () => plantillaDe(pid), (x) => x && !x.trabajando && x.estado !== 'analizando');
  check('Aprende de la plantilla: fórmulas, estilo y estrategias', p?.analisis?.formulas?.[0]?.formula === 'resultado + plazo' && p.analisis.estrategias?.length === 1 && p.analisis.estilo?.tono && p.analisis.vocabulario?.length, [p?.analisisError, p?.analisis]);
  check('No queda la marca de la plantilla en la lista como landing', !(await pedir('/api/landings')).datos?.landings?.some((l) => l.id === pid));

  // la vista aislada
  r = await pedir(`/landing/plantilla/${pid}/index.html`);
  check('La plantilla se ve tal cual, aislada (sandbox)', r.st === 200 && r.texto === PLANTILLA && /sandbox/.test(r.h.get('content-security-policy') || ''), r.st);
  r = await pedir(`/landing/plantilla/${pid}/plantilla.json`);
  check('No deja ver sus datos internos', r.st === 404);

  // crear con ella
  r = await pedir('/api/landings/crear-con-plantilla', { json: { plantillaId: pid } });
  check('Sin producto: lo pide', r.st === 400, r.datos);
  r = await pedir('/api/landings/crear-con-plantilla', { json: { plantillaId: pid, productoId: prod, precios: { uno: '1' } } });
  check('Precios a medias: los pide completos', r.st === 400, r.datos);
  r = await pedir('/api/landings/crear-con-plantilla', { json: { plantillaId: pid, productoId: prod, precios: { uno: '89900', dos: '152900', tres: '199900' } } });
  const lid = r.datos?.id;
  check('Empieza la landing con la plantilla', r.st === 200 && r.datos?.modo === 'plantilla' && r.datos?.plantillaPropia?.id === pid, r.datos);
  let l = await esperar(180, () => leerLanding(lid), (d) => ['lista', 'error'].includes(d?.estado));
  const h = fs.readFileSync(path.join(RAIZ, 'temp', '_landings', lid || 'x', 'index.html'), 'utf8');
  check('Queda lista', l?.estado === 'lista', [l?.estado, l?.error, l?.progreso]);
  check('Estructura idéntica a la plantilla (comprobada)', l?.fidelidad?.identica === true && l.fidelidad.elementos > 10, l?.fidelidad);
  check('Conserva doctype, comentario, su letra y su CSS (sin Inter)', h.startsWith('<!DOCTYPE html>') && h.includes('<!-- comentario del diseñador: no tocar -->') && h.includes('family=Playfair+Display') && !/Inter/.test(h), h.slice(0, 400));
  check('Cambia los textos del producto', /<h1>Sueño Profundo: duerme en 7 noches[^<]*<\/h1>/.test(h) && !/MARCAORIGINAL: duerme/.test(h), h.match(/<h1>[^<]*<\/h1>/)?.[0]);
  check('Le llegó lo que aprendió de la plantilla y los precios', /FORMULA-APRENDIDA/.test(h) && /PRECIOS-OK/.test(h), h.match(/<h1>[^<]*<\/h1>/)?.[0]);
  check('Cambia la imagen del producto por la suya', /class="foto-producto" src="assets\/ia-0-[a-f0-9]+\.png"/.test(h) && l?.adaptada?.imagenes === 1, [l?.adaptada, h.match(/<img class="foto-producto"[^>]*>/)?.[0]]);
  check('El resto del HTML queda igual', h.includes('<section class="oferta" id="comprar"><h2>Lleva 2 y ahorra</h2>') && h.includes('<a class="btn" href="#comprar">Quiero el mío</a>'));

  // una segunda plantilla: sus estrategias llegan a las landings de la primera
  r = await subirHtml('Otra', PLANTILLA.replace('duerme en 7 noches', 'descansa de verdad'));
  const pid2 = r.datos?.id;
  await esperar(90, () => plantillaDe(pid2), (x) => x && !x.trabajando && x.estado !== 'analizando');
  r = await pedir('/api/landings/crear-con-plantilla', { json: { plantillaId: pid, productoId: prod } });
  l = await esperar(180, () => leerLanding(r.datos?.id), (d) => ['lista', 'error'].includes(d?.estado));
  const h2 = l?.id ? fs.readFileSync(path.join(RAIZ, 'temp', '_landings', l.id, 'index.html'), 'utf8') : '';
  check('Usa también las estrategias aprendidas de tus otras plantillas', /ESTRATEGIAS-OTRAS/.test(h2) && !/PRECIOS-OK/.test(h2), h2.match(/<h1>[^<]*<\/h1>/)?.[0]);

  // una landing hecha → plantilla (con sus imágenes)
  r = await pedir('/api/landings/plantillas/desde-landing', { json: { landingId: lid, nombre: 'Desde mi landing', analizar: false } });
  const pid3 = r.datos?.id;
  check('Guarda una landing como plantilla, con sus imágenes', r.st === 200 && r.datos?.origen?.landingId === lid && (fs.existsSync(path.join(RAIZ, "temp", "_landings", "_plantillas", pid3 || "x", "assets")) ? fs.readdirSync(path.join(RAIZ, "temp", "_landings", "_plantillas", pid3 || "x", "assets")) : []).some((f) => f.startsWith('ia-0-')) && r.datos?.piezas?.faltan?.join() === "img/falta.png", r.datos);

  // analizar de nuevo y borrar
  r = await pedir(`/api/landings/plantillas/${pid3}/analizar`, { json: {} });
  p = await esperar(90, () => plantillaDe(pid3), (x) => x && !x.trabajando && x.estado !== 'analizando');
  check('«Analizar» aprende de una plantilla guardada', r.st === 200 && p?.analisis?.estrategias?.length, p?.analisisError);
  // (2026-12-01) lo que salió de la landing real de SCION: el código trae cadenas que no son textos para personas
  const T = await import(path.join(RAIZ, 'app', 'server', 'lib', 'landings', 'textos-js.js'));
  const codigo = ['use strict', '(prefers-reduced-motion: reduce)', 'cubic-bezier(.22,1,.36,1)', '.combo-featured', '0 0 0 7px #006b7825', 'a.btn span', '[data-open]'];
  const humanos = ['Selecciona un tratamiento', '¿Cuándo veo resultados?', 'Hasta 50% OFF', 'Envío gratis'];
  check('El lector de JavaScript no confunde CSS ni selectores con textos', codigo.every((x) => !T.esTextoHumano(x)) && humanos.every((x) => T.esTextoHumano(x)), [codigo.filter((x) => T.esTextoHumano(x)), humanos.filter((x) => !T.esTextoHumano(x))]);
  await clonarParaProducto(prod);
  await crearDesdeCero(prod);
  const pid4 = await conDatos(prod);
  const pid5 = await desdeLandingConDatos();
  for (const x of [pid, pid2, pid3, pid4, pid5]) await pedir(`/api/landings/plantillas/${x}`, { metodo: 'DELETE' });
  r = await pedir('/api/landings/plantillas');
  check('Borrar las quita (y sus carpetas)', !r.datos?.plantillas?.some((x) => [pid, pid2, pid3].includes(x.id)) && !fs.existsSync(carpetaP), r.datos?.plantillas?.map((x) => x.id));
}

try {
  await principal();
} catch (e) {
  check('La prueba no se cae', false, String(e?.stack || e));
} finally {
  try {
    process.kill(-app.pid, 'SIGTERM');
    await dormir(1500);
    process.kill(-app.pid, 'SIGKILL');
  } catch {
    /* ya cerró */
  }
  tiendaLocal.close();
  for (const id of creados.landings) fs.rmSync(path.join(RAIZ, 'temp', '_landings', id), { recursive: true, force: true });
  for (const id of creados.plantillas) fs.rmSync(path.join(RAIZ, 'temp', '_landings', '_plantillas', id), { recursive: true, force: true });
  for (const d of [path.join(RAIZ, 'temp/_landings/_plantillas'), path.join(RAIZ, 'temp/_landings')]) try { fs.rmdirSync(d); } catch { /* tiene otras cosas */ }
  if (creados.producto) fs.rmSync(path.join(RAIZ, 'temp', '_productos', creados.producto), { recursive: true, force: true });
  fs.rmSync(path.join(RAIZ, 'temp', `_modo-prueba-${PUERTO}`), { recursive: true, force: true });
  if (envPropio) fs.rmSync(ENV, { force: true });
  if (fallas) console.log(`\n  Registro de la app: ${path.join(TMP, 'app.log')}`);
  else fs.rmSync(TMP, { recursive: true, force: true });
  console.log(`\n  ${pasan} bien, ${fallas} mal · ${Math.round((Date.now() - t0) / 1000)} s\n`);
  process.exit(fallas ? 1 : 0);
}
