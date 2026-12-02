// Maquetas de la Oficina en torre: datos de ejemplo, el marco de la app, los paneles y las herramientas de cada agente.
// Cada propuesta (p1/p2/p3) define ESTILO = { nombre, torre(), piso(p), personaje(a, opts) } y llama a montar().
const Q = new URLSearchParams(location.search);
const TEMA = Q.get('tema') === 'claro' ? 'claro' : 'oscuro';
const CLARO = TEMA === 'claro';
document.documentElement.dataset.tema = TEMA;
if (Q.get('captura')) document.documentElement.dataset.captura = '1';
const VISTA = (location.hash || '#torre').slice(1) || 'torre';

const A = (nombre, rol, herr, estado, ahora, g) => ({ nombre, rol, herr, estado, ahora: ahora || '', g });
const PISOS = [
  { id: 'coordinacion', n: 7, nombre: 'Coordinación', tono: '#b08a45', ropa: 'saco', agentes: [A('Valentina', 'Coordinadora', 'tableta', 'trabajando', 'Repartiendo «Rodilla Plus»', 'm')] },
  { id: 'analisis', n: 6, nombre: 'Análisis y optimización', corto: 'S.E.P', tono: '#8a80a8', ropa: 'camisa', pronto: true, agentes: [A('Manuela', 'Métricas', 'grafico', 'libre', '', 'm'), A('Santiago', 'Rendimiento', 'tendencia', 'libre', '', 'h'), A('Ricardo', 'Diagnóstico', 'pulso', 'libre', '', 'h'), A('Elena', 'Propuestas', 'bombillo', 'libre', '', 'm'), A('Matías', 'Reporte', 'documento', 'libre', '', 'h')] },
  { id: 'whatsapp', n: 5, nombre: 'Embudos de WhatsApp', tono: '#679567', ropa: 'polo', agentes: [A('Carolina', 'Estratega conversacional', 'burbuja', 'hecho', 'Dejó el ángulo listo', 'm'), A('Andrea', 'Redactora de mensajes', 'lapiz', 'trabajando', 'Escribe el mensaje 7 de 12', 'm'), A('Sebastián', 'Diseñador de flujos', 'flujo', 'necesita', 'Espera tu «Dale»', 'h'), A('Emiliano', 'Automatización', 'engranaje', 'libre', '', 'h'), A('Juliana', 'Pruebas', 'telefono', 'libre', '', 'm'), A('Alejandro', 'Optimización', 'tendencia', 'libre', '', 'h')] },
  { id: 'landing', n: 4, nombre: 'Landing pages', tono: '#5490a6', ropa: 'buzo', agentes: [A('Emilio', 'Investigación de producto', 'lupa', 'trabajando', 'Recibe la investigación', 'h'), A('Valeria', 'Copywriter', 'lapiz', 'libre', '', 'm'), A('Simón', 'Arquitecto de conversión', 'regla', 'libre', '', 'h'), A('Antonia', 'Diseñadora visual', 'pincel', 'libre', '', 'm'), A('Lucas', 'Desarrollador', 'laptop', 'libre', '', 'h'), A('Renata', 'Pruebas', 'cronometro', 'libre', '', 'm')] },
  { id: 'investigacion', n: 3, nombre: 'Investigación de mercado', tono: '#bb7a48', ropa: 'chaleco', agentes: [A('Sofía', 'Investigadora', 'catalejo', 'hecho', 'Reunió 214 reseñas', 'm'), A('Felipe', 'Analista de competencia', 'lupa', 'trabajando', 'TrendTrack: 3 tiendas', 'h'), A('Laura', 'Analista de público', 'personas', 'trabajando', 'Arma el avatar', 'm'), A('Nicolás', 'Oportunidades', 'bombillo', 'libre', '', 'h'), A('Gabriela', 'Síntesis y validación', 'documento', 'libre', '', 'm')] },
  { id: 'imagen', n: 2, nombre: 'Anuncios de imagen', tono: '#a5707e', ropa: 'delantal', agentes: [A('Daniela', 'Investigadora de producto', 'lupa', 'hecho', 'Preparó el lote', 'm'), A('Mariana', 'Estratega creativa', 'bombillo', 'hecho', '8 ángulos', 'm'), A('Samuel', 'Ingeniero de prompts', 'teclado', 'hecho', '8 prompts', 'h'), A('Isabella', 'Generadora de imágenes', 'marco', 'trabajando', 'Imagen 5 de 8', 'm'), A('Martín', 'Revisor de imágenes', 'check', 'revisando', 'Revisa la imagen 4', 'h'), A('Paula', 'Entregas', 'caja', 'libre', '', 'm')] },
  { id: 'video', n: 1, nombre: 'Anuncios de video', tono: '#6487ad', ropa: 'chaqueta', agentes: [A('Mateo', 'Guionista', 'lapiz', 'hecho', 'Guion aprobado', 'h'), A('Julián', 'Planificador', 'portapapeles', 'hecho', 'Máximo US$4,20', 'h'), A('Lucía', 'Directora de arte', 'pincel', 'hecho', '8 escenas listas', 'm'), A('Andrés', 'Productor de video', 'camara', 'trabajando', 'Genera el clip 3 de 6', 'h'), A('Camila', 'Editora', 'tijera', 'libre', 'Espera los clips', 'm'), A('Tomás', 'Revisor de calidad', 'lupa', 'revisando', 'Revisa el clip 2', 'h')] },
];
const LOBBY = { id: 'lobby', n: 0, nombre: 'Lobby', sub: 'Aquí entran tus encargos' };
const ESTACIONES_VIDEO = ['Guion', 'Plan', 'Imágenes', 'Producción', 'Edición', 'Revisión'];
const piso = (id) => PISOS.find((p) => p.id === id);
const trabajan = (p) => p.agentes.filter((a) => a.estado === 'trabajando' || a.estado === 'revisando').length;
const PIELES = ['#e7bf9c', '#b97f57', '#8a5636', '#f0d2b6', '#a46b45', '#d6a47c', '#6b4129'];
const PELOS = ['#1d1612', '#3b2618', '#6a4426', '#141414', '#8b5a2b', '#2a1d14', '#4a4a4a'];
let SEMILLA = 0;
PISOS.forEach((p) => p.agentes.forEach((a, i) => { a.piso = p; a.idx = SEMILLA++; a.piel = PIELES[(a.idx * 3) % PIELES.length]; a.pelo = PELOS[(a.idx * 5 + 1) % PELOS.length]; }));
const ESTADO = { trabajando: 'trabajando', revisando: 'revisando', hecho: 'terminó', libre: 'libre', necesita: 'te necesita' };

