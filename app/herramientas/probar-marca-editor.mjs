// grupos: nube
// T53 / NUBE-005: el editor de imágenes con IA tampoco paga dos veces la misma edición si el motor de la nube se corta.
// Sin gastar nada: kie.ai es el simulado local (produccion/pruebas/kie-simulado.js) detrás de un intermediario que sabe retener
// respuestas; los cortes son reales (SIGKILL a un proceso hijo que edita de verdad). Nada habla con kie.ai de verdad:
// KIE_BASE_URL apunta a 127.0.0.1 y la clave es falsa. No lee ni crea ningún .env.
//
//   node app/herramientas/probar-marca-editor.mjs
//   PRUEBA_SIN_ARREGLO=1 node app/herramientas/probar-marca-editor.mjs   el mismo guion con el editor de antes de T53: tiene que FALLAR.
//
// (Hoy la app no usa kie para el editor fuera del modo prueba: sus imágenes salen de ChatGPT o Flow. Esta prueba fuerza el camino
// de kie con `_paraPruebas.ajustes.forzarKie`, que es lo que se ejercita.)
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import crypto from 'node:crypto';
import cp from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ARCHIVO = fileURLToPath(import.meta.url);
const RAIZ = path.resolve(path.dirname(ARCHIVO), '..', '..');
const SIN_ARREGLO = process.env.PRUEBA_SIN_ARREGLO === '1';
const dormir = (ms) => new Promise((r) => setTimeout(r, ms));
const EDITOR = path.join(RAIZ, 'app', 'server', 'lib', 'imagen-ads', 'editor.js');
const EDITOR_ANTERIOR = path.join(RAIZ, 'app', 'server', 'lib', 'imagen-ads', 'editor-anterior-t53.tmp.js');

// ---------------------------------------------------------------- el hijo: edita de verdad y lo cortamos con SIGKILL
if (process.argv[2] === '--hijo') {
  const { POLLING } = await import(pathToFileURL(path.join(RAIZ, 'produccion', 'config.js')).href);
  POLLING.intervaloInicialMs = 250;
  POLLING.intervaloMaximoMs = 400;
  const mod = await import(pathToFileURL(process.env.EDITOR_MODULO).href);
  if (mod._paraPruebas.ajustes) mod._paraPruebas.ajustes.forzarKie = true;
  const { lote, pieza, cuerpo } = JSON.parse(process.env.EDITOR_CASO);
  const { trabajo } = mod.iniciarEdicion(lote, pieza, cuerpo, null);
  for (;;) {
    const t = mod.estadoTrabajo(trabajo);
    if (t && t.estado !== 'trabajando') {
      console.log(`RESULTADO ${JSON.stringify(t)}`);
      process.exit(0);
    }
    await dormir(100);
  }
}

let pasan = 0;
let fallas = 0;
const check = (que, ok, detalle) => {
  if (ok) pasan++;
  else fallas++;
  console.log(`${ok ? '  ok ' : '  MAL'}  ${que}${ok || detalle === undefined ? '' : `\n        ${String(typeof detalle === 'string' ? detalle : JSON.stringify(detalle)).slice(0, 900)}`}`);
  return Boolean(ok);
};
const seccion = (t) => console.log(`\n== ${t}`);
const ffmpeg = (args) => cp.execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', ...args], { stdio: 'ignore' });
const md5 = (a) => crypto.createHash('md5').update(fs.readFileSync(a)).digest('hex');

