// grupos: rapido nube
// T20 / NUBE-005: una imagen con marca sin número queda «Por revisar»: se ve en el lote, no se cobra sola, el resto del lote termina,
// y la persona elige «Ya está, buscarla» o «Pedirla otra vez» (con su costo y su sí; nunca dos cobros).
// Sin gastar nada: kie.ai es el simulado local (produccion/pruebas/kie-simulado.js) detrás de una guardia de red; la app corre en modo
// prueba (motor falso) y el motor de verdad corre como proceso hijo contra el simulado.
//
//   node app/herramientas/probar-imagen-por-revisar.mjs
//   PRUEBA_SIN_ARREGLO=1 node app/herramientas/probar-imagen-por-revisar.mjs   el mismo guion con el motor SIN lo nuevo de T20: tiene que FALLAR.
//
// Nada habla con kie.ai de verdad (KIE_BASE_URL apunta a 127.0.0.1; claves falsas). No lee ni crea ningún .env.
// Usa el puerto 4563 (PUERTO=<n> para otro).
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import cp from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ARCHIVO = fileURLToPath(import.meta.url);
const APP = path.resolve(path.dirname(ARCHIVO), '..');
const RAIZ = path.resolve(APP, '..');
const SIN_ARREGLO = process.env.PRUEBA_SIN_ARREGLO === '1';
const PUERTO = Number(process.env.PUERTO) || 4563;
process.env.PUERTO = String(PUERTO);
process.env.KADS_NUBE = '1'; // la marca sin número solo existe en la nube
const BASE = `http://127.0.0.1:${PUERTO}`;
const dormir = (ms) => new Promise((r) => setTimeout(r, ms));

let pasan = 0;
let fallas = 0;
const check = (que, ok, detalle) => {
  if (ok) pasan++;
  else fallas++;
  console.log(`${ok ? '  ok ' : '  MAL'}  ${que}${ok || detalle === undefined ? '' : `\n        ${String(typeof detalle === 'string' ? detalle : JSON.stringify(detalle)).slice(0, 1200)}`}`);
  return Boolean(ok);
};
const seccion = (t) => console.log(`\n== ${t}`);
const leerJ = (a) => JSON.parse(fs.readFileSync(a, 'utf8'));
const escribirJ = (a, v) => {
  fs.mkdirSync(path.dirname(a), { recursive: true });
  fs.writeFileSync(a, JSON.stringify(v, null, 2));
};
const ffmpeg = (args) => cp.execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', ...args], { stdio: 'ignore' });

const { MENSAJE_POR_REVISAR: TEXTO } = await import('../../produccion/generar-imagen-ads.js');
const TEXTO_EXPERIENCE = 'No sabemos si este pedido alcanzó a salir. Revísalo antes de repetirlo para no pagar dos veces.';
const TMP = fs.realpathSync(fs.mkdtempSync(path.join(RAIZ, 'temp', '_probar-por-revisar-')));
const MOTOR = path.join(RAIZ, 'produccion', 'generar-imagen-ads.js');
const t0 = Date.now();

// ---------------------------------------------------------------- el motor, sin lo nuevo (solo con PRUEBA_SIN_ARREGLO=1)
let MOTOR_A_PROBAR = MOTOR;
if (SIN_ARREGLO) {
  // Una copia de produccion/ con lo de T20 apagado: el motor de antes (cualquier error de la marca detiene todo; el intento se devuelve).
  const copia = path.join(TMP, 'sin-arreglo');
  fs.cpSync(path.join(RAIZ, 'produccion'), path.join(copia, 'produccion'), { recursive: true, filter: (s) => !s.includes(`${path.sep}pruebas${path.sep}`) });
  const f = path.join(copia, 'produccion', 'generar-imagen-ads.js');
  let t = fs.readFileSync(f, 'utf8');
  const antes = t;
  t = t.replace('    if (!enNube()) return null;\n    const m = estadoDeMarca(destino);', '    return null;\n    const m = estadoDeMarca(destino);');
  t = t.replace('if (esPorRevisar(e)) {', 'if (false && esPorRevisar(e)) {');
  t = t.replaceAll("item.motivo === 'recuperar'", "false && item.motivo === 'recuperar'");
  if (t === antes) throw new Error('No pude apagar lo de T20 en la copia (el motor cambió): arregla esta prueba.');
  fs.writeFileSync(f, t);
  MOTOR_A_PROBAR = f;
}

// ---------------------------------------------------------------- guardia de red y simulador
async function arrancarGuardia() {
  const salidas = [];
  const srv = http.createServer((req, res) => {
    salidas.push(`${req.method} ${req.url}`);
    res.writeHead(403).end('salida a internet bloqueada');
  });
  srv.on('connect', (req, socket) => {
    salidas.push(`CONNECT ${req.url}`);
    socket.on('error', () => {});
    socket.end('HTTP/1.1 403 Forbidden\r\n\r\n');
  });
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  return { url: `http://127.0.0.1:${srv.address().port}`, salidas, cerrar: () => { srv.close(); srv.closeAllConnections?.(); } };
}
const { iniciar } = await import('../../produccion/pruebas/kie-simulado.js');
const guardia = await arrancarGuardia();
const sim = await iniciar({ escala: 0.02, semilla: 7 });
const HORA = path.join(TMP, 'respaldo-hora.json');

function entornoDelMotor(extra = {}) {
  const env = { ...process.env };
  for (const k of Object.keys(env)) if (/^(KIE_|ELEVENLABS_|ANUNCIOS_)/i.test(k) || /^(https?|all|no)_proxy$/i.test(k) || /^NODE_USE_ENV_PROXY$/i.test(k)) delete env[k];
  return {
    ...env,
    KIE_BASE_URL: sim.url,
    KIE_BASE_ARCHIVOS_URL: sim.url,
    KIE_API_KEY: 'simulada',
    KIE_LIMITE_CREACIONES: '6',
    KADS_NUBE: '1',
    KADS_RESPALDO_HORA: HORA,
    NODE_USE_ENV_PROXY: '1',
    HTTP_PROXY: guardia.url,
    HTTPS_PROXY: guardia.url,
    NO_PROXY: '127.0.0.1,localhost,::1',
    ...extra,
  };
}
const respaldoCubre = (ms) => escribirJ(HORA, { cubreDesde: ms });

function lanzarMotor(carpeta, { ociosa = 1, extra = [] } = {}) {
  const hijo = cp.spawn(process.execPath, [MOTOR_A_PROBAR, carpeta, '--ociosa', String(ociosa), ...extra], { cwd: path.dirname(MOTOR_A_PROBAR), env: entornoDelMotor(), stdio: ['ignore', 'pipe', 'pipe'] });
  let salida = '';
  hijo.stdout.on('data', (d) => (salida += d));
  hijo.stderr.on('data', (d) => (salida += d));
  const fin = new Promise((res) => hijo.on('close', (codigo, senal) => res({ codigo: codigo ?? senal, salida })));
  const reloj = setTimeout(() => hijo.kill(), 120000);
  fin.then(() => clearTimeout(reloj));
  return { hijo, fin };
}
async function esperarHasta(cond, ms, que) {
  const hasta = Date.now() + ms;
  while (Date.now() < hasta) {
    if (await cond()) return true;
    await dormir(40);
  }
  throw new Error(`no pasó a tiempo: ${que}`);
}

