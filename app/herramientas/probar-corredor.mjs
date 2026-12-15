// grupos: rapido
// Prueba del corredor de pruebas (app/herramientas/probar-todo.mjs): que NUNCA dé verde cuando algo falló o no corrió.
//   node app/herramientas/probar-corredor.mjs
//   CORREDOR_A_PROBAR=<archivo> node app/herramientas/probar-corredor.mjs     (para ver que una versión vieja falla)
// Usa pruebas FALSAS en una carpeta temporal (--solo-carpeta) y un TMPDIR propio por caso; no corre ninguna prueba real,
// no toca temp/ ni output/ del proyecto y no llama a nadie. No usa puertos salvo el 4471 en un caso (lo ocupa ella misma).
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

const AQUI = path.dirname(fileURLToPath(import.meta.url));
const RAIZ = path.resolve(AQUI, '..', '..');
const CORREDOR = path.resolve(process.env.CORREDOR_A_PROBAR || path.join(AQUI, 'probar-todo.mjs'));
const BASE = fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()), 'probar-corredor-'));

let bien = 0;
let mal = 0;
const check = (nombre, ok, detalle) => {
  if (ok) bien++; else mal++;
  console.log(`${ok ? '  ok  ' : '  MAL '} ${nombre}${ok ? '' : `\n        ${String(detalle ?? '').slice(0, 900).replace(/\n/g, '\n        ')}`}`);
};

// ---------------------------------------------------------------- ayudas

let n = 0;
/** Un caso: carpeta de pruebas falsas y un TMPDIR propio. */
function caso(archivos) {
  const dir = path.join(BASE, `caso-${++n}`);
  const pruebas = path.join(dir, 'pruebas');
  const tmp = path.join(dir, 'tmp');
  fs.mkdirSync(pruebas, { recursive: true });
  fs.mkdirSync(tmp, { recursive: true });
  for (const [nombre, texto] of Object.entries(archivos)) fs.writeFileSync(path.join(pruebas, nombre), texto);
  return { dir, pruebas, tmp };
}

process.env.PROBAR_PUERTO_KADS = '4479'; // que tener Kads abierta (4455) no cambie esta prueba

/** Corre el corredor en un proceso aparte con `principal(argv, extras)`; extras es código JS (puede llevar regex). */
function correr(c, argv, extras = '{}', env = {}) {
  const driver = path.join(c.dir, `driver-${Math.random().toString(16).slice(2, 6)}.mjs`);
  fs.writeFileSync(driver, `import { principal } from ${JSON.stringify(pathToFileURL(CORREDOR).href)};\nprocess.exitCode = await principal(${JSON.stringify(argv)}, ${extras});\n`);
  const entorno = { ...process.env, TMPDIR: c.tmp, TEMP: c.tmp, TMP: c.tmp, ...env };
  delete entorno.PGLITE_PACKAGE_PATH;
  delete entorno.PUERTO;
  const r = spawnSync(process.execPath, [driver], { cwd: RAIZ, env: entorno, encoding: 'utf8', timeout: 180000 });
  return { codigo: r.status, salida: `${r.stdout || ''}${r.stderr || ''}`, driver, entorno };
}
const lineaDe = (salida, nombre) => (salida.split('\n').find((l) => new RegExp(`^  (OK|FALLA|CONOCIDA|OMITIDA)\\s+${nombre.replace(/[.]/g, '\\.')}`).test(l)) || '');
const estadoDe = (salida, nombre) => (lineaDe(salida, nombre).trim().split(/\s+/)[0] || '(no salió)');
const ultima = (salida) => salida.trim().split('\n').pop();
const sobrantes = (c) => fs.readdirSync(c.tmp);

const OK_FALSA = '// grupos: rapido\nconsole.log("todo bien");\n';
const solo = (c, grupo, ...mas) => [grupo, '--solo-carpeta', c.pruebas, ...mas];

// ---------------------------------------------------------------- 1. grupos y descubrimiento

