// grupos: rapido seguridad nube
// Prueba de NUBE-012 y NUBE-014 (T16): en la nube solo existen las secciones de la etapa abierta (KADS_ETAPA, de 1 a 5) y las que usan
// IA de textos son solo del dueño. Sin internet y sin tocar nada real: un Supabase falso en este proceso y la puerta con un motor simulado.
//   node app/herramientas/probar-etapas.mjs            (PUERTO=<n>, por defecto 4482; la puerta usa el siguiente)
//   node app/herramientas/probar-etapas.mjs --tabla    (además imprime cada ruta de app/server/rutas con su sección y su etapa)
// Revisa: la lectura de KADS_ETAPA (ausente, 0, 6, «2.5», «abc»), el mapa de etapas contra specs/nube.md, cada sección por etapa con el dueño,
// un empleado con todo marcado y uno sin nada (lectura y escritura), el portero y la puerta de verdad, las acciones entre secciones, el conector
// y la importación desde Chrome, /api/acceso/yo, que crear una landing y un anuncio de imagen tengan abiertas las rutas de sus pantallas, y que
// en la Mac, en un servidor propio y en las copias instaladas no cambie nada.
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const imp = (r) => import(pathToFileURL(path.join(RAIZ, r)).href);
process.env.ANUNCIOS_MODO_PRUEBA = '1';
const ENV_ORIGINAL = Object.fromEntries(['KADS_NUBE', 'VERCEL', 'KADS_ETAPA', 'KADS_SUPABASE_URL', 'KADS_SUPABASE_ANON'].map((k) => [k, process.env[k]]));
for (const k of Object.keys(ENV_ORIGINAL)) delete process.env[k];

const C = await imp('app/compartido/permisos.js');
const P = await imp('app/server/lib/permisos.js');
const { IDS_SECCIONES, SECCIONES } = C;
const A = await imp('app/server/lib/acceso.js');
const { abrir, sellar } = await imp('deploy/nube/comun.mjs');
const { crearPuerta } = await imp('deploy/nube/puerta.mjs');

let pasan = 0;
let fallas = 0;
const check = (que, ok, detalle) => {
  if (ok) pasan++;
  else fallas++;
  if (!ok) console.log(`  MAL  ${que}${detalle === undefined ? '' : `\n        ${JSON.stringify(detalle).slice(0, 600)}`}`);
  return Boolean(ok);
};
const titulo = (t) => console.log(`\n== ${t}`);
const NUBE = (etapa, extra = {}) => ({ KADS_NUBE: '1', ...(etapa === undefined ? {} : { KADS_ETAPA: String(etapa) }), ...extra });
const DUENO = { rol: 'owner', secciones: [] };
const TODO = { rol: 'empleado', secciones: [...IDS_SECCIONES] };
const NADA = { rol: 'empleado', secciones: [] };
const codigo = (cuenta, ruta, metodo, env) => P.negacionNube(cuenta, ruta, metodo, env)?.codigo ?? null;
const ABRIR = 'SECCION_SIN_ABRIR';
const SOLO = 'SOLO_DUENO_EN_NUBE';

// ---------------------------------------------------------------------------------------------------------------------
titulo('1) KADS_ETAPA y el mapa de etapas (specs/nube.md, NUBE-012)');
for (const [valor, esperada] of [[undefined, 1], ['', 1], ['0', 1], ['6', 1], ['2.5', 1], ['abc', 1], ['-1', 1], ['1e1', 1], ['03', 1], ['1', 1], ['2', 2], ['3', 3], ['4', 4], ['5', 5], [' 4 ', 4]]) {
  check(`KADS_ETAPA ${JSON.stringify(valor)} abre la etapa ${esperada}`, C.entornoNube({ VERCEL: '1', KADS_ETAPA: valor }).etapa === esperada, C.entornoNube({ VERCEL: '1', KADS_ETAPA: valor }));
}
check('sin KADS_NUBE ni VERCEL no es la nube y no hay etapa', JSON.stringify(C.entornoNube({ KADS_ETAPA: '2' })) === JSON.stringify({ nube: false, etapa: null }));
check('KADS_NUBE=1 (motor) y VERCEL=1 (puerta) son la nube', C.entornoNube({ KADS_NUBE: '1' }).nube && C.entornoNube({ VERCEL: '1' }).nube);
check('KADS_NUBE=0 / VERCEL=true no cuentan', !C.entornoNube({ KADS_NUBE: '0' }).nube && !C.entornoNube({ VERCEL: 'true' }).nube);
const TABLA_SPEC = { 1: ['inicio', 'productos', 'biblioteca', 'carpetas', 'saldo', 'aprendizajes'], 2: ['imagenes'], 3: ['landings'], 4: ['videos', 'anuncios', 'editor', 'tablero'], 5: ['investigacion', 'embudo', 'shopify', 'chat-imagenes', 'inspiracion', 'sep', 'oficina'] };
for (const [e, ids] of Object.entries(TABLA_SPEC)) for (const id of ids) check(`${id} se abre en la etapa ${e}`, C.etapaDeSeccion(id) === Number(e), C.etapaDeSeccion(id));
check('todas las secciones del catálogo tienen etapa, y el mapa no trae otras', IDS_SECCIONES.every((id) => C.etapaDeSeccion(id) >= 1) && Object.keys(C.ETAPA_SECCION).every((id) => IDS_SECCIONES.includes(id)));
check('Sketch, Clonar video, el conector y la Fábrica esperan a la etapa 5', ['sketch', 'clonar-video', 'conector', 'fabrica'].every((f) => C.ETAPA_FUNCION[f] === 5));
check('la IA de textos son las nueve del ADR-004', JSON.stringify([...C.SECCIONES_SOLO_DUENO_EN_NUBE].sort()) === JSON.stringify(['chat-imagenes', 'embudo', 'imagenes', 'inspiracion', 'investigacion', 'landings', 'oficina', 'sep', 'videos']));
check('el equipo conserva productos, anuncios, editor, biblioteca, carpetas, progreso, saldo, aprendizajes, shopify e inicio', ['productos', 'anuncios', 'editor', 'biblioteca', 'carpetas', 'tablero', 'saldo', 'aprendizajes', 'shopify', 'inicio'].every((id) => !C.esSoloDuenoEnNube(id)));
for (let e = 1; e <= 5; e++) {
  const ent = { nube: true, etapa: e };
  const abiertas = C.seccionesAbiertas(ent);
  check(`etapa ${e}: la interfaz ve abiertas exactamente las de las etapas 1 a ${e}`, JSON.stringify(abiertas.sort()) === JSON.stringify(Object.entries(TABLA_SPEC).filter(([k]) => Number(k) <= e).flatMap(([, v]) => v).sort()), abiertas);
  check(`etapa ${e}: estadoSeccion distingue sin-abrir, solo-dueno y abierta`, C.estadoSeccion(DUENO, 'sep', ent) === (e >= 5 ? 'abierta' : 'sin-abrir') && C.estadoSeccion(TODO, 'productos', ent) === 'abierta' && C.estadoSeccion(TODO, 'imagenes', ent) === (e >= 2 ? 'solo-dueno' : 'sin-abrir'));
}
check('fuera de la nube todo está abierto', IDS_SECCIONES.every((id) => C.seccionAbierta(id, { nube: false }) && C.estadoSeccion(TODO, id, { nube: false }) === 'abierta'));
check('la pantalla «sketch» y «fabrica» esperan a la etapa 5; «nuevo» queda solo para el dueño', C.estadoPantalla(DUENO, '#/sketch', { nube: true, etapa: 4 }) === 'sin-abrir' && C.estadoPantalla(DUENO, '#/fabrica', { nube: true, etapa: 5 }) === 'abierta' && C.estadoPantalla(TODO, '#/nuevo', { nube: true, etapa: 4 }) === 'solo-dueno' && C.estadoPantalla(TODO, '#/ajustes', { nube: true, etapa: 1 }) === 'abierta');

