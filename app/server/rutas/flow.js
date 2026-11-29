// (2026-11-29d) Ajustes › Conexiones › «Gemini · Google Flow (imágenes)» (lib/flow/): tu cuenta de Google para hacer las
// imágenes de los anuncios de imagen y de las landings con Nano Banana en Google Flow.
//   GET  /api/flow/estado    -> { navegador, sesion, revisada, motores: { imagenes, landings }, modelo, modelos }
//   POST /api/flow/conectar  -> abre una ventana normal de Chrome en Flow para que inicies sesión (tú escribes)
//   POST /api/flow/revisar   -> comprueba la sesión (abre el Chrome de la app un momento)
//   PUT  /api/flow/ajustes { imagenes?, landings?, modelo? }
// (POST /api/flow/generar, la puerta interna del motor, está en server/index.js, antes del ingreso.)
import express from 'express';
import { modoPrueba } from '../lib/modo-prueba.js';
import { PUERTO_DE_PRUEBA } from '../lib/rutas.js';
import { soloDesdeLaApp, ErrorApp } from '../lib/productos.js';
import { motorDeImagenes, elegirMotorDeImagenes, motorImagenesLandings, elegirMotorImagenesLandings, modeloFlow, elegirModeloFlow } from '../lib/motor-imagenes.js';

const json = express.json({ limit: '10kb' });
let ultima = null; // { sesion, detalle, ventanaAbierta, sinChrome, fecha }

async function estado() {
  const { estadoNavegador } = await import('../lib/flow/navegador.js');
  const { MODELOS_FLOW } = await import('../lib/flow/generar.js');
  const nav = estadoNavegador();
  return {
    navegador: nav,
    sesion: nav.ventanaLogin ? 'ventana-abierta' : ultima?.sesion || 'sin-revisar',
    detalle: ultima?.detalle || null,
    revisada: ultima?.fecha || null,
    motores: { imagenes: motorDeImagenes(), landings: motorImagenesLandings() },
    modelo: modeloFlow(),
    modelos: Object.values(MODELOS_FLOW).map(({ id, nombre }) => ({ id, nombre })),
  };
}

export default function rutasFlow(app) {
  // (solo en una app de prueba en modo prueba: probar-flow.mjs habla directo con la puerta interna)
  if (modoPrueba() && PUERTO_DE_PRUEBA) app.get('/api/flow/__prueba-token', async (req, res) => res.json((await import('../lib/flow/interno.js')).datosInternosFlow()));
  app.get('/api/flow/estado', async (req, res) => res.set('Cache-Control', 'no-store').json(await estado()));
  app.post('/api/flow/conectar', soloDesdeLaApp, async (req, res, next) => {
    try {
      const { abrirParaIniciarSesion } = await import('../lib/flow/navegador.js');
      const r = await abrirParaIniciarSesion();
      ultima = null;
      res.json({ ok: true, ...r, ...(await estado()) });
    } catch (e) {
      next(new ErrorApp(e.sinChrome ? 400 : 500, e.message));
    }
  });
  app.post('/api/flow/revisar', soloDesdeLaApp, async (req, res) => {
    const { revisarSesionFlow } = await import('../lib/flow/generar.js');
    ultima = { ...(await revisarSesionFlow()), fecha: new Date().toISOString() };
    res.json(await estado());
  });
  app.put('/api/flow/ajustes', soloDesdeLaApp, json, async (req, res, next) => {
    try {
      const b = req.body || {};
      if (b.imagenes !== undefined) elegirMotorDeImagenes(String(b.imagenes));
      if (b.landings !== undefined) elegirMotorImagenesLandings(String(b.landings));
      if (b.modelo !== undefined) elegirModeloFlow(String(b.modelo));
      res.json(await estado());
    } catch (e) {
      next(e);
    }
  });
}
