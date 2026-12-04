// LA FÁBRICA · EL PLAN DE LA SEMANA de un producto, a partir de su diagnóstico.
//
// Cada recomendación es el CONTRATO que comparten AG-video-creativo, AG-imagenes y AG-sep:
//   { id, producto, tipo: video|estatico, accion: nuevo|sketch|mas-ganchos|escalar|reciclar|estatico|variar-estatico, estilo,
//     estiloNombre, etapa: TOFU|MOFU|BOFU, formato, gancho, angulo, avatar, cantidad, costo, porque, regla, cita,
//     reglasExtra: [ids], origen?: slug (o lote, en variar-estatico, con origenV: V##), fueraDeTope?: true }
// `regla` y `cita` salen de la tabla aprobada de Juan Diego (E/S/G/A/F) o de las reglas de Kaleth (K…). Sin regla que
// la respalde, la recomendación no sale.
//
//   armarPlan(diag, ajustes, { costoDe, pedido })  -> { semana, situacion, mezcla, cuenta: {TOFU,MOFU,BOFU}, recomendaciones, total, tope, ... }
//   `pedido` = { tipo: 'horizontal', avatar } cuando el S.E.P manda a la Fábrica a abrir un público nuevo (A1).
//   PURO salvo costoDe (async, se pasa para poder simularlo en las pruebas).
import crypto from 'node:crypto';
import { reglaJD, ESTILOS_FABRICA } from './reglas.js';

const ETAPAS = ['TOFU', 'MOFU', 'BOFU'];
const r2 = (n) => Math.round(n * 100) / 100;

/** Reparte N creativos según la mezcla (porcentajes), por mayor resto. */
export function repartir(n, mezcla) {
  const exactos = mezcla.map((p) => (n * p) / 100);
  const base = exactos.map(Math.floor);
  let falta = n - base.reduce((s, x) => s + x, 0);
  // Empate en el sobrante: gana la etapa con más peso en la mezcla.
  const orden = exactos.map((x, i) => [Math.round((x - Math.floor(x)) * 1e6), i]).sort((a, b) => b[0] - a[0] || mezcla[b[1]] - mezcla[a[1]]);
  for (let k = 0; falta > 0; k++, falta--) base[orden[k % 3][1]]++;
  return { TOFU: base[0], MOFU: base[1], BOFU: base[2] };
}

/** El lunes de la semana de `fecha` (YYYY-MM-DD), para nombrar el plan. */
export function semanaDe(fecha = new Date()) {
  const d = new Date(fecha);
  const dia = (d.getUTCDay() + 6) % 7;
  d.setUTCDate(d.getUTCDate() - dia);
  return d.toISOString().slice(0, 10);
}

// ---------------------------------------------------------------- los ángulos (F1-F5, A1)

const ANGULO_POR_NIVEL = {
  1: { regla: 'F1', tipo: ['resultado'], texto: 'La promesa directa: qué hace el producto' },
  2: { regla: 'F2', tipo: ['resultado'], texto: 'El resultado con tiempo (en cuántos días funciona)' },
  3: { regla: 'F3', tipo: ['mecanismo'], texto: 'El mecanismo único: qué lo hace distinto' },
  5: { regla: 'F5', tipo: ['emocion', 'segmento'], texto: 'Identificación con la marca' },
};

function selectorDeAngulos(diag) {
  const inv = diag.investigacion || {};
  const nivel = ANGULO_POR_NIVEL[inv.nivel] || null;
  const todos = inv.angulos || [];
  const preferidos = nivel ? todos.filter((a) => nivel.tipo.includes(a.tipo)) : [];
  const lista = preferidos.length ? preferidos : todos;
  let i = 0;
  return () => {
    const a = lista.length ? lista[i++ % lista.length] : null;
    return {
      angulo: a ? a.nombre : nivel ? nivel.texto : 'El ángulo principal de tu investigación',
      gancho: a ? a.idea || a.frase || '' : '',
      reglaAngulo: nivel ? nivel.regla : null,
    };
  };
}

// ---------------------------------------------------------------- los formatos de cada etapa

