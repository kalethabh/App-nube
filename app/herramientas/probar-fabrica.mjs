// Prueba de la Fábrica (lib/fabrica/, 2026-12-04). Modo prueba, sin gastar, sin llamar a Meta ni a la IA:
//   node app/herramientas/probar-fabrica.mjs
// Comprueba: las 20 reglas de Juan Diego cargadas y aprobadas, las reglas de Kaleth (K1-K14) con su validación, cada
// situación (S1 a S5 y «estable») con un caso simulado, los bloqueos (K8 sin investigación, F4/K12 nivel 4, K7 sin
// campañas), el plan (cantidad K4, mezcla K3, cita de cada recomendación, tope semanal, G3), «Producir» sin el sí no
// crea nada y con el sí llama a lo que ya existe (falso), y la revisión diaria avisa solo cuando algo cambia.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

process.env.ANUNCIOS_MODO_PRUEBA = '1';
process.env.FABRICA_SIN_REVISION = '1';
process.env.FABRICA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'fabrica-'));
const APP = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const L = (f) => import(path.join(APP, 'server', 'lib', 'fabrica', f));
const R = await L('reglas.js');
const { diagnosticar, buscarNivel, concentrado } = await L('diagnostico.js');
const { armarPlan, repartir, destinoDeReenvase } = await L('plan.js');
const { producir } = await L('producir.js');
const D = await L('datos.js');
const RV = await L('revision-diaria.js');
const { SIMULADOS } = await L('meta.js');

let fallas = 0;
let pasan = 0;
const ok = (c, que, x) => {
  if (c) pasan++;
  else fallas++;
  console.log(`${c ? '  ok ' : '  MAL'}  ${que}${c || x === undefined ? '' : `\n        ${JSON.stringify(x).slice(0, 500)}`}`);
};
const lanza = (fn) => {
  try {
    fn();
    return null;
  } catch (e) {
    return e;
  }
};

// ---------------------------------------------------------------- reglas
console.log('Reglas');
const jd = R.reglasJD();
ok(jd.reglas.length === 20, 'Las 20 reglas de Juan Diego están cargadas', jd.reglas.length);
ok(/^aprobado/.test(jd.estado), 'El archivo de reglas dice «aprobado»', jd.estado);
ok(jd.reglas.every((r) => r.citas?.length), 'Cada regla de Juan Diego trae al menos una cita');
const a = R.leerAjustes();
ok(a.fatigaFrecuencia === 2.5 && a.creativosSemana === 8 && a.topeSemanaUsd === 25, 'K1 y K4 por defecto: 2,5 de frecuencia, 8 creativos y US$25');
ok(JSON.stringify(a.mezcla.S2) === '[30,50,20]' && JSON.stringify(a.mezcla.S5) === '[20,20,60]' && JSON.stringify(a.mezcla.S1) === '[70,20,10]', 'K3: mezclas S1, S2 y S5');
ok(R.describirReglasKaleth(a).map((k) => k.id).join() === 'K1,K2,K3,K4,K5,K6,K7,K8,K9,K10,K11,K12,K14,K13,K15,K16,K17,K18', 'Las reglas de Kaleth van aparte, K1 a K18');
ok(R.describirReglasKaleth(a).find((k) => k.id === 'K11').pendiente, 'K11 (virales o genéricos) queda pendiente');
ok(lanza(() => R.guardarAjustes({ mezcla: { S2: [30, 50, 30] } }))?.status === 400, 'Una mezcla que no suma 100 se rechaza');
ok(lanza(() => R.guardarAjustes({ demostracion: ['no-existe'] }))?.status === 400, 'Un estilo que no existe se rechaza');
ok(R.guardarAjustes({ creativosSemana: 6 }).creativosSemana === 6 && R.leerAjustes().creativosSemana === 6, 'K4 se edita y se guarda');
R.guardarAjustes({ creativosSemana: 8 });

