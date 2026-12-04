// S.E.P · EL MÉTODO DE JUAN DIEGO LIBREROS (2026-12-04, AG-sep; pedido de Kaleth del 2026-12-04, reglas SEP1 a SEP11).
// Reemplaza a las reglas del 2026-12-02, que quedan como «Modo anterior» (sep-ajustes.js › modo). Solo recomienda:
// Meta se lee y Kaleth aplica cada cambio a mano (con el link a Meta); lo que marque «Lo apliqué» queda en la bitácora.
//
//   SEP1  Lectura: el promedio de los 2 días completos desde el último cambio (nunca un día suelto). Sin esos 2 días:
//         «esperando». Se revisa de abajo arriba: anuncio → conjunto → campaña. 3/5/14 días quedan solo de contexto.
//   SEP2  Escalar vertical: CPA de 2 días ≥ 20 % bajo el máximo → +50 % (≥ 40 % bajo → +100 %); con presupuesto de más
//         de US$200/día → +25-30 %. Cada 2 días, a medianoche (00:00-05:00). Es normal que el CPA suba ~10 %.
//   SEP3  Escalar horizontal: un conjunto nuevo por cada avatar de la investigación no usado, con 3 videos nuevos.
//   SEP4  Empeora: a) renovar creativos → b) a los 2 días sin mejorar, bajar 50 % → c) 2 días más, apagar.
//   SEP5  Regla del tercio: CPA esperado = costo por pago iniciado × 3 (× 4 en países baratos). Pasa el máximo → 4b.
//   SEP6  Dos familias: interacción (CPM, CTR, CPC, retención 3 s) e intención (pagos iniciados, carritos, WhatsApp).
//   SEP7  Cost cap: 7 días estables → CBO con un conjunto, ganadores con el mismo post ID, puja = CPA promedio + 20 %.
//   SEP8  Estructura por país: Colombia ABO (una campaña por producto); Centroamérica CBO con muchos productos.
//   SEP9  Presupuesto por ROI = utilidad ÷ (inversión en producto + pauta), por producto, país y canal.
//   SEP10 Tasa de acierto: % de anuncios que llegan a ganador en 30 días; < 10 % = el problema es el creativo.
//   SEP11 Trazabilidad: lo aplicado queda en la bitácora y a los 2 días se dice qué pasó.
//
// Funciones puras (sin Meta, sin archivos): las prueba app/herramientas/probar-sep-metodo.mjs (con la tabla de casos).
//   lectura2(serie, { desde, dias, hoy })                         -> { desde, dias, completa, faltan, v2 }
//   cpaEsperado(v2, { pais, cpaMax, aj })                          -> { costoPagoIniciado, factor, valor, llega, base }
//   diagnosticoFamilias(v2, { cpaMax, esperado, cpcCuenta, aj })   -> { interaccion, intencion, problema, razones }
//   decidirUnidad(u, ctx)                                          -> la decisión de un conjunto (ABO) o campaña (CBO)
//   revisarMetodo(anuncios, ctx)                                   -> { anuncios, conjuntos, campanas, productos, avisos, seguimiento, cuantos }
//   seguimiento(entrada, lecturaActual, ctx)                       -> qué pasó con algo que aplicaste
//   tasaAcierto(anuncios, ctx) · propuestaCostCap(serie, …) · revisarEstructura(campanas, aj) · roiPorProducto(…)
//   escalarHorizontal({ producto, avatares, usados, aj })

const num = (v) => (Number.isFinite(Number(v)) ? Number(v) : 0);
const r2 = (n) => Math.round(n * 100) / 100;
const pct = (n) => `${Math.round(n)} %`;

