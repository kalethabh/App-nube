// Prueba del chat de titulares al final de la investigación de mercado (lib/investigacion-chat.js, 2026-11-29e), SIN GASTAR:
//   node app/herramientas/probar-investigacion-chat.mjs        (PUERTO=<n>, por defecto 4494)
// Arranca la app en MODO PRUEBA con el Claude falso, crea un producto con una investigación y una competencia mínimas y
// revisa: el mensaje vacío (400) y el que llega mientras contesta (409); las 5 propuestas con título, subtítulo y
// contenido; que la IA lee el contexto (investigación, competencia y reglas de titulares); la imagen de referencia (se
// sube, se ve y la IA la lee por su ruta); lo que no se acepta (videos y archivos ilegibles); el historial; el «No me
// gusta» (pide el porqué y se anota en los aprendizajes de los textos, que llegan al siguiente mensaje); una respuesta
// rota; los permisos por sección y «Empezar de nuevo». Al terminar deja todo como estaba.
import fs from 'node:fs';
import path from 'node:path';
import cp from 'node:child_process';
import { fileURLToPath } from 'node:url';

const APP = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const RAIZ = path.resolve(APP, '..');
const PUERTO = Number(process.env.PUERTO) || 4494;
const BASE = `http://127.0.0.1:${PUERTO}`;
const dormir = (ms) => new Promise((ok) => setTimeout(ok, ms));
let fallas = 0;
let pasan = 0;
const check = (que, ok, detalle) => {
  if (ok) pasan++;
  else fallas++;
  console.log(`${ok ? '  ok ' : '  MAL'}  ${que}${ok || detalle === undefined ? '' : `\n        ${JSON.stringify(detalle).slice(0, 900)}`}`);
  return Boolean(ok);
};
async function pedir(ruta, o = {}) {
  const cuerpo = o.json !== undefined ? JSON.stringify(o.json) : o.cuerpo;
  const headers = { Accept: 'application/json', ...(o.json !== undefined ? { 'Content-Type': 'application/json' } : {}), ...(o.headers || {}) };
  const r = await fetch(BASE + ruta, { method: o.metodo || (cuerpo !== undefined ? 'POST' : 'GET'), headers, body: cuerpo, signal: AbortSignal.timeout(60000) });
  const tipo = r.headers.get('content-type') || '';
  return { st: r.status, tipo, datos: tipo.includes('json') ? await r.json().catch(() => null) : await r.arrayBuffer() };
}
async function esperar(minutos, leer, listo) {
  const hasta = Date.now() + minutos * 60000;
  let ultimo = null;
  while (Date.now() < hasta) {
    try {
      ultimo = await leer();
      if (listo(ultimo)) return ultimo;
    } catch (e) {
      ultimo = { error: e.message };
    }
    await dormir(600);
  }
  return { ...ultimo, _seAcaboElTiempo: true };
}
const ultimaIA = (d) => (d?.mensajes?.at(-1)?.de === 'ia' ? d.mensajes.at(-1) : null);

const TMP = fs.mkdtempSync(path.join(RAIZ, 'temp', '_probar-invchat-'));
const APRENDIZAJE = path.join(TMP, 'investigacion-textos.md');
const FOTO = path.join(TMP, 'referencia.png');
cp.execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'lavfi', '-i', 'color=c=0x3355cc:s=600x600', '-frames:v', '1', FOTO]);
const ENV = path.join(RAIZ, '.env');
const envPropio = !fs.existsSync(ENV);
if (envPropio) fs.writeFileSync(ENV, '# Lo escribió probar-investigacion-chat.mjs: claves falsas.\nKIE_API_KEY=simulada\nELEVENLABS_API_KEY=simulada\n');
const env = { ...process.env };
for (const k of Object.keys(env)) if (/^(ANTHROPIC_|CLAUDE_CODE_OAUTH|KIE_|ELEVENLABS_|OPENAI_|CODEX_)/i.test(k)) delete env[k];
Object.assign(env, { PUERTO: String(PUERTO), ANUNCIOS_MODO_PRUEBA: '1', ANUNCIOS_PRUEBA_LIMPIO: '1', ANUNCIOS_SIN_GUARDADO: '1', ANUNCIOS_CLAUDE_BIN: path.join(APP, 'server', 'claude', 'pruebas', 'claude-falso.js'), AIA_MOTOR: 'claude', ANUNCIOS_APRENDIZAJE_TEXTOS: APRENDIZAJE });
const log = fs.createWriteStream(path.join(TMP, 'app.log'));
const app = cp.spawn(process.execPath, ['server/index.js'], { cwd: APP, env, stdio: ['ignore', 'pipe', 'pipe'], detached: true });
app.stdout.pipe(log);
app.stderr.pipe(log);
const t0 = Date.now();
let producto = null;