/** Las opciones de cada etapa según la situación, en orden de prioridad. Cada una cita su regla. */
function opciones(diag, a) {
  const s = diag.situacion;
  const hechos = diag.hechos?.porEstilo || {};
  const menosHecho = (lista) => [...lista].sort((x, y) => (hechos[x.estilo] || 0) - (hechos[y.estilo] || 0));
  const tofuBase = [
    { estilo: 'sketch', accion: 'sketch', formato: 'Drama' },
    { estilo: 'estilo-pixar', formato: 'Animado' },
    { estilo: 'talking-object-pixar', formato: 'Objeto que habla' },
    { estilo: 'zack-d-films', formato: 'Animado' },
    { estilo: 'claymation', formato: 'Animado' },
    { estilo: 'musical', formato: 'Cantado' },
  ];
  const reglaTofu = s === 'S1' ? 'S1' : 'E1';
  let tofu = menosHecho(tofuBase).map((o) => ({ ...o, regla: reglaTofu }));
  // S4: si se hizo mucho de un formato, pasar a otro (los formatos nuevos primero)
  if (s === 'S4') tofu = tofu.map((o) => ({ ...o, regla: (hechos[o.estilo] || 0) === 0 ? 'S4' : 'E1' }));

  let mofu;
  if (s === 'S2') {
    mofu = [
      { estilo: a.testimonios, formato: 'Testimonio', regla: 'S2', reglasExtra: ['K6'] },
      { estilo: a.antesDespues, formato: 'Antes y después', regla: 'S2', reglasExtra: ['K6'] },
      { estilo: a.demostracion[0], formato: 'Demostración', regla: 'S2', reglasExtra: ['K5'] },
      { estilo: 'ugc', formato: 'UGC', regla: 'S2' },
    ];
  } else {
    mofu = [
      { estilo: 'ugc', formato: 'UGC', regla: 'E2' },
      { estilo: 'podcast', formato: 'Podcast', regla: s === 'S4' && (hechos.sketch || 0) > (hechos.podcast || 0) ? 'S4' : 'E2' },
      { estilo: a.demostracion[0], formato: 'Demostración', regla: 'E2', reglasExtra: ['K5'] },
      { estilo: a.autoridad[0], formato: 'Autoridad médica', regla: 'E2', reglasExtra: ['K5'], nota: 'Un experto como personaje explica el mecanismo; sin decir que es un médico real ni prometer curas.' },
      { estilo: 'estatico', tipo: 'estatico', accion: 'estatico', formato: 'Foto casera', regla: 'E2' },
    ];
    if (s === 'S4') mofu = [mofu[1], mofu[0], ...mofu.slice(2)];
  }

  const bofu = [
    s === 'S3'
      ? { estilo: 'estatico', tipo: 'estatico', accion: 'estatico', formato: 'Estático de oferta, garantía, urgencia y pago contra entrega', regla: 'S3' }
      : s === 'S5'
        ? { estilo: 'estatico', tipo: 'estatico', accion: 'estatico', formato: 'Estático de oferta, cuenta regresiva y últimas unidades', regla: 'S5' }
        : { estilo: 'estatico', tipo: 'estatico', accion: 'estatico', formato: 'Estático de precio, regalo, fecha límite y urgencia', regla: 'E3' },
  ];
  return { TOFU: tofu, MOFU: mofu, BOFU: bofu };
}

// K15: a qué formato se re-envasa un ganador según el suyo (UGC y realistas → animado; drama → podcast; animado → UGC)
const ANIMADOS = ['estilo-pixar', 'zack-d-films', 'talking-object-pixar', 'claymation', 'crochet', 'estilo-lego', 'musical'];
const DESTINOS = {
  ugc: ANIMADOS,
  'realista-narrado': ANIMADOS,
  podcast: [...ANIMADOS, 'ugc'],
  sketch: ['podcast', 'ugc', ...ANIMADOS],
  animado: ['ugc', 'podcast', 'realista-narrado'],
};
export function destinoDeReenvase(estilo, hechos = {}) {
  const lista = (DESTINOS[ANIMADOS.includes(estilo) ? 'animado' : estilo] || ['podcast', 'ugc', 'estilo-pixar']).filter((e) => e !== estilo);
  return lista.find((e) => !(hechos[e] || 0)) || lista[0];
}

/**
 * Los guiones ganadores para reciclar o escalar (G1, G2): los anuncios terminados del producto. K15: lo primero es
 * re-envasar el guion en otro formato; después escalar (otra persona y lugar) y, de último, cambiar solo el gancho.
 */
