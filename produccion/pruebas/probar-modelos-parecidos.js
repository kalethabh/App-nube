// Modelos parecidos cuando uno falla varias veces (2026-12-02), sin gastar nada.
//
//   node produccion/pruebas/probar-modelos-parecidos.js
//
//   1. produccion/fallos-modelos.js suma los pedidos fallidos de cada corrida y borra los clips que salieron.
//   2. El motor de verdad (generar-videos.js) contra el kie SIMULADO, con Omni y Kling fallando siempre: anota los dos
//      fallos de la toma en video/fallos-modelos.json y no genera ni cobra nada mas.
//   3. app/server/lib/modelos-parecidos.js: con esos fallos ofrece 2 modelos parecidos con su precio y la diferencia;
//      no ofrece lo que no sirve (sin habla donde se habla, sin imagen final, por referencias), ni con una tarea
//      esperando en kie, ni si el clip ya salio.
//   4. Elegir: sin el precio que viste, con el anuncio corriendo o con un modelo que no estaba, no se cambia nada; con
//      el si, solo se escribe "modelo_video" en ESA pieza, y el motor la pide primero con ese modelo (cascadaDelTrabajo).
//   5. Al volver a correr con ese modelo, el clip sale y se borra de video/fallos-modelos.json.
//
// Sale con 0 si todo da; con 1 y el detalle si no. Usa una carpeta temp/_probar-parecidos-* que borra al terminar.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync, spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { iniciar } from './kie-simulado.js';

const AQUI = path.dirname(fileURLToPath(import.meta.url));
const RAIZ = path.resolve(AQUI, '..', '..');
const OMNI = 'google/gemini-omni-flash-1-2';
const KLING = 'kling-3.0/video';
const GROK15 = 'grok-imagine-video-1-5-preview';
const OMNI11 = 'google/gemini-omni-flash-1-1';

let bien = 0;
const mal = [];
async function caso(nombre, fn) {
  try {
    await fn();
    bien++;
    console.log(`  OK   ${nombre}`);
  } catch (e) {
    mal.push(nombre);
    console.log(`  MAL  ${nombre}\n       ${String(e?.message || e).split('\n').join('\n       ')}`);
  }
}

const slug = `_probar-parecidos-${process.pid}`;
const carpeta = path.join(RAIZ, 'temp', slug);
const dirVideo = path.join(carpeta, 'video');
const leer = (r) => JSON.parse(fs.readFileSync(r, 'utf8'));

// ------------------------------------------------------------------ 1
console.log('\n1. Lo que anota el motor (fallos-modelos.js)');
const { anotarFalloDeModelo, guardarFallosModelos, leerFallosModelos, ARCHIVO_FALLOS } = await import('../fallos-modelos.js');
await caso('suma las corridas y borra el clip que salio', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'fallos-modelos-'));
  try {
    const t = { archivo: 'toma-1.mp4', id: 'toma-1', n: 1, clase: 'toma', tipo: 'A', descripcion: 'toma 1', segundos: 6 };
    const c1 = new Map();
    anotarFalloDeModelo(c1, t, OMNI, new Error('Internal Error'), 'servidor');
    guardarFallosModelos(dir, c1, []);
    const c2 = new Map();
    anotarFalloDeModelo(c2, t, OMNI, { failMsg: 'try again later' }, 'servidor');
    anotarFalloDeModelo(c2, t, KLING, new Error('x'), 'otro');
    guardarFallosModelos(dir, c2, []);
    const d = leerFallosModelos(dir);
    assert.equal(d.clips['toma-1.mp4'].modelos[OMNI].veces, 2);
    assert.equal(d.clips['toma-1.mp4'].modelos[KLING].veces, 1);
    assert.equal(d.clips['toma-1.mp4'].modelos[OMNI].motivo, 'try again later');
    guardarFallosModelos(dir, new Map(), ['toma-1.mp4']);
    assert.equal(fs.existsSync(path.join(dir, ARCHIVO_FALLOS)), false, 'sin clips pendientes, el archivo se borra');
    // nada anotado sin corrida ni trabajo (otro llamador del motor sin el Map)
    anotarFalloDeModelo(undefined, t, OMNI, new Error('x'));
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

// ------------------------------------------------------------------ anuncio de prueba
const ejemplo = leer(path.join(RAIZ, 'produccion', 'ejemplos', 'manifiesto-ejemplo.json'));
const toma = (n, tipo) => ({ ...ejemplo.tomas[0], n, tipo, duracion: 6 });
const manifiesto = {
  ...ejemplo,
  tomas: [toma(1, 'A'), { ...toma(2, 'A'), prompt_video: `${ejemplo.tomas[0].prompt_video || 'gentle motion'} (second shot)` }],
  broll: [],
  overlays: [],
};
// sin imagen final: tipo A (la del ejemplo es B)
for (const t of manifiesto.tomas) delete t.prompt_imagen_final;
fs.rmSync(carpeta, { recursive: true, force: true });
fs.mkdirSync(path.join(carpeta, 'img'), { recursive: true });
fs.writeFileSync(path.join(carpeta, 'manifiesto.json'), JSON.stringify(manifiesto, null, 2) + '\n');
fs.copyFileSync(path.join(RAIZ, 'produccion', 'ejemplos', 'producto.jpg'), path.join(carpeta, 'producto.jpg'));
for (const n of [1, 2]) {
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'lavfi', '-i', `color=c=0x${n}06090:s=720x1280`, '-frames:v', '1', path.join(carpeta, 'img', `toma-${n}-inicial.png`)]);
}