const sec = (titulo, extra = []) => ({ titulo, bloques: [{ tipo: 'parrafo', texto: `Texto de ${titulo}.` }, ...extra] });
const investigacion = () => ({
  formato: 'documento',
  producto: 'Gotas Chat',
  pais: 'Colombia',
  fecha: '29 de noviembre de 2026',
  color: '#1F4E3D',
  portada: { titulo: 'Gotas Chat', subtitulo: 'gotas · 60 ml', avatar: 'Diana Marcela, la que se siente inflada', quien_compra: '', canal: 'Meta Ads + WhatsApp' },
  claves: { deseo_central: 'Sentirme liviana', beneficio_principal: 'Menos pesadez', puntos_dolor: ['Me siento inflada como un globo', 'No me cierra el jean', 'Ya probé de todo'] },
  secciones: [...Array.from({ length: 13 }, (_, i) => sec(`Sección ${i + 1}`)), sec('Deseo central, propuestas de valor y copy para la landing', [{ tipo: 'guia-visual' }])],
  guia: { mensajes: Array.from({ length: 4 }, (_, i) => ({ seccion: `Mensaje ${i + 1}`, titulo: 'Título', objetivo: 'Objetivo', franja: { beneficio: 'a', tiempo: 'b', deseo: 'c' }, elementos: Array.from({ length: 4 }, () => ({ titulo: 't', texto: 'x' })), maqueta: {} })) },
  fuentes: Array.from({ length: 3 }, (_, i) => ({ titulo: `Fuente ${i}`, url: `https://ejemplo.com/${i}` })),
});
const etapa = (n, extra = []) => ({ titulo: `Etapa ${n}`, bloques: [{ tipo: 'parrafo', texto: `Lo de la etapa ${n}.` }, { tipo: 'caja', estilo: 'oportunidad', titulo: `Oportunidad ${n}`, texto: 'Nadie habla de la pesadez de la tarde.' }, { tipo: 'parrafo', texto: 'Más.' }, ...extra] });
const competencia = () => ({
  marca: 'Marca Rival',
  pais: 'Colombia',
  fecha: '2026-11-29',
  etapas: [etapa(1), etapa(2), etapa(3, [{ tipo: 'hooks', items: [{ texto: 'Bloated?', traduccion: '¿Inflada?', mejorado: 'GANCHO VALIDADO DE PRUEBA', categoria: 'dolor', saturacion: 'baja' }] }]), etapa(4), etapa(5), etapa(6)],
});

