// Prueba de la LANDING CON LA PLANTILLA DEL RETO (eCom Society, lib/landings/plantilla-reto.js), sin internet ni gasto:
// la app en MODO PRUEBA con el Claude falso (y sin ChatGPT: en modo prueba las fotos son la del producto).
//   node app/herramientas/probar-landings-reto.mjs        (PUERTO=<n>, por defecto 4497)
// Revisa: la forma de datos.json contra el ejemplo de la skill, los paquetes y su margen (60 %), los 4 pasos con su
// aprobación (estructura → copy con previsual en gris → confirmar el costo de las fotos → prototipo → lista), que nada
// se genera sin el «sí», pedir cambios, el carrusel exportado (7 piezas a 2160 px), quitar las reseñas de muestra y
// que la plantilla de la skill queda tal cual (sus archivos no se tocan). Con RETO_UI=<carpeta> guarda capturas.
import fs from 'node:fs';
import path from 'node:path';
import cp from 'node:child_process';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const APP = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const RAIZ = path.resolve(APP, '..');
const PUERTO = Number(process.env.PUERTO) || 4497;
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

// ------------------------------------------------------------ 1. sin la app: la forma y los paquetes
const m = await import('../server/lib/landings/plantilla-reto.js');
const PL = path.join(m.DIR_RETO, 'tienda', 'plantilla');
const huella = () => Object.fromEntries(['pdp-reto.css', 'pdp-reto.js', 'galeria-reto.css', 'galeria-reto.js', 'datos-ejemplo.json'].map((f) => [f, crypto.createHash('sha1').update(fs.readFileSync(path.join(PL, f))).digest('hex')]));
const huellaAntes = huella();
check('La plantilla de la skill está en la app (.claude/skills/_externo/ecom-society)', m.retoDisponible());
const ej = m.ejemploReto();
check('El ejemplo de la skill pasa la revisión de forma', m.diferenciasDeForma(ej).length === 0, m.diferenciasDeForma(ej));
const malo = JSON.parse(JSON.stringify(ej));
malo.iconos.pop();
malo.ingredientes.items[0].img = 'Fotos/Mi Foto.JPG';
malo.carrusel.p1.recuadros[0].icono = 'cohete';
malo.titulo = '';
malo.frase = 'Algo — con guion largo';
const errs = m.diferenciasDeForma(malo);
check('La revisión de forma encuentra cantidades, fotos, íconos, textos vacíos y guiones largos', ['iconos', 'ingredientes.items[0].img', 'icono', 'titulo', 'frase'].every((k) => errs.some((e) => e.includes(k))), errs);
const usd = m.limpiarPreciosReto({ uno: '34.99', dos: '52.49', tres: '69.98', antes: '39.99', costos: { uno: 9, dos: 16, tres: 22 } });
const pq = m.paquetesReto(usd);
check('Los 3 paquetes de la skill con su margen (USD)', pq.map((x) => x.nombre).join('|') === 'Compra 1|Compra 1 y el 2.º va al 50 %|Compra 2 y llévate 1 gratis' && pq.every((x) => x.ok) && pq[0].margen === 70.3, pq);
const cop = m.paquetesReto(m.limpiarPreciosReto({ moneda: 'COP', uno: '89.900', dos: '139.900', tres: '179.900', costos: { uno: '30.000', dos: '52.000', tres: '70.000' } }));
check('Un paquete con menos de 60 % de margen queda marcado (COP)', cop[0].ok === true && cop[1].ok === false && cop[2].ok === false, cop);
const n = m.normalizarDatos(ej, { precios: usd, fin: '2026-12-20T23:59:59' });
check('Los precios, la fecha, la galería y los videos los pone la app', n.ofertas[1].precio === '$52.49' && n.ofertas[1].antes === '$79.98' && /Ahorra \$27\.49$/.test(n.ofertas[1].ahorro) && n.barra.fin === '2026-12-20T23:59:59' && n.galeria.every((g, i) => g === `fotos/galeria-${i + 1}.png`) && n.videos.items.length === 0, n.ofertas);
check('Las fotos que se generan no incluyen el carrusel, el logo, el frasco, las copias hd ni los videos', !m.fotosParaGenerar(n).some((f) => /galeria-|logo|frasco|principal-hd|garantia-retrato-hd|video-/.test(f)) && m.fotosParaGenerar(n).includes('fotos/capsulas-macro-hd.jpg'), m.fotosParaGenerar(n));

