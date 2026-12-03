// Arte de la Oficina en torre (muestra): genera con kie.ai, igual que la app, las piezas de la muestra que pidió Kaleth:
// la torre entera (noche y día), 1 personaje (hoja: frente, perfil y trabajando), el piso de Video quieto y su bucle.
//   node diseno/herramientas/arte-torre.mjs --solo-plan     cuántas piezas y cuánto cuestan (no gasta nada)
//   node diseno/herramientas/arte-torre.mjs --si            genera (COBRA en tu cuenta de kie.ai). Solo con el sí de Kaleth.
// Lo que ya está en disco no se vuelve a pedir ni a pagar. Salida: diseno/capturas/oficina-torre/arte/muestra/.
// Va en orden: el personaje primero (es la referencia del piso), la torre de noche (referencia de la de día), el piso,
// y el bucle sale del piso (mismo cuadro al empezar y al terminar, para que repita sin salto).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { PRECIOS, creditosClip, creditosAUsd, cargarEnv } from '../../produccion/config.js';

const AQUI = path.dirname(fileURLToPath(import.meta.url));
const SALIDA = path.join(AQUI, '../capturas/oficina-torre/arte/muestra');
const IMG = 'nano-banana-2';
const RES = '2K';
const VIDEO = 'google/gemini-omni-flash-1-2';
const VIDEO_RES = '720p';
const VIDEO_SEG = 6;

// Estilo y cámara comunes a TODAS las imágenes (para que la torre y los pisos se vean de la misma serie).
const ESTILO = 'Premium 3D studio render, highly detailed, realistic materials (glass, brushed metal, concrete, oak, fabric), soft global illumination, gentle depth of field, subtle film grain. Original design: no logos, no brand names, no text except where asked, nothing resembling any known film, game or brand.';
const CAMARA = 'Isometric 3/4 camera from the front-left, 35 degrees above, orthographic-like perspective, the same camera framing used for every floor of this building.';
const MARCA = 'Color palette: near-black graphite (#0a0a0b), off-white (#fafaf7) and a single accent of lime neon (#9df626); each floor has its own muted tone.';

export const MUESTRA = [
  {
    id: 'personaje-andres', tipo: 'imagen', aspecto: '16:9', refs: [],
    titulo: 'Personaje: Andrés, producción audiovisual (hoja: frente, perfil y trabajando)',
    prompt: `Character design sheet of ONE original adult man, a video producer in his early 30s, Latin American, short dark hair with a slight fade, light stubble, warm brown skin. Wears a muted steel-blue (#6487ad) technical film-crew jacket with a zipper and a small lime (#9df626) patch on the chest, dark charcoal trousers, white sneakers, and holds a compact cinema camera. Three poses side by side on a plain light-grey studio background: front view standing, side profile, and three-quarter view working at a standing desk typing while looking at a monitor. Same face, same clothes, same proportions in all three. Realistic human proportions (not a toy, not chibi, not cartoon), ${ESTILO}`,
  },
  {
    id: 'torre-noche', tipo: 'imagen', aspecto: '16:9', refs: [],
    titulo: 'Torre entera de noche (tema oscuro)',
    prompt: `Cutaway isometric view of a slim 8-level modern office tower at night, front facade removed so every floor is visible like a dollhouse. Glass curtain walls on the sides, graphite steel slabs, a thin lime neon (#9df626) line along the edge of every slab, an external glass elevator on the right side with a lit cabin, a lobby at street level with a reception desk, and on the roof a small lit sign shape with no readable text. From bottom to top, each floor is a different department with its own muted tone and small people working at standing desks with glowing monitors: video production (muted steel blue), image ads studio (muted rose), market research (muted amber), landing pages (muted teal), WhatsApp funnels (muted green), analytics (muted violet), and a top coordination floor with a long meeting table and a big wall screen (muted gold). The tower stands on a dark plaza with a softly lit night city in the background, out of focus. ${CAMARA} ${MARCA} ${ESTILO}`,
  },
  {
    id: 'torre-dia', tipo: 'imagen', aspecto: '16:9', refs: ['torre-noche'],
    titulo: 'La misma torre de día (tema claro), hecha desde la de noche',
    prompt: `The exact same building, camera, framing and every floor as the reference image, but in daylight: soft overcast morning light, off-white (#fafaf7) sky with a pale city in the background, interior lights softer, lime neon (#9df626) lines still visible but subtle. Keep the same composition, the same people and the same furniture. ${ESTILO}`,
  },
  {
    id: 'piso-video', tipo: 'imagen', aspecto: '16:9', refs: ['personaje-andres'],
    titulo: 'Piso de Anuncios de video, quieto',
    prompt: `Cutaway isometric view of ONE office floor of the tower: the video-production department. Open floor with six standing desks in a row, each with a large monitor (screens dark grey and empty, facing slightly toward the camera so a picture could be placed on them), a keyboard, cables neatly routed, a small plant. Tools of the trade on the desks: a compact cinema camera on a mini tripod, a clapperboard without text, an LED panel light, headphones, a film-script binder, a loupe. The back wall has a muted steel-blue (#6487ad) panel and an empty dark wall screen. Glass side walls, graphite ceiling slab with a thin lime neon (#9df626) edge line, warm ceiling light panels. Six original adults of different looks working; the one at the fourth desk is the man from the reference image (same face and clothes) typing while looking at his monitor. ${CAMARA} ${MARCA} ${ESTILO}`,
  },
  {
    id: 'piso-video-bucle', tipo: 'video', desde: 'piso-video',
    titulo: `Bucle del piso de Video trabajando (${VIDEO_SEG} s, empieza y termina en el mismo cuadro)`,
    prompt: 'Subtle seamless loop of the same office scene: the people keep typing and making small natural movements, monitors flicker softly, the lime neon line and ceiling lights breathe gently. The camera does not move. No cuts, no new objects, no text. Ends exactly as it starts.',
  },
];

