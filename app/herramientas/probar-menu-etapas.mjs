// grupos: nube
// Prueba de T19 (NUBE-012 y NUBE-014 en la interfaz): en la nube el menú e Inicio muestran solo las secciones de la etapa abierta, un enlace a
// una sección cerrada dice que todavía no está abierta y Usuarios marca «Etapa N» y «Solo tú». En la Mac, el menú completo de siempre.
//   node app/herramientas/probar-menu-etapas.mjs
//   CAPTURAS=<carpeta>  además guarda las capturas (celular y escritorio, claro y oscuro, etapas 1, 2 y 3)
//   APP_FUENTE=<app>    arma la interfaz de otra copia del código (para comprobar que la prueba falla sin el arreglo)
//   CHROME_BIN=<ruta>   si no encuentra el Chrome sin ventana de remotion/
//
// Sin internet, sin .env y sin escribir nada en temp/: la interfaz se arma en una carpeta temporal (nunca en app/dist) y este proceso contesta con
// datos de ejemplo. Lo que se niega lo decide la MISMA función del servidor (app/server/lib/permisos.js), y la página lleva la marca, el script
// y la política de seguridad que le pone la puerta de la nube. Lo que exporta lo usa también probar-pedidos-cerrados.mjs.
import cp from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import { createRequire } from 'node:module';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { negacionAccionNube, negacionNube } from '../server/lib/permisos.js';
import { politicaDeHtml } from '../compartido/cabeceras.js';
import { ETAPA_MAXIMA, IDS_SECCIONES, MENSAJE_FUNCION_SIN_ABRIR, MENSAJE_SECCION_SIN_ABRIR, MENSAJE_SOLO_DUENO_EN_NUBE } from '../compartido/permisos.js';

const APP = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const RAIZ = path.resolve(APP, '..');
export const dormir = (ms) => new Promise((ok) => setTimeout(ok, ms));

// ---------------------------------------------------------------- las comprobaciones
let pasan = 0;
let fallan = 0;
export const titulo = (t) => console.log(`\n${t}`);
export function check(que, ok, detalle) {
  if (ok) pasan++;
  else fallan++;
  console.log(`${ok ? '  ok ' : '  MAL'}  ${que}${ok || detalle === undefined ? '' : `\n        ${JSON.stringify(detalle).slice(0, 900)}`}`);
  return Boolean(ok);
}
export function terminar() {
  console.log(`\n${fallan ? 'FALLA' : 'OK'}: ${pasan} bien, ${fallan} mal`);
  process.exit(fallan ? 1 : 0);
}

