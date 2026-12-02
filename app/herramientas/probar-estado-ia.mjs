// Prueba del «Estado de la IA» de la Oficina (lib/estado-ia.js + lib/ia/fallas.js), sin internet ni gastar:
//   node app/herramientas/probar-estado-ia.mjs
// Usa una app de prueba (PUERTO=4987: sus propios ajustes en temp/_modo-prueba-4987/) y páginas de estado simuladas.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';

process.env.PUERTO = '4987';
delete process.env.AIA_MOTOR;
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'estado-ia-'));
const claves = await import('../server/lib/claves.js');
claves._paraPruebas({ archivo: path.join(TMP, '.env') });
fs.writeFileSync(path.join(TMP, '.env'), '# sin claves\n');
const { TEMP, CONFIG } = await import('../server/lib/rutas.js');
const { guardarConfig, leerConfig } = await import('../server/lib/config.js');
const salud = await import('../server/lib/salud.js');
const fallas = await import('../server/lib/ia/fallas.js');
const { estadoDeLaIA, cambiar, escucharEstadoIA } = await import('../server/lib/estado-ia.js');

const resultados = [];
const check = (nombre, ok, detalle) => {
  resultados.push(Boolean(ok));
  console.log(`${ok ? 'OK   ' : 'FALLA'} ${nombre}${ok ? '' : `\n      ${JSON.stringify(detalle)?.slice(0, 600)}`}`);
};

