// Prueba de la PAPELERA con la app de verdad (rutas/papelera.js, biblioteca.js y carpetas.js), en modo prueba y sin gastar:
// borrar un avatar, un clip, una música, un archivo de carpeta y una carpeta entera; verlos en la papelera, devolverlos,
// el choque de nombres, «borrar para siempre» con confirmación y que otro sitio no pueda tocarla.
// Usa una biblioteca aislada (ANUNCIOS_BIBLIOTECA_PRUEBA=1) y una papelera aislada (temp/_modo-prueba-<puerto>/papelera).
//   node app/herramientas/probar-papelera-app.mjs        (PUERTO=<n>, por defecto 4493)
import fs from 'node:fs';
import path from 'node:path';
import cp from 'node:child_process';
import { fileURLToPath } from 'node:url';

const APP = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const RAIZ = path.resolve(APP, '..');
const PUERTO = Number(process.env.PUERTO) || 4493;
const BASE = `http://127.0.0.1:${PUERTO}`;
const PRUEBA = path.join(RAIZ, 'temp', `_modo-prueba-${PUERTO}`);
const BIB = path.join(PRUEBA, 'biblioteca');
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
  const r = await fetch(BASE + ruta, { method: o.metodo || (cuerpo !== undefined ? 'POST' : 'GET'), headers, body: cuerpo, signal: AbortSignal.timeout(30000) });
  return { st: r.status, datos: await r.json().catch(() => null) };
}
const escribir = (f, v) => {
  fs.mkdirSync(path.dirname(f), { recursive: true });
  fs.writeFileSync(f, v);
  return f;
};

// una biblioteca de mentira: un avatar, un clip (con su video) y una música
fs.rmSync(PRUEBA, { recursive: true, force: true });
const AVATAR = path.join(BIB, 'avatares', 'ugc', 'laura-prueba');
escribir(path.join(AVATAR, 'protagonista.png'), 'png de laura');
escribir(path.join(AVATAR, 'avatar.json'), JSON.stringify({ id: 'laura-prueba', nombre: 'Laura', estilo: 'ugc', creado: Date.now(), personas: [{ rol: 'protagonista', nombre: 'Protagonista', imagen: 'protagonista.png' }] }));
const CLIPS = path.join(BIB, 'clips', 'estilo-pixar');
const clip = ['mp4', 'png', 'json'].map((x) => escribir(path.join(CLIPS, `drenaje-prueba.${x}`), x === 'json' ? JSON.stringify({ nombre: 'Drenaje', tipo: 'mecanismo' }) : `clip ${x}`));
const AUDIOS = path.join(BIB, 'audios', 'general');
escribir(path.join(AUDIOS, 'musica-prueba.mp3'), 'mp3');
escribir(path.join(AUDIOS, 'musica-prueba.json'), JSON.stringify({ nombre: 'Música alegre', tipo: 'musica' }));

const env = { ...process.env };
for (const k of Object.keys(env)) if (/^(ANTHROPIC_|CLAUDE_CODE_OAUTH|KIE_|ELEVENLABS_|OPENAI_|CODEX_)/i.test(k)) delete env[k];
Object.assign(env, { PUERTO: String(PUERTO), ANUNCIOS_MODO_PRUEBA: '1', ANUNCIOS_BIBLIOTECA_PRUEBA: '1', ANUNCIOS_PRUEBA_LIMPIO: '1', ANUNCIOS_SIN_GUARDADO: '1', OFICINA_SIN_SEGUIMIENTO: '1' });
const app = cp.spawn(process.execPath, ['server/index.js'], { cwd: APP, env, stdio: ['ignore', 'pipe', 'pipe'], detached: true });
let log = '';
app.stdout.on('data', (d) => (log += d));
app.stderr.on('data', (d) => (log += d));
let carpetaId = null;