// ---------------------------------------------------------------- los datos de ejemplo
const FOTO = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 80 80"><rect width="80" height="80" fill="#8a6"/></svg>`;
const hoy = new Date().toISOString();
const PRODUCTOS = ['Colágeno Plus', 'Faja Luna'].map((nombre, i) => ({ id: `prod-${i + 1}`, nombre, foto: null, tipo: 'fisico', creado: hoy }));
export const LANDING = { id: 'ld-1', titulo: 'Colágeno Plus', estado: 'lista', rapida: true, modo: 'tal-cual', productoId: 'prod-1', creado: hoy, actualizado: hoy, agentes: [], imagenesEstado: [], whatsappInfo: { numero: '570000000000', pais: 'Colombia' } };
const USUARIOS = [
  { id: 'u1', nombre: 'Dueño', correo: 'dueno@ejemplo.test', rol: 'owner', secciones: [] },
  { id: 'u2', nombre: 'Ana', correo: 'ana@ejemplo.test', rol: 'empleado', secciones: ['inicio', 'productos', 'imagenes'] },
];
const DATOS = {
  '/api/acceso/usuarios': { usuarios: USUARIOS, permisosPreparados: true, modo: 'supabase' },
  '/api/estado': { app: 'anuncios-con-ia', claves: { kie: true, elevenlabs: true }, modoPrueba: { activo: false } },
  '/api/ajustes': { bienvenidaVista: true, motor: 'claude', preferencias: {} },
  '/api/ia/estado': { elegido: 'claude', nombre: 'Claude', programa: 'Claude Code', motores: { claude: { instalado: true, sesion: 'ok' } }, trabajando: [] },
  '/api/salud': { general: 'operativo', revisado: hoy, grupos: [{ servicios: [{ id: 'kie', nombre: 'kie.ai', estado: 'operativo' }] }] },
  '/api/saldo': { kie: { creditos: 1000, dolares: 5 }, elevenlabs: { limite: 10000, usados: 100 } },
  '/api/inversion': { productos: [{ id: 'prod-1', nombre: 'Colágeno Plus', dolares: 3.2, anuncios: [], imagenes: [] }], total: 3.2 },
  '/api/dashboard': { mes: { anuncios: 2, imagenes: 8, dolares: 3.2 }, mesAnterior: { anuncios: 1, imagenes: 4, dolares: 2 }, dias: Array.from({ length: 14 }, (_, i) => ({ fecha: new Date(Date.now() - (13 - i) * 864e5).toISOString().slice(0, 10), anuncios: i % 3, imagenes: i % 5, dolares: (i % 4) / 2 })), modelos: [], recientes: [{ tipo: 'video', slug: 'colageno-1', titulo: 'Colágeno Plus', fecha: hoy }, { tipo: 'lote', slug: '_img-1', titulo: 'Colágeno en imágenes', cantidad: 5, fecha: hoy }] },
  '/api/productos': { productos: PRODUCTOS },
  '/api/organizar-productos': { repetidos: [] },
  '/api/carpetas': { carpetas: [] },
  '/api/papelera': { items: [], propuestos: [] },
  '/api/biblioteca': { avatares: [], audios: [], estilos: [] },
  '/api/biblioteca/imagenes': { imagenes: [] },
  '/api/biblioteca/clips': { clips: [] },
  '/api/funcionan': { items: [] },
  '/api/aprendizajes': { archivos: [] },
  '/api/generaciones/nombres': { nombres: {} },
  '/api/anuncios': { anuncios: [], totales: { todos: 0, listos: 0, enProduccion: 0 } },
  '/api/tablero': { actividad: {} },
  '/api/conductores': { conductores: {} },
  '/api/estilos': { estilos: [], familias: [] },
  '/api/imagen-ads': { lotes: [] },
  '/api/imagen-ads/productos': { productos: PRODUCTOS.map((p, i) => ({ id: p.id, nombre: p.nombre, fotos: [{ n: 1, url: `/api/productos/${p.id}/fotos/1` }], fotoSugerida: 1, ultimoLote: null, investigacion: i ? null : { pais: 'Colombia' } })) },
  '/api/imagen-ads/opciones': { maximo: 100, maxReferencias: 10, costo: { dolaresPorImagen: 0.04 } },
  '/api/imagen-ads/estructuras': { estructuras: [] },
  '/api/investigacion': { productos: PRODUCTOS.map((p, i) => ({ id: p.id, nombre: p.nombre, estado: i ? 'sin' : 'lista', pais: 'Colombia' })) },
  '/api/landings': { landings: [LANDING] },
  '/api/landings/plantillas': { plantillas: [] },
  '/api/notificaciones': { notificaciones: [] },
  '/api/shopify/tiendas': { tiendas: [{ id: 't1', nombre: 'Tienda de ejemplo', cuenta: 'ejemplo', pais: 'CO', tipo: 'completo' }] },
  '/api/shopify/trabajos': { trabajos: [] },
  '/api/oficina/chat': { mensajes: [], pendientes: [] },
};

// Pantallas de las que aquí no hay datos de ejemplo: contestan 404 y se ven esperando o con su propio aviso.
const SIN_EJEMPLO = { '/api/oficina': 404, '/api/investigacion/x': 404 };

/** Las cuentas. En la nube llevan `etapa`, como las manda GET /api/acceso/yo; la Mac de siempre contesta { activo: false }. */
export const MAC = { activo: false };
export const dueno = (etapa) => ({ activo: true, modo: 'supabase', correo: 'dueno@ejemplo.test', nombre: 'Dueño', rol: 'owner', secciones: [], permisosPreparados: true, etapa });
export const empleado = (etapa, secciones = IDS_SECCIONES) => ({ ...dueno(etapa), correo: 'ana@ejemplo.test', nombre: 'Ana', rol: 'empleado', secciones });

