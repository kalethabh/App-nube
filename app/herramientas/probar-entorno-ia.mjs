// grupos: rapido seguridad nube
// Prueba (NUBE-003) de lo que reciben las sesiones de IA de textos (Claude y Codex), sin lanzar ninguna IA de verdad:
//   node app/herramientas/probar-entorno-ia.mjs
// Revisa que la IA reciba SOLO una lista permitida de variables: claves marcadas de varios proveedores y una variable
// inventada no llegan; PATH, HOME, idioma, proxy y lo que una tarea pide por nombre sí; Windows (simulado) conserva lo suyo.
// Los procesos de verdad se abren con un programa de Node que solo cuenta los NOMBRES de lo que recibió (nunca los valores).
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import cp from 'node:child_process';
import { fileURLToPath } from 'node:url';

const AQUI = path.dirname(fileURLToPath(import.meta.url));
const LIB = path.join(AQUI, '..', 'server', 'lib');

let fallos = 0;
const ok = (nombre, cond, detalle) => {
  if (cond) console.log(`  ok   ${nombre}`);
  else {
    fallos++;
    console.log(`  FALLO ${nombre}${detalle === undefined ? '' : `\n         ${typeof detalle === 'string' ? detalle : JSON.stringify(detalle)}`}`);
  }
};

// Las claves marcadas: cinco proveedores distintos, más las del motor en la nube, más una inventada. El valor lleva una marca
// para comprobar también que ningún VALOR se cuela con otro nombre.
const MARCA = 'MARCA-T10-no-debe-llegar';
const CLAVES = [
  'KIE_API_KEY', 'ELEVENLABS_API_KEY', 'APIFY_TOKEN', 'SHOPIFY_ADMIN_TOKEN', 'SHOPIFY_API_SECRET', 'META_ACCESS_TOKEN', 'TELEGRAM_BOT_TOKEN',
  'GMAIL_APP_PASSWORD', 'KADS_SUPABASE_ANON', 'KADS_PASE_CLAVE', 'KADS_CONTROL_MOTOR', 'APIMART_API_KEY', 'SUNO_API_KEY', 'OPENAI_API_KEY',
  'CODEX_API_KEY', 'ANTHROPIC_API_KEY', 'CLAUDE_CODE_OAUTH_TOKEN', 'AWS_BEARER_TOKEN_BEDROCK', 'AWS_SECRET_ACCESS_KEY', 'GITHUB_TOKEN',
  'ZZ_VARIABLE_INVENTADA_T10',
];
const LEGITIMAS = {
  PATH: process.env.PATH || '/usr/bin',
  HOME: process.env.HOME || os.homedir(),
  LANG: 'es_CO.UTF-8',
  LC_ALL: 'es_CO.UTF-8',
  TZ: 'America/Bogota',
  TMPDIR: os.tmpdir(),
  HTTPS_PROXY: 'http://proxy.ejemplo.local:3128',
  NO_PROXY: 'localhost,127.0.0.1',
  SSL_CERT_FILE: '/etc/ssl/certs/ca-ejemplo.pem',
  NODE_EXTRA_CA_CERTS: '/etc/ssl/certs/ca-extra.pem',
  CLAUDE_CONFIG_DIR: path.join(os.tmpdir(), 'claude-config-ejemplo'),
};

// Un entorno "de la app en la nube": solo lo mínimo del sistema + las claves marcadas. (Nunca se leen .env ni claves reales.)
function entornoApp(extra = {}) {
  const e = { ...LEGITIMAS };
  for (const k of CLAVES) e[k] = `${MARCA}-${k}`;
  return { ...e, ...extra };
}

// Se carga el módulo con el entorno de proceso de la prueba ya puesto (las funciones lo leen en cada llamada).
const respaldo = { ...process.env };
function ponerEntorno(e) {
  for (const k of Object.keys(process.env)) delete process.env[k];
  Object.assign(process.env, e);
}
function restaurarEntorno() {
  ponerEntorno(respaldo);
}

