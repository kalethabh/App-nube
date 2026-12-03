// La torre 3D: un piso por departamento y el lobby abajo, con su ascensor por fuera. Dos variantes:
//   'vidrio'     torre moderna de vidrio, acero oscuro y losas claras, con una línea de luz lima en cada losa
//   'industrial' torre de concreto a la vista, vigas, ladrillo oscuro y tubos de neón lima, ascensor de jaula de acero
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

export const W = 14, D = 8, H = 3.6, HL = 4.4; // ancho, fondo, alto de piso, alto del lobby
export const yDe = (k) => (k === 0 ? 0 : HL + (k - 1) * H); // k: 0 lobby, 1 video … 7 coordinación
export const ASC = { x: W / 2 + 1.5, z: -1.2, w: 2.2 };

function lienzo(w, h, dibujar) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const x = c.getContext('2d');
  dibujar(x, w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return { c, x, t };
}
function ruido(x, w, h, base, var_, n = 9000, tam = 2) {
  x.fillStyle = base; x.fillRect(0, 0, w, h);
  for (let i = 0; i < n; i++) { const v = (Math.random() - 0.5) * var_; x.fillStyle = `rgba(${v > 0 ? 255 : 0},${v > 0 ? 255 : 0},${v > 0 ? 255 : 0},${Math.abs(v)})`; x.fillRect(Math.random() * w, Math.random() * h, tam, tam); }
}
const texConcreto = (claro) => { const { t } = lienzo(512, 512, (x, w, h) => { ruido(x, w, h, claro ? '#bdbab3' : '#6f6d69', 0.14, 26000, 2); for (let i = 0; i < 14; i++) { x.strokeStyle = 'rgba(0,0,0,.06)'; x.beginPath(); x.moveTo(Math.random() * w, 0); x.lineTo(Math.random() * w, h); x.stroke(); } x.strokeStyle = 'rgba(0,0,0,.12)'; for (let i = 0; i <= 4; i++) { x.strokeRect(0, (i * h) / 4, w, 0.5); } [64, 192, 320, 448].forEach((cx) => [64, 192, 320, 448].forEach((cy) => { x.fillStyle = 'rgba(0,0,0,.18)'; x.beginPath(); x.arc(cx, cy, 3, 0, 7); x.fill(); })); }); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; };
const texLadrillo = (claro) => { const { t } = lienzo(512, 512, (x, w, h) => { ruido(x, w, h, claro ? '#8a7c70' : '#2a2422', 0.1, 9000); const fh = 32, fw = 96; for (let r = 0; r < h / fh; r++) for (let c = -1; c < w / fw + 1; c++) { const ox = (r % 2) * fw / 2; const v = Math.random() * 0.12; x.fillStyle = claro ? `rgba(120,70,50,${0.25 + v})` : `rgba(90,45,35,${0.35 + v})`; x.fillRect(c * fw + ox + 3, r * fh + 3, fw - 6, fh - 6); } }); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; };
const texPiso = (claro, variante) => { const { t } = lienzo(512, 512, (x, w, h) => { if (variante === 'vidrio') { x.fillStyle = claro ? '#cdc9c0' : '#26262a'; x.fillRect(0, 0, w, h); x.strokeStyle = claro ? 'rgba(0,0,0,.08)' : 'rgba(255,255,255,.05)'; for (let i = 0; i <= 8; i++) { x.beginPath(); x.moveTo(0, (i * h) / 8); x.lineTo(w, (i * h) / 8); x.stroke(); } for (let i = 0; i <= 4; i++) { x.beginPath(); x.moveTo((i * w) / 4, 0); x.lineTo((i * w) / 4, h); x.stroke(); } } else ruido(x, w, h, claro ? '#a9a6a0' : '#3a3936', 0.12, 20000, 3); }); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(3, 2); return t; };

