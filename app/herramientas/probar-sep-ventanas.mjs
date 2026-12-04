// Prueba de las ventanas 3/5/14 del S.E.P (lib/sep-ventanas.js, aprobadas por el usuario el 2026-12-02; todavía NO
// conectadas a la app). Incluye las 4 respuestas del usuario: umbrales, escalar = duplicar el conjunto, 3 días solo
// avisan y lo nuevo no se toca en sus primeros 3 días.
//   node app/herramientas/probar-sep-ventanas.mjs           -> las pruebas
//   node app/herramientas/probar-sep-ventanas.mjs --tabla   -> además imprime la tabla de antes y después
// 5 anuncios simulados de 30 días (no se llama a Meta ni se cobra nada). «Antes» = `decidir()` de hoy con el rango
// que trae la pantalla por defecto (30 días). «Después» = las ventanas de 3, 5 y 14 días y la revisión
// anuncio → conjunto → campaña.
import path from 'node:path';
import { fileURLToPath } from 'node:url';

process.env.ANUNCIOS_MODO_PRUEBA = '1';
const fsPrueba = await import('node:fs');
const APP = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
// (2026-12-04) los ajustes y la bitácora del S.E.P van a una carpeta de prueba: nunca tocan los tuyos
fsPrueba.mkdirSync(path.resolve(APP, '..', 'temp'), { recursive: true });
process.env.SEP_DATOS_DIR = fsPrueba.mkdtempSync(path.resolve(APP, '..', 'temp', '_probar-sep-ventanas-datos-'));
process.on('exit', () => fsPrueba.rmSync(process.env.SEP_DATOS_DIR, { recursive: true, force: true }));
const sep = await import(path.join(APP, 'server', 'lib', 'sep.js'));
const prop = await import(path.join(APP, 'server', 'lib', 'sep-ventanas.js'));
const { decidir, metricas } = sep._paraPruebas;

let fallas = 0;
let pasan = 0;
const check = (que, ok, detalle) => {
  if (ok) pasan++;
  else fallas++;
  console.log(`${ok ? '  ok ' : '  MAL'}  ${que}${ok || detalle === undefined ? '' : `\n        ${JSON.stringify(detalle).slice(0, 700)}`}`);
};

// ---------------------------------------------------------------- 5 anuncios simulados (30 días, cada compra vale 40)
const N = 30;
const fechas = Array.from({ length: N }, (_, i) => `2026-11-${String(i + 1).padStart(2, '0')}`);
const serieDe = (gastoDia, comprasPorDia) => fechas.map((fecha, i) => {
  const compras = comprasPorDia(i + 1);
  const impresiones = gastoDia * 85;
  return { fecha, gasto: gastoDia, compras, ingresos: compras * 40, impresiones, clics: Math.round(impresiones * 0.015) };
});
const C1 = { campana: 'Aguaje · Prospección', campanaId: '111' };
const C2 = { campana: 'Aguaje · Pruebas', campanaId: '222' };
export const SIMULADOS = [
  // 1. Ganó casi todo el mes y en la última semana se cayó.
  { id: '1', nombre: 'Ganador que se cae', ...C1, conjunto: 'Conjunto A', frecuencia: 1.8, serie: serieDe(20, (d) => (d <= 25 ? 2 : [1, 1, 0, 1, 0][d - 26])) },
  // 2. Bueno y parejo; los últimos 3 días flojos, pero 5 días no lo confirman.
  { id: '2', nombre: 'Mal día suelto', ...C1, conjunto: 'Conjunto A', frecuencia: 1.6, serie: serieDe(20, (d) => (d <= 25 ? (d % 2 ? 1 : 2) : [2, 2, 0, 0, 1][d - 26])) },
  // 3. Vendió bien las dos primeras semanas y lleva 14 días sin una sola venta.
  { id: '3', nombre: 'Dejó de vender', ...C1, conjunto: 'Conjunto B', frecuencia: 1.5, serie: serieDe(15, (d) => (d <= 16 ? 2 : 0)) },
  // 4. Arrancó en cero y despegó hace 10 días.
  { id: '4', nombre: 'Despegó tarde', ...C2, conjunto: 'Conjunto C', frecuencia: 1.3, serie: serieDe(20, (d) => (d <= 20 ? 0 : 2)) },
  // 5. Nunca rindió: una venta cada 5 días.
  { id: '5', nombre: 'Nunca rindió', ...C2, conjunto: 'Conjunto D', frecuencia: 1.2, serie: serieDe(10, (d) => (d % 5 === 0 && d < 30 ? 1 : 0)) },
];

