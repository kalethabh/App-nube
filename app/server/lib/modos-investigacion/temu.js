// El puntaje del Radar Temu: la misma fórmula de scripts/score.py del método (en el material privado de
// .claude/skills/_externo/), pasada a JS para que la app lo calcule sola (la IA no corre scripts). Agrupa los anuncios por producto
// (goods_id) y suma:
//   creativo propio nuevo (3 días o menos) +2 · +1 por cada creativo, página o mercado extra ·
//   subida de posiciones en 7 días de 100/300/700: +1/+2/+3 · días al aire 7/14/30: +1/+2/+3 · 5 o más duplicados +2 ·
//   alcance en la UE creciendo +1 · +2 por cada corrida anterior en la que ya apareció.
const ROPA = /\b(fashion|outfit|dress|vestido|jacket|chaqueta|hoodie|sudadera|legging|blusa|camisa|pantal[oó]n|jeans|falda|skirt|ropa|moda|lingerie|lencer[ií]a|bikini|swimsuit)\b/i;
const n = (x) => (Number.isFinite(Number(x)) ? Number(x) : 0);

export function puntaje(ads, diasHistorial = 0) {
  const creativos = new Set(ads.map((a) => a.media)).size;
  const paginas = new Set(ads.map((a) => a.page)).size;
  const mercados = new Set(ads.map((a) => a.mercado || '')).size;
  const dmax = Math.max(...ads.map((a) => n(a.dias)));
  const dl = Math.max(...ads.map((a) => n(a.rank_delta)));
  const du = Math.max(...ads.map((a) => n(a.duplicados)));
  const crec = Math.max(...ads.map((a) => n(a.crec_ue)));
  const nuevoPropio = ads.some((a) => a.tipo === 'propio' && n(a.dias ?? 99) <= 3);
  let s = nuevoPropio ? 2 : 0;
  s += Math.max(0, creativos - 1) + (paginas - 1) + (mercados - 1);
  s += dl >= 700 ? 3 : dl >= 300 ? 2 : dl >= 100 ? 1 : 0;
  s += dmax >= 30 ? 3 : dmax >= 14 ? 2 : dmax >= 7 ? 1 : 0;
  s += du >= 5 ? 2 : 0;
  s += crec > 0 ? 1 : 0;
  s += 2 * diasHistorial;
  return { puntaje: s, creativos, dias_max: dmax, rank_delta_max: dl, duplicados_max: du, nuevo_propio: nuevoPropio };
}

/** anuncios -> { [goods]: { puntaje, …, ropa_probable } } (historial: { [goods]: número de corridas anteriores }) */
export function puntuar(anuncios = [], historial = {}) {
  const grupos = new Map();
  for (const a of Array.isArray(anuncios) ? anuncios : []) {
    if (!a || !a.goods) continue;
    const g = String(a.goods);
    if (!grupos.has(g)) grupos.set(g, []);
    grupos.get(g).push(a);
  }
  const r = {};
  for (const [g, lst] of grupos) {
    const copies = lst.map((a) => String(a.copy || '')).join(' | ');
    r[g] = { ...puntaje(lst, n(historial[g])), ropa_probable: ROPA.test(copies) };
  }
  return r;
}
