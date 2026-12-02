// Propuesta 1 · «Maqueta»: torre isométrica como una maqueta de arquitectura (cartón y cortes limpios) y personajes de
// maqueta: cuerpos de bloques sin cara, el uniforme en el tono del piso y la herramienta en lima.
const C30 = 0.866;
const M = CLARO
  ? { carton: '#f4f3ee', carton2: '#e3e2db', carton3: '#cfcec6', linea: 'rgba(10,10,11,.32)', cabeza: '#efeee8', cabeza2: '#d9d8d0', cabeza3: '#c4c3bb', piernas: '#3a3a3f', vidrio: 'rgba(10,10,11,.05)', vidrioL: 'rgba(10,10,11,.28)', sombra: 'rgba(10,10,11,.08)', texto: '#0a0a0b', texto2: '#5c5c63' }
  : { carton: '#2b2b2f', carton2: '#212124', carton3: '#18181a', linea: 'rgba(255,255,255,.14)', cabeza: '#d6d5cf', cabeza2: '#b5b4ad', cabeza3: '#94938d', piernas: '#0c0c0d', vidrio: 'rgba(255,255,255,.04)', vidrioL: 'rgba(255,255,255,.25)', sombra: 'rgba(0,0,0,.35)', texto: '#f4f4f2', texto2: '#8e8e94' };
const LIMA = '#9df626';
function tonos(hex, f) {
  const n = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  return `#${n.map((v) => Math.max(0, Math.min(255, Math.round(v * f))).toString(16).padStart(2, '0')).join('')}`;
}
function Iso(s, ox, oy, S30 = 0.36) {
  const P = (x, y, z) => [ox + (x - y) * C30 * s, oy + ((x + y) * S30 - z) * s];
  const poli = (pts, fill, extra = '') => `<polygon points="${pts.map((p) => P(...p).map((v) => v.toFixed(1)).join(',')).join(' ')}" fill="${fill}" stroke="${M.linea}" stroke-width="0.8" stroke-linejoin="round" ${extra}/>`;
  const caja = (x, y, z, w, d, h, [top, izq, der], extra = '') =>
    poli([[x, y + d, z], [x + w, y + d, z], [x + w, y + d, z + h], [x, y + d, z + h]], izq, extra) +
    poli([[x + w, y, z], [x + w, y + d, z], [x + w, y + d, z + h], [x + w, y, z + h]], der, extra) +
    poli([[x, y, z + h], [x + w, y, z + h], [x + w, y + d, z + h], [x, y + d, z + h]], top, extra);
  return { P, poli, caja, s };
}
const tri = (hex) => [tonos(hex, 1.08), tonos(hex, 0.86), tonos(hex, 0.66)];

