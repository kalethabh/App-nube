import * as THREE from 'three';
import { VIDEO_TEAM } from './common.js';

// Original procedural people. The Object3D rigs contain no drawable meshes;
// all visible parts are rendered by shared, colour-per-instance batches.
const TAU = Math.PI * 2;
const UP = new THREE.Vector3(0, 1, 0);
const PRESENTATION_SCALE = 1.25;
// Coordinated with video-studio.js: desks and chairs grow about their own
// unchanged centres. This changes the keyboard's distance from the chair,
// so hand targets are specified in physical station coordinates, not scaled
// from the former reach blindly.
const STATION = Object.freeze({
  seatY: .46 * PRESENTATION_SCALE,
  desktopY: .74 * PRESENTATION_SCALE,
  keyTopY: .7765 * PRESENTATION_SCALE,
  wristY: .805 * PRESENTATION_SCALE,
  wristForward: .25,
  ankleForward: .36 * PRESENTATION_SCALE
});
const PROFILES = [
  { height: 1.74, build: 1.00, skin: '#D5A079', hair: '#29262A', coat: '#5D7F9C', shirt: '#DFE8EC', trousers: '#303F4D', style: 'part', beard: null, glasses: null, accent: '#5D7F9C' },
  { height: 1.77, build: 1.04, skin: '#C58E68', hair: '#666760', coat: '#7B93A7', shirt: '#E4EAED', trousers: '#35424F', style: 'silver', beard: 'short', glasses: null, accent: '#7B93A7' },
  { height: 1.66, build: .91, skin: '#DEAF89', hair: '#3A2924', coat: '#91AABE', shirt: '#E8ECEE', trousers: '#3E4A58', style: 'ponytail', beard: null, glasses: null, faceWidth: .237, jawWidth: .153, accent: '#91AABE' },
  { height: 1.80, build: 1.05, skin: '#8D5C43', hair: '#282123', coat: '#4D708D', shirt: '#BCCDD8', trousers: '#2D3C49', style: 'crop', beard: null, glasses: null, accent: '#5D7F9C' },
  { height: 1.65, build: .94, skin: '#B87F5D', hair: '#4C352D', coat: '#7698B2', shirt: '#DCE6EC', trousers: '#354451', style: 'curls', beard: null, glasses: null, headphones: true, faceWidth: .238, jawWidth: .153, accent: '#7698B2' },
  { height: 1.70, build: .99, skin: '#DEB392', hair: '#6F716B', coat: '#A3B7C7', shirt: '#EEF2F3', trousers: '#3B4752', style: 'silver', beard: null, glasses: 'rect', accent: '#A3B7C7' }
];

/** (Kads) Perfiles para el equipo de otro piso: los colores de su departamento y el peinado según la persona. */
export function profilesFor(team, palette) {
  const skins = ['#D5A079', '#C58E68', '#DEAF89', '#8D5C43', '#B87F5D', '#DEB392', '#E8C2A0', '#6E4632'];
  const hairs = ['#29262A', '#3A2924', '#4C352D', '#282123', '#6F716B', '#5A3B2A', '#1E1B1C'];
  // el peinado sale de la persona de la app (mujer u hombre), alternando para que no se repita en el mismo piso
  const mujer = ['ponytail', 'bun', 'curls'];
  const hombre = ['part', 'crop', 'silver'];
  let nm = 0;
  let nh = 0;
  return team.map((member, i) => {
    const woman = member.genero === 'mujer';
    const style = woman ? mujer[nm++ % 3] : hombre[nh++ % 3];
    const coat = new THREE.Color(palette.main).lerp(new THREE.Color(i % 2 ? '#E6E2DA' : palette.dark), i % 2 ? .22 : .18);
    return {
      height: woman ? [1.65, 1.68, 1.63, 1.70][i % 4] : [1.76, 1.80, 1.74, 1.78][i % 4],
      build: woman ? [.92, .95, .90, .94][i % 4] : [1.0, 1.04, .98, 1.03][i % 4],
      skin: skins[(i * 3 + (member.seed || 0)) % skins.length],
      hair: style === 'silver' ? '#6F716B' : hairs[(i * 2 + (member.seed || 0)) % hairs.length],
      coat: '#' + coat.getHexString(),
      shirt: '#' + new THREE.Color(palette.main).lerp(new THREE.Color('#F2F0EA'), .78).getHexString(),
      trousers: '#' + new THREE.Color(palette.dark).lerp(new THREE.Color('#2A2F35'), .55).getHexString(),
      style, beard: !woman && i % 3 === 1 ? 'short' : null, glasses: i % 4 === 3 ? 'rect' : null,
      headphones: Boolean(member.headphones),
      faceWidth: woman ? .238 : undefined, jawWidth: woman ? .153 : undefined, accent: palette.main,
    };
  });
}

