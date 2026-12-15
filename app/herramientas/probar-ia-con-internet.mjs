// Prueba de los permisos de las sesiones de IA, sin lanzar ninguna IA:
//   node app/herramientas/probar-ia-con-internet.mjs
// Revisa: que ninguna tarea pueda leer lo que guarda claves, sesiones o correos, que las que salen a internet no tengan
// búsqueda de archivos, y que ninguna sesión con internet se arme con otras prohibiciones.
import assert from 'node:assert/strict';
import fs from 'node:fs';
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
console.log('  ok   Las sesiones con internet no buscan en el computador y ninguna lee lo privado');
