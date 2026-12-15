// OFICINA VIRTUAL (lib/oficina.js): los agentes, con lo que están haciendo.
//   GET /api/oficina            -> { configurada, nombre, agentes, resumen }
//   PUT /api/oficina/agentes    { agentes: { [id]: { nombre, avatar } }, nombreOficina? }  -> lo mismo, al día
//   PUT /api/oficina/zonas      { zonas: [{ id | nueva, lugar, nombre?, color?, tipo? }] }  (diseñar la oficina)
//   GET /api/oficina/chat · POST /api/oficina/chat { texto, adjuntos: [id], aprobar?: { id, huella } } · DELETE /api/oficina/chat   (lib/oficina-chat.js)
//     (aprobar: el botón «Dale» de un pendiente; lo aprueba la app con la versión que viste, sin pasar por la IA)
//   POST /api/oficina/chat/adjuntos (el archivo en crudo, su nombre en x-nombre) -> { id, nombre, tipo, url }
//   GET /archivos/oficina/adjuntos/:id/:archivo
//   POST /api/oficina/chat/voz (el audio grabado, en crudo) -> { texto }   (dictar por voz, el respaldo)
//   GET/POST /api/anuncios/:slug/opinion { voto: 'bien'|'mal', partes, texto, paraTodos }  (el 👍/👎 que enseña)
//   (2026-12-01a) ESTADO DE LA IA (lib/estado-ia.js):
//   GET /api/oficina/estado-ia[?fresco=1]   -> { general, escribe, modelos, kie, voz, sugerencias }
//   GET /api/oficina/estado-ia/en-vivo       Server-Sent Events: cada cambio, al instante
//   POST /api/oficina/estado-ia/cambiar      { tipo: 'motor', motor } | { tipo: 'modelo', categoria, opcion } -> lo mismo
import express from 'express';
import { soloDesdeLaApp } from '../lib/productos.js';
import { oficina, guardarAgentes, guardarZonas } from '../lib/oficina.js';
import { chat, enviar, borrarChat, opinar, opinionDe, subirAdjunto, rutaAdjunto, transcribirVoz } from '../lib/oficina-chat.js';

const json = express.json({ limit: '32kb' });
const crudo = express.raw({ type: () => true, limit: '400mb' }); // (los videos para clonar pesan)
const audio = express.raw({ type: () => true, limit: '25mb' });

export default function rutasOficina(app) {
  app.get('/api/oficina', async (req, res) => {
    try {
      res.set('Cache-Control', 'no-store').json(await oficina());
    } catch (e) {
      console.error('[oficina]', e);
      res.status(500).json({ error: 'No pude armar la oficina. Vuelve a intentar.' });
    }
  });
  app.put('/api/oficina/agentes', soloDesdeLaApp, json, async (req, res) => {
    try {
      res.json(await guardarAgentes(req.body || {}));
    } catch (e) {
      console.error('[oficina]', e);
      res.status(500).json({ error: 'No pude guardar los nombres.' });
    }
  });
  const conErrores = (fn) => async (req, res) => {
    try {
      res.set('Cache-Control', 'no-store').json(await fn(req));
    } catch (e) {
      if (e?.status) return res.status(e.status).json({ error: e.message });
      console.error('[oficina]', e);
      res.status(500).json({ error: 'Algo falló. Vuelve a intentar.' });
    }
  };
  app.put('/api/oficina/zonas', soloDesdeLaApp, json, conErrores((req) => guardarZonas(req.body || {})));
  app.get('/api/oficina/chat', conErrores(() => chat()));
  // (2026-11-21d) el semáforo de las imágenes del chat: 🟢 bien / 🔴 mal (y «nada» para quitarlo)
  app.get('/api/oficina/imagenes/:lote/votos', conErrores(async (req) => (await import('../lib/oficina-votos.js')).votosDelLote(String(req.params.lote))));
  app.post('/api/oficina/imagenes/voto', soloDesdeLaApp, json, conErrores(async (req) => (await import('../lib/oficina-votos.js')).votar(req.body || {})));
  app.post('/api/oficina/chat', soloDesdeLaApp, json, conErrores((req) => enviar(req.body?.texto, req.body?.adjuntos, req.body?.aprobar)));
  app.post(
    '/api/oficina/chat/adjuntos',
    soloDesdeLaApp,
    (req, res, next) => crudo(req, res, (err) => (err ? res.status(err.status === 413 ? 413 : 400).json({ error: err.status === 413 ? 'Ese archivo pesa más de 400 MB. Pásame uno más liviano.' : 'No pude leer ese archivo.' }) : next())),
    conErrores((req) => subirAdjunto(Buffer.isBuffer(req.body) ? req.body : null, decodeURIComponent(String(req.headers['x-nombre'] || '')))),
  );
  app.post(
    '/api/oficina/chat/voz',
    soloDesdeLaApp,
    (req, res, next) => audio(req, res, (err) => (err ? res.status(400).json({ error: 'No pude leer el audio.' }) : next())),
    conErrores((req) => transcribirVoz(Buffer.isBuffer(req.body) ? req.body : null, String(req.headers['content-type'] || 'audio/webm').split(';')[0])),
  );
  app.get('/archivos/oficina/adjuntos/:id/:archivo', (req, res) => {
    const f = rutaAdjunto(String(req.params.id), String(req.params.archivo));
    if (!f) return res.status(404).end();
    // (un .html adjunto se ve, pero sin correr nada suyo ni tocar la app)
    res.sendFile(f, { headers: { 'Cache-Control': 'private, max-age=86400', 'X-Content-Type-Options': 'nosniff', ...(/\.(html?|svg)$/i.test(f) ? { 'Content-Security-Policy': "sandbox; frame-ancestors 'self'" } : {}) } });
  });
  app.delete('/api/oficina/chat', soloDesdeLaApp, conErrores(() => borrarChat()));
  const estadoIA = () => import('../lib/estado-ia.js');
  app.get('/api/oficina/estado-ia/en-vivo', async (req, res) => {
    const { escucharEstadoIA } = await estadoIA();
    res.writeHead(200, { 'Content-Type': 'text/event-stream; charset=utf-8', 'Cache-Control': 'no-store', Connection: 'keep-alive', 'X-Accel-Buffering': 'no' });
    res.write('retry: 5000\n\n');
    const dejar = escucharEstadoIA((valor) => res.write(`data: ${JSON.stringify(valor)}\n\n`));
    const latido = setInterval(() => res.write(': sigo\n\n'), 25000);
    req.on('close', () => {
      clearInterval(latido);
      dejar();
    });
  });
  app.get('/api/oficina/estado-ia', conErrores(async (req) => (await estadoIA()).estadoDeLaIA({ fresco: req.query.fresco === '1' })));
  app.post('/api/oficina/estado-ia/cambiar', soloDesdeLaApp, json, conErrores(async (req) => (await estadoIA()).cambiar(req.body || {})));
  app.get('/api/anuncios/:slug/opinion', conErrores((req) => ({ opinion: opinionDe(req.params.slug) || null })));
  app.post('/api/anuncios/:slug/opinion', soloDesdeLaApp, json, conErrores((req) => opinar({ ...(req.body || {}), slug: req.params.slug })));
}