// ------------------------------------------------------------------ el motor contra el simulado
const dirCache = fs.mkdtempSync(path.join(os.tmpdir(), 'kie-sim-parecidos-'));
// El motor exige un .env en su raiz (cargarEnv) y el de verdad no se toca: corre una COPIA de produccion/ en una raiz
// aparte con un .env de claves falsas; su temp/ apunta al temp/ del repo (ahi vive el anuncio de prueba).
const raizMotor = fs.mkdtempSync(path.join(os.tmpdir(), 'motor-parecidos-'));
fs.cpSync(path.join(RAIZ, 'produccion'), path.join(raizMotor, 'produccion'), { recursive: true, filter: (f) => !f.includes(`${path.sep}pruebas${path.sep}`) });
fs.writeFileSync(path.join(raizMotor, '.env'), 'KIE_API_KEY=clave-falsa-de-prueba-0000\nELEVENLABS_API_KEY=clave-falsa-de-prueba-0000\n');
fs.symlinkSync(path.join(RAIZ, 'temp'), path.join(raizMotor, 'temp'), process.platform === 'win32' ? 'junction' : 'dir');
async function correrMotor(fallaModelos, args = []) {
  const sim = await iniciar({ escala: 0.01, fallos: { fallaModelos }, dirCache });
  const base = `http://127.0.0.1:${sim.puerto}`;
  try {
    const env = { ...process.env, KIE_BASE_URL: base, KIE_BASE_ARCHIVOS_URL: base, KIE_API_KEY: 'clave-falsa-de-prueba-0000', ANUNCIOS_MODO_PRUEBA: '1' };
    delete env.RESOLUCION_VIDEO;
    const salida = await new Promise((ok) => {
      const p = spawn(process.execPath, [path.join(raizMotor, 'produccion', 'generar-videos.js'), path.join('temp', slug), '--si', ...args], { cwd: raizMotor, env });
      let texto = '';
      p.stdout.on('data', (d) => (texto += d));
      p.stderr.on('data', (d) => (texto += d));
      p.on('close', (codigo) => ok({ codigo, texto }));
    });
    return { ...salida, tareas: sim.tareas().filter((t) => t.modelo && !/image|banana|sunburst/i.test(t.modelo) || /video/i.test(t.modelo)) };
  } finally {
    await sim.cerrar?.();
  }
}

console.log('\n2. El motor anota los fallos (generar-videos.js contra el kie simulado)');
const r1 = await correrMotor([OMNI, KLING], ['--tomas', '1']);
await caso('la toma 1 falla con Omni y Kling y se anota cada fallo', () => {
  assert.notEqual(r1.codigo, 0, `el motor tenia que fallar:\n${r1.texto.slice(-800)}`);
  const d = leerFallosModelos(dirVideo);
  const c = d.clips['toma-1.mp4'];
  assert.ok(c, `no se anoto la toma 1:\n${r1.texto.slice(-800)}`);
  assert.equal(c.modelos[OMNI]?.veces, 1, 'contenido: no se reintenta con el mismo modelo');
  assert.equal(c.modelos[KLING]?.veces, 1);
  assert.equal(c.n, 1);
  assert.equal(c.clase, 'toma');
  assert.equal(fs.existsSync(path.join(dirVideo, 'toma-1.mp4')), false);
  assert.deepEqual(r1.tareas.map((t) => t.modelo), [OMNI, KLING], 'un pedido a cada uno: el rechazo no se reintenta');
});

