// (2026-12-04) LOS INTERIORES DE LOS OTROS 7 PISOS, con el mismo nivel de detalle que el estudio de Video.
// Cada piso usa el mismo estudio (video-studio.js con su cfg): sus puestos, sus pantallas con la interfaz de su oficio y las
// personas de agents.js con los nombres de la app; aquí está lo propio de cada uno (sus objetos y sus zonas de trabajo).
// Todo es geometría hecha en código: sin imágenes, modelos ni texturas.
import * as THREE from 'three';
import { FLOOR_DATA, mat } from './common.js';

const mezcla = (a, b, t) => '#' + new THREE.Color(a).lerp(new THREE.Color(b), t).getHexString();

/** Los colores del piso para sus muebles, alfombras y pantallas. */
export function paletaDe(n) {
  const d = FLOOR_DATA[n - 1];
  return {
    main: d.color,
    dark: d.dark,
    pale: mezcla(d.color, '#F2EEE6', 0.5),
    fabric: mezcla(d.dark, d.color, 0.45),
    carpet: mezcla(d.dark, '#23292D', 0.35),
    carpetEdge: mezcla(d.color, '#F2EEE6', 0.22),
  };
}
const uiDe = (n) => {
  const d = FLOOR_DATA[n - 1];
  return {
    background: mezcla(d.dark, '#0D1418', 0.7),
    panel: mezcla(d.dark, '#18242C', 0.5),
    panelLight: mezcla(d.dark, '#34485A', 0.45),
    line: mezcla(d.color, '#567187', 0.5),
    accent: mezcla(d.color, '#FFFFFF', 0.32),
    accentDark: mezcla(d.dark, d.color, 0.4),
    blue: mezcla(d.color, '#6795BA', 0.35),
  };
};

// ---------- piezas que se repiten ----------
const colores = new Map();
const color = (hex, r = 0.7, metal = 0, extra) => {
  const k = `${hex}|${r}|${metal}|${extra ? JSON.stringify(extra) : ''}`;
  if (!colores.has(k)) colores.set(k, mat(hex, r, metal, extra));
  return colores.get(k);
};

function mesa(k, x, z, w, d, yaw = 0, alto = 0.75) {
  const { m, box, structure, layerGroup } = k;
  const g = layerGroup(structure, [x, 0, z], yaw);
  box(g, [w, 0.06, d], [0, alto - 0.03, 0], m.wood);
  box(g, [w, 0.012, 0.02], [0, alto - 0.07, d / 2 - 0.01], m.woodEdge);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) box(g, [0.05, alto - 0.06, 0.05], [sx * (w / 2 - 0.08), (alto - 0.06) / 2, sz * (d / 2 - 0.08)], m.metal);
  return g;
}
function libros(k, g, x, y, z, n, yaw = 0, tumbados = false) {
  const { box, m } = k;
  const tonos = [m.department, m.cream, m.departmentDark, m.paper, m.departmentPale, color('#8C5A44', 0.8)];
  let off = 0;
  for (let i = 0; i < n; i++) {
    const h = 0.17 + ((i * 7) % 5) * 0.025;
    const grosor = 0.03 + ((i * 3) % 4) * 0.008;
    const libro = tumbados
      ? box(g, [0.2, grosor, 0.15], [x, y + off + grosor / 2, z], tonos[i % tonos.length])
      : box(g, [grosor, h, 0.15], [x + off, y + h / 2, z], tonos[i % tonos.length]);
    libro.rotation.y = yaw + (tumbados ? (i % 3) * 0.12 : 0);
    off += grosor + (tumbados ? 0 : 0.004);
  }
}
function notas(k, g, x, y, z, filas, cols, yaw = 0, paso = 0.085) {
  const { box } = k;
  const tonos = ['#F2D477', '#9DF626', '#F4A9A0', '#A9D8F2', '#F4F1E8'].map((c) => color(c, 0.9));
  const panel = k.layerGroup(g, [x, y, z], yaw);
  for (let r = 0; r < filas; r++) for (let c = 0; c < cols; c++) {
    const nota = box(panel, [0.07, 0.07, 0.003], [c * paso, -r * paso, 0], tonos[(r * 3 + c * 2) % tonos.length]);
    nota.rotation.z = (((r + c) * 37) % 9 - 4) * 0.012;
  }
  return panel;
}
function telefono(k, g, x, y, z, yaw = 0, tumbado = true) {
  const { box, m } = k;
  const t = k.layerGroup(g, [x, y, z], yaw);
  if (tumbado) {
    box(t, [0.075, 0.009, 0.15], [0, 0.0045, 0], m.graphite);
    box(t, [0.066, 0.002, 0.138], [0, 0.0095, 0], color('#1E3A2E', 0.3, 0, { emissive: '#3FA36B', emissiveIntensity: 0.35 }));
  } else {
    box(t, [0.075, 0.15, 0.009], [0, 0.075, 0], m.graphite);
    box(t, [0.066, 0.138, 0.002], [0, 0.075, 0.0055], color('#1E3A2E', 0.3, 0, { emissive: '#3FA36B', emissiveIntensity: 0.35 }));
  }
  return t;
}
function taza(k, g, x, y, z) {
  const { cyl, m } = k;
  cyl(g, 0.036, 0.09, [x, y + 0.045, z], m.cream, 14);
  cyl(g, 0.029, 0.003, [x, y + 0.091, z], m.woodEdge, 14);
}
function carpetas(k, g, x, y, z, n, yaw = 0) {
  const { box, m } = k;
  const p = k.layerGroup(g, [x, y, z], yaw);
  for (let i = 0; i < n; i++) {
    const c = box(p, [0.24, 0.018, 0.31], [((i * 13) % 5) * 0.004, 0.009 + i * 0.019, 0], i % 2 ? m.department : m.paper);
    c.rotation.y = ((i * 29) % 7 - 3) * 0.03;
  }
}
function portatil(k, g, x, y, z, yaw = 0, pantalla = 'doc', agentId = null) {
  const { box, m } = k;
  const p = k.layerGroup(g, [x, y, z], yaw);
  box(p, [0.34, 0.016, 0.23], [0, 0.008, 0], m.brushed);
  box(p, [0.30, 0.002, 0.13], [0, 0.017, 0.03], m.graphite);
  const tapa = k.layerGroup(p, [0, 0.016, -0.115]);
  tapa.rotation.x = -0.32;
  box(tapa, [0.34, 0.22, 0.01], [0, 0.11, 0], m.brushed);
  box(tapa, [0.31, 0.19, 0.002], [0, 0.11, 0.006], pantalla === 'off' ? m.graphite : color('#24384A', 0.3, 0, { emissive: '#5D86A8', emissiveIntensity: 0.3 }));
  return p;
}
function camaraTripode(k, x, z, yaw) {
  const { structure, layerGroup, rod, box, cyl, sphere, m } = k;
  const c = layerGroup(structure, [x, 0, z], yaw, 'Cámara de fotos');
  for (let i = 0; i < 3; i++) {
    const a = Math.PI / 6 + (i * Math.PI * 2) / 3;
    rod(c, [0, 1.05, 0], [Math.sin(a) * 0.36, 0.04, Math.cos(a) * 0.36], 0.016, m.metal, 8);
    sphere(c, [0.06, 0.04, 0.06], [Math.sin(a) * 0.36, 0.03, Math.cos(a) * 0.36], m.rubber);
  }
  cyl(c, 0.04, 0.2, [0, 1.12, 0], m.brushed, 12);
  box(c, [0.16, 0.11, 0.09], [0, 1.27, 0], m.graphite);
  box(c, [0.05, 0.13, 0.08], [0.085, 1.26, 0], m.rubber);
  for (const [r, h, zz, mm] of [[0.042, 0.1, 0.09, m.metal], [0.047, 0.02, 0.15, m.rubber], [0.037, 0.004, 0.162, m.lens]]) {
    const l = cyl(c, r, h, [0, 1.27, zz], mm, 16);
    l.rotation.x = Math.PI / 2;
  }
  box(c, [0.012, 0.01, 0.004], [-0.05, 1.31, -0.047], m.lime);
}
/** Un anuncio impreso: fondo, producto, título y botón (nada de texto real). */
function anuncio(k, g, x, y, z, w, h, semilla = 0, yaw = 0) {
  const { box, m } = k;
  const fondos = [m.departmentPale, m.cream, m.department, color('#E7C7B4', 0.8), color('#C9D9CF', 0.8), m.departmentDark];
  const p = k.layerGroup(g, [x, y, z], yaw);
  box(p, [w + 0.04, h + 0.04, 0.025], [0, 0, 0], m.graphite);
  box(p, [w, h, 0.004], [0, 0, 0.014], fondos[semilla % fondos.length]);
  box(p, [w * 0.32, h * 0.46, 0.006], [w * 0.18, -h * 0.06, 0.018], semilla % 3 ? m.paper : m.cream);
  box(p, [w * 0.22, h * 0.07, 0.007], [w * 0.18, h * 0.2, 0.019], m.departmentDark);
  box(p, [w * 0.62, h * 0.08, 0.006], [-w * 0.05, h * 0.36, 0.018], m.graphite);
  box(p, [w * 0.4, h * 0.04, 0.006], [-w * 0.15, h * 0.25, 0.018], m.paperEdge);
  box(p, [w * 0.3, h * 0.09, 0.006], [-w * 0.24, -h * 0.36, 0.018], semilla % 2 ? m.lime : m.department);
  return p;
}
/** El fondo de la pared de atrás, a la izquierda: muebles bajos, lo que va encima y la pantalla grande del piso. */
function paredAtras(k, { agente, pantalla, encima = 'carpetas' }) {
  const { m, structure: S, details: D, box, monitor } = k;
  for (let mueble = 0; mueble < 3; mueble++) {
    const x = -5.5 + mueble * 1.16;
    box(S, [1.08, 1.47, 0.38], [x, 0.77, -5.15], m.graphite);
    box(S, [1.06, 0.045, 0.4], [x, 1.527, -5.15], m.wood);
    for (let puerta = 0; puerta < 2; puerta++) {
      const dx = x + (puerta ? 0.267 : -0.267);
      box(S, [0.514, 1.36, 0.025], [dx, 0.79, -4.948], mueble === 1 ? m.departmentDark : m.fabric);
      box(D, [0.019, 0.13, 0.015], [dx + (puerta ? -0.16 : 0.16), 0.91, -4.928], m.brushed);
    }
  }
  box(S, [3.62, 1.13, 0.025], [-4.34, 2.22, -5.74], m.department);
  box(S, [3.64, 0.038, 0.07], [-4.34, 2.81, -5.71], m.wood);
  if (encima === 'libros') {
    libros(k, S, -6.0, 1.55, -5.14, 9);
    libros(k, S, -4.6, 1.55, -5.14, 6, 0, true);
    libros(k, S, -3.7, 1.55, -5.14, 7);
  } else if (encima === 'cajas') {
    for (let i = 0; i < 5; i++) box(S, [0.3, 0.2 + (i % 2) * 0.06, 0.28], [-5.9 + i * 0.62, 1.65 + (i % 2) * 0.03, -5.14], i % 2 ? m.cream : color('#B89466', 0.9));
  } else if (encima === 'equipos') {
    for (let i = 0; i < 4; i++) telefono(k, S, -5.9 + i * 0.22, 1.55, -5.06, 0, false);
    portatil(k, S, -4.4, 1.55, -5.12, 0.1, 'doc');
    box(S, [0.42, 0.28, 0.02], [-3.6, 1.7, -5.12], m.graphite);
  } else {
    for (let i = 0; i < 8; i++) {
      const alto = 0.3 + (i % 2) * 0.04;
      box(S, [0.063, alto, 0.23], [-6.0 + i * 0.073, 1.55 + alto / 2, -5.14], i % 3 === 0 ? m.department : m.cream);
    }
    carpetas(k, S, -4.3, 1.55, -5.12, 5);
  }
  box(S, [2.95, 1.54, 0.08], [0.03, 2.12, -5.3], m.metal);
  if (agente) monitor([0.03, 2.12, -5.24], 0, 2.68, 1.29, agente, pantalla, false);
  box(S, [2.86, 0.055, 0.17], [0.03, 1.32, -5.24], m.wood);
  box(S, [1.44, 0.035, 0.025], [0.03, 2.95, -5.25], m.accentLight);
}
/** Paneles con listones en la pared del fondo, a la derecha (como en Video), para lo que se cuelgue encima. */
function listones(k, x0 = 3.4, x1 = 7.04) {
  const { m, structure: S, box } = k;
  for (const x of [x0, x1]) {
    box(S, [0.07, 2.36, 0.09], [x, 1.33, -5.21], m.metal);
    box(S, [0.019, 2.24, 0.007], [x, 1.33, -5.159], m.accentLight);
  }
}
function sillon(k, x, z, yaw, ancho = 0.9) {
  const { m, structure: S, box, layerGroup } = k;
  const g = layerGroup(S, [x, 0, z], yaw, 'Sillón');
  box(g, [ancho, 0.38, 0.8], [0, 0.22, 0], m.fabric);
  box(g, [ancho, 0.5, 0.18], [0, 0.55, 0.32], m.fabric);
  for (const s of [-1, 1]) box(g, [0.14, 0.55, 0.8], [s * (ancho / 2 - 0.07), 0.3, 0], m.departmentDark);
  box(g, [ancho - 0.3, 0.1, 0.6], [0, 0.45, -0.05], m.departmentPale);
  for (const s of [-1, 1]) for (const t of [-1, 1]) box(g, [0.05, 0.05, 0.05], [s * (ancho / 2 - 0.1), 0.025, t * 0.32], m.metal);
  return g;
}
function lampara(k, x, z) {
  const { m, structure: S, cyl, rod } = k;
  cyl(S, 0.16, 0.03, [x, 0.015, z], m.metal, 16);
  rod(S, [x, 0.03, z], [x, 1.55, z], 0.014, m.brushed, 8);
  cyl(S, 0.2, 0.26, [x, 1.62, z], m.cream, 18);
  cyl(S, 0.15, 0.01, [x, 1.49, z], m.warmLight, 14);
}

