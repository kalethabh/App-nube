// grupos: nube
// Prueba de T22 (NUBE-002, NUBE-010 y NUBE-015): en la nube, Inicio avisa al dueño cuando pasan más de 7 días sin copia en su disco o los
// datos activos pasan de 700 MB (T54, D-072: Supabase gratis guarda 1 GB), y Guardado muestra el último respaldo y la última copia. En la Mac, en un servidor propio y para el equipo
// no se pide nada ni se ve nada. Si el estado no carga, se dice sin esconder Inicio.
//   node app/herramientas/probar-avisos-nube.mjs
//   CAPTURAS=<carpeta>  además guarda las capturas (Inicio y Guardado, celular y escritorio, claro y oscuro)
//   APP_FUENTE=<app>    arma la interfaz de otra copia del código; CHROME_BIN=<ruta> si no encuentra el Chrome sin ventana
// Sin internet, sin .env y sin escribir nada en temp/: usa el banco de probar-menu-etapas.mjs (interfaz armada en una carpeta temporal y
// un servidor de ejemplo en 127.0.0.1). La puerta de la nube se imita con page.route, que además cuenta las consultas.
import fs from 'node:fs';
import path from 'node:path';
import { register } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { check, dormir, dueno, empleado, MAC, preparar, terminar, titulo } from './probar-menu-etapas.mjs';

// La interfaz usa la copia de react que vive en remotion/ (vite la busca ahí, ver app/vite.config.js). Node no sabe, así que se le enseña dónde
// está para poder cargar app/src/datos/nube.js (que importa api.js) y probar su lógica sin armar la interfaz.
const RAIZ_REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const REACT = pathToFileURL(path.join(RAIZ_REPO, 'remotion', 'node_modules', 'react', 'index.js')).href;
register(`data:text/javascript,${encodeURIComponent(`export async function resolve(s, c, n) { return s === 'react' ? { url: ${JSON.stringify(REACT)}, shortCircuit: true } : n(s, c); }`)}`);
const { avisosDeLaNube, CADA_MS, crearLector, exigirCompleto, descripcionDelError, GB_AVISO, MB_AVISO, megasDe, normalizarEstado, REUSO_MS, textoDeFecha } = await import('../src/datos/nube.js');
const { ErrorApi } = await import('../src/datos/api.js');

const DIA = 864e5;
const ahoraFijo = Date.parse('2026-12-15T12:00:00.000Z');
const hace = (dias, base = Date.now()) => new Date(base - dias * DIA).toISOString();
// Por omisión, 300 MB: bajo el aviso de peso (el aviso de 700 MB lo piden los casos que lo necesitan).
const completo = (extra = {}) => ({ estado: 'listo', desde: hace(2), respaldo: hace(0.1), copiaExterna: hace(1), gb: 0.293, ...extra });
const ids = (x) => x.map((a) => a.id);
const TEXTO_PESO_710 = 'Tus datos activos pesan 710 MB y el plan gratis de Supabase guarda 1 GB. Kads tarda más en encender y puede quedarse sin lugar: quita lo que ya no uses.';
// Lo que manda la puerta (deploy/nube/puerta.mjs): los GB con tres decimales hacia abajo. Aquí se piensa en MB.
const gbDeMb = (mb) => Math.floor(((mb * 1048576) / 1024 ** 3) * 1000) / 1000;