/** Un personaje de maqueta parado en (x, y, z) mirando hacia adelante (+y). det = detalles del uniforme. */
function figura(I, a, x, y, z, det = false) {
  const p = a.piso;
  const t = tri(p.tono);
  const w = 0.42, d = 0.28;
  let g = '';
  g += I.poli([[x - 0.05, y - 0.05, z], [x + w + 0.1, y - 0.05, z], [x + w + 0.1, y + d + 0.12, z], [x - 0.05, y + d + 0.12, z]], M.sombra, 'stroke="none"');
  g += I.caja(x + 0.08, y + 0.07, z, 0.11, 0.14, 0.4, [M.piernas, M.piernas, M.piernas]);
  g += I.caja(x + 0.23, y + 0.07, z, 0.11, 0.14, 0.4, [M.piernas, M.piernas, M.piernas]);
  g += I.caja(x - 0.09, y + 0.07, z + 0.4, 0.09, 0.15, 0.4, [tonos(p.tono, 0.95), tonos(p.tono, 0.78), tonos(p.tono, 0.6)]);
  g += I.caja(x, y, z + 0.36, w, d, 0.46, t);
  g += I.caja(x + w, y + 0.07, z + 0.4, 0.09, 0.15, 0.4, [tonos(p.tono, 0.95), tonos(p.tono, 0.78), tonos(p.tono, 0.6)]);
  // detalles del uniforme, sobre la cara de adelante (y + d)
  const cara = (u0, v0, u1, v1, c) => I.poli([[x + u0, y + d, z + v0], [x + u1, y + d, z + v0], [x + u1, y + d, z + v1], [x + u0, y + d, z + v1]], c, 'stroke="none"');
  const ropa = {
    saco: () => cara(0.17, 0.5, 0.25, 0.82, M.cabeza) + cara(0.2, 0.4, 0.22, 0.8, tonos(p.tono, 0.5)),
    camisa: () => cara(0.06, 0.4, 0.36, 0.72, tonos(p.tono, 0.62)) + cara(0.18, 0.72, 0.24, 0.82, M.cabeza),
    polo: () => cara(0.1, 0.74, 0.32, 0.82, tonos(p.tono, 1.35)) + cara(0.2, 0.62, 0.22, 0.74, tonos(p.tono, 0.55)),
    buzo: () => cara(0.12, 0.42, 0.3, 0.54, tonos(p.tono, 0.66)) + I.caja(x + 0.06, y - 0.1, z + 0.72, w - 0.12, 0.12, 0.14, tri(tonos(p.tono, 0.8))),
    chaleco: () => cara(0.04, 0.4, 0.14, 0.8, tonos(p.tono, 0.6)) + cara(0.28, 0.4, 0.38, 0.8, tonos(p.tono, 0.6)) + cara(0.05, 0.5, 0.13, 0.58, tonos(p.tono, 1.3)) + cara(0.29, 0.5, 0.37, 0.58, tonos(p.tono, 1.3)),
    delantal: () => cara(0.08, 0.36, 0.34, 0.74, M.cabeza2) + cara(0.14, 0.48, 0.28, 0.56, tonos(p.tono, 0.9)),
    chaqueta: () => cara(0.205, 0.38, 0.215, 0.82, M.cabeza) + cara(0.04, 0.6, 0.14, 0.66, LIMA),
  };
  if (det) g += ropa[p.ropa]();
  // cabeza de maqueta (sin cara)
  g += I.caja(x + 0.12, y + 0.06, z + 0.86, 0.18, 0.16, 0.06, [M.cabeza2, M.cabeza3, M.cabeza3]) + I.caja(x + 0.11, y + 0.04, z + 0.92, 0.2, 0.18, 0.2, [M.cabeza, M.cabeza2, M.cabeza3]) + I.caja(x + 0.115, y + 0.045, z + 1.08, 0.19, 0.17, 0.07, [tonos(a.pelo, CLARO ? 1.6 : 1.9), tonos(a.pelo, CLARO ? 1.3 : 1.6), tonos(a.pelo, CLARO ? 1.1 : 1.3)]);
  if (p.ropa === 'saco') g += I.caja(x + 0.03, y + 0.1, z + 0.98, 0.04, 0.08, 0.1, [LIMA, LIMA, tonos(LIMA, 0.7)]) + I.caja(x + 0.09, y + 0.08, z + 1.16, 0.24, 0.04, 0.03, [M.piernas, M.piernas, M.piernas]);
  // la herramienta, en lima, en la mano derecha
  if (det) {
    const [hx, hy] = I.P(x + w + 0.1, y + 0.24, z + 0.42);
    g += herramienta(a.herr, hx - I.s * 0.04, hy - I.s * 0.12, I.s * 0.24, LIMA, 'bloque', Math.max(0.6, I.s / 120));
  } else g += I.caja(x + w + 0.02, y + d - 0.12, z + 0.38, 0.1, 0.14, 0.16, [LIMA, tonos(LIMA, 0.8), tonos(LIMA, 0.62)]);
  return g;
}