function group(parent, name, xyz = [0, 0, 0]) {
  const g = new THREE.Group();
  g.name = name;
  g.position.set(...xyz);
  parent.add(g);
  return g;
}

function makeGeometries(level) {
  const radial = [8, 12, 16][level];
  const vertical = [6, 8, 12][level];
  return {
    box: new THREE.BoxGeometry(1, 1, 1),
    sphere: new THREE.SphereGeometry(.5, radial, vertical),
    detailSphere: new THREE.SphereGeometry(.5, [6,8,10][level], [4,5,6][level]),
    capsule: new THREE.CapsuleGeometry(.5, 1, [2,3,4][level], [6,8,10][level]).scale(1, .5, 1),
    detailCapsule: new THREE.CapsuleGeometry(.5, 1, [2,2,3][level], [5,6,8][level]).scale(1, .5, 1),
    cylinder: new THREE.CylinderGeometry(.5, .5, 1, [6,8,12][level]),
    torso: new THREE.CylinderGeometry(.5, .425, 1, radial),
    // A high front hairline exposes brows and eyes. A separate rear volume
    // supplies the back of the hairstyle instead of wrapping a dark shell
    // around the face.
    hairCap: new THREE.SphereGeometry(.5, radial, vertical, 0, TAU, 0, 1.18)
  };
}

function matches(value, agent) {
  if (value === true) return true;
  if (!value) return false;
  if (typeof value === 'string') return value === agent.id;
  if (Array.isArray(value)) return value.includes(agent.id);
  return value.id === agent.id;
}

