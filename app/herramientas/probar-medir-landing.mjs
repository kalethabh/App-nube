// Prueba del medidor de velocidad (lib/landings/medir.js), sin internet: que npx se corra siempre sin consola, también en
// Windows, y que solo se midan direcciones web.
//   node app/herramientas/probar-medir-landing.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { lanzadorNpx, direccionMedible } from '../server/lib/landings/medir.js';

const NODE_WIN = 'C:\\Program Files\\nodejs\\node.exe';
const CLI_WIN = 'C:\\Program Files\\nodejs\\node_modules\\npm\\bin\\npx-cli.js';
assert.deepEqual(lanzadorNpx({ plataforma: 'win32', node: NODE_WIN, existe: (f) => f === CLI_WIN }), { cmd: NODE_WIN, previos: [CLI_WIN] });
assert.equal(lanzadorNpx({ plataforma: 'win32', node: NODE_WIN, existe: () => false }), null);
assert.deepEqual(lanzadorNpx({ plataforma: 'darwin', node: '/x/bin/node', existe: (f) => f === '/x/lib/node_modules/npm/bin/npx-cli.js' }), { cmd: '/x/bin/node', previos: ['/x/lib/node_modules/npm/bin/npx-cli.js'] });
assert.deepEqual(lanzadorNpx({ plataforma: 'linux', node: '/x/bin/node', existe: () => false }), { cmd: 'npx', previos: [] });

assert.equal(direccionMedible('https://tienda.com/p?a=1&b=2'), 'https://tienda.com/p?a=1&b=2');
assert.equal(direccionMedible('https://tienda.com/" | x'), 'https://tienda.com/%22%20|%20x');
for (const mala of ['file:///etc/hosts', 'javascript:1', '--chrome-flags=x', '', null]) assert.equal(direccionMedible(mala), null);

const fuente = fs.readFileSync(new URL('../server/lib/landings/medir.js', import.meta.url), 'utf8');
assert.doesNotMatch(fuente, /shell\s*:/);
console.log('  ok   El medidor corre sin consola y solo mide direcciones web');