// ---------------------------------------------------------------- diagnóstico
console.log('Diagnóstico');
const producto = { id: 'vitaldrops-d183', nombre: 'Producto de prueba' };
const inv = { tiene: true, nivel: 3, avatar: { nombre: 'Yuliana' }, angulos: [{ id: 'A1', nombre: 'Mecanismo de absorción', tipo: 'mecanismo', idea: 'Por qué las gotas sí llegan' }, { id: 'A2', nombre: 'En 7 días', tipo: 'resultado', idea: '' }] };
const hechos = { porEstilo: { sketch: 4, ugc: 1 }, terminados: [{ slug: 'origen-prueba', estilo: 'ugc', estiloNombre: 'UGC', titulo: 'Prueba', estado: 'listo', gancheable: true }] };
const entrada = (escenario, extra = {}) => ({ producto, fabrica: { campanas: ['1'], ...extra }, investigacion: inv, hechos, meta: { disponible: true, simulado: true, anuncios: escenario ? SIMULADOS[escenario] : [] } });
const casos = { s1: 'S1', s2: 'S2', s3: 'S3', s4: 'S4', ganador: 'estable' };
for (const [e, s] of Object.entries(casos)) {
  const d = diagnosticar(entrada(e), a);
  ok(d.situacion === s, `Escenario ${e} → ${s}`, { situacion: d.situacion, senales: d.senales?.v14 });
}
ok(diagnosticar(entrada('s4', { temporada: true }), a).situacion === 'S5', 'Con «Temporada de oferta» prendida → S5 (K10)');
ok(diagnosticar({ ...entrada(null), fabrica: { campanas: [], sinCampanas: true } }, a).situacion === 'S1', 'Sin campañas («producto nuevo») → S1');
ok(diagnosticar(entrada('s4'), a).fatigados.length === 1, 'S4 marca la fatiga con frecuencia > 2,5 (K1)');
ok(diagnosticar(entrada('ganador'), a).ganadores.length === 1, 'Un anuncio que el S.E.P marca «escalar» es ganador');
ok(diagnosticar(entrada('s3'), a).avisos.some((x) => x.regla === 'S3' && /oferta/.test(x.texto)), 'S3 avisa revisar la oferta y el checkout');
ok(diagnosticar({ ...entrada('s4'), investigacion: { tiene: false } }, a).bloqueo?.regla === 'K8', 'Sin investigación no arranca (K8)');
const n4 = diagnosticar({ ...entrada('s4'), investigacion: { ...inv, nivel: 4 } }, a);
ok(n4.bloqueo?.regla === 'F4' && n4.bloqueo.regla2 === 'K12', 'Nivel 4 de sofisticación: «revisa el producto» y sin gasto (F4, K12)');
ok(diagnosticar({ ...entrada('s4'), fabrica: { campanas: [] } }, a).bloqueo?.regla === 'K7', 'Sin campañas elegidas pide elegirlas (K7)');
ok(buscarNivel({ secciones: [{ bloques: [{ tipo: 'escala', titulo: 'Sofisticación (Schwartz)', items: [{ nivel: 3 }] }] }] }) === 3, 'Lee el nivel del bloque «Sofisticación» de la investigación');
ok(concentrado({ sketch: 4, ugc: 1 }) && !concentrado({ sketch: 2, ugc: 2 }), 'G3: detecta cuando casi todo está en un formato');

