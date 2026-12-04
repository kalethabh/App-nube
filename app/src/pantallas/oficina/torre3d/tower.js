import * as THREE from 'three';
import { FLOOR_DATA, box, cyl, sphere, mat, mergeStatic } from './common.js';

/**
 * Kads Tower. All geometry is made here from primitives; no visual assets load.
 * Every floor owns an independent presentation transform. The front facade and
 * the lift retain their own groups so opening a view never rebuilds geometry.
 */
const LEVELS = FLOOR_DATA.map(floor => floor.y);
const MODULES = [-6.5, -3.9, -1.3, 1.3, 3.9, 6.5];
const LIME = '#9DF626';
const AMBIENT_SCALE = 1.18;

function namedGroup(parent, name, dynamic = false) {
  const group = new THREE.Group();
  group.name = name;
  if (dynamic) group.userData.dynamic = true;
  parent.add(group);
  return group;
}

function barBetween(parent, a, b, thickness, depth, material) {
  const dx = b[0] - a[0], dy = b[1] - a[1];
  const mesh = box(parent, [Math.hypot(dx, dy), thickness, depth], [
    (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, a[2],
  ], material);
  mesh.rotation.z = Math.atan2(dy, dx);
  return mesh;
}

function digit(parent, number, x, y, z, scale, material) {
  const on = {
    1: 'bc', 2: 'abged', 3: 'abgcd', 4: 'fgbc',
    5: 'afgcd', 6: 'afgecd', 7: 'abc', 8: 'abcdefg',
  }[number];
  const segments = {
    a: [0, .21, .19, .028], b: [.11, .11, .028, .18],
    c: [.11, -.11, .028, .18], d: [0, -.21, .19, .028],
    e: [-.11, -.11, .028, .18], f: [-.11, .11, .028, .18],
    g: [0, 0, .19, .028],
  };
  for (const key of on) {
    const [dx, dy, w, h] = segments[key];
    box(parent, [w * scale, h * scale, .012], [x + dx * scale, y + dy * scale, z], material);
  }
}

function railing(parent, a, b, materials, height = 1.10) {
  const horizontalX = Math.abs(a[0] - b[0]) >= Math.abs(a[2] - b[2]);
  const length = horizontalX ? Math.abs(a[0] - b[0]) : Math.abs(a[2] - b[2]);
  const center = [(a[0] + b[0]) / 2, a[1] + height, (a[2] + b[2]) / 2];
  box(parent, horizontalX ? [length, .035, .035] : [.035, .035, length], center, materials.metal);
  box(parent, horizontalX ? [length - .06, height - .18, .014] : [.014, height - .18, length - .06],
    [center[0], a[1] + height / 2, center[2]], materials.glass);
  const count = Math.max(1, Math.ceil(length / 1.7));
  for (let n = 0; n <= count; n++) {
    const u = n / count;
    cyl(parent, .018, height, [a[0] + (b[0] - a[0]) * u, a[1] + height / 2, a[2] + (b[2] - a[2]) * u], materials.metal, 10);
  }
}

function planter(parent, x, z, materials, withTree = false, scale = 1) {
  const root = namedGroup(parent, 'architectural-planter');
  root.position.set(x, 0, z);
  box(root, [1.4 * scale, .55, .65 * scale], [0, .275, 0], materials.stone);
  box(root, [1.26 * scale, .025, .51 * scale], [0, .56, 0], materials.soil);
  box(root, [1.12 * scale, .018, .018], [0, .08, .332 * scale], materials.warm);
  for (let i = 0; i < 5; i++) {
    const leaf = sphere(root, [.35, .42 + (i % 2) * .13, .29], [((i - 2) * .22) * scale, .66, (i % 2 - .5) * .16], materials.leaf);
    leaf.rotation.z = (i - 2) * .14;
  }
  if (withTree) {
    cyl(root, .085, 2.45, [0, 1.67, 0], materials.wood, 10);
    const canopies = [
      [0, 3.15, 0, 1.45, 1.35, 1.26], [-.55, 2.83, .12, 1.08, 1.10, 1.0],
      [.57, 2.92, -.05, 1.15, 1.18, 1.08], [.05, 3.70, -.08, 1.03, 1.04, .97],
      [-.22, 3.23, .52, 1.05, .95, .90], [.26, 3.16, -.5, 1.03, 1.08, .93],
    ];
    for (let i = 0; i < canopies.length; i++) {
      const [cx, cy, cz, sx, sy, sz] = canopies[i];
      sphere(root, [sx, sy, sz], [cx, cy, cz], i % 2 ? materials.leaf : materials.leafLight);
    }
  }
  return root;
}

function bench(parent, x, z, materials) {
  for (let slat = 0; slat < 5; slat++) {
    box(parent, [1.8, .055, .095], [x, .47, z + (slat - 2) * .113], materials.wood);
  }
  for (const dx of [-.65, .65]) {
    box(parent, [.065, .42, .46], [x + dx, .235, z], materials.metal);
    box(parent, [.065, .70, .06], [x + dx, .43, z - .28], materials.metal);
  }
  box(parent, [1.8, .15, .045], [x, .72, z - .28], materials.wood);
}

function buildCampus(parent, materials) {
  const environment = namedGroup(parent, 'campus');
  const ground = box(environment, [150, .08, 150], [0, -.42, 0], materials.ground);
  ground.castShadow = false;
  // Four paving strips leave the building footprint free of coplanar surfaces.
  box(environment, [26, .24, 5], [0, -.15, 8.5], materials.paving);
  box(environment, [26, .24, 5], [0, -.15, -8.5], materials.paving);
  box(environment, [5, .24, 12], [-10.5, -.15, 0], materials.paving);
  box(environment, [5, .24, 12], [10.5, -.15, 0], materials.paving);
  box(environment, [16, .10, 12], [0, -.37, 0], materials.foundation);
  for (const z of [-10, -8, 8, 10]) {
    box(environment, [25.95, .006, .018], [0, -.027, z], materials.seam);
  }
  for (let x = -12; x <= 12; x += 2) {
    for (const z of [-8.5, 8.5]) box(environment, [.018, .006, 4.96], [x, -.027, z], materials.seam);
  }
  for (const x of [-12, -10, 10, 12]) {
    box(environment, [.018, .006, 11.96], [x, -.027, 0], materials.seam);
  }
  for (let z = -6; z <= 6; z += 2) {
    for (const x of [-10.5, 10.5]) box(environment, [4.96, .006, .018], [x, -.027, z], materials.seam);
  }
  // Quiet access strip and road; no textures, animated traffic or city clutter.
  box(environment, [3.8, .03, 5], [0, -.01, 8.5], materials.access);
  for (const x of [-2.04, 2.04]) {
    box(environment, [.025, .018, 4.8], [x, -.005, 8.5], materials.warm);
  }
  box(environment, [48, .12, 7], [0, -.24, 15.5], materials.asphalt);
  box(environment, [26, .18, 1], [0, -.09, 11.5], materials.paving);
  box(environment, [30, .18, 2], [0, -.09, 20], materials.paving);
  for (let x = -21; x <= 21; x += 4.2) {
    box(environment, [1.7, .004, .065], [x, -.176, 15.5], materials.roadPaint);
  }
  for (let z = 12.5; z <= 18.7; z += .8) {
    box(environment, [2.8, .005, .34], [0, -.175, z], materials.roadPaint);
  }
  for (const x of [-10.5, 10.5]) for (const z of [-8.5, 8.5]) {
    cyl(environment, .105, .16, [x, .08, z], materials.metal, 12);
    cyl(environment, .043, 4.1, [x, 2.13, z], materials.metal, 12);
    box(environment, [.60, .09, .28], [x + .18, 4.18, z], materials.metal);
    box(environment, [.49, .015, .19], [x + .18, 4.126, z], materials.warm);
  }
  const planters = [[-10, -6, true], [-10, 0, false], [-10, 6, true], [12, -5, true], [12, 5, true], [6, 9, false]];
  for (const [x, z, tree] of planters) planter(environment, x, z, materials, tree);
  bench(environment, -6.2, 8.6, materials);
  bench(environment, 7.7, 8.6, materials);
  for (const x of [-8, -5, -2.7, 2.7, 5, 8]) {
    cyl(environment, .055, .72, [x, .36, 11.45], materials.metal, 12);
    cyl(environment, .057, .025, [x, .65, 11.45], materials.warm, 12);
  }
  mergeStatic(environment);
  return environment;
}

function createOfficeResources() {
  const geometries = {};
  for (const [level, radial, rings] of [['low', 6, 4], ['medium', 8, 6], ['high', 10, 7]]) {
    geometries[level] = {
      box: new THREE.BoxGeometry(1, 1, 1),
      sphere: new THREE.SphereGeometry(.5, radial, rings),
      capsule: new THREE.CapsuleGeometry(.5, 1, level === 'high' ? 2 : 1, Math.min(radial, 8)).scale(1, .5, 1),
    };
  }
  // A flattened cylinder with a transparent centre-to-edge vertex gradient.
  // It approximates a warm pool of light without a texture or a dynamic light.
  const poolGeometry = new THREE.CylinderGeometry(1, 1, .001, 20, 1);
  const positions = poolGeometry.attributes.position;
  const rgba = new Float32Array(positions.count * 4);
  const warm = new THREE.Color('#FFE0AD');
  for (let i = 0; i < positions.count; i++) {
    const centre = Math.hypot(positions.getX(i), positions.getZ(i)) < .01;
    rgba.set([warm.r, warm.g, warm.b, centre && positions.getY(i) > 0 ? .75 : 0], i * 4);
  }
  poolGeometry.setAttribute('color', new THREE.BufferAttribute(rgba, 4));
  return {
    geometries, poolGeometry,
    poolMaterial: new THREE.MeshBasicMaterial({ color: '#FFFFFF', vertexColors: true, transparent: true, opacity: .20, depthWrite: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -1 }),
    furnitureMaterial: new THREE.MeshStandardMaterial({ color: '#FFFFFF', vertexColors: true, roughness: .73, metalness: .06, emissive: '#D2C2A5', emissiveIntensity: .065 }),
    graphicMaterial: new THREE.MeshBasicMaterial({ color: '#FFFFFF', vertexColors: true, toneMapped: false }),
    peopleMaterial: new THREE.MeshStandardMaterial({ color: '#FFFFFF', roughness: .78, metalness: .015, emissive: '#D8C9B1', emissiveIntensity: .065 }),
    screen: new THREE.MeshBasicMaterial({ color: '#86A8B1', toneMapped: false }),
    screenOff: new THREE.MeshBasicMaterial({ color: '#17222A', toneMapped: false }),
    graphicDark: new THREE.MeshBasicMaterial({ color: '#344C59', toneMapped: false }),
    graphicLight: new THREE.MeshBasicMaterial({ color: '#D9DFD6', toneMapped: false }),
    warmOn: new THREE.MeshBasicMaterial({ color: '#FFE4B5', toneMapped: false }),
    warmOff: mat('#4A4B47', .86),
    wood: mat('#9C8567', .75),
    cream: mat('#CDC6B5', .84),
  };
}

/** Bake colour into distant office geometry: two static draw calls per room. */
function mergeOfficeFurniture(root, resources) {
  const originals = [];
  root.traverse(mesh => {
    if (!mesh.isMesh || mesh.isInstancedMesh || mesh.material.transparent || Array.isArray(mesh.material)) return;
    const source = mesh.material;
    const geometry = mesh.geometry.clone();
    const count = geometry.attributes.position.count;
    const colors = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) colors.set([source.color.r, source.color.g, source.color.b], i * 3);
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    mesh.geometry = geometry;
    originals.push(geometry);
    const unlit = source.isMeshBasicMaterial || (source.emissiveIntensity > .4 && source.emissive && source.emissive.getHex() !== 0);
    mesh.material = unlit ? resources.graphicMaterial : resources.furnitureMaterial;
    mesh.castShadow = !unlit;
    mesh.receiveShadow = !unlit;
  });
  mergeStatic(root);
  for (const geometry of originals) geometry.dispose();
}

