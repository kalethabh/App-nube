// Un "claude" falso para probar la app SIN gastar el plan de nadie: imita la salida stream-json de Claude Code
// (system/init, mensajes con herramientas, parciales, result, rate_limit_event) y escribe los archivos de cada tarea.
//
//   ANUNCIOS_CLAUDE_BIN=app/server/claude/pruebas/claude-falso.js   la app lo lanza en vez del claude de verdad
//
// Que hace, segun FALSO_MODO (o FALSO_CONFIG = un .json { "ficha": "ok", "guion": "mal", "cambios": "ok" } que se lee
// en cada sesion, para cambiarlo sin reiniciar la app):
//   ok            escribe lo que pide la tarea y termina bien
//   mal           la primera vez deja guion.json/ficha.json incompleto; cuando la app le pide corregir, lo arregla
//   mal-siempre   nunca lo arregla
//   limite        "You've hit your session limit" (con rate_limit_event rechazado)
//   sin-sesion    "Not logged in · Please run /login"
//   bloqueo       escribe app/bloqueo.json y responde BLOQUEADO
//   cuelga        despues del init no dice nada mas
//   muere         se cierra con codigo 1 despues del init
//   en-uso        con --session-id dice "already in use" (la app tiene que pasar a --resume)
//   sin-conversacion  con --resume dice "No conversation found" (la app tiene que pasar a --session-id)
//   cambios-roto  en cambios rompe el manifiesto y termina con error (la app tiene que devolver el guion de antes)
// FALSO_PAUSA=ms entre eventos. FALSO_ARGS=archivo: anota ahi los argumentos y las variables ANTHROPIC_*/CLAUDE_*
// que le llegaron (solo los nombres), para revisar que la app los mande bien.
//
// La tarea "guion" toma como base el manifiesto de temp/befen-regulador-apetito (solo para probar el circuito: un
// anuncio de verdad lo escribe Claude desde cero). Nunca llama a nadie.
//
// EL REPARTO. Este es el unico que se apunta con ANUNCIOS_CLAUDE_BIN: con el primer mensaje mira la TAREA y la
// familia del anuncio (su app/brief.json) y, si hay un falso propio para esa tarea, se lo pasa tal cual (mismos
// argumentos, el mismo stdin y su stdout) con FALSO_DESPACHADO=1, asi ese falso puede devolverle lo que no conoce:
//   guion, cambios (los 12 estilos y la continuidad)        claude-falso-estilos.js   (FALSO_MODO=ok|mal; los demas
//                                                           modos de arriba los hace este)
//   continuidad-imagenes / -pares / -cadena                 claude-falso-continuidad.js (FALSO_CONT=imagenes:rehacer,…)
//   rehacer (el editor)                                     claude-falso-rehacer.js
//   musical e historia musical (tomas, revision, letra)     claude-falso-cantados.js  (FALSO_REVISION=uno)
//   podcast y entrevista (revisar-imagenes, -clips, rechazo) claude-falso-hablado.js  (FALSO_HABLADO=ok|mal|limite)
//   UGC (revisar-persona, revisar-clips, rechazo)           claude-falso-ugc.js       (FALSO_UGC_CONFIG=<.json>)
//   voz en off y continuidad (revisar las imagenes), objeto parlante (rechazo, revisar-clips)
//                                                           claude-falso-compartidas.js (FALSO_REVISION=uno)
//   anuncios de imagen (imagen-ads-estrategia, -prompts, -revision, -ajuste)
//                                                           claude-falso-imagen-ads.js (FALSO_IMAGEN_ADS=ok|mal|bloqueo|limite)
// La ficha y lo que no tiene falso propio lo hace este.
import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..', '..');
const args = process.argv.slice(2);
const val = (flag) => {
  const i = args.indexOf(flag);
  return i >= 0 ? args[i + 1] : null;
};

if (process.env.FALSO_ARGS) {
  const env = Object.keys(process.env).filter((k) => /^(ANTHROPIC_|CLAUDE_|CLAUDECODE$|KIE_|ELEVENLABS_)/i.test(k));
  fs.appendFileSync(process.env.FALSO_ARGS, JSON.stringify({ args, cwd: process.cwd(), env }) + '\n');
}

if (args[0] === '--version') {
  console.log('2.1.288 (Claude Code)');
  process.exit(0);
}
if (args[0] === 'auth' && args[1] === 'status') {
  const a = process.env.FALSO_AUTH || 'ok';
  console.log(JSON.stringify(a === 'ok' ? { loggedIn: true, authMethod: 'claude.ai', subscriptionType: 'max', email: 'alumno@ejemplo.com' } : a === 'api' ? { loggedIn: true, authMethod: 'api_key' } : { loggedIn: false, authMethod: 'none' }, null, 2));
  process.exit(a === 'ok' || a === 'api' ? 0 : 1);
}

const sesion = val('--resume') || val('--session-id') || '00000000-0000-0000-0000-000000000000';
const pausa = Number(process.env.FALSO_PAUSA) || 5;
const dormir = (ms) => new Promise((r) => setTimeout(r, ms));
const emitir = (o) => process.stdout.write(JSON.stringify({ session_id: sesion, ...o }) + '\n');
let id = 0;
const usar = async (name, input) => {
  const tid = `toolu_${++id}`;
  emitir({ type: 'assistant', message: { role: 'assistant', content: [{ type: 'tool_use', id: tid, name, input }] } });
  await dormir(pausa);
  emitir({ type: 'user', message: { role: 'user', content: [{ type: 'tool_result', tool_use_id: tid, content: 'ok' }] } });
  await dormir(pausa);
};
// la misma herramienta, primero como parciales (asi la app puede decir que hace antes de que termine)
const usarConParciales = async (name, input) => {
  const json = JSON.stringify(input);
  emitir({ type: 'stream_event', event: { type: 'content_block_start', index: 1, content_block: { type: 'tool_use', id: `toolu_p${id}`, name, input: {} } } });
  for (let i = 0; i < json.length; i += 40) emitir({ type: 'stream_event', event: { type: 'content_block_delta', index: 1, delta: { type: 'input_json_delta', partial_json: json.slice(i, i + 40) } } });
  emitir({ type: 'stream_event', event: { type: 'content_block_stop', index: 1 } });
  await usar(name, input);
};
const resultado = (extra = {}) => emitir({ type: 'result', subtype: 'success', is_error: false, result: 'LISTO', num_turns: 4, total_cost_usd: 0.31, duration_ms: 1234, usage: { input_tokens: 1200, output_tokens: 800, cache_read_input_tokens: 30000 }, permission_denials: [], ...extra });

function modo(tarea) {
  let m = process.env.FALSO_MODO || 'ok';
  if (process.env.FALSO_CONFIG) {
    try {
      const c = JSON.parse(fs.readFileSync(process.env.FALSO_CONFIG, 'utf8'));
      m = c[tarea] || c.todo || m;
    } catch {
      /* sin archivo: el de siempre */
    }
  }
  return m;
}

const escribir = (rel, datos) => {
  const abs = path.join(RAIZ, rel);
  fs.mkdirSync(path.dirname(abs), { recursive: true });
  fs.writeFileSync(abs, typeof datos === 'string' ? datos : JSON.stringify(datos, null, 2) + '\n', 'utf8');
};

// ---------------------------------------------------------------- las tareas

async function ficha(texto, m, intento) {
  const carpeta = texto.match(/Carpeta del producto: (\S+)/)?.[1];
  await usar('Read', { file_path: path.join(RAIZ, carpeta, 'producto.json') });
  if (fs.existsSync(path.join(RAIZ, carpeta, 'pagina.txt'))) await usar('Read', { file_path: path.join(RAIZ, carpeta, 'pagina.txt') });
  for (const f of fs.existsSync(path.join(RAIZ, carpeta, 'fotos')) ? fs.readdirSync(path.join(RAIZ, carpeta, 'fotos')) : []) await usar('Read', { file_path: path.join(RAIZ, carpeta, 'fotos', f) });
  const p = JSON.parse(fs.readFileSync(path.join(RAIZ, carpeta, 'producto.json'), 'utf8'));
  const ficha = {
    nombre: p.nombre || 'Producto de muestra',
    queEs: 'Un producto de muestra para probar la app',
    tipo: p.tipo || 'fisico',
    beneficios: ['Beneficio uno', 'Beneficio dos'],
    publico: 'Mujeres de 30 a 45',
    dolor: 'El antojo de la noche',
    oferta: '',
    comoCompra: 'Pago contra entrega',
    idioma: 'es',
    mercado: 'LatAm',
    deducido: ['publico', 'dolor', 'mercado'],
    falta: [{ campo: 'oferta', pregunta: '¿Cuánto cuesta y tienes alguna oferta?' }, { campo: 'prueba', pregunta: '¿Tienes reseñas reales?' }, { campo: 'comoSeUsa', pregunta: '¿Cómo se toma?' }, { campo: 'garantia', pregunta: '¿Tiene garantía?' }],
  };
  if ((m === 'mal' && intento === 1) || m === 'mal-siempre') delete ficha.queEs;
  await usarConParciales('Write', { file_path: path.join(RAIZ, carpeta, 'ficha.json'), content: JSON.stringify(ficha) });
  escribir(path.join(carpeta, 'ficha.json'), ficha);
}

