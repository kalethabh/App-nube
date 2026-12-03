// Personajes 3D originales de la torre: proporciones de persona (no de juguete), ropa de su oficio en el tono apagado
// de su piso, peinados variados y la herramienta de su trabajo en la mano. Se animan por código (sin esqueleto):
// quieto (respira y mira), trabajar (manos en el puesto), caminar (revisar entre puestos) y celebrar (al terminar).
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

const PIELES = ['#e9c4a2', '#c48f66', '#8d5b3c', '#f2d6bd', '#a86f48', '#d8a67e', '#6e4430', '#b57c56'];
const PELOS = ['#1b1512', '#3a2618', '#6b4527', '#121212', '#8a5a2c', '#2b1e15', '#4b4b4b', '#a27a4a'];
const PANTALON = ['#24252b', '#2f3139', '#3a3328', '#1d2430'];
const geo = {};
const G = (k, f) => (geo[k] ||= f());
const mats = new Map();
function M(color, rough = 0.8, metal = 0, extra = {}) {
  const k = `${color}|${rough}|${metal}|${JSON.stringify(extra, (n, v) => (v && v.isTexture ? v.uuid : v))}`;
  if (!mats.has(k)) mats.set(k, new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, ...extra }));
  return mats.get(k);
}
// texturas de relieve: el tejido de la ropa y los mechones del pelo (para que no se vean de plástico)
const texRelieve = {};
function relieve(tipo) {
  if (texRelieve[tipo]) return texRelieve[tipo];
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const x = c.getContext('2d');
  x.fillStyle = '#808080'; x.fillRect(0, 0, 256, 256);
  if (tipo === 'tela') { for (let i = 0; i < 256; i += 2) { x.fillStyle = `rgba(0,0,0,${0.08 + Math.random() * 0.08})`; x.fillRect(0, i, 256, 1); x.fillStyle = `rgba(255,255,255,${0.05 + Math.random() * 0.06})`; x.fillRect(i, 0, 1, 256); } for (let i = 0; i < 2500; i++) { x.fillStyle = `rgba(${Math.random() > 0.5 ? 255 : 0},${Math.random() > 0.5 ? 255 : 0},0,.08)`; x.fillRect(Math.random() * 256, Math.random() * 256, 1, 1); } }
  else { for (let i = 0; i < 900; i++) { const px = Math.random() * 256; x.strokeStyle = `rgba(${Math.random() > 0.5 ? 255 : 0},${Math.random() > 0.5 ? 255 : 0},${Math.random() > 0.5 ? 255 : 0},.35)`; x.lineWidth = 0.6 + Math.random(); x.beginPath(); x.moveTo(px, 0); x.bezierCurveTo(px + 8, 80, px - 8, 170, px + 4, 256); x.stroke(); } }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(tipo === 'tela' ? 3 : 2, tipo === 'tela' ? 3 : 1);
  return (texRelieve[tipo] = t);
}
const mez = (a, b, t) => `#${new THREE.Color(a).lerp(new THREE.Color(b), t).getHexString()}`;
function malla(g, m, x = 0, y = 0, z = 0) {
  const o = new THREE.Mesh(g, m);
  o.position.set(x, y, z);
  o.castShadow = true;
  o.receiveShadow = true;
  return o;
}
const capsula = (r, l) => G(`c${r}${l}`, () => new THREE.CapsuleGeometry(r, l, 6, 14));
const esfera = (r, ws = 20) => G(`s${r}${ws}`, () => new THREE.SphereGeometry(r, ws, Math.round(ws * 0.75)));
const caja = (w, h, d, r = 0.01) => G(`b${w}${h}${d}${r}`, () => new RoundedBoxGeometry(w, h, d, 2, r));
const cil = (r1, r2, h, s = 16) => G(`y${r1}${r2}${h}${s}`, () => new THREE.CylinderGeometry(r1, r2, h, s));

