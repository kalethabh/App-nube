// LANDINGS (lib/landings/): clonar por URL, optimizar, adaptar con IA, medir la velocidad, ver y descargar.
//   GET    /api/landings                      -> { landings }
//   POST   /api/landings { url, prompt?, analizar? } (o { modo: 'tal-cual'|'adaptar', motor, productoId }) -> la landing (se arma de fondo)
//   GET    /api/landings/:id                  -> la landing (estado, progreso, informe, puntajes)
//   DELETE /api/landings/:id
//   POST   /api/landings/:id/medir            -> vuelve a medir la velocidad
//   GET    /api/landings/:id/descargar        -> el zip (index.html + assets/)
//   GET    /landing/:id/*                     -> la copia, comprimida como la serviría un hosting (para verla y medirla)
// (2026-12-01) MIS PLANTILLAS (lib/landings/mis-plantillas.js):
//   GET    /api/landings/plantillas                        -> { plantillas }
//   POST   /api/landings/plantillas?nombre=…  (cuerpo: el HTML, text/html)  -> la plantilla (se analiza de fondo)
//   POST   /api/landings/plantillas/desde-landing { landingId, nombre? }   -> la plantilla (con sus imágenes)
//   POST   /api/landings/plantillas/:pid/analizar { motor? }
//   DELETE /api/landings/plantillas/:pid
//   POST   /api/landings/crear-con-plantilla { plantillaId, productoId, prompt?, precios? } -> la landing
//   POST   /api/landings/crear-desde-cero { productoId, prompt?, precios? } -> la landing (base: la plantilla SCION)
//   GET    /api/landings/plantilla-base -> { url, nombre, plantilla } (la plantilla, si ya se preparó)
//   POST   /api/landings/rapida { tipo: 'clon'|'reto', productoId, precios, url? } -> las dos pestañas, de una vez (WhatsApp de Ajustes › Ventas, oferta a 7 días)
//   GET/POST /api/landings/ajustes { cambios } -> Ajustes › Ventas (recaudo, devoluciones, margen mínimo, WhatsApp por país)
//   GET    /api/landings/reto/info · POST /api/landings/reto · GET /api/landings/:id/reto/costo · POST /api/landings/:id/reto { accion }
//          (2026-12-05) la plantilla del Reto de eCom Society, paso a paso (lib/landings/plantilla-reto.js)
//   GET    /api/landings/plantilla-copy?productoId=&precio= -> { plantilla } (método de copy: secciones, título e imagen; null sin investigación)
//   GET    /landing/plantilla/:pid/*          -> la plantilla tal cual (aislada: sin acceso a la app)
import { accesoActivo } from '../lib/acceso.js';
import { conPase } from '../lib/landings/pase.js';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import express from 'express';
import { soloDesdeLaApp } from '../lib/productos.js';
import { listar, leer, crear, crearDesdePlantilla, borrar, medirDeNuevo, analizarDeNuevo, carpetaDe, subirFotoResena } from '../lib/landings/index.js';
import { prepararZip, enviarZip } from '../lib/imagen-ads/zip.js';
import { listarPlantillas, guardarPlantilla, plantillaDesdeLanding, analizarPlantilla, borrarPlantilla, carpetaPlantilla, subirArchivo, MAX_HTML, MAX_ARCHIVO, INTERNOS } from '../lib/landings/mis-plantillas.js';
import { crearConPlantilla, crearDesdeCero, crearConReto, accionReto, costoReto, crearRapida, tieneInvestigacion, accionRapida } from '../lib/landings/index.js';
import { plantillaBase, PLANTILLA_BASE } from '../lib/landings/mis-plantillas.js';
import { plantillaDeProducto } from '../lib/landings/plantilla-copy.js';
import { exigirNavegadorProtegido } from '../lib/landings/navegador.js';

const json = express.json({ limit: '16kb' });
// (2026-11-27f) crear lleva hasta 12 reseñas reales
const jsonCrear = express.json({ limit: '96kb' });
const foto = express.raw({ type: () => true, limit: '12mb' });
const htmlPlantilla = express.text({ type: ['text/html', 'text/plain'], limit: MAX_HTML });
const archivoPlantilla = express.raw({ type: () => true, limit: MAX_ARCHIVO });
const TIPOS = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.gif': 'image/gif', '.avif': 'image/avif', '.mp4': 'video/mp4', '.webm': 'video/webm', '.woff2': 'font/woff2', '.woff': 'font/woff', '.ttf': 'font/ttf', '.otf': 'font/otf', '.ico': 'image/x-icon' };