// herramientas en una caja de 24: r=[x,y,w,h] rectángulo, c=[cx,cy,r] círculo, p='trazo'
const HERR = {
  tableta: [{ r: [5, 3, 14, 18] }, { p: 'M8 8h8M8 11h8M8 14h5' }],
  lapiz: [{ p: 'M4 20l2-6L16 4l4 4L10 18z' }, { p: 'M14 6l4 4' }],
  portapapeles: [{ r: [5, 4, 14, 17] }, { r: [9, 2, 6, 4] }, { p: 'M8 10h8M8 13h8M8 16h5' }],
  pincel: [{ p: 'M14 3l7 7-6 3-4-4z' }, { p: 'M11 9L4 19l1 1 10-7' }],
  camara: [{ r: [2, 7, 14, 11] }, { p: 'M16 10l6-3v11l-6-3' }, { c: [9, 12.5, 3] }],
  tijera: [{ c: [6, 18, 3] }, { c: [18, 18, 3] }, { p: 'M8 16L19 3M16 16L5 3' }],
  lupa: [{ c: [10, 10, 6] }, { p: 'M14.5 14.5L21 21' }],
  teclado: [{ r: [2, 7, 20, 11] }, { p: 'M5 10h2M9 10h2M13 10h2M17 10h2M6 14h12' }],
  marco: [{ r: [3, 4, 18, 16] }, { p: 'M3 16l5-5 4 4 3-3 6 6' }, { c: [16, 9, 1.6] }],
  caja: [{ p: 'M12 3l8 4.5v9L12 21l-8-4.5v-9z' }, { p: 'M4 7.5l8 4.5 8-4.5M12 12v9' }],
  grafico: [{ r: [3, 3, 18, 18] }, { p: 'M7 17v-4M11 17V8M15 17v-6M19 17V6' }],
  tendencia: [{ r: [3, 3, 18, 18] }, { p: 'M6 16l4-4 3 3 5-6M15 9h3v3' }],
  pulso: [{ r: [3, 3, 18, 18] }, { p: 'M5 12h4l2-4 2 8 2-4h4' }],
  bombillo: [{ p: 'M12 3a6 6 0 0 1 3.5 10.9V17h-7v-3.1A6 6 0 0 1 12 3z' }, { p: 'M9 20h6' }],
  documento: [{ p: 'M6 3h9l4 4v14H6z' }, { p: 'M9 11h7M9 14h7M9 17h4' }],
  burbuja: [{ p: 'M4 5h16v11H10l-5 4v-4H4z' }, { p: 'M8 9.5h8M8 12.5h5' }],
  flujo: [{ r: [3, 3, 7, 5] }, { r: [14, 10, 7, 5] }, { r: [3, 16, 7, 5] }, { p: 'M6.5 8v8M10 5.5h7.5v4.5' }],
  engranaje: [{ c: [12, 12, 4] }, { p: 'M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M5.6 18.4l2.1-2.1M16.3 7.7l2.1-2.1' }],
  telefono: [{ r: [7, 2, 10, 20] }, { p: 'M10.5 18.5h3' }],
  cronometro: [{ c: [12, 13, 7] }, { p: 'M12 13V9M10 3h4M12 3v3' }],
  regla: [{ p: 'M3 17L17 3l4 4L7 21z' }, { p: 'M8 12l2 2M11 9l2 2M14 6l2 2' }],
  laptop: [{ r: [5, 5, 14, 10] }, { p: 'M2 19h20l-2-4H4z' }, { p: 'M10 8.5L8.5 10 10 11.5M14 8.5l1.5 1.5-1.5 1.5' }],
  catalejo: [{ p: 'M3 14l14-7 2 4-14 7z' }, { p: 'M9 17l-3 5M11 16l3 5' }],
  personas: [{ c: [8, 8, 3] }, { c: [16, 8, 3] }, { p: 'M3 20c0-4 2.5-6 5-6s5 2 5 6M11 20c0-4 2.5-6 5-6s5 2 5 6' }],
  check: [{ r: [3, 3, 18, 18] }, { p: 'M7 12l3.5 3.5L17 9' }],
};
const NOMBRE_HERR = { tableta: 'tableta con la agenda', lapiz: 'lápiz', portapapeles: 'portapapeles con el plan', pincel: 'pincel', camara: 'cámara de cine', tijera: 'tijeras de montaje', lupa: 'lupa', teclado: 'teclado', marco: 'marco de imagen', caja: 'caja de entregas', grafico: 'tablero de métricas', tendencia: 'gráfica de tendencia', pulso: 'monitor de pulso', bombillo: 'bombillo de ideas', documento: 'informe', burbuja: 'burbuja de chat', flujo: 'mapa de flujo', engranaje: 'engranaje', telefono: 'celular de pruebas', cronometro: 'cronómetro', regla: 'regla', laptop: 'portátil con código', catalejo: 'catalejo', personas: 'fichas del público', check: 'sello de aprobado' };
const NOMBRE_ROPA = { saco: 'saco de coordinación con auricular', camisa: 'camisa con chaleco de análisis', polo: 'polo de conversación', buzo: 'buzo con capucha de landing', chaleco: 'chaleco de campo con bolsillos', delantal: 'delantal de taller de imagen', chaqueta: 'chaqueta de rodaje' };