// (Kads) opts: { team, profiles, positions: [{x, z, yaw}], name } para usar a las mismas personas en todos los pisos.
// Sin opts es el equipo de Video tal cual el paquete.
export function createAgents(parent, opts = {}) {
  const TEAM = opts.team || VIDEO_TEAM;
  const PROFILE_LIST = opts.profiles || PROFILES;
  const container = group(parent, `Kads People · ${opts.name || 'Video'}`);
  container.userData.dynamic = true;
  const geometrySets = [makeGeometries(0), makeGeometries(1), makeGeometries(2)];
  const finishes = {
    fabric: new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: .84, metalness: 0 }),
    skin: new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: .72, metalness: 0 }),
    hair: new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: .69, metalness: 0 }),
    eye: new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: .42, metalness: 0 }),
    metal: new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: .36, metalness: .48 }),
    glow: new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: .5, metalness: 0, emissive: '#9DF626', emissiveIntensity: .75 })
  };
  const batches = new Map();
  let quality = 2;
  let selectedId = null;
  let disposed = false;
  const agents = [];
  const inverseContainer = new THREE.Matrix4();
  const instanceMatrix = new THREE.Matrix4();
  const direction = new THREE.Vector3();
  const vA = new THREE.Vector3(), vB = new THREE.Vector3(), vC = new THREE.Vector3();
  const ikDirection = new THREE.Vector3(), ikBend = new THREE.Vector3();
  const headRotation = new THREE.Quaternion();
  const targetEuler = new THREE.Euler();

  function part(agent, host, shape, finish, color, size, xyz = [0, 0, 0], rotation, detail = 0) {
    // Tiny eyes, fingers and hair details need much less tessellation than a
    // cheek or shoulder, even in the high-quality profile.
    if(shape==='sphere'&&Math.max(...size)<=.115)shape='detailSphere';
    if(shape==='capsule'&&Math.max(...size)<=.175)shape='detailCapsule';
    const node = new THREE.Object3D();
    node.position.set(...xyz);
    node.scale.set(...size);
    if (rotation) node.rotation.set(...rotation);
    host.add(node);
    const key = `${shape}:${finish}`;
    if (!batches.has(key)) batches.set(key, { shape, finish, parts: [], mesh: null });
    const item = { node, agent, color: new THREE.Color(color), detail, selectionOnly: false };
    batches.get(key).parts.push(item);
    return node;
  }

  function rod(agent, host, a, b, diameter, finish, color, detail = 0) {
    vA.set(...a); vB.set(...b); direction.copy(vB).sub(vA);
    const length = direction.length();
    const node = part(agent, host, 'cylinder', finish, color, [diameter, length, diameter], vA.add(vB).multiplyScalar(.5).toArray(), null, detail);
    node.quaternion.setFromUnitVectors(UP, direction.normalize());
    return node;
  }

  function glasses(agent, head, type) {
    const frame = '#343238';
    const z = .119;
    for (const side of [-1, 1]) {
      const cx = side * .052;
      if (type === 'round') {
        for (let k = 0; k < 12; k++) {
          const a = k / 12 * TAU, b = (k + 1) / 12 * TAU;
          rod(agent, head, [cx + Math.cos(a) * .032, .020 + Math.sin(a) * .025, z], [cx + Math.cos(b) * .032, .020 + Math.sin(b) * .025, z], .0045, 'metal', frame, 0);
        }
      } else {
        const left = cx - .032, right = cx + .032, bottom = -.001, top = .042;
        rod(agent, head, [left, top, z], [right, top, z], .006, 'metal', frame, 0);
        rod(agent, head, [left, bottom, z], [right, bottom, z], .0045, 'metal', frame, 0);
        rod(agent, head, [left, top, z], [left, bottom, z], .005, 'metal', frame, 0);
        rod(agent, head, [right, top, z], [right, bottom, z], .005, 'metal', frame, 0);
      }
      rod(agent, head, [side * .086, .023, z], [side * .124, .024, -.015], .0045, 'metal', frame, 0);
    }
    rod(agent, head, [-.020, .022, z], [.020, .022, z], .0045, 'metal', frame, 0);
  }

  function hair(agent, head, profile) {
    const c = profile.hair;
    part(agent, head, 'hairCap', 'hair', c, [.252, .303, .245], [0, .012, -.011]);
    part(agent, head, 'sphere', 'hair', c, [.221,.192,.078], [0,.028,-.096]);
    if(profile.style==='ponytail'){
      part(agent, head, 'sphere', 'hair', c, [.168,.115,.075], [0,.073,-.112]);
      part(agent, head, 'capsule', 'hair', c, [.072,.231,.077], [0,-.025,-.154], [-.20,0,0]);
      part(agent, head, 'capsule', 'hair', '#4D352B', [.046,.137,.049], [.011,-.132,-.175], [-.12,0,.10]);
      part(agent, head, 'capsule', 'fabric', '#6989A3', [.087,.016,.084], [0,.062,-.145]);
      for(const side of [-1,1])part(agent,head,'capsule','hair',c,[.020,.097,.024],[side*.116,.045,-.022],[0,0,side*.10]);
    }else if (profile.style === 'bun') {
      part(agent, head, 'sphere', 'hair', c, [.16, .15, .10], [0, .025, -.105]);
      part(agent, head, 'sphere', 'hair', c, [.105, .10, .095], [0, .13, -.102]);
      part(agent, head, 'capsule', 'hair', '#373035', [.036, .19, .035], [-.109, .018, -.006], [0, 0, -.13]);
      part(agent, head, 'capsule', 'hair', c, [.032, .14, .035], [.108, .037, -.009], [0, 0, .15]);
    } else if (profile.style === 'wave') {
      for (let i = 0; i < 5; i++) {
        part(agent, head, 'capsule', 'hair', i % 2 ? c : '#755343', [.065, .154, .066], [-.087 + i * .04, .126 + Math.sin(i) * .009, .017], [.28, 0, -.95], 0);
      }
      part(agent, head, 'capsule', 'hair', c, [.025, .11, .035], [-.117, .028, -.012]);
    } else if (profile.style === 'curls') {
      const curls = [[-.085,.105,.04],[0,.14,.035],[.078,.11,.03],[-.114,.052,-.04],[.111,.06,-.05],[-.065,.12,-.08],[.025,.133,-.077],[.085,.104,-.077]];
      curls.forEach((p, i) => part(agent, head, 'sphere', 'hair', i % 3 ? c : '#3C3030', [.076, .078, .075], p));
      part(agent, head, 'capsule', 'hair', c, [.056,.16,.055], [-.11,-.003,-.048], [0,0,-.10]);
      part(agent, head, 'capsule', 'hair', c, [.056,.15,.055], [.111,.004,-.048], [0,0,.08]);
    } else if (profile.style === 'crop') {
      for(const side of [-1,1])part(agent,head,'capsule','hair',c,[.020,.070,.026],[side*.114,.049,-.026]);
    } else {
      for (let i = 0; i < 4; i++) {
        part(agent, head, 'capsule', 'hair', profile.style === 'silver' && i % 2 === 0 ? '#B3B2AA' : c,
          [.045,.16,.045], [-.060+i*.037,.119+Math.sin(i)*.009,.024], [.34,0,-1.08]);
      }
      for (const side of [-1,1]) {
        part(agent, head, 'capsule', 'hair', profile.style === 'silver' ? '#C3C2B8' : '#77736D', [.020,.078,.025], [side*.118,.022,-.008], [0,0,side*.10]);
      }
    }
    if (profile.beard === 'short') {
      for (const side of [-1,1]) {
        part(agent, head, 'capsule', 'hair', c, [.029,.105,.026], [side*.087,-.058,.057], [0,0,side*.35]);
        part(agent, head, 'capsule', 'hair', c, [.032,.075,.032], [side*.046,-.104,.079], [0,0,side*1.05]);
      }
      part(agent, head, 'sphere', 'hair', c, [.074,.035,.028], [0,-.117,.070]);
      part(agent, head, 'capsule', 'hair', '#B3B2AA', [.008,.025,.008], [.058,-.095,.087], [0,0,.5], 0);
    } else if (profile.beard === 'goatee') {
      part(agent, head, 'sphere', 'hair', c, [.046,.036,.019], [0,-.107,.087]);
      part(agent, head, 'capsule', 'hair', c, [.045,.009,.009], [0,-.052,.112]);
    }
  }

  function headphones(agent, head) {
    for (const side of [-1,1]) {
      part(agent, head, 'capsule', 'fabric', '#242830', [.047,.077,.058], [side*.145,-.005,-.010]);
      part(agent, head, 'capsule', 'metal', '#5D5868', [.012,.052,.044], [side*.169,-.005,-.010], null, 1);
    }
    for (let i = 0; i < 12; i++) {
      const a = Math.PI * i / 12, b = Math.PI * (i + 1) / 12;
      rod(agent, head, [.143*Math.cos(a), .017+.166*Math.sin(a), -.017], [.143*Math.cos(b), .017+.166*Math.sin(b), -.017], .017, 'fabric', '#36313D');
    }
  }

  function buildAgent(profile, index) {
    const team=TEAM[index];
    if(!team)throw new Error(`Falta la configuración del agente ${index+1}.`);
    const spot = opts.positions?.[index];
    const x = spot ? spot.x : [-5.2, -2.2, .8][index % 3];
    const z = spot ? spot.z : index < 3 ? 3 : -3;
    const yaw = spot ? spot.yaw : index < 3 ? Math.PI : 0;
    const root = group(container, team.name, [x, 0, z]);
    root.rotation.y = yaw;
    root.scale.setScalar(profile.height / 1.72 * PRESENTATION_SCALE);
    root.userData.dynamic = true;
    root.userData.agentId = team.id;
    const a = {
      id: team.id, name: team.name, role: team.role, description:team.description, prop:team.prop, age:team.age, root, head: null,
      home: [x,z], yaw, status: 'working', activity: 'Escribiendo', accent: profile.accent,
      profile, index, scale: profile.height / 1.72 * PRESENTATION_SCALE, phaseOffset: index * 1.171, phase:'writing', isActive:false, clock: index*.63,
      celebration: -10, wasCelebrating: false, walkBlend: 0,
      lastClock: 0, eyes: [], bodyEuler: new THREE.Euler(), bodyQuaternion: new THREE.Quaternion(),
      shoulders: [new THREE.Vector3(), new THREE.Vector3()], joints: [new THREE.Vector3(), new THREE.Vector3()],
      wrists: [new THREE.Vector3(), new THREE.Vector3()], hips: [new THREE.Vector3(), new THREE.Vector3()],
      knees: [new THREE.Vector3(), new THREE.Vector3()], ankles: [new THREE.Vector3(), new THREE.Vector3()]
    };
    root.userData.agent = a;
    const pelvis = group(root, 'Pelvis', [0,STATION.seatY/a.scale+.08,0]);
    a.pelvis = pelvis;
    part(a, pelvis, 'capsule', 'fabric', profile.trousers, [.30*profile.build,.16,.23]);
    part(a, pelvis, 'box', 'fabric', '#3D3843', [.294*profile.build,.026,.234], [0,.057,.006], null, 1);
    part(a, pelvis, 'box', 'metal', '#7D7881', [.029,.022,.009], [0,.058,.127], null, 1);
    const chest = group(pelvis, 'Waist pivot', [0,.08,0]);
    a.chest = chest;
    part(a, chest, 'torso', 'fabric', profile.coat, [.37*profile.build,.40,.23], [0,.16,0]);
    part(a, chest, 'sphere', 'fabric', profile.coat, [.35*profile.build,.085,.226], [0,.345,0]);
    part(a, chest, 'sphere', 'fabric', profile.coat, [.295*profile.build,.08,.211], [0,-.033,0]);
    if (index === 0 || index === 1 || index === 5) {
      part(a, chest, 'box', 'fabric', profile.shirt, [.095,.29,.012], [0,.18,.119]);
      part(a, chest, 'box', 'fabric', profile.coat, [.043,.16,.017], [-.060,.255,.130], [0,0,-.22]);
      part(a, chest, 'box', 'fabric', profile.coat, [.043,.16,.017], [.060,.255,.130], [0,0,.22]);
      for (let b=0;b<3;b++) part(a, chest, 'sphere', 'metal', '#B2A8AE', [.008,.008,.005], [0,.10+b*.052,.132], null, 2);
    } else {
      part(a, chest, 'capsule', 'fabric', profile.shirt, [.025,.118,.025], [0,.351,.092], [0,0,Math.PI/2]);
    }
    part(a, chest, 'cylinder', 'skin', profile.skin, [.105,.075,.105], [0,.40,0]);
    part(a, chest, 'box', 'fabric', '#E2DAD1', [.042,.036,.009], [-.035,.345,.103], [0,0,-.38], 1);
    part(a, chest, 'box', 'fabric', '#E2DAD1', [.042,.036,.009], [.035,.345,.103], [0,0,.38], 1);
    part(a, chest, 'box', 'fabric', '#49667E', [.065,.060,.012], [-.106,.215,.121], null, 1);
    part(a, chest, 'box', 'glow', '#9DF626', [.027,.007,.007], [-.104,.231,.131]);
    const head = group(chest, 'Head · camera target', [0,.5625,0]);
    a.head = head;
    part(a, head, 'sphere', 'skin', profile.skin, [profile.faceWidth||.245,.295,.235]);
    part(a, head, 'sphere', 'skin', profile.skin, [profile.jawWidth||.163,.108,.164], [0,-.086,.004]);
    for (const side of [-1,1]) {
      part(a, head, 'sphere', 'skin', profile.skin, [.028,.045,.027], [side*.123,-.012,-.006]);
      part(a, head, 'sphere', 'skin', new THREE.Color(profile.skin).multiplyScalar(.79), [.009,.021,.011], [side*.133,-.009,.004], null, 1);
      const white = part(a, head, 'sphere', 'eye', '#DBD7CE', [.024,.013,.008], [side*.048,.021,.110]);
      const iris = part(a, head, 'sphere', 'eye', '#383B35', [.010,.010,.004], [side*.047,.020,.116]);
      const pupil = part(a, head, 'sphere', 'eye', '#181C1E', [.0045,.006,.003], [side*.047,.020,.119], null, 0);
      a.eyes.push({white,iris,pupil});
      part(a, head, 'capsule', 'hair', profile.hair, [.037,.005,.006], [side*.048,.044,.109], [0,0,side*.055]);
    }
    part(a, head, 'capsule', 'skin', profile.skin, [.013,.042,.021], [0,.005,.115], [.11,0,0]);
    part(a, head, 'sphere', 'skin', profile.skin, [.028,.026,.035], [0,-.018,.120]);
    part(a, head, 'sphere', 'skin', new THREE.Color(profile.skin).multiplyScalar(.84), [.025,.005,.009], [0,-.028,.126], null, 1);
    a.mouth = part(a, head, 'capsule', 'skin', new THREE.Color(profile.skin).multiplyScalar(.50), [.034,.004,.007], [0,-.072,.103]);
    part(a, head, 'capsule', 'skin', new THREE.Color(profile.skin).multiplyScalar(.94), [.025,.003,.009], [0,-.078,.104], null, 1);
    hair(a, head, profile);
    if (profile.glasses) glasses(a, head, profile.glasses);
    if (profile.headphones) headphones(a, head);
    a.upperArms=[]; a.forearms=[]; a.hands=[]; a.thighs=[]; a.calves=[]; a.feet=[];
    for (let i=0;i<2;i++) {
      const side=i ? 1 : -1;
      const upper=group(root, 'Upper arm');
      const fore=group(root, 'Forearm');
      const hand=group(root, 'Wrist');
      a.upperArms.push(upper); a.forearms.push(fore); a.hands.push(hand);
      part(a, upper, 'capsule', 'fabric', profile.coat, [.098,.25,.101], [0,.125,0]);
      part(a, upper, 'sphere', 'fabric', profile.coat, [.113,.11,.11]);
      const shortSleeves=index===3 || index===4;
      part(a, fore, 'capsule', shortSleeves?'skin':'fabric', shortSleeves?profile.skin:profile.coat, [.077,.235,.078], [0,.1175,0]);
      if (!shortSleeves) part(a, fore, 'cylinder', 'fabric', profile.shirt, [.081,.028,.081], [0,.213,0], null, 1);
      part(a, hand, 'capsule', 'skin', profile.skin, [.073,.109,.043], [0,0,.043], [Math.PI/2,0,0]);
      // The hand's long axis is +Z. Fingers are grouped, not toy-like pincers.
      for (let f=0;f<3;f++) part(a, hand, 'capsule', 'skin', profile.skin, [.018,.047,.020], [-.020+f*.020,-.006,.105], [Math.PI/2,0,0], 1);
      part(a, hand, 'capsule', 'skin', profile.skin, [.026,.050,.025], [-side*.037,-.006,.044], [Math.PI/2,0,side*.34]);
      if(i===0 && index!==2) {
        part(a, hand, 'box', 'fabric', '#34343A', [.073,.009,.029], [0,.025,-.003], null, 1);
        part(a, hand, 'box', 'metal', '#97939B', [.029,.012,.026], [0,.030,-.003], null, 1);
        part(a, hand, 'box', 'fabric', '#202930', [.022,.003,.019], [0,.038,-.003], null, 2);
      }
      const thigh=group(root, 'Thigh'); const calf=group(root, 'Calf'); const foot=group(root, 'Ankle');
      a.thighs.push(thigh);a.calves.push(calf);a.feet.push(foot);
      part(a, thigh, 'capsule', 'fabric', profile.trousers, [.132*profile.build,.39,.143], [0,.195,0]);
      part(a, calf, 'capsule', 'fabric', profile.trousers, [.106,.37,.112], [0,.185,0]);
      part(a, foot, 'capsule', 'fabric', '#252931', [.128,.247,.105], [0,-.054,.058], [Math.PI/2,0,0]);
      part(a, foot, 'box', 'fabric', '#77767C', [.124,.022,.221], [0,-.109,.061], null, 0);
      part(a, foot, 'box', 'fabric', '#3C3C43', [.080,.012,.055], [0,-.012,.051], [.12,0,0], 1);
    }
    const halo=group(root,'Selection halo'); a.halo=halo;
    for(let i=0;i<28;i++){
      const t=i/28*TAU,u=(i+.70)/28*TAU;
      const n=rod(a,halo,[Math.cos(t)*.43,.015,Math.sin(t)*.43],[Math.cos(u)*.43,.015,Math.sin(u)*.43],.010,'glow','#9DF626');
      batches.get('cylinder:glow').parts.at(-1).selectionOnly=true;
      n.userData.selection=true;
    }
    agents.push(a);
    return a;
  }

  PROFILE_LIST.slice(0, TEAM.length).forEach(buildAgent);

  for (const batch of batches.values()) {
    const mesh = new THREE.InstancedMesh(geometrySets[quality][batch.shape], finishes[batch.finish], batch.parts.length);
    mesh.name = `People · ${batch.shape} / ${batch.finish}`;
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.castShadow = batch.finish !== 'glow';
    mesh.receiveShadow = true;
    mesh.userData.dynamic = true;
    mesh.userData.agentIds = [];
    mesh.userData.getAgentId = (instanceId) => mesh.userData.agentIds[instanceId] ?? null;
    // A conservative local bound includes all six stations and the lift path.
    mesh.boundingBox = new THREE.Box3(new THREE.Vector3(-8.3,-.05,-5.8),new THREE.Vector3(11,3.0,5.8));
    mesh.boundingSphere = mesh.boundingBox.getBoundingSphere(new THREE.Sphere());
    container.add(mesh);
    batch.mesh=mesh;
  }

  function solveTwoBone(start, target, upperLength, lowerLength, pole, middle) {
    ikDirection.copy(target).sub(start);
    const rawDistance = ikDirection.length();
    const distance = THREE.MathUtils.clamp(rawDistance, Math.abs(upperLength-lowerLength)+.002, upperLength+lowerLength-.003);
    ikDirection.divideScalar(rawDistance || 1);
    target.copy(start).addScaledVector(ikDirection,distance);
    const along=(upperLength*upperLength-lowerLength*lowerLength+distance*distance)/(2*distance);
    const height=Math.sqrt(Math.max(0,upperLength*upperLength-along*along));
    ikBend.copy(pole).addScaledVector(ikDirection,-pole.dot(ikDirection));
    if(ikBend.lengthSq()<1e-6) ikBend.set(1,0,0).addScaledVector(ikDirection,-ikDirection.x);
    ikBend.normalize();
    middle.copy(start).addScaledVector(ikDirection,along).addScaledVector(ikBend,height);
  }

  function aim(node,start,end) {
    node.position.copy(start);
    direction.copy(end).sub(start).normalize();
    node.quaternion.setFromUnitVectors(UP,direction);
  }

  function pose(a, dt, options, initialize=false) {
    const clock=a.clock, p=a.phaseOffset, profile=a.profile;
    const walk = options.walkingAgent && options.walkingAgent.id===a.id ? options.walkingAgent : null;
    const walking=!!walk;
    const blend=initialize ? 1 : 1-Math.exp(-dt*12);
    a.walkBlend=THREE.MathUtils.lerp(a.walkBlend,walking?1:0,blend);
    const w=a.walkBlend;
    if(walk) {
      const pos=walk.position;
      if(Array.isArray(pos)) a.root.position.set(pos[0],pos.length>2?pos[1]:0,pos.length>2?pos[2]:pos[1]);
      else if(pos) a.root.position.set(pos.x??a.home[0],pos.y??0,pos.z??a.home[1]);
      if(Number.isFinite(walk.heading)) a.root.rotation.y=walk.heading;
    } else {
      a.root.position.set(a.home[0],0,a.home[1]);
      a.root.rotation.y=a.yaw;
    }
    const requestedCelebrate=matches(options.celebrating,a);
    if(requestedCelebrate&&!a.wasCelebrating) a.celebration=clock;
    a.wasCelebrating=requestedCelebrate;
    const elapsed=clock-a.celebration;
    const celebration=elapsed>=0&&elapsed<2.1&&!walking;
    const celebrateAmount=celebration?Math.sin(Math.PI*Math.min(1,elapsed/2.1))**.6:0;
    // (Kads) phases: { id: 'writing'|'talking'|'waiting' } para que varios trabajen a la vez (la app corre lotes en paralelo)
    const phases=options.phases;
    const hasSequence=!!phases||options.activeAgent!==undefined||options.workflowActive!==undefined;
    const isActive=hasSequence&&(phases?!!phases[a.id]:options.activeAgent===a.id);
    const requestedPhase=(phases&&phases[a.id])||options.activePhase||'writing';
    const permittedTyping=options.typing===undefined?true:matches(options.typing,a);
    const typing=hasSequence?isActive&&requestedPhase!=='talking'&&requestedPhase!=='waiting'&&permittedTyping:permittedTyping;
    const ambient=(clock+p)%23;
    const talking=!walking&&!celebration&&(hasSequence?isActive&&requestedPhase==='talking':typing&&ambient>17.6&&ambient<20.4);
    const waiting=!typing&&!talking&&!walking&&!celebration;
    const idle=waiting&&hasSequence&&options.workflowActive===false;
    a.isActive=isActive;
    a.status=walking?'walking':celebration?'completed':idle?'idle':waiting?'waiting':talking?'collaborating':'working';
    a.activity=walking?'Caminando':celebration?'Completado':idle?'Disponible':waiting?'En espera':talking?'Explicando el avance':'Trabajando';
    a.phase=walking?'walking':celebration?'celebrating':idle?'quiet':waiting?'waiting':talking?'talking':'writing';
    const phase=Number.isFinite(walk?.walkPhase)?walk.walkPhase:clock*TAU/.82;
    const pelvisY=THREE.MathUtils.lerp(STATION.seatY/a.scale+.08,.91,w)+Math.sin(clock*1.38+p)*.0035+(Math.cos(phase*2)*.007*w);
    a.pelvis.position.set(0,pelvisY,0);
    a.bodyEuler.set((typing ? .055 : .025)*(1-w)-celebrateAmount*.045,Math.sin(clock*.55+p)*.015*(1-w),Math.sin(phase)*.018*w);
    a.chest.quaternion.setFromEuler(a.bodyEuler);
    a.bodyQuaternion.copy(a.chest.quaternion);
    targetEuler.set(.045+Math.sin(clock*.8+p)*.018, talking?Math.sin(clock*1.8+p)*.13:Math.sin(clock*.43+p)*.035, Math.sin(clock*.57+p)*.015);
    headRotation.setFromEuler(targetEuler);
    a.head.quaternion.slerp(headRotation,initialize?1:blend);
    const blinkPhase=(clock+a.index*.731)% (4.3+a.index*.31);
    const blink=blinkPhase<.145?Math.max(.06,Math.abs(blinkPhase/.145*2-1)):1;
    for(const eye of a.eyes){eye.white.scale.y=.013*blink;eye.iris.scale.y=.010*blink;eye.pupil.scale.y=.006*blink;}
    a.mouth.scale.y=talking ? .004+Math.max(0,Math.sin(clock*13+p))*.006 : .004;
    for(let i=0;i<2;i++){
      const side=i?1:-1;
      const shoulder=a.shoulders[i].set(side*.20*profile.build,.32,0).applyQuaternion(a.bodyQuaternion);
      shoulder.y+=pelvisY+.08;
      const wrist=a.wrists[i];
      const typeBob=typing&&!talking?Math.sin(clock*TAU/.60+i*Math.PI+p)*.005:0;
      wrist.set(side*.125,STATION.wristY/a.scale+typeBob,STATION.wristForward/a.scale);
      if(waiting) wrist.set(side*.13,(STATION.wristY-.002)/a.scale,(STATION.wristForward-.025)/a.scale);
      if(talking&&i===1) wrist.set(.245,.84*PRESENTATION_SCALE/a.scale+Math.sin(clock*4)*.035,.27*PRESENTATION_SCALE/a.scale);
      if(celebration){
        wrist.x=THREE.MathUtils.lerp(wrist.x,side*.32,celebrateAmount);
        wrist.y=THREE.MathUtils.lerp(wrist.y,(1.33+Math.sin(elapsed*12)*.025)*PRESENTATION_SCALE/a.scale,celebrateAmount);
        wrist.z=THREE.MathUtils.lerp(wrist.z,.10,celebrateAmount);
      }
      if(w>0){
        wrist.x=THREE.MathUtils.lerp(wrist.x,side*.212,w);
        wrist.y=THREE.MathUtils.lerp(wrist.y,.848,w);
        wrist.z=THREE.MathUtils.lerp(wrist.z,Math.sin(phase+Math.PI*i)*.145,w);
      }
      vC.set(side*.8,-.65,.20);
      solveTwoBone(shoulder,wrist,.25,.235,vC,a.joints[i]);
      aim(a.upperArms[i],shoulder,a.joints[i]);
      aim(a.forearms[i],a.joints[i],wrist);
      a.hands[i].position.copy(wrist);
      a.hands[i].rotation.set(.10+celebrateAmount*.45-w*1.15,0,side*celebrateAmount*.18);
      const hip=a.hips[i].set(side*.09,pelvisY-.03,0);
      const ankle=a.ankles[i].set(side*.105,.12,STATION.ankleForward/a.scale);
      if(w>0){
        const f=((phase/TAU+i*.5)%1+1)%1;
        const swing=f<.4;
        const u=swing?f/.4:(f-.4)/.6;
        const stride=(swing?-.27+.54*(u*u*(3-2*u)):.27-.54*u)*PRESENTATION_SCALE;
        ankle.z=THREE.MathUtils.lerp(ankle.z,stride/a.scale,w);
        ankle.y+=swing?Math.sin(Math.PI*u)*.055*PRESENTATION_SCALE/a.scale*w:0;
      }
      vC.set(0,0,1);
      solveTwoBone(hip,ankle,.39,.37,vC,a.knees[i]);
      aim(a.thighs[i],hip,a.knees[i]);
      aim(a.calves[i],a.knees[i],ankle);
      a.feet[i].position.copy(ankle);
      a.feet[i].rotation.set(0,side*.035,0);
    }
  }

  function flush() {
    container.updateWorldMatrix(true,true);
    inverseContainer.copy(container.matrixWorld).invert();
    for(const batch of batches.values()){
      const mesh=batch.mesh;
      let visible=0;
      for(const item of batch.parts){
        if(item.detail>quality||item.selectionOnly&&item.agent.id!==selectedId) continue;
        instanceMatrix.multiplyMatrices(inverseContainer,item.node.matrixWorld);
        mesh.setMatrixAt(visible,instanceMatrix);
        mesh.setColorAt(visible,item.color);
        mesh.userData.agentIds[visible]=item.agent.id;
        visible++;
      }
      mesh.count=visible;
      mesh.userData.agentIds.length=visible;
      mesh.instanceMatrix.needsUpdate=true;
      if(mesh.instanceColor) mesh.instanceColor.needsUpdate=true;
    }
  }

  function update(time,dt,{paused=false,celebrating=false,typing,walkingAgent,activeAgent,workflowActive,activePhase,phase,phases}={}){
    if(disposed) return;
    const safeDelta=THREE.MathUtils.clamp(Number.isFinite(dt)?dt:1/60,0,.1);
    // Numeric values are zero-based indices. null explicitly leaves every
    // station waiting (or available when workflowActive is false).
    let activeId=activeAgent;
    if(Number.isInteger(activeAgent))activeId=agents[activeAgent]?.id??null;
    else if(activeAgent&&typeof activeAgent==='object')activeId=activeAgent.id??null;
    if(activeId!==undefined&&!agents.some(a=>a.id===activeId))activeId=null;
    if(!paused){
      for(const a of agents){
        a.clock+=safeDelta;
        pose(a,safeDelta,{celebrating,typing,walkingAgent,activeAgent:activeId,workflowActive,activePhase:activePhase??phase,phases});
      }
    }
    // Parent transforms may animate while poses are paused. Rebuild matrices in
    // container coordinates so the floor's Y offset is never applied twice.
    flush();
  }

  function setSelected(id){
    selectedId=agents.some(a=>a.id===id)?id:null;
    if(!disposed) flush();
  }

  function setQuality(level){
    const values={low:0,baja:0,medium:1,media:1,high:2,alta:2};
    const next=typeof level==='number'?THREE.MathUtils.clamp(Math.round(level),0,2):(values[String(level).toLowerCase()]??1);
    if(next===quality||disposed) return;
    quality=next;
    for(const batch of batches.values()){
      batch.mesh.geometry=geometrySets[quality][batch.shape];
      batch.mesh.castShadow=quality>0&&batch.finish!=='glow';
    }
    flush();
  }

  function dispose(){
    if(disposed) return;
    disposed=true;
    container.removeFromParent();
    for(const batch of batches.values())batch.mesh.dispose();
    for(const set of geometrySets)for(const geometry of Object.values(set))geometry.dispose();
    for(const material of Object.values(finishes))material.dispose();
  }

  for(const a of agents)pose(a,1/60,{},true);
  flush();
  return {agents,update,setSelected,setQuality,dispose,group:container,batchCount:batches.size,presentationScale:PRESENTATION_SCALE,station:STATION};
}