function manifiestoDePrueba(slug) {
  const m = JSON.parse(fs.readFileSync(path.join(RAIZ, 'temp', 'befen-regulador-apetito', 'manifiesto.json'), 'utf8'));
  const foto = fs.readdirSync(path.join(RAIZ, 'temp', slug)).find((n) => /^producto\.(jpg|jpeg|png|webp)$/i.test(n));
  const ref = m.referencias.find((r) => r.tipo === 'producto');
  if (foto) ref.archivo = foto;
  else {
    m.referencias = m.referencias.filter((r) => r.tipo !== 'producto');
    for (const t of [...m.tomas, ...m.broll]) t.referencias = (t.referencias || []).filter((x) => x !== ref.id);
  }
  return m;
}

async function guion(texto, m, intento) {
  const slug = texto.match(/Carpeta del anuncio: temp\/(\S+)/)?.[1];
  await usar('Read', { file_path: path.join(RAIZ, '.claude', 'skills', 'anuncios-claymation', 'SKILL.md') });
  const foto = fs.readdirSync(path.join(RAIZ, 'temp', slug)).find((n) => /^producto\./.test(n));
  if (foto) await usar('Read', { file_path: path.join(RAIZ, 'temp', slug, foto) });
  if (m === 'bloqueo') {
    escribir(`temp/${slug}/app/bloqueo.json`, { motivo: 'No sé en qué país vendes y la skill no lo puede inventar.', faltan: ['El país donde vendes'] });
    await usar('Write', { file_path: path.join(RAIZ, 'temp', slug, 'app', 'bloqueo.json') });
    return 'BLOQUEADO';
  }
  const man = manifiestoDePrueba(slug);
  // «Tus videos e imágenes» (2026-11-19): si el usuario subió material, la imagen va como la imagen exacta de la toma 1
  // y el video como la escena del primer B-roll (sin generar ni pagar)
  const material = (() => {
    try {
      return JSON.parse(fs.readFileSync(path.join(RAIZ, 'temp', slug, 'material', 'material.json'), 'utf8'));
    } catch {
      return [];
    }
  })();
  const img = material.find((x) => x.tipo === 'imagen');
  const vid = material.find((x) => x.tipo === 'video');
  if (img && man.tomas[0]) man.tomas[0].imagen_propia = `temp/${slug}/material/${img.archivo}`;
  if (vid && man.broll?.[0]) man.broll[0].desde_biblioteca = `temp/${slug}/material/${vid.archivo}`;
  await usarConParciales('Write', { file_path: path.join(RAIZ, 'temp', slug, 'manifiesto.json'), content: JSON.stringify(man).slice(0, 2000) });
  escribir(`temp/${slug}/manifiesto.json`, man);
  const trans = JSON.parse(fs.readFileSync(path.join(RAIZ, 'temp', 'befen-regulador-apetito', 'transiciones.json'), 'utf8'));
  delete trans._nota;
  escribir(`temp/${slug}/transiciones.json`, trans);
  await usar('Write', { file_path: path.join(RAIZ, 'temp', slug, 'transiciones.json') });
  await usar('PowerShell', { command: `node produccion/validar-manifiesto.js temp/${slug}/manifiesto.json` });
  const g = {
    titulo: 'Campana del hambre (prueba)',
    idioma: 'es',
    mercado: 'LatAm',
    duracionEstimada: 40,
    de_que_va: 'Una campana adentro del estómago que no deja de sonar.',
    partes: man.tomas.map((t, i) => ({ n: t.n, momento: i === 0 ? 'gancho' : 'historia', dice: i === 2 ? `${t.linea} ` : t.linea, se_ve: 'Una escena de plastilina' })),
    decisiones: ['Elegí el ángulo principal de la skill.'],
  };
  if ((m === 'mal' && intento === 1) || m === 'mal-siempre') delete g.partes[0].dice;
  escribir(`temp/${slug}/app/guion.json`, g);
  await usar('Write', { file_path: path.join(RAIZ, 'temp', slug, 'app', 'guion.json') });
  return 'LISTO';
}

async function cambios(texto, m) {
  const slug = texto.match(/Carpeta del anuncio: temp\/(\S+)/)?.[1];
  const pedido = texto.match(/«([\s\S]*?)»/)?.[1] || '';
  await usar('Read', { file_path: path.join(RAIZ, 'temp', slug, 'manifiesto.json') });
  if (m === 'cambios-roto') {
    escribir(`temp/${slug}/manifiesto.json`, '{ "esto": "quedo a medias"');
    return 'ROTO';
  }
  const man = JSON.parse(fs.readFileSync(path.join(RAIZ, 'temp', slug, 'manifiesto.json'), 'utf8'));
  man.tomas[0].prompt_video = `${man.tomas[0].prompt_video}\nKeep the camera still.`;
  escribir(`temp/${slug}/manifiesto.json`, man);
  await usar('Edit', { file_path: path.join(RAIZ, 'temp', slug, 'manifiesto.json') });
  const g = JSON.parse(fs.readFileSync(path.join(RAIZ, 'temp', slug, 'app', 'guion.json'), 'utf8'));
  g.cambios_hechos = [`Hice lo que pediste: ${pedido.slice(0, 80)}`];
  escribir(`temp/${slug}/app/guion.json`, g);
  await usar('Write', { file_path: path.join(RAIZ, 'temp', slug, 'app', 'guion.json') });
  return 'LISTO';
}

// ---------------------------------------------------------------- la sesion

const tareaDe = (t) => (/TAREA: ficha/.test(t) ? 'ficha' : /TAREA: guion/.test(t) ? 'guion' : /TAREA: cambios/.test(t) ? 'cambios' : /TAREA: revision/.test(t) ? 'revision' : 'otra');
let tareaActual = null;
let textoTarea = ''; // el primer mensaje: el de la tarea (los siguientes son correcciones)
let intento = 0;
let iniciado = false;