/** Una herramienta dibujada en (x, y) con tamaño t. modo: 'linea' | 'bloque' | 'relleno' */
function herramienta(clave, x, y, t, color, modo = 'linea', grosor = 1.8) {
  const k = t / 24;
  const partes = (HERR[clave] || HERR.documento).map((s) => {
    if (s.r) return `<rect x="${s.r[0]}" y="${s.r[1]}" width="${s.r[2]}" height="${s.r[3]}" rx="0.6"/>`;
    if (s.c) return `<circle cx="${s.c[0]}" cy="${s.c[1]}" r="${s.c[2]}"/>`;
    return `<path d="${s.p}"/>`;
  }).join('');
  const relleno = modo === 'linea' ? 'none' : color;
  const trazo = modo === 'bloque' ? (CLARO ? '#0a0a0b' : '#0a0a0b') : modo === 'relleno' ? 'rgba(0,0,0,.45)' : color;
  return `<g transform="translate(${x} ${y}) scale(${k})" fill="${relleno}" fill-opacity="${modo === 'linea' ? 0 : modo === 'relleno' ? 0.9 : 1}" stroke="${trazo}" stroke-width="${grosor / k}" stroke-linecap="round" stroke-linejoin="round">${partes}</g>`;
}

// ---------------------------------------------------------------- el marco de la app
const IC = {
  inicio: 'M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z', video: 'M3 6h12v12H3z M15 10l6-3v10l-6-3', imagen: 'M3 5h18v14H3z M3 16l5-5 4 4 3-3 6 6',
  lupa: 'M11 4a7 7 0 1 1 0 14a7 7 0 0 1 0-14z M16.5 16.5 21 21', landing: 'M3 4h18v16H3z M3 9h18 M9 9v11', chat: 'M4 5h16v11H9l-5 4z M8 9.5h8 M8 12.5h5',
  pelicula: 'M4 4h16v16H4z M8 4v16 M16 4v16', caja: 'M12 3 20 7.5v9L12 21 4 16.5v-9z M4 7.5 12 12l8-4.5 M12 12v9', libros: 'M5 4h3v16H5z M10 4h3v16h-3z M15 5.5l2.9-.8 3.6 14.5-2.9.8z',
  grafica: 'M4 20V11 M10 20V5 M16 20v-6 M3 20h18', oficina: 'M5 21V5l7-2v18 M12 8h7v13 M8 8h1 M8 12h1 M8 16h1 M15 12h1 M15 16h1 M3 21h18', mas: 'M12 5v14 M5 12h14',
  flecha: 'M15 5l-7 7 7 7', girar: 'M20 12a8 8 0 1 1-2.3-5.7 M20 4v4h-4', personas: 'M8 11a3 3 0 1 0 0-6a3 3 0 0 0 0 6z M2 20c0-4 3-6 6-6s6 2 6 6 M16 5a3 3 0 0 1 0 6 M18 14c2 .6 4 2.4 4 6',
};
const ico = (k, cls = '') => `<svg class="${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="${IC[k]}"/></svg>`;
function marco(contenido, titulo = 'Oficina') {
  const it = (k, t, a = '') => `<div class="item ${a}">${ico(k)}${t}</div>`;
  return `<div class="app"><nav class="menu">
    <div class="logo"><div class="k"><svg width="18" height="18" viewBox="0 0 24 24"><path d="M5 3h4v7.5L15.5 3H21l-7.2 8L21 21h-5.6l-4.7-6.6L9 16.3V21H5z" fill="#fff"/><rect x="17" y="17" width="4" height="4" fill="#9df626"/></svg></div><div><b>Kads <em>Studio</em></b><small>by Kalethabh</small></div></div>
    <div class="crear">${ico('mas')} Crear anuncio</div>
    ${it('inicio', 'Inicio')}<div class="grupo">Crear</div>${it('video', 'Anuncio de video')}${it('imagen', 'Anuncios de imagen')}${it('lupa', 'Investigación')}${it('landing', 'Landings')}${it('chat', 'Embudo de WhatsApp')}
    <div class="grupo">Tu contenido</div>${it('pelicula', 'Mis anuncios')}${it('caja', 'Productos')}${it('libros', 'Biblioteca')}
    <div class="grupo">Resultados</div>${it('grafica', 'Meta Ads (S.E.P)')}${it('oficina', 'Oficina', 'activo')}
  </nav><main class="principal"><header class="barra"><h1>${titulo}</h1><span class="esp"></span>
    <span class="chip"><span class="vivo"></span>9 trabajando</span><span class="chip"><span class="punto p-necesita"></span>1 te necesita</span><span class="chip"><span class="punto" style="background:var(--ok)"></span>IA funcionando</span>
    <button class="btn lima">${ico('chat')}Hablar con Valentina</button></header>${contenido}</main></div>`;
}