const claude = await import(new URL('../server/lib/claude.js', import.meta.url).href);
const rutas = await import(new URL('../server/lib/codex-rutas.js', import.meta.url).href);
const nombres = (env) => Object.keys(env).sort();
const hayMarca = (env) => Object.values(env).some((v) => String(v).includes(MARCA));

console.log('Lista permitida (NUBE-003)');

// ---------- 1. Claude: ninguna clave marcada llega; lo legítimo sí
ponerEntorno(entornoApp());
const envClaude = claude.entornoHijo();
const llegaronClaude = CLAVES.filter((k) => k in envClaude);
ok('Claude: 5 proveedores marcados, las del motor y una inventada no llegan', llegaronClaude.length === 0, llegaronClaude);
ok('Claude: ningún valor marcado llega, con ningún nombre', !hayMarca(envClaude));
for (const k of ['PATH', 'HOME', 'LANG', 'LC_ALL', 'TZ', 'TMPDIR', 'HTTPS_PROXY', 'NO_PROXY', 'SSL_CERT_FILE', 'NODE_EXTRA_CA_CERTS', 'CLAUDE_CONFIG_DIR']) {
  ok(`Claude: llega ${k}`, envClaude[k] === LEGITIMAS[k], k in envClaude ? 'llegó con otro valor' : 'no llegó');
}

// ---------- 2. Codex: lo mismo, con su CODEX_HOME y sin colores
const casaCodex = path.join(os.tmpdir(), 'codex-home-t10');
const envCodex = rutas.entornoCodex({ home: casaCodex });
ok('Codex: ninguna clave marcada llega (ni OPENAI_ ni CODEX_API_KEY)', CLAVES.every((k) => !(k in envCodex)), CLAVES.filter((k) => k in envCodex));
ok('Codex: ningún valor marcado llega', !hayMarca(envCodex));
for (const k of ['PATH', 'HOME', 'LANG', 'LC_ALL', 'TZ', 'TMPDIR', 'HTTPS_PROXY', 'NO_PROXY', 'SSL_CERT_FILE', 'NODE_EXTRA_CA_CERTS']) ok(`Codex: llega ${k}`, envCodex[k] === LEGITIMAS[k]);
ok('Codex: CODEX_HOME es el de la app y NO_COLOR=1', envCodex.CODEX_HOME === casaCodex && envCodex.NO_COLOR === '1', { CODEX_HOME: envCodex.CODEX_HOME, NO_COLOR: envCodex.NO_COLOR });
ok('Codex: no recibe la configuración de Claude', !('CLAUDE_CONFIG_DIR' in envCodex));

// ---------- 3. Una tarea que pide una variable extra: llega solo porque el código la nombra
const conExtra = claude.entornoHijo({ MAX_MCP_OUTPUT_TOKENS: '80000', CLAUDE_BASH_MAINTAIN_PROJECT_WORKING_DIR: '1' });
ok('Una variable que la tarea nombra llega (MAX_MCP_OUTPUT_TOKENS)', conExtra.MAX_MCP_OUTPUT_TOKENS === '80000' && conExtra.CLAUDE_BASH_MAINTAIN_PROJECT_WORKING_DIR === '1');
ok('...y sin nombrarla, no llega (aunque esté en el entorno de la app)', !('MAX_MCP_OUTPUT_TOKENS' in claude.entornoHijo()));
ponerEntorno(entornoApp({ MAX_MCP_OUTPUT_TOKENS: '1' }));
ok('...ni siquiera si la app la tiene puesta', !('MAX_MCP_OUTPUT_TOKENS' in claude.entornoHijo()));
ok('Un extra en null la quita', !('HOME' in claude.entornoHijo({ HOME: null })));
ponerEntorno(entornoApp());

