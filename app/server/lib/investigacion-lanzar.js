// Qué se lanza cuando el usuario toca «Investigar» (encargo E8, 2026-12-02). Aquí se decide, con las reglas de
// investigacion-politica.js, si se reutiliza lo vigente y si la competencia (TrendTrack, que gasta créditos) corre:
//
//   · La competencia SOLO corre con `conCompetencia: true` Y `confirmoCreditos: true` (el sí del usuario al estimado).
//     Sin el sí no se llama a TrendTrack: responde `{ necesitaConfirmar: true, creditos }`.
//   · Una investigación vigente (menos de N días, mismo país) se reutiliza; `actualizar: true` la rehace.
import { estimarCreditos, leerVigenciaDias, vigencia, PAIS_POR_DEFECTO } from './investigacion-politica.js';

/** `deps`: { mercado: { investigar, estadoVigente }, competencia: { investigar, estadoVigente } } (se inyectan en las pruebas). */
export function lanzar(id, cuerpo = {}, deps) {
  const b = cuerpo || {};
  const dias = leerVigenciaDias(id);
  const pais = String(b.pais || '').trim() || null;
  const pedido = pais || PAIS_POR_DEFECTO;
  const actualizar = b.actualizar === true;

  // solo los conceptos para Meta: sin internet ni TrendTrack, sobre la investigación hecha
  if (b.soloAndromeda === true) return { ...deps.mercado.investigar(id, { pais, soloAndromeda: true }), competencia: { omitida: 'solo-andromeda' } };

  // 1) el mercado
  const previa = vigencia({ ...deps.mercado.estadoVigente(id), pedido, dias });
  let mercado;
  if (previa.hay && previa.vigente && !actualizar) mercado = { reutilizada: true, fecha: previa.fecha, edadDias: previa.edadDias, dias };
  else mercado = deps.mercado.investigar(id, { pais });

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
  return { tarea: mercado.tarea ?? null, mercado, competencia };
}
