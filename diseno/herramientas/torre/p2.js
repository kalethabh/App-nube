// Propuesta 2 · «Corte»: el edificio cortado de frente, como un plano de arquitectura (losas y muros cortados en negro),
// y personajes redondeados con volumen: cabeza grande, piel y pelo propios, el uniforme del piso y su herramienta.
const LIMA2 = '#9df626';
const K = CLARO
  ? { corte: '#0a0a0b', muro: '#f1f0ea', muro2: '#e6e5de', suelo: '#d9d8d0', suelo2: '#cbcac2', linea: 'rgba(10,10,11,.18)', pantalon: '#2f3036', zapato: '#141416', mueble: '#ffffff', mueble2: '#dcdbd4', pantalla: '#0a0a0b', texto: '#0a0a0b', texto2: '#5c5c63', ojo: '#141416', cielo: '#e9e9e3' }
  : { corte: '#000000', muro: '#18181b', muro2: '#141417', suelo: '#26262a', suelo2: '#1d1d20', linea: 'rgba(255,255,255,.08)', pantalon: '#2c2d33', zapato: '#0d0d0e', mueble: '#2e2e33', mueble2: '#232327', pantalla: '#050505', texto: '#f4f4f2', texto2: '#8e8e94', ojo: '#141416', cielo: '#0b0b0c' };
function mez(a, b, t) {
  const n = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const [x, y] = [n(a), n(b)];
  return `#${x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, '0')).join('')}`;
}
const DEFS2 = `<defs>
  <radialGradient id="brillo" cx="35%" cy="28%" r="75%"><stop offset="0" stop-color="#fff" stop-opacity=".5"/><stop offset=".55" stop-color="#fff" stop-opacity="0"/></radialGradient>
  <linearGradient id="sombra" x1="0" y1="0" x2="0" y2="1"><stop offset=".45" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".32"/></linearGradient>
  <radialGradient id="piso-sombra" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="#000" stop-opacity=".35"/><stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient>
  <pattern id="rayado" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="6" height="6" fill="${K.corte}"/><line x1="0" y1="0" x2="0" y2="6" stroke="${CLARO ? '#3a3a3f' : '#2a2a2e'}" stroke-width="2"/></pattern>
  <pattern id="obra" width="16" height="16" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="16" height="16" fill="#0a0a0b"/><rect width="8" height="16" fill="${CLARO ? '#d6a530' : '#f5c451'}"/></pattern>
</defs>`;
const vol = (forma) => `${forma.replace('/>', ' fill="url(#brillo)"/>')}${forma.replace('/>', ' fill="url(#sombra)"/>')}`;