// ---------------------------------------------------------------- paneles comunes (la lógica de hoy, con piel nueva)
function panelTorre() {
  const filas = [...PISOS].map((p) => `<div style="display:grid;grid-template-columns:34px 1fr auto;gap:10px;align-items:center;padding:8px 0;border-top:1px solid var(--borde-1)">
      <span class="mono" style="font-size:11px;color:var(--texto-3)">P${p.n}</span>
      <span style="display:flex;gap:8px;align-items:center;min-width:0"><span class="tono" style="background:${p.tono}"></span><span style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-size:13px">${p.nombre}${p.corto ? ` <span style="color:var(--texto-3)">· ${p.corto}</span>` : ''}</span></span>
      <span style="font-size:12px;color:var(--texto-3);display:flex;gap:6px;align-items:center">${p.pronto ? 'en obra' : trabajan(p) ? `<span class="vivo"></span>${trabajan(p)} de ${p.agentes.length}` : `${p.agentes.length} libres`}</span></div>`).join('');
  return `<aside class="panel" style="width:340px;flex:none;overflow:hidden">
    <div style="padding:16px 16px 12px"><div class="etq">Tu torre</div><h3 style="font-size:20px;margin-top:4px">7 pisos · 35 agentes</h3></div>
    <div style="margin:0 16px 12px;border:1px solid var(--aviso);background:var(--aviso-suave);border-radius:3px;padding:12px">
      <div class="etq" style="color:var(--aviso)">Te necesita · Valentina</div>
      <p style="font-size:13px;margin:6px 0 10px">Producir «Rodilla Plus · UGC» sale como <b>máximo US$4,20</b>. ¿Le doy?</p>
      <div style="display:flex;gap:8px;align-items:center"><button class="btn lima" style="height:30px">Dale</button><button class="btn" style="height:30px">Ver detalle</button><span class="mono" style="font-size:10.5px;color:var(--texto-3);margin-left:auto">huella v3 · 4,20</span></div></div>
    <div style="margin:0 16px 12px;border:1px solid var(--borde-2);border-radius:3px;padding:12px">
      <div class="etq">En el ascensor</div>
      <div style="display:flex;align-items:center;gap:10px;margin-top:8px"><span class="encargo">${'▲'} Landing · Rodilla Plus</span><span style="font-size:12px;color:var(--texto-3)">P3 → P4</span></div>
      <div class="barrita" style="margin-top:10px"><i style="width:58%"></i></div>
      <p style="font-size:12px;color:var(--texto-3);margin-top:6px">Investigación le pasa el avatar a Landing pages.</p></div>
    <div style="padding:0 16px 8px;overflow:hidden">${filas}
      <div style="display:grid;grid-template-columns:34px 1fr auto;gap:10px;align-items:center;padding:8px 0;border-top:1px solid var(--borde-1)"><span class="mono" style="font-size:11px;color:var(--texto-3)">P0</span><span style="font-size:13px">Lobby</span><span style="font-size:12px;color:var(--texto-3)">1 encargo nuevo</span></div></div>
  </aside>`;
}
function panelChat(p) {
  const av = (n, c) => `<span class="av" style="background:${c}">${n[0]}</span>`;
  const m = (n, c, t) => `<div class="msg">${av(n, c)}<div><div class="q"><b>${n}</b>${t[1] || ''}</div><p>${t[0]}</p></div></div>`;
  return `<aside class="panel" style="width:340px;flex:none">
    <div style="padding:14px 14px 12px;border-bottom:1px solid var(--borde-1);display:flex;gap:10px;align-items:center"><span class="tono" style="background:${p.tono};width:12px;height:12px"></span><div><h3>${p.nombre}</h3><div style="font-size:12px;color:var(--texto-3)">Chat del piso · Rodilla Plus · UGC</div></div></div>
    <div class="chat">
      ${m('Valentina', '#b08a45', ['Mateo, tu guion quedó aprobado. Pasa a producción.', '22:10'])}
      ${m('Julián', p.tono, ['Revisé saldo y voz. Producirlo sale como máximo US$4,20.', '22:12'])}
      <div class="msg yo"><p>Dale, adelante.</p></div>
      ${m('Lucía', p.tono, ['Listas las 8 escenas. Se las paso a Andrés.', '22:18'])}
      <div class="voto"><b style="color:var(--texto-1)">Lucía pide tu voto</b> · ¿Te gusta la escena 4?<div class="fila"><span>✓ Me gusta</span><span>↻ Rehacer</span><span>Comentar</span></div></div>
      ${m('Andrés', p.tono, ['Generando el clip 3 de 6. Voy en el minuto 2.', 'ahora'])}
      ${m('Tomás', p.tono, ['El clip 2 pasó la revisión.', 'ahora'])}
    </div>
    <div class="escribir"><div>Escríbele al piso o a Valentina…</div><button class="btn lima" style="width:36px;padding:0;justify-content:center">↑</button></div>
  </aside>`;
}
function estaciones(p) {
  const etapas = ESTACIONES_VIDEO;
  return `<div class="cinta" style="grid-template-columns:repeat(6,1fr)">${p.agentes.map((a, i) => `<div class="estacion ${a.estado}">
      <div class="paso"><span>${i + 1} · ${etapas[i]}</span><span class="punto p-${a.estado}"></span></div>
      <div class="quien"><div><b>${a.nombre}</b><small>${a.rol}</small></div></div>
      <div class="ahora">${a.ahora || '—'}</div>
      <div class="barrita"><i style="width:${a.estado === 'hecho' ? 100 : a.estado === 'trabajando' ? 45 : a.estado === 'revisando' ? 30 : 0}%"></i></div></div>`).join('')}</div>`;
}
function fichaPersonaje(a, otros) {
  const p = a.piso;
  return `<aside class="panel" style="width:380px;flex:none;padding:20px;gap:14px">
    <div class="etq" style="display:flex;gap:8px;align-items:center"><span class="tono" style="background:${p.tono}"></span>P${p.n} · ${p.nombre}</div>
    <div><h3 style="font-size:30px">${a.nombre}</h3><div style="color:var(--texto-2)">${a.rol}</div></div>
    <div style="display:flex;gap:8px;align-items:center;font-size:13px"><span class="vivo"></span>${a.ahora}</div>
    <div style="border-top:1px solid var(--borde-1);padding-top:12px;display:grid;gap:8px;font-size:13px">
      <div style="display:grid;grid-template-columns:96px 1fr;gap:8px"><span style="color:var(--texto-3)">Ropa</span><span>${NOMBRE_ROPA[p.ropa]}, en el tono de su piso</span></div>
      <div style="display:grid;grid-template-columns:96px 1fr;gap:8px"><span style="color:var(--texto-3)">Herramienta</span><span>${NOMBRE_HERR[a.herr]}</span></div>
      <div style="display:grid;grid-template-columns:96px 1fr;gap:8px"><span style="color:var(--texto-3)">Cuando trabaja</span><span>se mueve en su puesto y se le prende la luz</span></div></div>
    <div style="display:flex;gap:8px"><button class="btn">Cambiar nombre</button><button class="btn">Ver su trabajo</button></div>
    <div style="border-top:1px solid var(--borde-1);padding-top:12px"><div class="etq" style="margin-bottom:8px">Un agente de cada piso</div>${otros}</div>
  </aside>`;
}

function montar(E) {
  let html = '';
  if (VISTA === 'piso') html = marco(E.piso(piso('video')), 'Oficina · Anuncios de video');
  else if (VISTA === 'personaje') html = marco(E.personaje(), 'Oficina · Personajes');
  else html = marco(E.torre(), 'Oficina');
  document.body.innerHTML = html + `<div class="guia">Propuesta ${E.nombre} · vistas: #torre #piso #personaje · ?tema=claro</div>`;
}
