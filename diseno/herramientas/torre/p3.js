// Propuesta 3 · «Líneas»: una torre esbelta dibujada con líneas finas, como un directorio de edificio, y personajes
// planos de formas simples (círculo, trapecio y trazos), con el uniforme del piso en color plano y la herramienta en lima.
const LIMA3 = '#9df626';
const L = CLARO
  ? { linea: '#0a0a0b', fina: 'rgba(10,10,11,.22)', papel: '#fafaf7', relleno: '#ffffff', pantalon: '#2b2b30', texto: '#0a0a0b', texto2: '#5c5c63', vivo: '#376e0b' }
  : { linea: '#f4f4f2', fina: 'rgba(255,255,255,.16)', papel: '#0a0a0b', relleno: '#0e0e10', pantalon: '#3a3a40', texto: '#f4f4f2', texto2: '#8e8e94', vivo: LIMA3 };
const osc = (h, t) => {
  const n = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  return `#${n.map((v) => Math.round(v * (1 - t)).toString(16).padStart(2, '0')).join('')}`;
};

/** Personaje plano. (x, y) = pies; t = alto. */
function persona3(a, x, y, t, det = true) {
  const p = a.piso;
  const k = t / 100;
  const sw = t < 150 ? 1.1 / k : Math.max(1.4, 2.2 / k); // trazo en unidades del personaje
  const ln = `stroke="${L.linea}" stroke-width="${sw}" stroke-linejoin="round" stroke-linecap="round"`;
  const ropa = p.tono, ropaO = osc(p.tono, 0.3);
  let g = '';
  if (a.g === 'm') g += `<path d="M-17 -82 Q-19 -56 -12 -54 H12 Q19 -56 17 -82 Z" fill="${a.pelo}" ${ln}/>`;
  if (p.ropa === 'buzo') g += `<path d="M-15 -66 L-12 -56 H12 L15 -66 Q0 -58 -15 -66 Z" fill="${ropaO}" ${ln}/>`;
  // piernas
  g += `<path d="M-7 -24 V-1 M7 -24 V-1" stroke="${L.pantalon}" stroke-width="7" stroke-linecap="square"/><path d="M-11 -1 H-3 M3 -1 H11" stroke="${L.linea}" stroke-width="3.5" stroke-linecap="square"/>`;
  // brazos
  g += `<path d="M-16 -58 L-23 -32" stroke="${ropaO}" stroke-width="6" stroke-linecap="round"/><path d="M16 -58 L23 -34" stroke="${ropaO}" stroke-width="6" stroke-linecap="round"/>`;
  // cuerpo: trapecio
  g += `<path d="M-15 -62 H15 L19 -22 H-19 Z" fill="${ropa}" ${ln}/>`;
  const d = {
    saco: `<path d="M-6 -62 L0 -46 L6 -62" fill="${L.relleno}" ${ln}/><path d="M0 -46 V-22" ${ln}/>`,
    camisa: `<path d="M-12 -60 L-4 -46 V-22 M12 -60 L4 -46 V-22" fill="none" ${ln}/><path d="M-4 -62 L0 -56 L4 -62" fill="${L.relleno}" ${ln}/>`,
    polo: `<path d="M-9 -62 L0 -55 L9 -62" fill="${L.relleno}" ${ln}/><path d="M0 -55 V-47" ${ln}/>`,
    buzo: `<path d="M-9 -38 H9 V-30 H-9 Z" fill="${ropaO}" ${ln}/><path d="M-3 -60 V-52 M3 -60 V-52" ${ln}/>`,
    chaleco: `<path d="M-6 -62 V-22 M6 -62 V-22" ${ln}/><rect x="-15" y="-44" width="7" height="6" fill="${ropaO}" ${ln}/><rect x="8" y="-44" width="7" height="6" fill="${ropaO}" ${ln}/>`,
    delantal: `<path d="M-11 -54 H11 L13 -22 H-13 Z" fill="${L.relleno}" ${ln}/><path d="M-11 -54 L-6 -62 M11 -54 L6 -62" ${ln}/>`,
    chaqueta: `<path d="M0 -62 V-22" ${ln}/><rect x="-14" y="-52" width="8" height="5" fill="${LIMA3}" ${ln}/>`,
  };
  g += d[p.ropa] || '';
  // cabeza
  g += `<rect x="-4" y="-68" width="8" height="7" fill="${a.piel}" ${ln}/>`;
  g += `<ellipse cx="0" cy="-81" rx="14" ry="17" fill="${a.piel}" ${ln}/>`;
  g += `<path d="M-7 -80 H-3 M3 -80 H7" stroke="#0a0a0b" stroke-width="2" stroke-linecap="round"/><path d="M-4 -73.5 Q0 -70.5 4 -73.5" stroke="#0a0a0b" stroke-width="1.6" fill="none" stroke-linecap="round"/>`;
  g += a.g === 'm'
    ? `<path d="M-17 -80 Q-17 -98 0 -97 Q17 -98 17 -80 Q10 -90 -4 -89 Q-12 -88 -17 -80 Z" fill="${a.pelo}" ${ln}/>`
    : `<path d="M-16 -82 Q-15 -98 0 -97 Q15 -97 16 -84 L10 -88 L-2 -88 L-12 -86 Z" fill="${a.pelo}" ${ln}/>`;
  if (p.ropa === 'saco') g += `<path d="M-17 -82 Q-17 -101 0 -101 Q17 -101 17 -82" fill="none" ${ln}/><path d="M17 -80 Q16 -70 8 -70" fill="none" ${ln}/><rect x="15" y="-86" width="5" height="8" fill="${L.linea}"/><circle cx="7" cy="-70" r="2.2" fill="${LIMA3}" ${ln}/>`;
  if (det) g += herramienta(a.herr, 18, -46, 24, LIMA3, 'bloque', 1.4);
  return `<g transform="translate(${x} ${y}) scale(${k})">${g}</g>`;
}

