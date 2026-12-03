// Arma las maquetas de la Oficina en torre (paso 1, solo propuesta): un HTML autocontenido por propuesta.
//   node diseno/herramientas/armar-torre.mjs   → diseno/capturas/oficina-torre/propuestas/<n>/maqueta.html
// En la maqueta: #torre, #piso, #personaje eligen la vista; ?tema=claro|oscuro; ?captura=1 quieta y sin guía.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const AQUI = path.dirname(fileURLToPath(import.meta.url));
const RAIZ = path.join(AQUI, '../..');
const SALIDA = path.join(RAIZ, 'diseno/capturas/oficina-torre/propuestas');
const FS = path.join(RAIZ, 'app/node_modules/@fontsource-variable');
const b64 = (f) => fs.readFileSync(f).toString('base64');
const fuente = (fam, f) => `@font-face{font-family:'${fam}';src:url(data:font/woff2;base64,${b64(f)}) format('woff2');font-weight:100 900;font-display:block}`;
const FUENTES = fuente('Bricolage Grotesque', path.join(FS, 'bricolage-grotesque/files/bricolage-grotesque-latin-wght-normal.woff2'))
  + fuente('Geist', path.join(FS, 'geist/files/geist-latin-wght-normal.woff2'))
  + fuente('Geist Mono', path.join(FS, 'geist-mono/files/geist-mono-latin-wght-normal.woff2'));
const leer = (f) => fs.readFileSync(path.join(AQUI, 'torre', f), 'utf8');
const PROPUESTAS = { '1-maqueta': ['p1.js', 'Maqueta isométrica'], '2-corte': ['p2.js', 'Corte con personajes redondeados'], '3-lineas': ['p3.js', 'Torre de líneas'] };
for (const [dir, [js, titulo]] of Object.entries(PROPUESTAS)) {
  if (!fs.existsSync(path.join(AQUI, 'torre', js))) continue;
  const html = `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Oficina en torre · ${titulo}</title>
<style>${FUENTES}${leer('comun.css')}</style></head><body><script>${leer('comun.js')}\n${leer(js)}</script></body></html>`;
  fs.mkdirSync(path.join(SALIDA, dir), { recursive: true });
  fs.writeFileSync(path.join(SALIDA, dir, 'maqueta.html'), html);
  console.log('ok', dir, Math.round(html.length / 1024), 'KB');
}
