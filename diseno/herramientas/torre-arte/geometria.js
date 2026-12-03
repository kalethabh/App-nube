// Dónde está cada cosa DENTRO del arte generado (coordenadas de 0 a 1 sobre la imagen 16:9). Se midieron sobre
// torre-noche.png (las líneas de neón lima de cada losa) y valen igual para torre-dia.png, que salió de la misma cámara.
// Si se regenera la torre con otra cámara, hay que volver a medir esto (ver contexto/oficina.md).

export const ASPECTO = 16 / 9;
// líneas de losa: borde izquierdo (x=0.335), esquina del frente (x=0.52) y borde derecho (x=0.625); de arriba abajo
const XI = 0.335, XA = 0.52, XD = 0.625;
const LI = [0.133, 0.232, 0.32, 0.408, 0.495, 0.581, 0.668, 0.755, 0.825];
const LA = [0.201, 0.302, 0.391, 0.48, 0.568, 0.656, 0.743, 0.831, 0.9];
const LD = [0.157, 0.257, 0.346, 0.435, 0.522, 0.609, 0.697, 0.784, 0.85];
export const ORDEN_ARTE = ['coordinacion', 'analisis', 'whatsapp', 'landing', 'investigacion', 'imagen', 'video', 'lobby'];
export const X_ASCENSOR = 0.668;

/** El contorno del piso (polígono) y su centro, en la torre. */
export function pisoEnTorre(id) {
  const k = ORDEN_ARTE.indexOf(id);
  if (k < 0) return null;
  const pts = [[XI, LI[k]], [XA, LA[k]], [XD, LD[k]], [XD, LD[k + 1]], [XA, LA[k + 1]], [XI, LI[k + 1]]];
  return {
    pts,
    centro: [(XI + XD) / 2 + 0.01, (LA[k] + LA[k + 1] + LI[k] + LI[k + 1]) / 4],
    ancho: XD - XI,
    yAscensor: (LD[k] + LD[k + 1]) / 2 + 0.008,
    yEtiqueta: (LD[k] + LD[k + 1]) / 2 + (id === 'lobby' ? 0.022 : 0),
  };
}

// El arte de cada piso por dentro. Todos los pisos salieron con la misma cámara (la del piso de Video de la muestra):
// la pantalla de la pared queda en el mismo sitio. La gente NO: cada piso se midió a mano comparando cada cara con su
// hoja de personaje (el punto es el pecho de esa persona). Si un agente no salió en el dibujo no lleva etiqueta en el
// arte (sí en el panel); si alguien salió repetido, la copia queda sin etiqueta. Al regenerar un piso, volver a medirlo.
const PANTALLA = { x: 0.614, y: 0.322, w: 0.127, h: 0.155 };
const ARCHIVO = { video: 'video-v3', imagen: 'imagen-v2', analisis: 'analisis-v2', whatsapp: 'whatsapp-v2' }; // rehechos el 2026-12-03 para que salga toda su gente
const PUESTOS = {
  // Video (v3): están los 6; Lucía sale de espaldas (etiqueta sobre la cabeza) y sobra una mujer de pelo rizado sin etiqueta
  video: { video: [0.264, 0.495], guion: [0.379, 0.504], 'v-plan': [0.476, 0.517], arte: [0.599, 0.41], edicion: [0.628, 0.508], calidad: [0.771, 0.508] },
  // Imagen (v2): están los 6
  imagen: { 'i-investigacion': [0.271, 0.499], 'i-estrategia': [0.382, 0.499], 'i-prompts': [0.44, 0.472], 'i-generacion': [0.471, 0.517], 'i-revision': [0.616, 0.499], 'i-entrega': [0.754, 0.517] },
  investigacion: { 'investigacion': [0.271, 0.504], 'r-competencia': [0.385, 0.499], 'r-publico': [0.467, 0.527], 'r-oportunidades': [0.614, 0.499], 'r-sintesis': [0.769, 0.499] },
  landing: { 'l-investigacion': [0.269, 0.495], 'l-copy': [0.389, 0.527], 'l-desarrollo': [0.428, 0.395], 'l-diseno': [0.467, 0.527], 'l-conversion': [0.604, 0.501], 'l-pruebas': [0.766, 0.508] },
  // WhatsApp (v2, con las hojas v3): están los 6; Alejandro asoma detrás de un monitor y sobra un Sebastián atrás, sin etiqueta
  whatsapp: { 'w-pruebas': [0.266, 0.508], 'w-mensajes': [0.372, 0.517], 'w-flujos': [0.469, 0.517], 'w-optimizacion': [0.532, 0.4], 'w-automatizacion': [0.619, 0.517], 'w-estrategia': [0.768, 0.517] },
  // Análisis (v2): están los 5; sobra un hombre en la fila de atrás, sin etiqueta
  analisis: { 'a-metricas': [0.271, 0.499], 'a-rendimiento': [0.389, 0.495], 'a-problemas': [0.476, 0.517], 'a-propuestas': [0.615, 0.499], 'a-reporte': [0.767, 0.499] },
  coordinacion: { coordinacion: [0.40, 0.4] },
  lobby: {},
};
const piso = (id) => {
  const a = ARCHIVO[id] || id;
  return { imagen: `arte/piso-${a}.webp`, bucle: [`arte/piso-${a}-bucle.webm`, `arte/piso-${a}-bucle.mp4`], mascara: `arte/piso-${a}-mascara.png`, pantalla: id === 'lobby' ? null : PANTALLA, puestos: PUESTOS[id] };
};
export const PISOS_ARTE = Object.fromEntries(Object.keys(PUESTOS).map((id) => [id, piso(id)]));

// Hojas de personaje: cada agente se diseña una vez y es la referencia de todas las imágenes donde sale.
const REHECHAS = ['calidad', 'i-prompts', 'w-flujos', 'w-automatizacion', 'w-optimizacion', 'guion', 'edicion', 'i-estrategia', 'w-pruebas', 'l-pruebas'];
const V3 = ['calidad', 'guion', 'i-prompts', 'w-flujos', 'w-automatizacion', 'w-optimizacion']; // rehechas otra vez (tercera versión)
export const HOJAS = new Proxy({}, { get: (_, id) => (typeof id !== 'string' ? undefined : id === 'video' ? 'arte/personaje-andres.webp' : `arte/personaje-${id}${V3.includes(id) ? '-v3' : REHECHAS.includes(id) ? '-v2' : ''}.webp`) });
