// grupos: rapido seguridad nube
// Prueba «Conectar Claude y ChatGPT en la nube» (NUBE-017), con programas de mentira y sin cuentas de verdad:
//   node app/herramientas/probar-cuentas-nube.mjs
//   - Codex: en la nube se usa el que trae la imagen (nunca se instala otro) y el ingreso va siempre con enlace y codigo.
//   - Claude: en la nube la app da el enlace, recibe el codigo y lo pasa a Claude Code; codigo malo, vencido y cancelado.
//   - Quien no administra nunca recibe el enlace ni el codigo, y nada de eso sale en la consola.
//   - Al encender en la nube no se vuelve a armar la interfaz.
//   - En la Mac todo sigue igual (la ventana de Claude Code, Codex en la carpeta de programas).
import cp from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const APP = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const TMP = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'probar-cuentas-nube-')));
const dormir = (ms) => new Promise((r) => setTimeout(r, ms));
let pasan = 0;
let fallas = 0;
const check = (que, ok, detalle) => {
  if (ok) pasan++;
  else fallas++;
  console.log(`${ok ? '  ok ' : '  MAL'}  ${que}${ok || detalle === undefined ? '' : `\n        ${JSON.stringify(detalle)?.slice(0, 700)}`}`);
};
const hasta = async (fn, ms = 8000) => {
  const fin = Date.now() + ms;
  let v;
  while (!(v = await fn()) && Date.now() < fin) await dormir(60);
  return v;
};

// ---------------------------------------------------------------- 1) el Codex de la imagen
function codexDeLaImagen() {
  console.log('\n1) El Codex que trae la imagen');
  if (process.platform === 'win32') return console.log('  NO VERIFICADO  en Windows (la nube es Linux)');
  // una copia del servidor en otra carpeta, para ponerle al lado un Codex de mentira donde lo deja el Dockerfile
  const copia = path.join(TMP, 'copia', 'app');
  fs.cpSync(path.join(APP, 'server'), path.join(copia, 'server'), { recursive: true });
  fs.cpSync(path.join(APP, 'compartido'), path.join(copia, 'compartido'), { recursive: true });
  fs.copyFileSync(path.join(APP, 'package.json'), path.join(copia, 'package.json'));
  const paquete = process.platform === 'darwin' ? `codex-darwin-${process.arch}` : `codex-linux-${process.arch}`;
  const triple = { 'darwin-arm64': 'aarch64-apple-darwin', 'darwin-x64': 'x86_64-apple-darwin', 'linux-arm64': 'aarch64-unknown-linux-musl', 'linux-x64': 'x86_64-unknown-linux-musl' }[`${process.platform}-${process.arch}`];
  const bin = path.join(copia, 'inicio', 'codex', 'node_modules', '@openai', paquete, 'vendor', triple, 'bin', 'codex');
  fs.mkdirSync(path.dirname(bin), { recursive: true });
  const poner = (version) => fs.writeFileSync(bin, `#!/bin/sh\necho "codex-cli ${version}"\n`, { mode: 0o755 });
  fs.writeFileSync(
    path.join(copia, 'mirar.mjs'),
    `const r = await import('./server/lib/codex-rutas.js');
const i = await import('./server/lib/instalar-motor.js');
const bin = r.resolverCodex();
const o = { cmd: bin?.cmd || null, via: bin?.via || null, listo: await i.codexInstalado() };
if (process.argv[2] === 'instalar') o.instalar = await i.instalarCodex();
console.log('SALE ' + JSON.stringify(o));`
  );
  const programas = path.join(TMP, 'programas');
  const mirar = (nube, ...args) => {
    const env = { PATH: process.env.PATH, HOME: path.join(TMP, 'hogar'), AIA_PROGRAMAS_DIR: programas, NODE_OPTIONS: process.env.NODE_OPTIONS || '', ...(nube ? { KADS_NUBE: '1' } : {}) };
    const p = cp.spawnSync(process.execPath, ['mirar.mjs', ...args], { cwd: copia, env, encoding: 'utf8', timeout: 30000 });
    try {
      return JSON.parse(p.stdout.split('SALE ')[1]);
    } catch {
      return { error: (p.stdout + p.stderr).slice(-600) };
    }
  };
  poner('0.167.0');
  let o = mirar(true, 'instalar');
  check('En la nube se usa el Codex de la imagen y cuenta como instalado', o.cmd === bin && o.via === 'imagen' && o.listo === true, o);
  check('...«Instalar» dice que ya está, sin bajar nada', o.instalar?.ok === true && o.instalar?.ya === true && !fs.existsSync(path.join(programas, 'codex-0.167.0')), o);
  o = mirar(false);
  check('En la Mac no cambia nada: ese Codex no se usa', o.cmd === null && o.listo === false, o);
  poner('0.1.0');
  o = mirar(true, 'instalar');
  check('Con otra versión en la imagen no cuenta como listo y no instala una que se perdería', o.listo === false && o.instalar?.ok === false && /En la nube/.test(o.instalar?.error || '') && !fs.existsSync(path.join(programas, 'codex-0.167.0')), o);
}