// ================================================================ 1. el motor
async function pruebaDelMotor() {
  seccion(`1. El motor${SIN_ARREGLO ? ' SIN lo de T20 (tiene que fallar)' : ''}: un corte entre la marca y el número; las demás piezas terminan y esa no se cobra`);
  const carpeta = path.join(TMP, 'lote-motor');
  fs.mkdirSync(path.join(carpeta, 'entrada'), { recursive: true });
  fs.mkdirSync(path.join(carpeta, 'app', 'imagen-ads', 'motor'), { recursive: true });
  ffmpeg(['-f', 'lavfi', '-i', 'color=c=0x2266aa:s=96x96', '-frames:v', '1', path.join(carpeta, 'entrada', 'producto.png')]);
  const IA = await import('../../produccion/imagen-ads.js');
  escribirJ(path.join(carpeta, 'lote.json'), { version: 1, modelo: IA.MODELO, resolucion: '2K', fondo: 'opaco', producto: 'entrada/producto.png', formatos: ['1:1'], logo: null });
  for (const v of ['V01', 'V02', 'V03']) {
    escribirJ(path.join(carpeta, `${v}.json`), { ad_info: { variation_id: v }, visual_prompt: `${v}: A premium square ad.`, text_layers: [{ reference_function: 'headline', reference_position: 'top', text: `${v} Hidratación` }], global_identity: {}, language_rule: 'All visible text in Spanish.' });
  }
  const orden = (id, piezas) => escribirJ(path.join(carpeta, 'app', 'imagen-ads', 'motor', `${id}.json`), { id, creado: new Date().toISOString(), piezas });
  const resultado = (id) => leerJ(path.join(carpeta, 'app', 'imagen-ads', 'motor', `${id}.resultado.json`));
  const G = (v) => ({ pieza: v, orden: 'g', modo: 'generar', version: 1 });
  orden('T001', [G('V01_1x1'), G('V02_1x1'), G('V03_1x1')]);
  const marca = path.join(carpeta, 'img', 'V01_1x1.png.kie-pendiente.json');

  // El corte: el respaldo nunca cubre la marca, así que el motor se queda esperando justo después de anotarla; se le corta ahí.
  respaldoCubre(1);
  sim.reiniciarStats();
  const m1 = lanzarMotor(carpeta, { extra: ['--concurrencia', '1'] });
  await esperarHasta(() => fs.existsSync(marca), 30000, 'la marca del primer pedido');
  m1.hijo.kill('SIGKILL');
  await m1.fin;
  const m = leerJ(marca);
  check('El corte deja una marca SIN número de tarea (se iba a pedir)', Boolean(m.huella && m.intento?.id) && !m.taskId, m);
  check('…y el simulado de kie no recibió ningún pedido', sim.stats().creaciones.aceptadas === 0, sim.stats().creaciones);
  const intentosAntes = resultado('T001').piezas.V01_1x1?.intentosApi;
  check('…y el intento ya estaba anotado (1) antes de pedir', intentosAntes === 1, resultado('T001').piezas);

  // Al volver: el respaldo ya cubre todo. V01 queda «Por revisar»; V02 y V03 se hacen.
  respaldoCubre(4e12);
  const r2 = await lanzarMotor(carpeta, { extra: ['--concurrencia', '1'] }).fin;
  const res = resultado('T001');
  const v1 = res.piezas.V01_1x1;
  check('El motor sale con 0 (no se detiene por esa pieza)', r2.codigo === 0, `código ${r2.codigo}\n${r2.salida.split(/\r?\n/).slice(-12).join('\n')}`);
  check('V01 queda sin imagen con motivo «por-revisar» y el texto de EXPERIENCE.md', v1?.estado === 'sin-imagen' && v1.motivo === 'por-revisar' && v1.mensaje === TEXTO, v1);
  check('V02 y V03 terminan (listas)', res.piezas.V02_1x1?.estado === 'lista' && res.piezas.V03_1x1?.estado === 'lista', res.piezas);
  check('La orden queda terminada', res.terminado === true, res.terminado);
  check('kie recibió 2 pedidos (V02 y V03), NO el de V01', sim.stats().creaciones.aceptadas === 2, sim.stats().creaciones);
  check('V01 no tiene imagen y su marca sigue donde estaba (nada la borró)', !fs.existsSync(path.join(carpeta, 'img', 'V01_1x1.png')) && fs.existsSync(marca) && !leerJ(marca).taskId);
  check('El intento de V01 ni se devolvió ni se gastó otro (sigue en 1)', v1?.intentosApi === intentosAntes, { antes: intentosAntes, ahora: v1?.intentosApi });
  check('La salida dice «Por revisar»', /Por revisar/.test(r2.salida), r2.salida.slice(-500));

  // Otra vez: nadie decidió, no se cobra.
  const r3 = await lanzarMotor(carpeta).fin;
  check('Si nadie decide, otra corrida no cobra nada (sigue en 2 pedidos) y sale con 0', r3.codigo === 0 && sim.stats().creaciones.aceptadas === 2, { codigo: r3.codigo, c: sim.stats().creaciones });
  check('…y V01 sigue sin imagen y sin gastar intentos', resultado('T001').piezas.V01_1x1?.intentosApi === intentosAntes && !fs.existsSync(path.join(carpeta, 'img', 'V01_1x1.png')));

  // Una persona decide: olvida la marca y pide otra vez (orden nueva): ahora sí cobra, una sola vez.
  const { olvidarMarca } = await import('../../produccion/marca-pedido.js');
  const o = olvidarMarca(path.join(carpeta, 'img', 'V01_1x1.png'), { orden: 'olvidar', huella: m.huella, intentoId: m.intento.id });
  check('Una persona la olvida con orden explícita', o.olvidada === true, o);
  orden('T002', [{ pieza: 'V01_1x1', orden: 'g-r1', modo: 'generar', version: 1 }]);
  const r4 = await lanzarMotor(carpeta).fin;
  check('Con la orden nueva se pide una sola vez (3 pedidos en total)', r4.codigo === 0 && sim.stats().creaciones.aceptadas === 3, { codigo: r4.codigo, c: sim.stats().creaciones, salida: r4.salida.split(/\r?\n/).slice(-8).join('\n') });
  check('…y nada salió a internet', guardia.salidas.length === 0, guardia.salidas);
  check('El texto del servidor es el de EXPERIENCE.md (un solo lugar)', TEXTO === TEXTO_EXPERIENCE, TEXTO);
  await pruebaDeRecuperar(IA);
}