// ---------------------------------------------------------------- el editor a probar (con o sin T53)
let RUTA_EDITOR = EDITOR;
if (SIN_ARREGLO) {
  // El editor de antes (git HEAD), con la IA de ChatGPT/Flow apagada para que llegue a kie como llegaría con T53.
  let t = cp.execFileSync('git', ['show', 'HEAD:app/server/lib/imagen-ads/editor.js'], { cwd: RAIZ, maxBuffer: 1 << 24 }).toString();
  if (t.includes('huellaDeEdicion')) {
    console.log('El HEAD ya trae T53: no hay "editor de antes" que probar. Haz la prueba con el HEAD de antes de integrar.');
    process.exit(2);
  }
  t = t
    .replace("if (!modoPrueba() && motorDeImagenes() === 'chatgpt') return", 'if (false) return')
    .replace("if (!modoPrueba() && motorDeImagenes() === 'flow') return", 'if (false) return')
    .replace("if (motorDeImagenes() === 'flow') {", 'if (false) {')
    .replace("if (motorDeImagenes() === 'chatgpt' || motorDeImagenes() === 'flow') {", 'if (false) {');
  fs.writeFileSync(EDITOR_ANTERIOR, t);
  RUTA_EDITOR = EDITOR_ANTERIOR;
}

// ---------------------------------------------------------------- kie simulado + intermediario
const { iniciar } = await import('../../produccion/pruebas/kie-simulado.js');
const sim = await iniciar({ escala: 0.02, semilla: 7, dirCache: path.join(RAIZ, 'temp', '_prueba-velocidad', '_cache-simulado') });
const kie = { modo: 'pasar', aviso: null };
const intermediario = http.createServer(async (req, res) => {
  const trozos = [];
  for await (const b of req) trozos.push(b);
  const cuerpo = Buffer.concat(trozos);
  const tipo = req.url.startsWith('/api/v1/jobs/createTask') ? 'crear' : req.url.startsWith('/api/v1/jobs/recordInfo') ? 'consulta' : req.url.startsWith('/api/file-base64-upload') ? 'subida' : 'otro';
  if (tipo === 'subida' && kie.modo === 'retener-subida') {
    kie.aviso?.(tipo);
    return; // la subida nunca termina: nada se pidió
  }
  if (tipo === 'consulta' && kie.modo === 'retener-consulta') {
    kie.aviso?.(tipo);
    return; // la tarea ya tiene número; el motor se corta esperando
  }
  if (tipo === 'crear' && kie.pausa) await kie.pausa;
  const r = await fetch(sim.url + req.url, {
    method: req.method,
    headers: { 'content-type': req.headers['content-type'] || 'application/json', authorization: req.headers.authorization || '' },
    body: req.method === 'GET' || req.method === 'HEAD' ? undefined : cuerpo,
  });
  const texto = Buffer.from(await r.arrayBuffer());
  if (tipo === 'crear' && kie.modo === 'retener-crear') {
    kie.aviso?.(tipo);
    return; // el simulador la creó (y la cobró) y esta respuesta no sale nunca
  }
  res.writeHead(r.status, { 'Content-Type': r.headers.get('content-type') || 'application/json' }).end(texto);
});
await new Promise((ok) => intermediario.listen(0, '127.0.0.1', ok));
const URL_KIE = `http://127.0.0.1:${intermediario.address().port}`;
if (!URL_KIE.startsWith('http://127.0.0.1:') || !sim.url.startsWith('http://127.0.0.1:')) throw new Error('la prueba tiene que apuntar a un kie local');
for (const k of Object.keys(process.env)) if (/^(KIE_|ELEVENLABS_|ANUNCIOS_)/i.test(k) || /^(https?|all|no)_proxy$/i.test(k)) delete process.env[k];
Object.assign(process.env, { KIE_BASE_URL: URL_KIE, KIE_BASE_ARCHIVOS_URL: URL_KIE, KIE_API_KEY: 'clave-falsa-de-prueba-0000', KADS_NUBE: '1' });

// la hora hasta la que el respaldo ya cubre lo escrito (la deja el supervisor de la nube; aquí, este mismo proceso)
const TMP = fs.realpathSync(fs.mkdtempSync(path.join(RAIZ, 'temp', '_probar-marca-editor-')));
const HORA = path.join(TMP, 'respaldo-hora.json');
const escribirHora = () => fs.writeFileSync(HORA, JSON.stringify({ cubreDesde: Date.now() }));
escribirHora();
const reloj = setInterval(escribirHora, 100);
process.env.KADS_RESPALDO_HORA = HORA;