// ---------- 4. Credenciales de IA ajenas: nunca, aunque se parezcan a lo permitido
ponerEntorno(entornoApp({ CLAUDE_CODE_GIT_BASH_PATH: 'C:\\Git\\bin\\bash.exe', CLAUDE_CODE_USE_POWERSHELL_TOOL: '1', CLAUDE_CODE_USE_BEDROCK: '1', ANTHROPIC_BASE_URL: 'http://x', NODE_USE_ENV_PROXY: '1', CLAUDECODE: '1' }));
const e4 = claude.entornoHijo();
ok('Claude conserva su terminal (GIT_BASH_PATH, POWERSHELL_TOOL)', e4.CLAUDE_CODE_GIT_BASH_PATH && e4.CLAUDE_CODE_USE_POWERSHELL_TOOL === '1');
ok('Claude no recibe lo que cambia su credencial (USE_BEDROCK, ANTHROPIC_BASE_URL, CLAUDECODE)', !('CLAUDE_CODE_USE_BEDROCK' in e4) && !('ANTHROPIC_BASE_URL' in e4) && !('CLAUDECODE' in e4));
ok('NODE_USE_ENV_PROXY (la guardia del motor) no llega', !('NODE_USE_ENV_PROXY' in e4));

// ---------- 5. Modo prueba: el proxy es la guardia de red del motor, no de la IA
ponerEntorno(entornoApp({ ANUNCIOS_MODO_PRUEBA: '1', PUERTO: '4522' }));
ok('El puerto de la app llega (un comando de la IA le habla a la app que lo lanzo, no a la de 4455)', claude.entornoHijo().PUERTO === '4522');
const e5 = claude.entornoHijo();
ok('En modo prueba el proxy no pasa, ni ANUNCIOS_MODO_PRUEBA', !('HTTPS_PROXY' in e5) && !('NO_PROXY' in e5) && !('ANUNCIOS_MODO_PRUEBA' in e5));
ok('En modo prueba lo demás sigue igual (PATH, HOME)', e5.PATH === LEGITIMAS.PATH && e5.HOME === LEGITIMAS.HOME);

// ---------- 6. Ejecutables falsos de las pruebas: sus variables FALSO_* pasan solo si hay un falso
ponerEntorno(entornoApp({ FALSO_ARGS: '/tmp/a.json', HUMO_REGISTRO: '/tmp/h.json' }));
const e6a = claude.entornoHijo();
ok('Sin ejecutable falso, FALSO_* y HUMO_* no pasan', !('FALSO_ARGS' in e6a) && !('HUMO_REGISTRO' in e6a));
ponerEntorno(entornoApp({ ANUNCIOS_CLAUDE_BIN: '/tmp/claude-falso.js', FALSO_ARGS: '/tmp/a.json', HUMO_REGISTRO: '/tmp/h.json', FALSO_CODEX_MODO: 'ok' }));
const e6b = claude.entornoHijo();
const e6c = rutas.entornoCodex({ home: casaCodex });
ok('Con el Claude falso, FALSO_* y HUMO_* pasan a Claude y a Codex', e6b.FALSO_ARGS && e6b.HUMO_REGISTRO && e6c.FALSO_CODEX_MODO && e6c.FALSO_ARGS);
ok('...pero las claves marcadas siguen sin pasar', CLAVES.every((k) => !(k in e6b) && !(k in e6c)));
ok('...y ANUNCIOS_CLAUDE_BIN no pasa a la IA', !('ANUNCIOS_CLAUDE_BIN' in e6b));

