// (2026-12-04) LA OFICINA V3 DENTRO DE LA APP: el app.js de la versión aprobada (ChatGPT, «Kads_Studio_Oficina_Virtual_v3»)
// sin su interfaz HTML ni su encargo de demostración. Monta la escena (torre, estudio de Video y sus seis personajes) en un
// contenedor de React y la mueve con los datos reales de GET /api/oficina (ver aplicarDatos):
//   · un agente que empieza a trabajar   → el ascensor sube el encargo del lobby a su piso
//   · trabajando / revisando / te necesita → en Video: teclea / explica / espera; en los demás pisos: teclea o está quieto
//   · un piso con algo que te necesita    → su franja late en rojo (#E57268); varios pisos a la vez
//   · un agente que termina algo          → celebra con los brazos arriba; cuando el piso entrega, confeti y el ascensor lo lleva a Coordinación
//   · cada piso tiene su interior detallado (pisos.js): se arma al entrar y ahí su gente teclea, explica o espera como en Video
//   · un «Dale» (Valentina tiene un pendiente menos) → Coordinación destella en lima
//   · un voto de imagen (evento de la ventana kads:oficina-voto) → Imagen destella en lima (bien) o rojo (mal)
// Three.js sale de node_modules (Vite), nunca de un CDN. Los módulos de la escena son los del paquete, con cambios
// marcados «(Kads)».
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { createTower } from './tower.js';
import { createVideoStudio } from './video-studio.js';
import { createAgents, profilesFor } from './agents.js';
import { configPiso, paletaDe } from './pisos.js';
import { FLOOR_DATA, VIDEO_TEAM, contactShadow } from './common.js';

/** Los pisos de la escena (1..8) con los ids de la app. */
export const PISOS = ['lobby', 'video', 'imagen', 'investigacion', 'landing', 'whatsapp', 'analisis', 'coordinacion'];
export const numeroDe = (id) => PISOS.indexOf(id) + 1;
/** Los seis puestos del estudio de Video (en su orden) con los agentes de la app. */
export const VIDEO_APP = ['guion', 'v-plan', 'arte', 'video', 'edicion', 'calidad'];
const deVideo = (escenaId) => VIDEO_APP[VIDEO_TEAM.findIndex((a) => a.id === escenaId)] || null;
const aVideo = (appId) => VIDEO_TEAM[VIDEO_APP.indexOf(appId)]?.id || null;
const TRABAJA = (e) => e === 'trabajando' || e === 'revisando';
const ROJO = '#E57268';
const LIMA = '#9DF626';

const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const smooth = (t) => {
  t = THREE.MathUtils.clamp(t, 0, 1);
  return t * t * (3 - 2 * t);
};
const puerta = (e) => (e < 0.6 ? smooth(e / 0.45) : e < 1.1 ? 1 : 1 - smooth((e - 1.1) / 0.45));

/**
 * Pone los nombres de la app en la escena antes de construirla (el equipo de cada piso sale de FLOOR_DATA).
 * modelo: aEscena(GET /api/oficina).
 */
function nombrar(modelo) {
  for (const p of modelo?.pisos || []) {
    const n = numeroDe(p.id);
    if (n < 1) continue;
    if (p.id === 'video') {
      for (const a of p.agentes) {
        const v = VIDEO_TEAM.find((x) => x.id === aVideo(a.id));
        if (v) Object.assign(v, { name: a.nombre, role: a.paso || a.rol });
      }
    } else if (p.agentes.length) {
      FLOOR_DATA[n - 1].team = p.agentes.slice(0, 6).map((a) => ({ id: a.id, name: a.nombre, role: a.paso || a.rol, genero: a.genero }));
    }
  }
}

/**
 * crearEscena(contenedor, opciones) → la escena viva.
 * opciones: { dia, etiquetas (el div con [data-piso] que se acomoda a cada piso), alElegir({tipo:'piso'|'agente', id}),
 *             alPasar({tipo, id, x, y} | null), modelo (para los nombres) }
 */
