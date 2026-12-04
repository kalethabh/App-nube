import * as THREE from 'three';
import { box, cyl, sphere, mat, mergeStatic, VIDEO_TEAM } from './common.js';

/**
 * Procedural video department. All coordinates are local to its finished floor.
 * (Kads) cfg lo vuelve el estudio de cualquier piso con el mismo nivel de detalle:
 *   { floorId, name, team, palette: {main, dark, pale, fabric, carpet, carpetEdge}, ui: {accent, accentDark, blue, teal},
 *     variants: [6 pantallas], desks (cuántos puestos), deskSpots: [{x, z, row}], dualMonitor (índice o -1),
 *     roleProp(kit, g, i), zones(kit), room: {front} (hasta dónde llega el piso hacia la fachada) }
 * Sin cfg es el estudio de Video del paquete, tal cual.
 */
export function createVideoStudio(parent, cfg = {}) {
  const TEAM = cfg.team || VIDEO_TEAM;
  const FLOOR_ID = cfg.floorId ?? 2;
  const pal = cfg.palette || {};
  const FRONT = cfg.room?.front ?? 5.40;
  const group = new THREE.Group();
  group.name = cfg.name || 'Video production studio';
  parent.add(group);

  const makeLayer = (name) => {
    const layer = new THREE.Group();
    layer.name = name;
    // Preserve quality layers if the enclosing building is subsequently merged.
    layer.userData.dynamic = true;
    group.add(layer);
    return layer;
  };
  const structure = makeLayer('Studio furniture and equipment');
  const details = makeLayer('Studio close detail');
  const micro = makeLayer('Studio keyboard keycaps');
  const screenArt = makeLayer('Procedural screen interfaces');
  const live = makeLayer('Interactive monitors and animated indicators');
  const lightEffects = makeLayer('Window light and practical light pools');
  const monitors = [];
  const playheads = [];
  const progressBars = [];
  const thumbnailCursors = [];
  const activityMarkers = [];
  const meterDefs = [];
  const keyDefs = [];
  const leafDefs = [];
  const workstationSpecs = [];
  const pendingExtraMonitors = [];
  const DESK_SCALE = 1.25;
  const yAxis = new THREE.Vector3(0, 1, 0);
  const zAxis = new THREE.Vector3(0, 0, 1);
  const tmpMatrix = new THREE.Matrix4();
  const tmpPosition = new THREE.Vector3();
  const tmpScale = new THREE.Vector3();
  let quality = 'high';
  let lastMeterUpdate = -Infinity;
  let visualTime = 0;

  const m = {
    floor: mat('#6A6255', 0.94),
    joint: mat('#4B463E', 0.98),
    carpet: mat(pal.carpet || '#354D61', 0.98),
    carpetEdge: mat(pal.carpetEdge || '#7897AC', 0.94),
    wood: mat('#A17A50', 0.76),
    woodEdge: mat('#624831', 0.82),
    metal: mat('#222A30', 0.42, 0.72),
    brushed: mat('#AC997D', 0.36, 0.75),
    graphite: mat('#252A31', 0.64),
    rubber: mat('#13191E', 0.93),
    department: mat(pal.main || '#5D7F9C', 0.81),
    departmentDark: mat(pal.dark || '#263F56', 0.88),
    departmentPale: mat(pal.pale || '#ADC4D3', 0.77),
    fabric: mat(pal.fabric || '#456177', 0.97),
    cream: mat('#E4D5BA', 0.68),
    paper: mat('#ECE3D2', 0.94),
    paperEdge: mat('#928671', 0.97),
    foliage: mat('#5C735D', 0.93),
    foliageLight: mat('#819477', 0.93),
    soil: mat('#252A24', 1),
    glass: mat('#314750', 0.16, 0.22),
    lens: mat('#172B35', 0.1, 0.38),
    lime: mat('#9DF626', 0.42, 0.05, { emissive: '#9DF626', emissiveIntensity: 0.34 }),
    warmLight: mat('#FFE4B9', 0.3, 0, { emissive: '#FFE1AB', emissiveIntensity: 0.72 }),
    softbox: mat('#FFF3DC', 0.3, 0, { emissive: '#FFEBC8', emissiveIntensity: 1.16 }),
    deskLight: mat('#FFE6BB', 0.3, 0, { emissive: '#FFDEA3', emissiveIntensity: 0.96 }),
    accentLight: mat(pal.pale || '#8DB2CC', 0.35, 0, { emissive: pal.pale || '#86ACC9', emissiveIntensity: 0.34 }),
  };
  const ui = Object.fromEntries(Object.entries({
    background: '#101F2C', panel: '#1D3346', panelLight: '#304B60',
    line: '#567187', muted: '#8FA6B6', white: '#E4E2D8',
    accent: '#8DB7D3', accentDark: '#466C8B', blue: '#6795BA',
    teal: '#7AA99A', lime: '#9DF626', amber: '#D5B07B',
    sand: '#C6AA81', terracotta: '#B47F66', ink: '#405161', ...(cfg.ui || {}),
  }).map(([name, color]) => [name, new THREE.MeshBasicMaterial({ color, toneMapped: false })]));

  function layerGroup(layer, position = [0, 0, 0], yaw = 0, name = '') {
    const g = new THREE.Group();
    g.position.set(...position);
    g.rotation.y = yaw;
    g.name = name;
    layer.add(g);
    return g;
  }

  function rod(layer, a, b, radius, material, segments = 12) {
    const av = new THREE.Vector3(...a);
    const bv = new THREE.Vector3(...b);
    const delta = bv.clone().sub(av);
    const mesh = cyl(layer, radius, delta.length(), av.add(bv).multiplyScalar(0.5).toArray(), material, segments);
    mesh.quaternion.setFromUnitVectors(yAxis, delta.normalize());
    return mesh;
  }

  function flat(layer, w, h, x, y, material, z = null) {
    // Interfaces are authored back-to-front. Give every overlaid panel, clip
    // and rule a distinct depth; shared material batches must not make these
    // surfaces coplanar. Explicit animation depths stay above the static UI.
    if (z === null) {
      const index = layer.userData.uiDepthIndex || 0;
      z = 0.036 + index * 0.000045;
      layer.userData.uiDepthIndex = index + 1;
    }
    const mesh = box(layer, [w, h, 0.0014], [x, y, z], material);
    mesh.castShadow = false;
    mesh.receiveShadow = false;
    return mesh;
  }

  function recordKey(g, pos, scale, color) {
    g.updateWorldMatrix(true, false);
    group.updateWorldMatrix(true, false);
    const localToStudio = new THREE.Matrix4().copy(group.matrixWorld).invert().multiply(g.matrixWorld);
    const local = new THREE.Matrix4().compose(
      new THREE.Vector3(...pos), new THREE.Quaternion(), new THREE.Vector3(...scale)
    );
    keyDefs.push({ matrix: localToStudio.multiply(local), color });
  }

  function monitor(position, yaw, width, height, agentId, variant = 'timeline', stand = true, options = {}) {
    const frame = layerGroup(structure, position, yaw, `${agentId} monitor frame`);
    const graphics = layerGroup(screenArt, position, yaw);
    const moving = layerGroup(live, position, yaw);
    const frameDepth = 0.055;
    box(frame, [width + 0.035, height + 0.035, frameDepth], [0, 0, 0], m.graphite);
    box(frame, [width + 0.025, 0.018, 0.01], [0, -height / 2 - 0.006, 0.032], m.metal);
    box(frame, [0.023, 0.003, 0.003], [width / 2 - 0.034, -height / 2 - 0.004, 0.039], m.lime);
    if (stand) {
      const surfaceY = options.surfaceY ?? 0.74;
      const bottom = position[1] - height / 2;
      const pedestalHeight = Math.max(0.045, bottom - surfaceY - 0.0215);
      box(frame, [0.052, pedestalHeight, 0.043], [0, -height / 2 - pedestalHeight / 2, -0.009], m.metal);
      box(frame, [width * 0.27, 0.017, 0.19], [0, surfaceY + 0.013 - position[1], 0.006], m.metal);
      const hinge = cyl(frame, 0.025, 0.085, [0, -height / 2 - 0.006, -0.015], m.brushed, 12);
      hinge.rotation.z = Math.PI / 2;
    }

    const screen = new THREE.Mesh(new THREE.PlaneGeometry(width, height), ui.background);
    screen.position.z = 0.030;
    const identity = TEAM.find(person => person.id === agentId);
    screen.userData = { interactive: Boolean(identity), noMerge: true, type: 'monitor', agentId, floorId: FLOOR_ID,
      variant, name: identity?.name, role: identity?.role, content: 'Procedural editing preview' };
    moving.add(screen);
    // The returned position is the floor-local centre, useful for inspection cameras.
    monitors.push({ mesh: screen, agentId, position: [...position] });

    const w = width;
    const h = height;
    flat(graphics, w, h * 0.095, 0, h * 0.452, ui.panelLight);
    [ui.accent, ui.muted, ui.muted].forEach((color, i) => {
      flat(graphics, w * (i === 0 ? 0.18 : 0.1), h * 0.018, -w * 0.36 + i * w * 0.19, h * 0.452, color);
    });
    flat(graphics, w * 0.09, h * 0.024, w * 0.407, h * 0.452, ui.teal);
    flat(graphics, w * 0.008, h * 0.82, -w * 0.325, -h * 0.01, ui.line);
    for (let i = 0; i < 7; i++) {
      flat(graphics, w * 0.13, h * 0.025, -w * 0.413, h * 0.32 - i * h * 0.10, i === 2 ? ui.accent : ui.muted);
      flat(graphics, w * 0.012, h * 0.025, -w * 0.492, h * 0.32 - i * h * 0.10, i % 3 === 0 ? ui.teal : ui.line);
    }

    function thumbnail(cx, cy, tw, th, seed = 0) {
      flat(graphics, tw, th, cx, cy, seed % 2 ? ui.accentDark : ui.panelLight);
      flat(graphics, tw * 0.97, th * 0.20, cx, cy - th * 0.37, ui.ink);
      flat(graphics, tw * 0.26, th * 0.56, cx - tw * 0.30, cy + th * 0.05, ui.blue);
      flat(graphics, tw * 0.11, th * 0.44, cx + tw * 0.34, cy + th * 0.07, ui.sand);
      flat(graphics, tw * 0.30, th * 0.42, cx + tw * 0.025, cy - th * 0.08, seed % 3 === 0 ? ui.terracotta : ui.sand);
      const head = sphere(graphics, [tw * 0.16, th * 0.22, 0.0015], [cx + tw * 0.025, cy + th * 0.25, 0.045], ui.white);
      head.castShadow = false;
      head.receiveShadow = false;
      flat(graphics, tw * 0.27, th * 0.025, cx - tw * 0.26, cy - th * 0.42, ui.white);
    }

    function thumbnailCursor(slots, tw, th) {
      const cursor = layerGroup(moving);
      for (const sign of [-1, 1]) {
        flat(cursor, tw + 0.006, Math.max(0.0025, th * 0.025), 0, sign * th * 0.52, ui.lime, 0.052);
        flat(cursor, Math.max(0.0025, tw * 0.014), th, sign * tw * 0.52, 0, ui.lime, 0.052);
      }
      thumbnailCursors.push({ node: cursor, slots, period: 3.4, phase: monitors.length % 3, agentId });
      cursor.position.set(slots[0][0], slots[0][1], 0);
    }

    if (variant === 'script') {
      flat(graphics, w * 0.39, h * 0.58, -w * 0.08, h * 0.045, ui.panelLight);
      flat(graphics, w * 0.18, h * 0.026, -w * 0.12, h * 0.27, ui.white);
      for (let i = 0; i < 9; i++) {
        flat(graphics, w * (0.23 + (i % 3) * 0.025), h * 0.012, -w * 0.08, h * 0.21 - i * h * 0.045, ui.muted);
      }
      for (let i = 0; i < 3; i++) {
        flat(graphics, w * 0.26, h * 0.16, w * 0.31, h * 0.24 - i * h * 0.22, i === 0 ? ui.accentDark : ui.panel);
        flat(graphics, w * 0.19, h * 0.012, w * 0.31, h * 0.26 - i * h * 0.22, ui.muted);
        flat(graphics, w * 0.12, h * 0.012, w * 0.275, h * 0.22 - i * h * 0.22, ui.muted);
      }
    } else if (variant === 'plan') {
      // The production plan has columns, scene cards and a small schedule.
      for (let column = 0; column < 3; column++) {
        const cx = -w * 0.18 + column * w * 0.252;
        flat(graphics, w * 0.225, h * 0.60, cx, h * 0.07, ui.panel);
        flat(graphics, w * 0.16, h * 0.032, cx, h * 0.32, [ui.sand, ui.accent, ui.teal][column]);
        for (let row = 0; row < 3; row++) {
          const cy = h * (0.20 - row * 0.155);
          flat(graphics, w * 0.194, h * 0.112, cx, cy, ui.panelLight);
          flat(graphics, w * 0.135, h * 0.014, cx - w * 0.01, cy + h * 0.023, ui.white);
          flat(graphics, w * 0.075, h * 0.013, cx - w * 0.04, cy - h * 0.017, ui.muted);
          flat(graphics, w * 0.035, h * 0.018, cx + w * 0.063, cy - h * 0.022, [ui.teal, ui.amber, ui.accent][row]);
        }
      }
      for (let i = 0; i < 8; i++) flat(graphics, w * 0.073, h * 0.054, -w * 0.25 + i * w * 0.091, -h * 0.35, i < 3 ? ui.amber : ui.panelLight);
    } else if (variant === 'storyboard') {
      const slots = [];
      for (let row = 0; row < 2; row++) {
        for (let col = 0; col < 3; col++) {
          const cx = -w * 0.18 + col * w * 0.25;
          const cy = h * (0.22 - row * 0.35);
          thumbnail(cx, cy, w * 0.22, h * 0.26, row * 3 + col);
          flat(graphics, w * 0.105, h * 0.015, cx - w * 0.045, cy - h * 0.16, ui.muted);
          slots.push([cx, cy]);
        }
      }
      thumbnailCursor(slots, w * 0.22, h * 0.26);
    } else if (variant === 'review') {
      thumbnail(-w * 0.07, h * 0.12, w * 0.44, h * 0.47, 5);
      for (let i = 0; i < 5; i++) {
        const y = h * (0.29 - i * 0.125);
        flat(graphics, w * 0.026, h * 0.048, w * 0.24, y, ui.teal);
        const check = flat(graphics, w * 0.013, h * 0.010, w * 0.24, y, ui.white);
        check.rotation.z = 0.58;
        flat(graphics, w * 0.15, h * 0.020, w * 0.36, y + h * 0.008, ui.white);
        flat(graphics, w * 0.10, h * 0.012, w * 0.335, y - h * 0.024, ui.muted);
      }
      flat(graphics, w * 0.43, h * 0.053, -w * 0.07, -h * 0.24, ui.panelLight);
      flat(graphics, w * 0.28, h * 0.014, -w * 0.115, -h * 0.24, ui.muted);
    } else if (variant === 'preview' || variant === 'capture') {
      thumbnail(w * 0.08, h * 0.07, w * 0.70, h * 0.61, variant === 'capture' ? 3 : 2);
      for (const sign of [-1, 1]) {
        flat(graphics, w * 0.014, h * 0.46, w * (0.08 + sign * 0.29), h * 0.07, ui.white);
        flat(graphics, w * 0.59, h * 0.014, w * 0.08, h * (0.07 + sign * 0.23), ui.white);
      }
      for (let i = 0; i < 5; i++) flat(graphics, w * 0.105, h * 0.047, -w * 0.20 + i * w * 0.137, -h * 0.34, i === 3 ? ui.teal : ui.panelLight);
    } else if (variant === 'audio') {
      flat(graphics, w * 0.77, h * 0.40, w * 0.082, h * 0.17, ui.panel);
      for (let i = 0; i < 24; i++) {
        const x = -w * 0.27 + i * w * 0.03;
        const amplitude = (0.07 + Math.abs(Math.sin(i * 1.37)) * 0.18) * h;
        flat(graphics, w * 0.009, amplitude, x, h * 0.18, i % 3 ? ui.teal : ui.blue);
      }
      for (let i = 0; i < 16; i++) {
        const x = -w * 0.265 + i * w * 0.044;
        flat(graphics, w * 0.023, h * 0.25, x, -h * 0.24, ui.panelLight);
        meterDefs.push({ position, yaw, x, y: -h * 0.36, width: w * 0.023, maxHeight: h * 0.24, phase: i * 0.67 + position[0], color: i > 12 ? '#C3AA76' : '#7CB5A2' });
      }
    } else if (variant === 'gallery') {
      // (Kads) Imagen: un lote de anuncios en cuadrícula, con el cursor que va revisando cada uno
      const slots = [];
      for (let row = 0; row < 3; row++) for (let col = 0; col < 4; col++) {
        const cx = -w * 0.21 + col * w * 0.19;
        const cy = h * (0.27 - row * 0.255);
        thumbnail(cx, cy, w * 0.16, h * 0.21, row * 4 + col + 1);
        slots.push([cx, cy]);
      }
      thumbnailCursor(slots, w * 0.16, h * 0.21);
    } else if (variant === 'research') {
      // (Kads) Investigación: un documento con frases subrayadas y una barra de fuentes
      flat(graphics, w * 0.44, h * 0.74, -w * 0.06, h * 0.0, ui.panelLight);
      for (let i = 0; i < 12; i++) {
        const y = h * (0.31 - i * 0.052);
        flat(graphics, w * (0.30 + ((i * 7) % 5) * 0.022), h * 0.011, -w * 0.07, y, i === 3 || i === 7 ? ui.amber : ui.muted);
      }
      for (let i = 0; i < 4; i++) {
        flat(graphics, w * 0.24, h * 0.15, w * 0.32, h * (0.27 - i * 0.19), ui.panel);
        flat(graphics, w * 0.035, h * 0.06, w * 0.225, h * (0.28 - i * 0.19), [ui.teal, ui.accent, ui.sand, ui.terracotta][i]);
        flat(graphics, w * 0.14, h * 0.012, w * 0.33, h * (0.29 - i * 0.19), ui.white);
        flat(graphics, w * 0.10, h * 0.010, w * 0.31, h * (0.25 - i * 0.19), ui.muted);
      }
    } else if (variant === 'web') {
      // (Kads) Landing: una página en el navegador (barra, portada, botón y bloques)
      flat(graphics, w * 0.66, h * 0.80, w * 0.035, -h * 0.02, ui.white);
      flat(graphics, w * 0.66, h * 0.05, w * 0.035, h * 0.355, ui.panelLight);
      for (let i = 0; i < 3; i++) flat(graphics, w * 0.012, h * 0.022, -w * 0.28 + i * w * 0.022, h * 0.355, [ui.terracotta, ui.amber, ui.teal][i]);
      flat(graphics, w * 0.62, h * 0.30, w * 0.035, h * 0.15, ui.accentDark);
      flat(graphics, w * 0.30, h * 0.03, -w * 0.10, h * 0.22, ui.white);
      flat(graphics, w * 0.22, h * 0.016, -w * 0.14, h * 0.16, ui.muted);
      flat(graphics, w * 0.11, h * 0.05, -w * 0.18, h * 0.07, ui.lime);
      flat(graphics, w * 0.18, h * 0.24, w * 0.22, h * 0.15, ui.sand);
      for (let i = 0; i < 3; i++) {
        flat(graphics, w * 0.19, h * 0.17, -w * 0.17 + i * w * 0.205, -h * 0.13, ui.panelLight);
        flat(graphics, w * 0.12, h * 0.012, -w * 0.17 + i * w * 0.205, -h * 0.24, ui.ink);
      }
      flat(graphics, w * 0.60, h * 0.012, w * 0.035, -h * 0.31, ui.muted);
      flat(graphics, w * 0.45, h * 0.012, w * 0.035, -h * 0.35, ui.muted);
      const slots = [[-w * 0.17, -h * 0.13], [w * 0.035, -h * 0.13], [w * 0.24, -h * 0.13]];
      thumbnailCursor(slots, w * 0.19, h * 0.17);
    } else if (variant === 'chat') {
      // (Kads) WhatsApp: una conversación con burbujas de ida y vuelta
      flat(graphics, w * 0.42, h * 0.80, -w * 0.05, -h * 0.02, ui.panel);
      flat(graphics, w * 0.42, h * 0.07, -w * 0.05, h * 0.345, ui.accentDark);
      sphere(graphics, [w * 0.018, w * 0.018, 0.001], [-w * 0.23, h * 0.345, 0.045], ui.white);
      for (let i = 0; i < 6; i++) {
        const mine = i % 2 === 1;
        const bw = w * (0.18 + ((i * 5) % 4) * 0.03);
        flat(graphics, bw, h * 0.075, mine ? w * 0.15 - bw / 2 : -w * 0.25 + bw / 2, h * (0.24 - i * 0.1), mine ? ui.teal : ui.panelLight);
      }
      for (let i = 0; i < 3; i++) {
        flat(graphics, w * 0.22, h * 0.17, w * 0.33, h * (0.25 - i * 0.22), ui.panelLight);
        flat(graphics, w * 0.16, h * 0.012, w * 0.33, h * (0.28 - i * 0.22), ui.white);
        flat(graphics, w * 0.10, h * 0.012, w * 0.30, h * (0.24 - i * 0.22), ui.muted);
      }
    } else if (variant === 'flow') {
      // (Kads) WhatsApp: el flujo como nodos unidos
      const nodes = [[-0.28, 0.25], [0.0, 0.25], [0.28, 0.25], [-0.14, -0.02], [0.14, -0.02], [0.0, -0.28]];
      for (const [a, b] of [[0, 1], [1, 2], [1, 3], [1, 4], [3, 5], [4, 5]]) {
        const [ax, ay] = nodes[a];
        const [bx, by] = nodes[b];
        const len = Math.hypot((bx - ax) * w, (by - ay) * h);
        const link = flat(graphics, len, h * 0.008, (ax + bx) / 2 * w, (ay + by) / 2 * h, ui.line);
        link.rotation.z = Math.atan2((by - ay) * h, (bx - ax) * w);
      }
      nodes.forEach(([x, y], i) => {
        flat(graphics, w * 0.15, h * 0.11, x * w, y * h, i === 5 ? ui.teal : ui.panelLight);
        flat(graphics, w * 0.09, h * 0.012, x * w, y * h + h * 0.015, ui.white);
        flat(graphics, w * 0.06, h * 0.010, x * w - w * 0.015, y * h - h * 0.022, ui.muted);
      });
      thumbnailCursor(nodes.map(([x, y]) => [x * w, y * h]), w * 0.15, h * 0.11);
    } else if (variant === 'chart') {
      // (Kads) Análisis: barras, una línea y tres cifras grandes
      for (let i = 0; i < 3; i++) {
        flat(graphics, w * 0.24, h * 0.14, -w * 0.27 + i * w * 0.265, h * 0.30, ui.panel);
        flat(graphics, w * 0.11, h * 0.035, -w * 0.30 + i * w * 0.265, h * 0.31, [ui.lime, ui.white, ui.amber][i]);
        flat(graphics, w * 0.07, h * 0.012, -w * 0.31 + i * w * 0.265, h * 0.26, ui.muted);
      }
      flat(graphics, w * 0.78, h * 0.52, 0, -h * 0.14, ui.panel);
      for (let i = 0; i < 12; i++) {
        const bh = h * (0.09 + Math.abs(Math.sin(i * 0.9 + 0.4)) * 0.30);
        flat(graphics, w * 0.035, bh, -w * 0.33 + i * w * 0.06, -h * 0.38 + bh / 2, i === 9 ? ui.lime : ui.accent);
      }
      let prev = null;
      for (let i = 0; i < 12; i++) {
        const pt = [-w * 0.33 + i * w * 0.06, -h * 0.05 + Math.sin(i * 0.55) * h * 0.07 + i * h * 0.006];
        if (prev) {
          const seg = flat(graphics, Math.hypot(pt[0] - prev[0], pt[1] - prev[1]), h * 0.009, (pt[0] + prev[0]) / 2, (pt[1] + prev[1]) / 2, ui.amber);
          seg.rotation.z = Math.atan2(pt[1] - prev[1], pt[0] - prev[0]);
        }
        prev = pt;
      }
    } else if (variant === 'doc') {
      // (Kads) un informe: título, párrafos y una tabla
      flat(graphics, w * 0.56, h * 0.80, -w * 0.03, -h * 0.02, ui.white);
      flat(graphics, w * 0.30, h * 0.035, -w * 0.14, h * 0.31, ui.ink);
      for (let i = 0; i < 6; i++) flat(graphics, w * (0.42 + (i % 3) * 0.03), h * 0.012, -w * 0.05, h * (0.23 - i * 0.045), ui.muted);
      for (let row = 0; row < 4; row++) for (let col = 0; col < 3; col++) {
        flat(graphics, w * 0.15, h * 0.055, -w * 0.20 + col * w * 0.165, -h * (0.08 + row * 0.07), row === 0 ? ui.accentDark : ui.panelLight);
      }
      for (let i = 0; i < 4; i++) flat(graphics, w * 0.15, h * 0.10, w * 0.37, h * (0.28 - i * 0.16), i === 1 ? ui.teal : ui.panelLight);
    } else {
      // Abstract framing and safe-area guides: no image or video assets.
      flat(graphics, w * 0.49, h * 0.43, -w * 0.033, h * 0.15, ui.panel);
      flat(graphics, w * 0.40, h * 0.012, -w * 0.033, h * 0.32, ui.muted);
      flat(graphics, w * 0.40, h * 0.012, -w * 0.033, -h * 0.02, ui.muted);
      flat(graphics, w * 0.008, h * 0.35, -w * 0.23, h * 0.15, ui.muted);
      flat(graphics, w * 0.008, h * 0.35, w * 0.16, h * 0.15, ui.muted);
      thumbnail(-w * 0.033, h * 0.15, w * 0.36, h * 0.29, 2);
      for (let i = 0; i < 4; i++) {
        flat(graphics, w * 0.20, h * 0.065, w * 0.355, h * 0.30 - i * h * 0.098, ui.panelLight);
        flat(graphics, w * (0.09 + (i % 2) * 0.05), h * 0.014, w * 0.34, h * 0.30 - i * h * 0.098, i === 1 ? ui.lime : ui.muted);
      }
      for (let row = 0; row < 3; row++) {
        const y = -h * (0.17 + row * 0.082);
        flat(graphics, w * 0.77, h * 0.064, w * 0.077, y, ui.panel);
        for (let clip = 0; clip < 4; clip++) {
          const clipW = w * (0.11 + ((row + clip) % 3) * 0.018);
          flat(graphics, clipW, h * 0.046, -w * 0.227 + clip * w * 0.19, y, [ui.accent, ui.blue, ui.teal][row]);
        }
      }
      for (let i = 0; i < 13; i++) {
        flat(graphics, w * 0.0025, h * 0.016, -w * 0.285 + i * w * 0.06, -h * 0.405, ui.muted);
      }
      const playhead = flat(moving, Math.max(0.002, w * 0.004), h * 0.29, -w * 0.2, -h * 0.266, ui.lime, 0.052);
      playhead.userData.noMerge = true;
      playheads.push({ mesh: playhead, min: -w * 0.292, max: w * 0.45, phase: monitors.length * 0.117, agentId });
    }
    flat(graphics, w * 0.765, h * 0.016, w * 0.0725, -h * 0.463, ui.line);
    const progress = flat(moving, w * 0.765, h * 0.018, w * 0.0725, -h * 0.463, ui.lime, 0.053);
    progressBars.push({ mesh: progress, width: w * 0.765, origin: -w * 0.31, phase: monitors.length * 0.067, agentId });
    const active = flat(moving, w * 0.09, h * 0.024, w * 0.407, h * 0.452, ui.lime, 0.053);
    activityMarkers.push({ mesh: active, agentId });
    return screen;
  }

  function speaker(g, x, y, z, scale = 1) {
    box(g, [0.14 * scale, 0.24 * scale, 0.16 * scale], [x, y, z], m.rubber);
    const woofer = cyl(g, 0.046 * scale, 0.006, [x, y - 0.032 * scale, z + 0.083 * scale], m.graphite, 20);
    woofer.rotation.x = Math.PI / 2;
    const cone = cyl(g, 0.026 * scale, 0.008, [x, y - 0.032 * scale, z + 0.089 * scale], m.brushed, 16);
    cone.rotation.x = Math.PI / 2;
    const tweeter = cyl(g, 0.017 * scale, 0.008, [x, y + 0.062 * scale, z + 0.085 * scale], m.graphite, 12);
    tweeter.rotation.x = Math.PI / 2;
    box(g, [0.012, 0.006, 0.003], [x + 0.045 * scale, y - 0.095 * scale, z + 0.083 * scale], m.lime);
  }

  function notebook(g, x, z, width = 0.19, yaw = -0.08) {
    const note = layerGroup(g, [x, 0.751, z], yaw);
    box(note, [width, 0.019, 0.25], [0, 0.009, 0], m.departmentDark);
    box(note, [width - 0.014, 0.009, 0.235], [0.002, 0.018, 0], m.paper);
    box(note, [0.014, 0.003, 0.25], [-width / 2 + 0.016, 0.025, 0], m.department);
    for (let i = 0; i < 6; i++) box(note, [width * 0.64, 0.001, 0.002], [0.012, 0.024, -0.068 + i * 0.024], m.paperEdge);
    rod(note, [width / 2 + 0.016, 0.028, -0.07], [width / 2 + 0.016, 0.028, 0.075], 0.004, m.brushed, 8);
  }

  function headphones(g, x, y, z) {
    const h = layerGroup(g, [x, y, z], 0.18);
    box(h, [0.15, 0.014, 0.105], [0, 0.007, 0], m.metal);
    cyl(h, 0.009, 0.19, [0, 0.105, -0.018], m.brushed, 10);
    box(h, [0.11, 0.019, 0.04], [0, 0.208, -0.018], m.metal);
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI;
      const b = ((i + 1) / 12) * Math.PI;
      rod(h, [Math.cos(a) * 0.10, 0.12 + Math.sin(a) * 0.10, 0.012], [Math.cos(b) * 0.10, 0.12 + Math.sin(b) * 0.10, 0.012], 0.014, m.rubber, 8);
    }
    [-1, 1].forEach(sign => {
      box(h, [0.045, 0.092, 0.068], [sign * 0.105, 0.088, 0.012], m.graphite);
      box(h, [0.018, 0.075, 0.062], [sign * 0.080, 0.088, 0.012], m.fabric);
    });
  }

  const warmPool = new THREE.MeshBasicMaterial({ color: '#FFDF9D', transparent: true, opacity: 0.075, depthWrite: false, toneMapped: false });
  const windowPool = new THREE.MeshBasicMaterial({ color: '#FFEBD0', transparent: true, opacity: 0.11, depthWrite: false, toneMapped: false });
  const penumbra = new THREE.MeshBasicMaterial({ color: '#252923', transparent: true, opacity: 0.045, depthWrite: false, toneMapped: false });
  const patchGeometry = new THREE.PlaneGeometry(1, 1);
  function lightPatch(parentGroup, width, depth, position, material, angle = 0) {
    const patch = new THREE.Mesh(patchGeometry, material);
    patch.position.set(...position);
    patch.rotation.set(-Math.PI / 2, 0, angle);
    patch.scale.set(width, depth, 1);
    patch.castShadow = false;
    patch.receiveShadow = false;
    parentGroup.add(patch);
    return patch;
  }

  function deskLamp(g) {
    cyl(g, 0.075, 0.018, [0.77, 0.756, -0.25], m.metal, 16);
    rod(g, [0.77, 0.768, -0.25], [0.77, 1.075, -0.25], 0.012, m.brushed, 10);
    sphere(g, [0.044, 0.044, 0.044], [0.77, 1.075, -0.25], m.metal);
    rod(g, [0.77, 1.075, -0.25], [0.57, 1.28, 0.06], 0.012, m.brushed, 10);
    box(g, [0.30, 0.035, 0.10], [0.57, 1.29, 0.06], m.metal);
    box(g, [0.265, 0.007, 0.077], [0.57, 1.268, 0.06], m.deskLight);
    box(g, [0.012, 0.003, 0.020], [0.77, 0.768, -0.25], m.lime);
  }

  function roleProp(g, index) {
    if (cfg.roleProp) return cfg.roleProp(kit, g, index);
    if (index === 0) {
      notebook(g, -0.65, 0.17, 0.23, -0.08);
      box(g, [0.11, 0.002, 0.020], [-0.645, 0.778, 0.12], m.department);
      box(g, [0.07, 0.002, 0.020], [-0.667, 0.778, 0.16], m.paperEdge);
    } else if (index === 1) {
      const board = layerGroup(g, [-0.65, 0.76, 0.13], -0.10, 'Julián production board');
      box(board, [0.42, 0.025, 0.18], [0, 0.012, 0], m.woodEdge);
      box(board, [0.39, 0.29, 0.018], [0, 0.18, -0.025], m.departmentDark);
      box(board, [0.35, 0.25, 0.003], [0, 0.18, -0.014], m.cream);
      for (let column = 0; column < 3; column++) {
        box(board, [0.088, 0.013, 0.002], [-0.112 + column * 0.112, 0.278, -0.011], m.department);
        for (let row = 0; row < 3; row++) box(board, [0.08, 0.036, 0.003], [-0.112 + column * 0.112, 0.234 - row * 0.054, -0.009], row === column ? m.departmentPale : m.paper);
      }
    } else if (index === 2) {
      const tablet = layerGroup(g, [-0.63, 0.754, 0.17], -0.08, 'Lucía storyboard tablet');
      box(tablet, [0.34, 0.018, 0.23], [0, 0.009, 0], m.graphite);
      box(tablet, [0.30, 0.002, 0.191], [0.009, 0.020, 0], m.departmentDark);
      for (let row = 0; row < 2; row++) for (let column = 0; column < 3; column++) {
        box(tablet, [0.077, 0.0015, 0.067], [-0.085 + column * 0.093, 0.022, -0.042 + row * 0.085], (row + column) % 2 ? m.departmentPale : m.cream);
        box(tablet, [0.022, 0.0015, 0.034], [-0.085 + column * 0.093, 0.024, -0.042 + row * 0.085], m.department);
      }
      rod(tablet, [-0.188, 0.024, -0.09], [-0.188, 0.024, 0.10], 0.004, m.brushed, 8);
      cyl(tablet, 0.008, 0.002, [-0.15, 0.021, 0.073], m.lime, 10);
    } else if (index === 3) {
      const cam = layerGroup(g, [-0.64, 0.75, 0.14], -0.18, 'Andrés desk camera');
      box(cam, [0.23, 0.15, 0.15], [0, 0.08, 0], m.graphite);
      box(cam, [0.065, 0.11, 0.17], [0.125, 0.07, 0], m.rubber);
      box(cam, [0.10, 0.045, 0.09], [-0.015, 0.175, -0.012], m.metal);
      for (const [r, length, z, material] of [[0.061, 0.12, 0.115, m.metal], [0.067, 0.024, 0.173, m.brushed], [0.053, 0.006, 0.19, m.lens]]) {
        const lens = cyl(cam, r, length, [-0.026, 0.086, z], material, 16);
        lens.rotation.x = Math.PI / 2;
      }
      box(cam, [0.12, 0.075, 0.003], [-0.018, 0.085, -0.078], m.glass);
      clapper(g, [0.60, 0.744, 0.23], 0.60, 0.10);
    } else if (index === 4) {
      headphones(g, 0.64, 0.744, 0.19);
      box(g, [0.18, 0.025, 0.10], [-0.68, 0.758, 0.20], m.departmentDark);
      cyl(g, 0.039, 0.018, [-0.68, 0.780, 0.20], m.brushed, 20);
    } else {
      const clip = layerGroup(g, [-0.65, 0.755, 0.17], 0.10, 'Tomás review checklist');
      box(clip, [0.245, 0.018, 0.29], [0, 0.009, 0], m.departmentDark);
      box(clip, [0.216, 0.002, 0.254], [0, 0.020, 0.004], m.paper);
      box(clip, [0.075, 0.010, 0.032], [0, 0.023, -0.125], m.brushed);
      for (let item = 0; item < 5; item++) {
        box(clip, [0.022, 0.002, 0.022], [-0.074, 0.023, -0.078 + item * 0.042], m.department);
        box(clip, [0.117, 0.002, 0.006], [0.014, 0.023, -0.078 + item * 0.042], m.paperEdge);
      }
      rod(clip, [0.145, 0.027, -0.11], [0.145, 0.027, 0.10], 0.004, m.brushed, 8);
    }
  }

  function chair(x, z, yaw) {
    const g = layerGroup(structure, [x, 0, z], yaw);
    g.scale.setScalar(DESK_SCALE);
    cyl(g, 0.032, 0.25, [0, 0.255, 0], m.brushed, 12);
    cyl(g, 0.055, 0.08, [0, 0.145, 0], m.metal, 12);
    for (let i = 0; i < 5; i++) {
      const angle = i * Math.PI * 2 / 5;
      const x1 = Math.sin(angle) * 0.26;
      const z1 = Math.cos(angle) * 0.26;
      rod(g, [0, 0.145, 0], [x1, 0.085, z1], 0.022, m.metal, 10);
      sphere(g, [0.075, 0.07, 0.05], [x1, 0.048, z1], m.rubber);
    }
    box(g, [0.48, 0.055, 0.45], [0, 0.414, 0], m.graphite);
    box(g, [0.455, 0.040, 0.425], [0, 0.440, 0], m.fabric);
    box(g, [0.065, 0.40, 0.06], [0, 0.665, 0.225], m.metal);
    const back = box(g, [0.425, 0.46, 0.065], [0, 0.815, 0.22], m.graphite);
    back.rotation.x = 0.085;
    const backPad = box(g, [0.375, 0.40, 0.024], [0, 0.815, 0.18], m.fabric);
    backPad.rotation.x = 0.085;
    for (const sign of [-1, 1]) {
      rod(g, [sign * 0.245, 0.43, 0.11], [sign * 0.245, 0.64, 0.08], 0.016, m.metal, 10);
      box(g, [0.06, 0.03, 0.255], [sign * 0.245, 0.66, 0.015], m.rubber);
    }
  }

  function clapper(parentGroup, position, scale = 1, yaw = 0) {
    const g = layerGroup(parentGroup, position, yaw, 'Production clapperboard');
    g.scale.setScalar(scale);
    box(g, [0.32, 0.20, 0.022], [0, 0.10, 0], m.rubber);
    const hinge = layerGroup(g, [-0.155, 0.205, 0]);
    hinge.rotation.z = 0.16;
    box(hinge, [0.32, 0.04, 0.025], [0.155, 0, 0], m.graphite);
    for (let i = 0; i < 5; i++) {
      const stripe = box(hinge, [0.03, 0.035, 0.002], [0.023 + i * 0.062, 0, 0.014], m.cream);
      stripe.rotation.z = -0.42;
    }
    for (let row = 0; row < 3; row++) box(g, [0.26, 0.003, 0.002], [0, 0.05 + row * 0.042, 0.013], m.paperEdge);
    box(g, [0.003, 0.12, 0.002], [-0.06, 0.085, 0.013], m.paperEdge);
    return g;
  }

  // Quiet architectural finish. The circulation band z=-1.1..1.1 stays empty.
  const extraUpdates = [];
  let cameraRoot = null;
  let mixerRoot = null;
  const kit = { m, ui, group, structure, details, micro, screenArt, live, lightEffects, layerGroup, rod, flat, monitor, speaker, notebook,
    headphones, deskLamp, chair, plant, lightPatch, clapper, warmPool, windowPool, meterDefs, DESK_SCALE, TEAM, box, cyl, sphere, mat,
    softbox, onUpdate: (fn) => extraUpdates.push(fn) };
  // (Kads) el piso llega hasta FRONT por delante (Coordinación tiene terraza)
  const depth = FRONT + 5.40;
  const midZ = (FRONT - 5.40) / 2;
  box(structure, [15.30, 0.004, depth + 0.40], [0, 0.002, midZ], m.floor);
  for (let x = -6; x <= 6; x += 1.5) box(structure, [0.009, 0.001, depth + 0.30], [x, 0.0048, midZ], m.joint);
  for (let z = -4.5; z <= FRONT - 0.5; z += 1.5) box(structure, [15.20, 0.001, 0.009], [0, 0.0048, z], m.joint);
  for (const sign of [-1, 1]) {
    if (cfg.carpets !== false && (sign < 0 || FRONT > 4)) {
      box(structure, [9.2, 0.004, 2.8], [-2.2, 0.005, sign * 2.65], m.carpet);
      box(structure, [9.2, 0.001, 0.024], [-2.2, 0.008, sign * 1.25], m.carpetEdge);
    }
    box(structure, [15.1, 0.012, 0.035], [0, 0.012, sign > 0 ? FRONT : -5.40], m.departmentDark);
    box(structure, [0.025, 0.012, depth + 0.02], [sign * 7.55, 0.012, midZ], m.departmentDark);
    if (FRONT > 4) for (let i = 0; i < 3; i++) box(structure, [0.18, 0.002, 0.017], [6.45 + i * 0.25, 0.007, sign * 0.94], m.paperEdge);
  }

  const variants = cfg.variants || ['script', 'plan', 'storyboard', 'capture', 'timeline', 'review'];
  const deskCount = Math.min(cfg.desks ?? 6, TEAM.length, 6);
  const dual = cfg.dualMonitor ?? 4;
  for (let i = 0; i < deskCount; i++) {
    const spot = cfg.deskSpots?.[i];
    const row = spot ? spot.row : i < 3 ? 1 : -1;
    const x = spot ? spot.x : [-5.2, -2.2, 0.8][i % 3];
    const z = spot ? spot.z : row * 2.25;
    const yaw = row === 1 ? 0 : Math.PI;
    const identity = TEAM[i];
    const desk = layerGroup(structure, [x, 0, z], yaw, `Workstation ${String.fromCharCode(65 + i)} · ${identity.name}`);
    const detail = layerGroup(details, [x, 0, z], yaw);
    desk.scale.setScalar(DESK_SCALE);
    detail.scale.setScalar(DESK_SCALE);

    box(desk, [1.8, 0.055, 0.85], [0, 0.7125, 0], m.wood);
    box(desk, [1.8, 0.012, 0.025], [0, 0.685, 0.406], m.woodEdge);
    for (const sx of [-0.77, 0.77]) {
      box(desk, [0.043, 0.66, 0.05], [sx, 0.344, -0.31], m.metal);
      box(desk, [0.043, 0.66, 0.05], [sx, 0.344, 0.31], m.metal);
      box(desk, [0.055, 0.035, 0.72], [sx, 0.035, 0], m.metal);
      box(desk, [0.10, 0.012, 0.09], [sx, 0.012, -0.31], m.rubber);
      box(desk, [0.10, 0.012, 0.09], [sx, 0.012, 0.31], m.rubber);
    }
    box(desk, [1.55, 0.045, 0.045], [0, 0.61, -0.31], m.metal);
    box(detail, [1.28, 0.07, 0.12], [0, 0.63, -0.25], m.graphite);
    box(detail, [0.22, 0.035, 0.08], [0.36, 0.67, -0.25], m.rubber);
    rod(detail, [0.1, 0.76, -0.27], [0.15, 0.64, -0.34], 0.006, m.rubber, 8);
    rod(detail, [0.15, 0.64, -0.34], [0.74, 0.64, -0.34], 0.006, m.rubber, 8);
    rod(detail, [0.74, 0.64, -0.34], [0.74, 0.07, -0.34], 0.006, m.rubber, 8);
    box(detail, [0.31, 0.13, 0.40], [-0.53, 0.61, 0.13], m.graphite);
    box(detail, [0.10, 0.015, 0.013], [-0.53, 0.63, 0.337], m.brushed);

    box(desk, [0.48, 0.003, 0.21], [0.025, 0.742, 0.267], m.rubber);
    box(desk, [0.43, 0.022, 0.15], [0, 0.756, 0.278], m.graphite);
    for (let rowIndex = 0; rowIndex < 5; rowIndex++) {
      box(desk, [0.38, 0.003, 0.017], [0, 0.769, 0.224 + rowIndex * 0.025], m.fabric);
      for (let col = 0; col < 12; col++) {
        if (rowIndex === 4 && col >= 3 && col <= 7) continue;
        recordKey(desk, [-0.176 + col * 0.032, 0.773, 0.224 + rowIndex * 0.025], [0.026, 0.007, 0.019], col === 0 ? '#A1B6C7' : '#98A4AA');
      }
    }
    recordKey(desk, [-0.014, 0.773, 0.324], [0.154, 0.007, 0.019], '#98A4AA');
    sphere(desk, [0.069, 0.035, 0.105], [0.34, 0.762, 0.281], m.graphite);
    box(detail, [0.003, 0.003, 0.04], [0.34, 0.782, 0.26], m.brushed);
    box(desk, [0.17, 0.004, 0.19], [0.34, 0.744, 0.278], m.departmentDark);

    const monitorX = i === dual ? x - row * 0.35 * DESK_SCALE : x;
    const monitorY = 1.075 * DESK_SCALE;
    const monitorZ = z - row * 0.238 * DESK_SCALE;
    monitor([monitorX, monitorY, monitorZ], yaw, (i === dual ? 0.65 : 0.88) * DESK_SCALE, 0.35 * DESK_SCALE,
      identity.id, variants[i] || 'timeline', true, { surfaceY: 0.74 * DESK_SCALE });
    if (i === dual) {
      pendingExtraMonitors.push({ position: [x + row * 0.35 * DESK_SCALE, monitorY, monitorZ], yaw,
        width: 0.65 * DESK_SCALE, height: 0.35 * DESK_SCALE, agentId: identity.id });
    } else speaker(desk, -0.72, 0.86, -0.23, 0.82);
    roleProp(desk, i);
    deskLamp(desk);
    if (cfg.roleProp ? i % 3 !== 1 : i !== 3 && i !== 4) {
      cyl(detail, 0.039, 0.097, [0.69, 0.795, 0.25], m.cream, 16);
      cyl(detail, 0.031, 0.003, [0.69, 0.845, 0.25], m.woodEdge, 16);
      rod(detail, [0.726, 0.822, 0.25], [0.75, 0.822, 0.25], 0.006, m.cream, 8);
      rod(detail, [0.75, 0.822, 0.25], [0.75, 0.775, 0.25], 0.006, m.cream, 8);
      rod(detail, [0.75, 0.775, 0.25], [0.726, 0.775, 0.25], 0.006, m.cream, 8);
    }
    const poolGroup = layerGroup(lightEffects, [x, 0, z], yaw);
    poolGroup.scale.setScalar(DESK_SCALE);
    for (let pass = 0; pass < 3; pass++) lightPatch(poolGroup, 0.77 - pass * 0.12, 0.51 - pass * 0.08,
      [0.41, 0.742 + pass * 0.0015, 0.13], warmPool, 0.10);
    for (let pass = 0; pass < 3; pass++) {
      const shadow = cyl(lightEffects, 0.47 - pass * 0.07, 0.0005, [x, 0.0086 + pass * 0.0008, z + row * 0.75], penumbra, 24);
      shadow.scale.z *= 0.82;
      shadow.castShadow = false;
      shadow.receiveShadow = false;
    }
    chair(x, z + row * 0.75, yaw);
    workstationSpecs.push({ agentId: identity.id, name: identity.name, role: identity.role, prop: identity.prop,
      position: [x, 0.74 * DESK_SCALE, z], seatPosition: [x, 0.46 * DESK_SCALE, z + row * 0.75],
      keyboardPosition: [x, 0.773 * DESK_SCALE, z + row * 0.278 * DESK_SCALE],
      monitorPosition: [monitorX, monitorY, monitorZ], scale: DESK_SCALE });
  }

  // Keep the first six returned monitors in the permanent A–F station order.
  for (const extra of pendingExtraMonitors) monitor(extra.position, extra.yaw, extra.width, extra.height,
    extra.agentId, cfg.dualVariant || 'preview', true, { surfaceY: 0.74 * DESK_SCALE });

  if (keyDefs.length) {
    const keys = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), mat('#FFFFFF', 0.74), keyDefs.length);
    keyDefs.forEach((entry, i) => {
      keys.setMatrixAt(i, entry.matrix);
      keys.setColorAt(i, new THREE.Color(entry.color));
    });
    keys.instanceMatrix.needsUpdate = true;
    keys.instanceColor.needsUpdate = true;
    keys.castShadow = false;
    keys.receiveShadow = true;
    keys.computeBoundingSphere();
    keys.name = 'Individually modelled keyboard keys';
    micro.add(keys);
  }

  function plant(x, z, height = 1.20) {
    const g = layerGroup(structure, [x, 0, z]);
    cyl(g, 0.25, 0.43, [0, 0.225, 0], m.graphite, 20);
    cyl(g, 0.257, 0.035, [0, 0.43, 0], m.brushed, 20);
    cyl(g, 0.22, 0.01, [0, 0.447, 0], m.soil, 20);
    for (let i = 0; i < 9; i++) {
      const a = i * 2.399;
      const tip = [Math.sin(a) * (0.18 + i * 0.014), 0.64 + (i % 4) * height * 0.15, Math.cos(a) * (0.18 + i * 0.014)];
      rod(g, [0, 0.45, 0], tip, 0.008, m.foliage, 8);
      leafDefs.push({ position: new THREE.Vector3(x + tip[0], tip[1], z + tip[2]),
        scale: new THREE.Vector3(0.16, 0.39, 0.075),
        baseX: Math.cos(a) * 0.5, baseY: a, baseZ: -Math.sin(a) * 0.5,
        phase: i * 0.72 + x * 0.31 + z * 0.18, color: i % 3 ? '#5C735D' : '#819477' });
    }
  }
  for (const [x, z, hgt] of cfg.plants || [[-7.02, Math.min(4.69, FRONT - 0.7), 1.42], [-7.02, -4.73, 1.24], [7.05, 1.73, 0.95]]) plant(x, z, hgt);

  // Window spill is made from transparent planes, with no image or light map.
  // The directional lights supplied by the host still illuminate the geometry.
  for (const sign of [-1, 1]) {
    if (sign > 0 && FRONT < 4) continue;
    for (let strip = 0; strip < 3; strip++) {
      lightPatch(lightEffects, 0.69, 2.65, [-6.36 + strip * 0.80, 0.012 + strip * 0.0004, sign * 3.60], windowPool, -sign * 0.22);
    }
    box(structure, [0.026, 2.30, 0.027], [-7.76, 1.70, sign * 4.82], m.warmLight);
    box(structure, [0.026, 2.30, 0.027], [-7.76, 1.70, sign * 2.52], m.warmLight);
    box(structure, [0.026, 0.027, 2.33], [-7.76, 2.85, sign * 3.67], m.warmLight);
  }

  function softbox(x, z, targetX, targetZ) {
    const g = layerGroup(structure, [x, 0, z]);
    for (let i = 0; i < 3; i++) {
      const a = i * Math.PI * 2 / 3;
      rod(g, [0, 0.18, 0], [Math.sin(a) * 0.22, 0.045, Math.cos(a) * 0.22], 0.013, m.metal, 10);
    }
    cyl(g, 0.022, 1.67, [0, 0.88, 0], m.metal, 12);
    cyl(g, 0.030, 0.07, [0, 1.12, 0], m.brushed, 12);
    const head = layerGroup(g, [0, 1.88, 0]);
    const direction = new THREE.Vector3(targetX - x, -0.24, targetZ - z).normalize();
    head.quaternion.setFromUnitVectors(zAxis, direction);
    box(head, [0.64, 0.82, 0.11], [0, 0, 0], m.rubber);
    box(head, [0.59, 0.77, 0.012], [0, 0, 0.061], m.cream);
    box(head, [0.55, 0.73, 0.004], [0, 0, 0.071], m.softbox);
    for (let line = -1; line <= 1; line++) box(head, [0.002, 0.71, 0.002], [line * 0.16, 0, 0.075], m.paper);
    for (let line = -1; line <= 1; line++) box(head, [0.53, 0.002, 0.002], [0, line * 0.20, 0.075], m.paper);
    box(head, [0.15, 0.20, 0.08], [0, 0, -0.085], m.graphite);
  }
  // (Kads) lo propio de cada piso: Video trae su set, su isla de audio y su pantalla de revisión; los otros pisos, cfg.zones
  if (cfg.zones) cfg.zones(kit);
  else videoZones();
  function videoZones() {
  // Storage and the shared production review monitor on the rear wall.
  for (let cabinet = 0; cabinet < 3; cabinet++) {
    const x = -5.5 + cabinet * 1.16;
    box(structure, [1.08, 1.47, 0.38], [x, 0.77, -5.15], m.graphite);
    box(structure, [1.06, 0.045, 0.40], [x, 1.527, -5.15], m.wood);
    for (let door = 0; door < 2; door++) {
      const dx = x + (door ? 0.267 : -0.267);
      box(structure, [0.514, 1.36, 0.025], [dx, 0.79, -4.948], cabinet === 1 ? m.departmentDark : m.fabric);
      box(details, [0.019, 0.13, 0.015], [dx + (door ? -0.16 : 0.16), 0.91, -4.928], m.brushed);
      for (let vent = 0; vent < 3; vent++) box(details, [0.22, 0.008, 0.002], [dx, 0.23 + vent * 0.028, -4.933], m.graphite);
    }
  }
  box(structure, [3.62, 1.13, 0.025], [-4.34, 2.22, -5.74], m.department);
  box(structure, [3.64, 0.038, 0.07], [-4.34, 2.81, -5.71], m.wood);
  for (let album = 0; album < 6; album++) {
    const albumHeight = 0.30 + (album % 2) * 0.04;
    box(structure, [0.063, albumHeight, 0.23], [-5.78 + album * 0.073, 1.55 + albumHeight / 2, -5.14], album % 3 === 0 ? m.department : m.cream);
    box(details, [0.043, 0.014, 0.004], [-5.78 + album * 0.073, 1.77, -5.022], m.departmentDark);
  }
  box(structure, [2.95, 1.54, 0.08], [0.03, 2.12, -5.30], m.metal);
  monitor([0.03, 2.12, -5.24], 0, 2.68, 1.29, 'video-6', 'review', false);
  box(structure, [2.86, 0.055, 0.17], [0.03, 1.32, -5.24], m.wood);
  box(structure, [1.44, 0.035, 0.025], [0.03, 2.95, -5.25], m.accentLight);

  // Production set: camera, readable lens and tripod, softboxes, backdrop and props.
  box(structure, [3.25, 0.02, 2.42], [5.30, 0.016, 3.50], m.departmentDark);
  box(structure, [2.90, 2.30, 0.035], [5.38, 1.18, 4.76], m.department);
  box(structure, [2.90, 0.012, 0.82], [5.38, 0.035, 4.32], m.department);
  rod(structure, [3.82, 0.05, 4.82], [3.82, 2.48, 4.82], 0.021, m.metal);
  rod(structure, [6.94, 0.05, 4.82], [6.94, 2.48, 4.82], 0.021, m.metal);
  rod(structure, [3.80, 2.48, 4.82], [6.96, 2.48, 4.82], 0.024, m.metal);
  for (const x of [3.82, 6.94]) box(structure, [0.30, 0.035, 0.30], [x, 0.025, 4.82], m.metal);

  cameraRoot = layerGroup(structure, [4.20, 0, 2.72], Math.atan2(1.15, 1.38), 'Cinema camera on tripod');
  for (let i = 0; i < 3; i++) {
    const a = Math.PI / 6 + i * Math.PI * 2 / 3;
    const foot = [Math.sin(a) * 0.39, 0.05, Math.cos(a) * 0.39];
    const mid = [Math.sin(a) * 0.20, 0.51, Math.cos(a) * 0.20];
    rod(cameraRoot, [Math.sin(a) * 0.06, 1.06, Math.cos(a) * 0.06], mid, 0.023, m.metal);
    rod(cameraRoot, mid, foot, 0.017, m.brushed);
    rod(cameraRoot, [0, 0.40, 0], mid, 0.011, m.metal, 10);
    sphere(cameraRoot, [0.075, 0.045, 0.075], foot, m.rubber);
  }
  cyl(cameraRoot, 0.045, 0.36, [0, 1.10, 0], m.brushed);
  cyl(cameraRoot, 0.085, 0.105, [0, 1.25, 0], m.metal);
  box(cameraRoot, [0.32, 0.032, 0.27], [0, 1.32, 0], m.brushed);
  box(cameraRoot, [0.32, 0.24, 0.29], [0, 1.46, 0], m.graphite);
  box(cameraRoot, [0.24, 0.17, 0.15], [0, 1.46, -0.20], m.rubber);
  box(cameraRoot, [0.055, 0.15, 0.22], [0.19, 1.45, -0.025], m.rubber);
  rod(cameraRoot, [-0.10, 1.59, -0.08], [-0.10, 1.70, -0.08], 0.015, m.metal, 10);
  rod(cameraRoot, [-0.10, 1.70, -0.08], [0.10, 1.70, -0.08], 0.018, m.metal, 10);
  rod(cameraRoot, [0.10, 1.70, -0.08], [0.10, 1.59, -0.08], 0.015, m.metal, 10);
  for (const [radius, depth, z, material] of [[0.105, 0.16, 0.19, m.metal], [0.115, 0.045, 0.245, m.rubber], [0.119, 0.025, 0.29, m.brushed], [0.105, 0.047, 0.325, m.rubber], [0.088, 0.008, 0.351, m.lens]]) {
    const lens = cyl(cameraRoot, radius, depth, [0, 1.46, z], material, 24);
    lens.rotation.x = Math.PI / 2;
  }
  const lensReflection = cyl(cameraRoot, 0.028, 0.002, [-0.023, 1.487, 0.357], m.glass, 16);
  lensReflection.rotation.x = Math.PI / 2;
  const finder = layerGroup(cameraRoot, [-0.245, 1.51, -0.04], -0.55);
  box(finder, [0.18, 0.115, 0.025], [0, 0, 0], m.metal);
  box(finder, [0.15, 0.085, 0.002], [0, 0, -0.015], m.glass);
  box(cameraRoot, [0.021, 0.018, 0.004], [0.105, 1.51, -0.28], m.lime);
  rod(cameraRoot, [0.08, 1.25, -0.04], [0.24, 1.22, -0.33], 0.012, m.metal, 10);
  rod(cameraRoot, [0.24, 1.22, -0.33], [0.29, 1.22, -0.43], 0.023, m.rubber, 10);

  softbox(3.82, 3.65, 5.35, 4.20);
  softbox(6.86, 3.51, 5.35, 4.15);

  cyl(structure, 0.26, 0.65, [5.38, 0.37, 4.10], m.cream, 32);
  cyl(structure, 0.272, 0.027, [5.38, 0.71, 4.10], m.wood, 32);
  box(structure, [0.23, 0.39, 0.18], [5.38, 0.92, 4.10], m.cream);
  box(structure, [0.17, 0.017, 0.19], [5.38, 1.04, 4.10], m.departmentPale);
  sphere(structure, [0.14, 0.14, 0.14], [5.38, 1.185, 4.10], m.departmentDark);
  const stool = layerGroup(structure, [6.10, 0, 4.01], -0.22);
  cyl(stool, 0.22, 0.045, [0, 0.52, 0], m.wood, 24);
  for (const a of [0, Math.PI / 2, Math.PI, 3 * Math.PI / 2]) rod(stool, [Math.sin(a) * 0.15, 0.50, Math.cos(a) * 0.15], [Math.sin(a) * 0.19, 0.035, Math.cos(a) * 0.19], 0.021, m.metal, 10);
  rod(stool, [-0.15, 0.23, 0], [0.15, 0.23, 0], 0.012, m.metal, 10);

  // Audio control island, coherent with the six permanent assigned stations.
  mixerRoot = layerGroup(structure, [5.15, 0, -3.29], 0, 'Audio mixing console');
  box(mixerRoot, [2.55, 0.075, 1.05], [0, 0.755, 0], m.wood);
  for (const x of [-1.12, 1.12]) {
    box(mixerRoot, [0.075, 0.68, 0.80], [x, 0.38, 0], m.metal);
    box(mixerRoot, [0.16, 0.03, 0.91], [x, 0.035, 0], m.metal);
  }
  const mixer = layerGroup(mixerRoot, [-0.12, 0.80, 0.12]);
  mixer.rotation.x = 0.14;
  box(mixer, [1.66, 0.11, 0.63], [0, 0.055, 0], m.graphite);
  box(mixer, [1.58, 0.008, 0.58], [0, 0.116, 0], m.metal);
  for (let channel = 0; channel < 12; channel++) {
    const x = -0.71 + channel * 0.128;
    box(mixer, [0.004, 0.002, 0.54], [x - 0.056, 0.123, 0], m.brushed);
    box(mixer, [0.022, 0.003, 0.24], [x, 0.123, 0.105], m.rubber);
    box(mixer, [0.067, 0.017, 0.033], [x, 0.135, 0.08 + Math.sin(channel * 1.4) * 0.065], channel < 9 ? m.cream : m.departmentPale);
    for (let knob = 0; knob < 3; knob++) {
      cyl(mixer, 0.018, 0.025, [x, 0.135, -0.07 - knob * 0.067], knob === 0 ? m.department : m.graphite, 10);
      box(mixer, [0.003, 0.002, 0.012], [x, 0.149, -0.07 - knob * 0.067], m.cream);
    }
    box(mixer, [0.043, 0.009, 0.025], [x, 0.13, 0.252], channel % 3 === 0 ? m.lime : m.department);
  }
  monitor([4.66, 1.30, -3.68], 0, 1.03, 0.49, 'video-5', 'audio');
  monitor([6.22, 1.31, -3.65], -0.20, 0.64, 0.38, 'video-5', 'timeline');
  monitor([6.22, 1.82, -3.65], -0.20, 0.64, 0.38, 'video-6', 'audio', false);
  cyl(structure, 0.027, 1.16, [6.22, 1.33, -3.72], m.brushed, 12);
  speaker(structure, 3.94, 1.01, -3.65, 1.45);
  speaker(structure, 6.39, 1.01, -3.15, 1.20);
  const mic = layerGroup(structure, [4.0, 0.795, -2.95], 0.14);
  cyl(mic, 0.09, 0.017, [0, 0.01, 0], m.metal, 20);
  rod(mic, [0, 0.02, 0], [0, 0.36, 0], 0.012, m.brushed, 10);
  rod(mic, [0, 0.36, 0], [0.17, 0.43, -0.035], 0.012, m.metal, 10);
  const micBody = sphere(mic, [0.065, 0.15, 0.065], [0.18, 0.45, -0.035], m.graphite);
  micBody.rotation.z = -0.3;
  box(mic, [0.015, 0.007, 0.003], [0.18, 0.43, -0.001], m.lime);

  for (let panel = 0; panel < 4; panel++) {
    const x = 3.91 + panel * 0.82;
    box(structure, [0.72, 2.10, 0.085], [x, 1.40, -5.24], m.departmentDark);
    for (let slat = 0; slat < 8; slat++) box(structure, [0.045, 2.00, 0.045], [x - 0.284 + slat * 0.081, 1.40, -5.18], slat % 2 ? m.woodEdge : m.wood);
  }
  for (const x of [3.40, 7.04]) {
    box(structure, [0.07, 2.36, 0.09], [x, 1.33, -5.21], m.metal);
    box(structure, [0.019, 2.24, 0.007], [x, 1.33, -5.159], m.accentLight);
  }
  }

  // Suspended architectural fixtures use emission, never extra real-time lights.
  // (Kads) con puestos propios, las lámparas cuelgan sobre cada puesto
  const lamparas = cfg.fixtures === false ? []
    : cfg.deskSpots ? cfg.deskSpots.map((d) => [d.x, d.z])
    : [-5.20, -2.20, 0.80].flatMap((x) => [-2.25, 2.25].map((z) => [x, z]));
  for (const [x, z] of lamparas) {
    {
      box(structure, [1.58, 0.065, 0.085], [x, 3.13, z], m.metal);
      box(structure, [1.50, 0.009, 0.065], [x, 3.092, z], m.warmLight);
      rod(structure, [x - 0.52, 3.16, z], [x - 0.52, 3.43, z], 0.006, m.metal, 8);
      rod(structure, [x + 0.52, 3.16, z], [x + 0.52, 3.43, z], 0.006, m.metal, 8);
    }
  }

  const leaves = new THREE.InstancedMesh(new THREE.SphereGeometry(0.5, 12, 8), mat('#FFFFFF', 0.93), leafDefs.length);
  leaves.name = 'Subtle animated studio foliage';
  leaves.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  leaves.castShadow = true;
  leaves.receiveShadow = true;
  leaves.frustumCulled = false;
  const leafEuler = new THREE.Euler();
  const leafRotation = new THREE.Quaternion();
  leafDefs.forEach((leaf, index) => leaves.setColorAt(index, new THREE.Color(leaf.color)));
  if (leaves.instanceColor) leaves.instanceColor.needsUpdate = true;
  live.add(leaves);

  const meterMaterial = new THREE.MeshBasicMaterial({ color: '#FFFFFF', toneMapped: false });
  const meters = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), meterMaterial, meterDefs.length);
  meters.name = 'Audio level indicators';
  meters.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  meters.castShadow = false;
  meters.receiveShadow = false;
  meters.frustumCulled = false;
  meterDefs.forEach((def, index) => {
    def.quaternion = new THREE.Quaternion().setFromAxisAngle(yAxis, def.yaw);
    def.offset = new THREE.Vector3(...def.position);
    meters.setColorAt(index, new THREE.Color(def.color));
  });
  if (meters.instanceColor) meters.instanceColor.needsUpdate = true;
  live.add(meters);

  mergeStatic(structure);
  mergeStatic(details);
  mergeStatic(screenArt);
  mergeStatic(lightEffects);

  function updateMeters(time) {
    meterDefs.forEach((def, index) => {
      const amplitude = 0.21 + 0.69 * Math.abs(Math.sin(time * 1.6 + def.phase) * Math.cos(time * 0.61 + index));
      const height = def.maxHeight * amplitude;
      tmpPosition.set(def.x, def.y + height / 2, 0.052).applyQuaternion(def.quaternion).add(def.offset);
      tmpScale.set(def.width, height, 0.002);
      tmpMatrix.compose(tmpPosition, def.quaternion, tmpScale);
      meters.setMatrixAt(index, tmpMatrix);
    });
    meters.instanceMatrix.needsUpdate = true;
  }

  function updateLeaves(time) {
    leafDefs.forEach((leaf, index) => {
      const sway = quality === 'low' ? 0 : Math.sin(time * 0.72 + leaf.phase) * 0.027;
      leafEuler.set(leaf.baseX + sway * 0.35, leaf.baseY, leaf.baseZ + sway);
      leafRotation.setFromEuler(leafEuler);
      tmpMatrix.compose(leaf.position, leafRotation, leaf.scale);
      leaves.setMatrixAt(index, tmpMatrix);
    });
    leaves.instanceMatrix.needsUpdate = true;
  }

  function setQuality(level) {
    const value = String(level).toLowerCase();
    quality = value === 'low' || value === 'baja' || value === '0' ? 'low'
      : value === 'medium' || value === 'media' || value === '1' ? 'medium' : 'high';
    details.visible = quality !== 'low';
    micro.visible = quality === 'high';
    lightEffects.visible = quality !== 'low';
    leaves.castShadow = quality !== 'low';
  }

  function update(time, dt, { paused = false, progress, activeAgent, day } = {}) {
    if (typeof day === 'boolean') windowPool.opacity = day ? 0.15 : 0.075;
    // (Kads) activeAgent puede ser un id o un Set de ids
    for (const marker of activityMarkers) marker.mesh.visible = activeAgent instanceof Set ? activeAgent.has(marker.agentId) : !!activeAgent && marker.agentId === activeAgent;
    if (paused) return;
    const safeDt = Number.isFinite(dt) ? THREE.MathUtils.clamp(dt, 0, 0.1) : 0;
    visualTime += safeDt;
    const realProgress = Number.isFinite(progress) ? THREE.MathUtils.clamp(progress, 0, 1) : null;
    for (const head of playheads) {
      // An unbound playhead is a local editing preview, never a task percentage.
      const p = realProgress === null ? (visualTime * 0.035 + head.phase) % 1 : realProgress;
      head.mesh.position.x = THREE.MathUtils.lerp(head.min, head.max, p);
    }
    for (const bar of progressBars) {
      const p = realProgress === null ? 0.22 + ((visualTime * 0.025 + bar.phase) % 1) * 0.70 : realProgress;
      bar.mesh.visible = p > 0.002;
      bar.mesh.scale.x = bar.width * Math.max(0.001, p);
      bar.mesh.position.x = bar.origin + bar.width * p / 2;
    }
    for (const cursor of thumbnailCursors) {
      const step = realProgress === null
        ? Math.floor(visualTime / cursor.period + cursor.phase) % cursor.slots.length
        : Math.min(cursor.slots.length - 1, Math.floor(realProgress * cursor.slots.length));
      cursor.node.position.set(cursor.slots[step][0], cursor.slots[step][1], 0);
    }
    for (const fn of extraUpdates) fn(visualTime, safeDt);
    m.softbox.emissiveIntensity = 1.16 + Math.sin(visualTime * 0.61) * 0.012;
    m.deskLight.emissiveIntensity = 0.96 + Math.sin(visualTime * 0.42) * 0.014;
    const interval = quality === 'low' ? 0.16 : quality === 'medium' ? 0.08 : 0.04;
    if (visualTime - lastMeterUpdate >= interval) {
      updateMeters(visualTime);
      updateLeaves(visualTime);
      lastMeterUpdate = visualTime;
    }
  }

  updateMeters(0);
  updateLeaves(0);
  setQuality('high');
  update(0, 0);
  return {
    group, monitors, setQuality, update,
    props: {
      camera: cameraRoot,
      mixer: mixerRoot,
      stagePosition: [5.30, 1.10, 3.60],
      cameraPosition: [4.20, 1.46, 2.72],
      stationPositions: workstationSpecs.map(station => [...station.position]),
      workstations: workstationSpecs,
      stationScale: DESK_SCALE,
      palette: { main: '#5D7F9C', dark: '#263F56', wood: '#A17A50' },
    },
  };
}