async function alMensaje(texto) {
  intento++;
  if (!tareaActual) {
    tareaActual = tareaDe(texto);
    textoTarea = texto;
  }
  const m = modo(tareaActual);
  if (m === 'en-uso' && val('--session-id')) {
    process.stderr.write(`Error: Session ID ${sesion} is already in use.\n`);
    process.exit(1);
  }
  if (m === 'sin-conversacion' && val('--resume')) {
    process.stderr.write(`No conversation found with session ID: ${sesion}\n`);
    process.exit(1);
  }
  if (!iniciado) {
    iniciado = true;
    emitir({ type: 'system', subtype: 'init', cwd: process.cwd(), tools: String(val('--tools') || '').split(',').filter(Boolean), model: 'claude-falso', permissionMode: val('--permission-mode'), apiKeySource: process.env.FALSO_CLAVE || 'none', claude_code_version: '2.1.288', mcp_servers: [] });
  } else emitir({ type: 'system', subtype: 'init', cwd: process.cwd(), tools: [], model: 'claude-falso' });
  await dormir(pausa);
  if (m === 'cuelga') return;
  if (m === 'muere') {
    process.stderr.write('algo se rompio adentro\n');
    process.exit(1);
  }
  if (m === 'limite') {
    emitir({ type: 'rate_limit_event', rate_limit_info: { status: 'rejected', resetsAt: Math.floor(Date.now() / 1000) + 3600, rateLimitType: 'five_hour' } });
    emitir({ type: 'assistant', error: 'rate_limit', message: { role: 'assistant', content: [{ type: 'text', text: "You've hit your session limit · resets 3pm" }] } });
    return emitir({ type: 'result', subtype: 'success', is_error: true, result: "You've hit your session limit · resets 3pm", num_turns: 1, total_cost_usd: 0 });
  }
  if (m === 'sin-sesion') {
    emitir({ type: 'assistant', error: 'authentication_failed', message: { role: 'assistant', content: [{ type: 'text', text: 'Not logged in · Please run /login' }] } });
    return emitir({ type: 'result', subtype: 'success', is_error: true, result: 'Not logged in · Please run /login', num_turns: 0 });
  }
  let r = 'LISTO';
  // «regenerar una línea» (el ícono ✨ de «Editar a mano»): escribe otra versión de esa parte
  const linea = /TAREA: regenerar una l[ií]nea/.test(textoTarea) ? /Escribe (temp\/\S+\.json) con este JSON/.exec(textoTarea) : null;
  if (linea) {
    const n = (/Reescribe SOLO lo que se dice en la parte (\d+)/.exec(textoTarea) || [])[1] || '?';
    const nueva = /Escribe lo que se dice en una parte NUEVA/.test(textoTarea);
    fs.writeFileSync(path.join(RAIZ, linea[1]), JSON.stringify({ dice: nueva ? 'Una parte nueva de prueba, escrita por la IA.' : `Otra versión de prueba de la parte ${n}, escrita por la IA.` }));
    return resultado({ result: 'LISTO' });
  }
  // (2026-11-21h) una imagen que el filtro rechazó: la misma descripción sin la palabra que frena (SIM-PROHIBIDO)
  const rechazo = /TAREA: reescribir la descripción de una imagen/.test(textoTarea) ? /Escribe (temp\/\S+\.json) con este JSON/.exec(textoTarea) : null;
  if (rechazo) {
    const antes = (/La descripción que rechazó:\n<<<\n([\s\S]*?)\n>>>/.exec(textoTarea) || [])[1] || 'A calm clay scene in a kitchen.';
    fs.writeFileSync(path.join(RAIZ, rechazo[1]), JSON.stringify({ prompt: antes.replace(/\s*\bSIM-PROHIBIDO\b\s*/g, ' ').trim(), motivo: 'Saqué la palabra que frenaba al filtro; la escena es la misma.' }));
    return resultado({ result: 'LISTO' });
  }
  // (2026-11-21h) un anuncio de imagen que el filtro rechazó: el mismo anuncio sin la palabra que frena
  const rechazoAd = /TAREA: imagen de anuncio rechazada/.test(textoTarea) ? /Edita (temp\/\S+\.json)/.exec(textoTarea) : null;
  if (rechazoAd) {
    const ruta = path.join(RAIZ, rechazoAd[1]);
    fs.writeFileSync(ruta, fs.readFileSync(ruta, 'utf8').replace(/\s*\bSIM-PROHIBIDO\b/g, '').replace('Variation ', 'A calm, friendly scene. Variation '));
    return resultado({ result: 'LISTO' });
  }
  // (2026-11-24) el análisis de una landing clonada
  const analisisLanding = /TAREA: análisis de landing/.test(textoTarea) ? /Escribe (temp\/\S+\/analisis\.json) con este JSON/.exec(textoTarea) : null;
  if (analisisLanding) {
    // (2026-12-01) una PLANTILLA propia: además, lo que enseña (fórmulas, estilo y estrategias)
    const aprende = /dio esta página como PLANTILLA/.test(textoTarea) ? { estilo: { tono: 'Cercano y directo', persona: 'Tú', titulares: 'Cortos, con número', frases: 'Cortas', recursos: ['preguntas'] }, vocabulario: ['sin pastillas', ...(/TEXTO-DESDE-DATOS/.test(textoTarea) ? ['DATOS-LEIDOS'] : [])], estrategias: [`Para enganchar, promete el resultado con un plazo (${(/Los textos de la página[^\n]*\n([^\n]+)/.exec(textoTarea) || [])[1]?.slice(0, 30) || 'titular'})`] } : null;
    if (aprende) {
      fs.writeFileSync(path.join(RAIZ, analisisLanding[1]), JSON.stringify({ resumen: 'Plantilla de prueba.', angulo: 'Dormir sin pastillas', secciones: [{ tipo: 'hero', titulo: 'Titular', objetivo: 'Enganchar', formula: 'resultado + plazo', ejemplo: 'Duerme en 7 noches' }], ...aprende }));
      return resultado({ result: 'LISTO' });
    }
    fs.writeFileSync(path.join(RAIZ, analisisLanding[1]), JSON.stringify({ resumen: 'Página de venta de prueba con un solo producto y pago contra entrega.', producto: 'Gotas de prueba', publico: 'Mujeres de 25 a 45 que duermen mal', angulo: 'Dormir sin pastillas', gancho: 'El titular promete dormir en 7 noches', oferta: '2x1 con envío gratis', secciones: [{ tipo: 'hero', titulo: 'Titular y foto', objetivo: 'Enganchar' }, { tipo: 'prueba-social', titulo: 'Reseñas', objetivo: 'Dar confianza' }, { tipo: 'cta', titulo: 'Botón de compra', objetivo: 'Cerrar' }], prueba_social: '3 reseñas con estrellas', garantia: '30 días', urgencia: 'Stock limitado', cta: '«Comprar ahora», 3 veces', objeciones: ['¿Funciona?'], fortalezas: ['Titular claro'], debilidades: ['Pocas reseñas'], ideas: ['Agregar antes y después'] }));
    return resultado({ result: 'LISTO' });
  }
  // «De un video»: el ángulo del video y N conceptos de prueba para el producto
  const anguloVideo = /analizar el ÁNGULO de un video/.test(textoTarea) ? /Escribe (temp\/\S+\.json) con este JSON/.exec(textoTarea) : null;
  if (anguloVideo) {
    const n = Number((/Propón (\d+) anuncios/.exec(textoTarea) || [])[1]) || 4;
    const facetas = ['La que va a la playa', 'La mamá ocupada', 'La que trabaja', 'La que se prepara para diciembre', 'La del jean', 'La que se toma fotos'];
    fs.writeFileSync(path.join(RAIZ, anguloVideo[1]), JSON.stringify({
      video: { angulo: 'Glúteos más llenos sin gimnasio', gancho: 'Una pregunta a cámara', dolor: 'Se siente plana', deseo: 'Llenar el jean', promesa: 'Curvas naturales', publico: 'Mujeres de 20 a 40', formato: 'Una persona a cámara', por_que_funciona: 'Habla del dolor en sus palabras' },
      conceptos: Array.from({ length: n }, (_, i) => ({ titular: `Titular de prueba ${i + 1}: por fin lleno el jean`, angulo: ['dolor', 'deseo', 'beneficio', 'objecion'][i % 4], faceta: facetas[i % facetas.length], momento: 'Un sábado', escena: `Escena de prueba ${i + 1}` })),
    }));
    return resultado({ result: 'LISTO' });
  }
  // «lo que se ve» (debajo de lo que escribiste en «Editar a mano»): una escena de prueba con ese texto
  const seVe = /TAREA: lo que se ve en una parte/.test(textoTarea) ? /Escribe (temp\/\S+\.json) con este JSON/.exec(textoTarea) : null;
  if (seVe) {
    const dijo = (/El usuario escribió para .*?: «(.*?)»/.exec(textoTarea) || [])[1] || '';
    fs.writeFileSync(path.join(RAIZ, seVe[1]), JSON.stringify({ se_ve: `Escena de prueba que muestra: ${dijo.slice(0, 60)}` }));
    return resultado({ result: 'LISTO' });
  }
  // ✨ otra escena para una imagen de apoyo (B-roll)
  const escenaB = /TAREA: escena de apoyo/.test(textoTarea) ? /Escribe (temp\/\S+\.json) con este JSON/.exec(textoTarea) : null;
  if (escenaB) {
    const nb = (/La imagen de apoyo (\d+)/.exec(textoTarea) || [])[1] || '?';
    const quiere = (/El usuario quiere: «(.*?)»/.exec(textoTarea) || [])[1] || '';
    fs.writeFileSync(path.join(RAIZ, escenaB[1]), JSON.stringify({ se_ve: `Escena de apoyo de prueba ${nb}${quiere ? `: ${quiere.slice(0, 60)}` : ''}, con el producto en primer plano y luz cálida.`, camara: 'primer plano, la cámara se acerca despacio' }));
    return resultado({ result: 'LISTO' });
  }
  // (2026-11-21) los textos de los anuncios «Desde 0» (uno por formato, en el orden pedido)
  const desde0 = /TAREA: anuncios nuevos desde cero/.test(textoTarea) ? /Escribe (temp\/\S+\/entrada\/plan-desde0\.json)/.exec(textoTarea) : null;
  if (desde0) {
    const formatos = [...textoTarea.matchAll(/^\d+\. ([a-z-]+) \(/gm)].map((m) => m[1]);
    const tit = { hero: 'Más curvas sin cirugía', 'antes-despues': 'Glúteos más firmes de forma natural', 'nosotros-vs-ellos': 'No es lo mismo: es 3 en 1', testimonio: 'Toda mi vida fui la plana', 'pregunta-respuesta': '¿Sientes la cola plana?', bodegon: 'Tres extractos en 1 para tus curvas', nota: 'La fórmula que recomiendan para curvas', temporada: 'Esta Navidad, estrena tus curvas' };
    fs.writeFileSync(path.join(RAIZ, desde0[1]), JSON.stringify({
      anuncios: formatos.map((f, k) => ({
        formato: f,
        titular: `${tit[f]}${formatos.indexOf(f) === k ? '' : ` ${['ya', 'hoy', 'así'][k % 3]}`}`,
        plantilla_titular: 'Más [deseo] sin [sacrificio]',
        beneficios: ['Más volumen natural', 'Curvas más firmes'],
        sello: '3 EN 1 · TRIPLE ACCIÓN',
        cta: 'Pide el tuyo',
        emocion: 'segura y feliz',
        ...(f === 'testimonio' ? { cita: 'Por fin me queda bien el jean' } : {}),
        ...(f === 'pregunta-respuesta' ? { respuesta: 'Te faltaba el 3 en 1' } : {}),
        ...(f === 'nosotros-vs-ellos' ? { comparacion: [{ nuestro: 'Natural', otro: 'Químicos' }, { nuestro: '3 en 1', otro: 'Solo uno' }, { nuestro: 'Pagas al recibir', otro: 'Pago anticipado' }] } : {}),
        ...(f === 'bodegon' ? { ingredientes: ['Aguaje', 'Fenogreco', 'Maca'] } : {}),
        ...(f === 'temporada' ? { ocasion: 'Navidad' } : {}),
      })),
    }));
    return resultado({ result: 'LISTO' });
  }
  // (2026-11-26c) el SUPERVISOR de un lote de imágenes: hasta 3 reglas para que no se repita lo que falló
  const supervisor = /TAREA: supervisor de anuncios de imagen/.test(textoTarea) ? /Escribe (temp\/\S+\/supervisor-reglas\.json) con este JSON/.exec(textoTarea) : null;
  if (supervisor) {
    fs.writeFileSync(path.join(RAIZ, supervisor[1]), JSON.stringify({ reglas: [
      { regla: 'Cada texto de la imagen va escrito exacto en text_layers y el visual_prompt pide letras limpias, sin texto inventado en sellos ni en la etiqueta.', por_que: 'La revisión vio letras cambiadas en el titular.' },
    ] }));
    return resultado({ result: 'LISTO' });
  }
  // (2026-11-26d) TUS ESTRUCTURAS: la ficha del anuncio que subió el usuario (el mismo esquema que las de Mayaverra)
  const fichaEst = /TAREA: ficha de estructura/.test(textoTarea) ? /Escribe (temp\/\S+\/ficha\.json) con la ficha/.exec(textoTarea) : null;
  if (fichaEst) {
    const id = /"id": "(tu-\d{2})"/.exec(textoTarea)?.[1] || 'tu-01';
    const ref = /"referencia": "([^"]+)"/.exec(textoTarea)?.[1] || '';
    fs.writeFileSync(path.join(RAIZ, fichaEst[1]), JSON.stringify({
      id, nombre: 'Antes y después lado a lado con titular arriba y oferta abajo', referencia: ref,
      zonas: { arriba: 'Titular de 2 líneas en mayúsculas con la palabra clave en color. 25 %', centro: 'Dos fotos lado a lado de la misma zona del cuerpo: antes y después. 55 %', abajo: 'Frasco a la derecha y franja con la oferta y el envío. 20 %' },
      titular: { lineas: 2, palabras: 6, resaltada: 'el resultado', color_resaltado: 'verde', posicion: 'arriba al centro', gancho: 'resultado' },
      dolor_visual: { tipo: 'cuerpo-real-antes-despues', como: 'La misma zona en dos momentos.' }, zona_del_cuerpo: 'gluteos', segmento: 'general',
      beneficios: { tipo: 'ninguno' }, prueba: ['ninguna'], oferta: { tipo: 'barra', como: 'franja con la oferta' }, cta: { tipo: 'ninguno' }, franja_confianza: 'envío gratis', estilo: 'foto-real',
      cuidado: 'Sin cifras ni sellos que el producto no tenga.', angulos_compatibles: ['transformacion', 'prueba-social'], nativo: false, protagonista: true,
    }, null, 2));
    return resultado({ result: 'LISTO' });
  }
  // (2026-11-26a) el ANÁLISIS DEL GANADOR («Qué tan distintas»): lo que vende y lo que no se toca
  const analisisGanador = /TAREA: análisis del anuncio ganador/.test(textoTarea) ? /Escribe (temp\/\S+\/analisis\.json) con este JSON/.exec(textoTarea) : null;
  if (analisisGanador) {
    fs.writeFileSync(path.join(RAIZ, analisisGanador[1]), JSON.stringify({
      deseo_central: 'Verse con más curvas sin pasar horas en el gimnasio',
      dolor_principal: 'Sentir que la ropa no le queda por tener la cola plana',
      promesa: 'Más volumen en glúteos de forma natural',
      emocion: 'Orgullo y confianza',
      nivel_conciencia: 'consciente-del-problema',
      mecanismo_persuasion: 'Antes y después con la misma persona',
      hook_visual: { que: 'El antes y después de espaldas, lado a lado', por_que: 'El cambio se entiende en un segundo, sin leer' },
      invariables: ['El deseo de tener más curvas', 'El producto real en primer plano', 'La prueba visual del cambio'],
      modificables: ['La modelo', 'La escena', 'La cámara', 'Los colores de apoyo', 'La redacción del titular'],
      experimentales: ['Un formato nativo tipo captura', 'La faceta de la ropa que no queda'],
      esencia: 'El cambio de la cola plana a una con curvas se ve en un segundo.',
      formato_ganador: 'F03',
      angulo_ganador: 'transformacion',
    }));
    return resultado({ result: 'LISTO' });
  }
  // (2026-11-21) el MAPA de una referencia validada (modo «Replicar validado»): zonas, jerarquía, letra y paleta, ángulo
  // y N titulares con la misma promesa
  const mapaRef = /TAREA: mapa de la referencia validada/.test(textoTarea) ? /Escribe (temp\/\S+\/entrada\/mapa-R\d{2}\.json)/.exec(textoTarea) : null;
  if (mapaRef) {
    const n = Number((/REPLICARLO EXACTO en (\d+) variaciones/.exec(textoTarea) || [])[1]) || 3;
    const otras = ['Adiós a la cola plana', 'Chao a los glúteos planos', 'Despídete de la cola plana', 'Olvida los glúteos planos', 'Basta de cola plana', 'Nunca más glúteos planos', 'Se acabó la cola plana', 'Fuera los glúteos planos', 'Dile adiós a la cola plana', 'Ya no más cola plana', 'Hasta nunca, cola plana', 'Sin glúteos planos nunca más'];
    fs.writeFileSync(path.join(RAIZ, mapaRef[1]), JSON.stringify({
      zonas: { titular: 'arriba, centrado, 90 % del ancho, letra enorme', modelo: 'mitad izquierda, 55 % de la imagen, de espaldas', producto: 'abajo a la derecha, 30 % del alto, de frente', beneficios: 'derecha, 3 checks verdes uno debajo del otro', oferta_cta: 'franja inferior amarilla con botón negro', otros: 'no hay' },
      jerarquia: ['el titular', 'el antes y después', 'el frasco y la oferta'],
      tipografia_paleta: { fuentes: 'titular en sans condensada negra, mayúsculas; checks en sans regular', colores: 'fondo rosa #F7C6D0, texto negro #111111, checks verdes #22C55E', fondos_de_bloques: 'titular sin fondo; oferta en cinta amarilla #FACC15' },
      angulo: { deseo: 'tener glúteos redondos y levantados', beneficio: 'más volumen en glúteos', dolor: 'la cola plana' },
      titular_original: 'Bye bye glúteos planos',
      textos: [{ zona: 'check 1', texto: 'Más volumen' }, { zona: 'oferta', texto: 'Envío gratis hoy' }, { zona: 'CTA', texto: 'Pídelo ya' }],
      titulares: Array.from({ length: n }, (_, k) => otras[k % otras.length] + (k >= otras.length ? ` ${k}` : '')),
    }));
    return resultado({ result: 'LISTO' });
  }
  // (2026-11-20r) la IA en una tienda de Shopify: cambia el botón del tema y, si le piden una página, propone crearla
  const tiendaShop = /TAREA: tienda shopify/.test(textoTarea) ? /(temp\/_shopify\/trabajos\/[a-z0-9-]+)\/tema\//.exec(textoTarea) : null;
  if (tiendaShop) {
    const dir = path.join(RAIZ, tiendaShop[1]);
    const pedido = (/te pide, sobre su tienda[^\n]*\n«([^»]*)»/.exec(textoTarea) || [])[1] || '';
    const boton = path.join(dir, 'tema', 'sections', 'boton.liquid');
    if (/bot[oó]n/i.test(pedido) && fs.existsSync(boton)) fs.writeFileSync(boton, fs.readFileSync(boton, 'utf8').replace('Comprar', 'Pídelo ya').replace('#000', '#16a34a'));
    const admin = /p[aá]gina/i.test(pedido) && /mutación GraphQL/.test(textoTarea) ? [{ titulo: 'Crear la página «Preguntas frecuentes»', query: 'mutation($p:PageCreateInput!){ pageCreate(page:$p){ page{ id handle } userErrors{ message } } }', variables: { p: { title: 'Preguntas frecuentes', handle: 'preguntas', isPublished: true } } }] : [];
    fs.writeFileSync(path.join(dir, 'resumen.json'), JSON.stringify({ resumen: /bot[oó]n/i.test(pedido) ? 'Cambié el botón de comprar a verde y ahora dice «Pídelo ya».' : 'No hizo falta tocar el tema.', admin }));
    return resultado({ result: 'LISTO' });
  }
  // (2026-11-25f) el equipo que crea una landing desde la plantilla: cada uno escribe su JSON
  const equipo = /TAREA: landing equipo · ([\w-]+)/.exec(textoTarea);
  if (equipo) {
    const archivo = /Escribe (temp\/_landings\/\S+?\.json)/.exec(textoTarea)?.[1];
    const prod = (/^Su producto: (.+)$/m.exec(textoTarea) || [])[1] || 'Producto';
    const quien = equipo[1];
    let d = { resumen: `Prueba: ${quien} hizo su parte para ${prod}.` };
    if (quien === 'estratega') d = { ...d, angulo: 'Dormir sin pastillas', promesa: `${prod} te ayuda a descansar`, objeciones: ['¿Funciona?'], prueba_disponible: [], palabras_del_cliente: [] };
    if (quien === 'conversion') d = { ...d, secciones: ['galeria', 'titulo-y-beneficios', 'oferta'].map((s) => ({ seccion: s, funcion_en_la_plantilla: 'x', objetivo_para_este_producto: 'y', titulo: 'z', imagenes: [] })) };
    if (quien === 'copy') {
      const textos = {};
      for (const [, k, t] of textoTarea.matchAll(/^(\d+)\t\[[^\]]*\] (.*)$/gm)) if (/CEN/.test(t)) textos[k] = t.replace(/Be Well CEN|CEN/g, prod);
      d = { ...d, textos, combos: { trio: { name: `Kit Trío ${prod}`, short: '3 tarros', price: '$199.900 COP' }, duo: { name: 'Kit Dúo', short: '2 tarros', price: '$152.900 COP' }, uno: { name: '1 tarro', short: '1 tarro', price: '$89.900 COP' } }, titulo_pagina: `${prod} · Landing` };
    }
    if (quien === 'diseno') d = { ...d, paleta: { accent: '#A62737', bg: '#ffffff', fg: '#ffffff', star: '#FACF42' }, fuentes: { display: 'Anton', body: 'Lato' }, estilo_imagenes: 'rojo y amarillo, luz cálida' };
    if (quien === 'imagenes') {
      // (2026-11-25j) una por cada imagen de la lista, según su tipo
      const lista = [...textoTarea.matchAll(/^img(\d+)\ttipo: (\w+)/gm)].map(([, k, tipo]) => ({ imagen: `img${k}`, funcion: tipo === 'persona' ? 'clienta' : tipo === 'profesional' ? 'profesional' : 'creativo', prompt: `prueba ${tipo}`, usar_foto: tipo === 'producto' || tipo === 'registro' }));
      d = { ...d, imagenes: lista.length ? lista : [{ imagen: 'img0', funcion: 'hero', prompt: 'product hero', aspecto: '4:5' }] };
    }
    if (quien === 'revision') d = { ...d, cambios: {}, pendientes: ['Poner reseñas reales'] };
    // (2026-11-27f) la plantilla AMUNA: los textos con el mismo molde (la marca del ejemplo -> el producto) y un prompt por imagen
    if (/PLANTILLA AMUNA/.test(textoTarea)) {
      if (quien === 'copy') {
        const molde = /<<<EJEMPLO\n([\s\S]*?)\nEJEMPLO>>>/.exec(textoTarea)?.[1];
        const t = JSON.parse(String(molde || '{}').replace(/AMUNA Vitaldrops™|AMUNA|AMUA|Vital ?drops™?/gi, prod));
        d = { ...t, resumen: `Prueba: textos de ${prod} con la estructura de AMUNA.` };
      }
      if (quien === 'imagenes') d = { ...d, imagenes: [...textoTarea.matchAll(/^SLOT ([\w-]+) ·/gm)].map(([, slot]) => ({ slot, prompt: `prueba ${slot}` })) };
      if (quien === 'revision') d = { ...d, cambios: { 'titulo.lede': `Prueba: ${prod}, a tu ritmo y sin tantas vueltas. Elige el combo que más te convenga y paga al recibir.` }, pendientes: [] };
    }
    if (quien === 'visual') d = { ...d, cambios: {}, quitar: [], problemas: [] };
    // (2026-12-05) la plantilla del Reto (eCom Society): 29 bloques; el copy = el ejemplo con la marca cambiada y un prompt por foto
    if (/PLANTILLA RETO · PASO 1/.test(textoTarea)) d = { ...d, bloques: Array.from({ length: 29 }, (_, i) => ({ n: i + 1, que_va: `Prueba: bloque ${i + 1} para ${prod}` })), regalos: ['Envío gratis', 'Una unidad gratis', 'Guía de uso'], avisos: ['Revisa la regla sanitaria de tu país.'], resumen: `Prueba: estructura para ${prod}${/pidió estos cambios/.test(textoTarea) ? ' (con tus cambios)' : ''}.` };
    if (/PLANTILLA RETO · PASO 2/.test(textoTarea)) {
      const ej = /<<<EJEMPLO\n([\s\S]*?)\nEJEMPLO>>>/.exec(textoTarea)?.[1];
      const actual = /El datos\.json actual:\n([\s\S]*?)\nEl dueño pidió/.exec(textoTarea)?.[1];
      const datos = JSON.parse(String(ej || actual || '{}').replace(/ANDAR/g, prod.toUpperCase()));
      if (actual) datos.titulo = 'Título cambiado ya';
      const fotos = [...new Set(JSON.stringify(datos).match(/"fotos\/[^"]+"/g) || [])].map((x) => x.slice(1, -1)).filter((f) => !/galeria-|logo\.png|frasco\.png|-hd\.jpg$|\.mp4$/.test(f) || f === 'fotos/capsulas-macro-hd.jpg').map((archivo) => ({ archivo, prompt: `prueba ${archivo}` }));
      // (2026-12-05b) las 2 opciones de los titulares importantes (la skill copy); en datos va la recomendada
      const rutas = (/titulares importantes \(([^)]+)\)/.exec(textoTarea)?.[1] || '').split(', ').filter(Boolean);
      const leerR = (r) => r.split('.').reduce((o, k) => o?.[k], datos);
      const titulos = rutas.filter((r) => typeof leerR(r) === 'string').map((ruta) => ({ ruta, opciones: [leerR(ruta), 'Prueba: otra opción'], recomendada: 0, porque: 'Prueba: arranca por el resultado.' }));
      d = { ...d, datos, titulos, fotos: actual ? [] : fotos, resumen: `Prueba: copy de ${prod} con la plantilla del Reto.` };
    }
    // (2026-12-05d) la «Plantilla ganadora» de una vez: cada grupo devuelve sus campos del ejemplo; las fotos y el revisor
    if (/PLANTILLA RETO · RÁPIDA · GRUPO/.test(textoTarea)) {
      const ej = /<<<EJEMPLO\n([\s\S]*?)\nEJEMPLO>>>/.exec(textoTarea)?.[1];
      d = { ...d, datos: JSON.parse(String(ej || '{}').replace(/ANDAR/g, prod.toUpperCase())), resumen: `Prueba: un grupo del copy de ${prod}.` };
    }
    if (/PLANTILLA RETO · RÁPIDA · FOTOS/.test(textoTarea)) d = { ...d, fotos: [...textoTarea.matchAll(/^(fotos\/[^\t\n]+)\t/gm)].map(([, archivo]) => ({ archivo, prompt: `prueba ${archivo}` })) };
    if (/PLANTILLA RETO · RÁPIDA · REVISOR/.test(textoTarea)) d = { ...d, datos: JSON.parse(/<<<DATOS\n([\s\S]*?)\nDATOS>>>/.exec(textoTarea)?.[1] || '{}'), cambios: [], resumen: 'Prueba: un solo tono.' };
    if (/PLANTILLA RETO · REVISIÓN DE FOTOS/.test(textoTarea)) {
      const mala = process.env.RETO_FOTO_MALA || '';
      d = { ...d, fotos: mala ? [{ archivo: mala, ok: false, problema: 'Prueba: el frasco no se parece al de la foto del producto.' }] : [], resumen: mala ? 'Prueba: una foto con problemas.' : 'Prueba: todas las fotos están bien.' };
    }
    // (2026-11-25k) KADS_EQUIPO_DIR: respuestas escritas a mano (una por agente) para probar el proceso de verdad
    if (process.env.KADS_EQUIPO_DIR && fs.existsSync(path.join(process.env.KADS_EQUIPO_DIR, `${quien}.json`))) d = JSON.parse(fs.readFileSync(path.join(process.env.KADS_EQUIPO_DIR, `${quien}.json`), 'utf8'));
    // (2026-12-05e) FALSO_DEMORA_EQUIPO=<ms>: cada agente tarda distinto (para ver «Cómo va tu landing» a mitad)
    if (process.env.FALSO_DEMORA_EQUIPO) await dormir(Number(process.env.FALSO_DEMORA_EQUIPO) * (0.5 + Math.random()));
    if (archivo) fs.writeFileSync(path.join(RAIZ, archivo), JSON.stringify(d));
    return resultado({ result: 'LISTO' });
  }
  // (2026-11-20q) la landing adaptada: cambia los textos que nombran la marca de la original y pide la imagen 0
  // (2026-12-05d) la landing rápida: el revisor final (unifica el tono) no cambia nada en la prueba
  const revisorLanding = /TAREA: landing adaptada · revisor/.test(textoTarea) ? /Escribe (temp\/_landings\/\S+\/revision-textos\.json)/.exec(textoTarea) : null;
  if (revisorLanding) {
    fs.writeFileSync(path.join(RAIZ, revisorLanding[1]), JSON.stringify({ _decision: 'Prueba: un solo tono, nada que corregir.' }));
    return resultado({ result: 'LISTO' });
  }
  const landing = /TAREA: landing adaptada/.test(textoTarea) ? /Escribe (temp\/_landings\/\S+\/nuevos-textos\.json)/.exec(textoTarea) : null;
  if (landing) {
    const prod = (/^Su producto: (.+)$/m.exec(textoTarea) || [])[1] || 'Producto';
    const nuevos = {};
    const conProducto = /^Su producto: /m.test(textoTarea);
    const pedido = (/LO QUE PIDE EL USUARIO[^\n]*\n([^\n]+)/.exec(textoTarea) || [])[1];
    // (2026-12-01) solo la lista de textos: la de imágenes también va con índice y tabulador
    for (const [, k, t] of textoTarea.split(/\nLas imágenes de la landing/)[0].matchAll(/^(\d+)\t(.*)$/gm)) {
      // (2026-12-01) con una plantilla propia: deja a la vista que le llegó lo aprendido (y de las otras plantillas)
      if (conProducto && /MARCAORIGINAL/.test(t)) nuevos[k] = process.env.KADS_EQUIPO_DIR ? t.replace(/MARCAORIGINAL/g, prod) : `${t.replace(/MARCAORIGINAL/g, prod)}${/CÓMO ESTÁ ESCRITA LA PLANTILLA[\s\S]*fórmula: resultado \+ plazo/.test(textoTarea) ? ' FORMULA-APRENDIDA' : ''}${/TUS OTRAS PLANTILLAS/.test(textoTarea) ? ' ESTRATEGIAS-OTRAS' : ''}${/Precios del dueño[^\n]*\$89\.900/.test(textoTarea) ? ' PRECIOS-OK' : ''}`;
      // (2026-11-24j) un pedido sin producto: lo deja escrito en el texto de la oferta (así la prueba ve que llegó)
      if (!conProducto && pedido && /Lleva 2/.test(t)) nuevos[k] = `PEDIDO: ${pedido}`;
    }
    // (2026-12-01) los textos y precios que dibuja el JavaScript de una plantilla (d<n>, p<n>) y sus imágenes
    for (const [, k, t] of textoTarea.matchAll(/^(d\d+)\t\[[^\]]*\] (.*)$/gm)) if (conProducto && /MARCAORIGINAL/.test(t)) nuevos[k] = t.replace(/MARCAORIGINAL/g, prod);
    if (/Precios del dueño[^\n]*\$89\.900/.test(textoTarea)) for (const [, k] of textoTarea.matchAll(/^(p\d+)\t\[price\]/gim)) nuevos[k] = 89900;
    const deDatos = [...textoTarea.matchAll(/^(\d+)\t\(archivo de datos\)\t[^\t]*\tproducto\t/gm)].map((m) => Number(m[1]));
    // (2026-12-05d) la landing rápida: cada grupo escribe solo sus índices; otro agente, solo las imágenes
    const grupoL = /TAREA: landing adaptada · grupo (\d)/.exec(textoTarea);
    if (grupoL) {
      const mios = new Set(((/^TUS ÍNDICES: (.*)$/m.exec(textoTarea) || [])[1] || '').split(',').map((x) => x.trim()));
      fs.writeFileSync(path.join(RAIZ, landing[1].replace('nuevos-textos.json', `nuevos-textos-g${grupoL[1]}.json`)), JSON.stringify({ ...Object.fromEntries(Object.entries(nuevos).filter(([k]) => mios.has(k))), _decision: `Prueba: grupo ${grupoL[1]} con la frase de Reddit "quiero que me quede bien el jean"` }));
      return resultado({ result: 'LISTO' });
    }
    if (!/TAREA: landing adaptada · imágenes/.test(textoTarea)) fs.writeFileSync(path.join(RAIZ, landing[1]), JSON.stringify(nuevos));
    fs.writeFileSync(path.join(RAIZ, landing[1].replace('nuevos-textos', 'nuevas-imagenes')), JSON.stringify(conProducto ? [{ id: 0, prompt: 'the product on a white table', aspecto: '1:1' }, ...deDatos.map((id) => ({ id, prompt: 'the product in a carousel slide', aspecto: '1:1' }))] : []));
    return resultado({ result: 'LISTO' });
  }
  // (2026-12-04) el plan de la búsqueda en Reddit (Apify): términos en español e inglés y subreddits
  const planReddit = /TAREA: plan de reddit/.test(textoTarea) ? /archivo `(temp\/\S+?plan-propuesto\.json)`/.exec(textoTarea) : null;
  if (planReddit) {
    fs.mkdirSync(path.dirname(path.join(RAIZ, planReddit[1])), { recursive: true });
    fs.writeFileSync(path.join(RAIZ, planReddit[1]), JSON.stringify({ terminos: { es: ['barriga inflada', 'hinchazón después de comer'], en: ['bloating after eating', 'always bloated'] }, subreddits: ['Supplements', 'ibs'], por_que: 'plan de prueba' }));
    return resultado({ result: 'LISTO' });
  }
  // (2026-12-04) «Leer Reddit ahora»: le suma a la investigación hecha el bloque "voz" y citas con link leído en el
  // avatar y los puntos de dolor, con los links de lo leído con Apify (reddit/voz.json y fuentes/voz.json)
  const invVoz = /TAREA: investigacion-voz/.test(textoTarea) ? /`(temp\/_productos\/\S+?\/investigacion\/investigacion\.json)`/.exec(textoTarea) : null;
  if (invVoz) {
    const ruta = path.join(RAIZ, invVoz[1]);
    const inv = JSON.parse(fs.readFileSync(ruta, 'utf8'));
    inv.voz = vozDePrueba(path.dirname(ruta));
    const citas = inv.voz.dolores.flatMap((d) => d.citas).filter((c) => /reddit|amazon|youtube|tiktok/.test(c.fuente));
    for (const [re, estilo] of [[/avatar principal/i, 'deseo'], [/puntos de dolor/i, 'dolor']]) {
      const sec = (inv.secciones || []).find((x) => re.test(x.titulo || ''));
      if (sec) sec.bloques.push(...citas.splice(0, 2).map((c) => ({ tipo: 'cita', estilo, texto: c.frase, fuente: c.fuente, fecha: c.fecha })));
    }
    fs.writeFileSync(ruta, JSON.stringify(inv, null, 2));
    return resultado({ result: 'LISTO' });
  }
  // (2026-11-29e) el chat al final de la investigación de mercado: titulares (N propuestas) o una respuesta; lee el
  // contexto y la imagen de referencia por su ruta, como lo haría la IA, y dice qué vio (para la prueba)
  const chatInv = /TAREA: chat de investigaci[oó]n/.test(textoTarea) ? /Escribe `?(temp\/\S+?\.json)`? con este JSON/.exec(textoTarea) : null;
  if (chatInv) {
    const ultimo = (textoTarea.match(/^USUARIO: (.*)$/gm) || []).pop()?.slice(9) || '';
    if (/despacio/i.test(ultimo)) await new Promise((r) => setTimeout(r, 3000));
    const ctxRel = (/`(temp\/_productos\/\S+\/chat-contexto\.md)`/.exec(textoTarea) || [])[1];
    const ctx = ctxRel && fs.existsSync(path.join(RAIZ, ctxRel)) ? fs.readFileSync(path.join(RAIZ, ctxRel), 'utf8') : '';
    const img = (/IMAGEN de referencia, en (temp\/\S+?)\)/.exec(ultimo) || [])[1];
    const vio = img && fs.existsSync(path.join(RAIZ, img));
    const vistos = [/LA INVESTIGACIÓN DE MERCADO/.test(ctx) && 'investigación', /LA COMPETENCIA/.test(ctx) && 'competencia', /Títulos como Mayaverra/.test(ctx) && 'reglas', /APRENDIDO-PRUEBA|Cómo quiere el usuario los textos/.test(textoTarea) && 'aprendizajes'].filter(Boolean);
    let propuestas = [];
    let respuesta;
    if (/titular|t[ií]tulo|subt[ií]tulo|copy|contenido/i.test(ultimo)) {
      const n = Math.min(15, Number((/(\d+)/.exec(ultimo) || [])[1]) || 5);
      propuestas = Array.from({ length: n }, (_, k) => ({
        angulo: ['Dolor de espalda al despertar', 'Rutina sin pastillas', 'Después de los 40', 'Volver a caminar tranquila', 'Lo que no te dijeron'][k % 5],
        titulo: `TITULAR DE PRUEBA ${k + 1}`,
        subtitulo: `Un subtítulo de prueba con el resultado que busca el avatar en solo ${2 + k} semanas para volver a su vida`,
        contenido: `Contenido de prueba ${k + 1}: el dolor con sus palabras, el mecanismo que está en la investigación y la oferta. Pide el tuyo hoy.`,
      }));
      respuesta = `Te dejo ${n} propuestas${vio ? ' con la misma estructura de tu imagen de referencia' : ''}. Leí: ${vistos.join(', ') || 'nada'}.`;
    } else respuesta = `Respuesta de prueba a: ${ultimo.slice(0, 80)}. Leí: ${vistos.join(', ') || 'nada'}.${vio ? ' Vi tu imagen.' : ''}`;
    respuesta += ` (${(textoTarea.match(/^USUARIO: /gm) || []).length} mensajes tuyos)`;
    if (/json roto/i.test(ultimo)) fs.writeFileSync(path.join(RAIZ, chatInv[1]), '{"nada": 1}');
    else fs.writeFileSync(path.join(RAIZ, chatInv[1]), JSON.stringify({ respuesta, propuestas }));
    return resultado({ result: 'LISTO' });
  }
  // la coordinadora de la oficina (chat): «anuncio» crea uno de Claymation del primer producto con ficha, «regla:» anota una regla
  const coord = /TAREA: coordinadora de la oficina/.test(textoTarea) ? /Escribe (temp\/\S+\.json) con este JSON/.exec(textoTarea) : null;
  if (coord) {
    const ultimo = (textoTarea.match(/^USUARIO: (.*)$/gm) || []).pop()?.slice(9) || '';
    const prod = (/^(\S+) \| [^|\n]+ \| sí \|/m.exec(textoTarea) || [])[1];
    const conFoto = (/^(\S+) \| [^|\n]+ \| (?:sí|no) \| sí \|/m.exec(textoTarea) || [])[1];
    const acciones = [];
    let respuesta = `Hola, soy la coordinadora de prueba. Me dijiste: ${ultimo.slice(0, 80)}`;
    let entrega = null;
    // (2026-11-20e) los archivos que adjuntó (los lee como lo haría la IA, por su ruta) y lo que espera su sí
    const imagenAdj = (/\(imagen, en (temp\/_oficina\/adjuntos\/\S+)\) \[id ([a-f0-9]{12})\]/.exec(ultimo) || []);
    const docAdj = (/su texto en (temp\/_oficina\/adjuntos\/\S+?)\)/.exec(ultimo) || [])[1];
    const esperaSi = (/^(\S+) \| [^\n]* \| ESPERA EL SÍ/m.exec(textoTarea) || [])[1];
    const videoAdj = (/\(un VIDEO: [^)]*\) \[id ([a-f0-9]{12})\]/.exec(ultimo) || [])[1];
    if (videoAdj && /musical/i.test(ultimo) && prod) {
      acciones.push({ tipo: 'crear-anuncio', productoId: prod, estilo: 'musical', cantidad: 1, duracion: null, respuestas: { visual: 'crochet' }, idea: 'copiar la letra del video palabra por palabra cambiando solo el producto', video: videoAdj });
      respuesta = 'Listo: saco la letra de tu video y el guionista la copia tal cual con tu producto.';
    } else if (videoAdj && /igual|replic|clon|estructura/i.test(ultimo) && prod) {
      // (2026-11-21b) sin un estilo nombrado: «agregar» (el mismo look y estructura del video)
      if (/zack/i.test(ultimo)) {
        acciones.push({ tipo: 'crear-anuncio', productoId: prod, estilo: 'zack-d-films', cantidad: 1, duracion: '1:50', respuestas: { fondo: 'estudio' }, idea: 'replicar la estructura del video', video: videoAdj, conservar_gancho: false });
        respuesta = 'Va, le paso tu video al guionista para que lo replique en Zack de 1:50.';
      } else {
        acciones.push({ tipo: 'crear-anuncio', productoId: prod, estilo: 'agregar', cantidad: 1, duracion: null, respuestas: {}, idea: 'tal cual este video, misma estructura', video: videoAdj, conservar_gancho: false });
        respuesta = 'Listo, lo replico tal cual tu video: misma estructura y mismo look, con tu producto.';
      }
    } else if (/c[oó]mo va (la|mi) landing/i.test(ultimo) && /^\s+Cómo va: /m.test(textoTarea)) {
      // (2026-12-05e) «¿cómo va la landing?»: contesta con lo que trae «Cómo va» de la landing que se está armando
      const como = /^\s+Cómo va: (.*)$/m.exec(textoTarea)[1];
      const sig = textoTarea.slice(textoTarea.indexOf(como) + como.length).split('\n').slice(1).filter((x) => /^\s{2}[✓⟳·✗] /.test(x)).slice(0, 3).map((x) => x.trim());
      respuesta = [como, ...sig].join('\n');
    } else if (/^dale/i.test(ultimo) && esperaSi) {
      acciones.push({ tipo: 'producir', id: esperaSi });
      respuesta = 'Va, arranco ya 💪';
    } else if (/variaci/i.test(ultimo) && imagenAdj[2] && conFoto) {
      // (2026-11-21d) variaciones de su anuncio ganador, en el chat: las escribe ella misma
      const n = Number((/(\d+)/.exec(ultimo) || [])[1]) || 3;
      const leyoVotos = /LE GUSTARON/.test(textoTarea);
      acciones.push({ tipo: 'imagenes', productoId: conFoto, formato: '1:1', referencia: imagenAdj[2], pais: 'Colombia', publico: null, idea: 'variaciones de su ganador', indicaciones: 'misma oferta', variaciones: Array.from({ length: n }, (_, k) => ({ titular: ['Glúteos, piernas y caderas con más volumen en 7 días', 'Más volumen en glúteos y caderas en 7 días', 'En 7 días: piernas, glúteos y caderas con volumen', 'Tus glúteos y caderas con más volumen en una semana'][k % 4], cambio: `otra modelo (${['morena de 30', 'rubia de 40', 'trigueña de 25', 'pelirroja de 35'][k % 4]}) en ${['su cuarto', 'el gimnasio', 'la playa', 'un probador'][k % 4]}${leyoVotos ? ' · siguiendo lo que le gustó' : ''}` })) });
      respuesta = leyoVotos ? 'Listo, van tus variaciones teniendo en cuenta lo que te gustó 👇' : 'Listo, van tus variaciones 👇';
    } else if (/imágenes|imagenes/i.test(ultimo) && conFoto) {
      const n = Number((/(\d+)/.exec(ultimo) || [])[1]) || 3;
      acciones.push({ tipo: 'imagenes', productoId: conFoto, cantidad: n, formato: '1:1', referencia: imagenAdj[2] || null, pais: 'Colombia', publico: null, idea: 'variaciones de prueba' });
      respuesta = imagenAdj[1] && fs.existsSync(path.join(RAIZ, imagenAdj[1])) ? 'Vi tu anuncio, me gusta. Le paso las variaciones al equipo.' : 'Listo, se lo paso al equipo de imágenes.';
    } else if (/variaciones/i.test(ultimo) && docAdj) {
      const base = fs.readFileSync(path.join(RAIZ, docAdj), 'utf8').trim().split('\n')[0];
      const n = Number((/(\d+)/.exec(ultimo) || [])[1]) || 10;
      entrega = { titulo: `${n} variaciones`, texto: Array.from({ length: n }, (_, k) => `${k + 1}. ${base} (versión ${k + 1})`).join('\n'), criterios: { interes: 9, claridad: 9, credibilidad: 8.5, valor: 9, conversacion: 8, narrativa: 8.5 } };
      respuesta = `Listo, aquí van las ${n} 👇`;
    } else if (/anuncio/i.test(ultimo) && /sin ficha/i.test(ultimo) && /^(\S+) \| [^|\n]+ \| no \|/m.test(textoTarea)) {
      // (2026-11-29a) un producto SIN ficha: la app la arma primero y después escribe el guion sola
      const sinFicha = /^(\S+) \| [^|\n]+ \| no \|/m.exec(textoTarea)[1];
      acciones.push({ tipo: 'crear-anuncio', productoId: sinFicha, estilo: 'claymation', cantidad: 1, duracion: null, respuestas: {}, idea: 'ángulo de prueba' });
      respuesta = 'Va: primero armo la ficha de tu producto y después el guion de Claymation.';
    } else if (/anuncio/i.test(ultimo) && prod) {
      const n = Number((/(\d+)/.exec(ultimo) || [])[1]) || 1;
      acciones.push({ tipo: 'crear-anuncio', productoId: prod, estilo: 'claymation', cantidad: n, duracion: null, respuestas: {}, idea: 'ángulo de prueba' });
      respuesta = `Listo, le pedí a Mateo ${n} guion${n > 1 ? 'es' : ''} de Claymation. Te aviso cuando esperen tu aprobación.`;
    } else if (/^copia /i.test(ultimo) && /tienda/i.test(ultimo) && /^(\S+) \| [^|\n]+ \| \S+\.myshopify\.com \|/m.test(textoTarea)) {
      // (2026-11-24) copiar entre tiendas: de la primera de la lista a todas las demás, la sección que nombre
      const origen = /^(\S+) \| [^|\n]+ \| \S+\.myshopify\.com \|/m.exec(textoTarea)[1];
      const seccion = (/secci[oó]n (\S+)/i.exec(ultimo) || [])[1] || 'boton';
      acciones.push({ tipo: 'copiar-tienda', origen, destinos: 'todas', que: 'partes', archivos: [`sections/${seccion}.liquid`] });
      respuesta = 'Listo, la copio a tus otras tiendas. Te queda como tema sin publicar en cada una para que la revises.';
    } else if (/tienda/i.test(ultimo) && /^(\S+) \| [^|\n]+ \| \S+\.myshopify\.com \|/m.test(textoTarea)) {
      const tienda = /^(\S+) \| [^|\n]+ \| \S+\.myshopify\.com \|/m.exec(textoTarea)[1];
      acciones.push({ tipo: 'shopify', tienda, pedido: ultimo, motor: 'claude' });
      respuesta = 'Va, le pido al equipo el cambio en tu tienda. Te queda como tema sin publicar para que lo revises.';
    } else if (/landing/i.test(ultimo) && /https?:\/\/\S+/.test(ultimo)) {
      acciones.push({ tipo: 'landing', url: /https?:\/\/\S+/.exec(ultimo)[0], modo: 'tal-cual', motor: 'claude' });
      respuesta = 'Listo, la estoy clonando. Te aviso cuando esté.';
    } else if (/regla:/i.test(ultimo)) {
      acciones.push({ tipo: 'regla', texto: ultimo.split(/regla:/i)[1].trim(), estilo: null });
      respuesta = 'Anotado: lo aplicamos de ahora en adelante.';
    }
    fs.writeFileSync(path.join(RAIZ, coord[1]), JSON.stringify({ respuesta, acciones, entrega }));
    return resultado({ result: 'LISTO' });
  }
  if (tareaActual === 'ficha') await ficha(textoTarea, m, intento);
  else if (tareaActual === 'guion') r = await guion(textoTarea, m, intento);
  else if (tareaActual === 'cambios') r = await cambios(textoTarea, m);
  if (r === 'ROTO') return emitir({ type: 'result', subtype: 'error_during_execution', is_error: true, result: '', num_turns: 2 });
  resultado({ result: r });
}

