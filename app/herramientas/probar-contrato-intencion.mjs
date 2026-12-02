// Prueba del CONTRATO DE INTENCIÓN de los anuncios de imagen (2026-12-02, AG-imagenes), SIN GASTAR NADA.
//   ANUNCIOS_MODO_PRUEBA=1 node app/herramientas/probar-contrato-intencion.mjs        (PUERTO=<n>, por defecto 4502)
// Primero, sin la app (en el proceso):
//   · las tres intenciones se leen del pedido y el campo explícito gana; «solo títulos» manda sobre el agente (A/B/C),
//     «vecinas»/«conceptos» y la réplica (que cambia la modelo); sin anuncio base, no arranca;
//   · compararSoloTitulos acepta solo otro titular y rechaza tocar el producto, la promesa, la escena, la oferta o la
//     composición; el plan de un agente con «variación fiel» no puede traer B ni C;
//   · los títulos salen del cerebro de copy (con su respaldo) y pasan su detector;
//   · las lecciones del producto actual van primero y las de otros no desplazan las propias.
// Después, con la app en MODO PRUEBA (kie simulado, el Claude falso):
//   · un lote del formulario con «solo títulos» + el agente: sin A/B/C, cada pieza es la base con otro titular y el
//     modelo recibe el modo «SAME AD, ONLY A NEW HEADLINE»;
//   · en el chat de imágenes, «mismo anuncio, solo otros títulos» sobre V01: piezas nuevas sin turno de la IA, solo
//     cambia el titular, la base va como referencia; sin títulos ni investigación no inventa ni genera;
//   · «cambia solo el título de V01» ya no va por la ruta rápida del editor.
import fs from 'node:fs';
import path from 'node:path';
import cp from 'node:child_process';
import { fileURLToPath } from 'node:url';

const APP = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const RAIZ = path.resolve(APP, '..');
const PUERTO = Number(process.env.PUERTO) || 4502;
process.env.ANUNCIOS_MODO_PRUEBA = '1';
const BASE = `http://127.0.0.1:${PUERTO}`;
const dormir = (ms) => new Promise((ok) => setTimeout(ok, ms));
let fallas = 0;
let pasan = 0;
const t0 = Date.now();
const check = (que, ok, detalle) => {
  if (ok) pasan++;
  else fallas++;
  console.log(`${ok ? '  ok ' : '  MAL'}  ${que}${ok || detalle === undefined ? '' : `\n        ${JSON.stringify(detalle).slice(0, 900)}`}`);
  return Boolean(ok);
};
const leerJ = (a) => JSON.parse(fs.readFileSync(a, 'utf8'));

const I = await import('../server/lib/imagen-ads/intencion.js');

// ================================================================ 1. sin la app
console.log('\n  Las tres intenciones');
check('«Mismo anuncio, solo otros títulos» → solo_titulos', I.detectarIntencion('Quiero el mismo anuncio pero con otros títulos') === 'solo_titulos');
check('«Cámbiale solo el título a V02» → solo_titulos', I.detectarIntencion('cámbiale solo el título a V02') === 'solo_titulos');
check('«Solo títulos nuevos» → solo_titulos', I.detectarIntencion('solo títulos nuevos por favor') === 'solo_titulos');
check('«Variaciones fieles, muy parecidas» → variacion_fiel', I.detectarIntencion('hazme variaciones fieles, muy parecidas') === 'variacion_fiel');
check('«Explora ideas nuevas» → explorar_ideas', I.detectarIntencion('explora ideas nuevas para este producto') === 'explorar_ideas');
for (const f of ['solo cambia el texto de la oferta a $99.900', 'solo cambia el texto del precio', 'cambia solo el texto del CTA', 'en V02 solo cambia el texto del botón por "Compra ya"', 'solo con texto, sin modelo', 'pon solo texto en la parte de arriba, sin persona', 'cambia solo el titular y la modelo'])
  check(`«${f}» NO es solo títulos (es una edición)`, I.detectarIntencion(f) !== 'solo_titulos', I.detectarIntencion(f));