// ---------------------------------------------------------------- el resto (después de la muestra): --resto
// Cada agente con su hoja (como la de Andrés), cada piso por dentro con SU gente (las hojas de ese piso como
// referencia, y el piso de Video de la muestra como referencia de cámara, luz y estilo) y su bucle. El piso de Video se
// rehace para que salga su gente real y los monitores miren a la cámara (así la miniatura va dentro de cada pantalla).
const DEP = {
  coordinacion: { nombre: 'Coordinación', tono: 'muted gold (#b08a45)', ropa: 'a tailored blazer', oficio: 'a long meeting table, a big wall screen with an empty dark display, a tablet, sticky notes on a glass wall' },
  analisis: { nombre: 'Análisis y optimización', tono: 'muted violet (#8a80a8)', ropa: 'a button-down shirt', oficio: 'monitors, a wall screen with an empty dark display, printed charts without readable text, a whiteboard' },
  whatsapp: { nombre: 'Embudos de WhatsApp', tono: 'muted green (#679567)', ropa: 'a polo shirt', oficio: 'smartphones on stands, a wall screen with an empty dark display, a flow diagram of blank cards on a glass wall' },
  landing: { nombre: 'Landing pages', tono: 'muted teal (#5490a6)', ropa: 'a hoodie', oficio: 'drawing tablets, a ruler, wireframe sketches without readable text, a wall screen with an empty dark display' },
  investigacion: { nombre: 'Investigación de mercado', tono: 'muted amber (#bb7a48)', ropa: 'a vest over a shirt', oficio: 'a spyglass on a shelf, magnifying glasses, binders, a corkboard with blank cards and string, a wall screen with an empty dark display' },
  imagen: { nombre: 'Anuncios de imagen', tono: 'muted rose (#a5707e)', ropa: 'a work apron over a shirt', oficio: 'a small product photo table with softbox lights, picture frames, color swatches, a wall screen with an empty dark display' },
  video: { nombre: 'Anuncios de video', tono: 'muted steel blue (#6487ad)', ropa: 'a technical film-crew jacket', oficio: 'a compact cinema camera on a mini tripod, a clapperboard without text, an LED panel light, headphones, a wall screen with an empty dark display' },
};
const AGENTES = [
  ['coordinacion', 'Valentina', 'coordinator of the whole office', 'mujer', 'a tablet'],
  ['guion', 'Mateo', 'scriptwriter', 'hombre', 'a pencil and a notebook'], ['v-plan', 'Julián', 'production planner', 'hombre', 'a clipboard'],
  ['arte', 'Lucía', 'art director', 'mujer', 'a paintbrush'], ['edicion', 'Camila', 'video editor', 'mujer', 'headphones'],
  ['calidad', 'Tomás', 'quality reviewer', 'hombre', 'a loupe'],
  ['i-investigacion', 'Daniela', 'product researcher', 'mujer', 'a magnifying glass'], ['i-estrategia', 'Mariana', 'creative strategist', 'mujer', 'a notebook'],
  ['i-prompts', 'Samuel', 'prompt engineer', 'hombre', 'a laptop'], ['i-generacion', 'Isabella', 'image maker', 'mujer', 'a picture frame'],
  ['i-revision', 'Martín', 'image reviewer', 'hombre', 'a loupe'], ['i-entrega', 'Paula', 'delivery', 'mujer', 'a small box'],
  ['investigacion', 'Sofía', 'market researcher', 'mujer', 'a small spyglass'], ['r-competencia', 'Felipe', 'competition analyst', 'hombre', 'a magnifying glass'],
  ['r-publico', 'Laura', 'audience analyst', 'mujer', 'a tablet'], ['r-oportunidades', 'Nicolás', 'opportunities analyst', 'hombre', 'a notebook'],
  ['r-sintesis', 'Gabriela', 'synthesis and validation', 'mujer', 'a clipboard'],
  ['l-investigacion', 'Emilio', 'product researcher', 'hombre', 'a magnifying glass'], ['l-copy', 'Valeria', 'copywriter', 'mujer', 'a pencil'],
  ['l-conversion', 'Simón', 'conversion architect', 'hombre', 'a ruler'], ['l-diseno', 'Antonia', 'visual designer', 'mujer', 'a stylus'],
  ['l-desarrollo', 'Lucas', 'web developer', 'hombre', 'a laptop'], ['l-pruebas', 'Renata', 'tester', 'mujer', 'a stopwatch'],
  ['w-estrategia', 'Carolina', 'conversation strategist', 'mujer', 'a tablet'], ['w-mensajes', 'Andrea', 'message writer', 'mujer', 'a smartphone'],
  ['w-flujos', 'Sebastián', 'flow designer', 'hombre', 'a clipboard'], ['w-automatizacion', 'Emiliano', 'automation engineer', 'hombre', 'a small gear'],
  ['w-pruebas', 'Juliana', 'tester', 'mujer', 'a smartphone'], ['w-optimizacion', 'Alejandro', 'optimizer', 'hombre', 'a tablet'],
  ['a-metricas', 'Manuela', 'metrics analyst', 'mujer', 'a tablet'], ['a-rendimiento', 'Santiago', 'performance analyst', 'hombre', 'a tablet'],
  ['a-problemas', 'Ricardo', 'diagnostics', 'hombre', 'a loupe'], ['a-propuestas', 'Elena', 'proposals', 'mujer', 'a notebook'],
  ['a-reporte', 'Matías', 'reports', 'hombre', 'a clipboard'],
];
const depDe = (id) => (id === 'coordinacion' ? 'coordinacion' : { i: 'imagen', r: 'investigacion', l: 'landing', w: 'whatsapp', a: 'analisis' }[id.split('-')[0]] || (id === 'investigacion' ? 'investigacion' : 'video'));
// Kaleth (2026-12-03): que nadie se parezca a nadie. Estas hojas se rehacen (como «-v2») con rasgos que se distinguen de
// lejos: edad, barba, gafas, peinado, canas, contextura y tono de piel. Las de los pisos usan la v2 cuando la hay.
const RASGOS = {
  calidad: 'about 52 years old, receding grey hair, a full grey beard, reading glasses, a stocky build, fair skin',
  'i-prompts': 'about 23 years old, black curly hair in a high top fade, clean shaven, round thin-framed glasses, a slim build, dark brown skin',
  'w-flujos': 'about 45 years old, a shaved head, a thick black mustache and no beard, a heavy broad build, olive skin',
  'w-automatizacion': 'about 24 years old, long wavy brown hair tied in a low bun, clean shaven, very tall and lanky, light skin with freckles',
  'w-optimizacion': 'about 50 years old, salt-and-pepper hair with a neat side part, a short white goatee, thin wire glasses, a medium build, tan skin',
  guion: 'about 27 years old, messy medium-length light-brown hair, thick black-framed glasses, a patchy short beard, a slim build, light-medium skin',
  edicion: 'about 22 years old, a short copper-red pixie cut, freckles, small silver earrings, a slim build, fair skin',
  'i-estrategia': 'about 48 years old, a sleek silver bob haircut, red-framed glasses, a medium build, medium-brown skin',
  'w-pruebas': 'about 25 years old, very voluminous natural curly hair, a petite build, deep dark skin',
  'l-pruebas': 'about 42 years old, long straight jet-black hair with blunt bangs, tall, Latin American of East Asian descent, light skin',
};
const hojaId = (id) => `personaje-${id}${RASGOS[id] ? '-v2' : ''}`;
const hoja = ([id, nombre, rol, genero, herr]) => {
  const d = DEP[depDe(id)];
  return {
    id: hojaId(id), tipo: 'imagen', aspecto: '16:9', refs: ['personaje-andres'],
    titulo: `Hoja de ${nombre} (${d.nombre})${RASGOS[id] ? ' · rehecha para que no se parezca a nadie' : ''}`,
    prompt: `Character design sheet of ONE original adult ${genero === 'mujer' ? 'woman' : 'man'}, Latin American, ${rol} in a modern creative office, ${RASGOS[id] ? `${RASGOS[id]}; clearly different from the person in the reference image (different age, face, hair and body)` : 'with a face, age and hairstyle of their own (not the person in the reference)'}. Wears ${d.ropa} in ${d.tono} with a small lime (#9df626) patch on the chest, and holds ${herr}. Three poses side by side on a plain light-grey studio background (the same plain background behind all three poses, no walls or props behind): front view standing, side profile, and three-quarter view working at a standing desk. Same face, same clothes, same proportions in all three. Same rendering style, lighting, background and framing as the reference sheet. Realistic human proportions (not a toy, not chibi, not cartoon), ${ESTILO}`,
  };
};
const pisoResto = (dep, sufijo = '') => {
  const d = DEP[dep];
  const suyos = AGENTES.filter((a) => depDe(a[0]) === dep);
  const refs = ['piso-video', ...(dep === 'video' ? ['personaje-andres'] : []), ...suyos.map((a) => hojaId(a[0]))];
  const n = suyos.length + (dep === 'video' ? 1 : 0);
  return {
    id: `piso-${dep}${sufijo}`, tipo: 'imagen', aspecto: '16:9', refs,
    titulo: `Piso de ${d.nombre}${sufijo ? ' (rehecho con su gente y los monitores hacia la cámara)' : ''}, quieto`,
    prompt: `Cutaway isometric view of ONE office floor: the ${d.nombre} department. Use the FIRST reference image for the exact camera, framing, floor box shape, glass side walls, graphite ceiling slab with the thin lime neon (#9df626) edge, ceiling lights, plain light-grey studio background and rendering style. Back wall panel in ${d.tono}. ${dep === 'coordinacion' ? 'One coordinator at the head of a long table, standing with a tablet.' : `${n} standing desks, one person per desk; every monitor FACES THE CAMERA with a dark empty screen so a picture can be placed on it, and each person stands behind their desk facing the camera.`} The people are exactly the characters from the other reference sheets (same faces and clothes), one each: ${dep === 'video' ? 'Andrés, ' : ''}${suyos.map((a) => a[1]).join(', ')}. Tools of the trade: ${d.oficio}. No readable text, no logos. ${CAMARA} ${MARCA} ${ESTILO}`,
  };
};
const LOBBY = {
  id: 'piso-lobby', tipo: 'imagen', aspecto: '16:9', refs: ['piso-video', 'torre-noche'],
  titulo: 'Lobby (donde entran los encargos), quieto',
  prompt: `Cutaway isometric view of the ground-floor lobby of the tower in the second reference image, with the exact camera, framing, floor box shape and plain light-grey studio background of the FIRST reference image. A reception desk, a lounge with two sofas, plants, a glass entrance door, and on the right an elevator door with a glowing lime (#9df626) frame. Two visitors waiting. No readable text, no logos. ${CAMARA} ${MARCA} ${ESTILO}`,
};
const PISOS_RESTO = [...['coordinacion', 'analisis', 'whatsapp', 'landing', 'investigacion', 'imagen'].map((d) => pisoResto(d)), pisoResto('video', '-v2'), LOBBY];
const bucle = (p) => ({ id: `${p.id}-bucle`, tipo: 'video', desde: p.id, titulo: `Bucle: ${p.titulo.replace(/, quieto$/, '')} (${VIDEO_SEG} s)`, prompt: MUESTRA[4].prompt });
export const RESTO = [...AGENTES.map(hoja), ...PISOS_RESTO, ...PISOS_RESTO.map(bucle)];
// --rehacer (Kaleth, 2026-12-03 tarde): rehacer solo los pisos donde faltó gente (Video, Imagen y Análisis). Esta vez se
// nombra a cada persona con lo que la distingue, se pide que cada una salga UNA vez, y Imagen y Análisis toman la cámara
// del piso de Investigación (no del de Video, que les coló claqueta, trípode y luces). Los monitores quedan como en la
// referencia (de espaldas a la cámara): la miniatura va en la etiqueta flotante de cada agente.
const QUIEN = {
  video: [['Andrés', 'personaje-andres', 'man about 30, dark brown skin, short black hair, short trimmed beard, holding a camera'],
    ['Mateo', 'personaje-guion-v3', 'man about 24, tall and thin, long dark curly hair to the shoulders, clean shaven'],
    ['Julián', 'personaje-v-plan', 'man about 40, tan skin, short dark hair, thick black mustache, grey trousers, holding a clipboard'],
    ['Lucía', 'personaje-arte', 'woman about 35, dark brown skin, chin-length black bob'],
    ['Camila', 'personaje-edicion-v2', 'woman about 22, short copper-red pixie cut, freckles'],
    ['Tomás', 'personaje-calidad-v3', 'man about 58, completely bald, thick white beard, heavy-set, dark brown skin']],
  imagen: [['Daniela', 'personaje-i-investigacion', 'woman about 30, long dark hair in a ponytail, dark grey apron'],
    ['Mariana', 'personaje-i-estrategia-v2', 'woman about 48, sleek silver bob, red-framed glasses'],
    ['Samuel', 'personaje-i-prompts-v3', 'man about 22, blond buzz cut, very fair skin with freckles, tan apron'],
    ['Isabella', 'personaje-i-generacion', 'woman about 30, dark hair in a low bun, dark grey apron'],
    ['Martín', 'personaje-i-revision', 'man about 30, short dark hair, short dark beard, dark grey apron'],
    ['Paula', 'personaje-i-entrega', 'woman about 28, voluminous curly dark hair, cream shirt under a rose apron']],
  whatsapp: [['Juliana', 'personaje-w-pruebas-v2', 'woman about 25, very voluminous natural curly hair, deep dark skin, petite'],
    ['Andrea', 'personaje-w-mensajes', 'woman about 28, dark hair in a bun'],
    ['Sebastián', 'personaje-w-flujos-v3', 'man about 36, big curly black afro, round tortoise-shell glasses, chubby, medium-dark skin'],
    ['Alejandro', 'personaje-w-optimizacion-v3', 'man about 62, white hair combed straight back, clean shaven, very tall and thin'],
    ['Emiliano', 'personaje-w-automatizacion-v3', 'man about 30, long straight black hair loose to the shoulders, thin mustache, short and stocky, brown skin'],
    ['Carolina', 'personaje-w-estrategia', 'woman about 35, long wavy dark hair worn loose']],
  analisis: [['Manuela', 'personaje-a-metricas', 'woman about 35, shoulder-length wavy dark hair'],
    ['Santiago', 'personaje-a-rendimiento', 'man about 30, dark skin, buzz-cut hair, short beard'],
    ['Ricardo', 'personaje-a-problemas', 'man about 35, short neat dark hair, short beard'],
    ['Elena', 'personaje-a-propuestas', 'woman about 32, dark hair pulled back in a bun'],
    ['Matías', 'personaje-a-reporte', 'man about 28, wavy dark hair, full short beard']],
};
// Kaleth eligió también rehacer otra vez estas 6 hojas («-v3»), con rasgos todavía más lejos de los demás
const RASGOS3 = {
  guion: 'about 24 years old, tall and thin, long dark curly hair down to the shoulders, clean shaven, no glasses, light olive skin',
  calidad: 'about 58 years old, completely bald, a thick white beard, heavy-set, dark brown skin',
  'i-prompts': 'about 22 years old, a blond buzz cut, very fair skin with freckles, a slim build, no glasses, clean shaven',
  'w-flujos': 'about 36 years old, a big curly black afro, round tortoise-shell glasses, a chubby build, medium-dark skin, clean shaven',
  'w-automatizacion': 'about 30 years old, long straight black hair loose to the shoulders, a thin mustache, Indigenous Andean features, short and stocky, brown skin',
  'w-optimizacion': 'about 62 years old, white hair combed straight back, clean shaven, very tall and thin, a wrinkled face, light skin',
};
const HOJAS3 = AGENTES.filter((a) => RASGOS3[a[0]]).map((a) => ({ ...hoja(a), id: `personaje-${a[0]}-v3`, titulo: `Hoja de ${a[1]} (${DEP[depDe(a[0])].nombre}) · tercera versión, más distinta`, prompt: hoja(a).prompt.replace(RASGOS[a[0]], RASGOS3[a[0]]) }));
const pisoRehecho = (dep, id) => {
  const d = DEP[dep];
  const gente = QUIEN[dep];
  const camara = dep === 'video' ? 'piso-video-v2' : dep === 'whatsapp' ? 'piso-whatsapp' : 'piso-investigacion';
  const oficio = dep === 'video' ? d.oficio : `${d.oficio}. NO film or video equipment at all: no cameras, no tripods, no clapperboards, no LED panel lights`;
  return {
    id, tipo: 'imagen', aspecto: '16:9', refs: [camara, ...gente.map((g) => g[1])],
    titulo: `Piso de ${d.nombre}, rehecho para que salga toda su gente (${gente.length} personas, cada una una vez), quieto`,
    prompt: `Cutaway isometric view of ONE office floor: the ${d.nombre} department. Use the FIRST reference image for the exact camera, framing, floor box shape, glass side walls, graphite ceiling slab with the thin lime neon (#9df626) edge, ceiling lights, desk layout, plain light-grey studio background and rendering style. Back wall panel in ${d.tono}. EXACTLY ${gente.length} people, ${gente.length} different people, each one appears ONCE (nobody is repeated, no extra people), every face clearly visible, each standing at their own desk with a monitor like in the first reference. They are the characters of the other reference sheets, in this order from left to right: ${gente.map((g, i) => `${i + 1}) ${g[0]}: ${g[2]}`).join('; ')}. Same faces and clothes as their sheets: ${d.ropa} in ${d.tono}. Tools of the trade: ${oficio}. No readable text, no logos. ${CAMARA} ${MARCA} ${ESTILO}`,
  };
};
const PISOS_REHECHOS = [pisoRehecho('video', 'piso-video-v3'), pisoRehecho('imagen', 'piso-imagen-v2'), pisoRehecho('analisis', 'piso-analisis-v2'), pisoRehecho('whatsapp', 'piso-whatsapp-v2')]; // WhatsApp: Kaleth lo pidió 14:43 para que coincidan las caras de las hojas v3
const REHACER = [...HOJAS3, ...PISOS_REHECHOS, ...PISOS_REHECHOS.map(bucle)];
const RESTO_MODO = process.argv.includes('--resto');
// --solo-hojas: primero solo las hojas de personaje (Kaleth las revisa antes de pagar pisos y bucles)
// --solo-rehechas: solo las hojas que se rehacen (las «-v2»)
const REHACER_MODO = process.argv.includes('--rehacer');
const PIEZAS = REHACER_MODO ? REHACER : RESTO_MODO ? RESTO.filter((p) => (!process.argv.includes('--solo-hojas') || p.id.startsWith('personaje-')) && (!process.argv.includes('--solo-rehechas') || p.id.endsWith('-v2') && p.id.startsWith('personaje-'))) : MUESTRA;