function buildAmbientPeople(parent, data, stations, resources) {
  const group = namedGroup(parent, `floor-${data.id}-people`, true);
  const batches = new Map();
  const agents = [];
  const inverse = new THREE.Matrix4(), matrix = new THREE.Matrix4();
  const up = new THREE.Vector3(0, 1, 0);
  const skins = ['#E2B18C', '#AC7858', '#704B38', '#C78F68', '#F0C9A6', '#8A5B43'];
  const hairs = ['#352D28', '#272729', '#766755', '#3E3530', '#8E8C83', '#4A3530'];
  let quality = 'medium';

  function part(host, shape, color, dimensions, position = [0, 0, 0], rotation, detail = false) {
    const node = new THREE.Object3D();
    node.position.set(...position);
    node.scale.set(...dimensions);
    if (rotation) node.rotation.set(...rotation);
    host.add(node);
    if (!batches.has(shape)) batches.set(shape, { shape, parts: [], mesh: null });
    batches.get(shape).parts.push({ node, color: new THREE.Color(color), detail });
    return node;
  }
  function limb(host, a, b, width, color) {
    const start = new THREE.Vector3(...a), finish = new THREE.Vector3(...b);
    const direction = finish.clone().sub(start);
    const node = part(host, 'capsule', color, [width, direction.length() + width * .30, width], start.add(finish).multiplyScalar(.5).toArray());
    node.quaternion.setFromUnitVectors(up, direction.normalize());
    return node;
  }

  const team = data.id === 1
    ? [{ id: 'lobby-recepcion-1', name: '', role: 'Recepción' }, { id: 'lobby-recepcion-2', name: '', role: 'Recepción' }]
    : data.team || [];
  team.forEach((member, index) => {
    const station = stations[index];
    if (!station) return;
    const j = data.id * 6 + index;
    // (Kads) un 18 % más grandes que el original para que se lean desde la vista general de la torre
    const scale = AMBIENT_SCALE * (data.id === 8 ? 1.84 : [1.77, 1.71, 1.84, 1.79, 1.88, 1.74][index % 6]) / 1.835;
    const standing = data.id === 1 || data.id === 8;
    const hip = standing ? .90 : .46 / scale + .08;
    const root = namedGroup(group, member.name || `Recepción ${index + 1}`, true);
    root.position.set(station.x, 0, station.agentZ ?? station.chairZ);
    root.rotation.y = station.agentYaw;
    root.scale.setScalar(scale);
    root.userData = { ...root.userData, agentId: member.id, name: member.name, role: member.role, floorId: data.id };
    const skin = skins[(index + data.id) % skins.length];
    const hair = hairs[(index * 2 + data.id) % hairs.length];
    const coat = new THREE.Color(data.color).lerp(new THREE.Color(index % 3 ? '#E3DCCE' : data.dark), index % 3 ? .16 : .26);
    const shirt = new THREE.Color(data.color).lerp(new THREE.Color('#E5DDCD'), .52);
    const torso = namedGroup(root, 'Torso');
    torso.position.y = hip;
    part(torso, 'capsule', '#343A3C', [.31, .16, .24]);
    part(torso, 'capsule', coat, [.39, .47, .25], [0, .29, 0]);
    part(torso, 'box', shirt, [.10, .27, .022], [0, .32, .128]);
    part(torso, 'box', shirt, [.052, .07, .022], [-.055, .48, .12], [0, 0, -.35]);
    part(torso, 'box', shirt, [.052, .07, .022], [.055, .48, .12], [0, 0, .35]);
    part(torso, 'box', '#ADC58B', [.055, .035, .012], [-.105, .34, .132], null, true);
    part(torso, 'capsule', skin, [.105, .10, .105], [0, .55, 0]);
    const head = namedGroup(torso, 'Head');
    head.position.set(0, .72, 0);
    part(head, 'sphere', skin, [.285, .33, .268]);
    part(head, 'sphere', hair, [.30, .145, .285], [0, .128, -.014]);
    const longHair = data.id === 8 || (index + data.id) % 3 === 0;
    if (longHair) {
      part(head, 'capsule', hair, [.28, .34, .12], [0, -.015, -.116]);
      part(head, 'sphere', hair, [.13, .14, .13], [0, .025, -.205]);
    } else {
      part(head, 'capsule', hair, [.05, .16, .16], [-.125, .05, -.025]);
      part(head, 'sphere', hair, [.23, .09, .18], [.024, .155, .032]);
    }
    for (const side of [-1, 1]) {
      part(head, 'sphere', skin, [.043, .065, .035], [side * .143, -.025, -.005]);
      part(head, 'sphere', '#272B2B', [.023, .019, .013], [side * .053, .018, .126], null, true);
    }
    part(head, 'sphere', skin, [.042, .052, .045], [0, -.027, .133]);
    part(head, 'box', '#6E4C3E', [.043, .008, .011], [0, -.09, .115], null, true);
    if (index % 3 === 1 || data.id === 8) {
      for (const side of [-1, 1]) {
        for (const dy of [-.022, .022]) part(head, 'box', '#454B49', [.089, .012, .014], [side * .057, .016 + dy, .137], null, true);
        for (const dx of [-.041, .041]) part(head, 'box', '#454B49', [.010, .047, .014], [side * .057 + dx, .016, .137], null, true);
      }
      part(head, 'box', '#454B49', [.023, .011, .014], [0, .021, .14], null, true);
    }
    if (index % 4 === 2) part(head, 'capsule', hair, [.19, .09, .15], [0, -.115, .04]);
    const arms = [];
    for (const side of [-1, 1]) {
      const arm = namedGroup(root, 'Typing arm');
      arm.position.set(side * .205, hip + .42, 0);
      const elbow = [side * .035, standing ? -.22 : -.16, .19];
      const hand = [-side * .075, standing ? -.30 : -.18, .385];
      limb(arm, [0, 0, 0], elbow, .105, coat);
      limb(arm, elbow, hand, .086, index % 2 ? skin : coat);
      part(arm, 'sphere', skin, [.095, .054, .12], [hand[0], hand[1] - .006, hand[2] + .043]);
      part(arm, 'sphere', skin, [.038, .04, .07], [hand[0] - side * .045, hand[1], hand[2] + .025], null, true);
      arms.push(arm);
      const knee = standing ? [side * .105, .50, .025] : [side * .105, .47 / scale, .38 / scale];
      const ankle = [side * .105, .12 / scale, standing ? .035 : .36 / scale];
      limb(root, [side * .09, hip - .02, 0], knee, .14, '#343A3C');
      limb(root, knee, ankle, .115, '#343A3C');
      part(root, 'capsule', '#242C31', [.145, .27, .11], [ankle[0], .055, ankle[2] + .07], [Math.PI / 2, 0, 0]);
    }
    if (data.id === 8) {
      part(root, 'box', '#26302F', [.29, .19, .022], [0, 1.01, .43], [-.60, 0, 0]);
      part(root, 'box', '#99ADA0', [.245, .145, .008], [0, 1.017, .444], [-.60, 0, 0], true);
    }
    agents.push({ ...member, root, torso, head, arms, phase: j * 1.618, floorId: data.id, standing, height: scale * 1.835 });
  });

  for (const batch of batches.values()) {
    const mesh = new THREE.InstancedMesh(resources.geometries[quality][batch.shape], resources.peopleMaterial, batch.parts.length);
    mesh.name = `${data.short} people · ${batch.shape}`;
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.castShadow = false;
    mesh.receiveShadow = true;
    mesh.userData.dynamic = true;
    mesh.boundingBox = new THREE.Box3(new THREE.Vector3(-7.5, -.05, -5.6), new THREE.Vector3(7.5, 2.15, 5.5));
    mesh.boundingSphere = mesh.boundingBox.getBoundingSphere(new THREE.Sphere());
    group.add(mesh);
    batch.mesh = mesh;
  }
  function flush() {
    group.updateWorldMatrix(true, true);
    inverse.copy(group.matrixWorld).invert();
    for (const batch of batches.values()) {
      let index = 0;
      for (const item of batch.parts) {
        if (quality === 'low' && item.detail) continue;
        matrix.multiplyMatrices(inverse, item.node.matrixWorld);
        batch.mesh.setMatrixAt(index, matrix);
        batch.mesh.setColorAt(index, item.color);
        index++;
      }
      batch.mesh.count = index;
      batch.mesh.instanceMatrix.needsUpdate = true;
      if (batch.mesh.instanceColor) batch.mesh.instanceColor.needsUpdate = true;
    }
  }
  function setQuality(value) {
    quality = ['low', 'medium', 'high'].includes(value) ? value : 'medium';
    for (const batch of batches.values()) {
      batch.mesh.geometry = resources.geometries[quality][batch.shape];
      batch.mesh.castShadow = quality === 'high';
    }
    flush();
  }
  // (Kads) active: el Set de ids de la app que están trabajando; sin él, todos teclean como en la demo
  function update(clock, active = null) {
    for (const agent of agents) {
      const t = clock + agent.phase;
      const working = !active || active.has(agent.id);
      agent.head.rotation.set(Math.sin(t * .57) * .025 + (working ? 0 : .05), Math.sin(t * .34) * (working ? .10 : .22), Math.sin(t * .41) * .025);
      agent.torso.rotation.z = Math.sin(t * .8) * .007;
      agent.arms.forEach((arm, i) => { arm.rotation.x = working ? Math.sin(t * 6.3 + i * Math.PI) * (active ? .045 : .023) : -.05; });
    }
    flush();
  }
  flush();
  return { group, agents, setQuality, update, batchCount: batches.size };
}

