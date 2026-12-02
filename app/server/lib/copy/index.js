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
import { LIMITES, bloqueOferta, llevaOferta, normalizarEntrada, frasesParaResena, conFaltaDato } from './contrato.js';
import { revisarSalida } from './detector.js';

export * from './contrato.js';
export { revisarSalida, revisarOpcion, TIEMPO } from './detector.js';

/** La guía maestra de landing del usuario (8 deseos básicos, lenguaje del cliente, fluidez, congruencia con el anuncio). */
export const GUIA = 'mis_archivos/guia-maestra-landing-joaquin-buelvas.html';

const EXPLICADO = {
  imagen: 'imágenes de pauta en Meta (gancho + propuesta de valor sobre la imagen; cada título nace de un punto de dolor y va directo al ángulo de la campaña)',
  imagen_landing: 'las imágenes de la landing (cada una trabaja beneficio principal + tiempo de transformación + deseo central del avatar)',
  resena: 'reseñas de la landing escritas con frases reales de clientes (nunca inventadas)',
  landing: 'una sección de la landing (título con propuesta de valor + deseo del avatar y lo más destacado en **negrita**, + subtítulo)',
  embudo: 'un mensaje del embudo de WhatsApp (primera línea + cuerpo corto)',
  gancho: 'ganchos de video (lo que se dice en los primeros 3 segundos + texto en pantalla)',
};

// Las reglas del usuario de 2026-12-02 por destino (mandan sobre las anteriores). Detalle en metodo-copy-usuario.md.
const REGLAS_DESTINO = {
  imagen: '**Regla 1 (pauta de Meta):** cada título nace de UN punto de dolor específico de la investigación (cítalo, un D, en `respaldo.hallazgos`, y que se note en el título o el subtítulo) y va directo al ángulo de la campaña. El título ARRANCA con ese dolor o su enemigo, aterrizado (como «NO ES GRASA. ES AGUA»). La imagen muestra el momento del dolor o de la emoción (no el producto solo, nunca antes y después). Prohibidos los títulos genéricos: si el título serviría para cualquier producto, descártalo.',
  imagen_landing: '**Regla 2 (imágenes de la landing):** cada imagen trabaja el beneficio principal, el tiempo de transformación y el deseo central del avatar (`deseo_central` de la entrada). El título dice el beneficio, el subtítulo el tiempo y el deseo central. No lleva oferta.',
  landing: '**Regla 3 (títulos de la landing):** cada título arranca con beneficio principal + tiempo de transformación + deseo, como propuesta de valor con un deseo del avatar, y marca en **negrita** (con `**…**` dentro de `titulo`) solo lo más destacado, nunca el título entero. El hero repite la misma promesa del anuncio que trajo a la persona (`promesa_anuncio` si viene).',
  resena: '**Regla 4 (reseñas):** cada reseña (`titulo`) usa PALABRA POR PALABRA una frase real de cliente (un F «respaldado» con fuente de Reddit, Amazon, TikTok, eBay o similar) y la cita en `respaldo.hallazgos`. Habla ella, en primera persona, como lo escribió. Puedes recortar lo que sobra alrededor, nunca cambiarla, juntar dos ni inventar una. `subtitulo`: de dónde sale («Comentario en TikTok», «Reseña en Amazon»), sin nombres inventados. Si no hay frases reales, responde BLOQUEADO.',
  embudo: 'WhatsApp: habla como asesora, de tú, corto, con las palabras del cliente. Afirmativo; la única pregunta permitida es la de cierre (ciudad, dirección, cuántas unidades), y solo en el paso de cierre.',
  gancho: 'Gancho de video: lo que se dice en los primeros 3 segundos nace de un dolor o un deseo de la investigación, con sus palabras.',
};

