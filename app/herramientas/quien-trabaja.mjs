#!/usr/bin/env node
// QUIÉN ESTÁ TRABAJANDO (2026-12-02). Dos cuentas de Claude desarrollan Kads Studio a la vez (cuenta A y cuenta B).
// Lo único que ven las dos es GitHub, así que el trabajo en curso se lee de las ramas `ag/*` del repositorio:
//   - una rama `ag/<agente>/<tema>` con cambios que `main` todavía no tiene = trabajo en curso;
//   - su commit «[RESERVA] AG-<agente> · cuenta <A|B> · toca: <carpetas o archivos>» dice quién la tomó y qué piensa tocar.
//
//   node app/herramientas/quien-trabaja.mjs                    tabla del trabajo en curso
//   node app/herramientas/quien-trabaja.mjs --chequear a/,b.js  ¿alguien más está tocando eso? (sale con código 1 si sí)
//   node app/herramientas/quien-trabaja.mjs --json              lo mismo, en JSON
//
// Solo lee: hace `git fetch` de main y de las ramas ag/* y nunca cambia nada.
import { execFileSync } from 'node:child_process';

const git = (...a) => execFileSync('git', a, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
const intenta = (...a) => { try { return git(...a); } catch { return null; } };

const args = process.argv.slice(2);
const json = args.includes('--json');
const iChequear = args.indexOf('--chequear');
const aChequear = iChequear >= 0 ? (args[iChequear + 1] || '').split(',').map((s) => s.trim()).filter(Boolean) : [];

// 1. Traer lo último (con historia suficiente para comparar con main).
intenta('fetch', '-q', '--depth=300', 'origin', 'main');
intenta('fetch', '-q', '--depth=300', 'origin', '+refs/heads/ag/*:refs/remotes/origin/ag/*');
intenta('remote', 'prune', 'origin');

const ramas = (intenta('for-each-ref', '--format=%(refname:short)|%(committerdate:iso8601)', 'refs/remotes/origin/ag') || '')
  .split('\n').filter(Boolean).map((l) => { const [ref, fecha] = l.split('|'); return { ref, fecha }; });

const RE = /\[RESERVA\]\s*AG-([\w-]+)\s*·\s*cuenta\s*([AB])\s*·\s*toca:\s*(.+)/i;
const enCurso = [];
for (const { ref, fecha } of ramas) {
  const base = intenta('merge-base', 'origin/main', ref);
  let archivos;
  if (base) archivos = (intenta('diff', '--name-only', `${base}`, ref) || '').split('\n').filter(Boolean);
  else archivos = null; // sin historia común suficiente: se muestra como «revisar a mano»
  if (archivos && archivos.length === 0) continue; // ya está en main (fusionada) o no tiene cambios
  const mensajes = intenta('log', '--format=%B%x00', base ? `${base}..${ref}` : '-30', ...(base ? [] : [ref])) || '';
  const reserva = mensajes.split('\0').map((m) => m.match(RE)).find(Boolean);
  enCurso.push({
    rama: ref.replace(/^origin\//, ''),
    agente: reserva ? `AG-${reserva[1]}` : `AG-${ref.split('/')[2] || '?'}`,
    cuenta: reserva ? reserva[2].toUpperCase() : '?',
    reserva: reserva ? reserva[3].split(',').map((s) => s.trim()).filter(Boolean) : [],
    archivos,
    fecha,
  });
}

const toca = (t, ruta) => ruta === t || ruta.startsWith(t.endsWith('/') ? t : `${t}/`) || t.startsWith(ruta.endsWith('/') ? ruta : `${ruta}/`);
const choques = aChequear.length
  ? enCurso.map((t) => ({ ...t, en: aChequear.filter((r) => [...t.reserva, ...(t.archivos || [])].some((x) => toca(x, r))) })).filter((t) => t.en.length)
  : [];

if (json) {
  console.log(JSON.stringify({ enCurso, choques }, null, 2));
} else {
  if (!enCurso.length) console.log('No hay trabajo en curso en ramas ag/*: todo está en main.');
  for (const t of enCurso) {
    console.log(`\n${t.agente} · cuenta ${t.cuenta} · ${t.rama} (último cambio ${t.fecha})`);
    if (t.reserva.length) console.log(`  reservó: ${t.reserva.join(', ')}`);
    else console.log('  sin commit [RESERVA]: pregunta de quién es antes de tocar lo mismo');
    if (t.archivos === null) console.log('  archivos: no se pudo comparar con main (revisa la rama a mano)');
    else console.log(`  archivos cambiados (${t.archivos.length}): ${t.archivos.slice(0, 12).join(', ')}${t.archivos.length > 12 ? ', …' : ''}`);
  }
  if (aChequear.length) {
    if (!choques.length) console.log(`\nLibre: nadie está tocando ${aChequear.join(', ')}.`);
    else for (const c of choques) console.log(`\nCHOCA con ${c.agente} (cuenta ${c.cuenta}, ${c.rama}) en: ${c.en.join(', ')}`);
  }
}
process.exit(choques.length ? 1 : 0);
