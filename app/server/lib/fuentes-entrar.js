// (2026-12-02; 2026-12-04 marca Gala) Las letras de la marca «Gala» (Bodoni Moda para el título, Jost para el resto; antes Bricolage y Geist) para las páginas que se ven SIN sesión
// (/entrar, «Solicitud enviada», errores de acceso). La interfaz las trae de @fontsource dentro de su paquete de Vite,
// pero esas páginas las arma el servidor (lib/acceso.js → pagina()) y no cargan la interfaz: aquí se sirven los mismos
// woff2 de @fontsource, solo latín y latín extendido, en /entrar-fuentes/<archivo>.woff2 (libre en LIBRES de acceso.js).
// Sin los paquetes instalados no rompe nada: CSS_FUENTES queda vacío y la página usa las letras del sistema.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { APP } from './rutas.js';

export const RUTA_FUENTES = '/entrar-fuentes';
const PAQUETES = ['@fontsource-variable/jost', '@fontsource-variable/bodoni-moda'];
// solo los alfabetos del español, el inglés y el portugués (latin y latin-ext); el resto no se pide nunca
const SUBCONJUNTO = /^[a-z-]+-latin(-ext)?-wght-normal\.woff2$/;

const requerir = createRequire(path.join(APP, 'package.json'));
const archivos = new Map(); // nombre del woff2 → ruta en disco
const bloques = [];
for (const paquete of PAQUETES) {
  let css;
  let carpeta;
  try {
    const indice = requerir.resolve(`${paquete}/index.css`);
    carpeta = path.dirname(indice);
    css = fs.readFileSync(indice, 'utf8');
  } catch {
    continue;
  }
  for (const bloque of css.match(/@font-face\s*\{[^}]*\}/g) || []) {
    const nombre = /url\(\.\/files\/([^)]+)\)/.exec(bloque)?.[1];
    if (!nombre || !SUBCONJUNTO.test(nombre)) continue;
    const ruta = path.join(carpeta, 'files', nombre);
    if (!fs.existsSync(ruta)) continue;
    archivos.set(nombre, ruta);
    bloques.push(bloque.replace(`./files/${nombre}`, `${RUTA_FUENTES}/${nombre}`).replace(/\s+/g, ' '));
  }
}

/** Las reglas @font-face listas para ir dentro del <style> de la página (vacío si faltan los paquetes). */
export const CSS_FUENTES = bloques.join('\n');

/** Los dos archivos que se usan apenas abre /entrar, para pedirlos antes (preload) y que no cambie la letra al cargar. */
export const PRECARGAR = [...archivos.keys()].filter((n) => /-latin-wght-normal\.woff2$/.test(n)).map((n) => `${RUTA_FUENTES}/${n}`);
export const ETIQUETAS_PRECARGA = PRECARGAR.map((u) => `<link rel="preload" href="${u}" as="font" type="font/woff2" crossorigin>`).join('');

/** El archivo woff2 de una ruta pedida, o null si no es uno de los permitidos (nunca se sirve otra cosa del disco). */
export const archivoFuente = (nombre) => archivos.get(String(nombre || '')) || null;
