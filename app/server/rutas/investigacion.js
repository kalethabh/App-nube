// La sección «Investigación de mercado» (lib/investigacion.js): una por producto, solo con su foto.
//
//   GET  /api/investigacion                      -> { productos: [{ id, nombre, foto, estado, fecha, veredicto, pais, resaltados }], motor }
//   GET  /api/investigacion/:id                  -> { producto, tarea, investigacion, resaltados }
//   POST /api/investigacion/:id  { pais?, soloAndromeda? }  lanza la investigación (10 a 30 minutos; no espera) -> { tarea }
//                                                 (soloAndromeda: le agrega a la hecha los conceptos para Meta, unos minutos)
//   PUT  /api/investigacion/:id/resaltados { resaltados: [{ id?, texto, seccion?, nota? }] } -> { resaltados }
//   PUT  /api/investigacion/:id/anuncios/:i { textos }  corrige un texto de anuncio (queda como aprendizaje) -> { anuncio }
//   GET  /api/investigacion/:id/competencia      -> { tarea, competencia }   la investigación competitiva con TrendTrack
//   POST /api/investigacion/:id/competencia { enlace, producto?, pais?, brandtracker?, retomar? }   lanza sus 6 etapas
//        de una vez (gasta créditos de TrendTrack del usuario; no espera) -> { tarea }
//   (2026-11-29e) el chat al final de la investigación (lib/investigacion-chat.js):
//   GET/POST/DELETE /api/investigacion/:id/chat  { texto, adjuntos }  -> { mensajes, pensando }   (POST no espera la respuesta)
//   POST /api/investigacion/:id/chat/adjuntos   (el archivo en crudo, su nombre en x-nombre) -> { id, nombre, tipo, url }
//   PUT  /api/investigacion/:id/chat/:mensaje/:i { gusta, porque }  «Me gusta» / «No me gusta, porque…» de una propuesta
//   POST /api/investigacion/:id/chat/voz   (dictar por voz, el respaldo: el audio en crudo) -> { texto }
//   GET  /archivos/investigacion-chat/:id/:adj/:archivo
import express from 'express';
import { soloDesdeLaApp, ErrorApp, idValido } from '../lib/productos.js';
import { motorElegido } from '../lib/motor-ia.js';
import * as inv from '../lib/investigacion.js';
import * as competencia from '../lib/competencia.js';
import * as chatInv from '../lib/investigacion-chat.js';

const crudo = express.raw({ type: () => true, limit: '40mb' });

const conErrores = (fn) => async (req, res, next) => {
  try {
    await fn(req, res);
  } catch (e) {
    if (e instanceof ErrorApp || (Number.isInteger(e?.status) && e.status >= 400 && e.status < 600)) return res.status(e.status).json({ error: e.message });
    next(e);
  }
};

const elId = (req) => {
  const id = String(req.params.id || '');
  if (!idValido(id)) throw new ErrorApp(404, 'No encuentro ese producto.');
  return id;
};

