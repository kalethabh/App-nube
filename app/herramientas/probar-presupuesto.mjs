// grupos: rapido nube
// T23 / NUBE-016 «Nunca gastar más de lo ya pagado» (D-045; T54: D-071 y D-072): vigila que nada del repositorio pida más de lo incluido
// en Vercel Pro y en Supabase Free (organización gratis aparte, sin Micro ni tope de gasto), y que la guía del dueño ponga el tope de Vercel y
// el plan gratis de Supabase antes de crear o encender algo, con los límites del plan gratis (50 MB por archivo, 700 MB al importar) y qué hacer si el proyecto se pausa.
// No entra a ninguna cuenta, no gasta, no lee .env y no toca la red: solo lee archivos del repositorio.
//
//   node app/herramientas/probar-presupuesto.mjs                      revisa este repositorio
//   node app/herramientas/probar-presupuesto.mjs --raiz <carpeta>     revisa otra copia (para probar copias alteradas)
//
// Parte 1, vercel.json: falla y dice cuál si pide más de 8 GB de memoria, otra región que iad1, un servicio nuevo
// (daemon, función, cron, imágenes, microfrontends…), un complemento de pago en package.json, o el motor encendido de arranque.
// Parte 2, la guía: el tope de Vercel y el plan gratis de Supabase van antes de crear o encender, las órdenes de detenerse están, la guía no manda
// elegir Micro ni encender un Spend Cap ni subir el límite a 2 GB, y cada comando, variable, opción y archivo que menciona existe en el código. Parte 3: la prueba se prueba a sí misma con copias alteradas en memoria.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const AQUI = path.dirname(fileURLToPath(import.meta.url));
const iRaiz = process.argv.indexOf('--raiz');
const RAIZ = path.resolve(iRaiz >= 0 ? process.argv[iRaiz + 1] || '' : path.join(AQUI, '..', '..'));
const GUIA = 'deploy/VERCEL-PRO-PASO-A-PASO.md';

// Lo único aprobado (D-045, NUBE-016). Cambiar algo de aquí es una decisión del dueño, no de quien edita vercel.json.
const REGION = 'iad1';
const MAX_BYTES = 8 * 2 ** 30; // 8 GB de memoria por instancia
const DAEMONS_OK = ['motor'];
const FUNCIONES_OK = ['api/puerta.mjs'];
const CLAVES_OK = new Set(['$schema', 'build', 'buildCommand', 'installCommand', 'outputDirectory', 'framework', 'regions', 'functions',
  'daemons', 'routes', 'rewrites', 'redirects', 'headers', 'cleanUrls', 'trailingSlash', 'git', 'github', 'ignoreCommand', 'public']);
const SERVICIOS_QUE_COBRAN = {crons: 'tareas programadas (Cron Jobs)', images: 'optimización de imágenes', microfrontends: 'microfrontends',
  services: 'servicios', experimentalServices: 'servicios experimentales', queues: 'colas', flags: 'banderas de funciones',
  functionFailoverRegions: 'regiones de respaldo (otra región)'};
const COMPLEMENTOS = /^(@vercel\/(blob|kv|postgres|edge-config|analytics|speed-insights|sandbox|queue)|@upstash\/redis|@neondatabase\/serverless)$/;

