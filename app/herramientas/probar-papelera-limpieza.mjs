// Pruebas de la LIMPIEZA de la papelera (lib/papelera-limpieza.js): 30 días, tope de 5 GB, solo lo que tiene copia.
// Carpetas temporales propias: no tocan la biblioteca, temp/ ni la nube reales.   node --test app/herramientas/probar-papelera-limpieza.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { crearPapelera } from '../server/lib/papelera-recuperable.js';
import { execFileSync } from 'node:child_process';
import { crearLimpieza, crearCopiaEnGit, destinoEnNube } from '../server/lib/papelera-limpieza.js';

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
  // por defecto se finge una biblioteca con su repositorio al día (se prueba aparte sin repositorio y con git de verdad)
  const l = crearLimpieza({ papelera: p, carpetaNube: () => nube, copiaEnGit: async () => true, ahora: () => t0, ...opciones });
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

test('biblioteca sin repositorio: el .json y el .png del clip no tienen copia, así que el clip no se propone', async (t) => {
  const { l, clip, avanzar } = caso(t, { copiaEnGit: async () => false });
  const e = clip('a.mp4', 'video');
  avanzar(40);
  const plan = await l.plan();
  assert.equal(plan.elementos.find((x) => x.id === e.id).copia, false);
  assert.deepEqual(plan.aVaciar, []);
});

test('con git de verdad: solo cuenta lo que ya está subido, idéntico y en la rama remota', async (t) => {
  const raiz = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'probar-git-')));
  t.after(() => fs.rmSync(raiz, { recursive: true, force: true }));
  const g = (cwd, ...a) => execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', ...a], { cwd, stdio: 'pipe' });
  const remoto = path.join(raiz, 'remoto.git');
  fs.mkdirSync(remoto);
  g(remoto, 'init', '-q', '--bare', '-b', 'main');
  const bib = path.join(raiz, 'mis_archivos', 'biblioteca');
  fs.mkdirSync(bib, { recursive: true });
  g(bib, 'init', '-q', '-b', 'main');
  g(bib, 'remote', 'add', 'origin', remoto);
  escribir(path.join(bib, 'clips', 'pixar', 'subido.json'), '{"a":1}');
  g(bib, 'add', '-A');
  g(bib, 'commit', '-q', '-m', 'uno');
  g(bib, 'push', '-q', '-u', 'origin', 'main');
  escribir(path.join(bib, 'clips', 'pixar', 'local.json'), '{"b":2}'); // nunca subido
  escribir(path.join(bib, 'clips', 'pixar', 'cambiado.json'), 'v1');
  g(bib, 'add', '-A');
  g(bib, 'commit', '-q', '-m', 'dos'); // commit local, sin push
  const ya = crearCopiaEnGit({ dirBiblioteca: bib });
  const rel = (n) => `mis_archivos/biblioteca/clips/pixar/${n}`;
  const abs = (n) => path.join(bib, 'clips', 'pixar', n);
  assert.equal(await ya(rel('subido.json'), abs('subido.json')), true);
  assert.equal(await ya(rel('local.json'), abs('local.json')), false); // commiteado pero sin subir
  fs.writeFileSync(abs('subido.json'), '{"a":99}');
  assert.equal(await ya(rel('subido.json'), abs('subido.json')), false); // cambió después de subirse
  assert.equal(await ya(rel('no-existe.json'), abs('no-existe.json')), false);
  assert.equal(await crearCopiaEnGit({ dirBiblioteca: path.join(raiz, 'otra') })(rel('x.json'), abs('x.json')), false); // sin repositorio
});

test('avisa cuando la papelera pasa del 80 % del tope, y no antes', async (t) => {
  const { l, clip } = caso(t, { tope: 200 });
  clip('a.mp4', 'A'.repeat(100)); // 100 + 8 + 2 = 110 bytes: 55 %
  assert.equal((await l.plan()).casiLlena, false);
  clip('b.mp4', 'B'.repeat(60)); // 110 + 70 = 180: 90 %
  assert.equal((await l.plan()).casiLlena, true);
});
