// (2026-12-01d) Landing completa → conversación de WhatsApp con TODAS sus fotos y videos, sin generar ni pagar.
// Reglas puras (extraer, colocar, recomendar, exportar) y de punta a punta con un servidor aislado en modo prueba.
//   node app/herramientas/probar-embudo-medios.mjs
//   EMBUDO_UI=<carpeta> además guarda capturas de la pestaña Conversación (escritorio y celular).
import fs from 'node:fs';
import path from 'node:path';
import cp from 'node:child_process';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { mediosDeLanding } from '../server/lib/landings/medios.js';
import { colocar, recomendar, paraLaIA } from '../server/lib/embudo/medios.js';
import * as conv from '../server/lib/embudo/conversacion.js';
const APP = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), RAIZ = path.dirname(APP);
const PUERTO = Number(process.env.PUERTO) || 4498, BASE = `http://127.0.0.1:${PUERTO}`;
const dir = fs.mkdtempSync(path.join(RAIZ, 'temp', '_probar-embudo-medios-'));
const envFile = path.join(RAIZ, '.env'), envPropio = !fs.existsSync(envFile);
if (envPropio) fs.writeFileSync(envFile, '# Prueba de medios de la landing: claves falsas\nKIE_API_KEY=simulada\nELEVENLABS_API_KEY=simulada\n');
let pasan = 0, productoId = null, app = null, log = null;
const embudos = [], landings = [];
const dormir = (ms) => new Promise((r) => setTimeout(r, ms));
const check = async (nombre, fn) => { await fn(); pasan++; console.log('OK ' + nombre); };
async function pedir(ruta, { metodo, json, bytes, headers = {}, texto = false } = {}) { const r = await fetch(BASE + ruta, { method: metodo || (json || bytes ? 'POST' : 'GET'), headers: { ...(json ? { 'Content-Type': 'application/json' } : {}), ...headers }, body: json ? JSON.stringify(json) : bytes, signal: AbortSignal.timeout(60000) }); return { st: r.status, tipo: r.headers.get('content-type'), data: texto ? await r.text() : await r.json().catch(() => null) }; }
const ff = (...a) => cp.execFileSync('ffmpeg', ['-v', 'error', '-y', ...a]);
const png = (archivo, color, lado = 700) => { fs.mkdirSync(path.dirname(archivo), { recursive: true }); ff('-f', 'lavfi', '-i', `testsrc2=s=${lado}x${lado}`, '-vf', `drawbox=c=${color}:t=40`, '-frames:v', '1', archivo); };
const video = (archivo) => { fs.mkdirSync(path.dirname(archivo), { recursive: true }); ff('-f', 'lavfi', '-i', 'testsrc2=s=320x568:d=1', ...(archivo.endsWith('.webm') ? ['-c:v', 'libvpx-vp9'] : ['-c:v', 'libx264', '-pix_fmt', 'yuv420p']), archivo); };

