// ESCENARIO DE PRUEBA para la maqueta 3D de la torre: en modo prueba no hay nada produciéndose, así que encima de la
// respuesta REAL de GET /api/oficina se ponen unos trabajos en marcha (con títulos y portadas reales de tus anuncios)
// que avanzan con el tiempo. La página no sabe de esto: lee la misma forma que devuelve la app.
// Lo usa servir-torre3d.mjs (--escenario) y, sin servidor, la página sobre la instantánea guardada.

const pasar = (o) => JSON.parse(JSON.stringify(o));

/** t = segundos desde que arrancó el escenario. Devuelve una copia de `j` con trabajo en marcha. */
export function aplicarEscenario(j, t) {
  const r = pasar(j);
  const ag = Object.fromEntries(r.agentes.map((a) => [a.id, a]));
  const video = r.produccion?.departamentos?.find((d) => d.id === 'video');
  const listos = (video?.trabajos || []).filter((x) => x.estado === 'listo');
  const slugDe = (x) => (x?.href || '').match(/#\/anuncio\/([^/]+)/)?.[1];
  const portada = (i) => {
    const s = slugDe(listos[i % Math.max(1, listos.length)]);
    return s ? { tipo: 'imagen', url: `/archivos/anuncio/${encodeURIComponent(s)}/portada.jpg` } : undefined;
  };
  const titulo = (i, si) => (listos[i]?.titulo || si).replace(/^Aguaje Complex 3 en 1\s*[·—-]\s*/, '').replace(/[«»]/g, '');
  const ciclo = 36; // el escenario se repite cada 36 s
  const c = t % ciclo;
  const clip = Math.min(6, 1 + Math.floor(c / 6));
  const lista = Math.min(8, 3 + Math.floor(c / 4));
  const poner = (id, cambios) => ag[id] && Object.assign(ag[id], cambios);
  const tarea = (t2, d, v, h) => ({ titulo: t2, detalle: d, href: h || null, cuando: new Date().toISOString(), ...(v ? { vista: v } : {}) });
  const tA = titulo(0, 'Esta era yo hace tres meses');
  // video: guion, plan y arte listos; producción genera; calidad revisa
  for (const id of ['guion', 'v-plan', 'arte']) poner(id, { estado: 'libre', enEstacion: 'libre', hechos: [tarea(`Entregó su parte de «${tA}»`, '', portada(0)), ...(ag[id]?.hechos || [])].slice(0, 12) });
  poner('video', { estado: 'trabajando', enEstacion: 'trabajando', ahora: [tarea(`«${tA}»`, `Clip ${clip} de 6`, portada(1), listos[0]?.href)] });
  poner('calidad', { estado: 'trabajando', enEstacion: 'revisando', ahora: [tarea(`«${tA}»`, `Revisa el clip ${Math.max(1, clip - 1)}`, portada(2), listos[0]?.href)] });
  poner('edicion', { estado: 'libre', enEstacion: c > 30 ? 'trabajando' : 'esperando', ...(c > 30 ? { estado: 'trabajando', ahora: [tarea(`«${tA}»`, 'Montaje y subtítulos', portada(1))] } : {}) });
  // imagen: un lote que avanza y termina
  if (lista < 8) {
    poner('i-generacion', { estado: 'trabajando', enEstacion: 'trabajando', ahora: [tarea('Anuncios de imagen · Aguaje', `${lista} de 8 listas`, portada(3))] });
    poner('i-revision', { estado: 'trabajando', enEstacion: 'revisando', ahora: [tarea('Anuncios de imagen · Aguaje', `Revisa la ${Math.max(1, lista - 1)}`, portada(4))] });
  } else {
    poner('i-entrega', { hechos: [tarea('Entregó 8 imágenes de Aguaje', '', portada(3)), ...(ag['i-entrega']?.hechos || [])].slice(0, 12) });
  }
  // investigación y WhatsApp
  poner('r-competencia', { estado: 'trabajando', enEstacion: 'trabajando', ahora: [tarea('Competencia de Aguaje en TrendTrack', '3 tiendas encontradas')] });
  poner('w-mensajes', { estado: 'trabajando', enEstacion: 'trabajando', ahora: [tarea('Embudo de Aguaje', `Mensaje ${Math.min(12, 4 + Math.floor(c / 4))} de 12`)] });
  // landing: un encargo que llega a mitad del ciclo
  if (c > 14) poner('l-investigacion', { estado: 'trabajando', enEstacion: 'trabajando', ahora: [tarea('Landing de Aguaje', `Lee la investigación · ${Math.min(4, 1 + Math.floor((c - 14) / 5))} de 4`, portada(5))] });
  // coordinación: un costo esperando tu «Dale»
  const espera = tarea(`Producir «${titulo(5, 'La clienta que pide por tercera vez')}» sale como máximo US$4,20`, 'Toca para aprobar el costo', null, '#/oficina');
  poner('coordinacion', { estado: 'te-necesita', necesita: [espera], ahora: [tarea('Repartiendo los encargos de hoy', '')] });
  poner('v-plan', { estado: 'te-necesita', necesita: [espera] });
  // el trabajo en la cadena de video
  if (video) {
    video.trabajos.unshift({ id: 'escenario-1', titulo: `«${tA}»`, detalle: 'UGC', href: listos[0]?.href || null, estado: 'produciendo', actual: 'v-produccion', estaciones: { 'v-guion': 'hecho', 'v-plan': 'hecho', 'v-imagenes': 'hecho', 'v-produccion': 'trabajando', 'v-edicion': c > 30 ? 'trabajando' : 'pendiente', 'v-revision': 'revisando' }, correcciones: {}, error: null, cuando: new Date().toISOString(), escenario: true });
  }
  r.resumen = { ...r.resumen, trabajando: r.agentes.filter((a) => a.estado === 'trabajando').length, teNecesitan: 1 };
  r.escenario = { ciclo, t: c };
  return r;
}
