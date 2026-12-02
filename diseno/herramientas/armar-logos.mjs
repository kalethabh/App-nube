// Arma los logos SVG de las tres direcciones (A, B y C) con el texto convertido a trazos (no dependen de la fuente).
//   FUENTES_DIR=<carpeta con node_modules de @fontsource y opentype.js> node diseno/herramientas/armar-logos.mjs
// Preparar FUENTES_DIR (fuera de app/):
//   npm i @fontsource/bricolage-grotesque @fontsource/fraunces @fontsource/unbounded opentype.js
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const AQUI = path.dirname(fileURLToPath(import.meta.url));
const FUENTES = process.env.FUENTES_DIR || '/tmp/fuentes';
const require = createRequire(path.join(FUENTES, 'package.json'));
const opentype = require('opentype.js');
const SALIDA = path.join(AQUI, '../propuestas');

const fuente = (paquete, archivo) => {
  const buf = fs.readFileSync(path.join(FUENTES, 'node_modules', paquete, 'files', archivo));
  return opentype.parse(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength));
};
const bricolage = fuente('@fontsource/bricolage-grotesque', 'bricolage-grotesque-latin-800-normal.woff');
const fraunces = fuente('@fontsource/fraunces', 'fraunces-latin-600-normal.woff');
const fraunces7 = fuente('@fontsource/fraunces', 'fraunces-latin-700-normal.woff');
const frauncesIt = fuente('@fontsource/fraunces', 'fraunces-latin-600-italic.woff');
const unbounded = fuente('@fontsource/unbounded', 'unbounded-latin-700-normal.woff');
const unbounded6 = fuente('@fontsource/unbounded', 'unbounded-latin-600-normal.woff');

// Texto → trazo, con espaciado entre letras opcional. Devuelve { d, ancho }.
function trazo(f, texto, x, base, tam, espaciado = 0) {
  let cx = x;
  const partes = [];
  for (const ch of texto) {
    const g = f.charToGlyph(ch);
    partes.push(g.getPath(cx, base, tam).toPathData(2));
    cx += (g.advanceWidth / f.unitsPerEm) * tam + espaciado;
  }
  return { d: partes.join(''), ancho: cx - x - espaciado };
}
// Una letra centrada en una caja (para los isotipos).
function letraCentrada(f, ch, cx, cy, tam) {
  const g = f.charToGlyph(ch);
  const b = g.getPath(0, 0, tam).getBoundingBox();
  const x = cx - (b.x1 + b.x2) / 2;
  const y = cy - (b.y1 + b.y2) / 2;
  return g.getPath(x, y, tam).toPathData(2);
}
const svg = (w, h, cuerpo, titulo) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" role="img" aria-label="${titulo}">\n<title>${titulo}</title>\n${cuerpo}\n</svg>\n`;

const logos = {};

// A · Corte: la K con su pierna en lima = el corte que frena el scroll
{
  const iso = `<rect width="64" height="64" rx="4" fill="#0B0B0C"/>
<rect x="16" y="14" width="9.5" height="36" rx="0.5" fill="#FFFFFF"/>
<path d="M27 31.5 L40.5 14 H51 L33.5 37 Z" fill="#FFFFFF"/>
<path d="M30.5 34.5 L51 50 H40 L26.5 39.5 Z" fill="#9DF626"/>`;
  const k = trazo(bricolage, 'kads', 80, 44, 46, -0.6);
  const s = trazo(bricolage, 'studio', 80 + k.ancho + 8, 44, 20, 0.4);
  const ancho = Math.ceil(80 + k.ancho + 8 + s.ancho + 6);
  logos.A = {
    isotipo: svg(64, 64, iso, 'Kads Studio · isotipo'),
    logo: svg(ancho, 64, `${iso}\n<path d="${k.d}" fill="currentColor"/>\n<path d="${s.d}" style="fill: var(--logo-acento, #9DF626)"/>`, 'Kads Studio'),
    isoInterno: iso,
    marca: { k: k.d, s: s.d, ancho },
  };
}

// B · Taller: sello redondo coral con la K de autor y un destello
{
  const K = letraCentrada(fraunces7, 'K', 31, 33.5, 38);
  const iso = `<circle cx="32" cy="32" r="31" fill="#E8553D"/>
<circle cx="32" cy="32" r="26.5" fill="none" stroke="#F6F1E8" stroke-width="1.2" stroke-dasharray="1.6 2.6" opacity="0.7"/>
<path d="${K}" fill="#F6F1E8"/>
<path d="M47 14.5 L48.4 18.6 L52.5 20 L48.4 21.4 L47 25.5 L45.6 21.4 L41.5 20 L45.6 18.6 Z" fill="#F6F1E8"/>`;
  const k = trazo(frauncesIt, 'Kads', 80, 43, 40, -0.3);
  const s = trazo(fraunces, 'studio', 80 + k.ancho + 9, 43, 40, -0.3);
  const ancho = Math.ceil(80 + k.ancho + 9 + s.ancho + 6);
  logos.B = {
    isotipo: svg(64, 64, iso, 'Kads Studio · isotipo'),
    logo: svg(ancho, 64, `${iso}\n<path d="${k.d}" style="fill: var(--logo-acento, #E8553D)"/>\n<path d="${s.d}" fill="currentColor"/>`, 'Kads Studio'),
    isoInterno: iso,
    marca: { k: k.d, s: s.d, ancho },
  };
}

// C · Señal: la K dentro de un encuadre de cámara, con el punto de grabación
{
  const K = letraCentrada(unbounded, 'K', 31.5, 33, 26);
  const esq = (x, y, dx, dy) => `M${x} ${y + dy * 11} V${y} H${x + dx * 11}`;
  const iso = `<rect width="64" height="64" rx="14" fill="#121831"/>
<path d="${esq(9, 9, 1, 1)} ${esq(55, 9, -1, 1)} ${esq(9, 55, 1, -1)} ${esq(55, 55, -1, -1)}" fill="none" stroke="#4D6BFF" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/>
<path d="${K}" fill="#FFFFFF"/>
<circle cx="47.5" cy="17" r="4" fill="#FF7A1A"/>`;
  const k = trazo(unbounded, 'KADS', 80, 40, 30, 1.5);
  const s = trazo(unbounded6, 'STUDIO', 81, 55, 9.5, 3.2);
  const ancho = Math.ceil(80 + Math.max(k.ancho, s.ancho) + 6);
  logos.C = {
    isotipo: svg(64, 64, iso, 'Kads Studio · isotipo'),
    logo: svg(ancho, 64, `${iso}\n<path d="${k.d}" fill="currentColor"/>\n<path d="${s.d}" style="fill: var(--logo-acento, #FF7A1A)"/>`, 'Kads Studio'),
    isoInterno: iso,
    marca: { k: k.d, s: s.d, ancho },
  };
}

for (const [letra, l] of Object.entries(logos)) {
  const dir = path.join(SALIDA, letra);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'isotipo.svg'), l.isotipo);
  fs.writeFileSync(path.join(dir, 'logo.svg'), l.logo);
  console.log(`OK ${letra}: isotipo.svg y logo.svg`);
}
