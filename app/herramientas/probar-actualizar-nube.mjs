// grupos: nube
// T21 / NUBE-009: la nube se actualiza solo cuando se pide, y nunca corta una generación pagada.
// Sin gastar nada ni tocar la nube: Supabase es un servidor local, la app del motor es de mentira (dice cuántos trabajos hay), y el enlace de
// despliegue de Vercel NO se llama: un módulo de prueba intercepta cualquier pedido a api.vercel.com y solo lo anota. Lo que NO se prueba es a
// Vercel mismo (que `git.deploymentEnabled:false` apague los despliegues automáticos y que el enlace funcione así: etapa 1).
//
//   node app/herramientas/probar-actualizar-nube.mjs
//   PRUEBA_SIN_ARREGLO=1 node app/herramientas/probar-actualizar-nube.mjs   el mismo guion contra puerta, motor y vercel.json de antes de T21: tiene que FALLAR.
//
// No lee ni crea ningún .env; las claves y el enlace son falsos. Los puertos se piden al sistema.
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
const ANTES = '8861b478890d826810dfd1902f5624008a458f37'; // la rama justo antes de T21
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

// ---------------------------------------------------------------- el código que se prueba (nuevo, o el de antes de T21)
const tmp = fs.realpathSync(await fsp.mkdtemp(path.join(os.tmpdir(), 'kads-actualizar-')));
let DIR = RAIZ;
if (SIN_ARREGLO) {
  DIR = path.join(tmp, 'antes');
  for (const rel of ['deploy/nube/motor.mjs', 'deploy/nube/puerta.mjs', 'deploy/nube/comun.mjs', 'deploy/nube/estado.mjs', 'deploy/nube/arrancar.mjs', 'deploy/nube/pagina-estado.mjs', 'vercel.json']) {
    fs.mkdirSync(path.dirname(path.join(DIR, rel)), { recursive: true });
    fs.writeFileSync(path.join(DIR, rel), execFileSync('git', ['-C', RAIZ, 'show', `${ANTES}:${rel}`], { maxBuffer: 1 << 26 }));
  }
  fs.symlinkSync(path.join(RAIZ, 'app'), path.join(DIR, 'app'));
  console.log('*** PRUEBA_SIN_ARREGLO=1: se prueba la puerta, el motor y vercel.json de antes de T21. Lo esperado es que falle. ***');
}
if (process.env.PRUEBA_DIR) DIR = process.env.PRUEBA_DIR;
const MOTOR = path.join(DIR, 'deploy', 'nube', 'motor.mjs');
const motorMod = await import(pathToFileURL(MOTOR).href);
const { crearPuerta } = await import(pathToFileURL(path.join(DIR, 'deploy', 'nube', 'puerta.mjs')).href);
const { supabase, llave, sellar, abrir, pedirLocal } = await import(pathToFileURL(path.join(DIR, 'deploy', 'nube', 'comun.mjs')).href);

const CLAVE_HEX = crypto.createHash('sha256').update('clave-de-prueba-actualizar').digest('hex');
const KEY = llave(CLAVE_HEX);
const ORIGEN = 'https://kads-prueba.vercel.app';
const SECRETO = 'SECRETO-DEL-ENLACE-DE-PRUEBA';
const ENLACE = `https://api.vercel.com/v1/integrations/deploy/prj_PRUEBA/${SECRETO}`;
process.env.KADS_SUPABASE_URL = 'https://supabase.invalid';
process.env.KADS_SUPABASE_ANON = 'anon-falsa';
const json = (b) => JSON.parse(Buffer.from(b, 'base64').toString());
// El texto de un archivo tal como lo prueba esta corrida: el de ahora, o el de antes de T21 con PRUEBA_SIN_ARREGLO=1.
const fuente = (rel) => (SIN_ARREGLO ? execFileSync('git', ['-C', RAIZ, 'show', `${ANTES}:${rel}`], { maxBuffer: 1 << 26 }).toString() : fs.readFileSync(path.join(RAIZ, rel), 'utf8'));

// ================================================================ 1) vercel.json y la documentación