// ---------------------------------------------------------------- 1) la lógica, con un reloj fijo
titulo('1) Los avisos: copia atrasada y peso');
const av = (raw) => avisosDeLaNube(normalizarEstado(raw), ahoraFijo);
check('nunca hubo copia: avisa', ids(av(completo({ copiaExterna: null }))).includes('copia'), av(completo({ copiaExterna: null })));
check('copia de hace 6 días: no avisa', !ids(av(completo({ copiaExterna: hace(6, ahoraFijo) }))).includes('copia'));
check('copia de hace 7 días justos: no avisa («más de 7»)', !ids(av(completo({ copiaExterna: hace(7, ahoraFijo) }))).includes('copia'));
check('copia de hace 7 días y 1 minuto: avisa', ids(av(completo({ copiaExterna: new Date(ahoraFijo - 7 * DIA - 60000).toISOString() }))).includes('copia'));
const a8 = av(completo({ copiaExterna: hace(8, ahoraFijo) })).find((a) => a.id === 'copia');
check('copia de hace 8 días: avisa y dice cuántos', a8?.texto === 'Hace 8 días que no guardas una copia en tu disco.', a8);
check('el aviso de copia dice qué hacer', /La copia semanal a un disco/.test(a8?.ayuda || ''), a8);
check('690 MB: no avisa', !ids(av(completo({ gb: gbDeMb(690) }))).includes('peso'));
check('700 MB justos: no avisa («pasan de 700»)', !ids(av(completo({ gb: gbDeMb(700) }))).includes('peso'));
check('701 MB: avisa (el borde se nota)', ids(av(completo({ gb: gbDeMb(701) }))).includes('peso'));
const a710 = av(completo({ gb: gbDeMb(710) })).find((a) => a.id === 'peso');
check('710 MB: avisa con el tamaño', a710?.texto === TEXTO_PESO_710, a710);
check('4 GB avisa; 300 MB (el valor de ejemplo del banco) no', ids(av(completo({ gb: 4 }))).includes('peso') && !ids(av(completo())).includes('peso'));
check('GB en null: no inventa un aviso de peso', !ids(av(completo({ gb: null }))).includes('peso'));
check('fechas en null y gb en null: solo avisa de la copia que nunca se hizo', JSON.stringify(ids(av(completo({ respaldo: null, copiaExterna: null, gb: null })))) === '["copia"]', av(completo({ respaldo: null, copiaExterna: null, gb: null })));
check('fecha con basura ("ayer", 12, {}): se trata como null, no rompe', ['ayer', 12, {}].every((v) => ids(av(completo({ copiaExterna: v, respaldo: v }))).join() === 'copia'));
check('una copia con fecha futura (reloj movido): no avisa', !ids(av(completo({ copiaExterna: new Date(ahoraFijo + 3 * DIA).toISOString() }))).includes('copia'));
check('el equipo solo recibe {estado}: ningún aviso', avisosDeLaNube(normalizarEstado({ estado: 'listo' }), ahoraFijo).length === 0);
check('sin respuesta (null, texto, lista): ningún aviso ni error', [null, undefined, 'x', []].every((v) => avisosDeLaNube(normalizarEstado(v), ahoraFijo).length === 0));
check('gb negativo, texto o NaN: se trata como null', [-1, '5', NaN, Infinity].every((v) => normalizarEstado(completo({ gb: v })).gb === null));
check('los dos avisos a la vez salen en orden: copia y peso', JSON.stringify(ids(av(completo({ copiaExterna: hace(9, ahoraFijo), gb: 4.5 })))) === '["copia","peso"]');
check('el límite es 700 MB (no 4 GB)', MB_AVISO === 700 && megasDe(GB_AVISO) === 700 && GB_AVISO < 1);
check('«hace 3 h» para una fecha reciente y solo la fecha para una vieja', /hace 3 h/.test(textoDeFecha(Date.now() - 3 * 3600e3)) && !/hace/.test(textoDeFecha(Date.now() - 20 * DIA)), [textoDeFecha(Date.now() - 3 * 3600e3), textoDeFecha(Date.now() - 20 * DIA)]);

titulo('2) Qué se dice cuando el estado no carga');
check('429 con 120 s: «en 2 minutos»', descripcionDelError({ estado: 429, espera: 120 }).texto === 'Demasiadas consultas. Prueba de nuevo en 2 minutos.', descripcionDelError({ estado: 429, espera: 120 }));
check('429 con 30 s: «en 1 minuto»', /en 1 minuto\.$/.test(descripcionDelError({ estado: 429, espera: 30 }).texto));
check('503 de SQL sin preparar: dice el archivo que falta', descripcionDelError({ estado: 503, datos: { codigo: 'SQL_SIN_PREPARAR', error: 'Falta preparar la base de datos: corre supabase-motor-2.sql en Supabase.' } }).tipo === 'sql');
check('503 y 0 (sin conexión): el aviso general con «Reintentar»', [503, 0, 500].every((e) => descripcionDelError({ estado: e }).tipo === 'general'));