/** La herramienta de su oficio, armada con formas simples pero con detalle. */
export function herramienta(tipo, lima) {
  const g = new THREE.Group();
  const negro = M('#17171a', 0.4, 0.3), metal = M('#9a9ca3', 0.3, 0.9), claro = M('#e9e8e2', 0.6);
  const brillo = M('#0a0a0b', 0.3, 0, { emissive: new THREE.Color(lima), emissiveIntensity: 1.2 });
  const add = (...o) => o.forEach((x) => g.add(x));
  switch (tipo) {
    case 'camara': add(malla(caja(0.16, 0.11, 0.2, 0.015), negro, 0, 0.02, 0.06), malla(cil(0.045, 0.05, 0.1), metal, 0, 0.02, 0.2).rotateX(Math.PI / 2), malla(caja(0.04, 0.03, 0.03), brillo, 0.05, 0.09, 0.0), malla(cil(0.035, 0.035, 0.06), negro, 0, 0.1, 0.06)); break;
    case 'pincel': add(malla(cil(0.012, 0.016, 0.26), M('#7a5a3a', 0.6), 0, 0.1, 0), malla(cil(0.018, 0.012, 0.04), metal, 0, 0.24, 0), malla(G('cono', () => new THREE.ConeGeometry(0.018, 0.06, 10)), M(lima, 0.5), 0, 0.29, 0)); break;
    case 'lupa': { const aro = malla(G('aro', () => new THREE.TorusGeometry(0.06, 0.012, 10, 28)), metal, 0, 0.2, 0); const v = malla(G('lente', () => new THREE.CircleGeometry(0.058, 24)), M('#bfe7ff', 0.05, 0, { transparent: true, opacity: 0.35, emissive: new THREE.Color(lima), emissiveIntensity: 0.15 }), 0, 0.2, 0); add(aro, v, malla(cil(0.014, 0.016, 0.13), negro, 0, 0.07, 0)); break; }
    case 'lapiz': add(malla(cil(0.011, 0.011, 0.2, 6), M(lima, 0.5), 0, 0.1, 0), malla(G('punta', () => new THREE.ConeGeometry(0.011, 0.035, 6)), claro, 0, -0.017, 0).rotateX(Math.PI)); break;
    case 'tijera': { const a = G('ojo', () => new THREE.TorusGeometry(0.025, 0.007, 8, 18)); add(malla(a, M(lima, 0.5), -0.025, 0, 0), malla(a, M(lima, 0.5), 0.025, 0, 0), malla(caja(0.01, 0.14, 0.006), metal, -0.01, 0.09, 0).rotateZ(0.12), malla(caja(0.01, 0.14, 0.006), metal, 0.01, 0.09, 0).rotateZ(-0.12)); break; }
    case 'laptop': { add(malla(caja(0.3, 0.015, 0.2, 0.005), metal, 0, 0, 0)); const p = malla(caja(0.3, 0.2, 0.01, 0.005), metal, 0, 0.1, -0.1); p.rotation.x = -0.25; const s = malla(G('pl', () => new THREE.PlaneGeometry(0.27, 0.17)), brillo, 0, 0.1, -0.093); s.rotation.x = -0.25; add(p, s); break; }
    case 'telefono': add(malla(caja(0.07, 0.14, 0.012, 0.008), negro, 0, 0.07, 0), malla(G('pt', () => new THREE.PlaneGeometry(0.06, 0.12)), brillo, 0, 0.07, 0.007)); break;
    case 'catalejo': { const c1 = malla(cil(0.025, 0.035, 0.22), M('#8a6a3a', 0.4, 0.6), 0, 0.12, 0); const c2 = malla(cil(0.02, 0.025, 0.1), metal, 0, 0.27, 0); add(c1, c2); g.rotation.z = 0.5; break; }
    case 'bombillo': add(malla(esfera(0.05), M('#fff8d6', 0.2, 0, { emissive: new THREE.Color(lima), emissiveIntensity: 1.6 }), 0, 0.1, 0), malla(cil(0.022, 0.022, 0.035), metal, 0, 0.04, 0)); break;
    case 'caja': add(malla(caja(0.2, 0.15, 0.15, 0.01), M('#b8946a', 0.9), 0, 0.03, 0.04), malla(caja(0.205, 0.02, 0.06, 0.002), M(lima, 0.5), 0, 0.106, 0.04)); break;
    case 'regla': add(malla(caja(0.04, 0.3, 0.006, 0.002), M(lima, 0.5), 0, 0.12, 0)); break;
    case 'cronometro': add(malla(cil(0.05, 0.05, 0.02, 24), metal, 0, 0.06, 0).rotateX(Math.PI / 2), malla(G('cara', () => new THREE.CircleGeometry(0.043, 24)), claro, 0, 0.06, 0.011), malla(caja(0.004, 0.035, 0.002), M('#c62f2f'), 0, 0.075, 0.013), malla(cil(0.01, 0.01, 0.02), metal, 0, 0.12, 0)); break;
    case 'engranaje': { const t = malla(G('eng', () => new THREE.TorusGeometry(0.05, 0.018, 8, 8)), M(lima, 0.4, 0.5), 0, 0.08, 0); add(t, malla(cil(0.02, 0.02, 0.03), metal, 0, 0.08, 0).rotateX(Math.PI / 2)); break; }
    case 'marco': add(malla(caja(0.2, 0.16, 0.012, 0.004), negro, 0, 0.1, 0), malla(G('pm', () => new THREE.PlaneGeometry(0.17, 0.13)), M('#ffffff', 0.5, 0, { emissive: new THREE.Color(lima), emissiveIntensity: 0.55 }), 0, 0.1, 0.007)); break;
    case 'portapapeles': add(malla(caja(0.17, 0.23, 0.01, 0.004), M('#6b5236', 0.8), 0, 0.11, 0), malla(G('pp', () => new THREE.PlaneGeometry(0.14, 0.18)), claro, 0, 0.1, 0.006), malla(caja(0.06, 0.02, 0.015), metal, 0, 0.215, 0.004)); break;
    default: add(malla(caja(0.17, 0.23, 0.012, 0.01), negro, 0, 0.11, 0), malla(G('pta', () => new THREE.PlaneGeometry(0.15, 0.2)), brillo, 0, 0.11, 0.007));
  }
  return g;
}