const obj = sep.reglas({ roas: 2 });
const antes = Object.fromEntries(SIMULADOS.map((a) => [a.id, decidir(metricas(a), obj)]));
const rev = prop.revisarDeAbajoArriba(SIMULADOS, obj);
const despues = Object.fromEntries(rev.anuncios.map((a) => [a.id, a.decision]));

// ---------------------------------------------------------------- las ventanas
const { v3, v5, v14 } = prop.ventanas(SIMULADOS[0].serie);
check('Las ventanas suman los últimos 3, 5 y 14 días de la serie', v3.dias === 3 && v5.dias === 5 && v14.dias === 14 && v3.compras === 1 && v5.compras === 3 && v14.compras === 21, { v3, v5, v14 });
check('…y calculan ROAS y CPA de cada ventana', v14.gasto === 280 && v14.roas === 3 && v14.cpa === 13.33 && v3.cpa === 60, v14);
check('Con una serie corta, cada ventana usa los días que haya', prop.ventanas(SIMULADOS[0].serie.slice(-4)).v14.dias === 4);

// ---------------------------------------------------------------- antes y después de cada anuncio
const esperado = {
  1: ['escalar', 'variar'],
  2: ['escalar', 'sostener'],
  3: ['sostener', 'pausar'],
  4: ['sostener', 'escalar'],
  5: ['pausar', 'pausar'],
};
for (const a of SIMULADOS) {
  const [e0, e1] = esperado[a.id];
  check(`«${a.nombre}»: antes ${e0}, después ${e1}`, antes[a.id].tipo === e0 && despues[a.id].tipo === e1, { antes: antes[a.id].tipo, despues: despues[a.id].tipo, razones: despues[a.id].razones });
}
check('Cada decisión nueva trae sus 3 ventanas en las razones', rev.anuncios.filter((a) => a.decision.tipo !== 'probando').every((a) => a.decision.razones.filter((r) => /^(3|5|14) días:/.test(r)).length === 3));
check('Un día malo suelto no apaga nada (lo dice y pide mirarlo mañana)', despues[2].tipo === 'sostener' && despues[2].razones.some((r) => /mañana/.test(r)));
const nuevo = prop.decidirVentanas({ nombre: 'Nuevo', frecuencia: 1, serie: serieDe(5, (d) => (d === 30 ? 1 : 0)).slice(-4) }, obj);
check('Sin datos en 14 días sigue «probando»', nuevo.tipo === 'probando', nuevo);
const conCpa = prop.decidirVentanas(SIMULADOS[3], sep.reglas({ roas: 2, cpa: 15 }));
check('El CPA máximo también cuenta en cada ventana', conCpa.tipo === 'escalar' && prop.decidirVentanas(SIMULADOS[3], sep.reglas({ roas: 2, cpa: 5 })).tipo !== 'escalar', conCpa);

// ---------------------------------------------------------------- de abajo hacia arriba
const conj = Object.fromEntries(rev.conjuntos.map((c) => [c.conjunto, c]));
check('Conjunto A sigue (tiene anuncios que funcionan)', conj['Conjunto A'].tipo === 'sigue');
check('Conjunto B se apaga entero (su único anuncio está para pausar)', conj['Conjunto B'].tipo === 'pausar');
check('Conjunto D se apaga entero', conj['Conjunto D'].tipo === 'pausar');
const camp = Object.fromEntries(rev.campanas.map((c) => [c.campana, c]));
check('Ninguna campaña se apaga: las dos tienen conjuntos que funcionan', camp[C1.campana].tipo === 'sigue' && camp[C2.campana].tipo === 'sigue', rev.campanas);
const mezcla = prop.revisarDeAbajoArriba([{ ...SIMULADOS[2], conjunto: 'Mixto' }, { ...SIMULADOS[3], ...C1, conjunto: 'Mixto' }], obj);
check('Conjunto con un anuncio malo y uno bueno: se apaga solo el malo', mezcla.conjuntos[0].tipo === 'apagar-anuncios' && mezcla.conjuntos[0].apagar.join() === 'Dejó de vender', mezcla.conjuntos);
const todoMalo = prop.revisarDeAbajoArriba([SIMULADOS[2], { ...SIMULADOS[4], ...C1 }], obj);
check('Campaña con todos sus conjuntos malos: ahí sí se apaga', todoMalo.campanas[0].tipo === 'pausar', todoMalo.campanas);
check('El presupuesto que se libera va a lo que está para escalar', rev.presupuesto.liberadoPorDia === 25 && rev.presupuesto.va.join() === 'Despegó tarde', rev.presupuesto);