// ------------------------------------------------------------------ 3
console.log('\n3. La oferta (app/server/lib/modelos-parecidos.js)');
const lib = await import('../../app/server/lib/modelos-parecidos.js');
const { creditosClip, RESOLUCION_VIDEO } = await import('../config.js');
const { cascadaDelTrabajo, leerEleccion } = await import('../modelos-elegidos.js');
const cr = (id) => creditosClip(id, 6, RESOLUCION_VIDEO).creditos;

await caso('Omni fallo 3 veces en una toma narrada: 2 parecidos (Grok Imagine 1.5 primero, por hacer lo mismo) con su precio', () => {
  const m = { estilo: 'crochet', modo_audio: 'voz_en_off', tomas: [{ n: 1, tipo: 'A' }] };
  const o = lib.ofertaDelClip('toma-1.mp4', { modelos: { [OMNI]: { veces: 3, ultimo: '2026-12-02T10:00:00Z', motivo: 'Internal Error' } }, n: 1, clase: 'toma', segundos: 6 }, m, {}, null);
  assert.ok(o, 'tenia que haber oferta');
  assert.equal(o.veces, 3);
  assert.equal(o.fallo.id, OMNI);
  assert.equal(o.fallo.creditos, cr(OMNI));
  // los que hablan como Omni primero (Grok Imagine 1.5 y Omni Flash 1.1), por el precio mas cercano
  assert.deepEqual(o.parecidos.map((p) => p.id).sort(), [GROK15, OMNI11].sort());
  for (const p of o.parecidos) assert.equal(p.diferencia, Math.round((cr(p.id) - cr(OMNI)) * 100) / 100);
  assert.ok(o.parecidos.find((p) => p.id === GROK15).diferencia < 0, 'Grok Imagine 1.5 es mas barato que Omni');
});

await caso('el anuncio de prueba (Omni y Kling ya fallaron): los que quedan, con su precio y la diferencia', () => {
  const { ofertas, veces } = lib.ofertasDelAnuncio(slug);
  assert.equal(veces, 2);
  assert.equal(ofertas.length, 1, JSON.stringify(ofertas));
  const o = ofertas[0];
  assert.equal(o.archivo, 'toma-1.mp4');
  assert.equal(o.veces, 2);
  assert.deepEqual(o.parecidos.map((p) => p.id).sort(), [GROK15, OMNI11].sort(), 'siempre 2: Grok Imagine 1.5 y Omni Flash 1.1');
  for (const p of o.parecidos) {
    assert.ok(![OMNI, KLING].includes(p.id), 'no ofrece los que ya fallaron');
    assert.equal(p.creditos, cr(p.id));
    assert.equal(p.diferencia, Math.round((cr(p.id) - o.fallo.creditos) * 100) / 100);
    assert.ok(typeof p.usd === 'number' && typeof p.diferenciaUsd === 'number');
  }
  assert.ok(o.parecidos.some((p) => p.id === GROK15), 'Grok Imagine 1.5 hace lo mismo que Omni y es lo mas parecido');
  assert.ok(!o.parecidos.some((p) => p.id === 'pixverse-v6/transition'), 'PixVerse necesita imagen final: no sirve para una toma A');
});

await caso('Omni y Kling fallaron 3 veces cada uno: se compara contra Omni, el que pide «Continuar»', () => {
  const m = { estilo: 'crochet', modo_audio: 'voz_en_off', tomas: [{ n: 1, tipo: 'A' }] };
  const clip = { n: 1, clase: 'toma', segundos: 6, modelos: { [OMNI]: { veces: 3, ultimo: '2026-12-02T10:00:00Z' }, [KLING]: { veces: 3, ultimo: '2026-12-02T10:05:00Z' } } };
  const o = lib.ofertaDelClip('toma-1.mp4', clip, m, {}, null);
  assert.equal(o.veces, 6);
  assert.equal(o.fallo.id, OMNI, 'el ultimo en fallar fue Kling, pero Continuar empieza con Omni');
  assert.equal(o.fallo.veces, 3);
  assert.equal(o.fallo.creditos, cr(OMNI));
  for (const p of o.parecidos) assert.equal(p.diferencia, Math.round((cr(p.id) - cr(OMNI)) * 100) / 100);
  assert.deepEqual(o.probados.map((x) => x.veces), [3, 3]);
  assert.equal(lib.ofertaDelClip('toma-1.mp4', { ...clip, incierta: '2026-12-02T10:06:00Z' }, m, {}, null), null, 'con la ultima creacion perdida, sin oferta');
});