export class Personaje {
  /** a = { id, nombre, genero, dep, ropa, herr, tono, idx } */
  constructor(a, { lima = '#9df626' } = {}) {
    this.a = a;
    this.estado = 'libre';
    this.fase = (a.idx || 0) * 1.37;
    this.celebrando = 0;
    this.camina = 0;
    const i = a.idx || 0;
    const piel = PIELES[(i * 3) % PIELES.length];
    const pelo = PELOS[(i * 5 + 1) % PELOS.length];
    const tono = a.tono;
    const tela = { bumpMap: relieve('tela'), bumpScale: 1.2 };
    const ropa = M(tono, 0.88, 0, tela);
    const ropaO = M(mez(tono, '#000000', 0.35), 0.85, 0, tela);
    const camisa = M('#ecebe5', 0.8, 0, tela);
    const mPiel = new THREE.MeshPhysicalMaterial({ color: piel, roughness: 0.55, sheen: 0.35, sheenColor: new THREE.Color(mez(piel, '#ff9a7a', 0.4)), sheenRoughness: 0.6 });
    const mPelo = M(pelo, 0.5, 0, { bumpMap: relieve('pelo'), bumpScale: 2.5 });
    const pant = M(PANTALON[i % PANTALON.length], 0.9, 0, tela);
    const zap = M('#141416', 0.5, 0.1);
    const mujer = a.genero === 'mujer';
    const ancho = mujer ? 0.92 : 1.05;
    this.root = new THREE.Group();
    this.root.name = a.id;
    const cad = (this.cadera = new THREE.Group());
    cad.position.y = 0.92;
    this.root.add(cad);
    // piernas
    this.piernas = [-1, 1].map((s) => {
      const p = new THREE.Group();
      p.position.set(0.085 * s * ancho, 0, 0);
      p.add(malla(capsula(0.068, 0.36), pant, 0, -0.22, 0));
      const r = new THREE.Group();
      r.position.y = -0.45;
      r.add(malla(capsula(0.056, 0.34), pant, 0, -0.2, 0));
      r.add(malla(caja(0.1, 0.07, 0.22, 0.03), zap, 0, -0.43, 0.04));
      p.add(r);
      p.rodilla = r;
      cad.add(p);
      return p;
    });
    cad.add(malla(caja(0.3 * ancho, 0.14, 0.18, 0.06), pant, 0, 0.02, 0));
    // torso
    const tor = (this.torso = new THREE.Group());
    tor.position.y = 0.05;
    cad.add(tor);
    const cuerpo = malla(capsula(0.16, 0.26), ['delantal', 'camisa', 'chaleco'].includes(a.ropa) ? camisa : ropa, 0, 0.27, 0);
    cuerpo.scale.set(1.08 * ancho, 1, 0.68);
    tor.add(cuerpo);
    this.detalles(a.ropa, tor, { ropa, ropaO, camisa, tono, lima, ancho, mujer });
    // cuello y cabeza
    tor.add(malla(cil(0.045, 0.05, 0.1), mPiel, 0, 0.56, 0));
    const cab = (this.cabeza = new THREE.Group());
    cab.position.y = 0.6;
    tor.add(cab);
    const craneo = malla(esfera(0.112, 28), mPiel, 0, 0.11, 0.005);
    craneo.scale.set(0.9, 1.08, 0.98);
    cab.add(craneo);
    const menton = malla(esfera(0.07), mPiel, 0, 0.05, 0.03);
    menton.scale.set(1.05, 0.8, 1);
    cab.add(menton);
    [-1, 1].forEach((s) => { const o = malla(esfera(0.024, 12), mPiel, 0.098 * s, 0.105, -0.005); o.scale.set(0.45, 1, 0.8); cab.add(o); });
    const nariz = malla(esfera(0.018, 10), M(mez(piel, '#000000', 0.06), 0.6), 0, 0.1, 0.108);
    nariz.scale.set(0.8, 1.2, 1);
    cab.add(nariz);
    // ojos con blanco, iris y brillo; párpado de piel encima; boca
    const blanco = M('#f1efe9', 0.3), iris = M(['#3b2a1e', '#2a3a2a', '#1d2a3a', '#4a3320'][i % 4], 0.2), brillo = M('#ffffff', 0.1, 0, { emissive: new THREE.Color('#ffffff'), emissiveIntensity: 0.6 });
    [-1, 1].forEach((s) => {
      const o = malla(esfera(0.017, 14), blanco, 0.036 * s, 0.124, 0.088); o.scale.set(1.1, 0.7, 0.55); cab.add(o);
      cab.add(malla(esfera(0.0095, 12), iris, 0.036 * s, 0.124, 0.096), malla(esfera(0.003, 6), brillo, 0.036 * s + 0.003, 0.128, 0.1045));
      const p = malla(G('parpado', () => new THREE.SphereGeometry(0.019, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.42)), mPiel, 0.036 * s, 0.127, 0.087); p.scale.set(1.1, 0.75, 0.62); cab.add(p);
    });
    const boca = malla(capsula(0.008, 0.03), M(mez(piel, '#7a2f2f', 0.35), 0.55), 0, 0.055, 0.1);
    boca.rotation.z = Math.PI / 2; boca.scale.set(1, 1, 0.6); cab.add(boca);
    const ceja = M(mez(pelo, '#000000', 0.2), 0.8);
    cab.add(malla(caja(0.04, 0.008, 0.01, 0.003), ceja, -0.038, 0.152, 0.098), malla(caja(0.04, 0.008, 0.01, 0.003), ceja, 0.038, 0.152, 0.098));
    this.peinado(i, mujer, cab, mPelo);
    if (a.ropa === 'saco') this.auricular(cab, lima);
    // brazos
    const manga = a.ropa === 'polo' ? ropa : ['delantal', 'chaleco', 'camisa'].includes(a.ropa) ? camisa : ropa;
    const antebrazo = a.ropa === 'polo' ? mPiel : manga;
    this.brazos = [-1, 1].map((s) => {
      const h = new THREE.Group();
      h.position.set(0.215 * s * ancho, 0.47, 0);
      h.add(malla(capsula(0.052, 0.22), manga, 0, -0.14, 0));
      const c = new THREE.Group();
      c.position.y = -0.29;
      c.add(malla(capsula(0.046, 0.2), antebrazo, 0, -0.12, 0));
      const mano = malla(esfera(0.047, 14), mPiel, 0, -0.27, 0.005);
      mano.scale.set(0.85, 1.1, 0.7);
      c.add(mano);
      const pulgar = malla(capsula(0.014, 0.035), mPiel, -0.03 * s, -0.255, 0.03); pulgar.rotation.set(0.5, 0, 0.6 * s); c.add(pulgar);
      for (let k = 0; k < 3; k++) { const d = malla(capsula(0.011, 0.03), mPiel, (-0.018 + k * 0.018) * s, -0.315, 0.012); c.add(d); } // dedos
      h.add(c);
      h.codo = c;
      tor.add(h);
      return h;
    });
    // la herramienta en la mano derecha
    this.herr = herramienta(a.herr, lima);
    this.herr.position.set(0, -0.3, 0.05);
    this.herr.scale.setScalar(1.1);
    this.brazos[1].codo.add(this.herr);
    this.root.traverse((o) => { if (o.isMesh) o.userData.agente = a.id; });
  }