// ---------------------------------------------------------------- el banco: interfaz armada + servidor de ejemplo + Chrome sin ventana
const esNube = (b) => b.marca || 'etapa' in b.cuenta;
export async function preparar({ puerto }) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'probar-etapas-ui-'));
  const limpiar = () => fs.rmSync(tmp, { recursive: true, force: true });
  process.on('exit', limpiar);
  process.on('SIGINT', () => process.exit(130));
  const dist = path.join(tmp, 'dist');
  const fuente = process.env.APP_FUENTE ? path.resolve(process.env.APP_FUENTE) : APP;
  const armado = cp.spawnSync(process.execPath, [path.join(APP, 'node_modules', 'vite', 'bin', 'vite.js'), 'build', '--outDir', dist, '--emptyOutDir'], { cwd: fuente, encoding: 'utf8', timeout: 240000 });
  if (armado.status !== 0) throw new Error(`No se pudo armar la interfaz:\n${(armado.stdout + armado.stderr).slice(-1500)}`);

  // `cuenta`: quién entra. `marca`: la puerta puso su marca en la página. `fallas`: { '/api/x': estado } para errores de verdad.
  const banco = { cuenta: MAC, marca: false, fallas: {}, pedidos: [], otros: {} };
  const tipos = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.json': 'application/json', '.png': 'image/png' };
  const servidor = http.createServer(async (req, res) => {
    const camino = decodeURIComponent(req.url.split('?')[0]);
    const json = (estado, x) => {
      banco.pedidos.push({ metodo: req.method, ruta: req.url, estado, codigo: x?.codigo || null });
      res.writeHead(estado, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }).end(JSON.stringify(x));
    };
    if (/^\/(api|archivos|landing)\//.test(camino)) {
      const trozos = [];
      for await (const t of req) trozos.push(t);
      if (camino === '/api/acceso/yo') return json(200, banco.cuenta);
      let cuerpo = {};
      try {
        cuerpo = JSON.parse(Buffer.concat(trozos).toString() || '{}');
      } catch {
        /* una foto */
      }
      if (esNube(banco)) {
        const env = { KADS_NUBE: '1', KADS_ETAPA: String(banco.cuenta.etapa ?? '') };
        const no = negacionNube(banco.cuenta, camino, req.method, env) || (req.method === 'GET' ? null : negacionAccionNube(banco.cuenta, camino, cuerpo, env));
        if (no) return json(no.status, { error: no.error, codigo: no.codigo });
      }
      const falla = banco.fallas[camino] || SIN_EJEMPLO[camino];
      if (falla) return json(falla, { error: 'Falló de verdad.' });
      if (camino === '/api/salud/en-vivo') return res.writeHead(204).end();
      if (/\/fotos\/\d+$/.test(camino)) return res.writeHead(200, { 'Content-Type': 'image/svg+xml' }).end(FOTO);
      if (camino.startsWith('/landing/')) return res.writeHead(200, { 'Content-Type': 'text/html' }).end('<p>Landing de ejemplo</p>');
      return json(200, banco.otros[camino] ?? DATOS[camino] ?? {});
    }
    let f = path.join(dist, camino);
    if (!f.startsWith(dist) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) f = path.join(dist, 'index.html');
    let bytes = fs.readFileSync(f);
    res.setHeader('Content-Type', tipos[path.extname(f)] || 'application/octet-stream');
    if (f.endsWith('index.html')) {
      if (banco.marca) bytes = Buffer.from(bytes.toString().replace('<head>', '<head><meta name="kads-nube" content="1"><script src="/kads-nube.js"></script>'));
      res.setHeader('Content-Security-Policy', politicaDeHtml(bytes.toString()));
    }
    res.end(bytes);
  });
  await new Promise((ok, no) => servidor.once('error', no).listen(puerto, '127.0.0.1', ok));
  const base = `http://127.0.0.1:${puerto}`;

  const buscar = (d, prof = 0) => {
    if (prof > 5 || !fs.existsSync(d)) return null;
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const p = path.join(d, e.name);
      if (e.isFile() && /^chrome-headless-shell(\.exe)?$/.test(e.name)) return p;
      const x = e.isDirectory() ? buscar(p, prof + 1) : null;
      if (x) return x;
    }
    return null;
  };
  const executablePath = process.env.CHROME_BIN || buscar(path.join(RAIZ, 'remotion', 'node_modules', '.remotion'));
  if (!executablePath) throw new Error('No encuentro un Chrome (remotion/node_modules/.remotion). Pon CHROME_BIN con la ruta de uno.');
  const { chromium } = createRequire(path.join(APP, 'package.json'))('playwright-core');
  const navegador = await chromium.launch({ executablePath });

  /** Abre una ventana nueva como esta cuenta. En la nube, la página lleva la marca de la puerta (salvo `marca: false`). */
  banco.entrar = async (cuenta, { tema = 'claro', ancho = 1440, alto = 900, marca = 'etapa' in cuenta, acelerar = false } = {}) => {
    Object.assign(banco, { cuenta, marca, fallas: {}, otros: {}, pedidos: [] });
    const ctx = await navegador.newContext({ viewport: { width: ancho, height: alto }, colorScheme: tema === 'claro' ? 'light' : 'dark', reducedMotion: 'reduce' });
    await ctx.route((u) => u.origin !== base && /^https?:/.test(u.protocol), (r) => r.abort());
    await ctx.addInitScript((t) => {
      if (window !== window.top) return; // la vista de una landing va aislada y no tiene almacenamiento
      localStorage.setItem('kads:tema', t);
      localStorage.setItem('kads:aviso-cuentas-cerrado', '1');
    }, tema);
    // lo que la app consulta cada 3 a 120 s, aquí cada segundo: así se ve en poco tiempo si algo cerrado se pide en bucle
    if (acelerar)
      await ctx.addInitScript(() => {
        const original = window.setInterval.bind(window);
        window.setInterval = (f, ms, ...a) => original(f, ms > 1000 ? 1000 : ms, ...a);
      });
    const pag = await ctx.newPage();
    pag.errores = [];
    pag.on('pageerror', (e) => pag.errores.push(String(e).slice(0, 300)));
    pag.on('console', (m) => /Content Security Policy/i.test(m.text()) && pag.errores.push(m.text().slice(0, 300)));
    await pag.goto(`${base}/`, { waitUntil: 'load' });
    await pag.waitForSelector('.menu .nav', { timeout: 20000 });
    pag.abrir = async (ruta, espera = 700) => {
      await pag.evaluate((r) => (window.location.hash = r), ruta);
      await dormir(espera);
      await pag.waitForFunction(() => document.querySelector('#contenido')?.innerText.trim() && !document.querySelector('#contenido [aria-busy="true"]'), null, { timeout: 2500 }).catch(() => {});
      return pag.evaluate(() => (document.querySelector('#contenido') || document.body).innerText); // (el editor usa toda la ventana: no tiene #contenido)
    };
    /** La cuenta cambia con la app abierta (otra etapa): se lee enseguida, sin esperar los 15 s. */
    pag.cambiarCuenta = async (c) => {
      banco.cuenta = c;
      await pag.evaluate(() => window.dispatchEvent(new CustomEvent('kads:refrescar', { detail: 'cuenta-acceso' })));
      await dormir(5200); // (lo leído hace menos de 5 s se reutiliza)
      await pag.evaluate(() => window.dispatchEvent(new CustomEvent('kads:refrescar', { detail: 'cuenta-acceso' })));
      await dormir(700);
    };
    pag.cerrar = () => ctx.close();
    return pag;
  };
  banco.cerrar = async () => {
    await navegador.close();
    await new Promise((ok) => {
      servidor.close(ok);
      servidor.closeAllConnections?.();
    });
    limpiar();
  };
  return banco;
}

