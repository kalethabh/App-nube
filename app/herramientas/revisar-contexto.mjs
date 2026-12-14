#!/usr/bin/env node
// Revisa que el contexto siga siendo una memoria corta y no una bitácora que crece sin fin.
//
// Uso: node app/herramientas/revisar-contexto.mjs            (falla si algo se pasa)
//      node app/herramientas/revisar-contexto.mjs --avisar   (solo muestra la tabla, nunca falla)
//
// Límites (bytes): fichas de sección 12 KB, indice.md 9 KB, CLAUDE.md y AGENTS.md 12 KB.
// contexto/historial/ no tiene límite: es el archivo de consulta y se busca con Grep.
// Las secciones en PENDIENTES_DE_CONVERTIR solo avisan hasta que se conviertan a ficha.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const KB = 1024;
const LIMITES = {
  'contexto/indice.md': 9 * KB,
  'CLAUDE.md': 12 * KB,
  'AGENTS.md': 12 * KB,
};
const LIMITE_SECCION = 12 * KB;
// Secciones que todavía son bitácora porque tenían ramas abiertas el 2026-12-14. Quítalas de aquí al convertirlas.
const PENDIENTES_DE_CONVERTIR = new Set(['contexto/copy.md', 'contexto/diseno.md', 'contexto/oficina.md']);

const soloAvisar = process.argv.includes('--avisar');
const archivos = { ...LIMITES };
for (const f of fs.readdirSync(path.join(RAIZ, 'contexto'))) {
  if (f.endsWith('.md') && f !== 'indice.md') archivos[`contexto/${f}`] = LIMITE_SECCION;
}

let fallas = 0;
const filas = [];
for (const [rel, limite] of Object.entries(archivos)) {
  const ruta = path.join(RAIZ, rel);
  if (!fs.existsSync(ruta)) continue;
  const tam = fs.statSync(ruta).size;
  let estado = 'ok';
  if (tam > limite) {
    if (PENDIENTES_DE_CONVERTIR.has(rel)) estado = 'aviso (falta convertir a ficha)';
    else {
      estado = 'SE PASA';
      fallas += 1;
    }
  }
  filas.push(`${rel.padEnd(34)} ${(tam / KB).toFixed(1).padStart(6)} KB / ${(limite / KB).toFixed(0)} KB  ${estado}`);
}
console.log(filas.join('\n'));

if (fallas && !soloAvisar) {
  console.error(
    `\n${fallas} archivo(s) se pasan del límite. Reescribe la ficha (estado, decisiones vigentes, pendientes) ` +
      'y mueve el detalle con fechas a contexto/historial/<seccion>/AAAA-MM.md.',
  );
  process.exit(1);
}
console.log(fallas ? '\nHay archivos que se pasan (modo --avisar).' : '\nContexto dentro de los límites.');
