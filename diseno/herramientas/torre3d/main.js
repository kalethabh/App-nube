// LA OFICINA EN TORRE, en 3D real (paso 1: propuesta, fuera de la app). Lee GET /api/oficina (en vivo, en modo prueba)
// o, sin servidor, la instantánea guardada con el escenario de prueba. Calidad automática: alta, media o baja.
//   ?tema=claro|oscuro  ?calidad=alta|media|baja  ?api=<url del servidor>  #torre | #piso=video | #personaje=video
//   ?grabar=1  sin bucle propio: window.__cuadro(dt) avanza el tiempo y dibuja (para el video cuadro a cuadro)
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { construirTorre, amoblar, yDe, W, D, H, HL, ASC, texVentanas } from './torre.js';
import { Personaje } from './personaje.js';
import { aEscena, leer } from './datos.js';
import { aplicarEscenario } from './escenario.js';

const LIMA = '#9df626';
const Q = new URLSearchParams(location.search);
const VARIANTE = window.__VARIANTE || 'vidrio';
const NOMBRE_VAR = VARIANTE === 'industrial' ? 'Torre industrial · concreto y neón' : 'Torre de vidrio';
const GRABAR = Q.has('grabar');
const BASE = Q.get('api') ?? (location.protocol.startsWith('http') ? '' : null); // abierta como archivo: la instantánea
let tema = Q.get('tema') === 'claro' ? 'claro' : 'oscuro';
let calidadPedida = Q.get('calidad') || 'auto';
let calidad = 'alta';
document.documentElement.dataset.tema = tema;
if (Q.has('captura')) document.documentElement.dataset.captura = '1';

// ------------------------------------------------------------ calidad automática
function calidadInicial() {
  if (calidadPedida !== 'auto') return calidadPedida;
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    const e = gl.getExtension('WEBGL_debug_renderer_info');
    const r = String(gl.getParameter(e ? e.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
    if (/swiftshader|llvmpipe|software|basic render/i.test(r)) return 'baja';
    if (/intel|uhd|iris|mali|adreno|powervr|apple m1/i.test(r) && devicePixelRatio > 1.5) return 'media';
  } catch { return 'baja'; }
  return 'alta';
}

// ------------------------------------------------------------ estado
const lienzoEl = document.getElementById('escena');
let renderer, escena, camara, controles, composer, bloom, torre, sol;
let modelo = null, json = null, fuente = '', chat = [];
const personajes = new Map(); // id -> Personaje
const pisos3d = new Map(); // id -> info
let tiempo = 0;
const t0 = performance.now();
let vista = { modo: 'torre', piso: null, agente: null };
let meta = null; // { pos, target } hacia donde va la cámara
let recorrido = null; // { t, fin }
let girar = !GRABAR;
const capsulas = [];
const cola = [];
let ascY = 0, ascLibre = true;
let particulas;
const prevActivos = new Set(), prevHechos = new Map();
let primeraCarga = true;

// ------------------------------------------------------------ armar la escena
function armar() {
  if (renderer) { renderer.dispose(); renderer.forceContextLoss?.(); }
  calidad = calidad || 'alta';
  const claro = tema === 'claro';
  renderer = new THREE.WebGLRenderer({ canvas: lienzoEl, antialias: calidad !== 'baja', powerPreference: 'high-performance', preserveDrawingBuffer: GRABAR || Q.has('captura') });
  renderer.setPixelRatio(Math.min(devicePixelRatio, calidad === 'alta' ? 2 : calidad === 'media' ? 1.25 : 1));
  renderer.setSize(innerWidth, innerHeight, false);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = claro ? 0.9 : 1.05;
  renderer.shadowMap.enabled = calidad !== 'baja';
  renderer.shadowMap.type = calidad === 'alta' ? THREE.PCFSoftShadowMap : THREE.PCFShadowMap;
  escena = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  escena.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  escena.environmentIntensity = claro ? 0.7 : 0.35;
  escena.background = cielo(claro);
  escena.fog = new THREE.Fog(claro ? '#e9ebec' : '#07080b', claro ? 90 : 70, claro ? 280 : 190);
  camara = new THREE.PerspectiveCamera(38, innerWidth / innerHeight, 0.1, 600);
  camara.position.set(34, 26, 44);
  controles = new OrbitControls(camara, renderer.domElement);
  controles.enableDamping = true;
  controles.target.set(0, 14, 0);
  controles.maxPolarAngle = Math.PI * 0.49;
  controles.minDistance = 3;
  controles.maxDistance = 110;
  controles.addEventListener('start', () => { girar = false; recorrido = null; meta = null; });
  // luces
  escena.add(new THREE.HemisphereLight(claro ? '#ffffff' : '#41506e', claro ? '#c9c6bd' : '#09090b', claro ? 1.1 : 0.45));
  sol = new THREE.DirectionalLight(claro ? '#fff3df' : '#9fb3ff', claro ? 2.6 : 0.7);
  sol.position.set(-30, 60, 40);
  sol.castShadow = calidad !== 'baja';
  sol.shadow.mapSize.setScalar(calidad === 'alta' ? 2048 : 1024);
  Object.assign(sol.shadow.camera, { left: -26, right: 26, top: 40, bottom: -8, near: 10, far: 140 });
  sol.shadow.bias = -0.0004;
  sol.shadow.normalBias = 0.03;
  sol.target.position.set(0, 14, 0);
  escena.add(sol, sol.target);
  ciudad(claro);
  // la torre
  torre = construirTorre({ variante: VARIANTE, claro, calidad, pisos: modelo.pisos, lima: LIMA });
  escena.add(torre.raiz);
  pisos3d.clear(); personajes.clear();
  let idx = 0;
  torre.pisos.forEach((info) => {
    pisos3d.set(info.id, info);
    const p = modelo.pisos.find((x) => x.id === info.id);
    amoblar(info, p || { agentes: [] }, { claro, calidad, variante: VARIANTE, lima: LIMA });
    letrero(info, p, claro);
    if (!p) return;
    p.agentes.forEach((a) => {
      const puesto = info.puestos.find((x) => x.agente === a.id);
      if (!puesto) return;
      const per = new Personaje({ ...a, tono: p.tono, idx: idx++ }, { lima: LIMA });
      per.root.position.copy(puesto.pos);
      per.root.rotation.y = puesto.ry;
      info.grupo.add(per.root);
      per.estado = a.estado;
      if (info.id === 'coordinacion') per.sinMesa = true;
      else { per.herrMesa.position.copy(puesto.pos).add(new THREE.Vector3(-0.32, 1.08, -0.52)); per.herrMesa.rotation.y = 0.6; info.grupo.add(per.herrMesa); }
      personajes.set(a.id, per);
    });
    // caja invisible para tocar el piso
    const caja = new THREE.Mesh(new THREE.BoxGeometry(W, info.alto, D), new THREE.MeshBasicMaterial({ visible: false }));
    caja.position.y = info.alto / 2;
    caja.userData.piso = info.id;
    info.grupo.add(caja);
    info.caja = caja;
  });
  particulas = new Particulas(calidad === 'baja' ? 160 : 500);
  escena.add(particulas.puntos);
  // efectos
  if (calidad !== 'baja') {
    composer = new EffectComposer(renderer);
    composer.addPass(new RenderPass(escena, camara));
    bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight).multiplyScalar(calidad === 'alta' ? 1 : 0.5), claro ? 0.15 : 0.4, 0.35, claro ? 1.1 : 0.88);
    composer.addPass(bloom);
    composer.addPass(new OutputPass());
  } else composer = null;
  capsulas.length = 0;
  cola.length = 0;
  ascLibre = true;
  pintarDatos();
  aplicarVista(true);
}

