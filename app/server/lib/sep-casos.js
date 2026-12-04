// S.E.P · LOS CASOS DE PRUEBA DEL MÉTODO DE JUAN DIEGO (2026-12-04, AG-sep). Datos simulados (CPA máximo 20) que
// usan la prueba `app/herramientas/probar-sep-metodo.mjs` (la tabla que se le muestra a Kaleth) y la cuenta simulada
// «Método de Juan Diego (casos)» de `lib/sep.js` en modo prueba. Nunca se llama a Meta.
//
//   casos({ hoy })  -> [{ caso, titulo, espera, cpaMax, anuncios: [...como los trae sep.js], bitacora, ajustes? }]
//   cuentaSimulada({ hoy }) -> los anuncios de todos los casos juntos (para la pantalla en modo prueba)

const r2 = (n) => Math.round(n * 100) / 100;
const fecha = (hoy, atras) => {
  const d = new Date(new Date(hoy).getTime() - atras * 86400000);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
const iso = (hoy, atras) => new Date(new Date(hoy).getTime() - atras * 86400000 - 3 * 3600000).toISOString();

/**
 * Una serie de `n` días completos (el último es ayer). `dias(i)` da los números del día i (0 = el más viejo);
 * de cada día se completan impresiones, clics, vistas, carritos y pagos iniciados si no vienen.
 */
function serie(hoy, n, dias, { ctr = 2, retencion = 0.32, pagosPorCompra = 2.2, esVideo = true } = {}) {
  return Array.from({ length: n }, (_, i) => {
    const d = dias(i);
    const gasto = r2(d.gasto);
    const impresiones = d.impresiones ?? Math.round(gasto * 70);
    const clics = d.clics ?? Math.round(impresiones * (ctr / 100));
    return {
      fecha: fecha(hoy, n - i),
      gasto,
      compras: d.compras,
      ingresos: r2(d.compras * 45),
      impresiones,
      clics,
      vistasPagina: d.vistasPagina ?? Math.round(clics * 0.75),
      carritos: d.carritos ?? Math.round(d.compras * 2.5),
      pagosIniciados: d.pagosIniciados ?? Math.round(d.compras * pagosPorCompra),
      conversaciones: d.conversaciones ?? 0,
      ...(esVideo ? { vistas3s: d.vistas3s ?? Math.round(impresiones * retencion) } : {}),
    };
  });
}

let sec = 0;
/** Un anuncio con su conjunto y su campaña. */
function anuncio(hoy, o) {
  sec++;
  const k = o.k || sec;
  return {
    id: o.id || `23859${String(k).padStart(6, '0')}`,
    nombre: o.nombre,
    campana: o.campana || `Campaña ${o.nombre}`,
    campanaId: o.campanaId || `12059${String(k).padStart(6, '0')}`,
    conjunto: o.conjunto || `Conjunto ${o.nombre}`,
    conjuntoId: o.conjuntoId || `13059${String(k).padStart(6, '0')}`,
    estado: 'ACTIVE',
    tipo: o.tipo || 'VIDEO',
    titulo: o.nombre,
    texto: 'Anuncio de prueba del método.',
    miniatura: null,
    frecuencia: o.frecuencia ?? 1.6,
    frecuencia7: o.frecuencia ?? 1.6,
    creado: o.creado || iso(hoy, 30),
    conjuntoCreado: o.conjuntoCreado || o.creado || iso(hoy, 30),
    campanaCreada: o.campanaCreada || iso(hoy, 40),
    conjuntoActualizado: o.conjuntoActualizado ?? null,
    campanaActualizada: o.campanaActualizada ?? null,
    conjuntoPresupuesto: o.campanaEstructura === 'CBO' ? null : o.presupuesto ?? 50,
    campanaPresupuesto: o.campanaEstructura === 'CBO' ? o.presupuesto ?? 50 : null,
    campanaEstructura: o.campanaEstructura || 'ABO',
    pais: o.pais || 'CO',
    destino: o.destino || 'WEBSITE',
    postId: o.postId || `10200_${k}`,
    puja: o.puja || 'LOWEST_COST_WITHOUT_CAP',
    serie: o.serie,
  };
}

/** Serie de 14 días: 12 días «de fondo» y los 2 últimos con los números del caso. */
const conUltimos2 = (hoy, fondo, d1, d2, extra) => serie(hoy, 14, (i) => (i === 12 ? d1 : i === 13 ? d2 : fondo(i)), extra);
const estable = (gasto, compras) => () => ({ gasto, compras });

export function casos({ hoy = new Date() } = {}) {
  sec = 0;
  const L = [];
  const hace = (n) => iso(hoy, n);

  // A · escalar 50 %: US$50/día, último cambio hace 4 días; 2 días: gasto 100, 7 compras (CPA 14,3)
  L.push({ caso: 'A', titulo: 'Escalar 50 %', espera: 'escalar-vertical +50 % (50 → 75) esta noche', cpaMax: 20,
    anuncios: [anuncio(hoy, { nombre: 'A · Ganador estable', presupuesto: 50, conjuntoActualizado: hace(4), serie: conUltimos2(hoy, estable(50, 2), { gasto: 50, compras: 4 }, { gasto: 50, compras: 3 }) })] });
  // A2 · muy por debajo: CPA 9 → +100 %
  L.push({ caso: 'A2', titulo: 'Muy por debajo', espera: 'escalar-vertical +100 % (50 → 100)', cpaMax: 20,
    anuncios: [anuncio(hoy, { nombre: 'A2 · Muy barato', presupuesto: 50, conjuntoActualizado: hace(4), serie: conUltimos2(hoy, estable(50, 2), { gasto: 45, compras: 5 }, { gasto: 45, compras: 5 }) })] });
  // B · tramo de +US$200: conjunto de US$220/día, CPA 15 → solo 25-30 %
  L.push({ caso: 'B', titulo: 'Tramo de +US$200', espera: 'escalar-vertical +25-30 % (220 → 275-286)', cpaMax: 20,
    anuncios: [anuncio(hoy, { nombre: 'B · Conjunto grande', presupuesto: 220, conjuntoActualizado: hace(5), serie: conUltimos2(hoy, estable(220, 14), { gasto: 225, compras: 15 }, { gasto: 225, compras: 15 }) })] });
  // C · empeora (día 0): CPA 28 → a) renovar
  L.push({ caso: 'C', titulo: 'Empeora (día 0)', espera: 'renovar (paso a)', cpaMax: 20,
    anuncios: [anuncio(hoy, { nombre: 'C · Se puso caro', presupuesto: 80, conjuntoId: '130590001', conjuntoActualizado: hace(10), serie: conUltimos2(hoy, estable(80, 4), { gasto: 84, compras: 3 }, { gasto: 84, compras: 3 }, { ctr: 0.8 }) })] });
  // C+2 · renovó hace 2 días (bitácora) y sigue mal (CPA 27) → b) bajar 50 %: 80 → 40
  L.push({ caso: 'C+2', titulo: 'Empeora · 2 días después de renovar', espera: 'bajar-50 (paso b, 80 → 40)', cpaMax: 20,
    anuncios: [anuncio(hoy, { nombre: 'C+2 · Sigue caro', presupuesto: 80, conjuntoId: '130590002', serie: conUltimos2(hoy, estable(80, 3), { gasto: 81, compras: 3 }, { gasto: 81, compras: 3 }, { ctr: 0.8 }) })],
    bitacora: [{ id: 'c2a', fecha: hace(3), texto: 'Renové los creativos', aplicado: { tipo: 'renovar', nivel: 'conjunto', entidadId: '130590002', nombre: 'Conjunto C+2', antes: { cpa: 28, presupuestoDia: 80 } } }] });
  // C+4 · después de bajar 50 % sigue mal (CPA 26) → c) apagar
  L.push({ caso: 'C+4', titulo: 'Empeora · 2 días después de bajar 50 %', espera: 'apagar (paso c)', cpaMax: 20,
    anuncios: [anuncio(hoy, { nombre: 'C+4 · No mejora', presupuesto: 40, conjuntoId: '130590003', serie: conUltimos2(hoy, estable(40, 2), { gasto: 52, compras: 2 }, { gasto: 52, compras: 2 }, { ctr: 0.8 }) })],
    bitacora: [
      { id: 'c4a', fecha: hace(5), texto: 'Renové los creativos', aplicado: { tipo: 'renovar', nivel: 'conjunto', entidadId: '130590003', nombre: 'Conjunto C+4', antes: { cpa: 28, presupuestoDia: 80 } } },
      { id: 'c4b', fecha: hace(3), texto: 'Bajé 50 %', aplicado: { tipo: 'bajar-50', nivel: 'conjunto', entidadId: '130590003', nombre: 'Conjunto C+4', antes: { cpa: 27, presupuestoDia: 80 }, despues: { presupuestoDia: 40 } } },
    ] });
  // C' · día malo suelto: ayer CPA 40, hoy 8 → promedio 18,7 → sostener (nunca apagar)
  L.push({ caso: "C'", titulo: 'Día malo suelto', espera: 'sostener (nunca apagar por un día)', cpaMax: 20,
    anuncios: [anuncio(hoy, { nombre: "C' · Un día malo", presupuesto: 50, conjuntoActualizado: hace(6), serie: conUltimos2(hoy, estable(50, 3), { gasto: 40, compras: 1 }, { gasto: 16, compras: 2 }) })] });
  // D · regla del tercio: conjunto nuevo, 2 días: gasto 60, 6 pagos iniciados (10 c/u), sin compras → esperado 30 → bajar 50 %
  const nuevo = (pais, nombre) => anuncio(hoy, { nombre, pais, presupuesto: 30, creado: hace(3), conjuntoCreado: hace(3), campanaCreada: hace(3),
    serie: serie(hoy, 3, (i) => (i === 0 ? { gasto: 0, compras: 0, impresiones: 0, clics: 0, pagosIniciados: 0 } : { gasto: 30, compras: 0, pagosIniciados: 3, carritos: 4 })).filter((d) => d.gasto > 0) });
  L.push({ caso: 'D', titulo: 'Regla del tercio', espera: 'bajar-50 (esperado 30 > 20)', cpaMax: 20, anuncios: [nuevo('CO', 'D · Nuevo con pagos caros')] });
  L.push({ caso: "D'", titulo: 'Regla del tercio · país barato', espera: 'bajar-50 (esperado 40 con × 4)', cpaMax: 20, anuncios: [nuevo('GT', "D' · Guatemala")] });
  // E · problema de creativo: CTR 0,6 %, retención 14 %; pagos iniciados buenos (esperado 15)
  L.push({ caso: 'E', titulo: 'Problema de creativo', espera: 'renovar (familias: creativo) → Fábrica', cpaMax: 20,
    anuncios: [anuncio(hoy, { nombre: 'E · Gancho flojo', presupuesto: 60, conjuntoActualizado: hace(8), serie: conUltimos2(hoy, estable(60, 3), { gasto: 60, compras: 2, impresiones: 3000, clics: 18, pagosIniciados: 12, vistas3s: 420 }, { gasto: 60, compras: 2, impresiones: 3000, clics: 18, pagosIniciados: 12, vistas3s: 420 }) })] });
  // F · problema de oferta: CTR 2,8 %, retención 38 %; 1 pago iniciado por 400 vistas, pocos carritos
  L.push({ caso: 'F', titulo: 'Problema de oferta', espera: 'revisar-oferta (landing, combo o precio; sin gasto)', cpaMax: 20,
    anuncios: [anuncio(hoy, { nombre: 'F · Atrae y no compra', presupuesto: 60, conjuntoActualizado: hace(8), serie: conUltimos2(hoy, estable(60, 3), { gasto: 60, compras: 1, impresiones: 4000, clics: 112, vistasPagina: 400, carritos: 2, pagosIniciados: 1, vistas3s: 1520 }, { gasto: 60, compras: 1, impresiones: 4000, clics: 112, vistasPagina: 400, carritos: 2, pagosIniciados: 1, vistas3s: 1520 }) })] });
  // G · cost cap: 9 días estables con CPA ~13
  L.push({ caso: 'G', titulo: 'Cost cap', espera: 'proponer cost cap (CBO, mismo post ID, puja 15,6)', cpaMax: 20,
    anuncios: [anuncio(hoy, { nombre: 'G · Estable 9 días', presupuesto: 65, conjuntoActualizado: hace(12), campana: 'Cuello Firme CO', serie: serie(hoy, 14, (i) => (i < 5 ? { gasto: 70, compras: 3 } : { gasto: 65, compras: 5 })) })] });
  // H · estructura: Colombia con CBO; Guatemala con ABO
  L.push({ caso: 'H', titulo: 'Estructura por país', espera: '2 avisos de estructura', cpaMax: 20,
    anuncios: [
      anuncio(hoy, { nombre: 'H1 · Colombia en CBO', campanaEstructura: 'CBO', campana: 'Colombia CBO', presupuesto: 60, campanaActualizada: hace(6), serie: serie(hoy, 14, estable(60, 3)) }),
      anuncio(hoy, { nombre: 'H2 · Guatemala en ABO', pais: 'GT', campana: 'Guatemala ABO', presupuesto: 40, conjuntoActualizado: hace(6), serie: serie(hoy, 14, estable(40, 2)) }),
    ] });
  // I · ROI: producto 1 CPA 12 (ROI 0,4); producto 2 CPA 18 (ROI 0,9) → más presupuesto al 2
  L.push({ caso: 'I', titulo: 'Presupuesto por ROI', espera: 'más presupuesto al producto 2 aunque su CPA sea más caro', cpaMax: 20,
    ajustes: { productos: [{ id: 'p1', nombre: 'Producto uno', precio: 44.8, costo: 20, campanas: ['120590091'] }, { id: 'p2', nombre: 'Producto dos', precio: 53.2, costo: 10, campanas: ['120590092'] }] },
    anuncios: [
      anuncio(hoy, { nombre: 'I1 · Producto uno', campanaId: '120590091', campana: 'Producto uno CO', presupuesto: 60, conjuntoActualizado: hace(6), serie: serie(hoy, 14, (i) => (i < 4 ? { gasto: 0, compras: 0 } : { gasto: 12, compras: 1 })).filter((d) => d.gasto) }),
      anuncio(hoy, { nombre: 'I2 · Producto dos', campanaId: '120590092', campana: 'Producto dos CO', presupuesto: 60, conjuntoActualizado: hace(6), serie: serie(hoy, 14, (i) => (i < 4 ? { gasto: 0, compras: 0 } : { gasto: 18, compras: 1 })).filter((d) => d.gasto) }),
    ] });
  // J · tasa de acierto: 12 anuncios en 30 días, 1 ganador (8 %)
  L.push({ caso: 'J', titulo: 'Tasa de acierto', espera: '«el problema es el creativo» (8 %)', cpaMax: 20,
    anuncios: Array.from({ length: 12 }, (_, i) => anuncio(hoy, { nombre: `J · Anuncio ${i + 1}`, campanaId: '120590093', campana: 'Producto J CO', conjuntoId: '130590004', conjunto: 'Conjunto J', presupuesto: 120, conjuntoActualizado: hace(6), creado: hace(20),
      serie: serie(hoy, 14, () => (i === 0 ? { gasto: 10, compras: 1 } : { gasto: 8, compras: 0 })) })) });
  // K · trazabilidad: subiste 50 % hace 3 días, CPA 5 → 7
  L.push({ caso: 'K', titulo: 'Trazabilidad', espera: '«vuelve al presupuesto anterior o sube creativos nuevos»', cpaMax: 20,
    anuncios: [anuncio(hoy, { nombre: 'K · Subí 50 %', conjuntoId: '130590005', presupuesto: 75, serie: conUltimos2(hoy, estable(50, 10), { gasto: 70, compras: 10 }, { gasto: 70, compras: 10 }) })],
    bitacora: [{ id: 'k1', fecha: hace(3), texto: 'Subí 50 % el conjunto K', aplicado: { tipo: 'escalar-vertical', nivel: 'conjunto', entidadId: '130590005', nombre: 'Conjunto K', sube: 50, antes: { cpa: 5, presupuestoDia: 50 }, despues: { presupuestoDia: 75 } } }] });
  // L · horizontal: ganador estable, investigación con 3 avatares y 1 usado
  L.push({ caso: 'L', titulo: 'Escalar horizontal', espera: '2 conjuntos nuevos (uno por avatar), 3 videos cada uno → Fábrica', cpaMax: 20,
    ajustes: { productos: [{ id: 'colageno', nombre: 'Colágeno', precio: 45, costo: 12, campanas: ['120590094'], avatares: ['Mamá de 35 cansada', 'Mujer de 50 con arrugas', 'Deportista de 28'], avataresUsados: ['Mamá de 35 cansada'] }] },
    anuncios: [anuncio(hoy, { nombre: 'L · Ganador Colágeno', campanaId: '120590094', campana: 'Colágeno CO', presupuesto: 50, conjuntoActualizado: hace(4), serie: conUltimos2(hoy, estable(50, 3), { gasto: 50, compras: 4 }, { gasto: 50, compras: 4 }) })] });
  // M · esperando: cambio de presupuesto hace 1 día
  L.push({ caso: 'M', titulo: 'Esperando lectura', espera: 'esperando (faltan los 2 días)', cpaMax: 20,
    anuncios: [anuncio(hoy, { nombre: 'M · Recién cambiado', presupuesto: 60, conjuntoActualizado: hace(1), serie: serie(hoy, 14, estable(60, 2)) })] });
  return L;
}

/** Todos los casos juntos como una cuenta (la pantalla del S.E.P en modo prueba). */
export function cuentaSimulada({ hoy = new Date() } = {}) {
  const lista = casos({ hoy });
  return {
    anuncios: lista.flatMap((c) => c.anuncios),
    bitacora: lista.flatMap((c) => c.bitacora || []),
    productos: lista.flatMap((c) => c.ajustes?.productos || []),
  };
}