// ---------------------------------------------------------------- T19
const menuDe = (pag) =>
  pag.locator('.menu .nav a').evaluateAll((as) => as.map((a) => `${a.querySelector('.nav__texto')?.textContent} ${a.getAttribute('href')}`));
const enlacesVisibles = (pag) =>
  pag.locator('#contenido a[href^="#/"]').evaluateAll((as) => [...new Set(as.filter((a) => a.getClientRects().length).map((a) => a.getAttribute('href')))]);

/** Lo que muestra Inicio: cada pieza que depende de una sección. Los rótulos van como están escritos (el CSS los pasa a mayúsculas). */
const inicioDe = async (pag) => {
  await pag.abrir('/inicio');
  return pag.evaluate(() => {
    const textos = (q) => [...document.querySelectorAll(`#contenido ${q}`)].filter((x) => x.getClientRects().length).map((x) => x.textContent.trim());
    const caja = (q) => document.querySelector(`#contenido ${q}`)?.getBoundingClientRect();
    // cuánto del ancho de su fila dejan sin usar las tarjetas (0 = ninguna fila con hueco)
    const huecos = [...document.querySelectorAll('#contenido .ini-fila, #contenido .ini-cifras')].map((f) => Math.round(f.getBoundingClientRect().right - Math.max(...[...f.children].map((h) => h.getBoundingClientRect().right))));
    return {
      botones: textos('.ini-acciones .boton'),
      accionesVacias: Boolean(caja('.cabecera-pagina__acciones')) && !textos('.ini-acciones .boton').length,
      cifras: textos('.ini-cifra__etiqueta'),
      series: textos('.ini-segmentos__boton'),
      tarjetas: textos('.ini-tarjeta__titulo'),
      columnas: [...document.querySelectorAll('#contenido [role="columnheader"]')].map((x) => x.textContent.trim()),
      ultimo: textos('.ini-recientes__titulo'),
      tarjetasVacias: [...document.querySelectorAll('#contenido .ini-tarjeta')].filter((x) => ![...x.children].slice(1).some((h) => h.innerText.trim())).map((x) => x.getAttribute('aria-label')),
      frases: [...textos('.cabecera-pagina__descripcion'), ...textos('.ini-pie')],
      huecos: huecos.filter((h) => h > 2),
      seSale: document.documentElement.scrollWidth > window.innerWidth,
    };
  });
};