function buildAmbientOffice(interior, data, materials, resources, clearHeight, paint) {
  if (data.id === 2) return null; // The detailed video module owns this interior.
  const furniture = namedGroup(interior, `floor-${data.id}-furniture`);
  const pools = namedGroup(interior, `floor-${data.id}-warm-pools`);
  const stations = [];
  let lightsOn = 0, lightsOff = 0;

  function pool(x, z, sx = 2.0, sz = 1.55) {
    const glow = new THREE.Mesh(resources.poolGeometry, resources.poolMaterial);
    glow.position.set(x, .011, z);
    glow.scale.set(sx, 1, sz);
    glow.castShadow = false;
    glow.receiveShadow = false;
    pools.add(glow);
  }
  function fixture(x, z, on = true) {
    const y = Math.min(3.12, clearHeight - .32);
    box(furniture, [1.55, .065, .15], [x, y, z], materials.metal);
    box(furniture, [1.42, .016, .11], [x, y - .04, z], on ? resources.warmOn : resources.warmOff);
    if (on) { pool(x, z); lightsOn++; } else lightsOff++;
  }
  function screen(parent, x, y, z, on, width = .88) {
    box(parent, [width + .055, .50, .065], [x, y, z], materials.metal);
    box(parent, [width, .445, .010], [x, y, z + .038], on ? resources.screen : resources.screenOff);
    box(parent, [.055, .19, .05], [x, y - .31, z], materials.metal);
    box(parent, [.28, .022, .18], [x, y - .40, z + .03], materials.metal);
    if (on) {
      box(parent, [width * .72, .032, .004], [x, y + .15, z + .045], resources.graphicLight);
      for (let row = 0; row < 3; row++) {
        box(parent, [width * (.48 + (row % 2) * .18), .035, .004], [x - width * .08, y + .035 - row * .085, z + .045], resources.graphicDark);
      }
      box(parent, [.10, .048, .004], [x + width * .32, y - .14, z + .045], resources.graphicLight);
    }
  }
  function workstation(x, z, row, index, occupied, width = 1.80) {
    const desk = namedGroup(furniture, `Ambient workstation ${index + 1}`);
    desk.position.set(x, 0, z);
    desk.rotation.y = row > 0 ? 0 : Math.PI;
    box(desk, [width, .065, .88], [0, .7175, 0], resources.wood);
    for (const dx of [-width * .42, width * .42]) {
      box(desk, [.06, .68, .68], [dx, .35, 0], materials.metal);
    }
    box(desk, [width * .66, .16, .12], [0, .58, -.28], paint.secondary);
    box(desk, [.43, .025, .16], [0, .767, .29], materials.metal);
    const mouse = new THREE.Mesh(resources.geometries.low.sphere, paint.secondary);
    mouse.scale.set(.075, .045, .115);
    mouse.position.set(.36, .772, .29);
    mouse.castShadow = true;
    mouse.receiveShadow = true;
    desk.add(mouse);
    screen(desk, 0, 1.15, -.24, occupied);
    box(desk, [.26, .02, .31], [-.66, .765, .16], resources.cream);
    cyl(desk, .047, .105, [.69, .805, .21], resources.cream, 10);
    const chairDepth = data.id === 8 ? 1.50 : .75;
    box(desk, [.48, .07, .46], [0, .425, chairDepth], paint.secondary);
    box(desk, [.43, .50, .075], [0, .795, chairDepth + .24], paint.secondary);
    cyl(desk, .037, .36, [0, .23, chairDepth], materials.metal, 8);
    box(desk, [.54, .05, .075], [0, .055, chairDepth], materials.metal);
    box(desk, [.075, .05, .52], [0, .055, chairDepth], materials.metal);
    const on = occupied && (index + data.id) % 5 !== 0;
    fixture(x, z, on);
    stations.push({ x, z, chairZ: z + row * chairDepth, agentZ: z + row * .75, agentYaw: row > 0 ? Math.PI : 0 });
  }

  if (data.id === 1) {
    box(furniture, [4.9, 1.05, .16], [0, .525, 3.45], paint.wall);
    box(furniture, [4.65, .065, 1.0], [0, .9525, 2.95], resources.wood);
    for (const x of [-2.40, 2.40]) box(furniture, [.10, .93, 1.0], [x, .465, 2.95], paint.wall);
    box(furniture, [4.4, .045, .02], [0, .18, 3.54], resources.warmOn);
    for (const x of [-1.15, 1.15]) {
      const monitor = namedGroup(furniture, 'Reception monitor');
      monitor.position.set(x, .23, 2.95);
      monitor.rotation.y = Math.PI;
      screen(monitor, 0, 1.15, -.18, true, .72);
      box(furniture, [.43, .025, .16], [x, 1.0, 2.63], materials.metal);
      stations.push({ x, z: 2.95, chairZ: 2.13, agentYaw: 0 });
      fixture(x, 2.55, true);
    }
    box(furniture, [4.65, 2.4, .09], [0, 2.05, -5.78], paint.secondary);
    box(furniture, [3.8, .07, .035], [0, 2.77, -5.71], resources.warmOn);
    for (let i = 0; i < 4; i++) box(furniture, [2.8 - i * .37, .10, .018], [-.20, 2.22 - i * .30, -5.72], resources.cream);
    box(furniture, [2.75, .42, .85], [-5.1, .26, 2.8], paint.secondary);
    box(furniture, [2.75, .47, .18], [-5.1, .65, 2.43], paint.wall);
    box(furniture, [2.5, .12, .66], [-5.1, .52, 2.89], resources.cream);
    box(furniture, [1.35, .12, .75], [-5.1, .42, 4.1], resources.wood);
    for (const x of [-5.63, -4.57]) box(furniture, [.065, .35, .55], [x, .175, 4.1], materials.metal);
    fixture(-5.0, 2.9, true);
    fixture(5.0, -2.9, false);
  } else if (data.id === 8) {
    workstation(-2.55, -.85, -1, 0, true, 2.7);
    box(furniture, [3.35, .075, 1.35], [3.4, .7475, -3.4], resources.wood);
    for (const x of [2.2, 4.6]) box(furniture, [.15, .68, .85], [x, .35, -3.4], materials.metal);
    for (const x of [2.5, 4.3]) for (const z of [-4.5, -2.3]) {
      box(furniture, [.46, .07, .44], [x, .43, z], paint.secondary);
      box(furniture, [.40, .46, .065], [x, .73, z < -3 ? z - .20 : z + .20], paint.secondary);
      cyl(furniture, .035, .38, [x, .23, z], materials.metal, 8);
    }
    for (let i = 0; i < FLOOR_DATA.length; i++) {
      box(furniture, [.72, .072, .55], [3.4, .84 + i * .105, -3.4], mat(FLOOR_DATA[i].color, .7));
    }
    box(furniture, [4.8, 1.68, .09], [-1.7, 2.07, -5.78], materials.metal);
    box(furniture, [4.62, 1.50, .012], [-1.7, 2.07, -5.725], resources.screenOff);
    for (let i = 0; i < 8; i++) {
      box(furniture, [.85, .36, .014], [-3.27 + (i % 4) * 1.05, 2.38 - Math.floor(i / 4) * .59, -5.71], mat(FLOOR_DATA[i].color, .72));
    }
    fixture(3.4, -3.3, true);
    fixture(5.2, .8, false);
  } else {
    for (let i = 0; i < 6; i++) {
      const row = i < 3 ? 1 : -1;
      workstation([-5.2, -2.2, .8][i % 3], row * 2.25, row, i, i < (data.team || []).length);
    }
    // A large, profession-specific wall makes each room readable through glass.
    box(furniture, [4.00, 2.25, .075], [5.1, 1.75, -5.79], paint.secondary);
    box(furniture, [3.84, 2.10, .01], [5.1, 1.75, -5.745], resources.screenOff);
    if (data.id === 3) {
      for (let i = 0; i < 6; i++) {
        const x = 3.85 + (i % 3) * 1.25, y = 2.27 - Math.floor(i / 3) * .96;
        box(furniture, [.91, .72, .017], [x, y, -5.72], i % 2 ? paint.wall : resources.cream);
        box(furniture, [.64, .08, .023], [x, y - .23, -5.705], paint.secondary);
        const circle = cyl(furniture, .17, .025, [x - .13, y + .07, -5.70], paint.secondary, 14);
        circle.rotation.x = Math.PI / 2;
      }
    } else if (data.id === 4 || data.id === 7) {
      for (let i = 0; i < 7; i++) {
        const h = .37 + ((i * 3 + data.id) % 7) * .19;
        box(furniture, [.28, h, .035], [3.55 + i * .49, .85 + h / 2, -5.70], i % 3 ? paint.color : resources.cream);
      }
      box(furniture, [3.30, .035, .03], [5.08, .82, -5.70], resources.graphicLight);
      box(furniture, [2.6, .065, .85], [5.15, .75, 3.4], resources.wood);
      for (const x of [4.15, 6.15]) box(furniture, [.07, .69, .62], [x, .38, 3.4], materials.metal);
      for (const x of [4.5, 5.2, 5.9]) box(furniture, [.50, .30 + (x % 1) * .42, .45], [x, .94, 3.4], paint.wall);
    } else if (data.id === 5) {
      for (let i = 0; i < 3; i++) {
        const x = 3.88 + i * 1.24, w = [.82, .91, .70][i];
        box(furniture, [w, 1.66, .025], [x, 1.75, -5.72], resources.cream);
        box(furniture, [w * .83, .30, .014], [x, 2.26, -5.70], paint.color);
        for (let row = 0; row < 4; row++) box(furniture, [w * .75, .055, .014], [x, 1.93 - row * .18, -5.70], paint.secondary);
        box(furniture, [w * .63, .13, .014], [x, 1.10, -5.70], paint.color);
      }
    } else if (data.id === 6) {
      const nodes = [[4, 2.38], [5.16, 2.38], [6.27, 2.38], [4, 1.5], [5.16, 1.5], [6.27, 1.5], [5.16, .95]];
      for (const [a, b] of [[0, 1], [1, 2], [0, 3], [1, 4], [2, 5], [3, 4], [4, 6]]) {
        barBetween(furniture, [...nodes[a], -5.70], [...nodes[b], -5.70], .025, .016, resources.graphicLight);
      }
      for (const [x, y] of nodes) box(furniture, [.58, .31, .03], [x, y, -5.68], paint.color);
    }
    if (data.id === 3 || data.id === 5 || data.id === 6) {
      box(furniture, [2.8, .065, .94], [5.15, .75, 3.45], resources.wood);
      for (const x of [4.0, 6.3]) box(furniture, [.07, .69, .68], [x, .38, 3.45], materials.metal);
      for (let i = 0; i < 3; i++) {
        box(furniture, [.44, .026, .58], [4.35 + i * .80, .80, 3.42], i % 2 ? paint.wall : resources.cream);
        box(furniture, [.33, .012, .42], [4.35 + i * .80, .821, 3.42], paint.secondary);
      }
    }
  }
  mergeOfficeFurniture(furniture, resources);
  mergeStatic(pools);
  const people = buildAmbientPeople(interior, data, stations, resources);
  interior.userData = { ...interior.userData, department: data.name, agentCount: people.agents.length, workstationCount: stations.length, lightsOn, lightsOff };
  return { furniture, pools, people, stations, lightsOn, lightsOff };
}

