// LOS TEXTOS DE UN ARCHIVO DE DATOS EN JAVASCRIPT (2026-12-01). Hay plantillas (como la landing de SCION) donde el HTML
// trae poco y casi todo lo dibuja un script a partir de un archivo de datos: combos y precios, reseñas, preguntas, pasos,
// comparación, ingredientes… Para hacer la landing de otro producto hay que reescribir ESOS textos sin tocar el código.
//
// Aquí se leen los literales de texto de un .js (comillas simples, dobles y `plantillas` sin ${…}) saltando
// comentarios y expresiones regulares, se eligen los que son texto para personas, los precios (campos price, precio…) y
// las rutas de imágenes, y se reemplazan en su lugar exacto, con el mismo tipo de comillas. Después se comprueba que el
// archivo sigue siendo JavaScript válido (si no, no se toca).
//
//   literales(codigo) · textosHumanos(codigo) · preciosDe(codigo) · imagenesDe(codigo) · reemplazar(codigo, cambios) · esValido(codigo)
import vm from 'node:vm';

const ANTES_DE_REGEX = new Set(['(', ',', '=', ':', '[', '!', '&', '|', '?', '{', '}', ';', '+', '-', '*', '%', '<', '>', '~', '^', '']);
const PALABRAS_REGEX = /(?:^|[^\w$])(return|typeof|case|do|else|in|of|void|yield|await|delete|throw|new)$/;

