// LA FÁBRICA · LAS REGLAS (2026-12-04, AG-video-creativo). Dos fuentes que NUNCA se mezclan:
//
//   1. Las 20 reglas de Juan Diego Libreros (método de investigación y sistema creativo), aprobadas por Kaleth el
//      2026-12-04. Viven en .claude/skills/_externo/ecomm-x/sistema-creativo/reglas-fabrica.json con sus citas exactas
//      de la transcripción. La Fábrica solo las lee: cada recomendación cita una de ellas (E1-E4, S1-S5, G1-G4, A1-A2,
//      F1-F5). Sin regla que la respalde, la recomendación no sale.
//   2. Las reglas de Kaleth (K1-K14): sus respuestas a lo que el documento no decía. Son valores por defecto que él
//      cambia en «Ajustes de la Fábrica» y se guardan en <dir>/ajustes.json. La pantalla las muestra como «Tus reglas».
//
//   reglasJD()                 -> { estado, reglas: [{ id, grupo, sit, hacer, app, citas }] }
//   reglaJD(id)                -> la regla o null
//   citaDe(id, n)              -> la cita n de la regla (texto exacto)
//   leerAjustes()              -> los valores de Kaleth (los guardados sobre los de por defecto)
//   guardarAjustes(cambios)    -> valida y guarda; devuelve los nuevos
//   describirReglasKaleth(a)   -> [{ id, titulo, texto, editable }] para la pantalla
//   dirFabrica()               -> la carpeta de datos de la Fábrica (aparte en modo prueba con otro puerto)
import fs from 'node:fs';
import path from 'node:path';
import { RAIZ, TEMP, PUERTO_DE_PRUEBA } from '../rutas.js';
import { leerJSON } from '../archivos.js';
import { escribirJSON, ErrorApp } from '../productos.js';

export const RUTA_REGLAS_JD = path.join(RAIZ, '.claude', 'skills', '_externo', 'ecomm-x', 'sistema-creativo', 'reglas-fabrica.json');

/** La carpeta de la Fábrica: temp/_fabrica (o la del modo prueba de otro puerto, o FABRICA_DIR en las pruebas). */
export function dirFabrica() {
  if (process.env.FABRICA_DIR) return process.env.FABRICA_DIR;
  return PUERTO_DE_PRUEBA ? path.join(TEMP, `_modo-prueba-${PUERTO_DE_PRUEBA}`, 'fabrica') : path.join(TEMP, '_fabrica');
}

let memoJD = null;
export function reglasJD() {
  try {
    const st = fs.statSync(RUTA_REGLAS_JD);
    if (memoJD?.m === st.mtimeMs) return memoJD.v;
    const d = JSON.parse(fs.readFileSync(RUTA_REGLAS_JD, 'utf8'));
    const v = { estado: d.estado || '', fuente: d.fuente || '', reglas: Array.isArray(d.reglas) ? d.reglas : [] };
    memoJD = { m: st.mtimeMs, v };
    return v;
  } catch {
    return { estado: 'no encontrado', fuente: '', reglas: [] };
  }
}
export const reglaJD = (id) => reglasJD().reglas.find((r) => r.id === id) || null;
export const citaDe = (id, n = 0) => {
  const r = reglaJD(id);
  return r?.citas?.[Math.min(n, (r.citas?.length || 1) - 1)] || '';
};

// ---------------------------------------------------------------- las reglas de Kaleth (K1-K18)

/** Los estilos de la app que la Fábrica puede proponer (las claves de lib/anuncios-nuevos.js ESTILOS + sketch). */
export const ESTILOS_FABRICA = {
  sketch: 'Sketch de comedia',
  'estilo-pixar': 'Estilo Pixar',
  'zack-d-films': 'Zack D Films',
  claymation: 'Claymation',
  crochet: 'Crochet',
  'estilo-lego': 'Estilo Lego',
  'talking-object-pixar': 'Objeto parlante',
  musical: 'Musical',
  ugc: 'UGC',
  podcast: 'Podcast',
  'realista-narrado': 'Realista con narrador',
  estatico: 'Anuncios de imagen',
};