function buildFloor(parent, index, materials, pickMeshes, officeResources) {
  const data = FLOOR_DATA[index];
  const id = data.id;
  const baseY = LEVELS[index];
  const height = (LEVELS[index + 1] ?? 33) - baseY;
  const clearHeight = height - .32;
  const facadeZ = id === 8 ? 2.9 : 5.92;
  const group = namedGroup(parent, `floor-${id}`, true);
  group.position.y = baseY;
  group.userData.floorId = id;
  const structure = namedGroup(group, `floor-${id}-structure`);
  const front = namedGroup(group, `floor-${id}-front`, true);
  const interior = namedGroup(group, `floor-${id}-interior`, true);
  const wallHex = '#' + new THREE.Color(data.color).lerp(new THREE.Color('#C8BEAA'), .28).getHexString();
  const paint = {
    color: mat(data.color, .79, .025, { emissive: data.dark, emissiveIntensity: .16 }),
    secondary: mat(data.dark, .80, .04),
    wall: mat(wallHex, .84, .01, { emissive: data.color, emissiveIntensity: .13 }),
  };
  const identity = paint.color;
  const secondary = paint.secondary;

  const slab = box(group, [16, .32, 12], [0, -.16, 0], materials.slab);
  slab.name = `floor-${id}-slab`;
  slab.userData.noMerge = true;
  slab.userData.floorId = id;
  slab.userData.type = 'floor';
  // The reveal and fine double edges make the silhouette legible at a distance.
  box(structure, [16.24, .08, 12.24], [0, -.14, 0], materials.metal);
  box(structure, [16.08, .028, .04], [0, -.018, 6.055], materials.edge);
  box(structure, [.04, .028, 12.08], [-8.055, -.018, 0], materials.edge);
  box(structure, [.04, .028, 12.08], [8.055, -.018, 0], materials.edge);
  // Keep this skin below the shared contact-shadow height of 0.008 m.
  if (id !== 2) box(structure, [15.45, .008, 11.45], [0, 0, 0], paint.color);

  const trimMaterial = mat(data.color, .58, .08, { emissive: data.color, emissiveIntensity: .12 }).clone();
  const trim = box(group, [15.90, .14, .035], [0, -.225, 6.15], trimMaterial);
  trim.name = `floor-${id}-identity`;
  trim.userData.noMerge = true;
  // The brand perimeter is independent of selection and attention signals.
  // Four bars give every floor a continuous green architectural edge.
  for (const z of [-6.15, 6.15]) box(structure, [16.30, .035, .035], [0, -.07, z], materials.neon);
  for (const x of [-8.15, 8.15]) box(structure, [.035, .035, 12.30], [x, -.07, 0], materials.neon);

  // Each floor remains structurally self-contained when separated for viewing.
  for (const x of [-7.7, 7.7]) for (const z of [-5.7, 5.7]) {
    box(structure, [.30, clearHeight, .30], [x, clearHeight / 2, z], materials.metal);
    box(structure, [.045, clearHeight - .10, .025], [x - .10, clearHeight / 2, z + .158], materials.edge);
    for (const y of [.13, clearHeight - .13]) {
      box(structure, [.34, .07, .34], [x, y, z], materials.joint);
      for (const dx of [-.08, .08]) {
        const fastener = cyl(structure, .015, .015, [x + dx, y, z + .179], materials.edge, 8);
        fastener.rotation.x = Math.PI / 2;
      }
    }
  }
  for (const z of [-5.77, 5.77]) box(z > 0 ? front : structure, [15.7, .22, .16], [0, clearHeight - .11, z], materials.metal);
  for (const x of [-7.77, 7.77]) box(structure, [.16, .22, 11.7], [x, clearHeight - .11, 0], materials.metal);

  // Rear opaque piers cover about two thirds of the facade, with glazed gaps.
  const paneHeight = clearHeight - .53;
  const paneY = .30 + paneHeight / 2;
  box(structure, [15.7, .30, .12], [0, .15, -5.92], paint.wall);
  box(structure, [15.7, .23, .12], [0, clearHeight - .115, -5.92], paint.wall);
  for (const x of [-6, -2, 2, 6]) {
    box(structure, [2.60, paneHeight, .12], [x, paneY, -5.92], paint.wall);
    box(structure, [.025, paneHeight - .12, .024], [x - 1.22, paneY, -5.84], secondary);
  }
  for (const x of [-4, 0, 4]) {
    box(structure, [1.38, paneHeight, .018], [x, paneY, -5.92], materials.glass);
    box(structure, [.065, paneHeight, .08], [x, paneY, -5.92], materials.metal);
  }

  // Left side is glazed; the right side leaves a real opening to the lift.
  const sideFront = id === 8 ? 2.90 : 5.88;
  const sideLength = sideFront + 5.88;
  const sideCenter = (sideFront - 5.88) / 2;
  box(structure, [.12, .30, sideLength], [-7.92, .15, sideCenter], paint.secondary);
  box(structure, [.018, paneHeight, sideLength], [-7.92, paneY, sideCenter], materials.sideGlass);
  box(structure, [.12, .23, sideLength], [-7.92, clearHeight - .115, sideCenter], materials.wall);
  for (let z = -5.85; z < sideFront + .01; z += 2.35) {
    box(structure, [.075, paneHeight, .07], [-7.92, paneY, z], materials.metal);
  }
  for (const [z0, z1] of [[-5.88, -1.10], [1.10, sideFront]]) {
    const length = z1 - z0;
    if (length <= 0) continue;
    const center = (z0 + z1) / 2;
    box(structure, [.12, .30, length], [7.92, .15, center], paint.secondary);
    box(structure, [.018, paneHeight, length], [7.92, paneY, center], materials.sideGlass);
    box(structure, [.12, .23, length], [7.92, clearHeight - .115, center], materials.wall);
    for (const z of [z0, center, z1]) box(structure, [.07, paneHeight, .07], [7.92, paneY, z], materials.metal);
  }
  for (const z of [-.84, .84]) box(structure, [.15, 2.35, .07], [7.96, 1.175, z], materials.edge);
  box(structure, [.15, .10, 1.75], [7.96, 2.35, 0], materials.edge);
  if (clearHeight > 2.45) box(structure, [.10, clearHeight - 2.45, 2.2], [7.96, (clearHeight + 2.45) / 2, 0], secondary);
  box(structure, [.80, .12, 2.20], [8.40, -.06, 0], materials.slab);
  for (const z of [-1.08, 1.08]) railing(structure, [8.02, 0, z], [8.79, 0, z], materials);
  box(structure, [.67, .012, .06], [8.4, .012, -.85], materials.limeSoft);

  // Subtle ceiling fixtures and board joints are architectural shell details.
  for (const x of [-3.6, 3.6]) {
    box(structure, [3.1, .06, .14], [x, clearHeight - .30, -.9], materials.metal);
    box(structure, [2.94, .012, .09], [x, clearHeight - .338, -.9], materials.warm);
  }
  for (const x of (id === 2 ? [] : [-4, 0, 4])) {
    box(structure, [.012, .001, 11.4], [x, .005, 0], materials.floorJoint);
  }
  for (const z of (id === 2 ? [] : [-3, 0, 3])) box(structure, [15.4, .001, .012], [0, .005, z], materials.floorJoint);

  // Front elevation, including its visible number plate, is independently hidden.
  if (id === 1) {
    for (const x of [-4.725, 4.725]) box(front, [6.25, .30, .12], [x, .15, facadeZ], secondary);
  } else {
    box(front, [15.70, .30, .12], [0, .15, facadeZ], secondary);
  }
  box(front, [15.70, .23, .12], [0, clearHeight - .115, facadeZ], materials.wall);
  for (let m = 0; m < MODULES.length; m++) {
    const x = MODULES[m];
    if (id === 1 && (m === 2 || m === 3)) {
      const h = clearHeight - .23 - 2.70;
      box(front, [2.35, h, .018], [x, 2.70 + h / 2, facadeZ], materials.glass);
      box(front, [2.35, .07, .09], [x, 2.70, facadeZ], materials.metal);
    } else if (id === 2 && (m === 0 || m === 5)) {
      box(front, [2.35, paneHeight, .12], [x, paneY, facadeZ], secondary);
      for (let j = -3; j <= 3; j++) {
        box(front, [.035, paneHeight - .25, .07], [x + j * .27, paneY, facadeZ + .10], identity);
      }
    } else {
      box(front, [2.35, paneHeight, .018], [x, paneY, facadeZ], materials.glass);
    }
    if (id === 1 && (m === 2 || m === 3)) {
      const upperHeight = clearHeight - .23 - 2.70;
      for (const dx of [-1.21, 1.21]) box(front, [.07, upperHeight, .075], [x + dx, 2.70 + upperHeight / 2, facadeZ], materials.metal);
      const sideSign = m === 2 ? -1 : 1;
      box(front, [.83, 2.4, .018], [sideSign * 2.055, 1.5, facadeZ], materials.glass);
      box(front, [.07, 2.4, .075], [sideSign * 2.51, 1.5, facadeZ], materials.metal);
      box(front, [.88, .065, .075], [sideSign * 2.07, .30, facadeZ], materials.metal);
    } else {
      for (const dx of [-1.21, 1.21]) box(front, [.07, paneHeight, .075], [x + dx, paneY, facadeZ], materials.metal);
      box(front, [2.42, .065, .075], [x, .30, facadeZ], materials.metal);
    }
    if (id === 4) box(front, [.08, paneHeight - .12, .22], [x + 1.13, paneY, facadeZ + .10], identity);
    if (id === 3 || id === 5) {
      const projection = id === 3 ? .16 : (m % 2 ? .10 : .22);
      box(front, [2.47, .075, .075], [x, clearHeight - .20, facadeZ + projection], identity);
      box(front, [.075, paneHeight + .06, .075], [x - 1.2, paneY, facadeZ + projection], identity);
    }
    if (id === 6) {
      box(front, [2.13, .04, .055], [x, clearHeight - .30, facadeZ + .08], identity);
      for (const dx of [-1.08, 1.08]) {
        const corner = cyl(front, .075, .055, [x + dx, clearHeight - .34, facadeZ + .08], identity, 12);
        corner.rotation.x = Math.PI / 2;
      }
    }
  }
  box(front, [.60, .64, .07], [-7.27, .76, facadeZ + .10], materials.plaque);
  digit(front, id, -7.27, .76, facadeZ + .145, .72, materials.label);
  box(front, [1.15, .020, .025], [-6.0, .44, facadeZ + .11], identity);
  if (id === 7) for (let i = 0; i < 15; i++) {
    const h = .05 + ((i * 7) % 9) * .011;
    box(front, [.075, h, .018], [3.55 + i * .19, .10 + h / 2, facadeZ + .07], i % 4 === 0 ? materials.limeSoft : identity);
  }
  if (id === 1) {
    // Door leaves are part of the facade; the open view removes them together.
    for (const x of [-.8, .8]) {
      box(front, [1.54, 2.65, .018], [x, 1.325, 5.94], materials.glass);
      box(front, [.055, 2.70, .07], [x > 0 ? 1.6 : -1.6, 1.35, 5.96], materials.edge);
      box(front, [.025, .57, .035], [x > 0 ? .14 : -.14, 1.28, 6.01], materials.edge);
    }
    box(front, [4.8, .18, 1.5], [0, 3.02, 6.45], materials.metal);
    box(front, [4.30, .018, .08], [0, 2.92, 6.91], materials.warm);
    box(front, [4.8, .028, 1.50], [0, 3.125, 6.45], materials.edge);
    box(front, [3.20, .014, .55], [0, .014, 6.07], materials.access);
  }
  if (id === 8) {
    // The upper setback is visible even at thumbnail scale.
    railing(structure, [-7.55, 0, 5.65], [7.55, 0, 5.65], materials);
    railing(structure, [-7.55, 0, 2.95], [-7.55, 0, 5.65], materials);
    railing(structure, [7.55, 0, 2.95], [7.55, 0, 5.65], materials);
    bench(structure, -4.5, 4.65, materials);
    bench(structure, 3.8, 4.65, materials);
    planter(structure, -6.6, 4.8, materials, false, .75);
    planter(structure, 6.6, 4.8, materials, false, .75);
    for (const x of [-1.5, 1.5]) {
      for (const dx of [-.55, .55]) box(front, [.055, 2.65, .075], [x + dx, 1.325, 2.93], materials.edge);
      box(front, [1.12, .065, .075], [x, 2.65, 2.93], materials.edge);
      box(front, [.025, .55, .03], [x + .35, 1.22, 2.975], materials.edge);
    }
  }

  const pickMaterial = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, colorWrite: false });
  const pick = new THREE.Mesh(new THREE.BoxGeometry(15.8, clearHeight, .12), pickMaterial);
  pick.position.set(0, clearHeight / 2, 6.06);
  pick.name = `pick-floor-${id}`;
  pick.userData = { noMerge: true, interactive: true, type: 'floor', floorId: id, id };
  group.add(pick);
  pickMeshes.push(pick);
  const ambient = buildAmbientOffice(interior, data, materials, officeResources, clearHeight, paint);
  mergeStatic(structure);
  mergeStatic(front);
  return { id, baseY, group, interior, front, slab, trim, pick, ambient };
}