test('vercel.json apaga los despliegues automáticos (git.deploymentEnabled:false) y no usa github.enabled', () => {
  const v = JSON.parse(fs.readFileSync(path.join(DIR, 'vercel.json'), 'utf8'));
  // https://vercel.com/docs/project-configuration/git-configuration#git.deploymentenabled : `false` apaga los de todas las ramas.
  // `github.enabled:false` (obsoleta) NO sirve: https://vercel.com/docs/deploy-hooks dice que con ella los Deploy Hooks tampoco se disparan.
  assert.deepEqual(v.git, { deploymentEnabled: false }, 'falta git.deploymentEnabled:false');
  assert.equal(v.github?.enabled, undefined, 'github.enabled:false cerraría también el enlace de despliegue');
  assert.ok(v.daemons.motor.livenessProbe && v.functions['api/puerta.mjs'], 'lo demás de vercel.json sigue');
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

// ================================================================ 3) el estado de «Actualizar» (sin procesos)

function crear({ trabajos = 2, publicar, ...resto } = {}) {
  const X = { trabajos, publicadas: 0, cuentas: 0, contarFalla: false };
  X.publicar = publicar || (async () => ({ ok: true, mensaje: 'publicada', reinicia: true }));
  const a = motorMod.crearActualizacion({
    contar: async () => {
      X.cuentas++;
      if (X.contarFalla) throw new Error('sin respuesta');
      return X.trabajos;
    },
    publicar: async () => {
      X.publicadas++;
      return X.publicar();
    },
    cadaMs: 15,
    ...resto,
  });
  X.a = a;
  return X;
}

test('pedir con trabajos en marcha: 202, dice cuántos faltan, rechaza generaciones nuevas y publica UNA vez al terminar', async () => {
  assert.equal(typeof motorMod.crearActualizacion, 'function', 'motor.mjs exporta crearActualizacion');
  const X = crear({ trabajos: 2 });
  const r = await X.a.pedir();
  assert.equal(r.status, 202);
  assert.equal(r.cuerpo.ok, true);
  assert.equal(r.cuerpo.esperando, 2);
  assert.match(r.cuerpo.mensaje, /^Faltan 2 trabajos\. Kads se actualiza sola al terminar\.$/, 'el texto de EXPERIENCE.md');
  assert.equal(X.publicadas, 0, 'no publica con trabajos en marcha');
  assert.equal(X.a.estado().estado, 'esperando');
  assert.equal(X.a.estado().faltan, 2);
  // una generación nueva se rechaza y dice por qué
  const no = X.a.rechaza('POST', '/api/anuncios/otro/producir');
  assert.equal(no.codigo, 'ACTUALIZACION_EN_ESPERA');
  assert.match(no.error, /esperando a que terminen 2 trabajos/);
  assert.match(no.error, /no acepta generaciones nuevas/);
  assert.equal(no.faltan, 2);
  // lecturas y guardados siguen
  for (const [m, ruta] of [['GET', '/api/anuncios'], ['POST', '/api/productos'], ['PUT', '/api/ajustes'], ['POST', '/api/anuncios/x/rehacer/cancelar']]) assert.equal(X.a.rechaza(m, ruta), null, `${m} ${ruta} pasa`);
  // baja el número
  X.trabajos = 1;
  await hasta(() => X.a.estado()?.faltan === 1, 2000, 'que baje a 1');
  assert.match(X.a.estado().mensaje, /^Falta 1 trabajo\. Kads se actualiza sola al terminar\.$/, 'singular: «Falta 1 trabajo»');
  assert.match(X.a.rechaza('POST', '/api/anuncios/otro/producir').error, /esperando a que termine 1 trabajo\b/, 'singular también en el rechazo');
  assert.equal(X.publicadas, 0);
  // termina el último: publica sola, una vez
  X.trabajos = 0;
  await hasta(() => X.publicadas >= 1, 2000, 'que publique al terminar');
  await esperar(80);
  assert.equal(X.publicadas, 1, 'publica una sola vez');
  assert.equal(X.a.estado().estado, 'enviada', 'ya no espera: espera al motor nuevo');
  // ya publicada (el enlace aceptó): sigue sin aceptar generaciones, con su texto propio, hasta el relevo o el tope
  const ya = X.a.rechaza('POST', '/api/anuncios/otro/producir');
  assert.equal(ya.codigo, 'ACTUALIZANDO');
  assert.match(ya.error, /^Kads se está actualizando/);
  assert.equal(X.a.rechaza('GET', '/api/anuncios'), null, 'leer sigue pasando');
  assert.equal(X.a.rechaza('POST', '/api/productos'), null, 'guardar sigue pasando');
});

test('texto en singular y plural: «Falta 1 trabajo», «Faltan 2 trabajos»', () => {
  assert.equal(typeof motorMod.trabajosQueFaltan, 'function');
  assert.equal(motorMod.trabajosQueFaltan(1), 'Falta 1 trabajo');
  assert.equal(motorMod.trabajosQueFaltan(2), 'Faltan 2 trabajos');
  assert.equal(motorMod.textoEspera(1), 'Falta 1 trabajo. Kads se actualiza sola al terminar.');
  assert.equal(motorMod.textoEspera(3), 'Faltan 3 trabajos. Kads se actualiza sola al terminar.');
  assert.match(motorMod.rechazoPorEspera(1).error, /esperando a que termine 1 trabajo para/);
  assert.match(motorMod.rechazoPorEspera(4).error, /esperando a que terminen 4 trabajos para/);
  // y la ventana arma el mismo texto
  const ventana = fs.readFileSync(path.join(RAIZ, 'app', 'src', 'marco', 'Actualizaciones.jsx'), 'utf8');
  assert.ok(ventana.includes("n===1?'Falta 1 trabajo':`Faltan ${n} trabajos`"), 'la ventana usa el singular correcto');
});

test('sin trabajos en marcha publica de una vez (200)', async () => {
  const X = crear({ trabajos: 0 });
  const r = await X.a.pedir();
  assert.equal(r.status, 200);
  assert.equal(r.cuerpo.ok, true);
  assert.equal(X.publicadas, 1);
  assert.equal(X.a.estado().estado, 'enviada');
});

test('cancelar: vuelve a aceptar generaciones y no publica aunque los trabajos terminen después', async () => {
  const X = crear({ trabajos: 3 });
  assert.equal((await X.a.pedir()).status, 202);
  assert.ok(X.a.rechaza('POST', '/api/anuncios/x/producir'));
  const c = await X.a.cancelar();
  assert.equal(c.status, 200);
  assert.equal(c.cuerpo.cancelada, true);
  assert.match(c.cuerpo.mensaje, /Cancelaste la actualización/);
  assert.equal(X.a.rechaza('POST', '/api/anuncios/x/producir'), null, 'acepta generaciones otra vez');
  assert.equal(X.a.estado(), null);
  X.trabajos = 0;
  await esperar(120);
  assert.equal(X.publicadas, 0, 'nunca publicó');
  // cancelar sin nada esperando es inofensivo (el segundo clic, otra pestaña)
  const otra = await X.a.cancelar();
  assert.equal(otra.status, 200);
  assert.equal(otra.cuerpo.cancelada, false);
});

test('el enlace de despliegue falla: lo dice, deja de esperar, acepta generaciones y se puede pedir otra vez', async () => {
  for (const codigo of ['ENLACE_SIN_RESPUESTA', 'ENLACE_RECHAZADO', 'SIN_ENLACE', 'SIN_GUARDAR']) {
    const X = crear({ trabajos: 1, publicar: async () => ({ ok: false, codigo, mensaje: `falló ${codigo}` }) });
    assert.equal((await X.a.pedir()).status, 202);
    X.trabajos = 0;
    await hasta(() => X.a.estado()?.estado === 'fallo', 2000, `el aviso de ${codigo}`);
    const e = X.a.estado();
    assert.equal(e.codigo, codigo);
    assert.equal(e.mensaje, `falló ${codigo}`);
    assert.equal(X.a.rechaza('POST', '/api/anuncios/x/producir'), null, 'sigue funcionando: acepta generaciones');
    const publicadas = X.publicadas;
    await esperar(100);
    assert.equal(X.publicadas, publicadas, 'no insiste solo (no repite el enlace en bucle)');
    // volver a pedir limpia el aviso
    X.publicar = async () => ({ ok: true });
    assert.equal((await X.a.pedir()).status, 200);
    assert.equal(X.a.estado().estado, 'enviada');
  }
});

test('el enlace falla al pedir sin trabajos: 409 con el motivo, y también si publicar lanza una excepción', async () => {
  const X = crear({ trabajos: 0, publicar: async () => ({ ok: false, codigo: 'ENLACE_RECHAZADO', mensaje: 'Vercel no aceptó la actualización.' }) });
  const r = await X.a.pedir();
  assert.equal(r.status, 409);
  assert.equal(r.cuerpo.ok, false);
  assert.equal(r.cuerpo.mensaje, 'Vercel no aceptó la actualización.');
  assert.equal(X.a.estado(), null, 'no queda esperando');
  const Y = crear({ trabajos: 0, publicar: async () => { throw new Error(`explotó con ${SECRETO}`); } });
  const q = await Y.a.pedir();
  assert.equal(q.status, 409);
  assert.ok(!JSON.stringify(q).includes(SECRETO), 'ninguna excepción se copia a la respuesta');
  assert.equal(Y.a.rechaza('POST', '/api/anuncios/x/producir'), null);
});

test('doble clic y dos pestañas: un solo pedido, una sola espera, una sola publicación', async () => {
  // con trabajos: las dos reciben 202 y solo hay UNA espera
  const X = crear({ trabajos: 1 });
  const [a, b] = await Promise.all([X.a.pedir(), X.a.pedir()]);
  assert.equal(a.status, 202);
  assert.equal(b.status, 202);
  const c = await X.a.pedir();
  assert.equal(c.status, 202);
  assert.equal(c.cuerpo.yaEsperaba, true);
  X.trabajos = 0;
  await hasta(() => X.publicadas >= 1, 2000, 'que publique');
  await esperar(100);
  assert.equal(X.publicadas, 1, 'tres pedidos, una publicación');
  // sin trabajos: dos pedidos a la vez publican una sola vez y los dos ven lo mismo
  let n = 0;
  const Y = crear({ trabajos: 0, publicar: async () => { n++; await esperar(150); return { ok: true, reinicia: true }; } });
  const [p, q] = await Promise.all([Y.a.pedir(), Y.a.pedir()]);
  assert.equal(n, 1, 'una publicación');
  assert.equal(p.status, 200);
  assert.equal(q.status, 200);
  // y la cancelación a medias de la publicación no la corta
  const Z = crear({ trabajos: 0, publicar: async () => { await esperar(60); return { ok: true }; } });
  const larga = Z.a.pedir();
  await esperar(15);
  const cancel = await Z.a.cancelar();
  assert.equal(cancel.status, 409, 'ya salió hacia Vercel: no se puede cancelar');
  assert.equal((await larga).status, 200);
});

test('ya publicada (el enlace aceptó): pedir otra vez dice «en curso» y no espera ni vuelve a publicar', async () => {
  const X = crear({ trabajos: 0 });
  assert.equal((await X.a.pedir()).status, 200);
  const otra = await X.a.pedir();
  assert.equal(otra.status, 409);
  assert.equal(otra.cuerpo.codigo, 'EN_CURSO');
  assert.equal(X.publicadas, 1);
  assert.equal((await X.a.cancelar()).status, 409, 'tampoco se cancela lo que ya salió');
  assert.equal(X.a.enviada(), true);
  assert.equal(X.a.estado().estado, 'enviada');
});

test('(1) tope de 20 minutos desde que el enlace aceptó: vuelve a aceptar generaciones, dice que la versión no llegó y se puede pedir otra vez', async () => {
  let t = 5_000_000;
  const X = crear({ trabajos: 0, ahora: () => t });
  assert.equal((await X.a.pedir()).status, 200);
  t += 19 * 60000 + 59000;
  assert.equal(X.a.enviada(), true, 'a los 19 min 59 s todavía espera al motor nuevo');
  assert.equal(X.a.rechaza('POST', '/api/anuncios/x/producir').codigo, 'ACTUALIZANDO');
  t += 2000;
  assert.equal(X.a.enviada(), false, 'a los 20 minutos se da por perdida');
  assert.equal(X.a.rechaza('POST', '/api/anuncios/x/producir'), null, 'acepta generaciones otra vez');
  const e = X.a.estado();
  assert.equal(e.estado, 'fallo');
  assert.equal(e.codigo, 'VERSION_NO_LLEGO');
  assert.match(e.mensaje, /Vercel recibió el pedido de actualizar, pero la versión nueva no llegó/);
  assert.match(e.mensaje, /Revisa el despliegue/);
  // la ventana se puede cerrar y volver a pedir: ya no dice «en curso»
  const otra = await X.a.pedir();
  assert.equal(otra.status, 200);
  assert.equal(X.publicadas, 2);
  assert.equal(X.a.enviada(), true, 'la segunda publicación vuelve a esperar al motor nuevo');
});

test('(6) cancelar durante la primera cuenta cancela de verdad: nunca publica después de haber dicho que no había nada', async () => {
  let suelta;
  const X = crear({ trabajos: 0 });
  X.a = motorMod.crearActualizacion({
    contar: () => new Promise((r) => { suelta = () => r(0); }),
    publicar: async () => { X.publicadas++; return { ok: true }; },
    cadaMs: 15,
  });
  const pedido = X.a.pedir();
  await esperar(20);
  const c = await X.a.cancelar();
  assert.equal(c.status, 200);
  assert.equal(c.cuerpo.cancelada, true, 'había un pedido en marcha: se cancela');
  suelta();
  const r = await pedido;
  assert.equal(r.status, 409);
  assert.equal(r.cuerpo.codigo, 'CANCELADA');
  await esperar(120);
  assert.equal(X.publicadas, 0, 'cancelado: no publicó');
  assert.equal(X.a.rechaza('POST', '/api/anuncios/x/producir'), null);
  assert.equal(X.a.estado(), null);
  // sin pedido en marcha, cancelar sigue diciendo que no había nada
  assert.equal((await X.a.cancelar()).cuerpo.cancelada, false);
});

test('(5) se vuelve a contar después de guardar y antes de llamar al enlace', async () => {
  assert.equal(typeof motorMod.publicarVersion, 'function', 'motor.mjs exporta publicarVersion');
  const enlace = `https://api.vercel.com/v1/integrations/deploy/prj_PRUEBA/${SECRETO}`;
  let llamadas = 0, cuentas = 0, vaciadas = 0;
  const fetcher = async () => { llamadas++; return new Response('{}', { status: 201 }); };
  // empieza algo mientras se guarda: la segunda cuenta ya dice 1
  const r = await motorMod.publicarVersion({ contar: async () => (++cuentas === 1 ? 0 : 1), vaciar: async () => { vaciadas++; }, enlace, fetcher });
  assert.equal(r.ok, false);
  assert.equal(r.codigo, 'OCUPADO');
  assert.equal(cuentas, 2, 'contó antes y después de guardar');
  assert.equal(vaciadas, 1);
  assert.equal(llamadas, 0, 'no llamó al enlace');
  // con todo libre: dos cuentas, un guardado, una llamada
  cuentas = 0; vaciadas = 0;
  const ok = await motorMod.publicarVersion({ contar: async () => (cuentas++, 0), vaciar: async () => { vaciadas++; }, enlace, fetcher });
  assert.equal(ok.ok, true);
  assert.equal(llamadas, 1);
  assert.equal(cuentas, 2);
  assert.ok(!JSON.stringify(ok).includes(SECRETO));
  // si la cuenta no contesta (null) no publica
  const nulo = await motorMod.publicarVersion({ contar: async () => null, vaciar: async () => {}, enlace, fetcher });
  assert.equal(nulo.codigo, 'OCUPADO');
  assert.equal(llamadas, 1);
});

test('(8) /api/estado solo lleva servidor.actualizacion si la respuesta de la app es 200', async () => {
  const X = crear({ trabajos: 3 });
  assert.equal((await X.a.pedir()).status, 202);
  const correr = async (status) => {
    const contestadas = [];
    const sb = { rpc: async (fn, a) => { if (fn === 'kads_motor_contestar') contestadas.push(abrir(a.p_sobre, KEY)); return true; } };
    const pedido = { id: crypto.randomUUID(), sobre: sellar({ ruta: '/api/estado', metodo: 'GET', headers: [] }, KEY) };
    const fetcher = async () => new Response(JSON.stringify(status === 200 ? { servidor: { ocupado: null } } : { error: 'La app falló' }), { status, headers: { 'content-type': 'application/json' } });
    await motorMod.ejecutarPedido({ pedido, sb, key: KEY, dueno: 'd', cerca: 1, estado: { guardar: async () => {} }, urlLocal: 'http://127.0.0.1:1', origen: ORIGEN, fetcher, actualizacion: X.a, estaActualizando: () => false, desplegar: async () => ({ ok: true }) });
    return { status: contestadas[0].status, cuerpo: JSON.parse(Buffer.from(contestadas[0].body, 'base64').toString()) };
  };
  const bien = await correr(200);
  assert.equal(bien.cuerpo.servidor.actualizacion.estado, 'esperando');
  const mal = await correr(500);
  assert.equal(mal.status, 500);
  assert.deepEqual(mal.cuerpo, { error: 'La app falló' }, 'una respuesta de error pasa tal cual, sin tocarla');
  const mal404 = await correr(404);
  assert.equal(mal404.cuerpo.servidor, undefined);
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

test('la app no contesta: no inventa un número; al pedir dice que no pudo contar y no espera', async () => {
  const X = crear({ trabajos: 2 });
  X.contarFalla = true;
  const r = await X.a.pedir();
  assert.equal(r.status, 409);
  assert.equal(r.cuerpo.codigo, 'SIN_CUENTA');
  assert.equal(X.a.estado(), null);
  // y si deja de contestar a mitad de la espera, sigue esperando (no publica a ciegas)
  X.contarFalla = false;
  assert.equal((await X.a.pedir()).status, 202);
  X.contarFalla = true;
  X.trabajos = 0;
  await esperar(120);
  assert.equal(X.publicadas, 0, 'sin respuesta no publica');
  assert.equal(X.a.estado().estado, 'esperando');
  X.contarFalla = false;
  await hasta(() => X.publicadas === 1, 2000, 'que publique cuando la app vuelve');
});

test('una espera que no termina (tope) se suelta sola y lo dice: nunca deja la puerta cerrada para siempre', async () => {
  let t = 1_000_000;
  const X = crear({ trabajos: 1, ahora: () => t, topeMs: 3600000 });
  assert.equal((await X.a.pedir()).status, 202);
  t += 3600001;
  await hasta(() => X.a.estado()?.estado === 'fallo', 2000, 'el aviso de tope');
  assert.equal(X.a.estado().codigo, 'ESPERA_AGOTADA');
  assert.match(X.a.estado().mensaje, /no actualicé/);
  assert.equal(X.a.rechaza('POST', '/api/anuncios/x/producir'), null);
  assert.equal(X.publicadas, 0);
  t += 1_800_001;
  assert.equal(X.a.estado(), null, 'el aviso se borra solo a los 30 minutos');
});

test('parar() (el motor se apaga): suelta la espera SIN publicar', async () => {
  const X = crear({ trabajos: 1 });
  assert.equal((await X.a.pedir()).status, 202);
  X.a.parar();
  assert.equal(X.a.enEspera(), false);
  assert.equal(X.a.rechaza('POST', '/api/anuncios/x/producir'), null);
  X.trabajos = 0;
  await esperar(120);
  assert.equal(X.publicadas, 0, 'un motor que se apaga no lanza un despliegue');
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

test('puerta: solo el dueño pide o cancela la actualización; los demás reciben 403 y nada llega al motor', async () => {
  await conPuerta(async (pedir, encolados) => {
    for (const ruta of ['/api/actualizar/publica', '/api/github/actualizar', '/api/actualizar/cancelar']) {
      for (const persona of ['socio', 'empleado', 'pendiente']) {
        const r = await pedir(ruta, { persona });
        assert.equal(r.status, 403, `${persona} en ${ruta}`);
        assert.match(r.cuerpo.error, /Solo el administrador actualiza Kads/);
      }
      const sin = await pedir(ruta);
      assert.equal(sin.status, 401, `sin sesión en ${ruta}`);
    }
    assert.equal(encolados.length, 0, 'ningún pedido de quien no es dueño llegó a la cola');
    const a = await pedir('/api/actualizar/publica', { persona: 'dueno' });
    assert.equal(a.status, 200);
    const b = await pedir('/api/github/actualizar', { persona: 'dueno' });
    const c = await pedir('/api/actualizar/cancelar', { persona: 'dueno' });
    assert.equal(b.status, 200);
    assert.equal(c.status, 200);
    assert.deepEqual(encolados.map((e) => [e.ruta, e.metodo, e.actualizar]), [
      ['/api/actualizar/publica', 'POST', true],
      ['/api/github/actualizar', 'POST', true],
      ['/api/actualizar/cancelar', 'POST', 'cancelar'],
    ], 'el dueño llega al motor con la orden que decidió la puerta');
    const otra = await pedir('/api/actualizar/zip', { persona: 'dueno' });
    assert.equal(otra.status, 409, 'las demás rutas de actualizar siguen cerradas en la nube');
    assert.equal(encolados.length, 3);
  });
});

// ================================================================ 5) el motor de verdad (procesos)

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
  const S = { dueno: null, cerca: 0, vence: 0, fase: 'apagado', faseDesde: Date.now(), fallas: 0, objeto: null, actualizado: null, objetos: new Map(), pedidos: new Map(), soltados: 0 };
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
  S.pedir = async ({ ruta, metodo = 'GET', actualizar, headers = [] }) => {
    const id = crypto.randomUUID();
    S.pedidos.set(id, { id, estado: 'pendiente', cerca: null, sobre: sellar({ ruta, metodo, headers, ...(actualizar ? { actualizar } : {}) }, KEY) });
    const p = await hasta(() => (S.pedidos.get(id).estado === 'listo' ? S.pedidos.get(id) : null), 30000, `la respuesta de ${metodo} ${ruta}`);
    const r = abrir(p.respuesta, KEY);
    const texto = Buffer.from(r.body || '', 'base64').toString();
    return { status: r.status, texto, cuerpo: texto.startsWith('{') ? JSON.parse(texto) : null };
  };
  bases.add(S);
  return S;
}
// La app del motor, de mentira. Dice cuántos trabajos hay (PRUEBA_FALTAN: un número, o «solo-ocupado» = como responde hoy la app real, sin número),
// contesta /api/estado y anota cada pedido que recibe.
const APP_FALSA = `
import http from 'node:http';
import fs from 'node:fs';
fs.writeFileSync(process.env.PRUEBA_PID, String(process.pid));
const faltan = () => { try { return fs.readFileSync(process.env.PRUEBA_FALTAN, 'utf8').trim(); } catch { return '0'; } };
http.createServer((req, res) => {
  if (req.url.startsWith('/__kads_motor')) {
    if (req.headers['x-kads-control'] !== process.env.KADS_CONTROL_MOTOR) return res.writeHead(404).end();
    const f = faltan();
    return res.end(JSON.stringify(f === 'solo-ocupado' ? { ocupado: true } : { ocupado: Number(f) > 0, faltan: Number(f) }));
  }
  // (cierre de T21) el sondeo del motor «¿esta persona pasaría el ingreso y el permiso?»: como los porteros de la app, antes de cualquier ruta.
  // La cookie dice quién es: «sin-sesion» recibe 401, «sin-permiso» 403, cualquier otra pasa (204). No cuenta como un pedido de la gente.
  if (req.headers['x-kads-sondeo'] === '1') {
    fs.appendFileSync(process.env.PRUEBA_LOG + '.sondeos', req.method + ' ' + req.url + ' ' + (req.headers['x-kads-control'] === process.env.KADS_CONTROL_MOTOR ? 'con-control' : 'sin-control') + '\\n');
    res.setHeader('content-type', 'application/json');
    if (/sin-sesion/.test(req.headers.cookie || '')) return res.writeHead(401).end('{"error":"Entra con tu cuenta."}');
    if (/sin-permiso/.test(req.headers.cookie || '')) return res.writeHead(403).end('{"error":"Tu cuenta no tiene acceso a esto."}');
    return res.writeHead(204).end();
  }
  fs.appendFileSync(process.env.PRUEBA_LOG, req.method + ' ' + req.url + '\\n');
  res.setHeader('content-type', 'application/json');
  res.end(req.url === '/api/estado' ? JSON.stringify({ servidor: { ocupado: null } }) : '{"ok":true}');
}).listen(Number(process.env.PUERTO), '127.0.0.1');
`;
// Intercepta TODO pedido a api.vercel.com (el enlace de despliegue): nunca sale a internet; solo anota «POST» y contesta lo que pida el modo.
const STUB_ENLACE = path.join(tmp, 'enlace-falso.mjs');
fs.writeFileSync(
  STUB_ENLACE,
  `import fs from 'node:fs';
const real = globalThis.fetch;
globalThis.fetch = async (entrada, opciones = {}) => {
  const url = new URL(typeof entrada === 'string' ? entrada : entrada.url || String(entrada));
  if (url.hostname !== 'api.vercel.com') return real(entrada, opciones);
  fs.appendFileSync(process.env.PRUEBA_ENLACE_LOG, (opciones.method || 'GET') + '\\n');
  const modo = (() => { try { return fs.readFileSync(process.env.PRUEBA_ENLACE_MODO, 'utf8').trim(); } catch { return 'ok'; } })();
  if (modo === 'caido') throw new TypeError('fetch failed: ' + url.href);
  if (modo === 'rechazado') return new Response('{"error":"' + url.href + '"}', { status: 500 });
  return new Response('{"job":{"state":"PENDING"}}', { status: 201 });
};
`,
);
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
async function arrancarMotor(S, { faltan = '0', enlace = 'ok', mismoDirectorio = null, hook = ENLACE, entorno = {} } = {}) {
  const nombre = mismoDirectorio || `m${++contador}`;
  const base = path.join(tmp, nombre);
  const raiz = path.join(base, 'kads');
  const hogar = path.join(base, 'hogar');
  await fsp.mkdir(path.join(raiz, 'temp'), { recursive: true });
  await fsp.mkdir(path.join(raiz, 'app', 'server'), { recursive: true });
  await fsp.mkdir(hogar, { recursive: true });
  await fsp.writeFile(path.join(raiz, 'app', 'server', 'index.js'), APP_FALSA);
  await fsp.writeFile(path.join(raiz, 'temp', 'dato.txt'), 'datos del usuario '.repeat(100));
  const archivos = { faltan: path.join(base, 'faltan.txt'), log: path.join(base, 'app.log'), enlaceLog: path.join(base, 'enlace.log'), enlaceModo: path.join(base, 'enlace-modo.txt'), pid: path.join(base, 'app.pid') };
  fs.writeFileSync(archivos.faltan, String(faltan));
  fs.writeFileSync(archivos.enlaceModo, enlace);
  const puerto = await puertoLibre();
  const puertoVida = await puertoLibre();
  const proc = spawn(process.execPath, [MOTOR], {
    env: {
      PATH: process.env.PATH, HOME: hogar, TMPDIR: process.env.TMPDIR,
      KADS_SUPABASE_URL: S.url, KADS_SUPABASE_SERVICE_ROLE: 'servicio-falso', KADS_SUPABASE_ANON: 'anon-falso',
      KADS_CIFRADO: CLAVE_HEX, KADS_URL_PUBLICA: ORIGEN, KADS_RAIZ: raiz, KADS_HOME: hogar, KADS_DEPLOY_HOOK: hook,
      PUERTO: String(puerto), KADS_PUERTO_VIDA: String(puertoVida), KADS_VIDA_MS: '5000', KADS_ACTUALIZAR_MS: '100',
      NODE_OPTIONS: `--import=${pathToFileURL(STUB_ENLACE).href}`,
      ...entorno,
      PRUEBA_PID: archivos.pid, PRUEBA_FALTAN: archivos.faltan, PRUEBA_LOG: archivos.log, PRUEBA_ENLACE_LOG: archivos.enlaceLog, PRUEBA_ENLACE_MODO: archivos.enlaceModo,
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
    proc, sale, texto: () => texto, puertoVida,
    faltan: (n) => fs.writeFileSync(archivos.faltan, String(n)),
    enlaceModo: (m) => fs.writeFileSync(archivos.enlaceModo, m),
    golpesEnlace: () => leer(archivos.enlaceLog).length,
    golpesApp: (patron) => leer(archivos.log).filter((l) => patron.test(l)).length,
    sondeos: () => leer(`${archivos.log}.sondeos`),
    vida: () => fetch(`http://127.0.0.1:${puertoVida}/vida`, { signal: AbortSignal.timeout(1500) }).then((r) => r.status, () => 'sin-respuesta'),
    pidApp: () => Number(fs.existsSync(archivos.pid) ? fs.readFileSync(archivos.pid, 'utf8') : 0) || 0,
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
const sinSecreto = (...cosas) => cosas.forEach((c) => assert.ok(!String(c).includes(SECRETO) && !/prj_PRUEBA/.test(String(c)), 'el enlace de despliegue no puede salir en una respuesta ni en un registro'));

test('MOTOR: pedir con un video en marcha = 202; rechaza generaciones nuevas (409 con el motivo) pero deja leer y guardar; publica al terminar', async () => {
  const S = await baseFalsa();
  const M = await arrancarMotor(S, { faltan: 2 });
  try {
    const r = await S.pedir({ ruta: '/api/actualizar/publica', metodo: 'POST', actualizar: true });
    assert.equal(r.status, 202, r.texto);
    assert.equal(r.cuerpo.esperando, 2);
    assert.equal(M.golpesEnlace(), 0, 'no se llamó al enlace con trabajos en marcha');
    // La pantalla lo ve en /api/estado
    const est = await S.pedir({ ruta: '/api/estado' });
    assert.equal(est.cuerpo.servidor.actualizacion.estado, 'esperando');
    assert.equal(est.cuerpo.servidor.actualizacion.faltan, 2);
    assert.equal(est.cuerpo.servidor.reinicioPedido, undefined, 'todavía no se publicó: no hay reinicio pedido');
    // Una generación nueva: 409 con el porqué, y la app NO la recibe
    const antes = M.golpesApp(/producir/);
    const no = await S.pedir({ ruta: '/api/anuncios/otro/producir', metodo: 'POST' });
    assert.equal(no.status, 409);
    assert.equal(no.cuerpo.codigo, 'ACTUALIZACION_EN_ESPERA');
    assert.match(no.cuerpo.error, /esperando a que terminen 2 trabajos/);
    assert.equal(M.golpesApp(/producir/), antes, 'la generación rechazada nunca llegó a la app');
    // Lecturas y guardados: pasan
    assert.equal((await S.pedir({ ruta: '/api/anuncios' })).status, 200, 'leer pasa');
    assert.equal((await S.pedir({ ruta: '/api/productos', metodo: 'POST' })).status, 200, 'guardar pasa');
    assert.equal(M.golpesApp(/^POST \/api\/productos/), 1);
    assert.equal(M.golpesEnlace(), 0);
    // Doble clic / otra pestaña mientras espera: 202, sin segunda espera
    const otra = await S.pedir({ ruta: '/api/github/actualizar', metodo: 'POST', actualizar: true });
    assert.equal(otra.status, 202);
    assert.equal(otra.cuerpo.yaEsperaba, true);
    // Termina el último trabajo: publica sola, UNA vez
    M.faltan(0);
    await hasta(() => M.golpesEnlace() >= 1, 15000, 'que publique al terminar el trabajo');
    await esperar(400);
    assert.equal(M.golpesEnlace(), 1, 'una sola publicación');
    const despues = await S.pedir({ ruta: '/api/estado' });
    assert.equal(despues.cuerpo.servidor.reinicioPedido, true, 'ahora sí: reinicio pedido (el motor nuevo viene en camino)');
    assert.equal(despues.cuerpo.servidor.actualizacion.estado, 'enviada', 'ya no espera: espera al motor nuevo');
    const ya = await S.pedir({ ruta: '/api/anuncios/otro/producir', metodo: 'POST' });
    assert.equal(ya.status, 409, 'ya publicada, sigue sin aceptar generaciones');
    assert.equal(ya.cuerpo.codigo, 'ACTUALIZANDO');
    assert.match(ya.cuerpo.error, /^Kads se está actualizando/);
    assert.equal(M.golpesApp(/producir/), antes, 'tampoco llegó a la app');
    assert.equal((await S.pedir({ ruta: '/api/anuncios' })).status, 200, 'leer pasa');
    assert.equal((await S.pedir({ ruta: '/api/productos', metodo: 'POST' })).status, 200, 'guardar pasa');
    sinSecreto(r.texto, no.texto, est.texto, despues.texto, M.texto());
    assert.equal(await M.vida(), 200, 'el motor sigue vivo');
  } finally {
    await matar(M);
  }
});

test('MOTOR: la app que solo dice «ocupado» (sin número) cuenta como 1 trabajo; sin trabajos publica de una vez (200)', async () => {
  const S = await baseFalsa();
  const M = await arrancarMotor(S, { faltan: 'solo-ocupado' });
  try {
    const r = await S.pedir({ ruta: '/api/actualizar/publica', metodo: 'POST', actualizar: true });
    assert.equal(r.status, 202);
    assert.equal(r.cuerpo.esperando, 1, 'sin número, al menos 1');
    M.faltan(0);
    await hasta(() => M.golpesEnlace() === 1, 15000, 'que publique');
  } finally {
    await matar(M);
  }
  const S2 = await baseFalsa();
  const M2 = await arrancarMotor(S2, { faltan: 0 });
  try {
    const r = await S2.pedir({ ruta: '/api/actualizar/publica', metodo: 'POST', actualizar: true });
    assert.equal(r.status, 200, r.texto);
    assert.equal(r.cuerpo.ok, true);
    assert.equal(M2.golpesEnlace(), 1);
  } finally {
    await matar(M2);
  }
});

test('MOTOR: cancelar vuelve a aceptar generaciones y no publica aunque los trabajos terminen después', async () => {
  const S = await baseFalsa();
  const M = await arrancarMotor(S, { faltan: 1 });
  try {
    assert.equal((await S.pedir({ ruta: '/api/actualizar/publica', metodo: 'POST', actualizar: true })).status, 202);
    assert.equal((await S.pedir({ ruta: '/api/anuncios/a/producir', metodo: 'POST' })).status, 409);
    const c = await S.pedir({ ruta: '/api/actualizar/cancelar', metodo: 'POST', actualizar: 'cancelar' });
    assert.equal(c.status, 200, c.texto);
    assert.equal(c.cuerpo.cancelada, true);
    const ok = await S.pedir({ ruta: '/api/anuncios/a/producir', metodo: 'POST' });
    assert.equal(ok.status, 200, 'ya acepta generaciones');
    assert.equal(M.golpesApp(/producir/), 1);
    const est = await S.pedir({ ruta: '/api/estado' });
    assert.equal(est.cuerpo.servidor.actualizacion, undefined);
    M.faltan(0);
    await esperar(600);
    assert.equal(M.golpesEnlace(), 0, 'cancelada: nunca llamó al enlace');
  } finally {
    await matar(M);
  }
});

test('MOTOR: el enlace falla (no contesta o lo rechaza): lo dice, Kads sigue funcionando y el enlace no sale en ninguna parte', async () => {
  for (const modo of ['caido', 'rechazado']) {
    const S = await baseFalsa();
    const M = await arrancarMotor(S, { faltan: 1, enlace: modo });
    try {
      assert.equal((await S.pedir({ ruta: '/api/actualizar/publica', metodo: 'POST', actualizar: true })).status, 202);
      M.faltan(0);
      await hasta(() => M.golpesEnlace() >= 1, 15000, `el intento con el enlace «${modo}»`);
      const est = await hasta(async () => {
        const e = await S.pedir({ ruta: '/api/estado' });
        return e.cuerpo?.servidor?.actualizacion?.estado === 'fallo' ? e : null;
      }, 15000, 'el aviso de falla en /api/estado');
      const a = est.cuerpo.servidor.actualizacion;
      assert.match(a.mensaje, /Kads sigue funcionando/);
      assert.match(a.mensaje, modo === 'caido' ? /no contestó/ : /no aceptó/);
      assert.equal(est.cuerpo.servidor.reinicioPedido, undefined, 'no se pidió ningún reinicio');
      const ok = await S.pedir({ ruta: '/api/anuncios/a/producir', metodo: 'POST' });
      assert.equal(ok.status, 200, 'acepta generaciones otra vez');
      await esperar(400);
      assert.equal(M.golpesEnlace(), 1, 'no insiste solo');
      assert.equal(await M.vida(), 200, 'el motor sigue vivo');
      // Pedirla otra vez, ahora con el enlace sano: sin trabajos, publica
      M.enlaceModo('ok');
      const de_nuevo = await S.pedir({ ruta: '/api/actualizar/publica', metodo: 'POST', actualizar: true });
      assert.equal(de_nuevo.status, 200, de_nuevo.texto);
      assert.equal(M.golpesEnlace(), 2);
      sinSecreto(est.texto, de_nuevo.texto, M.texto());
    } finally {
      await matar(M);
    }
  }
});

test('MOTOR: pedir sin trabajos con el enlace caído: 409 que lo dice (no un 503 mudo), sin esperar y sin dar el enlace', async () => {
  const S = await baseFalsa();
  const M = await arrancarMotor(S, { faltan: 0, enlace: 'caido' });
  try {
    const r = await S.pedir({ ruta: '/api/actualizar/publica', metodo: 'POST', actualizar: true });
    assert.equal(r.status, 409);
    assert.equal(r.cuerpo.ok, false);
    assert.match(r.cuerpo.mensaje, /no contestó al enlace de despliegue/);
    sinSecreto(r.texto, M.texto());
    assert.equal((await S.pedir({ ruta: '/api/anuncios/a/producir', metodo: 'POST' })).status, 200);
  } finally {
    await matar(M);
  }
});

test('MOTOR: se reinicia mientras hay una actualización en espera: no publica al apagarse y el motor nuevo arranca sin espera', async () => {
  const S = await baseFalsa();
  const nombre = `reinicio${++contador}`;
  const A = await arrancarMotor(S, { faltan: 1, mismoDirectorio: nombre });
  let B = null;
  try {
    assert.equal((await S.pedir({ ruta: '/api/actualizar/publica', metodo: 'POST', actualizar: true })).status, 202);
    assert.equal((await S.pedir({ ruta: '/api/anuncios/a/producir', metodo: 'POST' })).status, 409);
    // Vercel apaga el motor (SIGTERM): espera a que la app quede libre y sale en orden. La espera NO publica.
    A.proc.kill('SIGTERM');
    await esperar(700);
    A.faltan(0);
    const fin = await Promise.race([A.sale, new Promise((r) => setTimeout(r, 40000, 'colgado').unref())]);
    assert.notEqual(fin, 'colgado', A.texto());
    assert.equal(fin.codigo, 0, 'salió en orden');
    assert.equal(A.golpesEnlace(), 0, 'un motor que se apaga no lanza un despliegue');
    // El motor nuevo (otro proceso, mismos datos): arranca sin espera y acepta generaciones
    B = await arrancarMotor(S, { faltan: 0, mismoDirectorio: nombre });
    const est = await S.pedir({ ruta: '/api/estado' });
    assert.equal(est.cuerpo.servidor.actualizacion, undefined, 'el motor nuevo no hereda la espera');
    assert.equal((await S.pedir({ ruta: '/api/anuncios/b/producir', metodo: 'POST' })).status, 200, 'acepta generaciones');
    assert.equal(B.golpesEnlace(), 0);
  } finally {
    await matar(A);
    if (B) await matar(B);
  }
});

test('MOTOR: sin el enlace de despliegue bien configurado, lo dice (409), no espera y sigue funcionando', async () => {
  for (const hook of ['', 'https://example.com/v1/integrations/deploy/prj_x/y', 'no es una dirección']) {
    const S = await baseFalsa();
    const M = await arrancarMotor(S, { faltan: 0, hook });
    try {
      const r = await S.pedir({ ruta: '/api/actualizar/publica', metodo: 'POST', actualizar: true });
      assert.equal(r.status, 409, `«${hook}»: ${r.texto}`);
      assert.match(r.cuerpo.mensaje, /Configura el Deploy Hook/);
      assert.equal(M.golpesEnlace(), 0);
      assert.equal((await S.pedir({ ruta: '/api/anuncios/a/producir', metodo: 'POST' })).status, 200, 'sigue aceptando generaciones');
      assert.ok(!r.texto.includes('example.com'), 'no repite la dirección mal puesta');
    } finally {
      await matar(M);
    }
  }
});

test('MOTOR (1 y 2): el enlace acepta pero la versión nueva no llega: a los 20 minutos (aquí 2 s) vuelve a aceptar todo, lo dice, se puede pedir otra vez y el apagado normal sigue valiendo', async () => {
  const S = await baseFalsa();
  const M = await arrancarMotor(S, { faltan: 0, entorno: { KADS_TOPE_ENVIADA_MS: '2000' } });
  try {
    const r = await S.pedir({ ruta: '/api/actualizar/publica', metodo: 'POST', actualizar: true });
    assert.equal(r.status, 200, r.texto);
    assert.equal(M.golpesEnlace(), 1);
    const durante = await S.pedir({ ruta: '/api/estado' });
    assert.equal(durante.cuerpo.servidor.reinicioPedido, true);
    // (2) mientras espera al motor nuevo no acepta generaciones nuevas
    const no = await S.pedir({ ruta: '/api/anuncios/a/producir', metodo: 'POST' });
    assert.equal(no.status, 409);
    assert.equal(no.cuerpo.codigo, 'ACTUALIZANDO');
    assert.equal(M.golpesApp(/producir/), 0);
    // pedir otra vez: «en curso», sin segundo enlace
    assert.equal((await S.pedir({ ruta: '/api/github/actualizar', metodo: 'POST', actualizar: true })).status, 409);
    assert.equal(M.golpesEnlace(), 1);
    // (1) pasa el tope: ya no hay reinicio pedido, dice que la versión no llegó y acepta generaciones
    const fallo = await hasta(async () => {
      const e = await S.pedir({ ruta: '/api/estado' });
      return e.cuerpo?.servidor?.actualizacion?.estado === 'fallo' ? e : null;
    }, 20000, 'el aviso de que la versión nueva no llegó');
    assert.equal(fallo.cuerpo.servidor.reinicioPedido, undefined, 'la ventana ya se puede cerrar: no hay reinicio pedido');
    assert.equal(fallo.cuerpo.servidor.actualizacion.codigo, 'VERSION_NO_LLEGO');
    assert.match(fallo.cuerpo.servidor.actualizacion.mensaje, /Vercel recibió el pedido de actualizar, pero la versión nueva no llegó/);
    assert.equal((await S.pedir({ ruta: '/api/anuncios/a/producir', metodo: 'POST' })).status, 200, 'acepta generaciones otra vez');
    sinSecreto(durante.texto, no.texto, fallo.texto, M.texto());
    // y se puede volver a pedir
    const otra = await S.pedir({ ruta: '/api/actualizar/publica', metodo: 'POST', actualizar: true });
    assert.equal(otra.status, 200, otra.texto);
    assert.equal(M.golpesEnlace(), 2);
    // el apagado normal (Vercel reemplaza el motor, aunque llegue después del tope) sigue siendo en orden
    M.proc.kill('SIGTERM');
    const fin = await Promise.race([M.sale, new Promise((x) => setTimeout(x, 40000, 'colgado').unref())]);
    assert.notEqual(fin, 'colgado', M.texto());
    assert.equal(fin.codigo, 0, 'salió en orden');
  } finally {
    await matar(M);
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

test('(cierre 4) MOTOR real: mientras «Actualizar» espera, quien no tiene sesión o permiso recibe su 401 o 403 (sin el número); quien sí, el 409', async () => {
  const S = await baseFalsa();
  const M = await arrancarMotor(S, { faltan: 3 });
  try {
    assert.equal((await S.pedir({ ruta: '/api/actualizar/publica', metodo: 'POST', actualizar: true })).status, 202);
    const sin = await S.pedir({ ruta: '/api/anuncios/a/producir', metodo: 'POST', headers: [['cookie', 'kads=sin-sesion']] });
    assert.equal(sin.status, 401, sin.texto);
    assert.ok(!/trabajo|faltan|3/.test(sin.texto.replace('Entra con tu cuenta.', '')), `no dice cuántos faltan: ${sin.texto}`);
    const perm = await S.pedir({ ruta: '/api/anuncios/a/producir', metodo: 'POST', headers: [['cookie', 'kads=sin-permiso']] });
    assert.equal(perm.status, 403, perm.texto);
    assert.ok(!/trabajo|faltan|3/.test(perm.texto.replace('Tu cuenta no tiene acceso a esto.', '')));
    const ok = await S.pedir({ ruta: '/api/anuncios/a/producir', metodo: 'POST', headers: [['cookie', 'kads=buena']] });
    assert.equal(ok.status, 409, ok.texto);
    assert.equal(ok.cuerpo.codigo, 'ACTUALIZACION_EN_ESPERA');
    assert.equal(ok.cuerpo.faltan ?? 3, 3);
    assert.equal(M.golpesApp(/producir/), 0, 'ninguna llegó como pedido de verdad a la app: solo sondeos');
    const sondeos = M.sondeos();
    assert.ok(sondeos.length >= 3 && sondeos.every((l) => /con-control$/.test(l)), `los tres se sondearon con el código de control: ${JSON.stringify(sondeos)}`);
    sinSecreto(sin.texto, perm.texto, ok.texto, M.texto());
  } finally {
    await matar(M);
  }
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