{
  const c = caso({
    'probar-zz-rapida.mjs': OK_FALSA,
    'probar-zz-nube.mjs': '// grupos: nube\nconsole.log("nube");\n',
    'probar-zz-sin-grupo.mjs': 'console.log("sin grupo");\n',
    'probar-zz-js.js': '// grupos: rapido\nconsole.log("js");\n',
  });
  const r = correr(c, solo(c, 'rapido'));
  check('rapido corre las que lo declaran en su primera línea (también .js) y sale 0', r.codigo === 0 && estadoDe(r.salida, 'probar-zz-rapida.mjs') === 'OK' && estadoDe(r.salida, 'probar-zz-js.js') === 'OK', r.salida);
  check('…y no corre la de otro grupo ni la que no declara grupo', estadoDe(r.salida, 'probar-zz-nube.mjs') === '(no salió)' && estadoDe(r.salida, 'probar-zz-sin-grupo.mjs') === '(no salió)', r.salida);
  const t = correr(c, solo(c, 'completo'));
  check('completo corre todas, también la sin grupo', t.codigo === 0 && ['probar-zz-rapida.mjs', 'probar-zz-nube.mjs', 'probar-zz-sin-grupo.mjs'].every((x) => estadoDe(t.salida, x) === 'OK'), t.salida);
  const g = caso({ 'probar-zz-mala.mjs': '// grupos: rapidisimo\n' });
  const m = correr(g, solo(g, 'rapido'));
  check('un grupo que no existe sale 2 y nombra la prueba', m.codigo === 2 && /probar-zz-mala\.mjs.*rapidisimo/.test(m.salida), m.salida);
  const d = correr(c, ['lento']);
  check('un grupo inexistente en la orden sale 2', d.codigo === 2, d.salida);
}

// ---------------------------------------------------------------- 2. fallas y guardia de red

{
  const c = caso({
    'probar-zz-bien.mjs': OK_FALSA,
    'probar-zz-falla.mjs': '// grupos: rapido\nconsole.log("falla a propósito");\nprocess.exit(1);\n',
  });
  const r = correr(c, solo(c, 'rapido'));
  check('una que falla hace salir 1 y la nombra (en el resumen y en la última línea)', r.codigo === 1 && estadoDe(r.salida, 'probar-zz-falla.mjs') === 'FALLA' && /Fallan sin estar entre las conocidas: probar-zz-falla\.mjs/.test(r.salida) && /^RESULTADO rapido: sale 1/.test(ultima(r.salida)), r.salida);

  const red = caso({
    'probar-zz-red.mjs': `// grupos: rapido
import net from 'node:net';
try { await fetch('https://api.kie.ai/api/v1/jobs'); } catch (e) { console.log('atrapé el error y sigo'); }
const s = net.connect(443, 'example.com'); s.on('error', () => {});
console.log('fin');
`,
    'probar-zz-local.mjs': `// grupos: rapido
import http from 'node:http';
const s = http.createServer((q, p) => p.end('hola')).listen(0, '127.0.0.1', async () => {
  const r = await fetch('http://127.0.0.1:' + s.address().port + '/');
  console.log(await r.text());
  // un nombre inventado que ella misma resuelve a esta computadora (opción lookup) también vale
  http.get({ host: 'publico.test', port: s.address().port, lookup: (h, o, cb) => (typeof o === 'function' ? o(null, '127.0.0.1', 4) : cb(null, o && o.all ? [{ address: '127.0.0.1', family: 4 }] : '127.0.0.1', 4)) }, (x) => { x.resume(); x.on('end', () => { console.log('lookup propio ok'); s.close(); }); }).on('error', (e) => { console.log('ERROR ' + e.message); s.close(); process.exitCode = 1; });
});
`,
  });
  const q = correr(red, solo(red, 'rapido'));
  check('una que intenta salir a internet falla aunque atrape el error, y nombra los destinos', estadoDe(q.salida, 'probar-zz-red.mjs') === 'FALLA' && /api\.kie\.ai:443/.test(q.salida) && /example\.com:443/.test(q.salida) && q.codigo === 1, q.salida);
  check('…pero una que solo habla con esta computadora (también con un nombre que ella resuelve) pasa', estadoDe(q.salida, 'probar-zz-local.mjs') === 'OK', q.salida);
}

// ---------------------------------------------------------------- 3. OMITIDA: solo con el mensaje exacto; hace salir 1

