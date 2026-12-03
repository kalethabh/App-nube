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

// El arte de cada piso por dentro: por ahora solo Video (la muestra). Pantalla de la pared y un puesto por agente.
// Los monitores de los puestos miran a la gente (de espaldas a la cámara), así que lo que hace cada uno va en una
// etiqueta sobre el respaldo de su monitor (el punto es el centro del monitor) y la miniatura grande en la pantalla de la pared.
export const PISOS_ARTE = {
  video: {
    imagen: 'arte/piso-video.webp',
    bucle: ['arte/piso-video-bucle.webm', 'arte/piso-video-bucle.mp4'],
    mascara: 'arte/piso-video-mascara.png',
    pantalla: { x: 0.616, y: 0.322, w: 0.122, h: 0.16 },
    puestos: {
      arte: [0.206, 0.49], 'v-plan': [0.304, 0.545], guion: [0.376, 0.485],
      edicion: [0.534, 0.535], video: [0.681, 0.565], calidad: [0.825, 0.49],
    },
  },
};

// Hojas de personaje: cada agente se diseña una vez y es la referencia de todas las imágenes donde sale.
export const HOJAS = { video: 'arte/personaje-andres.webp' };