function reciclajes(diag, a, cupo) {
  if (!diag.toca?.reciclar || cupo <= 0) return [];
  const listos = (diag.hechos?.terminados || []).filter((t) => t.estado === 'listo');
  const origen = listos[0] || (diag.hechos?.terminados || [])[0];
  if (!origen) return [];
  const hechos = diag.hechos?.porEstilo || {};
  const destino = destinoDeReenvase(origen.estilo, hechos);
  const extra = (diag.sinReemplazo || []).length ? ['G1', 'K15', 'K16'] : ['G1', 'K15'];
  const out = [
    { estilo: destino, accion: 'reciclar', formato: `Guion ganador en ${ESTILOS_FABRICA[destino]}`, regla: 'G2', reglasExtra: extra, origen: origen.slug, origenTitulo: `${origen.titulo} (${origen.estiloNombre})` },
    { estilo: origen.estilo, accion: 'escalar', formato: 'Variación del ganador (otra persona, lugar y gancho)', regla: 'G1', origen: origen.slug, origenTitulo: `${origen.titulo} (${origen.estiloNombre})` },
  ];
  // Más ganchos solo sobre un anuncio que lo acepta (ganchos.js porQueNo: narrador, sin continuidad, listo); siempre 2 versiones
  if (origen.estado === 'listo' && origen.gancheable && diag.toca?.nuevosGanchos) out.push({ estilo: origen.estilo, accion: 'mas-ganchos', cantidad: 2, formato: 'Ganchos nuevos al ganador', regla: diag.situacion === 'S4' ? 'S4' : 'G2', reglasExtra: ['K15'], origen: origen.slug, origenTitulo: `${origen.titulo} (${origen.estiloNombre})` });
  return out.slice(0, cupo);
}

const bajo = (t) => String(t || '').replace(/^([A-ZÁÉÍÓÚ])(?=[a-záéíóúñ])/, (c) => c.toLowerCase());
const porqueDe = (r, diag) => {
  const sit = diag.situacionTexto ? `${diag.situacionTexto.toLowerCase()}` : '';
  const hacer = reglaJD(r.regla)?.hacer || '';
  const corto = hacer.split('. ')[0].replace(/\.$/, '');
  const base = {
    S1: `Producto sin ventas: ${corto.toLowerCase()}.`,
    S2: `Te ven pero no te creen: esta semana va ${bajo(r.formato)}.`,
    S3: `Te quieren pero dudan: hay que quitar objeciones con ${bajo(r.formato)}.`,
    S4: `Se está cansando: toca un formato o un gancho nuevo (${bajo(r.formato)}).`,
    S5: `Temporada de oferta: la semana se concentra en cerrar la venta.`,
    E1: `Para gente que no te conoce: detener el scroll con ${bajo(r.formato)}.`,
    E2: `Para que te crean: ${bajo(r.formato)} resuelve dudas y genera confianza.`,
    E3: `Para cerrar la venta: darles una razón para comprar ahora.`,
    G1: `Hay un guion que ya funciona: repetirlo en otra versión.`,
    G2: `Re-envasar el ganador en otro formato rinde más que cambiarle solo el inicio.`,
    A1: `Público nuevo (escalar horizontal): ${bajo(r.formato)} para «${r.avatar}», en su propio conjunto.`,
  }[r.regla];
  return base || (sit ? `${sit}.` : hacer);
};

/**
 * El plan de la semana. `costoDe(rec)` -> { usd, fuente } (lib/fabrica/costos.js).
 * Sin diagnóstico válido (bloqueo), el plan no trae recomendaciones y explica por qué.
 */
/**
 * Escalar horizontal (S.E.P, A1): los públicos nuevos para abrir conjuntos. El que pide el S.E.P (botón «Pedir a la
 * Fábrica»), los que sugiere su decisión, o los segmentos de la investigación que no son el avatar de siempre.
 */
export function publicosNuevos(diag, pedido = null) {
  const usados = new Set([diag.investigacion?.avatar?.nombre].filter(Boolean).map((x) => x.toLowerCase()));
  if (pedido?.tipo === 'horizontal' && pedido.avatar) {
    const pedido1 = String(pedido.avatar).trim().slice(0, 80);
    return pedido1 && !usados.has(pedido1.toLowerCase()) ? [pedido1] : [];
  }
  if (!diag.toca?.horizontal) return [];
  const sugeridos = [...(diag.horizontal?.publicos || []), ...(diag.ganadores || []).flatMap((g) => g.avatares || [])];
  const deInvestigacion = [...(diag.investigacion?.avatares || []).map((x) => x?.nombre || x), ...(diag.investigacion?.angulos || []).filter((x) => x.tipo === 'segmento').map((x) => x.nombre)];
  const limpio = (l) => l.map((x) => String(x || '').trim()).filter(Boolean);
  // un público NUEVO: nunca el avatar de siempre, venga del S.E.P o de la investigación
  const lista = [...limpio(sugeridos), ...limpio(deInvestigacion)].filter((x) => !usados.has(x.toLowerCase()));
  return [...new Set(lista)];
}