titulo('3) Cuánto se consulta (lector con memoria)');
{
  let t = 1_000_000;
  let pedidos = 0;
  let respuesta = () => ({ estado: 'listo' });
  const leer = crearLector({ ahora: () => t, pedir: async () => { pedidos++; return respuesta(); } });
  await leer(); await leer(); await leer();
  check('tres lecturas seguidas: una sola consulta', pedidos === 1, pedidos);
  t += REUSO_MS - 1000; await leer();
  check('a los 4 min 59 s sigue sin consultar', pedidos === 1, pedidos);
  t += 2000; await leer();
  check('a los 5 min 1 s consulta otra vez', pedidos === 2, pedidos);
  check(`el sondeo es de 10 minutos (${CADA_MS} ms) y se reutiliza 5 (${REUSO_MS} ms)`, CADA_MS === 600000 && REUSO_MS === 300000);
  // un fallo no se guarda: «Reintentar» consulta de verdad
  t += REUSO_MS + 1; pedidos = 0;
  respuesta = () => { throw new ErrorApi('x', 503); };
  await leer().catch(() => {}); await leer().catch(() => {});
  check('un error no se guarda: cada «Reintentar» consulta', pedidos === 2, pedidos);
  // 429: espera lo que pidió el servidor
  pedidos = 0;
  respuesta = () => { const e = new ErrorApi('x', 429); e.espera = 120; throw e; };
  await leer().catch(() => {});
  t += 60_000;
  const e2 = await leer().catch((e) => e);
  check('429 con Retry-After 120: a los 60 s no vuelve a consultar y dice que faltan 60 s', pedidos === 1 && e2.estado === 429 && e2.espera === 60, [pedidos, e2.estado, e2.espera]);
  t += 61_000; respuesta = () => ({ estado: 'listo' });
  await leer();
  check('pasado el tiempo pedido, consulta de nuevo', pedidos === 2, pedidos);
  // la puerta no reconoció la sesión del dueño: 200 con {estado} nada más
  const falla = (v) => { try { return exigirCompleto(v) === v ? null : 'otro'; } catch (e) { return e.estado; } };
  check('respuesta completa: pasa tal cual, también con fechas en null', falla(completo()) === null && falla(completo({ respaldo: null, copiaExterna: null, gb: null })) === null);
  check('respuesta sin lo del dueño: es un fallo que se puede reintentar, no una lectura buena', [{ estado: 'listo' }, {}, null].every((v) => falla(v) === 503), [falla({ estado: 'listo' }), falla(null)]);
}

// ---------------------------------------------------------------- 2) la pantalla
const banco = await preparar({ puerto: Number(process.env.PUERTO) || 4553 });
const CAPTURAS = process.env.CAPTURAS ? path.resolve(process.env.CAPTURAS) : null;
if (CAPTURAS) fs.mkdirSync(CAPTURAS, { recursive: true });
const NUBE_CLAVES = { nube: true, kie: true, elevenlabs: true };