function buildRoof(parent, materials) {
  const roof = namedGroup(parent, 'roof');
  roof.position.y = 33;
  box(roof, [16.5, .32, 12.5], [0, -.16, 0], materials.slab);
  box(roof, [16.64, .075, 12.64], [0, -.11, 0], materials.metal);
  box(roof, [16.1, .035, .04], [0, .025, 6.20], materials.edge);
  box(roof, [4.8, .8, 2.8], [0, .40, -2.2], materials.metal);
  box(roof, [4.82, .06, 2.82], [0, .82, -2.2], materials.joint);
  for (let i = 0; i < 19; i++) box(roof, [.08, .44, .055], [-2.15 + i * .24, .41, -.765], materials.edge);
  for (const x of [-1.25, 1.25]) {
    cyl(roof, .43, .035, [x, .865, -2.2], materials.plaque, 24);
    cyl(roof, .085, .055, [x, .89, -2.2], materials.edge, 12);
    for (let i = 0; i < 6; i++) {
      const blade = box(roof, [.60, .025, .05], [x, .888, -2.2], materials.metal);
      blade.rotation.y = i * Math.PI / 3;
    }
  }
  for (const x of [-5.5, 5.5]) box(roof, [.08, .025, 6.6], [x, .018, -.7], materials.warm);
  box(roof, [5.1, .15, .80], [0, .075, 4.9], materials.metal);
  const logo = namedGroup(roof, 'kads-geometric-logotype');
  logo.position.set(-1.89, .27, 5.05);
  const letters = [
    [[[0,0],[0,.82]], [[0,.39],[.70,.82]], [[0,.39],[.72,0]]],
    [[[0,0],[.33,.82]], [[.33,.82],[.70,0]], [[.13,.31],[.55,.31]]],
    [[[0,0],[0,.82]], [[0,.82],[.50,.82]], [[.50,.82],[.70,.63]], [[.70,.63],[.70,.18]], [[.70,.18],[.50,0]], [[.50,0],[0,0]]],
    [[[.70,.82],[0,.82]], [[0,.82],[0,.43]], [[0,.43],[.70,.43]], [[.70,.43],[.70,0]], [[.70,0],[0,0]]],
  ];
  for (let l = 0; l < letters.length; l++) for (const [a, b] of letters[l]) {
    barBetween(logo, [a[0] + l * 1.03, a[1], 0], [b[0] + l * 1.03, b[1], 0], .085, .10, materials.logo);
  }
  mergeStatic(roof);
  return roof;
}