export async function armarPlan(diag, a, { costoDe, fecha = new Date(), pedido = null } = {}) {
  const semana = semanaDe(fecha);
  const base = { semana, producto: diag.producto, fecha: new Date(fecha).toISOString(), situacion: diag.situacion || null, situacionTexto: diag.situacionTexto || null, bloqueo: diag.bloqueo || null, tope: a.topeSemanaUsd, creativos: a.creativosSemana };
  if (diag.bloqueo || !diag.situacion) return { ...base, mezcla: null, cuenta: null, recomendaciones: [], total: 0 };
  const cuenta = repartir(a.creativosSemana, diag.mezcla);
  const ops = opciones(diag, a);
  const angulo = selectorDeAngulos(diag);
  const avatarBase = diag.investigacion?.avatar?.nombre || null;
  const recs = [];
  const agregar = (o, etapa, cantidad = 1) => {
    const ang = angulo();
    const avatar = o.avatar || avatarBase;
    const r = {
      id: '',
      producto: diag.producto.id,
      tipo: o.tipo || 'video',
      accion: o.accion || 'nuevo',
      estilo: o.estilo,
      estiloNombre: ESTILOS_FABRICA[o.estilo] || o.estilo,
      etapa,
      formato: o.formato,
      gancho: ang.gancho,
      angulo: ang.angulo,
      avatar,
      cantidad,
      regla: o.regla,
      cita: reglaJD(o.regla)?.citas?.[o.regla === 'S1' ? 2 : o.regla === 'S2' ? 1 : o.regla === 'S3' ? 2 : 0] || reglaJD(o.regla)?.citas?.[0] || '',
      reglasExtra: [...new Set([...(o.reglasExtra || []), ...(ang.reglaAngulo ? [ang.reglaAngulo] : []), ...(avatar && o.regla !== 'A1' ? ['A1'] : [])])],
      ...(o.nota ? { nota: o.nota } : {}),
      ...(o.origen ? { origen: o.origen, origenTitulo: o.origenTitulo } : {}),
    };
    if (!r.regla || !reglaJD(r.regla)) return; // sin regla que la respalde, no sale
    r.porque = porqueDe(r, diag);
    if (diag.fatigados?.length && avatar && !o.avatar) r.avatarNota = 'Si este avatar ya está cansado, abre otro de tu investigación que compre la misma transformación (A1).';
    r.id = crypto.createHash('sha1').update(`${semana}|${diag.producto.id}|${recs.length}|${r.accion}|${r.estilo}|${r.etapa}`).digest('hex').slice(0, 12);
    recs.push(r);
  };

  // Escalar horizontal (A1): un conjunto nuevo por público, cada uno con 3 videos nuevos (TOFU, MOFU y BOFU mezclados
  // dentro, el mismo público). Como mucho 3/4 de la semana (con 8: 2 públicos); el resto sigue la mezcla.
  const publicos = publicosNuevos(diag, pedido).slice(0, Math.max(1, Math.floor((a.creativosSemana * 0.75) / 3)));
  const restar = (etapa) => {
    const e = cuenta[etapa] > 0 ? etapa : [...ETAPAS].sort((x, y) => cuenta[y] - cuenta[x])[0];
    cuenta[e] = Math.max(0, cuenta[e] - 1);
  };
  for (const publico of publicos) {
    const tofu = ops.TOFU.find((o) => o.tipo !== 'estatico');
    const conjunto = [
      [{ ...tofu }, 'TOFU'],
      [{ estilo: 'ugc', formato: 'UGC' }, 'MOFU'],
      [{ estilo: a.demostracion[0] || 'ugc', formato: 'Oferta y llamado a comprar' }, 'BOFU'],
    ];
    for (const [o, etapa] of conjunto) {
      agregar({ ...o, accion: o.accion || 'nuevo', regla: 'A1', reglasExtra: [o.regla || (etapa === 'TOFU' ? 'E1' : etapa === 'MOFU' ? 'E2' : 'E3')], avatar: publico, nota: `Conjunto nuevo para «${publico}»: este video va con los otros 2 de este público, nunca mezclado con otro público. Segmentación amplia.` }, etapa);
      restar(etapa);
    }
  }

  // las etapas en el orden de su peso en la mezcla (lo más importante de la semana primero)
  const orden = [...ETAPAS].sort((x, y) => cuenta[y] - cuenta[x]);
  for (const etapa of orden) {
    let n = cuenta[etapa];
    if (!n) continue;
    // TOFU en S4/estable/ganador: primero reciclar el guion ganador (G1, G2)
    const recicladoEn = new Set();
    if (etapa === 'TOFU') for (const o of reciclajes(diag, a, Math.min(n, diag.situacion === 'S4' ? 3 : 2))) {
      const c = o.cantidad || 1;
      if (c > n) continue;
      agregar(o, etapa, c);
      if (o.accion === 'reciclar') recicladoEn.add(o.estilo);
      n -= c;
    }
    const lista = ops[etapa];
    // los estáticos de una etapa van juntos en un lote (una recomendación con su cantidad)
    const estaticos = lista.filter((o) => o.tipo === 'estatico');
    const sinRepetir = lista.filter((o) => o.tipo !== 'estatico' && !recicladoEn.has(o.estilo));
    const videos = sinRepetir.length ? sinRepetir : lista.filter((o) => o.tipo !== 'estatico');
    if (!videos.length) {
      if (n) agregar(estaticos[0], etapa, n);
      continue;
    }
    // G3: rotar formatos (nunca todo en uno). En MOFU, uno de cada tres es estático si la etapa lo permite (E2).
    let cuantosEstaticos = estaticos.length && etapa === 'MOFU' ? Math.floor(n / 3) : 0;
    let i = 0;
    for (let k = 0; k < n - cuantosEstaticos; k++) agregar(videos[i++ % videos.length], etapa);
    if (cuantosEstaticos) agregar(estaticos[0], etapa, cuantosEstaticos);
  }

  // (AG-imagenes) G1 en estáticos: si hay un estático que ya funciona («Me funciona») y toca repetir lo ganador (S4,
  // estable o con ganadores, como en los videos), UN estático de la semana (el de BOFU primero) se hace escalando ese
  // ganador: el mismo ángulo con otra modelo, escenario, pose y composición, con el bloque de oferta resaltado.
  const ge = diag.hechos?.ganadorEstatico;
  if (ge && (diag.situacion === 'S4' || diag.situacion === 'estable' || (diag.ganadores || []).length > 0)) {
    const r = recs.find((x) => x.tipo === 'estatico' && x.etapa === 'BOFU') || recs.find((x) => x.tipo === 'estatico');
    if (r && reglaJD('G1')) {
      r.reglasExtra = [r.regla, ...r.reglasExtra.filter((x) => x !== r.regla && x !== 'G1')];
      Object.assign(r, { accion: 'variar-estatico', regla: 'G1', cita: reglaJD('G1').citas?.[0] || '', formato: `Variación del estático ganador (${bajo(r.formato)})`, origen: ge.lote, origenV: ge.v, origenTitulo: `${ge.titulo || ge.lote} (${ge.v}, Anuncios de imagen)` });
      r.porque = porqueDe(r, diag);
    }
  }

  // K16: el reemplazo de un ganador va primero, para que ni el escalado horizontal ni el tope lo dejen por fuera
  recs.sort((x, y) => Number(y.reglasExtra.includes('K16')) - Number(x.reglasExtra.includes('K16')));

  // el costo de cada una y el tope semanal (K4): lo que se pase queda marcado, no se borra
  let total = 0;
  for (const r of recs) {
    const c = await costoDe(r);
    r.costo = { usd: r2(c.usd), fuente: c.fuente };
    if (total + r.costo.usd > a.topeSemanaUsd) r.fueraDeTope = true;
    else total = r2(total + r.costo.usd);
  }
  const fuera = recs.filter((r) => r.fueraDeTope).length;
  return {
    ...base,
    etapa: diag.etapa,
    mezcla: diag.mezcla,
    reglaMezcla: diag.reglaMezcla,
    cuenta,
    recomendaciones: recs,
    total,
    fuera,
    avisos: diag.avisos || [],
    toca: diag.toca,
  };
}
