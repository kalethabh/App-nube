// Prueba de la torre 3D real de la Oficina: la torre, el piso de Video y Mateo, hechos
// con Magnific (imagen a 3D) desde el arte aprobado. Three.js con cámara orbital libre,
// luz de noche, sombras, reflejos, neón lima y calidad automática.
// ?grabar=1 deja la página quieta para grabar el video cuadro a cuadro (window.__cuadro).
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { Reflector } from 'three/addons/objects/Reflector.js';

const GRABAR = new URLSearchParams(location.search).has('grabar');
const $ = (id) => document.getElementById(id);
const LIMA = new THREE.Color('#9DF626');

// ---------- datos de muestra (los mismos del escenario de diseño) ----------
const PISOS = [
  ['coordinacion', 'Coordinación', '#b08a45'], ['analisis', 'Análisis y optimización', '#8a80a8'],
  ['whatsapp', 'Embudos de WhatsApp', '#679567'], ['landing', 'Landing pages', '#5490a6'],
  ['investigacion', 'Investigación de mercado', '#bb7a48'], ['imagen', 'Anuncios de imagen', '#a5707e'],
  ['video', 'Anuncios de video', '#6487ad'],
]; // de arriba abajo; abajo de todo va el lobby
const VIDEO = [
  { id: 'guion', nombre: 'Mateo', rol: 'Guionista', estado: 'trabajando', tarea: 'Escribe el guion del anuncio 3' },
  { id: 'v-plan', nombre: 'Julián', rol: 'Planificador', estado: 'hecho', tarea: 'Máximo US$4,20' },
  { id: 'arte', nombre: 'Lucía', rol: 'Directora de arte', estado: 'hecho', tarea: '8 escenas listas' },
  { id: 'video', nombre: 'Andrés', rol: 'Productor de video', estado: 'trabajando', tarea: 'Genera el clip 3 de 6' },
  { id: 'edicion', nombre: 'Camila', rol: 'Editora', estado: 'libre', tarea: 'Espera los clips' },
  { id: 'calidad', nombre: 'Tomás', rol: 'Revisor de calidad', estado: 'revisando', tarea: 'Revisa el clip 2' },
];
const ESTADO = { trabajando: 'trabajando', revisando: 'revisando', hecho: 'terminó', libre: 'libre' };
const EVENTOS = [
  ['guion', 'Mateo', 'terminó la escena 2 del guion'], ['video', 'Andrés', 'generó el clip 3 de 6'],
  ['calidad', 'Tomás', 'aprobó el clip 2'], ['coordinacion', 'Valentina', 'pasó el guion a producción'],
  ['arte', 'Lucía', 'dejó lista la escena 8'], ['guion', 'Mateo', 'celebra: guion aprobado'],
];
const cara = (id) => `caras/${id}.webp`;

// ---------- renderizador, escena y posproceso ----------
const lienzo = $('lienzo');
const render = new THREE.WebGLRenderer({ canvas: lienzo, antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: GRABAR });
render.outputColorSpace = THREE.SRGBColorSpace;
render.toneMapping = THREE.ACESFilmicToneMapping;
render.toneMappingExposure = 1.05;
render.shadowMap.enabled = true;
render.shadowMap.type = THREE.PCFSoftShadowMap;
render.localClippingEnabled = true;

const escena = new THREE.Scene();
escena.background = new THREE.Color('#07090c');
escena.fog = new THREE.FogExp2('#07090c', 0.012);
const pmrem = new THREE.PMREMGenerator(render);
escena.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
escena.environmentIntensity = 0.35;

const camara = new THREE.PerspectiveCamera(38, 1, 0.05, 400);
const controles = new OrbitControls(camara, lienzo);
controles.enableDamping = true;
controles.dampingFactor = 0.08;
controles.enabled = !GRABAR;

const compositor = new EffectComposer(render);
compositor.addPass(new RenderPass(escena, camara));
const brillo = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.75, 0.55, 0.82);
compositor.addPass(brillo);
compositor.addPass(new OutputPass());