// una landing como la deja la plantilla AMUNA: galería, barra social, testimonio, pasos, ingredientes, oferta, un video
function landingAmuna(carpeta) {
  for (const n of [1, 2, 3]) png(path.join(carpeta, `assets/galeria-0${n}.png`), ['red', 'green', 'blue'][n - 1]);
  png(path.join(carpeta, 'assets/avatar.png'), 'white', 300);
  png(path.join(carpeta, 'assets/testimonio.png'), 'yellow');
  png(path.join(carpeta, 'assets/paso-1.png'), 'orange'); png(path.join(carpeta, 'assets/paso-2.png'), 'pink');
  png(path.join(carpeta, 'assets/ingredientes.png'), 'cyan');
  png(path.join(carpeta, 'assets/doctora.png'), 'gray');
  png(path.join(carpeta, 'assets/garantia.png'), 'brown');
  png(path.join(carpeta, 'assets/logo.png'), 'black');
  video(path.join(carpeta, 'assets/uso.mp4'));
  video(path.join(carpeta, 'assets/cliente.webm'));
  fs.writeFileSync(path.join(carpeta, 'index.html'), `<html><body><main>
    <section class="galeria" data-seccion="galeria"><img id="gMain" src="assets/galeria-01.png" alt="Serum"><div>${[1, 2, 3].map((n) => `<button data-src="assets/galeria-0${n}.png"><img src="assets/galeria-0${n}.png"></button>`).join('')}</div></section>
    <div class="social" data-seccion="prueba-social"><img src="assets/avatar.png"></div>
    <article class="testi" data-seccion="testimonio-destacado"><img src="assets/testimonio.png"><b>Laura</b><p>Me encantó desde la primera semana.</p></article>
    <section data-seccion="oferta"><h2>Elige tu combo</h2><span class="foto"><img src="assets/galeria-01.png"></span></section>
    <section data-seccion="experiencias"><h2>Así lo usan</h2><video src="assets/uso.mp4" autoplay muted></video><video><source src="assets/cliente.webm"></video></section>
    <div data-seccion="ingredientes"><img src="assets/ingredientes.png" alt="Ingredientes"></div>
    <section data-seccion="pasos"><h2>Cómo se usa</h2><div class="paso"><img src="assets/paso-1.png"></div><div class="paso"><img src="assets/paso-2.png"></div></section>
    <section data-seccion="cuidado"><img src="assets/doctora.png" alt="Dra. Ana, dermatóloga"></section>
    <section data-seccion="compra-clara"><img src="assets/garantia.png" alt="Garantía"></section>
    <footer data-seccion="pie"><img src="assets/logo.png"></footer></main></body></html>`);
}