/** Un piso: losa, muros del fondo con ventanas, escritorios y sus agentes. */
function nivel(I, p, z, W, D, H, cerca = false) {
  const tono = p ? p.tono : '#7a7a7f';
  let g = '';
  // losa
  g += I.caja(0, 0, z - 0.28, W, D, 0.28, [M.carton, tonos(tono, CLARO ? 0.95 : 0.55), tonos(tono, CLARO ? 0.78 : 0.42)]);
  // muros del fondo
  g += I.poli([[0, 0, z], [W, 0, z], [W, 0, z + H], [0, 0, z + H]], M.carton2);
  g += I.poli([[0, 0, z], [0, D, z], [0, D, z + H], [0, 0, z + H]], M.carton3);
  // franja del tono del piso en el muro
  g += I.poli([[0, 0, z + H - 0.22], [W, 0, z + H - 0.22], [W, 0, z + H], [0, 0, z + H]], tonos(tono, CLARO ? 1 : 0.8), 'stroke="none"');
  g += I.poli([[0, 0, z + H - 0.22], [0, D, z + H - 0.22], [0, D, z + H], [0, 0, z + H]], tonos(tono, CLARO ? 0.84 : 0.62), 'stroke="none"');
  // ventanas en el muro izquierdo
  const luz = p && trabajan(p) > 0;
  for (let i = 0; i < 3; i++) {
    const y0 = 0.45 + i * 1.15;
    g += I.poli([[0, y0, z + 0.7], [0, y0 + 0.8, z + 0.7], [0, y0 + 0.8, z + H - 0.45], [0, y0, z + H - 0.45]], luz ? tonos(tono, CLARO ? 1.25 : 0.9) : M.carton2, `stroke="none" ${luz ? 'class="ventana"' : ''}`);
  }
  if (!p) return g;
  const n = p.agentes.length;
  if (p.id === 'coordinacion') {
    g += I.caja(3.6, 0.15, z, 2.8, 0.12, 1.3, [M.carton3, tonos(tono, 0.75), tonos(tono, 0.55)]);
    g += I.poli([[3.75, 0.27, z + 0.25], [6.25, 0.27, z + 0.25], [6.25, 0.27, z + 1.2], [3.75, 0.27, z + 1.2]], CLARO ? '#0a0a0b' : '#0a0a0b');
    g += I.poli([[3.95, 0.27, z + 0.45], [4.6, 0.27, z + 0.45], [4.6, 0.27, z + 1.0], [3.95, 0.27, z + 1.0]], LIMA, 'stroke="none" class="ventana"');
    g += I.caja(3.2, 1.0, z, 3.6, 1.2, 0.42, [M.carton, M.carton2, M.carton3]);
    g += `<g class="anda">${figura(I, p.agentes[0], 4.8, 2.6, z, cerca)}</g>`;
    return g;
  }
  const paso = (W - 1) / n;
  p.agentes.forEach((a, i) => {
    const x = 0.6 + i * paso;
    const activo = a.estado === 'trabajando' || a.estado === 'revisando';
    g += I.caja(x, 0.35, z, paso * 0.78, 0.75, 0.42, [M.carton, M.carton2, M.carton3]);
    // monitor
    g += I.caja(x + paso * 0.2, 0.45, z + 0.42, paso * 0.38, 0.06, 0.32, [M.carton3, '#0a0a0b', M.carton3]);
    if (activo) g += I.poli([[x + paso * 0.24, 0.51, z + 0.47], [x + paso * 0.54, 0.51, z + 0.47], [x + paso * 0.54, 0.51, z + 0.7], [x + paso * 0.24, 0.51, z + 0.7]], a.estado === 'revisando' ? '#e9e9e3' : LIMA, 'stroke="none" class="ventana"');
    const fy = activo ? 1.95 : 1.85;
    const fig = figura(I, a, x + paso * 0.18, fy, z, cerca);
    g += activo ? `<g class="anda" style="animation-delay:${-i * 0.7}s">${fig}</g>` : `<g ${a.estado === 'libre' ? 'opacity=".55"' : ''}>${fig}</g>`;
    if (activo || a.estado === 'necesita') {
      const [px, py] = I.P(x + paso * 0.39, fy + 0.14, z + 1.38);
      g += `<circle cx="${px}" cy="${py}" r="${Math.max(2.6, I.s * 0.05)}" fill="${a.estado === 'necesita' ? '#f5c451' : LIMA}"><animate attributeName="r" values="${Math.max(2.6, I.s * 0.05)};${Math.max(4, I.s * 0.08)};${Math.max(2.6, I.s * 0.05)}" dur="1.6s" repeatCount="indefinite"/></circle>`;
    }
    if (cerca) {
      const [tx, ty] = I.P(x + paso * 0.39, fy + 0.6, z);
      g += `<g font-family="Geist" text-anchor="middle"><rect x="${tx - 46}" y="${ty + 30}" width="92" height="34" fill="${CLARO ? '#ffffff' : '#131315'}" stroke="${M.linea}"/><text x="${tx}" y="${ty + 44}" font-size="12" font-weight="600" fill="${M.texto}">${a.nombre}</text><text x="${tx}" y="${ty + 57}" font-size="10" fill="${M.texto2}">${ESTACIONES_VIDEO[i] || a.rol}</text></g>`;
    }
  });
  if (p.pronto) {
    // cinta de obra
    const [a1, a2] = [I.P(0, D, z + 0.9), I.P(W, D, z + 0.9)];
    g += `<line x1="${a1[0]}" y1="${a1[1]}" x2="${a2[0]}" y2="${a2[1]}" stroke="${CLARO ? '#a86b00' : '#f5c451'}" stroke-width="${I.s * 0.14}" stroke-dasharray="${I.s * 0.3} ${I.s * 0.3}" opacity=".9"/>`;
  }
  return g;
}