try {
  let arriba = false;
  for (let i = 0; i < 60 && !arriba; i++) {
    await dormir(500);
    arriba = await fetch(`${BASE}/api/papelera`).then((r) => r.ok).catch(() => false);
  }
  if (!check('La app de prueba arranca', arriba, log.slice(-1500))) throw new Error('sin app');

  const lista = async () => (await pedir('/api/papelera')).datos?.elementos || [];
  check('La papelera empieza vacía', (await lista()).length === 0);

  // ---- Biblioteca
  let r = await pedir('/api/biblioteca/avatares/ugc/laura-prueba', { metodo: 'DELETE', headers: { Origin: 'https://otro.com' } });
  check('Otro sitio no puede borrar un avatar', r.st === 403 && fs.existsSync(AVATAR), r);
  r = await pedir('/api/biblioteca/avatares/ugc/laura-prueba', { metodo: 'DELETE' });
  const idAvatar = r.datos?.papelera;
  check('Borrar un avatar lo manda a la papelera (no lo borra)', r.st === 200 && idAvatar && !fs.existsSync(AVATAR), r);
  r = await pedir('/api/biblioteca/clips/estilo-pixar/drenaje-prueba', { metodo: 'DELETE' });
  const idClip = r.datos?.papelera;
  check('Borrar un clip manda sus tres archivos (el video incluido) a la papelera', r.st === 200 && idClip && clip.every((f) => !fs.existsSync(f)), r);
  r = await pedir('/api/biblioteca/audios/general/musica-prueba', { metodo: 'DELETE' });
  const idAudio = r.datos?.papelera;
  check('Borrar una música también va a la papelera', r.st === 200 && idAudio && !fs.existsSync(path.join(AUDIOS, 'musica-prueba.mp3')), r);
  const l = await lista();
  check('La papelera los muestra con su nombre', ['Laura', 'Drenaje', 'Música alegre'].every((n) => l.some((e) => e.nombre === n)), l);

  r = await pedir(`/api/papelera/${idAvatar}/restaurar`, { metodo: 'POST', headers: { Origin: 'https://otro.com' } });
  check('Otro sitio no puede restaurar', r.st === 403, r);
  r = await pedir(`/api/papelera/${idAvatar}/restaurar`, { metodo: 'POST' });
  const avatares = (await pedir('/api/biblioteca')).datos?.avatares || [];
  check('Restaurar el avatar lo devuelve a la biblioteca', r.st === 200 && avatares.some((a) => a.id === 'laura-prueba'), { r, avatares });
  r = await pedir(`/api/papelera/${idClip}/restaurar`, { metodo: 'POST' });
  const clips = (await pedir('/api/biblioteca/clips')).datos?.clips || [];
  check('Restaurar el clip devuelve su video', r.st === 200 && clips.some((c) => c.id === 'drenaje-prueba' && c.video), { r, clips });

  escribir(path.join(AUDIOS, 'musica-prueba.mp3'), 'otra música con el mismo nombre');
  r = await pedir(`/api/papelera/${idAudio}/restaurar`, { metodo: 'POST' });
  check('Si ya hay algo con el mismo nombre, no lo pisa (409)', r.st === 409 && fs.readFileSync(path.join(AUDIOS, 'musica-prueba.mp3'), 'utf8') === 'otra música con el mismo nombre', r);

  // ---- Carpetas
  r = await pedir('/api/carpetas', { json: { nombre: `Probar papelera ${process.pid}` } });
  carpetaId = r.datos?.id;
  check('Crear una carpeta de prueba', r.st === 200 && carpetaId, r);
  const foto = await fetch(`${BASE}/api/carpetas/${carpetaId}/archivos`, { method: 'POST', headers: { 'Content-Type': 'image/png', 'X-Nombre': 'foto.png' }, body: Buffer.from('png falso') }).then((x) => x.json());
  r = await pedir(`/api/carpetas/${carpetaId}/archivo/imagenes/${encodeURIComponent(foto.nombre)}`, { metodo: 'DELETE' });
  const idFoto = r.datos?.papelera;
  check('Quitar un archivo de una carpeta lo manda a la papelera', r.st === 200 && idFoto && r.datos.imagenes.length === 0, r);
  r = await pedir(`/api/papelera/${idFoto}/restaurar`, { metodo: 'POST' });
  check('Y vuelve a la carpeta', r.st === 200 && (await pedir(`/api/carpetas/${carpetaId}`)).datos?.imagenes?.length === 1, r);
  r = await pedir(`/api/carpetas/${carpetaId}`, { metodo: 'DELETE' });
  const idCarpeta = r.datos?.papelera;
  check('Borrar la carpeta entera la manda a la papelera', r.st === 200 && idCarpeta && !fs.existsSync(path.join(RAIZ, 'temp', '_carpetas', carpetaId)), r);
  r = await pedir(`/api/papelera/${idCarpeta}/restaurar`, { metodo: 'POST' });
  const vuelta = (await pedir(`/api/carpetas/${carpetaId}`)).datos;
  check('Restaurar la carpeta la devuelve con su contenido', r.st === 200 && vuelta?.imagenes?.length === 1, { r, vuelta });

  // ---- Borrar para siempre
  r = await pedir(`/api/papelera/${idAudio}`, { metodo: 'DELETE', json: {} });
  check('«Borrar para siempre» sin confirmar no borra', r.st === 400 && (await lista()).some((e) => e.id === idAudio), r);
  r = await pedir(`/api/papelera/${idAudio}`, { metodo: 'DELETE', json: { confirmar: true }, headers: { Origin: 'https://otro.com' } });
  check('Otro sitio no puede borrar para siempre', r.st === 403, r);
  r = await pedir(`/api/papelera/${idAudio}`, { metodo: 'DELETE', json: { confirmar: true } });
  check('Confirmado, se borra para siempre', r.st === 200 && !(await lista()).some((e) => e.id === idAudio), r);
  r = await pedir('/api/papelera/..%2F..%2Fapp/restaurar', { metodo: 'POST' });
  check('Un id raro no toca nada', r.st === 404, r);
  check('La papelera de prueba está aparte de la del usuario', fs.existsSync(path.join(PRUEBA, 'papelera')));
} catch (e) {
  if (e.message !== 'sin app') check('La prueba terminó sin errores', false, String(e.stack || e));
} finally {
  // la carpeta de prueba: a la papelera y de ahí para siempre (nunca rmSync sobre temp/_carpetas)
  if (carpetaId) {
    const r = await pedir(`/api/carpetas/${carpetaId}`, { metodo: 'DELETE' }).catch(() => null);
    if (r?.datos?.papelera) await pedir(`/api/papelera/${r.datos.papelera}`, { metodo: 'DELETE', json: { confirmar: true } }).catch(() => null);
  }
  try {
    process.kill(-app.pid);
  } catch {
    app.kill();
  }
  await dormir(300);
  fs.rmSync(PRUEBA, { recursive: true, force: true });
  console.log(`\n${pasan} pasan, ${fallas} fallan`);
  process.exit(fallas ? 1 : 0);
}