/** Abre la app como esta cuenta con la «puerta» imitada: `estado` decide lo que contesta GET /api/nube/estado (objeto, o función → { status, json, headers, demora }). */
async function abrir(cuenta, { estado, nube = 'etapa' in cuenta, tema = 'claro', ancho = 1440, alto = 900, reloj = false } = {}) {
  const pag = await banco.entrar(cuenta, { tema, ancho, alto });
  pag.consultas = 0;
  const contestar = async (ruta) => {
    pag.consultas++;
    const x = typeof estado === 'function' ? await estado(pag.consultas) : estado;
    if (x.demora) await dormir(x.demora);
    await ruta.fulfill({ status: x.status ?? 200, headers: { 'Cache-Control': 'no-store', ...(x.headers || {}) }, contentType: 'application/json', body: JSON.stringify(x.json ?? {}) });
  };
  await pag.context().route('**/api/nube/estado', contestar);
  await pag.context().route('**/api/claves', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(nube ? NUBE_CLAVES : { kie: true, elevenlabs: true }) }));
  if (reloj) await pag.clock.install();
  await pag.reload({ waitUntil: 'load' });
  await pag.waitForSelector('.menu .nav', { timeout: 20000 });
  // Espera a que la consulta salga (si debe salir) y a que la pantalla se pinte; sin consulta esperada, espera un rato fijo para ver que no sale.
  const reposar = async (consulta) => {
    if (consulta) for (let i = 0; i < 40 && !pag.consultas; i++) await dormir(100);
    await dormir(consulta ? 700 : 1500);
  };
  pag.inicio = async (consulta = true) => {
    await pag.abrir('/inicio', 200);
    await reposar(consulta);
    return pag.evaluate(() => ({
      titulo: document.querySelector('#contenido h1')?.textContent.trim(),
      avisos: [...document.querySelectorAll('#contenido [data-aviso-nube]')].map((x) => ({ id: x.dataset.avisoNube, texto: x.innerText.replace(/\s+/g, ' ').trim() })),
      errorDeCarga: document.querySelector('#contenido .error-de-carga')?.innerText.replace(/\s+/g, ' ').trim() || null,
      tarjetas: [...document.querySelectorAll('#contenido .ini-tarjeta__titulo')].map((x) => x.textContent.trim()),
      cifras: document.querySelectorAll('#contenido .ini-cifra').length,
      seSale: document.documentElement.scrollWidth > window.innerWidth,
    }));
  };
  pag.guardado = async (consulta = true) => {
    await pag.abrir('/ajustes?seccion=guardado', 200);
    await reposar(consulta);
    return pag.evaluate(() => ({
      respaldo: document.querySelector('[data-lugar="fecha-respaldo"] p')?.textContent.trim() ?? null,
      copia: document.querySelector('[data-lugar="fecha-copia-disco"] p')?.textContent.trim() ?? null,
      error: document.querySelector('#contenido [role="alert"]')?.innerText.replace(/\s+/g, ' ').trim() ?? null,
      titulo: [...document.querySelectorAll('#contenido h2')].map((x) => x.textContent.trim()),
      textoCompleto: (document.querySelector('#contenido') || document.body).innerText,
    }));
  };
  return pag;
}
const ok = (json) => ({ status: 200, json });