function lobby(I, z, W, D, H) {
  let g = nivel(I, null, z, W, D, H);
  g += I.caja(3.4, 1.0, z, 3.2, 0.9, 0.55, [M.carton, M.carton2, M.carton3]);
  g += I.caja(3.4, 1.0, z + 0.55, 3.2, 0.9, 0.05, [LIMA, tonos(LIMA, 0.8), tonos(LIMA, 0.62)]);
  // puerta en el muro izquierdo
  g += I.poli([[0, 2.4, z], [0, 3.5, z], [0, 3.5, z + 1.5], [0, 2.4, z + 1.5]], '#0a0a0b');
  // encargos que entran
  [[7.2, 2.9], [8.3, 2.2]].forEach(([x, y], i) => { g += `<g class="${i ? '' : 'entra'}">${I.caja(x, y, z, 0.7, 0.5, 0.42, [LIMA, tonos(LIMA, 0.82), tonos(LIMA, 0.64)])}</g>`; });
  return g;
}

function torreSVG(I, W, D, FH, H, etiquetas = true) {
  let g = '';
  const niveles = [LOBBY, ...[...PISOS].reverse()];
  const lbl = [];
  niveles.forEach((p, i) => {
    const z = i * FH;
    g += p.id === 'lobby' ? lobby(I, z, W, D, H) : nivel(I, p, z, W, D, H);
    if (etiquetas) {
      const [lx, ly] = I.P(0, D, z + H * 0.45);
      lbl.push([lx, ly, p]);
    }
  });
  // techo
  const zt = niveles.length * FH;
  g += I.caja(0, 0, zt - 0.28, W, D, 0.28, [M.carton, M.carton2, M.carton3]);
  g += I.caja(0.5, 0.4, zt, 3.2, 0.5, 1.0, [M.carton3, '#0a0a0b', '#0a0a0b']);
  const [kx, ky] = I.P(0.9, 0.9, zt + 0.25);
  g += `<text x="${kx}" y="${ky}" transform="rotate(30 ${kx} ${ky}) skewX(30)" font-family="Bricolage Grotesque" font-weight="800" font-size="${I.s * 0.6}" fill="${LIMA}" style="transform-box:fill-box">KADS</text>`;
  g += I.caja(8.6, 1.0, zt, 0.08, 0.08, 1.8, [M.linea, M.carton3, M.carton3]);
  g += `<circle cx="${I.P(8.64, 1.04, zt + 1.9)[0]}" cy="${I.P(8.64, 1.04, zt + 1.9)[1]}" r="3" fill="${LIMA}" class="ventana"/>`;
  // ascensor: columna de vidrio pegada a la derecha
  const ex = W, ey = 0.2, ew = 1.5, ed = 1.5, eh = zt + 0.2;
  g += I.poli([[ex, ey, 0], [ex + ew, ey, 0], [ex + ew, ey, eh], [ex, ey, eh]], M.vidrio, `stroke="${M.vidrioL}"`);
  g += I.poli([[ex + ew, ey, 0], [ex + ew, ey + ed, 0], [ex + ew, ey + ed, eh], [ex + ew, ey, eh]], M.vidrio, `stroke="${M.vidrioL}"`);
  const zc = 3 * FH + FH * 0.55;
  g += `<g class="ascensor">${I.caja(ex + 0.2, ey + 0.2, zc, 1.1, 1.1, 1.3, [M.carton, M.carton2, M.carton3])}${I.caja(ex + 0.45, ey + 0.5, zc + 0.1, 0.6, 0.5, 0.45, [LIMA, tonos(LIMA, 0.82), tonos(LIMA, 0.64)])}</g>`;
  g += I.poli([[ex, ey + ed, 0], [ex + ew, ey + ed, 0], [ex + ew, ey + ed, eh], [ex, ey + ed, eh]], M.vidrio, `stroke="${M.vidrioL}"`);
  const [cx, cy] = I.P(ex + ew, ey + ed, zc + 1.0);
  g += `<g font-family="Geist"><line x1="${cx}" y1="${cy}" x2="${cx + 40}" y2="${cy}" stroke="${LIMA}"/><rect x="${cx + 40}" y="${cy - 13}" width="150" height="26" fill="${LIMA}"/><text x="${cx + 48}" y="${cy + 4}" font-size="11.5" font-weight="600" fill="#0a0a0b">▲ Landing · Rodilla Plus</text></g>`;
  // etiquetas de cada piso a la izquierda
  const colX = Math.min(...lbl.map((l) => l[0])) - 60;
  lbl.forEach(([lx, ly, p]) => {
    const nT = p.agentes ? trabajan(p) : 0;
    const sub = p.id === 'lobby' ? 'Aquí entran tus encargos' : p.pronto ? 'En obra · pronto' : nT ? `${nT} de ${p.agentes.length} trabajando` : `${p.agentes.length} agentes`;
    g += `<g font-family="Geist"><line x1="${colX + 6}" y1="${ly}" x2="${lx - 6}" y2="${ly}" stroke="${M.linea}" stroke-dasharray="2 3"/>
      <text x="${colX}" y="${ly - 3}" text-anchor="end" font-size="13" font-weight="600" fill="${M.texto}"><tspan font-family="ui-monospace" font-size="10.5" fill="${M.texto2}">P${p.n}  </tspan>${p.nombre}</text>
      <text x="${colX}" y="${ly + 13}" text-anchor="end" font-size="11" fill="${nT ? (CLARO ? '#376e0b' : LIMA) : M.texto2}">${nT ? '● ' : ''}${sub}</text></g>`;
  });
  return g;
}

