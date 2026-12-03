// Los datos de la torre salen de GET /api/oficina (los mismos de la Oficina de hoy). Este archivo los convierte en lo que
// la escena necesita: pisos, agentes en su puesto, lo que hace cada uno, contadores y lo que te necesita.

export const ORDEN = ['coordinacion', 'analisis', 'whatsapp', 'landing', 'investigacion', 'imagen', 'video']; // de arriba abajo
export const NOMBRE = { coordinacion: 'Coordinación', analisis: 'Análisis y optimización', whatsapp: 'Embudos de WhatsApp', landing: 'Landing pages', investigacion: 'Investigación de mercado', imagen: 'Anuncios de imagen', video: 'Anuncios de video' };
export const TONO = { coordinacion: '#b08a45', analisis: '#8a80a8', whatsapp: '#679567', landing: '#5490a6', investigacion: '#bb7a48', imagen: '#a5707e', video: '#6487ad' };
export const ROPA = { coordinacion: 'saco', analisis: 'camisa', whatsapp: 'polo', landing: 'buzo', investigacion: 'chaleco', imagen: 'delantal', video: 'chaqueta' };
export const HERR = {
  coordinacion: 'tableta', guion: 'lapiz', 'v-plan': 'portapapeles', arte: 'pincel', video: 'camara', edicion: 'tijera', calidad: 'lupa',
  'i-investigacion': 'lupa', 'i-estrategia': 'bombillo', 'i-prompts': 'laptop', 'i-generacion': 'marco', 'i-revision': 'lupa', 'i-entrega': 'caja',
  investigacion: 'catalejo', 'r-competencia': 'lupa', 'r-publico': 'tableta', 'r-oportunidades': 'bombillo', 'r-sintesis': 'portapapeles',
  'l-investigacion': 'lupa', 'l-copy': 'lapiz', 'l-conversion': 'regla', 'l-diseno': 'pincel', 'l-desarrollo': 'laptop', 'l-pruebas': 'cronometro',
  'w-estrategia': 'tableta', 'w-mensajes': 'telefono', 'w-flujos': 'portapapeles', 'w-automatizacion': 'engranaje', 'w-pruebas': 'telefono', 'w-optimizacion': 'tableta',
  'a-metricas': 'tableta', 'a-rendimiento': 'tableta', 'a-problemas': 'lupa', 'a-propuestas': 'bombillo', 'a-reporte': 'portapapeles',
};
const TRABAJA = new Set(['trabajando', 'revisando', 'corrigiendo']);

/** La respuesta de /api/oficina -> { pisos, resumen, necesita, activos } */
export function aEscena(j) {
  const deps = Object.fromEntries((j.produccion?.departamentos || []).map((d) => [d.id, d]));
  const pisos = ORDEN.map((id, i) => {
    const d = deps[id];
    const orden = d ? d.estaciones.map((e) => e.agente) : [];
    const nombreEst = d ? Object.fromEntries(d.estaciones.map((e) => [e.agente, e.nombre])) : {};
    const suyos = j.agentes.filter((a) => (a.dep || 'coordinacion') === id).sort((a, b) => (orden.indexOf(a.id) + 99 * (orden.indexOf(a.id) < 0)) - (orden.indexOf(b.id) + 99 * (orden.indexOf(b.id) < 0)));
    const agentes = suyos.map((a) => {
      const t = a.ahora?.[0] || null;
      let estado = 'libre';
      if (a.enEstacion === 'pronto') estado = 'pronto';
      else if (a.enEstacion === 'error') estado = 'error';
      else if (a.estado === 'te-necesita' && !TRABAJA.has(a.enEstacion)) estado = 'necesita';
      else if (TRABAJA.has(a.enEstacion) || a.estado === 'trabajando') estado = a.enEstacion === 'revisando' ? 'revisando' : 'trabajando';
      else if (a.enEstacion === 'esperando') estado = 'esperando';
      const m = (t?.detalle || '').match(/(\d+)\s+de\s+(\d+)/);
      return {
        id: a.id, nombre: a.nombre, rol: a.rol, genero: a.genero, dep: id, herr: HERR[a.id] || 'tableta', ropa: ROPA[id],
        estado, tarea: t, pct: m ? Math.round((100 * Number(m[1])) / Number(m[2])) : null,
        paso: nombreEst[a.id] || a.rol, necesita: a.necesita || [], hechos: (a.hechos || []).length, ultimoHecho: a.hechos?.[0]?.titulo || null,
      };
    });
    const necesita = id === 'coordinacion' ? (agentes[0]?.necesita || []) : agentes.flatMap((a) => (a.estado === 'error' ? [{ titulo: `${a.nombre}: ${a.tarea?.titulo || 'se frenó'}`, detalle: a.tarea?.detalle }] : [])).concat(agentes.find((a) => a.necesita.length && id !== 'coordinacion')?.necesita || []);
    return {
      id, n: ORDEN.length - i, nombre: NOMBRE[id], tono: TONO[id], pronto: Boolean(d?.pronto), agentes,
      contadores: {
        trabajando: agentes.filter((a) => a.estado === 'trabajando' || a.estado === 'revisando').length,
        espera: agentes.filter((a) => ['necesita', 'error', 'esperando'].includes(a.estado)).length + (id === 'coordinacion' ? 0 : 0),
        listos: agentes.reduce((s, a) => s + a.hechos, 0),
      },
      necesita,
      falla: agentes.some((a) => a.estado === 'error'),
    };
  });
  return { pisos, resumen: j.resumen || {}, escenario: j.escenario || null, nombre: j.nombre };
}

/** Lee la oficina: del servidor si está (en vivo), si no de la instantánea guardada con el escenario de prueba. */
export async function leer(base, instantanea, escenario, ahora) {
  try {
    if (base === null) throw new Error('sin servidor');
    const r = await fetch(`${base}/api/oficina`, { cache: 'no-store' });
    if (!r.ok) throw new Error(String(r.status));
    return { fuente: 'vivo', json: await r.json() };
  } catch {
    if (!instantanea) return null;
    return { fuente: 'instantanea', json: escenario(instantanea, ahora()) };
  }
}