/** Un piso de la torre de líneas. */
function piso3(p, x, y, w, h, cerca = false) {
  const tono = (p && p.tono) || '#7a7a7f';
  let g = `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${L.relleno}" stroke="${L.linea}" stroke-width="1.5"/>`;
  g += `<rect x="${x}" y="${y}" width="${cerca ? 10 : 6}" height="${h}" fill="${tono}"/>`;
  // parteluces de la fachada (finos)
  const nm = cerca ? 10 : 7;
  for (let i = 1; i < nm; i++) g += `<line x1="${x + (w / nm) * i}" y1="${y + 1}" x2="${x + (w / nm) * i}" y2="${y + h * 0.42}" stroke="${L.fina}"/>`;
  g += `<line x1="${x}" y1="${y + h * 0.42}" x2="${x + w}" y2="${y + h * 0.42}" stroke="${L.fina}"/>`;
  if (!p || !p.agentes) return g;
  const f = cerca ? 2.0 : h / 120;
  const pies = y + h - 8 * (cerca ? 2 : 1);
  if (p.id === 'coordinacion') {
    const cx = x + w / 2;
    g += `<rect x="${cx + 10 * f}" y="${pies - 64 * f}" width="${70 * f}" height="${34 * f}" fill="none" stroke="${L.linea}" stroke-width="1.5"/><rect x="${cx + 15 * f}" y="${pies - 59 * f}" width="${22 * f}" height="${24 * f}" fill="${LIMA3}" class="ventana3"/>`;
    g += `<line x1="${cx - 60 * f}" y1="${pies - 26 * f}" x2="${cx + 90 * f}" y2="${pies - 26 * f}" stroke="${L.linea}" stroke-width="1.5"/>`;
    g += `<g class="anda3">${persona3(p.agentes[0], cx - 30 * f, pies, 66 * f, cerca)}</g><circle cx="${cx - 30 * f}" cy="${pies - 76 * f}" r="${3 * f}" fill="${L.vivo}"/>`;
    return g;
  }
  const n = p.agentes.length;
  const paso = w / n;
  p.agentes.forEach((a, i) => {
    const ax = x + paso * (i + 0.5) + 4 - (cerca ? 6 : 0);
    const activo = a.estado === 'trabajando' || a.estado === 'revisando';
    // mesa de líneas y pantalla
    const mx = ax + 2 * f;
    g += `<rect x="${mx}" y="${pies - 50 * f}" width="${30 * f}" height="${20 * f}" fill="${activo ? (a.estado === 'revisando' ? '#e9e9e3' : LIMA3) : 'none'}" stroke="${L.linea}" stroke-width="1.3" ${activo ? 'class="ventana3"' : ''}/>`;
    g += `<path d="M${mx + 15 * f} ${pies - 30 * f} V${pies - 24 * f} M${mx - 8 * f} ${pies - 24 * f} H${mx + 38 * f} M${mx - 6 * f} ${pies - 24 * f} V${pies} M${mx + 36 * f} ${pies - 24 * f} V${pies}" stroke="${L.linea}" stroke-width="1.3" fill="none"/>`;
    const per = persona3(a, ax - 14 * f, pies, 62 * f, cerca);
    g += activo ? `<g class="anda3" style="animation-delay:${-i * 0.6}s">${per}</g>` : `<g ${p.pronto ? 'opacity=".35"' : ''}>${per}</g>`;
    if (activo || a.estado === 'necesita') g += `<circle cx="${ax - 14 * f}" cy="${pies - 72 * f}" r="${2.6 * f}" fill="${a.estado === 'necesita' ? '#f5c451' : L.vivo}" ${a.estado === 'necesita' ? `stroke="${L.linea}"` : ''}/>`;
    if (cerca) g += `<g font-family="Geist"><text x="${ax - 14 * f}" y="${y + h + 26}" text-anchor="middle" font-size="14" font-weight="600" fill="${L.texto}">${a.nombre}</text><text x="${ax - 14 * f}" y="${y + h + 42}" text-anchor="middle" font-size="11.5" fill="${L.texto2}">${a.rol}</text></g>`;
  });
  if (p.pronto) g += `<line x1="${x}" y1="${y + h}" x2="${x + w}" y2="${y}" stroke="${L.fina}"/><line x1="${x}" y1="${y}" x2="${x + w}" y2="${y + h}" stroke="${L.fina}"/>`;
  return g;
}