  detalles(ropa, tor, { ropa: mR, ropaO, camisa, tono, lima, ancho, mujer }) {
    const add = (...o) => o.forEach((x) => tor.add(x));
    const frente = 0.112;
    switch (ropa) {
      case 'chaqueta': { // chaqueta de rodaje: cuello alto, cierre y parche lima
        add(malla(cil(0.075, 0.09, 0.07), mR, 0, 0.52, 0), malla(caja(0.012, 0.36, 0.01), M('#d9d9d4', 0.4, 0.6), 0, 0.28, frente), malla(caja(0.07, 0.035, 0.01, 0.003), M(lima, 0.5, 0, { emissive: new THREE.Color(lima), emissiveIntensity: 0.25 }), -0.09 * ancho, 0.38, frente - 0.004));
        add(malla(caja(0.33 * ancho, 0.05, 0.22, 0.02), ropaO, 0, 0.1, 0));
        break;
      }
      case 'delantal': { // delantal de taller de imagen
        const d = malla(caja(0.26 * ancho, 0.44, 0.02, 0.01), mR, 0, 0.22, frente + 0.005);
        add(d, malla(caja(0.1, 0.06, 0.012, 0.004), ropaO, 0, 0.18, frente + 0.018), malla(cil(0.006, 0.006, 0.2, 6), mR, -0.07, 0.48, 0.07).rotateZ(0.4), malla(cil(0.006, 0.006, 0.2, 6), mR, 0.07, 0.48, 0.07).rotateZ(-0.4));
        add(malla(cil(0.006, 0.01, 0.05), M(lima, 0.5), 0.08, 0.26, frente + 0.02));
        break;
      }
      case 'chaleco': { // chaleco de campo con bolsillos
        [-1, 1].forEach((s) => add(malla(caja(0.12 * ancho, 0.38, 0.03, 0.012), mR, 0.085 * s * ancho, 0.27, frente - 0.01), malla(caja(0.07, 0.06, 0.02, 0.006), ropaO, 0.09 * s * ancho, 0.2, frente + 0.01), malla(caja(0.06, 0.05, 0.02, 0.006), ropaO, 0.09 * s * ancho, 0.34, frente + 0.01)));
        add(malla(caja(0.36 * ancho, 0.38, 0.16, 0.04), mR, 0, 0.27, -0.03));
        break;
      }
      case 'buzo': { // buzo con capucha, bolsillo canguro y cordones
        add(malla(G('capucha', () => new THREE.TorusGeometry(0.1, 0.04, 10, 20, Math.PI * 1.3)), mR, 0, 0.52, -0.05).rotateX(Math.PI / 2).rotateZ(-Math.PI * 0.15 + Math.PI));
        add(malla(caja(0.2, 0.1, 0.02, 0.01), ropaO, 0, 0.14, frente));
        add(malla(cil(0.005, 0.005, 0.1, 6), M('#ecebe5'), -0.03, 0.44, frente + 0.004), malla(cil(0.005, 0.005, 0.1, 6), M('#ecebe5'), 0.03, 0.44, frente + 0.004));
        break;
      }
      case 'polo': {
        add(malla(G('cuello', () => new THREE.TorusGeometry(0.075, 0.018, 8, 20)), M(mez(tono, '#ffffff', 0.3), 0.8), 0, 0.51, 0.01).rotateX(Math.PI / 2));
        add(malla(caja(0.03, 0.08, 0.01, 0.004), ropaO, 0, 0.45, frente), malla(esfera(0.007, 8), M('#ecebe5'), 0, 0.47, frente + 0.006), malla(esfera(0.007, 8), M('#ecebe5'), 0, 0.43, frente + 0.006));
        break;
      }
      case 'camisa': { // camisa con chaleco y corbata
        add(malla(caja(0.3 * ancho, 0.34, 0.16, 0.05), mR, 0, 0.25, 0));
        add(malla(G('corbata', () => new THREE.ConeGeometry(0.025, 0.24, 4)), ropaO, 0, 0.34, frente + 0.004).rotateX(Math.PI));
        break;
      }
      case 'saco': { // saco de coordinación con solapas y camisa blanca
        add(malla(caja(0.07, 0.24, 0.01, 0.004), camisa, 0, 0.38, frente + 0.002));
        [-1, 1].forEach((s) => add(malla(caja(0.05, 0.2, 0.012, 0.004), ropaO, 0.05 * s, 0.4, frente + 0.006).rotateZ(-0.25 * s)));
        add(malla(esfera(0.009, 8), M(lima, 0.4), 0, 0.2, frente + 0.006));
        break;
      }
      default:
    }
    if (mujer) add(malla(caja(0.3 * ancho, 0.06, 0.16, 0.03), mR, 0, 0.08, 0));
  }