// ---------------------------------------------------------------------------------------------------------------------
titulo('2) Cada sección, en cada etapa: dueño, empleado con todo marcado y empleado sin nada (lectura y escritura)');
// [método, ruta, etapa en que se abre, ¿la puede usar alguien del equipo? true = desde que abre; false = nunca; n = desde la etapa n (cuando se abre una sección suya que no es IA de textos)]
const RUTAS = [
  ['GET', '/api/dashboard', 1, true],
  ['GET', '/api/productos', 1, true], ['POST', '/api/productos', 1, true], ['POST', '/api/productos/x/logo', 1, true],
  ['GET', '/api/biblioteca', 1, true], ['POST', '/api/biblioteca', 1, true], ['POST', '/api/material', 1, true], ['POST', '/api/referencias', 1, true], ['POST', '/archivos/subida/x', 2, 4], // generadoras (etapas 2 a 5) y el Editor (4): el equipo entra por el Editor
  ['GET', '/api/carpetas', 1, true], ['POST', '/api/carpetas', 1, true],
  ['GET', '/api/saldo', 1, true], ['GET', '/api/inversion', 1, true], ['GET', '/api/costo', 1, true],
  ['GET', '/api/aprendizajes', 1, true], ['POST', '/api/aprendizajes', 1, true], ['GET', '/api/funcionan', 1, true],
  ['GET', '/api/imagen-ads/lotes', 2, false], ['POST', '/api/imagen-ads/lotes', 2, false], ['GET', '/archivos/imagen-ads/x/a.png', 2, false], ['GET', '/archivos/video-imagenes/x/a.png', 2, false],
  ['GET', '/api/investigacion', 2, false], // las generadoras (imagen, landing…) leen la investigación: abre con la primera
  ['GET', '/api/landings', 3, false], ['POST', '/api/landings', 3, false], ['GET', '/api/landings/x', 3, false], ['GET', '/landing/x/index.html', 3, false], ['GET', '/api/shopify/tiendas', 3, 5], ['GET', '/api/notificaciones', 3, false],
  ['GET', '/api/estilos', 4, false], ['POST', '/api/cambiar', 4, false], ['POST', '/api/produccion/x', 4, false], ['GET', '/api/voces', 4, false],
  ['GET', '/api/anuncios', 4, true], ['POST', '/api/anuncios', 4, false], ['POST', '/api/anuncios/x/borrar', 4, true], ['GET', '/api/entrega/x', 4, true], ['GET', '/api/conductores', 4, true],
  ['GET', '/api/editor/x', 4, true], ['POST', '/api/editor/x', 4, true], ['POST', '/api/anuncios/x/editar', 4, false],
  ['GET', '/api/tablero', 4, true], ['GET', '/archivos/anuncio/x/a.mp4', 4, true],
  ['POST', '/api/investigacion/x', 5, false], ['POST', '/api/investigacion', 5, false],
  ['GET', '/api/embudos', 5, false], ['POST', '/api/embudos', 5, false], ['POST', '/api/embudos/x/landing', 5, false],
  ['GET', '/api/shopify/trabajos', 5, true], ['POST', '/api/shopify/trabajos', 5, false], ['POST', '/api/shopify/landing', 5, true],
  ['GET', '/api/chat-imagenes/x', 5, false], ['POST', '/api/chat-imagenes/x', 5, false],
  ['GET', '/api/inspiracion', 5, false], ['POST', '/api/inspiracion/replicar-imagen', 5, false],
  ['GET', '/api/sep/x', 5, false], ['POST', '/api/sep/x', 5, false],
  ['GET', '/api/oficina', 5, false], ['GET', '/archivos/oficina/x/a.png', 5, false],
  ['GET', '/api/sketch', 5, false], ['POST', '/api/sketch', 5, false], ['GET', '/archivos/sketch/x/a.mp4', 5, false], ['POST', '/api/generaciones/sketch/borrar', 5, false],
];
// rutas que además son solo del dueño y pertenecen a una sección: [método, ruta, etapa en que se abre]
const DUENO_DE_SECCION = [
  ['POST', '/api/oficina/chat', 5], ['PUT', '/api/oficina/agentes', 5], ['POST', '/api/shopify/tiendas', 5], ['PUT', '/api/shopify/tiendas/x', 5], ['POST', '/api/shopify/conexiones', 5],
  ['GET', '/api/ganadores', 5], ['POST', '/api/ganadores/buscar', 5], ['GET', '/archivos/chat-imagenes/x/a.png', 5], ['GET', '/api/fabrica', 5], ['POST', '/api/fabrica/x/producir', 5],
];
for (let e = 1; e <= 5; e++) {
  const env = NUBE(e);
  for (const [m, r, abre, equipo] of RUTAS) {
    const cerrada = e < abre;
    const equipoYa = equipo === true ? e >= abre : equipo === false ? false : e >= equipo;
    const ctx = `etapa ${e} ${m} ${r}`;
    const d = codigo(DUENO, r, m, env), t = codigo(TODO, r, m, env), n = codigo(NADA, r, m, env);
    check(`${ctx}: dueño ${cerrada ? ABRIR : 'entra'}`, d === (cerrada ? ABRIR : null) && P.puedeSolicitud(DUENO, r, m, env) === !cerrada, d);
    check(`${ctx}: empleado con todo marcado ${cerrada ? ABRIR : equipoYa ? 'entra' : SOLO}`, t === (cerrada ? ABRIR : equipoYa ? null : SOLO) && P.puedeSolicitud(TODO, r, m, env) === (!cerrada && equipoYa), t);
    check(`${ctx}: empleado sin nada ${cerrada ? ABRIR : equipoYa ? 'recibe el 403 de siempre' : SOLO}`, n === (cerrada ? ABRIR : equipoYa ? null : SOLO) && P.puedeSolicitud(NADA, r, m, env) === false, n);
  }
  for (const [m, r, abre] of DUENO_DE_SECCION) {
    const cerrada = e < abre;
    check(`etapa ${e} ${m} ${r} (solo del dueño, de una sección): ${cerrada ? ABRIR + ' también al dueño' : 'el dueño entra'}`, codigo(DUENO, r, m, env) === (cerrada ? ABRIR : null) && P.puedeSolicitud(DUENO, r, m, env) === !cerrada, codigo(DUENO, r, m, env));
    check(`etapa ${e} ${m} ${r}: un empleado con todo marcado no entra jamás`, P.puedeSolicitud(TODO, r, m, env) === false);
    if (cerrada) check(`etapa ${e} ${m} ${r}: el empleado también recibe ${ABRIR}`, codigo(TODO, r, m, env) === ABRIR, codigo(TODO, r, m, env));
  }
}
// un permiso marcado de una sección cerrada no abre nada, y uno de IA de textos tampoco: se necesita una que el equipo sí pueda usar
{
  const soloImagenes = { rol: 'empleado', secciones: ['imagenes'] };
  check('etapa 2: «imágenes» marcada y GET /api/imagen-ads -> 403 SOLO_DUENO_EN_NUBE', codigo(soloImagenes, '/api/imagen-ads/lotes', 'GET', NUBE(2)) === SOLO);
  check('etapa 2: «imágenes» marcada y GET /api/productos (dato compartido): sigue sin pasar porque no tiene productos, pero el aviso es el de IA', codigo(soloImagenes, '/api/productos', 'GET', NUBE(2)) === SOLO && P.puedeSolicitud(soloImagenes, '/api/productos', 'GET', NUBE(2)) === false);
  const productosEImagenes = { rol: 'empleado', secciones: ['productos', 'imagenes'] };
  check('etapa 2: «productos» e «imágenes» marcadas: lee /api/productos (sigue funcionando) y no entra a /api/imagen-ads', P.puedeSolicitud(productosEImagenes, '/api/productos', 'GET', NUBE(2)) === true && P.puedeSolicitud(productosEImagenes, '/api/imagen-ads/lotes', 'GET', NUBE(2)) === false);
  const soloAnuncios = { rol: 'empleado', secciones: ['anuncios'] };
  check('etapa 4: «anuncios» marcada lee la lista de anuncios (comparte datos con Nuevo anuncio) y borra, pero no crea', P.puedeSolicitud(soloAnuncios, '/api/anuncios', 'GET', NUBE(4)) === true && P.puedeSolicitud(soloAnuncios, '/api/anuncios/x/borrar', 'POST', NUBE(4)) === true && P.puedeSolicitud(soloAnuncios, '/api/anuncios', 'POST', NUBE(4)) === false);
  const soloVideos = { rol: 'empleado', secciones: ['videos'] };
  check('etapa 4: «videos» marcada y GET /api/anuncios -> SOLO_DUENO_EN_NUBE (la comparte con anuncios, que no tiene)', codigo(soloVideos, '/api/anuncios', 'GET', NUBE(4)) === SOLO);
  check('etapa 4: «sketch» sigue cerrado aunque «videos» esté abierta', codigo(DUENO, '/api/sketch', 'POST', NUBE(4)) === ABRIR && codigo(DUENO, '/api/estilos', 'GET', NUBE(4)) === null);
  check('«Función» cerrada dice «función»; sección cerrada dice «sección»', /función/.test(P.negacionNube(DUENO, '/api/sketch', 'GET', NUBE(1)).error) && /sección/.test(P.negacionNube(DUENO, '/api/embudos', 'GET', NUBE(1)).error));
  check('los textos son los de EXPERIENCE.md', P.negacionNube(DUENO, '/api/embudos', 'GET', NUBE(1)).error === 'Esta sección todavía no está abierta en la nube. Puedes usarla en la Mac.' && P.negacionNube(TODO, '/api/embudos', 'GET', NUBE(5)).error === 'En la nube, esta sección solo la usa quien administra.');
  const socio = { rol: 'socio', secciones: [...IDS_SECCIONES] };
  check('un socio con todo marcado tampoco usa la IA de textos en la nube', codigo(socio, '/api/landings', 'GET', NUBE(5)) === SOLO);
  check('las rutas de Ajustes › Ventas (/api/landings/ajustes) siguen para el dueño desde la etapa 1', codigo(DUENO, '/api/landings/ajustes', 'GET', NUBE(1)) === null && codigo(DUENO, '/api/landings/ajustes', 'POST', NUBE(1)) === null && codigo(TODO, '/api/landings/ajustes', 'GET', NUBE(5)) === SOLO);
}

// ---------------------------------------------------------------------------------------------------------------------
titulo('3) Lo común, Ajustes, Usuarios, Actualizar, cuentas y /api/nube/ siguen para quien ya podía');
const COMUNES = [['GET', '/'], ['GET', '/index.html'], ['GET', '/assets/x.js'], ['GET', '/favicon.ico'], ['GET', '/api/acceso/yo'], ['POST', '/api/acceso/salir'], ['GET', '/api/estado'], ['GET', '/api/ajustes'], ['GET', '/api/salud'], ['GET', '/api/ia/estado'], ['GET', '/api/claude/estado'], ['GET', '/api/imagenes/motor'],
  ['PUT', '/api/ajustes/preferencias'], ['GET', '/api/acceso/usuarios'], ['PUT', '/api/acceso/usuarios/x'], ['GET', '/usuarios'], ['GET', '/api/actualizar/resumen'], ['POST', '/api/actualizar/publica'], ['POST', '/api/github/actualizar'], ['GET', '/api/cuentas/estado'], ['PUT', '/api/cuentas'],
  ['PUT', '/api/claves'], ['GET', '/api/conector'], ['PUT', '/api/conector'], ['GET', '/api/guardado'], ['POST', '/api/nube/subida'], ['GET', '/api/_nube/x'], ['POST', '/api/telegram/codigo'], ['GET', '/api/papelera'], ['POST', '/api/ia/cambiar-cuenta']];
for (let e = 1; e <= 5; e++) for (const [m, r] of COMUNES) {
  const env = NUBE(e);
  const mac = P.puedeSolicitud(DUENO, r, m, {}), macEmpleado = P.puedeSolicitud(TODO, r, m, {});
  check(`etapa ${e} ${m} ${r}: el dueño y el empleado quedan como en la Mac`, codigo(DUENO, r, m, env) === null && P.puedeSolicitud(DUENO, r, m, env) === mac && P.puedeSolicitud(TODO, r, m, env) === macEmpleado, [codigo(DUENO, r, m, env), codigo(TODO, r, m, env)]);
}