/** Una alfombra del color del piso debajo de un grupo de puestos. */
function alfombra(k, x, z, w, d) {
  const { m, structure: S, box } = k;
  box(S, [w, 0.004, d], [x, 0.005, z], m.carpet);
  box(S, [w, 0.001, 0.024], [x, 0.008, z + d / 2 - 0.03], m.carpetEdge);
  box(S, [w, 0.001, 0.024], [x, 0.008, z - d / 2 + 0.03], m.carpetEdge);
}
/** Una pizarra con ruedas, de frente a la cámara (yaw 0), con una gráfica de barras o una curva y notas. */
function pizarra(k, x, z, yaw, tipo = 'barras', semilla = 0) {
  const { m, structure: S, box, rod, sphere } = k;
  const p = k.layerGroup(S, [x, 0, z], yaw, 'Pizarra');
  box(p, [1.7, 1.15, 0.04], [0, 1.4, 0], color('#F5F4EF', 0.4));
  box(p, [1.76, 1.21, 0.03], [0, 1.4, -0.02], m.metal);
  for (const s of [-1, 1]) {
    rod(p, [s * 0.8, 0.08, 0], [s * 0.8, 2.0, 0], 0.016, m.metal, 8);
    box(p, [0.05, 0.03, 0.5], [s * 0.8, 0.06, 0], m.metal);
    for (const zz of [-0.22, 0.22]) sphere(p, [0.05, 0.05, 0.05], [s * 0.8, 0.025, zz], m.rubber);
  }
  box(p, [0.012, 0.7, 0.004], [-0.7, 1.35, 0.023], m.graphite);
  box(p, [1.0, 0.012, 0.004], [-0.2, 1.0, 0.023], m.graphite);
  if (tipo === 'barras') {
    for (let i = 0; i < 7; i++) {
      const h = 0.12 + Math.abs(Math.sin(i * 1.3 + semilla)) * 0.5;
      box(p, [0.09, h, 0.004], [-0.6 + i * 0.13, 1.0 + h / 2, 0.024], i === 5 ? m.lime : m.department);
    }
  } else {
    let previo = null;
    for (let i = 0; i < 8; i++) {
      const pt = [-0.62 + i * 0.13, 1.08 + Math.pow(i / 7, 1.5) * 0.55 + Math.sin(i * 1.9 + semilla) * 0.05, 0.026];
      if (previo) rod(p, previo, pt, 0.008, i > 5 ? m.lime : m.departmentDark, 6);
      sphere(p, [0.02, 0.02, 0.012], pt, m.departmentDark);
      previo = pt;
    }
  }
  box(p, [0.5, 0.05, 0.004], [-0.35, 1.84, 0.024], m.graphite);
  notas(k, p, 0.42, 1.8, 0.027, 4, 3, 0, 0.09);
  return p;
}
/** Un producto para fotografiar: frasco, caja o tarro. */
function producto(k, g, x, y, z, tipo = 0) {
  const { m, box, cyl, sphere } = k;
  if (tipo % 3 === 0) {
    cyl(g, 0.055, 0.2, [x, y + 0.1, z], m.department, 18);
    cyl(g, 0.03, 0.05, [x, y + 0.225, z], m.graphite, 14);
    box(g, [0.07, 0.06, 0.002], [x, y + 0.1, z + 0.056], m.cream);
  } else if (tipo % 3 === 1) {
    box(g, [0.13, 0.18, 0.09], [x, y + 0.09, z], m.cream);
    box(g, [0.09, 0.05, 0.002], [x, y + 0.12, z + 0.046], m.department);
  } else {
    cyl(g, 0.075, 0.09, [x, y + 0.045, z], m.departmentPale, 20);
    cyl(g, 0.078, 0.03, [x, y + 0.105, z], m.departmentDark, 20);
    sphere(g, [0.02, 0.02, 0.02], [x + 0.12, y + 0.02, z], m.lime);
  }
}