try {
  titulo('4) Inicio, dueño en la nube');
  for (const [que, json, debe] of [
    ['nunca hubo copia', completo({ copiaExterna: null }), ['copia']],
    ['copia de hace 6 días', completo({ copiaExterna: hace(6) }), []],
    ['copia de hace 7 días', completo({ copiaExterna: new Date(Date.now() - 7 * DIA + 120000).toISOString() }), []],
    ['copia de hace 8 días', completo({ copiaExterna: hace(8) }), ['copia']],
    ['690 MB', completo({ gb: gbDeMb(690) }), []],
    ['700 MB', completo({ gb: gbDeMb(700) }), []],
    ['710 MB', completo({ gb: gbDeMb(710) }), ['peso']],
    ['copia de hace 8 días y 710 MB', completo({ copiaExterna: hace(8), gb: gbDeMb(710) }), ['copia', 'peso']],
    ['gb y fechas en null', completo({ respaldo: null, copiaExterna: null, gb: null }), ['copia']],
    ['todo al día', completo(), []],
  ]) {
    const pag = await abrir(dueno(1), { estado: ok(json) });
    const i = await pag.inicio();
    check(`${que}: avisos ${JSON.stringify(debe)}`, JSON.stringify(ids(i.avisos)) === JSON.stringify(debe) && i.titulo === 'Inicio' && !i.errorDeCarga, i);
    if (que === 'copia de hace 8 días y 710 MB') {
      check('  el texto de la copia: «Hace 8 días que no guardas una copia en tu disco.» y qué hacer', /Hace 8 días que no guardas una copia en tu disco\. Sigue «La copia semanal a un disco»/.test(i.avisos[0].texto), i.avisos[0]);
      check('  el texto del peso: «Tus datos activos pesan 710 MB…»', i.avisos[1].texto === TEXTO_PESO_710, i.avisos[1]);
      check('  Inicio sigue completo debajo de los avisos (tarjetas y cifras)', i.tarjetas.length >= 4 && i.cifras >= 1, i);
    }
    await pag.cerrar();
  }

  titulo('5) Inicio cuando el estado no carga: se dice y Inicio sigue a la vista');
  for (const [que, resp, mira] of [
    ['500', { status: 500, json: { error: 'x' } }, (i) => /No pudimos cargar el estado de tus copias\. Revisa tu conexión y vuelve a intentar\./.test(i.errorDeCarga || '')],
    ['503', { status: 503, json: { error: 'No se pudo consultar el estado de Kads. Intenta de nuevo en unos segundos.' } }, (i) => /No pudimos cargar el estado de tus copias/.test(i.errorDeCarga || '')],
    ['503 por SQL sin preparar', { status: 503, json: { error: 'Falta preparar la base de datos: corre supabase-motor-2.sql en Supabase.', codigo: 'SQL_SIN_PREPARAR' } }, (i) => i.avisos[0]?.texto === 'Falta preparar la base de datos: corre supabase-motor-2.sql en Supabase.'],
    ['429 con Retry-After de 120', { status: 429, headers: { 'Retry-After': '120' }, json: { error: 'Demasiadas consultas.', codigo: 'DEMASIADAS_CONSULTAS' } }, (i) => i.avisos[0]?.texto === 'Demasiadas consultas. Prueba de nuevo en 2 minutos.'],
    ['respuesta que no es JSON', { status: 200, json: undefined }, (i) => i.avisos.length === 0],
  ]) {
    const pag = await abrir(dueno(1), { estado: resp });
    const i = await pag.inicio();
    check(`${que}: lo dice y Inicio (título, cifras y tarjetas) sigue a la vista`, mira(i) && i.titulo === 'Inicio' && i.tarjetas.length >= 4 && i.cifras >= 1 && !pag.errores.length, [i, pag.errores]);
    await pag.cerrar();
  }
  {
    const pag = await abrir(dueno(1), { estado: (n) => (n === 1 ? { status: 503, json: { error: 'x' } } : ok(completo({ copiaExterna: hace(9) }))) });
    await pag.inicio();
    await pag.getByRole('button', { name: 'Reintentar' }).click();
    await dormir(700);
    const i = await pag.inicio();
    check('«Reintentar» vuelve a preguntar: el error se va y sale el aviso de la copia', !i.errorDeCarga && ids(i.avisos).join() === 'copia' && pag.consultas === 2, [i, pag.consultas]);
    await pag.cerrar();
  }
  {
    const pag = await abrir(dueno(1), { estado: ok(completo({ copiaExterna: hace(9) })) });
    pag.on('response', () => {});
    await pag.inicio();
    await pag.context().unroute('**/api/nube/estado');
    await pag.context().route('**/api/nube/estado', (r) => r.abort());
    await pag.evaluate(() => window.dispatchEvent(new CustomEvent('kads:refrescar', { detail: 'nube-estado' })));
    await dormir(800);
    const i = await pag.inicio();
    check('si una consulta posterior falla, el aviso que ya se tenía no desaparece', ids(i.avisos).join() === 'copia' && !i.errorDeCarga, i);
    await pag.cerrar();
  }

  titulo('6) Guardado, dueño en la nube');
  for (const [que, json, debe] of [
    ['con respaldo hace 3 horas y copia hace 2 días', completo({ respaldo: new Date(Date.now() - 3 * 3600e3).toISOString(), copiaExterna: hace(2) }), [/hace 3 h/, /hace 2 días/]],
    ['con copia de hace 20 días (solo la fecha)', completo({ copiaExterna: hace(20) }), [/hace \d/, /^(?!.*hace)/]],
    ['nunca hubo copia', completo({ copiaExterna: null }), [/ · hace|hace/, /^Todavía no hay copia en tu disco\.$/]],
    ['sin respaldo todavía', completo({ respaldo: null, copiaExterna: null, gb: null }), [/^Sin respaldo todavía$/, /^Todavía no hay copia en tu disco\.$/]],
  ]) {
    const pag = await abrir(dueno(1), { estado: ok(json) });
    const g = await pag.guardado();
    check(`${que}: Último respaldo y Última copia en tu disco`, g.respaldo !== null && debe[0].test(g.respaldo) && debe[1].test(g.copia), g);
    await pag.cerrar();
  }
  {
    const pag = await abrir(dueno(1), { estado: async () => ({ status: 200, json: completo(), demora: 2500 }) });
    await pag.abrir('/ajustes?seccion=guardado', 500);
    const esq = await pag.evaluate(() => ({ fechas: document.querySelectorAll('[data-lugar]').length, esqueleto: document.querySelectorAll('#contenido [class*="esqueleto"]').length }));
    check('mientras carga: un esqueleto y ningún «Sin respaldo todavía»', esq.fechas === 0 && esq.esqueleto >= 1 && !/Sin respaldo/.test(await pag.evaluate(() => document.body.innerText)), esq);
    await pag.cerrar();
  }
  for (const [que, resp, mira] of [
    ['503', { status: 503, json: { error: 'x' } }, (g) => /No pudimos cargar las fechas del respaldo/.test(g.error || '') && /Reintentar/.test(g.error || '')],
    ['429 con Retry-After', { status: 429, headers: { 'Retry-After': '300' }, json: { error: 'x' } }, (g) => /Prueba de nuevo en 5 minutos/.test(g.error || '')],
  ]) {
    const pag = await abrir(dueno(1), { estado: resp });
    const g = await pag.guardado();
    check(`${que}: lo dice (sin «Sin respaldo todavía») y el resto de Guardado se ve`, mira(g) && !/Sin respaldo/.test(g.textoCompleto) && /se respaldan solos/.test(g.textoCompleto), g);
    await pag.cerrar();
  }

  titulo('7) El equipo no ve avisos ni fechas, y ni siquiera consulta');
  {
    const pag = await abrir(empleado(1, ['inicio', 'productos', 'ajustes']), { estado: ok(completo({ copiaExterna: hace(30), gb: 9 })) });
    const i = await pag.inicio(false);
    const g = await pag.guardado(false);
    check('empleado: Inicio sin avisos de copia ni de peso', !i.avisos.length && !i.errorDeCarga && i.titulo === 'Inicio', i);
    check('empleado: Ajustes (y su Guardado) no es suyo y no muestra fechas', g.respaldo === null && g.copia === null && /no está habilitada/.test(g.textoCompleto) && !/respaldo|copia/i.test(g.textoCompleto), g);
    check('empleado: ninguna consulta a /api/nube/estado', pag.consultas === 0, pag.consultas);
    await pag.cerrar();
  }
  {
    // la puerta responde solo {estado} (por si una cuenta cambia de rol con la app abierta): ni avisos ni fechas
    const pag = await abrir(dueno(1), { estado: ok({ estado: 'listo' }) });
    const i = await pag.inicio();
    const g = await pag.guardado();
    check('respuesta de equipo ({estado}) a una cuenta de dueño: sin avisos ni fechas inventadas, y lo dice con «Reintentar»', g.respaldo === null && g.copia === null && /Reintentar/.test(g.error || '') && Boolean(i.errorDeCarga), [i, g]);
    await pag.cerrar();
  }

  titulo('8) En la Mac y en un servidor propio: no se pide esa ruta ni se muestra nada');
  for (const [que, cuenta] of [['Mac sin cuentas', MAC], ['servidor propio con cuentas (dueño, sin etapa)', (({ etapa, ...c }) => c)(dueno(1))]]) {
    const pag = await abrir(cuenta, { estado: ok(completo({ copiaExterna: null, gb: 9 })), nube: false });
    const i = await pag.inicio(false);
    const g = await pag.guardado(false);
    check(`${que}: Inicio sin avisos ni errores`, !i.avisos.length && !i.errorDeCarga && i.titulo === 'Inicio', i);
    check(`${que}: Guardado es el de siempre (sin Último respaldo ni Última copia)`, g.respaldo === null && g.copia === null && /Guardado|Dónde|nube|carpeta/i.test(g.textoCompleto), g.textoCompleto.slice(0, 200));
    check(`${que}: ninguna consulta a /api/nube/estado`, pag.consultas === 0, pag.consultas);
    await pag.cerrar();
  }

  titulo('9) Cuánto se consulta en la pantalla');
  {
    const pag = await abrir(dueno(1), { estado: ok(completo()), tema: 'claro' });
    await pag.inicio();
    await pag.abrir('/ajustes?seccion=guardado', 800);
    await pag.abrir('/inicio', 800);
    await pag.abrir('/ajustes?seccion=guardado', 800);
    check('Inicio, Guardado, Inicio y Guardado otra vez: una sola consulta', pag.consultas === 1, pag.consultas);
    await pag.cerrar();
  }
  {
    // con el reloj de la página controlado: el sondeo es cada 10 minutos y con la pestaña oculta no pregunta
    const pag = await abrir(dueno(1), { estado: ok(completo()), reloj: true });
    await pag.abrir('/inicio', 600);
    const alAbrir = pag.consultas;
    await pag.clock.runFor(9 * 60 * 1000);
    const a9 = pag.consultas;
    await pag.clock.runFor(2 * 60 * 1000);
    const a11 = pag.consultas;
    await pag.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }); });
    await pag.clock.runFor(60 * 60 * 1000);
    const oculta = pag.consultas;
    await pag.evaluate(() => { delete document.hidden; });
    check('al abrir: 1 consulta; a los 9 min: sigue 1; a los 11 min: 2 (una cada 10 min como mucho)', alAbrir === 1 && a9 === 1 && a11 === 2, [alAbrir, a9, a11]);
    check('con la pestaña oculta durante una hora: ninguna consulta más', oculta === a11, [a11, oculta]);
    await pag.cerrar();
  }

  if (CAPTURAS) {
    titulo('10) Capturas');
    const AVISOS = completo({ copiaExterna: hace(8), gb: gbDeMb(710), respaldo: new Date(Date.now() - 3 * 3600e3).toISOString() });
    const tomar = async (nombre, cuenta, opciones, ruta, extra) => {
      const pag = await abrir(cuenta, opciones);
      if (extra) await extra(pag);
      await pag.abrir(ruta, 1200);
      await pag.screenshot({ path: path.join(CAPTURAS, `T22-${nombre}.png`), fullPage: false });
      await pag.cerrar();
      return true;
    };
    for (const [tema, tn] of [['claro', 'claro'], ['oscuro', 'oscuro']]) {
      for (const [ancho, alto, dn] of [[1440, 900, 'escritorio'], [390, 844, 'movil']]) {
        await tomar(`inicio-avisos-${dn}-${tn}`, dueno(1), { estado: ok(AVISOS), tema, ancho, alto }, '/inicio');
        await tomar(`guardado-${dn}-${tn}`, dueno(1), { estado: ok(AVISOS), tema, ancho, alto }, '/ajustes?seccion=guardado');
      }
    }
    await tomar('inicio-error-escritorio-claro', dueno(1), { estado: { status: 503, json: { error: 'x' } } }, '/inicio');
    await tomar('inicio-error-movil-oscuro', dueno(1), { estado: { status: 503, json: { error: 'x' } }, tema: 'oscuro', ancho: 390, alto: 844 }, '/inicio');
    await tomar('guardado-error-escritorio-claro', dueno(1), { estado: { status: 503, json: { error: 'x' } } }, '/ajustes?seccion=guardado');
    await tomar('guardado-sin-respaldo-escritorio-claro', dueno(1), { estado: ok(completo({ respaldo: null, copiaExterna: null, gb: null })) }, '/ajustes?seccion=guardado');
    await tomar('inicio-empleado-escritorio-claro', empleado(1, ['inicio', 'productos', 'ajustes']), { estado: ok(AVISOS) }, '/inicio');
    await tomar('inicio-mac-escritorio-claro', MAC, { estado: ok(AVISOS), nube: false }, '/inicio');
    check(`capturas guardadas en ${CAPTURAS}`, fs.readdirSync(CAPTURAS).filter((f) => f.startsWith('T22-')).length >= 14, fs.readdirSync(CAPTURAS));
  }
} finally {
  await banco.cerrar();
}
terminar();