for (const f of ['cambia solo el titular a rojo', 'pon solo el titular en negrita', 'solo cambia el titular a mayúsculas', 'haz solo el titular más grande', 'pon solo el titular más grande', 'solo el titular en blanco', 'solo el título en la imagen', 'solo un titular, sin más texto', 'solo agranda el titular', 'mueve solo el titular arriba'])
  check(`«${f}» NO es solo títulos (cambia cómo se ve el titular)`, I.detectarIntencion(f) !== 'solo_titulos', I.detectarIntencion(f));
for (const f of ['deja solo el titular', 'borra todo y deja solo el titular', 'que quede solo el titular', 'solo el titular, nada más', 'solo el titular, sin subtítulo', 'cambia solo el titular de lugar', 'cambia solo el titular de posición', 'solo cambia el titular de sitio', 'solo el titular fucsia', 'solo cambia el titular, ponlo celeste', 'solo cambia el titular, que se lea mejor', 'deja solo el titular de la V02', 'deja solo el titular en la V02', 'que quede solo el titular de V02', 'solo el titular de V02, nada más', 'solo el titular de la V02, sin subtítulo', 'cambia solo el titular de V02 de lugar', 'solo cambia el titular de la V02 de sitio', 'solo cambia el titular de V01 de posición', 'cambia solo el titular de V02 de ubicación', 'cambia solo el titular de la V02 al centro', 'cambia solo el titular de la V02, que no se vea cortado'])
  check(`«${f}» NO es solo títulos (no pide texto nuevo)`, I.detectarIntencion(f) !== 'solo_titulos', I.detectarIntencion(f));
for (const f of ['solo cambia el titular por «Baja 5 kilos sin dieta»', 'solo dame otros 4 titulares', 'cambia solo el titular de V02', 'solo cambia los titulares de V01 y V02', 'mismo anuncio con otros títulos'])
  check(`«${f}» sí es solo títulos`, I.detectarIntencion(f) === 'solo_titulos', I.detectarIntencion(f));
check('«Cámbiale solo el titular a V03» sigue siendo solo títulos', I.detectarIntencion('cámbiale solo el titular a V03') === 'solo_titulos');
check('«Solo otros titulares, mismo anuncio» sigue siendo solo títulos', I.detectarIntencion('solo otros titulares, mismo anuncio') === 'solo_titulos');
check('«Que sea fiel a la marca» no es variación fiel', I.detectarIntencion('quiero que sea fiel a la marca') === null);
check('«Cambia el fondo a beige» no es ninguna', I.detectarIntencion('Cambia el fondo de V01 a beige') === null);
check('El campo explícito gana sobre el texto', I.resolverIntencion({ pedido: 'explorar_ideas', texto: 'solo otros títulos' })?.tipo === 'explorar_ideas');
check('…y el alias explorar_conceptos es explorar_ideas', I.normalizarIntencion('explorar_conceptos') === 'explorar_ideas');

