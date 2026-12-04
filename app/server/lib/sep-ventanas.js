// S.E.P · VENTANAS 3/5/14 (2026-12-02, AG-sep, APROBADAS por el usuario): decidir con las ventanas de 3, 5 y 14 días
// y revisar de abajo hacia arriba (anuncio → conjunto → campaña). TODAVÍA NO ESTÁ CONECTADO: ni `informe()` ni la
// pantalla lo usan. Lo usa la prueba `app/herramientas/probar-sep-ventanas.mjs` (tabla de antes y después). Conectarlo
// en `lib/sep.js` y en la pantalla es el siguiente paso (ver contexto/sep.md).
//
// Respuestas del usuario (2026-12-02):
//   1. Umbrales aprobados.
//   2. Escalar = duplicar el conjunto ganador (una copia con su propio presupuesto) y dejar el original quieto;
//      nunca subir +20 %.
//   3. Los últimos 3 días avisan y pueden marcar «variar» o «sostener», pero NUNCA pausan solos: pausar se decide
//      solo con las ventanas de 5 y 14 días.
//   4. Lo nuevo (campaña, conjunto o anuncio) no se toca en sus primeros 3 días: sale «probando».
//
// Las tres ventanas salen de la serie diaria que ya trae `sep.js` (no hay más llamadas a Meta): basta con pedir
// siempre al menos 14 días.
//   3 días  = la señal fresca (¿sigue vendiendo hoy?).
//   5 días  = la confirmación (¿no es un día malo suelto?).
//   14 días = el historial (¿es un ganador de verdad o fue suerte?).
//
//   ventanas(serie)                    -> { v3, v5, v14 } cada una { dias, gasto, compras, ingresos, roas, cpa, ctr }
//   decidirVentanas(anuncio, obj, { hoy }) -> { tipo, razones, acciones, ventanas, aviso3 }
//   revisarDeAbajoArriba(anuncios, obj, { hoy }) -> { anuncios, conjuntos, campanas, presupuesto }
//   El anuncio puede traer `creado`, `conjuntoCreado` y `campanaCreada` (fechas de Meta, `created_time`) para la regla
//   de los primeros 3 días. Sin esas fechas la regla no se aplica (hoy `sep.js` no las pide).

const num = (v) => (Number.isFinite(Number(v)) ? Number(v) : 0);
const r2 = (n) => Math.round(n * 100) / 100;

/** Las sumas de los últimos `n` días de una serie diaria (ordenada de vieja a nueva). */
function ventana(serie, n) {
  const d = (serie || []).slice(-n);
  const s = (k) => d.reduce((t, x) => t + num(x[k]), 0);
  const gasto = s('gasto');
  const compras = s('compras');
  const ingresos = s('ingresos');
  const imp = s('impresiones');
  // (2026-12-04, Fábrica) las vistas de 3 s solo existen en videos: sin ningún día con el dato, la retención es null
  const esVideo = d.some((x) => x.vistas3s !== undefined && x.vistas3s !== null);
  const v3s = s('vistas3s');
  return {
    dias: d.length,
    gasto: r2(gasto),
    compras,
    ingresos: r2(ingresos),
    roas: gasto ? r2(ingresos / gasto) : 0,
    cpa: compras ? r2(gasto / compras) : null,
    ctr: imp ? r2((s('clics') / imp) * 100) : 0,
    impresiones: imp,
    clics: s('clics'),
    vistasPagina: s('vistasPagina'),
    carritos: s('carritos'),
    vistas3s: esVideo ? v3s : null,
    retencion3s: esVideo && imp ? r2((v3s / imp) * 100) : null,
  };
}

export function ventanas(serie) {
  return { v3: ventana(serie, 3), v5: ventana(serie, 5), v14: ventana(serie, 14) };
}

/** Días completos desde una fecha (null si no hay fecha o no se entiende). */
function diasDesde(fecha, hoy) {
  if (!fecha) return null;
  const t = new Date(fecha).getTime();
  if (!Number.isFinite(t)) return null;
  return Math.floor((new Date(hoy).getTime() - t) / 86400000);
}

