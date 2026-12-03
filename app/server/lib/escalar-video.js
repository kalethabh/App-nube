// «Escalar este video ganador» (2026-12-03): el costo ANTES de crear las variaciones y el estado para la Entrega.
// Crear las variaciones lo hace escalarAnuncio (lib/anuncios-nuevos.js, junto a recrear y editar).
//
//   GET  /api/anuncios/:slug/escalar   { sePuede, motivo?, maximo, desdeVideoSubido, costo: { disponible, dolares, creditos, conModelos } | { disponible: false },
//                                        variaciones: [slug…], ejes: [{ persona, lugar }] (las próximas, en orden) }
//   POST /api/anuncios/:slug/escalar   { cuantos } -> { slugs }
//
// El costo de UNA variación es el del original producido de cero con los modelos de Ajustes (las variaciones todavía
// no generaron nada): produccion/estimar-costo.js sobre el manifiesto del original, en un proceso aparte, sin red ni
// claves, como lib/costo-estimado.js. Es un estimado: cada variación muestra su costo exacto al aprobar su guion, y
// nada se cobra hasta ese sí.
import { spawn } from 'node:child_process';
import path from 'node:path';
import { RAIZ, TEMP } from './rutas.js';
import { leerJSON, stat } from './archivos.js';
import { eleccionDeAjustes, nombreDeModelo } from './modelos.js';
import { motivoParaNoEscalar, ESCALAR_MAXIMO, ejeDeVariacion } from './anuncios-nuevos.js';

const MOTOR = path.join(RAIZ, 'produccion', 'estimar-costo.js');
const TOPE_MS = 30000;
const cache = new Map(); // slug -> { firma, valor }

function entornoSinClaves() {
  const env = { ...process.env };
  for (const k of Object.keys(env)) if (/(_API_KEY|_TOKEN|_SECRET)$/i.test(k)) delete env[k];
  return env;
}

// con las imágenes de los videos en ChatGPT (Ajustes) el motor las cuenta en 0, como en lib/costo-estimado.js
let motorImagenesVideo = () => 'kie';
import('./motor-imagenes.js').then((m) => (motorImagenesVideo = m.motorImagenesVideo)).catch(() => {});

function correrMotor(slug, eleccion) {
  return new Promise((resolve) => {
    let salida = '';
    let hijo;
    try {
      hijo = spawn(process.execPath, [MOTOR, `temp/${slug}`, '--json', '--eleccion', JSON.stringify(eleccion)], { cwd: RAIZ, env: { ...entornoSinClaves(), ...(motorImagenesVideo() === 'chatgpt' ? { AIA_IMAGENES_VIDEO: 'chatgpt' } : {}) }, stdio: ['ignore', 'pipe', 'ignore'], windowsHide: true });
    } catch {
      return resolve(null);
    }
    const reloj = setTimeout(() => hijo.kill(), TOPE_MS);
    hijo.stdout.on('data', (d) => (salida = (salida + d).slice(-500000)));
    hijo.on('error', () => {});
    hijo.on('close', () => {
      clearTimeout(reloj);
      try {
        const r = JSON.parse(salida.trim().split(/\r?\n/).pop() || '');
        resolve(r?.ok ? r : null);
      } catch {
        resolve(null);
      }
    });
  });
}

const enPalabras = (xs) => {
  const u = [...new Set(xs.filter(Boolean))];
  return u.length <= 1 ? u[0] || '' : `${u.slice(0, -1).join(', ')} y ${u.at(-1)}`;
};

/** Lo que cuesta producir UNA variación (≈ el original de cero), o { disponible: false }. Nunca tira. */
export async function costoDeUnaVariacion(slug) {
  try {
    const eleccion = eleccionDeAjustes();
    const m = stat(path.join(TEMP, slug, 'manifiesto.json'));
    const firma = JSON.stringify([m ? `${Math.round(m.mtimeMs)}:${m.size}` : '-', eleccion, motorImagenesVideo()]);
    const c = cache.get(slug);
    if (c?.firma === firma) return c.valor;
    const r = await correrMotor(slug, eleccion);
    const valor = r
      ? {
          disponible: true,
          dolares: Number(r.dolares?.max ?? r.dolares?.min) || 0,
          creditos: Number(r.creditos?.max ?? r.creditos?.min) || 0,
          conModelos: enPalabras((r.modelos || []).map((x) => x?.nombre || nombreDeModelo(x?.opcion))),
          elevenlabs: r.elevenlabs || null,
        }
      : { disponible: false };
    cache.set(slug, { firma, valor });
    if (cache.size > 40) cache.delete(cache.keys().next().value);
    return valor;
  } catch {
    return { disponible: false };
  }
}

/** El estado para la Entrega: si se puede, el costo por variación y las que ya se hicieron. */
export async function estadoEscalar(slug) {
  const motivo = motivoParaNoEscalar(slug);
  const escalado = leerJSON(path.join(TEMP, slug, 'app', 'escalado.json')) || {};
  const variaciones = (Array.isArray(escalado.slugs) ? escalado.slugs : []).filter((s) => typeof s === 'string' && stat(path.join(TEMP, s)));
  return {
    sePuede: !motivo,
    ...(motivo ? { motivo } : {}),
    maximo: ESCALAR_MAXIMO,
    desdeVideoSubido: Boolean(stat(path.join(TEMP, slug, 'referencia', 'adn-base.json'))),
    costo: motivo ? { disponible: false } : await costoDeUnaVariacion(slug),
    variaciones,
    // lo que cambia en cada una de las próximas (la numeración sigue después de las que ya hiciste)
    ejes: Array.from({ length: ESCALAR_MAXIMO }, (_, k) => ejeDeVariacion((Number(escalado.variaciones) || 0) + k + 1)),
  };
}
