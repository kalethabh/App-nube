// La sección «Investigación de mercado» (lib/investigacion.js): una por producto, solo con su foto.
//
//   GET  /api/investigacion                      -> { productos: [{ id, nombre, foto, estado, fecha, veredicto, pais, resaltados }], motor }
//   GET  /api/investigacion/:id                  -> { producto, tarea, investigacion, resaltados }
//   POST /api/investigacion/:id  { pais?, soloAndromeda?, actualizar?, conCompetencia?, confirmoCreditos?, competencia?, brandtracker? }  lanza la investigación (10 a 30 minutos; no espera) -> { tarea, mercado, competencia }
//                                                 (E8: reutiliza la vigente salvo `actualizar`; la competencia solo con conCompetencia Y confirmoCreditos)
//        (2026-12-04) Reddit entra solo (salvo conReddit: false): + { planReddit, topeReddit?, confirmoReddit } (solo Reddit)
//        lee Reddit con Apify antes; sin el sí al total no lanza nada. { soloVoz: true }: «Leer Reddit ahora» sobre la hecha
//   POST /api/investigacion/:id/reddit/plan { plan?, pais?, topeUsd?, conCompetencia?, brandtracker? } -> { clave, plan, costo, total, creditos?, origen }   GET .../reddit
//   GET/PUT /api/investigacion/apify/tope { topeUsd }   el tope por corrida de Apify (US$1 por defecto)
//   GET  /api/investigacion/:id/costo?pais=&brandtracker=1  -> { creditos, dias, mercado, competencia }   PUT .../vigencia { dias }   GET .../evidencia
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
import { lanzar } from '../lib/investigacion-lanzar.js';
import * as invReddit from '../lib/investigacion-reddit.js';
import { guardarTope, leerTope, hayClave, ACTOR } from '../lib/apify-reddit.js';
import { estimarCreditos, guardarVigenciaDias, leerVigenciaDias, vigencia } from '../lib/investigacion-politica.js';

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

  // (2026-12-04) leer Reddit con Apify: el tope por corrida (US$1 por defecto) y si hay clave (nunca su valor)
  app.get('/api/investigacion/apify/tope', (req, res) => res.set('Cache-Control', 'no-store').json({ topeUsd: leerTope(), clave: hayClave(), actor: { nombre: ACTOR.nombre, ficha: ACTOR.ficha, precioResultado: ACTOR.precioResultado } }));
  app.put('/api/investigacion/apify/tope', soloDesdeLaApp, conErrores((req, res) => res.json({ topeUsd: guardarTope(req.body?.topeUsd) })));

  app.get('/api/investigacion', (req, res) => res.set('Cache-Control', 'no-store').json({ productos: inv.listar(), motor: motorElegido() }));

  app.get('/api/investigacion/:id', conErrores((req, res) => {
    const e = inv.estado(elId(req));
    if (!e) throw new ErrorApp(404, 'No encuentro ese producto.');
    res.set('Cache-Control', 'no-store').json(e);
  }));

  // (E8) Lo que se lanza lo decide lib/investigacion-lanzar.js: reutiliza lo vigente (`actualizar: true` la rehace) y la
  // competencia en TrendTrack solo corre con `conCompetencia: true` Y `confirmoCreditos: true` (el sí al estimado).
  app.post('/api/investigacion/:id', soloDesdeLaApp, conErrores((req, res) => {
    const r = lanzar(elId(req), req.body || {}, { mercado: inv, competencia });
    res.status(r.mercado?.reutilizada || r.mercado?.esperando ? 200 : 202).json(r);
  }));

  // cuánto costaría la competencia, cuánto lleva hecho lo vigente y la evidencia para copy
  app.get('/api/investigacion/:id/costo', conErrores((req, res) => {
    const id = elId(req);
    const dias = leerVigenciaDias(id);
    res.set('Cache-Control', 'no-store').json({
      creditos: estimarCreditos({ brandtracker: req.query.brandtracker === '1' }),
      dias,
      mercado: vigencia({ ...inv.estadoVigente(id), pedido: req.query.pais || inv.estadoVigente(id).pais, dias }),
      competencia: vigencia({ ...competencia.estadoVigente(id), pedido: req.query.pais || competencia.estadoVigente(id).pais, dias }),
    });
  }));
  // (2026-12-04) el plan de la búsqueda en Reddit y su costo, sin gastar (sin `plan`, la IA lo propone en ~1 minuto)
  app.post('/api/investigacion/:id/reddit/plan', soloDesdeLaApp, conErrores(async (req, res) => {
    const b = req.body || {};
    const r = await invReddit.proponerPlan(elId(req), { plan: b.plan || null, pais: b.pais || null, topeUsd: b.topeUsd ?? null });
    // (2026-12-04) un solo sí: con la competencia encendida, también los créditos de TrendTrack que gastaría
    res.set('Cache-Control', 'no-store').json({ ...r, ...(b.conCompetencia ? { creditos: estimarCreditos({ brandtracker: b.brandtracker === true }) } : {}) });
  }));
  app.get('/api/investigacion/:id/reddit', conErrores((req, res) => res.set('Cache-Control', 'no-store').json({ ultima: invReddit.resumen(elId(req)), clave: hayClave(), topeUsd: leerTope() })));
  app.put('/api/investigacion/:id/vigencia', soloDesdeLaApp, conErrores((req, res) => res.json({ dias: guardarVigenciaDias(elId(req), req.body?.dias) })));
  app.get('/api/investigacion/:id/evidencia', conErrores((req, res) => {
    const e = inv.evidenciaDe(elId(req));
    if (!e) throw new ErrorApp(404, 'Este producto todavía no tiene investigación.');
    res.set('Cache-Control', 'no-store').json(e);
  }));

  // (AG-investigacion) el bloque «para el copy», resuelto: lo que AG-copy lee directo
  app.get('/api/investigacion/:id/para-copy', conErrores((req, res) => {
    const pc = inv.paraCopyDe(elId(req));
    if (!pc) throw new ErrorApp(404, 'Este producto todavía no tiene investigación.');
    res.set('Cache-Control', 'no-store').json(pc);
  }));

  app.get('/api/investigacion/:id/competencia', conErrores((req, res) => {
    const e = competencia.estado(elId(req));
    if (!e) throw new ErrorApp(404, 'No encuentro ese producto.');
    res.set('Cache-Control', 'no-store').json(e);
  }));

  app.post('/api/investigacion/:id/competencia', soloDesdeLaApp, conErrores((req, res) => {
    const c = req.body || {};
    // (E8) gasta créditos de TrendTrack: sin el sí del usuario al estimado no se llama
    if (c.confirmoCreditos !== true) return res.status(428).json({ error: 'Confirma los créditos de TrendTrack antes de investigar la competencia.', necesitaConfirmar: true, creditos: estimarCreditos({ brandtracker: c.brandtracker === true }) });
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
    // (un .html adjunto se ve, pero sin correr nada suyo ni tocar la app)
    res.sendFile(f, { headers: { 'Cache-Control': 'private, max-age=86400', 'X-Content-Type-Options': 'nosniff', ...(/\.(html?|svg)$/i.test(f) ? { 'Content-Security-Policy': "sandbox; frame-ancestors 'self'" } : {}) } });
  });
}