// ---------------------------------------------------------------- plan
console.log('Plan');
ok(JSON.stringify(repartir(8, [70, 20, 10])) === '{"TOFU":6,"MOFU":1,"BOFU":1}', 'Reparte 8 creativos 70/20/10 → 6/1/1', repartir(8, [70, 20, 10]));
const costoFalso = async (r) => ({ usd: r.tipo === 'estatico' ? 0.1 * r.cantidad : 4, fuente: 'referencia' });
for (const e of Object.keys(casos)) {
  const d = diagnosticar(entrada(e), a);
  const p = await armarPlan(d, a, { costoDe: costoFalso });
  const total = p.recomendaciones.reduce((s, r) => s + r.cantidad, 0);
  ok(total === a.creativosSemana, `${e}: el plan trae ${a.creativosSemana} creativos (K4)`, total);
  ok(p.recomendaciones.every((r) => R.reglaJD(r.regla) && r.cita && r.porque), `${e}: cada recomendación cita una regla aprobada y dice por qué`);
  ok(new Set(p.recomendaciones.map((r) => r.estilo)).size > 1, `${e}: nunca todo en un solo formato (G3)`);
  ok(p.recomendaciones.every((r) => r.etapa && r.angulo && r.avatar === 'Yuliana'), `${e}: cada una lleva etapa, ángulo y avatar`);
  const conTope = p.recomendaciones.filter((r) => !r.fueraDeTope).reduce((s, r) => s + r.costo.usd, 0);
  ok(conTope <= a.topeSemanaUsd + 1e-9, `${e}: lo que entra no pasa el tope de US$${a.topeSemanaUsd}`, conTope);
}
const p4 = await armarPlan(diagnosticar(entrada('s4'), a), a, { costoDe: costoFalso });
ok(p4.recomendaciones[0].accion === 'reciclar' && p4.recomendaciones[0].regla === 'G2', 'S4: lo primero es reciclar el guion ganador en otro formato (G2)');
ok(p4.recomendaciones.some((r) => r.accion === 'escalar') && p4.recomendaciones.some((r) => r.accion === 'mas-ganchos'), 'S4: también escala el ganador y le pide ganchos nuevos');
ok(p4.recomendaciones.some((r) => r.reglasExtra.includes('F3')), 'Nivel 3 de sofisticación: ángulo de mecanismo (F3)');
const mg = p4.recomendaciones.find((r) => r.accion === 'mas-ganchos');
ok(mg?.cantidad === 2, 'Más ganchos cuenta y cobra sus 2 versiones', mg);
const sinGanchos = await armarPlan(diagnosticar({ ...entrada('s4'), hechos: { ...hechos, terminados: [{ ...hechos.terminados[0], gancheable: false }] } }, a), a, { costoDe: costoFalso });
ok(!sinGanchos.recomendaciones.some((r) => r.accion === 'mas-ganchos') && sinGanchos.recomendaciones.reduce((s, r) => s + r.cantidad, 0) === 8, 'No propone Más ganchos sobre un anuncio que no lo acepta (UGC, continuidad)');
const p2 = await armarPlan(diagnosticar(entrada('s2'), a), a, { costoDe: costoFalso });
ok(p2.recomendaciones.some((r) => r.formato === 'Antes y después' && r.estilo === 'realista-narrado') && p2.recomendaciones.some((r) => r.formato === 'Testimonio' && r.estilo === 'ugc'), 'S2: testimonios en UGC y antes y después en Realista con narrador (K6)');
const p5 = await armarPlan(diagnosticar(entrada('s4', { temporada: true }), a), a, { costoDe: costoFalso });
ok(p5.recomendaciones.find((r) => r.etapa === 'BOFU')?.cantidad === 5 && p5.recomendaciones.find((r) => r.etapa === 'BOFU').regla === 'S5', 'S5: 5 de 8 estáticos de oferta (BOFU)');
const caro = await armarPlan(diagnosticar(entrada('s1'), a), a, { costoDe: async () => ({ usd: 10, fuente: 'referencia' }) });
ok(caro.fuera > 0 && caro.total <= 25, 'Lo que se pasa del tope queda marcado, sin borrarlo', { fuera: caro.fuera, total: caro.total });
const bloq = await armarPlan(n4, a, { costoDe: costoFalso });
ok(!bloq.recomendaciones.length && bloq.bloqueo, 'Con bloqueo, el plan no propone gasto');
// (AG-imagenes) G1 en estáticos: con un estático que ya funciona y toca repetir lo ganador, uno se escala
const conGanadorImg = (e) => ({ ...entrada(e), hechos: { ...hechos, ganadorEstatico: { lote: '_img-ganador-prueba', v: 'V02', titulo: 'Gotas que sí llegan' } } });
const pG = await armarPlan(diagnosticar(conGanadorImg('ganador'), a), a, { costoDe: costoFalso });
const varE = pG.recomendaciones.filter((r) => r.accion === 'variar-estatico');
ok(varE.length === 1 && varE[0].regla === 'G1' && varE[0].cita && varE[0].origen === '_img-ganador-prueba' && varE[0].origenV === 'V02' && varE[0].tipo === 'estatico', 'Con un estático ganador, UNO de la semana lo escala (G1), con su cita y su origen', varE);
ok(varE[0]?.etapa === 'BOFU' && varE[0].reglasExtra.includes('E3'), 'El que se escala es el de BOFU y conserva su regla de etapa', varE[0]);
ok(pG.recomendaciones.reduce((s, r) => s + r.cantidad, 0) === a.creativosSemana, 'Escalar el estático no cambia la cantidad de la semana (K4)');
const pS1 = await armarPlan(diagnosticar(conGanadorImg('s1'), a), a, { costoDe: costoFalso });
ok(!pS1.recomendaciones.some((r) => r.accion === 'variar-estatico'), 'Sin ventas (S1) no escala estáticos: no hay qué repetir');

