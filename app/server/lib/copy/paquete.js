// EL AGENTE DE COPY DE LA PLATAFORMA (2026-12-02, AG-copy). Sirve para CUALQUIER producto.
//
// ENTRADA: la investigación de mercado de un producto (el bloque «para el copy» de AG-investigacion, o hallazgos[]),
//          su producto y, si viene, su oferta y precio.
// SALIDA:  el paquete de copies de la landing y de WhatsApp, siempre con el método del usuario
//          (.claude/skills/anuncios-imagen-ads/estructuras/metodo-copy-usuario.md):
//   { faltan_datos: ['precio', 'tiempo', 'frases reales de clientes'],
//     partes: [{ destino, seccion, mecanismo, bloque_oferta, opciones: [...], falta_dato? }] }
//   Cada parte tiene la forma de salida del cerebro de copy (esquemas/copy.json) y la revisa su detector.
//   Las reseñas sin frases reales de clientes salen como { destino: 'resena', opciones: [], falta_dato: '…' }.
//
//   PARTES                                        → la lista de lo que entrega el paquete
//   entradaDeParte(base, parte)                   → la entrada del cerebro de copy para una parte
//   revisarPaquete(salida, base)                  → { ok, errores, avisos }
//   simularPaquete(base)                          → la salida de MODO PRUEBA (sin IA)
//   escribirPaquete({ entrada, lote, lanzar })    → corre la tarea tarea-copy-paquete.md (o la simula) y la revisa
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { RAIZ } from '../rutas.js';
import { textoClaude, prohibidasComunes } from '../claude.js';
import { segmentoValido } from '../archivos.js';
import { modoPrueba } from '../procesos.js';
import { normalizarEntrada, frasesParaResena, faltaDato, LIMITES } from './contrato.js';
import { revisarSalida } from './detector.js';
import { simularCopy, GUIA } from './index.js';

/** Lo que entrega el agente: títulos de landing por sección, imágenes de landing, reseñas y la secuencia de WhatsApp. */
export const PARTES = Object.freeze([
  { destino: 'landing', seccion: 'hero', cantidad: 2 },
  { destino: 'landing', seccion: 'dolor', cantidad: 2 },
  { destino: 'landing', seccion: 'beneficios', cantidad: 2 },
  { destino: 'landing', seccion: 'uso', cantidad: 2 },
  { destino: 'landing', seccion: 'oferta', cantidad: 2 },
  { destino: 'imagen_landing', seccion: null, cantidad: 3 },
  { destino: 'resena', seccion: null, cantidad: 3 },
  { destino: 'embudo', seccion: 'bienvenida', cantidad: 1 },
  { destino: 'embudo', seccion: 'dolor', cantidad: 1 },
  { destino: 'embudo', seccion: 'beneficios', cantidad: 1 },
  { destino: 'embudo', seccion: 'oferta', cantidad: 1 },
  { destino: 'embudo', seccion: 'cierre', cantidad: 1 },
]);
const clave = (p) => `${p.destino}${p.seccion ? `·${p.seccion}` : ''}`;
export const FALTA_FRASES = 'frases reales de clientes';

/** La entrada del cerebro de copy para una parte del paquete (la misma investigación, otro destino). */
export const entradaDeParte = (base, parte) => normalizarEntrada({ ...base, destino: parte.destino, seccion: parte.seccion, cantidad: parte.cantidad });

/** Qué datos faltan en la investigación y la oferta (se marcan «[falta dato: …]», no se inventan). */
export function faltanDatosDe(base) {
  const { entrada } = normalizarEntrada({ ...base, destino: 'landing', seccion: 'hero' });
  const f = [...entrada.faltan_datos];
  if (!frasesParaResena(entrada.investigacion.hallazgos).length) f.push(FALTA_FRASES);
  return f;
}

/** Revisa el paquete entero: que estén todas las partes y que cada una pase el detector. */
export function revisarPaquete(salida, base) {
  const errores = [];
  const avisos = [];
  if (!salida || !Array.isArray(salida.partes)) return { ok: false, errores: ['partes: falta la lista de partes'], avisos };
  const faltan = faltanDatosDe(base);
  const porClave = new Map(salida.partes.map((p) => [clave(p), p]));
  for (const parte of PARTES) {
    const p = porClave.get(clave(parte));
    if (!p) { errores.push(`${clave(parte)}: falta esta parte`); continue; }
    const { entrada, faltan: bloqueos } = entradaDeParte(base, parte);
    if (parte.destino === 'resena' && faltan.includes(FALTA_FRASES)) {
      // sin frases reales no hay reseñas: la parte dice «falta dato» y no trae opciones
      if (p.opciones?.length) errores.push(`resena: la investigación no trae ${FALTA_FRASES} con su fuente; no se escriben reseñas`);
      if (!/falta dato/i.test(p.falta_dato || '')) errores.push(`resena: escribe falta_dato «${faltaDato(FALTA_FRASES)}»`);
      continue;
    }
    if (bloqueos.length) { errores.push(`${clave(parte)}: faltan ${bloqueos.join(', ')}`); continue; }
    const r = revisarSalida({ ...p, destino: parte.destino }, entrada);
    errores.push(...r.errores.map((x) => `${clave(parte)} · ${x}`));
    avisos.push(...r.avisos.map((x) => `${clave(parte)} · ${x}`));
  }
  for (const f of faltan) if (!(salida.faltan_datos || []).includes(f)) errores.push(`faltan_datos: tiene que decir «${f}»`);
  return { ok: !errores.length, errores: errores.slice(0, 60), avisos };
}