const vacia = { status: { indicator: 'none' }, components: [], incidents: [] };
const servidor = http.createServer((req, res) => res.writeHead(200, { 'Content-Type': 'application/json' }).end(JSON.stringify(req.url === '/meta' ? [] : vacia)));
await new Promise((r) => servidor.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${servidor.address().port}`;
salud._paraPruebas({ claude: `${base}/c`, openai: `${base}/o`, elevenlabs: `${base}/e`, meta: `${base}/meta` });

// un anuncio de mentira con 3 clips de Omni Flash 1.2 que necesitaron reintentos (el registro de gasto)
const slug = `_prueba-estado-ia-${process.pid}`;
const gasto = path.join(TEMP, slug, 'app', 'gasto');
const configAntes = fs.existsSync(CONFIG) ? fs.readFileSync(CONFIG) : null;
try {
  guardarConfig({ motor: 'claude', modelos: { vozEnOff: 'omni', ugc: 'omni' } });

  let d = await estadoDeLaIA({ fresco: true });
  check('Sin fallas: todo funciona y no hay propuestas', d.general === 'operativo' && !d.sugerencias.length && d.escribe.find((x) => x.id === 'claude')?.elegido, d);

  // ---- la IA que escribe
  const err = { ok: false, error: 'Se cortó la conexión' };
  fallas.anotarSesion('claude', { ok: false, cancelado: true });
  fallas.anotarSesion('claude', { ok: false, ocupada: true });
  check('Cancelar o estar ocupada no cuenta como falla', !fallas.fallasDeIA().claude, fallas.fallasDeIA());
  fallas.anotarSesion('claude', err);
  fallas.anotarSesion('claude', err);
  d = await estadoDeLaIA();
  const cl = d.escribe.find((x) => x.id === 'claude');
  check('Dos fallas seguidas: Claude «con fallas», con el error, pero todavía sin propuesta', cl.estado === 'degradado' && /2 sesiones seguidas/.test(cl.detalle) && /Se cortó/.test(cl.detalle) && !d.sugerencias.length, d);
  fallas.anotarSesion('claude', { ...err, limite: true });
  d = await estadoDeLaIA();
  const prop = d.sugerencias.find((s) => s.tipo === 'motor');
  check('Tres fallas seguidas: Claude «sin respuesta» y te propone ChatGPT', d.escribe.find((x) => x.id === 'claude').estado === 'caido' && prop?.accion?.motor === 'codex' && /3 veces/.test(prop.titulo) && /límite de tu plan/.test(prop.detalle), d.sugerencias);
  check('Si ChatGPT no está conectado en esta computadora, te manda a Ajustes en vez de cambiar', prop && (prop.listo || /Ajustes › Conexiones/.test(prop.nota)), prop);
  fallas.anotarSesion('claude', { ok: true });
  d = await estadoDeLaIA();
  check('Una sesión que sale bien borra la racha y la propuesta', d.escribe.find((x) => x.id === 'claude').seguidas === 0 && !d.sugerencias.some((s) => s.tipo === 'motor'), d.escribe);

  // ---- los modelos de kie
  fs.mkdirSync(gasto, { recursive: true });
  const ahora = new Date().toISOString();
  fs.writeFileSync(path.join(gasto, 'corrida.json'), JSON.stringify({ inicio: ahora, fin: ahora, videos: [1, 2, 3].map((n) => ({ archivo: `toma-${n}.mp4`, modelo: 'google/gemini-omni-flash-1-2', intentos: 2 })) }));
  d = await estadoDeLaIA();
  const omni = d.modelos.find((m) => m.nombre === 'Omni Flash 1.2');
  check('El modelo que viene con reintentos sale «con fallas» y marcado como el elegido', omni?.estado === 'degradado' && omni.enUso && !('ids' in omni), d.modelos);
  const ugc = d.sugerencias.find((s) => s.accion?.categoria === 'ugc');
  const voz = d.sugerencias.find((s) => s.accion?.categoria === 'vozEnOff');
  check('Propone otra opción de la misma categoría que no esté fallando (UGC -> Grok Imagine)', ugc?.accion?.opcion === 'grok' && ugc.listo && /Usar Grok Imagine/.test(ugc.boton), d.sugerencias);
  check('…y en la voz en off también, con el costo y que vale desde ahora', voz && voz.accion.opcion !== 'omni' && /desde ahora/.test(voz.nota), voz);
  check('El estado general sube a «con fallas»', ['degradado', 'caido'].includes(d.general), d.general);

  // ---- cambiar con un toque
  let avisos = 0;
  const dejar = escucharEstadoIA(() => avisos++);
  d = await cambiar(ugc.accion);
  check('Tocar «Usar Grok Imagine» lo deja elegido en Ajustes › Modelos y la propuesta de UGC desaparece', leerConfig().modelos?.ugc === 'grok' && !d.sugerencias.some((s) => s.accion?.categoria === 'ugc'), { modelos: leerConfig().modelos, sug: d.sugerencias });
  await new Promise((r) => setTimeout(r, 400));
  check('Las pantallas que escuchan en vivo reciben el cambio', avisos >= 1, avisos);
  fallas.anotarSesion('codex', err);
  await new Promise((r) => setTimeout(r, 600));
  check('Cada sesión que termina también se avisa en vivo', avisos >= 2, avisos);
  dejar();
  let fallo = null;
  try {
    await cambiar({ tipo: 'modelo', categoria: 'ugc', opcion: 'no-existe' });
  } catch (e) {
    fallo = e;
  }
  check('Una opción que no existe se rechaza (400) sin tocar nada', fallo?.status === 400 && leerConfig().modelos?.ugc === 'grok', fallo?.message);
  fallo = null;
  try {
    await cambiar({ tipo: 'motor', motor: 'gemini' });
  } catch (e) {
    fallo = e;
  }
  check('Una IA que no existe se rechaza (400)', fallo?.status === 400, fallo?.message);
} finally {
  servidor.close();
  fs.rmSync(path.join(TEMP, slug), { recursive: true, force: true });
  if (configAntes) fs.writeFileSync(CONFIG, configAntes);
  else fs.rmSync(path.dirname(CONFIG), { recursive: true, force: true });
  fs.rmSync(TMP, { recursive: true, force: true });
}
const ok = resultados.filter(Boolean).length;
console.log(`\n${ok}/${resultados.length} OK`);
process.exit(ok === resultados.length ? 0 : 1);