// ---------------------------------------------------------------- producir
console.log('Producir');
const id = 'vitaldrops-d183';
D.anotar(id, 'ultimoPlan', p4);
D.anotar(id, 'producidas', {});
const llamadas = [];
const falsos = {
  crearAnuncio: (x) => (llamadas.push(['crear', x.estilo, x.pedido]), { slug: `nuevo-${x.estilo}` }),
  obligatorios: (e) => (e === 'zack-d-films' ? [{ campo: 'fondo' }] : []),
  escalarAnuncio: (o, x) => (llamadas.push(['escalar', o, x.cuantos]), { slugs: ['esc-1'] }),
  editarAnuncio: async (o, x) => (llamadas.push(['reciclar', o, x.estilo, x.detener]), { slug: `rec-${x.estilo}` }),
  pedirGanchos: (o, x) => llamadas.push(['ganchos', o, x.cuantos]),
  crearSketch: (x) => (llamadas.push(['sketch', x.productoId]), { slug: 'sketch-1' }),
  estatico: async (x) => (llamadas.push(['estatico', x.accion, x.cantidad]), { lote: `_img-fabrica-${x.id}`, ir: `/imagenes/_img-fabrica-${x.id}` }),
};
const ids = p4.recomendaciones.filter((r) => !r.fueraDeTope).map((r) => r.id);
let e428 = null;
try {
  await producir(id, ids, {}, falsos);
} catch (e) {
  e428 = e;
}
ok(e428?.status === 428 && e428.costo > 0 && !llamadas.length, 'Sin tu sí no crea nada y responde con el costo', e428?.message);
let eCosto = null;
try {
  await producir(id, ids, { confirmo: true, costoVisto: 0.01 }, falsos);
} catch (e) {
  eCosto = e;
}
ok(eCosto?.status === 428 && !llamadas.length, 'Si el costo que viste no es el de ahora, vuelve a pedir el sí');
const r = await producir(id, ids, { confirmo: true, costoVisto: e428.costo }, falsos);
ok(r.hechos.length === ids.length && r.hechos.every((h) => !h.error), 'Con tu sí crea cada recomendación', r.hechos);
ok(llamadas.some((l) => l[0] === 'reciclar' && l[1] === 'origen-prueba' && l[3] === false), 'Reciclar usa «Editar este anuncio» con otro estilo, sin detener el original');
ok(llamadas.some((l) => l[0] === 'escalar') && llamadas.some((l) => l[0] === 'ganchos' && l[2] === 2), 'Usa Escalar ganador y Más ganchos');
ok(llamadas.filter((l) => l[0] === 'crear').every((l) => /Fábrica/.test(l[2]) && /Ángulo/.test(l[2])), 'El guion nuevo lleva el ángulo y el gancho de la Fábrica en el pedido');
ok(llamadas.some((l) => l[0] === 'estatico') && r.hechos.some((h) => h.lote && /^\/imagenes\/_img-fabrica-/.test(h.ir || '')), 'Los estáticos crean su lote de Anuncios de imagen (desde-fabrica.js) y lo abren');
let eRep = null;
const hechasIds = r.hechos.filter((h) => h.slug || h.slugs || h.lote).map((h) => h.id);
try {
  await producir(id, hechasIds, { confirmo: true, costoVisto: 0 }, falsos);
} catch (e) {
  eRep = e;
}
ok(eRep?.status === 409, 'No produce dos veces la misma recomendación');

