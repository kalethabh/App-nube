// Qué se lanza cuando el usuario toca «Investigar» (encargo E8, 2026-12-02). Aquí se decide, con las reglas de
// investigacion-politica.js, si se reutiliza lo vigente y si la competencia (TrendTrack, que gasta créditos) corre:
//
//   · La competencia SOLO corre con `conCompetencia: true` Y `confirmoCreditos: true` (el sí del usuario al estimado).
//     Sin el sí no se llama a TrendTrack: responde `{ necesitaConfirmar: true, creditos }`.
//   · Una investigación vigente (menos de N días, mismo país) se reutiliza; `actualizar: true` la rehace.
import * as apifyReal from './apify-reddit.js';
import { estimarTodo, extrasLimpios } from './investigacion-reddit.js';
import { estimarCreditos, leerVigenciaDias, vigencia, PAIS_POR_DEFECTO } from './investigacion-politica.js';

//   · (2026-12-04) Reddit con Apify es parte FIJA de cada investigación (Kaleth): entra solo, salvo `conReddit: false`
//     (solo para pruebas y llamadas internas). Necesita `planReddit` + `confirmoReddit: true` (el sí al costo mostrado).
//     `fuentesExtra: ['amazon'|'youtube'|'tiktok']` suma esas fuentes (apagadas por defecto) al mismo costo y tope.
//     Sin clave, sigue con la búsqueda web y lo avisa. Si el total pasa el tope (`topeReddit` o el de Ajustes), no se lanza nada.
//   · `soloVoz: true` («Leer Reddit ahora»): solo lee Reddit (y lo marcado) y se lo suma a la investigación hecha.
/** `deps`: { mercado: { investigar, estadoVigente }, competencia: { investigar, estadoVigente }, apify? } (se inyectan en las pruebas). */
export function lanzar(id, cuerpo = {}, deps) {
  deps = { apify: apifyReal, ...deps };
  const b = cuerpo || {};
  const dias = leerVigenciaDias(id);
  const pais = String(b.pais || '').trim() || null;
  const pedido = pais || PAIS_POR_DEFECTO;
  const actualizar = b.actualizar === true;

  // solo los conceptos para Meta: sin internet ni TrendTrack, sobre la investigación hecha
  if (b.soloAndromeda === true) return { ...deps.mercado.investigar(id, { pais, soloAndromeda: true }), competencia: { omitida: 'solo-andromeda' } };

  const extras = extrasLimpios(b.fuentesExtra);
  const esperando = (reddit) => ({ tarea: null, mercado: { esperando: 'reddit' }, competencia: { omitida: 'esperando-reddit' }, reddit });
  // el costo de Apify: Reddit + lo marcado, contra el mismo tope por corrida
  const costoApify = (plan) => {
    const t = (deps.estimarTodo || estimarTodo)(plan, { extras, pais, topeUsd: b.topeReddit });
    return { ...t.reddit, costoReddit: t.reddit.costoUsd, costoUsd: t.costoUsd, pasaTope: t.pasaTope, porFuente: t.porFuente, extras, texto: t.texto };
  };
  const revisarApify = () => {
    const ap = deps.apify;
    const plan = ap.normalizarPlan(b.planReddit || {});
    const costo = costoApify(plan);
    if (!ap.hayClave()) return { omitida: 'sin-clave', motivo: 'Falta la clave de Apify (Ajustes › Apify): sigo con la búsqueda web.' };
    if (costo.vacio) return { espera: { necesitaPlan: true, costo } };
    if (costo.pasaTope) return { espera: { pasaTope: true, costo, plan, ajustado: ap.ajustarAlTope(plan, Math.max(0.05, costo.topeUsd - (costo.costoUsd - costo.costoReddit))) } };
    if (b.confirmoReddit !== true) return { espera: { necesitaConfirmar: true, costo, plan } };
    return { pedido: true, plan, costo };
  };

  // «Leer Reddit ahora» (la investigación salió sin Reddit): solo la voz, con el mismo sí al costo
  if (b.soloVoz === true) {
    const r = revisarApify();
    if (r.omitida) throw Object.assign(new Error('Falta la clave de Apify: ponla en Ajustes › Apify y vuelve a tocar «Leer Reddit ahora».'), { status: 409 });
    if (r.espera) return esperando(r.espera);
    return { ...deps.mercado.investigar(id, { pais, soloVoz: true, reddit: { plan: r.plan, topeUsd: r.costo.topeUsd, extras } }), competencia: { omitida: 'solo-voz' }, reddit: r };
  }

  // 1) el mercado
  const previa = vigencia({ ...deps.mercado.estadoVigente(id), pedido, dias });
  const reutilizar = previa.hay && previa.vigente && !actualizar;
  // (2026-12-04) Reddit con Apify, antes del mercado: sin clave sigue con la web; sin el sí al costo NO se lanza nada
  // (ni el mercado ni la competencia) y vuelve el costo para mostrarlo; si pasa el tope, tampoco.
  let reddit = { omitida: 'no-pedido' };
  const conReddit = b.conReddit !== false;
  if (conReddit && !reutilizar) {
    const r = revisarApify();
    if (r.espera) return esperando(r.espera);
    reddit = r;
  } else if (conReddit) reddit = { omitida: 'reutilizada' };

  let mercado;
  if (reutilizar) mercado = { reutilizada: true, fecha: previa.fecha, edadDias: previa.edadDias, dias };
  else mercado = deps.mercado.investigar(id, { pais, reddit: reddit.pedido ? { plan: reddit.plan, topeUsd: reddit.costo.topeUsd, extras } : { estado: reddit.omitida || 'no-pedido', motivo: reddit.motivo || null } });

  // 2) la competencia (TrendTrack): opcional, y nunca sin el sí
  let competencia;
  if (b.conCompetencia !== true) competencia = { omitida: 'apagada' };
  else {
    const c = vigencia({ ...deps.competencia.estadoVigente(id), pedido, dias });
    const creditos = estimarCreditos({ brandtracker: b.brandtracker === true });
    if (c.hay && c.vigente && !actualizar) competencia = { reutilizada: true, fecha: c.fecha, edadDias: c.edadDias, dias };
    else if (b.confirmoCreditos !== true) competencia = { necesitaConfirmar: true, creditos };
    else {
      try {
        competencia = deps.competencia.investigar(id, { enlace: String(b.competencia || ''), pais: pais || '', buscar: true, brandtracker: b.brandtracker === true });
      } catch (e) {
        competencia = { error: e.message };
      }
    }
  }
  return { tarea: mercado.tarea ?? null, mercado, competencia, reddit };
}