await caso('la clave, el saldo y el limite de velocidad de kie no cuentan como fallo del modelo', () => {
  const c = new Map();
  const t = { archivo: 'toma-1.mp4', n: 1, clase: 'toma' };
  anotarFalloDeModelo(c, t, OMNI, new Error('kie devolvio HTTP 429 Too Many Requests'));
  anotarFalloDeModelo(c, t, OMNI, { failMsg: 'insufficient credits' });
  anotarFalloDeModelo(c, t, OMNI, new Error('(401) invalid api key'));
  assert.equal(c.size, 0);
  anotarFalloDeModelo(c, t, OMNI, new Error('Internal Error, Please try again later.'), 'servidor');
  assert.equal(c.get('toma-1.mp4').modelos[OMNI].veces, 1);
});

await caso('una pieza que habla no recibe modelos sin habla; una por referencias, ninguno que pida frames', () => {
  const m = { estilo: 'talking-object-pixar', modo_audio: 'dialogo_nativo', tomas: [{ n: 1, tipo: 'A' }] };
  const fallos = { modelos: { [OMNI]: { veces: 3, ultimo: '2026-12-02T10:00:00Z' } }, n: 1, clase: 'toma', segundos: 6 };
  const o = lib.ofertaDelClip('toma-1.mp4', fallos, m, {}, null);
  assert.ok(o, 'tenia que haber oferta');
  assert.ok(o.parecidos.every((p) => p.dialogo), JSON.stringify(o.parecidos));
  const ugc = { estilo: 'ugc', modo_audio: 'dialogo_nativo', tomas: [{ n: 1, tipo: 'R' }] };
  const oR = lib.ofertaDelClip('toma-1.mp4', { ...fallos, tipo: 'R', referencias: true }, ugc, {}, null);
  assert.ok(oR, 'tenia que haber oferta');
  // por referencias solo sirven los que reciben imagenes de referencia (Grok v1 y Omni 1.1; no Kling, PixVerse ni Grok 1.5)
  assert.deepEqual(oR.parecidos.map((p) => p.id).sort(), ['grok-imagine/image-to-video', OMNI11].sort(), JSON.stringify(oR.parecidos));
});

await caso('un fallo solo, un gancho o un paso de continuidad: sin oferta', () => {
  const m = { estilo: 'crochet', modo_audio: 'voz_en_off', tomas: [{ n: 1, tipo: 'A' }] };
  assert.equal(lib.ofertaDelClip('toma-1.mp4', { modelos: { [OMNI]: { veces: 1 } }, n: 1, clase: 'toma', segundos: 6 }, m, {}, null), null);
  assert.equal(lib.ofertaDelClip('gancho-1.mp4', { modelos: { [OMNI]: { veces: 4 } }, n: 1, clase: 'gancho', segundos: 6 }, m, {}, null), null);
  assert.equal(lib.ofertaDelClip('paso-1.mp4', { modelos: { [OMNI]: { veces: 4 } }, n: 1, clase: 'paso', rol: 'paso', segundos: 6 }, m, {}, null), null);
});

await caso('con una tarea esperando en kie no se ofrece nada (cambiarla la pagaria dos veces)', () => {
  const pend = path.join(dirVideo, 'toma-1.mp4.kie-pendiente.json');
  fs.mkdirSync(dirVideo, { recursive: true });
  fs.writeFileSync(pend, JSON.stringify({ taskId: 'x', huella: 'y' }));
  try {
    assert.equal(lib.ofertasDelAnuncio(slug).ofertas.length, 0);
  } finally {
    fs.rmSync(pend, { force: true });
  }
});

// ------------------------------------------------------------------ 4
console.log('\n4. Elegir (solo con el si y el precio que viste)');
const rutaM = path.join(carpeta, 'manifiesto.json');
const oferta = lib.ofertasDelAnuncio(slug).ofertas[0];
const grok = oferta?.parecidos.find((p) => p.id === GROK15);