/** La fecha local AAAA-MM-DD de un momento (la del computador del usuario). */
export function fechaLocal(d = new Date()) {
  const x = new Date(d);
  if (!Number.isFinite(x.getTime())) return null;
  return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`;
}
const diasEntre = (a, b) => Math.round((Date.parse(`${b}T12:00:00`) - Date.parse(`${a}T12:00:00`)) / 86400000);

const SUMAS = ['gasto', 'compras', 'ingresos', 'impresiones', 'clics', 'vistasPagina', 'carritos', 'pagosIniciados', 'conversaciones'];

/** Suma días de una serie y saca las métricas de las dos familias. */
export function sumar(dias) {
  const o = {};
  for (const k of SUMAS) o[k] = r2(dias.reduce((t, x) => t + num(x[k]), 0));
  const esVideo = dias.some((x) => x.vistas3s !== undefined && x.vistas3s !== null);
  o.vistas3s = esVideo ? dias.reduce((t, x) => t + num(x.vistas3s), 0) : null;
  o.cpa = o.compras ? r2(o.gasto / o.compras) : null;
  o.roas = o.gasto ? r2(o.ingresos / o.gasto) : 0;
  o.ctr = o.impresiones ? r2((o.clics / o.impresiones) * 100) : 0;
  o.cpm = o.impresiones ? r2((o.gasto / o.impresiones) * 1000) : 0;
  o.cpc = o.clics ? r2(o.gasto / o.clics) : null;
  o.retencion3s = esVideo && o.impresiones ? r2((o.vistas3s / o.impresiones) * 100) : null;
  return o;
}

/** Junta varias series diarias en una (la de un conjunto o una campaña), por fecha. */
export function juntarSeries(series) {
  const por = new Map();
  for (const s of series) for (const d of s || []) {
    const x = por.get(d.fecha) || { fecha: d.fecha };
    for (const k of SUMAS) x[k] = num(x[k]) + num(d[k]);
    if (d.vistas3s !== undefined && d.vistas3s !== null) x.vistas3s = num(x.vistas3s) + num(d.vistas3s);
    por.set(d.fecha, x);
  }
  return [...por.values()].sort((a, b) => a.fecha.localeCompare(b.fecha));
}

/**
 * SEP1: la lectura. Los días COMPLETOS después del último cambio (el día del cambio no cuenta, ni el de hoy, que no
 * ha terminado); de esos, los últimos `dias` (2). Sin 2 días completos todavía: `completa: false`.
 */
export function lectura2(serie, { desde = null, dias = 2, hoy = new Date() } = {}) {
  const hoyL = fechaLocal(hoy);
  const desdeL = desde ? (/^\d{4}-\d{2}-\d{2}$/.test(String(desde)) ? String(desde) : fechaLocal(desde)) : null;
  const validos = (serie || []).filter((d) => d.fecha < hoyL && (!desdeL || d.fecha > desdeL));
  const usados = validos.slice(-dias);
  const completa = usados.length >= dias;
  return { desde: desdeL, dias, completa, faltan: completa ? 0 : dias - usados.length, fechas: usados.map((d) => d.fecha), v2: sumar(usados) };
}

/** El factor de la regla del tercio según el país (× 3, o × 4 en los países baratos). */
const factorDe = (pais, aj) => (pais && aj.tercio.paisesBaratos.includes(String(pais).toUpperCase()) ? aj.tercio.factorBarato : aj.tercio.factor);

/**
 * SEP5: regla del tercio. CPA esperado = costo por pago iniciado × 3 (× 4 en países baratos). Si no hay pagos
 * iniciados pero sí conversaciones de WhatsApp, usa el costo por conversación × `factorConversaciones`.
 */
export function cpaEsperado(v2, { pais = null, cpaMax = null, aj }) {
  const factor = factorDe(pais, aj);
  if (num(v2.pagosIniciados) > 0) {
    const costo = r2(v2.gasto / v2.pagosIniciados);
    const valor = r2(costo * factor);
    return { base: 'pagos iniciados', costoPagoIniciado: costo, factor, valor, llega: cpaMax ? valor <= cpaMax : null };
  }
  if (num(v2.conversaciones) > 0) {
    const costo = r2(v2.gasto / v2.conversaciones);
    const valor = r2(costo * aj.tercio.factorConversaciones);
    return { base: 'conversaciones de WhatsApp', costoPagoIniciado: costo, factor: aj.tercio.factorConversaciones, valor, llega: cpaMax ? valor <= cpaMax : null };
  }
  return { base: null, costoPagoIniciado: null, factor, valor: null, llega: cpaMax && num(v2.gasto) >= cpaMax ? false : null };
}

/**
 * SEP6: las dos familias. Interacción mala = CTR bajo 1 %, retención 3 s bajo 25 % o CPC 1,5 veces el de la cuenta.
 * Intención buena = el CPA esperado (tercio) o el CPA real queda en tu máximo.
 */
export function diagnosticoFamilias(v2, { cpaMax = null, esperado = null, cpcCuenta = null, aj }) {
  const f = aj.familias;
  const razones = [];
  let interaccion = 'sin-datos';
  if (num(v2.impresiones) >= f.impresionesMin) {
    const malas = [];
    if (v2.ctr < f.ctrMin) malas.push(`CTR ${v2.ctr} % (bajo ${f.ctrMin} %)`);
    if (v2.retencion3s !== null && v2.retencion3s < f.retencionMin) malas.push(`retención de 3 s ${v2.retencion3s} % (bajo ${f.retencionMin} %)`);
    if (cpcCuenta && v2.cpc !== null && v2.cpc > cpcCuenta * f.cpcVeces) malas.push(`CPC ${v2.cpc} (${r2(v2.cpc / cpcCuenta)} veces el de tu cuenta)`);
    interaccion = malas.length ? 'mala' : 'buena';
    razones.push(malas.length ? `Interacción mala: ${malas.join(', ')}.` : `Interacción buena: CTR ${v2.ctr} %${v2.retencion3s !== null ? `, retención de 3 s ${v2.retencion3s} %` : ''}, CPM ${v2.cpm}.`);
  }
  let intencion = 'sin-datos';
  if (cpaMax) {
    // la intención se mide con los pagos iniciados (regla del tercio); sin ellos, con las compras
    if (esperado?.valor !== null && esperado?.valor !== undefined) {
      intencion = esperado.llega ? 'buena' : 'mala';
      razones.push(`Intención ${intencion}: ${num(v2.pagosIniciados) ? `${v2.pagosIniciados} pagos iniciados` : `${v2.conversaciones} conversaciones`}, ${v2.carritos} carritos; CPA esperado ${esperado.valor}.`);
    } else if (num(v2.compras) > 0) {
      intencion = v2.cpa <= cpaMax ? 'buena' : 'mala';
      razones.push(`Intención ${intencion}: ${v2.compras} compras a CPA ${v2.cpa}.`);
    } else if (num(v2.gasto) >= cpaMax) {
      intencion = 'mala';
      razones.push(`Intención mala: gastó ${v2.gasto} sin pagos iniciados ni conversaciones.`);
    }
  }
  const problema = interaccion === 'mala' && intencion === 'buena' ? 'creativo' : interaccion === 'buena' && intencion === 'mala' ? 'oferta' : interaccion === 'mala' && intencion === 'mala' ? 'ambos' : null;
  return { interaccion, intencion, problema, razones };
}

/** El link a Meta (Ads Manager) del anuncio, conjunto o campaña, con las columnas de Ajustes. */
export function linkMeta(nivel, id, cuenta, aj) {
  if (!id) return null;
  const tramo = { anuncio: ['ads', 'ad'], conjunto: ['adsets', 'adset'], campana: ['campaigns', 'campaign'] }[nivel] || ['ads', 'ad'];
  const act = String(cuenta || '').replace(/^act_/, '');
  const q = new URLSearchParams({ ...(act ? { act } : {}), [`selected_${tramo[1]}_ids`]: String(id) });
  return `https://adsmanager.facebook.com/adsmanager/manage/${tramo[0]}?${q}${aj.columnasMeta ? `&${aj.columnasMeta}` : ''}`;
}