// ---------------------------------------------------------------------------------------------------------------------
titulo('4) Acciones entre dos secciones (porteroAcciones y puedeAccion)');
const ACCIONES = [
  ['/api/imagen-ads/video', {}, ['imagenes', 'videos'], 4, false], ['/api/inspiracion/replicar-imagen', {}, ['inspiracion', 'imagenes'], 5, false], ['/api/shopify/landing', {}, ['shopify', 'landings'], 5, false],
  ['/api/embudos/x/landing', {}, ['embudo', 'landings'], 5, false], ['/api/carpetas/x/desde', { tipo: 'imagen-lote' }, ['carpetas', 'imagenes'], 2, false],
  ['/api/carpetas/x/desde', { tipo: 'video' }, ['carpetas', 'videos'], 4, true], // «video» se puede hacer también con Anuncios o Editor, que no son IA de textos
];
const pasaPortero = (cuenta, ruta, body, env) => {
  const envAntes = { KADS_NUBE: process.env.KADS_NUBE, VERCEL: process.env.VERCEL, KADS_ETAPA: process.env.KADS_ETAPA };
  for (const k of Object.keys(envAntes)) delete process.env[k];
  Object.assign(process.env, env);
  try {
    let sal = { paso: false };
    P.porteroAcciones({ method: 'POST', path: ruta, body, cuenta }, { status(n) { sal.st = n; return this; }, json(d) { sal.cuerpo = d; } }, () => { sal.paso = true; });
    return sal;
  } finally {
    for (const k of Object.keys(envAntes)) { if (envAntes[k] === undefined) delete process.env[k]; else process.env[k] = envAntes[k]; }
  }
};
for (const [ruta, body, [a, b], abre, equipoPasa] of ACCIONES) {
  for (let e = 1; e <= 5; e++) {
    const ctx = `etapa ${e} ${ruta} ${body.tipo || ''}`;
    const env = NUBE(e);
    const dueno = pasaPortero(DUENO, ruta, body, env);
    check(`${ctx}: el dueño ${e < abre ? 'recibe 403 ' + ABRIR + ' si falta una de las dos' : 'pasa'}`, e < abre ? dueno.st === 403 && dueno.cuerpo?.codigo === ABRIR && !dueno.paso : dueno.paso === true, dueno);
    const todo = pasaPortero(TODO, ruta, body, env);
    if (equipoPasa && e >= abre) check(`${ctx}: el empleado con todo marcado pasa (Anuncios y Editor no son IA de textos)`, todo.paso === true, todo);
    else check(`${ctx}: el empleado con todo marcado ${e < abre ? ABRIR : SOLO}`, todo.st === 403 && todo.cuerpo?.codigo === (e < abre ? ABRIR : SOLO) && !todo.paso, todo);
    check(`${ctx}: puedeAccion coincide`, P.puedeAccion(DUENO, ruta, body, env) === (e >= abre) && P.puedeAccion(TODO, ruta, body, env) === Boolean(equipoPasa && e >= abre));
  }
  check(`Mac ${ruta} ${body.tipo || ''}: el dueño pasa y el empleado con las dos marcadas también`, pasaPortero(DUENO, ruta, body, {}).paso === true && pasaPortero({ rol: 'empleado', secciones: [a, b] }, ruta, body, {}).paso === true && pasaPortero({ rol: 'empleado', secciones: [a] }, ruta, body, {}).paso === false);
}
// Crear un anuncio con el campo de clonar un video, o «Agregar» un video: función de la etapa 5 (se mira el cuerpo, la ruta es la de siempre)
{
  const CLON = [
    ['estilo agregar', { productoId: 'p', estilo: 'agregar', respuestas: { clonar: 'subido:abc|video.mp4' } }],
    ['estilo agregar sin campo', { productoId: 'p', estilo: 'agregar' }],
    ['clonar con un archivo subido', { productoId: 'p', estilo: 'claymation', respuestas: { clonar: 'subido:abc|video.mp4' } }],
    ['clonar con un link', { productoId: 'p', estilo: 'ugc', respuestas: { clonar: 'https://www.tiktok.com/@x/video/1' } }],
    ['letra original del video pasado', { productoId: 'p', estilo: 'musical', letraOriginal: 'la letra del video' }],
  ];
  const NORMAL = [
    ['anuncio común', { productoId: 'p', estilo: 'claymation', respuestas: { tono: 'alegre' } }],
    ['clonar vacío', { productoId: 'p', estilo: 'claymation', respuestas: { clonar: '   ' } }],
    ['sin cuerpo', undefined],
  ];
  for (let e = 1; e <= 5; e++) {
    for (const [que, body] of CLON) {
      const d = pasaPortero(DUENO, '/api/anuncios', body, NUBE(e));
      check(`etapa ${e} POST /api/anuncios (${que}): el dueño ${e < 5 ? 'recibe 403 ' + ABRIR + ' (función cerrada)' : 'pasa'}`, e < 5 ? d.st === 403 && d.cuerpo?.codigo === ABRIR && /función/.test(d.cuerpo?.error || '') && !d.paso : d.paso === true, d);
      check(`etapa ${e} POST /api/anuncios (${que}): puedeAccion coincide`, P.puedeAccion(DUENO, '/api/anuncios', body, NUBE(e)) === (e >= 5));
    }
    for (const [que, body] of NORMAL) check(`etapa ${e} POST /api/anuncios (${que}): el portero de acciones lo deja seguir`, pasaPortero(DUENO, '/api/anuncios', body, NUBE(e)).paso === true);
  }
  for (const [que, body] of CLON) check(`Mac POST /api/anuncios (${que}): sin cambios`, pasaPortero(DUENO, '/api/anuncios', body, {}).paso === true && pasaPortero({ rol: 'empleado', secciones: ['videos'] }, '/api/anuncios', body, { KADS_ETAPA: '1' }).paso === true);
  check('el cuerpo solo importa en POST /api/anuncios (otras rutas con «clonar» no se cierran)', pasaPortero(DUENO, '/api/productos', { respuestas: { clonar: 'x' } }, NUBE(1)).paso === true);
}
check('carpetas/desde con un tipo desconocido: igual que antes (el dueño pasa, el empleado no)', P.puedeAccion(DUENO, '/api/carpetas/x/desde', { tipo: 'otro' }, NUBE(5)) === true && P.puedeAccion(TODO, '/api/carpetas/x/desde', { tipo: 'otro' }, {}) === false);

// Publicar en Shopify desde una landing viaja por una ruta de Landings (etapa 3): se mira el cuerpo y espera a la etapa 5
for (const ruta of ['/api/landings/x/reto', '/api/landings/x/rapida', '/api/Landings/x/reto/']) {
  for (let e = 3; e <= 5; e++) {
    for (const accion of ['shopify', 'publicar']) {
      const d = pasaPortero(DUENO, ruta, { accion, tiendaId: 't', confirmo: true }, NUBE(e));
      check(`etapa ${e} POST ${ruta} (${accion}): ${e < 5 ? 'recibe 403 ' + ABRIR : 'pasa'}`, e < 5 ? d.st === 403 && d.cuerpo?.codigo === ABRIR && /función/.test(d.cuerpo?.error || '') && !d.paso : d.paso === true, d);
    }
    for (const accion of ['aprobar', 'fotos', 'reintentar', 'fin']) check(`etapa ${e} POST ${ruta} (${accion}): sigue`, pasaPortero(DUENO, ruta, { accion }, NUBE(e)).paso === true);
  }
  check(`Mac POST ${ruta} (publicar): sin cambios`, pasaPortero(DUENO, ruta, { accion: 'publicar' }, {}).paso === true);
}

