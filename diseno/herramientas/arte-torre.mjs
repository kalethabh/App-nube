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

export const PIEZAS = [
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

function costo(p) {
  if (p.tipo === 'imagen') return PRECIOS.imagen[IMG][RES];
  return creditosClip(VIDEO, VIDEO_SEG, VIDEO_RES, { conFinal: true }).creditos;
}
const archivo = (p) => path.join(SALIDA, `${p.id}.${p.tipo === 'imagen' ? 'png' : 'mp4'}`);

const arg = process.argv.slice(2);
const total = PIEZAS.reduce((s, p) => s + (fs.existsSync(archivo(p)) ? 0 : costo(p)), 0);
console.log(`\nMuestra del arte de la Oficina en torre · precios de kie.ai consultados el ${PRECIOS.consultado}\n`);
PIEZAS.forEach((p, i) => {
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
for (const p of PIEZAS) {
  const ruta = archivo(p);
  if (fs.existsSync(ruta)) { console.log(`  ya está: ${p.id}`); continue; }
  console.log(`  generando: ${p.titulo}`);
  if (p.tipo === 'imagen') {
    const refs = [];
    for (const r of p.refs) refs.push(await subirArchivo(path.join(SALIDA, `${r}.png`)));
    await generarImagen({ modelo: IMG, prompt: p.prompt, imagenesReferencia: refs, aspectRatio: p.aspecto, resolucion: RES, formato: 'png', rutaDestino: ruta });
  } else {
    const url = await subirArchivo(path.join(SALIDA, `${p.desde}.png`));
    await generarVideo({ modelo: VIDEO, prompt: p.prompt, frameInicial: url, frameFinal: url, aspectRatio: '16:9', resolucionApi: VIDEO_RES, duracion: VIDEO_SEG, rutaDestino: ruta });
  }
  console.log(`  listo: ${path.relative(process.cwd(), ruta)}`);
}
console.log('\n  Muestra terminada.\n');