const NOMBRE_NIVEL = { anuncio: 'este anuncio', conjunto: 'este conjunto', campana: 'esta campaña' };

/** El tope de presupuesto diario desde el que solo se sube 25-30 % (en la moneda de la cuenta). */
const tramoDe = (moneda, aj) => aj.escalar.tramo[moneda] ?? aj.escalar.tramo.USD ?? 200;

/**
 * La decisión de UNA unidad de presupuesto: el conjunto (ABO) o la campaña (CBO).
 *   u = { nivel, id, nombre, cuenta, moneda, presupuestoDia, pais, serie, cambio: { que, cuando, fuente }, cadena: [{ tipo, cuando }] }
 *   ctx = { cpaMax, aj, hoy, cpcCuenta }
 */
export function decidirUnidad(u, { cpaMax, aj, hoy = new Date(), cpcCuenta = null }) {
  const lec = lectura2(u.serie, { desde: u.cambio?.cuando, dias: aj.diasLectura, hoy });
  const v = lec.v2;
  const esperado = cpaEsperado(v, { pais: u.pais, cpaMax, aj });
  const familias = diagnosticoFamilias(v, { cpaMax, esperado, cpcCuenta, aj });
  const link = linkMeta(u.nivel, u.id, u.cuenta, aj);
  const razones = [];
  const base = { lectura: { ...lec, cambio: u.cambio || null }, cpaEsperado: esperado, familias, link, presupuestoDia: u.presupuestoDia ?? null };
  const res = (tipo, regla, acciones, extra = {}) => ({ ...base, decision: { tipo, regla, paso: null, cuando: null, razones, acciones, link, nivel: u.nivel, ...extra } });
  const cambioTxt = u.cambio?.cuando ? `${u.cambio.que === 'creado' ? 'se creó' : 'su último cambio'} (${lec.desde}${u.cambio.fuente === 'bitacora' ? ', según tu bitácora' : ''})` : 'el comienzo de los datos';

  if (!cpaMax) {
    razones.push('Falta tu CPA máximo: el método decide con él. Escríbelo arriba.');
    return res('sostener', 'SEP1', ['Escribe tu CPA máximo para que el S.E.P pueda decidir.']);
  }
  // SEP1: sin 2 días completos desde el último cambio, no se decide
  if (!lec.completa) {
    razones.push(`Esperando lectura: faltan ${lec.faltan} día${lec.faltan === 1 ? '' : 's'} completo${lec.faltan === 1 ? '' : 's'} desde ${cambioTxt}. Se decide con el promedio de ${aj.diasLectura} días, nunca con uno solo.`);
    return res('esperando', 'SEP1', [`No toques ${NOMBRE_NIVEL[u.nivel]} hasta tener ${aj.diasLectura} días completos de lectura.`]);
  }
  razones.push(`Lectura de ${aj.diasLectura} días desde ${cambioTxt}: gasto ${v.gasto}, ${v.compras} compra${v.compras === 1 ? '' : 's'}${v.cpa !== null ? `, CPA ${v.cpa}` : ''} (tu máximo: ${cpaMax}).`);

  const ultimo = (u.cadena || []).at(-1)?.tipo || null; // el último paso de la cadena que aplicaste (SEP4)
  // la regla del tercio mira lo NUEVO: la primera lectura de un conjunto o campaña recién creado, con pocas compras
  const pocasCompras = u.cambio?.que === 'creado' && v.compras < aj.tercio.comprasParaUsarla;
  const malo = v.compras > 0 ? v.cpa > cpaMax : v.gasto >= cpaMax;

  // SEP5: regla del tercio (lo nuevo, con pocas compras todavía): si el esperado pasa el máximo, no va a llegar → 4b
  if (pocasCompras && esperado.valor !== null && esperado.llega === false) {
    razones.push(`Regla del tercio: costo por ${esperado.base === 'pagos iniciados' ? 'pago iniciado' : 'conversación'} ${esperado.costoPagoIniciado} × ${esperado.factor} = CPA esperado ${esperado.valor}, sobre tu máximo (${cpaMax}): no va a llegar.`);
    razones.push(...familias.razones);
    if (ultimo === 'bajar-50') return pasoApagar(u, res, razones);
    return pasoBajar(u, res, razones, aj, 'SEP5');
  }

  if (malo) {
    razones.push(v.compras ? `CPA de ${aj.diasLectura} días ${v.cpa}, sobre tu máximo (${cpaMax}).` : `Gastó ${v.gasto} (más que tu CPA máximo) sin compras.`);
    razones.push(...familias.razones);
    // SEP4: la cadena. Un día malo suelto nunca apaga: siempre va primero renovar.
    if (ultimo === 'bajar-50') return pasoApagar(u, res, razones);
    if (ultimo === 'renovar' || ultimo === 'revisar-oferta') return pasoBajar(u, res, razones, aj, 'SEP4');
    if (familias.problema === 'oferta') {
      razones.push('Los anuncios llaman la atención pero la gente no compra: el problema es la oferta, no el creativo.');
      return res('revisar-oferta', 'SEP6', ['Revisa la landing, el combo o el precio (no hace falta gastar en creativos).', `Si en ${aj.diasLectura} días no mejora, el siguiente paso es bajar ${aj.empeora.bajar} % el presupuesto.`], { paso: 'a', problema: 'oferta' });
    }
    return res('renovar', familias.problema === 'creativo' ? 'SEP6' : 'SEP4', [
      'a) Renueva los creativos: pídelos a la Fábrica, o abre 2 conjuntos nuevos con 3 videos nuevos cada uno.',
      `Si en ${aj.diasLectura} días no mejora, el paso b es bajar ${aj.empeora.bajar} % el presupuesto. No apagues por un mal día suelto.`,
    ], { paso: 'a', problema: familias.problema });
  }

  // SEP2: escalar vertical
  const umbral = cpaMax * (1 - aj.escalar.bajoMaximo / 100);
  if (v.compras > 0 && v.cpa <= umbral) {
    const muy = v.cpa <= cpaMax * (1 - aj.escalar.muyBajo / 100);
    const tope = tramoDe(u.moneda, aj);
    const enTramo = num(u.presupuestoDia) > tope;
    const [desde, hasta] = enTramo ? [aj.escalar.subeTramoMin, aj.escalar.subeTramoMax] : muy ? [aj.escalar.subeMuyBajo, aj.escalar.subeMuyBajo] : [aj.escalar.sube, aj.escalar.sube];
    const bajo = Math.round((1 - v.cpa / cpaMax) * 100);
    razones.push(`CPA ${pct(bajo)} bajo tu máximo${muy ? ' (muy por debajo)' : ''}: se puede subir.`);
    if (enTramo) razones.push(`Ya gasta más de ${tope} por día: desde ahí solo se sube ${desde}-${hasta} %.`);
    const nuevo = u.presupuestoDia ? (desde === hasta ? r2(u.presupuestoDia * (1 + desde / 100)) : [r2(u.presupuestoDia * (1 + desde / 100)), r2(u.presupuestoDia * (1 + hasta / 100))]) : null;
    const nuevoTxt = nuevo === null ? '' : Array.isArray(nuevo) ? ` (de ${u.presupuestoDia} a ${nuevo[0]}-${nuevo[1]} por día)` : ` (de ${u.presupuestoDia} a ${nuevo} por día)`;
    return res('escalar-vertical', 'SEP2', [
      `Sube ${desde === hasta ? `${desde} %` : `${desde}-${hasta} %`} el presupuesto de ${NOMBRE_NIVEL[u.nivel]}${nuevoTxt} esta noche, entre las ${String(aj.escalar.horaDesde).padStart(2, '0')}:00 y las ${String(aj.escalar.horaHasta).padStart(2, '0')}:00. Nunca durante el día.`,
      `Es normal que el CPA suba ~${aj.escalar.subidaNormalCpa} % en cada subida.`,
      `La próxima subida, en ${aj.diasLectura} días si sigue igual.`,
    ], { cuando: 'esta-noche', sube: desde === hasta ? desde : [desde, hasta], presupuestoNuevo: nuevo });
  }

  razones.push(`En tu máximo, pero no ${aj.escalar.bajoMaximo} % por debajo: todavía no se sube.`);
  return res('sostener', 'SEP1', ['Déjalo igual y vuelve a mirarlo en 2 días.']);
}

