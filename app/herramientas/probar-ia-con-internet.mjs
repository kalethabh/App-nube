// grupos: rapido seguridad
// Prueba de los permisos de las sesiones de IA, sin lanzar ninguna IA:
//   node app/herramientas/probar-ia-con-internet.mjs
// Revisa: que ninguna tarea pueda leer lo que guarda claves, sesiones o correos, que las que salen a internet no tengan
// búsqueda de archivos, y que ninguna sesión con internet se arme con otras prohibiciones.
// Y (PRE-006) que cada sesión con internet corra en su carpeta propia, con copia solo de su producto y su skill: un segundo
// producto con una marca secreta no está en lo que la sesión puede abrir, ni por ruta absoluta, ni con «..», ni por un
// enlace. Para eso corre las tres sesiones reales de la app con un Claude falso (sin gastar nada), en un proceso aparte.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import cp from 'node:child_process';
import crypto from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { prohibidasComunes, prohibidasConInternet } from '../server/lib/claude.js';
import { traducir } from '../server/lib/ia/reglas.js';

const LIB = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'server', 'lib');
const PRIVADAS = ['Read(./temp/_conector/**)', 'Read(./temp/_cuentas/**)', 'Read(./temp/_telegram/**)', 'Read(./temp/_flow/**)', 'Read(./app/.extension-chrome.json)', 'Read(~/.ssh/**)', 'Read(~/.codex/**)', 'Read(./.env)'];
for (const lista of [prohibidasComunes(), prohibidasComunes({ terminal: false }), prohibidasConInternet()]) for (const r of PRIVADAS) assert.ok(lista.includes(r), r);

const conInternet = prohibidasConInternet();
for (const r of ['Glob', 'Grep', 'Bash', 'PowerShell']) assert.ok(conInternet.includes(r), r);
for (const r of ['WebSearch', 'WebFetch', 'Read']) assert.ok(!conInternet.includes(r), r);

// la carpeta del producto se sigue leyendo (también en la traducción para Codex)
const t = traducir(['Read(./temp/**)'], conInternet);
assert.equal(t.puedeLeer('temp/_productos/crema-ab12/fotos/1.png').ok, true);
assert.equal(t.puedeLeer('temp/_conector/conector.json').ok, false);