function cielo(claro) {
  const c = document.createElement('canvas');
  c.width = 4; c.height = 512;
  const x = c.getContext('2d');
  const g = x.createLinearGradient(0, 0, 0, 512);
  if (claro) { g.addColorStop(0, '#dfe5ea'); g.addColorStop(0.6, '#f2f3f1'); g.addColorStop(1, '#fafaf7'); }
  else { g.addColorStop(0, '#04050a'); g.addColorStop(0.55, '#0b0f18'); g.addColorStop(1, '#141820'); }
  x.fillStyle = g; x.fillRect(0, 0, 4, 512);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function ciudad(claro) {
  const suelo = new THREE.Mesh(new THREE.CircleGeometry(260, 64), new THREE.MeshStandardMaterial({ color: claro ? '#dcdad4' : '#0b0c0e', roughness: 0.95 }));
  suelo.rotation.x = -Math.PI / 2; suelo.position.y = -0.33; suelo.receiveShadow = calidad !== 'baja';
  escena.add(suelo);
  const plaza = new THREE.Mesh(new THREE.BoxGeometry(34, 0.3, 26), new THREE.MeshStandardMaterial({ color: claro ? '#eceae4' : '#17181b', roughness: 0.7 }));
  plaza.position.y = -0.33; plaza.receiveShadow = calidad !== 'baja';
  escena.add(plaza);
  const lineas = new THREE.GridHelper(34, 34, claro ? '#c8c6bf' : '#22252b', claro ? '#c8c6bf' : '#1b1d22');
  lineas.position.y = -0.17; lineas.scale.z = 26 / 34;
  escena.add(lineas);
  const n = calidad === 'baja' ? 60 : 140;
  const tex = texVentanas(claro);
  const mat = new THREE.MeshStandardMaterial({ color: claro ? '#ffffff' : '#111318', map: tex, emissiveMap: claro ? null : tex, emissive: new THREE.Color(claro ? '#000000' : '#ffffff'), emissiveIntensity: claro ? 0 : 0.55, roughness: 0.7 });
  const inst = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), mat, n);
  const m = new THREE.Matrix4();
  let s = 7;
  const azar = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < n; i++) {
    const a = azar() * Math.PI * 2, r = 48 + azar() * 90;
    const h = 8 + azar() * azar() * 70, w = 6 + azar() * 10;
    m.compose(new THREE.Vector3(Math.cos(a) * r, h / 2 - 0.3, Math.sin(a) * r), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), azar()), new THREE.Vector3(w, h, w * (0.6 + azar() * 0.6)));
    inst.setMatrixAt(i, m);
  }
  escena.add(inst);
}