function pasoBajar(u, res, razones, aj, regla) {
  const nuevo = u.presupuestoDia ? r2(u.presupuestoDia * (1 - aj.empeora.bajar / 100)) : null;
  return res('bajar-50', regla, [
    `b) Baja ${aj.empeora.bajar} % el presupuesto de ${NOMBRE_NIVEL[u.nivel]}${nuevo !== null ? ` (de ${u.presupuestoDia} a ${nuevo} por día)` : ''}.`,
    `Si en ${aj.diasLectura} días sigue mal, el paso c es apagarlo.`,
  ], { paso: 'b', presupuestoNuevo: nuevo, cuando: 'ya' });
}
function pasoApagar(u, res, razones) {
  razones.push('Ya renovaste y bajaste el presupuesto, y sigue mal.');
  return res('apagar', 'SEP4', [`c) Apaga ${NOMBRE_NIVEL[u.nivel]}. Su presupuesto pasa a lo que sí funciona.`], { paso: 'c', cuando: 'ya' });
}

/** SEP11: qué pasó con algo que aplicaste, a los 2 días. */
export function seguimiento(entrada, lec, { aj, cpaMax = null }) {
  const ap = entrada.aplicado || {};
  if (!lec?.completa) return { listo: false, texto: `Esperando ${aj.diasLectura} días completos para ver qué pasó.` };
  const antes = ap.antes?.cpa ?? null;
  const ahora = lec.v2.cpa;
  if (antes === null || ahora === null) return { listo: true, texto: ahora === null ? `Desde que lo aplicaste: gasto ${lec.v2.gasto} sin compras. Revísalo.` : `Desde que lo aplicaste: CPA ${ahora}.`, cpaAntes: antes, cpaAhora: ahora };
  const subio = r2(((ahora - antes) / antes) * 100);
  const prefijo = `${{ 'escalar-vertical': `Subiste ${ap.sube ? (Array.isArray(ap.sube) ? `${ap.sube[0]}-${ap.sube[1]}` : ap.sube) : ''} %`, 'bajar-50': 'Bajaste el presupuesto', renovar: 'Renovaste los creativos', apagar: 'Lo apagaste', 'revisar-oferta': 'Revisaste la oferta' }[ap.tipo] || 'Aplicaste el cambio'} → el CPA pasó de ${antes} a ${ahora}`;
  let texto;
  let tono;
  if (ap.tipo === 'escalar-vertical') {
    if (subio > aj.seguimiento.tolerancia || (cpaMax && ahora > cpaMax)) {
      texto = `${prefijo} (${subio > 0 ? '+' : ''}${subio} %). Subió más de lo normal: vuelve al presupuesto anterior o sube creativos nuevos.`;
      tono = 'mal';
    } else {
      texto = `${prefijo} (${subio > 0 ? '+' : ''}${subio} %). Normal: sigue con el método.`;
      tono = 'bien';
    }
  } else if (ahora < antes) {
    texto = `${prefijo}: mejoró.`;
    tono = 'bien';
  } else {
    texto = `${prefijo}: no mejoró. Toca el siguiente paso.`;
    tono = 'mal';
  }
  return { listo: true, texto, tono, cpaAntes: antes, cpaAhora: ahora, cambio: subio };
}