const ANIM_P1 = `<style>
.anda{animation:anda 3.2s ease-in-out infinite alternate}@keyframes anda{from{transform:translateX(-6px)}to{transform:translateX(6px)}}
.ventana{animation:luz 2.4s ease-in-out infinite alternate}@keyframes luz{from{opacity:.75}to{opacity:1}}
.ascensor{animation:sube 6s ease-in-out infinite alternate}@keyframes sube{from{transform:translateY(40px)}to{transform:translateY(-30px)}}
.entra{animation:entra 4s ease-in-out infinite}@keyframes entra{0%{transform:translate(30px,15px);opacity:0}30%,100%{transform:none;opacity:1}}
[data-captura] .anda,[data-captura] .ascensor,[data-captura] .entra,[data-captura] .ventana{animation:none}
</style>`;

const ESTILO = {
  nombre: '1 · Maqueta isométrica',
  torre() {
    const I = Iso(25.5, 430, 600);
    return `${ANIM_P1}<div style="flex:1;display:flex;gap:16px;padding:16px 20px;min-height:0">
      <section class="panel" style="flex:1;position:relative;overflow:hidden;background:radial-gradient(ellipse at 55% 40%,var(--cielo-2),var(--cielo-1))">
        <div style="position:absolute;left:16px;top:14px"><div class="etq">Oficina · maqueta</div><div class="t" style="font:700 22px 'Bricolage Grotesque'">Tu torre</div></div>
        <div style="position:absolute;right:14px;top:14px;display:flex;gap:6px"><button class="btn">${ico('girar')}Girar</button><button class="btn">Abrir pisos</button></div>
        <svg viewBox="0 0 860 790" width="100%" height="100%" preserveAspectRatio="xMidYMid meet">${torreSVG(I, 10, 4, 2.85, 2.35)}</svg>
        <div style="position:absolute;left:16px;bottom:14px;display:flex;gap:14px;font-size:12px;color:var(--texto-3)"><span><span class="vivo"></span> trabaja</span><span><span class="punto p-necesita"></span> te necesita</span><span><span class="tono" style="background:${LIMA}"></span> encargo</span><span>Toca un piso para entrar</span></div>
      </section>${panelTorre()}</div>`;
  },
  piso(p) {
    const I = Iso(60, 330, 150);
    return `${ANIM_P1}<div style="flex:1;display:flex;gap:16px;padding:16px 20px;min-height:0">
      <section style="flex:1;display:flex;flex-direction:column;gap:12px;min-width:0">
        <div class="panel" style="flex:1;position:relative;overflow:hidden;background:radial-gradient(ellipse at 50% 40%,var(--cielo-2),var(--cielo-1))">
          <div style="position:absolute;left:16px;top:14px;display:flex;gap:10px;align-items:center"><button class="btn">${ico('flecha')}Torre</button><div><div class="etq">P${p.n} · ${p.agentes.length} agentes · ${trabajan(p)} trabajando</div><div class="t" style="font:700 20px 'Bricolage Grotesque'">${p.nombre}</div></div></div>
          <div style="position:absolute;right:16px;top:14px;width:46px;display:flex;flex-direction:column;gap:2px">${[...PISOS].map((q) => `<div style="height:9px;background:${q.id === p.id ? q.tono : 'var(--superficie-3)'};outline:${q.id === p.id ? '1px solid var(--texto-1)' : 'none'}"></div>`).join('')}<div style="height:9px;background:var(--superficie-4)"></div></div>
          <svg viewBox="0 0 900 600" width="100%" height="100%" preserveAspectRatio="xMidYMid meet">${nivel(I, p, 0, 10, 4, 2.6, true)}</svg>
        </div>${estaciones(p)}</section>${panelChat(p)}</div>`;
  },
  personaje() {
    const a = piso('video').agentes[3];
    const I = Iso(330, 360, 640, 0.5);
    const elenco = [...PISOS].reverse().map((p) => {
      const ag = p.agentes.find((x) => x.estado === 'trabajando') || p.agentes[0];
      const J = Iso(70, 40, 108, 0.5);
      return `<div style="text-align:center"><svg viewBox="0 0 100 120" width="48" height="60">${figura(J, ag, 0, 0, 0, true)}</svg><div style="font-size:10.5px;color:var(--texto-3)">${ag.nombre}</div></div>`;
    }).join('');
    return `${ANIM_P1}<div style="flex:1;display:flex;gap:16px;padding:16px 20px;min-height:0">
      <section class="panel" style="flex:1;position:relative;overflow:hidden;background:radial-gradient(ellipse at 50% 45%,var(--cielo-2),var(--cielo-1))">
        <svg viewBox="0 0 800 780" width="100%" height="100%" preserveAspectRatio="xMidYMid meet">
          ${I.caja(-0.35, -0.35, -0.12, 1.15, 1.0, 0.12, [M.carton, M.carton2, M.carton3])}
          ${figura(I, a, 0, 0, 0, true)}
          ${(() => { const [x, y] = I.P(0.8, 0.65, -0.06); return `<text x="${x - 160}" y="${y + 70}" font-family="ui-monospace" font-size="13" fill="${M.texto2}">ESCALA 1:20 · ${a.nombre.toUpperCase()} · P${a.piso.n}</text>`; })()}
        </svg></section>
      ${fichaPersonaje(a, `<div style="display:grid;grid-template-columns:repeat(7,1fr);gap:4px">${elenco}</div>`)}</div>`;
  },
};
montar(ESTILO);