/** Un personaje redondeado. (x, y) = sus pies; t = alto en px. */
function persona2(a, x, y, t, det = true) {
  const p = a.piso;
  const ropa = p.tono;
  const ropaO = mez(p.tono, '#000000', 0.32);
  const ropaC = mez(p.tono, '#ffffff', 0.35);
  const k = t / 100;
  const pelo = a.pelo, piel = a.piel;
  const larga = a.g === 'm';
  let g = `<ellipse cx="0" cy="0" rx="26" ry="5" fill="url(#piso-sombra)"/>`;
  // pelo de atrás (largo)
  if (larga) g += `<path d="M-23 -84 Q-26 -52 -16 -46 L16 -46 Q26 -52 23 -84 Z" fill="${pelo}"/>`;
  if (p.ropa === 'buzo') g += `<path d="M-20 -66 Q0 -50 20 -66 L18 -54 Q0 -44 -18 -54 Z" fill="${ropaO}"/>`;
  // piernas y zapatos
  g += `<rect x="-14" y="-26" width="11" height="24" rx="5" fill="${K.pantalon}"/><rect x="3" y="-26" width="11" height="24" rx="5" fill="${K.pantalon}"/>`;
  g += `<rect x="-16" y="-6" width="14" height="7" rx="3.5" fill="${K.zapato}"/><rect x="2" y="-6" width="14" height="7" rx="3.5" fill="${K.zapato}"/>`;
  // brazos
  g += `<rect x="-30" y="-58" width="11" height="30" rx="5.5" fill="${ropaO}"/><rect x="-29" y="-31" width="9" height="8" rx="2" fill="${piel}"/>`;
  // cuerpo
  const cuerpo = `<rect x="-21" y="-62" width="42" height="40" rx="15"/>`;
  g += cuerpo.replace('/>', ` fill="${ropa}"/>`);
  const det2 = {
    saco: `<path d="M-6 -62 L0 -44 L6 -62 Z" fill="#f4f4f2"/><path d="M-10 -61 L-1 -40 L-4 -61 Z M10 -61 L1 -40 L4 -61 Z" fill="${ropaO}"/><circle cx="0" cy="-34" r="1.6" fill="${ropaO}"/>`,
    camisa: `<path d="M-15 -58 L-6 -58 L-3 -26 L-15 -27 Z M15 -58 L6 -58 L3 -26 L15 -27 Z" fill="${ropaO}"/><path d="M-5 -62 L0 -54 L5 -62 Z" fill="#f4f4f2"/><circle cx="0" cy="-46" r="1.2" fill="${ropaC}"/><circle cx="0" cy="-38" r="1.2" fill="${ropaC}"/>`,
    polo: `<path d="M-11 -62 L0 -55 L11 -62 L9 -57 L0 -51 L-9 -57 Z" fill="${ropaC}"/><rect x="-1" y="-55" width="2" height="9" fill="${ropaO}"/>`,
    buzo: `<rect x="-11" y="-40" width="22" height="10" rx="3" fill="${ropaO}"/><path d="M-4 -60 V-50 M4 -60 V-50" stroke="${ropaC}" stroke-width="1.5" stroke-linecap="round"/>`,
    chaleco: `<path d="M-19 -56 L-7 -58 L-7 -24 L-19 -26 Z M19 -56 L7 -58 L7 -24 L19 -26 Z" fill="${ropaO}"/><rect x="-17" y="-46" width="8" height="7" fill="${ropa}"/><rect x="9" y="-46" width="8" height="7" fill="${ropa}"/>`,
    delantal: `<path d="M-13 -54 H13 V-24 Q0 -20 -13 -24 Z" fill="${CLARO ? '#f7f6f1' : '#d9d8d1'}"/><path d="M-9 -54 L-5 -62 M9 -54 L5 -62" stroke="${CLARO ? '#f7f6f1' : '#d9d8d1'}" stroke-width="2"/><rect x="-6" y="-42" width="12" height="7" fill="${ropa}" opacity=".7"/>`,
    chaqueta: `<rect x="-0.8" y="-61" width="1.6" height="37" fill="${ropaC}"/><rect x="-16" y="-52" width="9" height="6" fill="${LIMA2}"/><path d="M-9 -62 Q0 -56 9 -62" stroke="${ropaO}" stroke-width="3" fill="none"/>`,
  };
  g += det2[p.ropa] || '';
  g += vol(cuerpo);
  // cuello y cabeza
  g += `<rect x="-5" y="-66" width="10" height="7" fill="${mez(piel, '#000000', 0.15)}"/>`;
  g += `<ellipse cx="-21.5" cy="-84" rx="4" ry="5" fill="${mez(piel, '#000000', 0.08)}"/><ellipse cx="21.5" cy="-84" rx="4" ry="5" fill="${mez(piel, '#000000', 0.08)}"/>`;
  const cabeza = `<circle cx="0" cy="-86" r="22"/>`;
  g += cabeza.replace('/>', ` fill="${piel}"/>`);
  g += vol(cabeza);
  // cara: ojos, cejas, sonrisa
  g += `<ellipse cx="-7.5" cy="-85" rx="2.6" ry="3.4" fill="${K.ojo}"/><ellipse cx="7.5" cy="-85" rx="2.6" ry="3.4" fill="${K.ojo}"/>`;
  g += `<circle cx="-6.6" cy="-86.3" r=".9" fill="#fff"/><circle cx="8.4" cy="-86.3" r=".9" fill="#fff"/>`;
  g += `<path d="M-11 -92 Q-7.5 -94.5 -4 -92.5 M4 -92.5 Q7.5 -94.5 11 -92" stroke="${a.pelo}" stroke-width="1.8" fill="none" stroke-linecap="round"/><ellipse cx="0" cy="-80.5" rx="2" ry="1.4" fill="${mez(piel, '#000000', 0.2)}"/>`;
  g += `<path d="M-5 -75.5 Q0 -72 5 -75.5" stroke="${mez(piel, '#000000', 0.55)}" stroke-width="1.8" fill="none" stroke-linecap="round"/>`;
    // pelo de arriba
  const peinado = a.idx % 3;
  g += larga
    ? (peinado === 0 ? `<path d="M-23 -86 Q-24 -110 0 -109 Q24 -110 23 -86 Q14 -100 -2 -97 Q-14 -96 -23 -86 Z" fill="${pelo}"/>` : peinado === 1 ? `<path d="M-22 -88 Q-20 -108 0 -108 Q20 -108 22 -88 Q8 -100 -22 -88 Z" fill="${pelo}"/><circle cx="0" cy="-112" r="8" fill="${pelo}"/>` : `<path d="M-24 -84 Q-28 -112 0 -112 Q28 -112 24 -84 Q20 -98 6 -100 Q-12 -102 -24 -84 Z" fill="${pelo}"/><circle cx="-18" cy="-100" r="7" fill="${pelo}"/><circle cx="18" cy="-100" r="7" fill="${pelo}"/>`)
    : (peinado === 0 ? `<path d="M-22 -88 Q-22 -110 0 -109 Q21 -109 22 -90 Q16 -98 6 -97 Q-8 -99 -16 -94 Q-20 -92 -22 -88 Z" fill="${pelo}"/>` : peinado === 1 ? `<path d="M-21 -92 Q-18 -108 0 -108 Q18 -108 21 -92 L21 -96 Q10 -104 -21 -96 Z" fill="${pelo}"/>` : `<path d="M-22 -90 Q-24 -112 -2 -111 Q22 -112 22 -92 Q20 -100 10 -100 L-4 -96 Q-16 -100 -22 -90 Z" fill="${pelo}"/><path d="M-12 -72 Q0 -64 12 -72 Q12 -66 0 -62 Q-12 -66 -12 -72 Z" fill="${pelo}"/>`);
  g += `<path d="M-18 -100 Q-8 -106 4 -104" stroke="#fff" stroke-opacity=".14" stroke-width="3" fill="none" stroke-linecap="round"/>`;
  if (p.ropa === 'saco') g += `<path d="M-23 -88 Q-24 -114 0 -113 Q24 -114 23 -88" stroke="#141416" stroke-width="3" fill="none"/><rect x="20" y="-92" width="6" height="10" rx="2" fill="#141416"/><path d="M22 -82 Q18 -74 8 -74" stroke="#141416" stroke-width="2" fill="none"/><circle cx="7" cy="-74" r="2" fill="${LIMA2}"/>`;
  // brazo derecho con la herramienta (adelante)
  g += `<rect x="19" y="-58" width="11" height="28" rx="5.5" fill="${ropaO}"/>`;
  if (det) g += herramienta(a.herr, 18, -46, 26, LIMA2, 'relleno', 1.3);
  g += `<rect x="20" y="-33" width="9" height="8" rx="2" fill="${piel}"/>`;
  return `<g transform="translate(${x} ${y}) scale(${k})">${g}</g>`;
}