// ------------------------------------------------------------ letreros, pantallas y datos
function letrero(info, p, claro) {
  const c = document.createElement('canvas');
  c.width = 768; c.height = 128;
  info.letrero = { c, x: c.getContext('2d') };
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  info.letrero.t = t;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 0.7), new THREE.MeshStandardMaterial({ map: t, emissiveMap: t, emissive: new THREE.Color('#ffffff'), emissiveIntensity: claro ? 0.15 : 0.5, transparent: true }));
  m.position.set(-W / 2 + 2.4, info.alto - 0.52, D / 2 + 0.25);
  info.grupo.add(m);
}
function dibujarLetrero(info, p) {
  const { x, c, t } = info.letrero;
  x.clearRect(0, 0, c.width, c.height);
  x.fillStyle = 'rgba(10,10,11,.88)'; x.fillRect(0, 0, c.width, c.height);
  x.fillStyle = p ? p.tono : LIMA; x.fillRect(0, 0, 14, c.height);
  x.fillStyle = '#8e8e94'; x.font = '600 34px "Geist Mono", monospace'; x.textBaseline = 'middle';
  x.fillText(`P${p ? p.n : 0}`, 34, c.height / 2);
  x.fillStyle = '#f4f4f2'; x.font = '700 46px "Bricolage Grotesque", sans-serif';
  x.fillText(p ? p.nombre : 'Lobby', 110, c.height / 2 + 2);
  t.needsUpdate = true;
}
const imagenes = new Map();
function imagen(url) {
  if (!url) return null;
  const u = (fuente !== 'vivo' && window.__IMAGENES?.[url]) || (url.startsWith('http') ? url : `${BASE}${url}`);
  if (!imagenes.has(u)) {
    const im = new Image();
    im.crossOrigin = 'anonymous';
    im.onload = () => pintarDatos();
    im.onerror = () => imagenes.set(u, null);
    im.src = u;
    imagenes.set(u, im);
  }
  const im = imagenes.get(u);
  return im && im.complete && im.naturalWidth ? im : null;
}
function recortar(x, txt, ancho) { let s = String(txt || ''); while (s && x.measureText(s).width > ancho) s = s.slice(0, -2); return s === String(txt || '') ? s : `${s}…`; }
function dibujarPantalla(pt, a, tono) {
  const { x, c, t, mat } = pt;
  const w = c.width, h = c.height;
  const vivo = a && (a.estado === 'trabajando' || a.estado === 'revisando');
  const alerta = a && (a.estado === 'necesita' || a.estado === 'error');
  x.fillStyle = '#0b0c0e'; x.fillRect(0, 0, w, h);
  if (!a) { t.needsUpdate = true; return; }
  x.fillStyle = vivo ? LIMA : alerta ? '#ff4b4b' : '#2a2b30'; x.fillRect(0, 0, w, 30);
  x.fillStyle = vivo || alerta ? '#0a0a0b' : '#9a9aa0'; x.font = '700 17px "Geist", sans-serif'; x.textBaseline = 'middle';
  x.fillText((alerta ? (a.estado === 'error' ? 'SE FRENÓ' : 'TE NECESITA') : vivo ? (a.estado === 'revisando' ? 'REVISANDO' : 'TRABAJANDO') : a.estado === 'pronto' ? 'EN OBRA' : 'LIBRE') + ' · ' + String(a.paso || '').toUpperCase(), 12, 16);
  const im = vivo || alerta ? imagen(a.tarea?.vista?.url) : null;
  let tx = 14;
  if (im) { const ih = h - 46, iw = Math.min(ih * (im.naturalWidth / im.naturalHeight), w * 0.42); x.drawImage(im, 12, 38, iw, ih); tx = 24 + iw; }
  x.fillStyle = vivo ? '#f4f4f2' : '#8e8e94'; x.font = '600 21px "Geist", sans-serif';
  const tit = vivo || alerta ? a.tarea?.titulo || (a.necesita?.[0]?.titulo ?? '') : a.ultimoHecho || 'Esperando un encargo';
  x.fillText(recortar(x, tit, w - tx - 12), tx, 58);
  x.font = '400 18px "Geist", sans-serif'; x.fillStyle = '#b4b4b8';
  x.fillText(recortar(x, vivo || alerta ? a.tarea?.detalle || a.necesita?.[0]?.detalle || '' : `${a.nombre} · ${a.rol}`, w - tx - 12), tx, 88);
  if (vivo) {
    const pct = a.pct ?? (a.estado === 'revisando' ? 40 : 55);
    x.fillStyle = '#26272c'; x.fillRect(tx, h - 30, w - tx - 70, 10);
    x.fillStyle = LIMA; x.fillRect(tx, h - 30, ((w - tx - 70) * pct) / 100, 10);
    x.fillStyle = '#f4f4f2'; x.font = '700 20px "Geist Mono", monospace'; x.fillText(`${pct}%`, w - 60, h - 25);
  }
  mat.emissiveIntensity = vivo ? (tema === 'claro' ? 0.55 : 0.62) : alerta ? 0.55 : 0.1;
  t.needsUpdate = true;
}
function dibujarPizarra(pt, p) {
  const { x, c, t, mat } = pt;
  const w = c.width, h = c.height;
  x.fillStyle = '#0b0c0e'; x.fillRect(0, 0, w, h);
  x.fillStyle = p.tono; x.fillRect(0, 0, 10, h);
  x.fillStyle = '#f4f4f2'; x.font = '700 40px "Bricolage Grotesque", sans-serif'; x.textBaseline = 'top';
  x.fillText(p.nombre, 30, 24);
  const k = p.contadores;
  [[`${k.trabajando}`, 'trabajando', LIMA], [`${k.espera}`, 'en espera', '#f5c451'], [`${k.listos}`, 'listos', '#b4b4b8']].forEach(([n, l, col], i) => {
    x.fillStyle = col; x.font = '700 64px "Geist", sans-serif'; x.fillText(n, 30 + i * 200, 92);
    x.fillStyle = '#8e8e94'; x.font = '500 22px "Geist", sans-serif'; x.fillText(l, 30 + i * 200, 166);
  });
  mat.emissiveIntensity = tema === 'claro' ? 0.7 : 0.9;
  t.needsUpdate = true;
}
function dibujarMando(pt) {
  const { x, c, t, mat } = pt;
  const w = c.width, h = c.height;
  x.fillStyle = '#0b0c0e'; x.fillRect(0, 0, w, h);
  const nec = modelo.pisos.find((p) => p.id === 'coordinacion')?.necesita[0];
  const ancho = nec ? w * 0.56 : w;
  x.fillStyle = '#f4f4f2'; x.font = '700 28px "Bricolage Grotesque", sans-serif'; x.textBaseline = 'top';
  x.fillText('Hoy en la torre', 24, 16);
  modelo.pisos.filter((p) => p.id !== 'coordinacion').forEach((p, i) => {
    const y = 60 + i * 24;
    x.fillStyle = p.tono; x.fillRect(24, y + 4, 10, 10);
    x.fillStyle = '#b4b4b8'; x.font = '500 16px "Geist", sans-serif'; x.fillText(recortar(x, p.nombre, ancho - 190), 44, y);
    x.fillStyle = p.contadores.trabajando ? LIMA : '#5c5c63'; x.fillText(`${p.contadores.trabajando} trabajando`, ancho - 130, y);
  });
  if (nec) {
    const bx = w * 0.6, bw = w - bx - 20;
    x.fillStyle = '#ff4b4b'; x.fillRect(bx, 16, bw, h - 32);
    x.fillStyle = '#0a0a0b'; x.font = '700 18px "Geist", sans-serif'; x.fillText('TE NECESITA', bx + 14, 28);
    x.font = '500 17px "Geist", sans-serif';
    let lin = '', yy = 58;
    for (const pal of nec.titulo.split(' ')) { if (x.measureText(`${lin} ${pal}`).width > bw - 28) { x.fillText(lin, bx + 14, yy); yy += 22; lin = pal; } else lin = lin ? `${lin} ${pal}` : pal; }
    x.fillText(lin, bx + 14, yy);
  }
  mat.emissiveIntensity = tema === 'claro' ? 0.8 : 1.0;
  t.needsUpdate = true;
}
function pintarDatos() {
  if (!torre) return;
  for (const info of torre.pisos) {
    const p = modelo.pisos.find((x) => x.id === info.id);
    dibujarLetrero(info, p);
    if (!p) continue;
    if (info.id === 'coordinacion') dibujarMando(info.puestos[0].pantalla);
    else for (const pu of info.puestos) dibujarPantalla(pu.pantalla, p.agentes.find((a) => a.id === pu.agente), p.tono);
    if (info.pizarra) dibujarPizarra(info.pizarra, p);
  }
  for (const p of modelo.pisos) for (const a of p.agentes) { const per = personajes.get(a.id); if (per) per.estado = a.estado; }
  hud();
}

