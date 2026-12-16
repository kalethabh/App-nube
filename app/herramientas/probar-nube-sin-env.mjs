// grupos: rapido nube
// NUBE-001 (T08): en la nube el motor genera con las claves del entorno (Vercel), sin archivo .env; en la Mac, igual que hoy.
//
//   node app/herramientas/probar-nube-sin-env.mjs
//
// Cómo: copia produccion/config.js a una carpeta temporal (su RAIZ es la carpeta de arriba de produccion/, así que esa
// carpeta no tiene .env a menos que la prueba lo escriba) y lo importa en un proceso aparte con el entorno que cada caso
// pide. NUNCA toca, lee ni crea el .env de esta carpeta. No llama a ningún proveedor ni gasta: solo lee variables.
//
// Casos: nube sin archivo y con claves; nube sin una clave (dice cuál y que se pone en Vercel); Mac sin archivo (el mensaje
// de siempre); Mac con archivo falso; y que una variable del entorno gane (o pierda) frente al archivo exactamente igual
// que con Node a secas (process.loadEnvFile no pisa lo que ya está puesto). Además: el flujo de GitHub y la prueba de humo.
import cp from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';

const AQUI = path.dirname(fileURLToPath(import.meta.url));
const RAIZ = path.resolve(AQUI, '..', '..');
const CONFIG_REAL = path.join(RAIZ, 'produccion', 'config.js');

let fallas = 0;
const check = (nombre, ok, detalle) => {
  if (!ok) fallas++;
  const d = !ok && detalle !== undefined ? `\n        → ${typeof detalle === 'string' ? detalle : JSON.stringify(detalle)}`.slice(0, 1500) : '';
  console.log(`${ok ? 'OK   ' : 'FALLA'} ${nombre}${d}`);
};

// ---------------------------------------------------------------- una carpeta que parece la raíz, con solo config.js
const tmp = fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()), 'kads-sin-env-'));
fs.mkdirSync(path.join(tmp, 'produccion'));
fs.copyFileSync(CONFIG_REAL, path.join(tmp, 'produccion', 'config.js'));
const CONFIG_COPIA = path.join(tmp, 'produccion', 'config.js');
const ENV_TMP = path.join(tmp, '.env'); // el de la carpeta temporal, nunca el de esta carpeta de trabajo
const sinArchivo = () => fs.rmSync(ENV_TMP, { force: true });
const conArchivo = (texto) => fs.writeFileSync(ENV_TMP, texto);

// El entorno de cada caso: lo del sistema (PATH y la guardia de red del corredor) sin ninguna clave ni KADS_NUBE.
function entornoBase() {
  const e = { ...process.env };
  for (const k of Object.keys(e)) if (/^(KADS_|KIE_|ELEVENLABS_|ANUNCIOS_MODO_PRUEBA|APIMART_|SUNO_)/i.test(k)) delete e[k];
  return e;
}

// Lo que corre en el proceso aparte: llama a cargarEnv y a requerirClave como el motor, y cuenta lo que pasó.
const SONDA = `
const cfg = await import(process.env.SONDA_CONFIG);
const r = {};
try { cfg.cargarEnv(); r.cargo = true; } catch (e) { r.cargo = false; r.errorCargar = e.message; }
for (const n of ['KIE_API_KEY', 'ELEVENLABS_API_KEY']) {
  try { r['clave_' + n] = cfg.requerirClave(n, 'https://ejemplo.invalid/como-obtenerla'); } catch (e) { r['falta_' + n] = e.message; }
}
console.log('@@SONDA@@' + JSON.stringify(r));
`;
// Lo que haría Node a secas con el mismo archivo y el mismo entorno (la referencia de «igual que hoy»).
const REFERENCIA = `
const r = {};
try { process.loadEnvFile(process.env.SONDA_ENV); r.cargo = true; } catch (e) { r.cargo = false; }
r.KIE_API_KEY = process.env.KIE_API_KEY ?? null;
r.ELEVENLABS_API_KEY = process.env.ELEVENLABS_API_KEY ?? null;
console.log('@@SONDA@@' + JSON.stringify(r));
`;

