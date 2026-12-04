// Los modos nuevos de la Investigación (lib/modos-investigacion/). Este archivo carga antes que investigacion.js (orden
// alfabético), así /api/investigacion/modos… no lo toma la ruta /api/investigacion/:id.
//
//   GET  /api/investigacion/modos?producto=          -> { modos, corridas, motor }
//   GET  /api/investigacion/modos/:modo/costo?…       -> { creditos }
//   POST /api/investigacion/modos/:modo { producto?, opciones, confirmoCreditos }   -> { corrida }  (sin el sí: 428 con el costo)
//   GET  /api/investigacion/modos/corrida/:cid        -> { corrida, resultado, mockups, vigilancia, alertas }
//   POST /api/investigacion/modos/corrida/:cid/reintentar { confirmoCreditos }      -> { corrida }
//   GET  /api/investigacion/modos/mockup/costo        -> { creditos, dolares, modelo }
//   POST /api/investigacion/modos/corrida/:cid/mockup { nombre, titulo, confirmoCosto }  -> { mockup }  (kie.ai; 428 sin el sí)
//   PUT  /api/investigacion/modos/corrida/:cid/vigilancia { activa, hora, marcas, brandtracker, confirmoCreditos }
//   POST /api/investigacion/modos/corrida/:cid/vigilancia/ahora { confirmoCreditos }
//   POST /api/investigacion/modos/corrida/:cid/para-copy { producto }  -> { guardado }  (Voz del cliente → hallazgos del producto)
//   GET  /api/investigacion/modos/corrida/:cid/mockups/:archivo  (los mockups; bajo /api/investigacion por los permisos)
import { soloDesdeLaApp, ErrorApp, idValido } from '../lib/productos.js';
import * as modos from '../lib/modos-investigacion/index.js';

const conErrores = (fn) => async (req, res, next) => {
  try {
    await fn(req, res);
  } catch (e) {
    if (e instanceof ErrorApp || (Number.isInteger(e?.status) && e.status >= 400 && e.status < 600)) return res.status(e.status).json({ error: e.message, ...(e.creditos ? { creditos: e.creditos, necesitaConfirmar: true } : {}), ...(e.costo ? { costo: e.costo, necesitaConfirmar: true } : {}), ...(e.apify ? { apify: e.apify } : {}) });
    next(e);
  }
};
const producto = (x) => {
  const id = x ? String(x) : null;
  if (id && !idValido(id)) throw new ErrorApp(404, 'No encuentro ese producto.');
  return id;
};

export default function rutasInvestigacionModos(app) {
  modos.cerrarLasCortadas();
  modos.programarVigilancia();

  app.get('/api/investigacion/modos', conErrores((req, res) => res.set('Cache-Control', 'no-store').json(modos.listar({ producto: producto(req.query.producto), modo: req.query.modo === 'voz-cliente' ? 'voz-cliente' : null }))));
  // (2026-12-04) «Mandar a Para el copy»: la voz del cliente queda como hallazgos del producto
  app.post('/api/investigacion/modos/corrida/:cid/para-copy', soloDesdeLaApp, conErrores((req, res) => res.json(modos.mandarAParaCopy(req.params.cid, { producto: producto(req.body?.producto) }))));
  app.get('/api/investigacion/modos/mockup/costo', (req, res) => res.json(modos.costoMockup()));
  app.get('/api/investigacion/modos/corrida/:cid', conErrores((req, res) => res.set('Cache-Control', 'no-store').json(modos.estado(req.params.cid))));
  app.get('/api/investigacion/modos/:modo/costo', conErrores((req, res) => res.json(modos.costo(req.params.modo, req.query || {}))));
  app.post('/api/investigacion/modos/corrida/:cid/reintentar', soloDesdeLaApp, conErrores((req, res) => {
    const c = modos.estado(req.params.cid).corrida;
    res.status(202).json(modos.lanzar(c.modo, { producto: c.producto, padre: c.padre, retomar: c.id, confirmoCreditos: req.body?.confirmoCreditos === true }));
  }));
  app.post('/api/investigacion/modos/corrida/:cid/mockup', soloDesdeLaApp, conErrores(async (req, res) => res.json(await modos.generarMockup(req.params.cid, { nombre: req.body?.nombre, titulo: req.body?.titulo, confirmoCosto: req.body?.confirmoCosto === true }))));
  app.put('/api/investigacion/modos/corrida/:cid/vigilancia', soloDesdeLaApp, conErrores((req, res) => {
    const b = req.body || {};
    res.json(modos.guardarVigilancia(req.params.cid, { activa: b.activa === true, hora: b.hora, marcas: b.marcas, brandtracker: b.brandtracker === true, confirmoCreditos: b.confirmoCreditos === true }));
  }));
  app.post('/api/investigacion/modos/corrida/:cid/vigilancia/ahora', soloDesdeLaApp, conErrores((req, res) => res.status(202).json(modos.vigilarAhora(req.params.cid, { confirmoCreditos: req.body?.confirmoCreditos === true }))));
  app.post('/api/investigacion/modos/:modo', soloDesdeLaApp, conErrores((req, res) => {
    const b = req.body || {};
    res.status(202).json(modos.lanzar(req.params.modo, { producto: producto(b.producto), opciones: b.opciones || {}, confirmoCreditos: b.confirmoCreditos === true }));
  }));
  app.get('/api/investigacion/modos/producto/:id/logo', (req, res) => {
    const f = idValido(String(req.params.id)) ? modos.rutaLogoProducto(String(req.params.id)) : null;
    if (!f) return res.status(404).end();
    res.sendFile(f, { headers: { 'Cache-Control': 'private, max-age=3600' } });
  });
  app.get('/api/investigacion/modos/corrida/:cid/mockups/:archivo', (req, res) => {
    const f = modos.rutaMockup(String(req.params.cid), String(req.params.archivo));
    if (!f) return res.status(404).end();
    res.sendFile(f, { headers: { 'Cache-Control': 'private, max-age=86400' } });
  });
}