/** El texto de la tarea con sus marcas llenas. `carpeta` es relativa a la raíz (p. ej. temp/<lote>/app/copy). */
export function textoTarea(entrada, carpeta) {
  const lim = LIMITES[entrada.destino];
  const oferta = llevaOferta(entrada)
    ? `9. **Oferta fija:** en \`bloque_oferta\` escribe exactamente «${bloqueOferta(entrada.oferta, { conFaltaDato: conFaltaDato(entrada) })}» (con el precio real; si no hay precio, la marca de falta dato). Va resaltado sin exagerar; no inventes descuentos, unidades de regalo ni urgencias que no estén en la oferta.`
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
    reglas_destino: REGLAS_DESTINO[entrada.destino] || '',
    angulo_campana: entrada.angulo_campana ? `- **Ángulo de la campaña: «${entrada.angulo_campana}».** Todas las opciones van directo a ese ángulo (\`angulo\` = «${entrada.angulo_campana}»); lo que varía es el dolor del que nace cada una.` : '',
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
  const { producto: p, investigacion: { hallazgos }, destino } = entrada;
  const deseos = hallazgos.filter((h) => h.tipo === 'deseo');
  const dolores = hallazgos.filter((h) => h.tipo === 'dolor');
  const frases = frasesParaResena(hallazgos);
  const base = destino === 'imagen' && dolores.length ? dolores : destino === 'resena' && frases.length ? frases : hallazgos.filter((h) => h.tipo !== 'objecion');
  const tiempo = p.tiempo || 'en 4 semanas';
  const enTiempo = /^en /i.test(tiempo) ? tiempo : `en ${tiempo}`;
  const resultado = p.resultado || p.zona || p.nombre;
  const zona = p.zona || p.nombre;
  const central = entrada.deseo_central || deseos[0]?.texto || resultado;
  const cap = (x) => `${x[0].toLocaleUpperCase('es')}${x.slice(1)}`;
  const negrita = (t) => { const w = t.split(' '); const n = Math.max(1, Math.ceil(w.length / 2) - 1); return `**${w.slice(0, n).join(' ')}** ${w.slice(n).join(' ')}`; };
  const opciones = Array.from({ length: entrada.cantidad }, (_, i) => {
    const h = base[i % base.length];
    const s = destino === 'imagen_landing' ? { id: deseos[0]?.id || h.id, texto: central } : deseos[i % (deseos.length || 1)] || h;
    const deseo = recortar(sinPregunta(destino === 'resena' ? h.texto : s.texto).toLocaleLowerCase('es'), 9);
    const sufijo = ['', 'otra vez', 'de verdad', 'como antes', 'paso a paso', 'en casa'][i % 6] + (i >= 6 ? ` · ${Math.floor(i / 6) + 1}` : '');
    let titulo, subtitulo;
    if (destino === 'gancho') {
      titulo = recortar(`${cap(deseo)} ${enTiempo} ${sufijo}`.trim(), LIMITES.gancho.titulo.palabras);
      subtitulo = recortar(`${zona} ${enTiempo}`, 8);
    } else if (destino === 'imagen') {
      titulo = mayus(recortar(`${zona} ${['firmes', 'que se notan', 'de vuelta', 'con forma', 'levantados', 'como antes'][i % 6]}`, 5)) + (i >= 6 ? ` ${Math.floor(i / 6) + 1}` : '');
      subtitulo = recortar(`${cap(enTiempo)} para ${deseo}`, LIMITES.imagen.subtitulo.palabras);
    } else if (destino === 'resena') {
      titulo = h.texto;
      subtitulo = `Comentario real · ${recortar(h.fuente, 6)}`;
    } else if (destino === 'imagen_landing') {
      titulo = recortar(`${cap(resultado)} ${sufijo}`.trim(), LIMITES.imagen_landing.titulo.palabras);
      subtitulo = recortar(`${cap(enTiempo)} para ${deseo}`, LIMITES.imagen_landing.subtitulo.palabras);
    } else {
      const lim = LIMITES[destino];
      titulo = recortar(`${cap(resultado)} ${enTiempo} ${sufijo}`.trim(), lim.titulo.palabras);
      if (destino === 'landing') titulo = negrita(titulo);
      subtitulo = recortar(`${resultado} ${enTiempo} para ${deseo}`, lim.subtitulo.palabras);
    }
    return {
      id: `C${i + 1}`,
      titulo,
      subtitulo,
      angulo: entrada.angulo_campana || ANGULOS_SIM[i % ANGULOS_SIM.length],
      deseo,
      tiempo,
      respaldo: { hallazgos: [...new Set([h.id, s.id])], explicacion: `(simulado) sale de «${recortar(h.texto, 12)}»` },
      instruccion_visual: {
        quien: `una persona del avatar en ${entrada.pais}`,
        que_se_ve: destino === 'resena' ? `${resultado}, como lo cuenta: «${recortar(h.texto, 12)}»` : `${resultado} en ${zona}, el cambio ${enTiempo}${destino === 'imagen' ? `, sin «${recortar(h.texto, 10)}»` : ''}`,
        donde: 'su casa, frente al espejo',
        emocion: 'orgullo y alivio',
        texto: `(simulado) Muestra ${resultado} en ${zona} ${enTiempo}, para ${deseo}.`,
      },
    };
  });
  return { destino, mecanismo: p.mecanismo || `(simulado) ${resultado}`, bloque_oferta: llevaOferta(entrada) ? bloqueOferta(entrada.oferta, { conFaltaDato: conFaltaDato(entrada) }) : null, opciones };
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
      permitidas: [`Read(./${carpetaRel}/**)`, 'Read(./.claude/skills/anuncios-imagen-ads/estructuras/**)', `Read(./${GUIA})`, 'Glob', 'Grep', `Write(./${carpetaRel}/salida.json)`, `Edit(./${carpetaRel}/salida.json)`],
      prohibidas: prohibidasComunes({ terminal: false }),
      maxTurnos: 20, timeoutMs: 10 * 60000, silencioMs: 4 * 60000, correcciones: 2, verificar,
    });
    if (!r?.ok && !leer()) return { ok: false, errores: [r?.error || 'La IA no escribió el copy.'], avisos: [] };
  }
  const salida = leer();
  const revision = revisarSalida(salida, entrada);
  return { ok: revision.ok, bloqueado: !!revision.bloqueado, salida, errores: revision.errores, avisos: revision.avisos };
}