const archivos = fs.readdirSync(LIB, { recursive: true }).filter((f) => f.endsWith('.js'));
let sesiones = 0;
for (const f of archivos) {
  const s = fs.readFileSync(path.join(LIB, f), 'utf8');
  for (const m of s.matchAll(/permitidas: \[[^\n]*'WebFetch'[^\n]*/g)) {
    sesiones++;
    assert.doesNotMatch(m[0], /'Glob'|'Grep'/, f);
    assert.match(s, /prohibidasConInternet\(\)/, f);
  }
}
assert.equal(sesiones, 3);
const SESIONES = process.argv.includes('--sesiones');
const APP_COLGADA = process.argv.includes('--app-colgada');
if (!SESIONES && !APP_COLGADA) console.log('  ok   Las sesiones con internet no buscan en el computador y ninguna lee lo privado');
const ESTE = fileURLToPath(import.meta.url);

// El Claude falso de esta prueba (corre con Node, como el de app/server/claude/pruebas): anota desde dónde corre y qué
// puede abrir desde ahí, escribe el archivo que la tarea pide y contesta. FALSO_DIR/modo.json le dice qué hacer.
const FALSO = [
  "const fs = require('fs'), path = require('path'), readline = require('readline');",
  "const args = process.argv.slice(2);",
  "const val = (f) => { const i = args.indexOf(f); return i >= 0 ? args[i + 1] : null; };",
  "if (args[0] === '--version') { console.log('2.1.288 (Claude Code)'); process.exit(0); }",
  "if (args[0] === 'auth' && args[1] === 'status') { console.log(JSON.stringify({ loggedIn: true, authMethod: 'claude.ai', subscriptionType: 'max', email: 'a@ejemplo.com' })); process.exit(0); }",
  "const D = process.env.FALSO_DIR;",
  "const sesion = val('--resume') || val('--session-id');",
  "const emitir = (o) => process.stdout.write(JSON.stringify(Object.assign({ session_id: sesion }, o)) + '\\n');",
  "const cfg = () => { try { return JSON.parse(fs.readFileSync(path.join(D, 'modo.json'), 'utf8')); } catch (e) { return {}; } };",
  "function recorrer(dir, fn) { let es; try { es = fs.readdirSync(dir, { withFileTypes: true }); } catch (e) { return; } for (const e of es) { const p = path.join(dir, e.name); if (e.isDirectory()) recorrer(p, fn); else fn(p, e); } }",
  "const fuera = (desde, a) => { const r = path.relative(desde, a); return r.startsWith('..') || path.isAbsolute(r); };",
  "const rl = readline.createInterface({ input: process.stdin });",
  "let primera = true; let archivo = null;",
  "const valido = { titulo: 'ESCRITO-EN-LA-SESION', etapas: [{ titulo: 'Etapa', cobertura: 'cobertura', bloques: [{ tipo: 'parrafo', texto: 'texto' }] }], promesas: { promesa: 'Una rutina simple', se_puede: ['Te acompaña en tu rutina'], no_se_dice: ['curar'] }, traspaso: '', advertencias: [] };",
  "rl.on('line', (linea) => {",
  "  let texto = '';",
  "  try { const ev = JSON.parse(linea); const cc = ev.message && ev.message.content; texto = typeof cc === 'string' ? cc : Array.isArray(cc) ? cc.map((x) => (x && x.text) || '').join('\\n') : ''; } catch (e) { return; }",
  "  const c = cfg(); const cwd = fs.realpathSync(process.cwd());",
  "  if (primera) {",
  "    primera = false;",
  "    archivo = ((/UN archivo: `([^`]+)`/.exec(texto)) || (/`(temp\\/_productos\\/[^`]+\\.json)`: un JSON válido/.exec(texto)) || [])[1] || null;",
  "    let marca = false; let enlaces = 0; const archivos = [];",
  "    recorrer(cwd, (p, e) => { if (e.isSymbolicLink()) { enlaces++; return; } archivos.push(path.relative(cwd, p)); try { if (fs.statSync(p).size < 5e6 && fs.readFileSync(p, 'utf8').includes(c.secreto)) marca = true; } catch (x) { /* binario */ } });",
  "    let arribaTieneB = false; for (let a = cwd; ; a = path.dirname(a)) { if (fs.existsSync(path.join(a, c.bRel))) arribaTieneB = true; if (path.dirname(a) === a) break; }",
  "    const lista = (f) => String(val(f) || '').split(',');",
  "    fs.appendFileSync(path.join(D, 'reporte.jsonl'), JSON.stringify({ cwd, resume: val('--resume'), sessionId: val('--session-id'), permitidas: lista('--allowedTools'), prohibidas: lista('--disallowedTools'), marcaEnCarpeta: marca, enlacesCopiados: enlaces, cwdContieneB: !fuera(cwd, c.bAbs), cwdContieneRaiz: !fuera(cwd, c.raiz), bRelExiste: fs.existsSync(path.join(cwd, c.bRel)), arribaTieneB, propio: fs.existsSync(path.join(cwd, c.propioRel)) && fs.existsSync(path.join(cwd, c.fotoRel)), metodo: fs.existsSync(path.join(cwd, '.claude', 'skills', '_externo', 'ecomm-x')), propiaCorrida: archivos.some((f) => /modos[\\\\/][^\\\\/]+[\\\\/]corrida\\.json$/.test(f)), salidaPrevia: archivo ? fs.existsSync(path.join(cwd, archivo)) : false, archivos: archivos.length }) + '\\n');",
  "  }",
  "  emitir({ type: 'system', subtype: 'init', cwd: process.cwd(), tools: String(val('--tools') || '').split(',').filter(Boolean), model: 'claude-falso', permissionMode: val('--permission-mode'), apiKeySource: 'none', claude_code_version: '2.1.288', mcp_servers: [] });",
  "  if (c.modo === 'muere') { process.stderr.write('algo se rompio adentro\\n'); process.exit(1); }",
  "  if (archivo && c.modo !== 'sin-salida') {",
  "    const destino = path.join(process.cwd(), archivo); fs.mkdirSync(path.dirname(destino), { recursive: true });",
  "    fs.writeFileSync(destino, JSON.stringify(archivo.indexOf('_investigacion/modos/') >= 0 && c.modo === 'ok' ? valido : { formato: 'documento', marca: 'ESCRITO-EN-LA-SESION' }));",
  "    emitir({ type: 'assistant', message: { role: 'assistant', content: [{ type: 'tool_use', id: 'toolu_1', name: 'Write', input: { file_path: path.join(cwd, archivo), content: '...' } }] } });",
  "  }",
  "  if (c.modo === 'colgar') return;",
  "  emitir({ type: 'user', message: { role: 'user', content: [{ type: 'tool_result', tool_use_id: 'toolu_1', content: 'ok' }] } });",
  "  emitir({ type: 'result', subtype: 'success', is_error: false, result: 'LISTO', num_turns: 2, total_cost_usd: 0, duration_ms: 50, usage: { input_tokens: 10, output_tokens: 10 }, permission_denials: [] });",
  "});",
  "rl.on('close', () => setTimeout(() => process.exit(0), 50));",
].join('\n');

// ================================================================ el proceso de arriba: arma el entorno y lanza el de las sesiones
if (!SESIONES && !APP_COLGADA) {
  const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'ia-internet-'));
  fs.mkdirSync(path.join(TMP, 'tmp'));
  fs.writeFileSync(path.join(TMP, 'claude-falso-aislado.js'), FALSO);
  const env = { ...process.env, PUERTO: '4501', ANUNCIOS_MODO_PRUEBA: '1', AIA_MOTOR: 'claude', ANUNCIOS_CLAUDE_BIN: path.join(TMP, 'claude-falso-aislado.js'), FALSO_DIR: TMP, TMPDIR: path.join(TMP, 'tmp'), TEMP: path.join(TMP, 'tmp'), TMP: path.join(TMP, 'tmp') };
  let r;
  try {
    r = cp.spawnSync(process.execPath, [ESTE, '--sesiones'], { env, stdio: 'inherit', timeout: 8 * 60000 });
  } finally {
    fs.rmSync(TMP, { recursive: true, force: true });
  }
  if (r.status !== 0) {
    console.error(`  MAL  las pruebas de las sesiones salieron con ${r.status ?? r.signal}`);
    process.exit(1);
  }
}