console.log('\n  El pedido explícito manda sobre el reparto');
{
  const b = { modo: 'variantes', agente: 'variaciones', rapido: false, fiel: true, referencias: ['entrada/referencias/R01.png'] };
  const avisos = I.aplicarIntencion(b, { tipo: 'solo_titulos', origen: 'pedido' });
  check('«Solo títulos» con el agente: sin agente (sin A/B/C), rápido, fiel y Variantes', !b.agente && b.rapido === true && b.fiel === true && b.modo === 'variantes' && avisos.length >= 1, { b, avisos });
  check('…y deja escrito qué queda fijo', ['producto', 'promesa', 'escena', 'oferta', 'composicion'].every((k) => b.intencion.fijos.includes(k)) && b.intencion.cambia.join() === 'titulo', b.intencion);
  const v = { modo: 'variantes', variacion: 'conceptos', rapido: false, fiel: false, referencias: ['x'], sugeridas: ['F01'] };
  I.aplicarIntencion(v, 'solo_titulos');
  check('«Solo títulos» sobre «Conceptos nuevos»: se quitan los conceptos', !v.variacion && !v.sugeridas && v.rapido === true, v);
  const r = { modo: 'variantes', variacion: 'fieles', replicar: true, rapido: true, referencias: ['x'] };
  I.aplicarIntencion(r, 'solo_titulos');
  check('«Solo títulos» sobre la réplica: no se cambia la modelo ni el escenario', !r.replicar, r);
  const f = { modo: 'variantes', variacion: 'vecinas', rapido: false, fiel: false, referencias: ['x'] };
  I.aplicarIntencion(f, 'variacion_fiel');
  check('«Variación fiel» sobre «Vecinas»: pasa a «fieles»', f.variacion === 'fieles' && f.fiel === true && f.replicar === true, f);
  const ag = { modo: 'variantes', agente: 'variaciones', referencias: ['x'] };
  I.aplicarIntencion(ag, 'variacion_fiel');
  check('«Variación fiel» con el agente: todas A', I.nivelesDeLaIntencion(ag, ['A', 'A', 'B', 'C']).join('') === 'AAAA', ag);
  check('«Explorar ideas» deja el reparto A/B/C', I.nivelesDeLaIntencion({ intencion: { tipo: 'explorar_ideas' } }, ['A', 'B', 'C']).join('') === 'ABC');
  check('Sin anuncio base, «solo títulos» no arranca', /anuncio base/.test(I.faltaParaIntencion({ intencion: { tipo: 'solo_titulos' }, referencias: [] }) || ''));
  const plan = { variaciones: [{ id: 'V01', nivel: 'A', variables: ['ejecucion'], fuente: 'referencia' }, { id: 'V02', nivel: 'B', variables: ['faceta', 'contexto'], fuente: 'referencia' }] };
  const e = I.erroresPlanIntencion(plan, ag);
  check('El plan del agente con «variación fiel» no puede traer B ni cambiar la faceta', e.some((x) => /V02.*nivel A/.test(x)) && e.some((x) => /faceta/.test(x)) && !e.some((x) => /V01/.test(x)), e);
}

console.log('\n  «Solo títulos»: solo cambia el titular');
{
  const base = {
    ad_info: { variation_id: 'V01' },
    global_identity: { color_palette: 'beige y negro' },
    visual_prompt: 'Mujer frente al espejo con el jean. Titular: «LEVANTA TUS GLÚTEOS».',
    text_layers: [
      { reference_function: 'main headline', reference_position: 'arriba', text: 'LEVANTA TUS GLÚTEOS', text_style: 'negra gruesa' },
      { reference_function: 'value proposition', reference_position: 'debajo', text: 'Más redondos y firmes en solo 4 semanas', text_style: 'media' },
      { reference_function: 'offer', reference_position: 'abajo', text: 'Tratamiento completo x3 $189.900', text_style: 'franja' },
    ],
    mandatory_visual_elements: ['el frasco real'],
  };
  const otro = (f) => { const x = structuredClone(base); f(x); return x; };
  const bien = otro((x) => { x.text_layers[0].text = 'EL JEAN SE LLENA ATRÁS'; x.visual_prompt = x.visual_prompt.replace('LEVANTA TUS GLÚTEOS', 'EL JEAN SE LLENA ATRÁS'); });
  check('Otro titular (también citado en la escena): cumple', I.compararSoloTitulos(base, bien).length === 0, I.compararSoloTitulos(base, bien));
  const casos = [
    ['la promesa', (x) => { x.text_layers[1].text = 'Glúteos firmes en 2 semanas'; }, /promesa/],
    ['la oferta', (x) => { x.text_layers[2].text = 'Tratamiento completo x3 $99.900'; }, /oferta/],
    ['la escena', (x) => { x.visual_prompt = 'Mujer en la playa.'; }, /escena/],
    ['la composición (lugar del titular)', (x) => { x.text_layers[0].reference_position = 'abajo'; }, /composici/],
    ['el producto', (x) => { x.mandatory_visual_elements = ['otro frasco']; }, /producto/],
    ['un texto de más', (x) => { x.text_layers.push({ text: 'NUEVO' }); }, /composici/],
  ];
  for (const [que, f, re] of casos) {
    const e = I.compararSoloTitulos(base, otro((x) => { x.text_layers[0].text = 'OTRO TITULAR'; f(x); }));
    check(`Cambiar ${que}: se rechaza`, e.some((m) => re.test(m)), e);
  }
}