/** Regla 4 del usuario: lo nuevo no se toca en sus primeros 3 días. Devuelve qué es nuevo y hace cuántos días, o null. */
export function esNuevo(a, hoy = new Date()) {
  for (const [que, fecha] of [['la campaña', a.campanaCreada], ['el conjunto', a.conjuntoCreado], ['el anuncio', a.creado]]) {
    const d = diasDesde(fecha, hoy);
    if (d !== null && d < 3) return { que, dias: Math.max(0, d) };
  }
  return null;
}

/** La decisión de UN anuncio mirando sus tres ventanas a la vez. Mismos tipos que `decidir()` de sep.js. */
export function decidirVentanas(a, obj, { hoy = new Date() } = {}) {
  const { v3, v5, v14 } = ventanas(a.serie);
  const razones = [];
  const meta = obj.roas;
  const cpaRef = obj.cpa || 30 / 2; // sin CPA máximo: el mismo piso de gasto que hoy (30)
  const linea = (n, v) => `${n} días: ROAS ${v.roas}, ${v.compras} compra${v.compras === 1 ? '' : 's'}, gasto ${v.gasto}`;
  const cpaOk = (v) => !obj.cpa || (v.cpa !== null && v.cpa <= obj.cpa);
  const malo = (v) => v.roas < meta * 0.6 || (obj.cpa && v.cpa !== null && v.cpa > obj.cpa * 1.6) || (v.compras === 0 && v.gasto >= cpaRef * 2);
  const bueno = (v, f = 1) => v.roas >= meta * f && cpaOk(v);
  // Regla 3: los últimos 3 días solo avisan (las compras pueden llegar tarde a Meta).
  const aviso3 = malo(v3) ? 'Ojo: los últimos 3 días salieron mal. Es solo un aviso (las compras pueden llegar tarde a Meta): 3 días nunca apagan nada solos.' : null;
  const res = (tipo, acciones) => ({ tipo, razones, acciones, ventanas: { v3, v5, v14 }, aviso3 });

  // 0) Lo nuevo no se toca en sus primeros 3 días (regla 4), aunque ya tenga números.
  const nuevo = esNuevo(a, hoy);
  if (nuevo) {
    razones.push(`Es nuevo: ${nuevo.que} se creó hace ${nuevo.dias === 0 ? 'menos de un día' : `${nuevo.dias} día${nuevo.dias === 1 ? '' : 's'}`}. Lo nuevo no se toca en sus primeros 3 días.`);
    return res('probando', ['No lo apagues, no lo dupliques ni le cambies el presupuesto hasta que cumpla 3 días.']);
  }

  // 1) Sin datos en 14 días: se espera (igual que hoy, pero mirando 14 días y no el rango que esté elegido).
  if (v14.compras < 3 && v14.gasto < cpaRef * 2) {
    razones.push(`En 14 días lleva ${v14.compras} compra${v14.compras === 1 ? '' : 's'} con ${v14.gasto} de gasto: todavía son pocos datos.`);
    return res('probando', ['Déjalo correr hasta 3 compras o 2 veces tu CPA de gasto antes de decidir.']);
  }

  // 2) Pausar: lo deciden SOLO 5 y 14 días (regla 3): malo en 5 días y tampoco fue ganador en 14. Los 3 días no
  //    apagan nada; si los últimos 3 días ya se recuperaron (en tu objetivo o más), se sostiene y se mira mañana.
  if (malo(v5) && !bueno(v14) && !bueno(v3)) {
    razones.push(linea(3, v3), linea(5, v5), linea(14, v14));
    razones.push(`En 5 días está muy por debajo de tu objetivo (${meta}) y en 14 días tampoco lo alcanzó.`);
    if (aviso3) razones.push('Lo deciden las ventanas de 5 y 14 días; los últimos 3 días solo lo confirman.');
    return res('pausar', ['Apaga ESTE anuncio (no su conjunto ni su campaña, que se revisan aparte).', 'Su presupuesto pasa a lo que está marcado para escalar.']);
  }

  // 3) Escalar: bueno en las tres ventanas (3 y 5 días con margen), con ventas recientes y sin cansancio.
  if (bueno(v3, 1.2) && bueno(v5, 1.2) && bueno(v14) && v14.compras >= 5 && v3.compras > 0 && num(a.frecuencia) < 2.5) {
    razones.push(linea(3, v3), linea(5, v5), linea(14, v14));
    razones.push(`Supera tu objetivo (${meta}) en las tres ventanas y la frecuencia (${r2(num(a.frecuencia))}) no muestra cansancio.`);
    return res('escalar', [
      'Duplica su conjunto: una copia con su propio presupuesto. Deja el original quieto, sin tocarle el presupuesto.',
      'Nunca le subas +20 % al presupuesto de lo que ya corre: escalar es duplicar.',
      'Prepara 3 a 5 variaciones para rotarlas antes de que se canse.',
    ]);
  }

  // 4) Variar: fue bueno en 14 días pero los últimos 5 días (confirmado, no un día suelto) cae, o el público ya está cansado.
  const cae = bueno(v14) && !bueno(v5);
  const cansado = bueno(v14) && num(a.frecuencia) >= 2.5;
  if (cae || cansado) {
    razones.push(linea(3, v3), linea(5, v5), linea(14, v14));
    if (cae) razones.push(`En 14 días rinde, pero en los últimos 5 días quedó bajo tu objetivo (${meta}): se está cansando.`);
    if (cansado) razones.push(`Frecuencia ${r2(num(a.frecuencia))}: el mismo público ya lo vio varias veces.`);
    return res('variar', ['No lo apagues todavía ni le subas presupuesto.', 'Hazle variaciones (mismo ángulo, otro gancho o escena) y rótalas.']);
  }

  // 5) Sostener: lo demás (cerca del objetivo, o un día malo suelto que hay que volver a mirar mañana).
  razones.push(linea(3, v3), linea(5, v5), linea(14, v14));
  if (malo(v3) && !malo(v5)) razones.push('Los últimos 3 días salieron mal, pero 5 días no lo confirman: vuelve a mirarlo mañana antes de apagar.');
  else if (malo(v5) && bueno(v3)) razones.push('Venía mal en 5 días pero los últimos 3 se recuperan: dale un par de días más antes de apagar.');
  else razones.push(`Cerca de tu objetivo (${meta}).`);
  return res('sostener', ['Déjalo con el mismo presupuesto.', 'Pruébale 2 o 3 ganchos nuevos.']);
}

