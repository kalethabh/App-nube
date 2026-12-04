// Prueba de los modos nuevos de la Investigación (lib/modos-investigacion/, 2026-12-03), SIN GASTAR:
//   node app/herramientas/probar-modos-investigacion.mjs        (PUERTO=<n>, por defecto 4497)
// Primero, sin la app: el puntaje del Radar Temu (igual al de score.py del método), las promesas prohibidas, la
// validación de cada resultado y cuándo toca la revisión diaria. Después arranca la app en MODO PRUEBA con el Claude
// falso y revisa cada modo: que sin el sí no se gasta (428 con el costo), que termina con un resultado válido, el
// orden de las rutas (/api/investigacion/modos no lo toma /:id), los pasos que piden la competencia, el mockup
// (costo antes, títulos que prometen rechazados, la imagen se sirve), la vigilancia (activar con el costo diario,
// «Revisar ahora» y sus alertas), una corrección de un JSON roto, los permisos y el material privado fuera del
// paquete público. Al terminar deja todo como estaba.
import fs from 'node:fs';
import path from 'node:path';
import cp from 'node:child_process';
import { fileURLToPath } from 'node:url';

const APP = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const RAIZ = path.resolve(APP, '..');
const PUERTO = Number(process.env.PUERTO) || 4497;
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

const t0 = Date.now();
const TMP = fs.mkdtempSync(path.join(RAIZ, 'temp', '_probar-modos-inv-'));

// ---------------------------------------------------------------- 1. sin la app
process.env.ANUNCIOS_MODO_PRUEBA = '1';
const temu = await import('../server/lib/modos-investigacion/temu.js');
const { prohibidas } = await import('../server/lib/modos-investigacion/promesas.js');
const M = await import('../server/lib/modos-investigacion/index.js');
const { MODOS, disponible, EXTERNO } = await import('../server/lib/modos-investigacion/modos.js');

console.log('\n  Sin la app');
const anuncios = [
  { goods: 'A', ad: 'a1', media: 'm1', page: 'Temu', mercado: 'US', dias: 2, tipo: 'propio', rank_delta: 350, duplicados: 6, crec_ue: 1, copy: 'Magnetic phone holder' },
  { goods: 'A', ad: 'a2', media: 'm2', page: 'Temu ES', mercado: 'ES', dias: 15, tipo: 'propio', rank_delta: 0, duplicados: 1, crec_ue: 0, copy: 'Soporte' },
  { goods: 'B', ad: 'b1', media: 'm3', page: 'Temu', mercado: 'US', dias: 31, tipo: 'catalogo', rank_delta: 800, duplicados: 1, crec_ue: 0, copy: 'Summer dress floral' },
  { goods: 'C', ad: 'c1', media: 'm4', page: 'Temu', mercado: 'US', dias: 8, tipo: 'catalogo', rank_delta: 120, duplicados: 2, crec_ue: 0, copy: 'Kitchen gadget' },
];
const js = temu.puntuar(anuncios, { C: 1 });
let py = null;
try {
  const ent = path.join(TMP, 'anuncios.json');
  const sal = path.join(TMP, 'candidatos.json');
  const hist = path.join(TMP, 'historial.csv');
  fs.writeFileSync(ent, JSON.stringify(anuncios));
  fs.writeFileSync(hist, 'goods_id,fecha\nC,2026-12-01\n');
  cp.execFileSync('python3', ['-I', path.join(RAIZ, EXTERNO, 'radar-temu', 'radar-temu', 'scripts', 'score.py'), ent, sal, hist], { stdio: 'ignore' });
  py = Object.fromEntries(JSON.parse(fs.readFileSync(sal, 'utf8')).map((r) => [r.goods, r]));
} catch (e) {
  py = { error: String(e.message || e) };
}
check('El puntaje del Radar Temu da lo mismo que score.py del método', py && !py.error && ['A', 'B', 'C'].every((g) => js[g]?.puntaje === py[g]?.puntaje && js[g]?.ropa_probable === py[g]?.ropa_probable), { js, py });
check('El vestido sale como ropa probable (se excluye por defecto)', js.B?.ropa_probable === true && js.A?.ropa_probable === false, js);