{
  const MENSAJE = 'console.error("\\n  Falta armar la interfaz. Corre primero:  npm run build\\n"); process.exit(1);';
  const c = caso({
    'probar-zz-sin-interfaz.mjs': `// grupos: rapido\n${MENSAJE}\n`,
    'probar-zz-menciona-index.mjs': '// grupos: rapido\n// arranca server/index.js con process.env.PUERTO || 4494\nconsole.log("falla sin el mensaje");\nprocess.exit(1);\n',
    'probar-zz-vence.mjs': `// grupos: rapido\nconsole.error("\\n  Falta armar la interfaz. Corre primero:  npm run build\\n");\nsetInterval(() => {}, 1000);\n`,
    'probar-zz-mensaje-parecido.mjs': '// grupos: rapido\nconsole.error("Falta armar algo distinto");\nprocess.exit(1);\n',
  });
  const r = correr(c, solo(c, 'rapido', '--limite', '3'));
  check('con el mensaje exacto de que falta armar la interfaz es OMITIDA', estadoDe(r.salida, 'probar-zz-sin-interfaz.mjs') === 'OMITIDA', r.salida);
  check('una que falla y solo MENCIONA server/index.js y PUERTO es FALLA, no OMITIDA', estadoDe(r.salida, 'probar-zz-menciona-index.mjs') === 'FALLA', r.salida);
  check('con el mensaje pero vencida por tiempo es FALLA', estadoDe(r.salida, 'probar-zz-vence.mjs') === 'FALLA' && /pasó del tiempo máximo/.test(lineaDe(r.salida, 'probar-zz-vence.mjs')), r.salida);
  check('un mensaje parecido no basta: FALLA', estadoDe(r.salida, 'probar-zz-mensaje-parecido.mjs') === 'FALLA', r.salida);
  check('en rapido una OMITIDA hace salir 1 y se lista en el resumen y en la última línea', r.codigo === 1 && /NO CORRIERON \(OMITIDAS\)/.test(r.salida) && /probar-zz-sin-interfaz\.mjs.*NO declarada: hace salir 1/.test(r.salida) && /omitidas \(.*probar-zz-sin-interfaz\.mjs/.test(ultima(r.salida)), r.salida);

  const solo1 = caso({ 'probar-zz-sin-interfaz.mjs': `// grupos: rapido seguridad nube\n${MENSAJE}\n` });
  for (const g of ['rapido', 'seguridad', 'nube']) {
    const x = correr(solo1, solo(solo1, g));
    check(`en ${g} una sola OMITIDA no declarada ya hace salir 1`, x.codigo === 1 && estadoDe(x.salida, 'probar-zz-sin-interfaz.mjs') === 'OMITIDA', x.salida);
  }
  const t = correr(solo1, solo(solo1, 'completo'));
  check('en completo la OMITIDA se lista pero no hace salir 1', t.codigo === 0 && /NO CORRIERON/.test(t.salida) && /omitidas \(/.test(ultima(t.salida)), t.salida);

  // imposible declarada por nombre y motivo (aquí: PGlite no está)
  const d = caso({ 'probar-zz-pglite.mjs': '// grupos: rapido\nconsole.log("no debería correr");\n' });
  const extras = "{ tabla: [['probar-zz-pglite.mjs', { requiere: 'pglite' }]], imposibles: [['probar-zz-pglite.mjs', 'pglite']] }";
  const x = correr(d, solo(d, 'rapido'), extras);
  check('una declarada imposible en este equipo (por nombre y motivo) no hace salir 1, pero se imprime', x.codigo === 0 && estadoDe(x.salida, 'probar-zz-pglite.mjs') === 'OMITIDA' && /declarada como imposible en este equipo/.test(x.salida) && /probar-zz-pglite\.mjs \[declarada\]/.test(ultima(x.salida)), x.salida);
  const otro = correr(d, solo(d, 'rapido'), "{ tabla: [['probar-zz-pglite.mjs', { requiere: 'pglite' }]], imposibles: [['probar-zz-pglite.mjs', 'docker']] }");
  check('declarada con otro motivo no vale: hace salir 1', otro.codigo === 1, otro.salida);
  const sin = correr(d, solo(d, 'rapido'), "{ tabla: [['probar-zz-pglite.mjs', { requiere: 'pglite' }]] }");
  check('la que le falta algo y NO está declarada hace salir 1', sin.codigo === 1, sin.salida);
}

// ---------------------------------------------------------------- 4. claves repetidas

{
  const c = caso({ 'probar-zz-bien.mjs': OK_FALSA });
  const r = correr(c, solo(c, 'rapido'), "{ tabla: [['probar-zz-a.mjs', {}], ['probar-zz-a.mjs', {}]] }");
  check('una clave repetida en TABLA hace salir 2 y la nombra', r.codigo === 2 && /TABLA: clave repetida.*probar-zz-a\.mjs/.test(r.salida), r.salida);
  const k = correr(c, solo(c, 'rapido'), "{ conocidas: [['probar-zz-b.mjs', { codigo: 1, evidencia: [/^x$/], motivo: 'm' }], ['probar-zz-b.mjs', { codigo: 1, evidencia: [/^x$/], motivo: 'm' }]] }");
  check('una clave repetida en CONOCIDAS también', k.codigo === 2 && /CONOCIDAS: clave repetida.*probar-zz-b\.mjs/.test(k.salida), k.salida);
  const real = spawnSync(process.execPath, [CORREDOR, 'completo', '--lista'], { cwd: RAIZ, encoding: 'utf8' });
  check('las tablas reales no tienen claves repetidas (la orden --lista sale 0)', real.status === 0, `${real.stdout}${real.stderr}`);
}

// ---------------------------------------------------------------- 5. conocidas: línea exacta, nada más, sin vencer

{
  const EV = "^Error: ENOENT: falta el archivo de ejemplo$";
  const fallaConocida = (extraLinea = '', codigo = 1) => `// grupos: rapido\nconsole.log("Error: ENOENT: falta el archivo de ejemplo");\n${extraLinea}process.exit(${codigo});\n`;
  const conocida = `{ conocidas: [['probar-zz-k.mjs', { codigo: 1, evidencia: [/${EV}/], fallas: [/${EV}/], motivo: 'motivo de prueba' }]] }`;

  const bien = caso({ 'probar-zz-k.mjs': fallaConocida() });
  const a = correr(bien, solo(bien, 'rapido'), conocida);
  check('una conocida que falla EXACTAMENTE como está anotada es CONOCIDA y no hace salir 1', a.codigo === 0 && estadoDe(a.salida, 'probar-zz-k.mjs') === 'CONOCIDA', a.salida);

  const otra = caso({ 'probar-zz-k.mjs': fallaConocida('console.log("FALLA otra comprobación distinta");\n') });
  const b = correr(otra, solo(otra, 'rapido'), conocida);
  check('si además falla OTRA comprobación, es FALLA nueva', b.codigo === 1 && estadoDe(b.salida, 'probar-zz-k.mjs') === 'FALLA' && /otra comprobación/.test(b.salida), b.salida);

  const parcial = caso({ 'probar-zz-k.mjs': '// grupos: rapido\nconsole.log("xx Error: ENOENT: falta el archivo de ejemplo yy");\nprocess.exit(1);\n' });
  const p = correr(parcial, solo(parcial, 'rapido'), conocida);
  check('un pedazo de la línea no basta: tiene que ser la línea exacta', p.codigo === 1 && estadoDe(p.salida, 'probar-zz-k.mjs') === 'FALLA', p.salida);

  const vence = caso({ 'probar-zz-k.mjs': '// grupos: rapido\nconsole.log("Error: ENOENT: falta el archivo de ejemplo");\nsetInterval(() => {}, 1000);\n' });
  const v = correr(vence, solo(vence, 'rapido', '--limite', '2'), conocida);
  check('si venció por tiempo nunca es conocida, aunque tenga la línea', v.codigo === 1 && estadoDe(v.salida, 'probar-zz-k.mjs') === 'FALLA', v.salida);

  const cod = caso({ 'probar-zz-k.mjs': fallaConocida('', 3) });
  const c3 = correr(cod, solo(cod, 'rapido'), conocida);
  check('con otro código de salida es FALLA nueva', c3.codigo === 1 && estadoDe(c3.salida, 'probar-zz-k.mjs') === 'FALLA' && /código 3/.test(c3.salida), c3.salida);

  const pasa = caso({ 'probar-zz-k.mjs': OK_FALSA });
  const ok = correr(pasa, solo(pasa, 'rapido'), conocida);
  check('una conocida que ahora pasa avisa que se quite de la lista', ok.codigo === 0 && estadoDe(ok.salida, 'probar-zz-k.mjs') === 'OK' && /ahora pasa/.test(ok.salida), ok.salida);

  const sinAncla = correr(bien, solo(bien, 'rapido'), "{ conocidas: [['probar-zz-k.mjs', { codigo: 1, evidencia: [/falta el archivo/], motivo: 'm' }]] }");
  check('un patrón sin ^ y $ se rechaza (sale 2)', sinAncla.codigo === 2 && /\^ y terminar con \$/.test(sinAncla.salida), sinAncla.salida);

  // destinos de la guardia: conjunto permitido exacto
  const salida2 = '// grupos: rapido\nimport net from "node:net";\nfor (const h of ["uno.invalid", "dos.invalid"]) { try { net.connect(443, h).on("error", () => {}); } catch {} }\nconsole.log("fin");\n';
  const red = caso({ 'probar-zz-r.mjs': salida2 });
  const todos = correr(red, solo(red, 'rapido'), "{ conocidas: [['probar-zz-r.mjs', { codigo: 0, destinos: ['uno.invalid:443', 'dos.invalid:443'], motivo: 'm' }]] }");
  check('conocida por la guardia: si los destinos cortados son los permitidos, es CONOCIDA', todos.codigo === 0 && estadoDe(todos.salida, 'probar-zz-r.mjs') === 'CONOCIDA', todos.salida);
  const falta = correr(red, solo(red, 'rapido'), "{ conocidas: [['probar-zz-r.mjs', { codigo: 0, destinos: ['uno.invalid:443'], motivo: 'm' }]] }");
  check('…pero con un destino que no está en la lista permitida es FALLA y lo nombra', falta.codigo === 1 && estadoDe(falta.salida, 'probar-zz-r.mjs') === 'FALLA' && /dos\.invalid:443/.test(falta.salida), falta.salida);
}

// ---------------------------------------------------------------- 6. archivos de datos: se devuelven por contenido

{
  const c = caso({
    'probar-zz-cambia.mjs': `// grupos: rapido
import fs from 'node:fs';
fs.writeFileSync(process.env.ZZ_A, 'CAMBIADO');
fs.rmSync(process.env.ZZ_B);
console.log('toqué los archivos');
`,
  });
  const A = path.join(c.dir, 'datos', 'a.json');
  const B = path.join(c.dir, 'datos', 'b.txt');
  fs.mkdirSync(path.dirname(A), { recursive: true });
  fs.writeFileSync(A, 'ORIGINAL A');
  fs.writeFileSync(B, 'ORIGINAL B');
  const extras = `{ protegidos: [${JSON.stringify(A)}, ${JSON.stringify(B)}] }`;
  const r = correr(c, solo(c, 'rapido'), extras, { ZZ_A: A, ZZ_B: B });
  check('lo que una prueba cambió o borró vuelve desde la copia, por contenido, y se avisa', r.codigo === 0 && fs.readFileSync(A, 'utf8') === 'ORIGINAL A' && fs.existsSync(B) && fs.readFileSync(B, 'utf8') === 'ORIGINAL B' && /probar-zz-cambia\.mjs cambió .*a\.json/.test(r.salida), r.salida);
  check('…y no queda ninguna carpeta temporal del corredor', sobrantes(c).length === 0, sobrantes(c).join(', '));

  // con Kads abierta no se devuelve nada: el cambio podría ser un avance de la persona
  fs.writeFileSync(A, 'ORIGINAL A');
  fs.writeFileSync(B, 'ORIGINAL B');
  const kads = net.createServer();
  await new Promise((r) => kads.listen(Number(process.env.PROBAR_PUERTO_KADS), '127.0.0.1', r));
  const k = correr(c, solo(c, 'rapido'), extras, { ZZ_A: A, ZZ_B: B });
  await new Promise((r) => kads.close(r));
  check('con Kads abierta no se pisa ni se revive ningún archivo, se avisa y sale 1', k.codigo === 1 && fs.readFileSync(A, 'utf8') === 'CAMBIADO' && !fs.existsSync(B) && /Kads está abierta/.test(k.salida) && /cambió con Kads abierta, no se tocó/.test(k.salida), k.salida);

  // no se pudo devolver: la prueba convierte la carpeta de datos en un archivo
  const d = caso({
    'probar-zz-rompe.mjs': `// grupos: rapido
import fs from 'node:fs';
fs.rmSync(process.env.ZZ_DIR, { recursive: true });
fs.writeFileSync(process.env.ZZ_DIR, 'ahora soy un archivo');
`,
  });
  const dir = path.join(d.dir, 'datos2');
  fs.mkdirSync(dir);
  fs.writeFileSync(path.join(dir, 'x.txt'), 'X');
  const x = correr(d, solo(d, 'rapido'), `{ protegidos: [${JSON.stringify(path.join(dir, 'x.txt'))}] }`, { ZZ_DIR: dir });
  check('si algo no se pudo devolver, sale 1 y lo dice', x.codigo === 1 && /NO SE PUDO DEVOLVER/.test(x.salida) && /sale 1/.test(ultima(x.salida)), x.salida);
}

// interrupción: se devuelven aunque el corredor reciba SIGTERM a mitad de una prueba
await (async () => {
  const c = caso({
    'probar-zz-lenta.mjs': `// grupos: rapido
import fs from 'node:fs';
fs.writeFileSync(process.env.ZZ_A, 'CAMBIADO A MEDIAS');
fs.writeFileSync(process.env.ZZ_AVISO, 'listo');
setInterval(() => {}, 1000);
`,
  });
  const A = path.join(c.dir, 'datos-i', 'a.json');
  const AVISO = path.join(c.dir, 'aviso');
  fs.mkdirSync(path.dirname(A), { recursive: true });
  fs.writeFileSync(A, 'ORIGINAL');
  const driver = path.join(c.dir, 'driver-int.mjs');
  fs.writeFileSync(driver, `import { principal } from ${JSON.stringify(pathToFileURL(CORREDOR).href)};\nprocess.exitCode = await principal(${JSON.stringify(solo(c, 'rapido'))}, { protegidos: [${JSON.stringify(A)}] });\n`);
  const hijo = spawn(process.execPath, [driver], { cwd: RAIZ, env: { ...process.env, TMPDIR: c.tmp, TEMP: c.tmp, TMP: c.tmp, ZZ_A: A, ZZ_AVISO: AVISO }, stdio: ['ignore', 'pipe', 'pipe'] });
  let salida = '';
  hijo.stdout.on('data', (b) => { salida += b; });
  hijo.stderr.on('data', (b) => { salida += b; });
  const fin = new Promise((r) => hijo.on('close', (codigo) => r(codigo)));
  const hasta = Date.now() + 60000;
  while (!fs.existsSync(AVISO) && Date.now() < hasta) await new Promise((r) => setTimeout(r, 100));
  const cambiado = fs.readFileSync(A, 'utf8');
  hijo.kill('SIGTERM');
  const codigo = await fin;
  check('antes de interrumpir, la prueba sí había cambiado el archivo', cambiado === 'CAMBIADO A MEDIAS', cambiado);
  check('al interrumpir el corredor (SIGTERM) el archivo vuelve a su contenido y no queda nada temporal', codigo === 130 && fs.readFileSync(A, 'utf8') === 'ORIGINAL' && sobrantes(c).length === 0, `código ${codigo}; ${fs.readFileSync(A, 'utf8')}; ${sobrantes(c).join(', ')}\n${salida}`);
})();

// ---------------------------------------------------------------- 7. descubrir otras carpetas

{
  const c = caso({
    'probar-zz-con-grupo.js': '// grupos: completo\nconsole.log("x");\n',
    'probar-zz-sin-nada.js': 'console.log("x");\n',
    'probar-zz-no-corre.cjs': '// grupos: rapido\n',
    'ayuda-no-es-prueba.js': 'console.log("x");\n',
  });
  const tablas = { tabla: new Map(), noSeCorre: new Map([['produccion/pruebas/probar-zz-no-corre.cjs', 'necesita un navegador']]) };
  // se simula la forma de las carpetas «ajenas» (produccion/pruebas): solo cuenta lo que declara su grupo o tiene fila
  const mod = await import(pathToFileURL(CORREDOR).href).catch(() => ({}));
  const r = mod.descubrir ? mod.descubrir([{ dir: c.pruebas, patron: /^probar-.+\.(js|cjs|mjs)$/, propia: false }], tablas) : { pruebas: [], sinCorrer: ['(sin descubrir)'] };
  const ids = r.pruebas.map((x) => path.basename(x.archivo));
  check('en carpetas ajenas solo entra lo que declara grupo o tiene fila, y .js cuenta', ids.length === 2 && ids.includes('probar-zz-con-grupo.js') && ids.includes('probar-zz-no-corre.cjs'), JSON.stringify(ids));
  check('lo que no sabe correr se nombra en un aviso', r.sinCorrer.length === 1 && /probar-zz-sin-nada\.js/.test(r.sinCorrer[0]), JSON.stringify(r.sinCorrer));
  const real = spawnSync(process.execPath, [CORREDOR, 'completo', '--lista'], { cwd: RAIZ, encoding: 'utf8' });
  check('en el repositorio real descubre las pruebas del motor y nombra las que no sabe correr', /produccion\/pruebas\/probar-modelos\.js/.test(real.stdout) && /no sé correr produccion\/pruebas\/probar-velocidad\.js/.test(real.stdout) && /no sé correr diseno\/herramientas\/probar-maquetas\.cjs/.test(real.stdout), real.stdout);
}

// ---------------------------------------------------------------- 8. menores

{
  const c = caso({ 'probar-zz-a.mjs': OK_FALSA, 'probar-zz-b.mjs': OK_FALSA });
  const r = correr(c, solo(c, 'rapido', '--solo', 'zz-a'));
  check('una corrida filtrada lo avisa al empezar y en la última línea', /AVISO: corrida FILTRADA/.test(r.salida) && /FILTRADA/.test(ultima(r.salida)) && r.codigo === 0, r.salida);
  const s = correr(c, solo(c, 'rapido'));
  check('una sin filtro no lo dice', !/FILTRADA/.test(s.salida), s.salida);
  check('no deja temporales (carpeta de trabajo, copia y registro de la guardia)', sobrantes(c).length === 0, sobrantes(c).join(', '));

  // el puerto ocupado se detecta antes de arrancar la app
  const p = caso({ 'probar-zz-ui.cjs': '// grupos: rapido\nconsole.log("no debería correr");\n' });
  const ocupar = await new Promise((resolve) => {
    const srv = net.createServer();
    srv.once('error', () => resolve(null));
    srv.listen(4471, '127.0.0.1', () => resolve(srv));
  });
  if (!ocupar) {
    check('puerto 4471 ocupado: lo ocupa otra cosa en este equipo, se salta ese caso', true);
  } else {
    const x = correr(p, solo(p, 'rapido'), "{ tabla: [['probar-zz-ui.cjs', { requiere: 'navegador+app' }]] }", { PLAYWRIGHT_PACKAGE_PATH: p.dir });
    ocupar.close();
    check('con el puerto ocupado no arranca la app: FALLA con ese motivo', estadoDe(x.salida, 'probar-zz-ui.cjs') === 'FALLA' && /ya está ocupado/.test(x.salida) && x.codigo === 1, x.salida);
  }

  const fuente = fs.readFileSync(CORREDOR, 'utf8');
  const exits = (fuente.match(/process\.exit\(/g) || []).length;
  check('sale con process.exitCode; process.exit solo queda al interrumpir (1 vez)', /process\.exitCode = c/.test(fuente) && exits === 1, `process.exit( aparece ${exits} veces`);
  check('documenta que la guardia no cubre programas que no son Node', /NO cubre programas que no son Node/.test(fuente));
}

fs.rmSync(BASE, { recursive: true, force: true });
console.log(`\n${bien} bien, ${mal} mal.`);
process.exit(mal ? 1 : 0);