const AL = 92; // alto de cada piso en la torre
/** Un piso cortado de frente en (x, y) de ancho w y alto h. f = escala de los personajes. */
function piso2(p, x, y, w, h, cerca = false) {
  const tono = (p && p.tono) || '#7a7a7f';
  const prof = h * 0.2; // la franja del suelo (profundidad)
  let g = `<g>`;
  g += `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${mez(K.muro, tono, CLARO ? 0.1 : 0.12)}"/>`;
  // ventanales del fondo
  const luz = p && p.agentes && trabajan(p) > 0;
  const nv = Math.round(w / (h * 0.9));
  for (let i = 0; i < nv; i++) {
    const vx = x + 12 + i * ((w - 24) / nv);
    g += `<rect x="${vx}" y="${y + h * 0.12}" width="${(w - 24) / nv - 10}" height="${h * 0.42}" fill="${luz ? mez(K.cielo, tono, CLARO ? 0.28 : 0.35) : K.muro2}" ${luz ? 'class="ventana2"' : ''}/>`;
  }
  g += `<rect x="${x}" y="${y}" width="${w}" height="${h * 0.06}" fill="${tono}" opacity=".85"/>`;
  // suelo en perspectiva
  g += `<path d="M${x} ${y + h - prof} H${x + w} L${x + w} ${y + h} H${x} Z" fill="${K.suelo}"/>`;
  g += `<path d="M${x} ${y + h - prof} H${x + w}" stroke="${K.linea}"/>`;
  g += `</g>`;
  if (!p) return g;
  if (!p.agentes) return g;
  const f = cerca ? 2.0 : h / 120; // escala de los muebles
  const pies = y + h - prof * 0.45;
  if (p.id === 'coordinacion') {
    const cx = x + w / 2;
    g += `<rect x="${cx - 70 * f}" y="${y + h * 0.14}" width="${140 * f}" height="${50 * f}" fill="${K.pantalla}"/><rect x="${cx - 62 * f}" y="${y + h * 0.14 + 7 * f}" width="${40 * f}" height="${36 * f}" fill="${LIMA2}" class="ventana2"/><rect x="${cx - 16 * f}" y="${y + h * 0.14 + 7 * f}" width="${76 * f}" height="${4 * f}" fill="#3a3a3f"/><rect x="${cx - 16 * f}" y="${y + h * 0.14 + 15 * f}" width="${56 * f}" height="${4 * f}" fill="#3a3a3f"/>`;
    g += `<g class="anda2">${persona2(p.agentes[0], cx - 120 * f, pies, 78 * f)}</g>`;
    g += `<rect x="${cx - 10 * f}" y="${pies - 34 * f}" width="${180 * f}" height="${8 * f}" fill="${K.mueble}"/><rect x="${cx}" y="${pies - 26 * f}" width="${6 * f}" height="${26 * f}" fill="${K.mueble2}"/><rect x="${cx + 154 * f}" y="${pies - 26 * f}" width="${6 * f}" height="${26 * f}" fill="${K.mueble2}"/>`;
    return g;
  }
  const n = p.agentes.length;
  const paso = w / n;
  p.agentes.forEach((a, i) => {
    const ax = x + paso * (i + 0.5) + (cerca ? 4 : 0);
    const activo = a.estado === 'trabajando' || a.estado === 'revisando';
    // escritorio de pie con su pantalla, detrás del personaje
    const mx = cerca ? ax - 6 * f : ax + 8 * f;
    g += `<rect x="${mx}" y="${pies - 60 * f}" width="${44 * f}" height="${30 * f}" fill="${K.pantalla}"/>`;
    if (activo) g += `<rect x="${mx + 3 * f}" y="${pies - 57 * f}" width="${38 * f}" height="${24 * f}" fill="${a.estado === 'revisando' ? '#e9e9e3' : mez(LIMA2, p.tono, 0.25)}" class="ventana2"/>`;
    g += `<rect x="${mx + 19 * f}" y="${pies - 30 * f}" width="${6 * f}" height="${10 * f}" fill="${K.mueble2}"/><rect x="${mx - 6 * f}" y="${pies - 22 * f}" width="${58 * f}" height="${6 * f}" fill="${K.mueble}"/><rect x="${mx - 2 * f}" y="${pies - 16 * f}" width="${5 * f}" height="${16 * f}" fill="${K.mueble2}"/><rect x="${mx + 43 * f}" y="${pies - 16 * f}" width="${5 * f}" height="${16 * f}" fill="${K.mueble2}"/>`;
    const ox = cerca ? 34 : 14 * f;
    const per = persona2(a, ax - ox, pies + 2 * f, 74 * f, cerca);
    g += activo ? `<g class="anda2" style="animation-delay:${-i * 0.8}s">${per}</g>` : `<g ${a.estado === 'libre' && p.pronto ? 'opacity=".45"' : ''}>${per}</g>`;
    if (activo || a.estado === 'necesita') g += `<circle cx="${ax - ox}" cy="${pies - 90 * f}" r="${3.4 * f + 1}" fill="${a.estado === 'necesita' ? '#f5c451' : LIMA2}" stroke="${K.pantalla}" stroke-width="1.5"/>`;
    if (cerca) g += `<g font-family="Geist" text-anchor="middle"><text x="${ax - 6 * f}" y="${y + h + 46}" font-size="14" font-weight="600" fill="${K.texto}">${a.nombre}</text><text x="${ax - 6 * f}" y="${y + h + 62}" font-size="11.5" fill="${K.texto2}">${a.rol}</text></g>`;
  });
  if (p.pronto) g += `<rect x="${x}" y="${y + h - 14}" width="${w}" height="${8}" fill="url(#obra)" opacity=".9"/><rect x="${x + w / 2 - 62}" y="${y + h - 22}" width="124" height="22" fill="#0a0a0b"/><text x="${x + w / 2}" y="${y + h - 7}" text-anchor="middle" font-family="Geist" font-weight="700" font-size="11" letter-spacing="1.2" fill="#f5c451">EN OBRA · PRONTO</text>`;
  return g;
}