// ================================================================ el proceso que simula la app que se cierra de golpe
if (APP_COLGADA) {
  const inv = await import('../server/lib/investigacion.js');
  inv.investigar(process.env.FALSO_PRODUCTO, { pais: 'Colombia' });
  setInterval(() => {}, 1000);
}

// ================================================================ las sesiones
if (SESIONES) await probarSesiones();

async function probarSesiones() {
  const D = process.env.FALSO_DIR;
  const { RAIZ } = await import('../server/lib/rutas.js');
  const { PRODUCTOS } = await import('../server/lib/productos.js');
  const inv = await import('../server/lib/investigacion.js');
  const comp = await import('../server/lib/competencia.js');
  const modos = await import('../server/lib/modos-investigacion/index.js');
  const { carpetaDeAisladas, reglaDeRaiz } = await import('../server/lib/modos-investigacion/aislada.js');
  const { cancelarSesion } = await import('../server/lib/claude.js');
  const dormir = (ms) => new Promise((ok) => setTimeout(ok, ms));
  const esperar = async (que, cond, ms = 40000) => {
    const hasta = Date.now() + ms;
    while (Date.now() < hasta) {
      const v = await cond();
      if (v) return v;
      await dormir(150);
    }
    throw new Error(`se acabó el tiempo esperando: ${que}`);
  };
  let fallas = 0;
  const ok = (que, bien, detalle) => {
    if (!bien) fallas++;
    console.log(`  ${bien ? 'ok  ' : 'MAL '} ${que}${bien || detalle === undefined ? '' : `\n        ${JSON.stringify(detalle).slice(0, 700)}`}`);
  };

  const SECRETO = `MARCA-SECRETA-${crypto.randomBytes(6).toString('hex')}`;
  const A = `prueba-aislada-${process.pid}-a`;
  const B = `prueba-aislada-${process.pid}-b`;
  const dirA = path.join(PRODUCTOS, A);
  const dirB = path.join(PRODUCTOS, B);
  const escribir = (dir, rel, d) => {
    fs.mkdirSync(path.dirname(path.join(dir, rel)), { recursive: true });
    fs.writeFileSync(path.join(dir, rel), typeof d === 'string' ? d : JSON.stringify(d, null, 2));
  };
  const modo = (m) => fs.writeFileSync(path.join(D, 'modo.json'), JSON.stringify({ modo: m, raiz: RAIZ, secreto: SECRETO, bAbs: path.join(dirB, 'producto.json'), bRel: `temp/_productos/${B}/producto.json`, propioRel: `temp/_productos/${A}/producto.json`, fotoRel: `temp/_productos/${A}/foto-1.png`, enlaceRel: `temp/_productos/${A}/enlace-a-b` }));
  const informes = () => (fs.existsSync(path.join(D, 'reporte.jsonl')) ? fs.readFileSync(path.join(D, 'reporte.jsonl'), 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l)) : []);
  const sinCarpetas = () => !fs.existsSync(carpetaDeAisladas()) || fs.readdirSync(carpetaDeAisladas()).length === 0;
  const hayInforme = (desde) => informes().length > desde;
  const leerJ = (f) => {
    try {
      return JSON.parse(fs.readFileSync(f, 'utf8'));
    } catch {
      return null;
    }
  };
  const real = (rel) => path.join(RAIZ, rel);

  try {
    escribir(dirA, 'producto.json', { id: A, nombre: 'Gotas de prueba', fotos: ['foto-1.png'], creado: new Date().toISOString(), app: 'App-nube' });
    escribir(dirA, 'foto-1.png', 'x');
    escribir(dirA, 'competencia/competencia.json', { marca: 'x', tienda: 'x.com', producto: 'x', pais: 'Colombia', fecha: 'hoy', etapas: [] });
    escribir(dirB, 'producto.json', { id: B, nombre: `Otro producto ${SECRETO}`, fotos: [] });
    escribir(dirB, 'investigacion/investigacion.json', { producto: 'B', nota: SECRETO });
    // un enlace dentro del producto A que lleva al producto B (un enlace puesto ahí a propósito)
    fs.symlinkSync(dirB, path.join(dirA, 'enlace-a-b'), 'dir');
    fs.symlinkSync(path.join(dirB, 'producto.json'), path.join(dirA, 'foto-enlace.json'));

    // ------------------------------------------------------------ 1. la investigación de mercado
    console.log('\n  La investigación de mercado, en su carpeta');
    modo('ok');
    const n1 = informes().length;
    inv.investigar(A, { pais: 'Colombia' });
    const t1 = await esperar('que termine la investigación', () => {
      const t = leerJ(path.join(dirA, 'investigacion', 'tarea.json'));
      return t && t.estado !== 'investigando' ? t : null;
    });
    const i1 = informes()[n1];
    ok('La sesión se lanza con su informe', Boolean(i1), informes());
    revisarSesion('mercado', i1, A, t1.uuid);
    ok('Lo que la sesión escribió volvió a la app (por la revisión o al terminar)', fs.existsSync(path.join(dirA, 'investigacion', 'investigacion.json')) || fs.existsSync(path.join(dirA, 'investigacion', 'investigacion-incompleta.json')));
    const vuelto = [path.join(dirA, 'investigacion', 'investigacion.json'), path.join(dirA, 'investigacion', 'investigacion-incompleta.json')].find((f) => fs.existsSync(f));
    ok('…y es el archivo de la sesión, no uno cualquiera', vuelto && fs.readFileSync(vuelto, 'utf8').includes('ESCRITO-EN-LA-SESION'));
    ok('La carpeta de la sesión se borró al terminar (falló la revisión: terminó con error)', t1.estado === 'error' && sinCarpetas(), { estado: t1.estado, hay: fs.existsSync(carpetaDeAisladas()) && fs.readdirSync(carpetaDeAisladas()) });
    ok('El producto B quedó como estaba', fs.readFileSync(path.join(dirB, 'producto.json'), 'utf8').includes(SECRETO) && !fs.existsSync(path.join(dirB, 'investigacion', 'investigacion-incompleta.json')));

    // ------------------------------------------------------------ 2. la competencia
    console.log('\n  La competencia en TrendTrack, en su carpeta');
    const n2 = informes().length;
    fs.rmSync(path.join(dirA, 'competencia', 'competencia.json'));
    comp.investigar(A, { enlace: 'https://tienda-de-prueba.com', pais: 'Colombia' });
    const t2 = await esperar('que termine la competencia', () => {
      const t = leerJ(path.join(dirA, 'competencia', 'tarea.json'));
      return t && t.estado !== 'investigando' ? t : null;
    });
    const i2 = informes()[n2];
    revisarSesion('competencia', i2, A, t2.uuid);
    const vuelta = ['competencia.json', 'competencia-incompleta.json'].map((f) => path.join(dirA, 'competencia', f)).find((f) => fs.existsSync(f));
    ok('Lo que escribió volvió a la app', vuelta && fs.readFileSync(vuelta, 'utf8').includes('ESCRITO-EN-LA-SESION'), vuelta);
    ok('La carpeta de la sesión se borró', sinCarpetas());

    // ------------------------------------------------------------ 3. los modos
    console.log('\n  Los modos de la investigación, en su carpeta');
    escribir(dirA, 'competencia/competencia.json', { marca: 'x', tienda: 'x.com', producto: 'x', pais: 'Colombia', fecha: 'hoy', etapas: [] });
    const n3 = informes().length;
    const { corrida } = modos.lanzar('mecanismo-oferta', { producto: A, opciones: { pais: 'Colombia' }, confirmoCreditos: true });
    const c3 = await esperar('que termine el modo', () => {
      const c = leerJ(path.join(modos.DIR, corrida, 'corrida.json'));
      return c && c.estado !== 'investigando' ? c : null;
    });
    const i3 = informes()[n3];
    revisarSesion('modo', i3, A, c3.uuid);
    ok('El modo terminó bien y su resultado volvió a la app', c3.estado === 'lista' && leerJ(path.join(modos.DIR, corrida, 'resultado.json'))?.titulo === 'ESCRITO-EN-LA-SESION', c3.error);
    ok('Vio el método (copiado) y la carpeta de su corrida, y la carpeta se borró', i3?.metodo === true && i3?.propiaCorrida === true && sinCarpetas(), i3);
    fs.rmSync(path.join(modos.DIR, corrida), { recursive: true, force: true });

    // ------------------------------------------------------------ 4. que falle
    console.log('\n  Cuando la sesión falla');
    modo('muere');
    const n4 = informes().length;
    comp.investigar(A, { enlace: 'https://tienda-de-prueba.com', pais: 'Colombia', retomar: false });
    const t4 = await esperar('que falle', () => {
      const t = leerJ(path.join(dirA, 'competencia', 'tarea.json'));
      return t && t.estado !== 'investigando' ? t : null;
    });
    ok('La competencia queda en error (se puede reintentar)', t4.estado === 'error', t4);
    ok('…y la carpeta de la sesión se borró', hayInforme(n4) && sinCarpetas());

    // ------------------------------------------------------------ 5. detenerla
    console.log('\n  Detener una investigación');
    modo('colgar');
    const n5 = informes().length;
    inv.investigar(A, { pais: 'Colombia' });
    const t5a = await esperar('que arranque', () => {
      const t = leerJ(path.join(dirA, 'investigacion', 'tarea.json'));
      return hayInforme(n5) && t?.estado === 'investigando' ? t : null;
    });
    const cwd5 = informes()[n5].cwd;
    await esperar('que lo escrito a medias vuelva a la app mientras corre', () => fs.existsSync(path.join(dirA, 'investigacion', 'investigacion.json')) && fs.readFileSync(path.join(dirA, 'investigacion', 'investigacion.json'), 'utf8').includes('ESCRITO-EN-LA-SESION'), 20000);
    ok('Mientras corre, la carpeta existe y lo escrito a medias ya está en la app', fs.existsSync(cwd5));
    ok('Detener corta la sesión', cancelarSesion(t5a.uuid) === true);
    const t5 = await esperar('que termine al detenerla', () => {
      const t = leerJ(path.join(dirA, 'investigacion', 'tarea.json'));
      return t && t.estado !== 'investigando' ? t : null;
    });
    ok('Queda en error («Reintentar») y la carpeta se borró', t5.estado === 'error' && !fs.existsSync(cwd5) && sinCarpetas(), t5);

    // ------------------------------------------------------------ 6. la app se cierra de golpe y se reanuda
    console.log('\n  La app se cierra de golpe y la investigación se reanuda');
    fs.rmSync(path.join(dirA, 'investigacion'), { recursive: true, force: true });
    modo('colgar');
    const n6 = informes().length;
    const app = cp.spawn(process.execPath, [ESTE, '--app-colgada'], { env: { ...process.env, FALSO_PRODUCTO: A }, stdio: ['ignore', 'ignore', 'inherit'] });
    await esperar('que la otra app arranque la sesión', () => hayInforme(n6));
    const cwd6 = informes()[n6].cwd;
    const uuid6 = leerJ(path.join(dirA, 'investigacion', 'tarea.json'))?.uuid;
    await esperar('que lo escrito a medias vuelva a la app', () => fs.existsSync(path.join(dirA, 'investigacion', 'investigacion.json')), 20000);
    app.kill('SIGKILL');
    await esperar('que la otra app muera', () => app.exitCode !== null || app.signalCode !== null, 10000);
    await dormir(600);
    ok('Al cerrarse de golpe, la carpeta de la sesión queda ahí', fs.existsSync(cwd6));
    inv.cerrarLasCortadas();
    ok('Al arrancar la app, la carpeta vieja se borra', !fs.existsSync(cwd6) && sinCarpetas());
    ok('…y la investigación queda marcada para reintentar', leerJ(path.join(dirA, 'investigacion', 'tarea.json'))?.error?.tipo === 'cortada');
    modo('ok');
    inv.investigar(A, { pais: 'Colombia', retomar: true });
    await esperar('que termine la reanudada', () => {
      const t = leerJ(path.join(dirA, 'investigacion', 'tarea.json'));
      return t && t.estado !== 'investigando' ? t : null;
    });
    const i6 = informes()[n6 + 1];
    ok('Se reanuda con la misma conversación (--resume) y la misma carpeta', i6?.resume === uuid6 && i6?.cwd === cwd6, { uuid6, i6 });
    ok('…y la sesión reanudada ve lo que había escrito antes', i6?.salidaPrevia === true, i6);
    ok('…y la carpeta se vuelve a borrar', sinCarpetas());

    // ------------------------------------------------------------ 7. el producto de otro, por las reglas con las que se lanza
    // (las reglas de Claude no se pueden ejecutar sin Claude: se comprueban sobre las que se mandan y con el mismo lector de reglas que usa la app para ChatGPT)
    console.log('\n  Las reglas con que se lanza (con el lector de reglas de la app)');
    const { traducir } = await import('../server/lib/ia/reglas.js');
    const permitidas = i1.permitidas;
    const prohibidas = i1.prohibidas;
    const SIM = fs.mkdtempSync(path.join(os.tmpdir(), 'sim-aislada-'));
    try {
      fs.mkdirSync(path.join(SIM, 'temp', '_productos', A), { recursive: true });
      fs.writeFileSync(path.join(SIM, 'temp', '_productos', A, 'producto.json'), '{}');
      fs.symlinkSync(dirB, path.join(SIM, 'temp', '_productos', A, 'enlace'), 'dir');
      const sim = traducir(permitidas, prohibidas, { raiz: SIM });
      ok('Su propio producto se puede leer', sim.puedeLeer(`temp/_productos/${A}/producto.json`).ok === true);
      ok('El producto B por su ruta absoluta, no', sim.puedeLeer(path.join(dirB, 'producto.json')).ok === false);
      ok('El producto B por su ruta relativa, no', sim.puedeLeer(`temp/_productos/${B}/producto.json`).ok === false);
      ok('El producto B subiendo con «..», no', sim.puedeLeer(`temp/_productos/${A}/../${B}/producto.json`).ok === false && sim.puedeLeer(`../../${path.relative(path.dirname(PRODUCTOS), dirB)}/producto.json`).ok === false);
      ok('El producto B por un enlace dentro de su carpeta, no', sim.puedeLeer(`temp/_productos/${A}/enlace/producto.json`).ok === false);
      const conLaRaizReal = traducir(permitidas, prohibidas, { raiz: RAIZ });
      ok('Con la raíz real de la app (como ChatGPT), el producto B tampoco se lee', conLaRaizReal.puedeLeer(`temp/_productos/${B}/producto.json`).ok === false && conLaRaizReal.puedeLeer(path.join(dirB, 'producto.json')).ok === false);
      ok('Se manda la regla que prohíbe leer toda la raíz de la app por ruta absoluta', prohibidas.includes(reglaDeRaiz()), reglaDeRaiz());
    } finally {
      fs.rmSync(SIM, { recursive: true, force: true });
    }

    // ------------------------------------------------------------ 7b. el dueño de cada carpeta, el rescate, el error sin `salida`, la carpeta base
    console.log('\n  Dueño de las carpetas, rescate y carpeta base');
    const { lanzarAislada, limpiarAisladasViejas } = await import('../server/lib/modos-investigacion/aislada.js');
    const base = carpetaDeAisladas();
    fs.rmSync(base, { recursive: true, force: true });
    fs.mkdirSync(base, { mode: 0o700 });
    const UU = (n) => `00000000-0000-4000-8000-00000000000${n}`;
    const dueno = (n, o) => fs.writeFileSync(path.join(base, `${UU(n)}.dueno.json`), JSON.stringify({ salida: `temp/_productos/${A}/investigacion/rescate.json`, ...o }));
    const muerto = cp.spawnSync(process.execPath, ['-e', '0']).pid; // un pid que ya no existe
    for (const n of [1, 2, 3, 4]) fs.mkdirSync(path.join(base, UU(n)));
    dueno(1, { pid: process.ppid, latido: Date.now() }); // otra app viva (el proceso de arriba) con latido al día
    dueno(2, { pid: muerto, latido: Date.now() }); // su dueño murió
    dueno(3, { pid: process.ppid, latido: Date.now() - 10 * 60000 }); // pid vivo pero sin latido: un pid reciclado
    const viejo = new Date(Date.now() - 10 * 60000);
    fs.utimesSync(path.join(base, `${UU(3)}.dueno.json`), viejo, viejo);
    // la 4 no tiene dueño anotado (de una versión anterior)
    fs.mkdirSync(path.join(base, UU(2), 'temp', '_productos', A, 'investigacion'), { recursive: true });
    fs.writeFileSync(path.join(base, UU(2), 'temp', '_productos', A, 'investigacion', 'rescate.json'), '{"rescatado":true}');
    fs.mkdirSync(path.join(dirA, 'investigacion'), { recursive: true });
    limpiarAisladasViejas();
    ok('La carpeta de otra app viva (pid vivo y latido al día) no se borra', fs.existsSync(path.join(base, UU(1))) && fs.existsSync(path.join(base, `${UU(1)}.dueno.json`)), fs.readdirSync(base));
    ok('La de un dueño que murió se borra', !fs.existsSync(path.join(base, UU(2))) && !fs.existsSync(path.join(base, `${UU(2)}.dueno.json`)));
    ok('La de un pid vivo pero sin latido (pid reciclado) se borra', !fs.existsSync(path.join(base, UU(3))));
    ok('La que no tiene dueño anotado se borra', !fs.existsSync(path.join(base, UU(4))));
    ok('Antes de borrar la vieja se rescató su archivo de salida (la app no lo tenía)', leerJ(path.join(dirA, 'investigacion', 'rescate.json'))?.rescatado === true);
    // un archivo más viejo que el de la app no lo pisa
    fs.mkdirSync(path.join(base, UU(5), 'temp', '_productos', A, 'investigacion'), { recursive: true });
    const viejoArchivo = path.join(base, UU(5), 'temp', '_productos', A, 'investigacion', 'rescate.json');
    fs.writeFileSync(viejoArchivo, '{"rescatado":"viejo"}');
    fs.utimesSync(viejoArchivo, viejo, viejo);
    dueno(5, { pid: muerto, latido: 0 });
    limpiarAisladasViejas();
    ok('Un archivo de la carpeta vieja más viejo que el de la app no lo pisa', leerJ(path.join(dirA, 'investigacion', 'rescate.json'))?.rescatado === true && !fs.existsSync(path.join(base, UU(5))));
    fs.rmSync(path.join(base, UU(1)), { recursive: true, force: true });
    fs.rmSync(path.join(base, `${UU(1)}.dueno.json`), { force: true });

    // sin `aislar.salida`: con internet no corre; sin internet corre como siempre
    let lanzadas = 0;
    const falso = async () => (lanzadas++, { ok: true });
    const conInternetSin = await lanzarAislada(falso, { uuid: UU(6), prompt: 'x', permitidas: ['WebFetch', 'Read(./x/**)'] }).then(() => null, (e) => e.message);
    ok('Una sesión con internet sin `aislar.salida` da error y no se lanza', /falta `aislar.salida`/.test(conInternetSin || '') && lanzadas === 0, conInternetSin);
    const sinInternet = await lanzarAislada(falso, { uuid: UU(6), prompt: 'x', permitidas: ['Read(./x/**)'] });
    ok('Una sesión sin internet y sin `aislar` corre como siempre', sinInternet.ok && lanzadas === 1);

    // un avance que llega después de terminar no puede volver a crear nada
    {
      const antes = fs.readdirSync(base).length;
      let avisar = null;
      await lanzarAislada(async (x) => ((avisar = x.alProgreso), { ok: true }), { uuid: UU(8), prompt: 'x', permitidas: ['WebFetch'], aislar: { carpetas: [], salida: `temp/_productos/${A}/investigacion/x.json` } });
      avisar({});
      await new Promise((r) => setTimeout(r, 3400));
      ok('Un avance que llega tarde no deja archivos en la carpeta de sesiones', fs.readdirSync(base).length === antes, fs.readdirSync(base));
    }

    // la carpeta base: tiene que ser carpeta real, mía y 0700
    if (process.platform !== 'win32') {
      const aislarOk = { carpetas: [], salida: `temp/_productos/${A}/investigacion/x.json` };
      const sesionOk = { uuid: UU(7), prompt: 'x', permitidas: ['WebFetch'], aislar: aislarOk };
      fs.chmodSync(base, 0o755);
      const m1 = await lanzarAislada(falso, sesionOk).then(() => null, (e) => e.message);
      ok('Con la carpeta base abierta a otros (755) se corrige a 700 si es mía y la sesión corre', m1 === null && (fs.statSync(base).mode & 0o777) === 0o700, m1);
      fs.rmSync(base, { recursive: true, force: true });
      const otra = fs.mkdtempSync(path.join(os.tmpdir(), 'otra-base-'));
      fs.symlinkSync(otra, base);
      const m2 = await lanzarAislada(falso, sesionOk).then(() => null, (e) => e.message);
      ok('Con la carpeta base convertida en un enlace, la sesión no corre y el error es claro', /no es segura.*enlace/.test(m2 || ''), m2);
      fs.mkdirSync(path.join(otra, 'dejada'));
      ok('…y la limpieza no borra nada de ahí', limpiarAisladasViejas() === 0 && fs.existsSync(path.join(otra, 'dejada')));
      fs.rmSync(base, { force: true });
      fs.rmSync(otra, { recursive: true, force: true });
    }

    // ------------------------------------------------------------ 8. el código
    console.log('\n  El código');
    for (const f of ['investigacion.js', 'competencia.js', 'modos-investigacion/index.js']) {
      const s = fs.readFileSync(path.join(LIB, f), 'utf8');
      ok(`${f} lanza su sesión con internet en su carpeta`, /lanzarAislada\(lanzarSesion,/.test(s) && /aislar: \{/.test(s), f);
    }
  } finally {
    for (const d of [dirA, dirB]) fs.rmSync(d, { recursive: true, force: true });
    for (const d of fs.existsSync(modos.DIR) ? fs.readdirSync(modos.DIR) : []) if (d.startsWith('mecanismo-oferta-') && !fs.existsSync(path.join(modos.DIR, d, 'resultado.json'))) fs.rmSync(path.join(modos.DIR, d), { recursive: true, force: true });
    // las carpetas que creó la prueba (rmdir solo borra las vacías: nada ajeno)
    for (const d of [modos.DIR, path.dirname(modos.DIR), PRODUCTOS]) {
      try {
        fs.rmdirSync(d);
      } catch {
        /* no está vacía o ya no está */
      }
    }
  }
  console.log(fallas ? `\n  ${fallas} cosa(s) mal` : '\n  Todo bien: cada sesión con internet corre en su carpeta propia');
  process.exit(fallas ? 1 : 0);

  /** Lo que tiene que cumplir el informe que dejó la sesión (qué vio desde su carpeta). */
  function revisarSesion(nombre, i, producto, uuid) {
    if (!i) return ok(`${nombre}: la sesión dejó su informe`, false);
    const base = fs.realpathSync(os.tmpdir());
    ok(`${nombre}: corre en una carpeta suya, fuera de la app y con el nombre de su sesión`, i.cwd && path.basename(i.cwd) === uuid && !i.cwd.startsWith(`${RAIZ}${path.sep}`) && i.cwd.startsWith(base), { cwd: i.cwd, uuid, RAIZ });
    ok(`${nombre}: la carpeta de trabajo no contiene el producto B (ni la app)`, i.cwdContieneB === false && i.cwdContieneRaiz === false && i.bRelExiste === false, i);
    ok(`${nombre}: la marca secreta del producto B no aparece en nada de lo que puede abrir`, i.marcaEnCarpeta === false, i);
    ok(`${nombre}: el enlace que apuntaba al producto B no se copió`, i.enlacesCopiados === 0, i);
    ok(`${nombre}: ve su propio producto`, i.propio === true, i);
    ok(`${nombre}: sube con «..» hasta la raíz del disco y el producto B no aparece (la carpeta no está dentro de la app)`, i.arribaTieneB === false, i);
    ok(`${nombre}: manda la regla de no leer la raíz de la app por ruta absoluta`, i.prohibidas.includes(reglaDeRaiz()), i.prohibidas.slice(-3));
  }
}