export async function crearEscena(contenedor, opciones = {}) {
  const { alElegir = () => {}, alPasar = () => {} } = opciones;
  nombrar(opciones.modelo);
  const reducido = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches || false;
  let calidadGuardada = 'auto';
  try {
    calidadGuardada = localStorage.getItem('oficina:calidad3d') || 'auto';
  } catch {
    /* sin almacenamiento */
  }
  const estado = {
    vista: 'torre', // 'torre' | 'video' | 'piso'
    piso: 2,
    dia: Boolean(opciones.dia),
    calidad: calidadGuardada === 'auto' ? 'medium' : calidadGuardada,
    modoCalidad: calidadGuardada,
    tiempo: 0,
    agente: null,
    margen: { derecha: 0, arriba: 0, abajo: 0 },
  };
  let canvas = document.createElement('canvas');
  canvas.className = 'of-t3__lienzo';
  canvas.tabIndex = 0;
  canvas.setAttribute('aria-label', 'La torre de Kads en 3D');
  contenedor.appendChild(canvas);
  let ancho = contenedor.clientWidth || 800;
  let alto = contenedor.clientHeight || 600;

  let renderer;
  let software = false;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance' });
  } catch {
    const { SoftwareRenderer } = await import('./software-renderer.js');
    const otro = canvas.cloneNode();
    canvas.replaceWith(otro);
    canvas = otro;
    renderer = new SoftwareRenderer({ canvas });
    software = true;
    estado.calidad = 'low';
  }
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#080d10');
  scene.fog = new THREE.FogExp2('#080d10', 0.0055);
  const camera = new THREE.PerspectiveCamera(38, ancho / alto, 0.08, 220);
  camera.position.set(44, 36, 51);
  const controls = new OrbitControls(camera, canvas);
  Object.assign(controls, { enableDamping: true, dampingFactor: 0.08, rotateSpeed: 0.65, zoomSpeed: 0.75, enablePan: false });
  controls.target.set(1, 15.2, 0);
  if (!software) {
    const pmrem = new THREE.PMREMGenerator(renderer);
    const room = new RoomEnvironment();
    scene.environment = pmrem.fromScene(room, 0.04).texture;
    room.dispose();
    pmrem.dispose();
  }
  const hemi = new THREE.HemisphereLight('#E9DCC5', '#4A423A', 1.5);
  const key = new THREE.DirectionalLight('#FFE3BC', 3.1);
  key.position.set(-18, 42, 24);
  key.target.position.set(0, 12, 0);
  key.castShadow = true;
  Object.assign(key.shadow.camera, { left: -30, bottom: -30, right: 30, top: 30, near: 1, far: 100 });
  key.shadow.bias = -0.0001;
  key.shadow.normalBias = 0.025;
  const fill = new THREE.DirectionalLight('#C8DBE6', 1.3);
  fill.position.set(22, 18, 10);
  const rim = new THREE.DirectionalLight('#E7F0FF', 1.3);
  rim.position.set(0, 35, -20);
  scene.add(hemi, key, key.target, fill, rim);

  const tower = createTower();
  scene.add(tower.group);
  const interiorVideo = tower.floors[1].interior;
  const studio = createVideoStudio(interiorVideo);
  const people = createAgents(interiorVideo);
  const luces = [-3, 3].map((x) => {
    const luz = new THREE.PointLight('#FFDCA8', 92, 10, 2);
    luz.position.set(x, 3.05, 0);
    interiorVideo.add(luz);
    return luz;
  });
  for (const x of [-5.2, -2.2, 0.8]) for (const z of [-3, 3]) contactShadow(interiorVideo, x, z, 1.2, 1.1, 0.27);

  // ---------- los otros pisos por dentro ----------
  // Cada piso arma su estudio detallado (pisos.js) la primera vez que entras; en la torre se ve su oficina sencilla
  // (así la vista general sigue fluida) y adentro, la detallada con su gente. Solo el piso que miras se anima.
  const detalles = new Map(); // n -> { n, cont, studio, people, equipo:Set de ids de la app }
  function armarPiso(n) {
    if (n === 2 || detalles.has(n)) return detalles.get(n) || null;
    const f = tower.floors[n - 1];
    const cfg = f && configPiso(n, FLOOR_DATA[n - 1].team || []);
    if (!cfg) return null;
    const cont = new THREE.Group();
    cont.name = `Interior detallado ${n}`;
    cont.visible = false;
    f.interior.add(cont);
    const st = createVideoStudio(cont, cfg);
    const gente = createAgents(cont, { team: cfg.team, profiles: profilesFor(cfg.team, paletaDe(n)), positions: cfg.positions, name: cfg.name });
    for (const a of gente.agents) contactShadow(cont, a.home[0], a.home[1], 1.2, 1.1, 0.27);
    st.setQuality(estado.calidad);
    gente.setQuality(estado.calidad);
    const d = { n, cont, studio: st, people: gente, equipo: new Set(n === 1 ? [] : cfg.team.map((a) => a.id)) };
    detalles.set(n, d);
    return d;
  }
  /** El piso que se ve por dentro (o ninguno). */
  const pisoDetallado = () => (estado.vista === 'piso' ? detalles.get(estado.piso) || null : null);
  function mostrarDetalles() {
    const visto = pisoDetallado();
    for (const d of detalles.values()) {
      const ver = d === visto;
      d.cont.visible = ver;
      const amb = tower.floors[d.n - 1].ambient;
      if (amb) {
        amb.furniture.visible = !ver;
        amb.pools.visible = !ver && estado.calidad !== 'low';
        amb.people.group.visible = !ver;
      }
    }
    // las dos luces cálidas van al piso que miras (no se crean luces nuevas: no se recompila nada)
    const destino = visto ? visto.cont : interiorVideo;
    const alto = visto?.n === 1 ? 4.6 : 3.05;
    for (const luz of luces) {
      if (luz.parent !== destino) destino.add(luz);
      luz.position.y = alto;
      luz.distance = visto?.n === 1 ? 14 : 10;
    }
  }

  let composer = null;
  let bloom = null;
  if (!software) {
    const destino = new THREE.WebGLRenderTarget(ancho, alto, { type: THREE.HalfFloatType });
    destino.samples = 2;
    composer = new EffectComposer(renderer, destino);
    composer.addPass(new RenderPass(scene, camera));
    bloom = new UnrealBloomPass(new THREE.Vector2(ancho, alto), 0.17, 0.38, 1.15);
    composer.addPass(bloom);
    composer.addPass(new OutputPass());
  }

  // confeti del estudio de Video
  const confeti = new THREE.InstancedMesh(new THREE.SphereGeometry(0.024, 5, 4), new THREE.MeshBasicMaterial({ color: LIMA }), 32);
  confeti.count = 0;
  confeti.frustumCulled = false;
  interiorVideo.add(confeti);
  const datosConfeti = [];
  for (let i = 0; i < 32; i++) {
    const a = i * 2.3999;
    datosConfeti.push({ x: Math.cos(a) * (0.22 + (i % 4) * 0.08), y: 0.55 + (i % 5) * 0.1, z: Math.sin(a) * (0.22 + (i % 3) * 0.08) });
    confeti.setColorAt(i, new THREE.Color(i % 4 ? LIMA : '#F4F6F3'));
  }
  let edadConfeti = 100;
  let origenConfeti = new THREE.Vector3(0.8, 1.3, -2.4);
  const matrizConfeti = new THREE.Object3D();

  // ---------- cámara ----------
  let tween = null;
  let forzar = true;
  const moverCamara = (pos, objetivo, fov = 38, dur = 1.2) => {
    tween = { de: camera.position.clone(), a: pos.clone(), objDe: controls.target.clone(), objA: objetivo.clone(), fovDe: camera.fov, fovA: fov, inicio: performance.now(), dur: reducido ? 0.12 : dur };
  };
  // el área libre: sin el panel de la derecha ni la barra de arriba
  // en la torre, además, el ancho de las etiquetas de piso (van a la derecha del edificio)
  const derechaUtil = () => estado.margen.derecha + (opciones.etiquetas && estado.vista === 'torre' && ancho > 900 ? 250 : 0);
  const libre = () => ({ w: Math.max(200, ancho - derechaUtil()), h: Math.max(200, alto - estado.margen.arriba - estado.margen.abajo) });
  const posTorre = () => {
    const { w, h } = libre();
    const v = THREE.MathUtils.degToRad(38);
    const minFov = Math.min(v, 2 * Math.atan(Math.tan(v / 2) * (w / h)));
    const d = (1.12 * 21) / Math.sin(minFov / 2);
    return new THREE.Vector3(0.61, 0.27, 0.745).normalize().multiplyScalar(d).add(new THREE.Vector3(1, 15.2, 0));
  };
  const limites = (min, max, polMin, polMax, azi = Infinity) => {
    Object.assign(controls, { minDistance: min, maxDistance: max, minPolarAngle: polMin, maxPolarAngle: polMax, minAzimuthAngle: -azi, maxAzimuthAngle: azi });
  };
  function encuadrar() {
    estado.agente = null;
    people.setSelected(null);
    for (const d of detalles.values()) d.people.setSelected(null);
    if (estado.vista === 'video') {
      const { w, h } = libre();
      const ratio = w / h;
      const medio = Math.atan(Math.tan(THREE.MathUtils.degToRad(21)) * ratio);
      const off = new THREE.Vector3(11.4, 11.05, 20.3);
      if (ratio < 1) off.setLength(Math.max(off.length(), 11.2 / Math.sin(medio)));
      limites(5, Math.max(38, off.length() * 1.35), 0.28, 1.48, 1.25);
      const obj = new THREE.Vector3(0, 6.85, 1.6);
      moverCamara(obj.clone().add(off), obj, 42, 1.15);
    } else if (estado.vista === 'piso') {
      const y = FLOOR_DATA[estado.piso - 1].y;
      limites(8, 60, 0.3, 1.45);
      const { w, h } = libre();
      const off = new THREE.Vector3(10.5, 7.2, 19.5);
      if (w / h < 1.2) off.multiplyScalar(1.2 / Math.max(0.55, w / h));
      moverCamara(new THREE.Vector3(1, y + 1.2, 0).add(off), new THREE.Vector3(1, y + 1.2, 0), 40, 1.15);
    } else {
      limites(26, Math.max(115, posTorre().length() * 1.4), 0.44, 1.48);
      moverCamara(posTorre(), new THREE.Vector3(1, 15.2, 0), 38, 1.15);
    }
  }
  function ponerVista(vista, piso = estado.piso) {
    estado.vista = vista;
    estado.piso = vista === 'video' ? 2 : piso;
    tower.setView(vista === 'video' ? 'video' : vista === 'piso' ? 'open' : 'tower');
    tower.setSelectedFloor(vista === 'torre' ? 0 : estado.piso);
    // en un piso abierto, los de arriba se esconden para ver adentro
    if (vista === 'piso') for (const f of tower.floors) f.group.visible = f.id <= estado.piso;
    if (vista === 'piso') armarPiso(estado.piso);
    mostrarDetalles();
    tower.roof.visible = vista === 'torre';
    const esVideo = vista === 'video';
    scene.fog.density = esVideo ? 0.0008 : estado.dia ? 0.0035 : 0.0055;
    const s = esVideo ? 13 : 30;
    Object.assign(key.shadow.camera, { left: -s, bottom: -s, right: s, top: s });
    key.target.position.set(0, esVideo ? 6 : vista === 'piso' ? FLOOR_DATA[estado.piso - 1].y : 12, 0);
    key.shadow.camera.updateProjectionMatrix();
    key.shadow.needsUpdate = true;
    redimensionar();
    encuadrar();
  }
  function luz() {
    scene.background = new THREE.Color(estado.dia ? '#C5CFD3' : '#080d10');
    scene.fog.color.copy(scene.background);
    scene.fog.density = estado.vista === 'video' ? 0.0008 : estado.dia ? 0.0035 : 0.0055;
    hemi.intensity = estado.dia ? 1.9 : 1.5;
    key.intensity = estado.dia ? 3.2 : 3.1;
    fill.intensity = estado.dia ? 1.15 : 1.3;
    rim.intensity = estado.dia ? 0.55 : 0.8;
    renderer.toneMappingExposure = estado.dia ? 1.05 : 1.18;
    scene.environmentIntensity = estado.dia ? 0.85 : 0.78;
    forzar = true;
  }
  function ponerCalidad(nivel) {
    estado.calidad = software ? 'low' : ['high', 'medium', 'low'].includes(nivel) ? nivel : 'medium';
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, { high: 1.5, medium: 1.25, low: 1 }[estado.calidad]));
    composer?.setPixelRatio(renderer.getPixelRatio());
    renderer.shadowMap.enabled = !software && estado.calidad !== 'low';
    key.shadow.mapSize.setScalar(estado.calidad === 'high' ? 2048 : 1024);
    if (key.shadow.map) {
      key.shadow.map.dispose();
      key.shadow.map = null;
    }
    if (bloom) {
      bloom.enabled = estado.calidad !== 'low';
      bloom.strength = estado.calidad === 'high' ? 0.25 : 0.17;
    }
    people.setQuality(estado.calidad);
    studio.setQuality(estado.calidad);
    tower.setQuality(estado.calidad);
    for (const d of detalles.values()) {
      d.people.setQuality(estado.calidad);
      d.studio.setQuality(estado.calidad);
    }
    mostrarDetalles();
    auto.lento = auto.rapido = 0;
    auto.cambio = performance.now();
    redimensionar();
    forzar = true;
  }
  const auto = { lento: 0, rapido: 0, cambio: 0 };
  function adaptar(fps, ahora) {
    if (software || estado.modoCalidad !== 'auto' || tween || document.hidden) return;
    if (ahora - auto.cambio < 8000) return;
    auto.lento = fps < 35 ? auto.lento + 1 : 0;
    auto.rapido = fps >= 57 ? auto.rapido + 1 : 0;
    const niveles = ['low', 'medium', 'high'];
    const i = niveles.indexOf(estado.calidad);
    if (auto.lento >= 3 && i > 0) ponerCalidad(niveles[i - 1]);
    else if (auto.rapido >= 15 && i < 2) ponerCalidad(niveles[i + 1]);
  }
  function redimensionar() {
    ancho = contenedor.clientWidth;
    alto = contenedor.clientHeight;
    if (!ancho || !alto) return;
    camera.aspect = ancho / alto;
    camera.far = Math.max(180, posTorre().length() * 1.4 + 100);
    // el centro de la escena queda en el centro del área libre (a la izquierda del panel, debajo de la barra)
    const dx = Math.round(derechaUtil() / 2);
    const dy = -Math.round((estado.margen.arriba - estado.margen.abajo) / 2);
    if (dx || dy) camera.setViewOffset(ancho, alto, dx, dy, ancho, alto);
    else camera.clearViewOffset();
    camera.updateProjectionMatrix();
    renderer.setSize(ancho, alto, false);
    composer?.setSize(ancho, alto);
    forzar = true;
  }
  // n = 2 (Video, con los ids de la escena) u otro piso (con los ids de la app)
  function inspeccionar(escenaId, n = 2) {
    const d = n === 2 ? null : armarPiso(n);
    const gente = n === 2 ? people : d?.people;
    const a = gente?.agents.find((x) => x.id === escenaId);
    if (!a) return;
    if (n === 2 && estado.vista !== 'video') ponerVista('video');
    if (n !== 2 && (estado.vista !== 'piso' || estado.piso !== n)) ponerVista('piso', n);
    estado.agente = escenaId;
    gente.setSelected(escenaId);
    a.head.getWorldPosition(tmp);
    // la cámara va del lado de su cara
    const frente = Math.cos(a.yaw) < 0 ? -1 : 1;
    const obj = tmp.clone().add(new THREE.Vector3(0, -0.16, 0));
    limites(1.15, 9, 0.35, 1.65);
    moverCamara(obj.clone().add(new THREE.Vector3(1.5, 1.95, frente * 2.45)), obj, 42, 1.0);
  }

  // ---------- tocar y pasar por encima ----------
  const raycaster = new THREE.Raycaster();
  const raton = new THREE.Vector2();
  const tmp = new THREE.Vector3();
  const proy = new THREE.Vector3();
  const esfera = new THREE.Sphere();
  function tocar(cx, cy) {
    const r = canvas.getBoundingClientRect();
    raton.set(((cx - r.left) / r.width) * 2 - 1, -((cy - r.top) / r.height) * 2 + 1);
    raycaster.setFromCamera(raton, camera);
    const cabezas = (lista, desde) => {
      let mejor = null;
      let dist = Infinity;
      for (const a of lista) {
        a.head.getWorldPosition(tmp);
        esfera.set(tmp.add(new THREE.Vector3(0, -0.35, 0)), 0.53);
        const p = raycaster.ray.intersectSphere(esfera, new THREE.Vector3());
        if (p) {
          const d = camera.position.distanceTo(p);
          if (d < dist) {
            dist = d;
            mejor = desde(a);
          }
        }
      }
      return mejor;
    };
    if (estado.vista === 'video') {
      const a = cabezas(people.agents, (x) => ({ tipo: 'agente', id: deVideo(x.id), escenaId: x.id, nombre: x.profile?.name || x.name }));
      if (a) return a;
      const hits = raycaster.intersectObjects(studio.monitors.map((m) => m.mesh).filter(Boolean), false);
      if (hits.length) {
        const m = studio.monitors.find((x) => x.mesh === hits[0].object);
        if (m && deVideo(m.agentId)) return { tipo: 'agente', id: deVideo(m.agentId), escenaId: m.agentId };
      }
      return null;
    }
    if (estado.vista === 'piso') {
      const d = pisoDetallado();
      if (d) {
        const a = cabezas(d.people.agents.filter((x) => d.equipo.has(x.id)), (x) => ({ tipo: 'agente', id: x.id }));
        if (a) return a;
        const hits = raycaster.intersectObjects(d.studio.monitors.filter((m) => d.equipo.has(m.agentId)).map((m) => m.mesh), false);
        if (hits.length) return { tipo: 'agente', id: d.studio.monitors.find((x) => x.mesh === hits[0].object).agentId };
      } else {
        const amb = tower.floors[estado.piso - 1]?.ambient?.people?.agents || [];
        const a = cabezas(amb, (x) => ({ tipo: 'agente', id: x.id }));
        if (a && !String(a.id).startsWith('lobby-')) return a;
      }
    }
    const hits = raycaster.intersectObjects(tower.pickMeshes.filter((m) => m.visible), false);
    if (hits.length) return { tipo: 'piso', id: PISOS[hits[0].object.userData.floorId - 1] };
    return null;
  }
  let arrastre = null;
  let movido = false;
  let ultimoPaso = 0;
  const alBajar = (e) => {
    arrastre = { x: e.clientX, y: e.clientY };
    movido = false;
  };
  const alMover = (e) => {
    if (arrastre && Math.hypot(e.clientX - arrastre.x, e.clientY - arrastre.y) > 5) movido = true;
    if (movido) return alPasar(null);
    const ahora = performance.now();
    if (ahora - ultimoPaso < 60) return undefined;
    ultimoPaso = ahora;
    const t = tocar(e.clientX, e.clientY);
    canvas.style.cursor = t ? 'pointer' : 'grab';
    const r = contenedor.getBoundingClientRect();
    return alPasar(t ? { ...t, x: e.clientX - r.left, y: e.clientY - r.top } : null);
  };
  const alSoltar = (e) => {
    if (arrastre && !movido) {
      const t = tocar(e.clientX, e.clientY);
      if (t) alElegir(t);
    }
    arrastre = null;
    movido = false;
  };
  const alSalir = () => {
    arrastre = null;
    alPasar(null);
  };
  canvas.addEventListener('pointerdown', alBajar);
  canvas.addEventListener('pointermove', alMover);
  canvas.addEventListener('pointerup', alSoltar);
  canvas.addEventListener('pointerleave', alSalir);
  controls.addEventListener('start', () => {
    tween = null;
  });
  controls.addEventListener('change', () => {
    forzar = true;
  });
  let perdido = false;
  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    perdido = true;
    opciones.alPerder?.();
  });

  // ---------- el ascensor ----------
  // cola de viajes: { desde, hasta } en número de piso. Uno a la vez; el encargo (la caja lima) va adentro.
  const viajes = [];
  let viaje = null;
  let yAscensor = 0;
  let yObjetivo = 0;
  let puertaObjetivo = 0;
  let carga = false;
  const yDe = (n) => FLOOR_DATA[n - 1].y;
  function avanzarViaje(dt) {
    if (!viaje && viajes.length) viaje = { ...viajes.shift(), fase: 'ir', t: 0, desdeY: yAscensor };
    if (!viaje) {
      puertaObjetivo = 0;
      return;
    }
    viaje.t += dt;
    const e = viaje.t;
    const destino = viaje.fase === 'ir' ? yDe(viaje.desde) : yDe(viaje.hasta);
    if (viaje.fase === 'ir') {
      const dur = Math.min(5.5, 0.4 + Math.abs(destino - viaje.desdeY) / 4.2);
      yObjetivo = viaje.desdeY + (destino - viaje.desdeY) * ease(Math.min(1, e / dur));
      puertaObjetivo = 0;
      if (e >= dur) Object.assign(viaje, { fase: 'cargar', t: 0 });
    } else if (viaje.fase === 'cargar') {
      yObjetivo = yDe(viaje.desde);
      puertaObjetivo = puerta(e);
      if (e > 0.65) carga = true;
      if (e >= 1.6) Object.assign(viaje, { fase: 'viajar', t: 0 });
    } else if (viaje.fase === 'viajar') {
      const de = yDe(viaje.desde);
      const dur = Math.min(5.5, 0.65 + Math.abs(destino - de) / 4.2);
      yObjetivo = de + (destino - de) * ease(Math.min(1, e / dur));
      puertaObjetivo = 0;
      if (e >= dur) Object.assign(viaje, { fase: 'descargar', t: 0 });
    } else {
      yObjetivo = destino;
      puertaObjetivo = puerta(e);
      if (e > 0.8 && carga) {
        carga = false;
        tower.flashFloor(viaje.hasta, LIMA, 1.4);
      }
      if (e >= 1.6) viaje = null;
    }
  }
  const pedirViaje = (desde, hasta) => {
    if (desde === hasta) return;
    // no más de 4 en cola: si llegan muchos encargos juntos, se agrupan
    if (viajes.length >= 4 || viajes.some((v) => v.desde === desde && v.hasta === hasta)) return;
    viajes.push({ desde, hasta });
  };

  // ---------- los datos de la app ----------
  let vivo = { fases: {}, flujo: false, progreso: undefined, activos: new Set(), alerta: [], marcadores: new Set(), porPiso: {} };
  const celebran = new Map(); // escenaId -> hasta (ms)
  const hechosPrevios = {};
  const hechosAlEmpezar = {}; // por piso: lo hecho cuando empezó su encargo actual
  let antes = null;
  function aplicarDatos(modelo) {
    if (!modelo) return;
    const fases = {};
    const marcadores = new Set();
    const activos = new Set();
    let progreso;
    let flujo = false;
    const alerta = [];
    const porPiso = {}; // n -> { fases (ids de la app), marcadores, progreso }
    for (const p of modelo.pisos) {
      const n = numeroDe(p.id);
      if (p.necesita.length || p.falla) alerta.push(n);
      const pp = (porPiso[n] = { fases: {}, marcadores: new Set(), progreso: undefined, flujo: false });
      for (const a of p.agentes) {
        if (TRABAJA(a.estado)) activos.add(a.id);
        if (p.id !== 'video') {
          if (a.estado !== 'libre' && a.estado !== 'pronto') pp.flujo = true;
          if (a.estado === 'trabajando') pp.fases[a.id] = 'writing';
          else if (a.estado === 'revisando') pp.fases[a.id] = 'talking';
          else if (a.estado === 'necesita' || a.estado === 'error') pp.fases[a.id] = 'waiting';
          if (TRABAJA(a.estado)) {
            pp.marcadores.add(a.id);
            if (pp.progreso === undefined && a.pct != null) pp.progreso = a.pct / 100;
          }
          continue;
        }
        const v = aVideo(a.id);
        if (!v) continue;
        if (a.estado !== 'libre' && a.estado !== 'pronto') flujo = true;
        if (a.estado === 'trabajando') fases[v] = 'writing';
        else if (a.estado === 'revisando') fases[v] = 'talking';
        else if (a.estado === 'necesita' || a.estado === 'error') fases[v] = 'waiting';
        if (TRABAJA(a.estado)) {
          marcadores.add(v);
          if (progreso === undefined && a.pct != null) progreso = a.pct / 100;
        }
      }
    }
    vivo = { fases, flujo, progreso, activos, alerta, marcadores, porPiso };

    // los cambios desde la última vez: encargos que entran, cosas que terminan, «Dale»
    const ahora = {};
    for (const p of modelo.pisos) for (const a of p.agentes) ahora[a.id] = { piso: p.id, estado: a.estado, hechos: a.hechos, necesita: a.necesita.length };
    // un piso está «ocupado» mientras alguien de su cadena trabaja, espera, te necesita o se frenó (no libre ni pronto):
    // así una espera de aprobación o un error dentro del mismo encargo no cuenta como encargo nuevo
    const ocupado = (estadoDe, p) => p.agentes.some((a) => !['libre', 'pronto'].includes(estadoDe(a)));
    if (antes) {
      for (const p of modelo.pisos) {
        if (p.id === 'coordinacion') {
          const v = p.agentes[0];
          if (v && antes[v.id] && v.necesita.length < antes[v.id].necesita) {
            tower.flashFloor(8, LIMA, 1.8);
            celebran.set(v.id, performance.now() + 2100);
          }
          continue;
        }
        const n = numeroDe(p.id);
        let ultimoVideo = null;
        let ultimoHecho = null;
        for (const a of p.agentes) {
          const b = antes[a.id];
          if (b && a.hechos > b.hechos) {
            // en Video se celebra con el id de la escena; en los demás pisos, con el de la app
            const v = aVideo(a.id);
            celebran.set(v || a.id, performance.now() + 2100);
            if (v) ultimoVideo = v;
            ultimoHecho = a.id;
          }
        }
        const eraOcupado = ocupado((a) => antes[a.id]?.estado || 'libre', p);
        const esOcupado = ocupado((a) => a.estado, p);
        // entra un encargo: el piso estaba quieto y ahora alguien trabaja
        if (!eraOcupado && p.agentes.some((a) => TRABAJA(a.estado))) pedirViaje(1, n);
        // entrega: el piso termina (queda quieto) con más cosas hechas que cuando empezó
        const hechos = p.agentes.reduce((s, a) => s + a.hechos, 0);
        if (!eraOcupado) hechosAlEmpezar[p.id] = hechosPrevios[p.id] ?? hechos;
        if (eraOcupado && !esOcupado && hechos > (hechosAlEmpezar[p.id] ?? hechos)) {
          pedirViaje(n, 8);
          if (p.id === 'video') tirarConfeti(ultimoVideo || 'video-6');
          else tirarConfeti(ultimoHecho || p.agentes[p.agentes.length - 1]?.id, n);
        }
        hechosPrevios[p.id] = hechos;
      }
    } else {
      for (const p of modelo.pisos) {
        const h = p.agentes.reduce((s, a) => s + a.hechos, 0);
        hechosPrevios[p.id] = h;
        hechosAlEmpezar[p.id] = h;
      }
    }
    antes = ahora;
    forzar = true;
  }
  function tirarConfeti(escenaId, n = 2) {
    if (reducido) return;
    // en otro piso solo hay confeti si lo estás mirando por dentro
    const d = n === 2 ? null : pisoDetallado();
    if (n !== 2 && d?.n !== n) return;
    const lugar = d ? d.cont : interiorVideo;
    if (confeti.parent !== lugar) lugar.add(confeti);
    const a = (d ? d.people : people).agents.find((x) => x.id === escenaId);
    if (a) {
      a.head.getWorldPosition(tmp);
      lugar.worldToLocal(tmp);
      origenConfeti = tmp.clone().add(new THREE.Vector3(0, 0.25, 0));
    }
    edadConfeti = 0;
    confeti.count = estado.calidad === 'high' ? 32 : estado.calidad === 'medium' ? 16 : 8;
  }
  function moverConfeti(dt) {
    edadConfeti += dt;
    if (edadConfeti > 1.4) {
      confeti.count = 0;
      return;
    }
    const t = edadConfeti;
    for (let i = 0; i < confeti.count; i++) {
      const p = datosConfeti[i];
      matrizConfeti.position.set(origenConfeti.x + p.x * t, origenConfeti.y + p.y * t - 0.45 * t * t, origenConfeti.z + p.z * t);
      matrizConfeti.scale.setScalar(Math.max(0.01, 1 - t / 1.4));
      matrizConfeti.updateMatrix();
      confeti.setMatrixAt(i, matrizConfeti.matrix);
    }
    confeti.instanceMatrix.needsUpdate = true;
  }
  const alVoto = (e) => {
    const v = e.detail?.voto;
    if (v === 'bien' || v === 'mal') tower.flashFloor(3, v === 'mal' ? ROJO : LIMA, 1.4);
  };
  window.addEventListener('kads:oficina-voto', alVoto);

  // ---------- etiquetas de piso (DOM, se acomodan cada cuadro) ----------
  function acomodarEtiquetas() {
    const caja = opciones.etiquetas;
    if (!caja) return;
    const ver = estado.vista === 'torre' && !tween;
    caja.style.visibility = ver ? 'visible' : 'hidden';
    if (!ver) return;
    for (const el of caja.querySelectorAll('[data-piso]')) {
      const n = numeroDe(el.dataset.piso);
      proy.set(11.4, FLOOR_DATA[n - 1].y + 1.55, 1.5).project(camera);
      const x = (proy.x * 0.5 + 0.5) * ancho;
      const y = (-proy.y * 0.5 + 0.5) * alto;
      el.style.transform = `translate(${Math.round(x + 14)}px, ${Math.round(y)}px) translateY(-50%)`;
      // si no cabe entera (pantallas chicas), no se muestra cortada
      el.style.opacity = proy.z < 1 && x + 14 + el.offsetWidth < ancho - estado.margen.derecha - 8 ? '1' : '0';
      el.style.pointerEvents = el.style.opacity === '1' ? '' : 'none';
    }
  }

  // ---------- el ciclo ----------
  let ultimo = performance.now();
  let raf = 0;
  let cuadros = 0;
  let tFps = ultimo;
  let ultimoPintado = 0;
  let detenido = false;
  function cuadro(now) {
    if (detenido || perdido) return;
    raf = requestAnimationFrame(cuadro);
    if (document.hidden) return;
    const pasado = Math.max(0, (now - ultimo) / 1000);
    const dt = Math.min(0.05, pasado);
    ultimo = now;
    estado.tiempo += Math.min(1, pasado);
    if (tween) {
      const t = Math.min(1, (now - tween.inicio) / (tween.dur * 1000));
      const u = ease(t);
      camera.position.lerpVectors(tween.de, tween.a, u);
      controls.target.lerpVectors(tween.objDe, tween.objA, u);
      camera.fov = THREE.MathUtils.lerp(tween.fovDe, tween.fovA, u);
      camera.updateProjectionMatrix();
      camera.lookAt(controls.target);
      forzar = true;
      if (t === 1) tween = null;
    }
    if (!tween) controls.update(dt);
    avanzarViaje(Math.min(1, pasado));
    const hoy = performance.now();
    const fiesta = [...celebran].filter(([, hasta]) => hasta > hoy).map(([id]) => id);
    for (const [id, hasta] of celebran) if (hasta <= hoy) celebran.delete(id);
    people.update(estado.tiempo, reducido ? 0 : dt, { paused: reducido, workflowActive: vivo.flujo, phases: vivo.fases, celebrating: fiesta });
    studio.update(estado.tiempo, reducido ? 0 : dt, { paused: reducido, progress: vivo.progreso, activeAgent: vivo.marcadores, day: estado.dia });
    const dp = pisoDetallado();
    if (dp) {
      const pp = vivo.porPiso[dp.n] || {};
      dp.people.update(estado.tiempo, reducido ? 0 : dt, { paused: reducido, workflowActive: Boolean(pp.flujo), phases: pp.fases || {}, celebrating: fiesta });
      dp.studio.update(estado.tiempo, reducido ? 0 : dt, { paused: reducido, progress: pp.progreso, activeAgent: pp.marcadores || new Set(), day: estado.dia });
    }
    tower.update(estado.tiempo, dt, { paused: false, reduced: reducido, view: estado.vista === 'video' ? 'video' : 'tower', attentionFloor: vivo.alerta, active: vivo.activos });
    yAscensor = THREE.MathUtils.damp(yAscensor, yObjetivo, 6, dt);
    if (Math.abs(yAscensor - yObjetivo) < 0.025) yAscensor = yObjetivo;
    tower.setLift(yAscensor, Math.abs(yAscensor - yObjetivo) < 0.045 ? puertaObjetivo : 0);
    tower.payload.visible = carga;
    moverConfeti(reducido ? 0 : dt);
    acomodarEtiquetas();
    if (!software || now - ultimoPintado > 80) {
      if (software || estado.calidad === 'low' || !composer) renderer.render(scene, camera);
      else composer.render(dt);
      ultimoPintado = now;
      forzar = false;
      cuadros++;
    }
    if (now - tFps > 1000) {
      const fps = Math.round((cuadros * 1000) / (now - tFps));
      contenedor.dataset.fps = String(fps);
      cuadros = 0;
      tFps = now;
      adaptar(fps, now);
    }
  }
  const ro = new ResizeObserver(() => {
    if (contenedor.clientWidth !== ancho || contenedor.clientHeight !== alto) {
      redimensionar();
      if (!estado.agente) encuadrar();
    }
  });
  ro.observe(contenedor);
  const alVolver = () => {
    ultimo = performance.now();
    tFps = ultimo;
    cuadros = 0;
  };
  document.addEventListener('visibilitychange', alVolver);

  ponerCalidad(estado.calidad);
  luz();
  redimensionar();
  camera.position.copy(posTorre());
  controls.update();
  tower.setLift(0, 0);
  ponerVista('torre');
  if (opciones.modelo) aplicarDatos(opciones.modelo);
  raf = requestAnimationFrame(cuadro);
  contenedor.dataset.listo = 'true';
  contenedor.dataset.renderer = software ? 'software' : 'webgl';

  return {
    /** 'torre' | 'video' | un id de piso de la app */
    ver(destino) {
      if (!destino || destino === 'torre') {
        if (estado.vista !== 'torre') ponerVista('torre');
        tower.setSelectedFloor(0);
      } else if (destino === 'video') {
        if (estado.vista !== 'video' || estado.agente) ponerVista('video');
      } else if (PISOS.includes(destino)) {
        if (estado.vista !== 'piso' || estado.piso !== numeroDe(destino) || estado.agente) ponerVista('piso', numeroDe(destino));
      }
    },
    /** enfoca un agente de la app (en Video, la cámara va a su puesto; en otro piso, se abre ese piso) */
    agente(appId, piso) {
      const v = aVideo(appId);
      if (v) {
        if (estado.agente !== v) inspeccionar(v);
      } else if (piso && PISOS.includes(piso)) {
        const n = numeroDe(piso);
        if (estado.agente === appId && estado.piso === n) return;
        if (n !== 2 && armarPiso(n)?.people.agents.some((a) => a.id === appId)) inspeccionar(appId, n);
        else this.ver(piso);
      }
    },
    datos: aplicarDatos,
    dia(si) {
      if (estado.dia !== Boolean(si)) {
        estado.dia = Boolean(si);
        luz();
      }
    },
    margen(m) {
      const nuevo = { derecha: m.derecha || 0, arriba: m.arriba || 0, abajo: m.abajo || 0 };
      if (JSON.stringify(nuevo) === JSON.stringify(estado.margen)) return;
      estado.margen = nuevo;
      redimensionar();
      if (!estado.agente) encuadrar();
    },
    calidad(modo) {
      estado.modoCalidad = modo;
      try {
        localStorage.setItem('oficina:calidad3d', modo);
      } catch {
        /* sin almacenamiento */
      }
      ponerCalidad(modo === 'auto' ? 'medium' : modo);
    },
    acercar(f) {
      tween = null;
      const dir = camera.position.clone().sub(controls.target);
      camera.position.copy(controls.target).add(dir.setLength(THREE.MathUtils.clamp(dir.length() * f, controls.minDistance, controls.maxDistance)));
      controls.update();
    },
    encuadrar,
    get vista() {
      return estado.vista;
    },
    /** para las pruebas: el estado vivo */
    depurar: () => ({
      ...estado, viajes: viajes.length + (viaje ? 1 : 0), alerta: vivo.alerta, fases: vivo.fases, activos: [...vivo.activos], carga, yAscensor,
      detalle: pisoDetallado()?.n ?? null, armados: [...detalles.keys()],
      fasesPiso: Object.fromEntries(Object.entries(vivo.porPiso).map(([n, x]) => [n, x.fases])),
      gente: pisoDetallado()?.people.agents.map((a) => a.id) || [],
    }),
    /** pruebas y la página de muestra: pedir un viaje a mano */
    viaje: pedirViaje,
    destruir() {
      detenido = true;
      cancelAnimationFrame(raf);
      ro.disconnect();
      document.removeEventListener('visibilitychange', alVolver);
      window.removeEventListener('kads:oficina-voto', alVoto);
      controls.dispose();
      composer?.dispose?.();
      for (const d of detalles.values()) d.people.dispose();
      // las geometrías y materiales son compartidos (caché de common.js) y se reusan al volver: no se liberan aquí
      renderer.dispose?.();
      renderer.forceContextLoss?.();
      canvas.remove();
    },
  };
}
