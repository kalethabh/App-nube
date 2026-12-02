// S.E.P · PROPUESTA (2026-12-02, AG-sep): decidir con las ventanas de 3, 5 y 14 días del usuario y revisar de abajo
// hacia arriba (anuncio → conjunto → campaña). NO ESTÁ CONECTADO: ni `informe()` ni la pantalla lo usan todavía.
// Solo lo usa la prueba `app/herramientas/probar-sep-ventanas.mjs`, que muestra la tabla de antes y después.
// Si el usuario lo aprueba, se conecta en `lib/sep.js` (ver contexto/sep.md, «Propuesta de ventanas»).
//
// Las tres ventanas salen de la serie diaria que ya trae `sep.js` (no hay más llamadas a Meta): basta con pedir
// siempre al menos 14 días.
//   3 días  = la señal fresca (¿sigue vendiendo hoy?).
//   5 días  = la confirmación (¿no es un día malo suelto?).
//   14 días = el historial (¿es un ganador de verdad o fue suerte?).
//
//   ventanas(serie)                    -> { v3, v5, v14 } cada una { dias, gasto, compras, ingresos, roas, cpa, ctr }
//   decidirVentanas(anuncio, obj)      -> { tipo, razones, acciones, ventanas }
//   revisarDeAbajoArriba(anuncios, obj) -> { anuncios, conjuntos, campanas, presupuesto }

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
  return {
    dias: d.length,
    gasto: r2(gasto),
    compras,
    ingresos: r2(ingresos),
    roas: gasto ? r2(ingresos / gasto) : 0,
    cpa: compras ? r2(gasto / compras) : null,
    ctr: imp ? r2((s('clics') / imp) * 100) : 0,
  };
}

export function ventanas(serie) {
  return { v3: ventana(serie, 3), v5: ventana(serie, 5), v14: ventana(serie, 14) };
}

/** La decisión de UN anuncio mirando sus tres ventanas a la vez. Mismos tipos que `decidir()` de sep.js. */
export function decidirVentanas(a, obj) {
  const { v3, v5, v14 } = ventanas(a.serie);
  const razones = [];
  const meta = obj.roas;
  const cpaRef = obj.cpa || 30 / 2; // sin CPA máximo: el mismo piso de gasto que hoy (30)
  const linea = (n, v) => `${n} días: ROAS ${v.roas}, ${v.compras} compra${v.compras === 1 ? '' : 's'}, gasto ${v.gasto}`;
  const cpaOk = (v) => !obj.cpa || (v.cpa !== null && v.cpa <= obj.cpa);
  const res = (tipo, acciones) => ({ tipo, razones, acciones, ventanas: { v3, v5, v14 } });

  // 1) Sin datos en 14 días: se espera (igual que hoy, pero mirando 14 días y no el rango que esté elegido).
  if (v14.compras < 3 && v14.gasto < cpaRef * 2) {
    razones.push(`En 14 días lleva ${v14.compras} compra${v14.compras === 1 ? '' : 's'} con ${v14.gasto} de gasto: todavía son pocos datos.`);
    return res('probando', ['Déjalo correr hasta 3 compras o 2 veces tu CPA de gasto antes de decidir.']);
  }

  const malo = (v) => v.roas < meta * 0.6 || (obj.cpa && v.cpa !== null && v.cpa > obj.cpa * 1.6) || (v.compras === 0 && v.gasto >= cpaRef * 2);
  const bueno = (v, f = 1) => v.roas >= meta * f && cpaOk(v);

  // 2) Pausar: malo en 3 Y en 5 días, y tampoco fue ganador en 14. Un día malo suelto (solo 3 días) no apaga nada.
  if (malo(v3) && malo(v5) && !bueno(v14)) {
    razones.push(linea(3, v3), linea(5, v5), linea(14, v14));
    razones.push(`Está por debajo de tu objetivo (${meta}) en las tres ventanas.`);
    return res('pausar', ['Apaga ESTE anuncio (no su conjunto ni su campaña, que se revisan aparte).', 'Su presupuesto pasa a lo que está marcado para escalar.']);
  }

  // 3) Escalar: bueno en las tres ventanas (3 y 5 días con margen), con ventas recientes y sin cansancio.
  if (bueno(v3, 1.2) && bueno(v5, 1.2) && bueno(v14) && v14.compras >= 5 && v3.compras > 0 && num(a.frecuencia) < 2.5) {
    razones.push(linea(3, v3), linea(5, v5), linea(14, v14));
    razones.push(`Supera tu objetivo (${meta}) en las tres ventanas y la frecuencia (${r2(num(a.frecuencia))}) no muestra cansancio.`);
    return res('escalar', ['Duplica el ganador (S.E.P) a un conjunto o campaña nueva.', 'Prepara 3 a 5 variaciones para rotarlas antes de que se canse.']);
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
  else if (!malo(v3) && malo(v5) && v3.roas >= v5.roas) razones.push('Venía mal en 5 días pero los últimos 3 se recuperan: dale un par de días más antes de apagar.');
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
export function revisarDeAbajoArriba(lista, obj) {
  const anuncios = lista.map((a) => ({ ...a, decision: decidirVentanas(a, obj) }));
  const porConjunto = new Map();
  for (const a of anuncios) {
    const k = `${a.campanaId || a.campana}|${a.conjunto}`;
    const x = porConjunto.get(k) || { conjunto: a.conjunto, campana: a.campana, campanaId: a.campanaId || a.campana, anuncios: [] };
    x.anuncios.push(a);
    porConjunto.set(k, x);
  }
  const conjuntos = [...porConjunto.values()].map((c) => {
    const malos = c.anuncios.filter((a) => a.decision.tipo === 'pausar');
    const todos = malos.length === c.anuncios.length;
    return {
      conjunto: c.conjunto,
      campana: c.campana,
      campanaId: c.campanaId,
      tipo: todos ? 'pausar' : malos.length ? 'apagar-anuncios' : 'sigue',
      apagar: todos ? [] : malos.map((a) => a.nombre),
      razon: todos
        ? `${c.anuncios.length === 1 ? 'Su único anuncio está' : `Sus ${c.anuncios.length} anuncios están`} para pausar: se apaga el conjunto completo.`
        : malos.length
          ? `Se apaga${malos.length === 1 ? '' : 'n'} solo ${malos.map((a) => `«${a.nombre}»`).join(', ')}; el conjunto sigue porque tiene anuncios que funcionan.`
          : 'Ningún anuncio para pausar: el conjunto sigue.',
      liberado: gastoDia(malos),
    };
  });
  const porCampana = new Map();
  for (const c of conjuntos) {
    const x = porCampana.get(c.campanaId) || { campana: c.campana, conjuntos: [] };
    x.conjuntos.push(c);
    porCampana.set(c.campanaId, x);
  }
  const campanas = [...porCampana.values()].map((c) => {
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
    presupuesto: { liberadoPorDia: liberado, va: recibe, nota: liberado ? `Se liberan ~${liberado} por día; van a ${recibe.length ? recibe.map((n) => `«${n}»`).join(', ') : 'lo que sí funciona'}.` : 'No se libera presupuesto.' },
  };
}

export const _paraPruebas = { ventana };