// ---------------------------------------------------------------- revisión diaria
console.log('Revisión diaria');
const antes = RV.firmaDe(diagnosticar(entrada('ganador'), a));
const ahora = RV.firmaDe(diagnosticar(entrada('s4'), a));
const c = RV.cambiosEntre(antes, ahora);
ok(c.some((x) => x.tipo === 'fatiga') && c.some((x) => x.tipo === 'situacion'), 'Detecta fatiga nueva y cambio de situación', c);
ok(RV.cambiosEntre(ahora, ahora).length === 0, 'Sin cambios, no hay aviso');
ok(RV.cambiosEntre(null, ahora).length === 0, 'La primera revisión solo guarda, sin aviso');
D.anotar(id, 'ultimaRevision', null);
const juntar = (esc) => async () => ({ ...entrada(esc), fabrica: { campanas: ['1'] } });
const r1 = await RV.revisarProducto(id, { juntar: juntar('ganador'), avisar: false });
const r2 = await RV.revisarProducto(id, { juntar: juntar('ganador'), avisar: false });
const r3 = await RV.revisarProducto(id, { juntar: juntar('s4'), avisar: false });
ok(r1.cambios.every((x) => x.tipo === 'reemplazo') && !r2.cambios.length && r3.cambios.length >= 2, 'Revisa cada día y solo marca cambios cuando los hay (la primera vez, solo el ganador sin reemplazo)', [r1.cambios, r2.cambios, r3.cambios]);
ok(r3.cambios.some((x) => x.tipo === 'situacion' && /Vende estable/.test(x.texto)), 'El aviso dice de qué situación a cuál pasó');

// ---------------------------------------------------------------- método de Juan Diego (2026-12-04, contrato v2)
console.log('Método de Juan Diego (lectura de 2 días del S.E.P)');
const dS2 = diagnosticar(entrada('s2'), a);
ok(dS2.senales.decide === 'v2' && dS2.senales.v2?.gasto === 60 && dS2.situacion === 'S2', 'K2: con la lectura del S.E.P decide el promedio de los 2 días desde el último cambio');
const sinLectura = (esc) => SIMULADOS[esc].map(({ lectura, familias, ...x }) => x);
const dAnterior = diagnosticar({ ...entrada(null), meta: { disponible: true, anuncios: sinLectura('s2') } }, a);
ok(dAnterior.senales.decide === 'v5' && dAnterior.situacion === 'S2', 'Sin la lectura de 2 días (modo anterior del S.E.P) decide como antes, con 5 y 14 días');
ok(diagnosticar(entrada('s3'), a).situacion === 'S3', 'K13: carritos sin compras se mide en los 2 días y en 14');
const dEsp = diagnosticar(entrada('esperando'), a);
ok(dEsp.senales.nuevos === 1 && !dEsp.fatigados.length && dEsp.situacion !== 'S4' && dEsp.avisos.some((x) => x.regla === 'K2' && /esperando la lectura/.test(x.texto)), 'Lo que no tiene sus 2 días completos espera: no se decide con él (ni su fatiga)', dEsp.avisos);
const dCre = diagnosticar(entrada('creativo'), a);
ok(dCre.problemaCreativo.length === 1 && dCre.toca.nuevosGanchos && dCre.toca.nuevoFormato && dCre.avisos.some((x) => x.regla === 'K18' && /creativo/.test(x.texto)), 'K18: problema de creativo (interacción mala) → la Fábrica propone creativos nuevos');
const dOf = diagnosticar(entrada('oferta'), a);
ok(dOf.problemaOferta.length === 1 && !dOf.problemaCreativo.length && dOf.avisos.some((x) => x.regla === 'K18' && /landing, el combo o el precio/.test(x.texto)), 'K18: problema de oferta → aviso para revisar landing, combo o precio, sin pedir creativos');
ok(diagnosticar(entrada('reemplazo'), a).ganadores.length === 1, 'Ganador = escalar vertical del S.E.P (y escalar del modo anterior)');

