// Prueba de costo, reuso y evidencia de la investigación (encargo E8, 2026-12-02), SIN llamar a TrendTrack ni a la IA:
//   ANUNCIOS_MODO_PRUEBA=1 node app/herramientas/probar-investigacion-costo.mjs
// Revisa: que sin el sí del usuario NO se llama a TrendTrack (ni por lanzar() ni por la ruta), que la competencia queda
// apagada por defecto, que una investigación vigente (menos de 30 días, mismo país) se reutiliza y «Actualizar» la
// rehace, que los días de vigencia se pueden cambiar, y la evidencia (hallazgos con fuente y fecha, o hipótesis).
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';

process.env.ANUNCIOS_MODO_PRUEBA = '1';
const { PRODUCTOS } = await import('../server/lib/productos.js');
const P = await import('../server/lib/investigacion-politica.js');
const { lanzar } = await import('../server/lib/investigacion-lanzar.js');

const resultados = [];
const check = (nombre, ok, detalle) => {
  resultados.push({ nombre, ok: Boolean(ok) });
  console.log(`${ok ? 'OK   ' : 'FALLA'} ${nombre}${ok ? '' : `\n      ${JSON.stringify(detalle)?.slice(0, 600)}`}`);
};

const ID = `prueba-costo-${process.pid}`;
const carpeta = path.join(PRODUCTOS, ID);
fs.mkdirSync(carpeta, { recursive: true });
fs.writeFileSync(path.join(carpeta, 'producto.json'), JSON.stringify({ id: ID, nombre: 'Producto de prueba', fotos: [] }));

const hace = (dias) => new Date(Date.now() - dias * 24 * 3600 * 1000).toISOString();

/** Dependencias falsas: cuentan cuántas veces se las llama (la competencia es TrendTrack). */
function falsos({ mercadoFin = null, mercadoPais = 'Colombia', compFin = null, compPais = 'Colombia' } = {}) {
  const llamadas = { mercado: 0, competencia: 0, ultimaCompetencia: null };
  return {
    llamadas,
    deps: {
      mercado: { estadoVigente: () => ({ fin: mercadoFin, pais: mercadoPais }), investigar: () => (llamadas.mercado++, { tarea: 'm1' }) },
      competencia: {
        estadoVigente: () => ({ fin: compFin, pais: compPais }),
        investigar: (_id, o) => (llamadas.competencia++, (llamadas.ultimaCompetencia = o), { tarea: 'c1' }),
      },
    },
  };
}

