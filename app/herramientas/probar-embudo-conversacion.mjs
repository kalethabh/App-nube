// Conversación de WhatsApp del Embudo y su departamento en la Oficina: servidor aislado en modo prueba, producto e
// investigación sintéticos, sin IA real ni gasto. node app/herramientas/probar-embudo-conversacion.mjs
import fs from 'node:fs';
import path from 'node:path';
import cp from 'node:child_process';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import * as conv from '../server/lib/embudo/conversacion.js';
import { _paraPruebas } from '../server/lib/oficina-produccion.js';
const APP = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), RAIZ = path.dirname(APP);
const PUERTO = Number(process.env.PUERTO) || 4496, BASE = `http://127.0.0.1:${PUERTO}`;
let pasan = 0;
const check = async (nombre, fn) => { await fn(); pasan++; console.log('OK ' + nombre); };

// ---------------------------------------------------------------- 1. reglas puras (sin servidor)
const muestra = conv.deMuestra({ producto: 'X', titulos: { hero: { titulo: 'Hero' } } });
await check('La conversación de muestra pasa la validación de la IA', () => assert.deepEqual(conv.validarSalida(muestra).errores, []));
await check('Faltar una etapa o pasarse de largo no valida', () => {
  assert.equal(conv.validarSalida({ ...muestra, mensajes: muestra.mensajes.filter((m) => m.etapa !== 'oferta') }).ok, false);
  assert.equal(conv.validarSalida({ ...muestra, mensajes: [...muestra.mensajes, { etapa: 'cierre', texto: 'a'.repeat(1200) }] }).ok, false);
  assert.equal(conv.validarSalida({ mensajes: [{ etapa: 'oferta', texto: 'hola' }] }, { etapa: 'dolor' }).ok, false);
  assert.equal(conv.validarSalida({ mensajes: [{ etapa: 'dolor', texto: 'hola' }] }, { etapa: 'dolor' }).ok, true);
});
await check('Normaliza: orden de etapas, imagen válida, tiempos y horas de seguimiento', () => {
  const n = conv.normalizar({ mensajes: [{ etapa: 'seguimiento', texto: 's', horas: 0 }, { etapa: 'saludo', texto: 'h', imagen: 'otra', cuando: 'sin-respuesta' }, { etapa: 'nada', texto: 'x' }] });
  assert.deepEqual(n.mensajes.map((m) => m.etapa), ['saludo', 'seguimiento']);
  assert.equal(n.mensajes[0].imagen, null); assert.equal(n.mensajes[0].cuando, 'al-escribir');
  assert.equal(n.mensajes[1].horas, 24); assert.equal(n.mensajes[1].cuando, 'sin-respuesta');
});
await check('Las pruebas marcan promesas médicas, pendientes, variables e imágenes faltantes', () => {
  const c = conv.normalizar(muestra);
  c.mensajes[0].texto += ' Te cura al 100 % {cliente}';
  const p = conv.probar(c, []);
  assert.equal(p.ok, true);
  assert.ok(p.avisos.some((a) => /promesa médica/.test(a)));
  assert.ok(p.avisos.some((a) => /\{cliente\}/.test(a)));
  assert.ok(p.avisos.some((a) => /todavía no está generada/.test(a)));
  assert.ok(p.pendientes.includes('[precio x1]'));
  const sinCierre = conv.probar({ ...c, mensajes: c.mensajes.filter((m) => m.etapa !== 'cierre') }, []);
  assert.equal(sinCierre.ok, false);
});
await check('El encargo a la IA trae las seis etapas, las reglas de no inventar y el archivo de salida', () => {
  const t = conv.encargo({ material: 'temp/a/m.json', salida: 'temp/a/s.json' });
  for (const e of conv.ETAPAS) assert.match(t, new RegExp(`- ${e.id}:`));
  assert.match(t, /No inventes precios/); assert.match(t, /temp\/a\/s\.json/);
  assert.match(conv.encargo({ material: 'm', salida: 's', etapa: 'oferta', indicacion: 'más corto' }), /SOLO la etapa «oferta».*más corto/s);
});
await check('Exporta TXT legible, JSON con disparadores y CSV de respuestas rápidas', () => {
  const c = { ...conv.normalizar(muestra), version: 1 };
  const txt = conv.exportar(c, { producto: 'X', formato: 'txt' }).cuerpo;
  assert.match(txt, /SALUDO/); assert.match(txt, /Adjunta hero\.png/); assert.match(txt, /Si no responde en 72 h/);
  const j = JSON.parse(conv.exportar(c, { producto: 'X', formato: 'json', imagenes: { hero: '/u' } }).cuerpo);
  assert.equal(j.flujo[0].disparador.tipo, 'al-escribir'); assert.equal(j.flujo[0].imagen.url, '/u');
  assert.deepEqual(j.flujo.at(-1).disparador, { tipo: 'sin-respuesta', horas: 72 });
  const csv = conv.exportar(c, { producto: 'X', formato: 'csv' }).cuerpo;
  assert.match(csv, /^﻿"atajo","etapa","mensaje","imagen"/); assert.match(csv, /"\/saludo1"/); assert.match(csv, /"\/objecion1"/);
});
await check('La oficina arma la cadena de WhatsApp desde el estado real', () => {
  const c = conv.normalizar(muestra);
  const base = { id: 'e-1', nombre: 'X', imagenes: [], generandoImagenes: false, conImagenPedida: ['hero', 'dolor'] };
  const vacio = _paraPruebas.trabajoDeEmbudo({ ...base, conversacion: { estado: 'escribiendo', mensajes: [], objeciones: [], trabajo: { estado: 'escribiendo', tipo: 'completa' } } });
  assert.equal(vacio.estaciones['w-mensajes'], 'trabajando'); assert.equal(vacio.estado, 'activo');
  const lista = _paraPruebas.trabajoDeEmbudo({ ...base, generandoImagenes: true, conversacion: { estado: 'lista', ...c, pruebas: conv.probar(c, []), reescrituras: { oferta: 2 } } });
  assert.equal(lista.estaciones['w-mensajes'], 'hecho'); assert.equal(lista.estaciones['w-flujos'], 'trabajando'); assert.equal(lista.estaciones['w-pruebas'], 'hecho');
  assert.equal(lista.correcciones['w-optimizacion'], 2); assert.equal(lista.estado, 'te-necesita');
  const fin = _paraPruebas.trabajoDeEmbudo({ ...base, imagenes: ['hero', 'dolor'], conversacion: { estado: 'lista', ...c, pruebas: conv.probar(c, ['hero', 'dolor']), exportado: { fecha: new Date().toISOString() } } });
  assert.equal(fin.estaciones['w-flujos'], 'hecho'); assert.equal(fin.estaciones['w-automatizacion'], 'hecho'); assert.equal(fin.estado, 'listo');
  const error = _paraPruebas.trabajoDeEmbudo({ ...base, conversacion: { estado: 'error', mensajes: [], objeciones: [], trabajo: { estado: 'error', tipo: 'completa', error: 'sin IA' } } });
  assert.equal(error.estado, 'error'); assert.equal(error.error.mensaje, 'sin IA');
});