const E1 = ['Inicio #/inicio', 'Carpetas #/carpetas', 'Productos #/productos', 'Biblioteca #/biblioteca'];
const E2 = ['Inicio #/inicio', 'Anuncios de imagen #/imagenes', ...E1.slice(1)];
const E3 = ['Inicio #/inicio', 'Anuncios de imagen #/imagenes', 'Landings #/landings', ...E1.slice(1)];
const E4 = ['Crear anuncio #/nuevo', 'Inicio #/inicio', 'Anuncio de video #/nuevo', 'Anuncios de imagen #/imagenes', 'Landings #/landings', 'Mis anuncios #/anuncios', 'Productos #/productos', 'Biblioteca #/biblioteca'];
// el menú completo de hoy (marco/MenuLateral.jsx)
const TODO = ['Crear anuncio #/nuevo', 'Inicio #/inicio', 'Anuncio de video #/nuevo', 'Anuncios de imagen #/imagenes', 'Investigación #/investigacion', 'Landings #/landings', 'Embudo de WhatsApp #/embudo-whatsapp', 'Mis anuncios #/anuncios', 'Productos #/productos', 'Biblioteca #/biblioteca', 'Meta Ads (S.E.P) #/sep', 'Fábrica #/fabrica', 'Oficina #/oficina'];
const MENU = { 1: E1, 2: E2, 3: E3, 4: E4, 5: TODO };
const iguales = (a, b) => JSON.stringify(a) === JSON.stringify(b);

// Cada pantalla de la app (RUTAS de App.jsx), la etapa en la que abre y si es una función dentro de otra sección.
const PANTALLAS = [
  ['/inicio', 1], ['/productos', 1], ['/biblioteca', 1], ['/carpetas', 1], ['/saldo', 1], ['/aprendizajes', 1], ['/ajustes', 1], ['/usuarios', 1], ['/perfil', 1],
  ['/imagenes', 2], ['/imagenes/nuevo', 2],
  ['/landings', 3],
  ['/nuevo', 4], ['/estilos', 4], ['/cambiar', 4], ['/anuncios', 4], ['/anuncios/en-marcha', 4], ['/tablero', 4], ['/editor', 4], ['/anuncio/x', 4], ['/anuncio/x/produccion', 4], ['/anuncio/x/editor', 4],
  ['/investigacion', 5], ['/investigacion/x', 5], ['/embudo-whatsapp', 5], ['/shopify', 5], ['/chat-imagenes', 5], ['/inspiracion', 5], ['/ganadores', 5], ['/sep', 5], ['/oficina', 5],
  ['/sketch', 5, 'función'], ['/fabrica', 5, 'función'], ['/landings/tiendas', 5, 'función'],
];
const CERRADA = /todavía no está abierta en la nube/;

