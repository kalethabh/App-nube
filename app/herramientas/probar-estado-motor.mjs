// grupos: nube
// T18 / NUBE-007 y NUBE-008: Kads dice si el motor está apagado, preparándose o con una falla, y Vercel lo reinicia si se traba.
// Sin gastar nada ni tocar la nube: Supabase es un servidor local que copia las reglas del SQL (supabase-motor-2.sql) y los
// motores son procesos reales (SIGTERM, SIGKILL, SIGSTOP). Hace el papel de Vercel un vigilante local con los mismos números
// de vercel.json pero a escala (la revisión cada 0,3 s en vez de cada 30 s); lo que NO se prueba es a Vercel mismo.
//
//   node app/herramientas/probar-estado-motor.mjs
//   PRUEBA_SIN_ARREGLO=1 node app/herramientas/probar-estado-motor.mjs   el mismo guion contra puerta.mjs y motor.mjs de antes de T18 (8bbafbf0): tiene que FALLAR.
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
const puertoLibre = () =>
  new Promise((ok, mal) => {
    const s = net.createServer();
    s.once('error', mal);
    s.listen(0, '127.0.0.1', () => {
      const { port } = s.address();
      s.close(() => ok(port));
    });
  });

// ---------------------------------------------------------------- el código que se prueba (nuevo, o el de antes de T18)
const tmp = fs.realpathSync(await fsp.mkdtemp(path.join(os.tmpdir(), 'kads-estado-')));
let DIR = RAIZ;
if (SIN_ARREGLO) {
  // El de antes (commit fijo, no HEAD) en una carpeta aparte; `app` apunta a la de verdad (lo que no cambió).
  DIR = path.join(tmp, 'antes');
  for (const rel of ['deploy/nube/motor.mjs', 'deploy/nube/puerta.mjs', 'deploy/nube/comun.mjs', 'deploy/nube/estado.mjs', 'deploy/nube/arrancar.mjs']) {
    fs.mkdirSync(path.dirname(path.join(DIR, rel)), { recursive: true });
    fs.writeFileSync(path.join(DIR, rel), execFileSync('git', ['-C', RAIZ, 'show', `8bbafbf08456699b3ff136f40511e56b8a463758:${rel}`], { maxBuffer: 1 << 26 }));
  }
  fs.symlinkSync(path.join(RAIZ, 'app'), path.join(DIR, 'app'));
  console.log('*** PRUEBA_SIN_ARREGLO=1: se prueba la puerta y el motor de antes de T18. Lo esperado es que falle. ***');
}
// PRUEBA_DIR: otra carpeta con deploy/nube/ (y `app` enlazada) para probar una versión alterada: así se ve que cada prueba falla sin su arreglo.
if (process.env.PRUEBA_DIR) DIR = process.env.PRUEBA_DIR;
const MOTOR = path.join(DIR, 'deploy', 'nube', 'motor.mjs');
const ARRANCAR = path.join(DIR, 'deploy', 'nube', 'arrancar.mjs');
const motorMod = await import(pathToFileURL(MOTOR).href);
const { crearPuerta } = await import(pathToFileURL(path.join(DIR, 'deploy', 'nube', 'puerta.mjs')).href);
const { supabase, llave, sellar, pedirLocal } = await import(pathToFileURL(path.join(DIR, 'deploy', 'nube', 'comun.mjs')).href);
const { estadoDelMotor, paginaEstado, TEXTOS } = await import(pathToFileURL(path.join(RAIZ, 'deploy', 'nube', 'pagina-estado.mjs')).href);
const { huellasEnLinea } = await import(pathToFileURL(path.join(RAIZ, 'app', 'compartido', 'cabeceras.js')).href);