async function actualizar() {
  const r = await leer(BASE, window.__INSTANTANEA, aplicarEscenario, GRABAR ? () => tiempo + 2.3 : () => (performance.now() - t0) / 1000);
  if (!r) return;
  fuente = r.fuente;
  json = r.json;
  const nuevo = aEscena(json);
  const activos = new Set();
  for (const p of nuevo.pisos) for (const a of p.agentes) {
    if (a.estado === 'trabajando' || a.estado === 'revisando') activos.add(`${p.id}:${a.id}`);
    const antes = prevHechos.get(a.id);
    if (antes != null && a.hechos > antes) { const per = personajes.get(a.id); if (per) { per.celebrar(); estallar(a.id); } }
    prevHechos.set(a.id, a.hechos);
  }
  // encargos que llegan: cada agente que empieza a trabajar recibe su cápsula desde el lobby
  const llegan = [...activos].filter((k) => !prevActivos.has(k));
  const porPiso = [...new Set(llegan.map((k) => k.split(':')[0]))];
  if (recorrido) { /* el recorrido manda su propia cápsula */ } else if (!primeraCarga) porPiso.forEach((id) => cola.push({ de: 0, a: kDe(id), agente: llegan.find((k) => k.startsWith(id))?.split(':')[1] }));
  else if (porPiso.length) cola.push({ de: 0, a: kDe(porPiso[0]), agente: llegan.find((k) => k.startsWith(porPiso[0]))?.split(':')[1] });
  prevActivos.clear(); activos.forEach((k) => prevActivos.add(k));
  primeraCarga = false;
  const cambia = !modelo;
  modelo = nuevo;
  if (cambia) return;
  pintarDatos();
  if (BASE === null) { chat = window.__CHAT || []; return; }
  try {
    const rc = await fetch(`${BASE}/api/oficina/chat`, { cache: 'no-store' });
    if (rc.ok) chat = (await rc.json()).mensajes || [];
  } catch { chat = window.__CHAT || []; }
}
const kDe = (id) => ({ video: 1, imagen: 2, investigacion: 3, landing: 4, whatsapp: 5, analisis: 6, coordinacion: 7 })[id] ?? 0;