// ---------------------------------------------------------------- las 4 respuestas del usuario (2026-12-02)
// Una serie de 14 días con gasto y compras por día a mano (cada compra vale 40).
const serieA = (gastos, compras) => gastos.map((gasto, i) => ({ fecha: `2026-11-${String(i + 1).padStart(2, '0')}`, gasto, compras: compras[i], ingresos: compras[i] * 40, impresiones: gasto * 85, clics: Math.round(gasto * 85 * 0.015) }));
const ceros = (n) => Array(n).fill(0);

// Regla 2: escalar = duplicar el conjunto; nunca +20 %.
const acc4 = despues[4].acciones.join(' ');
check('Escalar dice duplicar el conjunto y dejar el original quieto', /Duplica su conjunto/.test(acc4) && /original quieto/.test(acc4), despues[4].acciones);
check('…y nunca manda subirle el presupuesto un 20 %', !/sube|súbele|20–30/i.test(acc4) && /Nunca le subas \+20 %/.test(acc4), despues[4].acciones);
const conjC = rev.conjuntos.find((c) => c.conjunto === 'Conjunto C');
check('El conjunto del ganador queda marcado para duplicar', conjC.duplicar === true && conjC.ganadores.join() === 'Despegó tarde' && !rev.conjuntos.filter((c) => c !== conjC).some((c) => c.duplicar), rev.conjuntos.map((c) => [c.conjunto, c.duplicar]));
check('El presupuesto liberado va a la copia del conjunto ganador', /copia del conjunto/.test(rev.presupuesto.nota), rev.presupuesto.nota);
const hoySep = (await import(path.join(APP, 'server', 'lib', 'sep.js')))._paraPruebas.decidir;
const accHoy = hoySep({ gasto: 100, compras: 20, ingresos: 600, roas: 6, cpa: 5, ctr: 2, frecuencia: 1.4, serie: Array.from({ length: 6 }, () => ({ compras: 2, impresiones: 1000, clics: 20 })) }, obj);
check('La regla de hoy (sep.js) también escala duplicando, sin +20–30 %', accHoy.tipo === 'escalar' && /Duplica su conjunto/.test(accHoy.acciones.join(' ')) && !/20–30/.test(accHoy.acciones.join(' ')), accHoy.acciones);

// Regla 3: los 3 días avisan, nunca pausan solos; pausar lo deciden 5 y 14 días.
check('Los últimos 3 días malos dejan un aviso', !!despues[1].aviso3 && !!despues[2].aviso3 && !despues[4].aviso3);
check('Ningún anuncio se pausa con 5 días buenos (3 días nunca apagan solos)', rev.anuncios.filter((a) => a.decision.tipo === 'pausar').every((a) => a.decision.ventanas.v5.roas < 2 * 0.6));
const pausa514 = prop.decidirVentanas({ nombre: 'Malo en 5 y 14', frecuencia: 1, serie: serieA(Array(14).fill(20), [...ceros(11), 0, 1, 1]) }, obj);
check('Malo en 5 y 14 días: se pausa aunque los 3 días no salgan tan mal', pausa514.tipo === 'pausar' && pausa514.ventanas.v3.roas === 1.33, pausa514);
const recupera = prop.decidirVentanas({ nombre: 'Se recupera', frecuencia: 1, serie: serieA([...Array(9).fill(20), 100, 100, 20, 20, 20], [...ceros(11), 1, 1, 1]) }, obj);
check('Malo en 5 días pero los 3 últimos se recuperan: sostener, no pausar', recupera.tipo === 'sostener' && recupera.razones.some((r) => /se recuperan/.test(r)), recupera);