// Una landing (clonada, propia o plantilla) puede traer scripts de otra tienda: se sirve aislada, en un origen aparte, para
// que nunca hablen con la API de la app. Va en TODOS sus archivos: un .svg o un .html suelto también corre scripts.
// Desde ese origen aparte, las fuentes y los módulos necesitan permiso para cargar (CORS): solo ellos, y solo de lectura.
const AISLADA = { 'Content-Security-Policy': "sandbox allow-scripts allow-forms allow-popups allow-popups-to-escape-sandbox; frame-ancestors 'self'", 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer' };
const CON_CORS = new Set(['.woff2', '.woff', '.ttf', '.otf', '.css', '.js']);
// (PRE-009) con ?captura=1 la política es más estricta (sin ventanas nuevas ni formularios): solo puede endurecer
const ESTRICTA = { ...AISLADA, 'Content-Security-Policy': "sandbox allow-scripts; frame-ancestors 'self'" };
const cabecerasAisladas = (ext, estricta = false) => ({ ...(estricta ? ESTRICTA : AISLADA), ...(CON_CORS.has(ext) ? { 'Access-Control-Allow-Origin': '*' } : {}) });

// (PRE-009) la ruta REAL del archivo dentro de su carpeta (con '/', como la guarda el disco: mayúsculas, símbolos equivalentes y
// enlaces ya resueltos). null si no existe o si queda fuera de la carpeta. Los archivos internos se deciden sobre ella.
const rutaReal = (dir, f) => {
  try {
    const base = fs.realpathSync.native(dir);
    const real = fs.realpathSync.native(f);
    return real.startsWith(base + path.sep) ? path.relative(base, real).split(path.sep).join('/') : null;
  } catch {
    return null;
  }
};

// con el ingreso con cuenta, la página se abre con su pase (ver lib/landings/pase.js)
const abrirConPase = (req, res, recurso, pedido) => {
  if (!accesoActivo() || req.conPase || !/\.html$/i.test(pedido)) return false;
  const i = req.url.indexOf('?');
  res.redirect(302, conPase(recurso, pedido.split('/').map(encodeURIComponent).join('/')) + (i < 0 ? '' : req.url.slice(i)));
  return true;
};

export default function rutasLandings(app) {
  const r = (fn) => async (req, res) => {
    try {
      res.set('Cache-Control', 'no-store').json(await fn(req));
    } catch (e) {
      if (e?.status) return res.status(e.status).json({ error: e.message, ...(e.codigo ? { codigo: e.codigo } : {}) });
      console.error('[landings]', e);
      res.status(500).json({ error: 'Algo falló con la landing. Vuelve a intentar.' });
    }
  };
  // (PRE-009) las funciones que abren una página ajena se cierran en la nube si allí Chrome no abre protegido (409)
  const abreAjena = (cuando = () => true) => async (req, res, next) => {
    try {
      if (cuando(req)) await exigirNavegadorProtegido();
      next();
    } catch (e) {
      res.status(e?.status || 500).json({ error: e?.message || 'No se pudo abrir.', ...(e?.codigo ? { codigo: e.codigo } : {}) });
    }
  };
  const sinPlantillaBase = () => {
    try {
      return !plantillaBase();
    } catch {
      return true;
    }
  };
  app.get('/api/landings', r(() => listar()));
  // (2026-12-01) mis plantillas: antes de /api/landings/:id
  app.get('/api/landings/plantillas', r(() => listarPlantillas()));
  app.post('/api/landings/plantillas', soloDesdeLaApp, htmlPlantilla, r((req) => guardarPlantilla({ nombre: String(req.query.nombre || ''), html: typeof req.body === 'string' ? req.body : '', analizar: req.query.analizar !== 'no', carpeta: req.query.carpeta === '1' })));
  // (2026-12-01) la carpeta entera: cada archivo en su ruta (?ruta=carrusel/01.webp), en binario
  app.put('/api/landings/plantillas/:pid/archivos', soloDesdeLaApp, archivoPlantilla, r((req) => subirArchivo(req.params.pid, String(req.query.ruta || ''), req.body)));
  app.post('/api/landings/plantillas/desde-landing', soloDesdeLaApp, json, r((req) => plantillaDesdeLanding(req.body || {})));
  app.post('/api/landings/plantillas/:pid/analizar', soloDesdeLaApp, json, r((req) => analizarPlantilla(req.params.pid, req.body || {})));
  app.delete('/api/landings/plantillas/:pid', soloDesdeLaApp, r((req) => borrarPlantilla(req.params.pid)));
  app.post('/api/landings/crear-con-plantilla', soloDesdeLaApp, json, abreAjena(sinPlantillaBase), r((req) => crearConPlantilla(req.body || {})));
  app.post('/api/landings/crear-desde-cero', soloDesdeLaApp, json, abreAjena(sinPlantillaBase), r((req) => crearDesdeCero(req.body || {})));
  app.get('/api/landings/plantilla-base', r(() => { const p = plantillaBase(); return { ...PLANTILLA_BASE, plantilla: p ? { id: p.id, nombre: p.nombre, aprendida: Boolean(p.analisis), trabajando: p.trabajando } : null }; }));
  // (2026-12-03, AG-ventas) la plantilla del método de copy de un producto: secciones, fórmula del título e imagen
  app.get('/api/landings/plantilla-copy', r(async (req) => ({ plantilla: await plantillaDeProducto(String(req.query.productoId || ''), { precio: String(req.query.precio || '') }) })));
  // (2026-12-05) la plantilla del Reto de eCom Society (la skill reto:tienda), paso a paso
  app.get('/api/landings/reto/info', r(async (req) => {
    const m = await import('../lib/landings/plantilla-reto.js');
    // (2026-12-05b) el costo de tu producto en S.E.P › Ajustes › productos (por nombre), para el margen de los paquetes
    let costo = null;
    const pid = String(req.query?.productoId || '');
    if (pid) {
      try {
        const { listarProductos } = await import('../lib/productos.js');
        const { ajustes } = await import('../lib/sep-ajustes.js');
        const nombre = (listarProductos().find((p) => p.id === pid)?.nombre || '').trim().toLowerCase();
        const sep = (ajustes().productos || []).find((p) => p.nombre.trim().toLowerCase() === nombre) || null;
        if (sep) costo = { costo: sep.costo, precio: sep.precio, nombre: sep.nombre };
      } catch {
        costo = null;
      }
    }
    // (2026-12-05c) Ajustes › Ventas: recaudo, devoluciones (o la entrega real del producto), mínimo y WhatsApp por país
    const { ajustesVentas, devolucionesDe, whatsappDeProducto } = await import('../lib/landings/ajustes-ventas.js');
    const av = ajustesVentas();
    // (2026-12-06) el WhatsApp que llevará la landing: el de Ajustes › Ventas del país del producto ('' = sin botón)
    let whatsappProducto = null;
    if (pid) {
      try {
        const { leerFicha } = await import('../lib/productos.js');
        whatsappProducto = whatsappDeProducto(leerFicha(pid) || {}, av);
      } catch {
        whatsappProducto = whatsappDeProducto({}, av);
      }
    }
    let nombreProd = '';
    if (pid) {
      try {
        const { listarProductos } = await import('../lib/productos.js');
        nombreProd = listarProductos().find((p) => p.id === pid)?.nombre || '';
      } catch {
        nombreProd = '';
      }
    }
    const dv = devolucionesDe(nombreProd, av);
    return { investigacion: pid ? tieneInvestigacion(pid) : null, disponible: m.retoDisponible(), bloques: m.BLOQUES_RETO, margenMinimo: av.margenMinimo, recaudo: av.recaudo, devoluciones: dv.devoluciones, fuenteDevoluciones: dv.fuente, whatsapp: av.whatsapp, whatsappProducto, monedas: Object.keys(m.MONEDAS_RETO), costo };
  }));
  // (2026-12-05c) Ajustes › Ventas
  app.get('/api/landings/ajustes', r(async () => {
    const a = await import('../lib/landings/ajustes-ventas.js');
    return { ajustes: a.ajustesVentas(), porDefecto: a.POR_DEFECTO };
  }));
  app.post('/api/landings/ajustes', soloDesdeLaApp, json, r(async (req) => {
    const a = await import('../lib/landings/ajustes-ventas.js');
    return { ajustes: a.guardarAjustesVentas(req.body?.cambios || {}), porDefecto: a.POR_DEFECTO };
  }));
  app.post('/api/landings/reto', soloDesdeLaApp, json, r((req) => crearConReto(req.body || {})));
  // (2026-12-05d) las dos pestañas: Clonar tal cual · Plantilla ganadora, de una vez
  app.post('/api/landings/rapida', soloDesdeLaApp, json, abreAjena((req) => req.body?.tipo === 'clon'), r((req) => crearRapida(req.body || {})));
  app.post('/api/landings/:id/rapida', soloDesdeLaApp, json, r((req) => accionRapida(req.params.id, req.body || {})));
  app.get('/api/landings/:id/reto/costo', r((req) => costoReto(req.params.id)));
  app.post('/api/landings/:id/reto', soloDesdeLaApp, json, r((req) => accionReto(req.params.id, req.body || {})));
  app.post('/api/landings', soloDesdeLaApp, json, abreAjena((req) => Boolean(req.body?.url)), r((req) => crear(req.body || {})));
  // (2026-11-25f) crear desde la plantilla con el equipo de agentes: { productoId, prompt?, motor? }
  app.post('/api/landings/crear', soloDesdeLaApp, jsonCrear, r((req) => crearDesdePlantilla(req.body || {})));
  // (2026-11-27f) la foto de una reseña real (la imagen en el cuerpo) -> { id }
  app.post('/api/landings/fotos', soloDesdeLaApp, foto, r((req) => subirFotoResena(req.body, req.get('Content-Type'))));
  app.get('/api/landings/:id', r((req) => leer(req.params.id)));
  app.delete('/api/landings/:id', soloDesdeLaApp, r((req) => borrar(req.params.id)));
  app.post('/api/landings/:id/medir', soloDesdeLaApp, abreAjena(), r((req) => medirDeNuevo(req.params.id)));
  app.post('/api/landings/:id/analizar', soloDesdeLaApp, json, r((req) => analizarDeNuevo(req.params.id, req.body || {})));
  app.get('/api/landings/:id/descargar', async (req, res) => {
    try {
      const l = leer(req.params.id);
      const dir = carpetaDe(l.id);
      const entradas = [{ nombre: 'index.html', origen: path.join(dir, 'index.html') }];
      for (const f of fs.existsSync(path.join(dir, 'assets')) ? fs.readdirSync(path.join(dir, 'assets')) : []) entradas.push({ nombre: `assets/${f}`, origen: path.join(dir, 'assets', f) });
      const plan = await prepararZip(entradas);
      res.set({ 'Content-Type': 'application/zip', 'Content-Disposition': `attachment; filename="landing-${l.id}.zip"`, 'Cache-Control': 'no-store' });
      await enviarZip(res, plan);
    } catch (e) {
      if (!res.headersSent) res.status(e?.status || 500).json({ error: e?.message || 'No pude armar el zip.' });
    }
  });
  // (2026-12-01) la plantilla tal cual, para verla y capturarla. Aislada (sandbox): sus scripts no tocan la app.
  app.get('/landing/plantilla/:pid/*ruta', (req, res) => {
    let dir;
    try {
      dir = carpetaPlantilla(req.params.pid);
    } catch {
      return res.status(404).end();
    }
    const pedido = [].concat(req.params.ruta || []).join('/') || 'index.html';
    const f = path.resolve(dir, pedido);
    // (PRE-009) lo interno se decide sobre la ruta YA resuelta (la que de verdad se va a leer), no sobre el texto pedido
    const rel = rutaReal(dir, f);
    const primero = String(rel).split('/')[0].toLowerCase();
    if (rel === null || !f.startsWith(path.resolve(dir) + path.sep) || (INTERNOS.has(primero) && rel.toLowerCase() !== 'index.html' && !(primero === 'analisis-capturas' && rel.includes('/'))) || !fs.existsSync(f) || !fs.statSync(f).isFile()) return res.status(404).end();
    if (abrirConPase(req, res, `plantilla/${req.params.pid}`, pedido)) return;
    const ext = path.extname(f).toLowerCase();
    res.set({ ...cabecerasAisladas(ext, req.query?.captura === '1'), 'Content-Type': TIPOS[ext] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
    res.sendFile(f);
  });
  app.get('/landing/:id/*ruta', (req, res) => {
    let dir;
    try {
      dir = carpetaDe(req.params.id);
    } catch {
      return res.status(404).end();
    }
    const pedido = [].concat(req.params.ruta || []).join('/') || 'index.html';
    const f = path.resolve(dir, pedido);
    const rel = rutaReal(dir, f);
    if (rel === null || !f.startsWith(path.resolve(dir) + path.sep) || /(^|\/)(landing\.json|registro|textos|nuevos-|nuevas-|original\.html|reto-|datos-shopify|_tema)/i.test(rel) || !fs.existsSync(f) || !fs.statSync(f).isFile()) return res.status(404).end();
    if (abrirConPase(req, res, req.params.id, pedido)) return;
    const ext = path.extname(f).toLowerCase();
    // (2026-12-05b) las fotos se rehacen con el mismo nombre (la plantilla del Reto): se revalidan, no se guardan un año
    const h = { ...cabecerasAisladas(ext, req.query?.captura === '1'), 'Content-Type': TIPOS[ext] || 'application/octet-stream', 'Cache-Control': ext === '.html' || pedido.startsWith('fotos/') ? 'no-cache' : 'public, max-age=31536000' };
    if (/\.(html|css|js|svg)$/.test(ext) && /gzip/.test(req.headers['accept-encoding'] || '')) {
      res.set({ ...h, 'Content-Encoding': 'gzip', Vary: 'Accept-Encoding' });
      return res.end(zlib.gzipSync(fs.readFileSync(f), { level: 9 }));
    }
    res.set(h);
    res.sendFile(f);
  });
}
