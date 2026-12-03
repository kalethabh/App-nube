// Torre de bloques de la Oficina: todo hecho con código en Three.js, sin modelos ni imágenes
// generadas. Un piso por departamento, personajes de juguete con diseño propio de Kads,
// animaciones por código y el encargo que sube en el ascensor.
// ?grabar=1 deja la página quieta para grabar el video cuadro a cuadro (window.__cuadro).
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { SMAAPass } from 'three/addons/postprocessing/SMAAPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';

const PARAMS = new URLSearchParams(location.search);
const GRABAR = PARAMS.has('grabar');
const $ = (id) => document.getElementById(id);
const LIMA = '#9DF626';

// ================= datos (los del escenario de diseño de la torre) =================
const A = (id, nombre, rol, estado, tarea, rasgos) => ({ id, nombre, rol, estado, tarea, rasgos });
const PISOS = [ // de abajo arriba; el 0 es el lobby
  { id: 'lobby', nombre: 'Lobby', tono: '#8d8a83', agentes: [] },
  { id: 'video', nombre: 'Anuncios de video', tono: '#6487ad', agentes: [
    A('guion', 'Mateo', 'Guionista', 'trabajando', 'Escribe el guion del anuncio 3', { piel: '#c99a73', pelo: '#2b1d14', peinado: 'rizos', alto: 1.06, delgado: true, objeto: 'libreta' }),
    A('v-plan', 'Julián', 'Planificador', 'hecho', 'Máximo US$4,20', { piel: '#c08a5e', pelo: '#1d1612', peinado: 'corto', bigote: true, objeto: 'tablero' }),
    A('arte', 'Lucía', 'Directora de arte', 'hecho', '8 escenas listas', { piel: '#6b4129', pelo: '#121010', peinado: 'bob', mujer: true, objeto: 'caballete' }),
    A('video', 'Andrés', 'Productor de video', 'trabajando', 'Genera el clip 3 de 6', { piel: '#5e3a24', pelo: '#121010', peinado: 'rapado', barba: 'corta', objeto: 'camara' }),
    A('edicion', 'Camila', 'Editora', 'libre', 'Espera los clips', { piel: '#f0d2b6', pelo: '#b5532a', peinado: 'pixie', mujer: true, pecas: true, audifonos: true, objeto: 'claqueta' }),
    A('calidad', 'Tomás', 'Revisor de calidad', 'revisando', 'Revisa el clip 2', { piel: '#5e3a24', pelo: '#e8e4dc', peinado: 'calvo', barba: 'grande', gafas: true, ancho: 1.12, objeto: 'lupa' }),
  ] },
  { id: 'imagen', nombre: 'Anuncios de imagen', tono: '#a5707e', agentes: gente(['Daniela', 'Mariana', 'Samuel', 'Isabella', 'Martín', 'Paula'], 'mhhmhm', ['hecho', 'hecho', 'hecho', 'trabajando', 'revisando', 'libre']) },
  { id: 'investigacion', nombre: 'Investigación de mercado', tono: '#bb7a48', agentes: gente(['Sofía', 'Felipe', 'Laura', 'Nicolás', 'Gabriela'], 'mhmhm', ['hecho', 'trabajando', 'trabajando', 'libre', 'libre']) },
  { id: 'landing', nombre: 'Landing pages', tono: '#5490a6', agentes: gente(['Emilio', 'Valeria', 'Simón', 'Antonia', 'Lucas', 'Renata'], 'hmhmhm', ['trabajando', 'libre', 'libre', 'libre', 'libre', 'libre']) },
  { id: 'whatsapp', nombre: 'Embudos de WhatsApp', tono: '#679567', agentes: gente(['Carolina', 'Andrea', 'Sebastián', 'Emiliano', 'Juliana', 'Alejandro'], 'mmhhmh', ['hecho', 'trabajando', 'libre', 'libre', 'libre', 'libre']) },
  { id: 'analisis', nombre: 'Análisis y optimización', tono: '#8a80a8', agentes: gente(['Manuela', 'Santiago', 'Ricardo', 'Elena', 'Matías'], 'mhhmh', ['libre', 'libre', 'libre', 'libre', 'libre']) },
  { id: 'coordinacion', nombre: 'Coordinación', tono: '#b08a45', agentes: [A('coordinacion', 'Valentina', 'Coordinadora', 'trabajando', 'Repartiendo «Rodilla Plus»', { piel: '#d6a47c', pelo: '#3b2618', peinado: 'cola', mujer: true, objeto: 'tableta' })] },
];
function gente(nombres, generos, estados) {
  const pieles = ['#e7bf9c', '#b97f57', '#8a5636', '#f0d2b6', '#a46b45', '#d6a47c', '#6b4129'];
  const pelos = ['#1d1612', '#3b2618', '#6a4426', '#141414', '#8b5a2b', '#2a1d14', '#4a4a4a'];
  const hombre = ['corto', 'rapado', 'corto', 'rizos'], mujer = ['bob', 'cola', 'pixie', 'largo'];
  return nombres.map((n, i) => {
    const m = generos[i] === 'm', s = n.length * 7 + i * 3;
    return A(`g-${n}`, n, '', estados[i], '', { piel: pieles[s % 7], pelo: pelos[(s * 3) % 7], peinado: (m ? mujer : hombre)[s % 4], mujer: m, gafas: s % 5 === 0, barba: !m && s % 4 === 1 ? 'corta' : null });
  });
}
const ESTADO = { trabajando: 'trabajando', revisando: 'revisando', hecho: 'terminó', libre: 'libre' };
const cara = (id) => `caras/${id}.webp`;

// ================= renderizador, escena, luz =================
const lienzo = $('lienzo');
const render = new THREE.WebGLRenderer({ canvas: lienzo, antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: GRABAR });
render.outputColorSpace = THREE.SRGBColorSpace;
render.toneMapping = THREE.ACESFilmicToneMapping;
render.toneMappingExposure = 1.1;
render.shadowMap.enabled = true;
render.shadowMap.type = THREE.PCFSoftShadowMap;
const corte = new THREE.Plane(new THREE.Vector3(0, -1, 0), 1e6); // corta los pisos de arriba al entrar a uno
render.localClippingEnabled = true; // solo la torre se corta; el cielo y la ciudad no

const escena = new THREE.Scene();
escena.background = new THREE.Color('#0a0f1c');
escena.fog = new THREE.Fog('#141a2a', 170, 520);
const pmrem = new THREE.PMREMGenerator(render);
escena.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
escena.environmentIntensity = 0.45;

const camara = new THREE.PerspectiveCamera(36, 1, 0.5, 900);
const controles = new OrbitControls(camara, lienzo);
controles.enableDamping = true;
controles.dampingFactor = 0.08;
controles.enabled = !GRABAR;

