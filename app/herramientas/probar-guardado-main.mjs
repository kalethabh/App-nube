// grupos: rapido nube
// El guardado automático nunca sube a main (publicaría la nube). Con repositorios de git de verdad en una carpeta temporal:
// no toca GitHub ni esta carpeta.   node --test app/herramientas/probar-guardado-main.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { crearDestino } from '../server/lib/guardado-destino.js';

const ENV = { ...process.env, GIT_CONFIG_GLOBAL: os.devNull, GIT_CONFIG_NOSYSTEM: '1', GIT_TERMINAL_PROMPT: '0' };
const g = (cwd, ...a) => execFileSync('git', a, { cwd, env: ENV, encoding: 'utf8', stdio: 'pipe' }).trim();
const para = (cwd) => crearDestino(async (args) => {
  const r = spawnSync('git', args, { cwd, env: ENV, encoding: 'utf8' });
  return { ok: r.status === 0, salida: `${r.stdout}${r.stderr}`.trim() };
});

function caso(t) {
  const raiz = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'probar-guardado-')));
  t.after(() => fs.rmSync(raiz, { recursive: true, force: true }));
  const remoto = path.join(raiz, 'remoto.git');
  g(raiz, 'init', '-q', '--bare', '-b', 'main', remoto);
  const clonar = (nombre) => {
    const d = path.join(raiz, nombre);
    g(raiz, 'clone', '-q', remoto, d);
    g(d, 'config', 'user.email', 't@t');
    g(d, 'config', 'user.name', 't');
    return d;
  };
  const guardar = (d, f, v) => {
    fs.writeFileSync(path.join(d, f), v);
    g(d, 'add', '-A');
    g(d, 'commit', '-q', '-m', `Guardado automático: ${f}`);
  };
  const mac = clonar('mac');
  g(mac, 'checkout', '-q', '-B', 'main');
  guardar(mac, 'base.txt', 'base');
  g(mac, 'push', '-q', '-u', 'origin', 'main');
  return { remoto, mac, clonar, guardar, en: (rama) => g(remoto, 'rev-parse', rama) };
}

test('en main: sube a guardado/main y main no se mueve', async (t) => {
  const c = caso(t);
  const antes = c.en('main');
  c.guardar(c.mac, 'a.txt', '1');
  const d = para(c.mac);
  assert.equal(await d.faltaSubir(undefined), true);
  const r = await d.subir();
  assert.equal(r.ok, true, r.salida);
  assert.equal(c.en('main'), antes);
  assert.equal(c.en('guardado/main'), g(c.mac, 'rev-parse', 'HEAD'));
  assert.equal(await d.faltaSubir(r.subido), false);
  c.guardar(c.mac, 'b.txt', '2');
  assert.equal(await d.faltaSubir(r.subido), true);
});

test('una rama que sigue a main tampoco publica, aunque git esté configurado para subir a la que sigue', async (t) => {
  const c = caso(t);
  const antes = c.en('main');
  g(c.mac, 'config', 'push.default', 'upstream');
  g(c.mac, 'checkout', '-q', '-b', 'trabajo', '--track', 'origin/main');
  c.guardar(c.mac, 'a.txt', '1');
  assert.equal((await para(c.mac).subir()).ok, true);
  assert.equal(c.en('main'), antes);
  assert.equal(c.en('guardado/trabajo'), g(c.mac, 'rev-parse', 'HEAD'));
});

test('otra rama: todo como siempre', async (t) => {
  const c = caso(t);
  g(c.mac, 'checkout', '-q', '-b', 'correcciones');
  g(c.mac, 'push', '-q', '-u', 'origin', 'correcciones');
  c.guardar(c.mac, 'a.txt', '1');
  const d = para(c.mac);
  assert.equal(await d.ramaAparte(), null);
  assert.equal(await d.faltaSubir(undefined), true);
  const r = await d.subir();
  assert.equal(r.ok, true, r.salida);
  assert.equal(r.subido, undefined);
  assert.equal(c.en('correcciones'), g(c.mac, 'rev-parse', 'HEAD'));
  assert.equal(await d.faltaSubir(undefined), false);
  assert.equal(g(c.remoto, 'branch', '--list', 'guardado/*'), '');
});

test('dos máquinas en main: se juntan en guardado/main; si chocan, se avisa y no se pisa nada', async (t) => {
  const c = caso(t);
  const antes = c.en('main');
  const otra = c.clonar('otra');
  c.guardar(otra, 'otra.txt', 'x');
  assert.equal((await para(otra).subir()).ok, true);
  c.guardar(c.mac, 'mac.txt', 'y');
  const r = await para(c.mac).subir();
  assert.equal(r.ok, true, r.salida);
  assert.ok(fs.existsSync(path.join(c.mac, 'otra.txt')));
  c.guardar(otra, 'base.txt', 'de la otra');
  assert.equal((await para(otra).subir()).ok, true);
  c.guardar(c.mac, 'base.txt', 'de la mac');
  const choque = await para(c.mac).subir();
  assert.equal(choque.conflicto, true);
  assert.equal(fs.readFileSync(path.join(c.mac, 'base.txt'), 'utf8'), 'de la mac');
  assert.equal(g(c.mac, 'status', '--porcelain'), '');
  assert.equal(c.en('main'), antes);
});

test('guardado.js solo sube por aquí', () => {
  const fuente = fs.readFileSync(new URL('../server/lib/guardado.js', import.meta.url), 'utf8');
  assert.doesNotMatch(fuente, /['"]push['"]/);
  assert.match(fuente, /destino\.subir\(\)/);
});