// Regla 4: lo nuevo no se toca en sus primeros 3 días.
const hoy = '2026-12-02T12:00:00Z';
const malo = SIMULADOS[4];
check('Anuncio de 1 día con malos números: «probando», no pausar', prop.decidirVentanas({ ...malo, creado: '2026-12-01T09:00:00Z' }, obj, { hoy }).tipo === 'probando');
check('Conjunto nuevo (2 días): sus anuncios salen «probando»', prop.decidirVentanas({ ...malo, conjuntoCreado: '2026-11-30T09:00:00Z' }, obj, { hoy }).tipo === 'probando');
check('Con 3 días cumplidos ya se decide normal', prop.decidirVentanas({ ...malo, creado: '2026-11-29T09:00:00Z' }, obj, { hoy }).tipo === 'pausar');
const revNueva = prop.revisarDeAbajoArriba([{ ...SIMULADOS[2], campanaCreada: '2026-12-01' }, { ...SIMULADOS[4], ...C1, campanaCreada: '2026-12-01' }], obj, { hoy });
check('Campaña nueva: ni ella ni sus conjuntos se apagan («probando»)', revNueva.campanas[0].tipo === 'probando' && revNueva.conjuntos.every((c) => c.tipo === 'probando') && revNueva.anuncios.every((a) => a.decision.tipo === 'probando'), revNueva);
check('Sin fecha de creación la regla no inventa nada', prop.esNuevo({}, hoy) === null);