/** Lo que gasta por día un grupo de anuncios (promedio de los últimos 5 días): el presupuesto que se libera al apagar. */
const gastoDia = (lista) => r2(lista.reduce((t, a) => t + ventana(a.serie, 5).gasto / Math.max(1, ventana(a.serie, 5).dias), 0));

/**
 * La revisión completa de abajo hacia arriba:
 *   1. cada anuncio con sus 3 ventanas;
 *   2. cada conjunto: se apaga SOLO si todos sus anuncios están para pausar; si no, se apagan los anuncios malos;
 *   3. cada campaña: se apaga SOLO si todos sus conjuntos están para pausar.
 * El presupuesto de lo que se apaga va a lo que está para escalar (o, si no hay, a lo que se sostiene).
 */
export function revisarDeAbajoArriba(lista, obj, { hoy = new Date() } = {}) {
  const anuncios = lista.map((a) => ({ ...a, decision: decidirVentanas(a, obj, { hoy }) }));
  const porConjunto = new Map();
  for (const a of anuncios) {
    const k = `${a.campanaId || a.campana}|${a.conjunto}`;
    const x = porConjunto.get(k) || { conjunto: a.conjunto, campana: a.campana, campanaId: a.campanaId || a.campana, conjuntoCreado: a.conjuntoCreado, campanaCreada: a.campanaCreada, anuncios: [] };
    x.anuncios.push(a);
    porConjunto.set(k, x);
  }
  const conjuntos = [...porConjunto.values()].map((c) => {
    const nuevo = esNuevo({ campanaCreada: c.campanaCreada, conjuntoCreado: c.conjuntoCreado }, hoy);
    if (nuevo) {
      return { conjunto: c.conjunto, campana: c.campana, campanaId: c.campanaId, campanaCreada: c.campanaCreada, tipo: 'probando', apagar: [], duplicar: false, razon: `Es nuevo (${nuevo.que} tiene ${nuevo.dias} día${nuevo.dias === 1 ? '' : 's'}): no se toca en sus primeros 3 días.`, liberado: 0 };
    }
    const malos = c.anuncios.filter((a) => a.decision.tipo === 'pausar');
    const todos = malos.length === c.anuncios.length;
    const ganadores = c.anuncios.filter((a) => a.decision.tipo === 'escalar');
    return {
      conjunto: c.conjunto,
      campana: c.campana,
      campanaId: c.campanaId,
      campanaCreada: c.campanaCreada,
      tipo: todos ? 'pausar' : malos.length ? 'apagar-anuncios' : 'sigue',
      // Regla 2: escalar = duplicar ESTE conjunto (una copia con su propio presupuesto); el original no se toca.
      duplicar: !todos && ganadores.length > 0,
      ganadores: ganadores.map((a) => a.nombre),
      apagar: todos ? [] : malos.map((a) => a.nombre),
      razon: todos
        ? `${c.anuncios.length === 1 ? 'Su único anuncio está' : `Sus ${c.anuncios.length} anuncios están`} para pausar: se apaga el conjunto completo.`
        : malos.length
          ? `Se apaga${malos.length === 1 ? '' : 'n'} solo ${malos.map((a) => `«${a.nombre}»`).join(', ')}; el conjunto sigue porque tiene anuncios que funcionan.`
          : ganadores.length
            ? `Tiene un ganador (${ganadores.map((a) => `«${a.nombre}»`).join(', ')}): duplica este conjunto (una copia con su propio presupuesto) y deja el original quieto.`
            : 'Ningún anuncio para pausar: el conjunto sigue.',
      liberado: gastoDia(malos),
    };
  });
  const porCampana = new Map();
  for (const c of conjuntos) {
    const x = porCampana.get(c.campanaId) || { campana: c.campana, campanaCreada: c.campanaCreada, conjuntos: [] };
    x.conjuntos.push(c);
    porCampana.set(c.campanaId, x);
  }
  const campanas = [...porCampana.values()].map((c) => {
    const nueva = esNuevo({ campanaCreada: c.campanaCreada }, hoy);
    if (nueva) return { campana: c.campana, tipo: 'probando', razon: `Campaña nueva (${nueva.dias} día${nueva.dias === 1 ? '' : 's'}): no se toca en sus primeros 3 días.` };
    const todos = c.conjuntos.every((x) => x.tipo === 'pausar');
    return {
      campana: c.campana,
      tipo: todos ? 'pausar' : 'sigue',
      razon: todos ? 'Todos sus conjuntos están para pausar: se apaga la campaña.' : 'Tiene conjuntos que funcionan: la campaña NO se apaga, solo lo malo de adentro.',
    };
  });
  const destino = anuncios.filter((a) => a.decision.tipo === 'escalar');
  const recibe = (destino.length ? destino : anuncios.filter((a) => a.decision.tipo === 'sostener')).map((a) => a.nombre);
  const liberado = r2(conjuntos.reduce((t, c) => t + c.liberado, 0));
  return {
    anuncios,
    conjuntos,
    campanas,
    presupuesto: {
      liberadoPorDia: liberado,
      va: recibe,
      nota: liberado
        ? destino.length
          ? `Se liberan ~${liberado} por día; van a la copia del conjunto de ${recibe.map((n) => `«${n}»`).join(', ')} (el original se deja quieto).`
          : `Se liberan ~${liberado} por día; van a ${recibe.length ? recibe.map((n) => `«${n}»`).join(', ') : 'lo que sí funciona'}.`
        : 'No se libera presupuesto.',
    },
  };
}

