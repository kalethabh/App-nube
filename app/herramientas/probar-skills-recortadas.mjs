// Las skills recortadas (entrevista y podcast, 2026-12-02): el SKILL.md quedó corto y el detalle largo pasó a
// .claude/skills/<skill>/apoyo/*.md, que la IA lee solo cuando llega a ese paso. Esta prueba comprueba, sin gastar
// nada (ANUNCIOS_MODO_PRUEBA=1, no llama a ninguna IA):
//   1. que no se perdió ni se cambió una sola letra: con el SKILL.md y sus archivos de apoyo se rearma la skill de
//      antes, byte por byte (su sha1 es el de la versión de antes del recorte);
//   2. que cada archivo de apoyo está nombrado en el SKILL.md con su ruta completa (Claude y ChatGPT lo piden por ahí);
//   3. dos guiones de ejemplo (un podcast y una entrevista): la tarea del guion que arma la app es la misma de antes,
//      Claude puede leer los archivos de apoyo y ChatGPT los recibe en «disponibles si los pides» (y puede pedirlos).
//
//   node app/herramientas/probar-skills-recortadas.mjs [--guardar <carpeta>]
//   --guardar: deja en <carpeta>/<ejemplo>/ la tarea (tarea.txt), lo que recibe ChatGPT (material.json) y las
//   instrucciones completas que alcanza la IA (instrucciones.md), para comparar dos corridas (antes y después).
process.env.ANUNCIOS_MODO_PRUEBA = '1';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const { armarSesionGuion } = await import('../server/lib/anuncios-nuevos.js');
const { traducir } = await import('../server/lib/ia/reglas.js');
const { armarMaterial } = await import('../server/lib/ia/material.js');

// el sha1 de cada SKILL.md tal como estaba antes del recorte (main, 2edc715)
const ANTES = {
  'anuncios-entrevista': { sha1: 'ee6442e3f2d12d2c4517efc2b53028089a043f18', bytes: 152036 },
  'anuncios-podcast': { sha1: '9a374c79252d0082e3eb4925efd2e89d92dfd71a', bytes: 119658 },
};
const TOPE_SKILL = 60 * 1024; // el SKILL.md recortado

const sha1 = (s) => crypto.createHash('sha1').update(s).digest('hex');
const leer = (rel) => fs.readFileSync(path.join(RAIZ, ...rel.split('/')), 'utf8');
let fallas = 0;
let total = 0;
function check(nombre, ok, detalle) {
  total++;
  if (ok) console.log(`  ok  ${nombre}`);
  else {
    fallas++;
    console.log(`  MAL ${nombre}${detalle === undefined ? '' : `\n      ${JSON.stringify(detalle).slice(0, 600)}`}`);
  }
}

const MOVIDO = /<!-- movido: (apoyo\/[a-z0-9-]+\.md) -->\r?\n[\s\S]*?<!-- \/movido -->\r?\n/g;
const ANADIDO = /<!-- añadido -->\r?\n[\s\S]*?<!-- \/añadido -->\r?\n/g;

/** Los archivos de apoyo de una skill, en el orden en que los nombra su SKILL.md. */
const apoyosDe = (skill) => [...leer(`.claude/skills/${skill}/SKILL.md`).matchAll(MOVIDO)].map((m) => `.claude/skills/${skill}/${m[1]}`);

/** Un archivo de apoyo sin su primera línea (el comentario que dice de dónde salió). */
const cuerpoDeApoyo = (rel) => leer(rel).replace(/^<!--[^\n]*-->\r?\n/, '');

/** La skill entera como la alcanza la IA: el SKILL.md con cada parte movida en su lugar (y sin lo añadido). */
function rearmar(skill) {
  return leer(`.claude/skills/${skill}/SKILL.md`)
    .replace(ANADIDO, '')
    .replace(MOVIDO, (_, rel) => cuerpoDeApoyo(`.claude/skills/${skill}/${rel}`));
}

// ---------------------------------------------------------------- 1 y 2: nada se perdió