function torre2() {
  const X = 196, W = 540, EW = 64, T = 26; // T = grosor del corte
  const niveles = [...PISOS, LOBBY];
  const Y0 = 70;
  let g = DEFS2;
  // techo: letrero y tanque
  g += `<rect x="${X + 40}" y="${Y0 - 50}" width="150" height="36" fill="${K.corte}"/><text x="${X + 115}" y="${Y0 - 24}" text-anchor="middle" font-family="Bricolage Grotesque" font-weight="800" font-size="24" letter-spacing="2" fill="${LIMA2}">KADS</text>`;
  g += `<rect x="${X + W - 110}" y="${Y0 - 40}" width="44" height="26" fill="url(#rayado)"/><rect x="${X + W - 40}" y="${Y0 - 70}" width="3" height="56" fill="${K.corte}"/><circle cx="${X + W - 38.5}" cy="${Y0 - 72}" r="3.5" fill="${LIMA2}" class="ventana2"/>`;
  g += `<rect x="${X - T}" y="${Y0 - 14}" width="${W + EW + T * 2}" height="14" fill="url(#rayado)"/>`;
  niveles.forEach((p, i) => {
    const y = Y0 + i * AL;
    const h = AL - 10;
    g += piso2(p, X, y, W, h);
    g += `<rect x="${X - T}" y="${y + h}" width="${W + EW + T * 2}" height="10" fill="url(#rayado)"/>`;
    // pestaña con el piso
    const nT = p.agentes ? trabajan(p) : 0;
    g += `<g font-family="Geist"><rect x="${X - T - 168}" y="${y + 18}" width="160" height="46" fill="${CLARO ? '#ffffff' : '#131315'}" stroke="${K.linea}"/><rect x="${X - T - 168}" y="${y + 18}" width="4" height="46" fill="${p.tono || '#7a7a7f'}"/>
      <text x="${X - T - 156}" y="${y + 36}" font-size="12.5" font-weight="600" fill="${K.texto}"><tspan font-family="Geist Mono" font-size="10.5" fill="${K.texto2}">P${p.n} </tspan>${p.corto ? `Análisis · ${p.corto}` : p.nombre.replace(' de mercado', '').replace('Embudos de WhatsApp', 'Embudos WhatsApp')}</text>
      <text x="${X - T - 156}" y="${y + 54}" font-size="11" fill="${nT ? (CLARO ? '#376e0b' : LIMA2) : K.texto2}">${p.id === 'lobby' ? 'Entran tus encargos' : p.pronto ? 'En obra' : nT ? `● ${nT} de ${p.agentes.length} trabajando` : `${p.agentes.length} libres`}</text></g>`;
    g += `<line x1="${X - T - 8}" y1="${y + 41}" x2="${X - T}" y2="${y + 41}" stroke="${K.linea}"/>`;
  });
  const alto = niveles.length * AL;
  // muros cortados
  g += `<rect x="${X - T}" y="${Y0 - 14}" width="${T}" height="${alto + 14}" fill="url(#rayado)"/>`;
  g += `<rect x="${X + W + EW}" y="${Y0 - 14}" width="${T}" height="${alto + 14}" fill="url(#rayado)"/>`;
  // ascensor
  g += `<rect x="${X + W}" y="${Y0}" width="${EW}" height="${alto}" fill="${CLARO ? '#e4e3dc' : '#0d0d0f'}"/><rect x="${X + W}" y="${Y0}" width="4" height="${alto}" fill="url(#rayado)"/>`;
  g += `<line x1="${X + W + EW / 2 - 8}" y1="${Y0}" x2="${X + W + EW / 2 - 8}" y2="${Y0 + alto}" stroke="${K.texto2}" stroke-width="1"/><line x1="${X + W + EW / 2 + 8}" y1="${Y0}" x2="${X + W + EW / 2 + 8}" y2="${Y0 + alto}" stroke="${K.texto2}" stroke-width="1"/>`;
  const yc = Y0 + 3 * AL + 30;
  g += `<g class="ascensor2"><rect x="${X + W + 8}" y="${yc}" width="${EW - 16}" height="${AL - 22}" fill="${CLARO ? '#ffffff' : '#2e2e33'}" stroke="${K.corte}" stroke-width="2"/><rect x="${X + W + 16}" y="${yc + 24}" width="${EW - 32}" height="26" fill="${LIMA2}"/><path d="M${X + W + EW / 2} ${yc + 30} l-6 8 h12 z" fill="#0a0a0b"/></g>`;
  g += `<g font-family="Geist"><line x1="${X + W + EW + T}" y1="${yc + 37}" x2="${X + W + EW + T + 18}" y2="${yc + 37}" stroke="${LIMA2}"/><rect x="${X + W + EW + T + 18}" y="${yc + 14}" width="120" height="46" fill="${LIMA2}"/><text x="${X + W + EW + T + 26}" y="${yc + 33}" font-size="11.5" font-weight="700" fill="#0a0a0b">▲ Landing</text><text x="${X + W + EW + T + 26}" y="${yc + 50}" font-size="11" fill="#0a0a0b">P3 → P4</text></g>`;
  // lobby: puerta y encargos
  const yl = Y0 + 7 * AL;
  g += `<rect x="${X + 20}" y="${yl + 18}" width="54" height="64" fill="${K.corte}"/><rect x="${X + 26}" y="${yl + 24}" width="20" height="58" fill="${CLARO ? '#cfcec6' : '#2e2e33'}"/><rect x="${X + 48}" y="${yl + 24}" width="20" height="58" fill="${CLARO ? '#cfcec6' : '#2e2e33'}"/>`;
  g += `<rect x="${X + 200}" y="${yl + 44}" width="170" height="30" fill="${K.mueble}"/><rect x="${X + 200}" y="${yl + 44}" width="170" height="4" fill="${LIMA2}"/>`;
  g += `<g class="entra2"><rect x="${X + 96}" y="${yl + 54}" width="34" height="22" fill="${LIMA2}"/><rect x="${X + 140}" y="${yl + 58}" width="26" height="18" fill="${LIMA2}" opacity=".7"/></g>`;
  g += `<rect x="${X + 420}" y="${yl + 30}" width="${EW + 70}" height="${AL - 40}" fill="none" stroke="${LIMA2}" stroke-dasharray="3 3" opacity=".7"/>`;
  // suelo de la calle
  g += `<rect x="${X - T - 30}" y="${Y0 + alto}" width="${W + EW + T * 2 + 60}" height="6" fill="${K.corte}"/>`;
  return g;
}