function buildLift(parent, materials) {
  const shaft = namedGroup(parent, 'elevator-shaft');
  const shell = namedGroup(shaft, 'elevator-static-shell');
  for (const x of [8.80, 11.40]) for (const z of [-1.40, 1.40]) {
    box(shell, [.075, 33.50, .075], [x, 16.75, z], materials.metal);
  }
  box(shell, [.014, 33.35, 2.66], [11.40, 16.70, 0], materials.shaftGlass);
  for (const z of [-1.40, 1.40]) box(shell, [2.48, 33.35, .014], [10.10, 16.70, z], materials.shaftGlass);
  for (const z of [-.81, .81]) cyl(shell, .035, 33.40, [11.25, 16.70, z], materials.edge, 12);
  box(shell, [.024, 33.30, .024], [11.445, 16.65, 1.445], materials.limeSoft);
  box(shell, [.020, 33.30, .020], [8.755, 16.65, -1.445], materials.warm);
  for (const y of LEVELS) {
    box(shell, [2.66, .075, .075], [10.10, y - .13, 1.42], materials.metal);
    box(shell, [2.66, .075, .075], [10.10, y - .13, -1.42], materials.metal);
    box(shell, [.44, .028, .03], [10.88, y + .13, 1.45], materials.limeSoft);
  }
  box(shell, [2.75, .14, 2.96], [10.10, 33.50, 0], materials.metal);
  box(shell, [2.48, .035, 2.68], [10.10, 33.59, 0], materials.edge);
  mergeStatic(shell);

  const cabin = namedGroup(shaft, 'elevator-cabin', true);
  cabin.position.set(10.10, 0, 0);
  const carBody = namedGroup(cabin, 'elevator-cabin-body');
  box(carBody, [2.10, .12, 2.20], [0, -.06, 0], materials.metal);
  box(carBody, [1.98, .018, 2.08], [0, .009, 0], materials.access);
  box(carBody, [2.10, .10, 2.20], [0, 2.60, 0], materials.metal);
  box(carBody, [1.65, .018, 1.70], [0, 2.538, 0], materials.warm);
  for (const x of [-.95, 1.0]) for (const z of [-1.05, 1.05]) {
    box(carBody, [.055, 2.55, .055], [x, 1.275, z], materials.edge);
  }
  for (const z of [-1.07, 1.07]) {
    box(carBody, [1.99, 2.36, .018], [.05, 1.26, z], materials.cabinGlass);
    box(carBody, [1.85, .035, .035], [.05, .92, z], materials.edge);
  }
  box(carBody, [.018, 2.36, 2.08], [1.04, 1.26, 0], materials.cabinGlass);
  box(carBody, [.04, .035, 1.95], [1.01, .92, 0], materials.edge);
  box(carBody, [.10, .32, 2.42], [-1.06, 2.33, 0], materials.metal);
  box(carBody, [.11, .026, 1.56], [-1.075, 2.32, 0], materials.lime);
  // A geometric data carrier, shared with the office's visual demo language.
  const payload = namedGroup(carBody, 'lift-payload', true);
  box(payload, [.50, .30, .36], [0, .23, .05], materials.plaque);
  box(payload, [.44, .016, .018], [0, .30, .237], materials.lime);
  box(payload, [.50, .035, .36], [0, .395, .05], materials.edge);
  mergeStatic(payload);
  payload.visible = false;
  mergeStatic(carBody);

  const doors = [];
  for (let i = 0; i < 4; i++) {
    const closedZ = [-.6, -.2, .2, .6][i];
    const door = namedGroup(cabin, `elevator-door-${i}`, true);
    door.position.set((i === 0 || i === 3 ? 9.005 : 9.055) - 10.1, 0, closedZ);
    box(door, [.035, 2.15, .40], [0, 1.075, 0], materials.cabinGlass);
    for (const z of [-.188, .188]) box(door, [.042, 2.15, .024], [0, 1.075, z], materials.edge);
    box(door, [.042, .035, .40], [0, .018, 0], materials.metal);
    box(door, [.042, .035, .40], [0, 2.132, 0], materials.metal);
    mergeStatic(door);
    doors.push({ group: door, closedZ, openZ: Math.sign(closedZ) });
  }
  const threshold = box(cabin, [1, .04, 1.62], [-1.05, -.02, 0], materials.edge);
  threshold.name = 'elevator-retractable-threshold';
  threshold.userData.noMerge = true;
  threshold.visible = false;

  function setLift(y, doorAmount = 0) {
    const floorY = THREE.MathUtils.clamp(Number.isFinite(y) ? y : 0, LEVELS[0], LEVELS[7]);
    cabin.position.y = floorY;
    const aligned = LEVELS.some(level => Math.abs(level - floorY) < .045);
    const amount = aligned ? THREE.MathUtils.clamp(Number.isFinite(doorAmount) ? doorAmount : 0, 0, 1) : 0;
    for (const door of doors) door.group.position.z = THREE.MathUtils.lerp(door.closedZ, door.openZ, amount);
    const deploy = THREE.MathUtils.clamp((amount - .75) * 4, 0, 1);
    threshold.visible = deploy > .001;
    threshold.scale.x = Math.max(.001, .27 * deploy);
    threshold.position.x = -1.04 - threshold.scale.x / 2;
  }
  setLift(0, 0);
  return { shaft, cabin, payload, setLift };
}

