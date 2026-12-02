// EL CEREBRO DE COPY (2026-12-02, encargo E9 de AG-copy). Todavía NO está conectado a ninguna pantalla: imágenes,
// landings y embudo lo conectarán cada una en su rama (ver contexto/copy.md).
//
//   normalizarEntrada(crudo)                 → { entrada, faltan }            (contrato.js)
//   textoTarea(entrada, carpeta)             → el texto de tarea-copy.md con sus marcas llenas
//   simularCopy(entrada)                     → la salida de MODO PRUEBA, armada con la investigación (sin IA)
//   escribirCopy({ entrada, lote, rel })     → corre la tarea (o la simula) y devuelve { ok, salida, errores, avisos }
//   revisarSalida(salida, entrada)           → el detector (detector.js)
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { RAIZ } from '../rutas.js';
import { textoClaude, prohibidasComunes } from '../claude.js';
import { segmentoValido } from '../archivos.js';
import { modoPrueba } from '../procesos.js';
import { LIMITES, bloqueOferta, llevaOferta, normalizarEntrada } from './contrato.js';
import { revisarSalida } from './detector.js';

export * from './contrato.js';
export { revisarSalida, revisarOpcion, TIEMPO } from './detector.js';

const EXPLICADO = {
  imagen: 'anuncios de imagen (gancho + propuesta de valor sobre la imagen)',
  landing: 'una sección de la landing (título + subtítulo de la sección)',
  embudo: 'un mensaje del embudo de WhatsApp (primera línea + cuerpo corto)',
  gancho: 'ganchos de video (lo que se dice en los primeros 3 segundos + texto en pantalla)',
};

/** El texto de la tarea con sus marcas llenas. `carpeta` es relativa a la raíz (p. ej. temp/<lote>/app/copy). */
export function textoTarea(entrada, carpeta) {
  const lim = LIMITES[entrada.destino];
  const oferta = llevaOferta(entrada)
    ? `9. **Oferta fija:** en \`bloque_oferta\` escribe exactamente «${bloqueOferta(entrada.oferta)}» (con el precio real). Va resaltado sin exagerar; no inventes descuentos, unidades de regalo ni urgencias que no estén en la oferta.`
    : '9. Este destino no lleva el bloque de oferta: `bloque_oferta` es null.';
  return textoClaude('tarea-copy', {
    carpeta,
    destino: entrada.destino,
    destino_explicado: EXPLICADO[entrada.destino],
    seccion: entrada.seccion ? ` · sección «${entrada.seccion}»` : '',
    cantidad: entrada.cantidad,
    pais: entrada.pais,
    entrada: JSON.stringify(entrada, null, 2),
    oferta,
    limites: `Título: máximo ${lim.titulo.palabras} palabras (${lim.titulo.letras} letras). Subtítulo: ${lim.subtitulo.min ? `de ${lim.subtitulo.min} a ` : 'hasta '}${lim.subtitulo.palabras} palabras. Palabras que entienda cualquier persona del país.`,
  });
}

// ---------------------------------------------------------------- modo prueba (sin IA, sin cobro)

const ANGULOS_SIM = ['resultado', 'emocion', 'mecanismo', 'oferta', 'segmento', 'urgencia'];
const mayus = (s) => s.toLocaleUpperCase('es');
const recortar = (s, n) => s.split(/\s+/).slice(0, n).join(' ').replace(/[.,;:]+$/, '');
const sinPregunta = (s) => String(s || '').replace(/[¿?]/g, '').trim();

/**
 * Una salida simulada pero no genérica: cada opción sale de un hallazgo real de la entrada (lo cita), nombra la zona y
 * el resultado del producto y lleva el tiempo. Sirve para probar el camino completo sin IA.
 */