// ---------- Parte 1: vercel.json ----------
// Devuelve la lista de problemas, cada uno con la frase que verá la persona.
export function memoriaEnBytes(valor, enMegas = false) {
  if (typeof valor === 'number') return enMegas ? valor * 2 ** 20 : null;
  const m = /^\s*(\d+(?:\.\d+)?)\s*(Ki|Mi|Gi|Ti|K|M|G|T)?(?:i?B)?\s*$/.exec(String(valor));
  if (!m) return null;
  const u = {Ki: 2 ** 10, Mi: 2 ** 20, Gi: 2 ** 30, Ti: 2 ** 40, K: 1e3, M: 1e6, G: 1e9, T: 1e12}[m[2]] || 1;
  // «8GB» y «8G» son decimales; «8Gi» y «8GiB» son binarios. El sufijo «iB» sin «i» antes ya quedó dentro de m[2].
  return Number(m[1]) * u;
}
export function revisarVercel(cfg, {archivosApi = [], paquetes = {}} = {}) {
  const p = [];
  if (!cfg || typeof cfg !== 'object' || Array.isArray(cfg)) return ['vercel.json no se puede leer como un objeto'];
  for (const k of Object.keys(cfg)) {
    if (CLAVES_OK.has(k)) continue;
    p.push(SERVICIOS_QUE_COBRAN[k] ? `servicio nuevo: «${k}» (${SERVICIOS_QUE_COBRAN[k]}) cobra aparte`
      : `clave nueva en vercel.json: «${k}»; no está aprobada y podría ser un servicio que cobra aparte`);
  }
  // Despliegues automáticos (D-075): solo main compila. Un `false` general frenaría también a main (la nube dejaría de actualizarse sola); un mapa sin «**» dejaría compilar
  // las ramas con «/» (ag/…), porque con minimatch «*» no cruza la barra. Una rama que no coincide con ninguna regla compila.
  const de = cfg.git?.deploymentEnabled;
  if (de === false) p.push('git.deploymentEnabled en false apaga también a main: la nube no se actualizaría sola');
  else if (!de || typeof de !== 'object' || Array.isArray(de)) p.push('falta git.deploymentEnabled por rama: sin él, cada rama que se suba compila y gasta');
  else {
    if (de.main !== true) p.push('git.deploymentEnabled no deja compilar a main');
    if (de['**'] !== false) p.push('git.deploymentEnabled no apaga «**»: las ramas con «/» (ag/…) compilarían');
    if (de['*'] !== false) p.push('git.deploymentEnabled no apaga «*»: las ramas sin «/» compilarían');
    for (const [rama, v] of Object.entries(de)) if (rama !== 'main' && v !== false) p.push(`git.deploymentEnabled enciende la rama «${rama}»; solo main compila`);
  }
  if (cfg.github?.enabled !== undefined) p.push('github.enabled (obsoleta) puede cerrar también a main; se usa git.deploymentEnabled');
  // Memoria: cualquier campo «memory» en cualquier parte.
  const mirar = (v, ruta) => {
    if (!v || typeof v !== 'object') return;
    for (const [k, x] of Object.entries(v)) {
      const r = [...ruta, k];
      if (k === 'memory') {
        const bytes = memoriaEnBytes(x, ruta[0] === 'functions');
        if (bytes === null) p.push(`no entiendo la memoria «${x}» en ${r.join('.')}; usa un valor como 8Gi o menos`);
        else if (bytes > MAX_BYTES) p.push(`pide más de 8 GB de memoria: ${x} en ${r.join('.')} (${(bytes / 2 ** 30).toFixed(1)} GB)`);
      } else mirar(x, r);
    }
  };
  mirar(cfg, []);
  // Regiones: todas deben ser iad1.
  const regiones = [];
  if (!Array.isArray(cfg.regions) || !cfg.regions.length) p.push(`no fija la región ${REGION} en «regions»`);
  else regiones.push(...cfg.regions.map(r => ['regions', r]));
  for (const [f, v] of Object.entries(cfg.functions || {})) for (const r of v?.regions || []) regiones.push([`functions.${f}.regions`, r]);
  for (const [d, v] of Object.entries(cfg.daemons || {})) {
    if (v?.instances && typeof v.instances === 'object') for (const r of Object.keys(v.instances)) regiones.push([`daemons.${d}.instances`, r]);
  }
  for (const [donde, r] of regiones) if (r !== REGION) p.push(`otra región: «${r}» en ${donde}; solo se permite ${REGION}`);
  // Daemons: solo el motor, una instancia como máximo y apagado de arranque.
  for (const [d, v] of Object.entries(cfg.daemons || {})) {
    if (!DAEMONS_OK.includes(d)) { p.push(`servicio nuevo: el daemon «${d}»; solo existe «${DAEMONS_OK.join('», «')}»`); continue; }
    const inst = v?.instances;
    if (!inst || typeof inst !== 'object') { p.push(`el daemon «${d}» no declara sus instancias por región`); continue; }
    const total = Object.values(inst).reduce((s, n) => s + Number(n || 0), 0);
    if (total > 1) p.push(`pide ${total} instancias del daemon «${d}»; el máximo es 1 (con 8 GB cada una, serían más de 8 GB)`);
    else if (total === 1) p.push(`el daemon «${d}» arranca encendido (instancias en 1): gastaría unos 0,17 USD por hora sin parar y los 20 USD incluidos no alcanzan; debe arrancar en 0`);
    if (!v?.resources?.requests?.memory) p.push(`el daemon «${d}» no declara su memoria; debe pedir 8Gi o menos`);
  }
  // Funciones y archivos de api/: solo la puerta.
  for (const f of Object.keys(cfg.functions || {})) if (!FUNCIONES_OK.includes(f)) p.push(`servicio nuevo: la función «${f}» en vercel.json`);
  for (const f of archivosApi) if (!FUNCIONES_OK.includes(`api/${f}`)) p.push(`servicio nuevo: «api/${f}» es una función nueva`);
  // Complementos de pago en las dependencias.
  for (const [archivo, deps] of Object.entries(paquetes)) for (const d of Object.keys(deps)) {
    if (COMPLEMENTOS.test(d)) p.push(`complemento que cobra: «${d}» en ${archivo}`);
  }
  return p;
}