export function createTower() {
  const group = new THREE.Group();
  group.name = 'kads-tower';
  const materials = {
    slab: mat('#4B5358', .65, .16),
    metal: mat('#232C32', .36, .65),
    edge: mat('#717E84', .38, .72),
    joint: mat('#39444C', .46, .50),
    wall: mat('#343D43', .78, .08),
    floorSurface: mat('#49535A', .63, .05),
    floorJoint: mat('#303B43', .85, .05),
    glass: mat('#A6BBB6', .16, .07, { transparent: true, opacity: .105, depthWrite: false, envMapIntensity: 1.25 }),
    sideGlass: mat('#9BAFAB', .18, .05, { transparent: true, opacity: .075, depthWrite: false, envMapIntensity: 1.15 }),
    shaftGlass: mat('#91AAA7', .18, .02, { transparent: true, opacity: .055, depthWrite: false }),
    cabinGlass: mat('#BED4CC', .15, .04, { transparent: true, opacity: .20, depthWrite: false }),
    plaque: mat('#101A21', .44, .40),
    label: mat('#DFE7E3', .40, .12, { emissive: '#CFDFDA', emissiveIntensity: .14 }),
    lime: mat(LIME, .40, .05, { emissive: LIME, emissiveIntensity: 1.45 }),
    neon: mat(LIME, .33, .04, { emissive: LIME, emissiveIntensity: 1.30 }),
    limeSoft: mat('#6EA63F', .55, .10, { emissive: LIME, emissiveIntensity: .42 }),
    logo: mat(LIME, .34, .08, { emissive: LIME, emissiveIntensity: .95 }),
    warm: mat('#E6E1CA', .50, .05, { emissive: '#FFF0D4', emissiveIntensity: .72 }),
    ground: mat('#080D10', .95, .02),
    foundation: mat('#171F25', .91, .06),
    paving: mat('#2C353B', .92, .03),
    access: mat('#444D4D', .72, .12),
    asphalt: mat('#111A20', .98, 0),
    roadPaint: mat('#687571', .91, 0),
    seam: mat('#172127', .96, 0),
    stone: mat('#414B4A', .90, .02),
    soil: mat('#202820', 1, 0),
    leaf: mat('#3C5648', .90, 0),
    leafLight: mat('#4E6555', .92, 0),
    wood: mat('#5A5147', .78, .02),
  };
  const officeResources = createOfficeResources();
  const environment = buildCampus(group, materials);
  const pickMeshes = [];
  const floors = LEVELS.map((_, index) => buildFloor(group, index, materials, pickMeshes, officeResources));
  const roof = buildRoof(group, materials);
  const { shaft, cabin, payload, setLift } = buildLift(group, materials);
  let currentMode = 'tower';
  let quality = 'medium';
  let visualClock = 0;
  let attentionFloors = new Set();
  const flashes = new Map(); // (Kads) destellos cortos de un piso: un voto, un «Dale», una entrega
  let reducedMotion = false;
  let lastPeopleUpdate = -Infinity;

  function refreshIdentity() {
    for (const floor of floors) {
      const selected = floor.id === group.userData.selectedFloor;
      const needsAttention = attentionFloors.has(floor.id);
      const flash = flashes.get(floor.id);
      const flashLeft = flash ? (flash.until - performance.now()) / 1000 : 0;
      if (flash && flashLeft <= 0) flashes.delete(floor.id);
      const color = flashLeft > 0 ? flash.color : needsAttention ? '#E57268' : FLOOR_DATA[floor.id - 1].color;
      floor.trim.material.color.set(color);
      floor.trim.material.emissive.set(color);
      floor.trim.material.emissiveIntensity = flashLeft > 0
        ? .35 + .9 * Math.min(1, flashLeft / 1.2)
        : needsAttention
        ? (reducedMotion ? .55 : .32 + .27 * (1 - Math.cos(visualClock * Math.PI * 2 / 2.8)))
        : (selected ? .32 : .10);
      floor.group.userData.selected = selected;
      floor.group.userData.needsAttention = needsAttention;
    }
  }
  function setSelectedFloor(id) {
    group.userData.selectedFloor = id;
    refreshIdentity();
  }
  function setQuality(level = 'medium') {
    const normalized = { alta: 'high', media: 'medium', baja: 'low' }[level] || level;
    quality = ['high', 'medium', 'low'].includes(normalized) ? normalized : 'medium';
    for (const floor of floors) {
      if (!floor.ambient) continue;
      floor.ambient.people.setQuality(quality);
      floor.ambient.pools.visible = quality !== 'low';
    }
    lastPeopleUpdate = -Infinity;
    group.userData.quality = quality;
  }
  function flashFloor(id, color = '#9DF626', seconds = 1.6) {
    flashes.set(id, { color, until: performance.now() + seconds * 1000 });
  }
  function update(time, dt, { paused = false, reduced = false, view = currentMode, attentionFloor: attention = null, active = null } = {}) {
    const delta = Number.isFinite(dt) ? THREE.MathUtils.clamp(dt, 0, .1) : 0;
    if (!paused && !reduced) visualClock = Number.isFinite(time) ? time : visualClock + delta;
    reducedMotion = reduced;
    // (Kads) puede llegar un número o una lista: varios pisos pueden necesitarte a la vez
    attentionFloors = new Set((Array.isArray(attention) ? attention : [attention]).filter(n => Number.isInteger(n) && n >= 1 && n <= 8));
    // State changes still apply while paused; the pulse itself retains its time.
    refreshIdentity();
    if (paused || reduced || view === 'video' || currentMode === 'video') return;
    const interval = quality === 'high' ? 1 / 20 : quality === 'medium' ? 1 / 12 : 1 / 6;
    if (visualClock - lastPeopleUpdate < interval) return;
    for (const floor of floors) if (floor.group.visible && floor.ambient) floor.ambient.people.update(visualClock, active);
    lastPeopleUpdate = visualClock;
  }

  function setView(mode = 'tower') {
    currentMode = ['tower', 'open', 'video'].includes(mode) ? mode : 'tower';
    for (const floor of floors) {
      floor.group.visible = currentMode !== 'video' || floor.id === 2;
      floor.group.position.z = currentMode === 'video' && floor.id === 2 ? 1.6 : 0;
      floor.front.visible = currentMode === 'tower';
      // Hidden picking volumes must not intercept selections in the video room.
      floor.pick.visible = currentMode !== 'video';
      floor.interior.visible = true;
    }
    environment.visible = currentMode !== 'video';
    shaft.visible = currentMode !== 'video';
    roof.visible = currentMode === 'tower';
    group.userData.view = currentMode;
  }

  setSelectedFloor(2);
  setQuality('medium');
  setView('tower');
  return { group, floors, environment, shaft, roof, cabin, payload, pickMeshes, setView, setLift, setSelectedFloor, setQuality, update, flashFloor };
}
