// LA OFICINA EN TORRE CON ARTE (muestra, fuera de la app): el arte generado (torre de noche y de día, el piso de Video y
// su bucle, la hoja de Andrés) con una CAPA VIVA encima que lee lo mismo que la Oficina de hoy (GET /api/oficina):
// contadores, el piso que te necesita late en rojo, los encargos suben por el ascensor como cápsula lima, la pantalla
// de la pared y cada puesto muestran lo que se está haciendo (miniatura, paso y %), y el piso cambia de quieto (imagen)
// a trabajando (video en bucle) según los encargos reales. Sin servidor usa la instantánea guardada + el escenario de prueba.
//   ?tema=claro|oscuro  ?calidad=alta|media|baja  ?api=<url>  #torre | #piso=video | #ficha=video | #decision=coordinacion
//   ?grabar=1  el tiempo lo avanza window.__cuadro(dt) (video cuadro a cuadro)
import { aEscena, leer } from '../torre3d/datos.js';
import { aplicarEscenario } from '../torre3d/escenario.js';
import { ASPECTO, ORDEN_ARTE, X_ASCENSOR, pisoEnTorre, PISOS_ARTE, HOJAS } from './geometria.js';

const Q = new URLSearchParams(location.search);
const GRABAR = Q.has('grabar');
const BASE = Q.get('api') ?? (location.protocol.startsWith('http') ? '' : null);
let tema = Q.get('tema') === 'claro' ? 'claro' : 'oscuro';
let calidadPedida = Q.get('calidad') || 'auto';
let calidad = 'alta';
const $ = (s) => document.querySelector(s);
const suave = (u) => { u = Math.max(0, Math.min(1, u)); return u * u * (3 - 2 * u); };
const esc = (s) => String(s ?? '').replace(/[<>&"]/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;' })[c]);

let modelo = null, json = null, fuente = '', chat = [];
let tiempo = 0;
const t0 = performance.now();
let vista = { modo: 'torre', piso: null };
let z = 0; // 0 = torre entera, 1 = dentro del piso
let ficha = null; // id del agente con la ficha abierta
let hover = null;
const raton = { x: 0, y: 0, vx: 0, vy: 0 };
const capsulas = [];
const cola = [];
const destellos = new Map(); // piso -> segundos de brillo al llegar un encargo
const prevActivos = new Set();
let primeraCarga = true;
const aprobados = new Set(); // «Dale» tocado en esta sesión (solo sobre el escenario de prueba)
let recorrido = null;

function calidadInicial() {
  if (['alta', 'media', 'baja'].includes(calidadPedida)) return calidadPedida;
  const mov = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const hc = navigator.hardwareConcurrency || 4, mem = navigator.deviceMemory || 4;
  if (mov || hc <= 2 || mem <= 2) return 'baja';
  return hc <= 4 ? 'media' : 'alta';
}

// ------------------------------------------------------------ datos
// sobre el escenario de prueba, tu «Dale» despeja lo que esperaba (en vivo manda la app)
const necesitaDe = (p) => (fuente !== 'vivo' && aprobados.size ? [] : p.necesita);
async function actualizar() {
  const r = await leer(BASE, window.__INSTANTANEA, aplicarEscenario, GRABAR ? () => tiempo + 2.3 : () => (performance.now() - t0) / 1000);
  if (!r) return;
  fuente = r.fuente; json = r.json;
  const nuevo = aEscena(json);
  if (fuente !== 'vivo' && aprobados.size) for (const p of nuevo.pisos) for (const a of p.agentes) if (a.estado === 'necesita') { a.estado = 'libre'; a.necesita = []; }
  const activos = new Set();
  for (const p of nuevo.pisos) for (const a of p.agentes) if (a.estado === 'trabajando' || a.estado === 'revisando') activos.add(`${p.id}:${a.id}`);
  const llegan = [...new Set([...activos].filter((k) => !prevActivos.has(k)).map((k) => k.split(':')[0]))];
  if (!recorrido && !primeraCarga) llegan.forEach((id) => cola.push({ de: 'lobby', a: id }));
  prevActivos.clear(); activos.forEach((k) => prevActivos.add(k));
  primeraCarga = false;
  modelo = nuevo;
  if (BASE !== null) {
    try { const rc = await fetch(`${BASE}/api/oficina/chat`, { cache: 'no-store' }); if (rc.ok) chat = (await rc.json()).mensajes || []; } catch { chat = window.__CHAT || []; }
  } else chat = window.__CHAT || [];
  pintar();
}
const imagenUrl = (u) => (!u ? '' : (fuente !== 'vivo' && window.__IMAGENES?.[u]) || (u.startsWith('http') || u.startsWith('data:') ? u : `${BASE ?? ''}${u}`));
const pisoDe = (id) => modelo?.pisos.find((p) => p.id === id);
const trabajaEn = (p) => p && p.agentes.some((a) => a.estado === 'trabajando' || a.estado === 'revisando');

// ------------------------------------------------------------ armar el DOM de la escena
function armar() {
  document.documentElement.dataset.tema = tema;
  document.body.dataset.calidad = calidad;
  const img = $('#img-torre');
  const quiere = tema === 'claro' ? 'arte/torre-dia.webp' : 'arte/torre-noche.webp';
  if (!img.src.endsWith(quiere)) img.src = quiere;
  $('#contornos').innerHTML = ORDEN_ARTE.map((id) => {
    const g = pisoEnTorre(id);
    return `<polygon data-piso="${id}" points="${g.pts.map(([x, y]) => `${x * 1600},${y * 900}`).join(' ')}"/>`;
  }).join('');
}

// carga perezosa del arte de un piso (solo al entrar o al pasar el mouse por encima)
function prepararPiso(id) {
  const a = PISOS_ARTE[id];
  if (!a) return;
  const im = $('#img-piso');
  if (im.dataset.piso !== id) { im.dataset.piso = id; im.src = a.imagen; $('#piso').style.setProperty('--mascara', `url(${window.__MASCARAS?.[a.mascara] || a.mascara})`); }
  const v = $('#vid-piso');
  if (calidad !== 'baja' && v.dataset.piso !== id) {
    v.dataset.piso = id;
    v.innerHTML = a.bucle.map((s) => `<source src="${s}" type="video/${s.endsWith('.webm') ? 'webm' : 'mp4'}">`).join('');
    v.load();
  }
}

// ------------------------------------------------------------ pintar lo que depende de los datos
function pintar() {
  if (!modelo) return;
  hud();
  // etiquetas de la torre
  $('#etiquetas').innerHTML = ORDEN_ARTE.map((id) => {
    const g = pisoEnTorre(id);
    if (id === 'lobby') return `<button class="et" data-piso="lobby" style="--y:${g.yEtiqueta}"><span class="et-n">P0</span><span class="et-nom">Lobby</span><span class="et-c">${capsulas.length + cola.length} en camino</span></button>`;
    const p = pisoDe(id);
    const k = p.contadores;
    const alerta = necesitaDe(p).length || p.falla;
    const ag = p.agentes.find((a) => a.estado === 'trabajando' && a.pct != null);
    return `<button class="et ${alerta ? 'alerta' : ''} ${k.trabajando ? 'activo' : ''}" data-piso="${id}" style="--y:${g.yEtiqueta};--tono:${p.tono}"><span class="et-n">P${p.n}</span><span class="et-nom">${esc(p.nombre)}</span>
      <span class="et-c">${k.trabajando ? '<span class="vivo"></span>' : '●'} ${k.trabajando} · ◷ ${k.espera} · ✓ ${k.listos}</span>${alerta ? '<span class="et-alerta">Te necesita</span>' : ''}${ag ? `<i><u style="width:${ag.pct}%"></u></i>` : ''}</button>`;
  }).join('');
  // el piso por dentro
  const id = vista.piso;
  const arte = PISOS_ARTE[id];
  const p = pisoDe(id);
  $('#sin-arte').hidden = !(vista.modo === 'piso' && !arte);
  if (vista.modo === 'piso' && !arte) $('#sin-arte').innerHTML = `<b>${id === 'lobby' ? 'Lobby' : esc(p?.nombre)}</b> · este piso todavía no tiene arte`;
  if (arte && !p) { // el lobby: sin puestos; se mueve mientras haya encargos en camino
    $('#pantalla').style.display = 'none'; $('#puestos').innerHTML = '';
    $('#estado-piso').innerHTML = capsulas.length + cola.length ? `<span class="vivo"></span>${capsulas.length + cola.length} encargo(s) en camino` : '<span class="punto p-libre"></span>Quieto · sin encargos en camino';
    return;
  }
  if (!arte) return;
  $('#pantalla').style.display = 'none';
  const enMarcha = p.agentes.filter((a) => a.estado === 'trabajando' || a.estado === 'revisando');
  const principal = enMarcha.find((a) => a.tarea?.vista) || enMarcha[0];
  const pa = arte.pantalla;
  const pant = $('#pantalla');
  pant.style.cssText = `left:${pa.x * 100}%;top:${pa.y * 100}%;width:${pa.w * 100}%;height:${pa.h * 100}%`;
  pant.innerHTML = principal
    ? `${principal.tarea?.vista?.url ? `<img src="${imagenUrl(principal.tarea.vista.url)}" alt="">` : ''}<div class="pa-txt" title="${esc(principal.tarea?.titulo)}"><span class="pa-vivo"><span class="vivo"></span>${esc(principal.nombre)}</span><small>${esc(principal.tarea?.detalle)}${principal.pct != null ? ` · ${principal.pct}%` : ''}</small><i><u style="width:${principal.pct ?? 50}%"></u></i></div>`
    : '<div class="pa-txt vacia"><small>Esperando un encargo</small></div>';
  pant.style.display = 'none'; // Kaleth: la miniatura va en la etiqueta flotante del agente, no en la pantalla dibujada
  $('#puestos').innerHTML = p.agentes.map((a) => {
    const pos = arte.puestos[a.id];
    if (!pos) return '';
    const trabaja = a.estado === 'trabajando' || a.estado === 'revisando';
    const nec = a.estado === 'necesita' || a.estado === 'error';
    const det = trabaja ? a.tarea?.detalle || a.tarea?.titulo : nec ? (a.necesita[0] ? 'Te necesita' : 'Se frenó') : ({ libre: a.hechos ? `✓ ${a.hechos} listos` : 'Libre', esperando: 'Esperando su turno' }[a.estado] || a.estado);
    const sitio = `data-agente="${a.id}" title="${esc(a.nombre)} · ${esc(a.paso)}: ${esc(det)}" style="left:${pos[0] * 100}%;top:${pos[1] * 100}%"`;
    // quien no está trabajando lleva solo su nombre y un punto (para no tapar el arte); el que trabaja, su tarjeta
    if (!trabaja) return `<button class="pu chico ${nec ? 'nec' : ''} ${ficha === a.id ? 'sel' : ''}" ${sitio}><span class="punto p-${a.estado}"></span><b>${esc(a.nombre)}</b>${nec ? '<small>Te necesita</small>' : ''}</button>`;
    // el que trabaja sin miniatura lleva la misma ficha chica con borde lima y su % (el detalle va en el panel) (una tarjeta grande tapaba a los vecinos, que en el arte están muy juntos)
    const url = a.tarea?.vista?.url;
    if (!url) return `<button class="pu chico trabaja ${ficha === a.id ? 'sel' : ''}" ${sitio}><span class="vivo"></span><b>${esc(a.nombre)}</b>${a.pct != null ? `<small class="pct">${a.pct}%</small>` : ''}</button>`;
    // Kaleth: los monitores del dibujo están de espaldas, así que la miniatura de lo que hace va en una etiqueta flotante
    // encima de su cabeza (y no en la pantalla de la pared)
    const arriba = sitio.replace(/top:[\d.]+%/, `top:${(pos[1] - 0.075) * 100}%`);
    return `<button class="pu flota trabaja ${ficha === a.id ? 'sel' : ''}" ${arriba}><img src="${imagenUrl(url)}" alt=""><span class="pu-t"><b>${esc(a.nombre)}</b><small><span class="vivo"></span>${esc(det)}${a.pct != null ? ` · ${a.pct}%` : ''}</small><i><u style="width:${a.pct ?? 50}%"></u></i></span></button>`;
  }).join('');
  $('#estado-piso').innerHTML = enMarcha.length ? `<span class="vivo"></span>Trabajando · ${enMarcha.length} en marcha` : '<span class="punto p-libre"></span>Quieto · sin encargos en marcha';
  pintarFicha();
}

function pintarFicha() {
  const f = $('#ficha');
  const a = ficha && modelo?.pisos.flatMap((p) => p.agentes).find((x) => x.id === ficha);
  if (!a) { f.hidden = true; return; }
  f.hidden = false;
  const hoja = HOJAS[a.id];
  f.innerHTML = `${hoja ? `<img src="${hoja}" alt="Hoja de personaje de ${esc(a.nombre)}">` : ''}<div class="f-txt"><div class="sec">${hoja ? 'Hoja de personaje' : 'Agente'}</div><h3>${esc(a.nombre)} <small>${esc(a.rol)}</small></h3>
    <p>${hoja ? 'Diseñado una vez (de frente, de perfil y trabajando) y usado como referencia en todas las imágenes donde sale: no cambia de cara ni de ropa.' : 'Su hoja de personaje sale en la próxima tanda.'}</p>
    <p class="f-ahora">${a.estado === 'trabajando' || a.estado === 'revisando' ? `<span class="vivo"></span> Ahora: ${esc(a.tarea?.titulo)} · ${esc(a.tarea?.detalle)}` : 'Ahora: sin encargo en marcha'}</p>
    <button class="btn" data-cerrar-ficha>Cerrar</button></div>`;
}

// ------------------------------------------------------------ HUD (el mismo de la propuesta 3D)
function hud() {
  if (!modelo) return;
  const enPiso = vista.modo === 'piso' ? pisoDe(vista.piso) : null;
  $('#fuente').innerHTML = fuente === 'vivo' ? '<span class="vivo"></span>En vivo · datos de la app (modo prueba)' : '<span class="punto"></span>Instantánea de la app · escenario de prueba';
  $('#calidad').textContent = `Calidad: ${calidadPedida === 'auto' ? 'automática · ' : ''}${calidad}`;
  $('#tema').textContent = tema === 'claro' ? 'Oscuro' : 'Claro';
  $('#directorio').innerHTML = modelo.pisos.map((p) => {
    const k = p.contadores;
    const alerta = necesitaDe(p).length || p.falla;
    return `<button class="fila ${alerta ? 'alerta' : ''} ${enPiso?.id === p.id ? 'activo' : ''}" data-piso="${p.id}"><span class="num">P${p.n}</span><span class="tono" style="background:${p.tono}"></span><span class="nom">${p.nombre}${p.pronto ? ' <em>próximamente</em>' : ''}</span>
      <span class="cont"><b class="t" title="trabajando">${k.trabajando ? '<span class="vivo"></span>' : '●'} ${k.trabajando}</b><b class="e" title="en espera">◷ ${k.espera}</b><b class="l" title="listos hoy">✓ ${k.listos}</b></span></button>`;
  }).join('') + `<button class="fila" data-piso="lobby"><span class="num">P0</span><span class="tono" style="background:#7a7a7f"></span><span class="nom">Lobby <em>entran tus encargos</em></span><span class="cont"><b>${capsulas.length + cola.length} en camino</b></span></button>`;
  const lateral = $('#lateral');
  document.body.classList.toggle('con-lateral', Boolean(enPiso));
  if (!enPiso) { lateral.hidden = true; return; }
  lateral.hidden = false;
  $('#l-titulo').textContent = enPiso.nombre;
  $('#l-tono').style.background = enPiso.tono;
  $('#l-sub').textContent = `P${enPiso.n} · ${enPiso.contadores.trabajando} trabajando · ${enPiso.contadores.espera} en espera · ${enPiso.contadores.listos} listos`;
  const artePiso = PISOS_ARTE[enPiso.id];
  $('#l-estaciones').innerHTML = enPiso.agentes.map((a, i) => {
    const pct = a.estado === 'trabajando' || a.estado === 'revisando' ? a.pct ?? 50 : a.estado === 'libre' && a.hechos ? 100 : 0;
    return `<div class="est ${a.estado}" data-agente="${a.id}"><div class="est-a"><span>${i + 1} · ${esc(a.paso)}</span><span class="punto p-${a.estado}"></span></div><b>${esc(a.nombre)}</b><small>${a.estado === 'necesita' && a.necesita[0] ? `Te necesita: ${esc(a.necesita[0].titulo.replace(/^Producir «.*» sale como máximo /, 'aprobar '))}` : esc(a.tarea?.detalle || a.tarea?.titulo || ({ libre: 'Libre', esperando: 'Esperando su turno', error: 'Se frenó', pronto: 'Próximamente' }[a.estado] || a.estado))}</small><i><u style="width:${pct}%"></u></i>${artePiso && !artePiso.puestos[a.id] ? '<em class="fuera">No sale en el dibujo</em>' : ''}</div>`;
  }).join('');
  const pasos = enPiso.agentes.map((a) => a.paso).filter(Boolean);
  $('#l-flujo-sec').hidden = $('#l-flujo').hidden = pasos.length < 2;
  $('#l-flujo').innerHTML = pasos.map((x) => `<span>${esc(x)}</span>`).join('→');
  const msgs = (chat.length ? chat : window.__CHAT || []).slice(-5);
  const chatEl = $('#l-chat');
  const nec = necesitaDe(enPiso)[0];
  chatEl.innerHTML = msgs.map((m) => `<div class="msg ${m.de === 'tu' ? 'yo' : ''}">${m.de === 'tu' ? '' : '<span class="av">V</span>'}<p>${esc(String(m.texto).slice(0, 220))}</p></div>`).join('') + (nec ? `<div class="decision"><b>Te necesita</b><p>${esc(nec.titulo)}</p><div><button class="btn lima" data-decidir="${enPiso.id}">Dale</button><button class="btn" data-decidir="${enPiso.id}">Ver detalle</button></div></div>` : '');
  chatEl.scrollTop = chatEl.scrollHeight;
}

function decision(id) {
  const p = pisoDe(id);
  const n = p && necesitaDe(p)[0];
  const d = $('#decision');
  d.classList.remove('hecha');
  if (!n) { d.hidden = true; return; }
  d.hidden = false;
  d.dataset.piso = id;
  d.querySelector('.d-piso').textContent = `P${p.n} · ${p.nombre}`;
  d.querySelector('.d-tit').textContent = n.titulo;
  d.querySelector('.d-det').textContent = n.detalle || '';
  d.querySelector('.huella').textContent = 'Al tocar «Dale» queda tu huella con la hora: nada se gasta sin ella.';
}
function dale() {
  const d = $('#decision');
  const id = d.dataset.piso;
  const hora = new Date().toLocaleTimeString('es-CO', { hour: 'numeric', minute: '2-digit' });
  d.classList.add('hecha');
  d.querySelector('.huella').innerHTML = `<span class="vivo"></span> Aprobado por ti a las ${hora}. El encargo baja a producción.`;
  if (fuente !== 'vivo') { aprobados.add(id); if (id === 'coordinacion') cola.push({ de: 'coordinacion', a: 'video' }); }
  setTimeoutT(() => { d.hidden = true; actualizar(); }, 1.3);
}
// temporizadores en tiempo de la escena (así el video grabado cuadro a cuadro sale igual)
const pendientes = [];
const setTimeoutT = (fn, s) => pendientes.push({ t: tiempo + s, fn });

function irA(v) {
  vista = { modo: 'torre', piso: null, ...v };
  if (vista.modo === 'piso') prepararPiso(vista.piso);
  if (vista.modo !== 'piso') ficha = null;
  pintar();
}
function moverPiso(d) {
  const orden = ['lobby', 'video', 'imagen', 'investigacion', 'landing', 'whatsapp', 'analisis', 'coordinacion'];
  const actual = vista.piso ? orden.indexOf(vista.piso) : d > 0 ? -1 : orden.length;
  irA({ modo: 'piso', piso: orden[Math.max(0, Math.min(orden.length - 1, actual + d))] });
}
function abrirPiso(id) {
  irA({ modo: 'piso', piso: id });
  const p = pisoDe(id);
  if (p && necesitaDe(p).length) decision(id);
}

function enlazar() {
  $('#directorio').addEventListener('click', (e) => { const b = e.target.closest('[data-piso]'); if (b) abrirPiso(b.dataset.piso); });
  $('#etiquetas').addEventListener('click', (e) => { const b = e.target.closest('[data-piso]'); if (b) abrirPiso(b.dataset.piso); });
  $('#contornos').addEventListener('click', (e) => { const b = e.target.closest('[data-piso]'); if (b && vista.modo === 'torre') abrirPiso(b.dataset.piso); });
  $('#contornos').addEventListener('pointerover', (e) => { const b = e.target.closest('[data-piso]'); hover = b?.dataset.piso || null; if (hover) prepararPiso(hover); });
  $('#contornos').addEventListener('pointerout', () => { hover = null; });
  $('#lateral').addEventListener('click', (e) => {
    const a = e.target.closest('[data-agente]'); if (a) { ficha = a.dataset.agente; pintar(); }
    const d = e.target.closest('[data-decidir]'); if (d) decision(d.dataset.decidir);
  });
  $('#puestos').addEventListener('click', (e) => { const a = e.target.closest('[data-agente]'); if (a) { ficha = ficha === a.dataset.agente ? null : a.dataset.agente; pintar(); } });
  $('#ficha').addEventListener('click', (e) => { if (e.target.closest('[data-cerrar-ficha]')) { ficha = null; pintar(); } });
  $('#volver').addEventListener('click', () => irA({ modo: 'torre' }));
  $('#subir').addEventListener('click', () => moverPiso(1));
  $('#bajar').addEventListener('click', () => moverPiso(-1));
  $('#recorrido').addEventListener('click', () => empezarRecorrido());
  $('#tema').addEventListener('click', () => { tema = tema === 'claro' ? 'oscuro' : 'claro'; armar(); pintar(); });
  $('#calidad').addEventListener('click', () => { const o = ['auto', 'alta', 'media', 'baja']; calidadPedida = o[(o.indexOf(calidadPedida) + 1) % 4]; calidad = calidadInicial(); armar(); if (vista.modo === 'piso') prepararPiso(vista.piso); pintar(); });
  $('#decision').addEventListener('click', (e) => {
    if (e.target.closest('[data-dale]')) dale();
    else if (e.target.closest('[data-cerrar]')) $('#decision').hidden = true;
  });
  addEventListener('pointermove', (e) => { raton.x = (e.clientX / innerWidth) * 2 - 1; raton.y = (e.clientY / innerHeight) * 2 - 1; });
  addEventListener('keydown', (e) => { if (e.key === 'Escape') { if (!$('#decision').hidden) $('#decision').hidden = true; else if (ficha) { ficha = null; pintar(); } else irA({ modo: 'torre' }); } });
}

// ------------------------------------------------------------ encargos: cápsulas de luz por el ascensor
function yAsc(id) { return pisoEnTorre(id).yAscensor; }
function lanzar(c) {
  const el = document.createElement('div');
  el.className = 'capsula';
  $('#capsulas').append(el);
  const y0 = yAsc(c.de), y1 = yAsc(c.a);
  capsulas.push({ ...c, el, y0, y1, t: 0, dur: 0.9 + Math.abs(y1 - y0) * 4.2 });
  hud();
}

// ------------------------------------------------------------ el recorrido (22 s)
const RECORRIDO = 22;
function empezarRecorrido() {
  recorrido = { t: 0 }; cola.length = 0; capsulas.forEach((c) => c.el.remove()); capsulas.length = 0;
  aprobados.clear(); ficha = null; $('#decision').hidden = true; irA({ modo: 'torre' });
}
const HITOS = [
  [0.9, () => cola.push({ de: 'lobby', a: 'coordinacion' })],
  [4.5, () => { abrirFila('coordinacion'); decision('coordinacion'); }],
  [6.7, () => $('#decision [data-dale]').classList.add('presionado')],
  [7.0, () => dale()],
  [11.4, () => irA({ modo: 'piso', piso: 'video' })],
  [17.0, () => { ficha = 'video'; pintar(); }],
];
function abrirFila(id) { document.querySelectorAll(`[data-piso="${id}"]`).forEach((b) => b.classList.add('pulsado')); }
function ratonRecorrido(t) {
  // un mouse que pasea despacio: el arte se mueve un poco (paralaje)
  return [Math.sin(t * 0.55) * 0.55, Math.cos(t * 0.4) * 0.35];
}

// ------------------------------------------------------------ cada cuadro
const R = { torre: null, piso: null };
function cajaTorre(W, H, zz) {
  const conLat = vista.modo === 'piso' && innerWidth >= 760;
  const izq = innerWidth < 760 ? 0 : conLat ? 100 : 0, der = conLat ? 400 : 0;
  const aw = W - izq - der, cx = izq + aw / 2 + (conLat || innerWidth < 760 ? 0 : 110);
  const bw0 = Math.max(W, H * ASPECTO);
  const b0 = { w: bw0, h: bw0 / ASPECTO };
  b0.x = cx - 0.515 * b0.w; b0.y = H / 2 - 0.5 * b0.h;
  const g = vista.modo === 'piso' && vista.piso ? pisoEnTorre(vista.piso) : null;
  if (!g || zz <= 0) return b0;
  const bw1 = Math.min(2.3 * bw0, (aw * 0.92) / g.ancho);
  const b1 = { w: bw1, h: bw1 / ASPECTO };
  b1.x = cx - g.centro[0] * b1.w; b1.y = H / 2 - g.centro[1] * b1.h;
  const k = suave(zz);
  return { x: b0.x + (b1.x - b0.x) * k, y: b0.y + (b1.y - b0.y) * k, w: b0.w + (b1.w - b0.w) * k, h: b0.h + (b1.h - b0.h) * k };
}
function cajaPiso(W, H) {
  const movil = innerWidth < 760;
  const izq = movil ? 0 : 100, der = movil ? 0 : 400, arriba = movil ? 70 : 74, abajo = movil ? H * 0.5 : 64;
  const aw = W - izq - der - 24, ah = H - arriba - abajo;
  const w = Math.min(aw, ah * ASPECTO), h = w / ASPECTO;
  return { x: izq + 12 + (aw - w) / 2, y: arriba + (ah - h) / 2, w, h };
}
const poner = (el, b, dx = 0, dy = 0) => { el.style.left = `${b.x + dx}px`; el.style.top = `${b.y + dy}px`; el.style.width = `${b.w}px`; el.style.height = `${b.h}px`; };

let fpsT = 0, fpsN = 0, bajadas = 0;
function cuadro(dt) {
  tiempo += dt;
  for (let i = pendientes.length - 1; i >= 0; i--) if (tiempo >= pendientes[i].t) pendientes.splice(i, 1)[0].fn();
  if (recorrido) {
    const antes = recorrido.t; recorrido.t += dt;
    for (const [t, fn] of HITOS) if (antes < t && recorrido.t >= t) fn();
    [raton.x, raton.y] = ratonRecorrido(recorrido.t);
    if (recorrido.t >= RECORRIDO && !GRABAR) recorrido = null;
  }
  const W = innerWidth, H = innerHeight;
  // zoom torre <-> piso
  const quiereZ = vista.modo === 'piso' ? 1 : 0;
  z += Math.sign(quiereZ - z) * Math.min(Math.abs(quiereZ - z), dt / 1.5);
  // paralaje (suavizado)
  const par = calidad === 'baja' ? 0 : 1;
  raton.vx += (raton.x * par - raton.vx) * Math.min(1, dt * 3);
  raton.vy += (raton.y * par - raton.vy) * Math.min(1, dt * 3);
  const inclina = calidad === 'alta';
  const bt = cajaTorre(W, H, z);
  const torre = $('#torre');
  poner(torre, bt, -raton.vx * 16, -raton.vy * 10);
  torre.style.transform = inclina ? `perspective(1800px) rotateY(${raton.vx * 1.3}deg) rotateX(${-raton.vy * 0.8}deg)` : '';
  const arte = PISOS_ARTE[vista.piso];
  const vPiso = vista.modo === 'piso' && arte ? suave((z - 0.5) / 0.5) : 0;
  torre.style.opacity = String(1 - vPiso * 0.9);
  torre.style.filter = vPiso ? `blur(${vPiso * 6}px)` : '';
  // etiquetas de la torre: siguen al arte con un poco más de paralaje (otra capa de profundidad)
  const et = $('#etiquetas');
  poner(et, bt, -raton.vx * 26, -raton.vy * 16);
  et.style.opacity = String(1 - suave(z / 0.35));
  et.style.pointerEvents = z > 0.2 ? 'none' : '';
  // el piso por dentro
  const pi = $('#piso');
  pi.hidden = !vPiso;
  if (vPiso) {
    const bp = cajaPiso(W, H);
    const s = 1.14 - 0.14 * vPiso;
    const b = { w: bp.w * s, h: bp.h * s }; b.x = bp.x + (bp.w - b.w) / 2; b.y = bp.y + (bp.h - b.h) / 2;
    poner(pi, b, -raton.vx * 9, -raton.vy * 6);
    pi.style.opacity = String(vPiso);
    pi.style.transform = inclina ? `perspective(1800px) rotateY(${raton.vx * 0.8}deg) rotateX(${-raton.vy * 0.5}deg)` : '';
    // quieto (imagen) o trabajando (video en bucle)
    const vid = $('#vid-piso');
    const trabajando = calidad !== 'baja' && (vista.piso === 'lobby' ? capsulas.length + cola.length > 0 : trabajaEn(pisoDe(vista.piso))) && vid.readyState >= 2;
    pi.classList.toggle('trabajando', trabajando);
    if (!GRABAR) { if (trabajando && vid.paused) vid.play().catch(() => {}); if (!trabajando && !vid.paused) vid.pause(); }
  }
  // contornos: rojo que late (te necesita), lima que respira (trabajando), destello al llegar un encargo, hover
  const late = (Math.sin(tiempo * 4.2) + 1) / 2, respira = (Math.sin(tiempo * 1.6) + 1) / 2;
  for (const pol of $('#contornos').children) {
    const id = pol.dataset.piso, p = pisoDe(id);
    const alerta = p && (necesitaDe(p).length || p.falla);
    const d = destellos.get(id) || 0;
    if (d > 0) destellos.set(id, Math.max(0, d - dt));
    let fill = 'transparent', stroke = 'transparent', sw = 0;
    if (alerta) { fill = `rgba(255,75,75,${0.07 + 0.2 * late})`; stroke = `rgba(255,75,75,${0.45 + 0.55 * late})`; sw = 3; }
    else if (d > 0) { fill = `rgba(157,246,38,${0.28 * d})`; stroke = `rgba(157,246,38,${0.9 * d})`; sw = 3; }
    else if (p && trabajaEn(p)) fill = `rgba(157,246,38,${0.03 + 0.05 * respira})`;
    if (hover === id && vista.modo === 'torre') { stroke = alerta ? stroke : 'rgba(255,255,255,.85)'; sw = 2.5; fill = alerta ? fill : 'rgba(255,255,255,.08)'; }
    pol.setAttribute('fill', fill); pol.setAttribute('stroke', stroke); pol.setAttribute('stroke-width', String(sw));
  }
  // cápsulas
  if (!capsulas.length && cola.length) lanzar(cola.shift());
  for (let i = capsulas.length - 1; i >= 0; i--) {
    const c = capsulas[i];
    c.t += dt;
    const u = suave(c.t / c.dur);
    const y = c.y0 + (c.y1 - c.y0) * u;
    c.el.style.left = `${X_ASCENSOR * 100}%`; c.el.style.top = `${y * 100}%`;
    c.el.style.opacity = String(c.t < 0.25 ? c.t / 0.25 : c.t > c.dur ? Math.max(0, 1 - (c.t - c.dur) / 0.4) : 1);
    if (c.t >= c.dur && !c.llego) { c.llego = true; destellos.set(c.a, 1); }
    if (c.t > c.dur + 0.4) { c.el.remove(); capsulas.splice(i, 1); hud(); }
  }
  // calidad automática: si va lenta, baja un nivel (dos veces como mucho)
  if (calidadPedida === 'auto' && !GRABAR) {
    fpsT += dt; fpsN++;
    if (fpsT > 3) { const fps = fpsN / fpsT; fpsT = 0; fpsN = 0; if (fps < 28 && bajadas < 2 && calidad !== 'baja') { calidad = calidad === 'alta' ? 'media' : 'baja'; bajadas++; armar(); } }
  }
}

// en el video grabado, el bucle del piso se pone en el cuadro que toca
async function sincronizarVideo() {
  const v = $('#vid-piso');
  if ($('#piso').hidden || !$('#piso').classList.contains('trabajando') || !v.duration) return;
  const t = tiempo % v.duration;
  if (Math.abs(v.currentTime - t) < 0.001) return;
  await new Promise((r) => { const listo = () => { v.removeEventListener('seeked', listo); r(); }; v.addEventListener('seeked', listo); v.currentTime = t; setTimeout(r, 2000); });
}

// ------------------------------------------------------------ arrancar
(async function () {
  try { await Promise.all([document.fonts.load('700 40px "Bricolage Grotesque"'), document.fonts.load('600 20px "Geist"'), document.fonts.load('600 20px "Geist Mono"')]); } catch {}
  calidad = calidadInicial();
  armar();
  enlazar();
  await actualizar();
  if (!modelo) { document.body.insertAdjacentHTML('beforeend', '<p class="error">No pude leer la oficina.</p>'); return; }
  const h = location.hash.slice(1);
  if (h.startsWith('piso=')) { irA({ modo: 'piso', piso: h.slice(5) }); z = 1; }
  if (h.startsWith('ficha=')) { irA({ modo: 'piso', piso: 'video' }); z = 1; ficha = h.slice(6); pintar(); }
  if (h.startsWith('decision=')) decision(h.slice(9));
  await new Promise((r) => { const im = $('#img-torre'); if (im.complete && im.naturalWidth) r(); else { im.onload = r; im.onerror = r; } });
  if (vista.modo === 'piso' && PISOS_ARTE[vista.piso]) await Promise.all([
    new Promise((r) => { const im = $('#img-piso'); if (im.complete && im.naturalWidth) r(); else { im.onload = r; im.onerror = r; } }),
    calidad === 'baja' ? null : new Promise((r) => { const v = $('#vid-piso'); if (v.readyState >= 2) r(); else { v.addEventListener('loadeddata', r, { once: true }); v.addEventListener('error', r, { once: true }); setTimeout(r, 8000); } }),
  ]);
  if (GRABAR) {
    let ultima = 0;
    window.__cuadro = async (dt, n = 1) => { for (let i = 0; i < n; i++) { cuadro(dt); if (tiempo - ultima >= 1) { ultima = tiempo; await actualizar(); } } await sincronizarVideo(); };
    window.__recorrido = () => empezarRecorrido();
    window.__precargar = async () => { prepararPiso('video'); const v = $('#vid-piso'); const im = $('#img-piso'); await Promise.all([new Promise((r) => (im.complete && im.naturalWidth ? r() : (im.onload = r))), new Promise((r) => { if (v.readyState >= 2) return r(); v.addEventListener('loadeddata', r, { once: true }); v.addEventListener('error', r, { once: true }); v.querySelector('source:last-child')?.addEventListener('error', r, { once: true }); setTimeout(r, 4000); })]); };
    window.__listo = true;
    return;
  }
  setInterval(actualizar, 3000);
  let ant = performance.now();
  const bucle = () => { const ahora = performance.now(); const dt = Math.min(0.05, (ahora - ant) / 1000); ant = ahora; cuadro(dt); requestAnimationFrame(bucle); };
  requestAnimationFrame(bucle);
  window.__listo = true;
})();
