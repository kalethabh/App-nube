// S.E.P · AJUSTES DEL MÉTODO (2026-12-04, AG-sep). Desde el 2026-12-04 el S.E.P decide con el método de Juan Diego
// Libreros (reglas SEP1 a SEP11, `lib/sep-metodo.js`). Las reglas aprobadas el 2026-12-02 (duplicar el conjunto, nunca
// +20 %, decidir con 5 y 14 días, lo nuevo no se toca 3 días) quedan como «Modo anterior», apagado, para poder volver.
// Todas las cifras del método se editan aquí (pantalla S.E.P › Ajustes).
//
// Se guarda en mis_archivos/sep/ajustes.json (del usuario, local, respaldado con mis_archivos).
//
//   ajustes()               -> los ajustes completos (lo guardado sobre los valores por defecto)
//   guardarAjustes(cambios) -> ajustes()   (solo lo que se manda; lo demás se conserva)
//   POR_DEFECTO             -> los valores por defecto (para «volver a los de fábrica»)
import fs from 'node:fs';
import path from 'node:path';
import { RAIZ } from './rutas.js';
import { leerJSON } from './archivos.js';
import { escribirJSON, ErrorApp } from './productos.js';

const ARCHIVO = () => path.join(process.env.SEP_DATOS_DIR || path.join(RAIZ, 'mis_archivos', 'sep'), 'ajustes.json');

export const POR_DEFECTO = Object.freeze({
  // 'jd' = el método de Juan Diego (por defecto). 'anterior' = las reglas del 2026-12-02 (decidir() y decidirVentanas()).
  modo: 'jd',
  // SEP1: se decide con el promedio de los 2 días completos desde el último cambio (nunca por un día suelto)
  diasLectura: 2,
  // SEP2: escalar vertical
  escalar: {
    bajoMaximo: 20, // CPA de 2 días al menos 20 % bajo tu CPA máximo → subir
    sube: 50, // % que se sube
    muyBajo: 40, // CPA al menos 40 % bajo el máximo → «muy por debajo»
    subeMuyBajo: 100, // % que se sube cuando está muy por debajo
    tramo: { USD: 200, COP: 800000 }, // presupuesto diario desde el que solo se sube 25-30 % (por moneda; las demás usan USD)
    subeTramoMin: 25,
    subeTramoMax: 30,
    subidaNormalCpa: 10, // aviso: es normal que el CPA suba ~10 % en cada subida
    horaDesde: 0, // se aplica a medianoche: entre las 00:00…
    horaHasta: 5, // …y las 05:00, nunca durante el día
  },
  // SEP3: escalar horizontal
  horizontal: { videosPorConjunto: 3 },
  // SEP4: cuando empeora: a) renovar creativos → b) bajar 50 % → c) apagar
  empeora: { bajar: 50, diasCadena: 10 },
  // SEP5: regla del tercio
  tercio: { factor: 3, factorBarato: 4, paisesBaratos: ['GT', 'HN', 'SV', 'NI'], factorConversaciones: 3, comprasParaUsarla: 3 },
  // SEP6: dos familias
  familias: { ctrMin: 1, retencionMin: 25, cpcVeces: 1.5, impresionesMin: 500 },
  // SEP7: cost cap
  costCap: { diasEstables: 7, tolerancia: 25, puja: 20, comprasGanador: 3 },
  // SEP8: estructura por país
  estructura: { abo: ['CO'], cbo: ['GT', 'HN', 'SV', 'NI', 'CR', 'PA'] },
  // SEP10: tasa de acierto
  acierto: { dias: 30, comprasMin: 5, alerta: 10, anunciosMin: 5 },
  // SEP11: seguimiento a los 2 días de lo que apliques
  seguimiento: { tolerancia: 15 },
  // SEP9: canales (Kaleth, 2026-12-04). Primero el número de WhatsApp al que lleva el anuncio (el del conjunto en Meta):
  // +573229624139 → LucidBot, +573118978582 → iComfly. Si no, el nombre de la campaña: «LUCID» → LucidBot, «ICOMFLY» →
  // iComfly (en orden y sin importar mayúsculas). Lo demás → web.
  canales: {
    numeros: [{ numero: '+573229624139', canal: 'LucidBot' }, { numero: '+573118978582', canal: 'iComfly' }],
    reglas: [{ contiene: 'LUCID', canal: 'LucidBot' }, { contiene: 'ICOMFLY', canal: 'iComfly' }],
    otro: 'web',
  },
  // SEP9 y SEP3: tus productos (precio y costo para el ROI; campañas; avatares de la investigación)
  //   [{ id, nombre, precio, costo, campanas: [ids], avatares: [textos], avataresUsados: [textos] }]
  productos: [],
  // el link a Meta: lo que se le suma al link de Ads Manager (por ejemplo tus columnas guardadas)
  columnasMeta: '',
});