// ------------------------------------------------------------ 2. con la app
const TMP = fs.mkdtempSync(path.join(RAIZ, 'temp', '_probar-reto-'));
cp.execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'lavfi', '-i', 'color=c=0x5e1424:s=640x640', '-frames:v', '1', path.join(TMP, 'producto.png')]);
const ENV = path.join(RAIZ, '.env');
const envPropio = !fs.existsSync(ENV);
if (envPropio) fs.writeFileSync(ENV, '# Lo escribió probar-landings-reto.mjs: claves falsas.\nKIE_API_KEY=simulada\nELEVENLABS_API_KEY=simulada\n');
const env = { ...process.env };
for (const k of Object.keys(env)) if (/^(ANTHROPIC_|CLAUDE_CODE_OAUTH|KIE_|ELEVENLABS_|OPENAI_|CODEX_|LANDINGS_)/i.test(k)) delete env[k];
Object.assign(env, { PUERTO: String(PUERTO), ANUNCIOS_MODO_PRUEBA: '1', ANUNCIOS_PRUEBA_LIMPIO: '1', ANUNCIOS_SIN_GUARDADO: '1', ANUNCIOS_CLAUDE_BIN: path.join(APP, 'server', 'claude', 'pruebas', 'claude-falso.js'), AIA_MOTOR: 'claude', OFICINA_SIN_SEGUIMIENTO: '1', NO_PROXY: '127.0.0.1,localhost', no_proxy: '127.0.0.1,localhost' });
const log = fs.createWriteStream(path.join(TMP, 'app.log'));
const app = cp.spawn(process.execPath, ['server/index.js'], { cwd: APP, env, stdio: ['ignore', 'pipe', 'pipe'], detached: true });
app.stdout.pipe(log);
app.stderr.pipe(log);
const t0 = Date.now();
const creados = { producto: null, landings: [] };
const leerL = async (id) => (await pedir(`/api/landings/${id}`)).datos;
const quieta = (d) => d && !d.trabajando && ['esperando', 'lista', 'error'].includes(d.estado);
const carpeta = (id) => path.join(RAIZ, 'temp', '_landings', id);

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
  let r = await pedir('/api/landings/reto/info');
  check('La pantalla sabe que la plantilla está y sus 29 bloques', r.datos?.disponible === true && r.datos?.bloques?.length === 29, r.datos);
  r = await pedir('/api/productos', { json: { nombre: 'Equilibrio Úrico', tipo: 'fisico', descripcion: 'Cápsulas de cereza ácida y semilla de apio. Dos cápsulas al día.' } });
  const prod = r.datos?.id;
  creados.producto = prod;
  const precios = { moneda: 'USD', uno: 34.99, dos: 52.49, tres: 69.98, antes: 39.99, costos: { uno: 9, dos: 16, tres: 22 } };
  r = await pedir('/api/landings/reto', { json: { productoId: prod, precios } });
  check('Sin la foto del producto no arranca (es la referencia de todas las fotos)', r.st === 400 && /foto/.test(r.datos?.error || ''), r);
  await pedir(`/api/productos/${prod}/fotos/1`, { metodo: 'PUT', cuerpo: fs.readFileSync(path.join(TMP, 'producto.png')), headers: { 'Content-Type': 'image/png' } });
  r = await pedir('/api/landings/reto', { json: { productoId: prod, precios: { uno: 10 } } });
  check('Sin los precios de los 3 paquetes no arranca', r.st === 400, r);
  r = await pedir('/api/landings/reto', { json: { productoId: prod, precios }, headers: { Origin: 'https://otro-sitio.com' } });
  check('Desde otro sitio no se puede crear', r.st === 403, r);

  r = await pedir('/api/landings/reto', { json: { productoId: prod, precios, fin: '2026-12-24', prompt: 'Para hombres de 50 años' } });
  const id = r.datos?.id;
  if (id) creados.landings.push(id);
  check('Paso 1 arranca', r.st === 200 && r.datos?.modo === 'reto' && r.datos?.reto?.paso === 1, r.datos);
  let l = await esperar(120, () => leerL(id), quieta);
  check('Paso 1 · la estructura: 29 bloques, los 3 paquetes con margen y espera tu aprobación', l?.estado === 'esperando' && l.reto?.estructura?.bloques?.length === 29 && l.reto?.paquetes?.length === 3 && l.reto.paquetes.every((p) => p.ok), l?.reto);
  r = await pedir(`/api/landings/${id}/reto`, { json: { accion: 'fotos', confirmo: true } });
  check('No se pueden hacer fotos antes de aprobar el copy', r.st === 409, r);
  r = await pedir(`/api/landings/${id}/reto`, { json: { accion: 'cambios', pedido: '' } });
  check('Pedir cambios sin decir cuáles se rechaza', r.st === 400, r);
  r = await pedir(`/api/landings/${id}/reto`, { json: { accion: 'cambios', pedido: 'Que los regalos sean una guía y envío gratis' } });
  l = await esperar(120, () => leerL(id), quieta);
  check('Paso 1 · tus cambios: rehace la estructura y vuelve a esperar', l?.estado === 'esperando' && /con tus cambios/.test(l.reto?.estructura?.resumen || ''), l?.reto?.estructura?.resumen);
  r = await pedir(`/api/landings/${id}/reto`, { json: { accion: 'aprobar' } });
  l = await esperar(180, () => leerL(id), quieta);
  const d = JSON.parse(fs.readFileSync(path.join(carpeta(id), 'datos.json'), 'utf8'));
  check('Paso 2 · el copy: datos.json con la forma exacta del ejemplo de la skill', l?.estado === 'esperando' && l.reto?.paso === 2 && m.diferenciasDeForma(d).length === 0, { reto: l?.reto, errores: m.diferenciasDeForma(d) });
  check('Paso 2 · los precios y la fecha los puso la app', d.ofertas[2].precio === '$69.98' && d.barra.fin === '2026-12-24T23:59:59', [d.ofertas, d.barra]);
  const h = fs.readFileSync(path.join(carpeta(id), 'index.html'), 'utf8');
  check('Paso 2 · ya hay previsual: la página con la plantilla tal cual (CSS y JS de la skill sin cambios)', h.includes(fs.readFileSync(path.join(PL, 'pdp-reto.js'), 'utf8')) && h.includes(fs.readFileSync(path.join(PL, 'pdp-reto.css'), 'utf8')) && /PDPReto\.render/.test(h) && !/<\/script><script>[^]*ANDAR/.test(h.split('<script id="datos"')[1].split('</script>')[0]), h.length);
  const fotosDir = path.join(carpeta(id), 'fotos');
  check('Paso 2 · las fotos en gris para ver la previsual completa, y el frasco de tu producto', fs.existsSync(path.join(fotosDir, 'principal.jpg')) && fs.existsSync(path.join(fotosDir, 'frasco.png')) && fs.statSync(path.join(fotosDir, 'frasco.png')).size > 100, fs.existsSync(fotosDir) ? fs.readdirSync(fotosDir) : []);
  const vista = await fetch(`${BASE}/landing/${id}/index.html`);
  check('La previsual se sirve', vista.status === 200);
  check('Los archivos internos no se sirven', (await fetch(`${BASE}/landing/${id}/landing.json`)).status === 404);
  check('Las reseñas quedan marcadas como de muestra', l?.reto?.muestras === true);

  r = await pedir(`/api/landings/${id}/reto`, { json: { accion: 'aprobar' } });
  check('Aprobar el copy NO genera nada: pide confirmar las fotos', r.st === 200 && r.datos?.reto?.paso === 3 && r.datos?.reto?.estado === 'confirmar' && !r.datos.trabajando, r.datos?.reto);
  r = await pedir(`/api/landings/${id}/reto/costo`);
  check('El costo antes del sí: cuántas fotos, con qué y cuánto cuesta', r.st === 200 && r.datos?.total === m.fotosParaGenerar(d).length + 1 && r.datos?.costo === 0 && /costo/i.test(r.datos?.costoTexto || '') && r.datos?.minutos > 0, r.datos);
  r = await pedir(`/api/landings/${id}/reto`, { json: { accion: 'fotos' } });
  check('Sin confirmar, las fotos no se hacen', r.st === 400, r);
  r = await pedir(`/api/landings/${id}/reto`, { json: { accion: 'aprobar' } });
  check('No se puede aprobar el prototipo sin hacer las fotos', r.st === 409, r);
  r = await pedir(`/api/landings/${id}/reto`, { json: { accion: 'fotos', confirmo: true } });
  l = await esperar(240, () => leerL(id), quieta);
  check('Paso 3 · las fotos hechas y el prototipo espera tu aprobación', l?.estado === 'esperando' && l.reto?.paso === 3 && l.reto?.fotos?.faltan === 0 && l.imagenesEstado?.every((i) => i.estado === 'lista'), { reto: l?.reto, img: l?.imagenesEstado, prog: l?.progreso });
  const g1 = path.join(fotosDir, 'galeria-1.png');
  let dim = '';
  try {
    dim = cp.execFileSync('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height', '-of', 'csv=p=0', g1]).toString().trim();
  } catch {
    /* sin ffprobe o sin el archivo */
  }
  check('Paso 3 · el carrusel exportado: 7 piezas a 2160 px', [1, 2, 3, 4, 5, 6, 7].every((k) => fs.existsSync(path.join(fotosDir, `galeria-${k}.png`))) && dim === '2160,2160', dim);
  const h2 = fs.readFileSync(path.join(carpeta(id), 'index.html'), 'utf8');
  check('Paso 3 · la previsual lleva cada foto con su versión (no se queda la gris en caché)', /fotos\/principal\.jpg\?v=\d+/.test(h2) && !/\?v=/.test(fs.readFileSync(path.join(carpeta(id), 'datos.json'), 'utf8')));
  r = await pedir(`/api/landings/${id}/reto`, { json: { accion: 'cambios', pedido: 'Cambia el título principal' } });
  l = await esperar(180, () => leerL(id), quieta);
  const d2 = JSON.parse(fs.readFileSync(path.join(carpeta(id), 'datos.json'), 'utf8'));
  check('Paso 3 · tus cambios al prototipo: cambia solo eso, sin rehacer fotos', l?.estado === 'esperando' && l.reto?.paso === 3 && /título cambiado/.test(d2.titulo) && l.reto?.fotos?.faltan === 0, { reto: l?.reto, titulo: d2.titulo });
  if (process.env.RETO_UI) {
    fs.mkdirSync(process.env.RETO_UI, { recursive: true });
    fs.writeFileSync(path.join(process.env.RETO_UI, 'landing-id.txt'), id);
  }
  r = await pedir(`/api/landings/${id}/reto`, { json: { accion: 'quitar-muestras' } });
  const d3 = JSON.parse(fs.readFileSync(path.join(carpeta(id), 'datos.json'), 'utf8'));
  check('«Quitar las de muestra»: reseñas, videos, número de clientes y el testimonio del carrusel fuera', r.st === 200 && r.datos?.reto?.muestras === false && !d3.resenas.items.length && !d3.lista_resenas.items.length && !d3.prueba.texto && !d3.galeria.some((g) => /galeria-4/.test(g)), d3.galeria);
  r = await pedir(`/api/landings/${id}/reto`, { json: { accion: 'aprobar' } });
  l = await leerL(id);
  check('Aprobación 3 · queda lista (y avisa)', l?.estado === 'lista' && l.reto?.paso === 4 && (await pedir('/api/notificaciones')).datos?.notificaciones?.some((x) => x.tipo === 'landing-lista' && x.destino.includes(id)), l?.reto);
  const zip = await fetch(`${BASE}/api/landings/${id}/descargar`);
  check('Se descarga', zip.status === 200);
  check('La plantilla de la skill no se tocó', JSON.stringify(huella()) === JSON.stringify(huellaAntes));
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
  if (!process.env.RETO_UI) for (const id of creados.landings) fs.rmSync(carpeta(id), { recursive: true, force: true });
  try {
    fs.rmdirSync(path.join(RAIZ, 'temp', '_landings'));
  } catch {
    /* no estaba vacía */
  }
  if (creados.producto && !process.env.RETO_UI) fs.rmSync(path.join(RAIZ, 'temp', '_productos', creados.producto), { recursive: true, force: true });
  fs.rmSync(path.join(RAIZ, 'temp', `_modo-prueba-${PUERTO}`), { recursive: true, force: true });
  if (envPropio) fs.rmSync(ENV, { force: true });
  if (fallas) console.log(`\n  Registro de la app: ${path.join(TMP, 'app.log')}`);
  else fs.rmSync(TMP, { recursive: true, force: true });
  console.log(`\n  ${pasan} bien, ${fallas} mal · ${Math.round((Date.now() - t0) / 1000)} s\n`);
  process.exit(fallas ? 1 : 0);
}