/** Cada literal de texto del código: { inicio, fin, comilla, valor } (inicio/fin incluyen las comillas). */
export function literales(codigo) {
  const out = [];
  const s = String(codigo || '');
  let i = 0;
  let ultimo = ''; // el último carácter significativo (para saber si un / empieza una expresión regular)
  let previo = 0;
  while (i < s.length) {
    const c = s[i];
    if (c === '/' && s[i + 1] === '/') {
      const f = s.indexOf('\n', i);
      i = f < 0 ? s.length : f;
      continue;
    }
    if (c === '/' && s[i + 1] === '*') {
      const f = s.indexOf('*/', i + 2);
      i = f < 0 ? s.length : f + 2;
      continue;
    }
    if (c === '"' || c === "'" || c === '`') {
      let j = i + 1;
      let conExpresion = false;
      let prof = 0;
      while (j < s.length) {
        if (s[j] === '\\') {
          j += 2;
          continue;
        }
        if (c === '`' && s[j] === '$' && s[j + 1] === '{') {
          conExpresion = true;
          prof = 1;
          j += 2;
          // saltar la expresión (con sus llaves y textos adentro, de forma simple)
          while (j < s.length && prof > 0) {
            if (s[j] === '{') prof++;
            else if (s[j] === '}') prof--;
            else if (s[j] === '"' || s[j] === "'" || s[j] === '`') {
              const q = s[j];
              j++;
              while (j < s.length && s[j] !== q) j += s[j] === '\\' ? 2 : 1;
            }
            j++;
          }
          continue;
        }
        if (s[j] === c) break;
        if (c !== '`' && s[j] === '\n') break; // texto sin cerrar: no es un literal
        j++;
      }
      const crudo = s.slice(i + 1, j);
      if (!conExpresion && s[j] === c) {
        let valor = null;
        try {
          valor = c === '`' ? crudo.replace(/\\`/g, '`').replace(/\\\\/g, '\\') : JSON.parse(`"${(c === "'" ? crudo.replace(/\\'/g, "'").replace(/"/g, '\\"') : crudo).replace(/\n/g, '\\n')}"`);
        } catch {
          valor = null;
        }
        if (valor !== null) out.push({ inicio: i, fin: j + 1, comilla: c, valor, antes: s.slice(Math.max(0, i - 60), i) });
      }
      i = j + 1;
      ultimo = c;
      previo = i;
      continue;
    }
    if (c === '/') {
      const antes = s.slice(previo, i).trimEnd();
      const k = antes.length ? antes[antes.length - 1] : ultimo;
      if (ANTES_DE_REGEX.has(k) || PALABRAS_REGEX.test(antes)) {
        // una expresión regular: hasta su / de cierre (fuera de [clases])
        let j = i + 1;
        let clase = false;
        while (j < s.length && s[j] !== '\n') {
          if (s[j] === '\\') {
            j += 2;
            continue;
          }
          if (s[j] === '[') clase = true;
          else if (s[j] === ']') clase = false;
          else if (s[j] === '/' && !clase) break;
          j++;
        }
        i = j + 1;
        ultimo = '/';
        previo = i;
        continue;
      }
    }
    if (!/\s/.test(c)) {
      ultimo = c;
      previo = i + 1;
    }
    i++;
  }
  return out;
}

const RE_IMAGEN = /\.(png|jpe?g|webp|gif|avif|svg)(\?[^"'`\s]*)?$/i;
/** ¿Texto para personas? (no una dirección, un selector, una clase, un identificador ni una ruta). */
export function esTextoHumano(v) {
  const t = String(v || '').trim();
  if (t.length < 3 || t.length > 1500) return false;
  if (!/\p{L}{2,}/u.test(t)) return false;
  if (/^(https?:|\/\/|\.{0,2}\/|#|mailto:|tel:|data:)/i.test(t) || RE_IMAGEN.test(t)) return false;
  if (!/\s/.test(t) && !/[áéíóúñü¿¡!?.,:%$★⭐]/i.test(t) && !/^\p{Lu}\p{Ll}+$/u.test(t)) return false; // una sola palabra técnica (claves, clases, ids)
  if (/^[\w-]+(\s+[\w-]+)*$/.test(t) && /[-_]/.test(t) && !/\s/.test(t.replace(/-/g, ''))) return false;
  if (/^[.#]?[a-z][\w-]*(\s*[>+~]\s*|\s+)[.#]?[a-z][\w-]*$/i.test(t) && /[.#>]/.test(t)) return false; // selectores CSS
  // (probado con la landing real de SCION) lo que es código aunque tenga espacios: CSS, media queries, selectores, directivas
  if (/^use strict$/i.test(t) || /^[.#[(:@]/.test(t)) return false;
  if (/\b\d+(\.\d+)?(px|ms|em|rem|vh|vw|deg)\b|#[0-9a-f]{3,8}\b|cubic-bezier|rgba?\(|hsla?\(|var\(--|prefers-|translate[XY3]?\(|scale\(|ease-(in|out)|!important/i.test(t)) return false;
  if (/^[\w-]*[.#][\w-]+([\s>+~,]+[.#]?[\w-]+)*$/.test(t) || /\[[\w-]+(=[^\]]*)?\]/.test(t)) return false; // .clase .otra, a.btn, [data-x]
  return true;
}

/** Los literales que son texto para personas, en orden. */
export const textosHumanos = (codigo) => literales(codigo).filter((l) => esTextoHumano(l.valor));

/** Las rutas de imágenes que nombra el archivo (las fotos de carruseles, reseñas…). */
export const imagenesDe = (codigo) => literales(codigo).filter((l) => RE_IMAGEN.test(String(l.valor).trim()) && !/^data:/i.test(l.valor));

/** Los precios: un número después de un campo de precio (price, precio, compareAt, oldPrice, total, valor…). */
export function preciosDe(codigo) {
  const out = [];
  const re = /(\b(?:price|precio|compareAt\w*|compare_at\w*|oldPrice|regularPrice|antes|total|valor|amount)\w*)(\s*:\s*)(\d{3,9}(?:\.\d+)?)\b/gi;
  for (const m of String(codigo || '').matchAll(re)) {
    const inicio = m.index + m[1].length + m[2].length;
    out.push({ inicio, fin: inicio + m[3].length, campo: m[1], valor: Number(m[3]), antes: String(codigo).slice(Math.max(0, m.index - 80), m.index) });
  }
  return out;
}

const escapar = (v, comilla) => {
  if (comilla === '"') return JSON.stringify(v);
  if (comilla === "'") return `'${JSON.stringify(v).slice(1, -1).replace(/\\"/g, '"').replace(/'/g, "\\'")}'`;
  return `\`${String(v).replace(/\\/g, '\\\\').replace(/`/g, '\\`').replace(/\$\{/g, '\\${')}\``;
};

/** Cambia literales y números en su lugar: cambios = [{ inicio, fin, comilla?, valor }] (comilla null: un número). */
export function reemplazar(codigo, cambios) {
  let s = String(codigo || '');
  for (const c of [...cambios].sort((a, b) => b.inicio - a.inicio)) s = s.slice(0, c.inicio) + (c.comilla ? escapar(c.valor, c.comilla) : String(c.valor)) + s.slice(c.fin);
  return s;
}

/** ¿Sigue siendo JavaScript válido? (se compila, no se ejecuta) */
export function esValido(codigo) {
  try {
    new vm.Script(String(codigo || ''));
    return true;
  } catch {
    return false;
  }
}

/**
 * ¿Es un archivo de DATOS (el que conviene reescribir)? Varios textos para personas y poco código alrededor.
 * Los archivos de código (los que dibujan la página) también tienen textos (botones, avisos): esos también sirven,
 * pero se marcan como «interfaz».
 */
export function tipoDeArchivo(codigo) {
  const n = textosHumanos(codigo).length;
  if (n < 3) return null;
  const funciones = (String(codigo).match(/\bfunction\b|=>/g) || []).length;
  return funciones <= Math.max(3, n / 8) ? 'datos' : 'interfaz';
}
