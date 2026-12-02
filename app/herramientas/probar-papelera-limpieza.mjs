// Pruebas de la LIMPIEZA de la papelera (lib/papelera-limpieza.js): 30 días, tope de 5 GB, solo lo que tiene copia.
// Carpetas temporales propias: no tocan la biblioteca, temp/ ni la nube reales.   node --test app/herramientas/probar-papelera-limpieza.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { crearPapelera } from '../server/lib/papelera-recuperable.js';
import { crearLimpieza, destinoEnNube } from '../server/lib/papelera-limpieza.js';

const escribir = (f, v) => {
  fs.mkdirSync(path.dirname(f), { recursive: true });
  fs.writeFileSync(f, v);
  return f;
};
function caso(t, opciones = {}) {
  const raiz = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'probar-limpieza-')));
  t.after(() => fs.rmSync(raiz, { recursive: true, force: true }));
  const nube = path.join(raiz, 'nube');
  fs.mkdirSync(nube);
  const p = crearPapelera({ dir: path.join(raiz, 'temp', '_papelera'), raiz });
  let t0 = Date.now();
  const l = crearLimpieza({ papelera: p, carpetaNube: () => nube, ahora: () => t0, ...opciones });
  const clip = (nombre, contenido, conCopia = true) => {
    // un clip real: su .mp4, su portada .png y su .json (solo el video va a la nube)
    const dirClips = path.join(raiz, 'mis_archivos', 'biblioteca', 'clips', 'pixar');
    const base = nombre.replace(/\.mp4$/, '');
    const origen = escribir(path.join(dirClips, nombre), contenido);
    const rutas = [origen, escribir(path.join(dirClips, `${base}.png`), 'portada'), escribir(path.join(dirClips, `${base}.json`), '{}')];
    if (conCopia) escribir(path.join(nube, 'biblioteca', 'clips', 'pixar', nombre), contenido);
    return p.enviar({ tipo: 'clip', nombre, rutas });
  };
  return { raiz, nube, p, l, clip, avanzar: (dias) => (t0 += dias * 86400000) };
}

test('el destino en la nube coincide con el del guardado', () => {
  assert.equal(destinoEnNube('mis_archivos/biblioteca/clips/pixar/a.mp4'), 'biblioteca/clips/pixar/a.mp4');
  assert.equal(destinoEnNube('temp/_carpetas/mi-carpeta/videos/b.mp4'), 'carpetas/mi-carpeta/videos/b.mp4');
  assert.equal(destinoEnNube('mis_archivos/biblioteca/avatares/ugc/x/p.png'), null);
});

test('antes de 30 días no se propone nada; a los 30 días solo lo que tiene copia', async (t) => {
  const { l, clip, avanzar } = caso(t);
  const con = clip('con.mp4', 'video con copia');
  const sin = clip('sin.mp4', 'video sin copia', false);
  let plan = await l.plan();
  assert.deepEqual(plan.aVaciar, []);
  avanzar(31);
  plan = await l.plan();
  assert.deepEqual(plan.aVaciar, [con.id]);
  assert.equal(plan.elementos.find((e) => e.id === sin.id).copia, false);
  assert.equal(plan.sinCopiaVencidos, 1);
});

test('una copia distinta (mismo tamaño, otro contenido) no cuenta como copia', async (t) => {
  const { l, clip, nube, avanzar } = caso(t);
  const e = clip('a.mp4', 'AAAA');
  fs.writeFileSync(path.join(nube, 'biblioteca', 'clips', 'pixar', 'a.mp4'), 'BBBB');
  avanzar(40);
  assert.equal((await l.plan()).elementos.find((x) => x.id === e.id).copia, false);
  assert.deepEqual((await l.plan()).aVaciar, []);
});

test('sin carpeta de nube nada tiene copia ni se vacía', async (t) => {
  const raiz = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'probar-limpieza-')));
  t.after(() => fs.rmSync(raiz, { recursive: true, force: true }));
  const p = crearPapelera({ dir: path.join(raiz, 'temp', '_papelera'), raiz });
  const origen = escribir(path.join(raiz, 'mis_archivos', 'biblioteca', 'clips', 'pixar', 'x.mp4'), 'x');
  p.enviar({ tipo: 'clip', nombre: 'x', rutas: [origen] });
  const l = crearLimpieza({ papelera: p, carpetaNube: () => null, ahora: () => Date.now() + 99 * 86400000 });
  const plan = await l.plan();
  assert.deepEqual(plan.aVaciar, []);
  assert.equal(plan.nube, false);
});