// ---------------------------------------------------------------------------------------------------------------------
titulo('5) Todas las rutas de app/server/rutas (invariantes por etapa)');
const DIR_RUTAS = path.join(RAIZ, 'app', 'server', 'rutas');
const TABLA = [];
for (const f of fs.readdirSync(DIR_RUTAS).filter((x) => x.endsWith('.js')).sort()) {
  fs.readFileSync(path.join(DIR_RUTAS, f), 'utf8').split('\n').forEach((linea, i) => {
    for (const m of linea.matchAll(/\b(?:app|router|r|rutas|appBase)\.(get|post|put|patch|delete|all)\(\s*(\[[^\]]*\]|['`"][^'`"]+['`"])/g)) {
      for (const p of [...m[2].matchAll(/['`"]([^'`"]+)['`"]/g)].map((x) => x[1])) {
        const ruta = p.replace('${RUTA_FUENTES}', '/entrar-fuentes').replace(/\$\{[^}]*\}/g, 'x').replace(/:[A-Za-z]+/g, 'x').replace(/\*[A-Za-z]*/g, 'x');
        const metodo = m[1] === 'all' ? 'POST' : ['put', 'patch', 'delete'].includes(m[1]) ? 'POST' : m[1].toUpperCase();
        TABLA.push({ donde: `app/server/rutas/${f}:${i + 1}`, metodo: m[1].toUpperCase(), ruta: p, prueba: ruta, lectura: metodo === 'GET' });
      }
    }
  });
}
check('se encontraron las rutas del motor (más de 400)', TABLA.length > 400, TABLA.length);
const IA = new Set(C.SECCIONES_SOLO_DUENO_EN_NUBE);
for (const t of TABLA) {
  const m = t.lectura ? 'GET' : 'POST';
  const R = P.seccionesDeSolicitud(t.prueba, m);
  const cierres = P.cierresDeSolicitud(t.prueba, m);
  const idEtapa = (id) => (id in C.ETAPA_SECCION ? C.ETAPA_SECCION[id] : C.ETAPA_FUNCION[id]);
  // etapa en la que el dueño entra: la menor donde no hay 403 (null = nunca)
  let abre = null;
  const previos = [];
  for (let e = 1; e <= 5; e++) {
    const d = codigo(DUENO, t.prueba, m, NUBE(e)), q = codigo(TODO, t.prueba, m, NUBE(e)), n = codigo(NADA, t.prueba, m, NUBE(e));
    previos.push(d);
    const mal = (que) => check(`${t.donde} ${t.metodo} ${t.ruta} (etapa ${e}): ${que}`, false, { d, q, n });
    if (![null, ABRIR].includes(d)) mal('el dueño solo puede recibir SECCION_SIN_ABRIR');
    if (d === ABRIR && (q !== ABRIR || n !== ABRIR)) mal('lo cerrado se niega a todos');
    if (d === null && q === ABRIR) mal('el empleado no puede ver cerrado lo que el dueño ve abierto');
    if (abre !== null && d === ABRIR) mal('una sección abierta no se vuelve a cerrar en una etapa mayor');
    if (d === null && abre === null) abre = e;
    if (d === null && R && R.length && R.some((id) => id in C.ETAPA_SECCION && C.ETAPA_SECCION[id] <= e && !IA.has(id)) && q === SOLO && !P.rutaConIADeTextos(t.prueba, t.metodo === 'GET' ? 'GET' : t.metodo)) mal('si una sección del equipo está abierta, no es solo del dueño (salvo las de la lista de IA de textos)');
  }
  t.abre = abre;
  t.R = R;
  t.cierres = cierres;
  check(`${t.donde} ${t.metodo} ${t.ruta}: en la Mac nada cambia (dueño ${P.puedeSolicitud(DUENO, t.prueba, m, {})})`, codigo(DUENO, t.prueba, m, {}) === null && codigo(TODO, t.prueba, m, {}) === null && P.puedeSolicitud(DUENO, t.prueba, m, {}) === true);
  // el sentido contrario: las que solo usan IA de textos nunca las entra un empleado en la nube
  if (R && R.length && R.every((id) => IA.has(id)) && cierres.every((c) => true)) {
    check(`${t.donde} ${t.metodo} ${t.ruta}: solo usa IA de textos -> un empleado con todo marcado nunca entra`, P.puedeSolicitud(TODO, t.prueba, m, NUBE(5)) === false && codigo(TODO, t.prueba, m, NUBE(5)) === SOLO, codigo(TODO, t.prueba, m, NUBE(5)));
  }
  // lo que no es de ninguna sección conocida ni de una función es solo del dueño (como antes) y no depende de la etapa
  if (R && R.length === 0 && !cierres.length) check(`${t.donde} ${t.metodo} ${t.ruta}: solo del dueño, igual en toda etapa`, previos.every((x) => x === null) && P.puedeSolicitud(TODO, t.prueba, m, NUBE(5)) === false);
  if (R === null) check(`${t.donde} ${t.metodo} ${t.ruta}: común, igual en toda etapa`, previos.every((x) => x === null));
}
// ---------------------------------------------------------------------------------------------------------------------
titulo('5b) Barrera: ninguna ruta abierta al equipo en la nube puede lanzar la IA de textos sin estar en RUTAS_CON_IA_DE_TEXTOS');
// Cómo funciona (y hasta dónde llega): se leen con @babel/parser todos los archivos de app/server; cada función con nombre (de archivo o de un objeto)
// es un nodo; hay una arista de una función a otra cuando su cuerpo nombra a la otra (llamada, referencia o propiedad con ese nombre) y la otra está
// en el mismo archivo, o es exportada o miembro de un objeto en un archivo que este importa (estática o dinámicamente). Una ruta es «con IA» si desde
// su manejador se llega a lanzarSesion (Claude, Codex o el puente colas/motor-ia) o a lo que da a un proceso del motor la cuenta de ChatGPT para las
// imágenes (entornoDelMotor, entornoParaImagenes, entornoParaFlow, codexParaImagenes, motorLandingListo). Es una SOBRE-aproximación por nombres: puede
// marcar de más (se revisa a mano y se anota abajo con su motivo) y no ve lo que se arma sin que su nombre aparezca escrito (p. ej. nombres calculados
// o un manejador que entra por una cadena de texto). No hay recorrido con ejecutables falsos: harían falta datos de ejemplo por cada ruta (No verificado).
const SUMIDEROS = new Set(['lanzarSesion', 'entornoDelMotor', 'entornoParaImagenes', 'entornoParaFlow', 'codexParaImagenes', 'motorLandingListo']);
// Rutas abiertas al equipo que el análisis marca y que se revisaron una por una: NO lanzan IA nueva. Si cambian, la barrera vuelve a avisar.
const REVISADAS_SIN_IA = [
  ['GET', '/api/anuncios/:slug/cancion', 'Solo lee las opciones de canción y el costo; comparte nombres con funciones que sí escriben letras, pero esta no las llama.'],
  ['GET', '/api/saldo', 'Pregunta el saldo de kie y corre el plan de costo (--solo-plan) con el entorno del motor; no genera nada.'],
  ['GET', '/api/anuncios/:slug/costo', 'Corre el plan de costo (--solo-plan); no genera nada.'],
  ['POST', '/api/anuncios/:slug/imagen/editar', 'Edita la imagen con nano-banana en kie (produccion/editar-imagen.js): no usa IA de textos ni ChatGPT; cuesta saldo de kie, que es otra decisión.'],
  ['POST', '/api/anuncios/:slug/exportar', 'Solo renderiza (produccion/exportar-edicion.js); no usa IA.'],
  ['GET', '/api/anuncios/:slug/rehacer', 'Solo lee el estado; vigilar() retoma un «rehacer» que el dueño ya había iniciado (el POST sí está cerrado). DECISIÓN a confirmar: si debe cerrarse, se agrega a la lista.'],
  ['POST', '/api/anuncios/:slug/detener', 'Solo detiene; al soltar la fila arranca lo que el dueño ya había puesto en cola. DECISIÓN a confirmar: si debe cerrarse, se agrega a la lista.'],
];
{
  let parse = null;
  try { parse = (await import('node:module')).createRequire(path.join(RAIZ, 'app', 'package.json'))('@babel/parser').parse; } catch { /* sin analizador */ }
  if (!check('barrera: está @babel/parser (app/node_modules; sin él no se puede recorrer el código: «No verificado»)', Boolean(parse))) {
    /* seguimos con el resto */
  } else {
    const SERVIDOR = path.join(RAIZ, 'app', 'server');
    const todos = [];
    const caminar = (d) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const f = path.join(d, e.name); if (e.isDirectory()) { if (!/pruebas|node_modules/.test(f)) caminar(f); } else if (f.endsWith('.js')) todos.push(f); } };
    caminar(SERVIDOR);
    const recorrer = (nodo, fn, padre = null) => {
      if (!nodo || typeof nodo.type !== 'string') return;
      fn(nodo, padre);
      for (const k of Object.keys(nodo)) { if (['loc', 'start', 'end', 'leadingComments', 'trailingComments'].includes(k)) continue; const v = nodo[k]; if (Array.isArray(v)) for (const x of v) recorrer(x, fn, nodo); else if (v && typeof v.type === 'string') recorrer(v, fn, nodo); }
    };
    const resolver = (de, spec) => { if (!spec.startsWith('.')) return null; const r = path.resolve(path.dirname(de), spec); for (const c of [r, `${r}.js`, path.join(r, 'index.js')]) if (fs.existsSync(c) && fs.statSync(c).isFile()) return c; return null; };
    const patron = (p, out) => { if (!p) return; if (p.type === 'Identifier') out.add(p.name); else if (p.type === 'ObjectPattern') for (const x of p.properties) patron(x.type === 'RestElement' ? x.argument : x.value, out); else if (p.type === 'ArrayPattern') for (const x of p.elements) patron(x, out); else if (p.type === 'AssignmentPattern') patron(p.left, out); else if (p.type === 'RestElement') patron(p.argument, out); };
    const nombresDe = (nodo, alias = new Map()) => {
      const ids = new Set(), props = new Set(), locales = new Set();
      recorrer(nodo, (n, par) => {
        if (n.type === 'VariableDeclarator') {
          patron(n.id, locales);
          // const { x, y: z } = await import('...'): x e y son funciones de otro archivo, no variables locales
          if (n.id.type === 'ObjectPattern' && n.init) {
            let dinamico = false;
            recorrer(n.init, (h) => { if (h.type === 'ImportExpression' || (h.type === 'CallExpression' && h.callee.type === 'Import')) dinamico = true; });
            if (dinamico) for (const q of n.id.properties) if (q.type === 'ObjectProperty' && q.key.type === 'Identifier') props.add(q.key.name);
          }
        }
        if (/Function|ObjectMethod|ClassMethod/.test(n.type)) { for (const q of n.params || []) patron(q, locales); if (n.type === 'FunctionDeclaration' && n.id && n !== nodo) locales.add(n.id.name); }
        if (n.type === 'CatchClause') patron(n.param, locales);
        if (n.type === 'Identifier') { const esProp = par && (((par.type === 'MemberExpression' || par.type === 'OptionalMemberExpression') && par.property === n && !par.computed) || (par.type === 'ObjectProperty' && par.key === n && !par.computed && !par.shorthand)); if (!esProp) ids.add(n.name); }
        if ((n.type === 'MemberExpression' || n.type === 'OptionalMemberExpression') && !n.computed && n.property.type === 'Identifier') props.add(n.property.name);
        if (n.type === 'ObjectProperty' && n.key.type === 'Identifier' && n.shorthand) ids.add(n.key.name);
      });
      const r = new Set(props);
      // import { lanzarSesion as preguntarIA }: se sigue con su nombre original
      for (const i of ids) if (!locales.has(i) || SUMIDEROS.has(i)) { r.add(i); if (alias.has(i)) r.add(alias.get(i)); }
      return r;
    };
    const arch = new Map();
    for (const f of todos) {
      let ast; try { ast = parse(fs.readFileSync(f, 'utf8'), { sourceType: 'module', errorRecovery: true }); } catch { continue; }
      const imps = new Set(), dyn = new Set(), exp = new Set(), defs = [], alias = new Map();
      for (const n of ast.program.body) {
        if (n.type === 'ImportDeclaration') for (const e of n.specifiers) if (e.type === 'ImportSpecifier' && e.imported.name && e.imported.name !== e.local.name) alias.set(e.local.name, e.imported.name);
        if (n.type === 'ImportDeclaration' || ((n.type === 'ExportNamedDeclaration' || n.type === 'ExportAllDeclaration') && n.source)) { const r = resolver(f, n.source.value); if (r) imps.add(r); }
        if (n.type === 'ExportNamedDeclaration') { const d = n.declaration; if (d?.id) exp.add(d.id.name); for (const v of d?.declarations || []) if (v.id.type === 'Identifier') exp.add(v.id.name); for (const sp of n.specifiers || []) exp.add(sp.local?.name); }
        if (n.type === 'ExportDefaultDeclaration' && n.declaration?.id) exp.add(n.declaration.id.name);
      }
      recorrer(ast.program, (n) => { const src = n.type === 'CallExpression' && n.callee.type === 'Import' ? n.arguments[0] : n.type === 'ImportExpression' ? n.source : null; if (src?.type === 'StringLiteral') { const r = resolver(f, src.value); if (r) dyn.add(r); } });
      for (const n of ast.program.body) {
        const d = n.type === 'ExportNamedDeclaration' || n.type === 'ExportDefaultDeclaration' ? n.declaration : n;
        if (!d) continue;
        if (d.type === 'FunctionDeclaration' && d.id) defs.push({ name: d.id.name, nodo: d, miembro: false });
        if (d.type === 'VariableDeclaration') for (const v of d.declarations) if (v.id.type === 'Identifier' && v.init) { defs.push({ name: v.id.name, nodo: v.init, miembro: false }); if (v.init.type === 'ObjectExpression') for (const p of v.init.properties) if ((p.type === 'ObjectProperty' || p.type === 'ObjectMethod') && p.key?.name) defs.push({ name: p.key.name, nodo: p, miembro: true }); }
      }
      arch.set(f, { ast, imps, dyn, exp, defs, alias });
    }
    const grafo = new Map(), porNombre = new Map();
    for (const [f, I] of arch) { const m = new Map(); I.defs.forEach((d, i) => { const id = `${path.relative(RAIZ, f)}#${d.name}@${i}`; grafo.set(id, { f, nombres: nombresDe(d.nodo, I.alias), aristas: new Set(), miembro: d.miembro, exportado: I.exp.has(d.name), nombre: d.name }); if (!m.has(d.name)) m.set(d.name, []); m.get(d.name).push(id); }); porNombre.set(f, m); }
    const enlaces = (f, nombres) => { const out = new Set(); const I = arch.get(f); for (const sf of [f, ...I.imps, ...I.dyn]) { const m = porNombre.get(sf); if (!m) continue; for (const n of nombres) for (const id of m.get(n) || []) { const g = grafo.get(id); if (sf === f || g.exportado || g.miembro) out.add(id); } } return out; };
    for (const [id, g] of grafo) { g.sumidero = [...g.nombres].some((n) => SUMIDEROS.has(n)); g.aristas = enlaces(g.f, g.nombres); g.aristas.delete(id); }
    const llegaA = (nombres, f) => {
      const directo = [...nombres].filter((n) => SUMIDEROS.has(n));
      if (directo.length) return { ia: true, camino: [`(directo) ${directo.join(',')}`] };
      const visto = new Map(), cola = [];
      for (const id of enlaces(f, nombres)) { visto.set(id, null); cola.push(id); }
      while (cola.length) {
        const id = cola.shift(), g = grafo.get(id);
        if (g.sumidero) { const cam = []; for (let x = id; x; x = visto.get(x)) cam.unshift(x.replace(/^app\/server\//, '')); return { ia: true, camino: cam }; }
        for (const e of g.aristas) if (!visto.has(e)) { visto.set(e, id); cola.push(e); }
      }
      return { ia: false };
    };
    const registradas = [];
    for (const f of fs.readdirSync(DIR_RUTAS).filter((x) => x.endsWith('.js')).sort()) {
      const ff = path.join(DIR_RUTAS, f), I = arch.get(ff);
      if (!I) { check(`barrera: se pudo leer ${f}`, false); continue; }
      recorrer(I.ast.program, (n) => {
        if (n.type !== 'CallExpression' || n.callee.type !== 'MemberExpression' || n.callee.computed || !['get', 'post', 'put', 'patch', 'delete', 'all'].includes(n.callee.property.name) || !n.arguments[0]) return;
        const lit = (x) => (x.type === 'StringLiteral' ? [x.value] : x.type === 'TemplateLiteral' ? [x.quasis.map((q, i) => q.value.cooked + (i < x.expressions.length ? 'x' : '')).join('')] : x.type === 'ArrayExpression' ? x.elements.flatMap(lit) : []);
        const rutasDe = lit(n.arguments[0]).filter((p) => typeof p === 'string' && p.startsWith('/'));
        if (!rutasDe.length) return;
        const nombres = new Set();
        for (const h of n.arguments.slice(1)) for (const x of nombresDe(h, I.alias)) nombres.add(x);
        const r = llegaA(nombres, ff);
        for (const p of rutasDe) registradas.push({ donde: `app/server/rutas/${f}:${n.loc.start.line}`, metodo: n.callee.property.name === 'all' ? 'POST' : n.callee.property.name.toUpperCase(), ruta: p, ...r });
      });
    }
    check('barrera: el análisis encontró las rutas (más de 400) y el grafo (más de 1000 funciones)', registradas.length > 400 && grafo.size > 1000, [registradas.length, grafo.size]);
    const conIA = registradas.filter((r) => r.ia);
    check('barrera: el análisis reconoce las rutas que ya se sabe que lanzan IA (analizar, editar/ia, textos/ia, seguimiento/ia, imagen/sugerir, rechazo-imagen/sugerir, ganchos, shopify/trabajos y las tres del guion)', ['POST /api/anuncios/:slug/guion/se-ve', 'POST /api/anuncios/:slug/guion/broll-escena', 'POST /api/anuncios/:slug/guion/regenerar-linea', 'POST /api/productos/:id/analizar', 'POST /api/anuncios/:slug/editar/ia', 'POST /api/anuncios/:slug/textos/ia', 'POST /api/anuncios/:slug/seguimiento/ia', 'POST /api/anuncios/:slug/imagen/sugerir', 'POST /api/anuncios/:slug/rechazo-imagen/sugerir', 'POST /api/anuncios/:slug/ganchos', 'POST /api/shopify/trabajos'].every((k) => conIA.some((r) => `${r.metodo} ${r.ruta}` === k)), conIA.length);
    const muestra = (r) => r.ruta.replace(/\$\{[^}]*\}/g, 'x').replace(/:[A-Za-z]+/g, 'x').replace(/\*[A-Za-z]*/g, 'x');
    const metodoDe = (m) => (m === 'GET' ? 'GET' : 'POST');
    // abierta al equipo ANTES de la lista: alguna de sus secciones no es IA de textos
    const alEquipo = (r) => { const R = P.seccionesDeSolicitud(muestra(r), metodoDe(r.metodo)); return Array.isArray(R) && R.some((id) => !IA.has(id)); };
    const revisadas = new Set(REVISADAS_SIN_IA.map(([m, rr]) => `${m} ${rr}`));
    let cerradasPorLista = 0;
    for (const r of conIA) {
      if (!alEquipo(r)) continue;
      const enLista = P.rutaConIADeTextos(muestra(r), r.metodo), revisada = revisadas.has(`${r.metodo} ${r.ruta}`);
      check(`barrera: ${r.metodo} ${r.ruta} (${r.donde}) llega a lanzar IA y está abierta al equipo: tiene que estar en RUTAS_CON_IA_DE_TEXTOS o revisada sin IA`, Boolean(enLista) !== revisada, { camino: r.camino.slice(0, 5), enLista: Boolean(enLista), revisada });
      if (enLista) {
        cerradasPorLista++;
        check(`barrera: ${r.metodo} ${r.ruta}: en la nube un empleado con todo marcado recibe 403 ${SOLO}, y el dueño entra`, codigo({ rol: 'empleado', secciones: [...IDS_SECCIONES] }, muestra(r), r.metodo, NUBE(5)) === SOLO && codigo(DUENO, muestra(r), r.metodo, NUBE(5)) === null && P.puedeSolicitud(DUENO, muestra(r), r.metodo, NUBE(5)) === true);
        check(`barrera: ${r.metodo} ${r.ruta}: en la Mac no cambia nada`, codigo({ rol: 'empleado', secciones: [...IDS_SECCIONES] }, muestra(r), r.metodo, {}) === null);
      }
    }
    // la lista y las revisadas no pueden quedar viejas
    for (const [m, rr] of REVISADAS_SIN_IA) check(`barrera: «${m} ${rr}» sigue existiendo, sigue marcada por el análisis y sigue abierta al equipo (si no, se quita de la lista de revisadas)`, conIA.some((r) => r.metodo === m && r.ruta === rr && alEquipo(r)));
    for (const x of P.RUTAS_CON_IA_DE_TEXTOS) check(`barrera: ${x.metodos.join('/')} ${x.ruta} (en la lista) corresponde a una ruta real que el análisis marca`, registradas.some((r) => x.metodos.includes(r.metodo) && x.ruta.test(muestra(r)) && r.ia), x.motivo);
    check('barrera: cada entrada de la lista trae su motivo', P.RUTAS_CON_IA_DE_TEXTOS.every((x) => typeof x.motivo === 'string' && x.motivo.length > 20));
    // lo que el equipo conserva: ver y editar lo demás sigue abierto
    for (const [m, rr] of [['GET', '/api/anuncios'], ['POST', '/api/anuncios/x/borrar'], ['PUT', '/api/anuncios/x/edicion'], ['POST', '/api/anuncios/x/exportar'], ['GET', '/api/anuncios/x/rehacer'], ['POST', '/api/productos'], ['POST', '/api/productos/x/fotos'], ['POST', '/api/biblioteca'], ['GET', '/api/tablero'], ['POST', '/api/anuncios/x/detener']]) {
      check(`equipo: ${m} ${rr} sigue abierta al equipo en la nube`, P.puedeSolicitud({ rol: 'empleado', secciones: ['productos', 'biblioteca', 'anuncios', 'editor', 'tablero'] }, rr, m, NUBE(5)) === true, codigo({ rol: 'empleado', secciones: ['productos', 'anuncios', 'editor'] }, rr, m, NUBE(5)));
    }
    console.log(`  (la barrera marcó ${conIA.length} rutas con IA posible; ${cerradasPorLista} están abiertas al equipo y cerradas por la lista; ${REVISADAS_SIN_IA.length} revisadas a mano sin IA nueva)`);
  }
}

if (process.argv.includes('--tabla')) {
  console.log('\nRUTA\tMÉTODO\tSECCIONES QUE LA SIRVEN\tFUNCIÓN/SECCIÓN EXTRA\tSE ABRE EN\tEQUIPO (no dueño)');
  for (const t of TABLA) {
    const m = t.lectura ? 'GET' : 'POST';
    const equipo = t.R === null ? 'sí (común)' : t.R.length === 0 && !t.cierres.length ? 'no (solo dueño)' : P.puedeSolicitud({ ...TODO, secciones: [...IDS_SECCIONES.filter((id) => !IA.has(id))] }, t.prueba, m, NUBE(5)) ? 'sí si está marcada' : 'no (IA de textos o solo dueño)';
    console.log(`${t.donde}\t${t.metodo}\t${t.ruta}\t${t.R === null ? 'común' : t.R.length ? t.R.join('+') : 'solo dueño'}\t${t.cierres.join('+') || '-'}\t${t.abre === null ? 'nunca' : t.abre}\t${equipo}`);
  }
}

// ---------------------------------------------------------------------------------------------------------------------
titulo('6) Crear una landing y un anuncio de imagen: sus pantallas piden rutas abiertas');
const SRC = path.join(RAIZ, 'app', 'src', 'pantallas');
const archivosDe = (d) => { const o = []; const v = (x) => { for (const e of fs.readdirSync(x, { withFileTypes: true })) { const p = path.join(x, e.name); if (e.isDirectory()) v(p); else if (/\.jsx?$/.test(e.name)) o.push(p); } }; if (fs.existsSync(d)) v(d); return o; };
const pedidosDe = (dirs, extra = []) => {
  const usos = new Map();
  for (const f of [...dirs.flatMap((d) => archivosDe(path.join(SRC, d))), ...extra.map((x) => path.join(RAIZ, 'app', 'src', x))]) {
    const t = fs.readFileSync(f, 'utf8');
    for (const m of t.matchAll(/['"`](\/(?:api|archivos)\/[A-Za-z0-9_\-/.]*)/g)) {
      const p = m[1].replace(/\/+$/, ''), ctx = t.slice(m.index, m.index + 220);
      const ms = /metodo:\s*['"](POST|PUT|DELETE|PATCH)/.test(ctx) ? ['GET', 'POST'] : ['GET'];
      for (const me of ms) { const k = `${me} ${p}`; if (!usos.has(k)) usos.set(k, new Set()); usos.set(k, usos.get(k).add(path.relative(RAIZ, f))); }
    }
  }
  return usos;
};
// Lo que SÍ queda cerrado en esa etapa, y por qué (se avisa en el reporte: la interfaz debe esconderlo, otra tarea):
const PANTALLAS = [
  { nombre: 'anuncio de imagen', etapa: 2, dirs: ['imagenes', 'imagenes-lote', 'imagenes-editor'], extra: ['datos/imagenes.js', 'datos/funcionan.js', 'datos/costo-lote.js'],
    cerradas: [/^GET \/api\/anuncios$/ /* «De un video»: lista anuncios de video (etapa 4) */, /^POST \/api\/investigacion$/ /* hacer la investigación de un producto (etapa 5); leerla sí está abierto */] },
  { nombre: 'landing', etapa: 3, dirs: ['landings'], extra: ['datos/resenas-pegadas.js', 'datos/paises.js'],
    cerradas: [/^(GET|POST) \/api\/shopify\/(?!tiendas$)/ /* publicar y copiar en Shopify (etapa 5) */] },
];
for (const pan of PANTALLAS) {
  const usos = pedidosDe(pan.dirs, pan.extra);
  check(`${pan.nombre}: se encontraron las rutas de sus pantallas (más de 5)`, usos.size > 5, usos.size);
  const cerradasVistas = [];
  for (const [k, donde] of [...usos].sort()) {
    const [me, p] = k.split(' ');
    const d = codigo(DUENO, p, me, NUBE(pan.etapa));
    const esperada = pan.cerradas.some((re) => re.test(k));
    if (d === ABRIR) cerradasVistas.push(`${k}  (${[...donde][0]})`);
    check(`${pan.nombre} (etapa ${pan.etapa}): ${k} ${esperada ? 'queda cerrada (declarado)' : 'está abierta para el dueño'}`, esperada ? d === ABRIR : d === null, { d, donde: [...donde] });
  }
  if (cerradasVistas.length) console.log(`  (cerradas en la etapa ${pan.etapa}, ya declaradas: ${cerradasVistas.length}; la interfaz debe esconder lo que las pide)`);
  // y una persona de la misma etapa sigue sin poder usarlo (IA de textos): el dueño es quien crea
  check(`${pan.nombre}: un empleado con todo marcado NO la usa en la nube (SOLO_DUENO_EN_NUBE)`, codigo(TODO, pan.nombre === 'landing' ? '/api/landings' : '/api/imagen-ads/lotes', 'POST', NUBE(pan.etapa)) === SOLO);
}

// ---------------------------------------------------------------------------------------------------------------------
titulo('7) El portero de verdad (acceso.js) con un Supabase falso');
const PUERTO = Number(process.env.PUERTO) || 4482;
const ANON = 'clave-publica-falsa-de-prueba';
const jwt = (sub) => `h.${Buffer.from(JSON.stringify({ sub, exp: Math.floor(Date.now() / 1000) + 3600 })).toString('base64url')}.s`;
const IDD = '11111111-1111-1111-1111-111111111111', IDT = '22222222-2222-2222-2222-222222222222', IDN = '33333333-3333-3333-3333-333333333333';
const T = { [IDD]: jwt(IDD), [IDT]: jwt(IDT), [IDN]: jwt(IDN) };
const filas = { [IDD]: { rol: 'owner', nombre: 'Dueña', secciones: [] }, [IDT]: { rol: 'empleado', nombre: 'Todo', secciones: [...IDS_SECCIONES] }, [IDN]: { rol: 'empleado', nombre: 'Nada', secciones: [] } };
const base = http.createServer((req, res) => {
  const u = new URL(req.url, 'http://x');
  const cuerpo = (st, d) => { res.writeHead(st, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(d)); };
  const id = Object.keys(T).find((k) => `Bearer ${T[k]}` === req.headers.authorization);
  req.resume();
  req.on('end', () => {
    if (u.pathname === '/auth/v1/user') return id ? cuerpo(200, { id, email: `${id.slice(0, 2)}@x.co` }) : cuerpo(401, { msg: 'jwt' });
    if (!u.pathname.startsWith('/rest/v1/rpc/')) return cuerpo(404, { message: 'no existe' });
    return id ? cuerpo(200, [{ ...filas[id] }]) : cuerpo(401, {});
  });
});
await new Promise((ok) => base.listen(PUERTO, '127.0.0.1', ok));
process.env.KADS_SUPABASE_URL = `http://127.0.0.1:${PUERTO}`;
process.env.KADS_SUPABASE_ANON = ANON;
const fijarNube = (e) => { for (const k of ['KADS_NUBE', 'VERCEL', 'KADS_ETAPA']) delete process.env[k]; Object.assign(process.env, e); };
const llamar = (ruta, { metodo = 'GET', quien = IDT, html = false } = {}) => new Promise(async (ok) => {
  const req = { path: ruta.split('?')[0], url: ruta, originalUrl: ruta, method: metodo, headers: { cookie: `kads_sesion=${T[quien]}`, ...(html ? { accept: 'text/html' } : {}) }, socket: {}, secure: false, body: {} };
  const sal = { st: 200, cuerpo: null, paso: false };
  const fin = () => ok(sal);
  const res = { set() { return res; }, append() { return res; }, status(n) { sal.st = n; return res; }, type() { return res; }, json(d) { sal.cuerpo = d; fin(); }, send(t) { sal.cuerpo = t; fin(); }, redirect(c, u) { sal.st = c; sal.donde = u; fin(); }, end() { fin(); } };
  try { await A.porteroAcceso(req, res, () => { sal.paso = true; sal.cuenta = req.cuenta; fin(); }); } catch (e) { sal.error = e.message; fin(); }
});
const rutasAcc = {};
{
  const lista = (m) => (ruta, ...h) => { rutasAcc[`${m} ${ruta}`] = h.at(-1); };
  A.rutasAcceso({ get: lista('GET'), post: lista('POST'), put: lista('PUT'), delete: lista('DELETE') }, (q, s, n) => n());
}
const yo = async (cuenta) => { let d; await rutasAcc['GET /api/acceso/yo']({ cuenta }, { set() { return this; }, json(x) { d = x; } }); return d; };
try {
  A.recargarConfigAcceso();
  const personas = [['el dueño', IDD, DUENO], ['empleado con todo marcado', IDT, TODO], ['empleado sin nada', IDN, NADA]];
  for (let e = 1; e <= 5; e++) {
    fijarNube(NUBE(e));
    for (const [m, r, abre, equipo] of RUTAS.filter((x, i) => i % 3 === 0 || ['/api/landings', '/api/productos', '/api/imagen-ads/lotes', '/api/anuncios', '/api/embudos', '/api/sketch'].includes(x[1]))) {
      for (const [nombre, id, cuenta] of personas) {
        const cerrada = e < abre;
        const equipoYa = equipo === true ? e >= abre : equipo === false ? false : e >= equipo;
        const r1 = await llamar(r, { metodo: m, quien: id });
        let esperado;
        if (cerrada) esperado = { st: 403, codigo: ABRIR };
        else if (cuenta === DUENO) esperado = { paso: true };
        else if (!equipoYa) esperado = { st: 403, codigo: SOLO };
        else if (cuenta === TODO) esperado = { paso: true };
        else esperado = { st: 403, codigo: undefined }; // sin marcar: el 403 de siempre, sin código
        const ok = esperado.paso ? r1.paso === true : r1.st === 403 && r1.paso === false && r1.cuerpo?.codigo === esperado.codigo;
        check(`portero etapa ${e} ${m} ${r} (${nombre}): ${esperado.paso ? 'entra' : '403 ' + (esperado.codigo || 'No tienes permiso')}`, ok, { r1, esperado });
      }
    }
    // una persona sin cuenta no se confunde con lo cerrado: 401 antes que nada
    const sinSesion = await new Promise(async (ok) => { const sal = {}; await A.porteroAcceso({ path: '/api/landings', url: '/api/landings', originalUrl: '/api/landings', method: 'GET', headers: {}, socket: {}, body: {} }, { set() { return this; }, status(n) { sal.st = n; return this; }, json(d) { sal.cuerpo = d; ok(sal); }, redirect() { ok(sal); } }, () => ok({ paso: true })); });
    check(`portero etapa ${e}: sin sesión sigue siendo 401`, sinSesion.st === 401, sinSesion);
    // /api/acceso/yo informa la etapa en la nube
    const dato = await yo({ usuario: { correo: 'a@x.co' }, rol: 'owner', secciones: [] });
    check(`/api/acceso/yo en la etapa ${e} trae etapa: ${e}`, dato.etapa === e && dato.rol === 'owner', dato);
    // el portero deja pasar /api/acceso/yo aunque todo esté cerrado
    const py = await llamar('/api/acceso/yo', { quien: IDN });
    check(`portero etapa ${e}: /api/acceso/yo entra sin importar las secciones`, py.paso === true);
    // página HTML: un enlace directo a algo cerrado muestra el texto, no un error crudo
    const h = await llamar('/api/embudos', { quien: IDD, html: true });
    check(`portero etapa ${e}: la ruta de una sección cerrada responde JSON con su texto`, e >= 5 ? h.paso === true : h.st === 403 && /todavía no está abierta/.test(h.cuerpo?.error || ''), h);
  }
  fijarNube(NUBE());
  const sinEtapa = await yo({ rol: 'owner', secciones: [] });
  check('sin KADS_ETAPA: /api/acceso/yo dice etapa 1', sinEtapa.etapa === 1, sinEtapa);
  check('sin KADS_ETAPA solo la etapa 1: el dueño entra a /api/productos y no a /api/imagen-ads', (await llamar('/api/productos', { quien: IDD })).paso === true && (await llamar('/api/imagen-ads/lotes', { quien: IDD })).st === 403);
  for (const malo of ['0', '6', '2.5', 'abc', '']) {
    fijarNube(NUBE(malo));
    check(`KADS_ETAPA ${JSON.stringify(malo)}: solo la etapa 1 (el dueño no entra a /api/landings y /api/acceso/yo dice 1)`, (await llamar('/api/landings', { quien: IDD })).st === 403 && (await yo({ rol: 'owner' })).etapa === 1);
  }
  // en la Mac, en un servidor propio y en las copias instaladas: ni etapa, ni cierres, ni «solo dueño»
  fijarNube({ KADS_ETAPA: '1' });
  for (const [nombre, id] of [['el dueño', IDD], ['empleado con todo marcado', IDT]]) for (const r of ['/api/landings', '/api/imagen-ads/lotes', '/api/embudos', '/api/oficina', '/api/sketch', '/api/inspiracion']) {
    const r1 = await llamar(r, { quien: id });
    check(`Mac (KADS_ETAPA=1 sin KADS_NUBE): ${nombre} entra a ${r}`, r1.paso === true, r1);
  }
  const macYo = await yo({ rol: 'owner' });
  check('Mac: /api/acceso/yo no trae etapa', !('etapa' in macYo), macYo);
  check('Mac: el dueño llega a la acción entre secciones', pasaPortero(DUENO, '/api/imagen-ads/video', {}, { KADS_ETAPA: '1' }).paso === true);
} finally {
  base.close();
  base.closeAllConnections?.();
  fijarNube({});
  delete process.env.KADS_SUPABASE_URL;
  delete process.env.KADS_SUPABASE_ANON;
  A.recargarConfigAcceso();
}

// ---------------------------------------------------------------------------------------------------------------------
titulo('8) La puerta (Vercel): conector, importación de Chrome y subidas');
const key = crypto.randomBytes(32);
const origen = 'https://kads.prueba';
const host = new URL(origen).host;
const encoladas = [];
const jobs = new Map();
const tickets = [];
const acceso = new Map([['dueno', { rol: 'owner', secciones: [] }], ['todo', { rol: 'empleado', secciones: [...IDS_SECCIONES] }], ['productos', { rol: 'empleado', secciones: ['productos', 'biblioteca'] }], ['imagenes', { rol: 'empleado', secciones: ['imagenes'] }], ['nada', { rol: 'empleado', secciones: [] }]]);
const sb = {
  async rpc(fn, d) {
    if (fn === 'kads_motor_encolar') {
      const sobre = abrir(d.p_sobre, key);
      encoladas.push({ ruta: sobre.ruta, metodo: sobre.metodo });
      jobs.set(d.p_id, { respuesta: sellar({ status: 200, headers: [['content-type', 'text/plain']], body: Buffer.from('ok').toString('base64') }, key) });
      return d.p_id;
    }
    if (fn === 'kads_motor_nueva_subida') { tickets.push({ ruta: d.p_ruta, metodo: d.p_metodo }); return true; }
    if (fn === 'kads_motor_cancelar') return true;
    throw new Error(`rpc ${fn}`);
  },
  async tabla(t, q) {
    if (t === 'kads_motor_lider') return [{ vence: new Date(Date.now() + 60000).toISOString() }];
    if (t === 'kads_motor_pedidos') return [jobs.get(q.match(/id=eq\.([^&]+)/)[1])];
    return [];
  },
  async subirFirmado() { return 'https://almacen.invalid/subir'; },
};
const fetcher = async (url, o = {}) => {
  const token = String(o.headers?.Authorization || '').replace('Bearer ', '');
  if (url.endsWith('/auth/v1/user')) return acceso.has(token) ? Response.json({ id: `id-${token}` }) : new Response('{}', { status: 401 });
  if (url.endsWith('/rpc/kads_mi_acceso')) return Response.json(acceso.get(token));
  throw new Error(url);
};
process.env.KADS_SUPABASE_URL = 'https://supabase.invalid';
process.env.KADS_SUPABASE_ANON = 'anon';
const entornoPuerta = { VERCEL: '1', KADS_ETAPA: '1' }; // el mismo objeto: la puerta lo lee en cada pedido
const PUERTO_PUERTA = PUERTO + 1;
const srv = http.createServer(crearPuerta({ sb, key, origen, fetcher, dormir: async () => {}, estaticos: null, env: entornoPuerta }));
await new Promise((ok) => srv.listen(PUERTO_PUERTA, '127.0.0.1', ok));
const pedir = (ruta, { metodo = 'GET', galleta, cuerpo, extra = {} } = {}) => new Promise((ok, mal) => {
  const escribe = !['GET', 'HEAD', 'OPTIONS'].includes(metodo);
  const datos = cuerpo === undefined ? (escribe ? '{}' : undefined) : cuerpo;
  const r = http.request({ host: '127.0.0.1', port: PUERTO_PUERTA, path: ruta, method: metodo, headers: { Host: host, Accept: 'application/json', ...(galleta ? { Cookie: galleta } : {}), ...(escribe ? { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(datos), Origin: origen } : {}), ...extra } }, (res) => {
    let t = '';
    res.on('data', (c) => (t += c));
    res.on('end', () => { let j = null; try { j = JSON.parse(t); } catch {} ok({ st: res.statusCode, texto: t, json: j }); });
  });
  r.on('error', mal);
  r.setTimeout(10000, () => r.destroy(new Error('sin respuesta')));
  r.end(datos);
});
try {
  const cookie = (n) => `kads_sesion=${n}`;
  const MCP = ['/mcp/clave-buena', '/mcp/clave-buena?x=1', '/MCP/clave-buena', '/mcp//clave-buena', '/mcp/a/../clave-buena', '/mcp', '/mcp/'];
  const CHROME = ['/api/inspiracion/importar', '/api/Inspiracion/importar', '/api/inspiracion/importar/', '/API/inspiracion/importar', '/api/inspiracion//importar'];
  for (let e = 1; e <= 5; e++) {
    entornoPuerta.KADS_ETAPA = String(e);
    for (const v of MCP) for (const metodo of ['GET', 'POST']) {
      const antes = encoladas.length;
      const r = await pedir(v, { metodo });
      if (e < 5) check(`puerta etapa ${e}: ${metodo} ${v} (conector, aunque la clave sea buena) -> 404 y no se encola`, r.st === 404 && encoladas.length === antes, { st: r.st, texto: r.texto.slice(0, 80) });
      else if (v === '/mcp/clave-buena') check(`puerta etapa 5: ${metodo} ${v} llega al motor`, r.st === 200 && encoladas.length === antes + 1, { st: r.st });
    }
    for (const v of CHROME) {
      const antes = encoladas.length;
      const r = await pedir(v, { metodo: 'POST', extra: { Origin: 'chrome-extension://abcdef' } });
      if (e < 5) check(`puerta etapa ${e}: POST ${v} (botón de Chrome) -> 403 ${ABRIR} y no se encola`, r.st === 403 && r.json?.codigo === ABRIR && encoladas.length === antes && /todavía no está abierta/.test(r.json?.error || ''), { st: r.st, texto: r.texto.slice(0, 120) });
      else if (v === '/api/inspiracion/importar') check(`puerta etapa 5: POST ${v} llega al motor`, r.st === 200 && encoladas.length === antes + 1, { st: r.st });
    }
  }
  // sin VERCEL=1 ni KADS_NUBE, una puerta creada sin `nube` se decide por el entorno y no cierra nada (así las pruebas de otras cosas no cambian);
  // la puerta de verdad (api/puerta.mjs) pasa `nube: true`: eso lo prueba el apartado 8b con el archivo real
  delete entornoPuerta.VERCEL;
  entornoPuerta.KADS_ETAPA = '1';
  {
    const antes = encoladas.length;
    const a = await pedir('/mcp/clave-buena', { metodo: 'POST' });
    check('crearPuerta sin `nube` y sin VERCEL/KADS_NUBE se decide por el entorno: no cierra el conector', a.st === 200 && encoladas.length === antes + 1, a.st);
  }
  entornoPuerta.VERCEL = '1';
  // subidas directas: la misma regla del motor, con su código
  const SUBIDAS = [
    ['/api/productos/x/logo', 'POST', 1, 'productos'], ['/api/material', 'POST', 1, 'productos'], ['/api/imagen-ads/lotes', 'POST', 2, 'imagenes'],
    ['/api/landings/fotos', 'POST', 3, 'landings'], ['/api/anuncios', 'POST', 4, 'videos'], ['/api/embudos', 'POST', 5, 'embudo'],
  ];
  for (let e = 1; e <= 5; e++) {
    entornoPuerta.KADS_ETAPA = String(e);
    for (const [ruta, metodo, abre, seccion] of SUBIDAS) {
      const equipo = seccion === 'productos';
      const pedirSubida = (quien) => pedir('/api/nube/subida', { metodo: 'POST', galleta: cookie(quien), cuerpo: JSON.stringify({ ruta, metodo, bytes: 2000000 }) });
      const d = await pedirSubida('dueno'), t = await pedirSubida('todo'), p = await pedirSubida('productos'), n = await pedirSubida('nada');
      const tag = `puerta etapa ${e} subida ${ruta}`;
      if (e < abre) {
        check(`${tag}: cerrada para todos (403 ${ABRIR}), también el dueño`, [d, t, p, n].every((x) => x.st === 403 && x.json?.codigo === ABRIR), [d, t, p, n].map((x) => x.st + ' ' + x.json?.codigo));
      } else {
        check(`${tag}: el dueño recibe su enlace`, d.st === 200 && Boolean(d.json?.url), d.st);
        check(`${tag}: empleado con todo marcado ${equipo ? 'recibe su enlace' : SOLO}`, equipo ? t.st === 200 : t.st === 403 && t.json?.codigo === SOLO, [t.st, t.json]);
        check(`${tag}: empleado con productos y biblioteca ${equipo ? 'recibe su enlace' : SOLO + ' (no tiene la sección)'}`, equipo ? p.st === 200 : p.st === 403 && p.json?.codigo === SOLO, [p.st, p.json]);
        check(`${tag}: empleado sin nada no recibe enlace`, n.st === 403, n.st);
      }
    }
  }
  const imagenesMarcada = await pedir('/api/nube/subida', { metodo: 'POST', galleta: cookie('imagenes'), cuerpo: JSON.stringify({ ruta: '/api/imagen-ads/lotes', metodo: 'POST', bytes: 1000 }) });
  check('puerta etapa 5: un empleado con imágenes marcada recibe 403 SOLO_DUENO_EN_NUBE al subir', imagenesMarcada.st === 403 && imagenesMarcada.json?.codigo === SOLO, imagenesMarcada.json);
} finally {
  srv.close();
  srv.closeAllConnections?.();
  for (const [k, v] of Object.entries(ENV_ORIGINAL)) { if (v === undefined) delete process.env[k]; else process.env[k] = v; }
}

// ---------------------------------------------------------------------------------------------------------------------
titulo('8b) api/puerta.mjs (la única llamada real) crea la puerta como nube aunque no exista VERCEL');
{
  const claveHex = crypto.randomBytes(32).toString('hex');
  const llaveB = Buffer.from(claveHex, 'hex');
  const tokens = new Map([['dueno', { rol: 'owner', secciones: [] }], ['todo', { rol: 'empleado', secciones: [...IDS_SECCIONES] }]]);
  const pedidos = [], trabajos = new Map();
  const falso = http.createServer((req, res) => {
    let t = '';
    req.on('data', (c) => (t += c));
    req.on('end', () => {
      const u = new URL(req.url, 'http://x'), token = String(req.headers.authorization || '').replace('Bearer ', '');
      const dar = (st, d) => { res.writeHead(st, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(d)); };
      let b = {}; try { b = t ? JSON.parse(t) : {}; } catch { /* sin cuerpo */ }
      if (u.pathname === '/auth/v1/user') return tokens.has(token) ? dar(200, { id: `id-${token}` }) : dar(401, {});
      if (u.pathname === '/rest/v1/rpc/kads_mi_acceso') return tokens.has(token) ? dar(200, tokens.get(token)) : dar(401, {});
      if (u.pathname === '/rest/v1/rpc/kads_motor_encolar') { pedidos.push(abrir(b.p_sobre, llaveB)); trabajos.set(b.p_id, { respuesta: sellar({ status: 200, headers: [['content-type', 'text/plain']], body: Buffer.from('ok').toString('base64') }, llaveB) }); return dar(200, b.p_id); }
      if (u.pathname === '/rest/v1/kads_motor_lider') return dar(200, [{ vence: new Date(Date.now() + 60000).toISOString() }]);
      if (u.pathname === '/rest/v1/kads_motor_pedidos') return dar(200, [trabajos.get(u.searchParams.get('id').replace('eq.', ''))]);
      if (u.pathname === '/rest/v1/rpc/kads_motor_nueva_subida') return dar(200, true);
      if (u.pathname.startsWith('/storage/v1/object/upload/sign/')) return dar(200, { url: '/object/upload/sign/x?token=1' });
      return dar(404, { message: `no existe ${u.pathname}` });
    });
  });
  const PUERTO_F = PUERTO + 4, PUERTO_P = PUERTO + 5;
  await new Promise((ok) => falso.listen(PUERTO_F, '127.0.0.1', ok));
  const antes = Object.fromEntries(['KADS_NUBE', 'VERCEL', 'KADS_ETAPA', 'KADS_SUPABASE_URL', 'KADS_SUPABASE_ANON', 'KADS_SUPABASE_SERVICE_ROLE', 'KADS_CIFRADO', 'KADS_URL_PUBLICA'].map((k) => [k, process.env[k]]));
  for (const k of ['KADS_NUBE', 'VERCEL']) delete process.env[k];
  Object.assign(process.env, { KADS_SUPABASE_URL: `http://127.0.0.1:${PUERTO_F}`, KADS_SUPABASE_ANON: 'anon', KADS_SUPABASE_SERVICE_ROLE: 'servicio-falso', KADS_CIFRADO: claveHex, KADS_URL_PUBLICA: 'https://kads.prueba', KADS_ETAPA: '1' });
  let srvReal = null;
  try {
    const modulo = await import(pathToFileURL(path.join(RAIZ, 'api', 'puerta.mjs')).href); // el archivo real, tal cual lo carga Vercel
    check('api/puerta.mjs exporta un manejador', typeof modulo.default === 'function');
    srvReal = http.createServer(modulo.default);
    await new Promise((ok) => srvReal.listen(PUERTO_P, '127.0.0.1', ok));
    const hostP = 'kads.prueba';
    const ped = (ruta, { metodo = 'GET', galleta, cuerpo, extra = {} } = {}) => new Promise((ok, mal) => {
      const escribe = metodo !== 'GET';
      const datos = cuerpo ?? (escribe ? '{}' : undefined);
      const r = http.request({ host: '127.0.0.1', port: PUERTO_P, path: ruta, method: metodo, headers: { Host: hostP, Accept: 'application/json', ...(galleta ? { Cookie: galleta } : {}), ...(escribe ? { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(datos), Origin: 'https://kads.prueba' } : {}), ...extra } }, (res) => {
        let t = ''; res.on('data', (c) => (t += c)); res.on('end', () => { let j = null; try { j = JSON.parse(t); } catch {} ok({ st: res.statusCode, json: j, texto: t }); });
      });
      r.on('error', mal); r.setTimeout(10000, () => r.destroy(new Error('sin respuesta'))); r.end(datos);
    });
    const subida = (quien, ruta) => ped('/api/nube/subida', { metodo: 'POST', galleta: `kads_sesion=${quien}`, cuerpo: JSON.stringify({ ruta, metodo: 'POST', bytes: 1000 }) });
    for (let e = 1; e <= 5; e++) {
      process.env.KADS_ETAPA = String(e);
      const n0 = pedidos.length;
      const mcp = await ped('/mcp/clave-buena', { metodo: 'POST' });
      const chrome = await ped('/api/inspiracion/importar', { metodo: 'POST', extra: { Origin: 'chrome-extension://abcdef' } });
      if (e < 5) {
        check(`api/puerta.mjs sin VERCEL, etapa ${e}: /mcp/ -> 404 sin encolar`, mcp.st === 404 && pedidos.length === n0, [mcp.st, pedidos.length - n0]);
        check(`api/puerta.mjs sin VERCEL, etapa ${e}: importación de Chrome -> 403 ${ABRIR} sin encolar`, chrome.st === 403 && chrome.json?.codigo === ABRIR && pedidos.length === n0, [chrome.st, chrome.texto.slice(0, 80)]);
      } else {
        check('api/puerta.mjs sin VERCEL, etapa 5: conector y Chrome llegan al motor', mcp.st === 200 && chrome.st === 200 && pedidos.length === n0 + 2, [mcp.st, chrome.st]);
      }
      // subidas: landings (etapa 3, IA de textos) y productos (etapa 1, del equipo)
      const land = await subida('dueno', '/api/landings/fotos'), landEq = await subida('todo', '/api/landings/fotos');
      const prod = await subida('dueno', '/api/productos/x/logo'), prodEq = await subida('todo', '/api/productos/x/logo');
      check(`api/puerta.mjs sin VERCEL, etapa ${e}: subida a landings -> dueño ${e < 3 ? ABRIR : 'recibe su enlace'}; empleado con todo marcado ${e < 3 ? ABRIR : SOLO}`, e < 3 ? land.json?.codigo === ABRIR && landEq.json?.codigo === ABRIR : land.st === 200 && landEq.st === 403 && landEq.json?.codigo === SOLO, [land.st, landEq.st, landEq.json]);
      check(`api/puerta.mjs sin VERCEL, etapa ${e}: subida a productos sigue abierta al dueño y al equipo`, prod.st === 200 && prodEq.st === 200, [prod.st, prodEq.st]);
    }
  } finally {
    srvReal?.close(); srvReal?.closeAllConnections?.();
    falso.close(); falso.closeAllConnections?.();
    for (const [k, v] of Object.entries(antes)) { if (v === undefined) delete process.env[k]; else process.env[k] = v; }
  }
}

// ---------------------------------------------------------------------------------------------------------------------
titulo('9) La app de verdad como motor de la nube (server/index.js, KADS_NUBE=1): el segundo candado del conector y de Chrome');
{
  const cp = await import('node:child_process');
  const os = await import('node:os');
  const APP = path.join(RAIZ, 'app');
  const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'probar-etapas-'));
  fs.writeFileSync(path.join(TMP, 'env-vacio'), '');
  const LANZADOR = path.join(TMP, 'lanzador.mjs');
  // como en probar-cabeceras: la vigilancia de la interfaz mira una carpeta vacía y jamás toca app/dist
  fs.writeFileSync(LANZADOR, `import { pathToFileURL } from 'node:url';
const interfaz = await import(pathToFileURL(${JSON.stringify(path.join(APP, 'server', 'lib', 'interfaz.js'))}).href);
interfaz._paraPruebas(${JSON.stringify(path.join(TMP, 'sin-interfaz'))});
await import(pathToFileURL(${JSON.stringify(path.join(APP, 'server', 'index.js'))}).href);
`);
  const hijos = [];
  const levantar = async (puerto, extra) => {
    const env = { ...process.env };
    for (const k of Object.keys(env)) if (/^(ANTHROPIC_|CLAUDE_CODE_OAUTH|KIE_|ELEVENLABS_|OPENAI_|CODEX_|KADS_|VERCEL)/i.test(k)) delete env[k];
    Object.assign(env, { ANUNCIOS_MODO_PRUEBA: '1', ANUNCIOS_PRUEBA_LIMPIO: '1', ANUNCIOS_SIN_GUARDADO: '1', ANUNCIOS_CLAUDE_BIN: path.join(APP, 'server', 'claude', 'pruebas', 'claude-falso.js'), AIA_MOTOR: 'claude', OFICINA_SIN_SEGUIMIENTO: '1', NO_PROXY: '127.0.0.1,localhost', no_proxy: '127.0.0.1,localhost', PUERTO: String(puerto), KADS_ENV_PRUEBA: path.join(TMP, 'env-vacio'), ...extra });
    const h = cp.spawn(process.execPath, [LANZADOR], { cwd: APP, env, stdio: ['ignore', 'pipe', 'pipe'], detached: true });
    let log = '';
    h.stdout.on('data', (d) => (log += d));
    h.stderr.on('data', (d) => (log += d));
    hijos.push(h);
    for (let i = 0; i < 150; i++) {
      if (await fetch(`http://127.0.0.1:${puerto}/api/acceso/yo`, { redirect: 'manual' }).then((r) => r.status > 0, () => false)) return h;
      await new Promise((ok) => setTimeout(ok, 200));
    }
    throw new Error(`La app de ${puerto} no arrancó: ${log.slice(-500)}`);
  };
  const pedirApp = (puerto, ruta, metodo = 'GET', extra = {}) => new Promise((ok, mal) => {
    const escribe = metodo !== 'GET';
    const r = http.request({ host: '127.0.0.1', port: puerto, path: ruta, method: metodo, headers: { Accept: 'application/json', ...(escribe ? { 'Content-Type': 'application/json', 'Content-Length': 2 } : {}), ...extra } }, (res) => {
      let t = ''; res.on('data', (c) => (t += c)); res.on('end', () => { let j = null; try { j = JSON.parse(t); } catch {} ok({ st: res.statusCode, texto: t, json: j }); });
    });
    r.on('error', mal); r.setTimeout(10000, () => r.destroy(new Error('sin respuesta'))); r.end(escribe ? '{}' : undefined);
  });
  const PUERTO_A = PUERTO + 2, PUERTO_B = PUERTO + 3;
  try {
    await levantar(PUERTO_A, { KADS_NUBE: '1', KADS_ETAPA: '4' });
    for (const [m, r] of [['GET', '/mcp/una-clave'], ['POST', '/mcp/una-clave'], ['POST', '/MCP/una-clave'], ['GET', '/mcp'], ['POST', '/mcp/a/../una-clave']]) {
      const x = await pedirApp(PUERTO_A, r, m);
      check(`motor en la nube, etapa 4: ${m} ${r} -> 404 «No existe esa ruta.»`, x.st === 404 && x.json?.error === 'No existe esa ruta.', [x.st, x.texto.slice(0, 80)]);
    }
    for (const r of ['/api/inspiracion/importar', '/api/Inspiracion/importar', '/api/inspiracion/importar/']) {
      const x = await pedirApp(PUERTO_A, r, 'POST', { Origin: 'chrome-extension://abcdef' });
      check(`motor en la nube, etapa 4: POST ${r} (Chrome) -> 403 ${ABRIR}`, x.st === 403 && x.json?.codigo === ABRIR, [x.st, x.texto.slice(0, 100)]);
    }
    const op = await pedirApp(PUERTO_A, '/api/inspiracion/importar', 'OPTIONS', { Origin: 'chrome-extension://abcdef', 'Access-Control-Request-Method': 'POST' });
    check('motor en la nube, etapa 4: hasta la consulta previa de Chrome (OPTIONS) se cierra', op.st === 403 && op.json?.codigo === ABRIR, op.st);
    // (no /api/salud: esa consulta las páginas de estado de los servicios, en internet)
    const salud = await pedirApp(PUERTO_A, '/api/acceso/yo');
    check('motor en la nube, etapa 4: lo demás sigue atendiendo (/api/acceso/yo)', salud.st === 200, salud.st);
    await levantar(PUERTO_B, { KADS_NUBE: '1', KADS_ETAPA: '5' });
    const imp = await pedirApp(PUERTO_B, '/api/inspiracion/importar', 'POST', { Origin: 'chrome-extension://abcdef' });
    check('motor en la nube, etapa 5: la importación llega a su propio portero (no es SECCION_SIN_ABRIR)', imp.json?.codigo !== ABRIR, [imp.st, imp.texto.slice(0, 100)]);
    const mc = await pedirApp(PUERTO_B, '/mcp/una-clave', 'POST');
    check('motor en la nube, etapa 5: /mcp/ con clave mala sigue siendo 404 por su propio motivo (y no se cierra antes: llega a conector.js)', mc.st === 404, mc.st);
  } finally {
    for (const h of hijos) { try { process.kill(-h.pid, 'SIGTERM'); } catch { /* ya terminó */ } }
    await new Promise((ok) => setTimeout(ok, 500));
    fs.rmSync(TMP, { recursive: true, force: true });
  }
  // en la Mac (sin KADS_NUBE) la misma app no cierra nada: probado con el código, sin levantar otra app
  check('en la Mac el segundo candado no hace nada (negacionDeEntradaLibre sin KADS_NUBE ni VERCEL)', P.negacionDeEntradaLibre('/mcp/x', { KADS_ETAPA: '1' }) === null && P.negacionDeEntradaLibre('/api/inspiracion/importar', {}) === null);
  check('negacionDeEntradaLibre: 404 del conector y 403 de Chrome hasta la etapa 4, y abiertos en la 5', [1, 2, 3, 4].every((e) => P.negacionDeEntradaLibre('/mcp/x', NUBE(e))?.status === 404 && P.negacionDeEntradaLibre('/api/inspiracion/importar', NUBE(e))?.status === 403) && P.negacionDeEntradaLibre('/mcp/x', NUBE(5)) === null && P.negacionDeEntradaLibre('/api/inspiracion/importar', NUBE(5)) === null);
}

console.log(`\n${fallas ? 'FALLÓ' : 'OK'}: ${pasan} comprobaciones bien, ${fallas} mal.`);
if (!fallas) console.log('OK NUBE-012/NUBE-014: cada sección se abre en su etapa (también cerrada al dueño), la IA de textos es solo del dueño, el conector y Chrome esperan a la etapa 5 y la Mac no cambia');
process.exit(fallas ? 1 : 0);
