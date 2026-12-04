// Prueba del método de Juan Diego en el S.E.P (lib/sep-metodo.js, reglas SEP1 a SEP11; 2026-12-04), con los casos
// simulados de lib/sep-casos.js (CPA máximo 20). No llama a Meta ni cobra nada.
//   node app/herramientas/probar-sep-metodo.mjs           -> las pruebas
//   node app/herramientas/probar-sep-metodo.mjs --tabla   -> además imprime la tabla de decisiones (la que ve Kaleth)
import path from 'node:path';
import { fileURLToPath } from 'node:url';

process.env.ANUNCIOS_MODO_PRUEBA = '1';
const APP = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const metodo = await import(path.join(APP, 'server', 'lib', 'sep-metodo.js'));
const { casos } = await import(path.join(APP, 'server', 'lib', 'sep-casos.js'));
const { _paraPruebas: aju, POR_DEFECTO } = await import(path.join(APP, 'server', 'lib', 'sep-ajustes.js'));
const ventanas = await import(path.join(APP, 'server', 'lib', 'sep-ventanas.js'));

let fallas = 0;
let pasan = 0;
const check = (que, ok, detalle) => {
  if (ok) pasan++;
  else fallas++;
  console.log(`${ok ? '  ok ' : '  MAL'}  ${que}${ok || detalle === undefined ? '' : `\n        ${JSON.stringify(detalle).slice(0, 900)}`}`);
};

const hoy = new Date('2026-12-10T10:00:00');
const todos = casos({ hoy });
const de = (k) => todos.find((c) => c.caso === k);
const revisar = (c, extra = {}) => metodo.revisarMetodo(c.anuncios, { cpaMax: c.cpaMax, aj: aju.limpiar({ ...(c.ajustes || {}), ...extra }), hoy, bitacora: c.bitacora || [], cuenta: 'act_100200303', moneda: 'USD' });
const filas = [];
const fila = (c, r, decision, detalle, regla) => filas.push({ caso: c.caso, titulo: c.titulo, datos: datosDe(c, r), espera: c.espera, sale: decision, regla, detalle });
const datosDe = (c, r) => {
  const u = r.conjuntos[0];
  const v = u?.lectura?.v2 || {};
  return `${u?.presupuestoDia ? `${u.presupuestoDia}/día · ` : ''}2 d: gasto ${v.gasto}, ${v.compras} compras${v.cpa !== null && v.cpa !== undefined ? `, CPA ${v.cpa}` : ''}`;
};

// ---------------------------------------------------------------- ajustes
check('Por defecto: modo Juan Diego; el modo anterior queda apagado', POR_DEFECTO.modo === 'jd' && aju.limpiar({}).modo === 'jd' && aju.limpiar({ modo: 'anterior' }).modo === 'anterior');
check('Una cifra mala en Ajustes no rompe la regla (se limita)', aju.limpiar({ escalar: { sube: -5, bajoMaximo: 500 } }).escalar.sube === 1 && aju.limpiar({ escalar: { bajoMaximo: 500 } }).escalar.bajoMaximo === 90);

// ---------------------------------------------------------------- SEP1 lectura de 2 días
const lec = metodo.lectura2([{ fecha: '2026-12-07', gasto: 10, compras: 1 }, { fecha: '2026-12-08', gasto: 10, compras: 1 }, { fecha: '2026-12-09', gasto: 30, compras: 1 }, { fecha: '2026-12-10', gasto: 99, compras: 0 }], { desde: '2026-12-07T15:00:00', dias: 2, hoy });
check('SEP1: lee los 2 días completos después del cambio (sin el día del cambio ni hoy)', lec.completa && lec.fechas.join(',') === '2026-12-08,2026-12-09' && lec.v2.gasto === 40 && lec.v2.cpa === 20, lec);

