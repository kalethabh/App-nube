// Prueba de «Reddit fijo en cada investigación» (2026-12-04, AG-investigacion), SIN GASTAR: modo prueba, Claude falso
// y Apify simulado (nunca sale a internet; el token es falso y no se lee ni escribe el .env).
//   node app/herramientas/probar-reddit-fijo.mjs
// Revisa: el costo total (Reddit + Amazon, YouTube y TikTok marcados) contra el tope, que Reddit entra solo y sin el sí
// no se lanza nada, que sin clave sigue con la web, que la voz alimenta el informe (bloque "voz" y citas con link en el
// avatar y los puntos de dolor) y «Leer Reddit ahora» con Apify simulado en cuatro casos: resultados, sin saldo, falla
// y vacío. Al terminar deja todo como estaba.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const APP = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const RAIZ = path.resolve(APP, '..');
for (const k of Object.keys(process.env)) if (/^(ANTHROPIC_|CLAUDE_CODE_OAUTH|KIE_|ELEVENLABS_|OPENAI_|CODEX_|APIFY_)/i.test(k)) delete process.env[k];
Object.assign(process.env, { ANUNCIOS_MODO_PRUEBA: '1', ANUNCIOS_PRUEBA_LIMPIO: '1', ANUNCIOS_SIN_GUARDADO: '1', AIA_MOTOR: 'claude', ANUNCIOS_CLAUDE_BIN: path.join(APP, 'server', 'claude', 'pruebas', 'claude-falso.js') });

const fuentes = await import('../server/lib/apify-fuentes.js');
const apify = await import('../server/lib/apify-reddit.js');
const invReddit = await import('../server/lib/investigacion-reddit.js');
const inv = await import('../server/lib/investigacion.js');
const { lanzar } = await import('../server/lib/investigacion-lanzar.js');
const { PRODUCTOS } = await import('../server/lib/productos.js');

let fallas = 0;
let pasan = 0;
const check = (que, ok, detalle) => {
  if (ok) pasan++;
  else fallas++;
  console.log(`${ok ? '  ok ' : '  MAL'}  ${que}${ok || detalle === undefined ? '' : `\n        ${JSON.stringify(detalle).slice(0, 900)}`}`);
  return Boolean(ok);
};
const dormir = (ms) => new Promise((ok) => setTimeout(ok, ms));

const ID = `prueba-reddit-fijo-${process.pid}`;
const DIR = path.join(PRODUCTOS, ID);
const AJUSTES = path.join(RAIZ, 'temp', '_investigacion', 'apify.json');
const ajustesAntes = fs.existsSync(AJUSTES) ? fs.readFileSync(AJUSTES) : null;
const escribir = (rel, d) => {
  fs.mkdirSync(path.dirname(path.join(DIR, rel)), { recursive: true });
  fs.writeFileSync(path.join(DIR, rel), typeof d === 'string' ? d : JSON.stringify(d, null, 2));
};
const leerInv = () => JSON.parse(fs.readFileSync(path.join(DIR, 'investigacion', 'investigacion.json'), 'utf8'));

const PLAN = { terminos: { es: ['barriga inflada', 'hinchazón después de comer'], en: ['bloating after eating'] }, subreddits: ['ibs'], meses: 12 };
const sec = (titulo, bloques = [{ tipo: 'parrafo', texto: `Texto de ${titulo}.` }]) => ({ titulo, bloques });
const TITULOS = ['Resumen ejecutivo', 'Ficha del producto', 'Panorama del mercado en Colombia', 'Problemas que resuelve', 'Problema y solución, con el sentimiento de las comunidades', 'Barrido por plataformas', 'Puntos de dolor en las reseñas', 'Impulso de compra', 'Beneficios que evalúa el cliente (en orden de prioridad)', 'Los 5 resultados deseados', 'Tiempos de transformación', 'Avatar principal', 'Recomendaciones estratégicas'];
const docSinVoz = () => ({
  formato: 'documento',
  producto: 'Gotas de prueba',
  pais: 'Colombia',
  fecha: '4 de diciembre de 2026',
  color: '#1F4E3D',
  portada: { titulo: 'Gotas de prueba', subtitulo: 'gotas · 60 ml', avatar: 'Diana Marcela, la que se siente inflada', quien_compra: '', canal: 'Meta Ads + WhatsApp' },
  claves: { deseo_central: 'Sentirme liviana', beneficio_principal: 'Menos pesadez', puntos_dolor: ['Me siento inflada', 'No me cierra el jean', 'Ya probé de todo'] },
  secciones: [...TITULOS.map((t) => sec(t)), sec('Deseo central, propuestas de valor y copy para la landing', [{ tipo: 'guia-visual' }])],
  guia: { mensajes: Array.from({ length: 4 }, (_, i) => ({ seccion: `Mensaje ${i + 1}`, titulo: 'Título', objetivo: 'Objetivo', franja: { beneficio: 'a', tiempo: 'b', deseo: 'c' }, elementos: Array.from({ length: 4 }, () => ({ titulo: 't', texto: 'x' })), maqueta: {} })) },
  fuentes: Array.from({ length: 3 }, (_, i) => ({ titulo: `Fuente ${i}`, url: `https://ejemplo.com/${i}` })),
  voz_cliente: { fuente: 'busqueda-web', estado: 'sin-clave', motivo: 'No había clave.' },
});