// ---------------------------------------------------------------- el reparto

const AQUI = path.dirname(fileURLToPath(import.meta.url));
// estilo -> familia (por si el brief no la trae, o la carpeta no es de la app)
const FAMILIA_DE_ESTILO = {
  claymation: 'voz-en-off', crochet: 'voz-en-off', 'zack-d-films': 'voz-en-off', 'estilo-pixar': 'voz-en-off', skeleton: 'voz-en-off', 'estilo-lego': 'voz-en-off',
  'talking-object-pixar': 'objeto-parlante', ugc: 'ugc', podcast: 'hablado', entrevista: 'hablado', musical: 'musical', musicales: 'musical', 'historias-musicales': 'historia-musical',
};
// los modos de este archivo que no hace el falso de los estilos (limite, sin-sesion, bloqueo, cuelga…)
const MODOS_DE_ESTILOS = new Set(['ok', 'mal']);

/** La familia del anuncio del que habla la tarea (la primera carpeta temp/<slug> que nombra). */
function familiaDelTexto(texto) {
  for (const r of String(texto).matchAll(/temp[\\/]([a-z0-9][a-z0-9._-]*)/gi)) {
    const dir = path.join(RAIZ, 'temp', r[1]);
    if (!fs.existsSync(dir)) continue;
    const leer = (rel) => {
      try {
        return JSON.parse(fs.readFileSync(path.join(dir, rel), 'utf8'));
      } catch {
        return null;
      }
    };
    const b = leer(path.join('app', 'brief.json'));
    if (b?.familia) return b.familia;
    if (b?.estilo) return b.continuidad && FAMILIA_DE_ESTILO[b.estilo] === 'voz-en-off' ? 'continuidad' : FAMILIA_DE_ESTILO[b.estilo] || null;
    const m = leer('manifiesto.json');
    if (m?.estilo) return FAMILIA_DE_ESTILO[m.estilo] || null;
  }
  return null;
}