// ---------------------------------------------------------------- 2) los ingresos
const CUENTA = path.join(TMP, 'cuenta.txt');
const PASOS = path.join(TMP, 'pasos.txt');
const BUENO = 'codigoBUENO_1234567890#estadoSECRETO';
const ENLACE = 'https://claude.ai/oauth/authorize?code=true&state=enlaceSECRETO';
const FALSO = path.join(TMP, 'claude-falso.cjs');
fs.writeFileSync(
  FALSO,
  `const fs = require('node:fs');
const a = process.argv.slice(2);
const cuenta = ${JSON.stringify(CUENTA)};
fs.appendFileSync(${JSON.stringify(PASOS)}, a.join(' ') + '\\n');
if (a[0] === '--version') console.log('2.1.347 (Claude Code)');
else if (a[1] === 'status') {
  const email = fs.existsSync(cuenta) ? fs.readFileSync(cuenta, 'utf8') : '';
  console.log(JSON.stringify(email ? { loggedIn: true, authMethod: 'claude.ai', subscriptionType: 'max', email } : { loggedIn: false }));
} else if (a[1] === 'logout') fs.rmSync(cuenta, { force: true });
else if (a[1] === 'login') {
  // como el 2.1.347 sin terminal: el enlace por stdout (aqui, en dos trozos), el codigo por stdin, el error por stderr
  const u = ${JSON.stringify(ENLACE)};
  process.stdout.write("Opening browser to sign in…\\nIf the browser didn't open, visit:\\n" + u.slice(0, 40));
  setTimeout(() => process.stdout.write(u.slice(40) + '\\nPaste code here if prompted > '), 120);
  let t = '';
  process.stdin.on('data', (d) => {
    t += d;
    if (!t.includes('\\n')) return;
    if (t === 'codigoQUEcuelga\\n') return;
    if (t !== ${JSON.stringify(`${BUENO}\n`)}) { console.error("Couldn't log in: That code wasn't accepted: " + t); process.exit(1); }
    setTimeout(() => { fs.writeFileSync(cuenta, 'duena@ejemplo.com'); process.exit(0); }, 150);
  });
}
`
);