check('Promesas: «curar», «eliminar», «quemar grasa» y «garantizado» se rechazan', ['Cura el insomnio', 'Elimina la celulitis', 'Quema grasa abdominal', 'Resultados garantizados'].every((t) => prohibidas(t).length), ['Cura el insomnio', 'Elimina la celulitis'].map(prohibidas));
check('Promesas: lo defendible pasa', ['Ayuda a conciliar el sueño', 'Magnesio para dormir', 'Con 4 plantas'].every((t) => !prohibidas(t).length), ['Ayuda a conciliar el sueño'].map(prohibidas));

const etapaOk = { titulo: 'E', bloques: [{ tipo: 'parrafo', texto: 'x' }], cobertura: 'Meta CO' };
check('Validar: una etapa sin línea de cobertura no pasa', !M.validar('mecanismo-oferta', { titulo: 't', etapas: [{ ...etapaOk, cobertura: '' }], promesas: { promesa: 'Ayuda', se_puede: [], no_se_dice: [] } }).ok);
check('Validar: una promesa que dice «cura» no pasa', !M.validar('mecanismo-oferta', { titulo: 't', etapas: [etapaOk], promesas: { promesa: 'Cura el insomnio', se_puede: [], no_se_dice: [] } }).ok);
check('Validar: el radar de laboratorio pide al menos 3 candidatos', !M.validar('radar-laboratorio', { titulo: 't', etapas: [{ ...etapaOk, bloques: [{ tipo: 'candidatos', items: [{ nombre: 'a' }] }] }] }).ok);
check('Validar: un título de empaque de más de 6 palabras no pasa', !M.validar('nombre-empaque', { titulo: 't', etapas: [etapaOk], nombres: Array.from({ length: 6 }, (_, i) => ({ nombre: `N${i}`, favorito: i === 0 })), titulos: { N0: ['Un título demasiado largo para el frente del empaque'] }, empaque: { formato: 'pouch' } }).ok);
check('Validar: la revisión diaria pide alertas y vistos', !M.validar('vigilancia-diaria', { resumen: 'x' }).ok && M.validar('vigilancia-diaria', { alertas: [], vistos: [] }).ok);

const a8 = new Date('2026-12-03T13:30:00Z'); // 8:30 en Bogotá
check('La revisión diaria toca después de su hora y una sola vez por día', M.tocaHoy({ activa: true, marcas: ['x'], hora: '08:00' }, a8) && !M.tocaHoy({ activa: true, marcas: ['x'], hora: '09:00' }, a8) && !M.tocaHoy({ activa: true, marcas: ['x'], hora: '08:00', ultimoDia: '2026-12-03' }, a8) && !M.tocaHoy({ activa: false, marcas: ['x'], hora: '08:00' }, a8));
check('El material privado está en esta copia: los modos están disponibles', Object.keys(MODOS).filter((k) => !MODOS[k].oculto).every(disponible));

const paquete = fs.readFileSync(path.join(APP, 'herramientas', 'paquete-compartir.mjs'), 'utf8');
const publicar = fs.readFileSync(path.join(RAIZ, 'instalar', '.github', 'workflows', 'publicar-solo.yml'), 'utf8');
check('El material privado queda fuera del paquete para compartir y de la publicación', /_externo/.test(paquete) && /_externo/.test(publicar));
const tareas = fs.readFileSync(path.join(APP, 'server', 'claude', 'tarea-modo-investigacion.md'), 'utf8') + JSON.stringify(MODOS) + fs.readFileSync(path.join(APP, 'server', 'lib', 'modos-investigacion', 'index.js'), 'utf8');
check('Ningún texto que ve el usuario nombra al curso', !/ecomm\s*x/i.test(fs.readFileSync(path.join(APP, 'src', 'pantallas', 'investigacion', 'Modos.jsx'), 'utf8') + fs.readFileSync(path.join(APP, 'src', 'pantallas', 'investigacion', 'Entregable.jsx'), 'utf8')) && /no lo nombres/i.test(tareas));

// ---------------------------------------------------------------- 2. con la app
const env = { ...process.env };
for (const k of Object.keys(env)) if (/^(ANTHROPIC_|CLAUDE_CODE_OAUTH|KIE_|ELEVENLABS_|OPENAI_|CODEX_)/i.test(k)) delete env[k];
Object.assign(env, { PUERTO: String(PUERTO), ANUNCIOS_MODO_PRUEBA: '1', ANUNCIOS_PRUEBA_LIMPIO: '1', ANUNCIOS_SIN_GUARDADO: '1', ANUNCIOS_SIN_VIGILANCIA: '1', ANUNCIOS_CLAUDE_BIN: path.join(APP, 'server', 'claude', 'pruebas', 'claude-falso.js'), AIA_MOTOR: 'claude' });
const log = fs.createWriteStream(path.join(TMP, 'app.log'));
const app = cp.spawn(process.execPath, ['server/index.js'], { cwd: APP, env, stdio: ['ignore', 'pipe', 'pipe'], detached: true });
app.stdout.pipe(log);
app.stderr.pipe(log);
let producto = null;
const creadas = [];