const { POLLING } = await import('../../produccion/config.js');
POLLING.intervaloInicialMs = 250;
POLLING.intervaloMaximoMs = 400;
const mod = await import(pathToFileURL(RUTA_EDITOR).href);
if (mod._paraPruebas.ajustes) mod._paraPruebas.ajustes.forzarKie = true;
const { MENSAJE_POR_REVISAR } = await import('../../produccion/generar-imagen-ads.js');
const marcaPedido = await import('../../produccion/marca-pedido.js');
const { R, carpetaDe } = await import('../server/lib/imagen-ads/disco.js');
const { guardarJSON } = await import('../server/lib/imagen-ads/disco.js');
const creaciones = () => sim.stats().creaciones.aceptadas;

let n = 0;
/** Un lote nuevo con una sola imagen (V01_1x1, 640x640) ya terminada. */
function nuevoLote() {
  const lote = `_probar-marca-editor-${path.basename(TMP).slice(-6)}-${++n}`;
  const carpeta = carpetaDe(lote);
  fs.mkdirSync(path.dirname(R.img(carpeta, 'V01_1x1')), { recursive: true });
  ffmpeg(['-f', 'lavfi', '-i', 'testsrc=s=640x640', '-frames:v', '1', R.img(carpeta, 'V01_1x1')]);
  guardarJSON(R.estado(carpeta), { piezas: { V01_1x1: { fase: 'final', version: 1 } } });
  return { lote, carpeta, img: R.img(carpeta, 'V01_1x1'), original: md5(R.img(carpeta, 'V01_1x1')) };
}
const versionDe = (L) => JSON.parse(fs.readFileSync(R.estado(L.carpeta), 'utf8')).piezas.V01_1x1.version;
const marcasDe = (L) => {
  const d = path.join(L.carpeta, 'app', 'imagen-ads', 'editor', 'marcas');
  try {
    return fs.readdirSync(d).filter((x) => x.endsWith('.kie-pendiente.json')).map((x) => path.join(d, x));
  } catch {
    return [];
  }
};
const RECT = { x: 100, y: 100, w: 200, h: 200 };
const cuerpoDe = (instruccion, extra = {}) => ({ tipo: 'zona', rect: RECT, instruccion, costoMaximoConfirmado: 0.04, ...extra });