async function ingresos() {
  Object.assign(process.env, {
    ANUNCIOS_MODO_PRUEBA: '1',
    KADS_NUBE: '1',
    PUERTO: process.env.PUERTO || '4471',
    AIA_MOTOR: 'claude',
    ANUNCIOS_CLAUDE_BIN: FALSO,
    ANUNCIOS_CODEX_BIN: path.join(APP, 'server', 'claude', 'pruebas', 'codex-falso.js'),
    AIA_CODEX_HOME: path.join(TMP, 'codex-home'),
    FALSO_CODEX_LOGIN_MS: '1500',
  });
  const consola = [];
  for (const k of ['log', 'warn', 'error']) {
    const de = console[k];
    console[k] = (...x) => {
      consola.push(x.join(' '));
      de(...x);
    };
  }
  const express = createRequire(path.join(APP, 'package.json'))('express');
  const app = express();
  app.use(express.json());
  let cuenta = { rol: 'owner' };
  app.use((req, res, next) => {
    req.cuenta = cuenta;
    next();
  });
  for (const r of ['ia', 'claude', 'imagenes-motor']) (await import(`../server/rutas/${r}.js`)).default(app);
  const servidor = await new Promise((ok) => {
    const s = app.listen(Number(process.env.PUERTO), '127.0.0.1', () => ok(s)); // (soloDesdeLaApp compara con PUERTO)
  });
  const base = `http://127.0.0.1:${servidor.address().port}`;
  const pedir = async (ruta, cuerpo) => {
    const r = await fetch(base + ruta, { method: cuerpo ? 'POST' : 'GET', headers: { Origin: base, ...(cuerpo ? { 'Content-Type': 'application/json' } : {}) }, body: cuerpo ? JSON.stringify(cuerpo) : undefined });
    const texto = await r.text();
    return { st: r.status, texto, d: JSON.parse(texto) };
  };
  const estado = async () => (await pedir('/api/ia/estado')).d;
  const terminado = () => hasta(async () => {
    const e = await estado();
    return e.loginClaude?.enCurso === false && e;
  });

  console.log('\n2) Claude en la nube');
  let e = await estado();
  check('La pantalla sabe que está en la nube y no hay ningún ingreso abierto', e.nube === true && !('loginClaude' in e) && e.motores.claude.sesion === 'sin-sesion', e);
  let r = await pedir('/api/ia/login/codigo', { codigo: BUENO });
  check('Un código sin un ingreso abierto se rechaza (409)', r.st === 409, r);
  r = await pedir('/api/ia/login', { motor: 'claude' });
  check('«Iniciar sesión» devuelve el enlace completo de Claude, aunque llegue en dos trozos', r.st === 200 && r.d.login?.enlace === ENLACE && r.d.login.modo === 'pegar' && r.d.login.enCurso, r);
  cuenta = { rol: 'empleado' };
  r = await pedir('/api/ia/estado');
  check('Quien no administra no recibe el enlace', !r.d.loginClaude && !r.texto.includes('SECRETO'), r.texto);
  cuenta = undefined;
  r = await pedir('/api/ia/estado');
  check('...ni un pedido que llegara sin cuenta', !r.d.loginClaude && !r.texto.includes('SECRETO'), r.texto);
  cuenta = { rol: 'owner' };
  for (const malo of ['', 'corto', 'con espacio en medio', `${BUENO}\nauth logout`, 'x'.repeat(2001), { a: 1 }, null]) {
    r = await pedir('/api/ia/login/codigo', { codigo: malo });
    if (r.st !== 400) break;
  }
  check('Un código vacío, cortado, con saltos de línea o larguísimo no llega a Claude (400)', r.st === 400 && (await estado()).loginClaude.enCurso, r);
  r = await pedir('/api/ia/login/codigo', { codigo: 'codigoMALO_SECRETO#x' });
  check('Un código que Claude no acepta: se manda...', r.st === 200 && r.d.login?.enviado === true, r);
  e = await terminado();
  check('...y queda explicado como «codigo», sin enlace y sin sesión', e?.loginClaude?.error === 'codigo' && !e.loginClaude.enlace && e.motores.claude.sesion === 'sin-sesion', e);
  await pedir('/api/ia/login', { motor: 'claude' });
  r = await pedir('/api/ia/login/codigo', { codigo: `  ${BUENO}  ` });
  const r2 = await pedir('/api/ia/login/codigo', { codigo: BUENO });
  check('Mientras Claude lo revisa, un segundo envío se rechaza (409)', r.st === 200 && r2.st === 409, r2);
  e = await terminado();
  check('Con el código bueno queda conectada, y la misma respuesta ya trae la cuenta', e?.loginClaude?.ok === true && e.motores.claude.sesion === 'ok' && e.motores.claude.cuenta.email === 'duena@ejemplo.com', e);

  fs.writeFileSync(PASOS, '');
  r = await pedir('/api/ia/cambiar-cuenta', { motor: 'claude' });
  const pasos = fs.readFileSync(PASOS, 'utf8').split('\n').filter((l) => /^auth (login|logout)/.test(l)).join(',');
  check('«Cambiar de cuenta» cierra la anterior y después da el enlace', r.st === 200 && r.d.login?.enlace === ENLACE && pasos === 'auth logout,auth login', { r, pasos });
  r = await pedir('/api/ia/login/cancelar', { motor: 'claude' });
  e = await estado();
  check('«Cancelar» lo corta', r.st === 200 && !e.loginClaude?.enCurso && (await pedir('/api/ia/login/codigo', { codigo: BUENO })).st === 409, e);
  const [a, b] = await Promise.all([pedir('/api/ia/login', { motor: 'claude' }), dormir(60).then(() => pedir('/api/ia/login', { motor: 'claude' }))]);
  check('Un ingreso nuevo reemplaza al que estaba abriendo, sin colgar ninguno', a.st === 200 && !a.d.login && b.d.login?.enlace === ENLACE, [a, b]);
  process.env.AIA_CLAUDE_PLAZO_ENLACE_MS = '60';
  r = await pedir('/api/ia/login', { motor: 'claude' });
  e = await terminado();
  check('Si Claude no da el enlace, se corta y se puede reintentar', e?.loginClaude?.error === 'fallo', [r, e]);
  delete process.env.AIA_CLAUDE_PLAZO_ENLACE_MS;
  process.env.AIA_CLAUDE_PLAZO_LOGIN_MS = '700';
  await pedir('/api/ia/login', { motor: 'claude' });
  e = await terminado();
  check('Si nadie pega el código a tiempo, vence', e?.loginClaude?.error === 'tiempo', e);
  delete process.env.AIA_CLAUDE_PLAZO_LOGIN_MS;
  process.env.AIA_CLAUDE_PLAZO_CODIGO_MS = '500';
  await pedir('/api/claude/login', {});
  await pedir('/api/ia/login/codigo', { codigo: 'codigoQUEcuelga' });
  e = await terminado();
  check('Si Claude no contesta al código, también vence (y la ruta vieja abre el mismo ingreso)', e?.loginClaude?.error === 'tiempo', e);

  console.log('\n3) ChatGPT en la nube');
  r = await pedir('/api/ia/login', { motor: 'codex' });
  check('«Conectar» va con enlace y código aunque la pantalla no lo pida', r.st === 200 && r.d.login?.modo === 'codigo' && r.d.login.codigo === 'ABCD-12345' && /auth\.openai\.com\/codex\/device/.test(r.d.login.enlace || ''), r);
  r = await pedir('/api/imagenes/motor');
  check('La tarjeta «ChatGPT · Imágenes» muestra el código a quien administra', r.d.login?.codigo === 'ABCD-12345', r);
  cuenta = { rol: 'empleado' };
  r = await pedir('/api/imagenes/motor');
  const r3 = await pedir('/api/ia/estado?todos=1');
  check('...y a nadie más, en ninguna de las dos rutas', r.d.login === null && !/ABCD-12345|openai\.com/.test(r.texto + r3.texto), [r.texto, r3.texto]);
  cuenta = { rol: 'owner' };
  e = await hasta(async () => {
    const x = (await pedir('/api/imagenes/motor')).d;
    return x.chatgpt?.sesion === 'ok' && x;
  });
  check('Al terminar queda conectado', e?.chatgpt?.sesion === 'ok', e);
  process.env.FALSO_CODEX_LOGIN = 'sin-codigo';
  r = await pedir('/api/ia/login', { motor: 'codex' });
  check('Si su cuenta no deja entrar con código, lo dice como cosa de la nube', r.d.login?.error === 'sin-codigo-nube', r);
  delete process.env.FALSO_CODEX_LOGIN;

  console.log('\n4) La portada y la consola');
  const interfaz = await import('../server/lib/interfaz.js');
  check('En la nube no se vuelve a armar la interfaz', interfaz.vigilarInterfaz() === false);
  check('Ni el enlace ni los códigos salen en la consola', !consola.some((l) => /SECRETO|ABCD-12345/.test(l)), consola.filter((l) => /SECRETO|ABCD-12345/.test(l)));

  console.log('\n5) En la Mac, igual que antes');
  delete process.env.KADS_NUBE;
  fs.writeFileSync(PASOS, '');
  r = await pedir('/api/ia/login', { motor: 'claude' });
  check('Claude abre su ventana: un mensaje, sin enlace', r.st === 200 && /Se abrió una ventana/.test(r.d.mensaje || '') && !r.d.login, r);
  r = await pedir('/api/ia/login', { motor: 'codex' });
  check('ChatGPT abre el navegador', r.st === 200 && r.d.login?.modo === 'navegador' && !r.d.login.codigo, r);
  cuenta = { rol: 'empleado' };
  r = await pedir('/api/imagenes/motor');
  check('En un servidor propio con cuentas, quien no administra tampoco ve el enlace', r.d.login === null && !/openai\.com/.test(r.texto), r.texto);
  cuenta = undefined;
  r = await pedir('/api/imagenes/motor');
  check('En la Mac sin cuentas se ve como siempre', /openai\.com/.test(r.d.login?.url || ''), r.texto);
  await pedir('/api/ia/login/cancelar', {});
  e = await estado();
  check('El estado no dice que está en la nube', !('nube' in e), e);
  servidor.close();
}

try {
  codexDeLaImagen();
  await ingresos();
} catch (e) {
  check('La prueba corre entera', false, String(e?.stack || e));
} finally {
  fs.rmSync(TMP, { recursive: true, force: true });
}
console.log(`\n${pasan} bien, ${fallas} mal`);
process.exit(fallas ? 1 : 0);