// «Ya está, buscarla»: una orden con motivo «recuperar» RETOMA la tarea que la persona nombró y NUNCA pide otra.
async function pruebaDeRecuperar(IA) {
  seccion(`1b. Recuperar por número${SIN_ARREGLO ? ' SIN lo de T20 (tiene que fallar)' : ''}: el motor retoma esa tarea y nunca pide otra`);
  const carpeta = path.join(TMP, 'lote-recuperar');
  fs.mkdirSync(path.join(carpeta, 'entrada'), { recursive: true });
  fs.mkdirSync(path.join(carpeta, 'app', 'imagen-ads', 'motor'), { recursive: true });
  ffmpeg(['-f', 'lavfi', '-i', 'color=c=0x2266aa:s=96x96', '-frames:v', '1', path.join(carpeta, 'entrada', 'producto.png')]);
  escribirJ(path.join(carpeta, 'lote.json'), { version: 1, modelo: IA.MODELO, resolucion: '2K', fondo: 'opaco', producto: 'entrada/producto.png', formatos: ['1:1'], logo: null });
  escribirJ(path.join(carpeta, 'V01.json'), { ad_info: { variation_id: 'V01' }, visual_prompt: 'V01: A premium square ad.', text_layers: [{ reference_function: 'headline', reference_position: 'top', text: 'V01 Hidratación' }], global_identity: {}, language_rule: 'All visible text in Spanish.' });
  const orden = (id, piezas) => escribirJ(path.join(carpeta, 'app', 'imagen-ads', 'motor', `${id}.json`), { id, creado: new Date().toISOString(), piezas });
  const resultado = (id) => leerJ(path.join(carpeta, 'app', 'imagen-ads', 'motor', `${id}.resultado.json`));
  const pendiente = path.join(carpeta, 'img', 'V01_1x1.png.kie-pendiente.json');
  const marcaNueva = path.join(carpeta, 'nuevas', 'V01_1x1.png.kie-pendiente.json');
  respaldoCubre(4e12);
  sim.reiniciarStats();
  orden('T001', [{ pieza: 'V01_1x1', orden: 'g', modo: 'generar', version: 1 }]);
  // una corrida normal; se lee la tarea y la huella mientras está en kie (es lo que la persona vería en su historial)
  const m1 = lanzarMotor(carpeta, { extra: ['--concurrencia', '1'] });
  let vista = null;
  await esperarHasta(() => {
    try {
      const x = leerJ(pendiente);
      if (x.taskId) vista = x;
    } catch {
      /* todavía no */
    }
    return Boolean(vista);
  }, 30000, 'la tarea de V01 en kie');
  await m1.fin;
  const original = resultado('T001').piezas.V01_1x1;
  check('Hay una tarea de kie ya hecha y pagada (1 pedido)', original?.estado === 'lista' && original.taskId === vista.taskId && sim.stats().creaciones.aceptadas === 1, { original, c: sim.stats().creaciones });
  const pedidosAntes = sim.stats().creaciones.aceptadas;

  // se pierde la imagen y la marca queda con número, en el sitio de una orden nueva (lo que hace la ruta al recuperar)
  fs.rmSync(path.join(carpeta, 'img', 'V01_1x1.png'));
  escribirJ(marcaNueva, { huella: vista.huella, taskId: vista.taskId, modelo: vista.modelo, creado: new Date().toISOString() });
  orden('T002', [{ pieza: 'V01_1x1', orden: 'U0001', modo: 'generar', version: 1, motivo: 'recuperar' }]);
  const r1 = await lanzarMotor(carpeta).fin;
  const r1res = resultado('T002').piezas.V01_1x1;
  check('Recuperar una tarea terminada: la imagen vuelve a su lugar', r1.codigo === 0 && r1res?.estado === 'lista' && fs.existsSync(path.join(carpeta, 'img', 'V01_1x1.png')), { codigo: r1.codigo, r1res, salida: r1.salida.split(/\r?\n/).slice(-8).join('\n') });
  check('…con la MISMA tarea (mismo número) y sin ningún pedido nuevo a kie', r1res?.taskId === vista.taskId && sim.stats().creaciones.aceptadas === pedidosAntes, { taskId: r1res?.taskId, c: sim.stats().creaciones });

  // el número no es de ese pedido (otra huella): no hay nada que retomar y NO se pide otra
  escribirJ(marcaNueva, { huella: 'x'.repeat(40), taskId: vista.taskId, modelo: vista.modelo, creado: new Date().toISOString() });
  orden('T003', [{ pieza: 'V01_1x1', orden: 'U0002', modo: 'generar', version: 2, motivo: 'recuperar' }]);
  const r2 = await lanzarMotor(carpeta).fin;
  const r2res = resultado('T003').piezas.V01_1x1;
  check('Si la tarea nombrada no es de ESTE pedido, queda sin imagen y NO se pide otra', r2.codigo === 0 && r2res?.estado === 'sin-imagen' && sim.stats().creaciones.aceptadas === pedidosAntes, { codigo: r2.codigo, r2res, c: sim.stats().creaciones });

  // kie ya no tiene esa tarea: tampoco se pide otra
  fs.rmSync(marcaNueva, { force: true });
  escribirJ(marcaNueva, { huella: vista.huella, taskId: 'tarea_que_kie_no_tiene', modelo: vista.modelo, creado: new Date().toISOString() });
  orden('T004', [{ pieza: 'V01_1x1', orden: 'U0003', modo: 'generar', version: 2, motivo: 'recuperar' }]);
  const r3 = await lanzarMotor(carpeta).fin;
  const r3res = resultado('T004').piezas.V01_1x1;
  check('Si kie ya no tiene esa tarea, queda sin imagen y NO se pide otra', r3.codigo === 0 && r3res?.estado === 'sin-imagen' && sim.stats().creaciones.aceptadas === pedidosAntes, { codigo: r3.codigo, r3res, c: sim.stats().creaciones, salida: r3.salida.split(/\r?\n/).slice(-8).join('\n') });
}

// ================================================================ 2. la app (modo prueba, motor falso)
const log = fs.createWriteStream(path.join(TMP, 'app.log'));
let app = null;
const creados = { producto: null, lote: null, lote2: null };
async function pedir(ruta, o = {}) {
  const cuerpo = o.json !== undefined ? JSON.stringify(o.json) : o.cuerpo;
  const headers = { Accept: 'application/json', ...(o.json !== undefined ? { 'Content-Type': 'application/json' } : {}), ...(o.headers || {}) };
  const r = await fetch((o.base || BASE) + ruta, { method: o.metodo || (cuerpo !== undefined ? 'POST' : 'GET'), headers, body: cuerpo, signal: AbortSignal.timeout(60000) });
  const tipo = r.headers.get('content-type') || '';
  return { st: r.status, datos: tipo.includes('json') ? await r.json().catch(() => null) : await r.arrayBuffer() };
}
const esperar = async (minutos, leer, listo) => {
  const hasta = Date.now() + minutos * 60000;
  let ultimo = null;
  while (Date.now() < hasta) {
    try {
      ultimo = await leer();
      if (listo(ultimo)) return ultimo;
    } catch (e) {
      ultimo = { error: e.message };
    }
    await dormir(800);
  }
  return { ...ultimo, _seAcaboElTiempo: true };
};