// ---------------------------------------------------------------- los casos
{
  const c = de('A');
  const r = revisar(c);
  const d = r.conjuntos[0].decision;
  fila(c, r, `${d.tipo} +${d.sube} % → ${d.presupuestoNuevo}/día, ${d.cuando}`, d.acciones[1], d.regla);
  check('A · escalar +50 % (50 → 75) esta noche, con el aviso del ~10 %', d.tipo === 'escalar-vertical' && d.sube === 50 && d.presupuestoNuevo === 75 && d.cuando === 'esta-noche' && /00:00 y las 05:00/.test(d.acciones[0]) && /~10 %/.test(d.acciones[1]), d);
}
{
  const c = de('A2');
  const d = revisar(c).conjuntos[0].decision;
  fila(c, revisar(c), `${d.tipo} +${d.sube} % → ${d.presupuestoNuevo}/día`, d.razones.at(-1), d.regla);
  check('A2 · muy por debajo: +100 % (50 → 100)', d.tipo === 'escalar-vertical' && d.sube === 100 && d.presupuestoNuevo === 100, d);
}
{
  const c = de('B');
  const d = revisar(c).conjuntos[0].decision;
  fila(c, revisar(c), `${d.tipo} +${d.sube.join('-')} % → ${d.presupuestoNuevo.join('-')}/día`, d.razones.at(-1), d.regla);
  check('B · más de US$200/día: solo +25-30 % (220 → 275-286)', d.tipo === 'escalar-vertical' && d.sube.join('-') === '25-30' && d.presupuestoNuevo.join('-') === '275-286', d);
}
for (const [k, tipo, paso, extra] of [['C', 'renovar', 'a'], ['C+2', 'bajar-50', 'b', (d) => d.presupuestoNuevo === 40], ['C+4', 'apagar', 'c']]) {
  const c = de(k);
  const r = revisar(c);
  const d = r.conjuntos[0].decision;
  fila(c, r, `${d.tipo} (paso ${d.paso})${d.presupuestoNuevo ? ` → ${d.presupuestoNuevo}/día` : ''}`, d.acciones[0], d.regla);
  check(`${k} · empeora: paso ${paso} = ${tipo}`, d.tipo === tipo && d.paso === paso && (!extra || extra(d)), d);
}
{
  const c = de("C'");
  const r = revisar(c);
  const d = r.conjuntos[0].decision;
  fila(c, r, d.tipo, d.razones.at(-1), d.regla);
  check("C' · un día malo suelto (CPA 40 y luego 8): sostener, nunca apagar", d.tipo === 'sostener' && r.conjuntos[0].lectura.v2.cpa < 20, d);
}
for (const [k, factor, valor] of [['D', 3, 30], ["D'", 4, 40]]) {
  const c = de(k);
  const r = revisar(c);
  const u = r.conjuntos[0];
  fila(c, r, `${u.decision.tipo} (esperado ${u.cpaEsperado.valor})`, u.decision.razones.find((x) => /tercio/.test(x)), u.decision.regla);
  check(`${k} · regla del tercio: 10 × ${factor} = ${valor} > 20 → no va a llegar → bajar 50 %`, u.decision.tipo === 'bajar-50' && u.decision.regla === 'SEP5' && u.cpaEsperado.factor === factor && u.cpaEsperado.valor === valor && u.cpaEsperado.llega === false, u);
}
{
  const c = de('E');
  const r = revisar(c);
  const u = r.conjuntos[0];
  fila(c, r, `${u.decision.tipo} · problema: ${u.familias.problema}`, u.familias.razones.join(' '), u.decision.regla);
  check('E · interacción mala + intención buena = problema de creativo → renovar (Fábrica)', u.familias.interaccion === 'mala' && u.familias.intencion === 'buena' && u.familias.problema === 'creativo' && u.decision.tipo === 'renovar', u.familias);
}
{
  const c = de('F');
  const r = revisar(c);
  const u = r.conjuntos[0];
  fila(c, r, `${u.decision.tipo} · problema: ${u.familias.problema}`, u.decision.acciones[0], u.decision.regla);
  check('F · interacción buena + intención mala = problema de oferta → revisa landing, combo o precio (sin gasto)', u.familias.problema === 'oferta' && u.decision.tipo === 'revisar-oferta' && /landing, el combo o el precio/.test(u.decision.acciones[0]), u);
}
{
  const c = de('G');
  const r = revisar(c);
  const cc = r.productos[0].costCap[0];
  fila(c, r, cc ? `cost cap: puja ${cc.puja}, post IDs ${cc.postIds.join(', ')}` : 'sin propuesta', cc?.texto, 'SEP7');
  check('G · 7+ días estables con CPA 13: proponer cost cap CBO, mismo post ID, puja 15,6', cc?.proponer && cc.puja === 15.6 && cc.cpaPromedio === 13 && cc.postIds.length === 1 && /CBO/.test(cc.texto), r.productos[0]);
}
{
  const c = de('H');
  const r = revisar(c);
  fila(c, r, `${r.avisos.length} avisos de estructura`, r.avisos.map((a) => a.texto).join(' · '), 'SEP8');
  check('H · Colombia en CBO y Guatemala en ABO: dos avisos de estructura', r.avisos.length === 2 && r.avisos.some((a) => /ABO, una campaña por producto/.test(a.texto)) && r.avisos.some((a) => /CBO con muchos productos/.test(a.texto)), r.avisos);
  check('H · en CBO la decisión es de la campaña (no del conjunto)', r.conjuntos.find((u) => u.nivel === 'campana')?.nombre === 'Colombia CBO', r.conjuntos.map((u) => [u.nivel, u.nombre]));
}
{
  const c = de('I');
  const r = revisar(c);
  const f = Object.fromEntries(r.roi.filas.map((x) => [x.producto, x]));
  fila(c, r, `ROI uno ${f['Producto uno']?.roi} (CPA ${f['Producto uno']?.cpa}) · dos ${f['Producto dos']?.roi} (CPA ${f['Producto dos']?.cpa})`, r.roi.recomendacion, 'SEP9');
  check('I · ROI: producto 1 (CPA 12) 0,4 y producto 2 (CPA 18) 0,9 → más presupuesto al 2', f['Producto uno']?.roi === 0.4 && f['Producto dos']?.roi === 0.9 && /Más presupuesto a «Producto dos»/.test(r.roi.recomendacion || ''), r.roi);
  {
    const porDefecto = aju.limpiar({});
    const propias = aju.limpiar({ canales: { reglas: [{ contiene: 'wa', canal: 'WhatsApp' }], otro: 'tienda' } });
    check(
      'I · el canal sale del nombre de la campaña: «LUCID» → LucidBot, «ICOMFLY» → iComfly, lo demás → web (editable)',
      f['Producto uno']?.canal === 'web' &&
        metodo.canalDe('Colágeno CO · Lucid · ABO', porDefecto) === 'LucidBot' &&
        metodo.canalDe({ campana: 'COL-ICOMFLY-01' }, porDefecto) === 'iComfly' &&
        metodo.canalDe('Colágeno CO web', porDefecto) === 'web' &&
        metodo.canalDe('Prueba WA', propias) === 'WhatsApp' &&
        metodo.canalDe('Otra', propias) === 'tienda'
    );
    check(
      'I · el número de WhatsApp manda: +573229624139 → LucidBot y 573118978582 (o 3118978582) → iComfly, aunque el nombre diga otra cosa',
      metodo.canalDe({ campana: 'Colágeno ICOMFLY', whatsapp: '573229624139' }, porDefecto) === 'LucidBot' &&
        metodo.canalDe({ campana: 'Colágeno', whatsapp: '+57 311 897 8582' }, porDefecto) === 'iComfly' &&
        metodo.canalDe({ campana: 'Colágeno', whatsapp: '3118978582' }, porDefecto) === 'iComfly' &&
        metodo.canalDe({ campana: 'Colágeno LUCID', whatsapp: '573000000000' }, porDefecto) === 'LucidBot' &&
        metodo.canalDe({ campana: 'Colágeno', whatsapp: '573000000000' }, porDefecto) === 'web' &&
        aju.limpiar({ canales: { numeros: [{ numero: 'abc', canal: 'X' }] } }).canales.numeros.length === 0
    );
  }
}
{
  const c = de('J');
  const r = revisar(c);
  const t = r.productos[0].tasaAcierto;
  fila(c, r, `${t.ganadores} de ${t.anuncios} (${t.porcentaje} %)`, t.texto, 'SEP10');
  check('J · 1 ganador de 12 (8 %): «el problema es el creativo»', t.ganadores === 1 && t.anuncios === 12 && t.alerta && /el problema es el creativo/.test(t.texto), t);
}
{
  const c = de('K');
  const r = revisar(c);
  const s = r.seguimiento[0];
  fila(c, r, `seguimiento: CPA ${s.cpaAntes} → ${s.cpaAhora}`, s.texto, 'SEP11');
  check('K · subiste 50 % y el CPA pasó de 5 a 7: vuelve al presupuesto anterior o sube creativos nuevos', s.listo && s.cpaAntes === 5 && s.cpaAhora === 7 && /vuelve al presupuesto anterior o sube creativos nuevos/.test(s.texto), s);
  check('K · el último cambio sale de tu bitácora', r.conjuntos[0].lectura.cambio?.fuente === 'bitacora', r.conjuntos[0].lectura.cambio);
}
{
  const c = de('L');
  const r = revisar(c);
  const h = r.productos[0].horizontal;
  fila(c, r, `${h?.conjuntos?.length || 0} conjuntos nuevos × ${h?.conjuntos?.[0]?.videos} videos`, h?.texto, 'SEP3');
  check('L · ganador con 2 avatares sin usar: 2 conjuntos nuevos, 3 videos cada uno, link a la Fábrica', h?.proponer && h.conjuntos.length === 2 && h.conjuntos.every((x) => x.videos === 3 && /#\/fabrica\?producto=colageno&pedido=horizontal&avatar=/.test(x.link)), h);
}
{
  const c = de('M');
  const r = revisar(c);
  const d = r.conjuntos[0].decision;
  fila(c, r, d.tipo, d.razones[0], d.regla);
  check('M · cambio de presupuesto hace 1 día: «esperando lectura»', d.tipo === 'esperando' && /faltan 2 días/.test(d.razones[0]), d);
}
{
  // N · modo anterior: un ganador de 14 días con las reglas del 2026-12-02 dice «Duplica su conjunto»
  const c = de('A2');
  const fuerte = { ...c.anuncios[0], serie: c.anuncios[0].serie.map((d) => ({ ...d, gasto: 50, compras: 5, ingresos: 225 })) };
  const ant = ventanas.decidirVentanas(fuerte, { roas: 2, cpa: 20 }, { hoy });
  const jd = metodo.revisarMetodo([fuerte], { cpaMax: 20, aj: aju.limpiar({}), hoy, cuenta: 'act_1' }).conjuntos[0].decision;
  filas.push({ caso: 'N', titulo: 'Modo anterior', datos: '14 d: CPA 10, ROAS 4,5', espera: '«Duplica su conjunto», como antes', sale: `anterior: ${ant.tipo} · método: ${jd.tipo} +${jd.sube} %`, regla: 'modo', detalle: ant.acciones[0] });
  check('N · con el modo anterior el mismo ganador dice «Duplica su conjunto» (y con el método, subir el presupuesto)', ant.tipo === 'escalar' && /Duplica su conjunto/.test(ant.acciones[0]) && jd.tipo === 'escalar-vertical', { ant: ant.acciones, jd });
}
{
  // de abajo arriba: un anuncio malo dentro de un conjunto que va bien → renovar solo ese anuncio
  const c = de('A');
  const bueno = c.anuncios[0];
  const flojo = { ...bueno, id: '99', nombre: 'Flojo', serie: bueno.serie.map((d) => ({ ...d, gasto: 10, compras: 0, impresiones: 3000, clics: 15, pagosIniciados: 6, vistas3s: 300 })) };
  const r = metodo.revisarMetodo([bueno, flojo], { cpaMax: 20, aj: aju.limpiar({}), hoy, cuenta: 'act_1' });
  const a = r.anuncios.find((x) => x.id === '99');
  check('De abajo arriba: el conjunto no se toca por un anuncio malo; se renueva solo ese anuncio', a.decision.tipo === 'renovar' && a.decision.nivel === 'anuncio' && r.conjuntos[0].decision.tipo !== 'apagar', { a: a.decision, u: r.conjuntos[0].decision.tipo });
}
check('Cada decisión trae regla, razones, acciones y el link a Meta', todos.every((c) => revisar(c).conjuntos.every((u) => /^SEP\d+$/.test(u.decision.regla) && u.decision.razones.length && u.decision.acciones.length && /^https:\/\/adsmanager\.facebook\.com\//.test(u.link))));
check('Sin CPA máximo no inventa: pide escribirlo', metodo.revisarMetodo(de('A').anuncios, { cpaMax: null, aj: aju.limpiar({}), hoy }).conjuntos[0].decision.razones[0].includes('Falta tu CPA máximo'));
check('Las columnas de Ajustes van en el link a Meta', /&columns=a%2Cb$|&columns=a,b$/.test(metodo.linkMeta('conjunto', '13', 'act_5', aju.limpiar({ columnasMeta: 'columns=a,b' }))));

if (process.argv.includes('--tabla')) {
  const esc = (t) => String(t ?? '').replace(/\|/g, '/');
  console.log('\n| Caso | Qué pasa | Datos simulados (CPA máx. 20) | Debe decir | Dice el S.E.P | Regla | Por qué / qué hacer |');
  console.log('|---|---|---|---|---|---|---|');
  for (const f of filas) console.log(`| ${f.caso} | ${esc(f.titulo)} | ${esc(f.datos)} | ${esc(f.espera)} | **${esc(f.sale)}** | ${f.regla} | ${esc(f.detalle)} |`);
}

console.log(`\n  ${pasan} bien, ${fallas} mal\n`);
process.exit(fallas ? 1 : 0);