/** (2026-12-04) Un bloque "voz" válido que cita lo leído con Apify (Reddit primero) y completa con un foro de prueba. */
function vozDePrueba(dirInv) {
  const leidos = [];
  for (const f of ['reddit', 'fuentes']) {
    try {
      const v = JSON.parse(fs.readFileSync(path.join(dirInv, f, 'voz.json'), 'utf8'));
      for (const h of v.hilos || []) for (const c of h.comentarios || []) leidos.push({ url: c.url, texto: c.texto, red: h.fuente || 'reddit' });
    } catch {
      /* esa fuente no se leyó */
    }
  }
  let i = 0;
  const cita = () => {
    const l = leidos[i % Math.max(1, leidos.length)];
    i++;
    if (l) return { frase: l.texto, ...(/[áéíóúñ¿¡]/i.test(l.texto) || !/\b(I|my|the|and|it|is)\b/.test(l.texto) ? { idioma: 'es' } : { idioma: 'en', traduccion: `(traducción de prueba) ${l.texto}` }), fuente: l.url, fecha: '2026-10-01', donde: l.red };
    return { frase: `Frase de prueba ${i}.`, fuente: `https://foro.ejemplo.co/hilo-${i}`, fecha: '2026-10-01', donde: 'foro' };
  };
  const item = (texto, tema, menciones, intensidad) => ({ texto, tema, menciones, intensidad, citas: [cita(), cita()] });
  return {
    dolor_masivo: { texto: 'La barriga inflada que no deja cerrar el pantalón en la tarde', por_que: 'Es lo que más se repite y da vergüenza.', menciones: 41, intensidad: 9, citas: [cita(), cita(), cita()] },
    deseo_masivo: { texto: 'Sentirse liviana todo el día sin dejar de comer', por_que: 'Lo piden con esas palabras en casi todos los hilos.', menciones: 28, intensidad: 8, citas: [cita(), cita(), cita()] },
    dolores: [item('La barriga inflada en la tarde', 'Cómo se ve', 41, 9), item('Me da pena salir a comer', 'Vida social', 16, 8), item('Nada me funciona', 'Frustración', 22, 7)],
    deseos: [item('Que el pantalón me cierre', 'Cómo se ve', 19, 8), item('Comer sin miedo', 'Vida social', 12, 7)],
    objeciones: [{ ...item('Ya probé de todo y nada', 'Confianza', 14, 7), responder: 'Mostrar por qué esto es distinto, sin prometer de más.' }, { ...item('¿Y si es otra estafa?', 'Confianza', 8, 6), responder: 'Reseñas reales y garantía.' }],
    ya_probo: [{ ...item('Probióticos de farmacia', 'Lo que ya probó', 11, 5), por_que_no_sirvio: 'Dicen que no notan nada.' }],
    lenguaje: ['como un globo', 'hinchada', 'bloated', 'inflada', 'panza', 'parezco embarazada', 'el pantalón no me cierra', 'me siento pesada'].map((palabra, k) => ({ palabra, idioma: palabra === 'bloated' ? 'en' : 'es', significado: 'Cómo nombran la barriga inflada.', menciones: 30 - k * 3, ejemplo: cita() })),
    antes_despues: { antes: [{ expresion: 'parezco embarazada de 5 meses', menciones: 12, ejemplo: cita() }, { expresion: 'me escondo con ropa ancha', menciones: 8, ejemplo: cita() }], despues: [{ expresion: 'sentirme liviana', menciones: 15, ejemplo: cita() }, { expresion: 'ponerme el jean sin pensarlo', menciones: 7, ejemplo: cita() }] },
    emociones: [{ emocion: 'Vergüenza', menciones: 21, ejemplo: cita() }, { emocion: 'Frustración', menciones: 17, ejemplo: cita() }],
    jerga: [{ pais: 'Colombia', idioma: 'es', palabra: 'la barriga', significa: 'el abdomen', ejemplo: cita() }],
    tiempos: [{ expresion: 'a la semana ya no me hinchaba', menciones: 7, ejemplo: cita() }],
    momentos: [{ expresion: 'después del almuerzo en la oficina', menciones: 15, ejemplo: cita() }],
    no_usan: [{ palabra: 'inflamación abdominal', dicen: 'barriga inflada' }, { palabra: 'bienestar digestivo', dicen: 'sentirme liviana' }, { palabra: 'distensión', dicen: 'parezco embarazada' }],
    no_revisado: [],
  };
}

