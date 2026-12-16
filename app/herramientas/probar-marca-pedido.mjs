// grupos: rapido nube
// T14 / NUBE-005: un corte del motor nunca hace pagar dos veces una imagen (la marca de cada pedido de pago).
// Sin gastar nada: kie.ai es el simulado local (produccion/pruebas/kie-simulado.js) detras de un intermediario que sabe
// perder, cortar o rechazar la respuesta; ElevenLabs y Suno no participan. Los cortes son reales (SIGKILL a procesos).
//
//   node app/herramientas/probar-marca-pedido.mjs
//   PRUEBA_SIN_ARREGLO=1 node app/herramientas/probar-marca-pedido.mjs   el mismo guion contra kie-client.js y motor.mjs de antes de T14
//                                                                        (sin la marca): tiene que FALLAR.
//
// Nada habla con kie.ai de verdad: KIE_BASE_URL / KIE_BASE_ARCHIVOS_URL apuntan a 127.0.0.1 (se comprueba antes de empezar)
// y la clave es falsa. No lee ni crea ningun .env. Usa los puertos 4531 y 4532.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import crypto from 'node:crypto';
import { spawn, execFileSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ARCHIVO = fileURLToPath(import.meta.url);
const RAIZ = path.resolve(path.dirname(ARCHIVO), '..', '..');
const SIN_ARREGLO = process.env.PRUEBA_SIN_ARREGLO === '1';
// PRUEBA_PRODUCCION: otra carpeta con kie-client.js, config.js y marca-pedido.js (para ver que una version anterior falla).
const DIR_PRODUCCION = process.env.PRUEBA_PRODUCCION || path.join(RAIZ, 'produccion');
const URL_MARCA = pathToFileURL(path.join(DIR_PRODUCCION, 'marca-pedido.js')).href;
const CLAVE_FALSA = 'clave-falsa-de-prueba-0000';
const esperar = (ms) => new Promise((r) => setTimeout(r, ms));
async function hasta(fn, ms, que) {
  const t0 = Date.now();
  for (;;) {
    const v = await fn();
    if (v) return v;
    if (Date.now() - t0 > ms) throw new Error(`Se esperaba: ${que} (pasaron ${ms} ms)`);
    await esperar(50);
  }
}

// ---------------------------------------------------------------- el hijo (un proceso que pide UNA imagen)

if (process.argv[2] === 'hijo-marca') {
  // Pide la marca de una pieza justo en el instante `inicio` (para chocar con otro proceso) y dice quien gano.
  const [, , , archivo, huella, inicio] = process.argv;
  const m = await import(pathToFileURL(process.env.PRUEBA_MARCA_RUTA).href);
  while (Date.now() < Number(inicio)); // espera activa: los dos procesos salen casi al mismo microsegundo
  try {
    await m.anotarIntento({ archivo, huella, modelo: 'nano-banana-2' });
    console.log(`RESULTADO ${JSON.stringify({ gano: true })}`);
  } catch (e) {
    console.log(`RESULTADO ${JSON.stringify({ gano: false, codigo: e.codigo ?? null, message: e.message })}`);
  }
  process.exit(0);
}

if (process.argv[2] === 'hijo') {
  const [, , , destino, huella, prompt] = process.argv;
  const { generarImagen } = await import(pathToFileURL(process.env.PRUEBA_CLIENTE).href);
  try {
    const r = await generarImagen({ modelo: 'nano-banana-2', prompt, imagenesReferencia: [], aspectRatio: '1:1', resolucion: '1K', formato: 'png', rutaDestino: destino, huella });
    console.log(`RESULTADO ${JSON.stringify({ ok: true, retomada: r.retomada, taskId: r.taskId })}`);
  } catch (e) {
    console.log(`RESULTADO ${JSON.stringify({ ok: false, codigo: e.codigo ?? null, porRevisar: Boolean(e.porRevisar), creacionIncierta: Boolean(e.creacionIncierta), message: e.message })}`);
  }
  process.exit(0);
}

// ---------------------------------------------------------------- el cliente que se prueba (nuevo, o el de HEAD)

const tmp = fs.realpathSync(await fsp.mkdtemp(path.join(os.tmpdir(), 'kads-marca-'))); // real: motor.mjs se arranca solo si su ruta coincide con la de su URL
const procesos = new Set();
let CLIENTE = path.join(DIR_PRODUCCION, 'kie-client.js');
let MOTOR = path.join(RAIZ, 'deploy', 'nube', 'motor.mjs');
// El codigo de antes de T14 (aqui se le dice HEAD): para comparar la Mac contra el de siempre, y para PRUEBA_SIN_ARREGLO.
// Es un commit fijo (el anterior a mp-T14), no HEAD: HEAD ya trae la marca y se compararia consigo mismo.
const ANTES_DE_T14 = 'ffd797f554ea67284d6e9b12e0b66fcf2d168a2c';
const antes = path.join(tmp, 'antes');
const sacar = (rel) => {
  const destino = path.join(antes, rel);
  fs.mkdirSync(path.dirname(destino), { recursive: true });
  let codigo;
  try { codigo = execFileSync('git', ['-C', RAIZ, 'show', `${ANTES_DE_T14}:${rel}`], { maxBuffer: 1 << 26, stdio: ['ignore', 'pipe', 'ignore'] }); }
  catch { throw new Error(`Falta el commit ${ANTES_DE_T14.slice(0, 8)} para comparar (clon sin historia): git fetch origin tag mp-T14`); }
  fs.writeFileSync(destino, codigo);
};
for (const rel of ['produccion/kie-client.js', 'produccion/config.js', 'deploy/nube/motor.mjs', 'deploy/nube/comun.mjs', 'deploy/nube/estado.mjs', 'app/server/lib/landings/pase.js']) sacar(rel);
const CLIENTE_HEAD = path.join(antes, 'produccion', 'kie-client.js');
if (SIN_ARREGLO) {
  CLIENTE = CLIENTE_HEAD;
  MOTOR = path.join(antes, 'deploy', 'nube', 'motor.mjs');
  console.log('*** PRUEBA_SIN_ARREGLO=1: se prueba el codigo de HEAD, sin la marca. Lo esperado es que falle. ***');
}

// ---------------------------------------------------------------- kie simulado + un intermediario que sabe fallar

const { iniciar } = await import('../../produccion/pruebas/kie-simulado.js');
const sim = await iniciar({ escala: 0.02, semilla: 7, dirCache: path.join(tmp, 'cache-sim') });
const kie = { modo: 'pasar', llegadas: 0, alLlegar: null, retenida: null, porPieza: new Map(), retener: new Map(), errorHook: null };
const etiquetaDe = (cuerpo) => {
  try {
    return String(JSON.parse(cuerpo).input.prompt).split(' ')[0];
  } catch {
    return '';
  }
};
const llegadasDe = (etiqueta) => kie.porPieza.get(etiqueta) || 0;
const intermediario = http.createServer(async (req, res) => {
  const trozos = [];
  for await (const b of req) trozos.push(b);
  const cuerpo = Buffer.concat(trozos);
  const esCrear = req.method === 'POST' && req.url.startsWith('/api/v1/jobs/createTask');
  const json = (estado, d) => res.writeHead(estado, { 'Content-Type': 'application/json' }).end(JSON.stringify(d));
  if (esCrear) {
    kie.llegadas++;
    kie.porPieza.set(etiquetaDe(cuerpo), llegadasDe(etiquetaDe(cuerpo)) + 1);
    try {
      kie.alLlegar?.(req, cuerpo);
    } catch (e) {
      kie.errorHook ??= e; // se muestra al terminar el caso (test.afterEach); el pedido sigue su curso
    }
    const m = kie.modo;
    if (m === '401') return res.writeHead(401, { 'Content-Type': 'application/json' }).end(JSON.stringify({ code: 401, msg: 'You do not have access permissions' }));
    if (m === '422') return json(200, { code: 422, msg: 'prompt is required' });
    if (m === '429') return res.writeHead(429, { 'Content-Type': 'application/json' }).end(JSON.stringify({ code: 429, msg: 'rate limit' }));
    if (m === 'html-502') return res.writeHead(502, { 'Content-Type': 'text/html' }).end('<html>Bad Gateway</html>');
    if (m === 'json-500') return json(200, { code: 500, msg: 'Internal error' });
  }
  // Lo demas (y createTask en los modos que si llegan al simulador) se reenvia al simulador.
  const r = await fetch(sim.url + req.url, {
    method: req.method,
    headers: { 'content-type': req.headers['content-type'] || 'application/json', authorization: req.headers.authorization || '' },
    body: req.method === 'GET' || req.method === 'HEAD' ? undefined : cuerpo,
  });
  const texto = Buffer.from(await r.arrayBuffer());
  if (esCrear) {
    if (kie.modo === 'cortar') return req.socket.destroy();
    if (kie.modo === '504') return res.writeHead(504, { 'Content-Type': 'text/html' }).end('<html>Gateway Timeout</html>');
    if (kie.modo === 'retener' || kie.retener.has(etiquetaDe(cuerpo))) {
      (kie.retener.get(etiquetaDe(cuerpo)) || kie.retenida)?.(); // el simulador la creo y esta respuesta no sale nunca
      return;
    }
  }
  res.writeHead(r.status, { 'Content-Type': r.headers.get('content-type') || 'application/json' }).end(texto);
});
await new Promise((ok) => intermediario.listen(0, '127.0.0.1', ok));
const URL_KIE = `http://127.0.0.1:${intermediario.address().port}`;
assert.ok(URL_KIE.startsWith('http://127.0.0.1:') && sim.url.startsWith('http://127.0.0.1:'), 'la prueba tiene que apuntar a un kie local');
const ENV_KIE = { KIE_BASE_URL: URL_KIE, KIE_BASE_ARCHIVOS_URL: URL_KIE, KIE_API_KEY: CLAVE_FALSA, ANUNCIOS_MODO_PRUEBA: '1' };
Object.assign(process.env, ENV_KIE);
delete process.env.KADS_NUBE;
delete process.env.KADS_RESPALDO_HORA;

const cliente = await import(pathToFileURL(CLIENTE).href);
const marca = await import(URL_MARCA);
const { KIE, POLLING } = await import(pathToFileURL(path.join(path.dirname(CLIENTE), 'config.js')).href);
// Solo en este proceso (los hijos usan los tiempos de siempre): se consulta la tarea mas seguido para no esperar de mas.
POLLING.intervaloInicialMs = 250;
POLLING.intervaloMaximoMs = 400;
assert.equal(KIE.base, URL_KIE, 'el cliente tiene que usar el kie local');
const { ESPERAS_429_MS } = cliente;
// El cliente de HEAD (sin marca), para comparar la Mac. Mismo kie local, mismos tiempos de consulta.
const clienteHEAD = await import(pathToFileURL(CLIENTE_HEAD).href);
{
  const { POLLING: pollingHEAD } = await import(pathToFileURL(path.join(antes, 'produccion', 'config.js')).href);
  pollingHEAD.intervaloInicialMs = 250;
  pollingHEAD.intervaloMaximoMs = 400;
}

test.afterEach(() => {
  if (kie.errorHook) {
    const e = kie.errorHook;
    kie.errorHook = null;
    throw e;
  }
});

test.after(async () => {
  for (const p of procesos) {
    try {
      process.kill(p, 'SIGKILL');
    } catch {
      // ya no estaba
    }
  }
  await sim.cerrar();
  intermediario.closeAllConnections?.();
  intermediario.close();
  await fsp.rm(tmp, { recursive: true, force: true });
});

// ---------------------------------------------------------------- ayudas

let contador = 0;
const huellaDe = (t) => crypto.createHash('sha1').update(`huella ${t}`).digest('hex');
const tareasDe = (etiqueta) => sim.tareas().filter((t) => t.prompt.startsWith(etiqueta));
function pieza(prefijo) {
  contador++;
  const etiqueta = `${prefijo}${contador}`;
  const dir = path.join(tmp, 'temp', etiqueta, 'img');
  fs.mkdirSync(dir, { recursive: true });
  const destino = path.join(dir, 'pieza.png');
  return { etiqueta, destino, huella: huellaDe(etiqueta), prompt: `${etiqueta} una foto de prueba`, archivo: `${destino}.kie-pendiente.json` };
}
const pedir = (p, extra = {}) =>
  cliente.generarImagen({ modelo: 'nano-banana-2', prompt: p.prompt, imagenesReferencia: [], aspectRatio: '1:1', resolucion: '1K', formato: 'png', rutaDestino: p.destino, huella: p.huella, ...extra });
const marcaDe = (p) => {
  try {
    return JSON.parse(fs.readFileSync(p.archivo, 'utf8'));
  } catch {
    return null;
  }
};
const fallo = (promesa) => promesa.then(() => null, (e) => e);

function lanzarHijo(p, env = {}) {
  const proc = spawn(process.execPath, [ARCHIVO, 'hijo', p.destino, p.huella, p.prompt], {
    env: { PATH: process.env.PATH, HOME: process.env.HOME, ...ENV_KIE, PRUEBA_CLIENTE: CLIENTE, ...env },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  procesos.add(proc.pid);
  let texto = '';
  proc.stdout.on('data', (d) => (texto += d));
  proc.stderr.on('data', (d) => (texto += d));
  const termino = new Promise((r) => proc.once('exit', (codigo, senal) => r({ codigo, senal, texto })));
  return { proc, termino, texto: () => texto, resultado: async () => JSON.parse((await termino).texto.split('\n').find((l) => l.startsWith('RESULTADO '))?.slice(10) || 'null') };
}

/** Hace de supervisor: cada `cadaMs` anota que el respaldo ya cubre todo lo escrito hasta ahora (lo que hace motor.mjs de verdad). */
function supervisorFalso(archivoHora, cadaMs = 300) {
  const escribir = () => fs.writeFileSync(archivoHora, JSON.stringify({ cubreDesde: Date.now() }));
  const t = setInterval(escribir, cadaMs);
  return { parar: () => clearInterval(t), escribir };
}
function enNube(archivoHora, fn) {
  return async () => {
    process.env.KADS_NUBE = '1';
    process.env.KADS_RESPALDO_HORA = archivoHora;
    try {
      return await fn();
    } finally {
      delete process.env.KADS_NUBE;
      delete process.env.KADS_RESPALDO_HORA;
    }
  };
}

/**
 * Corre `fn` como en la nube: KADS_NUBE=1, un archivo de hora del respaldo y un supervisor falso que lo avanza.
 * fn recibe { hora, env } (env es para los procesos hijos).
 */
function conNube(fn, { cadaMs = 200 } = {}) {
  return async () => {
    contador++;
    const hora = path.join(tmp, `hora-${contador}.json`);
    fs.writeFileSync(hora, JSON.stringify({ cubreDesde: Date.now() - 5000 }));
    const sup = supervisorFalso(hora, cadaMs);
    process.env.KADS_NUBE = '1';
    process.env.KADS_RESPALDO_HORA = hora;
    try {
      return await fn({ hora, env: { KADS_NUBE: '1', KADS_RESPALDO_HORA: hora }, sup });
    } finally {
      sup.parar();
      delete process.env.KADS_NUBE;
      delete process.env.KADS_RESPALDO_HORA;
    }
  };
}

// ================================================================ 1) lo basico, sin cortes

test('nube: la marca { huella, intento } esta en el disco ANTES de que el pedido salga, y desaparece al terminar', conNube(async () => {
  const p = pieza('mac');
  let alLlegar = null;
  kie.alLlegar = () => (alLlegar = marcaDe(p));
  try {
    const r = await pedir(p);
    assert.equal(r.retomada, false);
  } finally {
    kie.alLlegar = null;
  }
  assert.ok(alLlegar, 'al llegar el pedido a kie ya tenia que existir la marca');
  assert.equal(alLlegar.huella, p.huella);
  assert.ok(alLlegar.intento?.id, 'la marca previa trae { huella, intento }');
  assert.equal(alLlegar.taskId, undefined, 'todavia no hay numero');
  assert.ok(fs.existsSync(p.destino), 'la imagen se bajo');
  assert.equal(marcaDe(p), null, 'terminada, la marca se borra');
  assert.equal(tareasDe(p.etiqueta).length, 1);
}));

test('el numero reemplaza a la marca previa: { huella, taskId }', conNube(async (nube) => {
  const p = pieza('num');
  let visto = null;
  let previa = null;
  kie.alLlegar = () => (previa = marcaDe(p));
  try {
    await pedir(p, { alActualizar: (d) => d.state === 'created' && (visto = marcaDe(p)) });
  } finally {
    kie.alLlegar = null;
  }
  assert.ok(visto?.taskId, 'al recibir el numero la marca lo trae');
  assert.equal(visto.huella, p.huella);
  assert.equal(visto.intento, undefined, 'ya no es "se iba a pedir"');
  assert.ok(previa?.intento && !previa.taskId, 'antes del numero hubo una marca { huella, intento }');
}));

// ================================================================ 2) la nube: esperar al respaldo

test('nube: respaldo que avanza -> el pedido sale despues de que el respaldo cubrio la marca', async () => {
  const p = pieza('nube');
  const hora = path.join(tmp, 'hora-nube.json');
  fs.writeFileSync(hora, JSON.stringify({ cubreDesde: Date.now() - 60000 })); // una hora vieja: no cubre la marca nueva
  const sup = supervisorFalso(hora, 700);
  let cubria = null;
  kie.alLlegar = () => {
    const m = fs.statSync(p.archivo).mtimeMs;
    cubria = { cubreDesde: JSON.parse(fs.readFileSync(hora, 'utf8')).cubreDesde, marca: m };
  };
  const t0 = Date.now();
  try {
    await enNube(hora, () => pedir(p))();
  } finally {
    kie.alLlegar = null;
    sup.parar();
  }
  assert.ok(cubria, 'el pedido tuvo que salir');
  assert.ok(cubria.cubreDesde > cubria.marca, 'al salir el pedido, el respaldo ya cubria la marca');
  console.log(`MEDIDA nube simulada: pedido completo en ${Date.now() - t0} ms con el respaldo avanzando cada 700 ms`);
  assert.equal(tareasDe(p.etiqueta).length, 1);
});

test('nube: el respaldo no avanza en 30 s -> no se pide NADA y se dice (aqui con el plazo en 1,5 s)', async () => {
  const p = pieza('sinrespaldo');
  const hora = path.join(tmp, 'hora-parada.json');
  fs.writeFileSync(hora, JSON.stringify({ cubreDesde: Date.now() - 5000 }));
  const antes = kie.llegadas;
  const plazo = marca.ESPERA_RESPALDO.maxMs;
  marca.ESPERA_RESPALDO.maxMs = 1500;
  const t0 = Date.now();
  let e;
  try {
    e = await fallo(enNube(hora, () => pedir(p))());
  } finally {
    marca.ESPERA_RESPALDO.maxMs = plazo;
  }
  assert.ok(e, 'tenia que fallar');
  assert.equal(e.codigo, 'MARCA_SIN_RESPALDO');
  assert.equal(marca.esSinRespaldo(e), true);
  assert.equal(e.noSeCobro, true);
  assert.equal(e.sinPedir, undefined);
  assert.match(e.message, /^No se pidio nada/);
  assert.equal(kie.llegadas, antes, 'NINGUN pedido llego a kie');
  assert.equal(tareasDe(p.etiqueta).length, 0);
  assert.equal(marcaDe(p), null, 'no se pidio nada: no queda nada por revisar');
  const dur = Date.now() - t0;
  assert.ok(dur >= 1400 && dur < 4000, `espero el plazo, ni mas ni menos (${dur} ms)`);
  assert.equal(marca.ESPERA_RESPALDO.maxMs, 30000, 'el plazo de verdad es de 30 segundos');
});

test('nube: sin archivo de hora tampoco se pide (no se puede saber si esta respaldado)', async () => {
  const p = pieza('sinhora');
  const antes = kie.llegadas;
  marca.ESPERA_RESPALDO.maxMs = 800;
  let e;
  try {
    e = await fallo(enNube(path.join(tmp, 'no-existe.json'), () => pedir(p))());
  } finally {
    marca.ESPERA_RESPALDO.maxMs = 30000;
  }
  assert.equal(e?.codigo, 'MARCA_SIN_RESPALDO');
  assert.equal(kie.llegadas, antes);
});

test('nube: el respaldo vuelve a tiempo -> sale el pedido (un solo pedido)', async () => {
  const p = pieza('tarde');
  const hora = path.join(tmp, 'hora-tarde.json');
  fs.writeFileSync(hora, JSON.stringify({ cubreDesde: Date.now() - 5000 }));
  setTimeout(() => fs.writeFileSync(hora, JSON.stringify({ cubreDesde: Date.now() })), 1200);
  const t0 = Date.now();
  await enNube(hora, () => pedir(p))();
  assert.ok(Date.now() - t0 >= 1100, 'espero al respaldo');
  assert.equal(tareasDe(p.etiqueta).length, 1);
});

test('dos piezas a la vez en la nube: cada una espera SU marca, en paralelo, sin mezclarse', async () => {
  const piezas = [pieza('par'), pieza('par'), pieza('par'), pieza('par'), pieza('par')];
  const hora = path.join(tmp, 'hora-par.json');
  fs.writeFileSync(hora, JSON.stringify({ cubreDesde: Date.now() - 5000 }));
  const sup = supervisorFalso(hora, 1000);
  const ids = new Map();
  kie.alLlegar = (req, cuerpo) => {
    const prompt = JSON.parse(cuerpo).input.prompt;
    const p = piezas.find((x) => prompt.startsWith(x.etiqueta));
    const m = marcaDe(p);
    ids.set(p.etiqueta, m?.intento?.id);
    assert.ok(JSON.parse(fs.readFileSync(hora, 'utf8')).cubreDesde > fs.statSync(p.archivo).mtimeMs, `${p.etiqueta}: respaldo posterior a su marca`);
  };
  const t0 = Date.now();
  try {
    await enNube(hora, () => Promise.all(piezas.map((p) => pedir(p))))();
  } finally {
    kie.alLlegar = null;
    sup.parar();
  }
  assert.equal(new Set(ids.values()).size, 5, 'cinco marcas distintas');
  for (const p of piezas) {
    assert.equal(tareasDe(p.etiqueta).length, 1, `${p.etiqueta}: un solo cobro`);
    assert.ok(fs.existsSync(p.destino));
  }
  console.log(`MEDIDA 5 piezas a la vez (nube simulada, respaldo cada 1 s): ${Date.now() - t0} ms en total`);
});

test('la misma pieza pedida dos veces a la vez: sale un solo pedido, el otro queda «Por revisar»', async () => {
  const p = pieza('doble');
  const hora = path.join(tmp, 'hora-doble.json');
  fs.writeFileSync(hora, JSON.stringify({ cubreDesde: Date.now() - 5000 }));
  const sup = supervisorFalso(hora, 500);
  let r;
  try {
    r = await enNube(hora, () => Promise.all([fallo(pedir(p)), fallo(pedir(p))]))(); // en el mismo instante
  } finally {
    sup.parar();
  }
  assert.equal(tareasDe(p.etiqueta).length, 1, 'un solo cobro');
  assert.equal(r.filter((e) => e === null).length, 1, 'uno salio bien');
  assert.equal(r.filter((e) => marca.esPorRevisar(e)).length, 1, 'el otro quedo por revisar');
});

// ================================================================ 3) rechazos claros y respuestas inciertas

test('un rechazo claro de kie (clave mala, sin saldo, 4xx, 429) borra la marca', conNube(async (nube) => {
  const casos = [
    ['401', () => (kie.modo = '401'), /rechazo la clave/],
    ['422', () => (kie.modo = '422'), /no creo la tarea/],
    ['sin saldo (402 del simulador)', () => sim.fijarSaldo(0), /code=402/],
    ['429 agotado', () => (kie.modo = '429'), /429/],
  ];
  const viejas = [...ESPERAS_429_MS];
  ESPERAS_429_MS.splice(0, ESPERAS_429_MS.length, 5, 5);
  try {
    for (const [nombre, preparar, texto] of casos) {
      const p = pieza('rechazo');
      preparar();
      const antes = tareasDe(p.etiqueta).length;
      const e = await fallo(pedir(p));
      kie.modo = 'pasar';
      sim.fijarSaldo(9999999);
      assert.ok(e, `${nombre}: tenia que fallar`);
      assert.match(e.message, texto, nombre);
      assert.equal(e.rechazoClaro, true, `${nombre}: rechazo claro`);
      assert.equal(marcaDe(p), null, `${nombre}: sin marca`);
      assert.equal(tareasDe(p.etiqueta).length, antes, `${nombre}: no se creo nada`);
      // y se puede pedir de nuevo: sale otro pedido (que kie rechaza otra vez), no un «Por revisar»
      kie.modo = '422';
      const llegadas = kie.llegadas;
      const otra = await fallo(pedir(p));
      kie.modo = 'pasar';
      assert.equal(kie.llegadas, llegadas + 1, `${nombre}: el pedido de nuevo si sale`);
      assert.notEqual(otra?.codigo, 'POR_REVISAR', nombre);
    }
  } finally {
    ESPERAS_429_MS.splice(0, ESPERAS_429_MS.length, ...viejas);
    kie.modo = 'pasar';
  }
}));

test('una respuesta incierta (504, conexion cortada, 5xx) deja la marca, y repetir da «Por revisar» sin pedir otra', conNube(async (nube) => {
  for (const modo of ['504', 'cortar', 'html-502', 'json-500']) {
    const p = pieza(`incierta${modo}`);
    kie.modo = modo;
    const e = await fallo(pedir(p));
    kie.modo = 'pasar';
    assert.ok(e, `${modo}: tenia que fallar`);
    if (modo === '504' || modo === 'cortar') assert.equal(cliente.esCreacionIncierta(e), true, `${modo}: creacion incierta`);
    const m = marcaDe(p);
    assert.ok(m?.intento && !m.taskId, `${modo}: la marca { huella, intento } queda`);
    // Volver a pedir lo mismo: no sale otro pedido.
    const antes = kie.llegadas;
    const e2 = await fallo(pedir(p));
    assert.equal(e2?.codigo, 'POR_REVISAR', `${modo}: al volver, «Por revisar»`);
    assert.equal(kie.llegadas, antes, `${modo}: no se pidio otra vez`);
  }
}));

test('«Por revisar»: forma exacta del error y de la funcion que lo resuelve', conNube(async (nube) => {
  const p = pieza('forma');
  kie.modo = '504';
  await fallo(pedir(p));
  kie.modo = 'pasar';
  const e = await fallo(pedir(p));
  assert.equal(e.codigo, 'POR_REVISAR');
  assert.equal(e.porRevisar, true);
  assert.equal(marca.esPorRevisar(e), true);
  assert.equal(cliente.esPorRevisar(e), true, 'tambien se exporta desde kie-client');
  assert.equal(e.creacionIncierta, true, 'los llamadores que ya cortan por creacion incierta tambien cortan esta');
  assert.equal(e.rutaDestino, p.destino);
  assert.equal(e.rutaMarca, p.archivo);
  assert.equal(e.huella, p.huella);
  assert.equal(e.modelo, 'nano-banana-2');
  assert.match(e.desde, /^\d{4}-\d\d-\d\dT/);
  assert.ok(e.intentoId);
  assert.match(e.message, /«Por revisar»/);
  assert.doesNotMatch(e.message, /olvidarMarca|pantalla|marca-pedido|kie-pendiente/i, 'el texto no nombra funciones internas ni pantallas');
  const estado = marca.estadoDeMarca(p.destino);
  assert.equal(estado.estado, 'por-revisar');
  assert.equal(estado.intentoId, e.intentoId);
  assert.deepEqual(marca.buscarPorRevisar(path.dirname(p.destino)).map((x) => x.rutaDestino), [p.destino]);

  // Sin orden explicita no se olvida nada.
  assert.throws(() => marca.olvidarMarca(p.destino), (x) => x.codigo === 'ORDEN_FALTANTE');
  assert.throws(() => marca.olvidarMarca(p.destino, { orden: 'si' }), (x) => x.codigo === 'ORDEN_FALTANTE');
  assert.ok(marcaDe(p), 'sigue la marca');
  // Si el archivo cambio desde que la persona lo vio, tampoco.
  assert.deepEqual(marca.olvidarMarca(p.destino, { orden: 'olvidar', intentoId: 'otro' }), { olvidada: false, motivo: 'otra-marca' });
  assert.ok(marcaDe(p));
  // Con la orden, si.
  const r = marca.olvidarMarca(p.destino, { orden: 'olvidar', huella: p.huella, intentoId: e.intentoId });
  assert.equal(r.olvidada, true);
  assert.equal(marcaDe(p), null);
  assert.deepEqual(marca.olvidarMarca(p.destino, { orden: 'olvidar' }), { olvidada: false, motivo: 'sin-marca' });
  // Despues de olvidarla, el pedido vuelve a salir (y se cobra otra vez: lo decidio una persona).
  const antes = tareasDe(p.etiqueta).length;
  await pedir(p);
  assert.equal(tareasDe(p.etiqueta).length, antes + 1);
  assert.equal(marcaDe(p), null);
}));

test('una marca con numero NO se puede olvidar con olvidarMarca (se retoma sola)', async () => {
  const p = pieza('connumero');
  marca.escribirMarcaAtomica(p.archivo, { taskId: 'tarea-x', modelo: 'nano-banana-2', huella: p.huella, creado: new Date().toISOString() });
  assert.deepEqual(marca.olvidarMarca(p.destino, { orden: 'olvidar' }), { olvidada: false, motivo: 'tiene-numero' });
  assert.equal(marca.estadoDeMarca(p.destino).estado, 'aceptado');
  assert.deepEqual(marca.buscarPorRevisar(path.dirname(p.destino)), []);
  assert.ok(marcaDe(p));
  fs.rmSync(p.archivo);
});

test('una marca sin numero de OTRA peticion (cambio el prompt) no bloquea: se pide la nueva y la vieja queda anotada', conNube(async (nube) => {
  const p = pieza('otra');
  marca.escribirMarcaAtomica(p.archivo, { huella: 'huella-de-otra-peticion', modelo: 'nano-banana-2', creado: new Date().toISOString(), intento: { id: 'viejo', creado: new Date().toISOString() } });
  await pedir(p);
  assert.equal(tareasDe(p.etiqueta).length, 1);
  const aparte = JSON.parse(fs.readFileSync(p.destino.replace(/$/, '.kie-reemplazada.json'), 'utf8'));
  assert.equal(aparte[0].huella, 'huella-de-otra-peticion');
  assert.match(aparte[0].estado, /sin numero/);
  assert.equal(marcaDe(p), null);
}));

test('sin huella no se anota nada (editar-imagen.js, cambiar-producto.js, pruebas)', conNube(async (nube) => {
  const p = pieza('sinhuella');
  let hubo = null;
  kie.alLlegar = () => (hubo = fs.existsSync(p.archivo));
  try {
    await pedir(p, { huella: null });
  } finally {
    kie.alLlegar = null;
  }
  assert.equal(hubo, false, 'sin huella no hay marca');
  assert.equal(marcaDe(p), null);
}));

// ================================================================ 4) cortes de verdad (SIGKILL a un proceso)

test('MUERTE entre la marca y el numero: al volver «Por revisar» y un solo pedido en el simulador', conNube(async (nube) => {
  const p = pieza('muerte1');
  const retenida = new Promise((r) => (kie.retenida = r));
  kie.modo = 'retener';
  const A = lanzarHijo(p, nube.env);
  await Promise.race([retenida, A.termino.then((x) => Promise.reject(new Error(`el hijo A termino antes: ${x.texto}`)))]);
  kie.modo = 'pasar';
  const enMarca = marcaDe(p);
  A.proc.kill('SIGKILL');
  const finA = await A.termino;
  assert.equal(finA.senal, 'SIGKILL');
  assert.equal(tareasDe(p.etiqueta).length, 1, 'kie creo la tarea (y la cobrara)');

  const llegadas = kie.llegadas;
  const B = lanzarHijo(p, nube.env);
  const rB = await B.resultado();
  assert.equal(tareasDe(p.etiqueta).length, 1, 'UN solo pedido en el simulador (si son 2, se pago dos veces)');
  assert.equal(kie.llegadas, llegadas, 'B no hizo ningun pedido');
  assert.equal(rB?.ok, false, `el hijo B tenia que parar: ${JSON.stringify(rB)}`);
  assert.equal(rB.codigo, 'POR_REVISAR');
  assert.equal(rB.porRevisar, true);
  assert.ok(enMarca?.intento && !enMarca.taskId, `al morir quedaba la marca { huella, intento } (hay: ${JSON.stringify(enMarca)})`);
  assert.ok(!fs.existsSync(p.destino));
}));

test('MUERTE con la imagen en camino: al volver la retoma y hay un solo cobro', conNube(async (nube) => {
  const p = pieza('muerte2');
  const A = lanzarHijo(p, nube.env);
  const m = await Promise.race([hasta(() => marcaDe(p)?.taskId && marcaDe(p), 15000, 'el numero en la marca'), A.termino.then((x) => Promise.reject(new Error(`A termino antes: ${x.texto}`)))]);
  A.proc.kill('SIGKILL');
  await A.termino;
  assert.ok(!fs.existsSync(p.destino), 'la imagen no se habia bajado');
  assert.equal(m.huella, p.huella);
  const antes = kie.llegadas;
  const B = lanzarHijo(p, nube.env);
  const rB = await B.resultado();
  assert.equal(rB?.ok, true, JSON.stringify(rB));
  assert.equal(rB.retomada, true, 'la retoma por su numero');
  assert.equal(rB.taskId, m.taskId);
  assert.equal(kie.llegadas, antes, 'no pidio otra');
  assert.equal(tareasDe(p.etiqueta).length, 1, 'un solo cobro');
  assert.ok(fs.existsSync(p.destino));
  assert.equal(marcaDe(p), null);
  const t = tareasDe(p.etiqueta)[0];
  assert.equal(t.estado, 'success');
}));

// ================================================================ 4b) la Mac: igual que HEAD (decision D-068)

test('Mac: no se escribe ninguna marca sin numero (solo la de siempre, con numero)', async () => {
  assert.equal(process.env.KADS_NUBE, undefined);
  const p = pieza('macsin');
  let alLlegar = 'no llego';
  kie.alLlegar = () => (alLlegar = marcaDe(p));
  try {
    await pedir(p);
  } finally {
    kie.alLlegar = null;
  }
  assert.equal(alLlegar, null, 'al llegar el pedido a kie no habia ninguna marca');
  assert.equal(marcaDe(p), null);
  // una marca sin numero que venga de la nube se ignora como siempre (el pedido sale y la pisa)
  const q = pieza('macviejo');
  marca.escribirMarcaAtomica(q.archivo, { huella: q.huella, modelo: 'nano-banana-2', creado: new Date().toISOString(), intento: { id: 'x', creado: new Date().toISOString() } });
  await pedir(q);
  assert.equal(tareasDe(q.etiqueta).length, 1, 'en la Mac no hay «Por revisar»: se pide');
  assert.equal(marcaDe(q), null);
  assert.equal(marca.esPorRevisar(null), false);
});

/** Lo que se puede ver desde afuera de un pedido, para comparar el cliente nuevo con el de HEAD. */
async function observar(cli, nombre, { preparar = null, restablecer = null, segundo = true, segundoReal = false } = {}) {
  const p = pieza(`cmp${nombre.replace(/\W/g, '')}`);
  const pedirCli = () =>
    cli.generarImagen({ modelo: 'nano-banana-2', prompt: p.prompt, imagenesReferencia: [], aspectRatio: '1:1', resolucion: '1K', formato: 'png', rutaDestino: p.destino, huella: p.huella });
  const resumen = (e) => (e ? { mensaje: String(e.message).split('\n')[0].slice(0, 160), incierta: cli.esCreacionIncierta(e) } : 'ok');
  let llegoEn = null;
  const t0 = performance.now();
  kie.alLlegar = () => (llegoEn = performance.now() - t0);
  preparar?.();
  const l0 = kie.llegadas;
  const e1 = await fallo(pedirCli());
  restablecer?.();
  kie.alLlegar = null;
  const marcaTras = marcaDe(p);
  const salida = { primero: resumen(e1), llegadas1: kie.llegadas - l0, marcaTrasPrimero: marcaTras ? Object.keys(marcaTras).sort() : null };
  if (segundo) {
    // El segundo intento es real (se genera la imagen) solo donde importa; en el resto kie lo rechaza (422): basta ver que el
    // pedido SALE otra vez (y no queda bloqueado) y que el cliente contesta lo mismo que HEAD.
    const l1 = kie.llegadas;
    if (!segundoReal) kie.modo = '422';
    salida.segundo = resumen(await fallo(pedirCli()));
    kie.modo = 'pasar';
    salida.llegadas2 = kie.llegadas - l1;
  }
  salida.marcaFinal = marcaDe(p) ? Object.keys(marcaDe(p)).sort() : null;
  salida.imagen = fs.existsSync(p.destino);
  return { salida, previoMs: llegoEn };
}

test('Mac: se comporta igual que HEAD en exito, sin clave, 401, 402, 429, 502 HTML, code 500, 504 y conexion cortada', async () => {
  assert.equal(process.env.KADS_NUBE, undefined);
  const escenarios = [
    ['exito', { segundo: false }],
    ['sin clave y luego con clave', { segundoReal: true, preparar: () => (process.env.KIE_API_KEY = ''), restablecer: () => (process.env.KIE_API_KEY = CLAVE_FALSA) }],
    ['401', { preparar: () => (kie.modo = '401'), restablecer: () => (kie.modo = 'pasar') }],
    ['402 sin saldo', { preparar: () => sim.fijarSaldo(0), restablecer: () => sim.fijarSaldo(9999999) }],
    ['429', { preparar: () => (kie.modo = '429'), restablecer: () => (kie.modo = 'pasar') }],
    ['502 HTML', { preparar: () => (kie.modo = 'html-502'), restablecer: () => (kie.modo = 'pasar') }],
    ['code 500', { preparar: () => (kie.modo = 'json-500'), restablecer: () => (kie.modo = 'pasar') }],
    ['504', { preparar: () => (kie.modo = '504'), restablecer: () => (kie.modo = 'pasar') }],
    ['conexion cortada', { preparar: () => (kie.modo = 'cortar'), restablecer: () => (kie.modo = 'pasar') }],
  ];
  const viejas = [...ESPERAS_429_MS];
  const viejasHEAD = [...clienteHEAD.ESPERAS_429_MS];
  ESPERAS_429_MS.splice(0, ESPERAS_429_MS.length, 5, 5);
  clienteHEAD.ESPERAS_429_MS.splice(0, clienteHEAD.ESPERAS_429_MS.length, 5, 5);
  try {
    for (const [nombre, opciones] of escenarios) {
      const head = await observar(clienteHEAD, nombre, opciones);
      const nuevo = await observar(cliente, nombre, opciones);
      assert.deepEqual(nuevo.salida, head.salida, `${nombre}: la Mac tiene que hacer lo mismo que HEAD`);
      assert.equal(nuevo.salida.marcaTrasPrimero?.includes('intento') ?? false, false, `${nombre}: ninguna marca sin numero`);
      if (nombre === 'exito') {
        console.log(`MEDIDA Mac: el pedido llega a kie ${nuevo.previoMs.toFixed(1)} ms despues de pedirlo (HEAD: ${head.previoMs.toFixed(1)} ms)`);
        assert.ok(nuevo.previoMs < head.previoMs + 50, 'sin demora medible respecto a HEAD');
      }
    }
  } finally {
    ESPERAS_429_MS.splice(0, ESPERAS_429_MS.length, ...viejas);
    clienteHEAD.ESPERAS_429_MS.splice(0, clienteHEAD.ESPERAS_429_MS.length, ...viejasHEAD);
    process.env.KIE_API_KEY = CLAVE_FALSA;
    kie.modo = 'pasar';
    sim.fijarSaldo(9999999);
  }
});

test('Mac: la muerte a mitad de camino hace lo mismo que HEAD (sin marca, repetir pide)', async () => {
  const resultados = {};
  for (const [nombre, ruta] of [['HEAD', CLIENTE_HEAD], ['nuevo', path.join(DIR_PRODUCCION, 'kie-client.js')]]) {
    const p = pieza(`macmuerte${nombre}`);
    const retenida = new Promise((r) => (kie.retenida = r));
    kie.modo = 'retener';
    const A = lanzarHijo(p, { PRUEBA_CLIENTE: ruta });
    await Promise.race([retenida, A.termino.then((x) => Promise.reject(new Error(`A termino antes: ${x.texto}`)))]);
    kie.modo = 'pasar';
    const alMorir = marcaDe(p);
    A.proc.kill('SIGKILL');
    await A.termino;
    const rB = await lanzarHijo(p, { PRUEBA_CLIENTE: ruta }).resultado();
    resultados[nombre] = { marcaAlMorir: alMorir ? Object.keys(alMorir).sort() : null, hijoB: { ok: rB?.ok, codigo: rB?.codigo ?? null }, pedidosEnElSimulador: tareasDe(p.etiqueta).length };
  }
  assert.deepEqual(resultados.nuevo, resultados.HEAD);
  assert.equal(resultados.nuevo.marcaAlMorir, null);
  assert.equal(resultados.nuevo.hijoB.ok, true, 'en la Mac repetir a mano pide otra vez, como hoy');
});

// ================================================================ 4c) la nube: errores antes de mandar, esperas y carreras

test('nube: un error ANTES de mandar el pedido (sin clave, JSON que no se arma) no deja marca; con la clave puesta, repetir pide una vez', conNube(async () => {
  const p = pieza('sinclave');
  process.env.KIE_API_KEY = '';
  const l0 = kie.llegadas;
  const e = await fallo(pedir(p));
  process.env.KIE_API_KEY = CLAVE_FALSA;
  assert.ok(e, 'sin clave tenia que fallar');
  assert.match(e.message, /Falta KIE_API_KEY|KIE_API_KEY/);
  assert.equal(e.rechazoClaro, true);
  assert.equal(kie.llegadas, l0, 'no salio nada');
  assert.equal(marcaDe(p), null, 'sin marca: no se pidio nada');
  const r = await pedir(p); // ya con la clave
  assert.equal(r.retomada, false);
  assert.equal(kie.llegadas, l0 + 1, 'repetir pide UNA vez');
  assert.equal(tareasDe(p.etiqueta).length, 1);

  // un cuerpo que no se puede convertir a JSON (BigInt) tampoco manda nada
  const q = pieza('jsonroto');
  const l1 = kie.llegadas;
  const e2 = await fallo(pedir(q, { prompt: 10n }));
  assert.ok(e2, 'tenia que fallar');
  assert.equal(e2.rechazoClaro, true);
  assert.equal(kie.llegadas, l1);
  assert.equal(marcaDe(q), null);
  const r2 = await pedir(q);
  assert.equal(r2.retomada, false);
  assert.equal(tareasDe(q.etiqueta).length, 1);
}));

test('nube: la muerte DURANTE la espera del respaldo deja «Por revisar» (falsa alarma aceptada: no se puede saber si ya pidio), y una persona la resuelve', async () => {
  const p = pieza('espera');
  const hora = path.join(tmp, 'hora-espera.json');
  fs.writeFileSync(hora, JSON.stringify({ cubreDesde: Date.now() - 5000 })); // el respaldo no avanza
  const env = { KADS_NUBE: '1', KADS_RESPALDO_HORA: hora };
  const l0 = kie.llegadas;
  const A = lanzarHijo(p, env);
  await hasta(() => marcaDe(p)?.intento, 10000, 'la marca antes de la espera');
  await esperar(600);
  assert.equal(A.proc.exitCode, null, 'sigue esperando al respaldo');
  assert.equal(kie.llegadas, l0, 'todavia no pidio nada');
  A.proc.kill('SIGKILL');
  await A.termino;
  assert.ok(marcaDe(p)?.intento, 'la marca queda');
  const sup = supervisorFalso(hora, 200);
  try {
    const rB = await lanzarHijo(p, env).resultado();
    assert.equal(rB?.codigo, 'POR_REVISAR', 'al volver no se puede saber si alcanzo a pedir: se revisa');
    assert.equal(kie.llegadas, l0, 'ningun pedido, nunca');
    assert.equal(tareasDe(p.etiqueta).length, 0);
    const o = marca.olvidarMarca(p.destino, { orden: 'olvidar' });
    assert.equal(o.olvidada, true);
    const rC = await lanzarHijo(p, env).resultado();
    assert.equal(rC?.ok, true, JSON.stringify(rC));
    assert.equal(tareasDe(p.etiqueta).length, 1);
  } finally {
    sup.parar();
  }
});

test('dos PROCESOS pidiendo la misma pieza a la vez: la marca se crea de forma exclusiva (nunca salen los dos)', conNube(async (nube) => {
  const rutaMarcaModulo = process.env.PRUEBA_MARCA_ANTES || fileURLToPath(URL_MARCA);
  const dir = path.join(tmp, 'carrera');
  fs.mkdirSync(dir);
  const lanzar = (archivo, huella, inicio) => {
    const proc = spawn(process.execPath, [ARCHIVO, 'hijo-marca', archivo, huella, String(inicio)], {
      env: { PATH: process.env.PATH, HOME: process.env.HOME, ...nube.env, PRUEBA_MARCA_RUTA: rutaMarcaModulo },
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    procesos.add(proc.pid);
    let texto = '';
    proc.stdout.on('data', (d) => (texto += d));
    proc.stderr.on('data', (d) => (texto += d));
    return new Promise((r) => proc.once('exit', () => r(JSON.parse(texto.split('\n').find((l) => l.startsWith('RESULTADO '))?.slice(10) || '{"gano":null}'))));
  };
  const RONDAS = 12;
  let dobles = 0;
  for (let i = 0; i < RONDAS; i++) {
    const archivo = path.join(dir, `r${i}`, 'pieza.png.kie-pendiente.json');
    const huella = huellaDe(`carrera${i}`);
    const inicio = Date.now() + 450;
    const [a, b] = await Promise.all([lanzar(archivo, huella, inicio), lanzar(archivo, huella, inicio)]);
    if (a.gano && b.gano) dobles++;
    assert.equal([a, b].filter((x) => x.gano === false && x.codigo === 'POR_REVISAR').length + [a, b].filter((x) => x.gano).length, 2, `ronda ${i}: ${JSON.stringify([a, b])}`);
  }
  console.log(`MEDIDA carrera entre procesos: ${RONDAS} rondas, ${dobles} veces salieron los dos`);
  assert.equal(dobles, 0, 'en ninguna ronda pudieron salir los dos');
}));

test('dos PROCESOS reales pidiendo la misma imagen a la vez: un solo pedido y un solo cobro', conNube(async (nube) => {
  const p = pieza('dosprocesos');
  const [a, b] = await Promise.all([lanzarHijo(p, nube.env).resultado(), lanzarHijo(p, nube.env).resultado()]);
  const buenas = [a, b].filter((x) => x?.ok);
  const revisar = [a, b].filter((x) => x?.codigo === 'POR_REVISAR');
  assert.equal(tareasDe(p.etiqueta).length, 1, 'un solo cobro');
  // el segundo, o ve la marca sin numero (POR_REVISAR) o ya ve el numero del primero y retoma esa misma tarea: ninguno pide otra
  assert.equal(buenas.length + revisar.length, 2, JSON.stringify([a, b]));
  assert.ok(buenas.length >= 1, JSON.stringify([a, b]));
}));

// ================================================================ 5) el motor (supervisor) con Supabase simulado

const MOTOR_OK = !SIN_ARREGLO || fs.existsSync(MOTOR);

/** Supabase simulado (RPC + Storage) con lo que usa motor.mjs. Sobrevive a la muerte de un supervisor. */
async function supabaseFalso() {
  const S = { objetos: new Map(), actual: null, dueno: null, cerca: 0, vence: 0, soltados: 0, storageFalla: false, retardoGrandeMs: 0, puts: 0 };
  const servidor = http.createServer(async (req, res) => {
    const u = new URL(req.url, 'http://local');
    const trozos = [];
    for await (const b of req) trozos.push(b);
    const bytes = Buffer.concat(trozos);
    const json = (d) => res.writeHead(200, { 'Content-Type': 'application/json' }).end(JSON.stringify(d));
    try {
      if (u.pathname.startsWith('/storage/v1/object/')) {
        const rel = decodeURIComponent(u.pathname.replace('/storage/v1/object/', '').replace(/^authenticated\//, ''));
        if (req.method === 'POST' && !rel.startsWith('list/')) {
          if (S.storageFalla) return res.writeHead(500).end('{}');
          if (S.retardoGrandeMs && bytes.length > 1024 * 1024) await esperar(S.retardoGrandeMs);
          S.objetos.set(rel, bytes);
          S.puts++;
          return json({ Key: rel });
        }
        if (req.method === 'GET') return S.objetos.has(rel) ? res.end(S.objetos.get(rel)) : res.writeHead(404).end();
        if (req.method === 'POST' || req.method === 'DELETE') return json([]);
      }
      const b = bytes.length ? JSON.parse(bytes) : {};
      const fn = u.pathname.split('/').at(-1);
      if (u.pathname.startsWith('/rest/v1/rpc/')) {
        if (fn === 'kads_motor_arrendar') {
          if (S.dueno && S.dueno !== b.p_dueno && S.vence > Date.now()) return json(null);
          if (S.dueno !== b.p_dueno) S.cerca++;
          S.dueno = b.p_dueno;
          S.vence = Date.now() + 4000;
          return json(S.cerca);
        }
        if (fn === 'kads_motor_soltar') {
          S.soltados++;
          S.vence = 0;
          return json(true);
        }
        if (fn === 'kads_motor_tomar') return json([]);
        if (fn === 'kads_motor_guardar') {
          if (S.storageFalla) return json(false);
          S.actual = b.p_objeto;
          return json(true);
        }
        return json(true);
      }
      if (fn === 'kads_motor_estado') return json(S.actual ? [{ objeto: S.actual }] : []);
      return json([]);
    } catch {
      res.writeHead(500).end('{}');
    }
  });
  await new Promise((r) => servidor.listen(0, '127.0.0.1', r));
  S.url = `http://127.0.0.1:${servidor.address().port}`;
  S.cerrar = () => {
    servidor.closeAllConnections?.();
    servidor.close();
  };
  return S;
}

// La "app" del motor, de mentira pero con el cliente de kie de verdad: pide UNA imagen por cada GET /pedir.
const APP_FALSA = `
import http from 'node:http';
import fs from 'node:fs';
import { pathToFileURL } from 'node:url';
const { ESPERA_RESPALDO } = await import(process.env.PRUEBA_MARCA);
ESPERA_RESPALDO.maxMs = Number(process.env.PRUEBA_ESPERA_MS) || 30000;
const { generarImagen } = await import(process.env.PRUEBA_CLIENTE_URL);
fs.writeFileSync(process.env.PRUEBA_DATOS, JSON.stringify({ pid: process.pid, nube: process.env.KADS_NUBE, hora: process.env.KADS_RESPALDO_HORA || null, uid: process.getuid?.() }));
http.createServer(async (req, res) => {
  const u = new URL(req.url, 'http://x');
  const json = (d) => res.writeHead(200, { 'Content-Type': 'application/json' }).end(JSON.stringify(d));
  if (u.pathname === '/entrar') return res.end('ok');
  if (u.pathname === '/__kads_motor') return req.headers['x-kads-control'] === process.env.KADS_CONTROL_MOTOR ? json({ ocupado: false }) : res.writeHead(404).end();
  if (u.pathname === '/pedir') {
    const t0 = Date.now();
    try {
      const r = await generarImagen({ modelo: 'nano-banana-2', prompt: u.searchParams.get('prompt'), imagenesReferencia: [], aspectRatio: '1:1', resolucion: '1K', formato: 'png', rutaDestino: u.searchParams.get('destino'), huella: u.searchParams.get('huella') });
      return json({ ok: true, retomada: r.retomada, ms: Date.now() - t0 });
    } catch (e) {
      return json({ ok: false, codigo: e.codigo ?? null, porRevisar: Boolean(e.porRevisar), message: e.message, ms: Date.now() - t0 });
    }
  }
  res.writeHead(404).end();
}).listen(Number(process.env.PUERTO), '127.0.0.1');
`;

async function arrancarMotor(S, nombre, { esperaMs = 30000, env = {}, puerto } = {}) {
  const raiz = path.join(tmp, nombre, 'kads');
  const hogar = path.join(tmp, nombre, 'hogar');
  await fsp.mkdir(path.join(raiz, 'app', 'server'), { recursive: true });
  await fsp.mkdir(hogar, { recursive: true });
  await fsp.mkdir(path.join(raiz, 'temp'), { recursive: true });
  await fsp.writeFile(path.join(raiz, 'app', 'server', 'index.js'), APP_FALSA);
  const datos = path.join(tmp, nombre, 'datos-app.json');
  const motor = spawn(process.execPath, [MOTOR], {
    env: {
      PATH: process.env.PATH,
      HOME: hogar,
      TMPDIR: process.env.TMPDIR,
      ...ENV_KIE,
      KADS_SUPABASE_URL: S.url,
      KADS_SUPABASE_SERVICE_ROLE: 'servicio-falso',
      KADS_SUPABASE_ANON: 'anon-falso',
      KADS_CIFRADO: crypto.createHash('sha256').update('clave-de-prueba').digest('hex'),
      KADS_URL_PUBLICA: 'https://kads-prueba.vercel.app',
      KADS_RAIZ: raiz,
      KADS_HOME: hogar,
      PUERTO: String(puerto),
      PRUEBA_MARCA: URL_MARCA,
      PRUEBA_CLIENTE_URL: pathToFileURL(CLIENTE).href,
      PRUEBA_DATOS: datos,
      PRUEBA_ESPERA_MS: String(esperaMs),
      ...env,
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  procesos.add(motor.pid);
  let texto = '';
  motor.stdout.on('data', (d) => (texto += d));
  motor.stderr.on('data', (d) => (texto += d));
  const sale = new Promise((r) => motor.once('exit', (codigo, senal) => r({ codigo, senal })));
  const M = {
    puerto,
    proc: motor,
    raiz,
    hogar,
    sale,
    texto: () => texto,
    datos: () => JSON.parse(fs.readFileSync(datos, 'utf8')),
    async matarDeVerdad() {
      let d = null;
      try {
        d = M.datos();
      } catch {
        // la app no habia arrancado
      }
      for (const pid of [motor.pid, d?.pid]) {
        try {
          if (pid) process.kill(pid, 'SIGKILL');
        } catch {
          // ya no estaba
        }
      }
      await sale;
      // Un supervisor muerto a la fuerza no limpia su carpeta de la hora del respaldo: la limpia la prueba.
      if (d?.hora && path.basename(path.dirname(d.hora)).startsWith('kads-respaldo-')) await fsp.rm(path.dirname(d.hora), { recursive: true, force: true });
    },
  };
  await hasta(async () => (motor.exitCode !== null ? Promise.reject(new Error(`el motor salio: ${texto}`)) : await fetch(`http://127.0.0.1:${puerto}/entrar`, { signal: AbortSignal.timeout(500) }).then((r) => r.ok, () => false)), 60000, 'que el motor arranque');
  return M;
}
const pedirAlMotor = (M, p, ms = 60000) => fetch(`http://127.0.0.1:${M.puerto}/pedir?` + new URLSearchParams({ destino: p.destino, huella: p.huella, prompt: p.prompt }), { signal: AbortSignal.timeout(ms) }).then((r) => r.json());
const piezaDe = (M, prefijo) => {
  contador++;
  const etiqueta = `${prefijo}${contador}`;
  const dir = path.join(M.raiz, 'temp', etiqueta, 'img');
  fs.mkdirSync(dir, { recursive: true });
  const destino = path.join(dir, 'pieza.png');
  return { etiqueta, destino, huella: huellaDe(etiqueta), prompt: `${etiqueta} una foto de prueba`, archivo: `${destino}.kie-pendiente.json` };
};

const motores = [];

motores.push(['MOTOR: el supervisor deja la hora del respaldo FUERA de lo respaldado y la app solo la lee', async () => {
  const S = await supabaseFalso();
  const M = await arrancarMotor(S, 'm0', { puerto: 4531 });
  try {
    const d = M.datos();
    assert.equal(d.nube, '1');
    assert.ok(d.hora, 'la app sabe donde esta la hora del respaldo (KADS_RESPALDO_HORA)');
    assert.ok(!d.hora.startsWith(M.raiz) && !d.hora.startsWith(M.hogar), 'fuera de la raiz y del hogar');
    await hasta(() => fs.existsSync(d.hora) && JSON.parse(fs.readFileSync(d.hora, 'utf8')).cubreDesde, 20000, 'la hora del respaldo');
    const st = fs.statSync(d.hora);
    assert.equal(st.mode & 0o022, 0, 'nadie mas puede escribirla');
    const h1 = JSON.parse(fs.readFileSync(d.hora, 'utf8')).cubreDesde;
    await hasta(() => JSON.parse(fs.readFileSync(d.hora, 'utf8')).cubreDesde > h1 || S.puts > 0, 15000, 'que avance');
    // Cierre en orden: sale con 0, suelta el turno y no deja la carpeta de la hora.
    M.proc.kill('SIGTERM');
    const fin = await Promise.race([M.sale, esperar(30000).then(() => 'colgado')]);
    assert.notEqual(fin, 'colgado', 'el motor tenia que cerrar');
    assert.equal(fin.codigo, 0, M.texto());
    assert.ok(S.soltados >= 1, 'solto el turno');
    assert.ok(!fs.existsSync(path.dirname(d.hora)), 'la carpeta de la hora se limpio');
  } finally {
    await M.matarDeVerdad();
    S.cerrar();
  }
}]);

motores.push(['MOTOR: muerte a la fuerza con la marca respaldada -> el motor nuevo, con disco nuevo, deja «Por revisar» (un solo pedido)', async () => {
  const S = await supabaseFalso();
  const M1 = await arrancarMotor(S, 'm1', { puerto: 4532 });
  let M2 = null;
  try {
    const p = piezaDe(M1, 'motor1');
    const retenida = new Promise((r) => kie.retener.set(p.etiqueta, r)); // solo ESTA pieza se queda sin respuesta
    const t0 = Date.now();
    const colgada = pedirAlMotor(M1, p).catch(() => null); // no vuelve: el simulador la creo y la respuesta no sale
    await retenida;
    kie.retener.delete(p.etiqueta);
    const cuanto = Date.now() - t0;
    console.log(`MEDIDA motor: el pedido salio ${cuanto} ms despues de escribir la marca (respaldo cada 5 s)`);
    assert.equal(llegadasDe(p.etiqueta), 1);
    assert.equal(tareasDe(p.etiqueta).length, 1);
    // Cortar a la fuerza: el supervisor y la app, sin avisar a nadie.
    await M1.matarDeVerdad();
    await colgada;
    const habiaVersion = Boolean(S.actual);
    // Motor nuevo, disco nuevo (el disco de la nube es temporal): restaura desde Supabase.
    M2 = await arrancarMotor(S, 'm2', { puerto: 4532 });
    const destino2 = path.join(M2.raiz, 'temp', p.etiqueta, 'img', 'pieza.png');
    let marcaRestaurada = null;
    try {
      marcaRestaurada = JSON.parse(fs.readFileSync(`${destino2}.kie-pendiente.json`, 'utf8'));
    } catch {
      // no volvio
    }
    const r = await pedirAlMotor(M2, { ...p, destino: destino2 });
    assert.equal(tareasDe(p.etiqueta).length, 1, 'un solo pedido en el simulador (si son 2, se pago dos veces)');
    assert.equal(llegadasDe(p.etiqueta), 1, 'el motor nuevo no pidio nada');
    assert.equal(r.ok, false, JSON.stringify(r));
    assert.equal(r.codigo, 'POR_REVISAR');
    assert.ok(habiaVersion, 'habia una version publicada');
    assert.ok(marcaRestaurada?.intento && !marcaRestaurada.taskId, 'la marca volvio del respaldo');
  } finally {
    await M1.matarDeVerdad();
    await M2?.matarDeVerdad();
    S.cerrar();
  }
}]);

motores.push(['MOTOR: el respaldo no avanza -> 0 pedidos y se dice; cuando vuelve, sale', async () => {
  const S = await supabaseFalso();
  const M = await arrancarMotor(S, 'm3', { esperaMs: 4000, puerto: 4533 });
  try {
    await hasta(() => S.actual, 20000, 'la primera version publicada');
    S.storageFalla = true;
    const p = piezaDe(M, 'motor3');
    const r = await pedirAlMotor(M, p);
    assert.equal(r.ok, false, JSON.stringify(r));
    assert.equal(r.codigo, 'MARCA_SIN_RESPALDO');
    assert.match(r.message, /No se pidio nada/);
    assert.equal(llegadasDe(p.etiqueta), 0, '0 pedidos');
    assert.equal(tareasDe(p.etiqueta).length, 0);
    assert.ok(!fs.existsSync(p.archivo), 'sin marca: no se pidio nada');
    S.storageFalla = false;
    const r2 = await pedirAlMotor(M, p);
    assert.equal(r2.ok, true, JSON.stringify(r2));
    assert.equal(tareasDe(p.etiqueta).length, 1);
  } finally {
    await M.matarDeVerdad();
    S.cerrar();
  }
}]);

motores.push(['MOTOR: un archivo grande subiendo no retrasa la marca ni el numero (quedan respaldados en menos de 10 s)', async () => {
  const S = await supabaseFalso();
  const M = await arrancarMotor(S, 'm4', { puerto: 4534 });
  try {
    await hasta(() => S.actual, 20000, 'la primera version publicada');
    S.retardoGrandeMs = 25000; // cada bloque grande tarda 25 s en subir
    fs.writeFileSync(path.join(M.raiz, 'temp', 'video-grande.bin'), crypto.randomBytes(12 * 1024 * 1024));
    const horaArchivo = M.datos().hora;
    const cubre = () => JSON.parse(fs.readFileSync(horaArchivo, 'utf8')).cubreDesde;
    await esperar(300);

    // (a) el numero: se escribe como lo hace kie-client y se mide cuanto tarda el respaldo en cubrirlo.
    const q = piezaDe(M, 'motor4num');
    marca.escribirMarcaAtomica(q.archivo, { taskId: 'tarea-simulada', modelo: 'nano-banana-2', huella: q.huella, creado: new Date().toISOString() });
    const escritaEn = Date.now();
    await hasta(() => cubre() > escritaEn, 12000, 'que el respaldo cubra el numero');
    const numeroMs = Date.now() - escritaEn;
    console.log(`MEDIDA motor con un archivo de 12 MB subiendo (25 s por bloque): el numero quedo cubierto por el respaldo a los ${numeroMs} ms`);
    assert.ok(numeroMs < 10000, `el numero tardo ${numeroMs} ms en quedar respaldado`);
    assert.ok(S.retardoGrandeMs > 0 && S.puts > 0);

    // (b) un pedido entero con el archivo grande todavia subiendo.
    const p = piezaDe(M, 'motor4');
    let llego = null;
    const alLlegarAntes = kie.alLlegar;
    kie.alLlegar = (req, cuerpo) => {
      if (etiquetaDe(cuerpo) === p.etiqueta) llego = Date.now();
    };
    const t0 = Date.now();
    const r = await pedirAlMotor(M, p);
    kie.alLlegar = alLlegarAntes;
    assert.equal(r.ok, true, JSON.stringify(r));
    assert.equal(llegadasDe(p.etiqueta), 1);
    console.log(`MEDIDA motor: con el archivo grande subiendo, el pedido salio ${llego - t0} ms despues de pedirlo`);
    assert.ok(llego - t0 < 10000, `el pedido salio a los ${llego - t0} ms`);
  } finally {
    S.retardoGrandeMs = 0;
    await M.matarDeVerdad();
    S.cerrar();
  }
}]);

motores.push(['MOTOR: si el guardado final falla, igual suelta el turno y sale (con codigo 1)', async () => {
  const S = await supabaseFalso();
  const M = await arrancarMotor(S, 'm5', { puerto: 4535 });
  try {
    await hasta(() => S.actual, 20000, 'la primera version publicada');
    // algo nuevo que guardar, y el almacenamiento caido
    fs.writeFileSync(path.join(M.raiz, 'temp', 'cambio.txt'), 'algo nuevo');
    S.storageFalla = true;
    const soltadosAntes = S.soltados;
    M.proc.kill('SIGTERM');
    const fin = await Promise.race([M.sale, esperar(30000).then(() => 'colgado')]);
    assert.notEqual(fin, 'colgado', 'tenia que salir');
    assert.equal(fin.codigo, 1, `sale con codigo 1 (hay: ${JSON.stringify(fin)})\n${M.texto()}`);
    assert.equal(S.soltados, soltadosAntes + 1, 'solto el turno aunque guardar fallo');
  } finally {
    await M.matarDeVerdad();
    S.cerrar();
  }
}]);

// Los cinco motores corren a la vez (cada uno con su puerto 4531-4535 y su Supabase simulado): lo que se mide es la espera
// del respaldo (5 s por vuelta), que no depende de los demas.
test('MOTOR (supervisor con Supabase simulado): hora del respaldo, muerte a la fuerza, respaldo caido, archivo grande y cierre', { skip: !MOTOR_OK, concurrency: true }, async (t) => {
  await Promise.all(motores.map(([nombre, fn]) => t.test(nombre, fn)));
});