// ---------------------------------------------------------------- lo que lee la Fábrica (2026-12-04): modo prueba, sin Meta
{
  const fs = await import('node:fs');
  const RAIZ = path.resolve(APP, '..');
  const DIR_SEP = path.join(RAIZ, 'temp', '_sep');
  const habia = fs.existsSync(DIR_SEP);
  const respaldo = habia ? fs.mkdtempSync(path.join(RAIZ, 'temp', '_probar-sep-ventanas-')) : null;
  if (habia) fs.renameSync(DIR_SEP, path.join(respaldo, 'sep'));
  const llamadas = [];
  const fetchReal = globalThis.fetch;
  globalThis.fetch = async (...x) => {
    llamadas.push(String(x[0]));
    return fetchReal(...x);
  };
  try {
    const hoyF = new Date(Date.now() + 60000); // un minuto después de los datos simulados (se arman con la hora de ahora)
    const hoyIso = hoyF.toISOString().slice(0, 10);
    const r = await prop.resumenParaFabrica({ modo: 'anterior', cuenta: 'act_100200300', roas: 2, hoy: hoyF });
    const a0 = r.anuncios[0];
    check('Fábrica: modo prueba, sin llamar a Meta', r.simulado === true && !llamadas.some((u) => /graph\.facebook/.test(u)), llamadas);
    check('Fábrica: trae los anuncios de la cuenta', r.anuncios.length === 4 && r.cuenta === 'act_100200300' && r.moneda === 'USD', r.anuncios.map((a) => a.nombre));
    check('Fábrica: cada anuncio con días desde su creación (anuncio, conjunto y campaña)', r.anuncios.every((a) => Number.isInteger(a.dias.anuncio) && Number.isInteger(a.dias.conjunto) && Number.isInteger(a.dias.campana)) && a0.dias.anuncio === 20, r.anuncios.map((a) => a.dias));
    check('Fábrica: CTR y CPA en 3, 5 y 14 días', ['v3', 'v5', 'v14'].every((k) => typeof a0.ventanas[k].ctr === 'number' && 'cpa' in a0.ventanas[k]) && a0.ventanas.v3.dias === 3 && a0.ventanas.v5.dias === 5 && a0.ventanas.v14.dias === 14, a0.ventanas);
    check('Fábrica: el CTR día por día de los 14 días', a0.ctrDiario.length === 14 && a0.ctrDiario.every((d) => /^\d{4}-\d{2}-\d{2}$/.test(d.fecha) && typeof d.ctr === 'number'), a0.ctrDiario);
    check('Fábrica: frecuencia de 7 días y fatiga solo si pasa de 2,5 (K1)', r.anuncios.find((a) => a.nombre === 'Antes y después 30 días').fatiga === true && a0.fatiga === false && a0.frecuencia7 === 1.44, r.anuncios.map((a) => [a.nombre, a.frecuencia7, a.fatiga]));
    const conF = await prop.resumenParaFabrica({ modo: 'anterior', cuenta: 'act_100200300', roas: 2, hoy: hoyF, umbralFatiga: 1.4 });
    check('…el umbral de fatiga se puede cambiar (Ajustes de la Fábrica)', conF.anuncios[0].fatiga === true && conF.reglas.umbralFatiga === 1.4);
    check('Fábrica: retención de 3 s en videos y null en un anuncio de imagen', a0.retencion3s === 38 && r.anuncios.find((a) => a.tipo === 'SHARE')?.retencion3s === null, r.anuncios.map((a) => [a.tipo, a.retencion3s]));
    check('Fábrica: embudo de 14 días (vistas de página, carritos y compras) y sin iComfly los pedidos salen null', a0.embudo.vistasPagina > a0.embudo.carritos && a0.embudo.carritos > a0.embudo.compras && a0.embudo.compras === a0.ventanas.v14.compras && a0.embudo.pedidosConfirmados === null && r.icomfly.conectado === false && r.icomfly.pedidosConfirmados === null, { e: a0.embudo, i: r.icomfly });
    const nuevo = r.anuncios.find((a) => a.nombre === 'Gancho callejero nuevo');
    check('Fábrica: lo nuevo (2 días) sale marcado y «probando» (K2)', nuevo?.nuevo?.dias === 2 && nuevo.decision.tipo === 'probando', nuevo);
    check('Fábrica: cada anuncio trae su decisión con las ventanas 3/5/14', r.anuncios.every((a) => ['escalar', 'variar', 'sostener', 'pausar', 'probando'].includes(a.decision.tipo) && a.decision.razones.length) && a0.decision.tipo === 'escalar');
    const camp = r.campanas.find((c) => /Prospecci/.test(c.nombre));
    const deUna = await prop.resumenParaFabrica({ modo: 'anterior', cuenta: 'act_100200300', campanas: [camp.id], roas: 2, hoy: hoyF });
    check('Fábrica: solo las campañas del producto (una)', deUna.anuncios.length === 2 && deUna.anuncios.every((a) => a.campanaId === camp.id), deUna.anuncios.map((a) => a.campana));
    const otra = r.campanas.find((c) => /Remarketing/.test(c.nombre));
    const deDos = await prop.resumenParaFabrica({ modo: 'anterior', cuenta: 'act_100200300', campanas: [camp.id, otra.id], roas: 2, hoy: hoyF });
    check('…o varias', deDos.anuncios.length === 3 && deDos.campanas.length === 2, deDos.campanas);
    const conIcomfly = await prop.resumenParaFabrica({
      modo: 'anterior', cuenta: 'act_100200300', roas: 2, hoy: hoyF,
      pedidos: async ({ desde, hasta }) => [
        { fecha: hoyIso, confirmados: 3, anuncioId: a0.id, campanaId: camp.id },
        { fecha: hoyIso, confirmados: 2, campanaId: camp.id },
        { fecha: hoyIso, confirmados: 1 },
        { fecha: '2020-01-01', confirmados: 50 },
        ...(desde < hasta ? [] : [{ fecha: hoyIso, confirmados: 999 }]),
      ],
    });
    check('Fábrica + iComfly: suma los pedidos confirmados de 14 días (por anuncio, campaña y total)', conIcomfly.icomfly.conectado === true && conIcomfly.icomfly.pedidosConfirmados === 6 && conIcomfly.anuncios[0].embudo.pedidosConfirmados === 3 && conIcomfly.campanas.find((c) => c.id === camp.id).pedidosConfirmados === 5, { i: conIcomfly.icomfly, c: conIcomfly.campanas });
    // ---- versión 2 (2026-12-04): el método de Juan Diego, el modo por defecto
    const v2 = await prop.resumenParaFabrica({ cuenta: 'act_100200303', roas: 2, cpa: 20, hoy: hoyF });
    check('Fábrica v2: version 2, modo jd, lectura de 2 días y ventanas 3/5/14 de contexto', v2.version === 2 && v2.reglas.modo === 'jd' && v2.reglas.diasLectura === 2 && v2.reglas.cpaMax === 20 && v2.reglas.ventanasContexto.join(',') === '3,5,14', v2.reglas);
    const a2 = v2.anuncios.find((a) => /^A ·/.test(a.nombre));
    check('Fábrica v2: cada anuncio con lectura.v2 (vistas, impresiones, clics, pagos iniciados…), familias y CPA esperado', a2 && ['gasto', 'compras', 'cpa', 'ctr', 'cpm', 'cpc', 'retencion3s', 'pagosIniciados', 'carritos', 'conversaciones', 'vistasPagina', 'impresiones', 'clics'].every((k) => k in a2.lectura.v2) && a2.lectura.completa && a2.familias && a2.cpaEsperado && a2.frecuencia7 !== undefined && a2.ventanas.v14, a2?.lectura);
    check('Fábrica v2: la decisión del método (escalar-vertical, regla, link, esta noche)', a2.decision.tipo === 'escalar-vertical' && a2.decision.regla === 'SEP2' && a2.decision.cuando === 'esta-noche' && /adsmanager/.test(a2.decision.link), a2.decision);
    const tipos = new Set(v2.anuncios.map((a) => a.decision.tipo));
    check('Fábrica v2: salen todos los tipos del método en la cuenta de casos', ['esperando', 'escalar-vertical', 'renovar', 'revisar-oferta', 'bajar-50', 'apagar', 'sostener'].every((t) => tipos.has(t)), [...tipos]);
    check('Fábrica v2: conjuntos con su decisión y presupuesto; campañas con estructura y país', v2.conjuntos.length > 5 && v2.conjuntos.every((u) => u.decision?.tipo && u.link) && v2.campanas.every((c) => 'estructura' in c && 'pais' in c), v2.conjuntos.length);
    const camL = v2.campanas.find((c) => /Colágeno/.test(c.nombre));
    const deL = await prop.resumenParaFabrica({ cuenta: 'act_100200303', campanas: [camL.id], roas: 2, cpa: 20, hoy: hoyF, producto: { id: 'colageno', nombre: 'Colágeno' } });
    check('Fábrica v2: escalar horizontal por producto, con los avatares sin usar y el link a la Fábrica', deL.producto?.horizontal?.proponer && deL.producto.horizontal.conjuntos.length === 2 && /pedido=horizontal/.test(deL.producto.horizontal.conjuntos[0].link), deL.producto);
    const conAv = await prop.resumenParaFabrica({ cuenta: 'act_100200303', campanas: [camL.id], roas: 2, cpa: 20, hoy: hoyF, avatares: ['Uno', 'Dos', 'Tres'], avataresUsados: ['Uno'] });
    check('…o con los avatares que le pase la Fábrica', conAv.producto.horizontal.conjuntos.map((x) => x.avatar).join(',') === 'Dos,Tres', conAv.producto.horizontal);
    const nuevoJd = (await prop.resumenParaFabrica({ cuenta: 'act_100200300', roas: 2, cpa: 20, hoy: hoyF })).anuncios.find((a) => a.nombre === 'Gancho callejero nuevo');
    check('Fábrica v2: lo nuevo = sin 2 días completos desde su último cambio → «esperando»', nuevoJd.nuevo && nuevoJd.decision.tipo === 'esperando', { n: nuevoJd.nuevo, d: nuevoJd.decision });
  } catch (x) {
    check('La prueba de la Fábrica no se cae', false, String(x?.stack || x));
  } finally {
    globalThis.fetch = fetchReal;
    fs.rmSync(DIR_SEP, { recursive: true, force: true });
    if (respaldo) {
      fs.renameSync(path.join(respaldo, 'sep'), DIR_SEP);
      fs.rmSync(respaldo, { recursive: true, force: true });
    }
  }
}