function correr(codigo, env) {
  const x = cp.spawnSync(process.execPath, ['--input-type=module', '-e', codigo], { cwd: tmp, env, encoding: 'utf8', timeout: 30000 });
  const linea = String(x.stdout || '').split(/\r?\n/).find((l) => l.startsWith('@@SONDA@@'));
  if (!linea) return { roto: `el proceso salió con ${x.status}: ${String(x.stderr || '').trim().split('\n').slice(-3).join(' | ')}` };
  return JSON.parse(linea.slice('@@SONDA@@'.length));
}
const sonda = (extra = {}) => correr(SONDA, { ...entornoBase(), SONDA_CONFIG: pathToFileURL(CONFIG_COPIA).href, ...extra });
const referencia = (extra = {}) => correr(REFERENCIA, { ...entornoBase(), SONDA_ENV: ENV_TMP, ...extra });

const MENSAJE_MAC_SIN_ARCHIVO = 'No encuentro el archivo .env en la raiz del proyecto. Copia .env.example como .env y pega tus claves.';
const MENSAJE_MAC_SIN_CLAVE = (n) => `Falta ${n} en el archivo .env.\n  Como obtenerla: https://ejemplo.invalid/como-obtenerla`;
const CLAVES_NUBE = { KIE_API_KEY: 'kie-falsa-del-entorno', ELEVENLABS_API_KEY: 'eleven-falsa-del-entorno' };