/** SEP7: ¿la serie lleva N días estables? Cada día con compras, CPA dentro de ± tolerancia del promedio y bajo el máximo. */
export function propuestaCostCap(serie, { cpaMax, aj, hoy = new Date(), postIds = [], pais = null, producto = null }) {
  const c = aj.costCap;
  const hoyL = fechaLocal(hoy);
  const dias = (serie || []).filter((d) => d.fecha < hoyL).slice(-c.diasEstables);
  if (!cpaMax || dias.length < c.diasEstables || dias.some((d) => !num(d.compras))) return { proponer: false };
  const tot = sumar(dias);
  const prom = tot.cpa;
  const estables = dias.every((d) => Math.abs(num(d.gasto) / num(d.compras) - prom) <= prom * (c.tolerancia / 100));
  if (!estables || prom > cpaMax) return { proponer: false, cpaPromedio: prom };
  return {
    proponer: true,
    regla: 'SEP7',
    cpaPromedio: prom,
    puja: r2(prom * (1 + c.puja / 100)),
    postIds: [...new Set(postIds.filter(Boolean))],
    pais,
    texto: `${producto ? `«${producto}»` : 'Este producto'} lleva ${c.diasEstables} días estables (CPA promedio ${prom}). Crea una campaña CBO de costo por resultado (cost cap) con un solo conjunto, todos los ganadores con el mismo post ID y puja ${r2(prom * (1 + c.puja / 100))} (CPA promedio + ${c.puja} %). Una por producto${pais ? ` y por país (${pais})` : ' y por país'}.`,
  };
}

/** SEP8: avisos de estructura por país. */
export function revisarEstructura(campanas, aj) {
  const avisos = [];
  for (const c of campanas) {
    const pais = c.pais ? String(c.pais).toUpperCase() : null;
    if (!pais || !c.estructura) continue;
    if (aj.estructura.abo.includes(pais) && c.estructura !== 'ABO') avisos.push({ regla: 'SEP8', campanaId: c.id, campana: c.nombre, texto: `«${c.nombre}» (${pais}) es ${c.estructura}: en un mercado grande como este va ABO, una campaña por producto (consolida, no dupliques).` });
    if (aj.estructura.cbo.includes(pais) && c.estructura !== 'CBO') avisos.push({ regla: 'SEP8', campanaId: c.id, campana: c.nombre, texto: `«${c.nombre}» (${pais}) es ${c.estructura}: en Centroamérica va CBO con muchos productos.` });
  }
  return avisos;
}

const digitos = (n) => String(n || '').replace(/\D/g, '');
/**
 * El canal de un anuncio (SEP9; reglas de Ajustes). Primero el número de WhatsApp al que lleva (`anuncio.whatsapp`):
 * +573229624139 → LucidBot, +573118978582 → iComfly (se comparan solo los dígitos; sirve con o sin +57). Si no, el nombre
 * de la campaña: «LUCID» → LucidBot, «ICOMFLY» → iComfly. Lo demás → web. Acepta el anuncio o solo el nombre de la campaña.
 */
export function canalDe(campana, aj) {
  const tel = digitos(typeof campana === 'object' && campana ? campana.whatsapp : '');
  if (tel) {
    for (const r of aj.canales?.numeros || []) {
      const n = digitos(r.numero);
      if (n && (tel === n || (tel.length >= 7 && (n.endsWith(tel) || tel.endsWith(n))))) return r.canal;
    }
  }
  const nombre = String(typeof campana === 'object' && campana ? campana.campana || '' : campana || '').toUpperCase();
  for (const r of aj.canales?.reglas || []) if (r.contiene && nombre.includes(String(r.contiene).toUpperCase())) return r.canal;
  return aj.canales?.otro || 'web';
}

/**
 * SEP9: el ROI de cada producto (por país y canal) = utilidad ÷ (inversión en producto + pauta).
 *   utilidad = ventas × (precio − costo) − pauta; inversión = ventas × costo + pauta.
 *   `pedidosPorProducto` (opcional, iComfly): { [productoId]: pedidos entregados } reemplaza las compras de Meta.
 */