async function pruebaDeLaApp() {
  seccion('2. La app: se ve «Por revisar», no se pide suelta, y «Pedirla otra vez» pide costo y cobra una sola vez');
  respaldoCubre(4e12); // el respaldo de la nube "ya cubre todo": la app y su motor no esperan
  const foto = path.join(TMP, 'producto.png');
  ffmpeg(['-f', 'lavfi', '-i', 'color=c=0xcc3355:s=640x640', '-frames:v', '1', foto]);
  const env = { ...process.env };
  for (const k of Object.keys(env)) if (/^(ANTHROPIC_|CLAUDE_CODE_OAUTH|KIE_|ELEVENLABS_|OPENAI_|CODEX_|FALSO_)/i.test(k)) delete env[k];
  Object.assign(env, { PUERTO: String(PUERTO), KADS_NUBE: '1', KADS_RESPALDO_HORA: HORA, ANUNCIOS_MODO_PRUEBA: '1', ANUNCIOS_PRUEBA_LIMPIO: '1', ANUNCIOS_SIN_GUARDADO: '1', ANUNCIOS_CLAUDE_BIN: path.join(APP, 'server', 'claude', 'pruebas', 'claude-falso.js'), AIA_MOTOR: 'claude', KIE_API_KEY: 'simulada', ELEVENLABS_API_KEY: 'simulada' });
  app = cp.spawn(process.execPath, ['server/index.js'], { cwd: APP, env, stdio: ['ignore', 'pipe', 'pipe'], detached: true });
  app.stdout.pipe(log);
  app.stderr.pipe(log);
  let arriba = false;
  for (let i = 0; i < 120 && !arriba; i++) {
    try {
      arriba = (await pedir('/api/estilos')).st === 200;
    } catch {
      await dormir(500);
    }
  }
  if (!check('La app de prueba arranca', arriba, 'mira app.log en la carpeta temporal')) return;
  let r = await pedir('/api/productos', { json: { nombre: 'Prueba Por Revisar', tipo: 'fisico', descripcion: 'Un producto de prueba.' } });
  creados.producto = r.datos?.id;
  await pedir(`/api/productos/${creados.producto}/fotos/1`, { metodo: 'PUT', cuerpo: fs.readFileSync(foto), headers: { 'Content-Type': 'image/png' } });
  const opciones = (await pedir('/api/imagen-ads/opciones')).datos;
  const porImagen = opciones?.costo?.dolaresPorImagen || 0;
  r = await pedir('/api/imagen-ads', { json: { productoId: creados.producto, fotoProducto: 1, datos: { nombre: 'Prueba', pais: 'Colombia', idioma: 'es' }, formatos: ['1:1'], logo: null, usarInvestigacion: false, cantidad: 2, modo: 'nuevos' } });
  const lote = r.datos?.lote;
  creados.lote = lote;
  if (!check('Se crea el lote de prueba', Boolean(lote), r)) return;
  await pedir(`/api/imagen-ads/${lote}/generar`, { json: { costoMaximoConfirmado: Math.round(porImagen * 2 * 100) / 100 } });
  const quieto = (d) => d?.conductor?.estado === 'listo' || d?.conductor?.estado === 'error';
  // (mientras se hacen, se lee la tarea y la huella de cada pieza: lo que después «Ya está, buscarla» tiene que reconocer)
  const reales = {};
  const carpetaLote = path.join(RAIZ, 'temp', lote);
  const vigilar = setInterval(() => {
    for (const pz of ['V01_1x1', 'V02_1x1']) {
      try {
        const x = leerJ(path.join(carpetaLote, 'img', `${pz}.png.kie-pendiente.json`));
        if (x.taskId && x.huella) reales[pz] = x;
      } catch {
        /* todavía no */
      }
    }
  }, 25);
  let vista = await esperar(8, async () => (await pedir(`/api/imagen-ads/${lote}`)).datos, quieto);
  clearInterval(vigilar);
  if (!check('El lote termina (2 imágenes)', vista?.conductor?.estado === 'listo', vista?.conductor)) return;
  const carpeta = path.join(RAIZ, 'temp', lote);
  const marcaDe = (pieza, dir = 'img') => path.join(carpeta, dir, `${pieza}.png.kie-pendiente.json`);
  const huella = 'h'.repeat(40);
  const plantar = (pieza) => escribirJ(marcaDe(pieza), { huella, modelo: 'gpt-image-2-5-sunburst-image-to-image', creado: new Date().toISOString(), intento: { id: `intento-${pieza}`, creado: new Date().toISOString(), pid: 999999 } });
  const piezaDe = (v, x, f = '1:1') => (v?.variaciones || []).find((y) => y.v === x)?.piezas?.[f];
  const vistaDe = async () => (await pedir(`/api/imagen-ads/${lote}`)).datos;

  // --- sin marca: todo como siempre
  check('Sin marca, ninguna imagen sale «Por revisar» y se puede regenerar', !piezaDe(vista, 'V01')?.porRevisar && piezaDe(vista, 'V01')?.puedeRegenerar === true, piezaDe(vista, 'V01'));

  // --- 1. se ve
  plantar('V01_1x1');
  let d = await vistaDe();
  const p1 = piezaDe(d, 'V01');
  check('CUANDO queda una marca sin número, la vista marca esa imagen «Por revisar» (con su hora)', Boolean(p1?.porRevisar?.desde), p1);
  check('…y no ofrece «Regenerar» suelto (así no se paga dos veces)', p1?.puedeRegenerar === false);
  check('…las demás no cambian', !piezaDe(d, 'V02')?.porRevisar && piezaDe(d, 'V02')?.puedeRegenerar === true);
  const etag1 = (await fetch(`${BASE}/api/imagen-ads/${lote}`)).headers.get('etag');
  fs.rmSync(marcaDe('V01_1x1'));
  const etag2 = (await fetch(`${BASE}/api/imagen-ads/${lote}`)).headers.get('etag');
  check('Quitar la marca cambia la vista (el ETag cambia)', etag1 !== etag2, { etag1, etag2 });
  plantar('V01_1x1');

  // --- las otras entradas no la pueden pedir
  const pedidosDeAhora = () => (fs.existsSync(path.join(carpeta, 'app', 'imagen-ads', 'pedidos.json')) ? (leerJ(path.join(carpeta, 'app', 'imagen-ads', 'pedidos.json')).pedidos || []).length : 0);
  const costoConfirmado = Math.max(1, porImagen * 4);
  r = await pedir(`/api/imagen-ads/${lote}/regenerar`, { json: { pieza: 'V01_1x1', costoMaximoConfirmado: costoConfirmado } });
  check('«Regenerar» a una imagen «Por revisar» se rechaza (409) y no crea pedidos', r.st === 409 && /Por revisar/.test(String(r.datos?.error)), r);
  r = await pedir(`/api/imagen-ads/${lote}/regenerar`, { json: { v: 'V01', tipo: 'prompt', costoMaximoConfirmado: costoConfirmado } });
  check('«Escribir de nuevo» el mismo anuncio, también (409)', r.st === 409, r);
  r = await pedir(`/api/imagen-ads/${lote}/tamano`, { json: { pieza: 'V01_1x1', formato: '9:16', costoMaximoConfirmado: costoConfirmado } });
  check('«Cambiar el tamaño», también (409)', r.st === 409, r);
  check('…ningún pedido quedó guardado', !fs.existsSync(path.join(carpeta, 'app', 'imagen-ads', 'pedidos.json')) || (leerJ(path.join(carpeta, 'app', 'imagen-ads', 'pedidos.json')).pedidos || []).length === 0);

  // --- 2. el costo y el sí
  r = await pedir(`/api/imagen-ads/${lote}/por-revisar/V01_1x1`);
  check('Pedirla otra vez muestra el costo antes de cobrar', r.st === 200 && r.datos?.imagenes === 1 && typeof r.datos?.costoMaximo === 'number' && Math.abs(r.datos.costoMaximo - porImagen) < 0.011, r);
  const costo = r.datos?.costoMaximo;
  r = await pedir(`/api/imagen-ads/${lote}/por-revisar/V01_1x1/otra-vez`, { json: {} });
  check('…y espera el sí: sin confirmar el costo no pide nada (428)', r.st === 428, r);
  check('…la marca sigue ahí', fs.existsSync(marcaDe('V01_1x1')));
  r = await pedir(`/api/imagen-ads/${lote}/por-revisar/V01_1x1/otra-vez`, { json: { costoMaximoConfirmado: 0.01 } });
  check('…un costo menor al real tampoco vale (428)', r.st === 428 && fs.existsSync(marcaDe('V01_1x1')), r);
  // El costo lo calcula el servidor: lo que el cliente mande de más (acción, cantidad, tipo) no lo cambia.
  const pedidos00 = pedidosDeAhora();
  for (const trampa of [{ accion: 'mas', cantidad: 0 }, { accion: 'mas', cantidad: -3 }, { accion: 'tamano' }, { accion: 'escalar', cantidad: 0 }, { tipo: 'x', pieza: 'V02_1x1' }]) {
    r = await pedir(`/api/imagen-ads/${lote}/por-revisar/V01_1x1/otra-vez`, { json: { ...trampa, costoMaximoConfirmado: 0 } });
    check(`Otra vez con ${JSON.stringify(trampa)} y un sí de 0: 428 (el costo no se deja cambiar desde fuera)`, r.st === 428 && fs.existsSync(marcaDe('V01_1x1')), r);
  }
  check('…ningún pedido salió de esos intentos', pedidosDeAhora() === pedidos00);
  r = await pedir(`/api/imagen-ads/${lote}/regenerar`, { json: { pieza: 'V02_1x1', instruccion: 'otro fondo', accion: 'mas', cantidad: 0, costoMaximoConfirmado: 0 } });
  check('«Regenerar» con acción «mas», cantidad 0 y sí de 0: 428 (misma garantía en las otras rutas)', r.st === 428, r);
  check('…y no quedó ningún pedido', pedidosDeAhora() === pedidos00);
  r = await pedir(`/api/imagen-ads/${lote}/por-revisar/V02_1x1`);
  check('Una imagen que no está «Por revisar» no tiene esa opción (409)', r.st === 409, r);
  r = await pedir(`/api/imagen-ads/${lote}/por-revisar/V02_1x1/otra-vez`, { json: { costoMaximoConfirmado: costo } });
  check('…ni se puede pedir por esa vía (409)', r.st === 409, r);

  // --- doble clic y dos pestañas: un solo pedido
  const dos = await Promise.all([1, 2, 3].map(() => pedir(`/api/imagen-ads/${lote}/por-revisar/V01_1x1/otra-vez`, { json: { costoMaximoConfirmado: costo } })));
  const sts = dos.map((x) => x.st).sort();
  check('Tres pedidos a la vez (doble clic, dos pestañas): uno entra (202) y los otros no (409)', sts.join() === '202,409,409', dos.map((x) => [x.st, x.datos]));
  check('…la marca se olvidó', !fs.existsSync(marcaDe('V01_1x1')));
  vista = await esperar(6, vistaDe, (x) => quieto(x) && !piezaDe(x, 'V01')?.pedido && (piezaDe(x, 'V01')?.version || 0) >= 2);
  check('…y la imagen se rehízo UNA vez (versión 2, no 3 ni 4)', piezaDe(vista, 'V01')?.version === 2 && !piezaDe(vista, 'V01')?.porRevisar, piezaDe(vista, 'V01'));
  check('…con un solo pedido guardado', (leerJ(path.join(carpeta, 'app', 'imagen-ads', 'pedidos.json')).pedidos || []).length === 1, leerJ(path.join(carpeta, 'app', 'imagen-ads', 'pedidos.json')));

  // --- si el pedido no se puede crear, la duda sigue siendo duda
  plantar('V02_1x1');
  const estadoPath = path.join(carpeta, 'app', 'imagen-ads', 'estado.json');
  const estadoOriginal = fs.readFileSync(estadoPath, 'utf8');
  const est = JSON.parse(estadoOriginal);
  est.piezas.V02_1x1.fase = 'pedida'; // «todavía se está creando»: agregarPedido lo rechaza
  fs.writeFileSync(estadoPath, JSON.stringify(est));
  r = await pedir(`/api/imagen-ads/${lote}/por-revisar/V02_1x1/otra-vez`, { json: { costoMaximoConfirmado: costo } });
  check('Si el pedido no se puede crear, falla con su motivo', r.st >= 400, r);
  check('…y la marca vuelve a su sitio (sigue «Por revisar»)', fs.existsSync(marcaDe('V02_1x1')) && !leerJ(marcaDe('V02_1x1')).taskId, fs.existsSync(marcaDe('V02_1x1')));
  fs.writeFileSync(estadoPath, estadoOriginal);
  fs.rmSync(marcaDe('V02_1x1'), { force: true });

  // ---------------------------------------------------------------- «Ya está, buscarla»: recuperar por número
  seccion('4. «Ya está, buscarla»: con el número de una tarea ya pagada, la imagen vuelve a su lugar sin pagar otra vez');
  const v1 = reales.V01_1x1;
  const v2 = reales.V02_1x1;
  if (!check('Se leyeron las tareas reales de V01 y V02 (número y huella)', Boolean(v1 && v2 && v1.taskId !== v2.taskId), reales)) return;
  const plantarReal = (pz, real) => escribirJ(marcaDe(pz), { huella: real.huella, modelo: real.modelo, creado: new Date().toISOString(), intento: { id: `intento-${pz}-real`, creado: new Date().toISOString(), pid: 999999 } });
  const pedidosDe = () => (fs.existsSync(path.join(carpeta, 'app', 'imagen-ads', 'pedidos.json')) ? leerJ(path.join(carpeta, 'app', 'imagen-ads', 'pedidos.json')).pedidos : []);
  const recuperar = (pz, taskId, extra = {}) => pedir(`/api/imagen-ads/${lote}/por-revisar/${pz}/recuperar`, { json: { taskId, ...extra } });
  plantarReal('V02_1x1', v2);
  const nPedidos0 = pedidosDe().length;
  r = await recuperar('V02_1x1', v1.taskId);
  check('Un número de OTRO trabajo (el de V01): no la pone y lo dice', r.st === 200 && r.datos?.coincide === false && r.datos?.recuperada === false, r);
  check('…la marca y los pedidos no cambian', fs.existsSync(marcaDe('V02_1x1')) && !leerJ(marcaDe('V02_1x1')).taskId && pedidosDe().length === nPedidos0);
  r = await recuperar('V02_1x1', 'tarea_inexistente_123');
  check('Un número que kie no tiene: lo dice y sigue «Por revisar»', r.st === 200 && r.datos?.encontrada === false && fs.existsSync(marcaDe('V02_1x1')), r);
  r = await recuperar('V02_1x1', 'corto');
  check('Un número que no parece de kie: 400', r.st === 400, r);

  const tres = await Promise.all([1, 2, 3].map(() => recuperar('V02_1x1', v2.taskId)));
  check('Doble clic y dos pestañas con el número bueno: UNA sola recuperación (202 + 409 + 409)', tres.map((x) => x.st).sort().join() === '202,409,409', tres.map((x) => [x.st, x.datos]));
  const ok = tres.find((x) => x.st === 202)?.datos;
  check('…dice que es esa tarea (coincide) y que se recuperó', ok?.coincide === true && ok?.recuperada === true && ok?.estado === 'terminada', ok);
  check('…la duda se resolvió: la marca de img/ ya no está y la de la orden nueva trae el número', !fs.existsSync(marcaDe('V02_1x1')) && leerJ(marcaDe('V02_1x1', 'nuevas')).taskId === v2.taskId && leerJ(marcaDe('V02_1x1', 'nuevas')).huella === v2.huella);
  check('…con UN solo pedido nuevo, de tipo «recuperar», y sin cobrar nada', pedidosDe().length === nPedidos0 + 1 && pedidosDe().at(-1).tipo === 'recuperar' && pedidosDe().at(-1).pieza === 'V02_1x1', pedidosDe());
  const antesV2 = piezaDe(vista, 'V02')?.version || 0;
  vista = await esperar(6, vistaDe, (x) => quieto(x) && !piezaDe(x, 'V02')?.pedido && (piezaDe(x, 'V02')?.version || 0) > antesV2);
  check('La imagen vuelve a su lugar (una versión más) y deja de estar «Por revisar»', (piezaDe(vista, 'V02')?.version || 0) === antesV2 + 1 && !piezaDe(vista, 'V02')?.porRevisar, piezaDe(vista, 'V02'));
  const recs = fs.readdirSync(path.join(carpeta, 'app', 'imagen-ads', 'motor')).filter((n) => /resultado\.json$/.test(n)).map((n) => leerJ(path.join(carpeta, 'app', 'imagen-ads', 'motor', n)));
  const delPedido = recs.map((x) => x.piezas?.V02_1x1).find((x) => x && x.orden === ok?.pedido?.id);
  check('El motor la hizo con la MISMA tarea de kie (mismo número): no pidió otra', delPedido?.taskId === v2.taskId && delPedido?.estado === 'lista', delPedido);
  check('…y la marca con número se consumió (nada quedó pendiente)', !fs.existsSync(marcaDe('V02_1x1', 'nuevas')) && !fs.existsSync(marcaDe('V02_1x1')));

  // «Recuperar» y «Pedirla otra vez» a la vez: solo una de las dos
  plantarReal('V01_1x1', v1);
  const n1 = pedidosDe().length;
  const cruce = await Promise.all([recuperar('V01_1x1', v1.taskId), pedir(`/api/imagen-ads/${lote}/por-revisar/V01_1x1/otra-vez`, { json: { costoMaximoConfirmado: costo } }), recuperar('V01_1x1', v1.taskId)]);
  const stsC = cruce.map((x) => x.st).sort();
  check('«Ya está, buscarla» y «Pedirla otra vez» a la vez: solo una entra (un 202 y dos 409)', stsC.join() === '202,409,409', cruce.map((x) => [x.st, x.datos]));
  check('…y un solo pedido nuevo (nunca dos cobros ni dos imágenes)', pedidosDe().length === n1 + 1, pedidosDe().slice(n1));
  vista = await esperar(6, vistaDe, (x) => quieto(x) && !piezaDe(x, 'V01')?.pedido && !piezaDe(x, 'V01')?.porRevisar);
  check('El lote termina en calma', quieto(vista) && !piezaDe(vista, 'V01')?.porRevisar, piezaDe(vista, 'V01'));

  // ---------------------------------------------------------------- 5. «Pedirla otra vez» en un lote de plantillas
  seccion('5. «Pedirla otra vez» en un lote de plantillas: lo que dibuja la app no cobra; una escena sí, con su costo y su sí');
  const briefP = path.join(carpeta, 'app', 'brief.json');
  const briefOriginal = fs.readFileSync(briefP, 'utf8');
  escribirJ(briefP, { ...JSON.parse(briefOriginal), plantillas: { elegidas: [] } });
  const vJson = (v) => path.join(carpeta, `${v}.json`);
  escribirJ(vJson('V01'), { ...leerJ(vJson('V01')), app_plantilla: { id: 'silueta-zonas', escena: true } });
  escribirJ(vJson('V02'), { ...leerJ(vJson('V02')), app_plantilla: { id: 'sticker-oferta', escena: false } });
  plantar('V01_1x1');
  plantar('V02_1x1');
  r = await pedir(`/api/imagen-ads/${lote}/por-revisar/V01_1x1`);
  check('Una plantilla con escena: pedirla otra vez cuesta 1 imagen (la escena)', r.st === 200 && r.datos?.imagenes === 1 && Math.abs(r.datos.costoMaximo - porImagen) < 0.011, r);
  r = await pedir(`/api/imagen-ads/${lote}/por-revisar/V01_1x1/otra-vez`, { json: {} });
  check('…sin el sí no pide nada (428) y la marca sigue', r.st === 428 && fs.existsSync(marcaDe('V01_1x1')), r);
  r = await pedir(`/api/imagen-ads/${lote}/por-revisar/V02_1x1/otra-vez`, { json: { costoMaximoConfirmado: porImagen } });
  check('Una plantilla que dibuja la app no tiene nada que pedirle a kie (409) y su marca sigue', r.st === 409 && /la dibuja la app/.test(String(r.datos?.error)) && fs.existsSync(marcaDe('V02_1x1')), r);
  const n2 = pedidosDe().length;
  r = await pedir(`/api/imagen-ads/${lote}/por-revisar/V01_1x1/otra-vez`, { json: { costoMaximoConfirmado: costo } });
  check('Con el sí, la escena se pide una vez (202) y la marca se olvida', r.st === 202 && !fs.existsSync(marcaDe('V01_1x1')) && pedidosDe().length === n2 + 1 && pedidosDe().at(-1).pieza === 'V01_1x1', { r, pedidos: pedidosDe().slice(n2) });
  fs.writeFileSync(briefP, briefOriginal);

  // ---------------------------------------------------------------- 6. el prompt que se compara es el que de verdad se mandó a kie
  seccion('6. Lo que se compara es lo que el motor mandó a kie: también la imagen vertical (sale del cuadrado y del producto, 2 referencias)');
  r = await pedir('/api/imagen-ads', { json: { productoId: creados.producto, fotoProducto: 1, datos: { nombre: 'Prueba', pais: 'Colombia', idioma: 'es' }, formatos: ['1:1', '9:16'], logo: null, usarInvestigacion: false, cantidad: 1, modo: 'nuevos' } });
  const lote2 = r.datos?.lote;
  creados.lote2 = lote2;
  if (!check('Se crea el segundo lote (cuadrado y vertical)', Boolean(lote2), r)) return;
  await pedir(`/api/imagen-ads/${lote2}/generar`, { json: { costoMaximoConfirmado: Math.round(porImagen * 2 * 100) / 100 } });
  const carpeta2 = path.join(RAIZ, 'temp', lote2);
  const reales2 = {};
  const vigilar2 = setInterval(() => {
    for (const pz of ['V01_1x1', 'V01_9x16']) {
      try {
        const x = leerJ(path.join(carpeta2, 'img', `${pz}.png.kie-pendiente.json`));
        if (x.taskId && x.huella) reales2[pz] = x;
      } catch {
        /* todavía no */
      }
    }
  }, 25);
  const vista2 = await esperar(8, async () => (await pedir(`/api/imagen-ads/${lote2}`)).datos, quieto);
  clearInterval(vigilar2);
  if (!check('El segundo lote termina (2 imágenes) y se leyó la tarea de cada una', vista2?.conductor?.estado === 'listo' && Boolean(reales2.V01_9x16 && reales2.V01_1x1), { c: vista2?.conductor, reales2 })) return;
  const v9 = reales2.V01_9x16;
  const marca9 = path.join(carpeta2, 'img', 'V01_9x16.png.kie-pendiente.json');
  const promptEnviado = fs.readFileSync(path.join(carpeta2, 'prompts', 'V01_9x16.txt'), 'utf8');
  check('El vertical se pidió con referencias (modelo «image-to-image»)', /image-to-image/.test(String(v9.modelo)), v9.modelo);
  escribirJ(marca9, { huella: v9.huella, modelo: v9.modelo, creado: new Date().toISOString(), intento: { id: 'intento-v9', creado: new Date().toISOString(), pid: 999999 } });
  r = await pedir(`/api/imagen-ads/${lote2}/por-revisar/V01_9x16/recuperar`, { json: { taskId: v9.taskId } });
  check('El vertical, con el número de SU tarea: coincide (el prompt guardado es el que se mandó) y se recupera', r.st === 202 && r.datos?.coincide === true && r.datos?.recuperada === true, { r, largo: promptEnviado.length });
  const v2b = await esperar(6, async () => (await pedir(`/api/imagen-ads/${lote2}`)).datos, (x) => quieto(x) && !(x?.variaciones || []).find((y) => y.v === 'V01')?.piezas?.['9:16']?.porRevisar);
  check('…y vuelve a su lugar', quieto(v2b), v2b?.conductor);
}