  peinado(i, mujer, cab, m) {
    const estilo = (i * 7 + (mujer ? 3 : 0)) % 6;
    const cap = (r, t) => G(`cap${r}${t}`, () => new THREE.SphereGeometry(r, 26, 16, 0, Math.PI * 2, 0, t));
    const c = malla(cap(0.122, mujer ? 1.7 : 1.35), m, 0, 0.118, -0.012);
    c.scale.set(0.96, 1.08, 1.04);
    c.rotation.x = -0.42;
    cab.add(c);
    if (mujer) {
      if (estilo % 3 === 0) { const b = malla(caja(0.2, 0.26, 0.06, 0.03), m, 0, 0.0, -0.075); cab.add(b); } // pelo largo
      else if (estilo % 3 === 1) { cab.add(malla(esfera(0.06), m, 0, 0.2, -0.09)); } // moño
      else { const b = malla(capsula(0.035, 0.14), m, 0, 0.0, -0.13); b.rotation.x = 0.3; cab.add(b, malla(esfera(0.03), m, 0, 0.13, -0.11)); } // coleta
    } else if (estilo % 3 === 1) {
      for (let k = 0; k < 9; k++) { const a2 = (k / 9) * Math.PI * 2; cab.add(malla(esfera(0.035, 10), m, Math.cos(a2) * 0.085, 0.2 + Math.sin(k) * 0.01, Math.sin(a2) * 0.075 - 0.01)); } // rizos
    } else if (estilo % 3 === 2) { // corte alto con volumen arriba
      const t = malla(esfera(0.1, 18), m, 0, 0.2, -0.005); t.scale.set(0.92, 0.45, 0.95); cab.add(t);
    }
  }