// luces de noche: luna fría con sombras, relleno cálido y un rebote lima desde la plaza
const cielo = new THREE.HemisphereLight('#9bb4d6', '#1a1410', 0.55);
escena.add(cielo);
const luna = new THREE.DirectionalLight('#cfe0ff', 1.6);
luna.position.set(-14, 26, 12);
luna.castShadow = true;
luna.shadow.mapSize.set(2048, 2048);
luna.shadow.bias = -0.0004;
luna.shadow.normalBias = 0.02;
Object.assign(luna.shadow.camera, { left: -12, right: 12, top: 14, bottom: -4, near: 1, far: 70 });
escena.add(luna);
const calida = new THREE.PointLight('#ffcf9a', 30, 30, 2);
calida.position.set(6, 4, 8);
escena.add(calida);
const reboteLima = new THREE.PointLight('#9DF626', 8, 10, 2);
reboteLima.position.set(0, 0.4, 3);
escena.add(reboteLima);

// ---------- mundos: la torre (con plaza y ciudad) y el piso de Video ----------
const mundoTorre = new THREE.Group();
const mundoPiso = new THREE.Group();
mundoPiso.visible = false;
escena.add(mundoTorre, mundoPiso);

// suelo con reflejo real (se apaga en calidad baja) bajo una plaza oscura satinada
const espejo = new Reflector(new THREE.CircleGeometry(40, 64), { textureWidth: 1024, textureHeight: 1024, color: 0x2a2f36 });
espejo.rotation.x = -Math.PI / 2;
espejo.position.y = -0.02;
mundoTorre.add(espejo);
const plaza = new THREE.Mesh(new THREE.CircleGeometry(40, 64), new THREE.MeshStandardMaterial({ color: '#0d1014', roughness: 0.35, metalness: 0.4, transparent: true, opacity: 0.82 }));
plaza.rotation.x = -Math.PI / 2;
plaza.receiveShadow = true;
mundoTorre.add(plaza);
mundoTorre.add(ciudad());

function ventanas() {
  const c = document.createElement('canvas');
  c.width = 64; c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = '#05070a'; g.fillRect(0, 0, 64, 128);
  for (let y = 4; y < 128; y += 8) for (let x = 4; x < 64; x += 8) {
    if (Math.random() < 0.38) { g.fillStyle = Math.random() < 0.85 ? '#ffd9a0' : '#9DF626'; g.globalAlpha = 0.35 + Math.random() * 0.65; g.fillRect(x, y, 4, 5); }
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.magFilter = THREE.NearestFilter;
  return t;
}
function ciudad() {
  const tex = ventanas();
  const mat = new THREE.MeshStandardMaterial({ color: '#0b0e13', emissive: '#ffffff', emissiveMap: tex, emissiveIntensity: 0.9, roughness: 0.8 });
  const n = 140;
  const m = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), mat, n);
  const o = new THREE.Object3D();
  let k = 0;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + Math.random() * 0.2;
    const r = 26 + Math.random() * 22;
    const h = 4 + Math.random() ** 2 * 26;
    o.position.set(Math.cos(a) * r, h / 2, Math.sin(a) * r);
    o.scale.set(2 + Math.random() * 3, h, 2 + Math.random() * 3);
    o.rotation.y = Math.random() * Math.PI;
    o.updateMatrix();
    m.setMatrixAt(k++, o.matrix);
  }
  return m;
}