export function texVentanas(claro) {
  const { t } = lienzo(256, 512, (x, w, h) => { x.fillStyle = claro ? '#b4b9c0' : '#0b0c0f'; x.fillRect(0, 0, w, h); for (let r = 0; r < 32; r++) for (let c = 0; c < 8; c++) { const on = Math.random(); x.fillStyle = claro ? (on > 0.7 ? '#e9eef2' : '#8d949c') : on > 0.62 ? (Math.random() > 0.5 ? '#f3d9a0' : '#c9d6e8') : '#15161a'; x.globalAlpha = claro ? 1 : 0.35 + Math.random() * 0.65; x.fillRect(c * 32 + 6, r * 16 + 4, 20, 9); } x.globalAlpha = 1; });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

/** Arma la torre. pisos = modelo de datos (aEscena().pisos), de arriba abajo. */
export function construirTorre({ variante, claro, calidad, pisos, lima = '#9df626' }) {
  const ind = variante === 'industrial';
  const raiz = new THREE.Group();
  const sombras = calidad !== 'baja';
  const malla = (g, m, x = 0, y = 0, z = 0, cast = sombras) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = cast; o.receiveShadow = sombras; raiz.add(o); return o; };
  const concreto = new THREE.MeshStandardMaterial({ color: ind ? (claro ? '#d6d3cc' : '#bdbab3') : claro ? '#2d2e32' : '#d8d6cf', map: ind ? texConcreto(claro) : null, roughness: ind ? 0.92 : 0.6, metalness: 0 });
  const acero = new THREE.MeshStandardMaterial({ color: ind ? '#3a3c40' : '#22252b', roughness: ind ? 0.55 : 0.3, metalness: 0.85 });
  const vidrio = new THREE.MeshPhysicalMaterial({ color: claro ? '#8fb3c0' : '#5f8a9a', roughness: 0.04, metalness: 0.1, transparent: true, opacity: claro ? 0.14 : 0.22, envMapIntensity: claro ? 0.45 : 1.6, clearcoat: 1, side: THREE.DoubleSide, depthWrite: false });
  const neon = new THREE.MeshStandardMaterial({ color: lima, emissive: new THREE.Color(lima), emissiveIntensity: ind ? 1.2 : 0.9, roughness: 0.4 });
  const pisoMat = new THREE.MeshStandardMaterial({ map: texPiso(claro, variante), roughness: ind ? 0.75 : 0.28, metalness: ind ? 0 : 0.05 });
  const luzTecho = new THREE.MeshStandardMaterial({ color: '#ffffff', emissive: new THREE.Color(ind ? '#ffe2b0' : '#f4f6ff'), emissiveIntensity: claro ? 0.45 : 0.5 });
  const ladrillo = ind ? new THREE.MeshStandardMaterial({ map: texLadrillo(claro), roughness: 0.95 }) : null;
  const niveles = [{ id: 'lobby', n: 0 }, ...[...pisos].reverse()];
  const salida = { raiz, pisos: [], muros: [], ascensor: null, alto: 0, neon, materiales: { vidrio, concreto } };
  const box = (w, h, d, r = 0.02) => new RoundedBoxGeometry(w, h, d, 2, r);

  niveles.forEach((p, k) => {
    const y = yDe(k);
    const alto = k === 0 ? HL : H;
    const g = new THREE.Group();
    g.position.y = y;
    raiz.add(g);
    const tono = new THREE.Color(p.tono || '#8a8a8a');
    const info = { id: p.id, k, y, alto, grupo: g, puestos: [], muros: [] };
    // losa (y vigas en la industrial)
    malla(box(W + 0.4, 0.32, D + 0.4, 0.03), concreto, 0, y - 0.16, 0);
    if (ind && k > 0) for (let i = -2; i <= 2; i++) malla(box(0.35, 0.4, D, 0.02), concreto, i * 3.2, y - 0.5, 0);
    // el suelo del piso
    const suelo = new THREE.Mesh(new THREE.PlaneGeometry(W, D), pisoMat);
    suelo.rotation.x = -Math.PI / 2; suelo.position.set(0, 0.005, 0); suelo.receiveShadow = sombras;
    g.add(suelo);
    // borde de luz: lima en la vidrio (fina), tubo de neón en la industrial; y la franja roja del pulso
    if (k > 0) {
      const borde = new THREE.Mesh(ind ? new THREE.CylinderGeometry(0.045, 0.045, W + 0.4, 10) : new THREE.BoxGeometry(W + 0.42, 0.035, 0.035), neon);
      if (ind) borde.rotation.z = Math.PI / 2;
      borde.position.set(0, -0.02, D / 2 + 0.22);
      g.add(borde);
    }
    const pulsoMat = new THREE.MeshStandardMaterial({ color: '#ff3b3b', emissive: new THREE.Color('#ff2a2a'), emissiveIntensity: 0, transparent: true, opacity: 0 });
    const pulso = new THREE.Mesh(new THREE.BoxGeometry(W + 0.5, 0.12, 0.08), pulsoMat);
    pulso.position.set(0, alto - 0.1, D / 2 + 0.24);
    g.add(pulso);
    const pulso2 = pulso.clone(); pulso2.position.y = 0.1; g.add(pulso2);
    info.pulso = { mat: pulsoMat, luz: null };
    if (calidad === 'alta') { const l = new THREE.PointLight('#ff2a2a', 0, 9, 2); l.position.set(0, alto / 2, D / 2 - 0.5); g.add(l); info.pulso.luz = l; }
    // muro del fondo (siempre) con el panel del tono del piso
    const fondoMat = ind ? ladrillo : new THREE.MeshStandardMaterial({ color: claro ? '#e9e6df' : '#1b1c20', roughness: 0.8 });
    const fondo = new THREE.Mesh(new THREE.BoxGeometry(W, alto, 0.15), fondoMat);
    fondo.position.set(0, alto / 2, -D / 2); fondo.receiveShadow = sombras; g.add(fondo);
    const panel = new THREE.Mesh(new THREE.BoxGeometry(W * 0.62, alto * 0.18, 0.05), new THREE.MeshStandardMaterial({ color: tono, roughness: 0.6, emissive: tono, emissiveIntensity: claro ? 0.05 : 0.18 }));
    panel.position.set(-W * 0.1, alto * 0.82, -D / 2 + 0.1); g.add(panel);
    // luces del techo
    if (k > 0) for (let i = -1; i <= 1; i++) { const l = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.05, 0.35), luzTecho); l.position.set(i * 4.3, alto - 0.05, 0.4); g.add(l); }
    if (calidad !== 'baja' && !claro) { const l = new THREE.PointLight(ind ? '#ffd9a8' : '#e8eeff', 6, 12, 1.6); l.position.set(0, alto - 0.6, 1); g.add(l); }
    // muros que se cortan según por dónde mire la cámara: izquierdo, derecho y de adelante
    const lados = [
      { n: new THREE.Vector3(-1, 0, 0), pos: [-W / 2, alto / 2, 0], tam: [0.12, alto, D] },
      { n: new THREE.Vector3(1, 0, 0), pos: [W / 2, alto / 2, 0], tam: [0.12, alto, D] },
      { n: new THREE.Vector3(0, 0, 1), pos: [0, alto / 2, D / 2], tam: [W, alto, 0.12] },
    ];
    lados.forEach((l) => {
      const m = new THREE.Group();
      m.position.set(...l.pos);
      if (ind) {
        // industrial: ventanales de fábrica (marco de acero con muchos vidrios)
        const v = new THREE.Mesh(new THREE.BoxGeometry(...l.tam), vidrio); m.add(v);
        const nX = l.n.x !== 0 ? Math.round(D / 1.0) : Math.round(W / 1.0);
        for (let i = 0; i <= nX; i++) { const mul = new THREE.Mesh(new THREE.BoxGeometry(l.n.x !== 0 ? 0.08 : 0.06, alto, l.n.x !== 0 ? 0.06 : 0.08), acero); if (l.n.x !== 0) mul.position.z = -D / 2 + (i * D) / nX; else mul.position.x = -W / 2 + (i * W) / nX; m.add(mul); }
        for (let j = 1; j < 4; j++) { const tr = new THREE.Mesh(new THREE.BoxGeometry(l.n.x !== 0 ? 0.08 : W, 0.06, l.n.x !== 0 ? D : 0.08), acero); tr.position.y = -alto / 2 + (j * alto) / 4; m.add(tr); }
      } else {
        const v = new THREE.Mesh(new THREE.BoxGeometry(...l.tam), vidrio); m.add(v);
        const nX = l.n.x !== 0 ? 3 : 6;
        for (let i = 0; i <= nX; i++) { const mul = new THREE.Mesh(new THREE.BoxGeometry(l.n.x !== 0 ? 0.06 : 0.05, alto, l.n.x !== 0 ? 0.05 : 0.06), acero); if (l.n.x !== 0) mul.position.z = -D / 2 + (i * D) / nX; else mul.position.x = -W / 2 + (i * W) / nX; m.add(mul); }
      }
      m.userData.normal = l.n;
      g.add(m);
      info.muros.push(m);
      salida.muros.push(m);
    });
    // columnas
    const col = ind ? 0.55 : 0.22;
    [[-W / 2, -D / 2], [W / 2, -D / 2], [-W / 2, D / 2], [W / 2, D / 2], ...(ind ? [[0, D / 2], [0, -D / 2]] : [])].forEach(([cx, cz]) => malla(box(col, alto, col, 0.02), ind ? concreto : acero, cx, y + alto / 2, cz));
    if (ind && k > 0) { const vn = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, alto - 0.4, 8), neon); vn.position.set(-W / 2 - 0.32, alto / 2, D / 2 + 0.32); g.add(vn); }
    salida.pisos.push(info);
  });
  // azotea
  const yT = yDe(niveles.length);
  malla(box(W + 0.4, 0.4, D + 0.4, 0.03), concreto, 0, yT - 0.2, 0);
  if (ind) {
    malla(new THREE.CylinderGeometry(1.1, 1.1, 2.2, 20), new THREE.MeshStandardMaterial({ color: '#6b5a48', roughness: 0.8, metalness: 0.3 }), 3.5, yT + 1.4, -1.5);
    for (const [px, pz] of [[2.7, -2.3], [4.3, -2.3], [2.7, -0.7], [4.3, -0.7]]) malla(new THREE.CylinderGeometry(0.06, 0.06, 0.8, 6), acero, px, yT + 0.4, pz);
  } else {
    malla(box(W * 0.6, 1.2, D * 0.6, 0.03), new THREE.MeshPhysicalMaterial({ color: '#7fa6b4', roughness: 0.05, metalness: 0.3, transparent: true, opacity: 0.45, envMapIntensity: 2 }), -1, yT + 0.6, -0.5);
    const linea = new THREE.Mesh(new THREE.BoxGeometry(W * 0.6 + 0.02, 0.04, 0.04), neon); linea.position.set(-1, yT + 1.22, D * 0.3 - 0.5 + 0.02); raiz.add(linea);
  }
  malla(new THREE.CylinderGeometry(0.06, 0.09, 5, 8), acero, W / 2 - 1.2, yT + 2.5, -D / 2 + 1);
  const baliza = new THREE.Mesh(new THREE.SphereGeometry(0.16, 16, 12), neon); baliza.position.set(W / 2 - 1.2, yT + 5.1, -D / 2 + 1); raiz.add(baliza);
  salida.baliza = baliza;
  // letrero KADS en la azotea (neón en la industrial, caja de luz en la vidrio)
  const { t: tK } = lienzo(1024, 256, (x, w, h) => { x.clearRect(0, 0, w, h); x.font = '800 190px "Bricolage Grotesque", sans-serif'; x.textBaseline = 'middle'; x.textAlign = 'center'; if (ind) { x.fillStyle = 'rgba(10,10,11,.92)'; x.fillRect(40, 20, w - 80, h - 40); x.shadowColor = lima; x.shadowBlur = 30; x.strokeStyle = lima; x.lineWidth = 12; x.strokeText('KADS', w / 2, h / 2 + 8); } else { x.fillStyle = '#0a0a0b'; x.fillRect(0, 0, w, h); x.fillStyle = lima; x.fillText('KADS', w / 2, h / 2 + 8); } });
  const letrero = new THREE.Mesh(new THREE.PlaneGeometry(5.2, 1.3), new THREE.MeshStandardMaterial({ map: tK, emissiveMap: tK, emissive: new THREE.Color(ind ? lima : '#ffffff'), emissiveIntensity: ind ? 2.2 : 0.9, transparent: false, side: THREE.DoubleSide }));
  letrero.position.set(-3.2, yT + (ind ? 1.1 : 1.95), D / 2 - 0.6);
  raiz.add(letrero);
  if (ind) for (const px of [-5.2, -1.2]) malla(new THREE.CylinderGeometry(0.04, 0.04, 1.2, 6), acero, px, yT + 0.5, D / 2 - 0.7);
  // ascensor por fuera, a la derecha
  const altoA = yT + 0.4;
  const asc = new THREE.Group();
  asc.position.set(ASC.x, 0, ASC.z);
  raiz.add(asc);
  if (ind) {
    for (const [ex, ez] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { const c = new THREE.Mesh(new THREE.BoxGeometry(0.14, altoA, 0.14), acero); c.position.set((ex * ASC.w) / 2, altoA / 2, (ez * ASC.w) / 2); c.castShadow = sombras; asc.add(c); }
    for (let yy = 0; yy < altoA; yy += 1.8) for (const [rx, rz, ry] of [[0, ASC.w / 2, 0], [0, -ASC.w / 2, 0], [ASC.w / 2, 0, Math.PI / 2]]) { const tr = new THREE.Mesh(new THREE.BoxGeometry(ASC.w * 1.4, 0.07, 0.07), acero); tr.position.set(rx, yy + 0.9, rz); tr.rotation.set(0, ry, ((yy / 1.8) % 2 ? 1 : -1) * 0.68); asc.add(tr); }
    const ray = lienzo(256, 32, (x, w, h) => { for (let i = 0; i < w / 16 + 2; i++) { x.fillStyle = i % 2 ? '#0a0a0b' : '#f5c451'; x.beginPath(); x.moveTo(i * 16 - 16, h); x.lineTo(i * 16, 0); x.lineTo(i * 16 + 16, 0); x.lineTo(i * 16, h); x.fill(); } });
    const base = new THREE.Mesh(new THREE.BoxGeometry(ASC.w + 0.4, 0.25, ASC.w + 0.4), new THREE.MeshStandardMaterial({ map: ray.t, roughness: 0.7 })); base.position.y = 0.12; asc.add(base);
  } else {
    const tubo = new THREE.Mesh(new THREE.BoxGeometry(ASC.w, altoA, ASC.w), new THREE.MeshPhysicalMaterial({ color: claro ? '#9fc0cc' : '#6d97a6', roughness: 0.03, transparent: true, opacity: claro ? 0.12 : 0.16, envMapIntensity: claro ? 0.5 : 2, side: THREE.DoubleSide, depthWrite: false }));
    tubo.position.y = altoA / 2; asc.add(tubo);
    for (const [ex, ez] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { const c = new THREE.Mesh(new THREE.BoxGeometry(0.07, altoA, 0.07), acero); c.position.set((ex * ASC.w) / 2, altoA / 2, (ez * ASC.w) / 2); asc.add(c); }
  }
  // puente a cada piso
  niveles.forEach((_, k) => malla(new THREE.BoxGeometry(1.5, 0.12, 1.6), acero, W / 2 + 0.6, yDe(k) + 0.02, ASC.z));
  // cables
  for (const cx of [-0.25, 0.25]) { const c = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, altoA, 4), acero); c.position.set(cx, altoA / 2, 0); asc.add(c); }
  // cabina
  const cab = new THREE.Group();
  const marco = new THREE.MeshStandardMaterial({ color: ind ? '#2a2c30' : '#d9d9d4', roughness: 0.3, metalness: 0.9 });
  const piso = new THREE.Mesh(new THREE.BoxGeometry(ASC.w - 0.25, 0.12, ASC.w - 0.25), marco); cab.add(piso);
  const techo = piso.clone(); techo.position.y = 2.6; cab.add(techo);
  for (const [ex, ez] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { const c = new THREE.Mesh(new THREE.BoxGeometry(0.06, 2.6, 0.06), marco); c.position.set(((ASC.w - 0.3) / 2) * ex, 1.3, ((ASC.w - 0.3) / 2) * ez); cab.add(c); }
  const fr = new THREE.Mesh(new THREE.BoxGeometry(ASC.w - 0.25, 0.04, 0.04), neon); fr.position.set(0, 2.55, (ASC.w - 0.3) / 2); cab.add(fr);
  asc.add(cab);
  salida.ascensor = { grupo: asc, cabina: cab, alto: altoA };
  salida.alto = yT + 5;
  return salida;
}

