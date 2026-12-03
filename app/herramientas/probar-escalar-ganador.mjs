// Prueba de «ESCALAR ESTE GANADOR» (2026-12-03), SIN GASTAR NADA (modo prueba: kie simulado y el Claude falso). Revisa:
//   - el plan que se muestra antes de pagar (titular, bloque de oferta con el precio real, qué cambia en cada una);
//   - 428 sin confirmar el costo, 400 fuera de 1-10, 409 en una imagen que no está lista;
//   - las N variaciones salen con el mismo ángulo y textos, el bloque «Tratamiento completo x3 $…», otra modelo,
//     escenario, pose y composición (ninguna combinación repetida), el ganador como referencia y RAPIDO_ESCALAR;
//   - lo de antes no cambia; funciona también en un lote rápido; sin precio no se inventa ninguno.
//   node app/herramientas/probar-escalar-ganador.mjs        (PUERTO=<n>, por defecto 4497)
// No escribe ni lee .env: las claves falsas van en el entorno de la app de prueba.
import fs from 'node:fs';
import path from 'node:path';
import cp from 'node:child_process';
import { fileURLToPath } from 'node:url';

const APP = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const RAIZ = path.resolve(APP, '..');
const PUERTO = Number(process.env.PUERTO) || 4497;
process.env.PUERTO = String(PUERTO); // (los módulos que se importan abajo usan los aprendizajes de esta prueba)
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
const t0 = Date.now();
async function pedir(ruta, o = {}) {
  const cuerpo = o.json !== undefined ? JSON.stringify(o.json) : o.cuerpo;
  const headers = { Accept: 'application/json', ...(o.json !== undefined ? { 'Content-Type': 'application/json' } : {}), ...(o.headers || {}) };
  const r = await fetch(BASE + ruta, { method: o.metodo || (cuerpo !== undefined ? 'POST' : 'GET'), headers, body: cuerpo, signal: AbortSignal.timeout(60000) });
  const tipo = r.headers.get('content-type') || '';
  return { st: r.status, datos: tipo.includes('json') ? await r.json().catch(() => null) : await r.arrayBuffer() };
}
async function esperar(minutos, leer, listo) {
  const hasta = Date.now() + minutos * 60000;
  let ultimo = null;
  while (Date.now() < hasta) {
    try {
      ultimo = await leer();
      if (listo(ultimo)) return ultimo;
    } catch (e) {
      ultimo = { error: e.message };
    }
    await dormir(1200);
  }
  return { ...ultimo, _seAcaboElTiempo: true };
}

const TMP = fs.mkdtempSync(path.join(RAIZ, 'temp', '_probar-escalar-'));
const ffmpeg = (args) => cp.execFileSync('ffmpeg', ['-v', 'error', '-y', ...args]);
const FOTO = path.join(TMP, 'producto.png');
ffmpeg(['-f', 'lavfi', '-i', 'color=c=0xcc3355:s=640x640', '-frames:v', '1', FOTO]);
const env = { ...process.env };
for (const k of Object.keys(env)) if (/^(ANTHROPIC_|CLAUDE_CODE_OAUTH|KIE_|ELEVENLABS_|OPENAI_|CODEX_|FALSO_)/i.test(k)) delete env[k];
Object.assign(env, { PUERTO: String(PUERTO), ANUNCIOS_MODO_PRUEBA: '1', ANUNCIOS_PRUEBA_LIMPIO: '1', ANUNCIOS_SIN_GUARDADO: '1', ANUNCIOS_CLAUDE_BIN: path.join(APP, 'server', 'claude', 'pruebas', 'claude-falso.js'), AIA_MOTOR: 'claude', KIE_API_KEY: 'simulada', ELEVENLABS_API_KEY: 'simulada' });
const log = fs.createWriteStream(path.join(TMP, 'app.log'));
const app = cp.spawn(process.execPath, ['server/index.js'], { cwd: APP, env, stdio: ['ignore', 'pipe', 'pipe'], detached: true });
app.stdout.pipe(log);
app.stderr.pipe(log);
const creados = { producto: null, lotes: [], funcionan: [] };
// («Me funciona» es tuyo: se guarda como estaba y se deja igual al terminar)
const LISTA_FUNCIONAN = path.join(RAIZ, 'temp', '_funcionan', 'lista.json');
const listaAntes = fs.existsSync(LISTA_FUNCIONAN) ? fs.readFileSync(LISTA_FUNCIONAN) : null;
const imgsAntes = new Set(fs.existsSync(path.join(RAIZ, 'temp', '_funcionan', 'img')) ? fs.readdirSync(path.join(RAIZ, 'temp', '_funcionan', 'img')) : []);