// ---------------------------------------------------------------- la tabla
if (process.argv.includes('--tabla')) {
  const r = (n) => Math.round(n * 100) / 100;
  const roas30 = (l) => r(l.reduce((t, a) => t + metricas(a).ingresos, 0) / l.reduce((t, a) => t + metricas(a).gasto, 0));
  console.log('\n| # | Anuncio | Conjunto · Campaña | ROAS 30 d | ROAS 14 d | ROAS 5 d | ROAS 3 d | Antes (30 d) | Después (3/5/14) | Qué hacer |');
  console.log('|---|---|---|---|---|---|---|---|---|---|');
  for (const a of rev.anuncios) {
    const v = a.decision.ventanas;
    console.log(`| ${a.id} | ${a.nombre} | ${a.conjunto} · ${a.campana} | ${metricas(a).roas} | ${v.v14.roas} | ${v.v5.roas} | ${v.v3.roas} | ${antes[a.id].tipo} | **${a.decision.tipo}** | ${a.decision.acciones[0]}${a.decision.aviso3 ? ' (aviso de 3 días)' : ''} |`);
  }
  console.log('\n| Nivel | Antes | Después |\n|---|---|---|');
  for (const c of rev.conjuntos) console.log(`| ${c.conjunto} | no se revisa | ${c.tipo}${c.duplicar ? ' + duplicar (copia con su propio presupuesto)' : ''}: ${c.razon} |`);
  for (const c of rev.campanas) {
    const l = SIMULADOS.filter((a) => a.campana === c.campana);
    console.log(`| Campaña ${c.campana} | no se revisa (ROAS 30 d: ${roas30(l)}) | ${c.tipo}: ${c.razon} |`);
  }
  console.log(`\nPresupuesto: ${rev.presupuesto.nota}`);
}

console.log(`\n  ${pasan} bien, ${fallas} mal\n`);
process.exit(fallas ? 1 : 0);
