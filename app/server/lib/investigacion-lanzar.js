// Qué se lanza cuando el usuario toca «Investigar» (encargo E8, 2026-12-02). Aquí se decide, con las reglas de
// investigacion-politica.js, si se reutiliza lo vigente y si la competencia (TrendTrack, que gasta créditos) corre:
//
//   · La competencia SOLO corre con `conCompetencia: true` Y `confirmoCreditos: true` (el sí del usuario al estimado).
//     Sin el sí no se llama a TrendTrack: responde `{ necesitaConfirmar: true, creditos }`.
//   · Una investigación vigente (menos de N días, mismo país) se reutiliza; `actualizar: true` la rehace.
import * as apifyReal from './apify-reddit.js';
import { estimarCreditos, leerVigenciaDias, vigencia, PAIS_POR_DEFECTO } from './investigacion-politica.js';

//   · (2026-12-04) Reddit con Apify: `conReddit: true` + `planReddit` + `confirmoReddit: true` (el sí al costo mostrado).
//     Sin clave, sigue con la búsqueda web. Si el costo pasa el tope (`topeReddit` o el de Ajustes), no se lanza nada.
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

  // 1) el mercado
  const previa = vigencia({ ...deps.mercado.estadoVigente(id), pedido, dias });
  const reutilizar = previa.hay && previa.vigente && !actualizar;
  // (2026-12-04) Reddit con Apify, antes del mercado: sin clave sigue con la web; sin el sí al costo NO se lanza nada
  // (ni el mercado ni la competencia) y vuelve el costo para mostrarlo; si pasa el tope, tampoco.
  let reddit = { omitida: 'no-pedido' };
  if (b.conReddit === true && !reutilizar) {
    const ap = deps.apify;
    const plan = ap.normalizarPlan(b.planReddit || {});
    const costo = ap.estimar(plan, b.topeReddit);
    if (!ap.hayClave()) reddit = { omitida: 'sin-clave', motivo: 'No hay clave de Apify en Ajustes: sigo con la búsqueda web.' };
    else if (costo.vacio) return { tarea: null, mercado: { esperando: 'reddit' }, competencia: { omitida: 'esperando-reddit' }, reddit: { necesitaPlan: true, costo } };
    else if (costo.pasaTope) return { tarea: null, mercado: { esperando: 'reddit' }, competencia: { omitida: 'esperando-reddit' }, reddit: { pasaTope: true, costo, plan, ajustado: ap.ajustarAlTope(plan, costo.topeUsd) } };
    else if (b.confirmoReddit !== true) return { tarea: null, mercado: { esperando: 'reddit' }, competencia: { omitida: 'esperando-reddit' }, reddit: { necesitaConfirmar: true, costo, plan } };
    else reddit = { pedido: true, plan, costo };
  } else if (b.conReddit === true) reddit = { omitida: 'reutilizada' };

  let mercado;
  if (reutilizar) mercado = { reutilizada: true, fecha: previa.fecha, edadDias: previa.edadDias, dias };
  else mercado = deps.mercado.investigar(id, { pais, reddit: reddit.pedido ? { plan: reddit.plan, topeUsd: reddit.costo.topeUsd } : { estado: reddit.omitida || 'no-pedido', motivo: reddit.motivo || null } });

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