/** El falso propio de esta tarea, o null si la hace este. */
function especialista(texto) {
  if (process.env.FALSO_DESPACHADO) return null;
  const tarea = (String(texto).match(/^TAREA: ([^\n]+)/m) || [])[1] || '';
  if (!tarea || /^ficha\b/.test(tarea) || /^regenerar una l[ií]nea/.test(tarea) || /^lo que se ve en una parte/.test(tarea) || /^escena de apoyo/.test(tarea) || /^coordinadora/.test(tarea) || /^chat de investigaci/.test(tarea) || /^plan de reddit/.test(tarea) || /^investigacion-voz/.test(tarea) || /^reescribir la descripci[oó]n/.test(tarea) || /^imagen de anuncio rechazada/.test(tarea) || /^análisis de landing/.test(tarea)) return null;
  if (/^imagen-ads-/.test(tarea)) return 'claude-falso-imagen-ads.js';
  if (/^modo de investigaci[oó]n/.test(tarea)) return 'claude-falso-modos-investigacion.js';
  if (/^(guion|cambios)\b/.test(tarea)) return MODOS_DE_ESTILOS.has(modo(tarea.split(/\s/)[0])) ? 'claude-falso-estilos.js' : null;
  if (/^continuidad-/.test(tarea)) return 'claude-falso-continuidad.js';
  if (/^rehacer\b/.test(tarea)) return 'claude-falso-rehacer.js';
  const fam = familiaDelTexto(texto);
  if (fam === 'musical' || fam === 'historia-musical') return 'claude-falso-cantados.js';
  if (fam === 'hablado') return 'claude-falso-hablado.js';
  if (fam === 'ugc') return 'claude-falso-ugc.js';
  if (fam === 'voz-en-off' || fam === 'continuidad' || fam === 'objeto-parlante') return 'claude-falso-compartidas.js';
  return null;
}