function torre3() {
  const X = 60, W = 420, H = 84, Y0 = 92;
  const niveles = [...PISOS, LOBBY];
  let g = '';
  // corona y antena
  g += `<path d="M${X} ${Y0} L${X + W * 0.25} ${Y0 - 40} H${X + W} V${Y0}" fill="none" stroke="${L.linea}" stroke-width="1.5"/><line x1="${X + W - 40}" y1="${Y0 - 40}" x2="${X + W - 40}" y2="${Y0 - 76}" stroke="${L.linea}" stroke-width="1.5"/><circle cx="${X + W - 40}" cy="${Y0 - 79}" r="3.5" fill="${LIMA3}" class="ventana3"/>`;
  g += `<text x="${X + W * 0.3}" y="${Y0 - 12}" font-family="Bricolage Grotesque" font-weight="800" font-size="20" letter-spacing="6" fill="${L.texto}">KADS</text>`;
  niveles.forEach((p, i) => {
    const y = Y0 + i * H;
    g += piso3(p, X, y, W, H);
    // directorio a la derecha
    const nT = p.agentes ? trabajan(p) : 0;
    const ly = y + H / 2;
    g += `<line x1="${X + W + 186}" y1="${ly}" x2="${X + W + 206}" y2="${ly}" stroke="${L.fina}"/>`;
    g += `<g font-family="Geist"><text x="${X + W + 214}" y="${ly - 6}" font-family="Bricolage Grotesque" font-size="19" font-weight="650" fill="${L.texto}"><tspan font-family="Geist Mono" font-size="12" fill="${L.texto2}">P${p.n}  </tspan>${p.nombre}</text>
      <text x="${X + W + 214 + 32}" y="${ly + 14}" font-size="12" fill="${nT ? L.vivo : L.texto2}">${p.id === 'lobby' ? 'Aquí entran tus encargos · 1 nuevo' : p.pronto ? 'En obra · pronto' : `${p.agentes.map((a) => a.nombre).slice(0, 3).join(', ')}${p.agentes.length > 3 ? ` y ${p.agentes.length - 3} más` : ''}${nT ? ` · ${nT} trabajando` : ''}`}</text></g>`;
  });
  const alto = niveles.length * H;
  // ascensor: dos líneas y un cuadro lima
  const EX = X + W + 14;
  g += `<line x1="${EX}" y1="${Y0}" x2="${EX}" y2="${Y0 + alto}" stroke="${L.linea}" stroke-width="1.5"/><line x1="${EX + 24}" y1="${Y0}" x2="${EX + 24}" y2="${Y0 + alto}" stroke="${L.linea}" stroke-width="1.5"/>`;
  for (let i = 0; i <= niveles.length; i++) g += `<line x1="${EX}" y1="${Y0 + i * H}" x2="${EX + 24}" y2="${Y0 + i * H}" stroke="${L.fina}"/>`;
  const yc = Y0 + 3 * H + 40;
  g += `<path d="M${EX + 12} ${Y0 + 4 * H + 40} V${Y0 + 3 * H + 20}" stroke="${LIMA3}" stroke-width="2" stroke-dasharray="3 4"/>`;
  g += `<g class="ascensor3"><rect x="${EX + 2}" y="${yc}" width="20" height="26" fill="${LIMA3}" stroke="${L.linea}" stroke-width="1.5"/><path d="M${EX + 12} ${yc + 8} l-5 7 h10 z" fill="#0a0a0b"/></g>`;
  g += `<g font-family="Geist"><line x1="${EX + 22}" y1="${yc + 13}" x2="${EX + 34}" y2="${yc + 13}" stroke="${L.linea}" stroke-width="1.5"/><rect x="${EX + 34}" y="${yc - 2}" width="140" height="30" fill="${LIMA3}" stroke="${L.linea}" stroke-width="1.5"/><text x="${EX + 42}" y="${yc + 17}" font-size="11.5" font-weight="700" fill="#0a0a0b">▲ Landing · P3 → P4</text></g>`;
  // lobby: puerta y encargos
  const yl = Y0 + 7 * H;
  g += `<rect x="${X + 30}" y="${yl + 22}" width="44" height="${H - 22}" fill="none" stroke="${L.linea}" stroke-width="1.5"/><line x1="${X + 52}" y1="${yl + 22}" x2="${X + 52}" y2="${yl + H}" stroke="${L.linea}" stroke-width="1.5"/>`;
  g += `<g class="entra3"><rect x="${X + 100}" y="${yl + 52}" width="30" height="20" fill="${LIMA3}" stroke="${L.linea}" stroke-width="1.5"/><rect x="${X + 140}" y="${yl + 56}" width="22" height="16" fill="none" stroke="${L.linea}" stroke-width="1.5" stroke-dasharray="3 3"/></g>`;
  g += `<path d="M${X + 200} ${yl + 46} H${X + 360} M${X + 210} ${yl + 46} V${yl + H} M${X + 350} ${yl + 46} V${yl + H}" stroke="${L.linea}" stroke-width="1.5" fill="none"/>`;
  g += `<line x1="${X - 40}" y1="${Y0 + alto}" x2="${X + W + 60}" y2="${Y0 + alto}" stroke="${L.linea}" stroke-width="3"/>`;
  return g;
}