async function hasta(fn, ms, que) {
  const t0 = Date.now();
  for (;;) {
    const v = await fn();
    if (v) return v;
    if (Date.now() - t0 > ms) throw new Error(`Se esperaba: ${que} (pasaron ${ms} ms)`);
    await dormir(50);
  }
}
/** Edita aquí mismo y espera el final. -> el estado del trabajo */
async function editar(L, cuerpo) {
  const { trabajo } = mod.iniciarEdicion(L.lote, 'V01_1x1', cuerpo, null);
  return hasta(() => {
    const t = mod.estadoTrabajo(trabajo);
    return t && t.estado !== 'trabajando' ? t : null;
  }, 60000, 'que termine la edición');
}
/** Edita en un hijo y lo corta con SIGKILL cuando kie ve el pedido (`modo`). */
async function editarYCortar(L, cuerpo, modo) {
  kie.modo = modo;
  const llego = new Promise((ok) => (kie.aviso = ok));
  const hijo = cp.spawn(process.execPath, [ARCHIVO, '--hijo'], {
    env: { ...process.env, EDITOR_MODULO: RUTA_EDITOR, EDITOR_CASO: JSON.stringify({ lote: L.lote, pieza: 'V01_1x1', cuerpo }) },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  let salida = '';
  hijo.stdout.on('data', (d) => (salida += d));
  hijo.stderr.on('data', (d) => (salida += d));
  const termino = new Promise((ok) => hijo.on('exit', ok));
  const r = await Promise.race([llego.then(() => 'llego'), termino.then(() => 'termino'), dormir(30000).then(() => 'tiempo')]);
  hijo.kill('SIGKILL');
  await termino;
  kie.modo = 'pasar';
  kie.aviso = null;
  if (r !== 'llego') throw new Error(`el hijo no llegó al punto de corte (${r}): ${salida.slice(0, 600)}`);
}

try {
  // ---------------------------------------------------------------- 1. la huella
  seccion('1. La huella: el contenido del recorte, las referencias, el pedido y el modelo; no la ruta');
  if (!mod.huellaDeEdicion) {
    check('El editor calcula una huella con lo que le pide a kie', false, 'sin T53 no existe huellaDeEdicion: el editor pide la zona editada sin huella, así que no deja marca');
  } else {
    const dir = path.join(TMP, 'huella');
    fs.mkdirSync(path.join(dir, 'otra-carpeta'), { recursive: true });
    const rec = path.join(dir, 'recorte.png');
    const rec2 = path.join(dir, 'otra-carpeta', 'con-otro-nombre.png');
    const recDistinto = path.join(dir, 'recorte-distinto.png');
    const ref = path.join(dir, 'ref.png');
    const ref2 = path.join(dir, 'ref2.png');
    ffmpeg(['-f', 'lavfi', '-i', 'testsrc=s=256x256', '-frames:v', '1', rec]);
    fs.copyFileSync(rec, rec2);
    ffmpeg(['-f', 'lavfi', '-i', 'testsrc2=s=256x256', '-frames:v', '1', recDistinto]);
    ffmpeg(['-f', 'lavfi', '-i', 'smptebars=s=64x64', '-frames:v', '1', ref]);
    ffmpeg(['-f', 'lavfi', '-i', 'color=c=red:s=64x64', '-frames:v', '1', ref2]);
    const h = (o) => mod.huellaDeEdicion({ tipo: 'zona', prompt: 'cambia el precio', referencias: [], ...o });
    const base = h({ recorte: rec });
    check('Es un sha1 y la misma edición da la misma huella (también en otro proceso: ver 3 a 5)', /^[0-9a-f]{40}$/.test(base) && base === h({ recorte: rec }), base);
    check('Usa el CONTENIDO del recorte, no su ruta ni su nombre', h({ recorte: rec2 }) === base);
    check('Otro recorte: otra huella', h({ recorte: recDistinto }) !== base);
    check('Otro pedido (una letra): otra huella', h({ recorte: rec, prompt: 'cambia el precio.' }) !== base);
    check('Otro tipo de edición: otra huella', h({ recorte: rec, tipo: 'integrar' }) !== base);
    check('Una referencia más: otra huella', h({ recorte: rec, referencias: [ref] }) !== base);
    check('Otra referencia: otra huella', h({ recorte: rec, referencias: [ref] }) !== h({ recorte: rec, referencias: [ref2] }));
    check('El orden de las referencias importa', h({ recorte: rec, referencias: [ref, ref2] }) !== h({ recorte: rec, referencias: [ref2, ref] }));
    const fuente = fs.readFileSync(EDITOR, 'utf8');
    check('El modelo de kie forma parte de lo que se hashea', /modelo: MODELO_KIE/.test(fuente.slice(fuente.indexOf('export function huellaDeEdicion'), fuente.indexOf('const imagenLegible'))));
  }

  // ---------------------------------------------------------------- 2. antes de pedir
  seccion('2. El motor muere ANTES de pedir (subiendo el recorte): no hay marca ni número; al volver se pide una vez');
  {
    const L = nuevoLote();
    const antes = creaciones();
    await editarYCortar(L, cuerpoDe('Pon el precio en rojo'), 'retener-subida');
    check('Corte real: kie no recibió ningún pedido', creaciones() === antes, sim.stats().creaciones);
    check('No quedó marca sin número (no se pidió nada)', marcasDe(L).length === 0, marcasDe(L));
    const t = await editar(L, cuerpoDe('Pon el precio en rojo'));
    check('Al volver, la misma edición sale', t.estado === 'listo', t);
    check('…con un solo pago', creaciones() === antes + 1, sim.stats().creaciones);
    check('…y la imagen tiene su versión nueva (2)', versionDe(L) === 2 && md5(L.img) !== L.original);
  }

  // ---------------------------------------------------------------- 3. entre la marca y el número
  seccion('3. El motor muere ENTRE la marca y el número: «Por revisar», sin pedir otra (cero pagos dobles)');
  const P = nuevoLote();
  const instruccionP = 'Cambia el texto del botón por Comprar ya';
  {
    const antes = creaciones();
    await editarYCortar(P, cuerpoDe(instruccionP), 'retener-crear');
    check('Corte real: kie sí creó la tarea (la respuesta se perdió) y cobró una', creaciones() === antes + 1, sim.stats().creaciones);
    const marcas = marcasDe(P);
    const m = marcas[0] ? marcaPedido.leerMarca(marcas[0]) : null;
    check('Quedó UNA marca con intento y sin número', marcas.length === 1 && marcaPedido.esMarcaSinNumero(m), { marcas, m });
    const t = await editar(P, cuerpoDe(instruccionP));
    check('Repetir la misma edición tras el reinicio: queda «Por revisar»', t.estado === 'error' && Boolean(t.porRevisar), t);
    check('…con el mismo aviso del lote', t.mensaje === MENSAJE_POR_REVISAR, t.mensaje);
    check('…sin pedir otra (kie sigue con un solo pedido)', creaciones() === antes + 1, sim.stats().creaciones);
    check('La imagen original no se tocó (mismo contenido, versión 1, sin versiones/)', md5(P.img) === P.original && versionDe(P) === 1 && !fs.existsSync(path.join(P.carpeta, 'versiones')));
    check('La marca sigue ahí (solo una persona la suelta)', marcasDe(P).length === 1);
    // otra vez y otra: nunca se vuelve a pedir sola
    const t2 = await editar(P, cuerpoDe(instruccionP));
    check('Y una tercera vez, igual: no se repite sola', t2.porRevisar && creaciones() === antes + 1, { c: creaciones() });
  }

  seccion('4. Pedirla otra vez: solo con el costo del servidor y el sí de la persona');
  {
    const antes = creaciones();
    const sinSi = [
      ['sin costo confirmado', cuerpoDe(instruccionP, { otraVez: true, costoMaximoConfirmado: undefined })],
      ['con 0 (el cliente dice que es gratis)', cuerpoDe(instruccionP, { otraVez: true, costoMaximoConfirmado: 0 })],
      ['con menos del costo real', cuerpoDe(instruccionP, { otraVez: true, costoMaximoConfirmado: 0.01 })],
      ['con un texto', cuerpoDe(instruccionP, { otraVez: true, costoMaximoConfirmado: 'si' })],
      ['con infinito', cuerpoDe(instruccionP, { otraVez: true, costoMaximoConfirmado: 1e999 })],
      ['diciendo «dolares: 0» y «conChatGPT: true»', cuerpoDe(instruccionP, { otraVez: true, costoMaximoConfirmado: undefined, dolares: 0, conChatGPT: true, costo: 0, modelo: 'ChatGPT' })],
    ];
    for (const [que, c] of sinSi) {
      let st = null;
      try {
        mod.iniciarEdicion(P.lote, 'V01_1x1', c, null);
      } catch (e) {
        st = e.status;
      }
      check(`Rechaza (402) ${que}`, st === 402, st);
    }
    check('Nada se pidió ni se soltó la marca', creaciones() === antes && marcasDe(P).length === 1);
    const costo = mod.costoDeEditar();
    check('El costo sale del servidor: 0.04 US$ con kie', costo.dolares === 0.04 && costo.conChatGPT === false, costo);
    const t = await editar(P, cuerpoDe(instruccionP, { otraVez: true, costoMaximoConfirmado: costo.dolares }));
    check('Con «otra vez» y el costo confirmado entero, se pide (esta vez a propósito)', t.estado === 'listo' && creaciones() === antes + 1, t);
    check('La imagen tiene su versión nueva y la marca se fue', versionDe(P) === 2 && md5(P.img) !== P.original && marcasDe(P).length === 0);
    // sin «otraVez», una marca sin número NO se suelta aunque venga el sí
    const Q = nuevoLote();
    await editarYCortar(Q, cuerpoDe('Quita la sombra'), 'retener-crear');
    const antesQ = creaciones();
    const tq = await editar(Q, cuerpoDe('Quita la sombra'));
    check('Con el sí de costo pero SIN «otraVez», sigue «Por revisar»', tq.porRevisar && creaciones() === antesQ, tq);
    // un pedido distinto sobre la misma imagen es una edición nueva (otra huella, otra marca)
    const td = await editar(Q, cuerpoDe('Quita la sombra y el borde'));
    check('Si cambia el pedido, es una edición nueva: se pide y sale', td.estado === 'listo' && creaciones() === antesQ + 1, td);
    check('…la marca «Por revisar» de la anterior sigue esperando a la persona', marcasDe(Q).length === 1);
  }

  // ---------------------------------------------------------------- 5. después del número
  seccion('5. El motor muere DESPUÉS del número: se retoma esa tarea, sin pagar otra');
  {
    const L = nuevoLote();
    const antes = creaciones();
    await editarYCortar(L, cuerpoDe('Agrega una estrella dorada'), 'retener-consulta');
    const marcas = marcasDe(L);
    const m = marcas[0] ? marcaPedido.leerMarca(marcas[0]) : null;
    check('Corte real: kie creó una tarea y la marca ya trae su número', creaciones() === antes + 1 && typeof m?.taskId === 'string' && m.taskId.length > 4, { m, c: creaciones() });
    const t = await editar(L, cuerpoDe('Agrega una estrella dorada'));
    check('Al volver, la misma edición se retoma y sale', t.estado === 'listo' && !t.porRevisar, t);
    check('…con la MISMA tarea: kie sigue con un solo pedido', creaciones() === antes + 1, sim.stats().creaciones);
    check('…versión nueva guardada y sin marcas sobrantes', versionDe(L) === 2 && md5(L.img) !== L.original && marcasDe(L).length === 0);
    const carpetaMarcas = path.join(L.carpeta, 'app', 'imagen-ads', 'editor', 'marcas');
    check('…y la imagen pagada ya no queda en la carpeta de marcas', !fs.existsSync(carpetaMarcas) || fs.readdirSync(carpetaMarcas).length === 0, fs.existsSync(carpetaMarcas) ? fs.readdirSync(carpetaMarcas) : []);
  }

  // ---------------------------------------------------------------- 6. dos a la vez
  seccion('6. Dos ediciones a la vez sobre la misma imagen');
  {
    const L = nuevoLote();
    const antes = creaciones();
    let suelta;
    kie.pausa = new Promise((ok) => (suelta = ok)); // la primera se queda esperando antes de crear la tarea
    const uno = mod.iniciarEdicion(L.lote, 'V01_1x1', cuerpoDe('Cambia el fondo a azul'), null);
    let st = null;
    try {
      mod.iniciarEdicion(L.lote, 'V01_1x1', cuerpoDe('Cambia el fondo a verde'), null);
    } catch (e) {
      st = e.status;
    }
    check('Otra edición distinta sobre la misma imagen: 409 («ya tiene un cambio en camino»)', st === 409, st);
    st = null;
    try {
      mod.iniciarEdicion(L.lote, 'V01_1x1', cuerpoDe('Cambia el fondo a azul'), null);
    } catch (e) {
      st = e.status;
    }
    check('La MISMA edición otra vez mientras corre: 409 (no se pide dos veces)', st === 409, st);
    kie.pausa = null;
    suelta();
    const t = await hasta(() => {
      const x = mod.estadoTrabajo(uno.trabajo);
      return x && x.estado !== 'trabajando' ? x : null;
    }, 60000, 'que termine la primera');
    check('La primera termina y es la única que pagó', t.estado === 'listo' && creaciones() === antes + 1, { t, c: creaciones() });
    check('La imagen quedó con una sola versión nueva (2), no con dos pisándose', versionDe(L) === 2);
    // otra imagen del mismo lote no se bloquea: es otra imagen
    const M = nuevoLote();
    const ok = mod.iniciarEdicion(M.lote, 'V01_1x1', cuerpoDe('Otra imagen, otro lote'), null);
    check('En otro lote no hay bloqueo', Boolean(ok.trabajo));
    await hasta(() => mod.estadoTrabajo(ok.trabajo)?.estado !== 'trabajando', 60000, 'que termine');
  }

  // ---------------------------------------------------------------- 7. costo
  seccion('7. El costo aprobado sale del servidor: ningún campo del cliente lo baja');
  {
    const L = nuevoLote();
    const antes = creaciones();
    const intentos = [
      ['sin sí', {}],
      ['«dolares: 0»', { dolares: 0 }],
      ['«conChatGPT: true»', { conChatGPT: true, costoMaximoConfirmado: undefined }],
      ['«costoMaximoConfirmado» menor', { costoMaximoConfirmado: 0.039 }],
      ['«costoMaximoConfirmado» negativo', { costoMaximoConfirmado: -1 }],
    ];
    for (const [que, extra] of intentos) {
      let st = null;
      try {
        mod.iniciarEdicion(L.lote, 'V01_1x1', cuerpoDe('Prueba de costo', { costoMaximoConfirmado: undefined, ...extra }), null);
      } catch (e) {
        st = e.status;
      }
      check(`402 ${que}`, st === 402, st);
    }
    check('Ninguno pidió nada', creaciones() === antes);
    const t = await editar(L, cuerpoDe('Prueba de costo', { costoMaximoConfirmado: 0.04, dolares: 0, conChatGPT: true }));
    check('Con el costo real confirmado sale, aunque el cliente mande «dolares: 0»', t.estado === 'listo' && creaciones() === antes + 1, t);
  }

  // ---------------------------------------------------------------- 8. la Mac
  seccion('8. Fuera de la nube (la Mac) todo sigue como siempre: sin marca, sin carpeta nueva');
  {
    delete process.env.KADS_NUBE;
    const L = nuevoLote();
    const antes = creaciones();
    const t = await editar(L, cuerpoDe('Cambia el color del botón'));
    check('La edición sale', t.estado === 'listo', t);
    check('No se creó la carpeta de marcas ni ninguna marca', !fs.existsSync(path.join(L.carpeta, 'app', 'imagen-ads', 'editor', 'marcas')) && marcasDe(L).length === 0);
    const sobras = [];
    (function ver(d) {
      for (const e of fs.readdirSync(d, { withFileTypes: true })) (e.isDirectory() ? ver(path.join(d, e.name)) : /kie-pendiente/.test(e.name) && sobras.push(e.name));
    })(L.carpeta);
    check('No quedó ningún «.kie-pendiente.json» en el lote', sobras.length === 0, sobras);
    const t2 = await editar(L, cuerpoDe('Cambia el color del botón'));
    check('Repetir la misma edición pide otra vez (como hoy: sin «Por revisar»)', t2.estado === 'listo' && creaciones() === antes + 2, { t2, c: creaciones() });
    process.env.KADS_NUBE = '1';
  }
} catch (e) {
  fallas++;
  console.log(`  MAL  La prueba se detuvo: ${e?.stack || e}`);
} finally {
  clearInterval(reloj);
  try {
    fs.rmSync(EDITOR_ANTERIOR, { force: true });
    for (const d of fs.readdirSync(path.join(RAIZ, 'temp'))) if (d.startsWith(`_probar-marca-editor-${path.basename(TMP).slice(-6)}-`)) fs.rmSync(path.join(RAIZ, 'temp', d), { recursive: true, force: true });
    fs.rmSync(TMP, { recursive: true, force: true });
  } catch {
    /* quedan en temp/ */
  }
}
console.log(`\n${pasan} bien, ${fallas} mal${SIN_ARREGLO ? ' (con el editor de antes: tiene que haber fallas)' : ''}`);
process.exit(fallas ? 1 : 0);