/** El mobiliario de cada piso: puestos con pantalla (por agente), pizarra, plantas; o la recepción del lobby. */
export function amoblar(info, piso, { claro, calidad, variante, lima }) {
  const ind = variante === 'industrial';
  const g = info.grupo;
  const sombras = calidad !== 'baja';
  const mesa = new THREE.MeshStandardMaterial({ color: ind ? '#5b4636' : claro ? '#f4f3ef' : '#2c2d31', roughness: ind ? 0.7 : 0.35, metalness: ind ? 0 : 0.2 });
  const pata = new THREE.MeshStandardMaterial({ color: '#1d1e22', roughness: 0.35, metalness: 0.8 });
  const planta = new THREE.MeshStandardMaterial({ color: '#3f6b3a', roughness: 0.8 });
  const maceta = new THREE.MeshStandardMaterial({ color: ind ? '#7a5a40' : '#e9e8e2', roughness: 0.7 });
  const add = (geo, m, x, y, z, ry = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.rotation.y = ry; o.castShadow = sombras; o.receiveShadow = sombras; g.add(o); return o; };
  const plantita = (x, z) => { add(new THREE.CylinderGeometry(0.22, 0.17, 0.4, 12), maceta, x, 0.2, z); for (let i = 0; i < 5; i++) add(new THREE.SphereGeometry(0.22 + Math.random() * 0.1, 10, 8), planta, x + (Math.random() - 0.5) * 0.3, 0.6 + Math.random() * 0.4, z + (Math.random() - 0.5) * 0.3); };
  if (info.id === 'lobby') {
    // recepción, puerta giratoria y la bandeja donde entran los encargos
    add(new RoundedBoxGeometry(4.2, 1.1, 1.0, 2, 0.04), mesa, -1.5, 0.55, -1.6);
    add(new THREE.BoxGeometry(4.22, 0.05, 1.02), new THREE.MeshStandardMaterial({ color: lima, emissive: new THREE.Color(lima), emissiveIntensity: 0.6 }), -1.5, 1.12, -1.6);
    const giro = add(new THREE.CylinderGeometry(1.1, 1.1, 2.6, 24, 1, true), new THREE.MeshPhysicalMaterial({ color: '#a9c9d4', transparent: true, opacity: 0.25, roughness: 0.05, side: THREE.DoubleSide, depthWrite: false }), -4.6, 1.3, 3.2);
    giro.castShadow = false;
    const aspa = add(new THREE.BoxGeometry(2.1, 2.5, 0.04), pata, -4.6, 1.3, 3.2);
    info.puerta = aspa;
    const bandeja = add(new THREE.CylinderGeometry(0.7, 0.8, 0.9, 6), pata, 3.6, 0.45, 0.6);
    add(new THREE.CylinderGeometry(0.72, 0.72, 0.04, 6), new THREE.MeshStandardMaterial({ color: lima, emissive: new THREE.Color(lima), emissiveIntensity: 0.8 }), 3.6, 0.92, 0.6);
    info.bandeja = new THREE.Vector3(3.6, 1.3, 0.6);
    plantita(-6.2, -3.2); plantita(6.2, -3.2);
    for (let i = 0; i < 3; i++) add(new RoundedBoxGeometry(1.6, 0.45, 0.7, 2, 0.08), new THREE.MeshStandardMaterial({ color: ind ? '#3a3330' : '#2c2d31', roughness: 0.9 }), 1 + i * 0, 0.22, 2.2 + i * 0.0).position.x = -0.5 + i * 1.8;
    return;
  }
  const ags = piso.agentes;
  const coord = info.id === 'coordinacion';
  if (coord) {
    // sala de mando: mesa larga y una pantalla grande
    add(new RoundedBoxGeometry(5.5, 0.08, 1.6, 2, 0.03), mesa, 0.5, 0.95, 0.2);
    for (const px of [-1.9, 2.9]) add(new THREE.BoxGeometry(0.08, 0.95, 1.4), pata, px, 0.47, 0.2);
    const pant = pantalla(6.4, 2.2, false, 1024);
    pant.mesh.position.set(0, 2.25, -D / 2 + 0.2);
    g.add(pant.mesh);
    info.puestos.push({ agente: ags[0]?.id, pos: new THREE.Vector3(-2.6, 0, 0.9), ry: 0.5, pantalla: pant });
    plantita(-6.2, -3.1); plantita(6.2, -3.1); plantita(6.2, 3.0);
    return;
  }
  const n = Math.max(1, ags.length);
  const paso = (W - 2.6) / n;
  ags.forEach((a, i) => {
    const x = -W / 2 + 1.5 + paso * (i + 0.5);
    const z = -1.7;
    // escritorio de pie
    add(new RoundedBoxGeometry(1.35, 0.06, 0.75, 2, 0.02), mesa, x, 1.02, z);
    add(new THREE.BoxGeometry(0.06, 1.0, 0.6), pata, x - 0.6, 0.5, z);
    add(new THREE.BoxGeometry(0.06, 1.0, 0.6), pata, x + 0.6, 0.5, z);
    // pantalla mirando a la cámara y al agente
    const pant = pantalla(1.05, 0.66);
    pant.mesh.position.set(x - 0.1, 1.5, z - 0.15);
    pant.mesh.rotation.y = 0.35;
    g.add(pant.mesh);
    add(new THREE.BoxGeometry(0.05, 0.35, 0.05), pata, x - 0.1, 1.2, z - 0.2);
    // teclado
    add(new THREE.BoxGeometry(0.45, 0.02, 0.15), pata, x - 0.05, 1.06, z + 0.15, 0.35);
    info.puestos.push({ agente: a.id, pos: new THREE.Vector3(x + 0.62, 0, z + 0.85), ry: -Math.PI / 2 - 0.55, pantalla: pant });
  });
  // pizarra del piso y plantas
  const piz = pantalla(3.2, 1.3, true);
  piz.mesh.position.set(W / 2 - 2.2, 2.35, -D / 2 + 0.12);
  g.add(piz.mesh);
  info.pizarra = piz;
  plantita(-W / 2 + 0.6, 3.2); plantita(W / 2 - 0.6, 3.2);
  if (ind) add(new THREE.CylinderGeometry(0.5, 0.5, 0.8, 16), new THREE.MeshStandardMaterial({ color: '#6b5a48', roughness: 0.8 }), -W / 2 + 0.8, 0.4, -3.2);
}

/** Una pantalla con su lienzo (se redibuja con los datos). */
export function pantalla(w, h, pizarra = false, ancho = 0) {
  const px = ancho || (pizarra ? 640 : 384);
  const c = document.createElement('canvas');
  c.width = px; c.height = Math.round((px * h) / w);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.MeshStandardMaterial({ map: t, emissiveMap: t, emissive: new THREE.Color('#ffffff'), emissiveIntensity: 0.15, roughness: 0.25, metalness: 0.1 });
  const g = new THREE.Group();
  const marco = new THREE.Mesh(new THREE.BoxGeometry(w + 0.06, h + 0.06, 0.04), new THREE.MeshStandardMaterial({ color: '#111114', roughness: 0.3, metalness: 0.6 }));
  marco.position.z = -0.025;
  const plano = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
  g.add(marco, plano);
  return { mesh: g, c, x: c.getContext('2d'), t, mat };
}
