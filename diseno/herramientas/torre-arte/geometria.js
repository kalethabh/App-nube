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

// El arte de cada piso por dentro. Todos los pisos salieron con la misma cámara y la misma distribución (la del piso de
// Video de la muestra): la pantalla de la pared en el mismo sitio y seis puestos en el mismo orden. Los monitores miran a
// la gente (de espaldas a la cámara), así que lo de cada puesto va en una etiqueta sobre el respaldo de su monitor (el
// punto es el centro del monitor) y la miniatura grande en la pantalla de la pared.
const PANTALLA = { x: 0.614, y: 0.322, w: 0.127, h: 0.155 };
const SEIS = [[0.205, 0.498], [0.31, 0.53], [0.375, 0.478], [0.535, 0.545], [0.68, 0.53], [0.825, 0.498]];
const ARCHIVO = { video: 'video-v2' };
const AGENTES_PISO = {
  video: ['guion', 'v-plan', 'arte', 'video', 'edicion', 'calidad'],
  imagen: ['i-investigacion', 'i-estrategia', 'i-prompts', 'i-generacion', 'i-revision', 'i-entrega'],
  investigacion: ['investigacion', 'r-competencia', 'r-publico', 'r-oportunidades', 'r-sintesis'],
  landing: ['l-investigacion', 'l-copy', 'l-conversion', 'l-diseno', 'l-desarrollo', 'l-pruebas'],
  whatsapp: ['w-estrategia', 'w-mensajes', 'w-flujos', 'w-automatizacion', 'w-pruebas', 'w-optimizacion'],
  analisis: ['a-metricas', 'a-rendimiento', 'a-problemas', 'a-propuestas', 'a-reporte'],
};
const piso = (id, extra) => {
  const a = ARCHIVO[id] || id;
  return { imagen: `arte/piso-${a}.webp`, bucle: [`arte/piso-${a}-bucle.webm`, `arte/piso-${a}-bucle.mp4`], mascara: `arte/piso-${a}-mascara.png`, ...extra };
};
export const PISOS_ARTE = {
  ...Object.fromEntries(Object.entries(AGENTES_PISO).map(([id, ags]) => [id, piso(id, { pantalla: PANTALLA, puestos: Object.fromEntries(ags.map((g, i) => [g, SEIS[i]])) })])),
  coordinacion: piso('coordinacion', { pantalla: PANTALLA, puestos: { coordinacion: [0.40, 0.4] } }),
  lobby: piso('lobby', { pantalla: null, puestos: {} }),
};

// Hojas de personaje: cada agente se diseña una vez y es la referencia de todas las imágenes donde sale.
const REHECHAS = ['calidad', 'i-prompts', 'w-flujos', 'w-automatizacion', 'w-optimizacion', 'guion', 'edicion', 'i-estrategia', 'w-pruebas', 'l-pruebas'];
export const HOJAS = new Proxy({}, { get: (_, id) => (typeof id !== 'string' ? undefined : id === 'video' ? 'arte/personaje-andres.webp' : `arte/personaje-${id}${REHECHAS.includes(id) ? '-v2' : ''}.webp`) });