  auricular(cab, lima) {
    const arco = malla(G('diadema', () => new THREE.TorusGeometry(0.125, 0.008, 6, 24, Math.PI)), M('#17171a', 0.4), 0, 0.12, 0);
    cab.add(arco);
    cab.add(malla(caja(0.03, 0.05, 0.05, 0.012), M('#17171a', 0.4), 0.118, 0.1, 0));
    const micro = malla(cil(0.004, 0.004, 0.11, 6), M('#17171a', 0.4), 0.09, 0.05, 0.06);
    micro.rotation.set(0.9, 0, 0.6);
    cab.add(micro, malla(esfera(0.012, 8), M(lima, 0.3, 0, { emissive: new THREE.Color(lima), emissiveIntensity: 1 }), 0.05, 0.03, 0.1));
  }

  celebrar() { this.celebrando = 2.6; }

  /** t en segundos, dt paso. */
  update(t, dt) {
    const T = t + this.fase;
    const e = this.estado;
    const b = this.brazos, p = this.piernas;
    const trab = e === 'trabajando';
    const camina = e === 'revisando';
    // por defecto: quieto
    let caderaY = 0.92 + Math.sin(T * 1.6) * 0.004;
    let torsoX = Math.sin(T * 1.6) * 0.015, torsoY = 0;
    let cabY = Math.sin(T * 0.37) * 0.35 * (trab ? 0.2 : 1), cabX = 0;
    let hI = [0.05, 0, 0.08], hD = [0.05, 0, -0.08], cI = -0.15, cD = -0.15, pI = 0, pD = 0, rI = 0, rD = 0;
    let x = 0;
    if (trab) {
      torsoX = 0.12 + Math.sin(T * 2.1) * 0.02;
      cabX = 0.18 + Math.sin(T * 1.3) * 0.06;
      const tec = Math.sin(T * 11) * 0.12, tec2 = Math.sin(T * 9 + 1) * 0.12;
      hI = [-0.9 + tec, 0, 0.18];
      hD = [-1.0 + tec2, 0, -0.18];
      cI = -0.9; cD = -0.75;
      caderaY = 0.92 + Math.abs(Math.sin(T * 1.1)) * 0.004;
      if (Math.sin(T * 0.23) > 0.92) { cabY = 0.5; } // mira al compañero
    } else if (camina) {
      // camina entre su puesto y el de al lado, revisando con la herramienta en alto
      const ciclo = (Math.sin(T * 0.45) + 1) / 2;
      x = (ciclo - 0.5) * 1.1;
      const v = Math.cos(T * 0.45);
      const paso = Math.sin(T * 6.5) * Math.min(1, Math.abs(v) * 2);
      pI = paso * 0.5; pD = -paso * 0.5;
      rI = Math.max(0, -paso) * 0.7; rD = Math.max(0, paso) * 0.7;
      hI = [-paso * 0.4, 0, 0.1];
      hD = [-1.2, 0, -0.2]; cD = -0.6;
      caderaY = 0.92 + Math.abs(Math.sin(T * 6.5)) * 0.018;
      this.root.children[0].rotation.y = v > 0 ? Math.PI / 2.4 : -Math.PI / 2.4;
      cabX = 0.1;
    } else if (e === 'necesita' || e === 'error') {
      hI = [0.1, 0, 0.6]; hD = [0.1, 0, -0.6]; cI = -1.6; cD = -1.6; // manos en la cintura
      cabY = Math.sin(T * 0.9) * 0.25;
    } else if (e === 'pronto') {
      torsoX = 0.05; cabX = 0.25;
    }
    if (!camina) this.root.children[0].rotation.y *= 0.9;
    if (this.celebrando > 0) {
      this.celebrando -= dt;
      const k = Math.min(1, this.celebrando, 2.6 - this.celebrando + 0.001) ;
      const salto = Math.abs(Math.sin(T * 7)) * 0.12 * k;
      caderaY += salto;
      hI = [-2.7 * k + hI[0] * (1 - k), 0, 0.3 * k]; hD = [-2.7 * k + hD[0] * (1 - k), 0, -0.3 * k];
      cI = -0.2; cD = -0.2; cabX = -0.25 * k;
      this.root.children[0].rotation.y = Math.sin(T * 3) * 0.3 * k;
    }
    this.cadera.position.y = caderaY;
    this.cadera.position.x = x;
    this.torso.rotation.set(torsoX, torsoY, 0);
    this.cabeza.rotation.set(cabX, cabY, 0);
    b[0].rotation.set(...hI); b[1].rotation.set(...hD);
    b[0].codo.rotation.x = cI; b[1].codo.rotation.x = cD;
    p[0].rotation.x = pI; p[1].rotation.x = pD;
    p[0].rodilla.rotation.x = rI; p[1].rodilla.rotation.x = rD;
  }
}