// ---------------------------------------------------------------- Supabase simulado, con las reglas de supabase-motor-2.sql
const bases = new Set();
async function baseFalsa({ leaseMs = 18000 } = {}) {
  const S = {
    leaseMs, dueno: null, cerca: 0, vence: 0, fase: 'apagado', faseDesde: Date.now(), fallas: 0, ultimaFalla: null,
    objeto: null, actualizado: null, copiaExterna: null, bytes: null, objetos: new Map(),
    historialFase: [], medidas: [], soltados: 0, encolados: 0, respuesta: null,
    caida: false, sinColumnas: false, colgarTomar: false, storageFalla: false, retardoGet: 0,
    pedidos: new Map(), tomarFalla: null, tomarFallos: 0, tomarLlamadas: 0, retardoArrendar: 0, arrendarEnVuelo: false,
  };
  const iso = (t) => (t ? new Date(t).toISOString() : null);
  // el disparador de supabase-motor-2.sql: otro motor toma el turno -> fase «apagado»; si el anterior no salió en orden, +1 falla
  const tomarTurno = (nuevo) => {
    if (nuevo !== S.dueno) {
      if (S.dueno && S.fase !== 'apagado') {
        S.fallas++;
        S.ultimaFalla = Date.now();
      }
      S.fase = 'apagado';
      S.faseDesde = Date.now();
    }
    S.dueno = nuevo;
  };
  const servidor = http.createServer(async (req, res) => {
    const u = new URL(req.url, 'http://local');
    const trozos = [];
    for await (const b of req) trozos.push(b);
    const bytes = Buffer.concat(trozos);
    const json = (d, st = 200) => res.writeHead(st, { 'Content-Type': 'application/json' }).end(JSON.stringify(d));
    try {
      if (S.caida) return json({ message: 'caída simulada' }, 500);
      if (u.pathname.startsWith('/storage/v1/object/')) {
        const rel = decodeURIComponent(u.pathname.replace('/storage/v1/object/', '').replace(/^authenticated\//, ''));
        if (req.method === 'POST' && !rel.startsWith('list/')) {
          if (S.storageFalla) return json({}, 500);
          S.objetos.set(rel, bytes);
          return json({ Key: rel });
        }
        if (req.method === 'GET') {
          if (S.retardoGet) {
            const ms = S.retardoGet;
            S.retardoGet = 0; // solo la primera lectura (el manifiesto) tarda
            await esperar(ms);
          }
          return S.objetos.has(rel) ? res.end(S.objetos.get(rel)) : res.writeHead(404).end();
        }
        return json([]);
      }
      const fn = u.pathname.split('/').at(-1);
      if (u.pathname.startsWith('/rest/v1/rpc/')) {
        const b = bytes.length ? JSON.parse(bytes) : {};
        const vigente = S.vence > Date.now();
        const suyo = b.p_dueno === S.dueno && Number(b.p_cerca) === Number(S.cerca);
        if (fn === 'kads_motor_arrendar') {
          if (S.dueno !== b.p_dueno && vigente) return json(null);
          if (S.retardoArrendar && S.dueno === b.p_dueno) {
            // una renovación lenta: ya salió del motor y Supabase la aplica después (aunque el motor haya salido entretanto)
            S.arrendarEnVuelo = true;
            await esperar(S.retardoArrendar);
          }
          S.cerca += S.dueno === b.p_dueno && vigente ? 0 : 1;
          tomarTurno(b.p_dueno);
          S.vence = Date.now() + S.leaseMs;
          return json(S.cerca);
        }
        if (fn === 'kads_motor_fase') {
          if (!['preparando', 'listo'].includes(b.p_fase)) return json({ message: 'fase no válida' }, 400);
          if (!(suyo && vigente)) return json(false);
          if (S.fase !== b.p_fase) S.faseDesde = Date.now();
          S.fase = b.p_fase;
          if (b.p_fase === 'listo') S.fallas = 0;
          S.historialFase.push(b.p_fase);
          return json(true);
        }
        if (fn === 'kads_motor_soltar') {
          S.soltados++;
          if (!suyo) return json(false);
          if (vigente && S.fase !== 'apagado') S.faseDesde = Date.now();
          if (vigente) S.fase = 'apagado';
          S.vence = Date.now();
          return json(true);
        }
        if (fn === 'kads_motor_medir') {
          if (!(suyo && vigente) || !S.objeto) return json(false);
          S.bytes = b.p_bytes;
          S.medidas.push(b.p_bytes);
          return json(true);
        }
        if (fn === 'kads_motor_tomar') {
          S.tomarLlamadas++;
          if (S.colgarTomar) return; // no contesta nunca: el ciclo del motor se queda esperando
          const tomarUno = () => {
            if (!(suyo && vigente)) return [];
            const p = [...S.pedidos.values()].find((x) => x.estado === 'pendiente');
            if (!p) return [];
            p.estado = 'trabajando';
            p.cerca = b.p_cerca;
            return [{ id: p.id, sobre: p.sobre, estado: p.estado, cerca: p.cerca }];
          };
          const f = S.tomarFalla;
          if (f && f.veces > 0) {
            f.veces--;
            S.tomarFallos++;
            if (f.modo === '503') return json({ message: 'caída breve simulada' }, 503);
            if (f.modo === 'cortar') return req.socket.destroy();
            if (f.modo === 'perdido') {
              tomarUno(); // Supabase SÍ entregó el pedido (quedó «trabajando»), pero la respuesta no sale
              return req.socket.destroy();
            }
            if (f.modo === 'lento') {
              const entregado = tomarUno(); // la base ya lo entregó; es la respuesta la que tarda (y el motor ya se cansó)
              await esperar(f.ms);
              return json(entregado);
            }
          }
          return json(tomarUno());
        }
        if (fn === 'kads_motor_contestar') {
          const p = S.pedidos.get(b.p_id);
          if (!(suyo && vigente) || !p || p.estado !== 'trabajando') return json(false);
          p.respuesta = b.p_sobre;
          p.estado = b.p_final ? 'listo' : 'trabajando';
          return json(true);
        }
        if (fn === 'kads_motor_guardar') {
          if (S.storageFalla || !(suyo && vigente)) return json(false);
          S.objeto = b.p_objeto;
          S.actualizado = Date.now();
          return json(true);
        }
        if (fn === 'kads_motor_encolar') {
          S.encolados++;
          return json(b.p_id);
        }
        return json(true);
      }
      const columnas = (u.searchParams.get('select') || '').split(',');
      const dar = (fila) => json([Object.fromEntries(columnas.filter((c) => c in fila).map((c) => [c, fila[c]]))]);
      if (fn === 'kads_motor_lider') {
        if (S.sinColumnas && columnas.includes('fase')) return json({ code: '42703', message: 'column does not exist' }, 400);
        return dar({ vence: iso(S.vence), fase: S.fase, fase_desde: iso(S.faseDesde), fallas: S.fallas, ultima_falla: iso(S.ultimaFalla) });
      }
      if (fn === 'kads_motor_estado') {
        if (!S.objeto) return json([]);
        if (S.sinColumnas && (columnas.includes('copia_externa') || columnas.includes('bytes_activos'))) return json({ code: '42703' }, 400);
        return dar({ objeto: S.objeto, actualizado: iso(S.actualizado), copia_externa: iso(S.copiaExterna), bytes_activos: S.bytes });
      }
      if (fn === 'kads_motor_pedidos' && u.searchParams.has('cerca')) {
        // lo que usa el motor para buscar pedidos «trabajando» sin dueño (y para marcarlos «incierto»)
        const cerca = Number((u.searchParams.get('cerca') || '').replace('eq.', ''));
        const estadoPedido = (u.searchParams.get('estado') || '').replace('eq.', '');
        const id = (u.searchParams.get('id') || '').replace('eq.', '');
        const lista = [...S.pedidos.values()].filter((p) => p.estado === estadoPedido && Number(p.cerca) === cerca && (!id || p.id === id));
        if (req.method === 'PATCH') {
          for (const p of lista) p.estado = JSON.parse(bytes).estado;
          return res.writeHead(204).end();
        }
        return json(lista.map((p) => ({ id: p.id })));
      }
      if (fn === 'kads_motor_pedidos') return json([{ estado: 'listo', respuesta: S.respuesta }]);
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
  // Un pedido de la gente, ya en la cola, que el motor reenvía a su app (GET /ping-<n>): la app falsa anota cada vez que lo recibe.
  S.encolarPedido = (n) => {
    const id = crypto.randomUUID();
    S.pedidos.set(id, { id, n, estado: 'pendiente', cerca: null, sobre: sellar({ ruta: `/ping-${n}`, metodo: 'GET', headers: [] }, KEY) });
    return id;
  };
  bases.add(S);
  // Cambiar a mano lo que diría la base (el SQL ya se prueba en probar-permisos-sql.mjs).
  S.poner = ({ vence, ...resto }) => {
    if (vence !== undefined) S.vence = vence;
    Object.assign(S, resto);
  };
  return S;
}

// ---------------------------------------------------------------- la puerta, hablando con ese Supabase
const CLAVE_HEX = crypto.createHash('sha256').update('clave-de-prueba-estado').digest('hex');
const KEY = llave(CLAVE_HEX);
const ORIGEN = 'https://kads-prueba.vercel.app';
process.env.KADS_SUPABASE_URL = 'https://supabase.invalid';
process.env.KADS_SUPABASE_ANON = 'anon-falsa';
// Quién es cada persona por su cookie: dueno, socio o pendiente (no aprobada).
const fetcherDePersonas = async (url, opciones = {}) => {
  const token = String(opciones.headers?.Authorization || '').replace('Bearer ', '');
  if (url.endsWith('/auth/v1/user')) return Response.json({ id: `persona-${token}` });
  if (url.endsWith('/rpc/kads_mi_acceso')) {
    if (token === 'pendiente') return Response.json({ message: 'sin acceso' }, { status: 403 });
    return Response.json([{ rol: token === 'dueno' ? 'owner' : 'socio', secciones: [] }]);
  }
  throw new Error(`consulta no prevista: ${url}`);
};
async function conPuerta(S, fn, { ahora } = {}) {
  const sb = supabase({ url: S.url, secret: 'servicio-falso' });
  const servidor = http.createServer(
    crearPuerta({ sb, key: KEY, origen: ORIGEN, fetcher: fetcherDePersonas, dormir: () => esperar(5), estaticos: path.join(tmp, 'sin-estaticos'), ...(ahora ? { ahora } : {}) }),
  );
  await new Promise((r) => servidor.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${servidor.address().port}`;
  // pedirLocal (http.request) para poder poner la cabecera Host; fetch no deja.
  const pedir = (ruta, { metodo = 'GET', persona = null, ip = '198.51.100.1', html = false } = {}) =>
    pedirLocal(base + ruta, {
      method: metodo,
      headers: { host: new URL(ORIGEN).host, 'x-real-ip': ip, ...(persona ? { cookie: `kads_sesion=${persona}` } : {}), ...(html ? { accept: 'text/html' } : {}) },
      signal: AbortSignal.timeout(10000),
    });
  try {
    return await fn(pedir);
  } finally {
    servidor.closeAllConnections?.();
    servidor.close();
  }
}
const cuerpoJson = async (r) => JSON.parse(await r.text());
const vigente = () => Date.now() + 60000;
const vencido = () => Date.now() - 60000;
const hace = (ms) => Date.now() - ms;

// ================================================================ 1) qué estado es (la tabla de datos.md)

test('estadoDelMotor: cada caso de datos.md', () => {
  const t = Date.now();
  const f = (o) => estadoDelMotor({ vence: new Date(t + 60000).toISOString(), fase: 'apagado', fase_desde: new Date(t - 5000).toISOString(), fallas: 0, ultima_falla: null, ...o }, t).estado;
  const antes = new Date(t - 60000).toISOString();
  assert.equal(f({ vence: antes, fase: 'apagado' }), 'apagado', 'turno vencido y apagado');
  assert.equal(f({ fase: 'preparando' }), 'preparando', 'preparando con turno vigente');
  assert.equal(f({ vence: antes, fase: 'preparando' }), 'falla', 'turno vencido y preparando = se cerró a la fuerza');
  assert.equal(f({ vence: antes, fase: 'listo' }), 'falla', 'turno vencido y listo = se cerró a la fuerza');
  assert.equal(f({ fase: 'apagado' }), 'preparando', 'turno vigente y apagado = acaba de tomar el turno');
  assert.equal(f({ fase: 'listo' }), 'listo', 'turno vigente y listo');
  assert.equal(f({ fase: 'preparando', fallas: 1 }), 'preparando', 'una sola falla todavía no es «falla»');
  assert.equal(f({ fase: 'preparando', fallas: 2 }), 'falla', '2 fallas seguidas: falla aunque otro motor lo esté intentando');
  assert.equal(f({ fase: 'apagado', fallas: 3 }), 'falla', '3 fallas y turno vigente que aún no anotó nada: falla');
  assert.equal(f({ fase: 'listo', fallas: 2 }), 'listo', 'si ya está listo, atiende');
  // La fase «apagado» que dejó un cierre a la fuerza (el disparador pone fase_desde y ultima_falla a la vez) sigue siendo falla;
  // la que dejó un apagado en orden DESPUÉS de la última falla (fase_desde posterior) es apagado.
  const falloYa = new Date(t - 30000).toISOString();
  assert.equal(f({ vence: antes, fase: 'apagado', fallas: 2, fase_desde: falloYa, ultima_falla: falloYa }), 'falla', '2 fallas y la fase «apagado» es de la propia falla');
  assert.equal(f({ vence: antes, fase: 'apagado', fallas: 2, ultima_falla: falloYa }), 'apagado', '2 fallas y luego se apagó en orden: apagado');
  assert.equal(estadoDelMotor({ vence: antes }, t).legado, true, 'sin columna fase: no se sabe');
  assert.equal(estadoDelMotor({ vence: new Date(t + 5000).toISOString() }, t).estado, 'listo', 'sin columna fase y con turno: se atiende como siempre');
  assert.equal(estadoDelMotor(undefined, t).estado, 'preparando', 'sin fila');
  const d = estadoDelMotor({ vence: antes, fase: 'listo', fase_desde: 'no es fecha' }, t);
  assert.equal(d.estado, 'falla');
  assert.equal(d.desde, antes, '«desde» de una falla es cuando venció el turno');
});

test('crearVida: avanza dentro del minuto = vive; más de un minuto sin avanzar = no', () => {
  assert.equal(typeof motorMod.crearVida, 'function', 'motor.mjs exporta crearVida');
  let t = 1_000_000;
  const v = motorMod.crearVida({ ahora: () => t });
  assert.equal(v.vive(), true, 'recién creado');
  t += 59_000;
  assert.equal(v.vive(), true, 'a los 59 s');
  t += 2_000;
  assert.equal(v.vive(), false, 'a los 61 s sin avanzar');
  v.marcar();
  assert.equal(v.vive(), true, 'avanzó');
  assert.equal(motorMod.VIDA.maximoMs, 60000);
});

test('crearVida mira también a la app: 1 minuto seguido sin respuesta = 503, una respuesta reinicia la cuenta, y arrancar o «Actualizar» solo valen hasta su tope', () => {
  assert.equal(typeof motorMod.crearVida, 'function');
  let t = 1_000_000;
  const v = motorMod.crearVida({ ahora: () => t });
  const avanza = (ms) => {
    t += ms;
    v.marcar(); // el ciclo del supervisor sigue avanzando: aquí solo se mide la app
  };
  avanza(300_000);
  assert.equal(v.vive(), true, 'antes de que exista la app no se mira');
  v.exentarApp(200_000); // arrancando (tope propio de 200 s)
  avanza(199_000);
  assert.equal(v.vive(), true, 'arrancando: su silencio no cuenta');
  avanza(2_000);
  assert.equal(v.vive(), false, 'pasado el tope del arranque, el silencio cuenta');
  v.appRespondio();
  v.exentarApp(0);
  assert.equal(v.vive(), true, 'ya arrancó');
  avanza(59_000);
  assert.equal(v.vive(), true, 'a los 59 s sin respuesta');
  v.appRespondio(); // una sola respuesta reinicia la cuenta
  avanza(59_000);
  assert.equal(v.vive(), true);
  avanza(2_000);
  assert.equal(v.vive(), false, 'más de un minuto seguido sin respuesta');
  v.appRespondio();
  v.exentarApp(600_000); // un tope más largo (10 minutos)
  avanza(599_000);
  assert.equal(v.vive(), true, 'dentro de su tope: no cuenta');
  avanza(2_000);
  assert.equal(v.vive(), false, 'pasado su tope de 10 minutos, cuenta');
  assert.equal(motorMod.TOPE_ARRANQUE_APP_MS, 200_000);
  assert.equal(motorMod.TOPE_ACTUALIZAR_MS, undefined, 'ya no hay reinicio por «Actualizar» en la nube (D-075)');
  assert.equal(motorMod.TOMAR_MS, 20_000);
});

test('vercel.json: la revisión de vida con los valores de api.md, y nada más cambió', () => {
  const v = JSON.parse(fs.readFileSync(path.join(RAIZ, 'vercel.json'), 'utf8'));
  const m = v.daemons.motor;
  assert.ok(m.livenessProbe, 'falta livenessProbe');
  const { httpGet, periodSeconds, timeoutSeconds, failureThreshold, ...otros } = m.livenessProbe;
  assert.deepEqual(httpGet, { port: motorMod.VIDA.puerto, path: motorMod.VIDA.ruta }, 'el puerto y la ruta son los de motor.mjs');
  assert.equal(httpGet.port, 8080);
  assert.equal(httpGet.path, '/vida');
  assert.equal(periodSeconds, 30);
  assert.equal(timeoutSeconds, 5);
  assert.equal(failureThreshold, 6);
  assert.deepEqual(otros, {}, 'ningún otro valor');
  assert.ok(timeoutSeconds < periodSeconds, 'la espera es menor que el período (lo pide Vercel)');
  // Peor caso: el motor se atasca justo después de una revisión buena. A los 60 s /vida empieza a decir 503; la primera revisión mala llega
  // a lo sumo 30 s después y hacen falta 6 seguidas: 60 + 30 + 5×30 = 240 s = 4 minutos (NUBE-008).
  const peor = motorMod.VIDA.maximoMs / 1000 + periodSeconds + (failureThreshold - 1) * periodSeconds;
  assert.equal(peor, 240);
  assert.deepEqual(m.instances, { iad1: 0 }, 'apagado por defecto');
  assert.deepEqual(m.resources, { requests: { memory: '8Gi' } });
  assert.equal(m.terminationGracePeriodSeconds, 3600);
  assert.equal(m.entrypoint, 'deploy/nube/Dockerfile');
});

// ================================================================ 2) las tres páginas

test('las tres páginas dicen cosas distintas, con el texto de EXPERIENCE.md, y solo «preparando» vuelve a consultar', () => {
  const p = { apagado: paginaEstado('apagado'), preparando: paginaEstado('preparando'), falla: paginaEstado('falla') };
  assert.equal(new Set(Object.values(p)).size, 3);
  assert.match(p.apagado, /Kads está apagada/);
  assert.match(p.apagado, /Quien administra puede encenderla en Vercel\. La app de la Mac sigue disponible\./);
  assert.match(p.preparando, /Estamos trayendo tus datos\. Suele tardar unos minutos\./);
  assert.match(p.falla, /Kads se detuvo/);
  assert.match(p.falla, /Se reinicia sola; si sigue igual en 10 minutos, revisa Vercel\./);
  for (const [estado, html] of Object.entries(p)) {
    assert.match(html, /Revisar de nuevo/, `${estado}: el botón`);
    assert.match(html, /<html lang="es"/);
    assert.doesNotMatch(html, /<script/i, `${estado}: sin scripts`);
    const visible = html.replace(/<style>[\s\S]*?<\/style>/g, '').replace(/<[^>]*>/g, ' ');
    assert.doesNotMatch(visible, /daemon|scale|lease|deploy|supabase|motor/i, `${estado}: sin palabras técnicas`);
    assert.doesNotMatch(html, /https?:\/\//, `${estado}: no pide nada de afuera`);
    assert.match(html, /<svg[^>]*aria-hidden="true"/, `${estado}: icono además del color`);
    assert.match(html, new RegExp(TEXTOS[estado].etiqueta), `${estado}: la palabra del estado`);
    assert.ok(huellasEnLinea(html).atributosEstilo.length >= 1);
  }
  assert.doesNotMatch(p.apagado, /http-equiv="refresh"/, 'apagado: no vuelve a consultar sola');
  assert.doesNotMatch(p.falla, /http-equiv="refresh"/, 'falla: no vuelve a consultar sola');
  assert.match(p.preparando, /<meta http-equiv="refresh" content="10">/, 'preparando: cada 10 segundos');
  assert.match(p.preparando, /Preparando Kads/);
});

// ================================================================ 3) la ruta /api/nube/estado y la puerta

test('GET /api/nube/estado: cualquiera ve «estado»; el dueño ve además desde, respaldo, copiaExterna y gb', async () => {
  const S = await baseFalsa();
  try {
    S.poner({ vence: vigente(), fase: 'listo', faseDesde: hace(3600_000), objeto: 'versiones/1-a', actualizado: hace(5000), copiaExterna: hace(86400_000 * 3), bytes: 2.5 * 1024 ** 3 });
    await conPuerta(S, async (pedir) => {
      for (const persona of [null, 'pendiente', 'socio']) {
        const r = await pedir('/api/nube/estado', { persona });
        assert.equal(r.status, 200, `${persona}`);
        assert.equal(r.headers.get('cache-control'), 'no-store');
        assert.match(r.headers.get('content-type'), /application\/json/);
        assert.deepEqual(await cuerpoJson(r), { estado: 'listo' }, `${persona} ve solo el estado`);
      }
      const r = await pedir('/api/nube/estado', { persona: 'dueno' });
      const d = await cuerpoJson(r);
      assert.deepEqual(Object.keys(d).sort(), ['copiaExterna', 'desde', 'estado', 'gb', 'respaldo']);
      assert.equal(d.estado, 'listo');
      assert.equal(d.gb, 2.5);
      assert.equal(new Date(d.respaldo).toISOString(), d.respaldo);
      assert.equal(new Date(d.copiaExterna).toISOString(), d.copiaExterna);
      assert.equal(new Date(d.desde).toISOString(), d.desde);
      // sin respaldo ni copia ni peso todavía: null, no un cero inventado
      S.poner({ objeto: null, actualizado: null, copiaExterna: null, bytes: null });
      const v = await cuerpoJson(await pedir('/api/nube/estado', { persona: 'dueno' }));
      assert.deepEqual([v.respaldo, v.copiaExterna, v.gb], [null, null, null]);
      // sin sesión y sin motor: responde igual (no pasa por el motor ni por el ingreso)
      S.poner({ vence: vencido(), fase: 'apagado' });
      const a = await pedir('/api/nube/estado');
      assert.equal(a.status, 200);
      assert.deepEqual(await cuerpoJson(a), { estado: 'apagado' });
      const h = await pedir('/api/nube/estado', { metodo: 'HEAD' });
      assert.equal(h.status, 200);
      const p = await pedir('/api/nube/estado', { metodo: 'POST', persona: 'dueno' });
      assert.equal(p.status, 405);
      assert.equal(S.encolados, 0, 'ninguna de estas llamadas llegó a la cola del motor');
    });
  } finally {
    S.cerrar();
  }
});

test('GET /api/nube/estado: 429 al pasar de 120 por minuto y dirección; 503 si Supabase no responde; aviso si falta el SQL', async () => {
  const S = await baseFalsa();
  try {
    S.poner({ vence: vencido(), fase: 'apagado' });
    let t = Date.now();
    await conPuerta(
      S,
      async (pedir) => {
        for (let i = 1; i <= 120; i++) assert.equal((await pedir('/api/nube/estado', { ip: '203.0.113.9' })).status, 200, `consulta ${i}`);
        const r = await pedir('/api/nube/estado', { ip: '203.0.113.9' });
        assert.equal(r.status, 429);
        assert.equal((await cuerpoJson(r)).codigo, 'DEMASIADAS_CONSULTAS');
        assert.ok(Number(r.headers.get('retry-after')) >= 1 && Number(r.headers.get('retry-after')) <= 60, r.headers.get('retry-after'));
        assert.equal((await pedir('/api/nube/estado', { ip: '203.0.113.10' })).status, 200, 'otra dirección no se ve afectada');
        t += 61_000;
        assert.equal((await pedir('/api/nube/estado', { ip: '203.0.113.9' })).status, 200, 'pasado el minuto vuelve a responder');
      },
      { ahora: () => t },
    );
    await conPuerta(S, async (pedir) => {
      S.poner({ caida: true });
      const r = await pedir('/api/nube/estado');
      assert.equal(r.status, 503, 'Supabase caído');
      assert.ok((await cuerpoJson(r)).error);
      S.poner({ caida: false, sinColumnas: true });
      const f = await pedir('/api/nube/estado', { ip: '198.51.100.50' });
      assert.equal(f.status, 503);
      const d = await cuerpoJson(f);
      assert.equal(d.codigo, 'SQL_SIN_PREPARAR');
      assert.match(d.error, /Falta preparar la base de datos: corre supabase-motor-2\.sql en Supabase\./);
    });
  } finally {
    S.cerrar();
  }
});

test('la puerta: apagado, preparando o con falla no encola nada y muestra su página; listo deja pasar', async () => {
  const S = await baseFalsa();
  try {
    S.respuesta = sellar({ status: 200, headers: [['content-type', 'application/json']], body: Buffer.from('{"ok":true}').toString('base64') }, KEY);
    await conPuerta(S, async (pedir) => {
      const casos = [
        ['apagado', { vence: vencido(), fase: 'apagado', fallas: 0 }, 'MOTOR_APAGADO', /Kads está apagada/],
        ['preparando', { vence: vigente(), fase: 'preparando', fallas: 0 }, 'MOTOR_PREPARANDO', /Estamos trayendo tus datos/],
        ['preparando', { vence: vigente(), fase: 'apagado', fallas: 0 }, 'MOTOR_PREPARANDO', /Estamos trayendo tus datos/],
        ['falla', { vence: vencido(), fase: 'listo', fallas: 0 }, 'MOTOR_FALLA', /Kads se detuvo/],
        ['falla', { vence: vigente(), fase: 'preparando', fallas: 2 }, 'MOTOR_FALLA', /Kads se detuvo/],
      ];
      for (const [estado, fila, codigo, texto] of casos) {
        S.poner(fila);
        const web = await pedir('/pagina-cualquiera', { persona: 'socio', html: true });
        const html = await web.text();
        assert.equal(web.status, 503, `${estado}: HTML 503`);
        assert.match(html, texto, `${estado}: su texto`);
        assert.equal(web.headers.get('cache-control'), 'no-store');
        const csp = web.headers.get('content-security-policy') || '';
        const dentro = huellasEnLinea(html);
        assert.ok(dentro.estilos.length >= 1 && dentro.estilos.every((x) => csp.includes(x)), `${estado}: el estilo va por huella`);
        assert.ok(dentro.atributosEstilo.every((x) => csp.includes(x)) && !/'unsafe-inline'/.test(csp), `${estado}: sin unsafe-inline`);
        assert.equal(/http-equiv="refresh"/.test(html), estado === 'preparando', `${estado}: solo preparando consulta sola`);
        const api = await pedir('/api/productos', { persona: 'socio' });
        assert.equal(api.status, 503, `${estado}: API 503`);
        const d = await cuerpoJson(api);
        assert.equal(d.codigo, codigo);
        assert.ok(d.error.length > 10);
        assert.equal(api.headers.get('retry-after'), estado === 'preparando' ? '10' : null);
      }
      assert.equal(S.encolados, 0, 'ningún pedido esperó a un motor que no podía atenderlo');
      S.poner({ vence: vigente(), fase: 'listo', fallas: 0 });
      const ok = await pedir('/api/productos', { persona: 'socio' });
      assert.equal(ok.status, 200);
      assert.deepEqual(await cuerpoJson(ok), { ok: true });
      assert.equal(S.encolados, 1, 'con el motor listo, el pedido sí entra a la cola');
    });
  } finally {
    S.cerrar();
  }
});

test('sin el segundo SQL la puerta se porta como siempre: con turno atiende, vencido muestra «Preparando Kads»', async () => {
  const S = await baseFalsa();
  try {
    S.respuesta = sellar({ status: 200, headers: [['content-type', 'application/json']], body: Buffer.from('{"ok":true}').toString('base64') }, KEY);
    S.poner({ sinColumnas: true, vence: vigente(), fase: 'apagado' }); // el estado real de la fila no se ve: la base no tiene las columnas
    await conPuerta(S, async (pedir) => {
      assert.equal((await pedir('/api/productos', { persona: 'socio' })).status, 200);
      S.poner({ vence: vencido() });
      const w = await pedir('/pagina', { persona: 'socio', html: true });
      assert.equal(w.status, 503);
      assert.match(await w.text(), /Preparando Kads/);
    });
  } finally {
    S.cerrar();
  }
});

// ================================================================ 4) el motor de verdad (procesos)

const procesos = new Set();
process.on('exit', () => {
  for (const pid of procesos) {
    try {
      process.kill(pid, 'SIGKILL');
    } catch {
      /* ya no estaba */
    }
  }
});
// La app del motor, de mentira: solo contesta lo que el supervisor pregunta.
const APP_FALSA = `
import http from 'node:http';
import fs from 'node:fs';
fs.writeFileSync(process.env.PRUEBA_PID, String(process.pid));
const lee = (f) => { try { return Number(fs.readFileSync(f, 'utf8')) || 0; } catch { return 0; } };
// PRUEBA_RETARDO_APP: archivo con los ms que tarda en contestar la pregunta del supervisor (una app ocupada). PRUEBA_ARRANQUE_APP_MS: tarda en abrir su puerto.
setTimeout(() => {
  http.createServer((req, res) => {
    if (req.url.startsWith('/__kads_motor')) {
      if (req.headers['x-kads-control'] !== process.env.KADS_CONTROL_MOTOR) return res.writeHead(404).end();
      // PRUEBA_OCUPADA: archivo con 1 = la app dice que tiene un trabajo en marcha.
      return setTimeout(() => res.end(lee(process.env.PRUEBA_OCUPADA) === 1 ? '{"ocupado":true}' : '{"ocupado":false}'), process.env.PRUEBA_RETARDO_APP ? lee(process.env.PRUEBA_RETARDO_APP) : 0);
    }
    if (process.env.PRUEBA_LOG) fs.appendFileSync(process.env.PRUEBA_LOG, req.url + '\\n');
    res.end('ok');
  }).listen(Number(process.env.PUERTO), '127.0.0.1');
}, Number(process.env.PRUEBA_ARRANQUE_APP_MS || 0));
`;
// Al terminar (bien o mal) no queda ningún motor ni app suelta.
const apps = new Set();
after(() => {
  for (const S of bases) S.cerrar();
  for (const archivo of apps) {
    try {
      procesos.add(Number(fs.readFileSync(archivo, 'utf8')));
    } catch {
      /* la app no había arrancado */
    }
  }
  for (const pid of procesos) {
    try {
      process.kill(pid, 'SIGKILL');
    } catch {
      /* ya no estaba */
    }
  }
});
let contador = 0;
// Una copia lenta de la imagen, de mentira: este módulo se carga antes de arrancar.mjs (NODE_OPTIONS --import) y hace esperar a fs.cp.
const RETARDO_COPIA = path.join(tmp, 'retardo-copia.mjs');
fs.writeFileSync(RETARDO_COPIA, `import fsp from 'node:fs/promises';
const cp = fsp.cp.bind(fsp);
fsp.cp = async (...a) => { await new Promise((r) => setTimeout(r, Number(process.env.PRUEBA_RETARDO_COPIA_MS || 0))); return cp(...a); };
`);
// via 'arrancar': el arranque de verdad (arrancar.mjs, que copia la imagen y luego inicia el motor). La imagen es una carpeta de prueba (KADS_IMAGEN).
async function arrancarMotor(S, { vidaMs = 1000, archivo = true, esperarListo = true, via = 'motor', retardoCopiaMs = 0, topeCopiaMs = null, tomarMs = null, arranqueAppMs = 0, sinAppMs = null } = {}) {
  const nombre = `m${++contador}`;
  const raiz = path.join(tmp, nombre, 'kads');
  const hogar = path.join(tmp, nombre, 'hogar');
  const imagen = path.join(tmp, nombre, 'imagen');
  await fsp.mkdir(path.join(raiz, 'temp'), { recursive: true });
  await fsp.mkdir(hogar, { recursive: true });
  if (via === 'arrancar') {
    for (const d of ['app/server', '.claude/skills', 'produccion']) await fsp.mkdir(path.join(imagen, d), { recursive: true });
    await fsp.writeFile(path.join(imagen, 'app', 'server', 'index.js'), APP_FALSA);
    await fsp.writeFile(path.join(imagen, '.claude', 'skills', 'una.md'), 'skill');
    await fsp.writeFile(path.join(imagen, 'produccion', 'a.js'), '//');
  } else {
    await fsp.mkdir(path.join(raiz, 'app', 'server'), { recursive: true });
    await fsp.writeFile(path.join(raiz, 'app', 'server', 'index.js'), APP_FALSA);
  }
  if (archivo) await fsp.writeFile(path.join(raiz, 'temp', 'dato.txt'), 'datos del usuario '.repeat(1000));
  const puerto = await puertoLibre();
  const puertoVida = await puertoLibre();
  const pidApp = path.join(tmp, nombre, 'app.pid');
  const logApp = path.join(tmp, nombre, 'app.log');
  const retardoApp = path.join(tmp, nombre, 'retardo-app.txt');
  const ocupada = path.join(tmp, nombre, 'ocupada.txt');
  const proc = spawn(process.execPath, [via === 'arrancar' ? ARRANCAR : MOTOR], {
    env: {
      PATH: process.env.PATH, HOME: hogar, TMPDIR: process.env.TMPDIR,
      KADS_SUPABASE_URL: S.url, KADS_SUPABASE_SERVICE_ROLE: 'servicio-falso', KADS_SUPABASE_ANON: 'anon-falso',
      KADS_CIFRADO: CLAVE_HEX, KADS_URL_PUBLICA: ORIGEN, KADS_RAIZ: raiz, KADS_HOME: hogar,
      PUERTO: String(puerto), KADS_PUERTO_VIDA: String(puertoVida), KADS_VIDA_MS: String(vidaMs), PRUEBA_PID: pidApp,
      ...(via === 'arrancar' ? { KADS_IMAGEN: imagen, NODE_OPTIONS: `--import=${pathToFileURL(RETARDO_COPIA).href}`, PRUEBA_RETARDO_COPIA_MS: String(retardoCopiaMs) } : {}),
      ...(topeCopiaMs ? { KADS_TOPE_COPIA_MS: String(topeCopiaMs) } : {}),
      ...(tomarMs ? { KADS_TOMAR_MS: String(tomarMs) } : {}),
      ...(sinAppMs ? { KADS_SIN_APP_MS: String(sinAppMs) } : {}),
      PRUEBA_OCUPADA: ocupada,
      PRUEBA_LOG: logApp, PRUEBA_RETARDO_APP: retardoApp, PRUEBA_ARRANQUE_APP_MS: String(arranqueAppMs),
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  procesos.add(proc.pid);
  apps.add(pidApp);
  const verPidApp = () => {
    try {
      return Number(fs.readFileSync(pidApp, 'utf8')) || 0;
    } catch {
      return 0;
    }
  };
  let texto = '';
  proc.stdout.on('data', (d) => (texto += d));
  proc.stderr.on('data', (d) => (texto += d));
  const sale = new Promise((r) => proc.once('exit', (codigo, senal) => r({ codigo, senal })));
  const M = {
    proc, raiz, sale, puertoVida, texto: () => texto, pidApp: () => verPidApp(),
    retardarApp: (ms) => fs.writeFileSync(retardoApp, String(ms)),
    ocupar: (si) => fs.writeFileSync(ocupada, si ? '1' : '0'),
    golpes: (ruta) => (fs.existsSync(logApp) ? fs.readFileSync(logApp, 'utf8').split('\n').filter((l) => l === ruta).length : 0),
    vida: (ms = 1500) => fetch(`http://127.0.0.1:${puertoVida}/vida`, { signal: AbortSignal.timeout(ms) }).then((r) => r.status, () => 'sin-respuesta'),
    async matarDeVerdad() {
      // Como Vercel (SIGKILL de inmediato) y sin dejar la app suelta con su puerto.
      for (const pid of [proc.pid, verPidApp()]) {
        try {
          if (pid) process.kill(pid, 'SIGKILL');
        } catch {
          /* ya no estaba */
        }
      }
      await sale;
    },
  };
  M.vivo = () => hasta(async () => (await M.vida()) === 200, 20000, 'que /vida conteste');
  M.listo = () => hasta(() => (proc.exitCode !== null ? Promise.reject(new Error(`el motor salió: ${texto}`)) : S.fase === 'listo' && S.dueno), 60000, 'que el motor quede listo');
  if (esperarListo) await M.listo();
  return M;
}
// Lo que hace Vercel con la revisión de vida, a escala: cada `periodoMs`, `timeoutMs` de espera y `umbral` fallas seguidas = SIGKILL.
function vigilante(M, { periodoMs = 300, timeoutMs = 500, umbral = 6 } = {}) {
  let seguidas = 0;
  const v = { reinicios: 0, cuando: null, parar: () => clearInterval(id), t0: Date.now() };
  const id = setInterval(async () => {
    const r = await M.vida(timeoutMs);
    seguidas = r === 200 ? 0 : seguidas + 1;
    if (seguidas >= umbral && !v.cuando) {
      v.cuando = Date.now();
      v.reinicios++;
      clearInterval(id);
      M.matarDeVerdad();
    }
  }, periodoMs);
  return v;
}
const estadoVisto = async (S, persona = 'dueno', ip = '198.51.100.7') => conPuerta(S, async (pedir) => cuerpoJson(await pedir('/api/nube/estado', { persona, ip })));

const motores = [];

motores.push(['MOTOR: apaga en orden -> anota preparando y listo, el peso, sale con 0 y la página dice «apagado»', async () => {
  const S = await baseFalsa();
  const M = await arrancarMotor(S);
  try {
    assert.deepEqual(S.historialFase.slice(0, 2), ['preparando', 'listo'], 'primero preparando, luego listo');
    assert.equal(await M.vida(), 200, '/vida contesta con el motor en marcha');
    await hasta(() => S.objeto, 20000, 'el primer respaldo');
    assert.equal((await estadoVisto(S)).estado, 'listo');
    M.proc.kill('SIGTERM');
    const fin = await Promise.race([M.sale, esperar(30000).then(() => 'colgado')]);
    assert.notEqual(fin, 'colgado', M.texto());
    assert.equal(fin.codigo, 0, M.texto());
    assert.equal(S.fase, 'apagado', 'al soltar el turno deja la fase en apagado');
    assert.equal(S.fallas, 0);
    const d = await estadoVisto(S);
    assert.equal(d.estado, 'apagado');
    assert.equal(await M.vida(500), 'sin-respuesta', 'ya salió: nada responde');
    await conPuerta(S, async (pedir) => {
      const html = await (await pedir('/', { persona: 'socio', html: true })).text();
      assert.match(html, /Kads está apagada/);
      assert.doesNotMatch(html, /http-equiv="refresh"|<script/, 'apagado: la página no vuelve a consultar sola');
    });
  } finally {
    await M.matarDeVerdad();
    S.cerrar();
  }
}]);

motores.push(['MOTOR: esperando el turno de otro motor, /vida contesta 200 desde el primer segundo (más de la ventana) y no anota fase', async () => {
  const S = await baseFalsa();
  S.poner({ dueno: crypto.randomUUID(), cerca: 5, vence: Date.now() + 60000, fase: 'listo' }); // otro motor lo tiene
  const M = await arrancarMotor(S, { vidaMs: 1000, esperarListo: false });
  try {
    await M.vivo(); // contesta apenas arranca, sin tener el turno
    const t0 = Date.now();
    let respuestas = 0;
    while (Date.now() - t0 < 6000) {
      assert.equal(await M.vida(), 200, `a los ${Date.now() - t0} ms esperando turno`);
      respuestas++;
      await esperar(250);
    }
    assert.ok(respuestas >= 15);
    assert.deepEqual(S.historialFase, [], 'sin turno no anota nada');
    assert.equal(S.fase, 'listo', 'no pisa la fase del otro motor');
  } finally {
    await M.matarDeVerdad();
    S.cerrar();
  }
}]);

motores.push(['MOTOR: restaurando 20 veces más que la ventana: /vida sigue en 200, se muestra «preparando», nada se encola y el vigilante no lo reinicia', async () => {
  const S = await baseFalsa();
  const A = await arrancarMotor(S); // publica un respaldo y se cierra a la fuerza
  await hasta(() => S.objeto, 20000, 'el respaldo de A');
  await A.matarDeVerdad();
  S.poner({ vence: Date.now() - 1 }); // pasó el tiempo: el turno de A venció
  S.retardoGet = 22000; // la restauración tarda 22 s con una ventana de 1 s (20 minutos con la de 1 minuto)
  const B = await arrancarMotor(S, { vidaMs: 1000, archivo: false, esperarListo: false });
  await B.vivo();
  const v = vigilante(B);
  try {
    await hasta(() => S.dueno && S.fase === 'preparando', 15000, 'que B anote preparando');
    const t0 = Date.now();
    let vistas = 0,
      pedidasAlPuerto = false;
    while (S.fase !== 'listo') {
      assert.equal(await B.vida(), 200, `restaurando, a los ${Date.now() - t0} ms`);
      vistas++;
      if (!pedidasAlPuerto) {
        pedidasAlPuerto = true;
        assert.equal((await estadoVisto(S)).estado, 'preparando', 'mientras restaura se dice que se prepara');
        await conPuerta(S, async (pedir) => {
          const w = await pedir('/', { persona: 'socio', html: true });
          assert.equal(w.status, 503);
          assert.match(await w.text(), /Estamos trayendo tus datos/);
        });
        assert.equal(S.encolados, 0);
      }
      assert.ok(Date.now() - t0 < 60000, 'la restauración simulada debía terminar');
      await esperar(250);
    }
    const duro = Date.now() - t0;
    console.log(`MEDIDA restauración simulada: ${vistas} revisiones de vida seguidas en 200 durante ${duro} ms (ventana de 1000 ms)`);
    assert.ok(duro >= 15000, `la restauración tenía que tardar mucho más que la ventana (${duro} ms)`);
    assert.equal(v.reinicios, 0, 'el vigilante nunca lo reinicia');
    assert.equal(S.fallas, 0, 'llegar a listo pone las fallas en cero (A se cerró a la fuerza: fue 1)');
    await hasta(() => S.medidas.length > 0, 10000, 'que anote el peso');
    assert.ok(S.bytes > 10000, `anotó el peso de los datos activos (${S.bytes} bytes)`);
    assert.equal((await estadoVisto(S)).estado, 'listo');
  } finally {
    v.parar();
    await A.matarDeVerdad();
    await B.matarDeVerdad();
    S.cerrar();
  }
}]);

motores.push(['MOTOR: el ciclo se atasca -> /vida pasa a 503 pasada la ventana y el vigilante lo reinicia (SIGKILL), 4 minutos a escala', async () => {
  const S = await baseFalsa();
  const M = await arrancarMotor(S, { vidaMs: 1000 });
  const v = vigilante(M);
  try {
    assert.equal(await M.vida(), 200);
    const t0 = Date.now();
    S.poner({ colgarTomar: true }); // la próxima consulta de pedidos no contesta: el ciclo se queda esperando
    await hasta(async () => (await M.vida()) === 503, 10000, 'que /vida diga 503');
    const hasta503 = Date.now() - t0;
    console.log(`MEDIDA ciclo atascado: /vida dijo 503 a los ${hasta503} ms (ventana de 1000 ms)`);
    assert.ok(hasta503 >= 700 && hasta503 < 4000, `${hasta503} ms`);
    const fin = await Promise.race([M.sale, esperar(20000).then(() => 'sigue vivo')]);
    assert.notEqual(fin, 'sigue vivo', 'el vigilante tenía que reiniciarlo');
    assert.equal(fin.senal, 'SIGKILL', 'Vercel reinicia con SIGKILL, sin avisar');
    assert.equal(v.reinicios, 1);
    const reinicio = v.cuando - t0;
    console.log(`MEDIDA ciclo atascado: reiniciado a los ${reinicio} ms (ventana 1000 ms + hasta 7 revisiones de 300 ms)`);
    assert.ok(reinicio >= 1000 + 5 * 300 - 400 && reinicio <= 1000 + 7 * 300 + 500 + 1500, `${reinicio} ms`);
    // el cierre fue a la fuerza: con el turno vencido se ve la falla
    S.poner({ vence: Date.now() - 1 });
    assert.equal((await estadoVisto(S)).estado, 'falla');
  } finally {
    v.parar();
    await M.matarDeVerdad();
    S.cerrar();
  }
}]);

motores.push(['MOTOR: congelado a propósito (SIGSTOP) -> no contesta, el vigilante lo reinicia; el mismo motor sin congelar no se reinicia', async () => {
  const S = await baseFalsa();
  const sano = await arrancarMotor(S, { vidaMs: 1000 });
  const vs = vigilante(sano);
  await esperar(3000);
  assert.equal(vs.reinicios, 0, 'un motor sano, mirado durante 3 s a escala, no se reinicia');
  vs.parar();
  await sano.matarDeVerdad();
  S.poner({ vence: Date.now() - 1 });
  const M = await arrancarMotor(S, { vidaMs: 1000 });
  const v = vigilante(M);
  try {
    process.kill(M.proc.pid, 'SIGSTOP');
    assert.equal(await M.vida(500), 'sin-respuesta', 'congelado: no contesta');
    const fin = await Promise.race([M.sale, esperar(20000).then(() => 'sigue vivo')]);
    assert.notEqual(fin, 'sigue vivo', 'el vigilante tenía que reiniciarlo');
    assert.equal(fin.senal, 'SIGKILL');
    assert.equal(v.reinicios, 1);
  } finally {
    v.parar();
    try {
      process.kill(M.proc.pid, 'SIGCONT');
    } catch {
      /* ya no estaba */
    }
    await M.matarDeVerdad();
    S.cerrar();
  }
}]);

motores.push(['MOTOR: cierre a la fuerza -> «falla»; el siguiente, si también cae, la mantiene; al llegar a listo vuelve a «listo»', async () => {
  const S = await baseFalsa({ leaseMs: 18000 });
  const A = await arrancarMotor(S);
  await hasta(() => S.objeto, 20000, 'el respaldo de A');
  assert.equal((await estadoVisto(S)).estado, 'listo');
  await A.matarDeVerdad(); // sin avisar: sigue con fase «listo» y el turno por vencer
  const t0 = Date.now();
  await hasta(async () => (await estadoVisto(S)).estado === 'falla', 40000, 'que se vea la falla al vencer el turno');
  console.log(`MEDIDA cierre a la fuerza: la falla se vio ${Date.now() - t0} ms después, al vencer el turno (turno simulado de 18 s)`);
  const vista = await estadoVisto(S);
  assert.equal(vista.estado, 'falla');
  await conPuerta(S, async (pedir) => {
    const html = await (await pedir('/', { persona: 'socio', html: true })).text();
    assert.match(html, /Kads se detuvo/);
    assert.match(html, /Se reinicia sola; si sigue igual en 10 minutos, revisa Vercel\./);
    assert.doesNotMatch(html, /http-equiv="refresh"/);
  });
  // Otro motor intenta: restaura despacio y cae también (segunda falla seguida).
  S.retardoGet = 60000;
  const B = await arrancarMotor(S, { vidaMs: 1000, archivo: false, esperarListo: false });
  let C = null;
  try {
    await hasta(() => S.dueno && S.fase === 'preparando', 15000, 'que B anote preparando');
    assert.equal(S.fallas, 1, 'A no salió en orden: una falla');
    assert.equal((await estadoVisto(S)).estado, 'preparando', 'con una sola falla, B está preparándose');
    const duenoB = S.dueno;
    await B.matarDeVerdad();
    S.poner({ vence: Date.now() - 1 });
    S.retardoGet = 25000;
    C = await arrancarMotor(S, { vidaMs: 1000, archivo: false, esperarListo: false });
    await hasta(() => S.dueno !== duenoB && S.fase === 'preparando', 15000, 'que C tome el turno y anote preparando');
    assert.equal(S.fallas, 2, 'B tampoco salió en orden: dos seguidas');
    assert.equal((await estadoVisto(S)).estado, 'falla', 'con 2 fallas seguidas se muestra falla aunque C lo esté intentando');
    assert.equal(await C.vida(), 200, 'C responde la revisión de vida mientras restaura');
    await C.listo();
    assert.equal(S.fallas, 0, 'al quedar listo, las fallas vuelven a cero');
    assert.equal((await estadoVisto(S)).estado, 'listo');
  } finally {
    await B.matarDeVerdad();
    await C?.matarDeVerdad();
    S.cerrar();
  }
}]);

motores.push(['ARRANQUE: con la copia de la imagen lenta, /vida contesta 200 todo el tiempo (antes de tener turno) y el motor entra al ciclo sin soltar el puerto', async () => {
  const S = await baseFalsa();
  // 4 llamadas a fs.cp de 3 s: unos 12 s de copia con una ventana de 1 s
  const M = await arrancarMotor(S, { via: 'arrancar', retardoCopiaMs: 3000, esperarListo: false });
  let v = null;
  try {
    await M.vivo();
    v = vigilante(M);
    const t0 = Date.now();
    let copiando = 0,
      total = 0;
    while (S.fase !== 'listo') {
      const r = await M.vida();
      assert.equal(r, 200, `a los ${Date.now() - t0} ms (${S.dueno ? 'ya con turno' : 'copiando'}): ${M.texto()}`);
      if (!S.dueno) copiando++;
      total++;
      assert.ok(Date.now() - t0 < 60000, 'tenía que quedar listo');
      await esperar(200);
    }
    console.log(`MEDIDA arranque con copia lenta: ${copiando} de ${total} revisiones cayeron durante la copia, todas en 200; luego listo a los ${Date.now() - t0} ms`);
    assert.ok(copiando >= 20, `la copia tenía que durar más que la ventana (${copiando} revisiones)`);
    for (let i = 0; i < 8; i++) {
      assert.equal(await M.vida(), 200, 'ya en el ciclo, la misma revisión sigue contestando');
      await esperar(250);
    }
    assert.doesNotMatch(M.texto(), /no pudo abrir el puerto/, 'el puerto se abrió una sola vez');
    assert.equal(v.reinicios, 0, 'el vigilante no lo reinicia');
    assert.deepEqual(S.historialFase.slice(0, 2), ['preparando', 'listo']);
    assert.ok(fs.existsSync(path.join(M.raiz, 'produccion', 'a.js')) && fs.existsSync(path.join(M.raiz, '.claude', 'skills', 'una.md')), 'la imagen se copió entera');
  } finally {
    v?.parar();
    await M.matarDeVerdad();
    S.cerrar();
  }
}]);

motores.push(['ARRANQUE: una copia colgada sin fin deja /vida en 503 pasado el tope (aquí 2 s) y el vigilante la reinicia', async () => {
  const S = await baseFalsa();
  const M = await arrancarMotor(S, { via: 'arrancar', retardoCopiaMs: 2_000_000_000, topeCopiaMs: 2000, esperarListo: false });
  let v = null;
  try {
    await M.vivo();
    const t0 = Date.now();
    v = vigilante(M);
    await hasta(async () => (await M.vida()) === 503, 15000, 'que /vida diga 503 con la copia colgada');
    const ms = Date.now() - t0;
    console.log(`MEDIDA copia colgada: /vida dijo 503 a los ${ms} ms (tope 2000 ms, ventana 1000 ms)`);
    assert.ok(ms >= 2000, `no podía decir 503 antes del tope (${ms} ms)`);
    assert.equal(S.dueno, null, 'nunca llegó a tomar el turno');
    const fin = await Promise.race([M.sale, esperar(20000).then(() => 'sigue vivo')]);
    assert.notEqual(fin, 'sigue vivo', 'el vigilante tenía que reiniciarlo');
    assert.equal(fin.senal, 'SIGKILL');
  } finally {
    v?.parar();
    await M.matarDeVerdad();
    S.cerrar();
  }
}]);

// ---------------------------------------------------------------- T18-1: un tropiezo de Supabase al pedir trabajo no apaga el motor
const sigueVivo = (M) => M.proc.exitCode === null && M.proc.signalCode === null;
async function pedidoSale(S, M, n) {
  const id = S.encolarPedido(n);
  await hasta(() => S.pedidos.get(id).estado === 'listo', 20000, `que el pedido ${n} termine`);
  assert.equal(M.golpes(`/ping-${n}`), 1, `el pedido ${n} llegó a la app una sola vez`);
  return id;
}
motores.push(['TOMAR: un 503 de Supabase al pedir trabajo -> se anota, se espera 1 s y el motor sigue (y el pedido sale una sola vez)', async () => {
  const S = await baseFalsa();
  const M = await arrancarMotor(S, { vidaMs: 4000 });
  try {
    S.poner({ tomarFalla: { modo: '503', veces: 1 } });
    await hasta(() => S.tomarFallos === 1, 10000, 'que falle una consulta de pedidos');
    await pedidoSale(S, M, 1);
    assert.ok(sigueVivo(M), `el motor seguía vivo (${JSON.stringify(await Promise.race([M.sale, esperar(10).then(() => null)]))})\\n${M.texto()}`);
    assert.equal(await M.vida(), 200);
    assert.match(M.texto(), /No se pudo pedir trabajo a Supabase \(503\); se reintenta en 1 s\./);
    assert.doesNotMatch(M.texto(), /servicio-falso|anon-falso|caída breve/, 'el registro no lleva datos sensibles ni el texto de la base');
    assert.equal(S.fase, 'listo');
  } finally {
    await M.matarDeVerdad();
    S.cerrar();
  }
}]);

motores.push(['TOMAR: una conexión cortada (3 veces seguidas) tampoco lo apaga', async () => {
  const S = await baseFalsa();
  const M = await arrancarMotor(S, { vidaMs: 6000 });
  try {
    S.poner({ tomarFalla: { modo: 'cortar', veces: 3 } });
    await hasta(() => S.tomarFallos === 3, 15000, 'tres cortes');
    await pedidoSale(S, M, 2);
    assert.ok(sigueVivo(M), M.texto());
    assert.equal(await M.vida(), 200);
  } finally {
    await M.matarDeVerdad();
    S.cerrar();
  }
}]);

motores.push(['TOMAR: una respuesta lenta se corta a su límite (aquí 1,5 s; 20 s de verdad), /vida no cae y el pedido que llegó tarde queda «por revisar», sin ejecutarse', async () => {
  const S = await baseFalsa();
  const M = await arrancarMotor(S, { vidaMs: 6000, tomarMs: 1500 });
  try {
    S.poner({ tomarFalla: { modo: 'lento', ms: 6000, veces: 1 } }); // la base tarda 6 s: el motor se cansa a los 1,5 s
    const perdido = S.encolarPedido(10); // lo toma esa consulta lenta, ya sin nadie esperándola
    const t0 = Date.now();
    await hasta(() => S.tomarFallos === 1, 10000, 'la consulta lenta');
    let caidas = 0,
      vistas = 0;
    while (Date.now() - t0 < 9000) {
      if ((await M.vida()) !== 200) caidas++;
      vistas++;
      await esperar(200);
    }
    console.log(`MEDIDA consulta lenta: ${vistas} revisiones de /vida en 9 s, ${caidas} fuera de 200`);
    assert.equal(caidas, 0, '/vida no cae por una consulta lenta (con 120 s de espera caería a los 6 s)');
    assert.ok(sigueVivo(M), M.texto());
    assert.match(M.texto(), /No se pudo pedir trabajo a Supabase \(TimeoutError\)/);
    // La base alcanzó a entregar ese pedido al motor que ya se había cansado: queda «por revisar» (la puerta contesta «revisa su estado»), nunca se ejecuta.
    await hasta(() => S.pedidos.get(perdido).estado === 'incierto', 15000, 'que el pedido sin dueño quede incierto');
    assert.equal(M.golpes('/ping-10'), 0, 'no se ejecutó (repetirlo podría cobrar dos veces)');
    await pedidoSale(S, M, 11);
  } finally {
    await M.matarDeVerdad();
    S.cerrar();
  }
}]);

motores.push(['TOMAR: un pedido que Supabase entregó justo antes del corte no se pierde en silencio ni se ejecuta dos veces: queda «incierto»', async () => {
  const S = await baseFalsa();
  const M = await arrancarMotor(S, { vidaMs: 6000 });
  try {
    const id = S.encolarPedido(20);
    S.poner({ tomarFalla: { modo: 'perdido', veces: 1 } });
    await hasta(() => S.pedidos.get(id).estado === 'incierto', 15000, 'que el pedido quede incierto');
    assert.equal(M.golpes('/ping-20'), 0, 'no se ejecutó');
    // la base cambia un instante antes de que el motor escriba su aviso: se espera el aviso, no solo el estado
    await hasta(() => /Un pedido quedó sin dueño tras un corte; se marcó «por revisar» y no se ejecutó\./.test(M.texto()), 5000, 'el aviso del pedido sin dueño');
    assert.ok(sigueVivo(M));
    await pedidoSale(S, M, 21); // los pedidos siguientes siguen saliendo
    assert.equal(M.golpes('/ping-20'), 0);
  } finally {
    await M.matarDeVerdad();
    S.cerrar();
  }
}]);

motores.push(['TOMAR: si Supabase no vuelve y el turno (70 s) vence, ESO sí cierra el motor (con código 1); antes de eso sigue reintentando', async () => {
  const S = await baseFalsa();
  const M = await arrancarMotor(S, { vidaMs: 6000 });
  try {
    const t0 = Date.now();
    S.poner({ caida: true }); // todo falla, también las renovaciones del turno
    await esperar(5000);
    assert.ok(sigueVivo(M), 'a los 5 s de caída el motor sigue');
    assert.match(M.texto(), /No se pudo pedir trabajo a Supabase/);
    const fin = await Promise.race([M.sale, esperar(110000).then(() => 'sigue vivo')]);
    assert.notEqual(fin, 'sigue vivo', 'con el turno vencido tenía que cerrarse');
    const seg = Math.round((Date.now() - t0) / 1000);
    console.log(`MEDIDA Supabase caído: el motor se cerró a los ${seg} s (turno de 70 s), código ${fin.codigo}`);
    assert.equal(fin.codigo, 1);
    assert.ok(seg >= 60 && seg <= 100, `${seg} s`);
  } finally {
    await M.matarDeVerdad();
    S.cerrar();
  }
}]);

// ---------------------------------------------------------------- T18-2: la app congelada
motores.push(['APP: congelada (SIGSTOP) con el supervisor dando vueltas normales -> /vida pasa a 503 al minuto (aquí 1 s) y el vigilante lo reinicia', async () => {
  const S = await baseFalsa();
  const M = await arrancarMotor(S, { vidaMs: 1000 });
  const v = vigilante(M);
  try {
    for (let i = 0; i < 8; i++) {
      assert.equal(await M.vida(), 200, 'con la app sana, 200');
      await esperar(250);
    }
    const llamadas = S.tomarLlamadas;
    const t0 = Date.now();
    process.kill(M.pidApp(), 'SIGSTOP');
    await hasta(async () => (await M.vida()) === 503, 10000, '/vida 503 con la app congelada');
    const ms = Date.now() - t0;
    console.log(`MEDIDA app congelada: /vida dijo 503 a los ${ms} ms (ventana de 1000 ms), mientras el supervisor seguía dando vueltas (${S.tomarLlamadas - llamadas} consultas de pedidos)`);
    assert.ok(ms >= 600 && ms < 5000, `${ms} ms`);
    assert.ok(S.tomarLlamadas > llamadas, 'el ciclo del supervisor seguía en marcha: lo que falla es la app');
    const fin = await Promise.race([M.sale, esperar(20000).then(() => 'sigue vivo')]);
    assert.notEqual(fin, 'sigue vivo', 'el vigilante tenía que reiniciarlo');
    assert.equal(fin.senal, 'SIGKILL');
  } finally {
    v.parar();
    try {
      process.kill(M.pidApp(), 'SIGCONT');
    } catch {
      /* ya no estaba */
    }
    await M.matarDeVerdad();
    S.cerrar();
  }
}]);

motores.push(['APP: ocupada, que contesta tarde pero contesta (0,7 s con 1 s de espera) -> /vida sigue en 200 y no se reinicia', async () => {
  const S = await baseFalsa();
  const M = await arrancarMotor(S, { vidaMs: 3000 });
  M.retardarApp(700);
  const v = vigilante(M);
  try {
    const t0 = Date.now();
    let n = 0;
    while (Date.now() - t0 < 9000) {
      assert.equal(await M.vida(), 200, `a los ${Date.now() - t0} ms con la app lenta`);
      n++;
      await esperar(200);
    }
    assert.ok(n > 30);
    assert.equal(v.reinicios, 0, 'no se reinicia');
    assert.ok(sigueVivo(M));
  } finally {
    v.parar();
    await M.matarDeVerdad();
    S.cerrar();
  }
}]);

motores.push(['APP: arrancando despacio (4 s sin abrir su puerto) no cuenta: /vida sigue en 200 durante todo el arranque', async () => {
  const S = await baseFalsa();
  const M = await arrancarMotor(S, { vidaMs: 1000, arranqueAppMs: 4000, esperarListo: false });
  try {
    await M.vivo();
    const t0 = Date.now();
    while (S.fase !== 'listo') {
      assert.equal(await M.vida(), 200, `a los ${Date.now() - t0} ms con la app arrancando`);
      assert.ok(Date.now() - t0 < 30000);
      await esperar(200);
    }
    assert.ok(Date.now() - t0 >= 3000, 'la app tardó en abrir su puerto');
    for (let i = 0; i < 6; i++) {
      assert.equal(await M.vida(), 200);
      await esperar(250);
    }
  } finally {
    await M.matarDeVerdad();
    S.cerrar();
  }
}]);

// ---------------------------------------------------------------- el apagado que coincide con un latido
motores.push(['APAGADO: con una renovación del turno en vuelo, espera a que termine y suelta el turno al final (no lo vuelve a tomar)', async () => {
  const S = await baseFalsa();
  const M = await arrancarMotor(S, { vidaMs: 4000 });
  try {
    S.poner({ retardoArrendar: 3000 }); // la próxima renovación (cada 15 s) tarda 3 s en llegar a la base
    await hasta(() => S.arrendarEnVuelo, 30000, 'que salga la renovación del turno');
    M.proc.kill('SIGTERM'); // justo cuando está en vuelo
    const fin = await Promise.race([M.sale, esperar(30000).then(() => 'colgado')]);
    assert.notEqual(fin, 'colgado', M.texto());
    assert.equal(fin.codigo, 0, M.texto());
    await esperar(4500); // lo que hubiera quedado en vuelo ya llegó
    assert.ok(S.vence <= Date.now(), `el turno quedó soltado (le faltaban ${S.vence - Date.now()} ms)`);
    assert.equal(S.fase, 'apagado');
    assert.equal((await estadoVisto(S)).estado, 'apagado');
  } finally {
    await M.matarDeVerdad();
    S.cerrar();
  }
}]);

motores.push(['MOTOR: si el guardado final falla, igual suelta el turno y sale con 1 (T14 se conserva)', async () => {
  const S = await baseFalsa();
  const M = await arrancarMotor(S);
  try {
    await hasta(() => S.objeto, 20000, 'la primera versión publicada');
    fs.writeFileSync(path.join(M.raiz, 'temp', 'cambio.txt'), 'algo nuevo');
    S.poner({ storageFalla: true });
    const antes = S.soltados;
    M.proc.kill('SIGTERM');
    const fin = await Promise.race([M.sale, esperar(30000).then(() => 'colgado')]);
    assert.notEqual(fin, 'colgado', 'tenía que salir');
    assert.equal(fin.codigo, 1, `sale con código 1 (hay: ${JSON.stringify(fin)})\n${M.texto()}`);
    assert.equal(S.soltados, antes + 1, 'soltó el turno aunque guardar falló');
  } finally {
    await M.matarDeVerdad();
    S.cerrar();
  }
}]);

// ---------------------------------------------------------------- (cierre de T21) el apagado no se queda esperando una app que ya no contesta
const sinAppMs = 4000; // «2 minutos seguidos» a escala (KADS_SIN_APP_MS solo puede acortarlos)
const finDelMotor = (M, ms) => Promise.race([M.sale, esperar(ms).then(() => 'sigue vivo')]);

motores.push(['APAGADO: app congelada (SIGSTOP) + SIGTERM -> deja de esperar tras el tiempo sin respuesta, cierra la app, guarda, suelta el turno y sale con 0', async () => {
  const S = await baseFalsa();
  const M = await arrancarMotor(S, { vidaMs: 60000, sinAppMs });
  try {
    await hasta(() => S.objeto, 20000, 'el primer respaldo');
    const pid = M.pidApp();
    process.kill(pid, 'SIGSTOP');
    const antes = S.soltados;
    const t0 = Date.now();
    M.proc.kill('SIGTERM');
    const fin = await finDelMotor(M, 30000);
    assert.notEqual(fin, 'sigue vivo', `tenía que dejar de esperar a la app congelada\n${M.texto()}`);
    const ms = Date.now() - t0;
    console.log(`MEDIDA apagado con la app congelada: salió a los ${ms} ms (límite ${sinAppMs} ms sin respuesta)`);
    assert.equal(fin.codigo, 0, M.texto());
    assert.ok(ms >= sinAppMs - 500, `no corta antes del tiempo (${ms} ms)`);
    assert.equal(S.soltados, antes + 1, 'soltó el turno');
    assert.equal(S.fase, 'apagado');
    assert.match(M.texto(), /La app no contesta; el motor se apaga/);
    assert.throws(() => process.kill(pid, 0), 'la app (congelada) ya fue cerrada');
  } finally {
    try {
      process.kill(M.pidApp(), 'SIGCONT');
    } catch {
      /* ya no estaba */
    }
    await M.matarDeVerdad();
    S.cerrar();
  }
}]);

motores.push(['APAGADO: la app muere mientras el motor espera su trabajo -> sale enseguida (sin esperar el tiempo sin respuesta ni escrituras) y suelta el turno', async () => {
  const S = await baseFalsa();
  const M = await arrancarMotor(S, { vidaMs: 60000, sinAppMs: 60000 }); // tiempo largo a propósito: si esperara, no saldría
  try {
    await hasta(() => S.objeto, 20000, 'el primer respaldo');
    M.ocupar(true); // un trabajo en marcha: salir() espera
    await esperar(300);
    const antes = S.soltados;
    M.proc.kill('SIGTERM');
    assert.equal(await finDelMotor(M, 4000), 'sigue vivo', 'con la app sana y un trabajo, espera');
    const t0 = Date.now();
    process.kill(M.pidApp(), 'SIGKILL'); // la app muere con el motor apagándose
    const fin = await finDelMotor(M, 20000);
    assert.notEqual(fin, 'sigue vivo', `tenía que salir al saber que la app murió\n${M.texto()}`);
    console.log(`MEDIDA app muerta durante el apagado: el motor salió ${Date.now() - t0} ms después`);
    assert.equal(fin.codigo, 0, M.texto());
    assert.equal(S.soltados, antes + 1, 'soltó el turno');
    assert.match(M.texto(), /La app ya no está/);
  } finally {
    await M.matarDeVerdad();
    S.cerrar();
  }
}]);

motores.push(['APAGADO: la app deja de contestar un rato y vuelve (menos del tiempo) -> no se corta el trabajo; sigue esperando y sale cuando termina', async () => {
  const S = await baseFalsa();
  const M = await arrancarMotor(S, { vidaMs: 60000, sinAppMs });
  try {
    await hasta(() => S.objeto, 20000, 'el primer respaldo');
    M.ocupar(true);
    await esperar(300);
    const pid = M.pidApp();
    M.proc.kill('SIGTERM');
    await esperar(800);
    process.kill(pid, 'SIGSTOP'); // deja de contestar...
    await esperar(2200); // ...menos que sinAppMs
    process.kill(pid, 'SIGCONT'); // ...y vuelve
    // pasa de largo el tiempo sin respuesta contado desde el principio: una respuesta buena reinicia la cuenta
    assert.equal(await finDelMotor(M, sinAppMs + 4000), 'sigue vivo', `no tenía que cortar el trabajo\n${M.texto()}`);
    assert.doesNotMatch(M.texto(), /se apaga sin esperar/);
    assert.doesNotThrow(() => process.kill(pid, 0), 'la app sigue viva');
    M.ocupar(false); // el trabajo termina
    const fin = await finDelMotor(M, 20000);
    assert.notEqual(fin, 'sigue vivo', M.texto());
    assert.equal(fin.codigo, 0, M.texto());
  } finally {
    try {
      process.kill(M.pidApp(), 'SIGCONT');
    } catch {
      /* ya no estaba */
    }
    await M.matarDeVerdad();
    S.cerrar();
  }
}]);

motores.push(['APAGADO: la app sana con un trabajo en marcha -> espera (mucho más que el tiempo sin respuesta), cierra al terminar y guarda antes de cerrarla', async () => {
  const S = await baseFalsa();
  const M = await arrancarMotor(S, { vidaMs: 60000, sinAppMs });
  try {
    await hasta(() => S.objeto, 20000, 'el primer respaldo');
    M.ocupar(true);
    await esperar(300);
    const pid = M.pidApp();
    M.proc.kill('SIGTERM');
    assert.equal(await finDelMotor(M, sinAppMs * 2 + 2000), 'sigue vivo', `con la app sana y un trabajo no se apaga\n${M.texto()}`);
    assert.doesNotThrow(() => process.kill(pid, 0), 'la app sigue viva mientras hay trabajo');
    M.ocupar(false);
    const fin = await finDelMotor(M, 20000);
    assert.notEqual(fin, 'sigue vivo', M.texto());
    assert.equal(fin.codigo, 0, M.texto());
    assert.equal(S.fase, 'apagado');
    assert.doesNotMatch(M.texto(), /se apaga sin esperar/);
  } finally {
    await M.matarDeVerdad();
    S.cerrar();
  }
}]);

// PRUEBA_SOLO: una expresión regular para correr solo algunas de las pruebas del motor.
const elegidos = process.env.PRUEBA_SOLO ? motores.filter(([n]) => new RegExp(process.env.PRUEBA_SOLO).test(n)) : motores;
test('MOTOR (supervisor real con Supabase simulado): orden, turno ajeno, restauración larga, ciclo atascado, congelado, cierres a la fuerza y guardado final', { concurrency: true }, async (t) => {
  await Promise.all(elegidos.map(([nombre, fn]) => t.test(nombre, fn)));
});