// ------------------------------------------------------------ encargos: cápsulas de luz por el ascensor
class Capsula {
  constructor({ de, a, agente }) {
    this.de = de; this.a = a; this.agente = agente;
    const g = new THREE.Group();
    const m = new THREE.Mesh(new THREE.CapsuleGeometry(0.16, 0.34, 6, 14), new THREE.MeshStandardMaterial({ color: LIMA, emissive: new THREE.Color(LIMA), emissiveIntensity: 3.2 }));
    m.rotation.z = Math.PI / 2;
    const halo = new THREE.Mesh(new THREE.SphereGeometry(0.42, 16, 12), new THREE.MeshBasicMaterial({ color: LIMA, transparent: true, opacity: 0.12, depthWrite: false, blending: THREE.AdditiveBlending }));
    g.add(m, halo);
    if (calidad !== 'baja') { const l = new THREE.PointLight(LIMA, 6, 6, 2); g.add(l); }
    escena.add(g);
    this.g = g;
    // recorrido: desde su piso hasta el puente, sube/baja con la cabina, cruza el puente y llega al puesto
    const pD = puntoDe(de, null), pA = puntoDe(a, agente);
    const puente = (k) => new THREE.Vector3(W / 2 + 0.6, yDe(k) + 1.25, ASC.z);
    const enAsc = (k) => new THREE.Vector3(ASC.x, yDe(k) + 1.25, ASC.z);
    this.tramos = [[pD, puente(de), 1.1], [puente(de), enAsc(de), 0.6], [enAsc(de), enAsc(a), Math.max(3, Math.abs(a - de) * 0.7), true], [enAsc(a), puente(a), 0.6], [puente(a), pA, 1.4]];
    this.i = 0; this.u = 0; this.listo = false;
  }
  update(dt) {
    const tr = this.tramos[this.i];
    this.u += dt / tr[2];
    const e = this.u < 1 ? (tr[3] ? suave(this.u) : this.u) : 1;
    this.g.position.lerpVectors(tr[0], tr[1], e);
    this.g.children[0].rotation.x += dt * 3;
    if (tr[3]) ascY = this.g.position.y - 1.25;
    if (Math.random() < 0.5) particulas.lanzar(this.g.position, LIMA, 1, 0.25);
    if (this.u >= 1) { this.u = 0; this.i++; if (this.i >= this.tramos.length) { this.listo = true; particulas.lanzar(this.g.position, LIMA, 40, 1.6); escena.remove(this.g); } }
  }
}
const suave = (u) => u * u * (3 - 2 * u);
function puntoDe(k, agente) {
  const info = torre.pisos[k];
  if (k === 0) return info.bandeja ? info.bandeja.clone().setY(info.bandeja.y) : new THREE.Vector3(3, 1.25, 0);
  const pu = info.puestos.find((x) => x.agente === agente) || info.puestos[0];
  const v = pu ? pu.pos.clone() : new THREE.Vector3(0, 0, 0);
  v.y = info.y + 1.35; v.z += 0.2;
  return v;
}