const lanzar = async (modo, cuerpo) => {
  const r = await pedir(`/api/investigacion/modos/${modo}`, { json: cuerpo });
  if (r.datos?.corrida) creadas.push(typeof r.datos.corrida === 'string' ? r.datos.corrida : r.datos.corrida.id);
  return r;
};
const cidDe = (r) => (typeof r.datos?.corrida === 'string' ? r.datos.corrida : r.datos?.corrida?.id);
const terminar = (cid) => esperar(3, async () => (await pedir(`/api/investigacion/modos/corrida/${cid}`)).datos, (d) => d?.corrida && d.corrida.estado !== 'investigando');

async function principal() {
  console.log('\n  Con la app (modo prueba)');
  let arriba = false;
  for (let i = 0; i < 120 && !arriba; i++) {
    try {
      arriba = (await pedir('/api/estilos')).st === 200;
    } catch {
      await dormir(500);
    }
  }
  if (!check('La app de prueba arranca', arriba)) return;

  let r = await pedir('/api/investigacion/modos');
  check('La lista general trae los dos radares y la voz del cliente, disponibles, sin pasar por /api/investigacion/:id', r.st === 200 && r.datos?.modos?.map((m) => m.modo).sort().join() === 'radar-laboratorio,radar-temu,voz-cliente' && r.datos.modos.every((m) => m.disponible), r.datos);

  // ---- el sí antes de gastar
  r = await lanzar('radar-laboratorio', { opciones: { paises: 'Colombia, México' } });
  check('Sin el sí no empieza: 428 con los créditos', r.st === 428 && r.datos?.necesitaConfirmar && r.datos?.creditos?.max === 450, r);
  r = await lanzar('radar-laboratorio', { opciones: { paises: 'Colombia' }, confirmoCreditos: 'si' });
  check('Un «sí» que no es exactamente true tampoco cuenta', r.st === 428, r);
  r = await pedir('/api/investigacion/modos/radar-temu/costo?presupuesto=900');
  check('El presupuesto del Radar Temu se limita a 400', r.st === 200 && r.datos?.creditos?.max === 400, r.datos);

  r = await lanzar('radar-laboratorio', { opciones: { paises: 'Colombia', excluir: 'json roto' }, confirmoCreditos: true });
  const cRadar = cidDe(r);
  check('Con el sí empieza (202)', r.st === 202 && cRadar, r);
  let d = await terminar(cRadar);
  check('Radar de laboratorio: un JSON a medias se corrige y termina lista', d?.corrida?.estado === 'lista' && !d.resultado?.incompleta, d?.corrida);
  const cands = (d?.resultado?.etapas || []).flatMap((e) => e.bloques).filter((b) => b.tipo === 'candidatos').flatMap((b) => b.items);
  check('…con sus candidatos, la cobertura de cada etapa y el resumen de traspaso', cands.length >= 3 && d.resultado.etapas.every((e) => e.cobertura) && /traspaso/i.test(d.resultado.traspaso), { n: cands.length });

  r = await lanzar('radar-temu', { opciones: { paises: 'CO', catalogo: 'effi', presupuesto: 100 }, confirmoCreditos: true });
  d = await terminar(cidDe(r));
  const t601 = (d?.resultado?.etapas || []).flatMap((e) => e.bloques).flatMap((b) => b.items || []).find((x) => x.id === '601');
  const esperado = temu.puntuar(d?.resultado?.anuncios || [])['601']?.puntaje;
  check('Radar Temu: el puntaje lo calcula la app con la fórmula del método', d?.corrida?.estado === 'lista' && t601 && t601.puntaje === esperado, { t601, esperado });
  check('Radar Temu: el catálogo de Effi va como enlace de búsqueda', /effi/i.test(t601?.catalogo?.url || ''), t601?.catalogo);

  // ---- los pasos de un producto
  r = await pedir('/api/productos', { json: { nombre: 'Gomitas de prueba', tipo: 'fisico', descripcion: 'Magnesio para dormir.' } });
  producto = r.datos?.id;
  if (!check('Se crea el producto', r.st === 201 && producto, r)) return;
  r = await pedir(`/api/investigacion/modos?producto=${producto}`);
  check('En el producto aparecen los 3 pasos de la marca propia, sin la competencia hecha', r.st === 200 && r.datos?.modos?.map((m) => m.modo).join() === 'mecanismo-oferta,nombre-empaque,vigilancia' && r.datos.conCompetencia === false, r.datos);
  r = await lanzar('mecanismo-oferta', { producto, opciones: { pais: 'Colombia' }, confirmoCreditos: true });
  check('Mecanismo y oferta pide primero la competencia (409)', r.st === 409, r);
  const dir = path.join(RAIZ, 'temp', '_productos', producto, 'competencia');
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'competencia.json'), JSON.stringify({ marca: 'Rival', pais: 'Colombia', etapas: [{ titulo: 'E1', bloques: [{ tipo: 'parrafo', texto: 'x' }] }], traspaso: 'Resumen de prueba' }));
  r = await pedir(`/api/investigacion/modos?producto=${producto}`);
  check('Con la competencia hecha, se desbloquean', r.datos?.conCompetencia === true, r.datos);

  r = await lanzar('mecanismo-oferta', { producto, opciones: { pais: 'Colombia' }, confirmoCreditos: true });
  d = await terminar(cidDe(r));
  check('Mecanismo y oferta: termina con la promesa y lo que no se dice', d?.corrida?.estado === 'lista' && d.resultado?.promesas?.no_se_dice?.length && d.producto?.nombre === 'Gomitas de prueba', d?.corrida);

  r = await lanzar('nombre-empaque', { producto, opciones: { pais: 'Colombia' } });
  const cNombre = cidDe(r);
  check('Nombre y empaque no gasta créditos de TrendTrack: empieza sin pedir el sí', r.st === 202 && cNombre, r);
  d = await terminar(cNombre);
  check('Nombre y empaque: nombres, títulos del favorito y empaque', d?.corrida?.estado === 'lista' && d.resultado?.nombres?.length >= 6 && d.resultado?.titulos?.Nocturna?.length && d.resultado?.empaque?.formato, d?.corrida);
  const ruta = `/api/investigacion/modos/corrida/${cNombre}/mockup`;
  r = await pedir(ruta, { json: { nombre: 'Nocturna', titulo: 'Magnesio para dormir' } });
  check('El mockup sin el sí: 428 con su costo (kie.ai)', r.st === 428 && r.datos?.costo?.creditos > 0 && r.datos?.costo?.dolares > 0, r);
  r = await pedir(ruta, { json: { nombre: 'Nocturna', titulo: 'Cura el insomnio', confirmoCosto: true } });
  check('Un título que promete curar se rechaza (400)', r.st === 400, r);
  r = await pedir(ruta, { json: { nombre: 'Inventado', titulo: 'Magnesio para dormir', confirmoCosto: true } });
  check('Un nombre que no está en la lista se rechaza (400)', r.st === 400, r);
  r = await pedir(ruta, { json: { nombre: 'Nocturna', titulo: 'Magnesio para dormir', confirmoCosto: true } });
  const archivo = r.datos?.mockup?.archivo;
  check('Con el sí se genera (en modo prueba, sin costo)', r.st === 200 && archivo && r.datos.mockup.prueba === true && r.datos.mockup.costo === 0, r);
  r = await pedir(`/api/investigacion/modos/corrida/${cNombre}/mockups/${archivo}`);
  check('La imagen del mockup se sirve', r.st === 200 && /image\/png/.test(r.tipo), { st: r.st, tipo: r.tipo });
  r = await pedir(`/api/investigacion/modos/corrida/${cNombre}/mockups/..%2F..%2Fcorrida.json`);
  check('No se puede pedir otro archivo por la ruta de los mockups', r.st === 404, r.st);

  r = await lanzar('vigilancia', { producto, opciones: { paises: 'Colombia' }, confirmoCreditos: true });
  const cVig = cidDe(r);
  d = await terminar(cVig);
  check('Vigilancia: el montaje propone marcas y búsquedas por país', d?.corrida?.estado === 'lista' && d.resultado?.marcas?.length >= 3 && d.vigilancia?.activa === false, d?.corrida);
  const rv = `/api/investigacion/modos/corrida/${cVig}/vigilancia`;
  r = await pedir(rv, { metodo: 'PUT', json: { activa: true, hora: '07:30', marcas: ['Marca Uno', 'Marca Dos', 'Marca Falsa'] } });
  check('Activar la revisión diaria sin el sí: 428 con el costo diario y del mes', r.st === 428 && r.datos?.creditos?.max === 15 && r.datos?.creditos?.mes?.max > 0, r);
  r = await pedir(rv, { metodo: 'PUT', json: { activa: true, hora: '07:30', marcas: ['Marca Uno', 'Marca Dos', 'Marca Falsa'], confirmoCreditos: true } });
  check('Con el sí queda activa, solo con las marcas propuestas', r.st === 200 && r.datos?.vigilancia?.activa === true && r.datos.vigilancia.marcas.join() === 'Marca Uno,Marca Dos' && r.datos.vigilancia.hora === '07:30', r.datos);
  r = await pedir(rv, { metodo: 'PUT', json: { activa: true, hora: '08:00', marcas: ['Marca Uno'] } });
  check('Cambiarla ya activa no vuelve a pedir el sí', r.st === 200 && r.datos?.vigilancia?.hora === '08:00', r);
  r = await pedir(`${rv}/ahora`, { json: {} });
  check('«Revisar ahora» sin el sí: 428 con su costo', r.st === 428 && r.datos?.creditos?.max === 15, r);
  r = await pedir(`${rv}/ahora`, { json: { confirmoCreditos: true } });
  check('«Revisar ahora» con el sí empieza la revisión del día', r.st === 202, r);
  if (r.datos?.corrida) creadas.push(cidDe(r));
  d = await esperar(3, async () => (await pedir(`/api/investigacion/modos/corrida/${cVig}`)).datos, (x) => x?.alertas?.length);
  check('…y su alerta queda en la vigilancia', d?.alertas?.[0]?.alertas?.[0]?.tipo === 'nuevo-entrante', d?.alertas);
  r = await pedir(rv, { metodo: 'PUT', json: { activa: false, hora: '08:00', marcas: ['Marca Uno'] } });
  check('Se puede pausar', r.st === 200 && r.datos?.vigilancia?.activa === false, r);
  r = await pedir(`/api/investigacion/modos?producto=${producto}`);
  check('La revisión diaria no aparece como corrida suelta en la lista', !(r.datos?.corridas || []).some((c) => c.modo === 'vigilancia-diaria'), r.datos?.corridas);

  // ---- permisos y origen
  const { seccionesDeSolicitud } = await import('../server/lib/permisos.js');
  check('Lo que gasta o cambia (lanzar, mockup, vigilancia) es solo de la sección Investigación', [['/api/investigacion/modos/radar-temu', 'POST'], [`/api/investigacion/modos/corrida/${cNombre}/mockup`, 'POST'], [`/api/investigacion/modos/corrida/${cVig}/vigilancia`, 'PUT']].every(([x, m]) => JSON.stringify(seccionesDeSolicitud(x, m)) === '["investigacion"]'));
  check('Leer los resultados y los mockups entra por la sección Investigación', [`/api/investigacion/modos`, `/api/investigacion/modos/corrida/${cNombre}/mockups/a.png`].every((x) => seccionesDeSolicitud(x, 'GET').includes('investigacion')));
  r = await pedir('/api/investigacion/modos/radar-temu', { json: { confirmoCreditos: true }, headers: { Origin: 'https://otro-sitio.com' } });
  check('Lanzar desde otra página se rechaza (403)', r.st === 403, r);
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
  // las corridas que hizo esta prueba (y las revisiones diarias que colgaron de ellas)
  for (const cid of fs.existsSync(M.DIR) ? fs.readdirSync(M.DIR) : []) {
    const c = (() => {
      try {
        return JSON.parse(fs.readFileSync(path.join(M.DIR, cid, 'corrida.json'), 'utf8'));
      } catch {
        return null;
      }
    })();
    if (creadas.includes(cid) || (c?.padre && creadas.includes(c.padre))) fs.rmSync(path.join(M.DIR, cid), { recursive: true, force: true });
  }
  fs.rmSync(path.join(RAIZ, 'temp', `_modo-prueba-${PUERTO}`), { recursive: true, force: true });
  if (fallas) console.log(`\n  Registro de la app: ${path.join(TMP, 'app.log')}`);
  else fs.rmSync(TMP, { recursive: true, force: true });
  console.log(`\n  ${pasan} bien, ${fallas} mal · ${Math.round((Date.now() - t0) / 1000)} s\n`);
  process.exit(fallas ? 1 : 0);
}
