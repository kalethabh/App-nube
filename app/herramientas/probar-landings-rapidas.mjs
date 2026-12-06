// Prueba de LAS DOS PESTAÑAS de Landings (2026-12-05d): «Clonar tal cual» y «Plantilla ganadora», de una vez, sin
// internet ni gasto: la app en MODO PRUEBA con el Claude falso (y sin ChatGPT: en modo prueba las fotos son la del
// producto), una tienda falsa para clonar y Shopify simulado.
//   node app/herramientas/probar-landings-rapidas.mjs        (PUERTO=<n>, por defecto 4496)
// Revisa: sin investigación no se crea; los 4 agentes de textos y las fotos trabajan A LA VEZ y el revisor al final;
// el avance por partes y el tiempo medido; el WhatsApp de Ajustes y la fecha de la oferta; los precios; la clonada con
// la estructura idéntica; Shopify solo cuando se pide (tema nuevo sin publicar, sin colecciones) y publicar con el sí.
// Con RAPIDAS_UI=1 deja las landings para las capturas.
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import cp from 'node:child_process';
import { fileURLToPath } from 'node:url';

const APP = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const RAIZ = path.resolve(APP, '..');
const PUERTO = Number(process.env.PUERTO) || 4496;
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
async function pedir(ruta, o = {}) {
  const cuerpo = o.json !== undefined ? JSON.stringify(o.json) : o.cuerpo;
  const headers = { Accept: 'application/json', ...(o.json !== undefined ? { 'Content-Type': 'application/json' } : {}), ...(o.headers || {}) };
  const r = await fetch(BASE + ruta, { method: o.metodo || (cuerpo !== undefined ? 'POST' : 'GET'), headers, body: cuerpo, signal: AbortSignal.timeout(60000) });
  return { st: r.status, datos: await r.json().catch(() => null) };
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

const TMP = fs.mkdtempSync(path.join(RAIZ, 'temp', '_probar-rapidas-'));
const ff = (...a) => cp.execFileSync('ffmpeg', ['-v', 'error', '-y', ...a]);
ff('-f', 'lavfi', '-i', 'testsrc2=s=640x640', '-frames:v', '1', path.join(TMP, 'producto.png'));
ff('-f', 'lavfi', '-i', 'testsrc=s=900x600', '-frames:v', '1', path.join(TMP, 'portada.png'));

// ------------------------------------------------------------ la tienda falsa (la landing a clonar)
const PAGINA = `<!doctype html><html lang="es"><head><meta charset="utf-8"><title>MARCAORIGINAL Colágeno</title>
<meta name="viewport" content="width=device-width,initial-scale=1">
<style>body{margin:0;font-family:sans-serif;color:#222}section{padding:24px}img{max-width:100%;display:block;border-radius:12px}.hero{background:#f6eee3}h1{font-size:30px;margin:0 0 14px}.oferta{color:#c00;font-weight:800}.timer{background:#7a2e1d;color:#fff;padding:8px 12px;border-radius:8px;display:inline-block}.combo{border:2px solid #e3d5c3;border-radius:10px;padding:14px;margin:8px 0;font-weight:700}.wa{display:block;margin:20px 24px;padding:16px;text-align:center;background:#25d366;color:#fff;border-radius:10px;text-decoration:none;font-weight:800}</style>
<script>window.FIN_OFERTA = "2026-01-01T00:00:00";</script>
</head><body>
<section class="hero"><h1>MARCAORIGINAL: piel firme en 30 días</h1><img src="/img/portada.png" alt="MARCAORIGINAL frasco"><p class="oferta">Lleva 2 y ahorra 40%</p><p class="timer">La oferta termina en 02:14:33</p></section>
<section class="beneficios"><h2>Por qué MARCAORIGINAL</h2><ul><li>MARCAORIGINAL con colágeno hidrolizado</li><li>Sin azúcar</li></ul></section>
<section class="combos"><div class="combo">1 frasco $79.900</div><div class="combo">2 frascos $139.900</div><div class="combo">3 frascos $189.900</div></section>
<section class="resenas"><h2>Lo que dicen de MARCAORIGINAL</h2><p>«Me encantó» · Ana, Cali</p><img src="/img/portada.png?v=2" alt="clienta feliz con su frasco"></section>
<section class="preguntas"><h2>Preguntas</h2><p>¿Cómo se toma MARCAORIGINAL?</p></section>
<a class="wa" href="https://wa.me/573000000000">Escríbenos por WhatsApp</a>
<div class="redes"><a class="fb" href="https://facebook.com/marca"><svg width="10" height="10"></svg></a><a class="wa-ico" href="https://wa.me/573000000000"><svg width="10" height="10"></svg></a></div>
<div class="flotante"><a href="https://api.whatsapp.com/send?phone=573000000000"><svg width="10" height="10"></svg></a></div>
</body></html>`;
const tiendaFalsa = http.createServer((req, res) => {
  const ruta = req.url.split('?')[0];
  if (ruta === '/products/colageno') {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    return res.end(PAGINA);
  }
  if (ruta === '/img/portada.png') {
    res.writeHead(200, { 'Content-Type': 'image/png' });
    return res.end(fs.readFileSync(path.join(TMP, 'portada.png')));
  }
  res.writeHead(404);
  res.end();
});
await new Promise((ok) => tiendaFalsa.listen(0, '127.0.0.1', ok));
const URL_LANDING = `http://127.0.0.1:${tiendaFalsa.address().port}/products/colageno`;

// ------------------------------------------------------------ Shopify simulado
const FALSO = path.join(TMP, 'shopify');
const TOKEN = 'shpat_bueno1234567890abcdefABCDEF12';
const consultas = [];
let baseAdmin = '';
const adminFalso = http.createServer(async (req, res) => {
  const partes = [];
  for await (const p of req) partes.push(p);
  const responder = (data, st = 200) => {
    res.writeHead(st, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(data));
  };
  if (req.url === '/subida') {
    res.writeHead(201);
    return res.end();
  }
  if (req.headers['x-shopify-access-token'] !== TOKEN) return responder({ errors: 'Invalid' }, 401);
  const { query, variables } = JSON.parse(Buffer.concat(partes).toString() || '{}');
  consultas.push({ query, variables });
  if (/shop \{ name myshopifyDomain/.test(query)) return responder({ data: { shop: { name: 'Tienda Aguaje', myshopifyDomain: 'aguaje.myshopify.com', primaryDomain: { url: 'https://aguaje.co' }, currencyCode: 'COP', billingAddress: { countryCodeV2: 'CO' } } } });
  if (/productSet/.test(query)) return responder({ data: { productSet: { product: { id: 'gid://shopify/Product/902', handle: variables.i.handle }, userErrors: [] } } });
  if (/publications\(first/.test(query)) return responder({ data: { publications: { nodes: [{ id: 'gid://shopify/Publication/1', name: 'Online Store' }] } } });
  if (/publishablePublish/.test(query)) return responder({ data: { publishablePublish: { userErrors: [] } } });
  if (/stagedUploadsCreate/.test(query)) return responder({ data: { stagedUploadsCreate: { stagedTargets: [{ url: `${baseAdmin}/subida`, resourceUrl: 'https://shopify-staged/foto', parameters: [{ name: 'key', value: 'k' }] }], userErrors: [] } } });
  responder({ errors: [{ message: 'consulta no simulada' }] });
});
await new Promise((ok) => adminFalso.listen(0, '127.0.0.1', ok));
baseAdmin = `http://127.0.0.1:${adminFalso.address().port}`;

// ------------------------------------------------------------ la app
const env = { ...process.env };
for (const k of Object.keys(env)) if (/^(ANTHROPIC_|CLAUDE_CODE_OAUTH|KIE_|ELEVENLABS_|OPENAI_|CODEX_|LANDINGS_|SHOPIFY_|KADS_EQUIPO_DIR|RETO_)/i.test(k)) delete env[k];
Object.assign(env, { SHOPIFY_CLI_BIN: path.join(APP, 'server', 'claude', 'pruebas', 'shopify-cli-falso.js'), SHOPIFY_FALSO_DIR: FALSO, SHOPIFY_ADMIN_BASE: baseAdmin, SHOPIFY_TIENDAS_ARCHIVO: path.join(TMP, 'tiendas.json'), VENTAS_DATOS_DIR: path.join(TMP, 'ventas'), PUERTO: String(PUERTO), ANUNCIOS_MODO_PRUEBA: '1', ANUNCIOS_PRUEBA_LIMPIO: '1', ANUNCIOS_SIN_GUARDADO: '1', ANUNCIOS_CLAUDE_BIN: path.join(APP, 'server', 'claude', 'pruebas', 'claude-falso.js'), FALSO_PAUSA: process.env.FALSO_PAUSA || '120', ...(process.env.RAPIDAS_CAPTURAS ? { FALSO_DEMORA_EQUIPO: '6000' } : {}), AIA_MOTOR: 'claude', OFICINA_SIN_SEGUIMIENTO: '1', NO_PROXY: '127.0.0.1,localhost', no_proxy: '127.0.0.1,localhost' });
if (process.env.RAPIDAS_AGUAJE) env.KADS_EQUIPO_DIR = path.join(APP, 'herramientas', 'datos-prueba', 'reto-aguaje');
const log = fs.createWriteStream(path.join(TMP, 'app.log'));
const app = cp.spawn(process.execPath, ['server/index.js'], { cwd: APP, env, stdio: ['ignore', 'pipe', 'pipe'], detached: true });
app.stdout.pipe(log);
app.stderr.pipe(log);
const t0 = Date.now();
// la prueba le pregunta a la coordinadora: su chat (y lo que escribe) vuelve a quedar como estaba
const OFICINA = path.join(RAIZ, 'temp', '_oficina');
const respaldoOficina = new Map(['chat.json', 'aprendido.json', 'aprobaciones.json', path.join('registro', 'chat.log')].map((f) => [f, fs.existsSync(path.join(OFICINA, f)) ? fs.readFileSync(path.join(OFICINA, f)) : null]));
const oficinaAntes = new Set(fs.existsSync(OFICINA) ? fs.readdirSync(OFICINA) : []);
// la clonada se guarda sola en «tus plantillas» (temp/_landings/_plantillas): la prueba borra solo las que dejó ella
const PLANTILLAS = path.join(RAIZ, 'temp', '_landings', '_plantillas');
const plantillasAntes = new Set(fs.existsSync(PLANTILLAS) ? fs.readdirSync(PLANTILLAS) : []);
const creados = { producto: null, landings: [] };
const leerL = async (id) => (await pedir(`/api/landings/${id}`)).datos;
// (2026-12-05e) «Cómo va tu landing» viene en la lista (la que lee la pantalla cada 3 s): anota todo lo que se vio
const vistos = new Map();
const comoVaDe = async (id) => {
  const l = ((await pedir('/api/landings')).datos?.landings || []).find((x) => x.id === id);
  const c = l?.comoVa || null;
  if (c) {
    const v = vistos.get(id) || { lineas: new Set(), mitad: null };
    for (const x of c.lineas) v.lineas.add(`${x.estado}|${x.texto}`);
    if (!c.terminada && !v.mitad && c.lineas.some((x) => x.estado === 'trabajando') && c.lineas.some((x) => x.estado === 'lista' && x.id !== 'lectura')) v.mitad = c;
    vistos.set(id, v);
  }
  return { l, c };
};
const seguir = (id, seg) => esperar(seg, async () => {
  await comoVaDe(id);
  return leerL(id);
}, quieta);
const quieta = (d) => d && !d.trabajando && ['esperando', 'lista', 'error'].includes(d.estado);
const carpeta = (id) => path.join(RAIZ, 'temp', '_landings', id);
// las partes que corrieron a la vez: cada una empezó antes de que terminara la otra
const fin = (p) => (p?.desde || 0) + (p?.segundos || 0) * 1000 + 999;
const aLaVez = (a, b) => a?.desde && b?.desde && a.desde < fin(b) && b.desde < fin(a);

async function principal() {
  let arriba = false;
  for (let i = 0; i < 120 && !arriba; i++) {
    try {
      arriba = (await pedir('/api/estilos')).st === 200;
    } catch {
      /* arrancando */
    }
    if (!arriba) await dormir(400);
  }
  if (!check('La app de prueba arranca', arriba)) return;
  let r = await pedir('/api/productos', { json: { nombre: 'Aguaje', tipo: 'fisico', descripcion: 'Cápsulas de aguaje (fruto amazónico) para mujeres de 30 a 50 años. Dos cápsulas al día.' } });
  const prod = r.datos?.id;
  creados.producto = prod;
  await pedir(`/api/productos/${prod}/fotos/1`, { metodo: 'PUT', cuerpo: fs.readFileSync(path.join(TMP, 'producto.png')), headers: { 'Content-Type': 'image/png' } });
  const precios = { uno: 89900, dos: 149900, tres: 199900 };

  // 1 · sin investigación no se crea (no se inventa)
  r = await pedir(`/api/landings/reto/info?productoId=${prod}`);
  check('El formulario sabe que el producto no tiene investigación', r.datos?.investigacion === false, r.datos);
  r = await pedir('/api/landings/rapida', { json: { tipo: 'reto', productoId: prod, precios } });
  check('Sin investigación de mercado no arranca y lo dice', r.st === 400 && /investigación/i.test(r.datos?.error || ''), r);
  const pd = path.join(RAIZ, 'temp', '_productos', prod);
  fs.mkdirSync(path.join(pd, 'investigacion'), { recursive: true });
  fs.writeFileSync(path.join(pd, 'investigacion', 'investigacion.json'), JSON.stringify({ producto: 'Aguaje', pais: 'Colombia', fecha: '2026-12-01', veredicto: { viable: 'si', texto: 'Prueba' }, alertas: ['Investigación de prueba'], deseo_central: { frase: 'Curvas sin quirófano' }, beneficio_principal: 'Figura más curvilínea', puntos_dolor: [{ dolor: 'Me veo plana', intensidad: 5 }], avatar: { nombre: 'Marcela, 38' }, titulos: [{ titulo: 'Tus curvas, sin quirófano', apoyo: 'x' }], fuentes: [] }));
  // 12 frases textuales de Reddit (la voz del cliente): «Leí la investigación de Aguaje y 12 frases de Reddit»
  const FRASES = ['quiero que me quede bien el jean', 'no quiero operarme para tener curvas', 'me veo plana de atrás', 'ya probé de todo y nada', 'me da pena ponerme vestido', 'quiero verme bien en la playa', 'sin agujas por favor', 'algo natural que sí funcione', 'mi esposo ni lo nota', 'el gimnasio no me alcanza', 'quiero sentirme segura', 'que no me engorde la barriga'];
  fs.writeFileSync(path.join(pd, 'investigacion', 'voz-cliente.json'), JSON.stringify({ tema: 'aguaje', pais: 'Colombia', fecha: '2026-12-01T00:00:00Z', hallazgos: FRASES.map((texto, k) => ({ id: `F${k + 1}`, tipo: 'frase', texto, fuente: 'https://www.reddit.com/r/Colombia/comments/prueba', fecha: '2026-11-20' })), jerga: [], evitar: [] }));
  r = await pedir(`/api/landings/reto/info?productoId=${prod}`);
  check('Con la investigación, el formulario lo sabe', r.datos?.investigacion === true, r.datos);
  r = await pedir('/api/landings/rapida', { json: { tipo: 'reto', productoId: prod, precios: { uno: 10 } } });
  check('Sin los 3 precios no arranca', r.st === 400, r);
  r = await pedir('/api/landings/rapida', { json: { tipo: 'clon', productoId: prod, precios, url: 'no-es-url' } });
  check('Clonar pide la dirección de la landing', r.st === 400, r);
  r = await pedir('/api/landings/rapida', { json: { tipo: 'reto', productoId: prod, precios }, headers: { Origin: 'https://otro-sitio.com' } });
  check('Desde otro sitio no se puede crear', r.st === 403, r);
  await pedir('/api/landings/ajustes', { json: { cambios: { whatsapp: { COP: '573115550000' } } } });

  // 2 · Plantilla ganadora, de una vez
  // (2026-12-06) el formulario ya no pide WhatsApp ni fin: el WhatsApp es el de Ajustes › Ventas del país del producto
  r = await pedir(`/api/landings/reto/info?productoId=${prod}`);
  check('El formulario muestra el WhatsApp de Ajustes › Ventas del país del producto (sin país: Colombia)', r.datos?.whatsappProducto?.pais === 'Colombia' && r.datos.whatsappProducto.whatsapp === '573115550000', r.datos?.whatsappProducto);
  r = await pedir('/api/landings/rapida', { json: { tipo: 'reto', productoId: prod, precios, fin: '2026-12-24', whatsapp: '579999999999' } });
  const idR = r.datos?.id;
  if (idR) creados.landings.push(idR);
  check('Plantilla ganadora arranca sin preguntas', r.st === 200 && r.datos?.rapida === true && r.datos?.modo === 'reto', r.datos);
  let l = await seguir(idR, 240);
  const P = Object.fromEntries((l?.partes || []).map((p) => [p.id, p]));
  check('Termina «lista» sin pedir aprobaciones en el camino', l?.estado === 'lista' && l.reto?.paso === 4, { estado: l?.estado, error: l?.error, reto: l?.reto });
  check('Avance por partes: 4 grupos de textos, las ideas y las fotos, el revisor y el armado, todas listas', ['reto-g1', 'reto-g2', 'reto-g3', 'reto-g4', 'reto-fotos', 'imagenes', 'reto-revisor', 'armado'].every((k) => P[k]?.estado === 'lista'), l?.partes);
  check('Los 4 agentes de textos y el de las fotos trabajaron a la vez', aLaVez(P['reto-g1'], P['reto-g4']) && aLaVez(P['reto-g2'], P['reto-g3']) && aLaVez(P['reto-g1'], P['reto-fotos']), l?.partes);
  check('El revisor empezó cuando terminaron los 4 grupos', ['reto-g1', 'reto-g2', 'reto-g3', 'reto-g4'].every((k) => P['reto-revisor']?.desde >= P[k]?.desde), l?.partes);
  check('Las fotos empezaron antes de que terminara el revisor (en paralelo con los textos)', P.imagenes?.desde && P.imagenes.desde < fin(P['reto-revisor']), l?.partes);
  {
    const { c } = await comoVaDe(idR);
    const v = vistos.get(idR) || { lineas: new Set() };
    const vio = [...v.lineas].join('\n');
    check('Cómo va: primero lo que leyó (la investigación y 12 frases de Reddit)', c?.lineas?.[0]?.texto === 'Leí la investigación de Aguaje y 12 frases de Reddit', c?.lineas?.[0]);
    check('Cómo va: en tiempo real, «Agente N escribiendo …» y las imágenes con su cuenta (k de N)', /trabajando\|Agente \d escribiendo /.test(vio) && /Generando \d+ imágenes con GPT \(\d+ de \d+\)|imágenes listas con GPT/.test(vio), vio.slice(0, 900));
    check('Cómo va: lo que decidió cada agente, en una frase', c?.lineas?.find((x) => x.id === 'reto-g1')?.texto.startsWith('Agente 1: Título principal') && c.lineas.filter((x) => /^Agente \d: /.test(x.texto)).length === 4 && /^Revisor: /.test(c.lineas.find((x) => x.id === 'reto-revisor')?.texto || ''), c?.lineas);
    check('Cómo va: el tiempo que lleva, el estimado y, al terminar, un resumen de 3 líneas', c?.terminada && c.segundos === l.tiempo?.segundos && c.estimado > 0 && c.resumen?.length === 3 && /^Hice la landing de Aguaje con la plantilla ganadora/.test(c.resumen[0]) && /^Tardó /.test(c.resumen[2]), c);
    check('Cómo va: una línea por paso, sin texto técnico', c?.lineas?.every((x) => !/\n/.test(x.texto) && x.texto.length <= 170 && !/json|datos\.json|\.js\b|índice|undefined|null/i.test(x.texto)), c?.lineas);
  }
  check('Mide el tiempo real y lo dice', Number.isInteger(l?.tiempo?.segundos) && (l.progreso || []).some((x) => /^Lista en \d+ min \d+ s/.test(x)), l?.tiempo);
  const m = await import('../server/lib/landings/plantilla-reto.js');
  const d = JSON.parse(fs.readFileSync(path.join(carpeta(idR), 'datos.json'), 'utf8'));
  check('datos.json con la misma forma de la skill', m.diferenciasDeForma(d).length === 0, m.diferenciasDeForma(d).slice(0, 5));
  const fin7 = m.finDeOferta('');
  check('Precios en pesos con «Tratamiento completo x3» destacado, WhatsApp de Ajustes (no el que mande el formulario) y la oferta a 7 días', d.ofertas[2].nombre === 'Tratamiento completo x3 $199.900' && d.oferta_elegida === 2 && d.whatsapp === '573115550000' && d.barra.fin === fin7 && l.whatsappInfo?.numero === '573115550000', [d.ofertas.map((o) => o.nombre), d.whatsapp, d.barra.fin, l.whatsappInfo]);
  {
    // (2026-12-06) la fecha se cambia después, en la landing hecha
    const otra = new Date(Date.now() + 20 * 86400000);
    const dia = `${otra.getFullYear()}-${String(otra.getMonth() + 1).padStart(2, '0')}-${String(otra.getDate()).padStart(2, '0')}`;
    r = await pedir(`/api/landings/${idR}/reto`, { json: { accion: 'fin', fin: '2020-01-01' } });
    check('Una fecha pasada no se acepta', r.st === 400, r);
    r = await pedir(`/api/landings/${idR}/reto`, { json: { accion: 'fin', fin: dia } });
    const d2 = JSON.parse(fs.readFileSync(path.join(carpeta(idR), 'datos.json'), 'utf8'));
    check('Plantilla ganadora: la fecha de la oferta se cambia desde la landing hecha (datos, prototipo y estado)', r.st === 200 && d2.barra.fin === `${dia}T23:59:59` && r.datos?.reto?.fin === `${dia}T23:59:59` && fs.readFileSync(path.join(carpeta(idR), 'index.html'), 'utf8').includes(`${dia}T23:59:59`), [r.st, r.datos?.error, d2.barra.fin]);
  }
  check('Todas las fotos hechas con el producto de referencia y el carrusel exportado', (l.imagenesEstado || []).length > 5 && l.imagenesEstado.every((x) => x.estado === 'lista') && fs.existsSync(path.join(carpeta(idR), 'fotos', 'galeria-7.png')), l.imagenesEstado);
  check('Lo de muestra sale marcado en el prototipo', /Reseña de muestra/.test(fs.readFileSync(path.join(carpeta(idR), 'index.html'), 'utf8')));
  check('Nada sube a Shopify sin que lo pidas', !l.reto?.shopify && !consultas.length);

  // 3 · Clonar tal cual para el producto, de una vez
  // (2026-12-06) el producto vende en Guatemala y no hay WhatsApp de Guatemala: sale sin botón (y no frena)
  {
    const fichaF = path.join(pd, 'ficha.json');
    const ficha = fs.existsSync(fichaF) ? JSON.parse(fs.readFileSync(fichaF, 'utf8')) : { nombre: 'Aguaje' };
    fs.writeFileSync(fichaF, JSON.stringify({ ...ficha, pais: 'Ecuador' }));
    await pedir('/api/landings/ajustes', { json: { cambios: { whatsapp: { USD: '593991234567' } } } });
    r = await pedir(`/api/landings/reto/info?productoId=${prod}`);
    check('Producto de Ecuador: toma el WhatsApp de Ecuador', r.datos?.whatsappProducto?.pais === 'Ecuador' && r.datos.whatsappProducto.whatsapp === '593991234567', r.datos?.whatsappProducto);
    fs.writeFileSync(fichaF, JSON.stringify({ ...ficha, pais: 'Guatemala' }));
    r = await pedir(`/api/landings/reto/info?productoId=${prod}`);
    check('Producto de Guatemala sin número: el formulario lo sabe (nunca usa el de otro país)', r.datos?.whatsappProducto?.pais === 'Guatemala' && r.datos.whatsappProducto.whatsapp === '', r.datos?.whatsappProducto);
  }
  r = await pedir('/api/landings/rapida', { json: { tipo: 'clon', productoId: prod, precios, url: URL_LANDING } });
  const idC = r.datos?.id;
  if (idC) creados.landings.push(idC);
  check('Clonar tal cual arranca sin preguntas', r.st === 200 && r.datos?.modo === 'clon-producto' && r.datos?.rapida, r.datos);
  l = await seguir(idC, 240);
  const C = Object.fromEntries((l?.partes || []).map((p) => [p.id, p]));
  check('La clonada termina «lista» con el nombre de tu producto', l?.estado === 'lista' && l.titulo === 'Aguaje', { estado: l?.estado, error: l?.error, progreso: l?.progreso?.slice(-5) });
  check('Avance por partes: la copia, los grupos de textos, las imágenes y el revisor', ['copia', 'g1', 'ideas', 'imagenes', 'revisor'].every((k) => C[k]?.estado === 'lista') && Object.keys(C).filter((k) => /^g\d$/.test(k)).length >= 2, l?.partes);
  check('Los textos y las imágenes trabajaron a la vez', aLaVez(C.g1, C.ideas) && (!C.g2 || aLaVez(C.g1, C.g2)), l?.partes);
  check('Mide el tiempo real', Number.isInteger(l?.tiempo?.segundos), l?.tiempo);
  {
    const { c } = await comoVaDe(idC);
    check('Cómo va (clonada): leyó, copió la estructura con sus secciones, los agentes y el revisor dicen qué hicieron', c?.lineas?.[0]?.id === 'lectura' && /^Copié la estructura de la landing \(\d+ secciones\)$/.test(c.lineas.find((x) => x.id === 'copia')?.texto || '') && /^Agente 1: Prueba: grupo 1 con la frase de Reddit/.test(c.lineas.find((x) => x.id === 'g1')?.texto || '') && /^Revisor: Prueba: un solo tono/.test(c.lineas.find((x) => x.id === 'revisor')?.texto || ''), c?.lineas);
    check('Cómo va (clonada): resumen de 3 líneas', c?.resumen?.length === 3 && /^Cloné 127\.0\.0\.1 para Aguaje: \d+ secciones/.test(c.resumen[0]) && /^Tardó /.test(c.resumen[2]), c?.resumen);
  }
  const html = fs.readFileSync(path.join(carpeta(idC), 'index.html'), 'utf8');
  check('Misma estructura que la original (comprobada) y los textos con el producto', l.fidelidad?.identica && /Aguaje: piel firme/.test(html) && !/<h1>MARCAORIGINAL/.test(html), { fidelidad: l.fidelidad, h1: html.match(/<h1[^>]*>[^<]*/)?.[0] });
  check('Sin WhatsApp guardado: sin botón de WhatsApp (ni el número de la otra tienda), sin llevarse las redes de al lado, y lo avisa', !/wa\.me|api\.whatsapp|Escríbenos por WhatsApp|class="flotante"/.test(html) && !/573000000000/.test(html) && /<div class="redes"><a class="fb" href="https:\/\/facebook\.com\/marca">/.test(html) && l.whatsappInfo?.pais === 'Guatemala' && l.whatsappInfo.numero === '', [html.match(/wa\.me\/\d+/g), l.whatsappInfo]);
  check('La cuenta regresiva corre 7 días desde hoy', html.includes(`"${m.finDeOferta('')}"`) && /<script id="kc-cuenta">/.test(html) && /02:14:33/.test(html), html.match(/kc-cuenta">[^;]*/g));
  {
    const otra = new Date(Date.now() + 15 * 86400000);
    const dia = `${otra.getFullYear()}-${String(otra.getMonth() + 1).padStart(2, '0')}-${String(otra.getDate()).padStart(2, '0')}`;
    r = await pedir(`/api/landings/${idC}/rapida`, { json: { accion: 'fin', fin: 'mañana' } });
    check('Clonada: una fecha sin forma no se acepta', r.st === 400, r);
    r = await pedir(`/api/landings/${idC}/rapida`, { json: { accion: 'fin', fin: dia } });
    const h2 = fs.readFileSync(path.join(carpeta(idC), 'index.html'), 'utf8');
    check('Clonada: la fecha de la oferta se cambia desde la landing hecha (un solo contador, con la fecha nueva)', r.st === 200 && r.datos?.rapida?.fin === `${dia}T23:59:59` && h2.includes(`"${dia}T23:59:59"`) && !h2.includes(`"${m.finDeOferta('')}"`) && (h2.match(/id="kc-cuenta"/g) || []).length === 1, [r.st, r.datos?.error, h2.match(/kc-cuenta">[^;]*/g)]);
  }
  check('Las imágenes con el producto de referencia', (l.imagenesEstado || []).length >= 1 && l.imagenesEstado.every((x) => x.estado === 'lista'), l.imagenesEstado);
  check('El revisor recibió los textos de los grupos', fs.existsSync(path.join(carpeta(idC), 'revision-textos.json')) && fs.existsSync(path.join(carpeta(idC), 'nuevos-textos.json')));

  r = await pedir(`/api/landings/${idC}/rapida`, { json: { accion: 'reintentar' } });
  check('«Reintentar» solo sirve para una clonada con error', r.st === 409, r);
  // 3b · la coordinadora de la Oficina sabe cómo va (lee lo mismo que el panel)
  {
    const antes = ((await pedir('/api/oficina/chat')).datos?.mensajes || []).length;
    r = await pedir('/api/oficina/chat', { json: { texto: '¿Cómo va la landing?' } });
    const m = await esperar(60, async () => (await pedir('/api/oficina/chat')).datos?.mensajes || [], (ms) => ms.length > antes + 1 && ms[ms.length - 1]?.de !== 'tu');
    const resp = m?.[m.length - 1]?.texto || '';
    check('La coordinadora responde «¿cómo va la landing?» con lo mismo del panel', r.st === 200 && /^Cloné 127\.0\.0\.1 para Aguaje/.test(resp) && /Tardó /.test(resp), resp.slice(0, 400));
  }
  // 4 · Shopify solo cuando se pide; publicar solo con el sí
  r = await pedir('/api/shopify/tiendas', { json: { dominio: 'aguaje', token: TOKEN } });
  const tienda = r.datos;
  check('(Shopify simulado) la tienda se conecta', r.st === 200 && tienda?.tipo === 'completo', r.datos);
  r = await pedir(`/api/landings/${idC}/rapida`, { json: { accion: 'shopify', tiendaId: tienda?.id } });
  l = await esperar(120, () => leerL(idC), (x) => x && !x.trabajando && x.shopify?.estado && x.shopify.estado !== 'subiendo');
  const sh = l?.shopify || {};
  const set = consultas.filter((c) => /productSet/.test(c.query)).pop()?.variables?.i;
  const dirT = (f) => path.join(FALSO, 'aguaje.myshopify.com', 'temas', String(sh.tema?.id), f);
  const temasF = JSON.parse(fs.readFileSync(path.join(FALSO, 'aguaje.myshopify.com', 'temas.json'), 'utf8'));
  const sufijo = set?.templateSuffix || '';
  check('La clonada a Shopify: producto activo con 3 paquetes y su propia plantilla, sin colecciones ni menú', sh.estado === 'sin-publicar' && set?.status === 'ACTIVE' && /^kads-/.test(sufijo) && set.variants?.length === 3 && set.variants[2].optionValues[0].name === 'Tratamiento completo x3 $199.900' && !set.collections && !consultas.some((c) => /collectionAddProducts|menuUpdate|menuCreate/.test(c.query)), { sh, set });
  const plantilla = fs.existsSync(dirT(`templates/product.${sufijo}.liquid`)) ? fs.readFileSync(dirT(`templates/product.${sufijo}.liquid`), 'utf8') : '';
  check('En un tema NUEVO sin publicar, con la página como plantilla y sus imágenes en assets', temasF.find((t) => String(t.id) === String(sh.tema?.id))?.role === 'unpublished' && /\{% layout none %\}/.test(plantilla) && /\| asset_url/.test(plantilla) && fs.readdirSync(dirT('assets')).some((f) => f.startsWith(`${sufijo}-`)) && /preview_theme_id=/.test(sh.vista || ''), { sh, plantilla: plantilla.slice(0, 300) });
  check('El tema publicado queda igual', temasF.find((t) => t.id === 1001)?.role === 'live' && !fs.readFileSync(path.join(FALSO, 'aguaje.myshopify.com', 'llamadas.log'), 'utf8').includes('--allow-live'));
  r = await pedir(`/api/landings/${idC}/rapida`, { json: { accion: 'publicar' } });
  check('«Publícalo» sin confirmar no publica', r.st === 400, r);
  r = await pedir(`/api/landings/${idC}/rapida`, { json: { accion: 'publicar', confirmo: true } });
  const temasP = JSON.parse(fs.readFileSync(path.join(FALSO, 'aguaje.myshopify.com', 'temas.json'), 'utf8'));
  check('Con tu sí, se publica', r.st === 200 && r.datos?.shopify?.estado === 'publicado' && temasP.find((t) => String(t.id) === String(sh.tema?.id))?.role === 'live', r.datos?.shopify);
  // la plantilla ganadora también, por su propio camino (paso 4)
  r = await pedir(`/api/landings/${idR}/reto`, { json: { accion: 'shopify', tiendaId: tienda?.id } });
  l = await esperar(120, () => leerL(idR), (x) => x && !x.trabajando && x.reto?.shopify?.estado && x.reto.shopify.estado !== 'subiendo');
  check('La plantilla ganadora sube a Shopify sin publicar cuando lo pides', l?.reto?.shopify?.estado === 'sin-publicar', l?.reto?.shopify);
  if (process.env.RAPIDAS_CAPTURAS) await capturas(process.env.RAPIDAS_CAPTURAS, { idR, idC });
}

// RAPIDAS_CAPTURAS=<carpeta>: las pantallas para que el dueño las vea antes de fusionar
async function capturas(dir, { idR, idC }) {
  const { createRequire } = await import('node:module');
  const req = createRequire(import.meta.url);
  let pw;
  try {
    pw = req('playwright');
  } catch {
    pw = req('/opt/node22/lib/node_modules/playwright');
  }
  fs.mkdirSync(dir, { recursive: true });
  const nav = await pw.chromium.launch();
  try {
    const pc = await nav.newPage({ viewport: { width: 1280, height: 900 }, deviceScaleFactor: 2 });
    await pc.goto(`${BASE}/landings`, { waitUntil: 'networkidle' });
    await dormir(1500);
    const ahoraNo = pc.getByRole('button', { name: 'Ahora no' });
    if (await ahoraNo.isVisible().catch(() => false)) await ahoraNo.click();
    await dormir(500);
    if (!(await pc.getByRole('tab', { name: /Plantilla ganadora/ }).isVisible().catch(() => false))) {
      await pc.getByRole('link', { name: 'Landings' }).first().click();
      await dormir(1500);
    }
    const crearL = pc.getByRole('button', { name: /Crear landing/ }).or(pc.getByRole('link', { name: /Crear landing/ })).first();
    if (await crearL.isVisible().catch(() => false)) await crearL.click();
    await dormir(1200);
    await pc.getByRole('tab', { name: /Plantilla ganadora/ }).click();
    await pc.locator('select').first().selectOption({ label: 'Aguaje' });
    const nums = pc.locator('.ld-precios input');
    for (const [i, v] of ['89900', '149900', '199900'].entries()) await nums.nth(i).fill(v);
    await dormir(600);
    await pc.locator('.ld-nueva').screenshot({ path: path.join(dir, '1-formulario-plantilla-ganadora.png') });
    await pc.getByRole('tab', { name: /Clonar tal cual/ }).click();
    await pc.getByPlaceholder(/tienda\.com/).fill('https://tienda-ejemplo.com/products/colageno');
    await dormir(300);
    await pc.locator('.ld-nueva').screenshot({ path: path.join(dir, '2-formulario-clonar-tal-cual.png') });
    // (2026-12-06) el formulario nuevo (sin WhatsApp ni fin de la oferta) y la landing hecha con su fecha editable, en claro y oscuro
    for (const tema of ['claro', 'oscuro']) {
      await pc.evaluate((t) => { localStorage.setItem('kads:tema', t); document.documentElement.dataset.tema = t; }, tema);
      await pc.goto(`${BASE}/#/landings`, { waitUntil: 'networkidle' });
      await dormir(1200);
      const crearOtra = pc.getByRole('button', { name: /Crear landing/ }).or(pc.getByRole('link', { name: /Crear landing/ })).first();
      if (await crearOtra.isVisible().catch(() => false)) await crearOtra.click();
      await dormir(800);
      for (const [pest, nombre] of [[/Plantilla ganadora/, 'plantilla-ganadora'], [/Clonar tal cual/, 'clonar']]) {
        await pc.getByRole('tab', { name: pest }).click();
        if (nombre === 'clonar') await pc.getByPlaceholder(/tienda\.com/).fill('https://tienda-ejemplo.com/products/colageno');
        await pc.locator('select').first().selectOption({ label: 'Aguaje' });
        const ns = pc.locator('.ld-precios input');
        for (const [i, v] of ['89900', '149900', '199900'].entries()) await ns.nth(i).fill(v);
        await dormir(900);
        await pc.locator('.ld-nueva').screenshot({ path: path.join(dir, `formulario-${nombre}-${tema}.png`) });
      }
      await pc.goto(`${BASE}/#/landings?proyecto=${idC}`, { waitUntil: 'networkidle' });
      await dormir(1500);
      await pc.locator('.ld-fin').first().evaluate((e) => e.scrollIntoView({ block: 'center' }));
      await dormir(400);
      await pc.screenshot({ path: path.join(dir, `landing-hecha-clonada-${tema}.png`) });
    }
    await pc.evaluate(() => { localStorage.setItem('kads:tema', 'oscuro'); });
    for (const [id, n] of [[idR, '3-avance-plantilla-ganadora'], [idC, '4-avance-clonada']]) {
      await pc.goto(`${BASE}/#/landings?proyecto=${id}`, { waitUntil: 'networkidle' });
      await dormir(1200);
      await pc.screenshot({ path: path.join(dir, `${n}.png`), fullPage: true });
    }
    await pc.locator('.ld-comova').first().screenshot({ path: path.join(dir, '9-como-va-clonada-al-terminar.png') });
    // «Cómo va tu landing» a mitad de una plantilla ganadora nueva y al terminar
    const r = await pedir('/api/landings/rapida', { json: { tipo: 'reto', productoId: creados.producto, precios: { uno: 89900, dos: 149900, tres: 199900 }, fin: '2026-12-24' } });
    const id = r.datos?.id;
    if (id) creados.landings.push(id);
    await pc.goto(`${BASE}/#/landings?proyecto=${id}`, { waitUntil: 'networkidle' });
    const mitad = (c) => c && !c.terminada && c.segundos >= 4 && c.lineas.some((x) => x.estado === 'lista' && /^Agente/.test(x.texto)) && c.lineas.some((x) => x.estado === 'trabajando' && /^Agente/.test(x.texto));
    await esperar(240, async () => (await comoVaDe(id)).c, (c) => mitad(c) || c?.terminada);
    await dormir(1500);
    await pc.locator('.ld-comova').first().screenshot({ path: path.join(dir, '8-como-va-a-mitad.png') });
    await esperar(240, async () => (await comoVaDe(id)).c, (c) => c?.terminada);
    await dormir(3500);
    await pc.locator('.ld-comova').first().screenshot({ path: path.join(dir, '9-como-va-plantilla-ganadora-al-terminar.png') });
    await pc.close();
    for (const [id, n] of [[idR, 'plantilla-ganadora'], [idC, 'clonada']]) {
      const cel = await nav.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
      await cel.goto(`${BASE}/landing/${id}/index.html`, { waitUntil: 'networkidle' });
      await dormir(1200);
      await cel.screenshot({ path: path.join(dir, `5-celular-${n}-arriba.png`) });
      await cel.screenshot({ path: path.join(dir, `6-celular-${n}-completa.png`), fullPage: true, scale: 'css' });
      await cel.close();
      const esc = await nav.newPage({ viewport: { width: 1280, height: 860 }, deviceScaleFactor: 1 });
      await esc.goto(`${BASE}/landing/${id}/index.html`, { waitUntil: 'networkidle' });
      await dormir(800);
      await esc.screenshot({ path: path.join(dir, `7-escritorio-${n}.png`) });
      await esc.close();
    }
    console.log(`  Capturas en ${dir}`);
  } finally {
    await nav.close();
  }
}

try {
  await principal();
} catch (e) {
  check('La prueba no se cae', false, String(e?.stack || e));
} finally {
  adminFalso.close();
  tiendaFalsa.close();
  try {
    process.kill(-app.pid, 'SIGTERM');
    await dormir(1500);
    process.kill(-app.pid, 'SIGKILL');
  } catch {
    /* ya cerró */
  }
  if (!process.env.RAPIDAS_UI) {
    for (const id of creados.landings) fs.rmSync(carpeta(id), { recursive: true, force: true });
    if (fs.existsSync(PLANTILLAS)) for (const p of fs.readdirSync(PLANTILLAS)) if (!plantillasAntes.has(p)) fs.rmSync(path.join(PLANTILLAS, p), { recursive: true, force: true });
    for (const d of [PLANTILLAS, path.join(RAIZ, 'temp', '_landings')]) {
      try {
        fs.rmdirSync(d);
      } catch {
        /* no estaba vacía */
      }
    }
    if (creados.producto) fs.rmSync(path.join(RAIZ, 'temp', '_productos', creados.producto), { recursive: true, force: true });
  } else console.log(`\n  Para las capturas: producto ${creados.producto} · landings ${creados.landings.join(', ')}`);
  for (const [f, b] of respaldoOficina) {
    if (b) fs.writeFileSync(path.join(OFICINA, f), b);
    else fs.rmSync(path.join(OFICINA, f), { force: true });
  }
  if (fs.existsSync(OFICINA)) for (const f of fs.readdirSync(OFICINA)) if (!oficinaAntes.has(f) && /^respuesta-[a-f0-9]+\.json$/.test(f)) fs.rmSync(path.join(OFICINA, f), { force: true });
  fs.rmSync(path.join(RAIZ, 'temp', `_modo-prueba-${PUERTO}`), { recursive: true, force: true });
  if (fallas) console.log(`\n  Registro de la app: ${path.join(TMP, 'app.log')}`);
  else fs.rmSync(TMP, { recursive: true, force: true });
  console.log(`\n  ${pasan} bien, ${fallas} mal · ${Math.round((Date.now() - t0) / 1000)} s\n`);
  process.exit(fallas ? 1 : 0);
}