class Particulas {
  constructor(n) {
    this.n = n;
    this.pos = new Float32Array(n * 3); this.vel = new Float32Array(n * 3); this.vida = new Float32Array(n); this.col = new Float32Array(n * 3);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    g.setAttribute('color', new THREE.BufferAttribute(this.col, 3));
    const c = document.createElement('canvas'); c.width = c.height = 32;
    const x = c.getContext('2d'); const gr = x.createRadialGradient(16, 16, 0, 16, 16, 16); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = gr; x.fillRect(0, 0, 32, 32);
    this.puntos = new THREE.Points(g, new THREE.PointsMaterial({ size: 0.22, map: new THREE.CanvasTexture(c), vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    this.puntos.frustumCulled = false;
    this.sig = 0;
    for (let i = 0; i < n; i++) this.pos[i * 3 + 1] = -999;
  }
  lanzar(p, color, cuantas, fuerza) {
    const c = new THREE.Color(color);
    for (let k = 0; k < cuantas; k++) {
      const i = this.sig = (this.sig + 1) % this.n;
      this.pos.set([p.x, p.y, p.z], i * 3);
      const a = Math.random() * Math.PI * 2, b = Math.random() * Math.PI - Math.PI / 2;
      this.vel.set([Math.cos(a) * Math.cos(b) * fuerza, Math.abs(Math.sin(b)) * fuerza * 1.4 + 0.2, Math.sin(a) * Math.cos(b) * fuerza], i * 3);
      this.vida[i] = 0.8 + Math.random() * 0.9;
      this.col.set([c.r, c.g, c.b], i * 3);
    }
  }
  update(dt) {
    for (let i = 0; i < this.n; i++) {
      if (this.vida[i] <= 0) { this.pos[i * 3 + 1] = -999; continue; }
      this.vida[i] -= dt;
      this.vel[i * 3 + 1] -= dt * 1.2;
      for (let j = 0; j < 3; j++) this.pos[i * 3 + j] += this.vel[i * 3 + j] * dt;
      const f = Math.max(0, Math.min(1, this.vida[i]));
      this.col[i * 3] *= 0.995; this.col[i * 3 + 1] *= 0.995 + 0 * f; this.col[i * 3 + 2] *= 0.995;
    }
    this.puntos.geometry.attributes.position.needsUpdate = true;
    this.puntos.geometry.attributes.color.needsUpdate = true;
  }
}
function estallar(id) {
  const per = personajes.get(id);
  if (!per) return;
  const v = new THREE.Vector3(); per.root.getWorldPosition(v); v.y += 1.9;
  particulas.lanzar(v, LIMA, 70, 2.2);
  particulas.lanzar(v, '#ffffff', 25, 1.6);
}

// ------------------------------------------------------------ cámara: torre, piso y personaje
function metaDe(v) {
  if (v.modo === 'piso' && pisos3d.has(v.piso)) {
    const info = pisos3d.get(v.piso);
    const y = info.y + info.alto * 0.45;
    return { pos: new THREE.Vector3(0.6, info.y + 1.8, 12.2), target: new THREE.Vector3(0.2, info.y + 1.45, -0.8) };
  }
  if (v.modo === 'personaje' && personajes.has(v.agente)) {
    const per = personajes.get(v.agente);
    const w = new THREE.Vector3(); per.root.getWorldPosition(w);
    const frente = new THREE.Vector3(0, 0, 1).applyAxisAngle(new THREE.Vector3(0, 1, 0), per.root.rotation.y);
    let lado = new THREE.Vector3(frente.z, 0, -frente.x);
    if (lado.z < 0) lado.negate(); // del lado abierto de la torre (el frente)
    const pos = w.clone().addScaledVector(lado, 2.15).addScaledVector(frente, -0.55).setY(w.y + 1.8);
    return { pos, target: w.clone().addScaledVector(frente, 0.55).setY(w.y + 1.22) };
  }
  return { pos: new THREE.Vector3(33, 22, 44), target: new THREE.Vector3(0, 15.5, 0) };
}
function aplicarVista(inmediato = false) {
  meta = metaDe(vista);
  if (inmediato) { camara.position.copy(meta.pos); controles.target.copy(meta.target); meta = null; }
  girar = vista.modo === 'torre' && !GRABAR && !Q.has('captura');
  hud();
}
function irA(v) { vista = { modo: 'torre', piso: null, agente: null, ...v }; recorrido = null; aplicarVista(); }

// el recorrido del video (y del botón «Recorrido»): torre → encargo por el ascensor → piso → personaje
const RECORRIDO = 22;
const RUTA = { piso: 'landing', agente: 'l-investigacion' }; // el encargo de la landing llega en el escenario de prueba
function camaraRecorrido(t) {
  const lerp = (a, b, u) => a.clone().lerp(b, suave(Math.min(1, Math.max(0, u))));
  const orbita = (tt) => { const ang = -0.5 + (tt / 6.2) * 1.15; const r = 60; return { pos: new THREE.Vector3(Math.sin(ang) * r, 27 - tt * 1.2, Math.cos(ang) * r), target: new THREE.Vector3(0, 14 - tt * 0.6, 0) }; };
  if (t < 6.2) return orbita(t);
  const y = Math.max(ascY, 0);
  const asc = { pos: new THREE.Vector3(ASC.x + 8.5, y + 3.4, ASC.z + 9.5), target: new THREE.Vector3(ASC.x - 1.5, y + 1.3, ASC.z) };
  const piso = metaDe({ modo: 'piso', piso: RUTA.piso });
  const per = metaDe({ modo: 'personaje', agente: RUTA.agente });
  if (t < 7.6) { const a0 = orbita(6.2); const u = (t - 6.2) / 1.4; return { pos: lerp(a0.pos, asc.pos, u), target: lerp(a0.target, asc.target, u) }; }
  if (t < 10.2) return asc;
  if (t < 12.6) { const u = (t - 10.2) / 2.4; return { pos: lerp(asc.pos, piso.pos, u), target: lerp(asc.target, piso.target, u) }; }
  const paneo = (u) => ({ pos: piso.pos.clone().add(new THREE.Vector3(-2.4 + u * 4.8, -0.2, -1.2)), target: piso.target.clone().add(new THREE.Vector3(-2 + u * 4, 0, 0)) });
  if (t < 12.9) { const u = (t - 12.6) / 0.3; const p0 = paneo(0); return { pos: lerp(piso.pos, p0.pos, u), target: lerp(piso.target, p0.target, u) }; }
  if (t < 15.4) return paneo((t - 12.9) / 2.5);
  if (t < 17.6) { const u = (t - 15.4) / 2.2; const p1 = paneo(1); return { pos: lerp(p1.pos, per.pos, u), target: lerp(p1.target, per.target, u) }; }
  const u = (t - 17.6) / 4.4;
  return { pos: per.pos.clone().sub(per.target).applyAxisAngle(new THREE.Vector3(0, 1, 0), -u * 0.55).multiplyScalar(1 - u * 0.12).add(per.target), target: per.target };
}

// ------------------------------------------------------------ HUD (HTML)
const $ = (s) => document.querySelector(s);
function hud() {
  if (!modelo) return;
  const enPiso = vista.modo !== 'torre' ? modelo.pisos.find((p) => p.id === (vista.piso || personajeDep(vista.agente))) : null;
  $('#titulo-var').textContent = NOMBRE_VAR;
  $('#fuente').innerHTML = fuente === 'vivo' ? '<span class="vivo"></span>En vivo · datos de la app (modo prueba)' : '<span class="punto"></span>Instantánea de la app · escenario de prueba';
  $('#calidad').textContent = `Calidad: ${calidadPedida === 'auto' ? 'automática · ' : ''}${calidad}`;
  $('#tema').textContent = tema === 'claro' ? 'Oscuro' : 'Claro';
  $('#directorio').innerHTML = modelo.pisos.map((p) => {
    const k = p.contadores;
    const alerta = p.necesita.length || p.falla;
    return `<button class="fila ${alerta ? 'alerta' : ''} ${enPiso?.id === p.id ? 'activo' : ''}" data-piso="${p.id}"><span class="num">P${p.n}</span><span class="tono" style="background:${p.tono}"></span><span class="nom">${p.nombre}${p.pronto ? ' <em>en obra</em>' : ''}</span>
      <span class="cont"><b class="t" title="trabajando">${k.trabajando ? '<span class="vivo"></span>' : '●'} ${k.trabajando}</b><b class="e" title="en espera">◷ ${k.espera}</b><b class="l" title="listos hoy">✓ ${k.listos}</b></span></button>`;
  }).join('') + `<button class="fila" data-piso="lobby"><span class="num">P0</span><span class="tono" style="background:#7a7a7f"></span><span class="nom">Lobby <em>entran tus encargos</em></span><span class="cont"><b>${capsulas.length + cola.length} en camino</b></span></button>`;
  const lateral = $('#lateral');
  document.body.classList.toggle('con-lateral', Boolean(enPiso));
  if (!enPiso) { lateral.hidden = true; return; }
  lateral.hidden = false;
  $('#l-titulo').textContent = enPiso.nombre;
  $('#l-tono').style.background = enPiso.tono;
  $('#l-sub').textContent = `P${enPiso.n} · ${enPiso.contadores.trabajando} trabajando · ${enPiso.contadores.espera} en espera · ${enPiso.contadores.listos} listos`;
  $('#l-estaciones').innerHTML = enPiso.agentes.map((a, i) => {
    const pct = a.estado === 'trabajando' || a.estado === 'revisando' ? a.pct ?? 50 : a.estado === 'libre' && a.hechos ? 100 : 0;
    return `<div class="est ${a.estado}" data-agente="${a.id}"><div class="est-a"><span>${i + 1} · ${a.paso}</span><span class="punto p-${a.estado}"></span></div><b>${a.nombre}</b><small>${a.estado === 'necesita' && a.necesita[0] ? `Te necesita: ${a.necesita[0].titulo.replace(/^Producir «.*» sale como máximo /, 'aprobar ')}` : a.tarea?.detalle || a.tarea?.titulo || ({ libre: 'Libre', esperando: 'Esperando su turno', error: 'Se frenó', pronto: 'En obra' }[a.estado] || a.estado)}</small><i><u style="width:${pct}%"></u></i></div>`;
  }).join('');
  const msgs = (chat.length ? chat : window.__CHAT || []).slice(-5);
  const chatEl = $('#l-chat');
  chatEl.innerHTML = msgs.map((m) => `<div class="msg ${m.de === 'tu' ? 'yo' : ''}">${m.de === 'tu' ? '' : '<span class="av">V</span>'}<p>${String(m.texto).replace(/[<>]/g, '').slice(0, 220)}</p></div>`).join('') + (enPiso.necesita[0] ? `<div class="decision"><b>Te necesita</b><p>${enPiso.necesita[0].titulo}</p><div><button class="btn lima" data-decidir="${enPiso.id}">Dale</button><button class="btn" data-decidir="${enPiso.id}">Ver detalle</button></div></div>` : '');
  chatEl.scrollTop = chatEl.scrollHeight;
}
const personajeDep = (id) => modelo?.pisos.find((p) => p.agentes.some((a) => a.id === id))?.id;
function decision(id) {
  const p = modelo.pisos.find((x) => x.id === id);
  const n = p?.necesita?.[0];
  const d = $('#decision');
  if (!n) { d.hidden = true; return; }
  d.hidden = false;
  d.querySelector('.d-piso').textContent = `P${p.n} · ${p.nombre}`;
  d.querySelector('.d-tit').textContent = n.titulo;
  d.querySelector('.d-det').textContent = n.detalle || '';
}
function enlazarHud() {
  $('#directorio').addEventListener('click', (e) => {
    const b = e.target.closest('[data-piso]');
    if (!b) return;
    const id = b.dataset.piso;
    if (id === 'lobby') return irA({ modo: 'piso', piso: 'lobby' });
    const p = modelo.pisos.find((x) => x.id === id);
    irA({ modo: 'piso', piso: id });
    if (p?.necesita.length) decision(id);
  });
  $('#lateral').addEventListener('click', (e) => {
    const a = e.target.closest('[data-agente]');
    if (a) irA({ modo: 'personaje', agente: a.dataset.agente });
    const d = e.target.closest('[data-decidir]');
    if (d) decision(d.dataset.decidir);
  });
  $('#volver').addEventListener('click', () => irA({ modo: 'torre' }));
  $('#subir').addEventListener('click', () => moverPiso(1));
  $('#bajar').addEventListener('click', () => moverPiso(-1));
  $('#girar').addEventListener('click', () => { irA({ modo: 'torre' }); girar = true; });
  $('#recorrido').addEventListener('click', () => { recorrido = { t: 0 }; girar = false; vista = { modo: 'torre' }; hud(); });
  $('#tema').addEventListener('click', () => { tema = tema === 'claro' ? 'oscuro' : 'claro'; document.documentElement.dataset.tema = tema; armar(); });
  $('#calidad').addEventListener('click', () => { const orden = ['auto', 'alta', 'media', 'baja']; calidadPedida = orden[(orden.indexOf(calidadPedida) + 1) % 4]; calidad = calidadPedida === 'auto' ? calidadInicial() : calidadPedida; armar(); });
  $('#decision').addEventListener('click', (e) => { if (e.target.closest('[data-cerrar]')) $('#decision').hidden = true; });
  // tocar la escena: un agente, un piso o volver
  const ray = new THREE.Raycaster();
  let abajo = null;
  lienzoEl.addEventListener('pointerdown', (e) => { abajo = [e.clientX, e.clientY]; });
  lienzoEl.addEventListener('pointerup', (e) => {
    if (!abajo || Math.hypot(e.clientX - abajo[0], e.clientY - abajo[1]) > 6) return;
    ray.setFromCamera(new THREE.Vector2((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1), camara);
    const golpes = ray.intersectObjects(escena.children, true);
    const ag = golpes.find((g) => g.object.userData.agente);
    if (ag && vista.modo !== 'torre') return irA({ modo: 'personaje', agente: ag.object.userData.agente });
    const pi = golpes.find((g) => g.object.userData.piso);
    if (pi) { const id = pi.object.userData.piso; irA({ modo: 'piso', piso: id }); if (modelo.pisos.find((x) => x.id === id)?.necesita.length) decision(id); }
  });
  addEventListener('resize', () => { renderer.setSize(innerWidth, innerHeight, false); camara.aspect = innerWidth / innerHeight; camara.updateProjectionMatrix(); composer?.setSize(innerWidth, innerHeight); });
}
function moverPiso(d) {
  const orden = ['lobby', 'video', 'imagen', 'investigacion', 'landing', 'whatsapp', 'analisis', 'coordinacion'];
  const actual = vista.piso ? orden.indexOf(vista.piso) : d > 0 ? -1 : orden.length;
  irA({ modo: 'piso', piso: orden[Math.max(0, Math.min(orden.length - 1, actual + d))] });
}

// ------------------------------------------------------------ cada cuadro
const vCam = new THREE.Vector3();
let desvio = 0;
let fpsT = 0, fpsN = 0, bajadas = 0;
function cuadro(dt) {
  tiempo += dt;
  // cámara
  if (recorrido) {
    const antes = recorrido.t;
    recorrido.t += dt;
    if (antes < 5 && recorrido.t >= 5) cola.unshift({ de: 0, a: kDe(RUTA.piso), agente: RUTA.agente });
    if (antes < 10.2 && recorrido.t >= 10.2) { vista = { modo: 'piso', piso: RUTA.piso }; hud(); }
    const c = camaraRecorrido(recorrido.t);
    camara.position.copy(c.pos); controles.target.copy(c.target);
    if (recorrido.t >= RECORRIDO && !GRABAR) { recorrido = null; vista = { modo: 'personaje', agente: RUTA.agente }; }
  } else if (meta) {
    const k = 1 - Math.pow(0.0025, dt);
    camara.position.lerp(meta.pos, k); controles.target.lerp(meta.target, k);
    if (camara.position.distanceTo(meta.pos) < 0.05) meta = null;
  } else if (girar) {
    const off = camara.position.clone().sub(controles.target).applyAxisAngle(new THREE.Vector3(0, 1, 0), dt * 0.06);
    camara.position.copy(controles.target).add(off);
  }
  if (!recorrido) controles.update();
  camara.lookAt(controles.target);
  const quiere = innerWidth < 760 ? 0 : vista.modo === 'torre' && !recorrido ? -170 : vista.modo === 'torre' ? 0 : 150;
  desvio += (quiere - desvio) * Math.min(1, dt * 4);
  camara.setViewOffset(innerWidth, innerHeight, desvio, 0, innerWidth, innerHeight);
  // muros que se cortan hacia la cámara
  for (const m of torre.muros) {
    m.getWorldPosition(vCam);
    const haciaCam = camara.position.clone().sub(vCam).setY(0).normalize();
    m.visible = m.userData.normal.dot(haciaCam) < 0.2;
  }
  // personajes, pulsos, cápsulas, partículas
  personajes.forEach((p) => p.update(tiempo, dt));
  for (const p of modelo.pisos) {
    const info = pisos3d.get(p.id);
    const alerta = p.necesita.length || p.falla;
    const v = alerta ? (Math.sin(tiempo * 4.2) + 1) / 2 : 0;
    info.pulso.mat.opacity = alerta ? 0.25 + 0.75 * v : 0;
    info.pulso.mat.emissiveIntensity = alerta ? 0.4 + 2.6 * v : 0;
    if (info.pulso.luz) info.pulso.luz.intensity = alerta ? 8 * v : 0;
  }
  if (ascLibre && cola.length) { capsulas.push(new Capsula(cola.shift())); ascLibre = false; hud(); }
  for (const c of capsulas) c.update(dt);
  for (let i = capsulas.length - 1; i >= 0; i--) if (capsulas[i].listo) { const c = capsulas.splice(i, 1)[0]; ascLibre = true; const per = personajes.get(c.agente); if (per && per.estado !== 'trabajando') per.celebrar(); hud(); }
  torre.ascensor.cabina.position.y += (ascY - torre.ascensor.cabina.position.y) * Math.min(1, dt * 6);
  const pu = pisos3d.get('lobby')?.puerta; if (pu) pu.rotation.y += dt * 0.6;
  torre.baliza.material.emissiveIntensity = 1 + Math.sin(tiempo * 3) * 0.8;
  particulas.update(dt);
  // dibujar
  if (composer) composer.render(); else renderer.render(escena, camara);
  // calidad automática: si va lenta, baja un nivel (dos veces como mucho)
  if (calidadPedida === 'auto' && !GRABAR) {
    fpsT += dt; fpsN++;
    if (fpsT > 3) { const fps = fpsN / fpsT; fpsT = 0; fpsN = 0; if (fps < 28 && bajadas < 2 && calidad !== 'baja') { calidad = calidad === 'alta' ? 'media' : 'baja'; bajadas++; armar(); } }
  }
}

// ------------------------------------------------------------ arrancar
(async function () {
  try { await Promise.all([document.fonts.load('700 40px "Bricolage Grotesque"'), document.fonts.load('600 20px "Geist"'), document.fonts.load('600 20px "Geist Mono"')]); } catch {}
  calidad = calidadInicial();
  await actualizar();
  if (!modelo) { document.body.insertAdjacentHTML('beforeend', '<p class="error">No pude leer la oficina.</p>'); return; }
  const h = location.hash.slice(1);
  if (h.startsWith('piso=')) vista = { modo: 'piso', piso: h.slice(5) };
  else if (h.startsWith('personaje=')) vista = { modo: 'personaje', agente: h.slice(10) };
  armar();
  enlazarHud();
  await actualizar();
  if (!GRABAR) setInterval(actualizar, 3000);
  window.__listo = true;
  if (GRABAR) {
    let ultima = 0;
    window.__cuadro = async (dt, n = 1) => { for (let i = 0; i < n; i++) { cuadro(dt); if (tiempo - ultima >= 1) { ultima = tiempo; await actualizar(); } } };
    window.__actualizar = actualizar;
    window.__recorrido = () => { recorrido = { t: 0 }; cola.length = 0; vista = { modo: 'torre' }; hud(); };
    window.__vista = (v) => { vista = v; aplicarVista(true); };
    window.__estado = () => ({ capsulas: capsulas.length, ascY, t: recorrido?.t });
    return;
  }
  let ant = performance.now();
  renderer.setAnimationLoop(() => { const ahora = performance.now(); const dt = Math.min(0.05, (ahora - ant) / 1000); ant = ahora; cuadro(dt); });
  window.__listo = true;
})();