async function t19() {
  const banco = await preparar({ puerto: Number(process.env.PUERTO) || 4551 });
  try {
    titulo('1) El menú por etapa (dueño, en la nube)');
    for (let etapa = 1; etapa <= ETAPA_MAXIMA; etapa++) {
      const pag = await banco.entrar(dueno(etapa));
      const m = await menuDe(pag);
      check(`Etapa ${etapa}: el menú muestra exactamente lo de las etapas 1 a ${etapa}`, iguales(m, MENU[etapa]), m);
      await pag.cerrar();
    }

    titulo('2) Si la etapa no se puede leer, solo la 1');
    for (const [que, cuenta] of [['«abc»', dueno('abc')], ['0', dueno(0)], ['6', dueno(6)], ['null', dueno(null)], ['ausente (la página viene de la puerta de la nube)', (({ etapa, ...c }) => c)(dueno(1))]]) {
      const pag = await banco.entrar(cuenta, { marca: true });
      const m = await menuDe(pag);
      check(`Etapa ${que}: el menú es el de la etapa 1`, iguales(m, E1), m);
      await pag.cerrar();
    }

    titulo('3) En la Mac, en un servidor propio y en las copias instaladas: el menú completo');
    for (const [que, cuenta] of [['Mac sin cuentas', MAC], ['servidor propio con cuentas (dueño)', (({ etapa, ...c }) => c)(dueno(1))]]) {
      const pag = await banco.entrar(cuenta, { marca: false });
      check(`${que}: el menú completo`, iguales(await menuDe(pag), TODO), await menuDe(pag));
      const mal = [];
      for (const [ruta] of cuenta === MAC ? PANTALLAS : PANTALLAS.slice(0, 1)) {
        const t = await pag.abrir(ruta, 250);
        if (CERRADA.test(t) || t.includes(MENSAJE_SOLO_DUENO_EN_NUBE) || /tuvo un problema/.test(t)) mal.push([ruta, t.slice(0, 120)]);
      }
      if (cuenta === MAC) check(`${que}: ninguna de las ${PANTALLAS.length} pantallas dice que está cerrada`, !mal.length, mal);
      await pag.abrir('/inicio');
      const visibles = await enlacesVisibles(pag);
      check(`${que}: Inicio conserva sus botones (Investigar, Anuncios de imagen, Nuevo anuncio)`, ['#/investigacion', '#/imagenes', '#/nuevo'].every((x) => visibles.includes(x)), visibles);
      await pag.abrir('/sketch');
      check(`${que}: sigue la pestaña Sketch de comedia`, (await pag.locator('.subsecciones').innerText()).includes('Sketch'));
      await pag.cerrar();
    }

    titulo('4) Un enlace a una sección cerrada dice que todavía no está abierta');
    for (let etapa = 1; etapa <= ETAPA_MAXIMA; etapa++) {
      const pag = await banco.entrar(dueno(etapa));
      const mal = [];
      for (const [ruta, desde, funcion] of PANTALLAS) {
        const t = await pag.abrir(ruta, 250);
        const texto = funcion && !(ruta === '/landings/tiendas' && etapa < 3) ? MENSAJE_FUNCION_SIN_ABRIR : MENSAJE_SECCION_SIN_ABRIR;
        const bien = desde > etapa ? t.includes(texto) && (await pag.locator('.menu').count()) === 1 : (t.trim().length > 0 || ruta === '/anuncio/x/editor') && !CERRADA.test(t) && !/tuvo un problema/.test(t);
        if (!bien) mal.push([ruta, desde, t.slice(0, 160)]);
      }
      check(`Etapa ${etapa}: ${PANTALLAS.filter((p) => p[1] > etapa).length} pantallas cerradas con su texto y el menú a la vista; ${PANTALLAS.filter((p) => p[1] <= etapa).length} abiertas como siempre`, !mal.length && !pag.errores.length, [mal, pag.errores]);
      if (etapa === 2) {
        await pag.abrir('/landings');
        const salida = pag.locator('#contenido a.boton');
        await salida.focus();
        await pag.keyboard.press('Enter');
        await dormir(400);
        check('La pantalla cerrada tiene una salida que se usa con el teclado (lleva a Inicio)', (await pag.evaluate(() => location.hash)) === '#/inicio');
      }
      await pag.cerrar();
    }

    titulo('5) Inicio, Productos y las pestañas no llevan a lo cerrado');
    for (const etapa of [1, 2, 3, 4]) {
      const pag = await banco.entrar(dueno(etapa));
      const mal = [];
      for (const ruta of ['/inicio', '/productos', '/biblioteca', '/aprendizajes', '/ajustes']) {
        await pag.abrir(ruta);
        if (ruta === '/productos') await pag.locator('.pr-producto__cabeza').first().click();
        for (const h of await enlacesVisibles(pag)) {
          const c = h.slice(1).split('?')[0];
          const p = PANTALLAS.find(([r]) => r === c) || PANTALLAS.find(([r]) => c.startsWith(`/${r.split('/')[1]}/`));
          if (p && p[1] > etapa) mal.push([ruta, h]);
        }
        const pestanas = await pag.locator('.subsecciones').allInnerTexts();
        if (/Shopify|Sketch/.test(pestanas.join())) mal.push([ruta, pestanas]);
      }
      check(`Etapa ${etapa}: ningún enlace visible a una sección cerrada`, !mal.length, mal);
      if (etapa === 4) {
        await pag.abrir('/nuevo');
        check('Etapa 4: Anuncio de video no ofrece la pestaña Sketch (es de la 5)', !/Sketch/.test((await pag.locator('.subsecciones').allInnerTexts()).join()));
      }
      await pag.cerrar();
    }

    titulo('5b) Inicio no deja restos de lo cerrado');
    const SIN_NADA = { '/api/imagen-ads': { lotes: [] } };
    const CON_LOTE = { '/api/imagen-ads': { lotes: [{ lote: '_img-1', productoId: 'prod-1', portada: null }] } };
    const FRASE_VIDEO = 'Aún no hay anuncios. Toca «Nuevo anuncio» para crear el primero.';
    const FRASE_IMAGEN = 'Aún no hay anuncios de imagen. Toca «Anuncios de imagen» para crear el primero.';
    const DEL_VIDEO = { botones: ['Investigar', 'Anuncios de imagen', 'Nuevo anuncio'], cifras: ['Anuncios', 'Imágenes', 'En producción', 'Invertido'], series: ['Gasto', 'Anuncios', 'Imágenes'], tarjetas: ['Últimos 14 días', 'Ahora', 'Saldo', 'Plataformas', 'Modelos de la semana', 'Por producto', 'Lo último'], columnas: ['Producto', 'Videos', 'Lotes', 'Investigación', 'Invertido'], ultimo: ['Colágeno Plus', 'Colágeno en imágenes'] };
    const DE_IMAGEN = { botones: ['Anuncios de imagen'], cifras: ['Imágenes', 'Invertido'], series: ['Gasto', 'Imágenes'], tarjetas: ['Últimos 14 días', 'Saldo', 'Plataformas', 'Modelos de la semana', 'Por producto', 'Lo último'], columnas: ['Producto', 'Lotes', 'Invertido'], ultimo: ['Colágeno en imágenes'] };
    const DE_LA_1 = { botones: [], cifras: ['Invertido'], series: [], tarjetas: ['Últimos 14 días', 'Saldo', 'Plataformas', 'Modelos de la semana', 'Por producto'], columnas: ['Producto', 'Invertido'], ultimo: [] };
    const INICIO = {
      1: [DE_LA_1, ['En la nube ya puedes usar Productos, Biblioteca y Carpetas. Por ahora, los anuncios se crean en la Mac.']],
      2: [DE_IMAGEN, []], // (hay un lote en «Lo último»: la frase de empezar sobra)
      3: [DE_IMAGEN, []],
      4: [{ ...DEL_VIDEO, botones: ['Anuncios de imagen', 'Nuevo anuncio'], columnas: ['Producto', 'Videos', 'Lotes', 'Invertido'] }, [FRASE_VIDEO]],
      5: [DEL_VIDEO, [FRASE_VIDEO]],
      Mac: [DEL_VIDEO, [FRASE_VIDEO]],
    };
    for (const [etapa, [debe, frase]] of Object.entries(INICIO)) {
      const que = etapa === 'Mac' ? 'Mac' : `Etapa ${etapa}`;
      const pag = await banco.entrar(etapa === 'Mac' ? MAC : dueno(Number(etapa)));
      const i = await inicioDe(pag);
      check(`${que}: botones de arriba`, iguales(i.botones, debe.botones) && !i.accionesVacias, i.botones);
      check(`${que}: cifras`, iguales(i.cifras, debe.cifras), i.cifras);
      check(`${que}: pestañas del gráfico`, iguales(i.series, debe.series), i.series);
      check(`${que}: tarjetas, ninguna en blanco`, iguales(i.tarjetas, debe.tarjetas) && !i.tarjetasVacias.length, [i.tarjetas, i.tarjetasVacias]);
      check(`${que}: columnas de «Por producto»`, iguales(i.columnas, debe.columnas), i.columnas);
      check(`${que}: «Lo último» solo trae lo abierto`, iguales(i.ultimo, debe.ultimo), i.ultimo);
      check(`${que}: la frase es la de su etapa`, iguales(i.frases, frase), i.frases);
      check(`${que}: ninguna fila con huecos`, !i.huecos.length && !i.seSale, i.huecos);
      await pag.setViewportSize({ width: 390, height: 844 });
      await dormir(200);
      const movil = await inicioDe(pag);
      check(`${que}, celular: ninguna fila con huecos y nada se sale de la pantalla`, !movil.huecos.length && !movil.seSale, [movil.huecos, movil.seSale]);
      await pag.cerrar();
    }
    for (const [que, otros, recientes, debe] of [
      ['sin nada hecho: no hay «Lo último» en blanco y la frase dice cómo empezar', SIN_NADA, [], [false, 1]],
      ['solo terminó un video en la Mac: no queda «Lo último» en blanco', SIN_NADA, [{ tipo: 'anuncio', slug: 'a', titulo: 'Un video', fecha: hoy }], [false, 1]],
      ['con un lote terminado: sale en «Lo último» y la frase se va', CON_LOTE, [{ tipo: 'lote', slug: '_img-1', titulo: 'Un lote', cantidad: 5, fecha: hoy }], [true, 0]],
    ]) {
      const pag = await banco.entrar(dueno(2));
      banco.otros = { ...otros, '/api/dashboard': { ...DATOS['/api/dashboard'], recientes } };
      await pag.reload({ waitUntil: 'load' });
      await pag.waitForSelector('.menu .nav', { timeout: 20000 });
      const i = await inicioDe(pag);
      check(`Etapa 2, ${que}`, i.tarjetas.includes('Lo último') === debe[0] && iguales(i.frases, debe[1] ? [FRASE_IMAGEN] : []) && !i.huecos.length && !i.tarjetasVacias.length, [i.tarjetas, i.frases, i.huecos]);
      await pag.cerrar();
    }

    titulo('6) El equipo: las secciones con IA de textos son solo del dueño');
    let pag = await banco.entrar(empleado(4));
    check('Empleado con todo marcado, etapa 4: sin Anuncio de video, Imágenes ni Landings', iguales(await menuDe(pag), ['Inicio #/inicio', 'Mis anuncios #/anuncios', 'Productos #/productos', 'Biblioteca #/biblioteca']), await menuDe(pag));
    check('...y el enlace a Anuncios de imagen dice que solo la usa quien administra', (await pag.abrir('/imagenes')).includes(MENSAJE_SOLO_DUENO_EN_NUBE));
    await pag.cerrar();
    pag = await banco.entrar((({ etapa, ...c }) => c)(empleado(1)), { marca: false });
    check('El mismo empleado, fuera de la nube: ve todas las suyas', iguales(await menuDe(pag), TODO.filter((x) => !x.startsWith('Fábrica'))), await menuDe(pag));
    await pag.cerrar();

    titulo('7) Usuarios: «Etapa N» y «Solo tú»');
    const marcas = () => pag.locator('.us-seccion').evaluateAll((ls) => Object.fromEntries(ls.map((l) => [l.querySelector('span').textContent, l.querySelector('.insignia')?.textContent || ''])));
    pag = await banco.entrar(dueno(2));
    await pag.abrir('/usuarios');
    let x = await marcas();
    check('Etapa 2: Productos sin marca, Anuncios de imagen «Solo tú», Editor «Etapa 4», Landings «Etapa 3 · Solo tú»', x.Productos === '' && x['Anuncios de imagen'] === 'Solo tú' && x.Editor === 'Etapa 4' && x.Landings === 'Etapa 3 · Solo tú', x);
    check('...y las casillas se siguen pudiendo marcar (valen en la Mac)', (await pag.locator('.us-seccion input:disabled').count()) === 0);
    await pag.cerrar();
    pag = await banco.entrar((({ etapa, ...c }) => c)(dueno(1)), { marca: false });
    await pag.abrir('/usuarios');
    x = await marcas();
    check('Fuera de la nube: ninguna marca', Object.keys(x).length === IDS_SECCIONES.length && Object.values(x).every((v) => v === ''), x);
    await pag.cerrar();

    titulo('8) Cambiar la etapa con la app abierta');
    pag = await banco.entrar(dueno(1));
    await pag.cambiarCuenta(dueno(2));
    check('De la 1 a la 2: aparece Anuncios de imagen sin recargar', iguales(await menuDe(pag), E2), await menuDe(pag));
    await pag.cerrar();

    if (process.env.CAPTURAS) await capturas(banco, path.resolve(process.env.CAPTURAS));
  } finally {
    await banco.cerrar();
  }
  terminar();
}