// ---------------------------------------------------------------- lo que lee la Fábrica (2026-12-04, AG-sep)
//
// resumenParaFabrica({ cuenta, campanas, roas, cpa, umbralFatiga, pedidos, hoy, forzar })
//   Solo lectura de Meta (la misma lectura del informe, siempre con 14 días de serie, más una consulta de frecuencia de
//   7 días). En modo prueba no llama a Meta. Devuelve, por anuncio:
//   {
//     id, nombre, estado, tipo ('VIDEO', 'SHARE', … el object_type de Meta), titulo, miniatura,
//     campanaId, campana, conjuntoId, conjunto,
//     creado, conjuntoCreado, campanaCreada,          // created_time de Meta (ISO) o null
//     dias: { anuncio, conjunto, campana },           // días completos desde su creación (null sin fecha)
//     nuevo: null | { que, dias },                    // regla K2: lo nuevo no se toca sus primeros 3 días
//     frecuencia7, fatiga,                            // regla K1: fatiga = frecuencia de 7 días > umbralFatiga (2,5)
//     ventanas: { v3, v5, v14 },                      // cada una { dias, gasto, compras, ingresos, roas, cpa, ctr,
//                                                     //   impresiones, clics, vistasPagina, carritos, vistas3s, retencion3s }
//     ctrDiario: [{ fecha, ctr }],                    // los 14 días, de viejo a nuevo
//     retencion3s,                                    // % de impresiones que vieron 3 s (14 días); null si no es video
//     embudo: { vistasPagina, carritos, compras, pedidosConfirmados },   // 14 días (K9); pedidosConfirmados: null sin iComfly
//     decision: { tipo, razones, acciones, aviso3 },  // la del S.E.P con las ventanas 3/5/14 (escalar|variar|sostener|pausar|probando)
//   }
//   y además { cuenta, moneda, fecha, reglas, campanas: [{ id, nombre, creada, dias, gasto14, compras14, pedidosConfirmados }],
//   icomfly: { conectado, pedidosConfirmados }, simulado? }.
//
//   `campanas`: los ids de las campañas de ESE producto (regla K7, las elige el usuario). Vacío = toda la cuenta.
//   `pedidos` (regla K9, opcional): los pedidos confirmados de iComfly, solo lectura. Un arreglo
//   [{ fecha: 'AAAA-MM-DD', confirmados, anuncioId?, campanaId? }] o una función async ({ desde, hasta, campanas }) que lo
//   devuelve. Sin `pedidos`, iComfly cuenta como no conectado y `pedidosConfirmados` sale null (la app todavía no tiene
//   conexión con iComfly: el que la conecte la pasa aquí).
//
// VERSIÓN 2 (2026-12-04, método de Juan Diego): todo lo anterior se mantiene y se suma `version: 2`; en `reglas`:
// `modo` ('jd' | 'anterior'), `diasLectura` (2), `cpaMax` y `ventanasContexto` [3,5,14]. En modo 'jd' cada anuncio trae
// `lectura` { desde, dias, completa, faltan, fechas, cambio: { que, cuando, fuente }, v2: { gasto, compras, ingresos,
// impresiones, clics, vistasPagina, carritos, pagosIniciados, conversaciones, vistas3s, cpa, roas, ctr, cpm, cpc,
// retencion3s } }, `familias` { interaccion, intencion, problema: 'creativo'|'oferta'|'ambos'|null, razones },
// `cpaEsperado` { base, costoPagoIniciado, factor, valor, llega } y `decision` { tipo: esperando | escalar-vertical |
// renovar | revisar-oferta | bajar-50 | apagar | sostener, paso: 'a'|'b'|'c'|null, regla: 'SEP1'…'SEP11', nivel,
// razones, acciones, link, cuando: 'esta-noche'|'ya'|null, presupuestoNuevo?, sube? }; `nuevo` pasa a ser «sin los 2
// días completos desde su último cambio». Además `conjuntos` (las unidades de presupuesto: conjunto en ABO, campaña en
// CBO, con su decisión y link) y `producto` { tasaAcierto, costCap: [...], horizontal: { proponer, conjuntos: [{ avatar,
// videos, link }], texto } | null, roi: { filas, recomendacion } }. Las campañas suman presupuestoDia, estructura, pais
// y decision. `modo` ('jd' | 'anterior') manda sobre el de Ajustes. Parámetros nuevos: `producto` ({ id, nombre } para el bloque de producto) y `avatares` (los de la
// investigación, para escalar en horizontal) y `avataresUsados`.
export async function resumenParaFabrica({ cuenta, campanas = [], roas, cpa, umbralFatiga = 2.5, pedidos = null, hoy = new Date(), forzar = false, producto = null, avatares = null, avataresUsados = null, modo = null } = {}) {
  const sep = await import('./sep.js');
  const { ajustes } = await import('./sep-ajustes.js');
  const { revisarMetodo, productoDe } = await import('./sep-metodo.js');
  const { bitacoraAplicada } = await import('./sep-plan.js');
  const { cuentaSimulada } = await import('./sep-casos.js');
  const ids = [...new Set((Array.isArray(campanas) ? campanas : [campanas]).map(String).filter((c) => /^\d{1,30}$/.test(c)))];
  const inf = await sep.informe(ids.length === 1 ? { alcance: 'campana', cuenta, campana: ids[0], rango: '14d', roas, cpa, forzar, hoy, modo } : { alcance: 'cuenta', cuenta, rango: '14d', roas, cpa, forzar, hoy, modo });
  const obj = inf.reglas;
  const lista = ids.length > 1 ? inf.anuncios.filter((a) => ids.includes(String(a.campanaId))) : inf.anuncios;
  const frec7 = await sep.frecuencias7(cuenta, lista);
  const hoyIso = new Date(hoy).toISOString().slice(0, 10);
  const desde = new Date(new Date(hoy).getTime() - 14 * 86400000).toISOString().slice(0, 10);

  // iComfly (solo lectura): los pedidos confirmados de los últimos 14 días, por anuncio y por campaña si traen origen
  let peds = null;
  if (pedidos) {
    const l = typeof pedidos === 'function' ? await pedidos({ desde, hasta: hoyIso, campanas: ids }) : pedidos;
    peds = (Array.isArray(l) ? l : []).filter((p) => !p?.fecha || (String(p.fecha) >= desde && String(p.fecha) <= hoyIso));
  }
  const sumaPedidos = (f) => (peds ? peds.filter(f).reduce((t, p) => t + num(p.confirmados ?? 1), 0) : null);

  // el método de Juan Diego sobre ESTE producto (sus campañas): un solo grupo con su precio, costo y avatares
  const jd = inf.modo !== 'anterior';
  let met = null;
  if (jd) {
    const aj = ajustes();
    const casos = inf.simulado && cuenta === 'act_100200303' ? cuentaSimulada({ hoy }) : null;
    const camps = [...new Set(lista.map((a) => String(a.campanaId)))];
    const deAjustes = (producto?.id && aj.productos.find((p) => p.id === producto.id)) || casos?.productos.find((p) => camps.some((c) => p.campanas?.includes(c))) || productoDe({ id: camps[0], nombre: lista[0]?.campana }, aj);
    const p = { precio: null, costo: null, avatares: [], avataresUsados: [], ...(deAjustes || {}), id: producto?.id || deAjustes?.id || 'producto', nombre: producto?.nombre || deAjustes?.nombre || lista[0]?.campana || 'Producto', campanas: camps };
    if (Array.isArray(avatares)) p.avatares = avatares.map(String);
    if (Array.isArray(avataresUsados)) p.avataresUsados = avataresUsados.map(String);
    const entregados = peds ? peds.reduce((t, x) => t + num(x.entregados), 0) : 0;
    met = revisarMetodo(lista, {
      cpaMax: obj.cpa, aj: { ...aj, productos: [p] }, hoy, bitacora: [...bitacoraAplicada(), ...(casos?.bitacora || [])], cuenta, moneda: inf.moneda || 'USD',
      pedidosPorProducto: entregados ? { [p.id]: entregados } : null,
    });
  }
  const jdDe = new Map((met?.anuncios || []).map((a) => [a.id, a]));

  const anuncios = lista.map((a) => {
    const v = ventanas(a.serie);
    const f7 = frec7[a.id] ?? null;
    const d = decidirVentanas({ ...a, frecuencia: f7 ?? a.frecuencia }, obj, { hoy });
    const ctrDiario = (a.serie || []).slice(-14).map((x) => ({ fecha: x.fecha, ctr: num(x.impresiones) ? r2((num(x.clics) / num(x.impresiones)) * 100) : 0 }));
    return {
      id: a.id,
      nombre: a.nombre,
      estado: a.estado || null,
      tipo: a.tipo || null,
      titulo: a.titulo || null,
      miniatura: a.miniatura || null,
      campanaId: a.campanaId || null,
      campana: a.campana || null,
      conjuntoId: a.conjuntoId || null,
      conjunto: a.conjunto || null,
      creado: a.creado || null,
      conjuntoCreado: a.conjuntoCreado || null,
      campanaCreada: a.campanaCreada || null,
      dias: { anuncio: diasDesde(a.creado, hoy), conjunto: diasDesde(a.conjuntoCreado, hoy), campana: diasDesde(a.campanaCreada, hoy) },
      nuevo: jd ? (jdDe.get(a.id)?.lectura?.completa ? null : { que: jdDe.get(a.id)?.lectura?.cambio?.que === 'creado' ? 'el anuncio' : 'el último cambio', dias: diasDesde(jdDe.get(a.id)?.lectura?.cambio?.cuando, hoy) ?? 0, faltan: jdDe.get(a.id)?.lectura?.faltan ?? null }) : esNuevo(a, hoy),
      frecuencia7: f7,
      fatiga: f7 !== null && f7 > umbralFatiga,
      ventanas: v,
      ctrDiario,
      retencion3s: v.v14.retencion3s,
      embudo: { vistasPagina: v.v14.vistasPagina, carritos: v.v14.carritos, compras: v.v14.compras, pedidosConfirmados: sumaPedidos((p) => String(p.anuncioId || '') === String(a.id)) },
      decision: jd ? jdDecision(jdDe.get(a.id)?.decision) : { tipo: d.tipo, razones: d.razones, acciones: d.acciones, aviso3: d.aviso3 },
      ...(jd ? { lectura: jdDe.get(a.id)?.lectura || null, familias: jdDe.get(a.id)?.familias || null, cpaEsperado: jdDe.get(a.id)?.cpaEsperado || null } : {}),
    };
  });

  const porCampana = new Map();
  for (const a of anuncios) {
    const k = a.campanaId || a.campana;
    const x = porCampana.get(k) || { id: a.campanaId, nombre: a.campana, creada: a.campanaCreada, dias: a.dias.campana, gasto14: 0, compras14: 0 };
    x.gasto14 = r2(x.gasto14 + a.ventanas.v14.gasto);
    x.compras14 += a.ventanas.v14.compras;
    porCampana.set(k, x);
  }
  const campanasRes = [...porCampana.values()].map((c) => {
    const m = met?.campanas.find((x) => String(x.id) === String(c.id));
    return { ...c, pedidosConfirmados: sumaPedidos((p) => String(p.campanaId || '') === String(c.id)), ...(m ? { presupuestoDia: m.presupuestoDia, estructura: m.estructura, pais: m.pais, link: m.link, decision: jdDecision(m.decision) } : {}) };
  });
  const prod = met?.productos?.[0] || null;

  return {
    cuenta,
    moneda: inf.moneda,
    fecha: inf.fecha,
    version: 2,
    reglas: { roas: obj.roas, cpa: obj.cpa, cpaMax: obj.cpa, umbralFatiga, ventanas: [3, 5, 14], ventanasContexto: [3, 5, 14], diasNuevo: 3, modo: jd ? 'jd' : 'anterior', diasLectura: jd ? ajustesDias(met) : null },
    campanas: campanasRes,
    icomfly: { conectado: Boolean(peds), pedidosConfirmados: sumaPedidos(() => true) },
    anuncios,
    ...(jd ? {
      conjuntos: met.conjuntos.map((u) => ({ nivel: u.nivel, id: u.id, nombre: u.nombre, campanaId: u.campanaId, presupuestoDia: u.presupuestoDia, pais: u.pais, anuncios: u.anuncios, lectura: u.lectura, familias: u.familias, cpaEsperado: u.cpaEsperado, link: u.link, decision: jdDecision(u.decision) })),
      producto: prod ? { id: prod.id, nombre: prod.nombre, tasaAcierto: prod.tasaAcierto, costCap: prod.costCap, horizontal: prod.horizontal, roi: met.roi } : null,
      avisos: met.avisos,
      seguimiento: met.seguimiento,
    } : {}),
    ...(inf.simulado ? { simulado: true } : {}),
  };
}

/** La decisión del método, solo con lo que usa la Fábrica. */
function jdDecision(d) {
  if (!d) return null;
  return { tipo: d.tipo, paso: d.paso ?? null, regla: d.regla, nivel: d.nivel || null, razones: d.razones, acciones: d.acciones, link: d.link || null, cuando: d.cuando ?? null, ...(d.presupuestoNuevo !== undefined ? { presupuestoNuevo: d.presupuestoNuevo } : {}), ...(d.sube !== undefined ? { sube: d.sube } : {}), ...(d.problema !== undefined ? { problema: d.problema } : {}) };
}
const ajustesDias = (met) => met?.conjuntos?.[0]?.lectura?.dias ?? 2;

export const _paraPruebas = { ventana };