// ---------- lo de cada piso ----------
// roleProp(kit, g, i): lo que tiene cada quien en su escritorio (coordenadas del escritorio: arriba en y 0.74,
// a la izquierda x≈-0.65 y a la derecha x≈0.6; el teclado y la persona están hacia +z).
const PISO = {
  // 3 · Imagen: set de foto de producto, mesa de pruebas impresas y la pared de anuncios
  3: {
    deskSpots: [{ x: -5.4, z: -2.0, row: 1 }, { x: -5.4, z: -3.06, row: -1 }, { x: -2.8, z: -2.0, row: 1 },
      { x: -2.8, z: -3.06, row: -1 }, { x: -0.2, z: -2.0, row: 1 }, { x: -0.2, z: -3.06, row: -1 }],
    carpets: false,
    plants: [[-7.02, -4.73, 1.24], [7.05, 1.2, 0.95], [2.2, 4.8, 1.2]],
    variants: ['research', 'plan', 'script', 'gallery', 'review', 'gallery'],
    dualMonitor: 3,
    dualVariant: 'gallery',
    roleProp(k, g, i) {
      const { box, cyl, m, rod } = k;
      if (i === 0) {
        k.notebook(g, -0.65, 0.17, 0.22, -0.08);
        const lupa = k.layerGroup(g, [-0.42, 0.75, 0.24], 0.5);
        cyl(lupa, 0.045, 0.006, [0, 0.006, 0], m.glass, 16);
        rod(lupa, [0.045, 0.006, 0], [0.14, 0.006, 0], 0.008, m.graphite, 8);
      } else if (i === 1) {
        notas(k, g, -0.86, 1.02, -0.36, 3, 3, 0);
        k.notebook(g, -0.62, 0.17, 0.2, 0.06);
      } else if (i === 2) {
        k.notebook(g, -0.65, 0.17, 0.23, -0.12);
        box(g, [0.11, 0.002, 0.02], [-0.645, 0.778, 0.12], m.department);
      } else if (i === 3) {
        const tableta = k.layerGroup(g, [-0.6, 0.754, 0.16], -0.1, 'Tableta de dibujo');
        box(tableta, [0.36, 0.014, 0.25], [0, 0.007, 0], m.graphite);
        box(tableta, [0.29, 0.002, 0.19], [0.02, 0.015, 0], m.departmentDark);
        rod(tableta, [-0.05, 0.03, 0.03], [0.12, 0.018, -0.06], 0.006, m.graphite, 8);
      } else if (i === 4) {
        for (let n = 0; n < 3; n++) {
          const prueba = box(g, [0.2, 0.003, 0.2], [-0.62 + n * 0.03, 0.744 + n * 0.004, 0.12 + n * 0.02], n === 2 ? m.departmentPale : m.cream);
          prueba.rotation.y = (n - 1) * 0.18;
        }
        cyl(g, 0.04, 0.05, [-0.4, 0.765, 0.24], m.glass, 14);
      } else {
        for (let n = 0; n < 3; n++) box(g, [0.26, 0.09, 0.2], [-0.64, 0.79 + n * 0.09, 0.12], n % 2 ? m.cream : color('#B89466', 0.9));
        telefono(k, g, 0.55, 0.744, 0.28, 0.3);
      }
    },
    zones(k, team) {
      const { m, structure: S, details: D, live: L, box, cyl, sphere, rod, monitor, softbox, chair } = k;
      paredAtras(k, { agente: team[4]?.id, pantalla: 'gallery', encima: 'carpetas' });
      alfombra(k, -2.8, -2.55, 8.4, 4.0);
      // el estudio de foto a lo ancho del frente: fondo continuo contra la pared izquierda, producto, dos cámaras y luces
      const papel = color('#ECE6DA', 0.95);
      box(S, [2.8, 0.02, 4.0], [-6.0, 0.016, 2.9], m.departmentDark);
      box(S, [0.03, 2.4, 3.6], [-7.3, 1.42, 2.9], papel);
      for (let i = 0; i < 6; i++) {
        const a = ((i + 0.5) / 6) * (Math.PI / 2);
        const seg = box(S, [0.075, 0.03, 3.6], [-7.08 - 0.2 * Math.cos(a), 0.22 - 0.2 * Math.sin(a), 2.9], papel);
        seg.rotation.z = -(Math.PI / 2 - a);
      }
      box(S, [1.3, 0.012, 3.6], [-6.45, 0.028, 2.9], papel);
      for (const z of [1.0, 4.8]) rod(S, [-7.36, 0.05, z], [-7.36, 2.75, z], 0.02, m.metal);
      rod(S, [-7.36, 2.75, 0.98], [-7.36, 2.75, 4.82], 0.024, m.metal);
      [m.department, m.lime, m.cream].forEach((tono, i) => {
        const rollo = cyl(S, 0.07, 3.5, [-7.18 + i * 0.16, 2.6 - i * 0.03, 2.9], tono, 16);
        rollo.rotation.x = Math.PI / 2;
      });
      cyl(S, 0.3, 0.55, [-6.25, 0.275, 2.9], m.graphite, 28);
      const giro = k.layerGroup(L, [-6.25, 0.55, 2.9], 0, 'Mesa giratoria');
      cyl(giro, 0.36, 0.035, [0, 0.018, 0], m.brushed, 32);
      producto(k, giro, 0.05, 0.035, 0, 0);
      producto(k, giro, -0.17, 0.035, 0.1, 1);
      producto(k, giro, 0.12, 0.035, -0.18, 2);
      k.onUpdate((t) => (giro.rotation.y = t * 0.35));
      camaraTripode(k, -4.0, 2.2, -Math.PI / 2 + 0.3);
      camaraTripode(k, -3.8, 3.75, -Math.PI / 2 - 0.25);
      softbox(-5.1, 0.95, -6.25, 2.9);
      softbox(-5.0, 4.85, -6.25, 2.9);
      // el carro con la pantalla donde se ve la foto recién tomada
      box(S, [0.7, 0.04, 0.5], [-2.85, 0.95, 3.0], m.graphite);
      for (const sx of [-0.3, 0.3]) for (const sz of [-0.2, 0.2]) {
        rod(S, [-2.85 + sx, 0.06, 3.0 + sz], [-2.85 + sx, 0.95, 3.0 + sz], 0.012, m.metal, 6);
        sphere(S, [0.05, 0.05, 0.05], [-2.85 + sx, 0.03, 3.0 + sz], m.rubber);
      }
      box(S, [0.6, 0.02, 0.4], [-2.85, 0.4, 3.0], m.graphite);
      monitor([-2.85, 1.3, 2.9], 0.35, 0.62, 0.38, team[3]?.id, 'gallery', false);
      rod(S, [-2.85, 0.97, 2.9], [-2.85, 1.12, 2.9], 0.02, m.metal, 8);
      portatil(k, S, -2.85, 0.41, 3.05, 0.2, 'off');
      // la mesa de producto: lo que se va a fotografiar, flores y telas
      const t = mesa(k, -0.4, 3.25, 2.5, 1.0);
      for (let i = 0; i < 7; i++) producto(k, t, -1.0 + i * 0.32, 0.75, ((i * 37) % 5 - 2) * 0.12, i);
      for (let i = 0; i < 3; i++) {
        const tela = box(t, [0.4, 0.006, 0.3], [-0.6 + i * 0.55, 0.753, 0.3], [m.departmentPale, m.cream, color('#C9D9CF', 0.9)][i]);
        tela.rotation.y = (i - 1) * 0.25;
      }
      cyl(t, 0.06, 0.22, [0.95, 0.86, -0.25], m.glass, 14);
      for (let i = 0; i < 4; i++) {
        rod(t, [0.95, 0.95, -0.25], [0.95 + Math.sin(i * 1.6) * 0.1, 1.2, -0.25 + Math.cos(i * 1.6) * 0.1], 0.006, m.foliage, 6);
        sphere(t, [0.05, 0.05, 0.05], [0.95 + Math.sin(i * 1.6) * 0.1, 1.22, -0.25 + Math.cos(i * 1.6) * 0.1], i % 2 ? m.cream : color('#E7A9A0', 0.8));
      }
      chair(-1.0, 4.25, 0);
      // a la derecha, adelante: cámara de video sobre rieles y un estante con los productos que llegan
      for (const z of [2.95, 3.55]) box(S, [3.2, 0.04, 0.05], [5.0, 0.03, z], m.brushed);
      for (let i = 0; i < 9; i++) box(S, [0.06, 0.02, 0.75], [3.5 + i * 0.38, 0.015, 3.25], m.woodEdge);
      box(S, [0.6, 0.08, 0.7], [4.6, 0.12, 3.25], m.graphite);
      camaraTripode(k, 4.6, 3.25, Math.PI);
      const estante = k.layerGroup(S, [7.2, 0, 3.4], -Math.PI / 2, 'Estante de productos');
      for (const s of [-1, 1]) box(estante, [0.04, 2.0, 0.4], [s * 0.7, 1.0, 0], m.metal);
      for (let r = 0; r < 4; r++) {
        box(estante, [1.42, 0.03, 0.4], [0, 0.2 + r * 0.55, 0], m.wood);
        for (let i = 0; i < 5; i++) producto(k, estante, -0.55 + i * 0.27, 0.215 + r * 0.55, 0, i + r);
      }
      // mesa de pruebas impresas, con la mesa de luz
      const pr = mesa(k, 5.15, -3.29, 2.55, 1.05);
      const luz = color('#F7F3EA', 0.3, 0, { emissive: '#FFF6E2', emissiveIntensity: 0.55 });
      box(pr, [0.7, 0.03, 0.5], [-0.72, 0.765, 0.1], luz);
      for (let i = 0; i < 6; i++) {
        const tarjeta = box(pr, [0.2, 0.004, 0.25], [0.05 + (i % 3) * 0.26, 0.752, -0.18 + Math.floor(i / 3) * 0.3], [m.departmentPale, m.cream, m.department][i % 3]);
        tarjeta.rotation.y = ((i * 31) % 7 - 3) * 0.03;
      }
      monitor([4.66, 1.3, -3.68], 0, 1.03, 0.49, team[4]?.id, 'review');
      monitor([6.22, 1.31, -3.65], -0.2, 0.64, 0.38, team[5]?.id, 'gallery');
      cyl(S, 0.027, 1.16, [6.22, 1.33, -3.72], m.brushed, 12);
      // la pared de anuncios impresos
      listones(k);
      for (let i = 0; i < 6; i++) anuncio(k, D, 4.05 + (i % 3) * 1.22, 2.35 - Math.floor(i / 3) * 0.95, -5.12, 0.78, 0.78, i + 1);
    },
  },

  // 4 · Investigación: biblioteca, tablero de pistas con hilos, mapa, cajas de archivo y un rincón de lectura
  4: {
    deskSpots: [-5.9, -3.55, -1.2, 1.15, 3.5].map((x) => ({ x, z: -2.3, row: -1 })),
    carpets: false,
    plants: [[-7.02, 4.69, 1.42], [-7.02, -4.73, 1.24], [7.05, 0.6, 0.95]],
    variants: ['research', 'chart', 'research', 'plan', 'doc'],
    roleProp(k, g, i) {
      const { box, m } = k;
      if (i === 0) libros(k, g, -0.7, 0.744, 0.14, 4, 0.2, true);
      else if (i === 1) {
        carpetas(k, g, -0.64, 0.744, 0.14, 3, 0.1);
        box(g, [0.16, 0.003, 0.22], [-0.38, 0.746, 0.22], m.paper);
      } else if (i === 2) {
        k.notebook(g, -0.65, 0.17, 0.22, -0.1);
        notas(k, g, -0.86, 1.0, -0.36, 2, 3, 0);
      } else if (i === 3) {
        const globo = k.layerGroup(g, [-0.65, 0.744, 0.12], 0);
        k.cyl(globo, 0.06, 0.02, [0, 0.01, 0], m.woodEdge, 14);
        k.rod(globo, [0, 0.02, 0], [0, 0.1, 0], 0.008, m.brushed, 6);
        k.sphere(globo, [0.11, 0.11, 0.11], [0, 0.2, 0], m.department);
        k.sphere(globo, [0.06, 0.05, 0.07], [0.05, 0.23, 0.04], m.foliage);
      } else {
        carpetas(k, g, -0.62, 0.744, 0.16, 4, -0.08);
        libros(k, g, -0.4, 0.744, 0.24, 2, 0.3, true);
      }
    },
    zones(k, team) {
      const { m, structure: S, details: D, box, cyl, sphere, rod, monitor, chair } = k;
      paredAtras(k, { agente: team[4]?.id, pantalla: 'research', encima: 'libros' });
      alfombra(k, -1.2, -2.75, 12.2, 2.7);
      // la sala de guerra: tres pizarras con gráficas y notas, y la gran mesa de investigación
      alfombra(k, -2.6, 2.6, 7.6, 3.8);
      pizarra(k, -5.3, 1.45, 0.28, 'barras', 0);
      pizarra(k, -2.6, 1.2, 0, 'curva', 1);
      pizarra(k, 0.1, 1.45, -0.28, 'barras', 2);
      const t = mesa(k, -2.6, 3.45, 4.2, 1.3);
      for (let i = 0; i < 8; i++) {
        const hoja = box(t, [0.22, 0.003, 0.3], [-1.7 + i * 0.48, 0.752, ((i * 41) % 5 - 2) * 0.12], i % 3 ? m.paper : m.cream);
        hoja.rotation.y = ((i * 23) % 7 - 3) * 0.12;
        if (i % 2) box(t, [0.14, 0.002, 0.02], [-1.7 + i * 0.48, 0.755, ((i * 41) % 5 - 2) * 0.12 - 0.05], m.lime);
      }
      portatil(k, t, -1.2, 0.75, 0.35, Math.PI, 'doc');
      portatil(k, t, 1.1, 0.75, 0.3, Math.PI + 0.2, 'research');
      libros(k, t, 0.35, 0.75, -0.35, 4, 0.2, true);
      taza(k, t, -0.4, 0.75, 0.45);
      taza(k, t, 1.6, 0.75, -0.2);
      const lupa = k.layerGroup(t, [-1.8, 0.75, 0.3], 0.6);
      cyl(lupa, 0.06, 0.008, [0, 0.008, 0], m.glass, 16);
      rod(lupa, [0.06, 0.008, 0], [0.2, 0.008, 0], 0.01, m.graphite, 8);
      for (const x of [-4.2, -2.6, -1.0]) chair(x, 4.45, 0);
      // la biblioteca contra la pared derecha y la mesa de lectura con el globo
      for (const z of [2.0, 3.25, 4.5]) {
        const e = k.layerGroup(S, [7.2, 0, z], -Math.PI / 2, 'Estante');
        box(e, [1.15, 2.3, 0.04], [0, 1.15, -0.17], m.woodEdge);
        for (const s of [-1, 1]) box(e, [0.04, 2.3, 0.36], [s * 0.56, 1.15, 0], m.wood);
        for (let r = 0; r < 5; r++) {
          box(e, [1.1, 0.03, 0.34], [0, 0.12 + r * 0.5, 0], m.wood);
          libros(k, e, -0.5 + ((r * 3) % 4) * 0.04, 0.135 + r * 0.5, 0, 12 + (r % 3) * 2, 0);
        }
      }
      const l = mesa(k, 4.9, 3.5, 2.0, 1.0);
      libros(k, l, 0.6, 0.75, 0.25, 5, 0.1, true);
      cyl(l, 0.07, 0.03, [0.6, 0.765, -0.25], m.woodEdge, 16);
      rod(l, [0.6, 0.78, -0.25], [0.6, 0.95, -0.25], 0.01, m.brushed, 8);
      sphere(l, [0.17, 0.17, 0.17], [0.6, 1.08, -0.25], m.department);
      sphere(l, [0.09, 0.08, 0.1], [0.66, 1.12, -0.2], m.foliage);
      for (const [x, y] of [[-0.6, 0.0], [-0.1, 0.15]]) {
        const abierto = k.layerGroup(l, [x, 0.755, y], 0.2);
        for (const s of [-1, 1]) box(abierto, [0.2, 0.012, 0.28], [s * 0.1, 0.006, 0], m.paper).rotation.z = -s * 0.06;
      }
      chair(4.3, 4.45, 0);
      lampara(k, 3.6, 2.6);
      // el tablero de pistas con hilos rojos, el mapa y las cajas de archivo (pared del fondo, a la derecha)
      listones(k, 5.2, 7.04);
      const corcho = color('#B48A5E', 0.97);
      box(S, [3.3, 1.5, 0.04], [3.3, 2.15, -5.13], corcho);
      box(S, [3.36, 1.56, 0.03], [3.3, 2.15, -5.15], m.woodEdge);
      const puntos = [[1.9, 2.65], [2.6, 2.7], [3.5, 2.6], [4.4, 2.6], [4.6, 2.1], [3.6, 2.0], [2.2, 1.9], [2.9, 1.6], [4.0, 1.6]];
      const rojo = color('#C2493E', 0.6);
      puntos.forEach(([x, y], i) => {
        const tarjeta = box(D, [0.32, 0.22, 0.004], [x, y, -5.105], i % 3 ? m.paper : m.cream);
        tarjeta.rotation.z = ((i * 23) % 9 - 4) * 0.02;
        box(D, [0.22, 0.012, 0.002], [x, y + 0.04, -5.101], m.paperEdge);
        sphere(D, [0.022, 0.022, 0.022], [x, y + 0.08, -5.095], rojo);
      });
      for (const [a, b] of [[0, 1], [1, 2], [2, 3], [3, 4], [1, 5], [5, 6], [6, 7], [5, 8], [4, 8]]) {
        rod(D, [puntos[a][0], puntos[a][1] + 0.08, -5.092], [puntos[b][0], puntos[b][1] + 0.08, -5.092], 0.004, rojo, 6);
      }
      box(S, [1.5, 1.0, 0.03], [6.1, 2.1, -5.13], m.departmentPale);
      const tierra = color('#8FA37C', 0.9);
      for (const [x, y, w, h] of [[5.75, 2.3, 0.35, 0.3], [6.2, 2.2, 0.4, 0.45], [6.6, 1.9, 0.25, 0.3], [5.9, 1.85, 0.2, 0.2]]) box(D, [w, h, 0.004], [x, y, -5.11], tierra);
      for (const [x, y] of [[5.8, 2.25], [6.3, 2.05]]) sphere(D, [0.03, 0.03, 0.03], [x, y, -5.1], m.lime);
      const carton = color('#B89466', 0.92);
      for (let i = 0; i < 6; i++) {
        const x = 5.2 + (i % 3) * 0.55;
        const y = 0.17 + Math.floor(i / 3) * 0.33;
        box(S, [0.5, 0.32, 0.36], [x, y, -4.75], carton);
        box(D, [0.16, 0.05, 0.002], [x, y + 0.03, -4.567], m.paper);
      }
    },
  },

  // 5 · Landing: banco de pruebas en dispositivos, pizarras de bocetos y la pared del navegador
  5: {
    deskSpots: [...[-5.6, -3.2, -0.8].map((x) => ({ x, z: -2.4, row: -1 })), ...[0.9, 3.3, 5.7].map((x) => ({ x, z: 1.6, row: 1 }))],
    carpets: false,
    variants: ['research', 'doc', 'flow', 'web', 'script', 'web'],
    dualMonitor: 4,
    dualVariant: 'web',
    roleProp(k, g, i) {
      const { box, m } = k;
      if (i === 0) carpetas(k, g, -0.62, 0.744, 0.16, 3, 0.1);
      else if (i === 1) {
        k.notebook(g, -0.65, 0.17, 0.23, -0.08);
        notas(k, g, -0.86, 1.02, -0.36, 2, 2, 0);
      } else if (i === 2) {
        const tabla = k.layerGroup(g, [-0.64, 0.744, 0.13], -0.08);
        box(tabla, [0.36, 0.006, 0.26], [0, 0.003, 0], m.paper);
        for (let n = 0; n < 4; n++) box(tabla, [0.07, 0.002, 0.05], [-0.12 + n * 0.08, 0.007, -0.04 + (n % 2) * 0.08], m.department);
      } else if (i === 3) {
        for (let n = 0; n < 4; n++) box(g, [0.05, 0.004, 0.05], [-0.74 + n * 0.06, 0.746, 0.24], [m.department, m.departmentPale, m.lime, m.cream][n]);
        k.notebook(g, -0.62, 0.12, 0.2, 0.05);
      } else if (i === 4) {
        telefono(k, g, -0.66, 0.744, 0.2, 0.2);
        taza(k, g, -0.45, 0.744, 0.26);
      } else {
        telefono(k, g, -0.7, 0.744, 0.16, -0.2, false);
        telefono(k, g, -0.55, 0.744, 0.18, 0.1);
        box(g, [0.2, 0.012, 0.27], [-0.36, 0.75, 0.16], m.graphite);
      }
    },
    zones(k, team) {
      const { m, structure: S, details: D, live: L, box, cyl, rod, sphere, monitor, chair } = k;
      paredAtras(k, { agente: team[3]?.id, pantalla: 'web', encima: 'equipos' });
      alfombra(k, -3.2, -2.75, 7.4, 2.9);
      alfombra(k, 3.3, 2.15, 7.6, 2.4);
      // la pantalla grande de la pared izquierda con la landing en vivo, y su repisa
      box(S, [0.08, 1.5, 2.75], [-7.3, 1.95, 0.0], m.metal);
      monitor([-7.24, 1.95, 0.0], Math.PI / 2, 2.6, 1.36, team[3]?.id, 'web', false);
      box(S, [0.4, 0.05, 2.4], [-7.12, 1.08, 0.0], m.wood);
      for (let i = 0; i < 3; i++) telefono(k, S, -7.15, 1.105, -0.6 + i * 0.6, Math.PI / 2, false);
      // el banco de pruebas: teléfonos, tableta y portátil mostrando la landing, adelante a la izquierda
      const bx = -4.4;
      const bz = 3.05;
      const t = mesa(k, bx, bz, 2.9, 1.0);
      const probador = team[5]?.id;
      for (let i = 0; i < 5; i++) {
        const x = bx - 1.15 + i * 0.3;
        box(S, [0.12, 0.08, 0.1], [x, 0.79, bz - 0.15], m.graphite);
        monitor([x, 0.98, bz - 0.14], 0, 0.13, 0.26, probador, i % 2 ? 'web' : 'chat', false);
      }
      box(S, [0.2, 0.1, 0.14], [bx + 0.45, 0.8, bz - 0.15], m.graphite);
      monitor([bx + 0.45, 1.04, bz - 0.14], 0, 0.42, 0.31, probador, 'web', false);
      portatil(k, t, 1.1, 0.75, 0.05, -0.25, 'web');
      for (let i = 0; i < 4; i++) rod(t, [-1.1 + i * 0.3, 0.755, -0.08], [-1.0 + i * 0.28, 0.755, -0.42], 0.004, m.rubber, 6);
      chair(bx - 0.6, bz + 0.95, 0);
      chair(bx + 0.7, bz + 0.95, 0);
      // el carrusel de tamaños: un soporte con la misma página en celular, tableta y computador
      const c = k.layerGroup(S, [-1.3, 0, 4.1], -0.25, 'Página en tres tamaños');
      box(c, [1.5, 0.9, 0.5], [0, 0.45, 0], m.departmentDark);
      box(c, [1.52, 0.03, 0.52], [0, 0.915, 0], m.wood);
      monitor([-1.72, 1.2, 4.18], -0.25, 0.16, 0.3, probador, 'web', false);
      monitor([-1.32, 1.17, 4.08], -0.25, 0.36, 0.26, probador, 'web', false);
      monitor([-0.82, 1.27, 3.95], -0.25, 0.62, 0.38, probador, 'web', false);
      // dos pizarras de bocetos con los bloques de la página
      for (const [x, z, yaw] of [[4.3, -3.15, 0.18], [6.25, -3.35, -0.2]]) {
        const p = k.layerGroup(S, [x, 0, z], yaw, 'Pizarra de bocetos');
        box(p, [1.5, 1.05, 0.04], [0, 1.35, 0], color('#F5F4EF', 0.4));
        box(p, [1.56, 1.11, 0.03], [0, 1.35, -0.02], m.metal);
        for (const s of [-1, 1]) {
          rod(p, [s * 0.7, 0.08, 0], [s * 0.7, 1.9, 0], 0.016, m.metal, 8);
          box(p, [0.05, 0.03, 0.5], [s * 0.7, 0.06, 0], m.metal);
          for (const zz of [-0.22, 0.22]) sphere(p, [0.05, 0.05, 0.05], [s * 0.7, 0.025, zz], m.rubber);
        }
        const tinta = m.graphite;
        const marco = (cx, cy, w, h) => {
          box(p, [w, 0.008, 0.004], [cx, cy + h / 2, 0.023], tinta);
          box(p, [w, 0.008, 0.004], [cx, cy - h / 2, 0.023], tinta);
          box(p, [0.008, h, 0.004], [cx - w / 2, cy, 0.023], tinta);
          box(p, [0.008, h, 0.004], [cx + w / 2, cy, 0.023], tinta);
        };
        marco(-0.3, 1.6, 0.6, 0.35);
        marco(-0.45, 1.15, 0.28, 0.3);
        marco(-0.12, 1.15, 0.28, 0.3);
        marco(0.42, 1.38, 0.38, 0.75);
        box(p, [0.3, 0.05, 0.004], [-0.3, 1.66, 0.024], m.department);
        box(p, [0.16, 0.05, 0.004], [0.42, 1.12, 0.024], m.lime);
        notas(k, p, 0.35, 1.78, 0.03, 1, 3, 0, 0.09);
      }
      // la pared del navegador con el tablero de tareas
      listones(k);
      box(S, [2.3, 1.25, 0.06], [4.55, 2.05, -5.15], m.metal);
      monitor([4.55, 2.05, -5.1], 0, 2.15, 1.12, team[3]?.id, 'web', false);
      for (let c2 = 0; c2 < 3; c2++) {
        const x = 6.05 + (c2 - 1) * 0.46;
        box(S, [0.42, 1.5, 0.02], [x, 1.85, -5.14], m.departmentDark);
        box(D, [0.3, 0.04, 0.004], [x, 2.53, -5.128], c2 === 2 ? m.lime : m.cream);
        notas(k, D, x - 0.06, 2.38, -5.125, 4 - c2, 2, 0, 0.12);
      }
      // el cursor que recorre la pantalla grande, de bloque en bloque
      const cursor = k.layerGroup(L, [-7.19, 1.95, 0], Math.PI / 2, 'Cursor');
      box(cursor, [0.05, 0.08, 0.01], [0, 0, 0], m.lime);
      k.onUpdate((tt) => {
        const u = (tt * 0.2) % 1;
        cursor.position.set(-7.19, 2.4 - u * 0.85, -1.0 + Math.sin(u * Math.PI * 3) * 0.6 + u * 1.6);
      });
    },
  },

  // 6 · WhatsApp: estación de teléfonos, tablero del flujo, mesa de soporte con auriculares
  6: {
    deskSpots: [...[-4.4, -2.0, 0.4].map((x) => ({ x, z: 0.55, row: 1 })), ...[-4.4, -2.0, 0.4].map((x) => ({ x, z: -0.51, row: -1 }))],
    carpets: false,
    variants: ['plan', 'chat', 'flow', 'flow', 'chat', 'chart'],
    dualMonitor: 2,
    dualVariant: 'chat',
    roleProp(k, g, i) {
      const { m, box } = k;
      if (i === 0) {
        k.notebook(g, -0.65, 0.17, 0.22, -0.08);
        telefono(k, g, -0.4, 0.744, 0.24, 0.3);
      } else if (i === 1) {
        telefono(k, g, -0.66, 0.744, 0.18, -0.15);
        k.notebook(g, -0.42, 0.18, 0.16, 0.12);
      } else if (i === 2) {
        notas(k, g, -0.86, 1.02, -0.36, 3, 3, 0);
        telefono(k, g, -0.6, 0.744, 0.2, 0.1);
      } else if (i === 3) {
        k.headphones(g, -0.62, 0.744, 0.16);
        box(g, [0.18, 0.04, 0.1], [-0.35, 0.765, 0.24], m.graphite);
      } else if (i === 4) {
        for (let n = 0; n < 3; n++) telefono(k, g, -0.74 + n * 0.11, 0.744, 0.17, 0, false);
      } else {
        carpetas(k, g, -0.62, 0.744, 0.16, 3, 0.05);
        telefono(k, g, -0.38, 0.744, 0.24, -0.3);
      }
    },
    zones(k, team) {
      const { m, structure: S, details: D, live: L, box, cyl, rod, sphere, monitor, chair } = k;
      alfombra(k, -2.0, 0.02, 7.6, 3.9);
      // la pared de celulares: dieciséis teléfonos de prueba, cada uno con su conversación, y el globo de chat en neón
      box(S, [5.9, 1.75, 0.06], [-3.85, 1.98, -5.2], m.departmentDark);
      box(S, [5.96, 0.04, 0.09], [-3.85, 2.87, -5.18], m.wood);
      for (let i = 0; i < 16; i++) {
        const x = -6.4 + (i % 8) * 0.73;
        const y = 2.4 - Math.floor(i / 8) * 0.82;
        box(S, [0.34, 0.66, 0.03], [x, y, -5.16], m.graphite);
        monitor([x, y, -5.13], 0, 0.3, 0.6, team[(i % 3) + 1]?.id, 'chat', false);
      }
      const verde = color('#9DF626', 0.35, 0, { emissive: '#9DF626', emissiveIntensity: 0.85 });
      const neon = k.layerGroup(S, [0.4, 2.3, -5.14], 0, 'Globo de chat');
      box(neon, [1.3, 0.04, 0.03], [0, 0.36, 0], verde);
      box(neon, [1.3, 0.04, 0.03], [0, -0.36, 0], verde);
      box(neon, [0.04, 0.76, 0.03], [-0.65, 0, 0], verde);
      box(neon, [0.04, 0.76, 0.03], [0.65, 0, 0], verde);
      box(neon, [0.04, 0.3, 0.03], [-0.5, -0.48, 0], verde).rotation.z = -0.6;
      const puntos = [-0.3, 0, 0.3].map((x) => sphere(neon, [0.08, 0.08, 0.03], [x, 0, 0], verde));
      k.onUpdate((tt) => puntos.forEach((p, i) => (p.position.y = Math.max(0, Math.sin(tt * 5 - i * 0.9)) * 0.08)));
      // el mueble de carga debajo de la pared, con los cables
      box(S, [5.9, 0.85, 0.4], [-3.85, 0.425, -5.1], m.graphite);
      box(S, [5.92, 0.03, 0.42], [-3.85, 0.865, -5.1], m.wood);
      for (let i = 0; i < 10; i++) telefono(k, S, -6.4 + i * 0.6, 0.88, -5.0, 0, false);
      // la estación de teléfonos: ocho teléfonos de prueba cargando, cada uno con su conversación
      const t = mesa(k, 5.3, 3.45, 2.7, 0.9);
      box(t, [2.4, 0.06, 0.18], [0, 0.78, -0.2], m.graphite);
      for (let i = 0; i < 8; i++) {
        const x = 4.25 + i * 0.3;
        monitor([x, 0.93, 3.3], 0, 0.12, 0.24, team[4]?.id, 'chat', false);
        rod(S, [x, 0.8, 3.23], [x + 0.05, 0.76, 3.0], 0.004, m.rubber, 6);
      }
      // aro de luz sobre su pie
      cyl(S, 0.15, 0.03, [6.95, 0.015, 3.9], m.metal, 16);
      rod(S, [6.95, 0.03, 3.9], [6.95, 1.45, 3.9], 0.014, m.brushed, 8);
      const aro = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.025, 10, 32), m.softbox);
      aro.position.set(6.95, 1.6, 3.9);
      aro.rotation.y = -0.6;
      S.add(aro);
      // el tablero del flujo en la pared del fondo, con los mensajes que van y vienen
      listones(k);
      box(S, [3.4, 1.6, 0.04], [5.22, 1.8, -5.14], m.departmentDark);
      const nodos = [[4.0, 2.35], [5.2, 2.35], [6.4, 2.35], [4.0, 1.75], [5.2, 1.75], [6.4, 1.75], [5.2, 1.2]];
      for (const [a, b] of [[0, 1], [1, 2], [0, 3], [1, 4], [2, 5], [3, 4], [4, 6], [5, 6]]) {
        rod(D, [nodos[a][0], nodos[a][1], -5.1], [nodos[b][0], nodos[b][1], -5.1], 0.012, m.departmentPale, 6);
      }
      nodos.forEach(([x, y], i) => {
        box(D, [0.62, 0.32, 0.025], [x, y, -5.095], i === 6 ? m.lime : m.department);
        box(D, [0.4, 0.035, 0.004], [x - 0.04, y + 0.06, -5.08], m.paper);
        box(D, [0.28, 0.025, 0.004], [x - 0.1, y - 0.04, -5.08], m.departmentPale);
      });
      const burbuja = k.layerGroup(L, [4.0, 2.35, -5.06], 0, 'Mensaje que recorre el flujo');
      box(burbuja, [0.14, 0.09, 0.02], [0, 0, 0], m.lime);
      const ruta = [0, 1, 4, 6];
      k.onUpdate((tt) => {
        const u = (tt * 0.25) % 1;
        const tramo = Math.min(ruta.length - 2, Math.floor(u * (ruta.length - 1)));
        const f = u * (ruta.length - 1) - tramo;
        const a = nodos[ruta[tramo]];
        const b = nodos[ruta[tramo + 1]];
        burbuja.position.set(a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, -5.06);
      });
      // la mesa de soporte: auriculares, micrófono y una tableta con el flujo
      const s = mesa(k, 5.15, -3.0, 2.4, 1.0);
      k.headphones(s, -0.7, 0.75, 0.1);
      k.headphones(s, 0.1, 0.75, 0.15);
      portatil(k, s, 0.75, 0.75, 0.05, -0.2, 'chat');
      const mic = k.layerGroup(s, [-0.25, 0.75, -0.2], 0);
      cyl(mic, 0.07, 0.015, [0, 0.008, 0], m.metal, 16);
      rod(mic, [0, 0.015, 0], [0, 0.22, 0], 0.01, m.brushed, 8);
      sphere(mic, [0.05, 0.1, 0.05], [0, 0.29, 0], m.graphite);
      monitor([5.15, 1.45, -3.42], 0, 0.95, 0.45, team[3]?.id, 'flow');
      chair(4.4, -2.25, 0);
      chair(5.9, -2.25, 0);
      // adelante a la izquierda: los globos de los mensajes que llegan, colgando del techo
      for (let i = 0; i < 5; i++) {
        const x = -5.6 + i * 1.05;
        const y = 2.98 - (i % 2) * 0.12;
        const z = 3.4 + (i % 3) * 0.35;
        rod(S, [x, 3.43, z], [x, y + 0.22, z], 0.004, m.metal, 4);
        const globo = k.layerGroup(S, [x, y, z], 0, 'Globo de mensaje');
        box(globo, [0.7, 0.42, 0.04], [0, 0, 0], i % 2 ? m.cream : m.lime);
        box(globo, [0.12, 0.12, 0.04], [i % 2 ? 0.26 : -0.26, -0.24, 0], i % 2 ? m.cream : m.lime).rotation.z = 0.78;
        for (let l = 0; l < 2; l++) box(globo, [0.45 - l * 0.15, 0.035, 0.005], [-0.05 - l * 0.07, 0.06 - l * 0.1, 0.022], m.graphite);
      }
      // debajo de los globos, el sofá para contestar desde el celular
      sillon(k, -3.6, 4.5, 0, 2.0);
      cyl(S, 0.32, 0.36, [-3.6, 0.18, 3.55], m.wood, 24);
      telefono(k, S, -3.7, 0.36, 3.5, 0.4);
      telefono(k, S, -3.45, 0.36, 3.62, -0.3);
      taza(k, S, -3.8, 0.36, 3.7);
    },
  },

  // 7 · Análisis: pared de tableros, mesa de informes, pizarra con gráficos
  7: {
    deskSpots: [-6.0, -3.65, -1.3, 1.05, 3.4].map((x) => ({ x, z: 0.6, row: 1 })),
    carpets: false,
    variants: ['chart', 'chart', 'review', 'plan', 'doc'],
    dualMonitor: 0,
    dualVariant: 'chart',
    roleProp(k, g, i) {
      const { m, box } = k;
      if (i === 0) {
        const calc = k.layerGroup(g, [-0.64, 0.744, 0.18], -0.1);
        box(calc, [0.12, 0.016, 0.18], [0, 0.008, 0], m.graphite);
        box(calc, [0.09, 0.002, 0.04], [0, 0.017, -0.055], color('#9DB59A', 0.4));
        for (let r = 0; r < 4; r++) for (let c = 0; c < 3; c++) box(calc, [0.022, 0.004, 0.02], [-0.03 + c * 0.03, 0.018, -0.005 + r * 0.03], m.cream);
      } else if (i === 1) {
        carpetas(k, g, -0.62, 0.744, 0.15, 3, 0.1);
        taza(k, g, -0.4, 0.744, 0.25);
      } else if (i === 2) {
        k.notebook(g, -0.65, 0.17, 0.22, -0.08);
        box(g, [0.18, 0.004, 0.24], [-0.4, 0.746, 0.2], m.paper);
      } else if (i === 3) notas(k, g, -0.86, 1.02, -0.36, 3, 3, 0);
      else {
        for (let n = 0; n < 4; n++) box(g, [0.22, 0.012, 0.3], [-0.62, 0.75 + n * 0.012, 0.15], n % 2 ? m.paper : m.cream);
        box(g, [0.06, 0.06, 0.06], [-0.4, 0.774, 0.26], m.department);
      }
    },
    zones(k, team) {
      const { m, structure: S, details: D, live: L, box, cyl, rod, monitor, chair } = k;
      alfombra(k, -1.3, 1.0, 12.2, 2.6);
      // la sala de control: la pared del fondo entera con diez pantallas de métricas
      box(S, [11.3, 2.2, 0.06], [-1.25, 1.98, -5.22], m.graphite);
      const tipos = ['chart', 'review', 'chart', 'plan', 'chart', 'chart', 'doc', 'chart', 'review', 'chart'];
      for (let i = 0; i < 10; i++) {
        const x = -5.65 + (i % 5) * 2.2;
        const y = 2.52 - Math.floor(i / 5) * 1.06;
        monitor([x, y, -5.16], 0, 2.04, 0.94, team[i % team.length]?.id, tipos[i], false);
      }
      // la cinta de cifras arriba de las pantallas, con su marcador que corre
      box(S, [11.3, 0.12, 0.05], [-1.25, 3.16, -5.2], m.departmentDark);
      for (let i = 0; i < 14; i++) box(D, [0.42, 0.04, 0.004], [-6.6 + i * 0.8, 3.16, -5.172], i % 4 === 1 ? m.lime : m.cream);
      const marca = k.layerGroup(L, [-6.8, 3.16, -5.165], 0, 'Cifra que corre');
      box(marca, [0.3, 0.09, 0.01], [0, 0, 0], color('#9DF626', 0.35, 0, { emissive: '#9DF626', emissiveIntensity: 0.8 }));
      k.onUpdate((tt) => (marca.position.x = -6.8 + ((tt * 0.9) % 11.1)));
      box(S, [11.3, 0.8, 0.42], [-1.25, 0.4, -5.08], m.departmentDark);
      box(S, [11.32, 0.03, 0.44], [-1.25, 0.815, -5.08], m.wood);
      for (let i = 0; i < 6; i++) carpetas(k, S, -6.2 + i * 1.9, 0.83, -5.05, 2 + (i % 3), 0.1);
      // la mesa de informes entre los puestos y la pared
      const t = mesa(k, -1.9, -2.75, 3.4, 1.1);
      for (let i = 0; i < 6; i++) {
        const informe = box(t, [0.24, 0.02 + (i % 3) * 0.01, 0.32], [-1.3 + i * 0.5, 0.76, -0.12], i % 2 ? m.paper : m.cream);
        informe.rotation.y = ((i * 17) % 5 - 2) * 0.06;
        box(t, [0.12, 0.003, 0.04], [-1.3 + i * 0.5, 0.776 + (i % 3) * 0.01, -0.2], m.department);
      }
      portatil(k, t, -0.6, 0.75, 0.28, 0, 'chart');
      portatil(k, t, 0.9, 0.75, -0.3, Math.PI, 'doc');
      taza(k, t, 0.2, 0.75, 0.3);
      for (const x of [-3.0, -1.9, -0.8]) chair(x, -1.95, 0);
      chair(-1.3, -3.55, Math.PI);
      // atrás a la derecha: la impresora y las cajas de informes
      box(S, [0.9, 0.7, 0.6], [6.4, 0.35, -4.6], m.cream);
      box(S, [0.8, 0.06, 0.45], [6.4, 0.73, -4.6], m.graphite);
      box(S, [0.6, 0.02, 0.35], [6.4, 0.78, -4.45], m.paper);
      box(D, [0.08, 0.02, 0.01], [6.7, 0.6, -4.295], m.lime);
      for (let i = 0; i < 3; i++) box(S, [0.5, 0.3, 0.35], [5.0 + i * 0.55, 0.15, -4.85], color('#B89466', 0.92));
      pizarra(k, 5.6, -2.7, -0.3, 'curva', 4);
      // el embudo de conversión, hecho de discos, adelante a la izquierda
      const embudo = k.layerGroup(S, [-5.2, 0, 3.6], 0, 'Embudo de resultados');
      cyl(embudo, 0.5, 0.06, [0, 0.03, 0], m.graphite, 32);
      rod(embudo, [0, 0.06, 0], [0, 0.48, 0], 0.03, m.metal, 10);
      [0.72, 0.6, 0.48, 0.36, 0.24].forEach((r, i) => {
        cyl(embudo, r, 0.16, [0, 1.42 - i * 0.22, 0], i === 4 ? m.lime : [m.departmentPale, m.department, m.departmentDark, m.department][i], 36);
      });
      // pizarra con la curva de resultados, y los sillones para revisarla
      const p = k.layerGroup(S, [5.2, 0, 4.55], 0, 'Pizarra de resultados');
      box(p, [2.1, 1.25, 0.04], [0, 1.45, 0], color('#F5F4EF', 0.4));
      box(p, [2.16, 1.31, 0.03], [0, 1.45, -0.02], m.metal);
      for (const s of [-1, 1]) {
        rod(p, [s * 0.98, 0.05, 0], [s * 0.98, 2.1, 0], 0.018, m.metal, 8);
        box(p, [0.06, 0.03, 0.55], [s * 0.98, 0.04, 0], m.metal);
      }
      box(p, [0.012, 0.8, 0.004], [-0.85, 1.4, 0.024], m.graphite);
      box(p, [1.6, 0.012, 0.004], [-0.05, 1.0, 0.024], m.graphite);
      let previo = null;
      for (let i = 0; i < 9; i++) {
        const pt = [-0.75 + i * 0.18, 1.08 + Math.pow(i / 8, 1.6) * 0.62 + Math.sin(i * 1.7) * 0.04, 0.026];
        if (previo) rod(p, previo, pt, 0.008, m.lime, 6);
        k.sphere(p, [0.022, 0.022, 0.012], pt, m.departmentDark);
        previo = pt;
      }
      for (let i = 0; i < 3; i++) box(p, [0.36, 0.2, 0.006], [-0.6 + i * 0.6, 1.88, 0.024], i === 1 ? m.lime : m.departmentPale);
      sillon(k, 3.95, 3.2, -Math.PI / 2);
      sillon(k, 6.45, 3.2, Math.PI / 2);
      cyl(S, 0.3, 0.45, [5.2, 0.225, 3.2], m.wood, 20);
      carpetas(k, S, 5.15, 0.45, 3.2, 2, 0.3);
    },
  },

  // 8 · Coordinación: el escritorio de Valentina (con su botón «Dale»), la mesa de reuniones y la pared de los ocho pisos
  8: {
    carpets: false,
    room: { front: 2.85 },
    variants: ['plan'],
    deskSpots: [{ x: -2.6, z: -1.55, row: -1 }],
    positions: [{ x: -2.6, z: -2.3, yaw: 0 }],
    dualMonitor: 0,
    dualVariant: 'chart',
    plants: [[-7.02, 2.2, 1.42], [-7.02, -4.73, 1.24], [7.05, -0.6, 0.95]],
    roleProp(k, g) {
      const { m, box, cyl } = k;
      k.notebook(g, -0.62, 0.17, 0.22, -0.1);
      // el botón «Dale», lima, sobre su base
      const base = k.layerGroup(g, [-0.32, 0.744, 0.24], 0, 'Botón Dale');
      cyl(base, 0.065, 0.03, [0, 0.015, 0], m.graphite, 20);
      cyl(base, 0.05, 0.03, [0, 0.042, 0], m.lime, 20);
      box(g, [0.24, 0.05, 0.035], [0.25, 0.77, 0.3], m.departmentDark);
      box(g, [0.18, 0.012, 0.002], [0.25, 0.775, 0.318], m.cream);
    },
    zones(k, team) {
      const { m, structure: S, details: D, box, cyl, rod, sphere, monitor, chair, plant } = k;
      const val = team[0]?.id;
      // la pared de los ocho pisos: una pantalla por departamento con su color
      box(S, [6.3, 2.05, 0.06], [-2.9, 1.95, -5.2], m.graphite);
      const pantallas = ['doc', 'timeline', 'gallery', 'research', 'web', 'chat', 'chart', 'plan'];
      for (let i = 0; i < 8; i++) {
        const x = -5.15 + (i % 4) * 1.5;
        const y = 2.42 - Math.floor(i / 4) * 0.92;
        monitor([x, y, -5.14], 0, 1.34, 0.72, `pared-${i + 1}`, pantallas[i], false);
        box(D, [1.34, 0.05, 0.02], [x, y - 0.42, -5.15], color(FLOOR_DATA[i].color, 0.5, 0, { emissive: FLOOR_DATA[i].color, emissiveIntensity: 0.55 }));
      }
      box(S, [6.3, 0.05, 0.25], [-2.9, 0.86, -5.12], m.wood);
      for (let i = 0; i < 3; i++) box(S, [1.9, 0.8, 0.45], [-5.0 + i * 2.05, 0.42, -5.12], m.departmentDark);
      plant(0.6, -4.95, 0.9);
      alfombra(k, -2.6, -2.2, 4.6, 3.2);
      // la sala de juntas con paredes de vidrio, a la derecha
      const vidrio = color('#CFE3EA', 0.08, 0.1, { transparent: true, opacity: 0.16, depthWrite: false });
      const X0 = 1.2;
      const Z1 = 1.2;
      box(S, [7.3 - X0, 2.7, 0.02], [(X0 + 7.3) / 2, 1.38, Z1], vidrio);
      box(S, [0.02, 2.7, 4.9], [X0, 1.38, -2.85], vidrio);
      box(S, [0.02, 0.5, 1.6], [X0, 3.0, 0.4], vidrio);
      for (let x = X0; x <= 7.31; x += 1.525) rod(S, [x, 0.02, Z1], [x, 3.25, Z1], 0.02, m.metal, 6);
      for (const z of [-5.3, -4.07, -2.85, -1.62, -0.4, Z1]) rod(S, [X0, 0.02, z], [X0, 3.25, z], 0.02, m.metal, 6);
      rod(S, [X0, 3.25, -5.3], [X0, 3.25, Z1], 0.025, m.metal, 6);
      rod(S, [X0, 3.25, Z1], [7.3, 3.25, Z1], 0.025, m.metal, 6);
      for (const [a, b] of [[[X0, 0.03, -5.3], [X0, 0.03, -0.4]], [[X0, 0.03, Z1], [7.3, 0.03, Z1]]]) rod(S, a, b, 0.02, m.metal, 6);
      box(S, [0.004, 0.06, 4.9], [X0 - 0.015, 1.1, -2.85], m.lime);
      box(S, [7.3 - X0, 0.06, 0.004], [(X0 + 7.3) / 2, 1.1, Z1 + 0.015], m.lime);
      // la mesa larga, nueve sillas, portátiles, el teléfono de conferencia y el agua
      alfombra(k, 4.3, -2.3, 3.4, 4.6);
      const t = mesa(k, 4.3, -2.3, 3.6, 1.15, Math.PI / 2);
      for (const z of [-3.6, -2.8, -2.0, -1.2]) {
        chair(3.35, z, -Math.PI / 2);
        chair(5.25, z, Math.PI / 2);
      }
      chair(4.3, 0.15, 0);
      portatil(k, t, 1.3, 0.75, -0.3, Math.PI, 'doc');
      portatil(k, t, -0.3, 0.75, -0.3, Math.PI, 'chart');
      portatil(k, t, 0.5, 0.75, 0.3, 0, 'plan');
      portatil(k, t, -1.1, 0.75, 0.3, 0, 'off');
      for (let i = 0; i < 4; i++) {
        const hoja = box(t, [0.22, 0.003, 0.3], [1.3 - i * 0.8, 0.752, i % 2 ? -0.32 : 0.32], m.paper);
        hoja.rotation.y = (i - 1.5) * 0.2;
      }
      const conf = k.layerGroup(t, [0.1, 0.75, 0], 0, 'Teléfono de conferencia');
      for (let i = 0; i < 3; i++) {
        const pata = box(conf, [0.08, 0.03, 0.2], [Math.sin((i * Math.PI * 2) / 3) * 0.09, 0.015, Math.cos((i * Math.PI * 2) / 3) * 0.09], m.graphite);
        pata.rotation.y = (i * Math.PI * 2) / 3;
      }
      cyl(conf, 0.06, 0.035, [0, 0.02, 0], m.graphite, 18);
      sphere(conf, [0.02, 0.01, 0.02], [0, 0.04, 0], m.lime);
      cyl(t, 0.07, 0.22, [-0.6, 0.86, 0], m.glass, 16);
      for (const [x, z] of [[1.0, -0.15], [-0.2, 0.15], [-1.4, -0.15]]) cyl(t, 0.03, 0.09, [x, 0.795, z], m.glass, 12);
      // la pantalla grande al fondo de la sala y el tablero de planeación en la pared derecha
      box(S, [2.6, 1.4, 0.06], [4.3, 1.85, -5.17], m.metal);
      monitor([4.3, 1.85, -5.12], 0, 2.45, 1.28, val, 'chart', false);
      box(S, [0.04, 1.45, 3.4], [7.26, 1.75, -2.6], color('#F5F4EF', 0.4));
      box(S, [0.03, 1.51, 3.46], [7.28, 1.75, -2.6], m.metal);
      for (let c = 0; c < 4; c++) {
        box(D, [0.006, 0.05, 0.6], [7.235, 2.36, -3.9 + c * 0.86], c === 3 ? m.lime : m.departmentDark);
        notas(k, D, 7.235, 2.2, -4.1 + c * 0.86, 4 - (c % 3), 3, -Math.PI / 2, 0.11);
      }
      // las lámparas colgantes sobre la mesa
      for (const z of [-3.4, -2.3, -1.2]) {
        rod(S, [4.3, 3.43, z], [4.3, 2.55, z], 0.006, m.metal, 6);
        cyl(S, 0.2, 0.16, [4.3, 2.47, z], m.graphite, 20);
        cyl(S, 0.17, 0.01, [4.3, 2.385, z], m.warmLight, 18);
      }
      // el sofá junto a la terraza y la mesa baja
      sillon(k, -5.4, 1.9, Math.PI, 1.9);
      cyl(S, 0.35, 0.38, [-5.4, 0.19, 0.95], m.wood, 24);
      libros(k, S, -5.5, 0.38, 0.95, 3, 0.2, true);
      lampara(k, -6.8, 1.9);
      // la credencia detrás de Valentina
      box(S, [2.2, 0.75, 0.45], [-2.6, 0.375, -3.6], m.departmentDark);
      box(S, [2.22, 0.03, 0.47], [-2.6, 0.765, -3.6], m.wood);
      libros(k, S, -3.4, 0.78, -3.6, 6);
      cyl(S, 0.09, 0.2, [-1.9, 0.88, -3.6], m.cream, 16);
    },
  },

  // 1 · Lobby: recepción con el logo, sala de espera, directorio de pisos y los torniquetes al ascensor
  1: {
    desks: 0,
    fixtures: false,
    carpets: false,
    plants: [[-7.0, -4.9, 1.9], [-7.0, 4.7, 1.7], [7.0, -4.9, 1.8], [2.9, 4.8, 1.4]],
    people: [
      { id: 'lobby-1', name: 'Recepción', role: 'Recepción', genero: 'mujer' },
      { id: 'lobby-2', name: 'Recepción', role: 'Recepción', genero: 'hombre' },
    ],
    positions: [{ x: -0.95, z: 1.52, yaw: 0 }, { x: 0.95, z: 1.52, yaw: 0 }],
    zones(k) {
      const { m, structure: S, details: D, live: L, box, cyl, rod, sphere, monitor, chair, plant } = k;
      const SUP = 0.74 * k.DESK_SCALE;
      // el mostrador: frente, repisa alta, superficie de trabajo y el logo lima con su punto en vivo
      box(S, [4.4, 1.12, 0.12], [0, 0.56, 2.78], m.departmentDark);
      box(S, [4.6, 0.05, 0.42], [0, 1.15, 2.72], m.wood);
      box(S, [4.2, 0.05, 0.85], [0, SUP - 0.025, 2.3], m.wood);
      for (const s of [-1, 1]) box(S, [0.12, 1.12, 1.1], [s * 2.2, 0.56, 2.25], m.departmentDark);
      box(S, [4.3, 0.02, 0.02], [0, 0.07, 2.85], color('#9DF626', 0.4, 0, { emissive: '#9DF626', emissiveIntensity: 0.7 }));
      const logo = k.layerGroup(S, [-1.2, 0.62, 2.85], 0, 'Logo de Kads');
      box(logo, [0.56, 0.56, 0.03], [0, 0, 0], m.lime);
      const tinta = m.graphite;
      box(logo, [0.07, 0.36, 0.01], [-0.1, 0, 0.02], tinta);
      const d1 = box(logo, [0.07, 0.22, 0.01], [0.03, 0.075, 0.02], tinta);
      d1.rotation.z = -0.75;
      const d2 = box(logo, [0.07, 0.22, 0.01], [0.03, -0.075, 0.02], tinta);
      d2.rotation.z = 0.75;
      for (let i = 0; i < 5; i++) box(S, [0.09, 0.22, 0.02], [-0.5 + i * 0.22, 0.62, 2.85], m.cream);
      const punto = sphere(L, [0.07, 0.07, 0.07], [0.72, 0.62, 2.86], m.lime);
      k.onUpdate((t) => (punto.visible = Math.sin(t * 3.1) > -0.35));
      // los puestos de recepción: monitor, teclado y silla para cada quien
      for (const [x, id, pantalla] of [[-0.95, 'lobby-1', 'doc'], [0.95, 'lobby-2', 'chat']]) {
        monitor([x, 1.33, 2.48], Math.PI, 0.62, 0.34, id, pantalla, true, { surfaceY: SUP });
        box(S, [0.5, 0.022, 0.17], [x, SUP + 0.011, 1.88], m.graphite);
        for (let r = 0; r < 4; r++) box(D, [0.44, 0.006, 0.026], [x, SUP + 0.025, 1.82 + r * 0.035], color('#98A4AA', 0.74));
        k.sphere(S, [0.07, 0.035, 0.1], [x + 0.36, SUP + 0.017, 1.9], m.graphite);
        chair(x, 1.52, Math.PI);
      }
      box(S, [0.32, 0.12, 0.22], [1.75, SUP + 0.06, 2.4], m.graphite);
      taza(k, S, -1.7, SUP, 2.3);
      plant(-2.0, 2.0, 0.55);
      // la sala de espera
      sillon(k, -5.2, 4.25, 0, 2.2);
      sillon(k, -6.55, 2.95, Math.PI / 2);
      sillon(k, -3.85, 2.95, -Math.PI / 2);
      cyl(S, 0.48, 0.36, [-5.2, 0.18, 3.0], m.wood, 28);
      for (let i = 0; i < 3; i++) {
        const revista = box(S, [0.22, 0.006, 0.3], [-5.35 + i * 0.12, 0.365 + i * 0.006, 3.0], [m.department, m.cream, m.lime][i]);
        revista.rotation.y = i * 0.35;
      }
      // el directorio de los pisos (P0 abajo, P7 arriba), cada uno con su color
      box(S, [3.2, 2.5, 0.06], [-3.0, 2.35, -5.2], m.graphite);
      box(S, [3.0, 0.16, 0.01], [-3.0, 3.4, -5.16], m.lime);
      for (let i = 0; i < 8; i++) {
        const y = 1.32 + i * 0.25;
        box(D, [0.18, 0.16, 0.01], [-4.35, y, -5.16], color(FLOOR_DATA[i].color, 0.5, 0, { emissive: FLOOR_DATA[i].color, emissiveIntensity: 0.4 }));
        box(D, [1.5 - (i % 3) * 0.25, 0.05, 0.006], [-3.35 + (i % 3) * -0.125, y + 0.03, -5.162], m.cream);
        box(D, [0.9, 0.03, 0.006], [-3.65, y - 0.04, -5.162], m.paperEdge);
        box(D, [0.22, 0.08, 0.006], [-1.7, y, -5.162], m.departmentPale);
      }
      // la pantalla de los últimos anuncios y una banca
      box(S, [2.6, 1.5, 0.06], [2.6, 2.6, -5.2], m.metal);
      monitor([2.6, 2.6, -5.15], 0, 2.45, 1.35, 'lobby-pared', 'gallery', false);
      box(S, [2.4, 0.08, 0.5], [2.6, 0.45, -4.85], m.wood);
      for (const s of [-1, 1]) box(S, [0.08, 0.41, 0.45], [2.6 + s * 1.1, 0.205, -4.85], m.metal);
      // los torniquetes hacia el ascensor
      for (const z of [-1.0, 0, 1.0]) {
        box(S, [0.9, 1.0, 0.16], [5.6, 0.5, z + 0.5], m.graphite);
        box(S, [0.88, 0.02, 0.15], [5.6, 1.01, z + 0.5], m.brushed);
        box(D, [0.14, 0.04, 0.01], [5.25, 0.95, z + 0.58], m.lime);
      }
      box(S, [0.9, 1.0, 0.16], [5.6, 0.5, -1.5], m.graphite);
      for (const z of [-0.95, 0.05, 1.05]) box(S, [0.02, 0.6, 0.45], [5.6, 0.75, z - 0.25], m.glass);
      // lámparas colgantes sobre el mostrador (el lobby tiene doble altura)
      for (const x of [-1.5, 0, 1.5]) {
        rod(S, [x, 5.6, 2.3], [x, 3.6, 2.3], 0.008, m.metal, 6);
        cyl(S, 0.26, 0.2, [x, 3.5, 2.3], m.graphite, 20);
        cyl(S, 0.22, 0.01, [x, 3.395, 2.3], m.warmLight, 18);
      }
    },
  },
};

/** La configuración del estudio de un piso (n = 1, 3..8) con su equipo (los agentes de la app). */
export function configPiso(n, equipo) {
  const base = PISO[n];
  if (!base) return null;
  const team = base.people || equipo;
  return {
    ...base,
    floorId: n,
    name: `Estudio · ${FLOOR_DATA[n - 1].short}`,
    team,
    palette: paletaDe(n),
    ui: uiDe(n),
    desks: base.desks ?? team.length,
    // con puestos propios, cada persona se sienta frente a su escritorio (como en video-studio.js)
    positions: base.positions || base.deskSpots?.map((d) => ({ x: d.x, z: d.z + d.row * 0.75, yaw: d.row === 1 ? Math.PI : 0 })),
    zones: (kit) => base.zones(kit, team),
  };
}
