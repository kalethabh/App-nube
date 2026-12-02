// Pruebas aisladas de la PAPELERA RECUPERABLE (lib/papelera-recuperable.js) y del respaldo de los videos de clips y
// carpetas (lib/archivo-nube.js, «extras»). Carpetas temporales propias: no tocan la biblioteca, temp/ ni la nube reales.
//   node --test app/herramientas/probar-papelera.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { crearPapelera } from '../server/lib/papelera-recuperable.js';
import { crearArchivador } from '../server/lib/archivo-nube.js';

const escribir = (archivo, valor) => {
  fs.mkdirSync(path.dirname(archivo), { recursive: true });
  fs.writeFileSync(archivo, valor);
  return archivo;
};
const leer = (f) => fs.readFileSync(f, 'utf8');
function caso(t) {
  const raiz = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'probar-papelera-')));
  t.after(() => fs.rmSync(raiz, { recursive: true, force: true }));
  const dir = path.join(raiz, 'temp', '_papelera');
  return { raiz, dir, p: crearPapelera({ dir, raiz }) };
}

test('un avatar (carpeta) va a la papelera, se lista y vuelve igual a su lugar', (t) => {
  const { raiz, p } = caso(t);
  const av = path.join(raiz, 'mis_archivos', 'biblioteca', 'avatares', 'ugc', 'laura-1a2b');
  escribir(path.join(av, 'avatar.json'), '{"nombre":"Laura"}');
  escribir(path.join(av, 'persona.png'), 'png de laura');
  const e = p.enviar({ tipo: 'avatar', nombre: 'Laura', detalle: 'ugc', rutas: [av] });
  assert.ok(e?.id);
  assert.equal(fs.existsSync(av), false, 'ya no está en la biblioteca');
  const l = p.listar();
  assert.equal(l.elementos.length, 1);
  assert.equal(l.elementos[0].nombre, 'Laura');
  assert.equal(l.elementos[0].origen, 'mis_archivos/biblioteca/avatares/ugc/laura-1a2b');
  assert.ok(l.bytes > 0);
  const r = p.restaurar(e.id);
  assert.equal(r.ok, true);
  assert.equal(leer(path.join(av, 'persona.png')), 'png de laura');
  assert.equal(p.listar().elementos.length, 0, 'la papelera queda vacía');
});

test('un clip con sus tres archivos (.mp4, .png, .json) va y vuelve junto', (t) => {
  const { raiz, p } = caso(t);
  const dir = path.join(raiz, 'mis_archivos', 'biblioteca', 'clips', 'estilo-pixar');
  const archivos = ['drenaje-1a2b.mp4', 'drenaje-1a2b.png', 'drenaje-1a2b.json'].map((n) => escribir(path.join(dir, n), `contenido ${n}`));
  const e = p.enviar({ tipo: 'clip', nombre: 'Drenaje', rutas: archivos });
  assert.equal(e.piezas.length, 3);
  for (const f of archivos) assert.equal(fs.existsSync(f), false);
  p.restaurar(e.id);
  for (const f of archivos) assert.equal(leer(f), `contenido ${path.basename(f)}`);
});

test('si ya hay algo con el mismo nombre en su lugar, no pisa nada y avisa (409)', (t) => {
  const { raiz, p } = caso(t);
  const f = escribir(path.join(raiz, 'temp', '_carpetas', 'aguaje-1f2e', 'videos', 'a.mp4'), 'el borrado');
  const e = p.enviar({ tipo: 'video-de-carpeta', nombre: 'a.mp4', rutas: [f] });
  escribir(f, 'uno nuevo con el mismo nombre');
  assert.throws(() => p.restaurar(e.id), (err) => err.status === 409);
  assert.equal(leer(f), 'uno nuevo con el mismo nombre', 'no se pisó');
  assert.equal(p.listar().elementos.length, 1, 'sigue en la papelera');
});

test('nada se borra solo: solo «borrar para siempre» lo quita, y un id inventado no toca nada', (t) => {
  const { raiz, dir, p } = caso(t);
  const f = escribir(path.join(raiz, 'mis_archivos', 'biblioteca', 'audios', 'general', 'm-1.mp3'), 'mp3');
  const e = p.enviar({ tipo: 'audio', nombre: 'Música', rutas: [f] });
  assert.throws(() => p.borrarParaSiempre('../../etc'), (err) => err.status === 404);
  assert.throws(() => p.restaurar('no-existe'), (err) => err.status === 404);
  assert.equal(p.listar().elementos.length, 1);
  const b = p.borrarParaSiempre(e.id);
  assert.equal(b.ok, true);
  assert.equal(fs.existsSync(path.join(dir, e.id)), false);
});

test('no acepta rutas fuera de la carpeta de la app ni la papelera misma', (t) => {
  const { raiz, dir, p } = caso(t);
  const fuera = fs.mkdtempSync(path.join(os.tmpdir(), 'fuera-'));
  t.after(() => fs.rmSync(fuera, { recursive: true, force: true }));
  escribir(path.join(fuera, 'x.txt'), 'x');
  assert.throws(() => p.enviar({ tipo: 'x', rutas: [path.join(fuera, 'x.txt')] }), (err) => err.status === 400);
  assert.equal(fs.existsSync(path.join(fuera, 'x.txt')), true);
  fs.mkdirSync(dir, { recursive: true });
  assert.throws(() => p.enviar({ tipo: 'x', rutas: [dir] }), (err) => err.status === 400);
  assert.equal(p.enviar({ tipo: 'x', rutas: [path.join(raiz, 'no-existe.mp4')] }), null, 'nada que mover: no crea nada');
});