// K15: variar = re-envasar primero
ok(R.ESTILOS_FABRICA[destinoDeReenvase('ugc', {})] && ['estilo-pixar', 'zack-d-films', 'talking-object-pixar', 'claymation', 'crochet', 'estilo-lego', 'musical'].includes(destinoDeReenvase('ugc', {})), 'K15: un ganador UGC se re-envasa en un animado');
ok(destinoDeReenvase('sketch', {}) === 'podcast', 'K15: un drama (Sketch) se re-envasa en podcast');
const pRe = await armarPlan(diagnosticar(entrada('reemplazo'), a), a, { costoDe: costoFalso });
const iRec = pRe.recomendaciones.findIndex((r) => r.accion === 'reciclar');
const iGan = pRe.recomendaciones.findIndex((r) => r.accion === 'mas-ganchos');
ok(iRec === 0 && pRe.recomendaciones[0].reglasExtra.includes('K15') && pRe.recomendaciones[0].estilo !== 'ugc' && (iGan === -1 || iGan > iRec), 'K15: lo primero es re-envasar el guion ganador; cambiar solo el gancho va después');

// K16: reemplazo listo
const dRem = diagnosticar(entrada('reemplazo'), a);
ok(dRem.sinReemplazo.length === 1 && dRem.avisos.some((x) => x.regla === 'K16' && /antes de que su frecuencia pase 2,5 \(va en 2,3\)/.test(x.texto)), 'K16: un ganador con frecuencia 2,3 sin variación sale con «hazle el reemplazo antes de 2,5»', dRem.avisos);
ok(pRe.recomendaciones[0].reglasExtra.includes('K16'), 'K16: el plan pone primero su reemplazo');
const hoyISO = new Date().toISOString();
const dConVar = diagnosticar(entrada('reemplazo', { producidas: { x: { accion: 'reciclar', fecha: hoyISO } }, ganadoresVistos: { 'sim-61': hoyISO.slice(0, 10) } }), a);
ok(dConVar.sinReemplazo.length === 0, 'K16: con una variación hecha desde que es ganador, ya no avisa');
const dPasado = diagnosticar(entrada('reemplazo'), { ...a, fatigaFrecuencia: 2 });
ok(dPasado.sinReemplazo[0]?.pasado && dPasado.avisos.some((x) => x.regla === 'K16' && /ya pasó/.test(x.texto)), 'K16: si ya pasó la frecuencia sin reemplazo, el aviso es «ya»');
const firmaRem = RV.firmaDe(dRem);
ok(RV.cambiosEntre(null, firmaRem).some((x) => x.tipo === 'reemplazo') && RV.cambiosEntre(firmaRem, firmaRem).length === 0, 'K16 en la revisión diaria: sale cuando aparece (también la primera vez) y no se repite cada día');
ok(RV.cambiosEntre(firmaRem, RV.firmaDe(dPasado)).some((x) => x.tipo === 'reemplazo' && /ya pasó/.test(x.texto)), 'K16 en la revisión diaria: vuelve a salir si pasa la fatiga sin reemplazo');
D.anotar(id, 'ganadoresVistos', null);
D.recordarGanadores(id, [{ id: 'g1' }]);
const vistoAntes = D.leerProductoFabrica(id).ganadoresVistos.g1;
D.recordarGanadores(id, [{ id: 'g1' }, { id: 'g2' }]);
ok(D.leerProductoFabrica(id).ganadoresVistos.g1 === vistoAntes && D.leerProductoFabrica(id).ganadoresVistos.g2, 'Guarda el día en que vio cada ganador por primera vez');