/** MODO PRUEBA: arma el paquete con el simulador del cerebro (sin IA, sin cobro). */
export function simularPaquete(base) {
  const faltan = faltanDatosDe(base);
  const partes = PARTES.map((parte) => {
    if (parte.destino === 'resena' && faltan.includes(FALTA_FRASES)) return { destino: 'resena', seccion: null, mecanismo: '-', bloque_oferta: null, opciones: [], falta_dato: faltaDato(FALTA_FRASES) };
    const { entrada } = entradaDeParte(base, parte);
    if (!entrada.producto.tiempo && !entrada.tiempos.length) entrada.producto.tiempo = faltaDato('tiempo');
    return { ...simularCopy(entrada), seccion: parte.seccion };
  });
  return { faltan_datos: faltan, partes };
}

/** El texto de la tarea del paquete. */
export function textoTareaPaquete(base, carpeta) {
  const { entrada } = normalizarEntrada({ ...base, destino: 'landing', seccion: 'hero' });
  const lim = (d) => `título hasta ${LIMITES[d].titulo.palabras} palabras, subtítulo de ${LIMITES[d].subtitulo.min} a ${LIMITES[d].subtitulo.palabras}`;
  return textoClaude('tarea-copy-paquete', {
    carpeta,
    entrada: JSON.stringify(entrada, null, 2),
    faltan: faltanDatosDe(base).map((f) => `«${f}»`).join(', ') || 'ninguno',
    partes: PARTES.map((p) => `- \`${p.destino}\`${p.seccion ? ` · sección \`${p.seccion}\`` : ''}: ${p.cantidad} opción(es)`).join('\n'),
    limites: ['landing', 'imagen_landing', 'embudo', 'resena'].map((d) => `- ${d}: ${lim(d)}`).join('\n'),
    guia: GUIA,
    guia_existe: fs.existsSync(path.join(RAIZ, GUIA)) ? 'Está en esta carpeta: léela primero.' : 'Todavía no está en esta carpeta: sigue el método.',
  });
}

/** Corre el agente de copy (o lo simula en MODO PRUEBA) y deja temp/<lote>/<rel>/{entrada,salida}.json. */
export async function escribirPaquete({ entrada: base, lote, rel = 'app/copy-paquete', lanzar = null }) {
  const { faltan } = normalizarEntrada({ ...base, destino: 'landing', seccion: 'hero' });
  if (faltan.length) return { ok: false, faltan, errores: faltan.map((f) => `falta ${f}`), avisos: [] };
  if (!segmentoValido(lote) || !/^[\w-]+(\/[\w-]+)*$/.test(rel)) throw new Error('escribirPaquete: lote o carpeta inválidos');
  const carpetaRel = `temp/${lote}/${rel}`;
  const carpeta = path.join(RAIZ, carpetaRel);
  fs.mkdirSync(carpeta, { recursive: true });
  const archivo = path.join(carpeta, 'salida.json');
  fs.rmSync(archivo, { force: true });
  fs.writeFileSync(path.join(carpeta, 'entrada.json'), JSON.stringify(base, null, 2));
  const leer = () => { try { return JSON.parse(fs.readFileSync(archivo, 'utf8')); } catch { return null; } };
  const verificar = async () => { const r = revisarPaquete(leer(), base); return { ok: r.ok, errores: r.errores }; };
  if (modoPrueba() && !lanzar) fs.writeFileSync(archivo, JSON.stringify(simularPaquete(base), null, 2));
  else {
    const lanzarSesion = lanzar || (await import('../motor-ia.js')).lanzarSesion;
    const r = await lanzarSesion({
      tipo: 'copy', cwd: RAIZ, uuid: crypto.randomUUID(), prompt: textoTareaPaquete(base, carpetaRel),
      herramientas: ['Read', 'Write', 'Edit', 'Glob', 'Grep'],
      permitidas: [`Read(./${carpetaRel}/**)`, 'Read(./.claude/skills/anuncios-imagen-ads/estructuras/**)', `Read(./${GUIA})`, 'Glob', 'Grep', `Write(./${carpetaRel}/salida.json)`, `Edit(./${carpetaRel}/salida.json)`],
      prohibidas: prohibidasComunes({ terminal: false }),
      maxTurnos: 30, timeoutMs: 15 * 60000, silencioMs: 5 * 60000, correcciones: 2, verificar,
    });
    if (!r?.ok && !leer()) return { ok: false, errores: [r?.error || 'La IA no escribió el copy.'], avisos: [] };
  }
  const salida = leer();
  const r = revisarPaquete(salida, base);
  return { ok: r.ok, salida, errores: r.errores, avisos: r.avisos };
}