// el texto lima del arte se vuelve luz de neón; los interiores brillan de noche
function neon(mat, interior = 0.35) {
  mat.emissive = new THREE.Color('#ffffff');
  mat.emissiveMap = mat.map;
  mat.emissiveIntensity = interior;
  mat.roughness = 0.42;
  mat.metalness = 0.05;
  mat.onBeforeCompile = (s) => {
    s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      { vec3 c = diffuseColor.rgb; float lima = clamp((c.g - max(c.r * 1.25, c.b * 2.0)) * 5.0 - 0.35, 0.0, 1.0);
        totalEmissiveRadiance += vec3(0.62, 1.0, 0.15) * lima * 3.2; }`);
  };
  mat.needsUpdate = true;
}

// ---------- carga ----------
const cargador = new GLTFLoader();
const progreso = {};
function cargar(ruta) {
  return new Promise((ok, mal) => cargador.load(ruta, ok, (e) => {
    progreso[ruta] = e.total ? e.loaded / e.total : 0.5;
    const v = Object.values(progreso);
    $('cargaBarra').style.width = `${Math.round((100 * v.reduce((s, x) => s + x, 0)) / 3)}%`;
  }, mal));
}
function aTamano(obj, alto) {
  const caja = new THREE.Box3().setFromObject(obj);
  const t = caja.getSize(new THREE.Vector3());
  const s = alto / t.y;
  obj.scale.multiplyScalar(s);
  obj.updateMatrixWorld(true);
  const c2 = new THREE.Box3().setFromObject(obj);
  obj.position.x -= (c2.min.x + c2.max.x) / 2;
  obj.position.z -= (c2.min.z + c2.max.z) / 2;
  obj.position.y -= c2.min.y;
  obj.updateMatrixWorld(true);
  return new THREE.Box3().setFromObject(obj);
}

const ALTO_TORRE = 10;
let cajaTorre, cajaPiso, mateo, mezclador, acciones = {}, accionActual, bandas = [], pisoSobre = null;
const corteTecho = new THREE.Plane(new THREE.Vector3(0, -1, 0), 0);

const [gTorre, gPiso, gMateo] = await Promise.all([cargar('modelos/torre.glb'), cargar('modelos/piso-video.glb'), cargar('modelos/mateo.glb')]).catch((e) => {
  $('cargaTxt').textContent = 'No se pudo cargar la torre. Recarga la página.';
  throw e;
});

// torre
const torre = gTorre.scene;
torre.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; neon(o.material, 0.42); } });
mundoTorre.add(torre);
cajaTorre = aTamano(torre, ALTO_TORRE);
const anchoTorre = cajaTorre.getSize(new THREE.Vector3());

// bandas de piso clicables (proporciones medidas sobre el modelo: lobby abajo, techo arriba)
const BASE = 0.085, TECHO = 0.865;
const matBanda = new THREE.MeshBasicMaterial({ color: LIMA, transparent: true, opacity: 0, depthWrite: false });
const piso1 = (TECHO - BASE) / PISOS.length;
[...PISOS].reverse().forEach(([id, nombre, tono], i) => {
  const y0 = (BASE + i * piso1) * ALTO_TORRE, y1 = y0 + piso1 * ALTO_TORRE;
  const g = new THREE.BoxGeometry(anchoTorre.x * 1.02, y1 - y0, anchoTorre.z * 1.02);
  const m = new THREE.Mesh(g, matBanda.clone());
  m.position.set(cajaTorre.getCenter(new THREE.Vector3()).x, (y0 + y1) / 2, cajaTorre.getCenter(new THREE.Vector3()).z);
  const borde = new THREE.LineSegments(new THREE.EdgesGeometry(g), new THREE.LineBasicMaterial({ color: LIMA, transparent: true, opacity: 0 }));
  m.add(borde);
  m.userData = { id, nombre, tono, borde };
  bandas.push(m);
  mundoTorre.add(m);
});
reboteLima.position.set(0, 0.6, anchoTorre.z * 0.9);
luna.target = torre;

// piso de Video
const piso = gPiso.scene;
piso.traverse((o) => {
  if (o.isMesh) {
    o.castShadow = true; o.receiveShadow = true;
    neon(o.material, 0.28);
    o.material.clippingPlanes = [corteTecho];
    o.material.clipShadows = true;
  }
});
mundoPiso.add(piso);
cajaPiso = aTamano(piso, 6);
const tamPiso = cajaPiso.getSize(new THREE.Vector3());
const sueloPiso = new THREE.Mesh(new THREE.CircleGeometry(40, 48), new THREE.MeshStandardMaterial({ color: '#0d1014', roughness: 0.3, metalness: 0.45 }));
sueloPiso.rotation.x = -Math.PI / 2;
sueloPiso.position.y = -0.01;
sueloPiso.receiveShadow = true;
mundoPiso.add(sueloPiso);
// altura del piso interior: se busca con un rayo en una zona libre del frente
const rayo = new THREE.Raycaster();
// En esta prueba el generador fundió los escritorios del arte en una sola mesa que cubre
// todo el piso, así que Mateo trabaja al frente de su piso, sobre la plaza.
const FRENTE = { x: 0, z: tamPiso.z * 0.6 };
const ySuelo = 0;
corteTecho.constant = tamPiso.y * 0.74;

// Mateo con sus cuatro animaciones
mateo = gMateo.scene;
mateo.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false; if (o.material) { o.material.roughness = 0.7; } } });
mundoPiso.add(mateo);
const ALTO_MATEO = tamPiso.y * 0.5;
{
  const caja = new THREE.Box3().setFromObject(mateo);
  mateo.scale.multiplyScalar(ALTO_MATEO / caja.getSize(new THREE.Vector3()).y);
  mateo.position.set(FRENTE.x, ySuelo, FRENTE.z);
  mateo.updateMatrixWorld(true);
  const c2 = new THREE.Box3().setFromObject(mateo);
  mateo.position.y += ySuelo - c2.min.y;
}
mezclador = new THREE.AnimationMixer(mateo);
for (const clip of gMateo.animations) acciones[clip.name] = mezclador.clipAction(clip);
const sinPasos = (nombre) => { const c = acciones[nombre]?.getClip(); if (c) c.tracks = c.tracks.filter((t) => !(t.name.endsWith('.position') && /hips/i.test(t.name))); };
sinPasos('caminando'); // el desplazamiento lo da la ruta, no el clip
function animar(nombre, fundido = 0.35) {
  const nueva = acciones[nombre];
  if (!nueva || nueva === accionActual) return;
  nueva.reset().setEffectiveWeight(1).fadeIn(fundido).play();
  if (nombre === 'celebrando') { nueva.setLoop(THREE.LoopRepeat); }
  if (accionActual) accionActual.fadeOut(fundido);
  accionActual = nueva;
  document.querySelectorAll('[data-anim]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.anim === nombre)));
}
animar('trabajando', 0);

// ruta de Mateo cuando camina: un óvalo en la zona libre del frente
const centroRuta = new THREE.Vector3(FRENTE.x, ySuelo, FRENTE.z - tamPiso.z * 0.02);
const radio = { x: tamPiso.x * 0.16, z: tamPiso.z * 0.04 };
let tRuta = 0;
function moverPorRuta(dt) {
  tRuta += dt * 0.32;
  const a = tRuta;
  const x = centroRuta.x + Math.cos(a) * radio.x, z = centroRuta.z + Math.sin(a) * radio.z;
  const sx = -Math.sin(a) * radio.x, sz = Math.cos(a) * radio.z;
  mateo.position.x = x; mateo.position.z = z;
  mateo.rotation.y = Math.atan2(sx, sz);
}
function volverAlPuesto(dt) {
  const k = 1 - Math.exp(-dt * 4);
  mateo.position.x += (FRENTE.x - mateo.position.x) * k;
  mateo.position.z += (FRENTE.z - mateo.position.z) * k;
  mateo.rotation.y += (0 - mateo.rotation.y) * k;
}

// ---------- cámara: vistas y transiciones suaves ----------
const CT = cajaTorre.getCenter(new THREE.Vector3());
const VISTA_TORRE = { pos: new THREE.Vector3(CT.x + 13, 7.5, CT.z + 17), mira: new THREE.Vector3(CT.x, 4.6, CT.z) };
const VISTA_PISO = { pos: new THREE.Vector3(tamPiso.x * 0.35, tamPiso.y * 0.95, tamPiso.z * 1.25), mira: new THREE.Vector3(0, tamPiso.y * 0.32, 0) };
let modo = 'torre';
function limitesTorre() {
  controles.minDistance = 4; controles.maxDistance = 42;
  controles.minPolarAngle = 0.15; controles.maxPolarAngle = Math.PI * 0.495;
}
function limitesPiso() {
  controles.minDistance = 1.2; controles.maxDistance = 14;
  controles.minPolarAngle = 0.1; controles.maxPolarAngle = Math.PI * 0.49;
}
camara.position.copy(VISTA_TORRE.pos);
controles.target.copy(VISTA_TORRE.mira);
limitesTorre();

const suave = (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
let viaje = null;
function viajar(pos, mira, dur = 1.1) {
  return new Promise((ok) => { viaje = { p0: camara.position.clone(), m0: controles.target.clone(), p1: pos.clone(), m1: mira.clone(), t: 0, dur, ok }; });
}
function pasoViaje(dt) {
  if (!viaje) return;
  viaje.t = Math.min(1, viaje.t + dt / viaje.dur);
  const k = suave(viaje.t);
  camara.position.lerpVectors(viaje.p0, viaje.p1, k);
  controles.target.lerpVectors(viaje.m0, viaje.m1, k);
  if (viaje.t >= 1) { const ok = viaje.ok; viaje = null; ok(); }
}
const velo = (v) => new Promise((ok) => { $('velo').style.opacity = v; setTimeout(ok, 360); });

async function entrarPiso(id = 'video') {
  if (modo !== 'torre') return;
  if (id !== 'video') { aviso(`El piso «${PISOS.find((p) => p[0] === id)[1]}» entra en la versión completa. En esta prueba se puede entrar a Video.`); return; }
  modo = 'viajando';
  const banda = bandas.find((b) => b.userData.id === 'video');
  const objetivo = banda.position.clone();
  const dir = camara.position.clone().sub(controles.target).setY(0).normalize();
  await viajar(objetivo.clone().add(dir.multiplyScalar(3.2)).setY(objetivo.y + 0.6), objetivo, 1.0);
  await velo(1);
  mundoTorre.visible = false; mundoPiso.visible = true;
  escena.fog.density = 0.02; reboteLima.visible = false; marcarPiso(null);
  camara.position.copy(VISTA_PISO.pos).multiplyScalar(1.8);
  controles.target.copy(VISTA_PISO.mira);
  limitesPiso();
  pintarPanel('video');
  $('acciones').classList.remove('oculto');
  $('entrar').classList.add('oculto'); $('volver').classList.remove('oculto');
  $('miga').innerHTML = '<b>Anuncios de video</b> · piso 1 · 6 agentes';
  $('ayuda').textContent = 'Arrastra para girar · acerca con la rueda · clic en Mateo para ver su trabajo';
  velo(0);
  await viajar(VISTA_PISO.pos, VISTA_PISO.mira, 1.2);
  modo = 'piso';
  window.__modo = modo;
}
async function volverTorre() {
  if (modo !== 'piso') return;
  modo = 'viajando';
  await viajar(VISTA_PISO.pos.clone().multiplyScalar(1.8), VISTA_PISO.mira, 0.7);
  await velo(1);
  mundoPiso.visible = false; mundoTorre.visible = true;
  escena.fog.density = 0.012; reboteLima.visible = true;
  const banda = bandas.find((b) => b.userData.id === 'video');
  camara.position.copy(banda.position).add(new THREE.Vector3(2, 0.8, 3));
  controles.target.copy(banda.position);
  limitesTorre();
  pintarPanel(null);
  $('acciones').classList.add('oculto');
  $('entrar').classList.remove('oculto'); $('volver').classList.add('oculto');
  $('miga').innerHTML = '<b>Torre</b> · 7 pisos y lobby';
  $('ayuda').textContent = 'Arrastra para girar · rueda o pellizco para acercar · clic en un piso para entrar';
  velo(0);
  await viajar(VISTA_TORRE.pos, VISTA_TORRE.mira, 1.2);
  modo = 'torre';
}
$('entrar').onclick = () => entrarPiso('video');
$('volver').onclick = volverTorre;
document.querySelectorAll('[data-anim]').forEach((b) => { b.onclick = () => animar(b.dataset.anim); });

// ---------- paneles y capa viva ----------
function pintarPanel(id) {
  const p = $('panel');
  if (!id) {
    p.innerHTML = `<h2>Tu empresa</h2><div class="sub">Siete pisos trabajando para ti. Entra al de Video para ver a Mateo.</div>
      <div class="cont"><span><b>9</b>trabajando</span><span><b>1</b>te necesita</span><span><b>23</b>listos hoy</span></div>
      ${PISOS.map(([pid, n, tono]) => `<div class="ag" data-piso="${pid}"><span style="width:10px;height:34px;border-radius:2px;background:${tono}"></span><div><div class="n">${n}</div><div class="t">${pid === 'video' ? '6 agentes · 3 trabajando' : 'en la versión completa'}</div></div><span class="estado">${pid === 'video' ? 'entrar →' : ''}</span></div>`).join('')}`;
    p.querySelectorAll('[data-piso]').forEach((el) => { el.onclick = () => entrarPiso(el.dataset.piso); });
    return;
  }
  p.innerHTML = `<h2>Anuncios de video</h2><div class="sub">Del guion al anuncio terminado</div>
    <div class="cont"><span><b>3</b>trabajando</span><span><b>0</b>en espera</span><span><b>11</b>listos</span></div>
    ${VIDEO.map((a) => `<div class="ag ${a.estado}${a.id === 'guion' ? ' sel' : ''}" data-ag="${a.id}"><img src="${cara(a.id)}" alt=""><div><div class="n">${a.nombre}</div><div class="t">${a.rol} · ${a.tarea}</div></div><span class="estado">${ESTADO[a.estado]}</span></div>`).join('')}`;
  p.querySelectorAll('[data-ag]').forEach((el) => {
    el.onclick = () => {
      p.querySelectorAll('.ag').forEach((x) => x.classList.toggle('sel', x === el));
      if (el.dataset.ag === 'guion') enfocarMateo();
      else aviso(`${el.querySelector('.n').textContent} entra en 3D en la versión completa.`);
    };
  });
}
function enfocarMateo() {
  const m = mateo.position.clone().add(new THREE.Vector3(0, ALTO_MATEO * 0.6, 0));
  viajar(m.clone().add(new THREE.Vector3(ALTO_MATEO * 1.4, ALTO_MATEO * 0.5, ALTO_MATEO * 2.6)), m, 0.9);
}
pintarPanel(null);

let iEvento = 0;
function evento() {
  const [id, nombre, txt] = EVENTOS[iEvento++ % EVENTOS.length];
  const li = document.createElement('li');
  const h = new Date();
  li.innerHTML = `<img src="${cara(id)}" alt=""><span><b>${nombre}</b> ${txt}</span><time>${h.getHours()}:${String(h.getMinutes()).padStart(2, '0')}</time>`;
  const ul = $('vivo');
  ul.prepend(li);
  while (ul.children.length > 4) ul.lastChild.remove();
  if (txt.startsWith('celebra') && modo === 'piso' && !GRABAR) { animar('celebrando'); setTimeout(() => animar('trabajando'), 4000); }
}
for (let i = 0; i < 3; i++) evento();
if (!GRABAR) setInterval(evento, 4500);

let avisoT;
function aviso(txt) {
  const e = $('etiqueta');
  e.innerHTML = txt; e.style.left = '50%'; e.style.top = '140px'; e.style.opacity = 1;
  clearTimeout(avisoT); avisoT = setTimeout(() => { e.style.opacity = 0; }, 2600);
}

// ---------- puntero: resaltar pisos, entrar, tocar a Mateo ----------
const puntero = new THREE.Vector2();
let bajo = null;
lienzo.addEventListener('pointerdown', (e) => { bajo = [e.clientX, e.clientY]; });
lienzo.addEventListener('pointermove', (e) => {
  puntero.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
  if (modo !== 'torre') return;
  rayo.setFromCamera(puntero, camara);
  const h = rayo.intersectObjects(bandas, false)[0];
  marcarPiso(h ? h.object : null, e.clientX, e.clientY);
});
lienzo.addEventListener('pointerup', (e) => {
  if (!bajo || Math.hypot(e.clientX - bajo[0], e.clientY - bajo[1]) > 6) return;
  puntero.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
  rayo.setFromCamera(puntero, camara);
  if (modo === 'torre') { const h = rayo.intersectObjects(bandas, false)[0]; if (h) entrarPiso(h.object.userData.id); }
  else if (modo === 'piso' && rayo.intersectObject(mateo, true).length) { $('panel').querySelector('[data-ag="guion"]')?.click(); }
});
function marcarPiso(b, x, y) {
  if (pisoSobre && pisoSobre !== b) { pisoSobre.material.opacity = 0; pisoSobre.userData.borde.material.opacity = 0; }
  pisoSobre = b;
  const e = $('etiqueta');
  if (!b) { e.style.opacity = 0; lienzo.style.cursor = ''; return; }
  b.material.opacity = 0.07; b.userData.borde.material.opacity = 0.9;
  lienzo.style.cursor = 'pointer';
  e.innerHTML = `<b>${b.userData.nombre}</b> · ${b.userData.id === 'video' ? 'clic para entrar' : 'en la versión completa'}`;
  if (x != null) { e.style.left = `${x}px`; e.style.top = `${y}px`; }
  e.style.opacity = 1;
}

// ---------- calidad automática ----------
const NIVELES = [
  { n: 'alta', dpr: Math.min(devicePixelRatio, 2), brillo: true, sombras: true, espejo: true },
  { n: 'media', dpr: Math.min(devicePixelRatio, 1.25), brillo: true, sombras: true, espejo: false },
  { n: 'baja', dpr: 1, brillo: false, sombras: false, espejo: false },
];
let nivel = 0, auto = true;
function aplicarCalidad() {
  const q = NIVELES[nivel];
  render.setPixelRatio(q.dpr);
  compositor.setPixelRatio(q.dpr);
  brillo.enabled = q.brillo;
  if (render.shadowMap.enabled !== q.sombras) { render.shadowMap.enabled = q.sombras; escena.traverse((o) => { if (o.material) o.material.needsUpdate = true; }); }
  espejo.visible = q.espejo;
  $('calidad').textContent = `${auto ? 'Automática · ' : ''}${q.n}`;
  ajustar();
}
$('calidad').onclick = () => {
  if (auto) { auto = false; nivel = 0; } else if (nivel < 2) nivel++; else { auto = true; nivel = 0; }
  aplicarCalidad();
};
let cuadros = 0, acum = 0;
function medir(dt) {
  if (!auto || GRABAR) return;
  cuadros++; acum += dt;
  if (acum < 2) return;
  const ms = (acum / cuadros) * 1000;
  cuadros = 0; acum = 0;
  if (ms > 24 && nivel < 2) { nivel++; aplicarCalidad(); }
}

function ajustar() {
  const w = innerWidth, h = innerHeight;
  camara.aspect = w / h;
  camara.updateProjectionMatrix();
  render.setSize(w, h, false);
  compositor.setSize(w, h);
  brillo.resolution.set(w / 2, h / 2);
}
addEventListener('resize', ajustar);
aplicarCalidad();

// ---------- bucle ----------
const reloj = new THREE.Clock();
function cuadro(dt) {
  pasoViaje(dt);
  if (accionActual === acciones.caminando) moverPorRuta(dt); else if (modo === 'piso' || GRABAR) volverAlPuesto(dt);
  mezclador.update(dt);
  // el techo del piso se corta cuando la cámara mira desde arriba, para ver adentro
  if (mundoPiso.visible) corteTecho.constant = camara.position.y > tamPiso.y * 0.62 ? tamPiso.y * 0.74 : tamPiso.y * 5;
  if (pisoSobre && modo === 'torre') pisoSobre.userData.borde.material.opacity = 0.6 + Math.sin(performance.now() / 260) * 0.3;
  controles.update();
  compositor.render(dt);
}
$('cargando').style.opacity = 0;
setTimeout(() => $('cargando').remove(), 450);
if (!GRABAR) {
  render.setAnimationLoop(() => { const dt = Math.min(reloj.getDelta(), 0.05); medir(dt); cuadro(dt); });
}

// ---------- guion del video (solo con ?grabar=1): 20 s a 30 cuadros ----------
if (GRABAR) {
  nivel = Number(new URLSearchParams(location.search).get('nivel') || 0); aplicarCalidad();
  document.querySelector('.ayuda').classList.add('oculto');
  const DUR = 20;
  let ultimo = 0, enPiso = false;
  const orbita = (t) => {
    const a = 0.75 + (t / 6.2) * Math.PI * 2;
    const r = 21 - t * 0.9;
    return new THREE.Vector3(CT.x + Math.sin(a) * r, 6.5 + t * 0.35, CT.z + Math.cos(a) * r);
  };
  window.__cuadro = (t) => {
    const dt = Math.max(0, t - ultimo); ultimo = t;
    const banda = bandas.find((b) => b.userData.id === 'video');
    if (t < 6.2) { // vuelta completa a la torre
      camara.position.copy(orbita(t)); controles.target.set(CT.x, 4.4, CT.z);
    } else if (t < 8.4) { // se acerca al piso de Video y lo marca
      const k = suave((t - 6.2) / 2.2);
      const p0 = orbita(6.2);
      const dir = p0.clone().sub(new THREE.Vector3(CT.x, 0, CT.z)).setY(0).normalize();
      const p1 = banda.position.clone().add(dir.multiplyScalar(3.4)).setY(banda.position.y + 0.7);
      camara.position.lerpVectors(p0, p1, k);
      controles.target.lerpVectors(new THREE.Vector3(CT.x, 4.4, CT.z), banda.position, k);
      marcarPiso(banda); const e = $('etiqueta'); e.style.left = '50%'; e.style.top = '42%';
      $('velo').style.transition = 'none';
      $('velo').style.opacity = Math.max(0, (t - 7.9) / 0.5);
    } else { // dentro del piso
      if (!enPiso) {
        enPiso = true; marcarPiso(null);
        mundoTorre.visible = false; mundoPiso.visible = true; escena.fog.density = 0.02; reboteLima.visible = false;
        pintarPanel('video'); $('acciones').classList.remove('oculto');
        $('entrar').classList.add('oculto'); $('volver').classList.remove('oculto');
        $('miga').innerHTML = '<b>Anuncios de video</b> · piso 1 · 6 agentes';
        animar('trabajando', 0);
      }
      $('velo').style.opacity = Math.max(0, 1 - (t - 8.4) / 0.5);
      const u = t - 8.4;
      const a = 0.9 - u * 0.22;
      const r = tamPiso.z * (1.55 - Math.min(u, 4) * 0.12);
      camara.position.set(Math.sin(a) * r, tamPiso.y * (1.15 - Math.min(u, 4) * 0.1), Math.cos(a) * r);
      const m = mateo.position.clone().setY(ySuelo + ALTO_MATEO * 0.55);
      controles.target.lerpVectors(VISTA_PISO.mira, m, suave(Math.min(1, u / 4)));
      if (t >= 12.4 && t < 16 && accionActual !== acciones.caminando) animar('caminando');
      if (t >= 16 && accionActual !== acciones.celebrando) animar('celebrando');
      if (t >= 16) { // se acerca a Mateo mientras celebra
        const k = suave(Math.min(1, (t - 16) / 2.5));
        const cerca = m.clone().add(new THREE.Vector3(ALTO_MATEO * 1.2, ALTO_MATEO * 0.25, ALTO_MATEO * 2.3));
        camara.position.lerp(cerca, k);
      }
    }
    if (accionActual === acciones.caminando) moverPorRuta(dt); else if (enPiso) volverAlPuesto(dt);
    mezclador.update(dt);
    if (mundoPiso.visible) corteTecho.constant = camara.position.y > tamPiso.y * 0.62 ? tamPiso.y * 0.74 : tamPiso.y * 5;
    camara.lookAt(controles.target);
    compositor.render(dt);
    return t < DUR;
  };
  window.__listo = true;
}