// ================================================================ 3. lo que dice kie.ai (se consulta por su número)
async function pruebaDeKie() {
  seccion('3. «Ya está, buscarla» y lo que contesta kie.ai: solo se recupera lo que es de esta imagen; si kie falla, lo dice y sigue «Por revisar»');
  const lote = creados.lote;
  if (!lote) return check('Hay un lote para probar', false);
  const carpeta = path.join(RAIZ, 'temp', lote);
  const marcaV2 = path.join(carpeta, 'img', 'V02_1x1.png.kie-pendiente.json');
  escribirJ(marcaV2, { huella: 'h'.repeat(40), modelo: 'gpt-image-2-5-sunburst-image-to-image', creado: new Date().toISOString(), intento: { id: 'intento-kie', creado: new Date().toISOString(), pid: 999999 } });
  const promptV2 = fs.readFileSync(path.join(carpeta, 'prompts', 'V02_1x1.txt'), 'utf8');
  const { juzgarTarea } = await import('../server/rutas/imagen-ads.js');
  const MODELO = 'gpt-image-2-5-sunburst-image-to-image';
  const dato = (model, prompt) => ({ state: 'success', model, param: JSON.stringify({ model, input: prompt === undefined ? {} : { prompt } }) });
  check('juzgarTarea: mismo modelo y mismo prompt (aunque cambien los espacios) = coincide', juzgarTarea(dato(MODELO, `  ${promptV2}\n`), { modelo: MODELO, prompt: promptV2 }) === 'coincide');
  check('…otro prompt = distinto', juzgarTarea(dato(MODELO, 'otra cosa'), { modelo: MODELO, prompt: promptV2 }) === 'distinto');
  check('…otro modelo = distinto', juzgarTarea(dato('otro-modelo', promptV2), { modelo: MODELO, prompt: promptV2 }) === 'distinto');
  check('…kie sin el pedido = sin datos (la persona confirma)', juzgarTarea({ state: 'success' }, { modelo: MODELO, prompt: promptV2 }) === 'sin-datos' && juzgarTarea(dato(MODELO), { modelo: MODELO, prompt: promptV2 }) === 'sin-datos');
  check('…sin el prompt nuestro guardado = sin datos', juzgarTarea(dato(MODELO, promptV2), { modelo: MODELO, prompt: null }) === 'sin-datos');

  // Un kie.ai de mentira que contesta lo que se le pide; la app de esta prueba (en el mismo proceso) le habla a él.
  let modo = 'success';
  const consultas = [];
  const falso = http.createServer((req, res) => {
    consultas.push(req.url);
    const dar = (status, cuerpo) => res.writeHead(status, { 'Content-Type': 'application/json' }).end(JSON.stringify(cuerpo));
    if (modo === 'caido') return req.socket.destroy();
    if (modo === '500') return res.writeHead(500, { 'Content-Type': 'text/html' }).end('<h1>boom</h1>');
    if (modo === 'clave') return dar(401, { code: 401, msg: 'unauthorized' });
    if (modo === 'no-existe') return dar(200, { code: 422, msg: 'recordInfo is null' });
    const resultJson = '{"resultUrls":["https://kie.ejemplo/x.png"]}';
    if (modo === 'fail') return dar(200, { code: 200, data: { state: 'fail', model: MODELO, failMsg: 'x' } });
    if (modo === 'otro') return dar(200, { code: 200, data: { ...dato(MODELO, 'el prompt de OTRO trabajo'), resultJson } });
    if (modo === 'url-mala') return dar(200, { code: 200, data: { state: 'success', resultJson: JSON.stringify({ resultUrls: ['https://u:p@kie.ejemplo/x.png', 'https://kie.ejemplo:8443/x.png', 'http://kie.ejemplo/x.png', 'javascript:alert(1)'] }) } });
    if (modo === 'sin-datos') return dar(200, { code: 200, data: { state: 'success', resultJson } });
    if (modo === 'generando-sin-datos') return dar(200, { code: 200, data: { state: 'generating' } });
    dar(200, { code: 200, data: { state: 'generating', ...dato(MODELO, promptV2) } });
  });
  await new Promise((r) => falso.listen(0, '127.0.0.1', r));
  const procesos = await import('../server/lib/procesos.js');
  process.env.ANUNCIOS_MODO_PRUEBA = '1';
  procesos.configurarEntornoDePrueba(() => ({ ...process.env, KIE_BASE_URL: `http://127.0.0.1:${falso.address().port}`, KIE_BASE_ARCHIVOS_URL: `http://127.0.0.1:${falso.address().port}`, KIE_API_KEY: 'simulada', NODE_USE_ENV_PROXY: '1', HTTP_PROXY: guardia.url, HTTPS_PROXY: guardia.url, NO_PROXY: '127.0.0.1' }));
  const { default: express } = await import('express');
  const { default: rutasImagenAds } = await import('../server/rutas/imagen-ads.js');
  const mini = express();
  mini.use(express.json());
  rutasImagenAds(mini);
  const srv = await new Promise((r) => { const s = mini.listen(0, '127.0.0.1', () => r(s)); });
  const base = `http://127.0.0.1:${srv.address().port}`;
  const buscar = (taskId, extra = {}) => pedir(`/api/imagen-ads/${lote}/por-revisar/V02_1x1/recuperar`, { base, json: { taskId, ...extra } });
  const intacta = () => fs.existsSync(marcaV2) && !leerJ(marcaV2).taskId && !fs.existsSync(path.join(carpeta, 'nuevas', 'V02_1x1.png.kie-pendiente.json'));
  const pedidos0 = fs.existsSync(path.join(carpeta, 'app', 'imagen-ads', 'pedidos.json')) ? leerJ(path.join(carpeta, 'app', 'imagen-ads', 'pedidos.json')).pedidos.length : 0;
  try {
    let r = await buscar('');
    check('Sin número no consulta nada (400, con qué pegar)', r.st === 400 && consultas.length === 0, r);
    r = await buscar('abc');
    check('Un número que no parece de kie.ai no se consulta (400)', r.st === 400 && consultas.length === 0, r);
    modo = 'otro';
    r = await buscar('task_12345678');
    check('Una tarea terminada de OTRO trabajo: no la pone y lo dice', r.st === 200 && r.datos?.coincide === false && r.datos?.recuperada === false, r);
    check('…y la consulta fue un GET de recordInfo (gratis)', consultas.at(-1)?.startsWith('/api/v1/jobs/recordInfo?taskId=task_12345678'), consultas);
    modo = 'sin-datos';
    r = await buscar('task_12345678');
    check('Si kie no da datos del pedido: enseña la imagen y pide confirmar (sin recuperar)', r.st === 200 && r.datos?.pideConfirmar === true && r.datos?.imagen === 'https://kie.ejemplo/x.png' && r.datos?.recuperada === false, r);
    // El «sí» de «Sí, es esta» no se puede saltar: sin el comprobante de la imagen mostrada se vuelve a mostrar
    const primera = r.datos;
    check('La primera respuesta trae un comprobante firmado', typeof primera?.comprobante === 'string' && primera.comprobante.includes('.'), primera);
    r = await buscar('task_12345678', { confirmoImagen: true });
    check('«confirmoImagen: true» de entrada, sin comprobante: no recupera, vuelve a mostrar la imagen', r.st === 200 && r.datos?.pideConfirmar === true && r.datos?.recuperada === false && intacta(), r);
    r = await buscar('task_12345678', { confirmoImagen: true, comprobante: 'inventado.firma' });
    check('…con un comprobante inventado, tampoco', r.datos?.pideConfirmar === true && r.datos?.recuperada === false && intacta(), r);
    const [cuerpoC, firmaC] = primera.comprobante.split('.');
    r = await buscar('task_12345678', { confirmoImagen: true, comprobante: `${Buffer.from(JSON.stringify({ ...JSON.parse(Buffer.from(cuerpoC, 'base64url').toString()), e: Date.now() + 9e9 })).toString('base64url')}.${firmaC}` });
    check('…ni un comprobante con la fecha cambiada (la firma no cuadra)', r.datos?.pideConfirmar === true && r.datos?.recuperada === false && intacta(), r);
    r = await buscar('task_otra_cosa_99', { confirmoImagen: true, comprobante: primera.comprobante });
    check('…ni el comprobante de OTRA tarea', r.datos?.pideConfirmar === true && r.datos?.recuperada === false && intacta(), r);
    const { firmarComprobante: firmar, leerComprobante: leer } = await import('../server/rutas/imagen-ads.js');
    const atado = { t: 'task_12345678', i: 'intento-kie', p: 'V02_1x1', u: 'https://kie.ejemplo/x.png' };
    check('Un comprobante vigente se acepta; uno vencido, no; uno de otra pieza, no', leer(firmar({ ...atado, e: Date.now() + 60000 }), atado) === true && leer(firmar({ ...atado, e: Date.now() - 1 }), atado) === false && leer(firmar({ ...atado, e: Date.now() + 60000 }), { ...atado, p: 'V01_1x1' }) === false);
    modo = 'url-mala';
    r = await buscar('task_12345678');
    check('Direcciones de imagen con usuario, con puerto raro o sin https no se muestran: no hay imagen que confirmar', r.st === 200 && r.datos?.sinComprobar === true && !r.datos?.imagen, r);
    modo = 'generando-sin-datos';
    r = await buscar('task_12345678');
    check('Una tarea en marcha y sin datos: no hay imagen que confirmar, no se recupera', r.st === 200 && r.datos?.sinComprobar === true && r.datos?.recuperada === false, r);
    modo = 'fail';
    r = await buscar('task_12345678');
    check('Una tarea fallida: lo dice, que no se cobra, y no se recupera', r.datos?.estado === 'fallo' && r.datos?.cobrada === false && r.datos?.recuperada === false, r);
    modo = 'no-existe';
    r = await buscar('task_inexistente');
    check('Un número que kie.ai no tiene: lo dice (no encontrada)', r.st === 200 && r.datos?.encontrada === false, r);
    check('…la imagen sigue «Por revisar» y no hay pedidos nuevos después de todo eso', intacta() && (fs.existsSync(path.join(carpeta, 'app', 'imagen-ads', 'pedidos.json')) ? leerJ(path.join(carpeta, 'app', 'imagen-ads', 'pedidos.json')).pedidos.length : 0) === pedidos0);
    for (const [m, esperado] of [['500', /no pudo decir nada/i], ['clave', /no aceptó la clave/i], ['caido', /No pude consultar kie\.ai ahora/]]) {
      modo = m;
      r = await buscar('task_12345678');
      check(`CUANDO la búsqueda falla (${m}): lo dice con claridad (502) y la imagen sigue «Por revisar»`, r.st === 502 && /sigue «Por revisar»/.test(String(r.datos?.error)) && esperado.test(String(r.datos?.error)), r);
      check(`…(${m}) la marca no se tocó`, intacta());
    }
    // (al final, porque esto sí mueve la marca y crea un pedido)
    modo = 'sin-datos';
    r = await buscar('task_12345678');
    const comp = r.datos?.comprobante;
    r = await buscar('task_12345678', { confirmoImagen: true, comprobante: comp });
    // (la app de esta sección no es la que produce —la de la sección 2 tiene el mando—: llegar a ese 409 prueba que pasó el «sí» de la imagen;
    //  la recuperación completa con el sí ya la prueba la sección 4 contra el simulador, que sí trae datos)
    check('Con el comprobante de la imagen que se mostró, «Sí, es esta» pasa el sí y llega hasta la última puerta (la del mando)', r.datos?.pideConfirmar !== true && r.st === 409 && /otra ventana/.test(String(r.datos?.error)), r);
  } finally {
    srv.close();
    falso.close();
  }
}