export default function rutasInvestigacion(app) {
  inv.cerrarLasCortadas();
  competencia.cerrarLasCortadas();

  app.get('/api/investigacion', (req, res) => res.set('Cache-Control', 'no-store').json({ productos: inv.listar(), motor: motorElegido() }));

  app.get('/api/investigacion/:id', conErrores((req, res) => {
    const e = inv.estado(elId(req));
    if (!e) throw new ErrorApp(404, 'No encuentro ese producto.');
    res.set('Cache-Control', 'no-store').json(e);
  }));

  app.post('/api/investigacion/:id', soloDesdeLaApp, conErrores((req, res) => {
    const b = req.body || {};
    const r = inv.investigar(elId(req), { pais: b.pais || null, soloAndromeda: b.soloAndromeda === true });
    // (2026-11-19o) «que haga todo de una»: con la investigación de mercado arranca a la vez la de la competencia en
    // TrendTrack (la marca que pegaste o, sin marca, la que más vende algo como tu producto). Si no se puede (sin
    // Claude o ya en marcha), la de mercado sigue igual.
    let comp = null;
    if (b.soloAndromeda !== true && b.conCompetencia !== false) {
      try {
        comp = competencia.investigar(elId(req), { enlace: String(b.competencia || ''), pais: b.pais || '', buscar: true });
      } catch (e) {
        comp = { error: e.message };
      }
    }
    res.status(202).json({ ...r, competencia: comp });
  }));

  app.get('/api/investigacion/:id/competencia', conErrores((req, res) => {
    const e = competencia.estado(elId(req));
    if (!e) throw new ErrorApp(404, 'No encuentro ese producto.');
    res.set('Cache-Control', 'no-store').json(e);
  }));

  app.post('/api/investigacion/:id/competencia', soloDesdeLaApp, conErrores((req, res) => {
    const c = req.body || {};
    res.status(202).json(competencia.investigar(elId(req), { enlace: c.enlace, producto: c.producto, pais: c.pais, brandtracker: c.brandtracker === true, retomar: c.retomar === true }));
  }));

  app.put('/api/investigacion/:id/anuncios/:i', soloDesdeLaApp, conErrores((req, res) => {
    res.json({ anuncio: inv.editarAnuncio(elId(req), Number(req.params.i), req.body?.textos) });
  }));

  app.put('/api/investigacion/:id/resaltados', soloDesdeLaApp, conErrores((req, res) => {
    res.json({ resaltados: inv.guardarResaltados(elId(req), req.body?.resaltados) });
  }));
  // ---- el chat de titulares (2026-11-29e)
  app.get('/api/investigacion/:id/chat', conErrores((req, res) => res.set('Cache-Control', 'no-store').json(chatInv.chat(elId(req)))));
  app.post('/api/investigacion/:id/chat', soloDesdeLaApp, conErrores((req, res) => res.json(chatInv.enviar(elId(req), req.body?.texto, req.body?.adjuntos))));
  app.delete('/api/investigacion/:id/chat', soloDesdeLaApp, conErrores((req, res) => res.json(chatInv.borrar(elId(req)))));
  app.post(
    '/api/investigacion/:id/chat/adjuntos',
    soloDesdeLaApp,
    (req, res, next) => crudo(req, res, (err) => (err ? res.status(err.status === 413 ? 413 : 400).json({ error: err.status === 413 ? 'Ese archivo pesa más de 40 MB. Pásame uno más liviano.' : 'No pude leer ese archivo.' }) : next())),
    conErrores(async (req, res) => res.json(await chatInv.subirAdjunto(elId(req), Buffer.isBuffer(req.body) ? req.body : null, decodeURIComponent(String(req.headers['x-nombre'] || ''))))),
  );
  const audio = express.raw({ type: () => true, limit: '25mb' });
  app.post(
    '/api/investigacion/:id/chat/voz',
    soloDesdeLaApp,
    (req, res, next) => audio(req, res, (err) => (err ? res.status(400).json({ error: 'No pude leer el audio.' }) : next())),
    conErrores(async (req, res) => {
      elId(req);
      const { transcribirVoz } = await import('../lib/oficina-chat.js');
      res.json(await transcribirVoz(Buffer.isBuffer(req.body) ? req.body : null, String(req.headers['content-type'] || 'audio/webm').split(';')[0]));
    }),
  );
  app.put('/api/investigacion/:id/chat/:mensaje/:i', soloDesdeLaApp, conErrores(async (req, res) => res.json(await chatInv.calificar(elId(req), req.params.mensaje, Number(req.params.i), { gusta: req.body?.gusta === true, porque: req.body?.porque }))));
  app.get('/archivos/investigacion-chat/:id/:adj/:archivo', (req, res) => {
    const f = chatInv.rutaAdjunto(String(req.params.id), String(req.params.adj), String(req.params.archivo));
    if (!f) return res.status(404).end();
    res.sendFile(f, { headers: { 'Cache-Control': 'private, max-age=86400' } });
  });
}