export function roiPorProducto(grupos, { aj, pedidosPorProducto = null }) {
  const filas = [];
  for (const g of grupos) {
    const p = g.producto;
    if (!p || p.precio === null || p.costo === null) {
      if (p) filas.push({ producto: p.nombre, falta: 'precio o costo', regla: 'SEP9' });
      continue;
    }
    const por = new Map();
    for (const a of g.anuncios) {
      const canal = canalDe(a, aj);
      const k = `${a.pais || '—'}|${canal}`;
      const x = por.get(k) || { pais: a.pais || null, canal, ventas: 0, pauta: 0 };
      x.ventas += num(a.compras);
      x.pauta += num(a.gasto);
      por.set(k, x);
    }
    const entregados = pedidosPorProducto?.[p.id];
    for (const x of por.values()) {
      const ventas = entregados !== undefined && por.size === 1 ? num(entregados) : x.ventas;
      const utilidad = r2(ventas * (p.precio - p.costo) - x.pauta);
      const inversion = r2(ventas * p.costo + x.pauta);
      filas.push({ producto: p.nombre, productoId: p.id, pais: x.pais, canal: x.canal, ventas, pauta: r2(x.pauta), cpa: ventas ? r2(x.pauta / ventas) : null, utilidad, inversion, roi: inversion ? r2(utilidad / inversion) : null, fuente: entregados !== undefined && por.size === 1 ? 'iComfly (entregados)' : 'Meta (compras)', regla: 'SEP9' });
    }
  }
  const conRoi = filas.filter((f) => f.roi !== null && f.roi !== undefined).sort((a, b) => b.roi - a.roi);
  let recomendacion = null;
  if (conRoi.length >= 2) {
    const [mejor] = conRoi;
    const masBarato = [...conRoi].sort((a, b) => (a.cpa ?? 1e9) - (b.cpa ?? 1e9))[0];
    recomendacion = mejor === masBarato
      ? `Más presupuesto a «${mejor.producto}»: tiene el mejor ROI (${mejor.roi}) y el CPA más barato.`
      : `Más presupuesto a «${mejor.producto}» (ROI ${mejor.roi}), aunque su CPA (${mejor.cpa}) sea más caro que el de «${masBarato.producto}» (CPA ${masBarato.cpa}, ROI ${masBarato.roi}). Manda la utilidad, no el CPA.`;
  }
  return { filas, recomendacion };
}

/** SEP10: % de anuncios que llegan a ganador en sus primeros 30 días. */
export function tasaAcierto(anuncios, { cpaMax, aj, hoy = new Date() }) {
  const a = aj.acierto;
  if (!cpaMax || !anuncios.length) return null;
  let ganadores = 0;
  for (const x of anuncios) {
    const inicio = x.creado ? fechaLocal(x.creado) : (x.serie || [])[0]?.fecha;
    const dias = (x.serie || []).filter((d) => !inicio || diasEntre(inicio, d.fecha) < a.dias);
    const t = sumar(dias);
    if (t.compras >= a.comprasMin && t.cpa <= cpaMax) ganadores++;
  }
  const porcentaje = r2((ganadores / anuncios.length) * 100);
  const alerta = anuncios.length >= a.anunciosMin && porcentaje < a.alerta;
  return { anuncios: anuncios.length, ganadores, porcentaje, alerta, regla: 'SEP10', texto: alerta ? `Solo ${ganadores} de ${anuncios.length} anuncios (${porcentaje} %) llegaron a ganador en ${a.dias} días: el problema es el creativo. Pide creativos nuevos a la Fábrica.` : `${ganadores} de ${anuncios.length} anuncios (${porcentaje} %) llegaron a ganador en ${a.dias} días.` };
}

/** SEP3: un conjunto nuevo por avatar no usado, con 3 videos nuevos. */
export function escalarHorizontal({ producto, productoId = null, avatares = [], usados = [], aj }) {
  const libres = avatares.filter((x) => !usados.includes(x));
  if (!avatares.length) return { proponer: false, falta: 'avatares de la investigación', texto: `Para escalar en horizontal hacen falta los avatares de la investigación${producto ? ` de «${producto}»` : ''} (ponlos en Ajustes del S.E.P o haz la investigación).` };
  if (!libres.length) return { proponer: false, texto: 'Ya usaste todos los avatares de la investigación.' };
  const n = aj.horizontal.videosPorConjunto;
  return {
    proponer: true,
    regla: 'SEP3',
    conjuntos: libres.map((avatar) => ({ avatar, videos: n, link: `#/fabrica?${new URLSearchParams({ ...(productoId ? { producto: productoId } : {}), pedido: 'horizontal', avatar })}` })),
    texto: `Abre ${libres.length} conjunto${libres.length === 1 ? '' : 's'} nuevo${libres.length === 1 ? '' : 's'}, uno por público (${libres.map((x) => `«${x}»`).join(', ')}), con ${n} videos nuevos cada uno y segmentación amplia. Un conjunto nunca mezcla públicos; dentro sí van TOFU, MOFU y BOFU.`,
  };
}

/** El producto (de Ajustes) de una campaña: por su id o porque su nombre contiene el del producto. */
export function productoDe(campana, aj) {
  const id = String(campana?.id || '');
  const nombre = String(campana?.nombre || '').toLowerCase();
  return aj.productos.find((p) => p.campanas.includes(id)) || aj.productos.find((p) => p.nombre && nombre.includes(p.nombre.toLowerCase())) || null;
}

/**
 * La revisión completa con el método, de abajo arriba. `anuncios` como los trae `sep.js` (con su serie diaria y los
 * datos de su conjunto y campaña). ctx = { cpaMax, aj, hoy, bitacora: [entradas con `aplicado`], cuenta, moneda, pedidosPorProducto }
 */