let hijo = null; // el falso propio al que se le paso la sesion
let vistoPrimero = false;

const rl = readline.createInterface({ input: process.stdin });
let cola = Promise.resolve();
rl.on('line', (linea) => {
  if (hijo) return hijo.stdin.write(linea + '\n');
  let ev;
  try {
    ev = JSON.parse(linea);
  } catch {
    return;
  }
  if (ev.type !== 'user') return;
  const c = ev.message?.content;
  const texto = typeof c === 'string' ? c : Array.isArray(c) ? c.map((x) => x?.text || '').join('\n') : '';
  if (!vistoPrimero) {
    vistoPrimero = true;
    const otro = especialista(texto);
    if (otro) {
      hijo = spawn(process.execPath, [path.join(AQUI, otro), ...args], { cwd: process.cwd(), env: { ...process.env, FALSO_DESPACHADO: '1' }, stdio: ['pipe', 'inherit', 'inherit'] });
      hijo.stdin.on('error', () => {});
      hijo.on('exit', (codigo) => process.exit(codigo ?? 0));
      hijo.stdin.write(linea + '\n');
      return;
    }
  }
  cola = cola.then(() => alMensaje(texto));
});
rl.on('close', () => {
  if (hijo) hijo.stdin.end();
  else cola.then(() => process.exit(0));
});