try {
  // ---------------------------------------------------------------- 1. reglas puras
  const amuna = path.join(dir, 'amuna');
  landingAmuna(amuna);
  const ms = mediosDeLanding(amuna);
  await check('Recoge TODAS las fotos y videos en orden de lectura, sin duplicados, avatares ni logos', () => {
    assert.deepEqual(ms.map((m) => m.archivo), ['assets/galeria-01.png', 'assets/galeria-02.png', 'assets/galeria-03.png', 'assets/testimonio.png', 'assets/uso.mp4', 'assets/cliente.webm', 'assets/ingredientes.png', 'assets/paso-1.png', 'assets/paso-2.png', 'assets/doctora.png', 'assets/garantia.png']);
  });
  await check('Cada medio sabe qué muestra (categoría), si es video y si es del carrusel', () => {
    const por = Object.fromEntries(ms.map((m) => [m.archivo.slice(7), m]));
    assert.equal(por['galeria-01.png'].categoria, 'producto'); assert.equal(por['galeria-01.png'].carrusel, true);
    assert.equal(por['testimonio.png'].categoria, 'testimonio'); assert.match(por['testimonio.png'].contexto, /Laura/);
    assert.equal(por['uso.mp4'].tipo, 'video'); assert.equal(por['cliente.webm'].tipo, 'video');
    assert.equal(por['paso-1.png'].categoria, 'uso'); assert.equal(por['ingredientes.png'].categoria, 'ingredientes');
    assert.equal(por['doctora.png'].categoria, 'experto'); assert.equal(por['garantia.png'].categoria, 'confianza');
  });
  const clonada = path.join(dir, 'clonada');
  png(path.join(clonada, 'a/r1.png'), 'red'); png(path.join(clonada, 'a/u1.png'), 'blue'); png(path.join(clonada, 'a/x.png'), 'green');
  fs.writeFileSync(path.join(clonada, 'index.html'), `<body><section class="reviews-block"><h2>Lo que dicen nuestras clientas</h2><img src="a/r1.png"></section>
    <section id="how-to-use"><h2>Modo de uso</h2><img src="a/u1.png"></section><section><h2>Hola</h2><img src="a/x.png"><img src="https://cdn.otra.com/z.png"></section></body>`);
  await check('En una landing clonada adivina la sección por sus clases y títulos', () => assert.deepEqual(mediosDeLanding(clonada).map((m) => m.categoria), ['testimonio', 'uso', 'otro']));

  // colocar en la conversación de muestra
  const medios = ms.map((m, i) => ({ ...m, archivo: `landing/${String(i + 1).padStart(2, '0')}-${(i + 1).toString(16).padStart(8, '0')}${path.extname(m.archivo).replace('.webm', '.mp4')}` }));
  const base = conv.normalizar({ ...conv.deMuestra({ producto: 'X' }), objeciones: [{ objecion: '¿Sí funciona?', respuesta: 'Mira lo que dicen.' }, { objecion: '¿Es seguro comprar?', respuesta: 'Pagas contra entrega.' }, { objecion: 'Está caro', respuesta: 'Rinde un mes.' }] });
  const r = colocar(base, medios, { imagenesListas: [] }); // ninguna imagen del embudo generada todavía
  const todos = [...r.mensajes, ...r.objeciones].flatMap((x) => x.medios);
  const etapaDe = (a) => r.mensajes.find((m) => m.medios.includes(a))?.etapa || (r.objeciones.some((o) => o.medios.includes(a)) ? 'objecion' : 'apoyo');
  const cat = (c) => medios.filter((m) => m.categoria === c).map((m) => etapaDe(m.archivo));
  await check('Coloca cada foto y video una sola vez, en la etapa donde vende', () => {
    assert.equal(new Set(todos).size, todos.length);
    assert.equal(r.colocados + r.extra.length, medios.length);
    assert.equal(etapaDe(medios[0].archivo), 'saludo');
    assert.ok(cat('uso').every((x) => x === 'prueba'), cat('uso').join());
    assert.equal(cat('testimonio')[0], 'prueba');
    assert.equal(cat('confianza')[0], 'cierre');
    assert.ok(cat('producto').includes('oferta'));
  });
  await check('Respeta el cupo de cada mensaje (saludo 1, prueba 3, contando la imagen del embudo si ya está hecha)', () => {
    for (const m of r.mensajes) assert.ok(m.medios.length <= { saludo: 1, dolor: 2, prueba: 3, oferta: 2, cierre: 1, seguimiento: 1 }[m.etapa], `${m.etapa}: ${m.medios.length}`);
    for (const o of r.objeciones) assert.ok(o.medios.length <= 2);
    const conHero = colocar(base, medios, { imagenesListas: ['hero'] });
    assert.equal(conHero.mensajes[0].medios.length, 0, 'con el Hero ya generado, el saludo no lleva otra foto');
  });
  const manual = { ...base, mensajes: base.mensajes.map((m) => (m.etapa === 'oferta' ? { ...m, medios: [medios[3].archivo] } : m)) };
  await check('Completar no toca lo elegido a mano; «desde cero» sí lo reparte de nuevo', () => {
    assert.deepEqual(colocar(manual, medios).mensajes.find((m) => m.etapa === 'oferta').medios[0], medios[3].archivo);
    assert.notDeepEqual(colocar(manual, medios, { rehacer: true }).mensajes.find((m) => m.etapa === 'oferta').medios[0], medios[3].archivo);
  });
  const pesados = medios.map((m) => (m.tipo === 'video' ? { ...m, pesado: true, bytes: 20 * 1048576 } : m));
  await check('Un video de más de 16 MB no se manda: queda aparte con la recomendación de recortarlo', () => {
    const rp = colocar(base, pesados);
    assert.ok(!rp.mensajes.flatMap((m) => m.medios).some((a) => a.endsWith('.mp4')));
    assert.ok(recomendar(rp, pesados, { extra: rp.extra }).some((x) => x.tipo === 'pesado' && /16 MB/.test(x.texto)));
    assert.ok(!paraLaIA(pesados).some((x) => x.tipo === 'video'));
  });
  await check('Recomienda lo que falta: dolor sin foto, sin videos, landing sin terminar', () => {
    const rec = recomendar(r, medios, { imagenesListas: [] });
    assert.ok(rec.some((x) => x.etapa === 'dolor' && /Punto de dolor/.test(x.texto)), JSON.stringify(rec));
    assert.ok(!rec.some((x) => x.tipo === 'video'));
    const soloFotos = medios.filter((m) => m.tipo === 'imagen');
    assert.ok(recomendar(colocar(base, soloFotos), soloFotos).some((x) => x.tipo === 'video'));
    assert.deepEqual(recomendar(base, [], { landing: 'sin' }).map((x) => x.tipo), ['landing']);
  });
  await check('Normaliza: solo medios de la landing vinculada, sin rutas raras ni repetidos', () => {
    const n = conv.normalizar({ mensajes: [{ etapa: 'saludo', texto: 'h', medios: [medios[0].archivo, medios[0].archivo, '../x.png', 'landing/99-deadbeef.png'] }], objeciones: [{ objecion: 'a', respuesta: 'b', medios: [medios[1].archivo] }] }, { medios });
    assert.deepEqual(n.mensajes[0].medios, [medios[0].archivo]); assert.deepEqual(n.objeciones[0].medios, [medios[1].archivo]);
  });
  await check('Exporta los adjuntos con nombre claro y el material de apoyo', () => {
    const c = { ...r, estrategia: {}, version: 1 };
    const txt = conv.exportar(c, { producto: 'X', formato: 'txt', medios }).cuerpo;
    assert.match(txt, /📎 Adjunta .*landing-01-producto\.png/); assert.match(txt, /landing-0\d-modo-de-uso\.png/);
    const j = JSON.parse(conv.exportar(c, { producto: 'X', formato: 'json', medios }).cuerpo);
    assert.ok(j.flujo.some((f) => f.medios.some((m) => m.tipo === 'video')));
    assert.equal(j.materialDeApoyo.length, r.extra.length);
    const csv = conv.exportar(c, { producto: 'X', formato: 'csv', medios }).cuerpo;
    assert.match(csv, /^﻿"atajo","etapa","mensaje","imagen"/);
  });

  // ---------------------------------------------------------------- 2. de punta a punta
  const env = { ...process.env };
  for (const k of Object.keys(env)) if (/^(ANTHROPIC_|CLAUDE_CODE_OAUTH|KIE_|ELEVENLABS_|OPENAI_|CODEX_)/i.test(k)) delete env[k];
  Object.assign(env, { PUERTO: String(PUERTO), ANUNCIOS_MODO_PRUEBA: '1', ANUNCIOS_BIBLIOTECA_PRUEBA: '1', ANUNCIOS_NO_RETOMAR: '1', ANUNCIOS_PRUEBA_LIMPIO: '1', ANUNCIOS_SIN_GUARDADO: '1', ANUNCIOS_CLAUDE_BIN: path.join(APP, 'server/claude/pruebas/claude-falso.js'), AIA_MOTOR: 'claude' });
  log = fs.createWriteStream(path.join(dir, 'servidor.log'));
  app = cp.spawn(process.execPath, ['server/index.js'], { cwd: APP, env, stdio: ['ignore', 'pipe', 'pipe'], detached: true }); app.stdout.pipe(log); app.stderr.pipe(log);
  let arriba = false; for (let i = 0; i < 80 && !arriba; i++) { try { arriba = (await pedir('/api/estilos')).st === 200; } catch { /* arrancando */ } if (!arriba) await dormir(300); }
  assert.ok(arriba, 'el servidor no arrancó');
  productoId = (await pedir('/api/productos', { json: { nombre: 'Producto sintético Medios', tipo: 'fisico' } })).data.id;
  const pd = path.join(RAIZ, 'temp/_productos', productoId), foto = path.join(dir, 'foto.png');
  png(foto, 'green', 640);
  await pedir(`/api/productos/${productoId}/fotos/1`, { metodo: 'PUT', bytes: fs.readFileSync(foto), headers: { 'Content-Type': 'image/png' } });
  fs.writeFileSync(path.join(pd, 'ficha.json'), JSON.stringify({ nombre: 'Producto sintético Medios', queEs: 'Serum de prueba', publico: 'Adultos' }));
  const secciones = ['hero', 'dolor', 'beneficios', 'ingredientes', 'uso'];
  const inv = { producto: 'Producto sintético Medios', pais: 'Colombia', fecha: '2026-12-01', veredicto: { viable: 'si', texto: 'Prueba' }, alertas: ['Investigación sintética'], deseo_central: { frase: 'Cuidado' }, beneficio_principal: 'Sencillo', puntos_dolor: [1, 2, 3].map((n) => ({ dolor: 'Rutina ' + n, intensidad: 5 })), avatar: { nombre: 'Persona de prueba' }, titulos: Array.from({ length: 6 }, (_, i) => ({ titulo: 'Título ' + i, apoyo: 'Apoyo' })), fuentes: [], embudo: Object.fromEntries(secciones.map((s) => [s, [{ titulo: `${s}: mensaje`, subtitulo: `Propuesta ${s}`, elementos: [] }]])) };
  fs.mkdirSync(path.join(pd, 'investigacion'), { recursive: true }); fs.writeFileSync(path.join(pd, 'investigacion/investigacion.json'), JSON.stringify(inv));

  // paso 2 antes del paso 1: embudo y conversación sin landing
  let e = (await pedir('/api/embudos', { json: { productoId } })).data; embudos.push(e.id);
  await check('Sin landing, la conversación lo dice y recomienda terminarla primero', () => { assert.equal(e.conversacion.landing.estado, 'sin'); assert.equal(e.conversacion.recomendaciones[0].tipo, 'landing'); });
  const esperar = async (id) => { for (let i = 0; i < 80; i++) { const x = (await pedir(`/api/embudos/${id}`)).data; if (x.conversacion.estado !== 'escribiendo') return x; await dormir(300); } throw new Error('no terminó'); };
  await pedir(`/api/embudos/${e.id}/conversacion`, { json: { cv: e.conversacion.cv } });
  e = await esperar(e.id);
  await check('Se puede escribir sin landing: sale sin fotos de la landing', () => { assert.equal(e.conversacion.estado, 'lista'); assert.ok(e.conversacion.mensajes.every((m) => !m.medios.length)); });
  let r2 = await pedir(`/api/embudos/${e.id}/conversacion/medios`, { json: { cv: e.conversacion.cv } });
  await check('Repartir medios sin landing se niega con un motivo claro', () => assert.equal(r2.st, 428));

  // paso 1: la landing queda lista (como la deja la app)
  const lid = `medios-prueba-${Date.now().toString(16)}`; landings.push(lid);
  const ld = path.join(RAIZ, 'temp/_landings', lid);
  landingAmuna(ld);
  fs.writeFileSync(path.join(ld, 'landing.json'), JSON.stringify({ id: lid, url: null, modo: 'crear', productoId, titulo: 'Landing sintética', creado: new Date().toISOString(), estado: 'lista', progreso: [] }));
  e = (await pedir(`/api/embudos/${e.id}`)).data;
  await check('Con la landing terminada sin traer, la ofrece para traerla', () => { assert.equal(e.conversacion.landing.estado, 'por-traer'); assert.equal(e.conversacion.landing.disponible, lid); });
  // al terminar la landing, la app la trae sola (misma función que usa landings/index.js)
  Object.assign(process.env, { PUERTO: String(PUERTO), ANUNCIOS_MODO_PRUEBA: '1', ANUNCIOS_SIN_GUARDADO: '1' });
  const { landingTerminada } = await import('../server/lib/embudo/index.js');
  await landingTerminada(lid, productoId);
  e = (await pedir(`/api/embudos/${e.id}`)).data;
  const ed = path.join(RAIZ, `temp/_embudo-${e.id}`);
  const cv = e.conversacion;
  await check('Al terminar la landing, sus 11 fotos y videos llegan al embudo y se reparten solos en la conversación existente', () => {
    assert.equal(cv.landing.estado, 'lista'); assert.equal(cv.landing.fotos, 9); assert.equal(cv.landing.videos, 2);
    assert.ok(cv.mensajes.some((m) => m.medios.length)); assert.equal(cv.colocacion?.automatica, true);
    assert.equal(cv.medios.filter((m) => m.usadoEn.length).length + cv.sinUsar.length, 11);
  });
  await check('El WebM pasa a MP4 para WhatsApp y los videos se sirven como video', async () => {
    const vids = cv.medios.filter((m) => m.tipo === 'video');
    assert.ok(vids.every((m) => m.archivo.endsWith('.mp4')), vids.map((m) => m.archivo).join());
    const v = await fetch(BASE + vids[1].url); assert.equal(v.status, 200); assert.match(v.headers.get('content-type'), /video\/mp4/);
    const d = await fetch(`${BASE}${vids[0].url}?descargar=1&nombre=${vids[0].nombre}`); assert.match(d.headers.get('content-disposition') || '', /landing-\d\d-testimonio\.mp4/);
  });
  await check('Nada se generó ni se cobró (sin trabajos ni presupuestos)', () => { const j = JSON.parse(fs.readFileSync(path.join(ed, 'embudo.json'))); assert.deepEqual(j.trabajos, {}); assert.deepEqual(j.presupuestos, {}); });

  // reescribir todo: la IA (aquí la muestra) + reparto automático
  await pedir(`/api/embudos/${e.id}/conversacion`, { json: { cv: e.conversacion.cv } });
  e = await esperar(e.id);
  await check('Al escribir la conversación con la landing lista, cada foto y video queda en su mejor etapa', () => {
    const c = e.conversacion;
    const en = (cat) => c.medios.filter((m) => m.categoria === cat).flatMap((m) => m.usadoEn.map((u) => u.etapa));
    assert.ok(en('uso').includes('prueba')); assert.ok(en('confianza').includes('cierre')); assert.ok(en('producto').includes('saludo'));
    assert.ok(en('testimonio').includes('prueba'));
    assert.equal(c.pruebas.ok, true);
    const material = fs.readdirSync(path.join(ed, 'conversacion')).filter((f) => f.endsWith('.fuente.json')).map((f) => JSON.parse(fs.readFileSync(path.join(ed, 'conversacion', f))));
    assert.ok(material.some((m) => m.mediosDeLaLanding?.length === 11), 'la IA recibe la lista de fotos y videos');
  });
  // editar a mano: elegir otro medio y quitar uno; uno ajeno se descarta
  const c0 = e.conversacion;
  const ajeno = 'landing/77-deadbeef.png';
  const oferta = c0.mensajes.find((m) => m.etapa === 'oferta');
  const editados = c0.mensajes.map((m) => (m.id === oferta.id ? { ...m, medios: [c0.medios[9].archivo, ajeno] } : { ...m, medios: (m.medios || []).filter((a) => a !== c0.medios[9].archivo) }));
  r2 = await pedir(`/api/embudos/${e.id}/conversacion`, { metodo: 'PUT', json: { cv: c0.cv, mensajes: editados, objeciones: c0.objeciones } });
  assert.equal(r2.st, 200, JSON.stringify(r2.data)); e = r2.data;
  await check('Editar un mensaje cambia sus fotos; las que no son de la landing se descartan', () => assert.deepEqual(e.conversacion.mensajes.find((m) => m.id === oferta.id).medios, [c0.medios[9].archivo]));
  r2 = await pedir(`/api/embudos/${e.id}/conversacion/medios`, { json: { cv: e.conversacion.cv } });
  await check('«Poner las que faltan» respeta lo elegido a mano', () => { assert.equal(r2.st, 200); assert.deepEqual(r2.data.conversacion.mensajes.find((m) => m.id === oferta.id).medios[0], c0.medios[9].archivo); });
  r2 = await pedir(`/api/embudos/${e.id}/conversacion/medios`, { json: { cv: r2.data.conversacion.cv - 1, rehacer: true } });
  await check('Repartir con una versión vieja no pisa nada', () => assert.equal(r2.st, 409));

  // exportar
  const txt = await pedir(`/api/embudos/${e.id}/conversacion/exportar?formato=txt`, { texto: true });
  const js = await pedir(`/api/embudos/${e.id}/conversacion/exportar?formato=json`);
  await check('La guía y el flujo exportados llevan las fotos y videos de cada mensaje', () => {
    assert.match(txt.data, /📎 Adjunta .*landing-\d\d-/); assert.match(txt.data, /\(video\)/);
    assert.ok(js.data.flujo.some((f) => f.medios.length)); assert.ok(js.data.flujo.flatMap((f) => f.medios).every((m) => m.url && /^landing-\d\d-/.test(m.archivo)));
  });

  // quitar la landing: la conversación suelta sus fotos y las copias se borran
  e = (await pedir(`/api/embudos/${e.id}`)).data;
  r2 = await pedir(`/api/embudos/${e.id}/landing`, { json: { version: e.version, landingId: null } });
  await check('Desvincular la landing quita sus fotos de la conversación y borra las copias', () => { assert.ok(r2.data.conversacion.mensajes.every((m) => !m.medios.length)); assert.deepEqual(fs.readdirSync(path.join(ed, 'landing')), []); });

  if (process.env.EMBUDO_UI) {
    // vuelve a traerla y fotografía la pestaña
    e = (await pedir(`/api/embudos/${e.id}`)).data;
    await pedir(`/api/embudos/${e.id}/landing`, { json: { version: e.version, landingId: lid } });
    let chromium;
    try { ({ chromium } = await import('playwright')); } catch { ({ chromium } = await import('playwright-core')); }
    const nav = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});
    try {
      for (const [nombre, vp] of [['escritorio', { width: 1280, height: 900 }], ['celular', { width: 390, height: 844 }]]) {
        const pg = await nav.newPage({ viewport: vp });
        const errores = []; pg.on('pageerror', (x) => errores.push(String(x)));
        await pg.route('**/api/ajustes', async (route) => { try { const res = await route.fetch(); await route.fulfill({ response: res, json: { ...await res.json(), bienvenidaVista: true } }); } catch { /* cierre */ } });
        await pg.goto(`${BASE}/#/embudo-whatsapp/${e.id}?vista=conversacion`);
        await pg.waitForSelector('.wa-medios__lista img', { timeout: 15000 });
        await pg.waitForTimeout(600);
        await pg.locator('.wa-cabecera').screenshot({ path: path.join(process.env.EMBUDO_UI, `pasos-${nombre}.png`) });
        await pg.locator('.wa-medios').screenshot({ path: path.join(process.env.EMBUDO_UI, `medios-${nombre}.png`) });
        await pg.locator('#etapa-prueba').screenshot({ path: path.join(process.env.EMBUDO_UI, `prueba-${nombre}.png`) });
        const ancho = await pg.evaluate(() => Math.max(...[...document.querySelectorAll('.wa, .wa *')].map((n) => Math.round(n.getBoundingClientRect().right))));
        await check(`Interfaz (${nombre}): pasos, fotos y videos visibles, sin errores ni desborde`, () => { assert.deepEqual(errores, []); assert.ok(ancho <= vp.width + 1, `ancho ${ancho}`); });
        await pg.close();
      }
    } finally { await nav.close(); }
  }

  console.log(`\n${pasan}/${pasan} OK · sin gasto`);
} catch (err) {
  console.error(err); process.exitCode = 1; console.error('Registro de prueba:', path.join(dir, 'servidor.log'));
} finally {
  if (app) { try { process.kill(-app.pid, 'SIGTERM'); } catch { app.kill('SIGTERM'); } await dormir(250); }
  log?.end();
  if (!process.exitCode) fs.rmSync(dir, { recursive: true, force: true });
  if (productoId) fs.rmSync(path.join(RAIZ, 'temp/_productos', productoId), { recursive: true, force: true });
  for (const id of embudos) fs.rmSync(path.join(RAIZ, `temp/_embudo-${id}`), { recursive: true, force: true });
  for (const id of landings) fs.rmSync(path.join(RAIZ, 'temp/_landings', id), { recursive: true, force: true });
  fs.rmSync(path.join(RAIZ, 'temp', `_modo-prueba-${PUERTO}`), { recursive: true, force: true });
  if (envPropio) fs.rmSync(envFile, { force: true });
}