// ---------- 7. Windows (simulado): conserva lo suyo y no recibe lo ajeno
const WIN = {
  Path: 'C:\\Windows\\system32;C:\\Users\\Ana\\AppData\\Roaming\\npm',
  SystemRoot: 'C:\\Windows', ComSpec: 'C:\\Windows\\system32\\cmd.exe', PATHEXT: '.COM;.EXE;.BAT;.CMD', windir: 'C:\\Windows', SystemDrive: 'C:',
  USERPROFILE: 'C:\\Users\\Ana', HOMEDRIVE: 'C:', HOMEPATH: '\\Users\\Ana', APPDATA: 'C:\\Users\\Ana\\AppData\\Roaming', LOCALAPPDATA: 'C:\\Users\\Ana\\AppData\\Local',
  ProgramData: 'C:\\ProgramData', ProgramFiles: 'C:\\Program Files', 'ProgramFiles(x86)': 'C:\\Program Files (x86)', ProgramW6432: 'C:\\Program Files',
  TEMP: 'C:\\Users\\Ana\\AppData\\Local\\Temp', TMP: 'C:\\Users\\Ana\\AppData\\Local\\Temp', USERNAME: 'Ana', USERDOMAIN: 'PC-ANA', COMPUTERNAME: 'PC-ANA',
  OS: 'Windows_NT', PROCESSOR_ARCHITECTURE: 'AMD64', NUMBER_OF_PROCESSORS: '8', PSModulePath: 'C:\\Windows\\system32\\WindowsPowerShell\\v1.0\\Modules',
  CLAUDE_CODE_GIT_BASH_PATH: 'C:\\Program Files\\Git\\bin\\bash.exe', HTTPS_PROXY: 'http://proxy.ejemplo.local:3128', LANG: 'es_CO.UTF-8',
};
const fuenteWin = { ...WIN };
for (const k of CLAVES) fuenteWin[k] = `${MARCA}-${k}`;
fuenteWin.kie_api_key = `${MARCA}-minuscula`; // Windows no distingue mayúsculas: también se filtra en minúscula
const eWin = claude.entornoPermitido(fuenteWin, { ia: 'claude', plataforma: 'win32', modoPrueba: false, falso: false });
const faltanWin = Object.keys(WIN).filter((k) => eWin[k] !== WIN[k]);
ok('Windows simulado: conserva Path, SystemRoot, ComSpec, USERPROFILE, APPDATA, TEMP, PSModulePath... con su mayúscula original', faltanWin.length === 0, faltanWin);
ok('Windows simulado: ninguna clave marcada llega (tampoco en minúscula)', !hayMarca(eWin) && CLAVES.every((k) => !(k in eWin)) && !('kie_api_key' in eWin));
const eWinCodex = claude.entornoPermitido(fuenteWin, { ia: 'codex', plataforma: 'win32', modoPrueba: false, falso: false });
ok('Windows simulado, Codex: lo del sistema sí, sin la configuración de Claude ni claves', eWinCodex.SystemRoot && eWinCodex.USERPROFILE && eWinCodex.Path && !('CLAUDE_CODE_GIT_BASH_PATH' in eWinCodex) && !hayMarca(eWinCodex));
const eMacConWin = claude.entornoPermitido(fuenteWin, { ia: 'claude', plataforma: 'darwin', modoPrueba: false, falso: false });
ok('En Mac/Linux no se pasan variables propias de Windows (SystemRoot, ComSpec)', !('SystemRoot' in eMacConWin) && !('ComSpec' in eMacConWin));

// ---------- 8. En Mac/Linux: llegan USER, SHELL, XDG_* y el llavero no se queda sin su usuario
const UNIX = { USER: 'ana', LOGNAME: 'ana', SHELL: '/bin/zsh', XDG_CONFIG_HOME: '/home/ana/.config', DISPLAY: ':0', __CF_USER_TEXT_ENCODING: '0x1F5:0:0', HOME: '/home/ana', PATH: '/usr/bin' };
const eUnix = claude.entornoPermitido({ ...UNIX, ...Object.fromEntries(CLAVES.map((k) => [k, MARCA])) }, { ia: 'claude', plataforma: 'linux', modoPrueba: false, falso: false });
ok('Mac/Linux simulado: USER, LOGNAME, SHELL, XDG_*, DISPLAY y la codificación llegan', Object.keys(UNIX).every((k) => eUnix[k] === UNIX[k]), Object.keys(UNIX).filter((k) => eUnix[k] !== UNIX[k]));
ok('Mac/Linux simulado: ninguna clave marcada llega', !hayMarca(eUnix));