const ANIM_P2 = `<style>
.anda2{animation:anda2 2.6s ease-in-out infinite alternate}@keyframes anda2{0%{transform:translateX(-5px)}50%{transform:translate(0,-2px)}100%{transform:translateX(5px)}}
.ventana2{animation:luz2 2.4s ease-in-out infinite alternate}@keyframes luz2{from{opacity:.8}to{opacity:1}}
.ascensor2{animation:sube2 6s ease-in-out infinite alternate}@keyframes sube2{from{transform:translateY(46px)}to{transform:translateY(-46px)}}
.entra2{animation:entra2 4s ease-in-out infinite}@keyframes entra2{0%{transform:translateX(-60px);opacity:0}30%,100%{transform:none;opacity:1}}
[data-captura] .anda2,[data-captura] .ascensor2,[data-captura] .entra2,[data-captura] .ventana2{animation:none}
</style>`;

const ESTILO = {
  nombre: '2 · Corte con personajes redondeados',
  torre() {
    return `${ANIM_P2}<div style="flex:1;display:flex;gap:16px;padding:16px 20px;min-height:0">
      <section class="panel" style="flex:1;position:relative;overflow:hidden;background:var(--cielo-2)">
        <div style="position:absolute;left:16px;top:14px"><div class="etq">Oficina · corte</div><div class="t" style="font:700 22px 'Bricolage Grotesque'">Tu torre</div></div>
        <svg viewBox="0 0 960 820" width="100%" height="100%" preserveAspectRatio="xMidYMid meet">${torre2()}</svg>
        <div style="position:absolute;left:16px;bottom:14px;display:flex;gap:14px;font-size:12px;color:var(--texto-3);background:var(--superficie-1);padding:6px 10px;border:1px solid var(--borde-1)"><span><span class="vivo"></span> trabaja</span><span><span class="punto p-necesita"></span> te necesita</span><span><span class="tono" style="background:${LIMA2}"></span> encargo</span><span>Toca un piso para entrar</span></div>
      </section>${panelTorre()}</div>`;
  },
  piso(p) {
    return `${ANIM_P2}<div style="flex:1;display:flex;gap:16px;padding:16px 20px;min-height:0">
      <section style="flex:1;display:flex;flex-direction:column;gap:12px;min-width:0">
        <div class="panel" style="flex:1;position:relative;overflow:hidden;background:var(--cielo-2)">
          <div style="position:absolute;left:16px;top:14px;display:flex;gap:10px;align-items:center;z-index:2"><button class="btn">${ico('flecha')}Torre</button><div><div class="etq">P${p.n} · ${p.agentes.length} agentes · ${trabajan(p)} trabajando</div><div class="t" style="font:700 20px 'Bricolage Grotesque'">${p.nombre}</div></div></div>
          <svg viewBox="0 0 880 580" width="100%" height="100%" preserveAspectRatio="xMidYMid meet">${DEFS2}
            <rect x="0" y="52" width="880" height="16" fill="url(#rayado)"/>
            ${piso2(p, 0, 68, 880, 430, true)}
            <rect x="0" y="498" width="880" height="18" fill="url(#rayado)"/>
          </svg></div>${estaciones(p)}</section>${panelChat(p)}</div>`;
  },
  personaje() {
    const a = piso('video').agentes[3];
    const elenco = [...PISOS].reverse().map((p) => {
      const ag = p.agentes.find((x) => x.estado === 'trabajando') || p.agentes[0];
      return `<div style="text-align:center"><svg viewBox="-40 -120 80 125" width="46" height="72">${persona2(ag, 0, 0, 100)}</svg><div style="font-size:10.5px;color:var(--texto-3)">${ag.nombre}</div></div>`;
    }).join('');
    return `${ANIM_P2}<div style="flex:1;display:flex;gap:16px;padding:16px 20px;min-height:0">
      <section class="panel" style="flex:1;position:relative;overflow:hidden;background:var(--cielo-2)">
        <svg viewBox="0 0 760 780" width="100%" height="100%" preserveAspectRatio="xMidYMid meet">${DEFS2}
          <rect x="0" y="0" width="760" height="560" fill="${mez(K.muro, a.piso.tono, 0.12)}"/><rect x="0" y="560" width="760" height="220" fill="${K.suelo}"/>
          <rect x="80" y="120" width="190" height="130" fill="${K.pantalla}"/><rect x="90" y="130" width="170" height="110" fill="${mez(LIMA2, a.piso.tono, 0.25)}"/>
          <text x="98" y="150" font-family="Geist Mono" font-size="12" fill="#0a0a0b">CLIP 3 / 6</text><rect x="98" y="222" width="120" height="6" fill="#0a0a0b" opacity=".25"/><rect x="98" y="222" width="54" height="6" fill="#0a0a0b"/>
          ${persona2(a, 390, 690, 560)}
        </svg></section>
      ${fichaPersonaje(a, `<div style="display:grid;grid-template-columns:repeat(7,1fr);gap:4px">${elenco}</div>`)}</div>`;
  },
};
montar(ESTILO);