try {
  // ------------------------------------------------------------ 1. nube, sin archivo, con claves en el entorno
  sinArchivo();
  let r = sonda({ KADS_NUBE: '1', ...CLAVES_NUBE });
  check('Nube sin .env y con las claves en el entorno: cargarEnv sigue sin error', r.cargo === true, r);
  check('Nube sin .env: requerirClave entrega la clave de kie del entorno', r.clave_KIE_API_KEY === CLAVES_NUBE.KIE_API_KEY, r);
  check('Nube sin .env: requerirClave entrega la clave de ElevenLabs del entorno', r.clave_ELEVENLABS_API_KEY === CLAVES_NUBE.ELEVENLABS_API_KEY, r);
  check('Nube sin .env: cargarEnv no crea ningún archivo .env', !fs.existsSync(ENV_TMP));

  // ------------------------------------------------------------ 2. nube, sin archivo, falta una clave
  r = sonda({ KADS_NUBE: '1', KIE_API_KEY: CLAVES_NUBE.KIE_API_KEY });
  check('Nube sin la clave de ElevenLabs: cargarEnv sigue (la falta se dice al pedir la clave)', r.cargo === true, r);
  const m = r.falta_ELEVENLABS_API_KEY || '';
  check('Nube sin ELEVENLABS_API_KEY: el mensaje dice cuál falta', m.includes('ELEVENLABS_API_KEY') && /^Falta ELEVENLABS_API_KEY/.test(m), m);
  check('Nube sin ELEVENLABS_API_KEY: el mensaje dice que se pone en Vercel', /Vercel/.test(m), m);
  check('Nube sin ELEVENLABS_API_KEY: el mensaje no manda a crear un archivo .env', !/\.env/i.test(m), m);
  check('Nube sin ELEVENLABS_API_KEY: conserva «Como obtenerla»', /Como obtenerla: https:\/\/ejemplo\.invalid\/como-obtenerla/.test(m), m);
  r = sonda({ KADS_NUBE: '1' });
  check('Nube sin ninguna clave: dice la de kie y la de ElevenLabs, cada una con su nombre', /^Falta KIE_API_KEY/.test(r.falta_KIE_API_KEY || '') && /^Falta ELEVENLABS_API_KEY/.test(r.falta_ELEVENLABS_API_KEY || ''), r);
  check('Nube, clave solo con espacios: cuenta como faltante', /^Falta KIE_API_KEY/.test(sonda({ KADS_NUBE: '1', KIE_API_KEY: '   ' }).falta_KIE_API_KEY || ''));

  // ------------------------------------------------------------ 3. Mac, sin archivo: el mensaje de hoy, letra por letra
  r = sonda();
  check('Mac sin .env: cargarEnv falla con el mensaje de siempre', r.cargo === false && r.errorCargar === MENSAJE_MAC_SIN_ARCHIVO, r);
  check('Mac sin .env y sin clave: «Falta KIE_API_KEY en el archivo .env» como hoy', r.falta_KIE_API_KEY === MENSAJE_MAC_SIN_CLAVE('KIE_API_KEY') && r.falta_ELEVENLABS_API_KEY === MENSAJE_MAC_SIN_CLAVE('ELEVENLABS_API_KEY'), r);
  check('Mac sin .env: el mensaje no habla de Vercel', !/Vercel/i.test(`${r.errorCargar} ${r.falta_KIE_API_KEY}`), r);
  // solo el valor exacto «1» activa la nube
  for (const v of ['0', '', 'true', 'si']) {
    const x = sonda({ KADS_NUBE: v, ...CLAVES_NUBE });
    check(`KADS_NUBE=${JSON.stringify(v)} no es la nube: sin .env falla como en la Mac`, x.cargo === false && x.errorCargar === MENSAJE_MAC_SIN_ARCHIVO, x);
  }
  // en la Mac las claves del entorno no cambian el aviso de que falta el archivo (igual que hoy)
  r = sonda(CLAVES_NUBE);
  check('Mac sin .env pero con claves en el entorno: sigue fallando por el archivo (igual que hoy)', r.cargo === false && r.errorCargar === MENSAJE_MAC_SIN_ARCHIVO, r);

  // ------------------------------------------------------------ 4. Mac, con archivo falso
  conArchivo('# prueba\nKIE_API_KEY=kie-falsa-del-archivo\nELEVENLABS_API_KEY=eleven-falsa-del-archivo\n');
  r = sonda();
  check('Mac con .env falso: lo carga', r.cargo === true, r);
  check('Mac con .env falso: las claves salen del archivo', r.clave_KIE_API_KEY === 'kie-falsa-del-archivo' && r.clave_ELEVENLABS_API_KEY === 'eleven-falsa-del-archivo', r);
  conArchivo('KIE_API_KEY=kie-falsa-del-archivo\n');
  r = sonda();
  check('Mac con .env sin la clave de ElevenLabs: el mensaje de hoy', r.falta_ELEVENLABS_API_KEY === MENSAJE_MAC_SIN_CLAVE('ELEVENLABS_API_KEY'), r);
  r = sonda({ KADS_NUBE: '1' });
  check('Nube con un .env que sí existe: lo carga como hoy', r.cargo === true && r.clave_KIE_API_KEY === 'kie-falsa-del-archivo', r);
  check('Nube con un .env que sí existe y sin ElevenLabs: dice cuál falta y Vercel', /^Falta ELEVENLABS_API_KEY/.test(r.falta_ELEVENLABS_API_KEY || '') && /Vercel/.test(r.falta_ELEVENLABS_API_KEY || ''), r);

  // ------------------------------------------------------------ 5. el entorno gana (o pierde) frente al archivo, igual que Node a secas
  conArchivo('KIE_API_KEY=kie-falsa-del-archivo\nELEVENLABS_API_KEY=eleven-falsa-del-archivo\n');
  for (const [nombre, extra] of [
    ['una clave del entorno gana al archivo', { KIE_API_KEY: 'kie-del-entorno' }],
    ['una clave vacía en el entorno (como Node: no la pisa)', { KIE_API_KEY: '' }],
    ['sin nada en el entorno, manda el archivo', {}],
  ]) {
    const ref = referencia(extra);
    for (const nube of [false, true]) {
      const x = sonda({ ...extra, ...(nube ? { KADS_NUBE: '1' } : {}) });
      const esperadaKie = ref.KIE_API_KEY; // lo que deja Node a secas (null o '' → requerirClave la tomará como faltante)
      const obtenida = x.clave_KIE_API_KEY ?? null;
      const coincide = x.cargo === true && (esperadaKie ? obtenida === esperadaKie.trim() : obtenida === null) && (x.clave_ELEVENLABS_API_KEY ?? null) === ref.ELEVENLABS_API_KEY;
      check(`${nube ? 'Nube' : 'Mac'} con .env: ${nombre}`, coincide, { referencia: ref, obtenido: x });
    }
  }
  sinArchivo();
  r = sonda({ KADS_NUBE: '1', KIE_API_KEY: 'kie-del-entorno', ELEVENLABS_API_KEY: 'eleven-del-entorno' });
  check('Nube sin .env: la clave del entorno se usa tal cual', r.clave_KIE_API_KEY === 'kie-del-entorno' && r.clave_ELEVENLABS_API_KEY === 'eleven-del-entorno', r);

  // ------------------------------------------------------------ 5b. un comando real del motor (produccion/voces.js), sin proveedor
  // Apunta al puerto 1 de esta computadora (nadie escucha): si el comando llega al «fetch failed» es que pasó por cargarEnv y
  // por la clave; no sale a internet ni cobra. Los otros dos mensajes son los de antes de llegar ahí.
  for (const f of ['config.js', 'elevenlabs-client.js', 'voces.js']) fs.copyFileSync(path.join(RAIZ, 'produccion', f), path.join(tmp, 'produccion', f));
  const comando = (extra) => {
    const x = cp.spawnSync(process.execPath, [path.join(tmp, 'produccion', 'voces.js')], { cwd: tmp, env: { ...entornoBase(), ELEVENLABS_BASE_URL: 'http://127.0.0.1:1', ...extra }, encoding: 'utf8', timeout: 30000 });
    return `${x.stdout || ''}${x.stderr || ''}`;
  };
  sinArchivo();
  check('Comando real (voces.js) en la nube sin .env y con la clave: llega hasta pedirle a ElevenLabs', /fetch failed/.test(comando({ KADS_NUBE: '1', ELEVENLABS_API_KEY: 'falsa-prueba-de-la-nube' })));
  const sinClave = comando({ KADS_NUBE: '1' });
  check('Comando real (voces.js) en la nube sin la clave: dice cuál falta y que se pone en Vercel', /Falta ELEVENLABS_API_KEY/.test(sinClave) && /Vercel/.test(sinClave), sinClave);
  check('Comando real (voces.js) en la Mac sin .env: el mensaje de siempre', comando({ ELEVENLABS_API_KEY: 'falsa' }).includes(MENSAJE_MAC_SIN_ARCHIVO));

  // ------------------------------------------------------------ 6. la prueba de humo sabe correr sin archivo
  const humo = fs.readFileSync(path.join(AQUI, 'prueba-humo.mjs'), 'utf8');
  check('prueba-humo: documenta HUMO_SIN_ENV', /HUMO_SIN_ENV=1/.test(humo.split('import fs')[0]));
  check('prueba-humo: con HUMO_SIN_ENV=1 no escribe el .env falso', /if \(sinEnv\) \{[\s\S]*?\} else if \(!fs\.existsSync\(ENV\)\) \{\s*fs\.writeFileSync\(ENV/.test(humo) && /const sinEnv = process\.env\.HUMO_SIN_ENV === '1'/.test(humo), 'el writeFileSync del .env tiene que quedar solo en el «else» de HUMO_SIN_ENV');
  check('prueba-humo: con HUMO_SIN_ENV=1 exige KADS_NUBE=1', /if \(sinEnv\) \{\s*if \(!check\([^\n]*process\.env\.KADS_NUBE === '1'/.test(humo));
  check('prueba-humo: con HUMO_SIN_ENV=1 las claves falsas van en el entorno de la app', /if \(sinEnv\) Object\.assign\(env, \{ KIE_API_KEY: [^}]*ELEVENLABS_API_KEY:/.test(humo));
  const aNode = cp.spawnSync(process.execPath, ['--check', path.join(AQUI, 'prueba-humo.mjs')], { encoding: 'utf8' });
  check('prueba-humo: node --check', aNode.status === 0, aNode.stderr);

  // ------------------------------------------------------------ 7. el flujo de GitHub la usa
  const flujo = fs.readFileSync(path.join(RAIZ, '.github', 'workflows', 'probar-nube.yml'), 'utf8');
  const paso = flujo.split(/\n\s*- name: /).find((p) => /^Anuncio completo hasta MP4/.test(p)) || '';
  check('Flujo: existe el paso del anuncio completo', paso.length > 0);
  check('Flujo: el anuncio completo corre con KADS_NUBE=1', /-e KADS_NUBE=1\b/.test(paso), paso);
  check('Flujo: el anuncio completo corre con HUMO_SIN_ENV=1 (sin escribir .env)', /-e HUMO_SIN_ENV=1\b/.test(paso), paso);
  check('Flujo: las claves falsas van en el entorno (KIE_API_KEY y ELEVENLABS_API_KEY)', /-e KIE_API_KEY=\S+/.test(paso) && /-e ELEVENLABS_API_KEY=\S+/.test(paso), paso);
  check('Flujo: ningún paso escribe un .env', !/>\s*\S*\.env\b|tee\s+\S*\.env\b|echo[^\n]*>\s*\S*\.env/.test(flujo), 'hay un paso que escribe .env');
  // el YAML con un analizador de verdad: js-yaml (el de app/node_modules) o, si no está, el PyYAML de python3
  let doc = null;
  let analizador = '';
  try {
    doc = createRequire(path.join(RAIZ, 'app', 'package.json'))('js-yaml').load(flujo);
    analizador = 'js-yaml';
  } catch {
    const py = cp.spawnSync('python3', ['-c', 'import sys, json, yaml; print(json.dumps(yaml.safe_load(sys.stdin.read()), default=str))'], { input: flujo, encoding: 'utf8', cwd: tmp });
    if (py.status === 0) {
      doc = JSON.parse(py.stdout);
      analizador = 'PyYAML';
    }
  }
  if (!doc) console.log('AVISO No hay js-yaml ni PyYAML para leer el YAML: solo se revisó el texto del flujo (No verificado como YAML).');
  else {
    check(`Flujo: el YAML se lee bien con ${analizador} y trae el trabajo «motor»`, !!doc?.jobs?.motor?.steps?.length, Object.keys(doc || {}));
    const pasoYaml = doc.jobs?.motor?.steps?.find((x) => /^Anuncio completo hasta MP4/.test(x.name || ''));
    check('Flujo (ya leído como YAML): el paso trae KADS_NUBE=1, HUMO_SIN_ENV=1 y las dos claves falsas', /-e KADS_NUBE=1\b/.test(pasoYaml?.run || '') && /-e HUMO_SIN_ENV=1\b/.test(pasoYaml?.run || '') && /-e KIE_API_KEY=\S+/.test(pasoYaml?.run || '') && /-e ELEVENLABS_API_KEY=\S+/.test(pasoYaml?.run || ''), pasoYaml);
  }
} finally {
  fs.rmSync(tmp, { recursive: true, force: true });
}

console.log(fallas ? `\n${fallas} comprobación(es) fallaron.` : '\nTodo bien: en la nube se genera con las claves del entorno, sin .env.');
process.exit(fallas ? 1 : 0);