const compositor = new EffectComposer(render);
compositor.addPass(new RenderPass(escena, camara));
const sombraAO = new GTAOPass(escena, camara, 512, 512); // sombras de contacto entre las piezas
sombraAO.updateGtaoMaterial({ radius: 1.6, distanceExponent: 1.6, thickness: 1.5, scale: 1.25, samples: 12 });
sombraAO.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 6, rings: 2, samples: 12 });
sombraAO.blendIntensity = 0.95;
sombraAO.normalMaterial.clippingPlanes = [corte]; // que los pisos escondidos no oscurezcan el piso abierto
compositor.addPass(sombraAO);
const brillo = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.6, 0.45, 0.96);
compositor.addPass(brillo);
compositor.addPass(new OutputPass());
const suavizado = new SMAAPass();
compositor.addPass(suavizado);
// acabado de cine: sombras frías, luces cálidas, algo de contraste, viñeta y grano fino
const acabado = new ShaderPass({
  uniforms: { tDiffuse: { value: null }, t: { value: 0 }, vineta: { value: 0.34 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform float t; uniform float vineta; varying vec2 vUv;
    float azar(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233)) + t) * 43758.5453); }
    void main(){
      vec4 c = texture2D(tDiffuse, vUv); vec3 col = c.rgb;
      float l = dot(col, vec3(0.299, 0.587, 0.114));
      col = mix(col, col * vec3(0.9, 0.97, 1.1), (1.0 - l) * 0.4);
      col = mix(col, col * vec3(1.07, 1.0, 0.92), l * 0.3);
      col = (col - 0.5) * 1.07 + 0.5;
      vec2 d = vUv - 0.5; col *= 1.0 - dot(d, d) * vineta * 2.4;
      col += (azar(vUv * 900.0) - 0.5) * 0.016;
      gl_FragColor = vec4(clamp(col, 0.0, 1.0), c.a);
    }`,
});
compositor.addPass(acabado);


escena.add(new THREE.HemisphereLight('#a9c2e6', '#1b140e', 0.75));
const luna = new THREE.DirectionalLight('#dbe7ff', 1.7);
luna.position.set(-60, 120, 70);
luna.castShadow = true;
luna.shadow.mapSize.set(3072, 3072);
luna.shadow.bias = -0.0005;
luna.shadow.normalBias = 0.04;
escena.add(luna, luna.target);
const lamparaPiso = new THREE.PointLight('#ffe2b8', 0, 60, 1.6); // luz cálida del piso al que entras
escena.add(lamparaPiso);
// cielo de noche con degradé, estrellas y luna (no se cortan al entrar a un piso)
{
  const cielo = new THREE.Mesh(new THREE.SphereGeometry(640, 32, 16), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    vertexShader: 'varying vec3 p; void main(){ p = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `varying vec3 p; void main(){ float h = clamp(p.y, -0.2, 1.0);
      vec3 alto = vec3(0.01, 0.016, 0.045), medio = vec3(0.045, 0.05, 0.13), horiz = vec3(0.2, 0.13, 0.22);
      vec3 c = mix(horiz, medio, smoothstep(-0.02, 0.2, h)); c = mix(c, alto, smoothstep(0.2, 0.8, h));
      gl_FragColor = vec4(c, 1.0); }`,
  }));
  cielo.renderOrder = -1; escena.add(cielo);
  const N = 1400, pos = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) { const a = Math.random() * Math.PI * 2, h = 0.12 + Math.random() ** 1.6 * 0.88, r = 600; pos[i * 3] = Math.cos(a) * Math.sqrt(1 - h * h) * r; pos[i * 3 + 1] = h * r; pos[i * 3 + 2] = Math.sin(a) * Math.sqrt(1 - h * h) * r; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  escena.add(new THREE.Points(g, new THREE.PointsMaterial({ color: '#cfd8ff', size: 1.6, sizeAttenuation: false, fog: false, transparent: true, opacity: 0.85, depthWrite: false })));
  const luna3 = new THREE.Mesh(new THREE.SphereGeometry(16, 24, 16), new THREE.MeshBasicMaterial({ color: '#fff3d6', toneMapped: false, fog: false }));
  luna3.position.set(-300, 230, -340); escena.add(luna3);
}


// ================= utilidades de bloques =================
// Todo lo quieto se arma como piezas con color por vértice y se funde en una sola malla.
const matPlast = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.3, metalness: 0.0, clippingPlanes: [corte], clipShadows: true });
const matBrilla = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false, clippingPlanes: [corte] });
const matVidrio = new THREE.MeshStandardMaterial({ color: '#a9cfe3', transparent: true, opacity: 0.16, roughness: 0.04, metalness: 0.4, depthWrite: false, envMapIntensity: 2.2, clippingPlanes: [corte] });
const COL = new THREE.Color();
function pintar(g, color) {
  g = g.index ? g.toNonIndexed() : g;
  COL.set(color);
  const n = g.attributes.position.count, c = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { c[i * 3] = COL.r; c[i * 3 + 1] = COL.g; c[i * 3 + 2] = COL.b; }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3));
  return g;
}
class Juego { // un montón de piezas que luego se funde
  constructor() { this.p = []; }
  pon(g, color, x = 0, y = 0, z = 0, ry = 0, rx = 0, rz = 0) {
    if (rx) g.rotateX(rx); if (rz) g.rotateZ(rz); if (ry) g.rotateY(ry);
    g.translate(x, y, z);
    this.p.push(pintar(g, color));
    return this;
  }
  caja(w, h, d, color, x, y, z, ry, rx, rz) { return this.pon(new THREE.BoxGeometry(w, h, d), color, x, y, z, ry, rx, rz); }
  bisel(w, h, d, color, x, y, z, ry, rx, rz) { return this.pon(new RoundedBoxGeometry(w, h, d, 1, Math.min(0.08, w / 4, h / 4, d / 4)), color, x, y, z, ry, rx, rz); } // pieza con borde redondeado
  suave(w, h, d, r, color, x, y, z, ry, rx, rz) { return this.pon(new RoundedBoxGeometry(w, h, d, 2, r), color, x, y, z, ry, rx, rz); }
  cil(rt, rb, h, color, x, y, z, seg = 10, ry, rx, rz) { return this.pon(new THREE.CylinderGeometry(rt, rb, h, seg), color, x, y, z, ry, rx, rz); }
  bola(r, color, x, y, z, seg = 10) { return this.pon(new THREE.SphereGeometry(r, seg, Math.max(6, seg - 2)), color, x, y, z); }
  boton(x, y, z, color) { return this.cil(0.3, 0.3, 0.22, color, x, y + 0.11, z, 10); } // el "estudio" encima de cada bloque
  fundir(mat = matPlast, sombra = true) {
    if (!this.p.length) return new THREE.Group();
    const m = new THREE.Mesh(mergeGeometries(this.p, false), mat);
    m.castShadow = sombra; m.receiveShadow = true;
    this.p = [];
    return m;
  }
}
const variar = (hex, k) => { const c = new THREE.Color(hex); const h = {}; c.getHSL(h); return c.setHSL(h.h, h.s, Math.min(1, Math.max(0, h.l * (1 + k)))).getStyle(); };
const vivo = (hex, k = 1) => { const c = new THREE.Color(hex); const h = {}; c.getHSL(h); return c.setHSL(h.h, Math.min(1, h.s * 2.1) * k, 0.48).getStyle(); }; // color de plástico de juguete
const apagar = (hex, s = 0.55, l = 0.92) => { const c = new THREE.Color(hex); const h = {}; c.getHSL(h); return c.setHSL(h.h, h.s * s, h.l * l).getStyle(); };
let semilla = 7;
const azar = () => ((semilla = (semilla * 16807) % 2147483647) / 2147483647);

// ================= el edificio =================
const ANCHO = 26, FONDO = 16, ALTO = 10, LOSA = 1; // un piso: 26 x 16 bloques, 10 de alto
const X0 = -ANCHO / 2, Z0 = -FONDO / 2;
const ASC = { x: ANCHO / 2 + 2.6, z: 3.2, w: 4.4, d: 4.6 }; // el ascensor va pegado al lado derecho
const torre = new THREE.Group();
escena.add(torre);
const brillos = new Juego(); // neón y pantallas: brillan solos
const vidrios = [];
const textosLetrero = [];

function losa(j, y) {
  j.caja(ANCHO + 0.6, LOSA, FONDO + 0.6, '#2a2d31', 0, y + LOSA / 2, 0);
  j.caja(ANCHO, 0.12, FONDO, '#d9d6cf', 0, y + LOSA + 0.06, 0); // piso de baldosa clara
  for (let x = X0 + 1; x < ANCHO / 2; x += 2) for (let z = Z0 + 1; z < FONDO / 2; z += 2) j.cil(0.3, 0.3, 0.18, '#d0cdc6', x, y + LOSA + 0.21, z, 10); // placa base con sus botones
  // neón lima en el borde de cada losa, de frente y a los lados
  brillos.caja(ANCHO + 0.7, 0.18, 0.18, LIMA, 0, y + LOSA - 0.12, FONDO / 2 + 0.34);
  brillos.caja(0.18, 0.18, FONDO + 0.7, LIMA, -ANCHO / 2 - 0.34, y + LOSA - 0.12, 0);
  brillos.caja(0.18, 0.18, FONDO + 0.7, LIMA, ANCHO / 2 + 0.34, y + LOSA - 0.12, 0);
}
function muroLadrillo(j, y, tono) {
  const filas = Math.round((ALTO - LOSA) / 1.2);
  for (let f = 0; f < filas; f++) {
    const off = f % 2 ? 1 : 0;
    for (let x = X0 - off; x < ANCHO / 2; x += 2) {
      const a = Math.max(x, X0), b = Math.min(x + 2, ANCHO / 2);
      if (b - a < 0.4) continue;
      j.bisel(b - a - 0.06, 1.14, 1, variar(tono, (azar() - 0.5) * 0.14), (a + b) / 2, y + LOSA + 0.6 + f * 1.2, Z0 - 0.5);
    }
  }
}
function ladoVidrio(j, y) {
  for (let z = Z0; z <= FONDO / 2; z += 4) j.caja(0.5, ALTO - LOSA, 0.5, '#23272c', X0 - 0.25, y + LOSA + (ALTO - LOSA) / 2, z);
  j.caja(0.5, 0.4, FONDO, '#23272c', X0 - 0.25, y + ALTO - 0.2, 0);
  const v = new THREE.Mesh(new THREE.BoxGeometry(0.12, ALTO - LOSA - 0.4, FONDO), matVidrio);
  v.position.set(X0 - 0.25, y + LOSA + (ALTO - LOSA - 0.4) / 2, 0);
  vidrios.push(v); torre.add(v);
}
function luzTecho(y) { for (const x of [-8, 0, 8]) for (const z of [-3, 3]) brillos.caja(4, 0.1, 1.2, '#fff4dc', x, y + ALTO - 0.06, z); }
// pantalla grande de cada piso: un tablero que se mueve (una sola textura para todos los pisos)
let texTablero = null, lienzoTablero = null;
function tableroTex() {
  if (texTablero) return texTablero;
  lienzoTablero = document.createElement('canvas'); lienzoTablero.width = 640; lienzoTablero.height = 256;
  texTablero = new THREE.CanvasTexture(lienzoTablero); texTablero.colorSpace = THREE.SRGBColorSpace; texTablero.anisotropy = 4;
  dibujarTablero(0);
  return texTablero;
}
function dibujarTablero(t) {
  if (!lienzoTablero) return;
  const g = lienzoTablero.getContext('2d'), W = 640, H = 256;
  const f = g.createLinearGradient(0, 0, 0, H); f.addColorStop(0, '#0f1622'); f.addColorStop(1, '#070a10');
  g.fillStyle = f; g.fillRect(0, 0, W, H);
  g.strokeStyle = 'rgba(255,255,255,0.06)'; g.lineWidth = 1;
  for (let y = 60; y < H; y += 40) { g.beginPath(); g.moveTo(24, y); g.lineTo(W - 24, y); g.stroke(); }
  g.fillStyle = '#f2f2ef'; g.font = '700 22px "Bricolage Grotesque", sans-serif'; g.fillText('Rendimiento de hoy', 24, 36);
  g.fillStyle = LIMA; g.beginPath(); g.arc(W - 40, 29, 6 + Math.sin(t * 4) * 1.5, 0, 7); g.fill();
  g.font = '600 14px Geist, sans-serif'; g.fillStyle = '#a3a8ae'; g.fillText('EN VIVO', W - 110, 34);
  // barras
  for (let i = 0; i < 9; i++) {
    const h = 40 + (Math.sin(t * 0.9 + i * 1.3) * 0.5 + 0.5) * 90 + ((i * 37) % 23);
    g.fillStyle = i === 6 ? LIMA : 'rgba(110,170,255,0.75)';
    g.fillRect(28 + i * 36, H - 24 - h, 22, h);
  }
  // línea que avanza
  g.strokeStyle = LIMA; g.lineWidth = 3; g.beginPath();
  for (let x = 0; x <= 260; x += 6) { const y = 150 - Math.sin((x + t * 60) * 0.035) * 30 - Math.sin((x + t * 25) * 0.09) * 12 - x * 0.18; if (x === 0) g.moveTo(360 + x, y); else g.lineTo(360 + x, y); }
  g.stroke();
  g.fillStyle = '#f2f2ef'; g.font = '700 34px "Bricolage Grotesque", sans-serif'; g.fillText(`${(3.8 + Math.sin(t * 0.3) * 0.2).toFixed(2)}x`, 372, 228);
  g.font = '500 14px Geist, sans-serif'; g.fillStyle = '#a3a8ae'; g.fillText('retorno', 480, 226);
  texTablero.needsUpdate = true;
}
function pantallaPared(j, y, tono) {
  j.bisel(10.7, 4.7, 0.3, '#1a1c20', 0, y + 5.6, Z0 + 0.16);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(10, 4), new THREE.MeshBasicMaterial({ map: tableroTex(), toneMapped: false, color: new THREE.Color('#ffffff').lerp(new THREE.Color(vivo(tono)), 0.18), clippingPlanes: [corte] }));
  m.position.set(0, y + 5.6, Z0 + 0.33); torre.add(m);
}
// detalles de oficina: lámparas colgantes, reloj, cuadros, librero, estación de café y tazas
function detalles(j, y, p, puestos) {
  const Y = y + LOSA, tono = vivo(p.tono);
  for (const [x, z] of puestos) {
    j.cil(0.04, 0.04, 0.7, '#222428', x, y + ALTO - 0.35, z, 6);
    j.cil(0.28, 0.75, 0.6, '#1d2024', x, y + ALTO - 1.0, z, 16);
    brillos.cil(0.62, 0.62, 0.04, '#ffe7bd', x, y + ALTO - 1.32, z, 16);
    const mc = ['#e94f37', '#f6f5f0', '#3d7fd0', '#f4c542'][Math.abs(Math.round(x + z * 3)) % 4];
    j.cil(0.2, 0.18, 0.42, mc, x + 1.7, Y + 2.91, z - 0.45, 12);
    const asa = new THREE.TorusGeometry(0.12, 0.04, 6, 10); asa.translate(x + 1.92, Y + 2.92, z - 0.45); j.p.push(pintar(asa, mc));
  }
  // reloj en la pared
  j.cil(0.85, 0.85, 0.2, '#1b1d21', 11.2, Y + 6.9, Z0 + 0.12, 24, 0, Math.PI / 2);
  j.cil(0.72, 0.72, 0.05, '#f6f5f0', 11.2, Y + 6.9, Z0 + 0.24, 24, 0, Math.PI / 2);
  j.caja(0.08, 0.5, 0.04, '#1b1d21', 11.2, Y + 7.1, Z0 + 0.29); j.caja(0.38, 0.07, 0.04, '#1b1d21', 11.35, Y + 6.9, Z0 + 0.29);
  // cuadro con arte de bloques
  j.bisel(2.8, 3.2, 0.2, '#16181b', 8.4, Y + 5.6, Z0 + 0.12);
  j.caja(2.4, 2.8, 0.05, '#f2efe6', 8.4, Y + 5.6, Z0 + 0.24);
  for (const [c, dx, dy, w, h] of [[tono, -0.5, 0.6, 1, 1], [LIMA, 0.5, 0.6, 0.8, 0.8], ['#1b1d21', 0, -0.4, 1.8, 0.5], [variar(tono, 0.4), -0.4, -0.95, 0.9, 0.4]]) j.caja(w, h, 0.06, c, 8.4 + dx, Y + 5.6 + dy, Z0 + 0.28);
  if (p.id !== 'video') { j.bisel(2.8, 3.2, 0.2, '#16181b', -8.4, Y + 5.6, Z0 + 0.12); j.caja(2.4, 2.8, 0.05, tono, -8.4, Y + 5.6, Z0 + 0.24); j.caja(1.2, 1.2, 0.06, '#f2efe6', -8.4, Y + 5.6, Z0 + 0.28); }
  // librero junto al vidrio, con libros de colores
  const lx = -12.35, lz = -2.6;
  j.bisel(0.9, 5.2, 0.15, '#7a5636', lx, Y + 2.9, lz - 2.1); j.bisel(0.9, 5.2, 0.15, '#7a5636', lx, Y + 2.9, lz + 2.1);
  for (let k = 0; k < 4; k++) {
    const sy = Y + 0.45 + k * 1.3;
    j.caja(0.9, 0.12, 4.3, '#8a6240', lx, sy, lz);
    let z = lz - 1.95;
    while (z < lz + 1.8) { const w = 0.18 + azar() * 0.2, h = 0.7 + azar() * 0.38; j.caja(0.62, h, w, ['#e94f37', '#3d7fd0', '#f4c542', '#2f8a3a', '#f6f5f0', '#7c4dff'][Math.floor(azar() * 6)], lx + 0.05, sy + 0.06 + h / 2, z + w / 2); z += w + 0.03; if (azar() < 0.12) z += 0.5; }
  }
  // estación de café contra la pared derecha
  const cx = 11.9, cz = -5.3;
  j.bisel(1.6, 2.4, 3.8, '#f2efe6', cx, Y + 1.5, cz);
  j.bisel(1.8, 0.2, 4, '#b98a5a', cx, Y + 2.8, cz);
  j.bisel(0.9, 1.3, 1, '#1d2024', cx + 0.2, Y + 3.55, cz - 0.9);
  brillos.caja(0.04, 0.12, 0.12, '#ff3b30', cx - 0.27, Y + 3.95, cz - 0.6);
  j.caja(0.3, 0.12, 0.3, '#8f959b', cx - 0.3, Y + 3.0, cz - 0.9);
  for (let k = 0; k < 3; k++) j.cil(0.17, 0.15, 0.36, ['#f6f5f0', '#e94f37', '#3d7fd0'][k], cx - 0.2, Y + 3.08, cz + 0.4 + k * 0.5, 10);
}

// ---------- muebles de bloques ----------
function escritorio(j, x, y, z, ry = 0, madera = '#c9a77c') {
  const P = (dx, dz) => { const c = Math.cos(ry), s = Math.sin(ry); return [x + dx * c + dz * s, z - dx * s + dz * c]; };
  const [ax, az] = P(0, 0);
  j.caja(4.6, 0.3, 2.4, madera, ax, y + 2.55, az, ry);
  for (const [dx, dz] of [[-2, -1], [2, -1], [-2, 1], [2, 1]]) { const [px, pz] = P(dx, dz); j.caja(0.25, 2.4, 0.25, '#9aa0a6', px, y + 1.2, pz, ry); }
  const [cx, cz] = P(1.4, 0); j.caja(1.3, 1.9, 2, '#d9d3c7', cx, y + 1.05, cz, ry); // cajonera
  const [bx, bz] = P(1.4, -0.5); j.boton(bx, y + 2.7, bz, madera);
  const [mx, mz] = P(-0.3, -0.75); // monitor mirando al puesto
  j.caja(2.6, 1.25, 0.18, '#1c1f23', mx, y + 3.45, mz, ry);
  j.caja(0.25, 0.6, 0.25, '#2b2f35', mx, y + 2.95, mz, ry);
  j.caja(1, 0.08, 0.7, '#2b2f35', mx, y + 2.74, mz, ry);
  const [sx, sz] = P(-0.3, -0.64); brillos.caja(2.4, 1.05, 0.03, '#26364a', sx, y + 3.45, sz, ry);
  const [kx, kz] = P(-0.3, 0.35); j.caja(1.6, 0.1, 0.5, '#e8e8e4', kx, y + 2.75, kz, ry); // teclado
}
function pantallaMonitor(x, y, z, ry, color) { // líneas de "código" o una línea de tiempo en la pantalla
  const c = Math.cos(ry), s = Math.sin(ry);
  for (let i = 0; i < 4; i++) {
    const w = 0.6 + ((i * 53) % 9) / 6, dx = -1.0 + w / 2 - 0.3, dz = -0.62;
    brillos.caja(w, 0.12, 0.02, i === 1 ? LIMA : color, x + dx * c + dz * s, y + 3.82 - i * 0.24, z - dx * s + dz * c, ry);
  }
}
function silla(j, x, y, z, ry = 0, color = '#2f3338') {
  const c = Math.cos(ry), s = Math.sin(ry), P = (dx, dz) => [x + dx * c + dz * s, z - dx * s + dz * c];
  j.cil(0.18, 0.18, 1.1, '#8f959b', x, y + 0.65, z, 8);
  j.cil(1, 1, 0.14, '#8f959b', x, y + 0.08, z, 5);
  j.suave(1.8, 0.35, 1.7, 0.12, color, x, y + 1.35, z, ry);
  const [bx, bz] = P(0, 0.85); j.suave(1.8, 1.8, 0.3, 0.12, color, bx, y + 2.3, bz, ry);
}
function planta(j, x, y, z, alto = 1) {
  j.cil(0.55, 0.42, 0.9, '#e4e0d8', x, y + 0.45, z, 10);
  j.cil(0.5, 0.5, 0.08, '#5a3d27', x, y + 0.88, z, 10);
  const hojas = ['#3f8f3a', '#4ea444', '#367d33'];
  for (let i = 0; i < 7; i++) { const a = i * 2.4; j.caja(0.5, 0.5, 0.5, hojas[i % 3], x + Math.cos(a) * 0.35 * (i % 3), y + 1.2 + i * 0.32 * alto, z + Math.sin(a) * 0.35 * (i % 3), a); }
}
function oficio(j, que, x, y, z) {
  if (que === 'libreta') { j.caja(1, 0.08, 1.3, '#f4f1e8', x + 1, y + 2.75, z + 0.4, 0.2); j.caja(0.08, 0.08, 1.1, '#f1b51c', x + 1.2, y + 2.82, z + 0.4, -0.5); }
  if (que === 'tablero') { // planeación en la pared con notas de colores
    const tx = -8.5; // en la pared, al lado de la pantalla
    j.caja(6, 3.6, 0.2, '#f6f5f0', tx, y + 5.8, Z0 + 0.12);
    const n = ['#f6d14b', '#9DF626', '#f39b7f', '#8fc8f0'];
    for (let i = 0; i < 12; i++) j.caja(0.8, 0.8, 0.08, n[i % 4], tx - 2.3 + (i % 4) * 1.5, y + 6.9 - Math.floor(i / 4) * 1.05, Z0 + 0.25);
    j.caja(1, 1.4, 0.1, '#c79a56', x + 1.1, y + 2.8, z + 0.3, 0, -1.45); // tabla con gancho sobre el escritorio
  }
  if (que === 'caballete') {
    const ex = x - 3.4, ez = z + 1.2;
    j.caja(0.2, 4.6, 0.2, '#8a5a32', ex - 0.9, y + 2.3, ez, 0, 0, 0.12); j.caja(0.2, 4.6, 0.2, '#8a5a32', ex + 0.9, y + 2.3, ez, 0, 0, -0.12); j.caja(0.2, 4.4, 0.2, '#8a5a32', ex, y + 2.2, ez - 0.8, 0, 0.25);
    j.caja(2.8, 2.2, 0.15, '#f7f4ec', ex, y + 3.9, ez + 0.1, 0, -0.1);
    for (const [c, dx, dy] of [['#e9713c', -0.6, 0.3], ['#3d7fd0', 0.4, -0.2], ['#9DF626', 0.6, 0.5], ['#f4c542', -0.3, -0.5]]) j.caja(0.8, 0.6, 0.05, c, ex + dx, y + 3.9 + dy, ez + 0.2, 0, -0.1);
  }
  if (que === 'camara') { // cámara en trípode con luz de aro
    const cx = x - 3.3, cz = z + 1.4;
    for (const a of [0, 2.1, 4.2]) j.caja(0.14, 3.6, 0.14, '#2a2d31', cx + Math.cos(a) * 0.55, y + 1.75, cz + Math.sin(a) * 0.55, 0, Math.sin(a) * 0.18, -Math.cos(a) * 0.18);
    j.caja(1.3, 0.9, 1.6, '#1f2226', cx, y + 3.9, cz, 0.4); j.cil(0.38, 0.45, 0.9, '#33373d', cx + 0.3, y + 3.95, cz + 1.05, 12, 0.4, Math.PI / 2);
    j.caja(0.3, 0.12, 0.3, '#e23b30', cx - 0.3, y + 4.4, cz, 0.4);
    const rx = x + 3.2, rz = z - 1.4; j.caja(0.16, 4.2, 0.16, '#2a2d31', rx, y + 2.1, rz);
    const aro = new THREE.TorusGeometry(0.9, 0.12, 8, 24); aro.translate(rx, y + 4.9, rz); brillos.p.push(pintar(aro, '#fff6df'));
  }
  if (que === 'claqueta') { j.caja(1.3, 0.9, 0.12, '#1b1b1d', x + 1.3, y + 3.1, z + 0.2, 0.3, -0.3); for (let i = 0; i < 4; i++) j.caja(0.25, 0.2, 0.14, i % 2 ? '#f2f2f2' : '#1b1b1d', x + 0.9 + i * 0.28, y + 3.63, z + 0.12, 0.3); }
  if (que === 'lupa') { const t = new THREE.TorusGeometry(0.38, 0.08, 8, 20); t.rotateX(-Math.PI / 2); t.translate(x + 1.1, y + 2.76, z + 0.5); j.p.push(pintar(t, '#c7a45a')); j.caja(0.12, 0.1, 0.8, '#5c3b22', x + 1.1, y + 2.76, z + 1.25); j.caja(1, 0.06, 1.3, '#ffffff', x + 0.1, y + 2.74, z + 0.5, -0.2); }
  if (que === 'tableta') j.caja(1.2, 0.08, 0.9, '#1c1f23', x + 1, y + 2.75, z + 0.4, 0.3);
}

// ---------- cada piso ----------
const pisos3d = [];
for (let n = 0; n < PISOS.length; n++) {
  const p = PISOS[n], y = n * ALTO, j = new Juego();
  semilla = 11 + n * 97;
  losa(j, y);
  muroLadrillo(j, y, vivo(p.tono, 0.9));
  ladoVidrio(j, y);
  luzTecho(y);
  const g = new THREE.Group(); g.userData = { n, y, puestos: [] };
  if (n === 0) lobby(j, y);
  else {
    pantallaPared(j, y, p.tono);
    // puestos: dos filas de 3, mirando al frente
    const lugares = [[-8, -2.6], [0, -2.6], [8, -2.6], [-8, 3.6], [0, 3.6], [8, 3.6]];
    if (p.id === 'coordinacion') { // mesa larga de reuniones
      j.caja(14, 0.4, 4.5, '#b8936a', 0, y + LOSA + 2.5, 0.5); for (const x of [-6, 6]) j.caja(0.5, 2.4, 3.5, '#5e4a36', x, y + LOSA + 1.2, 0.5);
      for (let i = 0; i < 4; i++) { silla(j, -5 + i * 3.3, y + LOSA, -2.6, 0); silla(j, -5 + i * 3.3, y + LOSA, 3.6, Math.PI); }
      g.userData.puestos.push({ x: 7.6, z: 0.6, ry: -Math.PI / 2, de: p.agentes[0] });
      oficio(j, 'tableta', 6, y + LOSA, 0);
    } else {
      p.agentes.forEach((a, i) => {
        const [x, z] = lugares[i];
        escritorio(j, x, y + LOSA, z, Math.PI); // el agente se sienta detrás y mira hacia la cámara
        pantallaMonitor(x + 0.3, y + LOSA, z - 0.05, Math.PI, variar(p.tono, 0.6));
        silla(j, x + 0.3, y + LOSA, z - 1.75, Math.PI, '#2f3338');
        if (a.rasgos.objeto) oficio(j, a.rasgos.objeto, x, y + LOSA, z);
        g.userData.puestos.push({ x: x + 0.3, z: z - 1.75, ry: 0, de: a, sentado: true });
      });
    }
    planta(j, X0 + 1.4, y + LOSA, Z0 + 1.4, 1.3); planta(j, ANCHO / 2 - 1.4, y + LOSA, FONDO / 2 - 1.2, 0.7);
    planta(j, X0 + 1.4, y + LOSA, FONDO / 2 - 1.2, 0.8);
    // dispensador de agua
    j.caja(1.1, 2.6, 1.1, '#e9e7e1', ANCHO / 2 - 1.2, y + LOSA + 1.3, -2.2); j.cil(0.45, 0.45, 1.2, '#7fc4ea', ANCHO / 2 - 1.2, y + LOSA + 3.2, -2.2, 12);
    detalles(j, y, p, p.id === 'coordinacion' ? [[-5, 0.5], [0, 0.5], [5, 0.5]] : lugares.slice(0, p.agentes.length));
  }
  g.add(j.fundir());
  pisos3d.push(g);
  torre.add(g);
}
function lobby(j, y) {
  j.caja(9, 2.6, 2.2, '#f1eee8', -3, y + LOSA + 1.3, -2); j.caja(9.4, 0.3, 2.6, '#2a2d31', -3, y + LOSA + 2.75, -2);
  brillos.caja(9.4, 0.12, 0.08, LIMA, -3, y + LOSA + 2.1, -0.85);
  for (const x of [-10, 4]) { j.suave(5, 1.2, 2.2, 0.3, '#3d4650', x + 2, y + LOSA + 0.7, 4.5); j.suave(5, 1.6, 0.6, 0.25, '#3d4650', x + 2, y + LOSA + 1.4, 5.4); }
  planta(j, -11, y + LOSA, -6, 1.6); planta(j, 9, y + LOSA, -6, 1.4); planta(j, 0.5, y + LOSA, 5, 0.9);
  // letrero en la pared del lobby
  letrero('Tu empresa', 0, y + 6.4, Z0 + 0.3, 12, 2.4, LIMA);
}
function letrero(txt, x, y, z, w, h, color, ry = 0) {
  const c = document.createElement('canvas'); c.width = 1024; c.height = Math.round((1024 * h) / w);
  const g = c.getContext('2d');
  g.fillStyle = color; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = `700 ${Math.round(c.height * 0.62)}px "Bricolage Grotesque", Geist, system-ui, sans-serif`;
  g.fillText(txt, c.width / 2, c.height / 2 + 4);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: t, transparent: true, toneMapped: false, clippingPlanes: [corte] }));
  m.position.set(x, y, z); m.rotation.y = ry; torre.add(m);
  textosLetrero.push({ c, g, t, txt, color });
  return m;
}
document.fonts?.ready.then(() => textosLetrero.forEach((l) => { l.g.clearRect(0, 0, l.c.width, l.c.height); l.g.font = `700 ${Math.round(l.c.height * 0.62)}px "Bricolage Grotesque", sans-serif`; l.g.fillStyle = l.color; l.g.fillText(l.txt, l.c.width / 2, l.c.height / 2 + 4); l.t.needsUpdate = true; }));

const luzAntena = new THREE.Mesh(new THREE.SphereGeometry(0.38, 12, 8), new THREE.MeshBasicMaterial({ color: '#ff2a2a', toneMapped: false, clippingPlanes: [corte] }));
// techo: losa con estudios, máquinas y el letrero
const PISOS_N = PISOS.length, TECHO_Y = PISOS_N * ALTO;
{
  const j = new Juego();
  j.caja(ANCHO + 0.6, LOSA, FONDO + 0.6, '#2a2d31', 0, TECHO_Y + LOSA / 2, 0);
  for (let x = X0 + 1; x < ANCHO / 2; x += 2) for (let z = Z0 + 1; z < FONDO / 2; z += 2) j.boton(x, TECHO_Y + LOSA, z, '#2f3237');
  for (const [x, z] of [[-7, -3], [-2, -4], [6, -3.5]]) { j.caja(3.4, 2, 3, '#4a4f56', x, TECHO_Y + LOSA + 1, z); j.cil(0.9, 0.9, 0.3, '#22262a', x, TECHO_Y + LOSA + 2.15, z, 14); }
  j.caja(14.4, 3.6, 0.6, '#16181b', 0, TECHO_Y + LOSA + 3.6, 4.6);
  brillos.caja(14.8, 0.18, 0.2, LIMA, 0, TECHO_Y + LOSA + 5.5, 4.7); brillos.caja(14.8, 0.18, 0.2, LIMA, 0, TECHO_Y + LOSA + 1.7, 4.7);
  brillos.caja(0.18, 4, 0.2, LIMA, -7.3, TECHO_Y + LOSA + 3.6, 4.7); brillos.caja(0.18, 4, 0.2, LIMA, 7.3, TECHO_Y + LOSA + 3.6, 4.7);
  brillos.caja(ANCHO + 0.7, 0.18, 0.18, LIMA, 0, TECHO_Y + LOSA - 0.12, FONDO / 2 + 0.34);
  // antena con luz roja, tanque de agua y paneles solares
  const TY = TECHO_Y + LOSA;
  j.cil(0.14, 0.26, 9, '#8f959b', 10.5, TY + 4.5, -5.5, 8);
  for (let k = 0; k < 4; k++) j.caja(1.4 - k * 0.28, 0.08, 0.08, '#8f959b', 10.5, TY + 3 + k * 1.6, -5.5);
  for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) j.caja(0.2, 2.2, 0.2, '#5b5f66', -10.5 + dx * 1.1, TY + 1.1, 3.6 + dz * 1.1);
  j.cil(1.6, 1.6, 2.8, '#b9b2a6', -10.5, TY + 3.6, 3.6, 18); j.cil(0.25, 1.7, 0.9, '#8a8378', -10.5, TY + 5.45, 3.6, 18);
  for (let k = 0; k < 3; k++) j.cil(1.63, 1.63, 0.12, '#8a8378', -10.5, TY + 2.6 + k * 1, 3.6, 18);
  for (let k = 0; k < 4; k++) {
    const px = -9 + k * 4.4;
    j.caja(0.15, 0.9, 0.15, '#5b5f66', px, TY + 0.45, -6.2);
    j.caja(4, 0.14, 1.9, '#1d3a6e', px, TY + 1.0, -6.6, 0, -0.42);
    for (let q = 1; q < 4; q++) j.caja(0.05, 0.16, 1.9, '#5f7fb6', px - 2 + q, TY + 1.0, -6.6, 0, -0.42);
  }
  torre.add(j.fundir());
  letrero('KADS STUDIO', 0, TECHO_Y + LOSA + 3.6, 4.95, 13, 2.6, LIMA);
  luzAntena.position.set(10.5, TECHO_Y + LOSA + 9.2, -5.5); torre.add(luzAntena);
}

// ascensor: caja de ladrillo oscuro con frente de vidrio y una cabina que sube
const cabina = new THREE.Group();
const paquete = new THREE.Group();
{
  const j = new Juego(), h = TECHO_Y + LOSA + 2;
  const x0 = ASC.x - ASC.w / 2, x1 = ASC.x + ASC.w / 2, z0 = ASC.z - ASC.d / 2, z1 = ASC.z + ASC.d / 2;
  for (const [x, z] of [[x0, z0], [x1, z0], [x0, z1], [x1, z1]]) j.caja(0.6, h, 0.6, '#1d2024', x, h / 2, z);
  for (let f = 0; f < h / 1.2; f++) j.caja(ASC.w, 1.14, 0.5, variar('#2a2e33', (azar() - 0.5) * 0.2), ASC.x, 0.6 + f * 1.2, z0 - 0.05);
  j.caja(ASC.w + 0.8, 0.8, ASC.d + 0.8, '#1d2024', ASC.x, h, ASC.z);
  for (let n = 0; n <= PISOS_N; n++) j.caja(ASC.w + 0.8, 0.5, ASC.d + 0.8, '#1d2024', ASC.x, n * ALTO + LOSA - 0.25, ASC.z);
  // puente entre la torre y el ascensor
  for (let n = 0; n < PISOS_N; n++) j.caja(ASC.x - ASC.w / 2 - ANCHO / 2, 0.3, 3, '#cfccc4', (ANCHO / 2 + ASC.x - ASC.w / 2) / 2, n * ALTO + LOSA, ASC.z);
  brillos.caja(0.18, h, 0.18, LIMA, x1 + 0.35, h / 2, z1 + 0.35); brillos.caja(0.18, h, 0.18, LIMA, x0 - 0.35, h / 2, z1 + 0.35);
  torre.add(j.fundir());
  const v = new THREE.Mesh(new THREE.BoxGeometry(ASC.w, h, 0.12), matVidrio); v.position.set(ASC.x, h / 2, z1); vidrios.push(v); torre.add(v);
  const v2 = new THREE.Mesh(new THREE.BoxGeometry(0.12, h, ASC.d), matVidrio); v2.position.set(x1, h / 2, ASC.z); vidrios.push(v2); torre.add(v2);
  // cabina
  const c = new Juego();
  c.caja(ASC.w - 0.6, 0.3, ASC.d - 0.6, '#3a3f45', 0, 0.15, 0);
  c.caja(ASC.w - 0.6, 0.3, ASC.d - 0.6, '#3a3f45', 0, 6.8, 0);
  for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) c.caja(0.2, 6.6, 0.2, '#8f959b', x * (ASC.w / 2 - 0.4), 3.45, z * (ASC.d / 2 - 0.4));
  cabina.add(c.fundir());
  const b = new Juego(); b.caja(ASC.w - 0.8, 0.12, 0.12, LIMA, 0, 6.6, ASC.d / 2 - 0.4); b.caja(ASC.w - 0.8, 0.12, 0.12, LIMA, 0, 0.35, ASC.d / 2 - 0.4);
  cabina.add(b.fundir(matBrilla, false));
  // el encargo: una caja lima con su cinta
  const k = new Juego(); k.suave(1.2, 1, 1.2, 0.1, '#2b2f35', 0, 0.5, 0); k.caja(1.24, 0.22, 1.24, LIMA, 0, 0.62, 0); k.caja(0.22, 1.04, 1.24, LIMA, 0, 0.5, 0);
  paquete.add(k.fundir());
  paquete.position.set(0, 0.3, 0);
  cabina.add(paquete);
  cabina.position.set(ASC.x, LOSA, ASC.z);
  torre.add(cabina);
}
torre.add(brillos.fundir(matBrilla, false));

// plaza con reflejo, faroles, árboles y la ciudad de noche
const espejo = new Reflector(new THREE.CircleGeometry(170, 64), { textureWidth: 1024, textureHeight: 1024, color: 0x30353c });
espejo.rotation.x = -Math.PI / 2; espejo.position.y = -0.05; escena.add(espejo);
const suelo = new THREE.Mesh(new THREE.CircleGeometry(170, 64), new THREE.MeshStandardMaterial({ color: '#0e1116', roughness: 0.4, metalness: 0.35, transparent: true, opacity: 0.84 }));
suelo.rotation.x = -Math.PI / 2; suelo.receiveShadow = true; escena.add(suelo);
{
  const j = new Juego(), b = new Juego();
  j.caja(ANCHO + 18, 0.5, FONDO + 18, '#2f8a3a', 2, 0.25, 0);
  for (let x = -19; x <= 23; x += 2) for (let z = -16; z <= 16; z += 2) if (Math.abs(z) > FONDO / 2 + 1 || x < -14 || x > 19) j.boton(x, 0.5, z, '#2f8a3a'); // placa verde con botones
  for (const [x, z] of [[-18, 13], [22, 13], [-18, -12], [22, -12]]) { j.cil(0.25, 0.3, 7, '#2a2d31', x, 3.5, z, 8); b.caja(1.6, 0.35, 0.6, '#fff1d6', x + 0.6, 7, z); }
  for (const [x, z] of [[-24, 4], [27, 6], [-23, -6], [10, 15], [-8, 15]]) {
    j.caja(0.8, 3, 0.8, '#5b3b24', x, 1.5, z);
    for (let i = 0; i < 9; i++) j.caja(1.6, 1.6, 1.6, ['#2f6b2d', '#3d7f37', '#285c27'][i % 3], x + ((i * 7) % 5) - 2, 3.6 + (i % 3) * 1.3, z + ((i * 3) % 5) - 2, i);
  }
  escena.add(j.fundir(), b.fundir(matBrilla, false));
  // edificios de la ciudad con ventanas
  const c = document.createElement('canvas'); c.width = 64; c.height = 128; const g = c.getContext('2d');
  g.fillStyle = '#05070a'; g.fillRect(0, 0, 64, 128);
  for (let yy = 4; yy < 128; yy += 8) for (let xx = 4; xx < 64; xx += 8) if (azar() < 0.4) { g.fillStyle = azar() < 0.88 ? '#ffd9a0' : LIMA; g.globalAlpha = 0.35 + azar() * 0.65; g.fillRect(xx, yy, 4, 5); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.magFilter = THREE.NearestFilter;
  const N = 110, m = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ color: '#0b0e13', emissive: '#ffffff', emissiveMap: t, emissiveIntensity: 0.8 }), N);
  const o = new THREE.Object3D();
  for (let i = 0; i < N; i++) { const a = (i / N) * Math.PI * 2, r = 120 + azar() * 70, h = 20 + azar() ** 2 * 110; o.position.set(Math.cos(a) * r, h / 2, Math.sin(a) * r); o.scale.set(10 + azar() * 14, h, 10 + azar() * 14); o.rotation.y = azar() * 3; o.updateMatrix(); m.setMatrixAt(i, o.matrix); }
  escena.add(m);
}
// calle alrededor de la plaza con autos de juguete que dan vueltas
const autos = [];
{
  const C = 2, R1 = 38, R2 = 49;
  const anillo = (a, b, color, y, rug = 0.85) => { const m = new THREE.Mesh(new THREE.RingGeometry(a, b, 120), new THREE.MeshStandardMaterial({ color, roughness: rug })); m.rotation.x = -Math.PI / 2; m.position.set(C, y, 0); m.receiveShadow = true; escena.add(m); };
  anillo(R1, R2, '#14171c', 0.04, 0.7);
  anillo(R1 - 3.2, R1, '#565b63', 0.32); anillo(R2, R2 + 3.2, '#565b63', 0.32);
  const raya = new THREE.InstancedMesh(new THREE.BoxGeometry(0.3, 0.04, 2.4), new THREE.MeshBasicMaterial({ color: '#d8d2bf' }), 70);
  const o = new THREE.Object3D();
  for (let i = 0; i < 70; i++) { const a = (i / 70) * Math.PI * 2; o.position.set(C + Math.cos(a) * (R1 + R2) / 2, 0.07, Math.sin(a) * (R1 + R2) / 2); o.rotation.y = -a; o.updateMatrix(); raya.setMatrixAt(i, o.matrix); }
  escena.add(raya);
  const j = new Juego(), b = new Juego();
  for (let i = 0; i < 14; i++) { const a = (i / 14) * Math.PI * 2 + 0.1, r = R2 + 1.6, x = C + Math.cos(a) * r, z = Math.sin(a) * r; j.cil(0.2, 0.26, 7, '#2a2d31', x, 3.8, z, 8); j.caja(0.3, 0.3, 2.2, '#2a2d31', x - Math.cos(a) * 1, 7.2, z - Math.sin(a) * 1, -a + Math.PI / 2); b.caja(0.9, 0.2, 0.5, '#ffe2ad', x - Math.cos(a) * 1.8, 7.0, z - Math.sin(a) * 1.8, -a + Math.PI / 2); }
  escena.add(j.fundir(), b.fundir(matBrilla, false));
  const colores = ['#e94f37', '#f4c542', '#3d7fd0', '#f6f5f0', '#2f8a3a', '#ff7a1a', '#7c4dff', '#e94f37', '#1d2024'];
  colores.forEach((col, i) => {
    const k = new Juego(), l = new Juego();
    k.bisel(4.4, 1.1, 2.1, col, 0, 0.95, 0);
    k.bisel(2.4, 0.95, 1.9, col, -0.3, 1.95, 0);
    k.caja(2.2, 0.7, 1.94, '#1c2433', -0.3, 1.95, 0);
    k.caja(0.05, 0.7, 1.7, '#2b3a52', 0.92, 1.95, 0);
    k.boton(-0.8, 2.42, -0.45, col); k.boton(-0.8, 2.42, 0.45, col); k.boton(0.2, 2.42, -0.45, col); k.boton(0.2, 2.42, 0.45, col);
    for (const [dx, dz] of [[-1.4, -1.05], [1.4, -1.05], [-1.4, 1.05], [1.4, 1.05]]) k.cil(0.5, 0.5, 0.4, '#141518', dx, 0.5, dz, 14, 0, Math.PI / 2);
    for (const dz of [-0.7, 0.7]) { l.caja(0.08, 0.3, 0.45, '#fff6d8', 2.22, 1.05, dz); l.caja(0.08, 0.25, 0.4, '#ff2a2a', -2.22, 1.05, dz); }
    const g = new THREE.Group(); g.add(k.fundir(), l.fundir(matBrilla, false)); escena.add(g);
    const carril = i % 2 ? R1 + 2.8 : R2 - 2.8;
    autos.push({ g, r: carril, ang: (i / colores.length) * Math.PI * 2, vel: (i % 2 ? 1 : -1) * (6 + (i % 3) * 1.6) / carril, C });
  });
}
function moverAutos(dt) {
  for (const a of autos) {
    a.ang += a.vel * dt;
    const s = Math.sign(a.vel), tx = -Math.sin(a.ang) * s, tz = Math.cos(a.ang) * s;
    a.g.position.set(a.C + Math.cos(a.ang) * a.r, 0.05, Math.sin(a.ang) * a.r);
    a.g.rotation.y = Math.atan2(-tz, tx);
  }
}
// confeti cuando alguien celebra
const CONF = 160, confeti = new THREE.InstancedMesh(new THREE.BoxGeometry(0.2, 0.04, 0.13), new THREE.MeshBasicMaterial({ toneMapped: false, clippingPlanes: [corte] }), CONF);
const partes = [];
{
  const pal = [LIMA, '#ffffff', '#ff5fa2', '#4fc3ff', '#ffd23f'].map((c) => new THREE.Color(c));
  for (let i = 0; i < CONF; i++) { confeti.setColorAt(i, pal[i % pal.length]); partes.push({ p: new THREE.Vector3(), v: new THREE.Vector3(), r: new THREE.Euler(), w: new THREE.Vector3(), piso: 0 }); }
  confeti.visible = false; confeti.frustumCulled = false; escena.add(confeti);
}
let vidaConfeti = 0;
function lanzarConfeti(centro) {
  vidaConfeti = 3.4;
  for (const q of partes) {
    q.p.copy(centro).add(new THREE.Vector3((Math.random() - 0.5) * 1.2, 5.6 + Math.random(), (Math.random() - 0.5) * 1.2));
    const a = Math.random() * Math.PI * 2, f = 2 + Math.random() * 4;
    q.v.set(Math.cos(a) * f, 5 + Math.random() * 6, Math.sin(a) * f);
    q.w.set(Math.random() * 12, Math.random() * 12, Math.random() * 12); q.piso = centro.y + 0.35;
  }
  confeti.visible = true;
}
const oC = new THREE.Object3D();
function moverConfeti(dt) {
  if (!confeti.visible) return;
  vidaConfeti -= dt;
  partes.forEach((q, i) => {
    if (q.p.y > q.piso) { q.v.y -= 14 * dt; q.v.multiplyScalar(1 - 1.6 * dt); q.p.addScaledVector(q.v, dt); q.r.x += q.w.x * dt; q.r.y += q.w.y * dt; q.r.z += q.w.z * dt; } else q.p.y = q.piso;
    oC.position.copy(q.p); oC.rotation.copy(q.r); oC.scale.setScalar(vidaConfeti < 0.6 ? Math.max(0, vidaConfeti / 0.6) : 1); oC.updateMatrix(); confeti.setMatrixAt(i, oC.matrix);
  });
  confeti.instanceMatrix.needsUpdate = true;
  if (vidaConfeti <= 0) confeti.visible = false;
}

// ================= personajes de juguete (diseño propio de Kads) =================
// Cabeza de cubo suave, cuerpo hexagonal que se angosta, brazos de cápsula con manos de
// mitón, piernas de bloque y una placa lima en el pecho. Nada de estudio en la cabeza.
const personajes = [];
function personaje(a, tono) {
  // Figura de juguete de bloques clásica: cabeza cilíndrica con cara pintada, torso trapecio,
  // brazos rectos con mano de pinza, cadera de bloque y piernas rectas. Sin marca ni logo.
  const r = a.rasgos, alto = r.alto || 1, ancho = r.ancho || 1;
  const ropa = vivo(tono), ropaOsc = variar(vivo(tono), -0.3), pant = variar(vivo(tono, 0.7), -0.55);
  const raiz = new THREE.Group(), cuerpo = new THREE.Group(); raiz.add(cuerpo);
  const HIP = 1.6 * alto;
  // piernas rectas (pivotan en la cadera)
  const pierna = (lado) => {
    const p = new THREE.Group(); p.position.set(lado * 0.4 * ancho, HIP, 0);
    const j = new Juego();
    j.caja(0.76 * ancho, HIP - 0.06, 0.78, pant, 0, -(HIP - 0.06) / 2, 0);
    j.caja(0.76 * ancho, 0.42, 0.3, pant, 0, -HIP + 0.21, 0.52); // punta del pie
    j.cil(0.3, 0.3, 0.06, variar(pant, 0.15), 0, -0.55, -0.42, 12, 0, Math.PI / 2); // tubo de atrás
    p.add(j.fundir()); cuerpo.add(p); return p;
  };
  const pI = pierna(-1), pD = pierna(1);
  const torso = new THREE.Group(); torso.position.y = HIP; cuerpo.add(torso);
  const T = 1.75 * alto;
  {
    const j = new Juego();
    j.caja(1.6 * ancho, 0.3, 0.78, pant, 0, 0.0, 0); // cadera
    const t = new THREE.BoxGeometry(1.7 * ancho, T - 0.15, 0.85, 1, 1, 1); // trapecio: arriba más angosto
    const pos = t.attributes.position;
    for (let i = 0; i < pos.count; i++) if (pos.getY(i) > 0) pos.setX(i, pos.getX(i) * 0.72);
    t.computeVertexNormals();
    j.pon(t, ropa, 0, 0.15 + (T - 0.15) / 2, 0);
    // camisa con cuello en V pintada y la placa lima del agente
    const v = new THREE.CircleGeometry(0.36, 3); v.rotateZ(-Math.PI / 2); v.scale(1, 1.3, 1);
    j.pon(v, '#f4f2ec', 0, T - 0.32, 0.43);
    j.caja(0.34, 0.16, 0.04, LIMA, 0.38 * ancho, T - 0.55, 0.445);
    j.caja(0.06, T - 0.8, 0.03, ropaOsc, 0, 0.15 + (T - 0.75) / 2, 0.44);
    j.cil(0.3, 0.32, 0.18, r.piel, 0, T + 0.09, 0, 12); // cuello
    torso.add(j.fundir());
  }
  // cabeza cilíndrica con cara pintada
  const cabeza = new THREE.Group(); cabeza.position.y = T + 0.12; torso.add(cabeza);
  {
    const j = new Juego(), S = r.piel, R = 0.64, Y = 0.72;
    j.cil(R, R, 1.18, S, 0, Y, 0, 20);
    j.cil(R - 0.06, R, 0.06, variar(S, -0.04), 0, Y + 0.62, 0, 20);
    j.cil(R - 0.06, R, 0.06, variar(S, -0.04), 0, Y - 0.62, 0, 20, 0, Math.PI);
    const tinta = '#1b1512', zf = (x) => Math.sqrt(R * R - x * x) + 0.005;
    for (const s of [-1, 1]) {
      const ox = s * 0.24;
      j.pon(new THREE.CircleGeometry(0.075, 12), tinta, ox, Y + 0.12, zf(ox), s * 0.38);
      j.pon(new THREE.CircleGeometry(0.025, 8), '#ffffff', ox + 0.025, Y + 0.15, zf(ox) + 0.003, s * 0.38);
      j.pon(new THREE.PlaneGeometry(0.22, 0.045), r.pelo === '#e8e4dc' ? '#bdb6aa' : tinta, ox, Y + 0.33, zf(ox), s * 0.38, 0, s * -0.12);
    }
    const sonrisa = new THREE.RingGeometry(0.2, 0.25, 16, 1, Math.PI * 1.15, Math.PI * 0.7);
    j.pon(sonrisa, tinta, 0, Y + 0.02, R + 0.006);
    if (r.pecas) for (let i = 0; i < 8; i++) { const x = (i % 2 ? 1 : -1) * (0.3 + (i % 3) * 0.06); j.pon(new THREE.CircleGeometry(0.018, 6), '#b4683e', x, Y - 0.04 + (i % 4) * 0.03, zf(x) + 0.001); }
    if (r.gafas) {
      for (const s of [-1, 1]) { const ox = s * 0.24, g = new THREE.RingGeometry(0.13, 0.165, 16); j.pon(g, tinta, ox, Y + 0.12, zf(ox) + 0.02, s * 0.38); }
      j.caja(0.16, 0.035, 0.03, tinta, 0, Y + 0.16, R + 0.03);
    }
    if (r.bigote) j.suave(0.5, 0.12, 0.08, 0.04, r.pelo, 0, Y - 0.08, R + 0.02);
    if (r.barba === 'corta') { j.pon(new THREE.CylinderGeometry(R + 0.03, R + 0.03, 0.3, 20, 1, true, -Math.PI * 0.6, Math.PI * 1.2), r.pelo, 0, Y - 0.43, 0); j.suave(0.42, 0.09, 0.06, 0.03, r.pelo, 0, Y - 0.06, R + 0.03); }
    if (r.barba === 'grande') { j.suave(1.2, 0.8, 0.5, 0.2, r.pelo, 0, Y - 0.42, 0.42); j.suave(0.56, 0.13, 0.08, 0.04, r.pelo, 0, Y - 0.06, R + 0.03); }
    const n0 = j.p.length; peinado(j, r.peinado, r.pelo, r.mujer); for (let k = n0; k < j.p.length; k++) j.p[k].translate(0, -0.17, 0); // el pelo es una pieza que se encaja
    if (r.audifonos) { j.cil(0.09, 0.09, 1.55, '#1d1f23', 0, 1.42, -0.05, 8, 0, 0, Math.PI / 2); for (const s of [-1, 1]) j.cil(0.27, 0.27, 0.22, '#1d1f23', s * 0.72, 0.72, 0, 12, 0, 0, Math.PI / 2); }
    cabeza.add(j.fundir());
  }
  // brazos rectos con la mano de pinza (pivotan en el hombro)
  const brazo = (lado) => {
    const b = new THREE.Group(); b.position.set(lado * 0.82 * ancho, T - 0.25, 0);
    const j = new Juego();
    j.bola(0.3, ropa, 0, 0, 0, 12);
    j.cil(0.26, 0.3, 1.05 * alto, ropa, lado * 0.12, -0.55 * alto, 0.06, 12, 0, 0.1, lado * 0.12);
    j.cil(0.14, 0.14, 0.2, r.piel, lado * 0.2, -1.15 * alto, 0.14, 10, 0, 0.1);
    const pinza = new THREE.TorusGeometry(0.2, 0.09, 8, 14, Math.PI * 1.45); pinza.rotateZ(Math.PI * 0.28); pinza.rotateX(Math.PI / 2);
    j.pon(pinza, r.piel, lado * 0.22, -1.4 * alto, 0.18);
    b.add(j.fundir()); torso.add(b); return b;
  };
  const bI = brazo(-1), bD = brazo(1);
  raiz.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  const etiqueta = nombreFlotante(a, T + HIP + 2.1);
  raiz.add(etiqueta);
  return { a, raiz, cuerpo, torso, cabeza, bI, bD, pI, pD, HIP, etiqueta, alto };
}
function peinado(j, tipo, c, mujer) {
  const top = 1.55;
  if (tipo === 'calvo') { for (const s of [-1, 1]) j.suave(0.22, 0.36, 0.7, 0.08, c, s * 0.72, 1.02, -0.18); return; }
  if (tipo === 'rapado') { j.suave(1.48, 0.42, 1.34, 0.2, c, 0, top - 0.06, -0.02); return; }
  if (tipo === 'corto') { j.suave(1.52, 0.5, 1.38, 0.22, c, 0, top - 0.02, -0.04); j.suave(1.3, 0.24, 0.34, 0.1, c, 0.08, top - 0.14, 0.56, 0, 0, -0.08); for (const s of [-1, 1]) j.suave(0.2, 0.5, 1, 0.08, c, s * 0.72, 1.24, -0.1); return; }
  if (tipo === 'pixie') { j.suave(1.54, 0.5, 1.4, 0.24, c, 0, top - 0.02, -0.04); for (let i = 0; i < 4; i++) j.suave(0.42, 0.3, 0.3, 0.1, c, -0.5 + i * 0.32, top - 0.2 - (i % 2) * 0.06, 0.58, 0, 0, 0.3); for (const s of [-1, 1]) j.suave(0.22, 0.62, 1.04, 0.08, c, s * 0.72, 1.18, -0.1); return; }
  if (tipo === 'bob') { j.suave(1.6, 0.54, 1.46, 0.24, c, 0, top, -0.04); j.suave(1.66, 1.12, 1.1, 0.22, c, 0, 0.9, -0.24); j.suave(1.3, 0.3, 0.3, 0.12, c, 0.1, top - 0.16, 0.6, 0, 0, -0.06); return; }
  if (tipo === 'cola') { j.suave(1.54, 0.52, 1.42, 0.24, c, 0, top - 0.02, -0.04); j.suave(1.5, 0.8, 0.5, 0.2, c, 0, 1.08, -0.6); j.suave(0.5, 1.2, 0.5, 0.2, c, 0, 0.6, -0.95, 0, 0.3); return; }
  if (tipo === 'largo') { j.suave(1.56, 0.52, 1.44, 0.24, c, 0, top - 0.02, -0.04); j.suave(1.66, 1.9, 0.9, 0.24, c, 0, 0.56, -0.36); return; }
  if (tipo === 'rizos') { // rizos largos hasta los hombros, hechos de bolitas
    for (let i = 0; i < 26; i++) {
      const a = (i / 26) * Math.PI * 2, capa = i % 3;
      const y = top - 0.1 - (Math.sin(a) < -0.2 ? 0 : capa * 0.38);
      const zz = Math.cos(a) * 0.68 - 0.12;
      if (zz > 0.45 && y < top - 0.25) continue; // deja la cara libre
      j.bola(0.3 + (i % 4) * 0.03, variar(c, ((i % 5) - 2) * 0.06), Math.sin(a) * 0.82, y, zz, 8);
    }
    for (let i = 0; i < 12; i++) j.bola(0.28, variar(c, ((i % 3) - 1) * 0.08), -0.8 + (i % 6) * 0.32, 0.6 - Math.floor(i / 6) * 0.42, -0.5 + (i % 2) * 0.1, 8);
    for (let i = 0; i < 7; i++) j.bola(0.3, c, -0.6 + i * 0.2, top + 0.08, -0.1 + (i % 2) * 0.25, 8);
  }
}
function nombreFlotante(a, y) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 64; const g = c.getContext('2d');
  const color = { trabajando: LIMA, revisando: LIMA, hecho: '#ffffff', libre: '#a3a8ae' }[a.estado] || '#ffffff';
  g.fillStyle = 'rgba(12,14,16,0.86)'; g.fillRect(0, 8, 256, 48);
  g.fillStyle = color; g.beginPath(); g.arc(24, 32, 7, 0, 7); g.fill();
  g.fillStyle = '#f2f2ef'; g.font = '600 26px Geist, system-ui, sans-serif'; g.textBaseline = 'middle'; g.fillText(a.nombre, 42, 33);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: false, transparent: true }));
  s.scale.set(3, 0.75, 1); s.position.y = y; s.renderOrder = 10; s.visible = false;
  s.userData.pintar = () => { g.clearRect(0, 0, 256, 64); g.fillStyle = 'rgba(12,14,16,0.86)'; g.fillRect(0, 8, 256, 48); g.fillStyle = color; g.beginPath(); g.arc(24, 32, 7, 0, 7); g.fill(); g.fillStyle = '#f2f2ef'; g.font = '600 26px Geist, sans-serif'; g.textBaseline = 'middle'; g.fillText(a.nombre, 42, 33); t.needsUpdate = true; };
  return s;
}
document.fonts?.ready.then(() => personajes.forEach((p) => p.etiqueta.userData.pintar()));

// gente en cada piso, sentada en su puesto
pisos3d.forEach((g, n) => {
  for (const pu of g.userData.puestos) {
    const p = personaje(pu.de, PISOS[n].tono);
    p.piso = n; p.puesto = pu;
    p.raiz.position.set(pu.x, n * ALTO + LOSA + 0.12, pu.z);
    p.raiz.rotation.y = pu.ry === Math.PI ? Math.PI : pu.ry;
    p.estado = pu.sentado ? (pu.de.estado === 'libre' ? 'esperar-sentado' : pu.de.estado === 'hecho' ? 'hablar-sentado' : 'escribir') : 'hablar';
    p.fase = azar() * 10;
    g.add(p.raiz);
    personajes.push(p);
  }
});
// los agentes miran al frente (la cámara); el teclado queda delante de ellos
personajes.forEach((p) => { p.raiz.rotation.y = p.puesto.ry === Math.PI ? 0 : p.puesto.ry; p.puesto.ry = p.raiz.rotation.y; });
const mateo = personajes.find((p) => p.a.id === 'guion');

// ================= animación por código =================
const k = (dt, v = 10) => 1 - Math.exp(-dt * v);
const hacia = (obj, prop, val, f) => { obj[prop] += (val - obj[prop]) * f; };
function pose(p, t, dt) {
  const f = k(dt, 9), e = p.estado, w = t + p.fase;
  let pierna = 0, piernaD = 0, bix = 0, bdx = 0, biz = 0.08, bdz = -0.08, cy = 0, cabX = 0, cabY = 0, torX = 0, giro = null;
  const sentado = e === 'escribir' || e === 'esperar-sentado' || e === 'hablar-sentado';
  if (sentado) { pierna = piernaD = -Math.PI / 2; cy = 0.62 - p.HIP + 1.55 * 0.9; }
  if (e === 'escribir') { bix = -1.15 + Math.sin(w * 15) * 0.07; bdx = -1.15 + Math.sin(w * 15 + 1.7) * 0.07; biz = 0.16; bdz = -0.16; cabX = 0.18 + Math.sin(w * 1.3) * 0.04; torX = 0.12; }
  if (e === 'esperar-sentado') { bix = bdx = -0.5; biz = 0.2; bdz = -0.2; cabY = Math.sin(w * 0.5) * 0.5; cabX = -0.05; }
  if (e === 'hablar' || e === 'hablar-sentado') { bdx = -0.7 + Math.sin(w * 3) * 0.35; bdz = -0.3 - Math.sin(w * 2.2) * 0.2; bix = sentado ? -0.6 : -0.15; cabX = Math.sin(w * 4) * 0.08; cabY = Math.sin(w * 0.9) * 0.3; }
  if (e === 'esperar') { cabY = Math.sin(w * 0.6) * 0.6; piernaD = Math.max(0, Math.sin(w * 6)) * -0.18; cy = Math.sin(w * 1.5) * 0.03; bix = 0.05; bdx = 0.05; }
  if (e === 'caminar' || e === 'cargar') { const s = Math.sin(w * 8.5); pierna = s * 0.62; piernaD = -s * 0.62; cy = Math.abs(Math.cos(w * 8.5)) * 0.16; bix = e === 'cargar' ? -1.25 : -s * 0.55; bdx = e === 'cargar' ? -1.25 : s * 0.55; if (e === 'cargar') { biz = 0.35; bdz = -0.35; } }
  if (e === 'celebrar') { const s = Math.abs(Math.sin(w * 6.5)); cy = s * 1.1; bix = bdx = -2.85 + Math.sin(w * 13) * 0.2; biz = 0.35; bdz = -0.35; pierna = -s * 0.3; piernaD = -s * 0.3; cabX = -0.25; }
  hacia(p.pI.rotation, 'x', pierna, f); hacia(p.pD.rotation, 'x', piernaD, f);
  hacia(p.bI.rotation, 'x', bix, f); hacia(p.bD.rotation, 'x', bdx, f);
  hacia(p.bI.rotation, 'z', -biz, f); hacia(p.bD.rotation, 'z', -bdz, f);
  hacia(p.cuerpo.position, 'y', cy, e === 'celebrar' ? 0.6 : f);
  hacia(p.cabeza.rotation, 'x', cabX, f); hacia(p.cabeza.rotation, 'y', cabY, f);
  hacia(p.torso.rotation, 'x', torX, f);
}

// ---------- el ascensor y el encargo de Mateo ----------
// Guion del encargo (en segundos desde que empieza): sube del lobby al piso de Video, abre,
// Mateo se levanta, camina al ascensor, recoge la caja, vuelve, la deja y celebra.
const PISO_VIDEO = 1;
const yPiso = (n) => n * ALTO + LOSA;
const PUERTA = new THREE.Vector3(ASC.x - ASC.w / 2 - 1.6, 0, ASC.z);
const CICLO = 27;
let ultimoPaso = -1;
const avisosHechos = new Set();
function caminoMateo() {
  const pu = mateo.puesto, y = yPiso(PISO_VIDEO) + 0.12;
  return [new THREE.Vector3(pu.x, y, pu.z), new THREE.Vector3(pu.x - 3.2, y, pu.z), new THREE.Vector3(pu.x - 3.2, y, -0.2), new THREE.Vector3(PUERTA.x, y, -0.2), new THREE.Vector3(PUERTA.x, y, PUERTA.z)];
}
const RUTA = caminoMateo();
const largo = (r) => r.slice(1).reduce((s, v, i) => s + v.distanceTo(r[i]), 0);
const VEL = 6, T_RUTA = largo(RUTA) / VEL;
function enRuta(r, u) { // u de 0 a 1 por la ruta
  let d = u * largo(r);
  for (let i = 1; i < r.length; i++) { const l = r[i].distanceTo(r[i - 1]); if (d <= l) return { p: r[i - 1].clone().lerp(r[i], d / l), dir: r[i].clone().sub(r[i - 1]) }; d -= l; }
  return { p: r[r.length - 1].clone(), dir: r[r.length - 1].clone().sub(r[r.length - 2]) };
}
const MARCAS = { sube: 0, llega: 4, sale: 5, recoge: 5 + T_RUTA, vuelve: 6.2 + T_RUTA, sienta: 6.2 + 2 * T_RUTA, celebra: 6.6 + 2 * T_RUTA, fin: 10.6 + 2 * T_RUTA, baja: 11 + 2 * T_RUTA };
function encargo(tc, dt) {
  // cabina
  let yc;
  if (tc < MARCAS.llega) yc = THREE.MathUtils.lerp(yPiso(0), yPiso(PISO_VIDEO), suave(tc / MARCAS.llega));
  else if (tc < MARCAS.baja) yc = yPiso(PISO_VIDEO);
  else yc = THREE.MathUtils.lerp(yPiso(PISO_VIDEO), yPiso(0), suave(Math.min(1, (tc - MARCAS.baja) / 4)));
  cabina.position.y = yc;
  // Mateo
  const y = yPiso(PISO_VIDEO) + 0.12;
  if (tc < MARCAS.sale || tc >= MARCAS.fin) {
    if (tc >= MARCAS.fin) mateo.estado = 'escribir';
    mateo.raiz.position.lerp(new THREE.Vector3(mateo.puesto.x, y, mateo.puesto.z), k(dt, 6));
    mateo.raiz.rotation.y += (mateo.puesto.ry - mateo.raiz.rotation.y) * k(dt, 6);
    paquete.visible = tc < MARCAS.sale + 0.1 || tc >= MARCAS.baja;
    if (tc >= MARCAS.fin) paquete.visible = tc >= MARCAS.baja;
    soltar();
  } else if (tc < MARCAS.recoge) {
    mateo.estado = 'caminar';
    const { p, dir } = enRuta(RUTA, (tc - MARCAS.sale) / T_RUTA);
    mateo.raiz.position.copy(p); mateo.raiz.rotation.y = Math.atan2(dir.x, dir.z);
  } else if (tc < MARCAS.vuelve) {
    mateo.estado = 'esperar'; mateo.raiz.rotation.y = Math.PI / 2;
    if (tc > MARCAS.recoge + 0.5) agarrar();
  } else if (tc < MARCAS.sienta) {
    mateo.estado = 'cargar'; agarrar();
    const { p, dir } = enRuta([...RUTA].reverse(), (tc - MARCAS.vuelve) / T_RUTA);
    mateo.raiz.position.copy(p); mateo.raiz.rotation.y = Math.atan2(dir.x, dir.z);
  } else if (tc < MARCAS.celebra) {
    mateo.estado = 'esperar'; soltar(true);
  } else { if (mateo.estado !== 'celebrar') lanzarConfeti(mateo.raiz.getWorldPosition(new THREE.Vector3())); mateo.estado = 'celebrar'; mateo.raiz.rotation.y = 0; soltar(true); }
  // avisos en vivo, una vez por vuelta
  const vuelta = Math.floor(relojEncargo / CICLO);
  const aviso1 = `${vuelta}-llega`, aviso2 = `${vuelta}-celebra`;
  if (tc >= MARCAS.llega && !avisosHechos.has(aviso1)) { avisosHechos.add(aviso1); evento(['coordinacion', 'Valentina', 'subió un encargo al piso de Video']); }
  if (tc >= MARCAS.celebra && !avisosHechos.has(aviso2)) { avisosHechos.add(aviso2); evento(['guion', 'Mateo', 'recibió el encargo y arrancó el guion']); }
}
const enEscritorio = new THREE.Group(); // la caja ya entregada, sobre el escritorio de Mateo
{ const k2 = new Juego(); k2.suave(1.2, 1, 1.2, 0.1, '#2b2f35', 0, 0.5, 0); k2.caja(1.24, 0.22, 1.24, LIMA, 0, 0.62, 0); k2.caja(0.22, 1.04, 1.24, LIMA, 0, 0.5, 0); enEscritorio.add(k2.fundir()); }
enEscritorio.position.set(mateo.puesto.x - 1.9, yPiso(PISO_VIDEO) + 2.7, mateo.puesto.z + 1.25);
enEscritorio.visible = false; torre.add(enEscritorio);
const enManos = enEscritorio.clone(); enManos.visible = false; enManos.scale.setScalar(0.8); mateo.torso.add(enManos); enManos.position.set(0, 0.55, 1.25);
function agarrar() { paquete.visible = false; enManos.visible = true; }
function soltar(entregado = false) { enManos.visible = false; enEscritorio.visible = entregado || (enEscritorio.visible && mateo.estado !== 'caminar'); }
let relojEncargo = 0;

// ================= cámara, entrar a un piso, paneles =================
const CENTRO = new THREE.Vector3(2, TECHO_Y * 0.5, 0);
const VISTA_TORRE = { pos: new THREE.Vector3(62, 58, 92), mira: new THREE.Vector3(2, 36, 0) };
let modo = 'torre', pisoActivo = null;
function limitesTorre() { controles.minDistance = 22; controles.maxDistance = 220; controles.minPolarAngle = 0.12; controles.maxPolarAngle = Math.PI * 0.495; }
function limitesPiso() { controles.minDistance = 8; controles.maxDistance = 60; controles.minPolarAngle = 0.12; controles.maxPolarAngle = Math.PI * 0.49; }
camara.position.copy(VISTA_TORRE.pos); controles.target.copy(VISTA_TORRE.mira); limitesTorre();
const suave = (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
let viaje = null;
function viajar(pos, mira, dur = 1.1) { return new Promise((ok) => { viaje = { p0: camara.position.clone(), m0: controles.target.clone(), p1: pos.clone(), m1: mira.clone(), t: 0, dur, ok }; }); }
function pasoViaje(dt) {
  if (!viaje) return;
  viaje.t = Math.min(1, viaje.t + dt / viaje.dur);
  const e = suave(viaje.t);
  camara.position.lerpVectors(viaje.p0, viaje.p1, e); controles.target.lerpVectors(viaje.m0, viaje.m1, e);
  if (viaje.t >= 1) { const ok = viaje.ok; viaje = null; ok(); }
}
function sombraPara(n) { // sombras nítidas para lo que se está mirando
  const c = luna.shadow.camera;
  if (n == null) { Object.assign(c, { left: -40, right: 40, top: 60, bottom: -60, near: 1, far: 320 }); luna.target.position.set(2, TECHO_Y / 2, 0); luna.position.set(-60, 120 + 0, 70); }
  else { Object.assign(c, { left: -22, right: 22, top: 18, bottom: -18, near: 1, far: 260 }); luna.target.position.set(2, yPiso(n) + 3, 0); luna.position.set(-60, yPiso(n) + 110, 70); }
  c.updateProjectionMatrix();
}
sombraPara(null);
function vistaPiso(n) { const y = yPiso(n); return { pos: new THREE.Vector3(24, y + 22, 34), mira: new THREE.Vector3(1, y + 2.5, 0.5) }; }
function mostrarPiso(n) {
  pisoActivo = n;
  corte.constant = n == null ? 1e6 : yPiso(n) + ALTO - LOSA - 0.25;
  lamparaPiso.intensity = n == null ? 0 : 20; lamparaPiso.position.set(2, (n ?? 0) * ALTO + 8, 6);
  personajes.forEach((p) => { p.etiqueta.visible = n != null && p.piso === n; });
  sombraPara(n);
}
async function entrarPiso(n) {
  if (modo !== 'torre') return;
  if (n === 0) { aviso('El lobby recibe los encargos. Entra a un piso de trabajo.'); return; }
  if (PISOS[n].id !== 'video') { aviso(`En esta prueba se entra al piso de Video. «${PISOS[n].nombre}» llega en la versión completa.`); return; }
  modo = 'viajando';
  marcarPiso(null);
  const v = vistaPiso(n);
  await viajar(new THREE.Vector3(v.pos.x * 1.4, v.pos.y + 8, v.pos.z * 1.4), v.mira, 1.0);
  mostrarPiso(n);
  limitesPiso();
  pintarPanel(n);
  $('entrar').classList.add('oculto'); $('volver').classList.remove('oculto');
  $('miga').innerHTML = `<b>${PISOS[n].nombre}</b> · piso ${n} · ${PISOS[n].agentes.length} agentes`;
  $('ayuda').textContent = 'Arrastra para girar · rueda para acercar · clic en un agente para seguirlo';
  await viajar(v.pos, v.mira, 1.0);
  modo = 'piso';
}
async function volverTorre() {
  if (modo !== 'piso') return;
  modo = 'viajando';
  mostrarPiso(null);
  limitesTorre(); pintarPanel(null);
  $('entrar').classList.remove('oculto'); $('volver').classList.add('oculto');
  $('miga').innerHTML = '<b>Torre</b> · 7 pisos y lobby';
  $('ayuda').textContent = 'Arrastra para girar · rueda o pellizco para acercar · clic en un piso para entrar';
  await viajar(VISTA_TORRE.pos, VISTA_TORRE.mira, 1.3);
  modo = 'torre';
}
$('entrar').onclick = () => entrarPiso(1);
$('volver').onclick = volverTorre;

function pintarPanel(n) {
  const p = $('panel');
  if (n == null) {
    const trab = PISOS.flatMap((x) => x.agentes).filter((a) => a.estado === 'trabajando' || a.estado === 'revisando').length;
    p.innerHTML = `<h2>Tu empresa</h2><div class="sub">Siete pisos trabajando para ti. En esta prueba se entra al de Video.</div>
      <div class="cont"><span><b>${trab}</b>trabajando</span><span><b>1</b>te necesita</span><span><b>23</b>listos hoy</span></div>
      ${[...PISOS].reverse().filter((x) => x.id !== 'lobby').map((x) => { const i = PISOS.indexOf(x); const t = x.agentes.filter((a) => a.estado === 'trabajando' || a.estado === 'revisando').length; return `<div class="ag" data-piso="${i}"><span class="tono" style="background:${x.tono}"></span><div><div class="n">${x.nombre}</div><div class="t">${x.agentes.length} agente${x.agentes.length === 1 ? '' : 's'} · ${t} trabajando</div></div><span class="estado">${x.id === 'video' ? 'entrar →' : ''}</span></div>`; }).join('')}`;
    p.querySelectorAll('[data-piso]').forEach((el) => { el.onclick = () => entrarPiso(Number(el.dataset.piso)); });
    return;
  }
  const x = PISOS[n];
  p.innerHTML = `<h2>${x.nombre}</h2><div class="sub">Del guion al anuncio terminado</div>
    <div class="cont"><span><b>${x.agentes.filter((a) => a.estado === 'trabajando' || a.estado === 'revisando').length}</b>trabajando</span><span><b>0</b>en espera</span><span><b>11</b>listos</span></div>
    ${x.agentes.map((a) => `<div class="ag ${a.estado}" data-ag="${a.id}"><img src="${cara(a.id)}" alt=""><div><div class="n">${a.nombre}</div><div class="t">${a.rol} · ${a.tarea}</div></div><span class="estado">${ESTADO[a.estado]}</span></div>`).join('')}`;
  p.querySelectorAll('[data-ag]').forEach((el) => { el.onclick = () => { p.querySelectorAll('.ag').forEach((y) => y.classList.toggle('sel', y === el)); seguir(personajes.find((q) => q.a.id === el.dataset.ag)); }; });
}
let siguiendo = null;
function seguir(p) {
  if (!p) return;
  siguiendo = p;
  const m = p.raiz.getWorldPosition(new THREE.Vector3()).add(new THREE.Vector3(0, 3, 0));
  viajar(m.clone().add(new THREE.Vector3(7, 5, 11)), m, 0.9).then(() => { siguiendo = null; });
}
pintarPanel(null);

const EVENTOS = [
  ['guion', 'Mateo', 'terminó la escena 2 del guion'], ['video', 'Andrés', 'generó el clip 3 de 6'],
  ['calidad', 'Tomás', 'aprobó el clip 2'], ['arte', 'Lucía', 'dejó lista la escena 8'], ['v-plan', 'Julián', 'ajustó el plan a US$4,20'],
];
let iEvento = 0;
function evento(e = EVENTOS[iEvento++ % EVENTOS.length]) {
  const [id, nombre, txt] = e;
  const li = document.createElement('li');
  const h = new Date();
  li.innerHTML = `<img src="${cara(id)}" alt=""><span><b>${nombre}</b> ${txt}</span><time>${h.getHours()}:${String(h.getMinutes()).padStart(2, '0')}</time>`;
  const ul = $('vivo'); ul.prepend(li);
  while (ul.children.length > 4) ul.lastChild.remove();
}
for (let i = 0; i < 3; i++) evento();
if (!GRABAR) setInterval(() => evento(), 7000);
let avisoT;
function aviso(txt) { const e = $('etiqueta'); e.innerHTML = txt; e.style.left = '50%'; e.style.top = '150px'; e.style.opacity = 1; clearTimeout(avisoT); avisoT = setTimeout(() => { e.style.opacity = 0; }, 2800); }

// ---------- puntero: pisos que se iluminan y agentes que se pueden tocar ----------
const rayo = new THREE.Raycaster(), puntero = new THREE.Vector2();
const bandas = PISOS.map((x, n) => {
  const g = new THREE.BoxGeometry(ANCHO + 1.2, ALTO - 0.2, FONDO + 1.2);
  const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: LIMA, transparent: true, opacity: 0, depthWrite: false }));
  m.position.set(0, n * ALTO + ALTO / 2, 0);
  const borde = new THREE.LineSegments(new THREE.EdgesGeometry(g), new THREE.LineBasicMaterial({ color: LIMA, transparent: true, opacity: 0 }));
  m.add(borde); m.userData = { n, borde };
  torre.add(m); return m;
});
let pisoSobre = null, bajo = null;
function marcarPiso(b, x, y) {
  if (pisoSobre && pisoSobre !== b) { pisoSobre.material.opacity = 0; pisoSobre.userData.borde.material.opacity = 0; }
  pisoSobre = b;
  const e = $('etiqueta');
  if (!b) { e.style.opacity = 0; lienzo.style.cursor = ''; return; }
  b.material.opacity = 0.05; b.userData.borde.material.opacity = 0.9; lienzo.style.cursor = 'pointer';
  const x2 = PISOS[b.userData.n];
  e.innerHTML = `<b>${x2.nombre}</b> · ${x2.id === 'video' ? 'clic para entrar' : x2.id === 'lobby' ? 'aquí llegan los encargos' : 'en la versión completa'}`;
  if (x != null) { e.style.left = `${x}px`; e.style.top = `${y}px`; }
  e.style.opacity = 1;
}
const xy = (e) => puntero.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
lienzo.addEventListener('pointerdown', (e) => { bajo = [e.clientX, e.clientY]; });
lienzo.addEventListener('pointermove', (e) => {
  if (modo !== 'torre') return;
  xy(e); rayo.setFromCamera(puntero, camara);
  const h = rayo.intersectObjects(bandas, false)[0];
  marcarPiso(h ? h.object : null, e.clientX, e.clientY);
});
lienzo.addEventListener('pointerup', (e) => {
  if (!bajo || Math.hypot(e.clientX - bajo[0], e.clientY - bajo[1]) > 6) return;
  xy(e); rayo.setFromCamera(puntero, camara);
  if (modo === 'torre') { const h = rayo.intersectObjects(bandas, false)[0]; if (h) entrarPiso(h.object.userData.n); return; }
  if (modo === 'piso') {
    const deEste = personajes.filter((p) => p.piso === pisoActivo);
    const h = rayo.intersectObjects(deEste.map((p) => p.raiz), true)[0];
    if (!h) return;
    const p = deEste.find((q) => { let o = h.object; while (o) { if (o === q.raiz) return true; o = o.parent; } return false; });
    $('panel').querySelector(`[data-ag="${p.a.id}"]`)?.click();
  }
});

// ================= calidad automática =================
const NIVELES = [
  { n: 'alta', dpr: Math.min(devicePixelRatio, 2), brillo: true, sombras: true, espejo: true, ao: true, aa: true },
  { n: 'media', dpr: Math.min(devicePixelRatio, 1.25), brillo: true, sombras: true, espejo: false, ao: false, aa: true },
  { n: 'baja', dpr: 1, brillo: false, sombras: false, espejo: false, ao: false, aa: false },
];
let nivel = 0, auto = true;
if (PARAMS.has('nivel') && !GRABAR) { nivel = Number(PARAMS.get('nivel')); auto = false; }
function aplicarCalidad() {
  const q = NIVELES[nivel];
  render.setPixelRatio(q.dpr); compositor.setPixelRatio(q.dpr);
  brillo.enabled = q.brillo;
  if (render.shadowMap.enabled !== q.sombras) { render.shadowMap.enabled = q.sombras; escena.traverse((o) => { if (o.material) o.material.needsUpdate = true; }); }
  espejo.visible = q.espejo;
  sombraAO.enabled = q.ao || PARAMS.get('ao') === '1'; suavizado.enabled = q.aa; acabado.enabled = nivel < 2;
  $('calidad').textContent = `${auto ? 'Automática · ' : ''}${q.n}`;
  ajustar();
}
$('calidad').onclick = () => { if (auto) { auto = false; nivel = 0; } else if (nivel < 2) nivel++; else { auto = true; nivel = 0; } aplicarCalidad(); };
let cuadros = 0, acum = 0;
function medir(dt) {
  if (!auto || GRABAR) return;
  cuadros++; acum += dt;
  if (acum < 2) return;
  const ms = (acum / cuadros) * 1000; cuadros = 0; acum = 0;
  if (ms > 24 && nivel < 2) { nivel++; aplicarCalidad(); }
}
function ajustar() {
  const w = innerWidth, h = innerHeight;
  camara.aspect = w / h; camara.updateProjectionMatrix();
  render.setSize(w, h, false); compositor.setSize(w, h); brillo.resolution.set(w / 2, h / 2);
}
addEventListener('resize', ajustar);
aplicarCalidad();

// ================= bucle =================
let tTablero = 0;
function vivir(t, dt) {
  moverAutos(dt); moverConfeti(dt);
  luzAntena.visible = t % 1.6 < 0.45;
  acabado.uniforms.t.value = (t * 7.3) % 100;
  if (t - tTablero > 0.12 || t < tTablero) { tTablero = t; dibujarTablero(t); }
  relojEncargo += dt;
  encargo(relojEncargo % CICLO, dt);
  for (const p of personajes) if (p.piso === pisoActivo || pisoActivo == null) pose(p, t, dt);
  if (pisoSobre && modo === 'torre') pisoSobre.userData.borde.material.opacity = 0.6 + Math.sin(t * 4) * 0.3;
}
const reloj = new THREE.Clock();
let tVida = 0;
$('cargando').style.opacity = 0;
setTimeout(() => $('cargando').remove(), 450);
Object.defineProperty(window, '__modo', { get: () => modo });
window.__pesos = () => ({ triangulos: render.info.render.triangles, llamadas: render.info.render.calls });
if (!GRABAR) {
  render.setAnimationLoop(() => {
    const dt = Math.min(reloj.getDelta(), 0.05); tVida += dt;
    medir(dt); pasoViaje(dt);
    if (siguiendo && !viaje) controles.target.lerp(siguiendo.raiz.getWorldPosition(new THREE.Vector3()).add(new THREE.Vector3(0, 3, 0)), k(dt, 3));
    vivir(tVida, dt);
    controles.update();
    compositor.render(dt);
  });
}

// ================= guion del video (solo con ?grabar=1): 22 s =================
if (GRABAR) {
  nivel = Number(PARAMS.get('nivel') || 0); aplicarCalidad();
  $('ayuda').classList.add('oculto');
  let ultimo = 0, dentro = false;
  relojEncargo = -7; // el encargo sube justo cuando la cámara ya está adentro
  const orbita = (t) => { const a = 0.5 + (t / 7) * Math.PI * 1.6, r = 150 - t * 8; return new THREE.Vector3(CENTRO.x + Math.sin(a) * r, 72 - t * 3.4, Math.cos(a) * r); };
  window.__cuadro = (t) => {
    const dt = Math.max(0, t - ultimo); ultimo = t;
    const v = vistaPiso(1);
    if (t < 7) { camara.position.copy(orbita(t)); controles.target.set(CENTRO.x, 44 - t * 4, 0); }
    else if (t < 9) {
      const e = suave((t - 7) / 2);
      camara.position.lerpVectors(orbita(7), new THREE.Vector3(v.pos.x * 1.5, v.pos.y + 10, v.pos.z * 1.5), e);
      controles.target.lerpVectors(new THREE.Vector3(CENTRO.x, 16, 0), v.mira, e);
      marcarPiso(bandas[1]); const el = $('etiqueta'); el.style.left = '44%'; el.style.top = '40%';
    } else {
      if (!dentro) {
        dentro = true; marcarPiso(null); mostrarPiso(1); pintarPanel(1);
        $('entrar').classList.add('oculto'); $('volver').classList.remove('oculto');
        $('miga').innerHTML = `<b>${PISOS[1].nombre}</b> · piso 1 · 6 agentes`;
      }
      const u = t - 9, e = suave(Math.min(1, u / 2));
      const a = 0.62 - u * 0.05, r = 42 - Math.min(u, 6) * 1.6;
      const orb = new THREE.Vector3(Math.sin(a) * r + 2, v.pos.y - Math.min(u, 6) * 0.9, Math.cos(a) * r);
      camara.position.lerpVectors(new THREE.Vector3(v.pos.x * 1.5, v.pos.y + 10, v.pos.z * 1.5), orb, e);
      const m = mateo.raiz.getWorldPosition(new THREE.Vector3()).add(new THREE.Vector3(0, 2.6, 0));
      controles.target.lerpVectors(v.mira, m.lerp(v.mira, 0.35), suave(Math.min(1, u / 3)));
    }
    vivir(t, dt);
    camara.lookAt(controles.target);
    compositor.render(dt);
    return t < Number(PARAMS.get('dur') || 29);
  };
  window.__listo = true;
}