export const AJUSTES_POR_DEFECTO = Object.freeze({
  // K1 fatiga: frecuencia mayor a 2,5 en los últimos 7 días (igual que el S.E.P)
  fatigaFrecuencia: 2.5,
  fatigaDias: 7,
  // K2 (método de Juan Diego, 2026-12-04): se decide con los 2 días completos desde el último cambio; 3/5/14 son
  // contexto. Si el S.E.P todavía no manda esa lectura (modo anterior), deciden 5 y 14 y lo nuevo espera `diasNuevo`.
  diasNuevo: 3,
  // K3 la mezcla TOFU/MOFU/BOFU de cada situación (S1 es de Juan Diego; S2-S5 de Kaleth)
  mezcla: { S1: [70, 20, 10], S2: [30, 50, 20], S3: [20, 30, 50], S4: [50, 30, 20], S5: [20, 20, 60], estable: [50, 30, 20] },
  // K4 por producto activo y por semana
  creativosSemana: 8,
  topeSemanaUsd: 25,
  // K5 «Demostración» y «Autoridad médica»
  demostracion: ['ugc', 'realista-narrado'],
  autoridad: ['zack-d-films', 'realista-narrado'],
  // K6 testimonios y antes y después
  testimonios: 'ugc',
  antesDespues: 'realista-narrado',
  // K9 suma los pedidos confirmados de iComfly si está conectado
  sumarIcomfly: true,
  // K13 (Kaleth, 2026-12-04: opción A) situación 3: compras por debajo de esta parte de los carritos
  carritosACompra: 0.33,
  // K14 (Kaleth, 2026-12-04: opción A) la mezcla cuando vende estable (ninguna situación de S1 a S4): mezcla.estable
  // K16 reemplazo listo: un ganador sin variación hecha sale en la revisión diaria (antes de pasar fatigaFrecuencia)
});

/** Las acciones de «Producir» que cuentan como variación (reemplazo) de un ganador (K16). */
export const ACCIONES_VARIACION = ['reciclar', 'escalar', 'mas-ganchos'];
/** Las decisiones del S.E.P que marcan un ganador (contrato v2 y el de antes). */
export const DECISIONES_GANADOR = ['escalar', 'escalar-vertical', 'escalar-horizontal', 'cost-cap'];

const r2 = (n) => Math.round(n * 100) / 100;
const archivoAjustes = () => path.join(dirFabrica(), 'ajustes.json');

export function leerAjustes() {
  const g = leerJSON(archivoAjustes()) || {};
  const a = { ...AJUSTES_POR_DEFECTO, ...g, mezcla: { ...AJUSTES_POR_DEFECTO.mezcla, ...(g.mezcla || {}) } };
  return a;
}

const enRango = (v, min, max) => Number.isFinite(Number(v)) && Number(v) >= min && Number(v) <= max;
const estiloValido = (e) => typeof e === 'string' && e in ESTILOS_FABRICA && e !== 'estatico';