// escalar horizontal (A1): un conjunto por público, 3 videos cada uno
const dHor = diagnosticar({ ...entrada('horizontal'), meta: { disponible: true, simulado: true, anuncios: SIMULADOS.horizontal, producto: { horizontal: { proponer: true, conjuntos: [{ avatar: 'Mamá ocupada' }, { avatar: 'Adulto mayor activo' }] } } } }, a);
const pHor = await armarPlan(dHor, a, { costoDe: costoFalso });
const a1 = pHor.recomendaciones.filter((r) => r.regla === 'A1');
const porPublico = (n) => a1.filter((r) => r.avatar === n);
ok(a1.length === 6 && ['Mamá ocupada', 'Adulto mayor activo'].every((n) => porPublico(n).length === 3 && new Set(porPublico(n).map((r) => r.etapa)).size === 3), 'Escalar horizontal: 2 conjuntos nuevos, uno por público, con 3 videos (TOFU, MOFU y BOFU) cada uno', a1.map((r) => [r.avatar, r.etapa]));
ok(pHor.recomendaciones.reduce((s, r) => s + r.cantidad, 0) === a.creativosSemana && a1.every((r) => /nunca mezclado con otro público/.test(r.nota)), 'Escalar horizontal: sigue en 8 creativos y cada video dice que no se mezcla con otro público');
ok(pHor.recomendaciones[0].reglasExtra.includes('K16') && !pHor.recomendaciones[0].fueraDeTope, 'K16 va antes que el escalado horizontal: el reemplazo del ganador no queda fuera del tope', pHor.recomendaciones.map((r) => [r.regla, r.fueraDeTope]));
const pPed = await armarPlan(diagnosticar(entrada('ganador'), a), a, { costoDe: costoFalso, pedido: { tipo: 'horizontal', avatar: 'Abuela cuidadora' } });
ok(pPed.recomendaciones.filter((r) => r.regla === 'A1' && r.avatar === 'Abuela cuidadora').length === 3, '«Pedir a la Fábrica» desde el S.E.P: 3 videos para el público pedido');

// K17: Clonar un video conserva la voz, una referencia por escena y el avatar del país
const CL = await import(path.join(APP, 'server', 'lib', 'clonar.js'));
const tCl = CL.textoClonar('clon-prueba', { productoId: 'no-existe', respuestas: { clonar: 'https://ejemplo.com/v.mp4', pais: 'Guatemala' } }, { ok: true });
ok(/palabras_por_segundo/.test(tCl) && /"speed"/.test(tCl) && /escena-NN/.test(tCl) && /referencia\/tomas\/toma-NN\.jpg/.test(tCl) && /rasgos de Guatemala/.test(tCl), 'K17: el guion clonado conserva velocidad y entonación, lleva una referencia por escena y el avatar del país de venta');
ok(CL.paisDeVenta({ productoId: 'no-existe', respuestas: {} }) === 'Colombia', 'K17: sin país en la ficha, el avatar es de Colombia');

fs.rmSync(process.env.FABRICA_DIR, { recursive: true, force: true });
console.log(`\n${pasan} pasan, ${fallas} fallan`);
process.exit(fallas ? 1 : 0);