// ---------------------------------------------------------------- 2. de punta a punta con el servidor en modo prueba
const dir = fs.mkdtempSync(path.join(RAIZ, 'temp', '_probar-conversacion-'));
const envFile = path.join(RAIZ, '.env'), envPropio = !fs.existsSync(envFile);
if (envPropio) fs.writeFileSync(envFile, '# Prueba de conversación: claves falsas\nKIE_API_KEY=simulada\nELEVENLABS_API_KEY=simulada\n');
const env = { ...process.env };
for (const k of Object.keys(env)) if (/^(ANTHROPIC_|CLAUDE_CODE_OAUTH|KIE_|ELEVENLABS_|OPENAI_|CODEX_)/i.test(k)) delete env[k];
Object.assign(env, { PUERTO: String(PUERTO), ANUNCIOS_MODO_PRUEBA: '1', ANUNCIOS_BIBLIOTECA_PRUEBA: '1', ANUNCIOS_NO_RETOMAR: '1', ANUNCIOS_PRUEBA_LIMPIO: '1', ANUNCIOS_SIN_GUARDADO: '1', ANUNCIOS_CLAUDE_BIN: path.join(APP, 'server/claude/pruebas/claude-falso.js'), AIA_MOTOR: 'claude' });
const log = fs.createWriteStream(path.join(dir, 'servidor.log'));
const app = cp.spawn(process.execPath, ['server/index.js'], { cwd: APP, env, stdio: ['ignore', 'pipe', 'pipe'], detached: true });
app.stdout.pipe(log); app.stderr.pipe(log);
let productoId, embudoId;
const dormir = (ms) => new Promise((r) => setTimeout(r, ms));
async function pedir(ruta, { metodo, json, bytes, headers = {}, texto = false } = {}) {
  const r = await fetch(BASE + ruta, { method: metodo || (json || bytes ? 'POST' : 'GET'), headers: { ...(json ? { 'Content-Type': 'application/json' } : {}), ...headers }, body: json ? JSON.stringify(json) : bytes, signal: AbortSignal.timeout(60000) });
  return { st: r.status, tipo: r.headers.get('content-type'), disposicion: r.headers.get('content-disposition'), data: texto ? await r.text() : await r.json().catch(() => null) };
}
async function esperar() { for (let i = 0; i < 60; i++) { const e = (await pedir(`/api/embudos/${embudoId}`)).data; if (e.conversacion.estado !== 'escribiendo') return e; await dormir(300); } throw new Error('La conversación no terminó'); }
try {
  let arriba = false;
  for (let i = 0; i < 80 && !arriba; i++) { try { arriba = (await pedir('/api/estilos')).st === 200; } catch { /* arrancando */ } if (!arriba) await dormir(300); }
  assert.ok(arriba);
  let r = await pedir('/api/productos', { json: { nombre: 'Producto sintético WhatsApp', tipo: 'fisico' } }); productoId = r.data.id;
  const pd = path.join(RAIZ, 'temp/_productos', productoId), foto = path.join(dir, 'foto.png');
  cp.execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'lavfi', '-i', 'color=c=0x367c67:s=640x640', '-frames:v', '1', foto]);
  await pedir(`/api/productos/${productoId}/fotos/1`, { metodo: 'PUT', bytes: fs.readFileSync(foto), headers: { 'Content-Type': 'image/png' } });
  fs.writeFileSync(path.join(pd, 'ficha.json'), JSON.stringify({ nombre: 'Producto sintético WhatsApp', queEs: 'Serum de prueba', publico: 'Adultos' }));
  const secciones = ['hero', 'dolor', 'beneficios', 'ingredientes', 'uso'];
  const inv = { producto: 'Producto sintético WhatsApp', pais: 'Colombia', fecha: '2026-12-01', veredicto: { viable: 'si', texto: 'Prueba' }, alertas: ['Investigación sintética'], deseo_central: { frase: 'Cuidado' }, beneficio_principal: 'Sencillo', puntos_dolor: [1, 2, 3].map((n) => ({ dolor: 'Rutina ' + n, intensidad: 5 })), avatar: { nombre: 'Persona de prueba' }, titulos: Array.from({ length: 6 }, (_, i) => ({ titulo: 'Título ' + i, apoyo: 'Apoyo' })), fuentes: [], embudo: Object.fromEntries(secciones.map((s) => [s, [{ titulo: `${s}: mensaje`, subtitulo: `Propuesta ${s}`, elementos: [] }]])) };
  fs.mkdirSync(path.join(pd, 'investigacion'), { recursive: true });
  fs.writeFileSync(path.join(pd, 'investigacion', 'investigacion.json'), JSON.stringify(inv));
  r = await pedir('/api/embudos', { json: { productoId } }); assert.equal(r.st, 200, JSON.stringify(r.data)); embudoId = r.data.id;
  let e = r.data;
  await check('Un embudo nuevo empieza sin conversación', () => { assert.equal(e.conversacion.estado, 'sin'); assert.equal(e.conversacion.etapas.length, 6); });
  r = await pedir(`/api/embudos/${embudoId}/conversacion`, { json: { cv: 0, etapa: 'oferta' } });
  await check('No reescribe una etapa sin la conversación completa', () => assert.equal(r.st, 428));
  r = await pedir(`/api/embudos/${embudoId}/conversacion/exportar?formato=txt`);
  await check('No exporta sin conversación', () => assert.equal(r.st, 428));
  r = await pedir(`/api/embudos/${embudoId}/conversacion`, { json: { cv: e.conversacion.cv } }); assert.equal(r.st, 200, JSON.stringify(r.data));
  e = await esperar();
  const c = e.conversacion;
  await check('Escribe las seis etapas, objeciones y estrategia con sus supuestos', () => {
    assert.equal(c.estado, 'lista'); for (const et of conv.ETAPAS) assert.ok(c.mensajes.some((m) => m.etapa === et.id), et.id);
    assert.ok(c.objeciones.length >= 3); assert.ok(c.estrategia.supuestos.length); assert.equal(c.pruebas.ok, true);
    assert.ok(c.pruebas.avisos.some((a) => /todavía no está generada/.test(a)), 'avisa que faltan las imágenes');
  });
  r = await pedir(`/api/embudos/${embudoId}/conversacion`, { metodo: 'PUT', json: { cv: c.cv - 1, mensajes: c.mensajes } });
  await check('Una edición con versión vieja no pisa la conversación', () => assert.equal(r.st, 409));
  const editados = c.mensajes.map((m) => (m.etapa === 'oferta' ? { ...m, texto: '1 unidad: $89.900. ¿Te la envío?' } : m)).filter((m) => m.etapa !== 'cierre');
  r = await pedir(`/api/embudos/${embudoId}/conversacion`, { metodo: 'PUT', json: { cv: c.cv, mensajes: editados } }); assert.equal(r.st, 200);
  await check('Guardar sin la etapa de cierre deja la conversación bloqueada para exportar', () => { assert.equal(r.data.conversacion.pruebas.ok, false); assert.ok(r.data.conversacion.pruebas.bloqueos.some((b) => /Cierre/.test(b))); });
  r = await pedir(`/api/embudos/${embudoId}/conversacion/exportar?formato=csv`);
  await check('Con bloqueos no exporta', () => assert.equal(r.st, 409));
  e = (await pedir(`/api/embudos/${embudoId}`)).data;
  r = await pedir(`/api/embudos/${embudoId}/conversacion`, { metodo: 'PUT', json: { cv: e.conversacion.cv, mensajes: [...e.conversacion.mensajes, { etapa: 'cierre', texto: 'Envíame nombre, ciudad, dirección y teléfono.' }] } });
  await check('Las ediciones se guardan y el cierre vuelve a pasar las pruebas', () => { assert.equal(r.data.conversacion.pruebas.ok, true); assert.ok(r.data.conversacion.mensajes.some((m) => /\$89\.900/.test(m.texto))); assert.ok(r.data.conversacion.editado); });
  e = r.data;
  const antes = e.conversacion.mensajes.filter((m) => m.etapa !== 'oferta').map((m) => m.texto);
  r = await pedir(`/api/embudos/${embudoId}/conversacion`, { json: { cv: e.conversacion.cv, etapa: 'oferta', indicacion: 'más corta' } }); assert.equal(r.st, 200);
  e = await esperar();
  await check('Reescribir una etapa cambia solo esa etapa y queda en el historial', () => {
    assert.match(e.conversacion.mensajes.find((m) => m.etapa === 'oferta').texto, /reescrito: más corta/);
    assert.deepEqual(e.conversacion.mensajes.filter((m) => m.etapa !== 'oferta').map((m) => m.texto), antes);
    assert.equal(e.conversacion.reescrituras.oferta, 1);
    const guardado = JSON.parse(fs.readFileSync(path.join(RAIZ, `temp/_embudo-${embudoId}/embudo.json`)));
    assert.equal(guardado.conversacion.historial.length, 1);
  });
  for (const f of ['txt', 'json', 'csv']) {
    r = await pedir(`/api/embudos/${embudoId}/conversacion/exportar?formato=${f}`, { texto: true });
    await check(`Exporta ${f.toUpperCase()} como descarga`, () => { assert.equal(r.st, 200); assert.match(r.disposicion, /attachment/); if (f === 'json') assert.ok(JSON.parse(r.data).flujo.length); });
  }
  r = await pedir('/api/oficina');
  await check('En la oficina, Embudos de WhatsApp ya no está en construcción y muestra el trabajo', () => {
    const d = r.data.produccion.departamentos.find((x) => x.id === 'whatsapp');
    assert.ok(!d.pronto); assert.ok(d.estaciones.every((s) => s.hace));
    const t = d.trabajos.find((x) => x.id === `wa-${embudoId}`); assert.ok(t, 'trabajo del embudo');
    assert.equal(t.estaciones['w-automatizacion'], 'hecho'); assert.equal(t.estaciones['w-pruebas'], 'hecho');
    assert.ok(r.data.agentes.filter((a) => a.dep === 'whatsapp').every((a) => a.enEstacion !== 'pronto' && !/Próximamente/.test(a.hace)));
    assert.ok(!r.data.zonas.find((z) => z.id === 'whatsapp')?.pronto);
  });
  console.log(`\n${pasan}/${pasan} OK · sin gasto`);
} catch (err) {
  console.error(err); process.exitCode = 1; console.error('Registro de prueba:', path.join(dir, 'servidor.log'));
} finally {
  try { process.kill(-app.pid, 'SIGTERM'); } catch { app.kill('SIGTERM'); }
  await dormir(250); log.end();
  if (!process.exitCode) fs.rmSync(dir, { recursive: true, force: true });
  if (productoId) fs.rmSync(path.join(RAIZ, 'temp/_productos', productoId), { recursive: true, force: true });
  if (embudoId) fs.rmSync(path.join(RAIZ, `temp/_embudo-${embudoId}`), { recursive: true, force: true });
  fs.rmSync(path.join(RAIZ, 'temp', `_modo-prueba-${PUERTO}`), { recursive: true, force: true });
  if (envPropio) fs.rmSync(envFile, { force: true });
}