console.log('\n  Los títulos salen del cerebro de copy');
{
  const ejemplo = leerJ(path.join(APP, 'herramientas', 'datos-prueba', 'copy-ejemplo.json'));
  const copy = await import('../server/lib/copy/index.js');
  const { pedirCopyDelLote, titulosDelCerebro, precioDeOferta } = await import('../server/lib/imagen-ads/copy-lote.js');
  const { titularesDelLote } = await import('../server/lib/imagen-ads/rapido.js');
  check('El precio sale del bloque de oferta', precioDeOferta('Tratamiento completo x3 $189.900') === '$189.900');
  const lote = `_probar-intencion-${process.pid}`;
  const carpeta = path.join(RAIZ, 'temp', lote);
  fs.mkdirSync(path.join(carpeta, 'app'), { recursive: true });
  // (el producto y la investigación de ejemplo en lugar de los del lote: se usa el cerebro real, en modo prueba)
  const conEjemplo = ({ entrada, ...o }) => copy.escribirCopy({ ...o, entrada: { ...entrada, producto: ejemplo.producto, oferta: ejemplo.oferta, investigacion: ejemplo.investigacion } });
  try {
    const brief = { slug: lote, cantidad: 3, datos: { nombre: 'Curvas Plus' } };
    const c = await pedirCopyDelLote(carpeta, brief, lote, { escribir: conEjemplo });
    check('El lote guarda las opciones del cerebro de copy con su respaldo', c.opciones.length === 3 && c.opciones.every((o) => o.titulo && o.respaldo?.hallazgos?.length), c);
    const salida = leerJ(path.join(carpeta, 'app', 'copy', 'salida.json'));
    const rev = copy.revisarSalida(salida, copy.normalizarEntrada({ ...ejemplo, destino: 'imagen', cantidad: 3 }).entrada);
    check('…y pasan el detector de copy (nada genérico, con respaldo)', rev.ok, rev.errores);
    const tit = titularesDelLote(carpeta, brief, 3);
    check('Los titulares del lote son los del cerebro (no los ganchos ni «Descubre…»)', tit.map((x) => x.titulo).join('|') === c.opciones.map((o) => o.titulo).join('|') && tit.every((x) => /cerebro de copy/.test(x.base)), tit);
    const r = await titulosDelCerebro(carpeta, brief, lote, 2, [c.opciones[0].titulo], { escribir: conEjemplo });
    check('En el chat: títulos nuevos del cerebro, sin repetir los que ya tiene', r.titulos.length === 2 && !r.titulos.some((x) => x.titulo === c.opciones[0].titulo), r);
    const sin = await titulosDelCerebro(carpeta, { ...brief, productoId: null }, lote, 2, []);
    check('Sin investigación: no inventa (dice qué falta)', !sin.titulos.length && sin.faltan.some((f) => /investigaci/.test(f)), sin);
  } finally {
    fs.rmSync(carpeta, { recursive: true, force: true });
  }
}