const ANIM_P3 = `<style>
.anda3{animation:anda3 3s steps(6) infinite alternate}@keyframes anda3{from{transform:translateX(-6px)}to{transform:translateX(6px)}}
.ventana3{animation:luz3 1.8s steps(2) infinite}@keyframes luz3{from{opacity:.75}to{opacity:1}}
.ascensor3{animation:sube3 5s ease-in-out infinite alternate}@keyframes sube3{from{transform:translateY(30px)}to{transform:translateY(-30px)}}
.entra3{animation:entra3 4s ease-in-out infinite}@keyframes entra3{0%{transform:translateX(-50px);opacity:0}30%,100%{transform:none;opacity:1}}
[data-captura] .anda3,[data-captura] .ascensor3,[data-captura] .entra3,[data-captura] .ventana3{animation:none}
</style>`;

const ESTILO = {
  nombre: '3 · Torre de líneas',
  torre() {
    return `${ANIM_P3}<div style="flex:1;display:flex;gap:16px;padding:16px 20px;min-height:0">
      <section class="panel" style="flex:1;position:relative;overflow:hidden;background:var(--fondo-1)">
        <div style="position:absolute;left:16px;top:14px"><div class="etq">Oficina · directorio</div><div class="t" style="font:700 22px 'Bricolage Grotesque'">Tu torre</div></div>
        <svg viewBox="0 0 1000 820" width="100%" height="100%" preserveAspectRatio="xMidYMid meet">${torre3()}</svg>
        <div style="position:absolute;left:16px;bottom:14px;display:flex;gap:14px;font-size:12px;color:var(--texto-3)"><span><span class="vivo"></span> trabaja</span><span><span class="punto p-necesita"></span> te necesita</span><span><span class="tono" style="background:${LIMA3}"></span> encargo</span><span>Toca un piso para entrar</span></div>
      </section>${panelTorre()}</div>`;
  },
  piso(p) {
    return `${ANIM_P3}<div style="flex:1;display:flex;gap:16px;padding:16px 20px;min-height:0">
      <section style="flex:1;display:flex;flex-direction:column;gap:12px;min-width:0">
        <div class="panel" style="flex:1;position:relative;overflow:hidden;background:var(--fondo-1)">
          <div style="position:absolute;left:16px;top:14px;display:flex;gap:10px;align-items:center;z-index:2"><button class="btn">${ico('flecha')}Torre</button><div><div class="etq">P${p.n} · ${p.agentes.length} agentes · ${trabajan(p)} trabajando</div><div class="t" style="font:700 20px 'Bricolage Grotesque'">${p.nombre}</div></div></div>
          <svg viewBox="0 0 900 560" width="100%" height="100%" preserveAspectRatio="xMidYMid meet">${piso3(p, 20, 90, 860, 380, true)}</svg>
        </div>${estaciones(p)}</section>${panelChat(p)}</div>`;
  },
  personaje() {
    const a = piso('video').agentes[3];
    const elenco = [...PISOS].reverse().map((p) => {
      const ag = p.agentes.find((x) => x.estado === 'trabajando') || p.agentes[0];
      return `<div style="text-align:center"><svg viewBox="-34 -106 72 110" width="46" height="70">${persona3(ag, 0, 0, 100)}</svg><div style="font-size:10.5px;color:var(--texto-3)">${ag.nombre}</div></div>`;
    }).join('');
    // guías de construcción alrededor del personaje
    const cx = 380, base = 690, t = 560, k = t / 100;
    const guias = `<g stroke="${L.fina}" fill="none" stroke-dasharray="4 5">
      <circle cx="${cx}" cy="${base - 80 * k}" r="${16 * k}"/><line x1="120" y1="${base - 62 * k}" x2="640" y2="${base - 62 * k}"/><line x1="120" y1="${base - 22 * k}" x2="640" y2="${base - 22 * k}"/><line x1="${cx}" y1="70" x2="${cx}" y2="${base + 20}"/></g>
      <g font-family="Geist Mono" font-size="12" fill="${L.texto2}"><text x="124" y="${base - 62 * k - 8}">hombros</text><text x="124" y="${base - 22 * k - 8}">cadera</text><text x="${cx + 8}" y="86">eje</text><text x="124" y="${base + 40}">5 formas · 1 color de piso · 1 herramienta lima</text></g>`;
    return `${ANIM_P3}<div style="flex:1;display:flex;gap:16px;padding:16px 20px;min-height:0">
      <section class="panel" style="flex:1;position:relative;overflow:hidden;background:var(--fondo-1)">
        <svg viewBox="0 0 760 780" width="100%" height="100%" preserveAspectRatio="xMidYMid meet">${guias}
          <line x1="90" y1="${base}" x2="670" y2="${base}" stroke="${L.linea}" stroke-width="2"/>${persona3(a, cx, base, t)}</svg></section>
      ${fichaPersonaje(a, `<div style="display:grid;grid-template-columns:repeat(7,1fr);gap:4px">${elenco}</div>`)}</div>`;
  },
};
montar(ESTILO);