/** Guarda los cambios de «Ajustes de la Fábrica». Lo que no valga se rechaza con un mensaje claro. */
export function guardarAjustes(cambios = {}) {
  const a = leerAjustes();
  const c = cambios && typeof cambios === 'object' ? cambios : {};
  if ('fatigaFrecuencia' in c) {
    if (!enRango(c.fatigaFrecuencia, 1, 10)) throw new ErrorApp(400, 'La frecuencia de fatiga va de 1 a 10.');
    a.fatigaFrecuencia = r2(Number(c.fatigaFrecuencia));
  }
  if ('fatigaDias' in c) {
    if (!enRango(c.fatigaDias, 3, 30)) throw new ErrorApp(400, 'Los días para medir la fatiga van de 3 a 30.');
    a.fatigaDias = Math.round(Number(c.fatigaDias));
  }
  if ('diasNuevo' in c) {
    if (!enRango(c.diasNuevo, 0, 14)) throw new ErrorApp(400, 'Los días en que no se toca lo nuevo van de 0 a 14.');
    a.diasNuevo = Math.round(Number(c.diasNuevo));
  }
  if ('mezcla' in c) {
    const m = { ...a.mezcla };
    for (const [s, v] of Object.entries(c.mezcla || {})) {
      if (!/^(S[1-5]|estable)$/.test(s)) continue;
      if (!Array.isArray(v) || v.length !== 3 || !v.every((x) => enRango(x, 0, 100))) throw new ErrorApp(400, `La mezcla de ${s} lleva tres porcentajes (TOFU, MOFU y BOFU).`);
      const n = v.map((x) => Math.round(Number(x)));
      if (n[0] + n[1] + n[2] !== 100) throw new ErrorApp(400, `La mezcla de ${s} tiene que sumar 100 % (hoy suma ${n[0] + n[1] + n[2]} %).`);
      m[s] = n;
    }
    a.mezcla = m;
  }
  if ('creativosSemana' in c) {
    if (!enRango(c.creativosSemana, 1, 40)) throw new ErrorApp(400, 'Los creativos por semana van de 1 a 40.');
    a.creativosSemana = Math.round(Number(c.creativosSemana));
  }
  if ('topeSemanaUsd' in c) {
    if (!enRango(c.topeSemanaUsd, 1, 1000)) throw new ErrorApp(400, 'El tope de gasto por semana va de US$1 a US$1.000.');
    a.topeSemanaUsd = r2(Number(c.topeSemanaUsd));
  }
  for (const k of ['demostracion', 'autoridad']) {
    if (!(k in c)) continue;
    const l = Array.isArray(c[k]) ? [...new Set(c[k])].filter(estiloValido) : [];
    if (!l.length) throw new ErrorApp(400, 'Elige al menos un estilo.');
    a[k] = l;
  }
  for (const k of ['testimonios', 'antesDespues']) {
    if (!(k in c)) continue;
    if (!estiloValido(c[k])) throw new ErrorApp(400, 'Ese estilo no existe en la app.');
    a[k] = c[k];
  }
  if ('sumarIcomfly' in c) a.sumarIcomfly = Boolean(c.sumarIcomfly);
  if ('carritosACompra' in c) {
    if (!enRango(c.carritosACompra, 0.05, 0.95)) throw new ErrorApp(400, 'La parte de carritos que terminan en compra va de 5 % a 95 %.');
    a.carritosACompra = r2(Number(c.carritosACompra));
  }
  fs.mkdirSync(dirFabrica(), { recursive: true });
  const { mezcla, ...resto } = a;
  escribirJSON(archivoAjustes(), { ...resto, mezcla, actualizado: new Date().toISOString() });
  return leerAjustes();
}

const nombresDe = (l) => l.map((e) => ESTILOS_FABRICA[e] || e).join(' o ');
const pct = (m) => `${m[0]}/${m[1]}/${m[2]}`;

