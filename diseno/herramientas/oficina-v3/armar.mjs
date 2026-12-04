// Arma la página de muestra de la Oficina v3 en un solo HTML (Three.js adentro, sin CDN):
//   node diseno/herramientas/oficina-v3/armar.mjs [salida.html]
import { build } from '../../../app/node_modules/esbuild/lib/main.js';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const aqui = path.dirname(fileURLToPath(import.meta.url));
const salida = process.argv[2] || path.join(aqui, 'oficina-v3.html');
const r = await build({
  entryPoints: [path.join(aqui, 'muestra.js')], bundle: true, format: 'iife', minify: true, write: false, target: 'es2020',
  nodePaths: [path.join(aqui, '../../../app/node_modules')], loader: { '.json': 'json' },
});
const js = r.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
const html = fs.readFileSync(path.join(aqui, 'plantilla.html'), 'utf8').replace('/*SCRIPT*/', () => js);
fs.writeFileSync(salida, html);
console.log(`${salida} · ${(html.length / 1024).toFixed(0)} KB`);