test('un registro alterado no puede devolver archivos fuera de la app', (t) => {
  const { raiz, dir, p } = caso(t);
  const f = escribir(path.join(raiz, 'temp', '_carpetas', 'c-1', 'carpeta.json'), '{}');
  const e = p.enviar({ tipo: 'carpeta', rutas: [path.dirname(f)] });
  const reg = path.join(dir, e.id, 'elemento.json');
  const j = JSON.parse(leer(reg));
  j.piezas[0].origen = '../../fuera';
  fs.writeFileSync(reg, JSON.stringify(j));
  assert.throws(() => p.restaurar(e.id), (err) => err.status === 400);
  assert.equal(fs.existsSync(path.join(raiz, '..', 'fuera')), false);
});

test('si una pieza no se puede mover, lo ya movido vuelve a su lugar', (t) => {
  const { raiz, dir, p } = caso(t);
  const a = escribir(path.join(raiz, 'bib', 'clip-1.png'), 'png');
  const b = escribir(path.join(raiz, 'bib', 'clip-1.mp4'), 'mp4');
  // la segunda pieza falla al moverse (un error de disco simulado)
  const original = fs.renameSync;
  let n = 0;
  fs.renameSync = (de, aa) => {
    if (++n === 2) throw Object.assign(new Error('falla simulada'), { code: 'EIO' });
    return original(de, aa);
  };
  t.after(() => (fs.renameSync = original));
  assert.throws(() => p.enviar({ tipo: 'clip', rutas: [a, b] }));
  fs.renameSync = original;
  assert.equal(leer(a), 'png', 'la primera volvió');
  assert.equal(leer(b), 'mp4', 'la segunda nunca se movió');
  assert.equal(fs.existsSync(dir) ? fs.readdirSync(dir).length : 0, 0, 'no queda un elemento a medias');
});

test('la restauración que se cortó a mitad se puede terminar', (t) => {
  const { raiz, dir, p } = caso(t);
  const a = escribir(path.join(raiz, 'bib', 'c-2.png'), 'png');
  const b = escribir(path.join(raiz, 'bib', 'c-2.mp4'), 'mp4');
  const e = p.enviar({ tipo: 'clip', rutas: [a, b] });
  // simula que solo la primera pieza alcanzó a volver
  fs.renameSync(path.join(dir, e.id, 'piezas', e.piezas[0].guardado), a);
  assert.equal(p.restaurar(e.id).ok, true);
  assert.equal(leer(a), 'png');
  assert.equal(leer(b), 'mp4');
});

test('respaldo: los videos de clips y carpetas se copian a la nube y nunca se liberan', async (t) => {
  const raiz = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'probar-respaldo-clips-')));
  t.after(() => fs.rmSync(raiz, { recursive: true, force: true }));
  const temp = path.join(raiz, 'temp');
  const output = path.join(raiz, 'output');
  const nube = path.join(raiz, 'nube');
  for (const d of [temp, output, nube]) fs.mkdirSync(d, { recursive: true });
  const clip = escribir(path.join(raiz, 'mis_archivos', 'biblioteca', 'clips', 'estilo-pixar', 'drenaje-1a2b.mp4'), 'video del clip');
  const vid = escribir(path.join(temp, '_carpetas', 'aguaje-1f2e', 'videos', 'final.mp4'), 'video de carpeta');
  const extras = [
    { abs: clip, rel: 'biblioteca/clips/estilo-pixar/drenaje-1a2b.mp4' },
    { abs: vid, rel: 'carpetas/aguaje-1f2e/videos/final.mp4' },
    { abs: clip, rel: '../fuera.mp4' }, // inválido: se ignora
    { abs: path.join(raiz, '.env'), rel: 'biblioteca/.env' }, // no es un medio: se ignora
  ];
  const archivador = crearArchivador({ temp, output });
  const r1 = await archivador.respaldar({ destino: nube, liberarEspacio: true, extras });
  assert.deepEqual(r1.fallos, []);
  assert.equal(r1.copiados, 2);
  assert.equal(r1.liberados, 0, 'nunca se libera el original de un clip o una carpeta');
  assert.equal(leer(path.join(nube, 'biblioteca', 'clips', 'estilo-pixar', 'drenaje-1a2b.mp4')), 'video del clip');
  assert.equal(leer(path.join(nube, 'carpetas', 'aguaje-1f2e', 'videos', 'final.mp4')), 'video de carpeta');
  assert.equal(leer(clip), 'video del clip');
  assert.equal(fs.existsSync(path.join(raiz, 'fuera.mp4')), false);
  assert.equal(fs.existsSync(path.join(nube, 'biblioteca', '.env')), false);
  const r2 = await archivador.respaldar({ destino: nube, extras });
  assert.equal(r2.copiados, 0, 'la segunda pasada no vuelve a copiar lo que ya está');
  // el clip borrado (en la papelera) conserva su copia en la nube
  fs.rmSync(clip);
  await archivador.respaldar({ destino: nube, extras: [] });
  assert.equal(leer(path.join(nube, 'biblioteca', 'clips', 'estilo-pixar', 'drenaje-1a2b.mp4')), 'video del clip');
});