// ---------- Parte 2: la guía ----------
const ACCIONES = [/New project/, /\bScale\b/, /importar-nube/, /SQL Editor/, /Environment Variables/, /Redeploy/];
const ORDEN = 'DETENTE Y AVISA';
export function revisarGuia(t, {existeArchivo = () => true, codigo = '', acciones = [], pagina = ''} = {}) {
  const p = [];
  const lineas = t.split('\n');
  // 1. Los dos topes, antes de crear o encender.
  const primeraAccion = Math.min(...ACCIONES.map(r => { const i = t.search(r); return i < 0 ? Infinity : i; }));
  const vercel = t.search(/Add Budget/), supa = t.search(/organización gratis, aparte de Control EFFI/);
  if (vercel < 0) p.push('la guía no explica el tope de Vercel (Add Budget)');
  else if (vercel > primeraAccion) p.push('el tope de Vercel aparece después de crear o encender algo');
  if (supa < 0) p.push('la guía no explica la organización gratis de Supabase, aparte de Control EFFI');
  else if (supa > primeraAccion) p.push('la organización gratis de Supabase aparece después de crear o encender algo');
  if (!/Pause production/.test(t)) p.push('el tope de Vercel no pide activar Pause production');
  if (!/\*\*Project\*\*/.test(t) || !/no \*\*Team\*\*/.test(t)) p.push('el tope de Vercel no distingue el presupuesto de proyecto del de equipo');
  // 2. Las cuentas del tope y las órdenes de detenerse.
  if (!/18 USD menos X/.test(t) || !/15 USD/.test(t)) p.push('falta la cuenta del tope: el menor entre 15 USD y 18 USD menos lo que gastan los otros proyectos');
  if (!/por debajo de 10 USD/.test(t)) p.push('falta decir que con menos de 10 USD disponibles Kads no se enciende');
  if (!lineas.some(l => l.includes(ORDEN) && /más de 8 USD/.test(l))) p.push(`falta la orden «${ORDEN}» cuando los otros proyectos de Vercel gastan más de 8 USD`);
  if (!lineas.some(l => l.includes(ORDEN) && /tarjeta/.test(l))) p.push(`falta la orden «${ORDEN}» cuando Supabase pide una tarjeta o un plan de pago`);
  // 3. Lo que la guía debe traer.
  const debe = [['Basic', 'la máquina de construcción Basic'], ['plan **Free**', 'el plan Free de Supabase'], ['1 GB', 'el límite de 1 GB de archivos'], ['5 GB', 'el límite de 5 GB de descarga al mes'],
    ['500 MB', 'el límite de 500 MB de base de datos'], ['50 MB', 'el límite de 50 MB por archivo'], ['700 MB', 'el límite de 700 MB al importar y para el aviso'],
    ['--solo-pesar', 'cómo pesar antes de subir'], ['--incluir', 'cómo elegir más después'], ['solo con tus productos', 'que la nube empieza solo con los productos'],
    ['.anuncios-github', 'que las copias de GitHub nunca se suben'], ['_cuentas', 'que las sesiones y claves nunca se suben'], ['--reemplazar', 'cómo reemplazar y que hay que elegir qué queda'],
    ['30 versiones', 'qué conserva la poda (30 versiones recientes y una por día)'], ['Restore project', 'reanudar el proyecto de Supabase pausado'], ['Pausa tras 1 semana sin uso', 'la pausa tras 1 semana sin uso'],
    ['ninguna copia automática', 'que el plan gratis no hace copias automáticas'], ['Qué pasa al llegar a un límite', 'qué pasa al llegar a un límite'],
    ['cuatro SQL', 'los cuatro SQL'], ['90 a 100', 'las horas de motor con tope de 18 USD'], ['75 a 80', 'las horas de motor con tope de 15 USD'],
    ['0,17 USD', 'el costo por hora del motor'], ['copiar-nube', 'la copia semanal'], ['Resume Project', 'reanudar el proyecto de Vercel pausado cada mes'],
    ['Clear scaling overrides', 'cómo apagar el motor']];
  for (const [x, d] of debe) if (!t.includes(x)) p.push(`falta ${d} («${x}»)`);
  const sql = ['supabase-kads.sql', 'supabase-permisos-google.sql', 'supabase-motor.sql', 'supabase-motor-2.sql'];
  const pos = sql.map(s => t.indexOf('`' + s + '`'));
  if (pos.some(i => i < 0) || pos.some((x, i) => i && x < pos[i - 1])) p.push('los cuatro SQL no están todos y en este orden: ' + sql.join(', '));
  if (!/KADS_ETAPA/.test(t) || !/\| 1 \| .*\n\| 2 \| .*\n\| 3 \| .*\n\| 4 \| .*\n\| 5 \|/.test(t)) p.push('falta la tabla de etapas 1 a 5 con KADS_ETAPA');
  const etapas = ['Encender y entrar', 'Anuncio de imagen', 'Landing', 'Video', 'Las demás'].map(x => t.indexOf('| ' + x + ' |'));
  if (etapas.some(i => i < 0) || etapas.some((x, i) => i && x < etapas[i - 1])) p.push('las etapas no están en el orden: encender y entrar, anuncio de imagen, landing, video, las demás');
  // 3b. La nube se actualiza sola desde main (D-075): sin botón y sin enlace de despliegue.
  for (const [x, d] of [['se actualiza sola', 'que la nube se actualiza sola'], ['Only build production', 'el paso a «Only build production» al abrir la etapa 1'], ["Don't build anything", 'que hasta la etapa 1 sigue en «Don\'t build anything»'],
    ['copias de Kads ya instaladas', 'que fusionar en main también publica a las copias instaladas y pide tu «sí»'], ['Redeploy', 'que cambiar KADS_ETAPA se aplica con Redeploy'], ['Recargar', 'que la página abierta ofrece Recargar'], ['No verificado todavía', 'lo que no se ha verificado de Vercel']])
    if (!t.includes(x)) p.push(`falta ${d} («${x}»)`);
  // 4. Lo que ya no debe estar.
  if (/Create Hook|Crear el Deploy Hook|pega `?KADS_DEPLOY_HOOK/i.test(t)) p.push('manda crear un Deploy Hook o pegar KADS_DEPLOY_HOOK; la nube se actualiza sola desde main y ya no hay enlace de despliegue');
  if (/pulsa[^\n]{0,20}\*\*Actualizar\*\*[^\n]{0,40}en Kads|botón \*\*Actualizar\*\* de Kads/i.test(t.replace(/\(botón Actualizar\)/g, ''))) p.push('manda pulsar el botón Actualizar de Kads en la nube; ahí no existe (la Mac y las copias instaladas sí lo tienen)');
  if(/poda[^\n]{0,80}a los 10 minutos|a los 10 minutos de encender/.test(t)) p.push('promete que la poda libera lo anterior a los 10 minutos; en realidad conserva 30 versiones y una por día durante 7 días');
  if (/Supabase Pro|25 USD al mes/.test(t)) p.push('habla de Supabase Pro o de 25 USD al mes; Kads usa el plan gratis (D-071)');
  if (/\*\*Micro\*\*|Compute Size|Deja el \*\*Spend Cap\*\* encendido|Cost Control/.test(t)) p.push('manda elegir la máquina Micro o encender el Spend Cap; en el plan gratis no existen (D-071)');
  if (/(?:límite|Global file size limit)[^\n]*\b2 GB/i.test(t) || /\b4 GB\b/.test(t)) p.push('menciona el límite de archivos de 2 GB o el aviso de 4 GB; hoy son 50 MB por archivo y 700 MB (D-072)');
  if (/siempre encendid/i.test(t)) p.push('dice que el motor queda «siempre encendido»; el motor se enciende para trabajar y se apaga');
  if (/"?iad1"?\s*:\s*1\b/.test(t)) p.push('manda poner el motor en 1 instancia por defecto (iad1:1)');
  if (/\b(4|16)\s*Gi\b|motor de 4 GB|motor de 16 GB/.test(t)) p.push('propone otro tamaño de motor; el único aprobado es 8 GB');
  if (/\bAI Gateway\b/.test(t) && !/AI Gateway, Marketplace/.test(t)) p.push('menciona AI Gateway fuera de la lista de lo que no se usa');
  // 5. Repositorio público: nada personal ni secreto.
  for (const e of t.match(/[\w.+-]+@[\w-]+\.[\w.-]+/g) || []) if (!/^TU-CORREO@/.test(e)) p.push(`hay un correo real en la guía: ${e}`);
  if (/\bprj_[A-Za-z0-9]{8,}|\bteam_[A-Za-z0-9]{8,}|eyJ[A-Za-z0-9_-]{20,}|\bsk[-_][A-Za-z0-9]{12,}|sb_secret_|[a-z0-9]{20}\.supabase\.co|integrations\/deploy\/[A-Za-z0-9_]{10,}/.test(t)) p.push('parece haber un identificador de proyecto o una clave en la guía');
  if (!/nunca en un chat/i.test(t)) p.push('no dice que las claves nunca van en un chat');
  // 6. Todo lo que menciona existe en el código.
  const variables = new Set([...t.matchAll(/`([A-Z][A-Z0-9]*(?:_[A-Z0-9]+)+)`/g)].map(m => m[1]));
  for (const v of t.match(/\bKADS_[A-Z0-9_]+\b/g) || []) variables.add(v);
  for (const v of variables) if (!codigo.includes(v)) p.push(`la guía menciona la variable ${v} y no existe en el código`);
  for (const m of t.matchAll(/deploy\/nube\/respaldo\.mjs\s+([a-z-]+)/g)) if (!acciones.includes(m[1])) p.push(`la guía manda correr «respaldo.mjs ${m[1]}» y esa orden no existe`);
  for (const f of new Set(t.match(/--[a-z][a-z-]+/g) || [])) if (!codigo.includes(f)) p.push(`la guía menciona ${f} y no existe`);
  for (const m of t.matchAll(/`((?:deploy|app|api)\/[\w./-]*)`/g)) if (!/[*<]/.test(m[1]) && !existeArchivo(m[1])) p.push(`la guía menciona ${m[1]} y no existe`);
  for (const s of sql) if (!existeArchivo('deploy/' + s)) p.push(`falta el archivo deploy/${s}`);
  if (/kads-icono\.svg/.test(t) && !existeArchivo('app/public/kads-icono.svg')) p.push('la guía menciona kads-icono.svg y no existe en app/public');
  for (const id of new Set([...t.matchAll(/`([a-z]+[A-Z]\w*)`/g)].map(m => m[1]))) if (!codigo.includes(id)) p.push(`la guía menciona «${id}» y no existe en el código`);
  for (const frase of ['Kads está apagada', 'Preparando Kads', 'Kads se detuvo']) {
    if (t.includes(`«${frase}»`) && !pagina.includes(frase)) p.push(`la guía cita «${frase}» y la página de estado dice otra cosa`);
  }
  return p;
}

// ---------- Lectura del repositorio ----------
const leer = r => fs.readFileSync(path.join(RAIZ, r), 'utf8');
const existe = r => fs.existsSync(path.join(RAIZ, r));
function archivosDe(dir, ok, acc = []) {
  const d = path.join(RAIZ, dir);
  if (!fs.existsSync(d)) return acc;
  for (const e of fs.readdirSync(d, {withFileTypes: true})) {
    if (e.name === 'node_modules' || e.name === '.git' || e.name === 'dist') continue;
    const r = path.posix.join(dir, e.name);
    if (e.isDirectory()) archivosDe(r, ok, acc); else if (ok(e.name)) acc.push(r);
  }
  return acc;
}
function cargar() {
  let cfg = null, errorCfg = null;
  try { cfg = JSON.parse(leer('vercel.json')); } catch (e) { errorCfg = e.message; }
  const archivosApi = archivosDe('api', () => true).map(r => r.slice(4));
  const paquetes = {};
  for (const r of ['package.json', 'app/package.json', 'remotion/package.json']) {
    if (!existe(r)) continue;
    try { const j = JSON.parse(leer(r)); paquetes[r] = {...j.dependencies, ...j.devDependencies}; } catch { /* sin leer: otra prueba lo dirá */ }
  }
  const codigoArchivos = [...archivosDe('deploy', n => !/\.md$/.test(n)), ...archivosDe('api', () => true), ...archivosDe('app/server', n => /\.(js|mjs)$/.test(n)),
    ...archivosDe('app/compartido', n => /\.(js|mjs)$/.test(n)), ...(existe('vercel.json') ? ['vercel.json'] : [])];
  const codigo = codigoArchivos.map(leer).join('\n');
  const respaldo = existe('deploy/nube/respaldo.mjs') ? leer('deploy/nube/respaldo.mjs') : '';
  const acciones = [...respaldo.matchAll(/accion==='([a-z-]+)'/g)].map(m => m[1]);
  const pagina = existe('deploy/nube/pagina-estado.mjs') ? leer('deploy/nube/pagina-estado.mjs') : '';
  return {cfg, errorCfg, archivosApi, paquetes, codigo, acciones, pagina};
}

// ---------- Ejecución ----------
let fallas = 0;
const ok = t => console.log(`  ok   ${t}`);
const mal = t => { fallas++; console.log(`  FALLA ${t}`); };
const afirmar = (c, t) => (c ? ok(t) : mal(t));

console.log(`Presupuesto: revisando ${iRaiz >= 0 ? 'la copia indicada con --raiz' : 'este repositorio'}`);
const R = cargar();

console.log('\n== 1. vercel.json no pide más de lo pagado');
if (R.errorCfg) mal(`vercel.json no se puede leer: ${R.errorCfg}`);
else {
  const problemas = revisarVercel(R.cfg, {archivosApi: R.archivosApi, paquetes: R.paquetes});
  for (const x of problemas) mal(x);
  if (!problemas.length) ok(`memoria de 8 GB o menos, solo ${REGION}, solo el daemon «motor» y la función de la puerta, motor apagado de arranque, sin complementos`);
}

console.log('\n== 2. La guía pone el tope de Vercel y el plan gratis de Supabase primero');
if (!existe(GUIA)) mal(`no existe ${GUIA}`);
else {
  const guia = leer(GUIA);
  const problemas = revisarGuia(guia, {existeArchivo: existe, codigo: R.codigo, acciones: R.acciones, pagina: R.pagina});
  for (const x of problemas) mal(x);
  if (!problemas.length) {
    ok('el tope de Vercel (Add Budget) y la organización gratis de Supabase (aparte de Control EFFI, sin Micro ni Spend Cap) van antes de crear o encender algo');
    ok(`las órdenes «${ORDEN}» están: otros proyectos de Vercel con más de 8 USD y Supabase que pida tarjeta o un plan de pago`);
    ok('los límites del plan gratis (1 GB, 5 GB al mes, 500 MB, 50 MB por archivo, 700 MB al importar), importar solo los productos y qué hacer si el proyecto se pausa');
    ok('cuatro SQL en orden, máquina Basic, 90 a 100 horas, copia semanal y reanudar cada mes');
    ok('cada variable, comando, opción y archivo que menciona existe en el código');
  }

  console.log('\n== 3. La prueba detecta copias alteradas (en memoria; no se escribe nada)');
  if (R.cfg) {
    const copia = () => JSON.parse(JSON.stringify(R.cfg));
    const base = {archivosApi: R.archivosApi, paquetes: R.paquetes};
    const casos = [
      ['más de 8 GB (9Gi)', c => { c.daemons.motor.resources.requests.memory = '9Gi'; }, /más de 8 GB.*9Gi/],
      ['más de 8 GB en una función (16384 MB)', c => { c.functions['api/puerta.mjs'].memory = 16384; }, /más de 8 GB/],
      ['otra región en la función', c => { c.regions = ['fra1']; }, /otra región: «fra1»/],
      ['otra región en el daemon', c => { c.daemons.motor.instances = {fra1: 0}; }, /otra región: «fra1»/],
      ['un daemon nuevo', c => { c.daemons.vigilante = JSON.parse(JSON.stringify(c.daemons.motor)); }, /servicio nuevo: el daemon «vigilante»/],
      ['una función nueva', c => { c.functions['api/otra.mjs'] = {maxDuration: 60}; }, /servicio nuevo: la función «api\/otra.mjs»/],
      ['un cron', c => { c.crons = [{path: '/api/x', schedule: '0 * * * *'}]; }, /servicio nuevo: «crons»/],
      ['una clave desconocida', c => { c.algoNuevo = {}; }, /clave nueva en vercel.json: «algoNuevo»/],
      ['el motor encendido de arranque', c => { c.daemons.motor.instances = {[REGION]: 1}; }, /arranca encendido/],
      ['dos instancias', c => { c.daemons.motor.instances = {[REGION]: 2}; }, /2 instancias/],
      ['los despliegues automáticos apagados para todos', c => { c.git = {deploymentEnabled: false}; }, /apaga también a main/],
      ['los despliegues automáticos sin tocar', c => { delete c.git; }, /falta git\.deploymentEnabled por rama/],
      ['main apagada', c => { c.git.deploymentEnabled.main = false; }, /no deja compilar a main/],
      ['las ramas con barra encendidas', c => { c.git.deploymentEnabled['**'] = true; }, /ramas con «\/»/],
      ['una rama de trabajo encendida', c => { c.git.deploymentEnabled['ag/*'] = true; }, /enciende la rama «ag\/\*»/],
      ['github.enabled', c => { c.github = {enabled: false}; }, /github\.enabled/],
    ];
    for (const [nombre, alterar, esperado] of casos) {
      const c = copia();
      try { alterar(c); } catch { mal(`no pude armar la copia alterada «${nombre}»`); continue; }
      const r = revisarVercel(c, base);
      afirmar(r.some(x => esperado.test(x)), `vercel.json con ${nombre} falla y lo dice`);
    }
    afirmar(revisarVercel(copia(), {...base, archivosApi: [...R.archivosApi, 'cobro.mjs']}).some(x => /api\/cobro\.mjs/.test(x)), 'un archivo nuevo en api/ falla y lo dice');
    afirmar(revisarVercel(copia(), {...base, paquetes: {'package.json': {'@vercel/blob': '1'}}}).some(x => /@vercel\/blob/.test(x)), 'un complemento de pago en las dependencias falla y lo dice');
    afirmar(revisarVercel(copia(), base).length === revisarVercel(R.cfg, base).length, 'la copia sin alterar da lo mismo que la original');
  } else mal('sin vercel.json legible no se pueden probar las copias alteradas');
  const gd = {existeArchivo: existe, codigo: R.codigo, acciones: R.acciones, pagina: R.pagina};
  const guiaCon = (f) => revisarGuia(f(guia), gd);
  afirmar(guiaCon(g => g.replaceAll('Add Budget', 'Agregar')).some(x => /tope de Vercel/.test(x)), 'una guía sin el tope de Vercel falla y lo dice');
  afirmar(guiaCon(g => g.replaceAll('organización gratis, aparte de Control EFFI', 'organización')).some(x => /organización gratis de Supabase/.test(x)), 'una guía sin la organización gratis de Supabase falla y lo dice');
  afirmar(guiaCon(g => g.replaceAll('50 MB', '2 GB')).some(x => /50 MB por archivo/.test(x)), 'una guía sin el límite de 50 MB falla y lo dice');
  afirmar(guiaCon(g => g.replaceAll('700 MB', '4 GB')).some(x => /700 MB/.test(x) || /4 GB/.test(x)), 'una guía con el aviso de 4 GB y sin el de 700 MB falla y lo dice');
  afirmar(guiaCon(g => g.replaceAll('--solo-pesar', '--pesar')).some(x => /--solo-pesar|--pesar/.test(x)), 'una guía que no explica cómo pesar antes de subir falla y lo dice');
  afirmar(guiaCon(g => g.replaceAll('Restore project', 'Reanudar')).some(x => /Restore project/.test(x)), 'una guía sin qué hacer si el proyecto se pausa falla y lo dice');
  afirmar(guiaCon(g => g + '\nLa poda del motor lo libera a los 10 minutos de encenderlo.\n').some(x => /10 minutos/.test(x)), 'una guía que promete liberar lo anterior a los 10 minutos falla y lo dice');
  afirmar(guiaCon(g => g.replaceAll('_cuentas', '_x')).some(x => /sesiones y claves/.test(x)), 'una guía que no dice que las sesiones y claves no se suben falla y lo dice');
  afirmar(guiaCon(g => g.replaceAll('30 versiones', '5 versiones')).some(x => /30 versiones/.test(x)), 'una guía que no dice qué conserva la poda falla y lo dice');
  afirmar(guiaCon(g => g + '\nElige la máquina **Micro**.\n').some(x => /Micro/.test(x)), 'una guía que manda elegir Micro falla y lo dice');
  afirmar(guiaCon(g => g + '\nDeja el **Spend Cap** encendido.\n').some(x => /Spend Cap/.test(x)), 'una guía que manda encender el Spend Cap falla y lo dice');
  afirmar(guiaCon(g => g + '\nEn **Global file size limit** escribe **2 GB**.\n').some(x => /2 GB/.test(x)), 'una guía que sube el límite de archivos a 2 GB falla y lo dice');
  afirmar(guiaCon(g => '## 0. Primero\n\nPulsa **New project** y enciende con **Scale**.\n\n' + g).some(x => /después de crear o encender/.test(x)), 'una guía que crea o enciende antes de los topes falla y lo dice');
  afirmar(guiaCon(g => g.replace(/^.*más de 8 USD.*$/gm, l => l.replace(ORDEN, 'Sigue'))).some(x => /más de 8 USD/.test(x)), 'una guía sin la orden de detenerse por el gasto de los otros falla y lo dice');
  afirmar(guiaCon(g => g.replace(/^.*tarjeta.*$/gm, l => l.replace(ORDEN, 'Sigue'))).some(x => /tarjeta/.test(x)), 'una guía sin la orden de detenerse si Supabase pide tarjeta falla y lo dice');
  afirmar(guiaCon(g => g + '\nCorre `node deploy/nube/respaldo.mjs importar-nube --inventada`.\n').some(x => /--inventada/.test(x)), 'una guía con una opción que no existe falla y lo dice');
  afirmar(guiaCon(g => g + '\nDéjalo siempre encendido con `"iad1":1`.\n').some(x => /siempre encendido/.test(x)), 'una guía que manda dejar el motor siempre encendido falla y lo dice');
  afirmar(guiaCon(g => g + '\nPega `KADS_INVENTADA` en Vercel.\n').some(x => /KADS_INVENTADA/.test(x)), 'una guía con una variable que no existe falla y lo dice');
  afirmar(guiaCon(g => g + '\nCorre `deploy/nube/respaldo.mjs inventar`.\n').some(x => /respaldo\.mjs inventar/.test(x)), 'una guía con un comando que no existe falla y lo dice');
  afirmar(guiaCon(g => g + '\nEscríbele a alguien@ejemplo.com.\n').some(x => /correo real/.test(x)), 'una guía con un correo falla y lo dice');
  afirmar(guiaCon(g => g + '\n## 7. Crear el Deploy Hook (el botón Actualizar)\n').some(x => /Deploy Hook/.test(x)), 'una guía que manda crear un Deploy Hook falla y lo dice');
  afirmar(guiaCon(g => g + '\nPulsa **Actualizar** en Kads para publicar.\n').some(x => /botón Actualizar/.test(x)), 'una guía que manda pulsar Actualizar en la nube falla y lo dice');
  afirmar(guiaCon(g => g.replaceAll('copias de Kads ya instaladas', 'otras computadoras')).some(x => /copias instaladas/.test(x)), 'una guía que no avisa que main también publica a las copias instaladas falla y lo dice');
  afirmar(guiaCon(g => g.replaceAll("Don't build anything", 'Automatic')).some(x => /Don't build anything/.test(x)), 'una guía que no deja «Don\'t build anything» hasta la etapa 1 falla y lo dice');
  afirmar(guiaCon(g => g.replaceAll('Redeploy', 'Reiniciar')).some(x => /Redeploy/.test(x)), 'una guía que no dice cómo aplicar KADS_ETAPA falla y lo dice');
}

console.log(fallas ? `\n${fallas} problema(s). Nada se cambió: corrige lo de arriba o pide el sí del dueño si cambia el presupuesto.` : '\nTodo bien: nada pide más de lo ya pagado.');
process.exit(fallas ? 1 : 0);
