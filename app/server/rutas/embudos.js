import express from 'express';
import { soloDesdeLaApp } from '../lib/productos.js';
import * as embudo from '../lib/embudo/index.js';
const json = express.json({ limit: '32kb' });
export default function rutasEmbudo(app) {
  const r = (fn) => async (req, res) => {
    try { res.set('Cache-Control', 'no-store').json(await fn(req)); }
    catch (e) { if (!e.status) console.error('[embudo]', e.message); res.status(e.status || 500).json({ error: e.status ? e.message : 'No se pudo completar el embudo. Vuelve a intentarlo.' }); }
  };
  app.get('/api/embudos', r(() => embudo.listar()));
  app.post('/api/embudos', soloDesdeLaApp, json, r((req) => embudo.crear(req.body || {})));
  app.post('/api/embudos/:id/guardar-avatar', soloDesdeLaApp, r((req) => embudo.guardarAvatarPendiente(req.params.id)));
  app.get('/api/embudos/:id', r((req) => embudo.ver(req.params.id)));
  app.put('/api/embudos/:id', soloDesdeLaApp, json, r((req) => embudo.editar(req.params.id, req.body || {})));
  app.post('/api/embudos/:id/presupuesto', soloDesdeLaApp, json, r((req) => embudo.presupuestar(req.params.id, req.body || {})));
  app.post('/api/embudos/:id/titulos', soloDesdeLaApp, json, r((req) => embudo.regenerarTitulos(req.params.id, req.body || {})));
  app.post('/api/embudos/:id/generar', soloDesdeLaApp, json, r((req) => embudo.generar(req.params.id, req.body || {})));
  // (2026-12-01c) el carrusel de la landing del producto, sin generar ni pagar
  app.get('/api/embudos/:id/landings', r((req) => embudo.landingsDisponibles(req.params.id)));
  app.post('/api/embudos/:id/landing', soloDesdeLaApp, json, r((req) => embudo.usarLanding(req.params.id, req.body || {})));
  app.post('/api/embudos/:id/imagen-landing', soloDesdeLaApp, json, r((req) => embudo.usarImagenLanding(req.params.id, req.body || {})));
  app.get('/api/embudos/:id/landing/:archivo', (req, res) => {
    try {
      const f = embudo.imagenLanding(req.params.id, req.params.archivo);
      res.set('Cache-Control', 'private, max-age=31536000, immutable');
      if (req.query.descargar === '1') res.download(f, req.query.nombre && /^[\w.-]{1,60}$/.test(String(req.query.nombre)) ? String(req.query.nombre) : req.params.archivo); else res.sendFile(f);
    } catch (e) { res.status(e.status || 500).json({ error: e.status ? e.message : 'No pude abrir el archivo.' }); }
  });
  // la conversación de venta por WhatsApp: escribirla (toda o una etapa), editarla y exportarla
  app.post('/api/embudos/:id/conversacion', soloDesdeLaApp, json, r((req) => embudo.escribirConversacion(req.params.id, req.body || {})));
  app.put('/api/embudos/:id/conversacion', soloDesdeLaApp, express.json({ limit: '256kb' }), r((req) => embudo.editarConversacion(req.params.id, req.body || {})));
  // (2026-12-01d) repartir en la conversación las fotos y videos de la landing (sin costo)
  app.post('/api/embudos/:id/conversacion/medios', soloDesdeLaApp, json, r((req) => embudo.colocarMediosConversacion(req.params.id, req.body || {})));
  app.get('/api/embudos/:id/conversacion/exportar', (req, res) => {
    try {
      const x = embudo.exportarConversacion(req.params.id, String(req.query.formato || 'txt'));
      res.set('Cache-Control', 'no-store').type(x.tipo).attachment(x.nombre).send(x.cuerpo);
    } catch (e) { res.status(e.status || 500).json({ error: e.status ? e.message : 'No pude exportar la conversación.' }); }
  });
  app.get('/api/embudos/:id/imagenes/:job/:seccion', (req, res) => {
    try {
      const f = embudo.imagen(req.params.id, req.params.job, req.params.seccion);
      res.set('Cache-Control', 'private, max-age=31536000, immutable');
      if (req.query.descargar === '1') res.download(f, `${req.params.seccion}.png`); else res.sendFile(f);
    } catch (e) { res.status(e.status || 500).json({ error: e.status ? e.message : 'No pude abrir la imagen.' }); }
  });
}