// ---------- 9. Procesos de verdad: el hijo cuenta los NOMBRES que recibió
const CONTADOR = path.join(os.tmpdir(), `contar-entorno-t10-${process.pid}.js`);
fs.writeFileSync(CONTADOR, "process.stdout.write(JSON.stringify(Object.keys(process.env).sort()));\n");
function nombresDelHijo(env) {
  const r = cp.spawnSync(process.execPath, [CONTADOR], { env, encoding: 'utf8', windowsHide: true });
  assert.equal(r.status, 0, r.stderr);
  return JSON.parse(r.stdout);
}
try {
  ponerEntorno(entornoApp());
  const hClaude = nombresDelHijo(claude.entornoHijo());
  const hCodex = nombresDelHijo(rutas.entornoCodex({ home: casaCodex }));
  ok('Proceso real de Claude: ninguna clave marcada en lo que recibió', CLAVES.every((k) => !hClaude.includes(k)), hClaude.filter((k) => CLAVES.includes(k)));
  ok('Proceso real de Codex: ninguna clave marcada en lo que recibió', CLAVES.every((k) => !hCodex.includes(k)), hCodex.filter((k) => CLAVES.includes(k)));
  ok('Proceso real de Claude: recibió PATH, HOME, LANG y el proxy', ['PATH', 'HOME', 'LANG', 'HTTPS_PROXY'].every((k) => hClaude.includes(k)));
  console.log(`         (Claude recibió ${hClaude.length} variables: ${hClaude.join(', ')})`);
  console.log(`         (Codex recibió ${hCodex.length} variables: ${hCodex.join(', ')})`);
} finally {
  fs.rmSync(CONTADOR, { force: true });
}

// ---------- 10. El código: ninguna tarea nombra variables nuevas sin que esta prueba lo sepa, y nadie arma el entorno aparte
restaurarEntorno();
const NOMBRADAS_OK = new Set(['MAX_MCP_OUTPUT_TOKENS', 'CLAUDE_BASH_MAINTAIN_PROJECT_WORKING_DIR']); // las que el código pasa a la IA por nombre
const extras = new Set();
const archivos = fs.readdirSync(LIB, { recursive: true }).filter((f) => String(f).endsWith('.js'));
for (const f of archivos) {
  const s = fs.readFileSync(path.join(LIB, f), 'utf8');
  for (const m of s.matchAll(/\bentorno:\s*\{([^}]*)\}/g)) for (const k of m[1].matchAll(/([A-Z][A-Z0-9_]+)\s*:/g)) extras.add(k[1]);
}
const nuevas = [...extras].filter((k) => !NOMBRADAS_OK.has(k));
ok('Las variables que las tareas piden por nombre son solo las revisadas', nuevas.length === 0, `nuevas sin revisar: ${nuevas.join(', ')} (agrégalas aquí y en la lista del informe si son inofensivas)`);
const claudeJs = fs.readFileSync(path.join(LIB, 'claude.js'), 'utf8');
const codexJs = fs.readFileSync(path.join(LIB, 'codex-rutas.js'), 'utf8');
ok('Nadie copia process.env entero para la IA (claude.js ni codex-rutas.js)', !/\{\s*\.\.\.process\.env\s*\}/.test(claudeJs) && !/\{\s*\.\.\.process\.env\s*\}/.test(codexJs));
const sinPasar = [];
for (const f of archivos) {
  const s = fs.readFileSync(path.join(LIB, f), 'utf8');
  for (const m of s.matchAll(/\b(?:spawn|execFile)\(\s*(?:bin\.cmd|resolverClaude\(\)\??\.cmd)[^\n]*/g)) if (!/env:\s*(entornoHijo|entornoCodex)\(|env,|env\b/.test(m[0])) sinPasar.push(`${f}: ${m[0].slice(0, 80)}`);
}
ok('Cada proceso de Claude o Codex se abre con un entorno explícito', sinPasar.length === 0, sinPasar);

restaurarEntorno();
if (fallos) {
  console.log(`\n${fallos} comprobación(es) fallaron.`);
  process.exit(1);
}
console.log('\nTodo bien: la IA de textos recibe solo lo que necesita.');