function costo(p) {
  if (p.tipo === 'imagen') return PRECIOS.imagen[IMG][RES];
  return creditosClip(VIDEO, VIDEO_SEG, VIDEO_RES, { conFinal: true }).creditos;
}
// en el repo las hojas van en .jpg (las .png pesan 7 MB cada una): cualquiera de las dos cuenta como hecha y sirve de referencia
const imagenDe = (id) => [`${id}.png`, `${id}.jpg`].map((f) => path.join(SALIDA, f)).find((f) => fs.existsSync(f)) || path.join(SALIDA, `${id}.png`);
const archivo = (p) => (p.tipo === "imagen" ? imagenDe(p.id) : path.join(SALIDA, `${p.id}.mp4`));

const arg = process.argv.slice(2);
const total = PIEZAS.reduce((s, p) => s + (fs.existsSync(archivo(p)) ? 0 : costo(p)), 0);
console.log(`\n${REHACER_MODO ? 'Pisos rehechos (Video, Imagen y Análisis)' : RESTO_MODO ? 'El resto del arte' : 'Muestra del arte'} de la Oficina en torre · precios de kie.ai consultados el ${PRECIOS.consultado}\n`);
if (RESTO_MODO || REHACER_MODO) {
  const grupos = [['hojas de personaje', (p) => p.id.startsWith('personaje-')], ['pisos quietos', (p) => p.tipo === 'imagen' && p.id.startsWith('piso-')], ['bucles de 6 s', (p) => p.tipo === 'video']];
  for (const [nom, f] of grupos) { const g = PIEZAS.filter(f); const c = g.reduce((s, p) => s + (fs.existsSync(archivo(p)) ? 0 : costo(p)), 0); console.log(`  ${g.length} ${nom}: ${c} créditos (US$${creditosAUsd(c).toFixed(2)})`); }
}
if ((!RESTO_MODO && !REHACER_MODO) || arg.includes('--detalle')) PIEZAS.forEach((p, i) => {
  const hecho = fs.existsSync(archivo(p));
  const modelo = p.tipo === 'imagen' ? `${IMG} ${RES} ${p.aspecto}` : `${VIDEO} ${VIDEO_RES} ${VIDEO_SEG} s`;
  console.log(`  ${i + 1}. ${p.titulo}\n     ${modelo} · ${hecho ? 'ya está, no se cobra' : `${costo(p)} créditos (US$${creditosAUsd(costo(p)).toFixed(2)})`}`);
});
console.log(`\n  Total: ${PIEZAS.length} piezas (${PIEZAS.filter((p) => p.tipo === 'imagen').length} imágenes y ${PIEZAS.filter((p) => p.tipo === 'video').length} video) · ${total} créditos = US$${creditosAUsd(total).toFixed(2)} como máximo\n`);
if (arg.includes('--solo-plan') || !arg.includes('--si')) {
  if (!arg.includes('--solo-plan')) console.log('  No se generó nada. Para generar hace falta --si (y el sí de Kaleth).\n');
  process.exit(0);
}