const num = (v, d, min = 0, max = 1e9) => (Number.isFinite(Number(v)) && v !== '' && v !== null ? Math.min(max, Math.max(min, Number(v))) : d);
const texto = (v, n = 80) => String(v ?? '').replace(/[\r\n]/g, ' ').trim().slice(0, n);
const paises = (v, d) => (Array.isArray(v) ? [...new Set(v.map((p) => texto(p, 2).toUpperCase()).filter((p) => /^[A-Z]{2}$/.test(p)))] : d);
const lista = (v, n = 20, largo = 80) => (Array.isArray(v) ? v.map((x) => texto(x, largo)).filter(Boolean).slice(0, n) : []);

/** Une lo guardado con los valores por defecto y limpia cada cifra (nunca deja un valor que rompa una regla). */
function limpiar(g = {}) {
  const d = POR_DEFECTO;
  const e = g.escalar || {};
  const tramo = {};
  for (const [m, v] of Object.entries({ ...d.escalar.tramo, ...(e.tramo && typeof e.tramo === 'object' ? e.tramo : {}) })) if (/^[A-Z]{3}$/.test(m)) tramo[m] = num(v, d.escalar.tramo[m] ?? 200, 1);
  const t = g.tercio || {};
  const f = g.familias || {};
  const c = g.costCap || {};
  const s = g.estructura || {};
  const a = g.acierto || {};
  return {
    modo: g.modo === 'anterior' ? 'anterior' : 'jd',
    diasLectura: Math.round(num(g.diasLectura, d.diasLectura, 1, 7)),
    escalar: {
      bajoMaximo: num(e.bajoMaximo, d.escalar.bajoMaximo, 0, 90),
      sube: num(e.sube, d.escalar.sube, 1, 300),
      muyBajo: num(e.muyBajo, d.escalar.muyBajo, 0, 95),
      subeMuyBajo: num(e.subeMuyBajo, d.escalar.subeMuyBajo, 1, 300),
      tramo,
      subeTramoMin: num(e.subeTramoMin, d.escalar.subeTramoMin, 1, 300),
      subeTramoMax: num(e.subeTramoMax, d.escalar.subeTramoMax, 1, 300),
      subidaNormalCpa: num(e.subidaNormalCpa, d.escalar.subidaNormalCpa, 0, 100),
      horaDesde: Math.round(num(e.horaDesde, d.escalar.horaDesde, 0, 23)),
      horaHasta: Math.round(num(e.horaHasta, d.escalar.horaHasta, 0, 23)),
    },
    horizontal: { videosPorConjunto: Math.round(num(g.horizontal?.videosPorConjunto, d.horizontal.videosPorConjunto, 1, 10)) },
    empeora: { bajar: num(g.empeora?.bajar, d.empeora.bajar, 1, 95), diasCadena: Math.round(num(g.empeora?.diasCadena, d.empeora.diasCadena, 2, 60)) },
    tercio: {
      factor: num(t.factor, d.tercio.factor, 1, 20),
      factorBarato: num(t.factorBarato, d.tercio.factorBarato, 1, 20),
      paisesBaratos: paises(t.paisesBaratos, d.tercio.paisesBaratos),
      factorConversaciones: num(t.factorConversaciones, d.tercio.factorConversaciones, 1, 50),
      comprasParaUsarla: Math.round(num(t.comprasParaUsarla, d.tercio.comprasParaUsarla, 1, 50)),
    },
    familias: {
      ctrMin: num(f.ctrMin, d.familias.ctrMin, 0, 20),
      retencionMin: num(f.retencionMin, d.familias.retencionMin, 0, 100),
      cpcVeces: num(f.cpcVeces, d.familias.cpcVeces, 1, 10),
      impresionesMin: Math.round(num(f.impresionesMin, d.familias.impresionesMin, 0, 1e7)),
    },
    costCap: {
      diasEstables: Math.round(num(c.diasEstables, d.costCap.diasEstables, 3, 30)),
      tolerancia: num(c.tolerancia, d.costCap.tolerancia, 1, 100),
      puja: num(c.puja, d.costCap.puja, 0, 200),
      comprasGanador: Math.round(num(c.comprasGanador, d.costCap.comprasGanador, 1, 100)),
    },
    estructura: { abo: paises(s.abo, d.estructura.abo), cbo: paises(s.cbo, d.estructura.cbo) },
    acierto: {
      dias: Math.round(num(a.dias, d.acierto.dias, 7, 90)),
      comprasMin: Math.round(num(a.comprasMin, d.acierto.comprasMin, 1, 100)),
      alerta: num(a.alerta, d.acierto.alerta, 0, 100),
      anunciosMin: Math.round(num(a.anunciosMin, d.acierto.anunciosMin, 1, 100)),
    },
    seguimiento: { tolerancia: num(g.seguimiento?.tolerancia, d.seguimiento.tolerancia, 0, 200) },
    canales: {
      reglas: Array.isArray(g.canales?.reglas)
        ? g.canales.reglas.slice(0, 10).map((r) => ({ contiene: texto(r?.contiene, 40), canal: texto(r?.canal, 30) })).filter((r) => r.contiene && r.canal)
        : d.canales.reglas.map((r) => ({ ...r })),
      numeros: Array.isArray(g.canales?.numeros)
        ? g.canales.numeros.slice(0, 10).map((r) => ({ numero: texto(r?.numero, 20).replace(/[^\d+]/g, ''), canal: texto(r?.canal, 30) })).filter((r) => r.numero.replace(/\D/g, '').length >= 7 && r.canal)
        : d.canales.numeros.map((r) => ({ ...r })),
      otro: texto(g.canales?.otro, 30) || d.canales.otro,
    },
    productos: (Array.isArray(g.productos) ? g.productos : []).slice(0, 40).map((p, i) => ({
      id: /^[a-z0-9-]{1,40}$/.test(String(p?.id || '')) ? p.id : `p${i + 1}`,
      nombre: texto(p?.nombre, 60),
      precio: p?.precio === null || p?.precio === '' || p?.precio === undefined ? null : num(p.precio, null, 0),
      costo: p?.costo === null || p?.costo === '' || p?.costo === undefined ? null : num(p.costo, null, 0),
      campanas: lista(p?.campanas, 40, 30).filter((x) => /^\d{1,30}$/.test(x)),
      avatares: lista(p?.avatares, 12, 120),
      avataresUsados: lista(p?.avataresUsados, 12, 120),
    })).filter((p) => p.nombre),
    columnasMeta: texto(g.columnasMeta, 300).replace(/^[?&]+/, ''),
  };
}

export function ajustes() {
  return limpiar(leerJSON(ARCHIVO()) || {});
}

export function guardarAjustes(cambios) {
  if (!cambios || typeof cambios !== 'object' || Array.isArray(cambios)) throw new ErrorApp(400, 'Manda los ajustes que quieres cambiar.');
  const actual = ajustes();
  const junto = { ...actual };
  for (const [k, v] of Object.entries(cambios)) {
    if (!(k in POR_DEFECTO)) continue;
    junto[k] = v && typeof v === 'object' && !Array.isArray(v) && POR_DEFECTO[k] && typeof POR_DEFECTO[k] === 'object' && !Array.isArray(POR_DEFECTO[k]) ? { ...actual[k], ...v } : v;
  }
  const limpio = limpiar(junto);
  fs.mkdirSync(path.dirname(ARCHIVO()), { recursive: true });
  escribirJSON(ARCHIVO(), limpio);
  return limpio;
}

export const _paraPruebas = { limpiar, ARCHIVO };