async function esperarFin() {
  for (let i = 0; i < 240; i++) {
    const t = inv.estado(ID)?.tarea;
    if (t && t.estado !== 'investigando') return t;
    await dormir(250);
  }
  return inv.estado(ID)?.tarea;
}

try {
  escribir('producto.json', { id: ID, nombre: 'Gotas de prueba', descripcion: 'Gotas para la barriga inflada.', fotos: ['foto-1.png'], creado: new Date().toISOString(), app: 'App-nube' });
  escribir('foto-1.png', 'x');
  fs.mkdirSync(path.dirname(AJUSTES), { recursive: true });
  fs.writeFileSync(AJUSTES, JSON.stringify({ topeUsd: 1 }));

  console.log('\n1. El costo total contra el mismo tope');
  const solo = invReddit.estimarTodo(PLAN, {});
  const con = invReddit.estimarTodo(PLAN, { extras: ['amazon', 'tiktok', 'nada'], pais: 'Colombia' });
  check('Solo Reddit: el total es el de Reddit', solo.costoUsd === solo.reddit.costoUsd && Object.keys(solo.porFuente).join() === 'reddit', solo);
  check('Con Amazon y TikTok: el total suma las tres y descarta lo que no es una fuente', Object.keys(con.porFuente).join() === 'reddit,amazon,tiktok' && Math.abs(con.costoUsd - (con.reddit.costoUsd + con.extras.costoUsd)) < 0.011, con.porFuente);
  check('El tope es el de Ajustes (US$1) y cuenta el total', con.topeUsd === 1 && con.pasaTope === con.costoUsd > 1, con);
  const chico = invReddit.estimarTodo(PLAN, { extras: ['amazon', 'youtube', 'tiktok'], topeUsd: 0.3 });
  check('Con un tope chico, el total con las tres casillas pasa el tope', chico.pasaTope === true, chico);

  fuentes._paraPruebas({ token: 'token-falso-de-prueba' });
  const p = await invReddit.proponerPlan(ID, { plan: PLAN, pais: 'Colombia', extras: ['youtube'] });
  check('El plan trae el total, el precio de cada casilla y la casilla marcada', p.total?.porFuente?.youtube && p.precios?.amazon?.costoUsd > 0 && p.precios?.tiktok?.costoUsd > 0 && p.extras.join() === 'youtube', p);
  const pp = await invReddit.proponerPlan(ID, { plan: { ...PLAN, posts: 25, comentarios: 25 }, extras: ['amazon'], topeUsd: 1 });
  check('Si el total pasa el tope, «Ajustar a mi tope» deja a Reddit lo que sobra y el total cabe', pp.total.pasaTope && pp.ajustado && !pp.ajustado.total.pasaTope, { total: pp.total?.costoUsd, ajustado: pp.ajustado?.total });

  console.log('\n2. Reddit entra solo y con un solo sí');
  const falsos = () => {
    const l = { mercado: 0, ultimo: null, comp: 0 };
    return {
      l,
      deps: {
        mercado: { investigar: (_id, o) => ((l.mercado += 1), (l.ultimo = o), { tarea: 't1' }), estadoVigente: () => ({ fin: null }) },
        competencia: { investigar: () => ((l.comp += 1), { tarea: 'c1' }), estadoVigente: () => ({ fin: null }) },
      },
    };
  };
  let f = falsos();
  let x = lanzar(ID, { planReddit: PLAN, fuentesExtra: ['amazon'] }, f.deps);
  check('Sin pedirlo, Reddit entra: sin el sí no se lanza nada y vuelve el costo total con Amazon', f.l.mercado === 0 && x.reddit.necesitaConfirmar && x.reddit.costo.porFuente.amazon && x.reddit.costo.costoUsd > x.reddit.costo.costoReddit, x.reddit);
  f = falsos();
  x = lanzar(ID, { planReddit: PLAN, fuentesExtra: ['amazon', 'tiktok'], confirmoReddit: true, conCompetencia: true, confirmoCreditos: true }, f.deps);
  check('Con un solo sí: el mercado lleva el plan y las casillas, y la competencia corre', f.l.mercado === 1 && f.l.ultimo.reddit.extras.join() === 'amazon,tiktok' && f.l.comp === 1, f.l.ultimo);
  f = falsos();
  x = lanzar(ID, { planReddit: { ...PLAN, posts: 25, comentarios: 25 }, fuentesExtra: ['youtube'], confirmoReddit: true }, f.deps);
  check('Si el total pasa el tope, no se lanza aunque diga que sí, y propone un plan ajustado', f.l.mercado === 0 && x.reddit.pasaTope && x.reddit.ajustado, x.reddit);
  f = falsos();
  x = lanzar(ID, { planReddit: PLAN, confirmoReddit: true, soloVoz: true, fuentesExtra: ['tiktok'] }, f.deps);
  check('«Leer Reddit ahora»: solo la voz, con el plan y las casillas, sin competencia', f.l.mercado === 1 && f.l.ultimo.soloVoz === true && f.l.ultimo.reddit.extras.join() === 'tiktok' && x.competencia.omitida === 'solo-voz', f.l.ultimo);
  f = falsos();
  x = lanzar(ID, { planReddit: PLAN, soloVoz: true }, f.deps);
  check('«Leer Reddit ahora» sin el sí tampoco gasta', f.l.mercado === 0 && x.reddit.necesitaConfirmar, x);
  fuentes._paraPruebas({ token: null });
  f = falsos();
  x = lanzar(ID, { planReddit: PLAN }, f.deps);
  check('Sin clave: sigue con la búsqueda web y lo anota («falta la clave de Apify»)', f.l.mercado === 1 && f.l.ultimo.reddit.estado === 'sin-clave' && /clave de Apify/.test(x.reddit.motivo), x.reddit);
  let error = null;
  try {
    lanzar(ID, { planReddit: PLAN, soloVoz: true, confirmoReddit: true }, falsos().deps);
  } catch (e) {
    error = e;
  }
  check('«Leer Reddit ahora» sin clave responde 409 con el motivo', error?.status === 409 && /clave de Apify/.test(error.message), error?.message);
  fuentes._paraPruebas({ token: 'token-falso-de-prueba' });

  console.log('\n3. La tarea de la IA y la revisión del informe');
  const texto = invReddit.textoParaTarea(ID, { estado: 'sin-saldo', motivo: 'Sin saldo.' }, { formatoVoz: ',\n  "voz": {}' });
  check('Sin Reddit: la tarea dice que siga con la web y que NO escriba el bloque "voz"', /NO hay lectura de Reddit/.test(texto) && /NO escribas el bloque "voz"/.test(texto), texto);

  console.log('\n4. «Leer Reddit ahora» con Apify simulado');
  const casos = [
    ['sin-saldo', 'Sin Reddit: sin saldo'],
    ['falla', 'falla'],
    ['vacio', 'vacío'],
    ['resultados', 'con resultados y Amazon'],
  ];
  for (const [esc, nombre] of casos) {
    process.env.ANUNCIOS_APIFY_SIMULADO = esc;
    fs.rmSync(path.join(DIR, 'investigacion'), { recursive: true, force: true });
    escribir('investigacion/investigacion.json', docSinVoz());
    escribir('investigacion/tarea.json', { id: 'vieja', estado: 'lista', fin: new Date().toISOString() });
    const extras = esc === 'resultados' ? ['amazon'] : [];
    inv.investigar(ID, { soloVoz: true, reddit: { plan: PLAN, topeUsd: 1, extras } });
    const t = await esperarFin();
    const d = leerInv();
    const vc = d.voz_cliente || {};
    if (esc === 'resultados') {
      check(`${nombre}: termina bien y la investigación queda con la voz`, t?.estado === 'lista' && d.voz && vc.fuente === 'reddit-apify', { t, vc });
      const sellada = (d.voz?.dolor_masivo?.citas || []).filter((c) => c.origen === 'reddit-apify');
      check(`${nombre}: el dolor masivo cita frases de Reddit selladas por la app (link y fecha reales)`, sellada.length >= 1 && sellada.every((c) => /reddit\.com/.test(c.fuente) && /^\d{4}-\d{2}-\d{2}$/.test(c.fecha)), d.voz?.dolor_masivo);
      const enSecciones = (re) => (d.secciones.find((s) => re.test(s.titulo))?.bloques || []).filter((b) => b.tipo === 'cita' && /^https:\/\//.test(b.fuente)).length;
      check(`${nombre}: «Avatar principal» y «Puntos de dolor» traen frases con su link`, enSecciones(/avatar principal/i) >= 2 && enSecciones(/puntos de dolor/i) >= 2, d.secciones.map((s) => [s.titulo, s.bloques.length]));
      check(`${nombre}: anota cada fuente (Reddit y Amazon leídos) y el costo`, vc.fuentes?.reddit?.estado === 'ok' && vc.fuentes?.amazon?.estado === 'ok' && vc.hilos > 0 && vc.costoUsd >= 0, vc);
      check(`${nombre}: el lenguaje («cómo lo dice la gente») viene en la voz`, (d.voz?.lenguaje || []).length >= 8, d.voz?.lenguaje?.length);
      const e = inv.estado(ID);
      check(`${nombre}: la pantalla recibe la investigación con la voz`, e?.investigacion?.voz && e.investigacion.voz_cliente?.fuente === 'reddit-apify', e?.tarea);
    } else {
      check(`${nombre}: no se rompe, la investigación queda como estaba y sin bloque "voz"`, t?.estado === 'lista' && !d.voz && d.secciones.length === docSinVoz().secciones.length, { t, vc });
      check(`${nombre}: anota el motivo para el aviso de arriba (${esc})`, vc.fuente === 'busqueda-web' && vc.fuentes?.reddit?.estado === esc && vc.motivo, vc);
    }
  }

  console.log('\n5. La revisión del informe con Reddit leído');
  const voz = invReddit.vozCombinada(ID);
  check('La voz combinada junta Reddit y Amazon con su estado', voz?.hilos?.some((h) => h.fuente === 'reddit') && voz.hilos.some((h) => h.fuente === 'amazon') && voz.fuentes.reddit.estado === 'ok', voz?.fuentes);
  const sinVoz = inv.erroresVozInforme(docSinVoz(), voz);
  check('Sin el bloque "voz" ni citas en el avatar, la revisión los pide', sinVoz.some((x) => /Falta "voz"/.test(x)) && sinVoz.some((x) => /Avatar principal/.test(x)) && sinVoz.some((x) => /Puntos de dolor/.test(x)), sinVoz);
  check('El informe que quedó pasa la revisión', inv.erroresVozInforme(leerInv(), voz).length === 0, inv.erroresVozInforme(leerInv(), voz));
  const inventada = leerInv();
  inventada.secciones.find((s) => /avatar principal/i.test(s.titulo)).bloques = [{ tipo: 'cita', texto: 'inventada', fuente: 'https://www.reddit.com/r/Inventado/comments/zzz/x/' }, { tipo: 'cita', texto: 'otra', fuente: 'https://www.reddit.com/r/Inventado/comments/yyy/x/' }];
  check('Una cita del avatar con un link de Reddit que no se leyó no cuenta', inv.erroresVozInforme(inventada, voz).some((x) => /Avatar principal/.test(x)));
  check('Sin nada leído con Apify no se pide el bloque "voz"', inv.erroresVozInforme(docSinVoz(), null).length === 0);
  const tarea = invReddit.textoParaTarea(ID, { estado: 'ok', comentarios: 10, extras: { estado: 'ok' } }, { formatoVoz: ',\n  "voz": { "dolor_masivo": {} }' });
  check('Con Reddit leído, la tarea pide el bloque "voz" y las citas en el avatar y los puntos de dolor, y nombra Amazon', /"voz"/.test(tarea) && /Avatar principal/.test(tarea) && /Puntos de dolor/.test(tarea) && /fuentes\/voz\.md/.test(tarea) && /reddit\/voz\.md/.test(tarea), tarea.slice(0, 400));
} catch (e) {
  fallas++;
  console.error('  MAL  la prueba se cayó:', e);
} finally {
  fs.rmSync(DIR, { recursive: true, force: true });
  if (ajustesAntes) fs.writeFileSync(AJUSTES, ajustesAntes);
  else fs.rmSync(AJUSTES, { force: true });
  delete process.env.ANUNCIOS_APIFY_SIMULADO;
}
console.log(`\n${pasan}/${pasan + fallas} comprobaciones bien`);
process.exit(fallas ? 1 : 0);