async function capturas(banco, carpeta) {
  titulo(`Capturas en ${carpeta}`);
  fs.mkdirSync(carpeta, { recursive: true });
  const lista = { 1: [['inicio', '/inicio'], ['cerrada-imagenes', '/imagenes'], ['usuarios', '/usuarios']], 2: [['inicio', '/inicio'], ['cerrada-landings', '/landings'], ['productos', '/productos']], 3: [['inicio', '/inicio'], ['cerrada-nuevo', '/nuevo']] };
  for (const [nombre, ancho, alto] of [['movil', 390, 844], ['escritorio', 1440, 900]])
    for (const tema of ['claro', 'oscuro'])
      for (const etapa of [1, 2, 3]) {
        const pag = await banco.entrar(dueno(etapa), { tema, ancho, alto });
        for (const [que, ruta] of lista[etapa]) {
          await pag.abrir(ruta, 900);
          await pag.screenshot({ path: path.join(carpeta, `T19-etapa${etapa}-${que}-${nombre}-${tema}.png`), fullPage: que === 'inicio' });
        }
        if (nombre === 'movil') {
          await pag.locator('.menu__plegar').click();
          await dormir(400);
          await pag.screenshot({ path: path.join(carpeta, `T19-etapa${etapa}-menu-${nombre}-${tema}.png`) });
        }
        await pag.cerrar();
      }
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) await t19();