// --- generar (cobra) ---
if (process.env.ANUNCIOS_MODO_PRUEBA === '1') { console.error('  Estás en modo prueba: aquí no se genera nada que cobre.'); process.exit(1); }
cargarEnv();
const { generarImagen, generarVideo, subirArchivo } = await import('../../produccion/kie-client.js');
fs.mkdirSync(SALIDA, { recursive: true });
// Cada pieza va por separado: si una falla (p. ej. un bucle), se anota el motivo en muestra/errores-arte.txt, se
// reintenta una vez y se sigue con las demás. Lo que ya existe nunca se vuelve a pagar.
const errores = [];
for (const p of PIEZAS) {
  const ruta = archivo(p);
  if (fs.existsSync(ruta)) { console.log(`  ya está: ${p.id}`); continue; }
  // (2026-12-03) kie.ai a veces se agota el tiempo en su lado («524 generate task timeout»): se espera un minuto y se
  // reintenta hasta 3 veces. Una tarea que kie.ai no terminó no deja archivo, así que nada se paga dos veces aquí.
  for (let intento = 1; intento <= 3; intento++) {
    if (intento > 1) await new Promise((r) => setTimeout(r, 60_000));
    console.log(`  generando${intento > 1 ? ' (reintento)' : ''}: ${p.titulo}`);
    try {
      if (p.tipo === 'imagen') {
        const refs = [];
        for (const r of p.refs) refs.push(await subirArchivo(imagenDe(r)));
        await generarImagen({ modelo: IMG, prompt: p.prompt, imagenesReferencia: refs, aspectRatio: p.aspecto, resolucion: RES, formato: 'png', rutaDestino: ruta });
      } else {
        const url = await subirArchivo(imagenDe(p.desde));
        await generarVideo({ modelo: VIDEO, prompt: p.prompt, frameInicial: url, frameFinal: url, aspectRatio: '16:9', resolucionApi: VIDEO_RES, duracion: VIDEO_SEG, rutaDestino: ruta });
      }
      console.log(`  listo: ${path.relative(process.cwd(), ruta)}`);
      break;
    } catch (e) {
      const motivo = `${p.id} (intento ${intento}): ${e?.stack || e}`;
      console.error(`  FALLÓ ${motivo}`);
      errores.push(motivo);
      if (!/timeout|524|50[234]/i.test(String(e?.message || e)) && intento >= 2) break; // otro tipo de falla: 2 intentos
    }
  }
}
if (errores.length) fs.writeFileSync(path.join(SALIDA, 'errores-arte.txt'), errores.join('\n\n') + '\n');
console.log(errores.length ? `\n  Terminó con fallas: ${SALIDA}/errores-arte.txt\n` : '\n  Terminado sin fallas.\n');