/** Las reglas de Kaleth en palabras, para «Ajustes de la Fábrica» y la pantalla. */
export function describirReglasKaleth(a = leerAjustes()) {
  return [
    { id: 'K1', titulo: 'Fatiga', texto: `Frecuencia mayor a ${String(a.fatigaFrecuencia).replace('.', ',')} en los últimos ${a.fatigaDias} días (igual que el S.E.P).`, editable: true },
    { id: 'K2', titulo: 'Lectura de 2 días', texto: `Se decide con el promedio de los 2 días completos desde el último cambio (el mismo del S.E.P), nunca por un día malo suelto. Las ventanas de 3, 5 y 14 días quedan como contexto. Lo que no tiene sus 2 días espera. (Si el S.E.P está en su modo anterior: deciden 5 y 14 días y lo nuevo espera ${a.diasNuevo} días.)`, editable: true },
    { id: 'K3', titulo: 'Mezcla TOFU/MOFU/BOFU', texto: `S1 ${pct(a.mezcla.S1)} · S2 ${pct(a.mezcla.S2)} · S3 ${pct(a.mezcla.S3)} · S4 ${pct(a.mezcla.S4)} con formatos nuevos y guiones reciclados · S5 ${pct(a.mezcla.S5)}.`, editable: true },
    { id: 'K4', titulo: 'Cantidad y tope', texto: `${a.creativosSemana} creativos por semana y por producto activo (videos y estáticos), con un tope de US$${a.topeSemanaUsd} de generación.`, editable: true },
    { id: 'K5', titulo: 'Demostración y autoridad médica', texto: `Demostración = ${nombresDe(a.demostracion)} con el producto en mano. Autoridad médica = explicación del mecanismo en ${nombresDe(a.autoridad)} con un experto como personaje, sin decir que es un médico real ni prometer curas.`, editable: true },
    { id: 'K6', titulo: 'Testimonios y antes y después', texto: `Testimonios → ${ESTILOS_FABRICA[a.testimonios]}; antes y después → ${ESTILOS_FABRICA[a.antesDespues]}.`, editable: true },
    { id: 'K7', titulo: 'Campañas de cada producto', texto: 'Eliges una vez qué campañas de Meta son de cada producto; la Fábrica te sugiere la relación por el nombre de la campaña.', editable: false },
    { id: 'K8', titulo: 'Sin investigación', texto: 'La Fábrica no arranca: te propone hacer primero la investigación, con su costo.', editable: false },
    { id: 'K9', titulo: 'Datos de conversión', texto: `Vistas de página, agregados al carrito y compras de Meta${a.sumarIcomfly ? '; si iComfly está conectado, suma los pedidos confirmados' : ''}.`, editable: true },
    { id: 'K10', titulo: 'Temporada de oferta', texto: 'Un interruptor por producto, que tú prendes y apagas. Prendido, el producto pasa a la situación 5.', editable: false },
    { id: 'K11', titulo: 'Virales o genéricos', texto: 'Por ahora la Fábrica no los atiende. Pendiente para después.', editable: false, pendiente: true },
    { id: 'K12', titulo: 'Sofisticación nivel 4', texto: 'Avisa «revisa el producto» y no propone gasto.', editable: false },
    { id: 'K14', titulo: 'Vende estable', texto: `Si no aplica ninguna situación de S1 a S4: ${pct(a.mezcla.estable)}, repitiendo el guion ganador en otros formatos.`, editable: true },
    { id: 'K13', titulo: 'Muchos carritos y pocas compras', texto: `Situación 3 cuando las compras son menos del ${Math.round(a.carritosACompra * 100)} % de los carritos en los 2 días de lectura y en 14 días.`, editable: true },
    { id: 'K15', titulo: 'Variar un ganador', texto: 'La primera opción es re-envasar el mismo guion en otro formato (UGC → animado, drama → podcast). Cambiar solo el gancho va de segunda.', editable: false },
    { id: 'K16', titulo: 'Reemplazo listo', texto: `Cada ganador activo tiene al menos 1 variación hecha antes de que su frecuencia pase ${String(a.fatigaFrecuencia).replace('.', ',')}. Si no la tiene, sale en la revisión diaria.`, editable: false },
    { id: 'K17', titulo: 'Clonar un video', texto: 'Se conserva la velocidad y la entonación de la voz original, cada escena lleva su fotograma del original como referencia y el avatar tiene rasgos del país de venta.', editable: false },
    { id: 'K18', titulo: 'Creativo u oferta (del S.E.P)', texto: 'Si el S.E.P ve que la gente no se detiene ni hace clic (interacción mala) pero sí quiere comprar, es el creativo: la Fábrica propone creativos nuevos. Si se detiene y hace clic pero no compra, es la oferta: aviso para revisar la landing, el combo o el precio, sin gasto.', editable: false },
  ];
}