console.log('\n  Las lecciones del producto actual primero');
{
  const archivo = path.join(RAIZ, 'temp', '_oficina', 'votos-imagenes.json');
  const antes = fs.existsSync(archivo) ? fs.readFileSync(archivo) : null;
  fs.mkdirSync(path.dirname(archivo), { recursive: true });
  // 2 propios viejos y 10 ajenos más nuevos (los ajenos superan el tope de 5)
  const votos = [
    { id: 'p1', productoId: 'mio', voto: 'bien', titular: 'Mío 1' },
    { id: 'p2', productoId: 'mio', voto: 'bien', titular: 'Mío 2' },
    ...Array.from({ length: 10 }, (_, i) => ({ id: `o${i}`, productoId: 'otro', voto: 'bien', titular: `Otro ${i}` })),
  ];
  fs.writeFileSync(archivo, JSON.stringify({ votos }));
  try {
    const v = await import('../server/lib/oficina-votos.js');
    const el = v._paraPruebas.elegir('mio', 'bien', 5);
    check('Con más votos ajenos que el tope, los propios entran primero', el[0].id === 'p2' && el[1].id === 'p1', el.map((x) => x.id));
    check('…y los ajenos solo llenan lo que falta (máx. la mitad del tope)', el.filter((x) => x.productoId === 'otro').length === 3 && el.length === 5, el.map((x) => x.id));
    const txt = v.leccionesParaElModelo('mio');
    check('Para el modelo: los de ESTE producto, y los otros marcados como principio general', /for THIS product[^.]*"Mío 2"/.test(txt) && /OTHER products \(general principles only/.test(txt) && txt.indexOf('Mío 2') < txt.indexOf('Otro'), txt);
    const coord = v.leccionesParaLaCoordinadora('mio');
    check('Para la coordinadora: los ajenos dicen que son de otro producto', /Otro 9.*OTRO producto/.test(coord) && !/Mío 2[^\n]*OTRO producto/.test(coord), coord);
  } finally {
    if (antes) fs.writeFileSync(archivo, antes);
    else fs.rmSync(archivo, { force: true });
  }
}

// ================================================================ 2. con la app en modo prueba
const TMP = fs.mkdtempSync(path.join(RAIZ, 'temp', '_probar-intencion-'));
const ffmpeg = (args) => cp.execFileSync('ffmpeg', ['-v', 'error', '-y', ...args]);
const FOTO = path.join(TMP, 'producto.png');
const GANADOR = path.join(TMP, 'ganador.png');
ffmpeg(['-f', 'lavfi', '-i', 'color=c=0xcc3355:s=640x640', '-frames:v', '1', FOTO]);
ffmpeg(['-f', 'lavfi', '-i', 'color=c=0x3355cc:s=640x640', '-frames:v', '1', GANADOR]);
const ENV = path.join(RAIZ, '.env');
const envPropio = !fs.existsSync(ENV);
// (como las demás pruebas: solo si no hay .env, uno con claves FALSAS, que se borra al terminar; el de verdad no se lee)
if (envPropio) fs.writeFileSync(ENV, '# Lo escribió probar-contrato-intencion.mjs: claves falsas.\nKIE_API_KEY=simulada\nELEVENLABS_API_KEY=simulada\n');
const env = { ...process.env };
for (const k of Object.keys(env)) if (/^(ANTHROPIC_|CLAUDE_CODE_OAUTH|KIE_|ELEVENLABS_|OPENAI_|CODEX_|FALSO_)/i.test(k)) delete env[k];
Object.assign(env, { PUERTO: String(PUERTO), ANUNCIOS_MODO_PRUEBA: '1', ANUNCIOS_PRUEBA_LIMPIO: '1', ANUNCIOS_SIN_GUARDADO: '1', ANUNCIOS_CLAUDE_BIN: path.join(APP, 'server', 'claude', 'pruebas', 'claude-falso.js'), AIA_MOTOR: 'claude' });
const log = fs.createWriteStream(path.join(TMP, 'app.log'));
const app = cp.spawn(process.execPath, ['server/index.js'], { cwd: APP, env, stdio: ['ignore', 'pipe', 'pipe'], detached: true });
app.stdout.pipe(log);
app.stderr.pipe(log);
const creados = { producto: null, lotes: [], chats: [] };

async function pedir(ruta, o = {}) {
  const cuerpo = o.json !== undefined ? JSON.stringify(o.json) : o.cuerpo;
  const headers = { Accept: 'application/json', ...(o.json !== undefined ? { 'Content-Type': 'application/json' } : {}), ...(o.headers || {}) };
  const r = await fetch(BASE + ruta, { method: o.metodo || (cuerpo !== undefined ? 'POST' : 'GET'), headers, body: cuerpo, signal: AbortSignal.timeout(60000) });
  const tipo = r.headers.get('content-type') || '';
  return { st: r.status, datos: tipo.includes('json') ? await r.json().catch(() => null) : await r.text() };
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
    await dormir(1200);
  }
  return { ...ultimo, _seAcaboElTiempo: true };
}
const chatDe = async (id) => (await pedir(`/api/chat-imagenes/${id}`)).datos;
const respuestas = (d) => (d?.mensajes || []).filter((m) => m.de === 'chat');
const quieto = (x) => !x?.pensando && ['listo', 'error'].includes(x?.conductor?.estado);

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
  let r = await pedir('/api/productos', { json: { nombre: 'Curvas Plus', tipo: 'fisico', descripcion: 'Gotas para glúteos y curvas.' } });
  const pid = r.datos?.id;
  creados.producto = pid;
  await pedir(`/api/productos/${pid}/fotos/1`, { metodo: 'PUT', cuerpo: fs.readFileSync(FOTO), headers: { 'Content-Type': 'image/png' } });

  console.log('\n  Formulario: «solo títulos» con el agente pedido');
  r = await pedir('/api/imagen-ads', { json: { productoId: pid, fotoProducto: 1, datos: { nombre: 'Curvas Plus', pais: 'Colombia', idioma: 'es' }, cantidad: 3, formatos: ['1:1'], logo: null, modo: 'variantes', agente: 'variaciones', intencion: 'solo_titulos', usarInvestigacion: false } });
  const lote = r.datos?.lote;
  if (lote) creados.lotes.push(lote);
  const b = r.datos?.brief;
  check('El lote queda con «solo títulos», sin agente ni A/B/C', r.st === 201 && b?.intencion?.tipo === 'solo_titulos' && !b.agente && b.rapido === true && b.modo === 'variantes', b);
  check('Sin subir el anuncio base no arranca', (await pedir(`/api/imagen-ads/${lote}/generar`, { json: { costoMaximoConfirmado: 5 } })).st >= 400);
  r = await pedir(`/api/imagen-ads/${lote}/referencias/1`, { metodo: 'PUT', cuerpo: fs.readFileSync(GANADOR), headers: { 'Content-Type': 'image/png' } });
  const porImagen = (await pedir('/api/imagen-ads/opciones')).datos?.costo?.dolaresPorImagen || 0;
  const carpeta = path.join(RAIZ, 'temp', lote || 'x');
  // sin investigación (y sin títulos tuyos): no inventa títulos ni genera
  r = await pedir(`/api/imagen-ads/${lote}/generar`, { json: { costoMaximoConfirmado: Math.round(porImagen * 3 * 100) / 100 } });
  let vista = await esperar(4, async () => (await pedir(`/api/imagen-ads/${lote}`)).datos, (d) => ['listo', 'error', 'pausado'].includes(d?.conductor?.estado));
  check('Sin investigación: «No te invento títulos» y no genera ninguna imagen', /No te invento t[ií]tulos/.test(JSON.stringify(vista?.conductor || {})) && !fs.existsSync(path.join(carpeta, 'img')), vista?.conductor);
  // con la investigación de ejemplo, el cerebro de copy escribe los títulos del lote (lo mismo que hace la app al armarlo)
  {
    const ejemplo = leerJ(path.join(APP, 'herramientas', 'datos-prueba', 'copy-ejemplo.json'));
    const copy = await import('../server/lib/copy/index.js');
    const { pedirCopyDelLote } = await import('../server/lib/imagen-ads/copy-lote.js');
    const brief = leerJ(path.join(carpeta, 'app', 'brief.json'));
    delete brief.copy;
    await pedirCopyDelLote(carpeta, brief, lote, { escribir: ({ entrada, ...o }) => copy.escribirCopy({ ...o, entrada: { ...entrada, producto: ejemplo.producto, oferta: ejemplo.oferta, investigacion: ejemplo.investigacion } }) });
  }
  r = await pedir(`/api/imagen-ads/${lote}/continuar`, { json: {} });
  check('Con los títulos del cerebro de copy, «Continuar» sigue', r.st === 200, r);
  vista = await esperar(6, async () => (await pedir(`/api/imagen-ads/${lote}`)).datos, (d) => ['listo', 'error'].includes(d?.conductor?.estado));
  const plan = fs.existsSync(path.join(carpeta, 'plan.json')) ? leerJ(path.join(carpeta, 'plan.json')) : null;
  check('Termina con 3 piezas, todas de nivel A y que solo cambian el título', vista?.conductor?.estado === 'listo' && plan?.variaciones?.length === 3 && plan.variaciones.every((x) => x.nivel === 'A' && x.variables?.join() === 'titulo'), { estado: vista?.conductor, plan: plan?.variaciones?.map((x) => [x.id, x.nivel, x.variables]), r: r.st });
  const ads = (plan?.variaciones || []).map((x) => leerJ(path.join(carpeta, `${x.id}.json`)));
  const rotos = ads.slice(1).flatMap((a) => I.compararSoloTitulos(ads[0], a));
  check('…comparadas con la base, solo cambia el titular (3 títulos distintos del cerebro de copy)', ads.length === 3 && !rotos.length && new Set(ads.map((a) => a.text_layers[0].text)).size === 3 && plan.variaciones.every((x) => /cerebro de copy/.test(x.base_titular || '')), { rotos, titulos: ads.map((a) => a.text_layers?.[0]?.text), base: plan?.variaciones?.map((x) => x.base_titular) });
  const prompts = fs.existsSync(path.join(carpeta, 'prompts')) ? fs.readdirSync(path.join(carpeta, 'prompts')).map((n) => fs.readFileSync(path.join(carpeta, 'prompts', n), 'utf8')) : [];
  check('Al modelo de imagen le llega «SAME AD, ONLY A NEW HEADLINE» con la base', prompts.length >= 3 && prompts.every((t) => /SAME AD, ONLY A NEW HEADLINE/.test(t)), prompts.map((t) => t.slice(0, 120)));
  check('No hubo análisis del ganador ni estrategia de la IA', !fs.existsSync(path.join(carpeta, 'analisis-ganador.json')));

  console.log('\n  Chat de imágenes: «solo títulos»');
  r = await pedir('/api/chat-imagenes', { json: { productoId: pid } });
  const id = r.datos?.id;
  const loteChat = r.datos?.lote;
  if (id) creados.chats.push(id);
  if (loteChat) creados.lotes.push(loteChat);
  const cChat = path.join(RAIZ, 'temp', loteChat || 'x');
  let d = await chatDe(id);
  await pedir(`/api/chat-imagenes/${id}/autorizar`, { json: { dolaresPorImagen: d.costo.dolaresPorImagen } });
  await pedir(`/api/chat-imagenes/${id}/mensajes`, { json: { texto: 'Hazme 1 de glúteos', formato: '1:1', cantidad: 1 } });
  d = await esperar(5, () => chatDe(id), (x) => quieto(x) && respuestas(x).length === 1 && (respuestas(x)[0].imagenes || []).every((v) => v.piezas?.['1:1']?.url));
  check('Primero, la IA crea V01', respuestas(d)[0]?.imagenes?.map((x) => x.v).join() === 'V01', respuestas(d)[0]);
  const turnos = () => leerJ(path.join(RAIZ, 'temp', '_chat-imagenes', id, 'chat.json')).turnos;
  const t1 = turnos();
  r = await pedir(`/api/chat-imagenes/${id}/mensajes`, { json: { texto: 'Mismo anuncio, solo otros títulos: «EL JEAN SE LLENA ATRÁS» y «POR FIN MIS CURVAS VOLVIERON»', seleccion: ['V01'] } });
  d = await esperar(5, () => chatDe(id), (x) => quieto(x) && respuestas(x).length === 2 && (respuestas(x)[1].imagenes || []).every((v) => v.piezas?.['1:1']?.url));
  const rs = respuestas(d)[1];
  check('Crea V02 y V03 sin abrir un turno de la IA', rs?.imagenes?.map((x) => x.v).join() === 'V02,V03' && turnos() === t1, { texto: rs?.texto, imagenes: rs?.imagenes?.map((x) => x.v), turnos: [t1, turnos()] });
  check('…y le dice qué queda igual', /producto, la promesa, la escena, la oferta y la composición quedan iguales/.test(rs?.texto || ''), rs?.texto);
  const v1 = leerJ(path.join(cChat, 'V01.json'));
  const v2 = leerJ(path.join(cChat, 'V02.json'));
  const v3 = leerJ(path.join(cChat, 'V03.json'));
  check('V02 y V03 son V01 con otro titular (nada más cambió)', !I.compararSoloTitulos(v1, { ...v2, app_rapido: v1.app_rapido, app_intencion: undefined }).length && v2.text_layers[I.indiceTitular(v2)].text === 'EL JEAN SE LLENA ATRÁS' && v3.text_layers[I.indiceTitular(v3)].text === 'POR FIN MIS CURVAS VOLVIERON', { v1: v1.text_layers, v2: v2.text_layers });
  const planChat = leerJ(path.join(cChat, 'plan.json'));
  check('…en el plan: variante de V01, nivel A, solo el título', ['V02', 'V03'].every((v) => { const x = planChat.variaciones.find((y) => y.id === v); return x?.variante_de === 'V01' && x.nivel === 'A' && x.variables.join() === 'titulo'; }), planChat.variaciones);
  const pr = fs.readdirSync(path.join(cChat, 'prompts')).filter((n) => /^V0[23]_/.test(n)).map((n) => fs.readFileSync(path.join(cChat, 'prompts', n), 'utf8'));
  check('…y el modelo copia la imagen de V01 con el titular nuevo', pr.length >= 2 && pr.every((t) => /SAME AD, ONLY A NEW HEADLINE/.test(t)) && fs.existsSync(path.join(cChat, 'entrada', 'variantes', 'V01.png')), pr.map((t) => t.slice(0, 120)));
  r = await pedir(`/api/chat-imagenes/${id}/mensajes`, { json: { texto: 'Dame 3 versiones, solo otros títulos: «ADIÓS JEAN VACÍO»', seleccion: ['V01'] } });
  d = await esperar(5, () => chatDe(id), (x) => quieto(x) && respuestas(x).length === 3);
  check('Un solo título con 3 pedidas: hace 1 pieza (nunca la misma imagen dos veces) y lo avisa', respuestas(d)[2]?.imagenes?.length === 1 && /Tengo 1 título/.test(respuestas(d)[2]?.texto || ''), respuestas(d)[2]);
  const nAntes = respuestas(d).length;
  const cantAntes = leerJ(path.join(cChat, 'app', 'brief.json')).cantidad;
  r = await pedir(`/api/chat-imagenes/${id}/mensajes`, { json: { texto: 'Cámbiale solo el título a V01', seleccion: [] } });
  d = await esperar(3, () => chatDe(id), (x) => !x?.pensando && respuestas(x).length === nAntes + 1);
  const sinInv = respuestas(d)[nAntes];
  check('«Cámbiale solo el título a V01» no va al editor rápido; sin investigación no inventa ni genera', !sinInv?.rapido && /No te invento títulos/.test(sinInv?.texto || '') && leerJ(path.join(cChat, 'app', 'brief.json')).cantidad === cantAntes && turnos() === t1, sinInv);
  r = await pedir(`/api/chat-imagenes/${id}/mensajes`, { json: { texto: 'solo otros títulos', intencion: 'solo_titulos' } });
  d = await esperar(3, () => chatDe(id), (x) => !x?.pensando && respuestas(x).length === nAntes + 2);
  check('Sin decir a cuál imagen, pregunta (no adivina)', /A cuál imagen/.test(respuestas(d)[nAntes + 1]?.texto || ''), respuestas(d)[nAntes + 1]);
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
  for (const l of creados.lotes) if (l) fs.rmSync(path.join(RAIZ, 'temp', l), { recursive: true, force: true });
  for (const c of creados.chats) fs.rmSync(path.join(RAIZ, 'temp', '_chat-imagenes', c), { recursive: true, force: true });
  if (creados.producto) fs.rmSync(path.join(RAIZ, 'temp', '_productos', creados.producto), { recursive: true, force: true });
  fs.rmSync(path.join(RAIZ, 'temp', `_modo-prueba-${PUERTO}`), { recursive: true, force: true });
  if (envPropio) fs.rmSync(ENV, { force: true });
  if (fallas) console.log(`\n  Registro de la app: ${path.join(TMP, 'app.log')}`);
  else fs.rmSync(TMP, { recursive: true, force: true });
  console.log(`\n  ${pasan} bien, ${fallas} mal · ${Math.round((Date.now() - t0) / 1000)} s\n`);
  process.exit(fallas ? 1 : 0);
}