// ================================================================ correr
try {
  await pruebaDelMotor();
  if (!SIN_ARREGLO) {
    await pruebaDeLaApp();
    await pruebaDeKie();
  }
} catch (e) {
  check('La prueba no se cae', false, String(e?.stack || e));
} finally {
  try {
    if (app) {
      process.kill(-app.pid, 'SIGTERM');
      await dormir(1500);
      process.kill(-app.pid, 'SIGKILL');
    }
  } catch {
    /* ya cerró */
  }
  try {
    await sim.cerrar?.();
  } catch {
    /* ya cerró */
  }
  guardia.cerrar();
  if (creados.lote) fs.rmSync(path.join(RAIZ, 'temp', creados.lote), { recursive: true, force: true });
  if (creados.lote2) fs.rmSync(path.join(RAIZ, 'temp', creados.lote2), { recursive: true, force: true });
  if (creados.producto) fs.rmSync(path.join(RAIZ, 'temp', '_productos', creados.producto), { recursive: true, force: true });
  fs.rmSync(path.join(RAIZ, 'temp', `_modo-prueba-${PUERTO}`), { recursive: true, force: true });
  if (fallas) console.log(`\n  Carpeta de la prueba (con app.log): ${TMP}`);
  else fs.rmSync(TMP, { recursive: true, force: true });
  console.log(`\n  ${pasan} bien, ${fallas} mal · ${Math.round((Date.now() - t0) / 1000)} s${SIN_ARREGLO ? ' (SIN ARREGLO: tiene que haber fallas)' : ''}\n`);
  process.exit(fallas ? 1 : 0);
}