async function principal() {
  let arriba = false;
  for (let i = 0; i < 120 && !arriba; i++) {
    try {
      arriba = (await pedir('/api/estilos')).st === 200;
    } catch {
      await dormir(500);
    }
  }
  if (!check('La app de prueba arranca', arriba)) return;

  let r = await pedir('/api/productos', { json: { nombre: 'Gotas Chat', tipo: 'fisico', descripcion: 'Gotas para la pesadez. 20 gotas al día.' } });
  producto = r.datos?.id;
  if (!check('Se crea el producto', r.st === 201 && producto, r)) return;
  const dir = path.join(RAIZ, 'temp', '_productos', producto);
  fs.mkdirSync(path.join(dir, 'investigacion'), { recursive: true });
  fs.mkdirSync(path.join(dir, 'competencia'), { recursive: true });
  fs.writeFileSync(path.join(dir, 'investigacion', 'investigacion.json'), JSON.stringify(investigacion()));
  fs.writeFileSync(path.join(dir, 'competencia', 'competencia.json'), JSON.stringify(competencia()));
  const api = `/api/investigacion/${producto}/chat`;

  r = await pedir(api);
  check('El chat empieza vacío', r.st === 200 && Array.isArray(r.datos?.mensajes) && !r.datos.mensajes.length && r.datos.pensando === false, r);
  r = await pedir('/api/investigacion/no-existe-xyz/chat');
  check('Un producto que no existe da 404', r.st === 404, r);
  r = await pedir(api, { json: { texto: '   ' } });
  check('Un mensaje vacío se rechaza (400)', r.st === 400, r);

  // ---- 5 titulares
  r = await pedir(api, { json: { texto: 'Dame titulares para Meta, despacio' } });
  check('El mensaje se guarda y queda «pensando»', r.st === 200 && r.datos?.mensajes?.at(-1)?.de === 'tu' && r.datos?.pensando === true, r.datos);
  const r2 = await pedir(api, { json: { texto: 'otro' } });
  check('Mientras contesta no se le puede escribir otra vez (409)', r2.st === 409, r2);
  let c = await esperar(3, async () => (await pedir(api)).datos, (d) => d && !d.pensando && ultimaIA(d));
  let m = ultimaIA(c);
  check('Contesta con 5 propuestas', m?.propuestas?.length === 5, c);
  check('Cada propuesta trae ángulo, título, subtítulo y contenido', m?.propuestas?.every((p) => p.angulo && p.titulo && p.subtitulo && p.contenido), m?.propuestas);
  check('La IA leyó la investigación, la competencia y las reglas de titulares', /investigación/.test(m?.texto) && /competencia/.test(m?.texto) && /reglas/.test(m?.texto), m?.texto);
  const ctx = fs.readFileSync(path.join(dir, 'investigacion', 'chat-contexto.md'), 'utf8');
  check('El contexto lleva la investigación, la ficha de dolores, los ganchos validados y Mayaverra', /Me siento inflada como un globo/.test(ctx) && /GANCHO VALIDADO DE PRUEBA/.test(ctx) && /Títulos como Mayaverra/.test(ctx) && /Reglas de conversión/.test(ctx), ctx.slice(0, 600));
  check('No quedan archivos de respuesta sueltos', !fs.readdirSync(path.join(dir, 'investigacion')).some((f) => /^respuesta-/.test(f)), fs.readdirSync(path.join(dir, 'investigacion')));

  // ---- adjuntos
  r = await pedir(`${api}/adjuntos`, { cuerpo: fs.readFileSync(FOTO), headers: { 'Content-Type': 'image/png', 'x-nombre': encodeURIComponent('mi referencia.png') } });
  const adj = r.datos;
  check('Se sube una imagen de referencia', r.st === 200 && adj?.tipo === 'imagen' && /^\/archivos\/investigacion-chat\//.test(adj?.url || ''), r);
  r = await pedir(adj?.url || '/x');
  check('La imagen se ve en la pantalla', r.st === 200 && /^image\//.test(r.tipo), { st: r.st, tipo: r.tipo });
  r = await pedir(`/archivos/investigacion-chat/${producto}/aaaaaaaaaaaa/archivo.png`);
  check('Un adjunto que no existe da 404', r.st === 404, r.st);
  const mp4 = Buffer.concat([Buffer.from([0, 0, 0, 0x18]), Buffer.from('ftypisom'), Buffer.alloc(64)]);
  r = await pedir(`${api}/adjuntos`, { cuerpo: mp4, headers: { 'Content-Type': 'application/octet-stream', 'x-nombre': 'video.mp4' } });
  check('Un video no se acepta aquí (400)', r.st === 400 && /video/i.test(r.datos?.error || ''), r);
  r = await pedir(`${api}/adjuntos`, { cuerpo: Buffer.from([1, 2, 3, 4, 250, 251, 0, 9]), headers: { 'Content-Type': 'application/octet-stream', 'x-nombre': 'raro.bin' } });
  check('Un archivo ilegible se rechaza (400)', r.st === 400, r);

  r = await pedir(api, { json: { texto: 'Hazme 3 titulares con la misma estructura de esta imagen', adjuntos: [adj?.id, 'falso123'] } });
  check('El mensaje va con su imagen (el id falso se ignora)', r.st === 200 && r.datos?.mensajes?.at(-1)?.adjuntos?.length === 1 && r.datos.mensajes.at(-1).adjuntos[0].url === adj?.url, r.datos?.mensajes?.at(-1));
  c = await esperar(3, async () => (await pedir(api)).datos, (d) => d && !d.pensando && ultimaIA(d) && d.mensajes.length >= 4);
  m = ultimaIA(c);
  check('Lee la imagen de referencia y da las 3 propuestas con su estructura', m?.propuestas?.length === 3 && /estructura de tu imagen/.test(m?.texto || ''), m);
  check('Recuerda la conversación (lleva los mensajes anteriores)', /\(2 mensajes tuyos\)/.test(m?.texto || ''), m?.texto);

  // ---- me gusta / no me gusta
  r = await pedir(`${api}/${m?.id}/0`, { metodo: 'PUT', json: { gusta: false } });
  check('«No me gusta» sin el porqué se rechaza (400)', r.st === 400, r);
  r = await pedir(`${api}/${m?.id}/0`, { metodo: 'PUT', json: { gusta: false, porque: 'muy largo, quiero títulos de 4 palabras' } });
  check('«No me gusta, porque…» queda en la propuesta', r.st === 200 && r.datos?.mensajes?.at(-1)?.propuestas?.[0]?.voto === 'no', r.datos?.mensajes?.at(-1)?.propuestas?.[0]);
  r = await pedir(`${api}/${m?.id}/1`, { metodo: 'PUT', json: { gusta: true } });
  check('«Me gusta» queda en la propuesta', r.st === 200 && r.datos?.mensajes?.at(-1)?.propuestas?.[1]?.voto === 'si', r.datos?.mensajes?.at(-1)?.propuestas?.[1]);
  r = await pedir(`${api}/${m?.id}/99`, { metodo: 'PUT', json: { gusta: true } });
  check('Calificar una propuesta que no existe da 404', r.st === 404, r);
  const apr = fs.existsSync(APRENDIZAJE) ? fs.readFileSync(APRENDIZAJE, 'utf8') : '';
  check('Se anota en los aprendizajes de los textos', /NO le gustó \(muy largo, quiero títulos de 4 palabras\)/.test(apr) && /LE GUSTÓ/.test(apr), apr);

  r = await pedir(api, { json: { texto: '¿Qué ángulo pruebo primero?' } });
  c = await esperar(3, async () => (await pedir(api)).datos, (d) => d && !d.pensando && ultimaIA(d) && d.mensajes.length >= 6);
  m = ultimaIA(c);
  check('Una pregunta se contesta sin propuestas', m && !m.propuestas && /Respuesta de prueba/.test(m.texto), m);
  check('Lo aprendido llega al siguiente mensaje', /aprendizajes/.test(m?.texto || ''), m?.texto);

  r = await pedir(api, { json: { texto: 'Dame titulares pero json roto' } });
  c = await esperar(3, async () => (await pedir(api)).datos, (d) => d && !d.pensando && ultimaIA(d) && d.mensajes.length >= 8);
  m = ultimaIA(c);
  check('Si la IA no entrega bien, lo dice sin romperse', /No pude contestar/.test(m?.texto || '') && !m?.propuestas, m);

  // ---- permisos por sección
  const { seccionesDeSolicitud } = await import('../server/lib/permisos.js');
  check('Con el ingreso prendido, el chat va en la sección Investigación', JSON.stringify(seccionesDeSolicitud(api, 'POST')) === '["investigacion"]' && JSON.stringify(seccionesDeSolicitud(`/archivos/investigacion-chat/${producto}/a/b.png`, 'GET')) === '["investigacion"]', [seccionesDeSolicitud(api, 'POST'), seccionesDeSolicitud(`/archivos/investigacion-chat/${producto}/a/b.png`, 'GET')]);

  // ---- empezar de nuevo
  r = await pedir(api, { metodo: 'DELETE' });
  check('«Empezar de nuevo» borra la conversación y sus archivos', r.st === 200 && !r.datos?.mensajes?.length && !fs.existsSync(path.join(dir, 'investigacion', 'chat-adjuntos')) && !fs.existsSync(path.join(dir, 'investigacion', 'chat.json')), r);
  check('La investigación sigue intacta', fs.existsSync(path.join(dir, 'investigacion', 'investigacion.json')), null);
}

try {
  await principal();
} catch (e) {
  check('La prueba no se cae', false, String(e?.stack || e));
} finally {
  try {
    process.kill(-app.pid, 'SIGTERM');
    await dormir(1500);
    process.kill(-app.pid, 'SIGKILL');
  } catch {
    /* ya cerró */
  }
  if (producto) fs.rmSync(path.join(RAIZ, 'temp', '_productos', producto), { recursive: true, force: true });
  fs.rmSync(path.join(RAIZ, 'temp', `_modo-prueba-${PUERTO}`), { recursive: true, force: true });
  if (envPropio) fs.rmSync(ENV, { force: true });
  if (fallas) console.log(`\n  Registro de la app: ${path.join(TMP, 'app.log')}`);
  else fs.rmSync(TMP, { recursive: true, force: true });
  console.log(`\n  ${pasan} bien, ${fallas} mal · ${Math.round((Date.now() - t0) / 1000)} s\n`);
  process.exit(fallas ? 1 : 0);
}