for (const [skill, antes] of Object.entries(ANTES)) {
  console.log(`\n${skill}`);
  const skillMd = leer(`.claude/skills/${skill}/SKILL.md`);
  const apoyos = apoyosDe(skill);
  const rearmada = rearmar(skill);
  check(`se rearma igual que antes, byte por byte (${antes.bytes} bytes)`, sha1(rearmada) === antes.sha1 && Buffer.byteLength(rearmada) === antes.bytes, { sha1: sha1(rearmada), bytes: Buffer.byteLength(rearmada) });
  check(`el SKILL.md quedó corto: ${Math.round(Buffer.byteLength(skillMd) / 1024)} KB (antes ${Math.round(antes.bytes / 1024)} KB)`, apoyos.length > 0 && Buffer.byteLength(skillMd) <= TOPE_SKILL);
  check('empieza igual (el encabezado name/description no cambió)', skillMd.startsWith(rearmada.slice(0, rearmada.indexOf('\n---', 4) + 4)));
  const dirApoyo = path.join(RAIZ, '.claude', 'skills', skill, 'apoyo');
  const enCarpeta = (fs.existsSync(dirApoyo) ? fs.readdirSync(dirApoyo) : []).map((n) => `.claude/skills/${skill}/apoyo/${n}`).sort();
  check(`cada archivo de apoyo sale una vez en el SKILL.md (${apoyos.length})`, JSON.stringify([...apoyos].sort()) === JSON.stringify(enCarpeta) && new Set(apoyos).size === apoyos.length, { apoyos, enCarpeta });
  for (const rel of apoyos) {
    const bloque = skillMd.slice(skillMd.indexOf(`<!-- movido: ${rel.split('/').slice(-2).join('/')} -->`)).split('<!-- /movido -->')[0];
    check(`el aviso de ${rel.split('/').pop()} da su ruta completa y cuándo leerlo`, bloque.includes(`\`${rel}\``) && /\bL[ée]elo\b/.test(bloque));
    check(`${rel.split('/').pop()} dice de qué skill salió`, leer(rel).startsWith(`<!-- Parte de .claude/skills/${skill}/SKILL.md`));
  }
}

// ---------------------------------------------------------------- 3: dos guiones de ejemplo

// El podcast es el brief de un anuncio de verdad, tal cual; la entrevista, el mismo producto con el formulario lleno.
// Se arman en una carpeta de prueba (armar la tarea copia ahí la investigación del producto) que se borra al final.
const REAL = 'aguaje-complex-10x-podcast-20261113-1712';
const SLUG = '_prueba-skills-recortadas';
const CARPETA = path.join(RAIZ, 'temp', SLUG);
const briefReal = { ...JSON.parse(leer(`temp/${REAL}/app/brief.json`)), slug: SLUG };
fs.mkdirSync(path.join(CARPETA, 'app'), { recursive: true });
process.on('exit', () => fs.rmSync(CARPETA, { recursive: true, force: true }));
const EJEMPLOS = [
  { nombre: 'podcast', brief: briefReal },
  {
    nombre: 'entrevista',
    brief: {
      ...briefReal,
      estilo: 'entrevista',
      respuestas: { persona: 'Mujer de 35 que trabaja en una oficina y se siente hinchada después de almorzar', ciudad: 'Lima', idioma: 'Español', cta: 'Pídelo en el botón de abajo' },
      opciones: {},
    },
  },
];
const guardar = (() => {
  const i = process.argv.indexOf('--guardar');
  return i > 0 ? path.resolve(process.argv[i + 1]) : null;
})();

for (const ej of EJEMPLOS) {
  console.log(`\nguion de ejemplo: ${ej.nombre}`);
  const skill = `anuncios-${ej.brief.estilo}`;
  const o = armarSesionGuion(SLUG, { brief: ej.brief, foto: null });
  const reglas = traducir(o.permitidas, o.prohibidas || []);
  const mat = await armarMaterial(o, reglas, { convertir: false });
  const apoyos = fs.existsSync(path.join(RAIZ, '.claude', 'skills', skill, 'apoyo')) ? apoyosDe(skill) : [];
  check('la tarea nombra el SKILL.md de su estilo', o.prompt.includes(`.claude/skills/${skill}/SKILL.md`));
  check('ChatGPT recibe el SKILL.md pegado', mat.textos.some((t) => t.rel === `.claude/skills/${skill}/SKILL.md`), mat.textos.map((t) => t.rel));
  const pegados = mat.textos.map((t) => t.rel);
  check('ChatGPT recibe pegados la entrega y el manifiesto (siempre hacen falta en el guion)', apoyos.filter((r) => !r.endsWith('/producir.md')).every((r) => pegados.includes(r)), { pegados, apoyos });
  check('ChatGPT ve producir.md en «disponibles si los pides»', apoyos.filter((r) => r.endsWith('/producir.md')).every((r) => mat.aPedido.includes(r)), { aPedido: mat.aPedido, apoyos });
  check('Claude y ChatGPT pueden leer cada archivo de apoyo', apoyos.every((r) => reglas.puedeLeer(r).ok));
  check('la skill completa que alcanza la IA es la de antes, byte por byte', sha1(rearmar(skill)) === ANTES[skill].sha1);
  if (guardar) {
    const dir = path.join(guardar, ej.nombre);
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, 'tarea.txt'), o.prompt.replaceAll(RAIZ, '<raiz>'));
    fs.writeFileSync(path.join(dir, 'material.json'), JSON.stringify({ textos: mat.textos.map((t) => ({ rel: t.rel, bytes: t.bytes, sha1: sha1(t.contenido) })), aPedido: mat.aPedido }, null, 2) + '\n');
    fs.writeFileSync(path.join(dir, 'instrucciones.md'), rearmar(skill));
  }
}

console.log(`\n${total - fallas}/${total} bien`);
process.exit(fallas ? 1 : 0);