test('pasado del tope se propone lo más viejo con copia, y lo sin copia nunca', async (t) => {
  const { l, clip, avanzar, p } = caso(t, { tope: 35 });
  const sin = clip('sin.mp4', 'S'.repeat(20), false); // el más viejo, pero sin copia
  avanzar(1);
  const viejo = clip('viejo.mp4', 'V'.repeat(20));
  avanzar(1);
  const nuevo = clip('nuevo.mp4', 'N'.repeat(20));
  // les damos fechas distintas (el id y la fecha salen del reloj real)
  for (const [e, d] of [[sin, 3], [viejo, 2], [nuevo, 1]]) {
    const f = path.join(p.dir, e.id, 'elemento.json');
    const j = JSON.parse(fs.readFileSync(f, 'utf8'));
    j.fecha = new Date(Date.now() - d * 86400000).toISOString();
    fs.writeFileSync(f, JSON.stringify(j));
  }
  const plan = await l.plan();
  assert.ok(plan.aVaciar.includes(viejo.id) && !plan.aVaciar.includes(sin.id));
  assert.equal(plan.elementos.find((e) => e.id === viejo.id).aVaciar, 'tope');
  // cada clip pesa 30 bytes (video, portada y json): 90 con tope 35; se vacían el viejo y el nuevo y queda el sin copia (30)
  assert.deepEqual([...plan.aVaciar].sort(), [viejo.id, nuevo.id].sort());
  assert.equal(plan.pasadoDelTope, false);
});

test('vaciar solo borra lo propuesto hoy, aunque pidan más', async (t) => {
  const { l, clip, avanzar, p } = caso(t);
  const con = clip('con.mp4', 'con copia');
  const sin = clip('sin.mp4', 'sin copia', false);
  avanzar(31);
  const r = await l.vaciar([con.id, sin.id, 'no-existe']);
  assert.equal(r.vaciados, 1);
  assert.deepEqual(r.omitidos.sort(), [sin.id, 'no-existe'].sort());
  assert.deepEqual(p.listar().elementos.map((e) => e.id), [sin.id]);
});

test('antes de los 30 días vaciar no borra nada', async (t) => {
  const { l, clip, p } = caso(t);
  const e = clip('a.mp4', 'a');
  const r = await l.vaciar([e.id]);
  assert.equal(r.vaciados, 0);
  assert.equal(p.listar().elementos.length, 1);
});

test('un avatar o una imagen sin ningún video nunca tiene copia, aunque pase el tiempo', async (t) => {
  const { raiz, l, p, avanzar } = caso(t);
  const av = path.join(raiz, 'mis_archivos', 'biblioteca', 'avatares', 'ugc', 'laura');
  escribir(path.join(av, 'persona.png'), 'png');
  const e = p.enviar({ tipo: 'avatar', nombre: 'Laura', rutas: [av] });
  avanzar(90);
  const plan = await l.plan();
  assert.equal(plan.elementos.find((x) => x.id === e.id).copia, false);
  assert.deepEqual(plan.aVaciar, []);
});

test('una carpeta con una foto que solo existe aquí no tiene copia, aunque su video sí', async (t) => {
  const { raiz, nube, l, p, avanzar } = caso(t);
  const c = path.join(raiz, 'temp', '_carpetas', 'mi-carpeta');
  escribir(path.join(c, 'carpeta.json'), '{}');
  escribir(path.join(c, 'imagenes', 'foto-unica.png'), 'foto');
  escribir(path.join(c, 'videos', 'v.mp4'), 'video');
  escribir(path.join(nube, 'carpetas', 'mi-carpeta', 'videos', 'v.mp4'), 'video');
  const e = p.enviar({ tipo: 'carpeta', nombre: 'mi-carpeta', rutas: [c] });
  avanzar(40);
  const plan = await l.plan();
  assert.equal(plan.elementos.find((x) => x.id === e.id).copia, false);
  assert.deepEqual(plan.aVaciar, []);
  assert.equal((await l.vaciar([e.id])).vaciados, 0);
  assert.equal(p.listar().elementos.length, 1);
});

test('una carpeta solo con videos copiados sí tiene copia', async (t) => {
  const { raiz, nube, l, p, avanzar } = caso(t);
  const c = path.join(raiz, 'temp', '_carpetas', 'solo-videos');
  escribir(path.join(c, 'carpeta.json'), '{}');
  escribir(path.join(c, 'videos', 'v.mp4'), 'video');
  escribir(path.join(nube, 'carpetas', 'solo-videos', 'videos', 'v.mp4'), 'video');
  const e = p.enviar({ tipo: 'carpeta', nombre: 'solo-videos', rutas: [c] });
  avanzar(40);
  assert.deepEqual((await l.plan()).aVaciar, [e.id]);
});