try {
  // ---- el costo y el sí
  const e = P.estimarCreditos();
  check('El estimado va de 450 a 650 créditos y dice cuánto', e.min === 450 && e.max === 650 && /450 y 650/.test(e.texto), e);
  check('Con brandtracker el estimado avisa que cuesta más', /brandtracker/.test(P.estimarCreditos({ brandtracker: true }).texto));

  let f = falsos();
  let r = lanzar(ID, { pais: 'Colombia' }, f.deps);
  check('Sin pedirla, la competencia queda apagada: no se llama a TrendTrack', f.llamadas.competencia === 0 && r.competencia.omitida === 'apagada' && f.llamadas.mercado === 1, { r, l: f.llamadas });

  f = falsos();
  r = lanzar(ID, { conCompetencia: true }, f.deps);
  check('Pedirla sin el sí NO llama a TrendTrack y devuelve el estimado para confirmar', f.llamadas.competencia === 0 && r.competencia.necesitaConfirmar === true && r.competencia.creditos.max === 650, { r, l: f.llamadas });

  f = falsos();
  r = lanzar(ID, { conCompetencia: true, confirmoCreditos: 'si' }, f.deps);
  check('Un «sí» que no es exactamente true tampoco cuenta', f.llamadas.competencia === 0, r);

  f = falsos();
  r = lanzar(ID, { conCompetencia: true, confirmoCreditos: true, competencia: 'tienda.com', brandtracker: true }, f.deps);
  check('Con el sí, ahora sí se lanza la competencia (una vez, con su link y su brandtracker)', f.llamadas.competencia === 1 && f.llamadas.ultimaCompetencia.enlace === 'tienda.com' && f.llamadas.ultimaCompetencia.brandtracker === true, { r, l: f.llamadas });

  f = falsos();
  r = lanzar(ID, { confirmoCreditos: true }, f.deps);
  check('Confirmar sin pedir la competencia no la lanza (el sí no la enciende sola)', f.llamadas.competencia === 0, r);

  // ---- reutilizar lo vigente
  f = falsos({ mercadoFin: hace(10) });
  r = lanzar(ID, { pais: 'Colombia' }, f.deps);
  check('Una investigación de hace 10 días se reutiliza: no se vuelve a investigar', r.mercado.reutilizada === true && r.mercado.edadDias === 10 && f.llamadas.mercado === 0, { r, l: f.llamadas });

  f = falsos({ mercadoFin: hace(10) });
  r = lanzar(ID, { pais: 'Colombia', actualizar: true }, f.deps);
  check('«Actualizar investigación» la rehace aunque sea vigente', !r.mercado.reutilizada && f.llamadas.mercado === 1, r);

  f = falsos({ mercadoFin: hace(31) });
  r = lanzar(ID, { pais: 'Colombia' }, f.deps);
  check('A los 31 días ya no es vigente: se vuelve a investigar', f.llamadas.mercado === 1 && !r.mercado.reutilizada, r);

  f = falsos({ mercadoFin: hace(5), mercadoPais: 'Colombia' });
  r = lanzar(ID, { pais: 'México' }, f.deps);
  check('Otro país no reutiliza (es otra investigación)', f.llamadas.mercado === 1, r);
  f = falsos({ mercadoFin: hace(5), mercadoPais: 'Colombia' });
  r = lanzar(ID, { pais: ' colombia ' }, f.deps);
  check('«colombia» con espacios es el mismo país', r.mercado.reutilizada === true && f.llamadas.mercado === 0, r);
  f = falsos({ mercadoFin: hace(5) });
  r = lanzar(ID, {}, f.deps);
  check('Sin país se entiende Colombia, como al investigar', r.mercado.reutilizada === true, r);

  f = falsos({ mercadoFin: hace(5), compFin: hace(5) });
  r = lanzar(ID, { conCompetencia: true }, f.deps);
  check('Competencia vigente: se reutiliza y no pide confirmar ni gasta', r.competencia.reutilizada === true && f.llamadas.competencia === 0, r);
  f = falsos({ mercadoFin: hace(5), compFin: hace(5) });
  r = lanzar(ID, { conCompetencia: true, actualizar: true }, f.deps);
  check('«Actualizar» con la competencia vigente pide el sí otra vez (vuelve a gastar)', r.competencia.necesitaConfirmar === true && f.llamadas.competencia === 0, r);

  f = falsos({ mercadoFin: hace(10) });
  r = lanzar(ID, { soloAndromeda: true }, f.deps);
  check('Solo los conceptos de Meta nunca toca TrendTrack', f.llamadas.competencia === 0 && r.competencia.omitida === 'solo-andromeda', r);

  // ---- los días de vigencia se pueden cambiar
  check('Sin cambiar, la vigencia son 30 días', P.leerVigenciaDias(ID) === 30);
  P.guardarVigenciaDias(ID, 7);
  check('La vigencia se puede cambiar (7 días) y queda guardada', P.leerVigenciaDias(ID) === 7);
  f = falsos({ mercadoFin: hace(10) });
  r = lanzar(ID, {}, f.deps);
  check('Con 7 días, la de hace 10 días ya no es vigente', f.llamadas.mercado === 1 && !r.mercado.reutilizada, r);
  let malo = null;
  try {
    P.guardarVigenciaDias(ID, 0);
  } catch (x) {
    malo = x;
  }
  check('Cero o más de 365 días se rechaza', malo?.status === 400);

  // ---- la ruta: sin el sí no se llama a TrendTrack
  const express = (await import('express')).default;
  const { default: rutas } = await import('../server/rutas/investigacion.js');
  const app = express();
  app.use(express.json());
  rutas(app);
  const srv = http.createServer(app);
  await new Promise((ok) => srv.listen(0, '127.0.0.1', ok));
  const puerto = srv.address().port;
  const pedir = async (metodo, ruta, cuerpo) => {
    const x = await fetch(`http://127.0.0.1:${puerto}${ruta}`, { method: metodo, headers: { 'content-type': 'application/json' }, body: cuerpo ? JSON.stringify(cuerpo) : undefined });
    return { status: x.status, cuerpo: await x.json().catch(() => null) };
  };
  const antes = fs.existsSync(path.join(carpeta, 'competencia', 'tarea.json'));
  const sinSi = await pedir('POST', `/api/investigacion/${ID}/competencia`, { enlace: 'tienda.com' });
  const despues = fs.existsSync(path.join(carpeta, 'competencia', 'tarea.json'));
  check('La ruta de la competencia sin el sí responde 428 con el estimado y no crea ninguna tarea', sinSi.status === 428 && sinSi.cuerpo?.necesitaConfirmar === true && sinSi.cuerpo.creditos.max === 650 && !antes && !despues, sinSi);
  const retomar = await pedir('POST', `/api/investigacion/${ID}/competencia`, { enlace: 'tienda.com', retomar: true, confirmoCreditos: false });
  check('Tampoco «seguir desde donde quedó» sin el sí', retomar.status === 428, retomar);
  const costo = await pedir('GET', `/api/investigacion/${ID}/costo?brandtracker=1`);
  check('GET /costo da el estimado, los días y que no hay nada hecho', costo.status === 200 && costo.cuerpo.creditos.brandtracker === true && costo.cuerpo.dias === 7 && costo.cuerpo.mercado.hay === false, costo);
  const vig = await pedir('PUT', `/api/investigacion/${ID}/vigencia`, { dias: 45 });
  check('PUT /vigencia cambia los días', vig.status === 200 && vig.cuerpo.dias === 45 && P.leerVigenciaDias(ID) === 45, vig);
  const vig0 = await pedir('PUT', `/api/investigacion/${ID}/vigencia`, { dias: 'mucho' });
  check('PUT /vigencia con un valor malo da 400', vig0.status === 400, vig0);
  srv.close();

  // ---- la evidencia para copy
  const sinFuente = P.limpiarHallazgo({ tipo: 'dolor', texto: 'Me duele la rodilla', fuente: '', fecha: '' });
  check('Sin fuente ni fecha, el hallazgo es hipótesis', sinFuente.estado === 'hipotesis' && sinFuente.id === 'D1', sinFuente);
  const sinFecha = P.limpiarHallazgo({ tipo: 'frase', texto: 'No aguanto más', fuente: 'https://x.com/a', fecha: 'ayer' });
  check('Con fuente pero sin fecha válida, también hipótesis', sinFecha.estado === 'hipotesis', sinFecha);
  const ok1 = P.limpiarHallazgo({ tipo: 'frase', texto: '«Ya no me despierto a las 3»', fuente: 'https://x.com/a', fecha: '2026-11-20', estado: 'respaldado' });
  check('Con fuente y fecha queda respaldado', ok1.estado === 'respaldado' && ok1.fecha === '2026-11-20', ok1);
  const forzado = P.limpiarHallazgo({ tipo: 'deseo', texto: 'Dormir seguido', fuente: 'https://x.com/a', fecha: '2026-11-20', estado: 'hipotesis' });
  check('Si la IA lo marca como hipótesis, se respeta', forzado.estado === 'hipotesis', forzado);
  check('Un tipo que no existe o sin texto se descarta', P.limpiarHallazgo({ tipo: 'otro', texto: 'x' }) === null && P.limpiarHallazgo({ tipo: 'dolor', texto: ' ' }) === null);

  const resp = (tipo, n, conFuente = true) => Array.from({ length: n }, (_, i) => ({ id: `${{ dolor: 'D', deseo: 'S', objecion: 'O', frase: 'F' }[tipo]}${i + 1}`, tipo, texto: `${tipo} ${i}`, fuente: conFuente ? `https://ej.com/${tipo}${i}` : '', fecha: conFuente ? '2026-11-2' + (i % 10) : '' }));
  const buena = { hallazgos: [...resp('dolor', 4), ...resp('deseo', 3), ...resp('objecion', 3), ...resp('frase', 5)] };
  check('Una evidencia completa no tiene errores', P.erroresEvidencia(buena).length === 0, P.erroresEvidencia(buena));
  check('Sin «hallazgos» la revisión los pide', P.erroresEvidencia({}).some((x) => /Falta "hallazgos"/.test(x)));
  const pocas = { hallazgos: [...resp('dolor', 4), ...resp('deseo', 3), ...resp('objecion', 1), ...resp('frase', 5)] };
  check('Con pocas objeciones la revisión las pide', P.erroresEvidencia(pocas).some((x) => /objeciones/.test(x)), P.erroresEvidencia(pocas));
  const sinRespaldo = { hallazgos: [...resp('dolor', 4), ...resp('deseo', 3), ...resp('objecion', 3), ...resp('frase', 5, false)] };
  check('Frases del cliente sin fuente no alcanzan: son hipótesis', P.erroresEvidencia(sinRespaldo).some((x) => /frases textuales con "fuente"/.test(x)), P.erroresEvidencia(sinRespaldo));
  const repetida = { hallazgos: [...buena.hallazgos, { ...buena.hallazgos[0] }] };
  check('Ids repetidos se rechazan', P.erroresEvidencia(repetida).some((x) => /único/.test(x)));

  const ev = P.evidenciaDe(buena);
  check('evidenciaDe separa dolores, deseos, objeciones y frases', ev.dolores.length === 4 && ev.deseos.length === 3 && ev.objeciones.length === 3 && ev.frases.length === 5 && ev.hallazgos.length === 15 && ev.origen === 'investigacion', ev);
  const vieja = P.evidenciaDe({ claves: { deseo_central: 'Dormir toda la noche', puntos_dolor: ['Despierto 3 veces', 'Cansancio'] } });
  check('Una investigación vieja arma el respaldo desde la portada y todo es hipótesis', vieja.origen === 'respaldo' && vieja.deseos.length === 1 && vieja.dolores.length === 2 && vieja.hallazgos.every((h) => h.estado === 'hipotesis'), vieja);
  check('Sin investigación, no hay evidencia', P.evidenciaDe(null) === null);

  // ---- Valentina y el conector nunca lanzan la competencia (gasta créditos)
  const ofi = fs.readFileSync(new URL('../server/lib/oficina-chat.js', import.meta.url), 'utf8');
  const fn = ofi.slice(ofi.indexOf('export async function investigarTodo'), ofi.indexOf('export async function investigarTodo') + 600);
  check('investigarTodo (Oficina y conector) pasa por lanzar() con la competencia apagada y no llama a competencia.investigar', /lanzar\(/.test(fn) && /conCompetencia: false/.test(fn) && !/competencia\.investigar|\.investigar\(productoId, \{ enlace/.test(fn), fn);

  const tarea = fs.readFileSync(new URL('../server/claude/tarea-investigacion-mercado.md', import.meta.url), 'utf8');
  check('La tarea de la IA pide los hallazgos con fuente, fecha e hipótesis', /"hallazgos"/.test(tarea) && /TEXTUALES/.test(tarea) && /hipotesis/.test(tarea));
} finally {
  fs.rmSync(carpeta, { recursive: true, force: true });
}

const mal = resultados.filter((r) => !r.ok).length;
console.log(`\n${resultados.length - mal}/${resultados.length} OK`);
process.exit(mal ? 1 : 0);
