// Prueba de la LANDING CON LA PLANTILLA DEL RETO (eCom Society, lib/landings/plantilla-reto.js), sin internet ni gasto:
// la app en MODO PRUEBA con el Claude falso (y sin ChatGPT: en modo prueba las fotos son la del producto).
//   node app/herramientas/probar-landings-reto.mjs        (PUERTO=<n>, por defecto 4497)
// Revisa: la forma de datos.json contra el ejemplo de la skill, los paquetes y su margen (60 %), los 4 pasos con su
// aprobación (estructura → copy con previsual en gris → confirmar el costo de las fotos → prototipo → lista), que nada
// se genera sin el «sí», pedir cambios, el carrusel exportado (7 piezas a 2160 px), quitar las reseñas de muestra y
// que la plantilla de la skill queda tal cual (sus archivos no se tocan). Con RETO_UI=<carpeta> guarda capturas.
// (2026-12-05b) Además: armar.py de la skill de verdad (python3), COP/USD/GTQ, los paquetes 1 · 2 · «Tratamiento completo
// x3» destacado, WhatsApp, las reglas de la skill copy y las 2 opciones de los títulos, la revisión de cada foto, los
// videos de muestra sin costo, lo de muestra marcado solo en la previsual, las fotos al Embudo y el paso 4 en Shopify
// (CLI y API simulados: tema NUEVO sin publicar, el publicado intacto, publicar solo con el sí).
import fs from 'node:fs';
import http from 'node:http';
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
const cop = m.limpiarPreciosReto({ uno: '89.900', dos: '179.900', tres: '199.900', antes: '99.900', costoUnidad: '25.000', envio: '12.000', whatsapp: '+57 300 123 4567' });
const pq = m.paquetesReto(cop);
check('Por defecto pesos colombianos; WhatsApp solo con dígitos', cop.moneda === 'COP' && cop.whatsapp === '573001234567', cop);
check('Los 3 paquetes: 1 unidad · 2 unidades · «Tratamiento completo x3 $precio» (el destacado)', pq.map((x) => x.nombre).join('|') === '1 unidad|2 unidades|Tratamiento completo x3 $199.900' && pq[2].destacado, pq);
check('El margen con tus costos: la unidad por las unidades y el envío una vez', pq[0].costo === 37000 && pq[1].costo === 62000 && pq[2].costo === 87000 && pq[0].margen === 58.8 && pq[1].margen === 65.5 && pq[0].ok === false && pq[1].ok === true && pq[2].ok === false, pq);
// (2026-12-05c) Kaleth: el margen «sobre lo que de verdad se cobra», restando el recaudo contraentrega y las devoluciones
const real = m.paquetesReto(m.limpiarPreciosReto({ uno: '89.900', dos: '179.900', tres: '199.900', costoUnidad: '25.000', envio: '12.000', recaudo: 3, devoluciones: 20, margenMinimo: 50 }));
check('El margen sobre lo cobrado: resta el recaudo y las devoluciones; el producto devuelto vuelve y el envío se paga siempre', real[0].margen === 52.5 && real[0].ok === true && real[0].minimo === 50, real);
check('Ecuador en dólares y Guatemala en quetzales', m.formato('USD', 29.9) === '$29.90' && m.formato('GTQ', 229) === 'Q229.00' && m.limpiarPreciosReto({ moneda: 'GTQ', uno: 1, dos: 2, tres: 3 }).moneda === 'GTQ', m.formato('GTQ', 229));
const n = m.normalizarDatos(ej, { precios: cop, fin: '2026-12-20T23:59:59' });
check('Los precios, la fecha, la galería, la moneda, el WhatsApp y el destacado los pone la app', n.ofertas[1].precio === '$179.900' && n.ofertas[1].antes === '$199.800' && /Ahorra \$19\.900$/.test(n.ofertas[1].ahorro) && n.barra.fin === '2026-12-20T23:59:59' && n.galeria.every((g, i) => g === `fotos/galeria-${i + 1}.png`) && n.oferta_elegida === 2 && n.ofertas[2].etiqueta && !n.ofertas[1].etiqueta && n.idioma === 'es-CO' && /Colombia \(COP/.test(n.pie.pais) && n.whatsapp === '573001234567', [n.ofertas, n.idioma, n.pie.pais]);
check('La forma sigue igual a la del ejemplo con los paquetes del negocio', m.diferenciasDeForma(n).length === 0, m.diferenciasDeForma(n));
check('Los videos de clientes: el póster se genera, el video sale de él', n.videos.items.length === 3 && m.fotosParaGenerar(n).includes('fotos/video-1.jpg') && !m.fotosParaGenerar(n).some((f) => /\.mp4$|galeria-|logo|frasco|principal-hd|garantia-retrato-hd/.test(f)) && m.fotosParaGenerar(n).includes('fotos/capsulas-macro-hd.jpg'), m.fotosParaGenerar(n));
const marcado = m.marcarMuestras(n);
check('Lo de muestra se marca solo en la copia de la previsual', marcado.resenas.verificada === 'Reseña de muestra' && /de muestra/.test(marcado.prueba.texto) && /de muestra/.test(marcado.lista_resenas.linea) && /de muestra/.test(marcado.videos.sub) && !/de muestra/.test(JSON.stringify(n)), marcado.prueba);
const cr = await import('../server/lib/landings/copy-reto.js');
check('El ejemplo de la skill pasa las reglas de la skill copy', cr.revisarCopyReto(ej).length === 0, cr.revisarCopyReto(ej));
const reglas = cr.revisarCopyReto({ ...ej, titulo: 'Cura tu gota en 7 días y olvídate del dolor', frase: 'Descubre el secreto de MarcaRival*' }, { marcas: ['MarcaRival'] });
check('Las reglas de la skill copy: largo del título, salud, Meta, muletillas, otras marcas y asteriscos', ['letras', 'salud', 'Meta', 'muletilla', 'otra marca', 'asteriscos'].every((k) => reglas.some((e) => e.includes(k))), reglas);
check('Los titulares importantes piden 2 opciones con la recomendada', cr.revisarTitulos([], ej).length === cr.TITULOS_IMPORTANTES.length && cr.revisarTitulos(cr.TITULOS_IMPORTANTES.map((ruta) => ({ ruta, opciones: [ruta.split('.').reduce((o, k) => o[k], ej), 'Otra opción'], recomendada: 0 })), ej).length === 0);

// ------------------------------------------------------------ 2. con la app
const TMP = fs.mkdtempSync(path.join(RAIZ, 'temp', '_probar-reto-'));
cp.execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'lavfi', '-i', 'testsrc2=s=640x640', '-frames:v', '1', path.join(TMP, 'producto.png')]);
// Shopify simulado (paso 4): la API de administración y el CLI de temas
const FALSO = path.join(TMP, 'shopify');
const TOKEN = 'shpat_bueno1234567890abcdefABCDEF12';
const consultas = [];
let baseAdmin = '';
const adminFalso = http.createServer(async (req, res) => {
  const partes = [];
  for await (const p of req) partes.push(p);
  const cuerpo = Buffer.concat(partes);
  const responder = (data, st = 200) => {
    res.writeHead(st, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(data));
  };
  if (req.url === '/subida') {
    res.writeHead(201);
    return res.end();
  }
  if (req.headers['x-shopify-access-token'] !== TOKEN) return responder({ errors: 'Invalid' }, 401);
  const { query, variables } = JSON.parse(cuerpo.toString() || '{}');
  consultas.push({ query, variables });
  if (/shop \{ name myshopifyDomain/.test(query)) return responder({ data: { shop: { name: 'Tienda Aguaje', myshopifyDomain: 'aguaje.myshopify.com', primaryDomain: { url: 'https://aguaje.co' }, currencyCode: 'COP', billingAddress: { countryCodeV2: 'CO' } } } });
  if (/productSet/.test(query)) return responder({ data: { productSet: { product: { id: 'gid://shopify/Product/901', handle: variables.i.handle }, userErrors: [] } } });
  if (/publications\(first/.test(query)) return responder({ data: { publications: { nodes: [{ id: 'gid://shopify/Publication/1', name: 'Online Store' }] } } });
  if (/publishablePublish/.test(query)) return responder({ data: { publishablePublish: { userErrors: [] } } });
  if (/stagedUploadsCreate/.test(query)) return responder({ data: { stagedUploadsCreate: { stagedTargets: [{ url: `${baseAdmin}/subida`, resourceUrl: 'https://shopify-staged/foto', parameters: [{ name: 'key', value: 'k' }] }], userErrors: [] } } });
  responder({ errors: [{ message: 'consulta no simulada' }] });
});
await new Promise((ok) => adminFalso.listen(0, '127.0.0.1', ok));
baseAdmin = `http://127.0.0.1:${adminFalso.address().port}`;
const ENV = path.join(RAIZ, '.env');
const envPropio = !fs.existsSync(ENV);
if (envPropio) fs.writeFileSync(ENV, '# Lo escribió probar-landings-reto.mjs: claves falsas.\nKIE_API_KEY=simulada\nELEVENLABS_API_KEY=simulada\n');
const env = { ...process.env };
for (const k of Object.keys(env)) if (/^(ANTHROPIC_|CLAUDE_CODE_OAUTH|KIE_|ELEVENLABS_|OPENAI_|CODEX_|LANDINGS_|SHOPIFY_)/i.test(k)) delete env[k];
Object.assign(env, { SHOPIFY_CLI_BIN: path.join(APP, 'server', 'claude', 'pruebas', 'shopify-cli-falso.js'), SHOPIFY_FALSO_DIR: FALSO, SHOPIFY_ADMIN_BASE: baseAdmin, SHOPIFY_TIENDAS_ARCHIVO: path.join(TMP, 'tiendas.json'), VENTAS_DATOS_DIR: path.join(TMP, 'ventas'), RETO_FOTO_MALA: 'fotos/ugc-1.jpg', PUERTO: String(PUERTO), ANUNCIOS_MODO_PRUEBA: '1', ANUNCIOS_PRUEBA_LIMPIO: '1', ANUNCIOS_SIN_GUARDADO: '1', ANUNCIOS_CLAUDE_BIN: path.join(APP, 'server', 'claude', 'pruebas', 'claude-falso.js'), AIA_MOTOR: 'claude', OFICINA_SIN_SEGUIMIENTO: '1', NO_PROXY: '127.0.0.1,localhost', no_proxy: '127.0.0.1,localhost' });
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
  check('La pantalla sabe que la plantilla está, sus 29 bloques y las 3 monedas', r.datos?.disponible === true && r.datos?.bloques?.length === 29 && r.datos?.monedas?.join() === 'COP,USD,GTQ', r.datos);
  // (2026-12-05c) Ajustes › Ventas: recaudo, devoluciones, mínimo, WhatsApp por país y la entrega real por producto
  r = await pedir('/api/landings/ajustes');
  check('Ajustes › Ventas trae los valores iniciales (3 % recaudo, 20 % devoluciones, 60 % mínimo)', r.datos?.ajustes?.recaudo === 3 && r.datos.ajustes.devoluciones === 20 && r.datos.ajustes.margenMinimo === 60, r.datos);
  r = await pedir('/api/landings/ajustes', { json: { cambios: { recaudo: 2.5, whatsapp: { COP: '+57 311 555 0000', USD: '593 99 123 4567' }, entregaReal: { aguaje: 85 } } } });
  check('Se guardan el recaudo, el WhatsApp de cada país y la entrega real del producto', r.datos?.ajustes?.recaudo === 2.5 && r.datos.ajustes.whatsapp.COP === '573115550000' && r.datos.ajustes.whatsapp.USD === '593991234567' && r.datos.ajustes.entregaReal.aguaje === 85 && r.datos.ajustes.devoluciones === 20, r.datos);
  r = await pedir('/api/landings/ajustes', { json: { cambios: { margenMinimo: 55 } }, headers: { Origin: 'https://otro-sitio.com' } });
  check('Los ajustes de venta no se cambian desde otro sitio', r.st === 403, r);
  r = await pedir('/api/productos', { json: { nombre: 'Aguaje', tipo: 'fisico', descripcion: 'Cápsulas de aguaje (fruto amazónico) para mujeres de 30 a 50 años. Dos cápsulas al día.' } });
  const prod = r.datos?.id;
  creados.producto = prod;
  const precios = { moneda: 'COP', uno: 89900, dos: 149900, tres: 199900, antes: 99900, costoUnidad: 18000, envio: 9000, whatsapp: '573001234567' };
  r = await pedir('/api/landings/reto', { json: { productoId: prod, precios } });
  check('Sin la foto del producto no arranca (es la referencia de todas las fotos)', r.st === 400 && /foto/.test(r.datos?.error || ''), r);
  await pedir(`/api/productos/${prod}/fotos/1`, { metodo: 'PUT', cuerpo: fs.readFileSync(path.join(TMP, 'producto.png')), headers: { 'Content-Type': 'image/png' } });
  r = await pedir(`/api/landings/reto/info?productoId=${prod}`);
  check('El formulario toma las devoluciones de la entrega real del producto (85 % → 15 %) y el WhatsApp por país', r.datos?.devoluciones === 15 && r.datos?.fuenteDevoluciones === 'real' && r.datos?.recaudo === 2.5 && r.datos?.whatsapp?.COP === '573115550000', r.datos);
  r = await pedir('/api/landings/reto', { json: { productoId: prod, precios: { moneda: 'USD', uno: 29.9, dos: 49.9, tres: 64.9, costoUnidad: 6, envio: 4 } } });
  if (r.datos?.id) creados.landings.push(r.datos.id);
  check('Sin WhatsApp en el formulario, la landing toma el del país (Ecuador) y el recaudo y las devoluciones de Ajustes', r.st === 200 && r.datos?.precios?.whatsapp === '593991234567' && r.datos.precios.recaudo === 2.5 && r.datos.precios.devoluciones === 15 && r.datos.precios.fuenteDevoluciones === 'real', r.datos?.precios);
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
  check('Paso 2 · los precios en pesos, el destacado, el WhatsApp y la fecha los puso la app', d.ofertas[2].precio === '$199.900' && d.ofertas[2].nombre === 'Tratamiento completo x3 $199.900' && d.oferta_elegida === 2 && d.whatsapp === '573001234567' && d.barra.fin === '2026-12-24T23:59:59', [d.ofertas, d.barra]);
  check('Paso 2 · los titulares importantes con 2 opciones y la recomendada en la página', l?.reto?.copy?.titulos?.length >= 4 && l.reto.copy.titulos.every((t) => t.opciones.length === 2 && t.elegida === t.recomendada), l?.reto?.copy?.titulos);
  r = await pedir(`/api/landings/${id}/reto`, { json: { accion: 'elegir', ruta: 'garantia.titulo', opcion: 1 } });
  const dElegido = JSON.parse(fs.readFileSync(path.join(carpeta(id), 'datos.json'), 'utf8'));
  check('Paso 2 · eliges la otra opción de un título y la previsual cambia', r.st === 200 && dElegido.garantia.titulo === 'Prueba: otra opción' && fs.readFileSync(path.join(carpeta(id), 'index.html'), 'utf8').includes('Prueba: otra opción'), r.datos?.reto?.copy?.titulos);
  const h = fs.readFileSync(path.join(carpeta(id), 'index.html'), 'utf8');
  let armado = '';
  try {
    const tmpPy = fs.mkdtempSync(path.join(TMP, 'py-'));
    cp.execFileSync('python3', ['-E', path.join(PL, 'armar.py'), path.join(carpeta(id), 'datos-previsual.json'), tmpPy]);
    armado = fs.readFileSync(path.join(tmpPy, 'index.html'), 'utf8');
  } catch {
    /* sin python */
  }
  check('Paso 2 · la página sale del armar.py de la skill, tal cual (byte a byte)', armado && h === armado, armado.length);
  check('Paso 2 · en la previsual lo de muestra va marcado; en datos.json no', h.includes('Reseña de muestra') && !JSON.stringify(dElegido).includes('de muestra'));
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
  check('Paso 3 · las fotos hechas y el prototipo espera tu aprobación', l?.estado === 'esperando' && l.reto?.paso === 3 && l.reto?.fotos?.faltan === 0 && l.imagenesEstado?.every((i) => ['lista', 'revisar'].includes(i.estado)), { reto: l?.reto, img: l?.imagenesEstado, prog: l?.progreso });
  check('Paso 3 · Renata revisa cada foto contra la del producto: la mala se rehace una vez y, si sigue mal, te la señala', l?.imagenesEstado?.find((i) => i.id === 'ugc-1.jpg')?.estado === 'revisar' && (l.progreso || []).some((p) => /Renata vio 1 foto/.test(p.texto || p)), { img: l?.imagenesEstado?.find((i) => i.id === 'ugc-1.jpg'), prog: (l?.progreso || []).slice(-6) });
  check('Paso 3 · los 3 videos de clientes de muestra salen gratis de sus fotos', [1, 2, 3].every((k) => fs.existsSync(path.join(fotosDir, `video-${k}.mp4`)) && fs.statSync(path.join(fotosDir, `video-${k}.mp4`)).size > 1000), fs.readdirSync(fotosDir));
  const g1 = path.join(fotosDir, 'galeria-1.png');
  let dim = '';
  try {
    dim = cp.execFileSync('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height', '-of', 'csv=p=0', g1]).toString().trim();
  } catch {
    /* sin ffprobe o sin el archivo */
  }
  check('Paso 3 · el carrusel exportado: 7 piezas a 2160 px', [1, 2, 3, 4, 5, 6, 7].every((k) => fs.existsSync(path.join(fotosDir, `galeria-${k}.png`))) && dim === '2160,2160', dim);
  const h2 = fs.readFileSync(path.join(carpeta(id), 'index.html'), 'utf8');
  const foto = await fetch(`${BASE}/landing/${id}/fotos/principal.jpg`);
  check('Paso 3 · las fotos se revalidan (no se queda la gris en caché) y la página no cambia la plantilla', foto.headers.get('cache-control') === 'no-cache' && h2.includes(fs.readFileSync(path.join(PL, 'pdp-reto.js'), 'utf8')));
  r = await pedir(`/api/landings/${id}/reto`, { json: { accion: 'cambios', pedido: 'Cambia el título principal' } });
  l = await esperar(180, () => leerL(id), quieta);
  const d2 = JSON.parse(fs.readFileSync(path.join(carpeta(id), 'datos.json'), 'utf8'));
  check('Paso 3 · tus cambios al prototipo: cambia solo eso, sin rehacer fotos', l?.estado === 'esperando' && l.reto?.paso === 3 && /Título cambiado/.test(d2.titulo) && l.reto?.fotos?.faltan === 0, { reto: l?.reto, titulo: d2.titulo });
  if (process.env.RETO_UI) {
    fs.mkdirSync(process.env.RETO_UI, { recursive: true });
    fs.writeFileSync(path.join(process.env.RETO_UI, 'landing-id.txt'), id);
  }
  r = await pedir(`/api/landings/${id}/reto`, { json: { accion: 'shopify', tiendaId: 'x' } });
  check('Shopify va después de aprobar el prototipo', r.st === 409, r);
  r = await pedir(`/api/landings/${id}/reto`, { json: { accion: 'aprobar' } });
  l = await leerL(id);
  check('Aprobación 3 · pasa al paso 4, Shopify (y avisa)', l?.estado === 'lista' && l.reto?.paso === 4 && (await pedir('/api/notificaciones')).datos?.notificaciones?.some((x) => x.tipo === 'landing-lista' && x.destino.includes(id)), l?.reto);
  const { mediosDeLanding } = await import('../server/lib/landings/medios.js');
  const { imagenesDelCarrusel } = await import('../server/lib/landings/carrusel.js');
  const medios = mediosDeLanding(carpeta(id));
  check('Al Embudo: las fotos de la página por sección y las 7 piezas del carrusel, sin lo de muestra', imagenesDelCarrusel(carpeta(id)).length === 7 && medios.length >= 8 && medios.some((x) => x.categoria === 'ingredientes') && medios.some((x) => x.categoria === 'beneficio') && !medios.some((x) => ['resenas', 'videos', 'prueba'].includes(x.seccion)), medios.map((x) => `${x.seccion}:${x.archivo}`));
  // paso 4: Shopify simulado
  r = await pedir('/api/shopify/tiendas', { json: { dominio: 'aguaje', token: TOKEN } });
  const tienda = r.datos;
  check('(Shopify simulado) la tienda se conecta', r.st === 200 && tienda?.tipo === 'completo', r.datos);
  r = await pedir(`/api/landings/${id}/reto`, { json: { accion: 'shopify', tiendaId: tienda?.id } });
  l = await esperar(120, () => leerL(id), (x) => x && !x.trabajando && x.reto?.shopify?.estado && x.reto.shopify.estado !== 'subiendo');
  const sh = l?.reto?.shopify || {};
  const temasF = JSON.parse(fs.readFileSync(path.join(FALSO, 'aguaje.myshopify.com', 'temas.json'), 'utf8'));
  const nuevoT = temasF.find((t) => String(t.id) === String(sh.tema?.id));
  const dirT = (f) => path.join(FALSO, 'aguaje.myshopify.com', 'temas', String(sh.tema?.id), f);
  const set = consultas.find((c) => /productSet/.test(c.query))?.variables?.i;
  check('Paso 4 · el producto ACTIVO con la opción «Paquete», 3 variantes con sus precios, sin inventario y la plantilla «reto»', set?.status === 'ACTIVE' && set.templateSuffix === 'reto' && set.variants?.length === 3 && set.variants[2].price === '199900' && set.variants[2].optionValues[0].name === 'Tratamiento completo x3 $199.900' && set.variants.every((v) => v.inventoryItem?.tracked === false) && set.files?.length === 1, set);
  check('Paso 4 · no se agrega a colecciones ni al menú (Kaleth: hasta que diga «publícalo»)', set && !set.collections && !consultas.some((c) => /collectionAddProducts|collectionCreate|menuUpdate|menuCreate/.test(c.query)), consultas.map((c) => c.query.slice(0, 60)));
  check('Paso 4 · publicado en la tienda online (si no, el link da 404)', consultas.some((c) => /publishablePublish/.test(c.query)));
  check('Paso 4 · un tema NUEVO sin publicar con la plantilla de la skill (armar.py)', sh.estado === 'sin-publicar' && nuevoT?.role === 'unpublished' && fs.existsSync(dirT('templates/product.reto.json')) && fs.existsSync(dirT('sections/pdp-reto.liquid')) && fs.existsSync(dirT('snippets/pdp-reto-datos.liquid')) && fs.existsSync(dirT('assets/pdp-reto.js')) && fs.existsSync(dirT('assets/principal.jpg')), { sh, temasF });
  check('Paso 4 · el tema publicado queda igual y nada se subió con --allow-live', temasF.find((t) => t.id === 1001)?.role === 'live' && !fs.existsSync(path.join(FALSO, 'aguaje.myshopify.com', 'temas', '1001', 'templates', 'product.reto.json')) && !fs.readFileSync(path.join(FALSO, 'aguaje.myshopify.com', 'llamadas.log'), 'utf8').includes('--allow-live'));
  check('Paso 4 · el link de vista previa del producto', sh.vista === `https://aguaje.myshopify.com/products/${set?.handle}?preview_theme_id=${sh.tema?.id}`, sh.vista);
  const datosT = fs.existsSync(dirT('snippets/pdp-reto-datos.liquid')) ? fs.readFileSync(dirT('snippets/pdp-reto-datos.liquid'), 'utf8') : '';
  check('Paso 4 · lo de muestra NO sube a Shopify', datosT && !/de muestra/.test(datosT) && /"items": \[\]/.test(datosT), datosT.slice(0, 200));
  check('Paso 4 · la previsual vuelve a quedar con sus marcas', fs.readFileSync(path.join(carpeta(id), 'index.html'), 'utf8').includes('Reseña de muestra'));
  r = await pedir(`/api/landings/${id}/reto`, { json: { accion: 'publicar' } });
  check('Publicar sin tu sí no pasa', r.st === 400 && JSON.parse(fs.readFileSync(path.join(FALSO, 'aguaje.myshopify.com', 'temas.json'), 'utf8')).find((t) => t.id === 1001)?.role === 'live', r);
  r = await pedir(`/api/landings/${id}/reto`, { json: { accion: 'publicar', confirmo: true } });
  const temasP = JSON.parse(fs.readFileSync(path.join(FALSO, 'aguaje.myshopify.com', 'temas.json'), 'utf8'));
  check('Con tu sí, el tema de la página se publica', r.st === 200 && r.datos?.reto?.shopify?.estado === 'publicado' && temasP.find((t) => String(t.id) === String(sh.tema?.id))?.role === 'live', temasP);
  r = await pedir(`/api/landings/${id}/reto`, { json: { accion: 'quitar-muestras' } });
  const d3 = JSON.parse(fs.readFileSync(path.join(carpeta(id), 'datos.json'), 'utf8'));
  check('«Quitar las de muestra»: reseñas, videos, número de clientes y el testimonio del carrusel fuera', r.st === 200 && r.datos?.reto?.muestras === false && !d3.resenas.items.length && !d3.videos.items.length && !d3.lista_resenas.items.length && !d3.prueba.texto && !d3.galeria.some((g) => /galeria-4/.test(g)) && !fs.readFileSync(path.join(carpeta(id), 'index.html'), 'utf8').includes('Reseña de muestra'), d3.galeria);
  const zip = await fetch(`${BASE}/api/landings/${id}/descargar`);
  check('Se descarga', zip.status === 200);
  check('La plantilla de la skill no se tocó', JSON.stringify(huella()) === JSON.stringify(huellaAntes));
}

try {
  await principal();
} catch (e) {
  check('La prueba no se cae', false, String(e?.stack || e));
} finally {
  adminFalso.close();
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