await caso('sin el precio que viste, con el anuncio corriendo o con otro modelo: no cambia nada', () => {
  const antes = fs.readFileSync(rutaM, 'utf8');
  assert.throws(() => lib.elegirModeloParecido(slug, { archivo: 'toma-1.mp4', modelo: 'grok15', creditos: grok.creditos + 1 }), /precio cambi/);
  assert.throws(() => lib.elegirModeloParecido(slug, { archivo: 'toma-1.mp4', modelo: 'grok15', creditos: grok.creditos }, { enMarcha: true }), /haciendo ahora/);
  assert.throws(() => lib.elegirModeloParecido(slug, { archivo: 'toma-1.mp4', modelo: 'omni', creditos: cr(OMNI) }), /ya no est/);
  assert.throws(() => lib.elegirModeloParecido(slug, { archivo: 'toma-2.mp4', modelo: 'grok15', creditos: grok.creditos }), /ya no necesita/);
  assert.equal(fs.readFileSync(rutaM, 'utf8'), antes, 'el manifiesto quedo igual');
});

await caso('con el si: solo esa toma pide Grok Imagine 1.5 primero; lo demas igual', () => {
  const antes = leer(rutaM);
  const r = lib.elegirModeloParecido(slug, { archivo: 'toma-1.mp4', modelo: 'grok15', creditos: grok.creditos });
  assert.equal(r.ok, true);
  assert.equal(r.creditos, grok.creditos);
  const despues = leer(rutaM);
  assert.equal(despues.tomas[0].modelo_video, 'grok15');
  assert.equal(despues.tomas[1].modelo_video, undefined, 'la otra toma no cambia');
  assert.deepEqual({ ...despues, tomas: despues.tomas.map(({ modelo_video, ...t }) => t) }, antes);
  const e = leerEleccion(carpeta);
  assert.equal(cascadaDelTrabajo(e, despues, { ...despues.tomas[0], clase: 'toma' })[0], GROK15);
  assert.equal(cascadaDelTrabajo(e, despues, { ...despues.tomas[1], clase: 'toma' })[0], OMNI);
  const h = leer(path.join(carpeta, 'app', 'modelos-parecidos.json'));
  assert.equal(h.elegidos.at(-1).modelo, GROK15);
  assert.equal(h.elegidos.at(-1).fallo, OMNI, 'se compara contra el que pide «Continuar»');
  // ya elegido y sin probar: no se ofrece otra vez el mismo
  assert.ok(!lib.ofertasDelAnuncio(slug).ofertas[0]?.parecidos.some((p) => p.id === GROK15));
});

// ------------------------------------------------------------------ 5
console.log('\n5. Al seguir, el clip sale con el modelo elegido');
const r2 = await correrMotor([OMNI, KLING], ['--tomas', '1']);
await caso('la toma 1 sale con Grok Imagine 1.5 y se borra de los fallos', () => {
  assert.equal(r2.codigo, 0, r2.texto.slice(-1200));
  assert.ok(fs.existsSync(path.join(dirVideo, 'toma-1.mp4')));
  const log = leer(path.join(dirVideo, 'log-modelos.json'));
  assert.equal(log.clips.find((c) => c.archivo === 'toma-1.mp4')?.modelo, GROK15);
  assert.equal(fs.existsSync(path.join(dirVideo, ARCHIVO_FALLOS)), false);
  assert.equal(lib.ofertasDelAnuncio(slug).ofertas.length, 0);
  // un solo pedido de video en esta corrida: el de Grok (nada pedido dos veces)
  assert.deepEqual(r2.tareas.map((t) => t.modelo), [GROK15]);
});

fs.rmSync(carpeta, { recursive: true, force: true });
fs.rmSync(dirCache, { recursive: true, force: true });
fs.unlinkSync(path.join(raizMotor, 'temp')); // el enlace, no el temp/ del repo
fs.rmSync(raizMotor, { recursive: true, force: true });
if (mal.length) {
  console.log(`\nFALLARON ${mal.length} de ${bien + mal.length}:\n  - ${mal.join('\n  - ')}`);
  process.exit(1);
}
console.log(`\nTodo bien: ${bien}/${bien} comprobaciones.`);
