// grupos: nube
// T21 y T55 / NUBE-009: la nube se actualiza SOLA cuando se fusiona en main (sin botón), y nunca corta ni repite una generación pagada.
// Sin gastar nada ni tocar la nube: Supabase es un servidor local, la app del motor es de mentira (dice cuántos trabajos hay y, para los pagados, usa la
// marca de verdad de produccion/marca-pedido.js y un proveedor falso que cuenta cada pedido que recibe), y el SIGTERM con que Vercel apaga el motor
// se manda a mano. Lo que NO se prueba es a Vercel mismo (que `git.deploymentEnabled` deje compilar solo main y que mande el SIGTERM): sin verificar hasta la etapa 1.
//
//   node app/herramientas/probar-actualizar-nube.mjs
//   PRUEBA_SIN_ARREGLO=1 node app/herramientas/probar-actualizar-nube.mjs   el mismo guion contra puerta, motor y vercel.json de antes de T55: tiene que FALLAR.
//
// No lee ni crea ningún .env; las claves son falsas. Los puertos se piden al sistema.
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import os from 'node:os';
import net from 'node:net';
import path from 'node:path';
import http from 'node:http';
import crypto from 'node:crypto';
import { spawn, execFileSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const SIN_ARREGLO = process.env.PRUEBA_SIN_ARREGLO === '1';
const ANTES = '04694062163a8c8424e795c43151fba0fcba797c'; // la rama justo antes de T55 (donde la nube todavía se actualizaba con un botón)
const esperar = (ms) => new Promise((r) => setTimeout(r, ms));
async function hasta(fn, ms, que) {
  const t0 = Date.now();
  for (;;) {
    const v = await fn();
    if (v) return v;
    if (Date.now() - t0 > ms) throw new Error(`Se esperaba: ${que} (pasaron ${ms} ms)`);
    await esperar(30);
  }
}
const puertoLibre = () =>
  new Promise((ok, mal) => {
    const s = net.createServer();
    s.once('error', mal);
    s.listen(0, '127.0.0.1', () => {
      const { port } = s.address();
      s.close(() => ok(port));
    });
  });


// ---------------------------------------------------------------- el código que se prueba (nuevo, o el de antes de T55)
const tmp = fs.realpathSync(await fsp.mkdtemp(path.join(os.tmpdir(), 'kads-actualizar-')));
let DIR = RAIZ;
if (SIN_ARREGLO) {
  DIR = path.join(tmp, 'antes');
  for (const rel of ['deploy/nube/motor.mjs', 'deploy/nube/puerta.mjs', 'deploy/nube/comun.mjs', 'deploy/nube/estado.mjs', 'deploy/nube/arrancar.mjs', 'deploy/nube/pagina-estado.mjs', 'vercel.json']) {
    fs.mkdirSync(path.dirname(path.join(DIR, rel)), { recursive: true });
    fs.writeFileSync(path.join(DIR, rel), execFileSync('git', ['-C', RAIZ, 'show', `${ANTES}:${rel}`], { maxBuffer: 1 << 26 }));
  }
  fs.symlinkSync(path.join(RAIZ, 'app'), path.join(DIR, 'app'));
  console.log('*** PRUEBA_SIN_ARREGLO=1: se prueba la puerta, el motor y vercel.json de antes de T55. Lo esperado es que falle. ***');
}
if (process.env.PRUEBA_DIR) DIR = process.env.PRUEBA_DIR;
const MOTOR = path.join(DIR, 'deploy', 'nube', 'motor.mjs');
const motorMod = await import(pathToFileURL(MOTOR).href);
const { crearPuerta } = await import(pathToFileURL(path.join(DIR, 'deploy', 'nube', 'puerta.mjs')).href);
const { supabase, llave, sellar, abrir, pedirLocal } = await import(pathToFileURL(path.join(DIR, 'deploy', 'nube', 'comun.mjs')).href);

const CLAVE_HEX = crypto.createHash('sha256').update('clave-de-prueba-actualizar').digest('hex');
const KEY = llave(CLAVE_HEX);
const ORIGEN = 'https://kads-prueba.vercel.app';
process.env.KADS_SUPABASE_URL = 'https://supabase.invalid';
process.env.KADS_SUPABASE_ANON = 'anon-falsa';
const json = (b) => JSON.parse(Buffer.from(b, 'base64').toString());
// El texto de un archivo tal como lo prueba esta corrida: el de ahora, o el de antes de T55 con PRUEBA_SIN_ARREGLO=1.
const fuente = (rel) => (SIN_ARREGLO ? execFileSync('git', ['-C', RAIZ, 'show', `${ANTES}:${rel}`], { maxBuffer: 1 << 26 }).toString() : fs.readFileSync(path.join(RAIZ, rel), 'utf8'));

// ================================================================ 1) vercel.json: solo main compila

test('vercel.json: solo main compila (git.deploymentEnabled por rama), y ni «false» general ni github.enabled', () => {
  const v = JSON.parse(fs.readFileSync(path.join(DIR, 'vercel.json'), 'utf8'));
  const d = v.git?.deploymentEnabled;
  // https://vercel.com/docs/project-configuration/git-configuration#git.deploymentenabled (consultada el 15-12-2026):
  //  · un objeto de rama -> true/false; una rama que no coincide con ninguna regla compila (true por omisión);
  //  · los nombres se leen con minimatch, donde «*» NO cruza una «/» (ag/plataforma/x) y «**» sí;
  //  · «si una rama coincide con varias reglas y al menos una es true, se despliega»: main coincide con «**» y con «main» y compila.
  assert.notEqual(d, false, 'false general frenaría también a main: la nube no se actualizaría sola');
  assert.equal(typeof d, 'object', 'git.deploymentEnabled tiene que ser un mapa por rama');
  assert.equal(d.main, true, 'main compila');
  assert.equal(d['**'], false, 'las ramas con «/» (ag/…) no compilan');
  assert.equal(d['*'], false, 'ni las demás');
  assert.deepEqual(Object.entries(d).filter(([k, x]) => k !== 'main' && x !== false), [], 'ninguna otra regla enciende nada');
  assert.equal(v.github?.enabled, undefined, 'github.enabled (obsoleta) cerraría también a main');
  assert.ok(v.daemons.motor.livenessProbe && v.functions['api/puerta.mjs'], 'lo demás de vercel.json sigue');
  assert.equal(v.daemons.motor.terminationGracePeriodSeconds, 3600, 'Vercel espera hasta 60 minutos al motor que apaga');
  // La regla, aplicada a nombres reales (path.matchesGlob lee los mismos comodines que minimatch; no es el de Vercel: eso se ve en la etapa 1)
  if (typeof path.matchesGlob === 'function') {
    const compila = (rama) => {
      const reglas = Object.entries(d).filter(([k]) => path.matchesGlob(rama, k));
      return reglas.length ? reglas.some(([, x]) => x) : true;
    };
    assert.equal(compila('main'), true);
    for (const rama of ['ag/plataforma/nube-ola-1', 'ag/contexto/relevo', 'dev', 'feature/x', 'mainline', 'Main']) assert.equal(compila(rama), false, `${rama} no compila`);
  }
});

// ================================================================ 2) qué es una generación nueva

test('esGeneracionNueva: lo que arranca trabajo se frena; leer, guardar, detener y cancelar pasan', () => {
  assert.equal(typeof motorMod.esGeneracionNueva, 'function', 'motor.mjs exporta esGeneracionNueva');
  const g = motorMod.esGeneracionNueva;
  for (const [m, r] of [
    ['POST', '/api/anuncios/mi-anuncio/producir'], ['POST', '/api/anuncios/mi-anuncio/rehacer'], ['POST', '/api/anuncios/x/continuar'],
    ['POST', '/api/anuncios/x/cancion'], ['POST', '/api/cambiar'], ['POST', '/api/cambiar/x/producir'], ['POST', '/api/sketch'], ['POST', '/api/sketch/x/producir'],
    ['POST', '/api/imagen-ads'], ['POST', '/api/imagen-ads/lote1/generar'], ['POST', '/api/imagen-ads/lote1/regenerar'], ['POST', '/api/chat-imagenes/c1/mensajes'],
    ['POST', '/api/embudos/e1/generar'], ['POST', '/api/fabrica/f1/producir'], ['POST', '/api/flow/generar'], ['POST', '/api/landings/crear'],
    ['POST', '/api/anuncios/x/producir?costo=1'], ['POST', '/API/Anuncios/X/Producir/'], ['POST', '/api/investigacion/modos/competencia'],
    // (auditoría de T21) las que faltaban de las etapas 1 a 5
    ['POST', '/api/anuncios'], ['POST', '/api/anuncios/x/guion/cambios'], ['POST', '/api/anuncios/x/guion/reintentar'], ['POST', '/api/anuncios/x/cantar'],
    ['POST', '/api/anuncios/x/escalar'], ['POST', '/api/anuncios/x/reemplazo'], ['POST', '/api/anuncios/x/exportar'], ['POST', '/api/productos/p1/analizar'],
    ['POST', '/api/videos-propios'], ['POST', '/api/videos-propios/desde-salida'], ['POST', '/api/videos-propios/x/continuar'], ['POST', '/api/imagen-ads/l1/tamano'],
    ['POST', '/api/imagen-ads/l1/por-revisar/p1/recuperar'], ['POST', '/api/embudos/e1/titulos'], ['POST', '/api/oficina/chat'],
    ['POST', '/api/investigacion/modos/corrida/c1/vigilancia/ahora'], ['POST', '/mcp/clave-1'], ['PUT', '/mcp/clave-1'],
    ['POST', '/api/landings/l1/analizar'], ['POST', '/api/landings/plantillas/p1/analizar'], ['POST', '/api/landings/rapida'], ['POST', '/api/landings/reto'],
    ['POST', '/api/embudos/e1/landing'], ['POST', '/api/embudos/e1/conversacion'], ['POST', '/api/investigacion/i1/chat'], ['POST', '/api/investigacion/i1/competencia'], ['POST', '/api/ganadores/adaptar'],
  ]) assert.equal(g(m, r), true, `${m} ${r} es una generación`);
  for (const [m, r] of [
    ['GET', '/api/anuncios/x/producir'], ['GET', '/api/estado'], ['HEAD', '/api/anuncios'], ['POST', '/api/productos'], ['PUT', '/api/ajustes'],
    ['POST', '/api/anuncios/x/rehacer/cancelar'], ['POST', '/api/cambiar/x/detener'], ['POST', '/api/sketch/x/detener'], ['POST', '/api/imagen-ads/l/detener'],
    ['POST', '/api/acceso/entrar'], ['POST', '/api/acceso/salir'], ['POST', '/api/actualizar/publica'], ['POST', '/api/actualizar/cancelar'],
    ['POST', '/api/github/actualizar'], ['POST', '/api/claves'], ['POST', '/api/investigacion/modos/corrida/c1/vigilancia'],
    ['GET', '/api/anuncios'], ['POST', '/api/anuncios/x/exportar/cancelar'], ['POST', '/api/anuncios/x/guion/lineas'], ['POST', '/api/anuncios/x/eliminar'],
    ['POST', '/api/productos/p1'], ['POST', '/api/videos-propios/x/quitar'], ['POST', '/api/oficina/agentes'], ['GET', '/mcp/clave-1'],
  ]) assert.equal(g(m, r), false, `${m} ${r} NO es una generación`);
});

// ================================================================ 3) los textos y lo que ve la pantalla (sin procesos)

test('texto en singular y plural: «Falta 1 trabajo», «Faltan 2 trabajos»', () => {
  assert.equal(typeof motorMod.trabajosQueFaltan, 'function');
  assert.equal(motorMod.trabajosQueFaltan(1), 'Falta 1 trabajo');
  assert.equal(motorMod.trabajosQueFaltan(2), 'Faltan 2 trabajos');
  assert.equal(motorMod.textoEspera(1), 'Falta 1 trabajo. Kads se actualiza sola al terminar.');
  assert.equal(motorMod.textoEspera(3), 'Faltan 3 trabajos. Kads se actualiza sola al terminar.');
  assert.match(motorMod.rechazoPorEspera(1).error, /espera a que termine 1 trabajo para/);
  assert.match(motorMod.rechazoPorEspera(4).error, /espera a que terminen 4 trabajos para/);
  assert.equal(motorMod.rechazoPorEspera(4).faltan, 4);
  assert.doesNotMatch(motorMod.rechazoPorEspera(2).error, /cancel/i, 'ya no hay nada que cancelar: la nube se actualiza sola');
  // y la ventana arma el mismo texto
  const ventana = fs.readFileSync(path.join(RAIZ, 'app', 'src', 'marco', 'Actualizaciones.jsx'), 'utf8');
  assert.ok(ventana.includes("n===1?'Falta 1 trabajo':`Faltan ${n} trabajos`"), 'la ventana usa el singular correcto');
});

test('el motor ya no sabe publicar por su cuenta: sin enlace de despliegue, sin botón, sin cancelar', () => {
  const m = fuente('deploy/nube/motor.mjs');
  for (const que of [/crearActualizacion/, /publicarVersion/, /api\.vercel\.com/, /integrations\/deploy/, /ESPERA_ACTUALIZAR/, /TOPE_ACTUALIZAR_MS/, /KADS_TOPE_ENVIADA_MS/, /KADS_ACTUALIZAR_MS/, /reinicioPedido/, /process\.env\.KADS_DEPLOY_HOOK/])
    assert.doesNotMatch(m, que, `motor.mjs ya no tiene ${que}`);
  for (const nombre of ['crearActualizacion', 'publicarVersion', 'ESPERA_ACTUALIZAR', 'TOPE_ACTUALIZAR_MS', 'rechazoPorActualizando']) assert.equal(motorMod[nombre], undefined, `${nombre} ya no existe`);
  assert.equal(typeof motorMod.esGeneracionNueva, 'function');
  assert.equal(typeof motorMod.respuestaDeRechazo, 'function');
});

test('(8) /api/estado solo lleva servidor.actualizacion si la respuesta de la app es 200 y el motor está esperando sus trabajos', async () => {
  const correr = async (status, espera) => {
    const contestadas = [];
    const sb = { rpc: async (fn, a) => { if (fn === 'kads_motor_contestar') contestadas.push(abrir(a.p_sobre, KEY)); return true; } };
    const pedido = { id: crypto.randomUUID(), sobre: sellar({ ruta: '/api/estado', metodo: 'GET', headers: [] }, KEY) };
    const fetcher = async () => new Response(JSON.stringify(status === 200 ? { servidor: { ocupado: null } } : { error: 'La app falló' }), { status, headers: { 'content-type': 'application/json' } });
    await motorMod.ejecutarPedido({ pedido, sb, key: KEY, dueno: 'd', cerca: 1, estado: { guardar: async () => {} }, urlLocal: 'http://127.0.0.1:1', origen: ORIGEN, fetcher, espera });
    return { status: contestadas[0].status, cuerpo: JSON.parse(Buffer.from(contestadas[0].body, 'base64').toString()) };
  };
  const esperando = () => ({ estado: 'esperando', faltan: 3, mensaje: 'Faltan 3 trabajos. Kads se actualiza sola al terminar.', desde: new Date().toISOString() });
  const bien = await correr(200, esperando);
  assert.equal(bien.cuerpo.servidor.actualizacion.estado, 'esperando');
  assert.equal(bien.cuerpo.servidor.actualizacion.faltan, 3);
  assert.equal(bien.cuerpo.servidor.reinicioPedido, undefined, 'ya no hay «reinicio pedido»: nadie pidió nada');
  assert.equal((await correr(200, () => null)).cuerpo.servidor.actualizacion, undefined, 'sin espera no agrega nada');
  const mal = await correr(500, esperando);
  assert.equal(mal.status, 500);
  assert.deepEqual(mal.cuerpo, { error: 'La app falló' }, 'una respuesta de error pasa tal cual, sin tocarla');
  assert.equal((await correr(404, esperando)).cuerpo.servidor, undefined);
});

test('un pedido de «Actualizar» que una puerta anterior dejó en la cola ya no se ejecuta: se contesta 409 sin tocar la app', async () => {
  const contestadas = [];
  const sb = { rpc: async (fn, a) => { if (fn === 'kads_motor_contestar') contestadas.push(abrir(a.p_sobre, KEY)); return true; } };
  const pedido = { id: crypto.randomUUID(), sobre: sellar({ ruta: '/api/actualizar/publica', metodo: 'POST', headers: [], actualizar: true }, KEY) };
  let llegoALaApp = false;
  await motorMod.ejecutarPedido({ pedido, sb, key: KEY, dueno: 'd', cerca: 1, estado: { guardar: async () => {} }, urlLocal: 'http://127.0.0.1:1', origen: ORIGEN, fetcher: async () => { llegoALaApp = true; return new Response('{}'); } });
  assert.equal(llegoALaApp, false, 'el actualizador de la app nunca corre en la nube');
  assert.equal(contestadas[0].status, 409);
  assert.equal(json(contestadas[0].body).codigo, 'SE_ACTUALIZA_SOLA');
});

test('(3) los cinco trabajos que siguen después de responder cuentan para «Actualizar», solo en la nube', () => {
  const sitios = [
    ['app/server/lib/productos.js', 'enMarcha'], ['app/server/lib/anuncios-nuevos.js', 'enMarcha'], ['app/server/rutas/video-propio.js', 'enMarcha'],
    ['app/server/lib/imagen-ads/chat.js', 'pensando'], ['app/server/lib/modos-investigacion/index.js', 'enMarcha'],
  ];
  for (const [rel, mapa] of sitios) {
    const t = fuente(rel);
    assert.match(t, new RegExp(`registrarOcupado\\(\\(\\) => \\(entornoNube\\(\\)\\.nube && .*${mapa}`), `${rel} registra su mapa «${mapa}» con entornoNube().nube`);
    assert.match(t, /import \{ registrarOcupado \} from '[./]+\/(?:lib\/)?version\.js'/, `${rel} importa registrarOcupado`);
    assert.match(t, /import \{ entornoNube \} from '[./]+\/compartido\/permisos\.js'/, `${rel} importa entornoNube`);
  }
});

test('(4) contarFaltan: nombres únicos de activos, fila y procesos, más 1 si hay otro motivo; el que solo espera el plan de la IA no cuenta', async () => {
  const idx = fuente('app/server/index.js');
  assert.match(idx, /contarFaltan/, 'index.js usa contarFaltan');
  assert.match(idx, /faltan/, 'y responde `faltan`');
  const { contarFaltan } = await import(pathToFileURL(path.join(RAIZ, 'app', 'server', 'lib', 'version.js')).href);
  assert.equal(typeof contarFaltan, 'function');
  const mismo = contarFaltan({ activos: ['a1'], fila: ['a1', 'a2'], esperandoAClaude: ['a1'], procesos: { corriendo: ['a1', 'a3'] } });
  assert.deepEqual(mismo, { unicos: 3, faltan: 3 }, 'a1 en las listas cuenta una vez');
  // (cierre) solo espera la renovación del plan de la IA: no hay nada en marcha (su hora queda guardada y retomarTodo() lo retoma al arrancar)
  assert.deepEqual(contarFaltan({ activos: [], fila: [], esperandoAClaude: ['espera-plan'], procesos: { corriendo: [] } }), { unicos: 0, faltan: 0 }, 'un anuncio que solo espera el plan de la IA no retiene la actualización');
  assert.deepEqual(contarFaltan({ activos: ['a1'], fila: [], esperandoAClaude: ['espera-plan'], procesos: { corriendo: [] } }), { unicos: 1, faltan: 1 }, 'los demás siguen contando');
  // ...y se retoma solo: retomarTodo() (que la app corre al arrancar) lee la hora guardada en el paso y vuelve a ponerlo a esperar
  const cond = fuente('app/server/lib/conductor.js');
  assert.match(cond, /if \(c\.motivo === MOTIVO_CLAUDE\) \{[\s\S]{0,900}programarRetomaClaude\(c\.slug, pausa\.hasta, motor\)/, 'retomarTodo vuelve a programar la espera del plan de la IA');
  assert.match(fuente('app/server/rutas/produccion.js'), /retomarTodo\(\)/, 'y se llama al arrancar la app');
  assert.equal(contarFaltan({ activos: ['a1'], fila: [], esperandoAClaude: [], procesos: { corriendo: [] } }, 'Hay una ficha en curso').faltan, 2, 'otro motivo suma 1');
  assert.deepEqual(contarFaltan({ activos: [], fila: [], procesos: {} }, 'solo una ficha'), { unicos: 0, faltan: 1 });
  assert.deepEqual(contarFaltan({ activos: [], fila: [], esperandoAClaude: [], procesos: { corriendo: [] } }), { unicos: 0, faltan: 0 });
});

// ================================================================ 4) quién puede pedirla (la puerta)

function sbDePuerta(encolados) {
  return {
    async tabla(t) {
      if (t === 'kads_motor_lider') return [{ vence: new Date(Date.now() + 60000).toISOString(), fase: 'listo', fase_desde: new Date(Date.now() - 60000).toISOString(), fallas: 0, ultima_falla: null }];
      if (t === 'kads_motor_pedidos') return [{ estado: 'listo', respuesta: sellar({ status: 200, headers: [['content-type', 'application/json']], body: Buffer.from('{"ok":true}').toString('base64') }, KEY) }];
      return [];
    },
    async rpc(fn, args) {
      if (fn === 'kads_motor_encolar') encolados.push(abrir(args.p_sobre, KEY));
      return args?.p_id;
    },
  };
}
const fetcherDePersonas = async (url, opciones = {}) => {
  const token = String(opciones.headers?.Authorization || '').replace('Bearer ', '');
  if (url.endsWith('/auth/v1/user')) return Response.json({ id: `persona-${token}` });
  if (url.endsWith('/rpc/kads_mi_acceso')) {
    if (token === 'pendiente') return Response.json({ message: 'sin acceso' }, { status: 403 });
    return Response.json([{ rol: token === 'dueno' ? 'owner' : token === 'empleado' ? 'empleado' : 'socio', secciones: [] }]);
  }
  throw new Error(`consulta no prevista: ${url}`);
};
async function conPuerta(fn) {
  const encolados = [];
  const servidor = http.createServer(crearPuerta({ sb: sbDePuerta(encolados), key: KEY, origen: ORIGEN, fetcher: fetcherDePersonas, dormir: () => esperar(2), estaticos: path.join(tmp, 'sin-estaticos') }));
  await new Promise((r) => servidor.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${servidor.address().port}`;
  const pedir = async (ruta, { metodo = 'POST', persona = null } = {}) => {
    const r = await pedirLocal(base + ruta, { method: metodo, headers: { host: new URL(ORIGEN).host, 'x-real-ip': '198.51.100.1', ...(persona ? { cookie: `kads_sesion=${persona}` } : {}) }, signal: AbortSignal.timeout(10000) });
    return { status: r.status, cuerpo: await r.json().catch(() => null) };
  };
  try {
    return await fn(pedir, encolados);
  } finally {
    servidor.closeAllConnections?.();
    servidor.close();
  }
}

test('puerta: «Actualizar» en la nube dice 409 claro y no encola nada; los que no son el dueño siguen recibiendo 403 (y sin sesión 401)', async () => {
  await conPuerta(async (pedir, encolados) => {
    const rutas = ['/api/actualizar/publica', '/api/github/actualizar', '/api/actualizar/cancelar'];
    for (const ruta of rutas) {
      for (const persona of ['socio', 'empleado', 'pendiente']) {
        const r = await pedir(ruta, { persona });
        assert.equal(r.status, 403, `${persona} en ${ruta}`);
        assert.match(r.cuerpo.error, /Solo el administrador actualiza Kads/);
      }
      const sin = await pedir(ruta);
      assert.equal(sin.status, 401, `sin sesión en ${ruta}`);
    }
    for (const ruta of rutas) {
      const r = await pedir(ruta, { persona: 'dueno' });
      assert.equal(r.status, 409, `el dueño en ${ruta}: la nube se actualiza sola`);
      assert.equal(r.cuerpo.codigo, 'SE_ACTUALIZA_SOLA');
      assert.match(r.cuerpo.error, /se actualiza sola/);
      assert.doesNotMatch(r.cuerpo.error, /Deploy Hook|api\.vercel\.com/, 'no menciona ningún enlace de despliegue');
    }
    const zip = await pedir('/api/actualizar/zip', { persona: 'dueno' });
    assert.equal(zip.status, 409, 'las demás rutas de actualizar siguen cerradas en la nube');
    assert.match(zip.cuerpo.error, /ZIP/);
    assert.equal(encolados.length, 0, 'ni el dueño ni nadie encola un pedido de actualizar: no llega nada al motor');
    // lo demás de la puerta sigue igual: un pedido normal del dueño sí se encola, y sin ningún campo «actualizar»
    const normal = await pedir('/api/productos', { persona: 'dueno' });
    assert.equal(normal.status, 200);
    assert.equal(encolados.length, 1);
    assert.equal(encolados[0].actualizar, undefined);
  });
});

const procesos = new Set();
const bases = new Set();
process.on('exit', () => {
  for (const pid of procesos) {
    try {
      process.kill(pid, 'SIGKILL');
    } catch {
      /* ya no estaba */
    }
  }
});
async function baseFalsa({ leaseMs = 18000 } = {}) {
  const S = { dueno: null, cerca: 0, vence: 0, fase: 'apagado', faseDesde: Date.now(), fallas: 0, objeto: null, actualizado: null, objetos: new Map(), pedidos: new Map(), soltados: 0, guardados: [] };
  const iso = (t) => (t ? new Date(t).toISOString() : null);
  const servidor = http.createServer(async (req, res) => {
    const u = new URL(req.url, 'http://local');
    const trozos = [];
    for await (const b of req) trozos.push(b);
    const bytes = Buffer.concat(trozos);
    const jsn = (d, st = 200) => res.writeHead(st, { 'Content-Type': 'application/json' }).end(JSON.stringify(d));
    try {
      if (u.pathname.startsWith('/storage/v1/object/')) {
        const rel = decodeURIComponent(u.pathname.replace('/storage/v1/object/', '').replace(/^authenticated\//, ''));
        if (req.method === 'POST' && !rel.startsWith('list/')) {
          S.objetos.set(rel, bytes);
          return jsn({ Key: rel });
        }
        if (req.method === 'GET') return S.objetos.has(rel) ? res.end(S.objetos.get(rel)) : res.writeHead(404).end();
        return jsn([]);
      }
      const fn = u.pathname.split('/').at(-1);
      if (u.pathname.startsWith('/rest/v1/rpc/')) {
        const b = bytes.length ? JSON.parse(bytes) : {};
        const vigente = S.vence > Date.now();
        const suyo = b.p_dueno === S.dueno && Number(b.p_cerca) === Number(S.cerca);
        if (fn === 'kads_motor_arrendar') {
          if (S.dueno !== b.p_dueno && vigente) return jsn(null);
          S.cerca += S.dueno === b.p_dueno && vigente ? 0 : 1;
          if (b.p_dueno !== S.dueno) {
            S.fase = 'apagado';
            S.faseDesde = Date.now();
          }
          S.dueno = b.p_dueno;
          S.vence = Date.now() + leaseMs;
          return jsn(S.cerca);
        }
        if (fn === 'kads_motor_fase') {
          if (!(suyo && vigente)) return jsn(false);
          S.fase = b.p_fase;
          return jsn(true);
        }
        if (fn === 'kads_motor_soltar') {
          S.soltados++;
          S.soltadoEn = Date.now();
          if (!suyo) return jsn(false);
          S.fase = 'apagado';
          S.vence = Date.now();
          return jsn(true);
        }
        if (fn === 'kads_motor_medir') return jsn(Boolean(suyo && vigente && S.objeto));
        if (fn === 'kads_motor_tomar') {
          if (!(suyo && vigente)) return jsn([]);
          const p = [...S.pedidos.values()].find((x) => x.estado === 'pendiente');
          if (!p) return jsn([]);
          p.estado = 'trabajando';
          p.cerca = b.p_cerca;
          return jsn([{ id: p.id, sobre: p.sobre, estado: p.estado, cerca: p.cerca }]);
        }
        if (fn === 'kads_motor_contestar') {
          const p = S.pedidos.get(b.p_id);
          if (!(suyo && vigente) || !p || p.estado !== 'trabajando') return jsn(false);
          p.respuesta = b.p_sobre;
          p.estado = b.p_final ? 'listo' : 'trabajando';
          return jsn(true);
        }
        if (fn === 'kads_motor_guardar') {
          if (!(suyo && vigente)) return jsn(false);
          S.objeto = b.p_objeto;
          S.actualizado = Date.now();
          S.guardados.push(Date.now());
          return jsn(true);
        }
        return jsn(true);
      }
      const columnas = (u.searchParams.get('select') || '').split(',');
      const dar = (fila) => jsn([Object.fromEntries(columnas.filter((c) => c in fila).map((c) => [c, fila[c]]))]);
      if (fn === 'kads_motor_lider') return dar({ vence: iso(S.vence), fase: S.fase, fase_desde: iso(S.faseDesde), fallas: S.fallas, ultima_falla: null });
      if (fn === 'kads_motor_estado') return S.objeto ? dar({ objeto: S.objeto, actualizado: iso(S.actualizado), copia_externa: null, bytes_activos: null }) : jsn([]);
      if (fn === 'kads_motor_pedidos' && u.searchParams.has('cerca')) return jsn([]);
      return jsn([]);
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
  // Un pedido de la gente en la cola; devuelve la respuesta que el motor le dé (la que leería la puerta).
  S.pedir = async ({ ruta, metodo = 'GET', headers = [] }) => {
    const id = crypto.randomUUID();
    S.pedidos.set(id, { id, estado: 'pendiente', cerca: null, sobre: sellar({ ruta, metodo, headers }, KEY) });
    const p = await hasta(() => (S.pedidos.get(id).estado === 'listo' ? S.pedidos.get(id) : null), 30000, `la respuesta de ${metodo} ${ruta}`);
    const r = abrir(p.respuesta, KEY);
    const texto = Buffer.from(r.body || '', 'base64').toString();
    return { status: r.status, texto, cuerpo: texto.startsWith('{') ? JSON.parse(texto) : null };
  };
  bases.add(S);
  return S;
}
// La app del motor, de mentira. Dice cuántos trabajos hay (PRUEBA_FALTAN: un número, o «solo-ocupado» = como responde hoy la app real, sin número) más los
// pagados que tiene en marcha, contesta /api/estado y anota cada pedido que recibe. Un pedido pagado (POST /api/anuncios/pago…/producir) hace lo mismo que el motor
// de producción: escribe la MARCA de verdad (produccion/marca-pedido.js, que en la nube espera a que el respaldo la cubra), y solo entonces le pide UNA vez al proveedor
// falso; si ya hay una marca de ese pedido, queda «Por revisar» y no pide nada. El trabajo termina cuando la prueba crea el archivo PRUEBA_TERMINA.<pieza>.
const APP_FALSA = `
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
fs.writeFileSync(process.env.PRUEBA_PID, String(process.pid));
const marca = await import(process.env.PRUEBA_MARCA);
const dormir = (ms) => new Promise((r) => setTimeout(r, ms));
const enMarcha = new Set();
const archivo = () => { try { return fs.readFileSync(process.env.PRUEBA_FALTAN, 'utf8').trim(); } catch { return '0'; } };
const json = (res, status, cuerpo) => { res.writeHead(status, { 'content-type': 'application/json' }); res.end(JSON.stringify(cuerpo)); };
http.createServer(async (req, res) => {
  if (req.url.startsWith('/__kads_motor')) {
    if (req.headers['x-kads-control'] !== process.env.KADS_CONTROL_MOTOR) return res.writeHead(404).end();
    const f = archivo(), n = (f === 'solo-ocupado' ? 0 : Number(f)) + enMarcha.size;
    return res.end(JSON.stringify(f === 'solo-ocupado' && !enMarcha.size ? { ocupado: true } : { ocupado: n > 0, faltan: n }));
  }
  // el sondeo del motor «¿esta persona pasaría el ingreso y el permiso?»: como los porteros de la app, antes de cualquier ruta.
  // La cookie dice quién es: «sin-sesion» recibe 401, «sin-permiso» 403, cualquier otra pasa (204). No cuenta como un pedido de la gente.
  if (req.headers['x-kads-sondeo'] === '1') {
    fs.appendFileSync(process.env.PRUEBA_LOG + '.sondeos', req.method + ' ' + req.url + ' ' + (req.headers['x-kads-control'] === process.env.KADS_CONTROL_MOTOR ? 'con-control' : 'sin-control') + '\\n');
    res.setHeader('content-type', 'application/json');
    if (/sin-sesion/.test(req.headers.cookie || '')) return res.writeHead(401).end('{"error":"Entra con tu cuenta."}');
    if (/sin-permiso/.test(req.headers.cookie || '')) return res.writeHead(403).end('{"error":"Tu cuenta no tiene acceso a esto."}');
    return res.writeHead(204).end();
  }
  fs.appendFileSync(process.env.PRUEBA_LOG, req.method + ' ' + req.url + '\\n');
  const pago = req.method === 'POST' && req.url.match(/^\\/api\\/anuncios\\/(pago[^/?]*)\\/producir/);
  if (pago) {
    const pieza = pago[1], destino = path.join('temp', pieza, 'pieza.png'), laMarca = destino + '.kie-pendiente.json';
    fs.mkdirSync(path.dirname(destino), { recursive: true });
    try { await marca.anotarIntento({ archivo: laMarca, huella: 'h-' + pieza, modelo: 'falso' }); }
    catch (e) { return json(res, 409, { codigo: e.codigo, porRevisar: Boolean(e.porRevisar), noSeCobro: Boolean(e.noSeCobro) }); }
    enMarcha.add(pieza);
    await fetch(process.env.PRUEBA_PROVEEDOR + '/crear?pieza=' + pieza, { method: 'POST' }); // el pedido que se cobra
    (async () => {
      while (!fs.existsSync(process.env.PRUEBA_TERMINA + '.' + pieza)) await dormir(100);
      fs.writeFileSync(destino, 'imagen');
      marca.borrarMarca(laMarca);
      enMarcha.delete(pieza);
    })();
    return json(res, 200, { ok: true, empezo: pieza });
  }
  // un guardado que tarda (no es una generación): termina de escribir su archivo después de PRUEBA_LENTO_MS
  if (req.method === 'POST' && req.url === '/api/productos/lento') {
    await dormir(Number(process.env.PRUEBA_LENTO_MS || 3000));
    fs.mkdirSync('temp', { recursive: true });
    fs.writeFileSync(path.join('temp', 'lento.txt'), 'guardado a tiempo');
    return json(res, 200, { ok: true });
  }
  if (req.url.startsWith('/prueba/existe')) {
    const f = new URL(req.url, 'http://x').searchParams.get('f');
    return json(res, 200, { existe: fs.existsSync(f), marca: fs.existsSync(f + '.kie-pendiente.json') });
  }
  res.setHeader('content-type', 'application/json');
  res.end(req.url === '/api/estado' ? JSON.stringify({ servidor: { ocupado: null } }) : '{"ok":true}');
}).listen(Number(process.env.PUERTO), '127.0.0.1');
`;
// El proveedor falso (kie.ai de mentira): cuenta cada pedido que se cobra. Si salen dos de la misma pieza, se pagó dos veces.
async function proveedorFalso() {
  const P = { pedidos: [] };
  const servidor = http.createServer((req, res) => {
    const u = new URL(req.url, 'http://x');
    if (req.method === 'POST' && u.pathname === '/crear') P.pedidos.push(u.searchParams.get('pieza'));
    res.writeHead(200, { 'content-type': 'application/json' }).end('{"ok":true}');
  });
  await new Promise((r) => servidor.listen(0, '127.0.0.1', r));
  P.url = `http://127.0.0.1:${servidor.address().port}`;
  P.cuantos = (pieza) => P.pedidos.filter((x) => x === pieza).length;
  P.cerrar = () => {
    servidor.closeAllConnections?.();
    servidor.close();
  };
  bases.add(P);
  return P;
}
after(() => {
  for (const S of bases) S.cerrar();
  for (const pid of procesos) {
    try {
      process.kill(pid, 'SIGKILL');
    } catch {
      /* ya no estaba */
    }
  }
  fs.rmSync(tmp, { recursive: true, force: true }); // la carpeta temporal del sistema de esta corrida
});
let contador = 0;
const MARCA = pathToFileURL(path.join(RAIZ, 'produccion', 'marca-pedido.js')).href;
async function arrancarMotor(S, { faltan = '0', mismoDirectorio = null, proveedor = null, entorno = {} } = {}) {
  const nombre = mismoDirectorio || `m${++contador}`;
  const base = path.join(tmp, nombre);
  const raiz = path.join(base, 'kads');
  const hogar = path.join(base, 'hogar');
  await fsp.mkdir(path.join(raiz, 'temp'), { recursive: true });
  await fsp.mkdir(path.join(raiz, 'app', 'server'), { recursive: true });
  await fsp.mkdir(hogar, { recursive: true });
  await fsp.writeFile(path.join(raiz, 'app', 'server', 'index.js'), APP_FALSA);
  await fsp.writeFile(path.join(raiz, 'temp', 'dato.txt'), 'datos del usuario '.repeat(100));
  const archivos = { faltan: path.join(base, 'faltan.txt'), log: path.join(base, 'app.log'), termina: path.join(base, 'termina'), pid: path.join(base, 'app.pid') };
  fs.writeFileSync(archivos.faltan, String(faltan));
  const puerto = await puertoLibre();
  const puertoVida = await puertoLibre();
  const proc = spawn(process.execPath, [MOTOR], {
    env: {
      PATH: process.env.PATH, HOME: hogar, TMPDIR: process.env.TMPDIR,
      KADS_SUPABASE_URL: S.url, KADS_SUPABASE_SERVICE_ROLE: 'servicio-falso', KADS_SUPABASE_ANON: 'anon-falso',
      KADS_CIFRADO: CLAVE_HEX, KADS_URL_PUBLICA: ORIGEN, KADS_RAIZ: raiz, KADS_HOME: hogar,
      PUERTO: String(puerto), KADS_PUERTO_VIDA: String(puertoVida), KADS_VIDA_MS: '5000',
      ...entorno,
      PRUEBA_PID: archivos.pid, PRUEBA_FALTAN: archivos.faltan, PRUEBA_LOG: archivos.log, PRUEBA_TERMINA: archivos.termina, PRUEBA_MARCA: MARCA, PRUEBA_PROVEEDOR: proveedor?.url || 'http://127.0.0.1:9',
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  procesos.add(proc.pid);
  let texto = '';
  proc.stdout.on('data', (d) => (texto += d));
  proc.stderr.on('data', (d) => (texto += d));
  const sale = new Promise((r) => proc.once('exit', (codigo, senal) => r({ codigo, senal })));
  const leer = (f) => (fs.existsSync(f) ? fs.readFileSync(f, 'utf8').split('\n').filter(Boolean) : []);
  const M = {
    proc, sale, texto: () => texto, puertoVida, raiz,
    faltan: (n) => fs.writeFileSync(archivos.faltan, String(n)),
    termina: (pieza) => fs.writeFileSync(`${archivos.termina}.${pieza}`, 'listo'),
    golpesApp: (patron) => leer(archivos.log).filter((l) => patron.test(l)).length,
    sondeos: () => leer(`${archivos.log}.sondeos`),
    vida: () => fetch(`http://127.0.0.1:${puertoVida}/vida`, { signal: AbortSignal.timeout(1500) }).then((r) => r.status, () => 'sin-respuesta'),
    pidApp: () => Number(fs.existsSync(archivos.pid) ? fs.readFileSync(archivos.pid, 'utf8') : 0) || 0,
    // SIGTERM, como lo manda Vercel al motor viejo cuando entra una versión nueva
    apagar: () => proc.kill('SIGTERM'),
    saleEn: async (ms, que = 'que el motor salga') => {
      const fin = await Promise.race([sale, new Promise((r) => setTimeout(r, ms, 'colgado').unref())]);
      assert.notEqual(fin, 'colgado', `${que}: ${texto}`);
      return fin;
    },
  };
  await hasta(() => (proc.exitCode !== null ? Promise.reject(new Error(`el motor salió: ${texto}`)) : S.fase === 'listo' && S.dueno), 60000, 'que el motor quede listo');
  return M;
}
async function matar(M) {
  for (const pid of [M.proc.pid, M.pidApp()]) {
    try {
      if (pid) process.kill(pid, 'SIGKILL');
    } catch {
      /* ya no estaba */
    }
  }
  await M.sale;
}
const POST = (ruta, extra = {}) => ({ ruta, metodo: 'POST', ...extra });
const existe = (S, rel) => S.pedir({ ruta: `/prueba/existe?f=${encodeURIComponent(rel)}` }).then((r) => r.cuerpo);

// ================================================================ 5) el motor de verdad (procesos): Vercel lo apaga con SIGTERM cuando entra una versión nueva

test('MOTOR: con trabajos en marcha sigue esperando; rechaza SOLO generaciones nuevas (409, con cuántos faltan) y deja leer, guardar y cancelar; al terminar sale en orden', async () => {
  const S = await baseFalsa();
  const M = await arrancarMotor(S, { faltan: 2 });
  try {
    assert.equal((await S.pedir({ ruta: '/api/estado' })).cuerpo.servidor.actualizacion, undefined, 'antes del SIGTERM no hay aviso');
    M.apagar();
    // la pantalla lo ve en /api/estado
    const est = await hasta(async () => {
      const e = await S.pedir({ ruta: '/api/estado' });
      return e.cuerpo?.servidor?.actualizacion?.faltan === 2 ? e : null;
    }, 15000, 'el aviso de espera en /api/estado');
    const a = est.cuerpo.servidor.actualizacion;
    assert.equal(a.estado, 'esperando');
    assert.match(a.mensaje, /^Faltan 2 trabajos\. Kads se actualiza sola al terminar\.$/);
    assert.equal(est.cuerpo.servidor.reinicioPedido, undefined, 'ya no hay «reinicio pedido»: nadie lo pidió');
    // una generación nueva: 409 con el número, y la app NO la recibe
    const antes = M.golpesApp(/producir/);
    const no = await S.pedir(POST('/api/anuncios/otro/producir'));
    assert.equal(no.status, 409);
    assert.equal(no.cuerpo.codigo, 'ACTUALIZACION_EN_ESPERA');
    assert.equal(no.cuerpo.faltan, 2);
    assert.match(no.cuerpo.error, /espera a que terminen 2 trabajos/);
    assert.doesNotMatch(no.cuerpo.error, /cancel/i);
    assert.equal(M.golpesApp(/producir/), antes, 'la generación rechazada nunca llegó a la app');
    // leer, guardar y cancelar pasan (los tres llegan a la app)
    assert.equal((await S.pedir({ ruta: '/api/anuncios' })).status, 200, 'leer pasa');
    assert.equal((await S.pedir(POST('/api/productos'))).status, 200, 'guardar pasa');
    assert.equal((await S.pedir({ ruta: '/api/ajustes', metodo: 'PUT' })).status, 200, 'guardar (PUT) pasa');
    assert.equal((await S.pedir(POST('/api/anuncios/x/rehacer/cancelar'))).status, 200, 'cancelar pasa');
    assert.equal(M.golpesApp(/^POST \/api\/productos/), 1);
    assert.equal(M.golpesApp(/rehacer\/cancelar/), 1);
    assert.equal(M.proc.exitCode, null, 'sigue esperando: no se apagó con trabajos en marcha');
    assert.equal(await M.vida(), 200, 'y sigue vivo para Vercel');
    // el número baja solo (singular)
    M.faltan(1);
    const uno = await hasta(async () => {
      const e = await S.pedir({ ruta: '/api/estado' });
      return e.cuerpo?.servidor?.actualizacion?.faltan === 1 ? e : null;
    }, 15000, 'que baje a 1');
    assert.match(uno.cuerpo.servidor.actualizacion.mensaje, /^Falta 1 trabajo\. Kads se actualiza sola al terminar\.$/);
    assert.match((await S.pedir(POST('/api/anuncios/otro/producir'))).cuerpo.error, /espera a que termine 1 trabajo para/);
    // terminan los trabajos: guarda, suelta el turno y sale con 0
    M.faltan(0);
    const fin = await M.saleEn(40000, 'que salga al terminar los trabajos');
    assert.equal(fin.codigo, 0, 'salió en orden');
    assert.ok(S.soltados >= 1, 'soltó el turno');
  } finally {
    await matar(M);
  }
});

test('MOTOR: la app que solo dice «ocupado» (sin número) cuenta como 1 trabajo; y sin trabajos se apaga de una vez', async () => {
  const S = await baseFalsa();
  const M = await arrancarMotor(S, { faltan: 'solo-ocupado' });
  try {
    M.apagar();
    const e = await hasta(async () => {
      const r = await S.pedir({ ruta: '/api/estado' });
      return r.cuerpo?.servidor?.actualizacion ? r : null;
    }, 15000, 'el aviso');
    assert.equal(e.cuerpo.servidor.actualizacion.faltan, 1, 'sin número, al menos 1');
    assert.equal(M.proc.exitCode, null);
    M.faltan(0);
    assert.equal((await M.saleEn(40000)).codigo, 0);
  } finally {
    await matar(M);
  }
  const S2 = await baseFalsa();
  const M2 = await arrancarMotor(S2, { faltan: 0 });
  try {
    M2.apagar();
    const fin = await M2.saleEn(20000, 'que sin trabajos se apague sin esperar');
    assert.equal(fin.codigo, 0);
    assert.ok(S2.soltados >= 1);
  } finally {
    await matar(M2);
  }
});

test('MOTOR: el rechazo no se adelanta al permiso: sin sesión o permiso recibe su 401 o 403 (sin el número); quien sí, el 409', async () => {
  const S = await baseFalsa();
  const M = await arrancarMotor(S, { faltan: 3 });
  try {
    M.apagar();
    await hasta(async () => (await S.pedir({ ruta: '/api/estado' })).cuerpo?.servidor?.actualizacion?.faltan === 3, 15000, 'que empiece a esperar');
    const sin = await S.pedir(POST('/api/anuncios/a/producir', { headers: [['cookie', 'kads=sin-sesion']] }));
    assert.equal(sin.status, 401, sin.texto);
    assert.ok(!/trabajo|faltan|3/.test(sin.texto.replace('Entra con tu cuenta.', '')), `no dice cuántos faltan: ${sin.texto}`);
    const perm = await S.pedir(POST('/api/anuncios/a/producir', { headers: [['cookie', 'kads=sin-permiso']] }));
    assert.equal(perm.status, 403, perm.texto);
    assert.ok(!/trabajo|faltan|3/.test(perm.texto.replace('Tu cuenta no tiene acceso a esto.', '')));
    const ok = await S.pedir(POST('/api/anuncios/a/producir', { headers: [['cookie', 'kads=buena']] }));
    assert.equal(ok.status, 409, ok.texto);
    assert.equal(ok.cuerpo.codigo, 'ACTUALIZACION_EN_ESPERA');
    assert.equal(ok.cuerpo.faltan, 3);
    assert.equal(M.golpesApp(/producir/), 0, 'ninguna llegó como pedido de verdad a la app: solo sondeos');
    const sondeos = M.sondeos();
    assert.ok(sondeos.length >= 3 && sondeos.every((l) => /con-control$/.test(l)), `los tres se sondearon con el código de control: ${JSON.stringify(sondeos)}`);
  } finally {
    await matar(M);
  }
});

// ---------------------------------------------------------------- un trabajo pagado en marcha cuando llega la versión nueva: UN solo pedido al proveedor

/** Arranca un motor, le pide un trabajo pagado y comprueba que ya se pidió una vez (con su marca respaldada en la nube). */
async function conPagoEnMarcha(pieza, opciones = {}) {
  const S = await baseFalsa();
  const P = await proveedorFalso();
  const A = await arrancarMotor(S, { proveedor: P, ...opciones });
  const r = await S.pedir(POST(`/api/anuncios/${pieza}/producir`));
  assert.equal(r.status, 200, r.texto);
  assert.equal(P.cuantos(pieza), 1, 'el proveedor recibió el pedido una vez');
  assert.equal((await existe(S, `temp/${pieza}/pieza.png`)).marca, true, 'la marca del pedido está en el disco del motor');
  return { S, P, A };
}

test('(criterio 3) versión nueva con un trabajo pagado en marcha, y TERMINA: el motor viejo lo espera, lo guarda, y el nuevo no lo pide otra vez', async () => {
  const { S, P, A } = await conPagoEnMarcha('pago-uno');
  let B = null;
  try {
    A.apagar();
    const est = await hasta(async () => {
      const e = await S.pedir({ ruta: '/api/estado' });
      return e.cuerpo?.servidor?.actualizacion?.faltan === 1 ? e : null;
    }, 15000, 'que diga que falta 1 trabajo');
    assert.match(est.cuerpo.servidor.actualizacion.mensaje, /^Falta 1 trabajo\./);
    const no = await S.pedir(POST('/api/anuncios/otro/producir'));
    assert.equal(no.status, 409);
    assert.equal(no.cuerpo.faltan, 1);
    await esperar(2500);
    assert.equal(A.proc.exitCode, null, 'el motor viejo sigue esperando el trabajo pagado');
    assert.equal(P.pedidos.length, 1);
    A.termina('pago-uno'); // el proveedor entrega: el trabajo termina
    const fin = await A.saleEn(40000, 'que salga al terminar el trabajo pagado');
    assert.equal(fin.codigo, 0, 'salió en orden');
    // el motor nuevo (otro disco: lo restaura del respaldo): la pieza terminada está y ya no queda marca
    B = await arrancarMotor(S, { proveedor: P });
    const e = await existe(S, 'temp/pago-uno/pieza.png');
    assert.deepEqual({ existe: e.existe, marca: e.marca }, { existe: true, marca: false }, 'el resultado quedó guardado y la marca ya no está');
    assert.equal((await S.pedir(POST('/api/anuncios/otro/producir'))).status, 200, 'el motor nuevo no hereda la espera: acepta generaciones');
    await esperar(600);
    assert.deepEqual(P.pedidos, ['pago-uno'], 'exactamente UN pedido al proveedor en todo el cambio de versión');
  } finally {
    await matar(A);
    if (B) await matar(B);
  }
});

test('(criterio 3) versión nueva con un trabajo pagado que NO termina en el plazo (aquí 1,5 s, en la nube 59 minutos): queda «Por revisar» y nunca se pide dos veces', async () => {
  const { S, P, A } = await conPagoEnMarcha('pago-dos', { entorno: { KADS_TOPE_ESPERA_MS: '1500' } });
  let B = null;
  try {
    A.apagar();
    const fin = await A.saleEn(40000, 'que salga al acabarse el plazo');
    assert.equal(fin.codigo, 0, 'guardó todo y soltó el turno aunque el trabajo no terminó');
    assert.ok(S.soltados >= 1);
    B = await arrancarMotor(S, { proveedor: P });
    const e = await existe(S, 'temp/pago-dos/pieza.png');
    assert.deepEqual({ existe: e.existe, marca: e.marca }, { existe: false, marca: true }, 'la marca del pedido viajó en el respaldo; la imagen no existe');
    // el motor nuevo (o quien lo intente de nuevo) no puede pedirla otra vez
    const otra = await S.pedir(POST('/api/anuncios/pago-dos/producir'));
    assert.equal(otra.status, 409, otra.texto);
    assert.equal(otra.cuerpo.codigo, 'POR_REVISAR');
    assert.equal(otra.cuerpo.porRevisar, true);
    await esperar(600);
    assert.deepEqual(P.pedidos, ['pago-dos'], 'exactamente UN pedido al proveedor: nada se cobró dos veces');
  } finally {
    await matar(A);
    if (B) await matar(B);
  }
});

test('(criterio 3) el motor muere de golpe (sin SIGTERM) con un trabajo pagado en marcha: el motor nuevo lo deja «Por revisar» y no lo pide otra vez', async () => {
  const { S, P, A } = await conPagoEnMarcha('pago-tres');
  let B = null;
  try {
    await matar(A); // SIGKILL al motor y a su app: no guarda nada más
    B = await arrancarMotor(S, { proveedor: P }); // espera el turno (18 s del arriendo) y restaura lo último respaldado
    const otra = await S.pedir(POST('/api/anuncios/pago-tres/producir'));
    assert.equal(otra.status, 409, otra.texto);
    assert.equal(otra.cuerpo.codigo, 'POR_REVISAR');
    await esperar(600);
    assert.deepEqual(P.pedidos, ['pago-tres'], 'exactamente UN pedido al proveedor');
  } finally {
    await matar(A);
    if (B) await matar(B);
  }
});

// ---------------------------------------------------------------- al acabarse la espera, ningún guardado aceptado se pierde

test('(criterio 5) al acabarse la espera cierra TODA escritura (503), espera la que iba en camino, la guarda y solo entonces suelta el turno', async () => {
  const S = await baseFalsa();
  const M = await arrancarMotor(S, { faltan: 1, entorno: { KADS_TOPE_ESPERA_MS: '1500', PRUEBA_LENTO_MS: '6000' } });
  let B = null;
  try {
    const lenta = S.pedir(POST('/api/productos/lento')); // un guardado ya aceptado que todavía no termina
    await hasta(() => M.golpesApp(/productos\/lento/) >= 1, 15000, 'que la app reciba el guardado lento');
    M.apagar();
    // mientras espera sus trabajos todavía acepta guardar; pasado el plazo, ninguna escritura entra
    const cerrada = await hasta(async () => {
      const r = await S.pedir(POST('/api/productos/otra'));
      return r.status === 503 ? r : null;
    }, 20000, 'que se cierren las escrituras');
    assert.equal(cerrada.cuerpo.codigo, 'ACTUALIZANDO');
    assert.match(cerrada.cuerpo.error, /cambiando a la versión nueva/);
    assert.equal(M.proc.exitCode, null, 'sigue esperando al guardado que iba en camino');
    const aceptadas = M.golpesApp(/^POST \/api\/productos\/otra/);
    for (let i = 0; i < 3; i++) assert.equal((await S.pedir(POST('/api/productos/otra'))).status, 503, 'ya cerrado: ninguna entra');
    assert.equal((await S.pedir(POST('/api/anuncios/x/rehacer/cancelar'))).status, 503, 'ni siquiera cancelar: toda escritura');
    assert.equal(M.golpesApp(/^POST \/api\/productos\/otra/), aceptadas, 'lo rechazado nunca llegó a la app');
    assert.equal((await S.pedir({ ruta: '/api/anuncios' })).status, 200, 'leer sigue pasando mientras tanto');
    assert.equal((await lenta).status, 200, 'el guardado que ya estaba aceptado termina bien');
    const fin = await M.saleEn(40000);
    assert.equal(fin.codigo, 0);
    // lo aceptado quedó en el guardado final, y el turno se soltó DESPUÉS de ese guardado
    const escrito = fs.statSync(path.join(M.raiz, 'temp', 'lento.txt')).mtimeMs;
    assert.ok(S.guardados.at(-1) >= escrito, 'el último guardado es posterior al archivo que se escribió en vuelo');
    assert.ok(S.soltadoEn >= S.guardados.at(-1), 'el turno se soltó después del último guardado');
    B = await arrancarMotor(S);
    assert.equal((await existe(S, 'temp/lento.txt')).existe, true, 'el motor nuevo (otro disco) restauró el guardado');
  } finally {
    await matar(M);
    if (B) await matar(B);
  }
});

test('(revisión T55) guardados sin parar no retienen el motor: sin trabajos cierra las escrituras, y las reabre si un guardado en vuelo arrancó un trabajo', async () => {
  const S = await baseFalsa();
  const M = await arrancarMotor(S, { faltan: 1, entorno: { PRUEBA_LENTO_MS: '4000' } });
  let seguir = true;
  const estados = [];
  // tres personas guardando sin pausa, y siempre un guardado largo encima del otro
  const guardando = [0, 1, 2].map(async (i) => {
    while (seguir) {
      const r = await S.pedir(POST(i ? '/api/productos/otra' : '/api/productos/lento')).catch(() => null);
      if (r) estados.push(r.status);
      if (!r || r.status === 503) await new Promise((l) => setTimeout(l, 100));
    }
  });
  try {
    await hasta(() => M.golpesApp(/productos\/lento/) >= 1, 15000, 'que la app reciba un guardado');
    M.apagar();
    await hasta(() => estados.filter((s) => s === 200).length >= 3, 20000, 'que siga aceptando guardados mientras hay un trabajo');
    M.faltan(0);
    await hasta(() => estados.includes(503), 20000, 'que sin trabajos cierre las escrituras');
    M.faltan(1); // el guardado que iba en camino arrancó un trabajo
    estados.length = 0;
    await hasta(() => estados.includes(200), 20000, 'que vuelva a aceptar guardados');
    assert.equal(M.proc.exitCode, null, 'y que espere ese trabajo');
    M.faltan(0);
    assert.equal((await M.saleEn(30000, 'que se apague aunque sigan guardando')).codigo, 0);
  } finally {
    seguir = false;
    await matar(M);
    await Promise.race([Promise.all(guardando), new Promise((l) => setTimeout(l, 5000))]);
  }
});

// ================================================================ 6) (cierre) el rechazo por espera no se adelanta al permiso

test('(cierre 4) respuestaDeRechazo: pregunta a la app con el sondeo y solo entonces dice el número; sin sesión o permiso, lo que diga la app', async () => {
  assert.equal(typeof motorMod.respuestaDeRechazo, 'function', 'motor.mjs exporta respuestaDeRechazo');
  const entrada = { ruta: '/api/anuncios/x/producir', metodo: 'POST', headers: [['cookie', 'kads=ok'], ['x-kads-sondeo', '1'], ['x-kads-control', 'robado']], ip: '198.51.100.9' };
  const rechazo = { codigo: 'ACTUALIZACION_EN_ESPERA', error: 'Kads está esperando a que terminen 2 trabajos para actualizarse.', faltan: 2 };
  const CONTROL = 'c'.repeat(64);
  const visto = [];
  const con = (respuesta) => async (url, o) => {
    visto.push({ url: String(url), metodo: o.method, headers: o.headers, cuerpo: o.body });
    if (respuesta instanceof Error) throw respuesta;
    return respuesta;
  };
  const dato = (r) => ({ status: r.status, texto: Buffer.from(r.body || '', 'base64').toString() });
  const base = { entrada, rechazo, origen: ORIGEN, urlLocal: 'http://127.0.0.1:1', control: CONTROL };
  // la app dice 204 (pasa sus porteros): ahora sí, el 409 con el número
  let r = dato(await motorMod.respuestaDeRechazo({ ...base, fetcher: con(new Response(null, { status: 204 })) }));
  assert.equal(r.status, 409);
  assert.match(r.texto, /esperando a que terminen 2 trabajos/);
  assert.equal(visto[0].url, 'http://127.0.0.1:1/api/anuncios/x/producir', 'la misma ruta');
  assert.equal(visto[0].metodo, 'POST', 'el mismo método');
  assert.equal(visto[0].headers.get('x-kads-sondeo'), '1');
  assert.equal(visto[0].headers.get('x-kads-control'), CONTROL, 'el código es el del arranque, no el que trajera el pedido');
  assert.equal(visto[0].headers.get('cookie'), 'kads=ok', 'con las mismas cookies de la persona');
  assert.equal(visto[0].cuerpo, undefined, 'sin cuerpo: no hace nada');
  // sin sesión o sin permiso: su 401 o 403, sin el número
  for (const [st, msg] of [[401, 'Entra con tu cuenta.'], [403, 'Tu cuenta no tiene acceso a esto.']]) {
    r = dato(await motorMod.respuestaDeRechazo({ ...base, fetcher: con(new Response(JSON.stringify({ error: msg }), { status: st, headers: { 'content-type': 'application/json' } })) }));
    assert.equal(r.status, st);
    assert.equal(JSON.parse(r.texto).error, msg);
    assert.ok(!/trabajo|faltan|2/.test(r.texto.replace(msg, '')), 'sin el número de trabajos');
  }
  // la app no contesta: no se puede comprobar; 503 corto, sin el número
  r = dato(await motorMod.respuestaDeRechazo({ ...base, fetcher: con(new TypeError('fetch failed')) }));
  assert.equal(r.status, 503);
  assert.ok(!/trabajos|faltan/.test(r.texto) && !/\b2\b/.test(r.texto), 'sin el número');
  // una ruta rara no se sondea
  r = dato(await motorMod.respuestaDeRechazo({ ...base, entrada: { ...entrada, ruta: 'http://otro-sitio/x' }, fetcher: con(new Response(null, { status: 204 })) }));
  assert.equal(r.status, 503);
});

test('(cierre 4) un pedido normal nunca lleva «x-kads-sondeo» ni un código de control puesto por quien lo manda', async () => {
  let cabeceras = null;
  const sb = { rpc: async () => true };
  const pedido = { id: crypto.randomUUID(), sobre: sellar({ ruta: '/api/anuncios/x/producir', metodo: 'POST', headers: [['x-kads-sondeo', '1'], ['x-kads-control', 'robado'], ['cookie', 'a=b']] }, KEY) };
  const fetcher = async (u, o) => { cabeceras = o.headers; return new Response('{"ok":true}', { headers: { 'content-type': 'application/json' } }); };
  await motorMod.ejecutarPedido({ pedido, sb, key: KEY, dueno: 'd', cerca: 1, estado: { guardar: async () => {} }, urlLocal: 'http://127.0.0.1:1', origen: ORIGEN, fetcher, control: 'c'.repeat(64) });
  assert.ok(cabeceras, 'llegó a la app');
  assert.equal(cabeceras.get('x-kads-sondeo'), null, 'el sondeo no se cuela en un pedido de verdad');
  assert.equal(cabeceras.get('x-kads-control'), null);
  assert.equal(cabeceras.get('cookie'), 'a=b');
});

test('(cierre 4) la app: el sondeo va después de los porteros y antes de las rutas, y solo con el código de control', () => {
  const idx = fuente('app/server/index.js');
  const iPortero = idx.indexOf('app.use(porteroAcciones);');
  const iSondeo = idx.indexOf("req.headers['x-kads-sondeo'] === '1' && esControlDelMotor(req) ? res.status(204)");
  const iRutas = idx.indexOf('const cargadas = [];');
  assert.ok(iPortero > 0 && iSondeo > iPortero && iRutas > iSondeo, 'orden: porteroAcciones, sondeo, rutas');
  assert.match(idx, /function esControlDelMotor\(req\)[\s\S]*timingSafeEqual/, 'compara el código con timingSafeEqual');
});

// ================================================================ 5) (ronda 3) todos los trabajos de fondo cuentan

// Los módulos de app/server que guardan un mapa o conjunto de «trabajos en marcha» tienen que registrarse con registrarOcupado (solo en la
// nube) o estar aquí, con la razón de por qué NO hace falta. Si alguien agrega un mapa nuevo de trabajos y no hace ninguna de las dos cosas,
// esta prueba falla: así «Actualizar» y el apagado nunca ven «libre» con un trabajo de las etapas 1 a 5 corriendo.
const EXCEPCIONES = {
  'app/server/lib/conductor.js:activos': 'es la cola de producción: /__kads_motor ya la cuenta con estadoDeLaFila().activos (index.js, contarFaltan)',
  'app/server/lib/procesos.js:corriendo': 'los procesos de montaje y exportación: /__kads_motor ya los cuenta con estadoDeLaFila().procesos.corriendo',
  'app/server/lib/familias/imagen-ads.js:lotesEnMarcha': 'un lote de imágenes corre dentro del conductor (su slug está en activos) y se borra en el finally de la corrida',
  'app/server/lib/colas.js:kieEnCurso': 'solo reparte cuántos pedidos a kie le tocan a cada proceso; el trabajo mismo ya está en procesos/conductor',
  'app/server/lib/codex.js:sesionesCodex': 'las sesiones de ChatGPT también están en ia/fila.js (registrarActiva), que sí se registra',
  'app/server/lib/modos-investigacion/aislada.js:activas': 'carpetas aisladas de una sesión de IA: la sesión misma está en ia/fila.js, que sí se registra',
  'app/server/lib/guardado.js:ocupado': 'no es un trabajo: marca «no archives este anuncio» con la hora; se vence solo a los 30 minutos',
  'app/server/lib/anuncios-github.js:importando': 'bajar un anuncio de GitHub: sin costo y sin IA; si se corta, se vuelve a pedir y retoma (si ya está, no baja nada)',
  'app/server/lib/anuncios-github.js:armando': 'arma con ffmpeg un video de referencia desde un anuncio bajado de GitHub: sin costo, escribe a un archivo .parcial y lo renombra; si se corta, se vuelve a armar',
  'app/server/lib/meta-biblioteca.js:enCurso': 'una consulta corta, sin costo, que guarda su respuesta en caché; si se corta, se repite sola',
  'app/server/lib/solicitudes.js:enCurso': 'el aviso de «alguien pidió acceso»: dura un instante y no cobra; no debe frenar una actualización',
  'app/server/rutas/seguimiento.js:enCurso': 'el pincel que sigue una zona: lo espera quien pidió en la misma petición, dura segundos y no cobra',
  'app/server/rutas/editor.js:vigilando': 'un intervalo que mira el conductor (ya contado en activos): nunca termina solo mientras haya anuncios y marcarlo dejaría la nube «ocupada» para siempre',
  'app/server/rutas/editor.js:vigilandoCola': 'un intervalo que espera su turno para arrancar (el trabajo todavía no empezó): marcarlo dejaría la nube «ocupada» sin que haya nada corriendo',
};
// Registros que ya existían antes de T21 y valen también en la Mac (no llevan entornoNube): no se tocan.
const REGISTROS_DE_SIEMPRE = new Set(['app/server/lib/landings/index.js', 'app/server/lib/shopify/trabajos.js', 'app/server/lib/embudo/index.js', 'app/server/lib/cambiar.js', 'app/server/lib/sketch.js']);
const MAPA_DE_TRABAJOS = /^(?:export )?(?:const|let)\s+([A-Za-z_$][\w$]*)\s*=\s*new (?:Map|Set)\(/gm;
const NOMBRE_DE_TRABAJO = /(marcha|curso|activ|trabaj|pensando|corriendo|analizando|generando|rehaciendo|reabriendo|exportando|vigilando|conversando|importando|armando|transcribiendo|ocupad|sesiones|mockup|escribiendo|produciendo|procesando|descargando|subiendo|preparando|ejecutando)/i;

/** Los mapas de trabajos de un módulo que no se registran ni están en la lista de excepciones. */
function sinContar(rel, texto) {
  const registros = [...texto.matchAll(/registrarOcupado\(([\s\S]*?)\);?\s*(?:\n|$)/g)].map((m) => m[1]);
  const falta = [];
  for (const m of texto.matchAll(MAPA_DE_TRABAJOS)) {
    const nombre = m[1];
    if (!NOMBRE_DE_TRABAJO.test(nombre) || nombre === nombre.toUpperCase()) continue; // (las CONSTANTES EN MAYÚSCULAS son listas fijas, no trabajos)
    if (EXCEPCIONES[`${rel}:${nombre}`]) continue;
    if (registros.some((r) => new RegExp(`\\b${nombre}\\b`).test(r))) continue;
    falta.push(nombre);
  }
  return falta;
}
function archivosDelServidor() {
  if (SIN_ARREGLO) {
    return execFileSync('git', ['-C', RAIZ, 'ls-tree', '-r', '--name-only', ANTES, '--', 'app/server'], { maxBuffer: 1 << 26 }).toString().split('\n').filter((f) => f.endsWith('.js') && !/\/(?:pruebas|node_modules)\//.test(f));
  }
  const salida = [];
  const ver = (d) => {
    for (const e of fs.readdirSync(path.join(RAIZ, d), { withFileTypes: true })) {
      const rel = `${d}/${e.name}`;
      if (e.isDirectory()) {
        if (e.name !== 'node_modules' && e.name !== 'pruebas') ver(rel);
      } else if (e.name.endsWith('.js')) salida.push(rel);
    }
  };
  ver('app/server');
  return salida;
}

test('(ronda 3) el revisor de trabajos de fondo: encuentra un mapa sin contar y respeta registros y excepciones', () => {
  assert.deepEqual(sinContar('x.js', "const enMarcha = new Map();\n"), ['enMarcha'], 'un mapa de trabajos sin registro se señala');
  assert.deepEqual(sinContar('x.js', "const enMarcha = new Map();\nregistrarOcupado(() => (enMarcha.size ? 'x' : null));\n"), [], 'registrado: bien');
  assert.deepEqual(sinContar('x.js', "const enMarcha = new Map();\nconst otro = new Set();\nregistrarOcupado(() => (otro.size ? 'x' : null));\n"), ['enMarcha'], 'registrar OTRO mapa no cubre este');
  assert.deepEqual(sinContar('x.js', "const catalogo = new Map();\nconst vistos = new Set();\n"), [], 'un mapa que no es de trabajos no cuenta');
  assert.deepEqual(sinContar('app/server/rutas/editor.js', "const vigilando = new Map();\n"), [], 'una excepción escrita con su razón se respeta');
  for (const [k, razon] of Object.entries(EXCEPCIONES)) assert.ok(razon.length > 25, `${k}: la excepción lleva su razón`);
});

test('(ronda 3) cada mapa de trabajos de app/server se registra o tiene su excepción con razón; y ninguna excepción quedó vieja', () => {
  const archivos = archivosDelServidor();
  assert.ok(archivos.length > 100, 'se revisó todo app/server');
  const sueltos = [];
  const vistos = new Set();
  for (const rel of archivos) {
    const t = fuente(rel);
    for (const m of t.matchAll(MAPA_DE_TRABAJOS)) vistos.add(`${rel}:${m[1]}`);
    for (const nombre of sinContar(rel, t)) sueltos.push(`${rel}: «${nombre}»`);
  }
  assert.deepEqual(sueltos, [], `estos mapas de trabajos en marcha no se registran con registrarOcupado ni están en EXCEPCIONES:\n  ${sueltos.join('\n  ')}`);
  if (!SIN_ARREGLO) for (const k of Object.keys(EXCEPCIONES)) assert.ok(vistos.has(k), `la excepción ${k} ya no existe en el código: quítala`);
});

test('(ronda 3) todo registro nuevo cuenta solo en la nube (entornoNube().nube); la Mac no cambia', () => {
  const malos = [];
  let nuevos = 0;
  for (const rel of archivosDelServidor()) {
    if (rel === 'app/server/lib/version.js' || REGISTROS_DE_SIEMPRE.has(rel)) continue;
    const t = fuente(rel);
    for (const m of t.matchAll(/registrarOcupado\(([\s\S]*?)\);?\s*(?:\n|$)/g)) {
      nuevos++;
      if (!/entornoNube\(\)\.nube/.test(m[1])) malos.push(rel);
    }
  }
  assert.deepEqual(malos, [], 'estos registros no miran entornoNube().nube');
  assert.ok(nuevos >= 17, `se encontraron ${nuevos} registros nuevos (se esperaban al menos 17)`);
});

// ---------------------------------------------------------------- el caso real: la app de verdad, en modo nube y modo prueba, con un lote de imágenes en marcha

const hayFfmpeg = (() => {
  try {
    execFileSync('ffmpeg', ['-version'], { stdio: 'ignore' });
    return true;
  } catch {
    return false;
  }
})();

test('REAL: la app en modo nube y modo prueba con un lote de imágenes corriendo: /__kads_motor dice ocupado con faltan 1, y 0 al terminar', { skip: !hayFfmpeg && 'hace falta ffmpeg' }, async () => {
  // Todo en una carpeta temporal del sistema (nunca en temp/ del repositorio), con el código copiado como hace probar-automaticas-nube.mjs.
  const CAJA = fs.realpathSync(await fsp.mkdtemp(path.join(os.tmpdir(), 'kads-actualizar-real-')));
  const raiz = path.join(CAJA, 'raiz');
  await fsp.mkdir(path.join(raiz, 'app'), { recursive: true });
  for (const rel of ['app/server', 'app/compartido', 'app/inicio', 'app/herramientas', 'app/package.json', 'produccion', 'package.json', 'VERSION', 'CAMBIOS.md', 'deploy']) {
    if (fs.existsSync(path.join(RAIZ, rel))) fs.cpSync(path.join(RAIZ, rel), path.join(raiz, rel), { recursive: true, filter: (o) => !/node_modules/.test(o) });
  }
  for (const rel of ['app/node_modules', 'app/dist', 'app/plantillas-referencia', 'app/public', '.claude', 'remotion', 'recursos', 'extension-chrome', 'diseno']) {
    if (fs.existsSync(path.join(RAIZ, rel)) && !fs.existsSync(path.join(raiz, rel))) fs.symlinkSync(path.join(RAIZ, rel), path.join(raiz, rel));
  }
  for (const d of ['temp', 'output', 'mis_archivos']) fs.mkdirSync(path.join(raiz, d), { recursive: true });
  if (SIN_ARREGLO) {
    // el servidor de antes de T21: no sabe decir cuántos faltan
    for (const rel of ['app/server/index.js', 'app/server/lib/version.js']) fs.writeFileSync(path.join(raiz, rel), execFileSync('git', ['-C', RAIZ, 'show', `${ANTES}:${rel}`], { maxBuffer: 1 << 26 }));
  }
  const { iniciar } = await import(pathToFileURL(path.join(RAIZ, 'produccion', 'pruebas', 'kie-simulado.js')).href);
  const sim = await iniciar({ escala: 0.03, semilla: 7 }); // kie.ai de mentira, local: no se paga ni se llama a nadie
  const puerto = await puertoLibre();
  const CONTROL = crypto.randomBytes(32).toString('hex');
  const HORA = path.join(CAJA, 'respaldo-hora.json');
  fs.writeFileSync(HORA, JSON.stringify({ cubreDesde: 4e12 })); // el respaldo de la nube «ya cubre todo»: la generación no espera
  const env = { ...process.env };
  for (const k of Object.keys(env)) if (/^(ANTHROPIC_|CLAUDE_CODE_OAUTH|KIE_|ELEVENLABS_|APIFY_|META_|TELEGRAM_|OPENAI_|CODEX_|KADS_|GMAIL_|ANUNCIOS_|VERCEL|FALSO_)/i.test(k) || /^(https?|all|no)_proxy$/i.test(k) || /^NODE_USE_ENV_PROXY$/i.test(k)) delete env[k];
  Object.assign(env, {
    PUERTO: String(puerto), KADS_NUBE: '1', KADS_CONTROL_MOTOR: CONTROL, KADS_RESPALDO_HORA: HORA, KADS_ENV_PRUEBA: path.join(CAJA, 'env-vacio'),
    ANUNCIOS_MODO_PRUEBA: '1', ANUNCIOS_PRUEBA_LIMPIO: '1', ANUNCIOS_SIN_GUARDADO: '1', ANUNCIOS_CLAUDE_BIN: path.join(raiz, 'app', 'server', 'claude', 'pruebas', 'claude-falso.js'),
    AIA_MOTOR: 'claude', OFICINA_SIN_SEGUIMIENTO: '1', ANUNCIOS_SIN_CALENTAR_PLANTILLAS: '1', NO_PROXY: '127.0.0.1,localhost', no_proxy: '127.0.0.1,localhost',
    KIE_BASE_URL: sim.url, KIE_BASE_ARCHIVOS_URL: sim.url, KIE_API_KEY: 'clave-falsa-de-prueba-0000', ELEVENLABS_API_KEY: 'clave-falsa-de-prueba-0000',
  });
  fs.writeFileSync(env.KADS_ENV_PRUEBA, '');
  const logRuta = path.join(CAJA, 'app.log');
  const salida = fs.openSync(logRuta, 'w');
  const app = spawn(process.execPath, ['server/index.js'], { cwd: path.join(raiz, 'app'), env, stdio: ['ignore', salida, salida], detached: true });
  const base = `http://127.0.0.1:${puerto}`;
  const log = () => (fs.existsSync(logRuta) ? fs.readFileSync(logRuta, 'utf8').slice(-3000) : '');
  const pedir = async (ruta, json) => {
    const r = await fetch(base + ruta, { method: json !== undefined ? 'POST' : 'GET', headers: { Accept: 'application/json', Origin: base, ...(json !== undefined ? { 'Content-Type': 'application/json' } : {}) }, body: json !== undefined ? JSON.stringify(json) : undefined, signal: AbortSignal.timeout(30000) });
    const tipo = r.headers.get('content-type') || '';
    return { st: r.status, datos: tipo.includes('json') ? await r.json().catch(() => null) : null };
  };
  const motor = async () => {
    const r = await fetch(`${base}/__kads_motor`, { headers: { 'x-kads-control': CONTROL }, signal: AbortSignal.timeout(5000) });
    return { st: r.status, ...(await r.json().catch(() => ({}))) };
  };
  try {
    await hasta(async () => {
      try {
        return (await pedir('/api/estilos')).st === 200;
      } catch {
        return false;
      }
    }, 60000, 'que la app de prueba arranque').catch((e) => {
      throw new Error(`${e.message}\n${log()}`);
    });
    // sin control, ni se entera: el candado de /__kads_motor sigue puesto
    assert.notEqual((await fetch(`${base}/__kads_motor`)).status, 200, '/__kads_motor sin el código de control no contesta');
    const antes = await motor();
    assert.deepEqual({ ocupado: antes.ocupado, faltan: antes.faltan }, { ocupado: false, faltan: 0 }, 'sin trabajos: libre');

    const foto = path.join(CAJA, 'producto.png');
    execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', '-f', 'lavfi', '-i', 'color=c=0xcc3355:s=640x640', '-frames:v', '1', foto], { stdio: 'ignore' });
    // Las imágenes de referencia de las estructuras ya están en disco: sin ellas la app intenta bajarlas de un proveedor real.
    const dirEstructuras = path.join(RAIZ, '.claude', 'skills', 'anuncios-imagen-ads', 'estructuras');
    for (const n of fs.readdirSync(dirEstructuras).filter((x) => x.endsWith('.json'))) {
      const { referencia } = JSON.parse(fs.readFileSync(path.join(dirEstructuras, n), 'utf8'));
      const destino = path.resolve(raiz, String(referencia || ''));
      if (!referencia || !destino.startsWith(path.join(raiz, 'mis_archivos') + path.sep)) continue;
      fs.mkdirSync(path.dirname(destino), { recursive: true });
      fs.copyFileSync(foto, destino);
    }
    const prod = await pedir('/api/productos', { nombre: 'Producto de la prueba de actualizar', tipo: 'fisico', descripcion: 'Un producto de prueba.' });
    assert.ok([200, 201].includes(prod.st), JSON.stringify(prod.datos));
    const idProd = prod.datos.id;
    const sub = await fetch(`${base}/api/productos/${idProd}/fotos/1`, { method: 'PUT', headers: { 'Content-Type': 'image/png', Origin: base }, body: fs.readFileSync(foto) });
    assert.ok(sub.status < 300, `sube la foto del producto (${sub.status})`);
    const opciones = (await pedir('/api/imagen-ads/opciones')).datos;
    const porImagen = opciones?.costo?.dolaresPorImagen || 0;
    const crear = await pedir('/api/imagen-ads', { productoId: idProd, fotoProducto: 1, datos: { nombre: 'Prueba', pais: 'Colombia', idioma: 'es' }, formatos: ['1:1'], logo: null, usarInvestigacion: false, cantidad: 1, modo: 'nuevos' });
    assert.ok(crear.st < 300, JSON.stringify(crear.datos));
    const lote = crear.datos.lote;
    assert.ok(lote, 'se creó el lote');
    assert.deepEqual({ ocupado: (await motor()).ocupado }, { ocupado: false }, 'un lote creado pero sin generar todavía no es trabajo en marcha');

    const gen = await pedir(`/api/imagen-ads/${lote}/generar`, { costoMaximoConfirmado: Math.round(porImagen * 1 * 100) / 100 });
    assert.ok(gen.st < 300, JSON.stringify(gen.datos));
    // mientras corre: ocupado con faltan 1 (y nunca 2 por un mismo lote)
    const vistos = [];
    const quieto = (d) => d?.conductor?.estado === 'listo' || d?.conductor?.estado === 'error';
    let terminado = false;
    let ultimaVista = 0;
    const inicioLote = Date.now();
    // 8 minutos: la fila de la IA de mentira y kie simulado tardan entre 1,5 y 4 minutos según lo ocupada que esté la computadora (sin causa fija: no hay otra espera dentro)
    const hasta1 = Date.now() + 480000;
    while (Date.now() < hasta1) {
      const m = await motor();
      vistos.push(m);
      const v = (await pedir(`/api/imagen-ads/${lote}`)).datos;
      if (process.env.PRUEBA_VER && Date.now() - ultimaVista > 5000) {
        ultimaVista = Date.now();
        console.log(`  [${Math.round((Date.now() - inicioLote) / 1000)} s] ${JSON.stringify(v?.conductor?.pasos?.map((x) => `${x.id}:${x.estado}`) || v?.conductor?.estado)} paso=${v?.conductor?.paso}`);
      }
      if (quieto(v)) {
        terminado = v.conductor.estado;
        break;
      }
      await esperar(150);
    }
    assert.equal(terminado, 'listo', `el lote terminó bien (${terminado})\n${log()}`);
    const corriendo = vistos.filter((m) => m.ocupado);
    assert.ok(corriendo.length > 0, `se vio «ocupado» mientras el lote corría (${vistos.length} lecturas)`);
    assert.equal(corriendo[0].faltan, 1, 'mientras corre dice que falta 1 trabajo');
    assert.ok(corriendo.every((m) => m.faltan === 1), `un solo lote cuenta una sola vez: ${JSON.stringify([...new Set(corriendo.map((m) => m.faltan))])}`);
    // al terminar: libre otra vez (no queda ningún mapa colgado)
    const despues = await hasta(async () => {
      const m = await motor();
      return m.ocupado === false ? m : null;
    }, 20000, 'que la app vuelva a decir «libre» al terminar el lote');
    assert.equal(despues.faltan, 0);
    await esperar(1500);
    assert.deepEqual(await motor().then((m) => ({ ocupado: m.ocupado, faltan: m.faltan })), { ocupado: false, faltan: 0 }, 'y se queda libre');
    console.log(`  (lote real: ${vistos.length} lecturas, ${corriendo.length} con ocupado, faltan visto: ${[...new Set(corriendo.map((m) => m.faltan))]})`);
  } finally {
    try {
      process.kill(-app.pid, 'SIGTERM');
    } catch {
      /* ya no estaba */
    }
    await esperar(800);
    try {
      process.kill(-app.pid, 'SIGKILL');
    } catch {
      /* ya no estaba */
    }
    await sim.cerrar?.();
    fs.rmSync(CAJA, { recursive: true, force: true });
  }
});
