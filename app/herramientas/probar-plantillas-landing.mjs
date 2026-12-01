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
Object.assign(env, { PUERTO: String(PUERTO), ANUNCIOS_MODO_PRUEBA: '1', ANUNCIOS_PRUEBA_LIMPIO: '1', ANUNCIOS_SIN_GUARDADO: '1', ANUNCIOS_CLAUDE_BIN: path.join(APP, 'server', 'claude', 'pruebas', 'claude-falso.js'), AIA_MOTOR: 'claude', OFICINA_SIN_SEGUIMIENTO: '1', NO_PROXY: '127.0.0.1,localhost', no_proxy: '127.0.0.1,localhost' });
const log = fs.createWriteStream(path.join(TMP, 'app.log'));
const app = cp.spawn(process.execPath, ['server/index.js'], { cwd: APP, env, stdio: ['ignore', 'pipe', 'pipe'], detached: true });
app.stdout.pipe(log);
app.stderr.pipe(log);
const t0 = Date.now();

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
  for (const x of [pid, pid2, pid3]) await pedir(`/api/landings/plantillas/${x}`, { metodo: 'DELETE' });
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