export function revisarMetodo(anuncios, ctx) {
  const { cpaMax, aj, hoy = new Date(), bitacora = [] } = ctx;
  const aplicadas = bitacora.filter((b) => b.aplicado?.entidadId);
  const hoyL = fechaLocal(hoy);
  const ultimaDe = (id) => aplicadas.filter((b) => String(b.aplicado.entidadId) === String(id)).sort((a, b) => a.fecha.localeCompare(b.fecha)).at(-1) || null;
  const cadenaDe = (id) => aplicadas
    .filter((b) => String(b.aplicado.entidadId) === String(id) && ['renovar', 'revisar-oferta', 'bajar-50'].includes(b.aplicado.tipo) && diasEntre(fechaLocal(b.fecha), hoyL) <= aj.empeora.diasCadena)
    .sort((a, b) => a.fecha.localeCompare(b.fecha))
    .map((b) => ({ tipo: b.aplicado.tipo, cuando: b.fecha }));
  // SEP1: el último cambio = lo que marcaste «Lo apliqué»; si no, la última edición en Meta; si no, cuándo se creó
  const cambioDe = (id, actualizado, creado) => {
    const b = ultimaDe(id);
    if (b) return { que: b.aplicado.tipo === 'escalar-vertical' || b.aplicado.tipo === 'bajar-50' ? 'presupuesto' : b.aplicado.tipo === 'renovar' ? 'creativo' : 'otro', cuando: b.fecha, fuente: 'bitacora' };
    const fechas = [[actualizado, 'otro'], [creado, 'creado']].filter(([f]) => f && Number.isFinite(Date.parse(f)));
    if (!fechas.length) return null;
    const [f, que] = fechas.sort((a, b) => Date.parse(b[0]) - Date.parse(a[0]))[0];
    return { que, cuando: f, fuente: 'meta' };
  };

  // el CPC de la cuenta (de 14 días) para la familia de interacción
  const tot = sumar(anuncios.flatMap((a) => (a.serie || []).slice(-14)));
  const cpcCuenta = tot.cpc;

  // las unidades de presupuesto: la campaña si es CBO; si no, cada conjunto
  const unidades = new Map();
  for (const a of anuncios) {
    const cbo = a.campanaEstructura === 'CBO';
    const nivel = cbo ? 'campana' : 'conjunto';
    const id = cbo ? a.campanaId : a.conjuntoId || `${a.campanaId}|${a.conjunto}`;
    const x = unidades.get(`${nivel}|${id}`) || {
      nivel, id, nombre: cbo ? a.campana : a.conjunto, cuenta: a.cuenta || ctx.cuenta, moneda: a.moneda || ctx.moneda || 'USD',
      presupuestoDia: cbo ? a.campanaPresupuesto ?? null : a.conjuntoPresupuesto ?? null,
      pais: a.pais || null, campanaId: a.campanaId, campana: a.campana,
      cambio: cbo ? cambioDe(a.campanaId, a.campanaActualizada, a.campanaCreada) : cambioDe(id, a.conjuntoActualizado, a.conjuntoCreado),
      cadena: cadenaDe(id), anuncios: [],
    };
    x.anuncios.push(a);
    unidades.set(`${nivel}|${id}`, x);
  }
  const decUnidades = [...unidades.values()].map((u) => {
    const r = decidirUnidad({ ...u, serie: juntarSeries(u.anuncios.map((a) => a.serie)) }, { cpaMax, aj, hoy, cpcCuenta });
    return { ...u, anuncios: u.anuncios.map((a) => a.id), ...r };
  });
  const porAnuncio = new Map();
  for (const u of decUnidades) for (const id of u.anuncios) porAnuncio.set(id, u);

  // cada anuncio: su propia lectura y diagnóstico; hereda la decisión de su conjunto/campaña, salvo que él solo sea
  // el problema (creativo malo dentro de algo que funciona): entonces «renovar» solo ese anuncio
  const listaAnuncios = anuncios.map((a) => {
    const u = porAnuncio.get(a.id);
    const desde = cambioDe(a.id, null, a.creado) || u.lectura.cambio;
    const lec = lectura2(a.serie, { desde: [desde?.cuando, u.lectura.cambio?.cuando].filter(Boolean).sort().at(-1) || null, dias: aj.diasLectura, hoy });
    const esperado = cpaEsperado(lec.v2, { pais: a.pais, cpaMax, aj });
    const familias = diagnosticoFamilias(lec.v2, { cpaMax, esperado, cpcCuenta, aj });
    let decision = { ...u.decision, heredada: u.nivel };
    const malo = cpaMax && lec.completa && (lec.v2.compras > 0 ? lec.v2.cpa > cpaMax : lec.v2.gasto >= cpaMax);
    if (malo && ['escalar-vertical', 'sostener'].includes(u.decision.tipo) && u.anuncios.length > 1 && ['creativo', 'ambos'].includes(familias.problema)) {
      decision = {
        tipo: 'renovar', regla: 'SEP6', paso: 'a', nivel: 'anuncio', cuando: null, link: linkMeta('anuncio', a.id, a.cuenta || ctx.cuenta, aj), problema: familias.problema,
        razones: [`Su ${u.nivel === 'campana' ? 'campaña' : 'conjunto'} va bien, pero este anuncio no: ${lec.v2.cpa !== null ? `CPA ${lec.v2.cpa}` : `gasto ${lec.v2.gasto} sin compras`}.`, ...familias.razones],
        acciones: ['Reemplaza este anuncio por uno nuevo (pídelo a la Fábrica). No toques el presupuesto del conjunto.'],
      };
    }
    return { ...a, lectura: { ...lec, cambio: desde }, familias, cpaEsperado: esperado, decision };
  });

  // campañas (resumen; la decisión de la campaña es la suya si es CBO, o la peor de sus conjuntos si es ABO)
  const porCampana = new Map();
  for (const a of listaAnuncios) {
    const x = porCampana.get(a.campanaId) || { id: a.campanaId, nombre: a.campana, estructura: a.campanaEstructura || null, presupuestoDia: a.campanaPresupuesto ?? null, pais: a.pais || null, puja: a.puja || null, anuncios: [] };
    x.anuncios.push(a);
    porCampana.set(a.campanaId, x);
  }
  const campanas = [...porCampana.values()].map((c) => {
    const us = decUnidades.filter((u) => u.campanaId === c.id);
    const propia = us.find((u) => u.nivel === 'campana');
    const apagarTodos = us.length && us.every((u) => u.decision.tipo === 'apagar');
    return {
      id: c.id, nombre: c.nombre, estructura: c.estructura, presupuestoDia: c.presupuestoDia, pais: c.pais, puja: c.puja,
      link: linkMeta('campana', c.id, ctx.cuenta, aj),
      decision: propia ? propia.decision : apagarTodos ? { tipo: 'apagar', regla: 'SEP4', razones: ['Todos sus conjuntos están para apagar.'], acciones: ['Apaga la campaña.'] } : { tipo: 'sigue', regla: 'SEP1', razones: ['Se decide conjunto por conjunto (ABO): la campaña sigue.'], acciones: [] },
    };
  });

  // por producto (los de Ajustes; una campaña sin producto cuenta como su propio producto)
  const grupos = new Map();
  for (const c of porCampana.values()) {
    const p = productoDe(c, aj);
    const k = p ? `p:${p.id}` : `c:${c.id}`;
    const x = grupos.get(k) || { producto: p, nombre: p ? p.nombre : c.nombre, campanas: [], anuncios: [] };
    x.campanas.push(c.id);
    x.anuncios.push(...listaAnuncios.filter((a) => a.campanaId === c.id));
    grupos.set(k, x);
  }
  const productos = [...grupos.values()].map((g) => {
    const deUnidades = decUnidades.filter((u) => g.campanas.includes(u.campanaId));
    const hayGanador = deUnidades.some((u) => u.decision.tipo === 'escalar-vertical');
    const ganadores = g.anuncios.filter((a) => {
      const t = sumar((a.serie || []).slice(-14));
      return t.compras >= aj.costCap.comprasGanador && t.cpa <= cpaMax;
    });
    const paises = [...new Set(g.anuncios.map((a) => a.pais).filter(Boolean))];
    const costCap = paises.length > 1
      ? paises.map((pais) => propuestaCostCap(juntarSeries(g.anuncios.filter((a) => a.pais === pais).map((a) => a.serie)), { cpaMax, aj, hoy, pais, producto: g.nombre, postIds: ganadores.filter((a) => a.pais === pais).map((a) => a.postId) })).filter((x) => x.proponer)
      : [propuestaCostCap(juntarSeries(g.anuncios.map((a) => a.serie)), { cpaMax, aj, hoy, pais: paises[0] || null, producto: g.nombre, postIds: ganadores.map((a) => a.postId) })].filter((x) => x.proponer);
    return {
      id: g.producto?.id || null,
      nombre: g.nombre,
      campanas: g.campanas,
      deAjustes: Boolean(g.producto),
      tasaAcierto: tasaAcierto(g.anuncios, { cpaMax, aj, hoy }),
      costCap,
      horizontal: hayGanador ? escalarHorizontal({ producto: g.nombre, productoId: g.producto?.id, avatares: g.producto?.avatares || [], usados: g.producto?.avataresUsados || [], aj }) : null,
    };
  });
  const roi = roiPorProducto([...grupos.values()].map((g) => ({ producto: g.producto, anuncios: g.anuncios.map((a) => ({ ...a, compras: sumar((a.serie || []).slice(-14)).compras, gasto: sumar((a.serie || []).slice(-14)).gasto })) })), { aj, pedidosPorProducto: ctx.pedidosPorProducto });

  // SEP11: el seguimiento de lo que aplicaste
  const segs = aplicadas.slice(0, 30).map((b) => {
    const id = String(b.aplicado.entidadId);
    const u = decUnidades.find((x) => String(x.id) === id);
    const a = listaAnuncios.find((x) => String(x.id) === id);
    const serie = u ? juntarSeries(u.anuncios.map((i) => listaAnuncios.find((x) => x.id === i)?.serie)) : a?.serie;
    if (!serie) return { id: b.id, entidadId: id, nombre: b.aplicado.nombre, fecha: b.fecha, listo: false, texto: 'No aparece en este informe (otra cuenta, otro rango o ya no tiene gasto).' };
    return { id: b.id, entidadId: id, nombre: b.aplicado.nombre, fecha: b.fecha, tipo: b.aplicado.tipo, ...seguimiento(b, lectura2(serie, { desde: b.fecha, dias: aj.diasLectura, hoy }), { aj, cpaMax }) };
  });

  const cuantos = {};
  for (const a of listaAnuncios) cuantos[a.decision.tipo] = (cuantos[a.decision.tipo] || 0) + 1;
  return {
    anuncios: listaAnuncios,
    conjuntos: decUnidades.map((u) => ({ nivel: u.nivel, id: u.id, nombre: u.nombre, campanaId: u.campanaId, campana: u.campana, presupuestoDia: u.presupuestoDia, pais: u.pais, moneda: u.moneda, anuncios: u.anuncios, lectura: u.lectura, cpaEsperado: u.cpaEsperado, familias: u.familias, link: u.link, decision: u.decision })),
    campanas,
    productos,
    roi,
    avisos: revisarEstructura(campanas, aj),
    seguimiento: segs,
    cuantos,
  };
}