async function unLote(id, porImagen, cuerpo) {
  const r = await pedir('/api/imagen-ads', { json: { productoId: id, fotoProducto: 1, datos: { nombre: 'Curvas Plus', pais: 'Colombia', idioma: 'es' }, formatos: ['1:1'], logo: null, usarInvestigacion: false, ...cuerpo } });
  const lote = r.datos?.lote;
  if (!lote) return { r };
  creados.lotes.push(lote);
  await pedir(`/api/imagen-ads/${lote}/generar`, { json: { costoMaximoConfirmado: Math.round(porImagen * cuerpo.cantidad * 100) / 100 } });
  const vista = await esperar(8, async () => (await pedir(`/api/imagen-ads/${lote}`)).datos, (d) => ['listo', 'error'].includes(d?.conductor?.estado));
  return { r, lote, vista };
}


const leerJ = (a) => JSON.parse(fs.readFileSync(a, 'utf8'));
const vistaDe = async (lote) => (await pedir(`/api/imagen-ads/${lote}`)).datos;
const quieto = (d) => ['listo', 'error'].includes(d?.conductor?.estado) || (d?.conductor?.estado === 'pausado' && d?.conductor?.motivo !== 'detenido');
const BLOQUE = 'Tratamiento completo x3 $139.900';

async function probarLote(nombre, lote, porImagen, { cantidadAntes }) {
  const carpeta = path.join(RAIZ, 'temp', lote);
  const versiones = (d) => Object.fromEntries((d?.variaciones || []).flatMap((x) => Object.entries(x.piezas || {}).map(([f, p]) => [`${x.v}_${f}`, p?.version || 0])));
  const antes = versiones(await vistaDe(lote));
  console.log(`\n  ${nombre}: el plan antes de pagar`);
  let r = await pedir(`/api/imagen-ads/${lote}/escalar?v=V01&cantidad=3`);
  check('Muestra el plan (200) con 3 variaciones y sus 3 imágenes', r.st === 200 && r.datos?.variaciones?.length === 3 && r.datos?.imagenes === 3, r);
  check(`…con el bloque de oferta y el precio real («${BLOQUE}»)`, r.datos?.bloque === BLOQUE && r.datos?.sinOferta === false, r.datos);
  check('…y el titular del ganador', Boolean(r.datos?.titular), r.datos);
  const combos = (r.datos?.variaciones || []).map((x) => `${x.modelo}|${x.escenario}|${x.pose}|${x.composicion}`);
  check('…cada una con otra modelo, escenario, pose y composición', new Set(combos).size === 3 && ['modelo', 'escenario', 'pose', 'composicion'].every((k) => new Set(r.datos.variaciones.map((x) => x[k])).size === 3), r.datos?.variaciones);
  r = await pedir(`/api/imagen-ads/${lote}/escalar?v=V01&cantidad=11`);
  check('Más de 10 no se acepta (400)', r.st === 400, r);
  r = await pedir(`/api/imagen-ads/${lote}/escalar`, { json: { v: 'V01', cantidad: 3 } });
  check('Sin confirmar el costo, no se genera (428)', r.st === 428, r);
  r = await pedir(`/api/imagen-ads/${lote}/escalar`, { json: { v: 'V77', cantidad: 3, costoMaximoConfirmado: 100 } });
  check('Una imagen que no está no se escala (404)', r.st === 404, r);
  check('Nada se escribió todavía', leerJ(path.join(carpeta, 'app', 'brief.json')).cantidad === cantidadAntes);

  console.log(`\n  ${nombre}: escalar V01 en 3`);
  const ids = [1, 2, 3].map((i) => `V${String(cantidadAntes + i).padStart(2, '0')}`);
  r = await pedir(`/api/imagen-ads/${lote}/escalar`, { json: { v: 'V01', cantidad: 3, costoMaximoConfirmado: Math.max(1, porImagen * 3) } });
  check(`Entra (202) con ${ids.join(', ')}`, r.st === 202 && r.datos?.ids?.join(',') === ids.join(','), r);
  const d = await esperar(6, () => vistaDe(lote), (x) => x?.variaciones?.length === cantidadAntes + 3 && x.variaciones.every((y) => y.piezas?.['1:1']?.url) && quieto(x));
  check('Salen las 3 y el lote termina', d?.conductor?.estado === 'listo' && d?.variaciones?.length === cantidadAntes + 3, { estado: d?.conductor, n: d?.variaciones?.length });
  const plan = leerJ(path.join(carpeta, 'plan.json'));
  const nuevas = plan.variaciones.filter((x) => ids.includes(x.id));
  const base = plan.variaciones.find((x) => x.id === 'V01');
  check('En el plan: variante_de V01, intención «escalar» y el mismo ángulo', nuevas.length === 3 && nuevas.every((x) => x.variante_de === 'V01' && x.intencion === 'escalar' && x.angulo_id === base.angulo_id), nuevas);
  const ad0 = leerJ(path.join(carpeta, 'V01.json'));
  const titular0 = ad0.text_layers?.[0]?.text;
  const ads = ids.map((v) => leerJ(path.join(carpeta, `${v}.json`)));
  check('Cada V##.json lleva app_rapido «escalar» y su número', ads.every((a, i) => a.app_rapido === 'escalar' && a.ad_info?.variation_id === ids[i]));
  check('…el mismo titular del ganador', ads.every((a) => a.text_layers?.[0]?.text === titular0), ads.map((a) => a.text_layers?.[0]?.text));
  check(`…y el bloque «${BLOQUE}» una sola vez`, ads.every((a) => a.text_layers.filter((t) => t.text === BLOQUE).length === 1), ads.map((a) => a.text_layers));
  check('…los prompts de las 3 son distintos (no se paga dos veces la misma imagen)', new Set(ads.map((a) => a.visual_prompt)).size === 3);
  check('El ganador quedó como referencia (entrada/variantes/V01.png)', fs.existsSync(path.join(carpeta, 'entrada', 'variantes', 'V01.png')));
  const p = fs.readFileSync(path.join(carpeta, 'prompts', `${ids[0]}_1x1.txt`), 'utf8');
  check('Al modelo le llega el modo «escalar un ganador»', /MODE: SCALE A WINNING AD/.test(p) && /MODEL:/.test(p) && /COMPOSITION:/.test(p), p.slice(0, 400));
  check('…con el bloque de oferta resaltado sin exagerar', p.includes(BLOQUE) && /no starbursts/.test(p), p.slice(-900));
  check('La pantalla las marca «escalado» de V01', d.variaciones.filter((x) => x.escalado && x.varianteDe === 'V01').length === 3);
  const ahora = versiones(d);
  check('Las de antes no cambiaron', Object.entries(antes).every(([k, v]) => ahora[k] === v), { antes, ahora });
  r = await pedir(`/api/imagen-ads/${lote}/escalar?v=V01&cantidad=3`);
  const otra = (r.datos?.variaciones || []).map((x) => `${x.modelo}|${x.escenario}|${x.pose}|${x.composicion}`);
  check('Escalar otra vez sigue la rotación (no repite las 3 de antes)', otra.length === 3 && otra.every((c) => !combos.includes(c)), { combos, otra });
  return carpeta;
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
  let r = await pedir('/api/productos', { json: { nombre: 'Curvas Plus', tipo: 'fisico', descripcion: 'Gotas para glúteos y curvas.' } });
  const id = r.datos?.id;
  creados.producto = id;
  await pedir(`/api/productos/${id}/fotos/1`, { metodo: 'PUT', cuerpo: fs.readFileSync(FOTO), headers: { 'Content-Type': 'image/png' } });
  const porImagen = (await pedir('/api/imagen-ads/opciones')).datos?.costo?.dolaresPorImagen || 0;
  const { imagenesDeLaAccion } = await import('../server/lib/imagen-ads/costo.js');
  check('El costo de escalar en 3 un lote cuadrado es 3 imágenes', imagenesDeLaAccion({ formatos: ['1:1'] }, { accion: 'escalar', cantidad: 3 }) === 3);
  check('…en un lote cuadrado + vertical, 6', imagenesDeLaAccion({ formatos: ['1:1', '9:16'] }, { accion: 'escalar', cantidad: 3 }) === 6);
  const venta = { oferta: BLOQUE };

  const a = await unLote(id, porImagen, { cantidad: 2, modo: 'nuevos', estructuras: ['F33', 'F35'], venta });
  if (check('Lote de siempre (2, cuadrado) termina', a.vista?.conductor?.estado === 'listo', a.vista?.conductor)) await probarLote('Lote de siempre', a.lote, porImagen, { cantidadAntes: 2 });

  const b = await unLote(id, porImagen, { cantidad: 2, modo: 'nuevos', venta });
  const rapido = b.lote && leerJ(path.join(RAIZ, 'temp', b.lote, 'app', 'brief.json')).rapido === true;
  if (check('Lote rápido (2) termina', rapido && b.vista?.conductor?.estado === 'listo', { rapido, c: b.vista?.conductor })) await probarLote('Lote rápido', b.lote, porImagen, { cantidadAntes: 2 });

  console.log('\n  Sin precio en el producto');
  const { planEscalar } = await import('../server/lib/imagen-ads/escalar.js');
  const carpetaA = path.join(RAIZ, 'temp', a.lote);
  const briefSin = { ...leerJ(path.join(carpetaA, 'app', 'brief.json')), venta: { oferta: '' }, productoId: null };
  const sin = planEscalar(carpetaA, briefSin, { v: 'V01', cantidad: 2 });
  check('No se inventa un precio: sin bloque y avisa', sin.bloque === '' && sin.sinOferta === true, sin);
  let plantillasError = null;
  try {
    planEscalar(carpetaA, { ...briefSin, plantillas: { elegidas: [] } }, { v: 'V01', cantidad: 2 });
  } catch (e) {
    plantillasError = e;
  }
  check('Un lote de plantillas no se escala (409)', plantillasError?.status === 409, String(plantillasError));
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
  for (const l of creados.lotes) if (l) fs.rmSync(path.join(RAIZ, 'temp', l), { recursive: true, force: true });
  if (listaAntes) fs.writeFileSync(LISTA_FUNCIONAN, listaAntes);
  const dirImgF = path.join(RAIZ, 'temp', '_funcionan', 'img');
  if (fs.existsSync(dirImgF)) for (const n of fs.readdirSync(dirImgF)) if (!imgsAntes.has(n)) fs.rmSync(path.join(dirImgF, n), { force: true });
  if (creados.producto) fs.rmSync(path.join(RAIZ, 'temp', '_productos', creados.producto), { recursive: true, force: true });
  fs.rmSync(path.join(RAIZ, 'temp', `_modo-prueba-${PUERTO}`), { recursive: true, force: true });
  if (fallas) console.log(`\n  Registro de la app: ${path.join(TMP, 'app.log')}`);
  else fs.rmSync(TMP, { recursive: true, force: true });
  console.log(`\n  ${pasan} bien, ${fallas} mal · ${Math.round((Date.now() - t0) / 1000)} s\n`);
  process.exit(fallas ? 1 : 0);
}