export function simularCopy(entrada) {
  const { producto: p, investigacion: { hallazgos } } = entrada;
  const deseos = hallazgos.filter((h) => h.tipo === 'deseo');
  const base = hallazgos.filter((h) => h.tipo !== 'objecion');
  const tiempo = p.tiempo || 'en 4 semanas';
  const enTiempo = /^en /i.test(tiempo) ? tiempo : `en ${tiempo}`;
  const resultado = p.resultado || p.zona || p.nombre;
  const zona = p.zona || p.nombre;
  const opciones = Array.from({ length: entrada.cantidad }, (_, i) => {
    const h = base[i % base.length];
    const s = deseos[i % (deseos.length || 1)] || h;
    const deseo = recortar(sinPregunta(s.texto).toLocaleLowerCase('es'), 9);
    const sufijo = ['', 'otra vez', 'de verdad', 'como antes', 'paso a paso', 'en casa'][i % 6] + (i >= 6 ? ` · ${Math.floor(i / 6) + 1}` : '');
    const gancho = entrada.destino === 'gancho'
      ? recortar(`${deseo[0].toLocaleUpperCase('es')}${deseo.slice(1)} ${enTiempo} ${sufijo}`.trim(), LIMITES.gancho.titulo.palabras)
      : entrada.destino === 'imagen'
      ? mayus(recortar(`${zona} ${['firmes', 'que se notan', 'de vuelta', 'con forma', 'levantados', 'como antes'][i % 6]}`, 5)) + (i >= 6 ? ` ${Math.floor(i / 6) + 1}` : '')
      : recortar(`${resultado[0].toLocaleUpperCase('es')}${resultado.slice(1)} ${enTiempo} ${sufijo}`.trim(), LIMITES[entrada.destino].titulo.palabras);
    const subtitulo = entrada.destino === 'gancho' ? recortar(`${zona} ${enTiempo}`, 8)
      : recortar(`${resultado} ${enTiempo} para ${deseo}`, LIMITES[entrada.destino].subtitulo.palabras);
    return {
      id: `C${i + 1}`,
      titulo: gancho,
      subtitulo,
      angulo: ANGULOS_SIM[i % ANGULOS_SIM.length],
      deseo,
      tiempo,
      respaldo: { hallazgos: [...new Set([h.id, s.id])], explicacion: `(simulado) sale de «${recortar(h.texto, 12)}»` },
      instruccion_visual: {
        quien: `una persona del avatar en ${entrada.pais}`,
        que_se_ve: `${resultado} en ${zona}, el cambio ${enTiempo}`,
        donde: 'su casa, frente al espejo',
        emocion: 'orgullo y alivio',
        texto: `(simulado) Muestra ${resultado} en ${zona} ${enTiempo}, para ${deseo}.`,
      },
    };
  });
  return { destino: entrada.destino, mecanismo: p.mecanismo || `(simulado) ${resultado}`, bloque_oferta: llevaOferta(entrada) ? bloqueOferta(entrada.oferta) : null, opciones };
}

// ---------------------------------------------------------------- correr la tarea

/**
 * Escribe el copy de una entrada en temp/<lote>/<rel>/salida.json. En MODO PRUEBA no llama a ninguna IA: usa
 * simularCopy. Si faltan datos, no corre nada y devuelve { ok:false, faltan }.
 */
export async function escribirCopy({ entrada: crudo, lote, rel = 'app/copy', lanzar = null }) {
  const { entrada, faltan } = normalizarEntrada(crudo);
  if (faltan.length) return { ok: false, faltan, errores: faltan.map((f) => `falta ${f}`), avisos: [] };
  if (!segmentoValido(lote) || !/^[\w-]+(\/[\w-]+)*$/.test(rel)) throw new Error('escribirCopy: lote o carpeta inválidos');
  const carpetaRel = `temp/${lote}/${rel}`;
  const carpeta = path.join(RAIZ, carpetaRel);
  fs.mkdirSync(carpeta, { recursive: true });
  const archivo = path.join(carpeta, 'salida.json');
  fs.rmSync(archivo, { force: true }); // nunca se revisa ni se devuelve el copy de una vuelta anterior
  fs.writeFileSync(path.join(carpeta, 'entrada.json'), JSON.stringify(entrada, null, 2));
  const leer = () => { try { return JSON.parse(fs.readFileSync(archivo, 'utf8')); } catch { return null; } };
  const verificar = async () => {
    const r = revisarSalida(leer(), entrada);
    return { ok: r.ok || !!r.bloqueado, errores: r.errores, final: !!r.bloqueado };
  };
  if (modoPrueba() && !lanzar) fs.writeFileSync(archivo, JSON.stringify(simularCopy(entrada), null, 2));
  else {
    const lanzarSesion = lanzar || (await import('../motor-ia.js')).lanzarSesion;
    const r = await lanzarSesion({
      tipo: 'copy', cwd: RAIZ, uuid: crypto.randomUUID(), prompt: textoTarea(entrada, carpetaRel),
      herramientas: ['Read', 'Write', 'Edit', 'Glob', 'Grep'],
      permitidas: [`Read(./${carpetaRel}/**)`, 'Read(./.claude/skills/anuncios-imagen-ads/estructuras/**)', 'Glob', 'Grep', `Write(./${carpetaRel}/salida.json)`, `Edit(./${carpetaRel}/salida.json)`],
      prohibidas: prohibidasComunes({ terminal: false }),
      maxTurnos: 20, timeoutMs: 10 * 60000, silencioMs: 4 * 60000, correcciones: 2, verificar,
    });
    if (!r?.ok && !leer()) return { ok: false, errores: [r?.error || 'La IA no escribió el copy.'], avisos: [] };
  }
  const salida = leer();
  const revision = revisarSalida(salida, entrada);
  return { ok: revision.ok, bloqueado: !!revision.bloqueado, salida, errores: revision.errores, avisos: revision.avisos };
}
