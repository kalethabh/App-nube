// (2026-11-29d) La puerta INTERNA de Google Flow: el motor de los anuncios de imagen corre en otro proceso
// (produccion/generar-imagen-ads.js) y el Chrome con tu sesión es uno solo, del servidor. Ese proceso le pide cada imagen
// aquí: POST /api/flow/generar, solo desde este computador y con el token de este proceso (va en su entorno, AIA_FLOW).
// La respuesta llega cuando termina la imagen; mientras, manda espacios cada 20 s para que la conexión no se corte.
import crypto from 'node:crypto';
import path from 'node:path';
import { PUERTO, RAIZ } from '../rutas.js';

const TOKEN = crypto.randomBytes(24).toString('hex');

export const datosInternosFlow = () => ({ url: `http://127.0.0.1:${PUERTO}/api/flow/generar`, token: TOKEN });

const dentro = (p) => {
  const r = path.resolve(String(p || ''));
  return r === RAIZ || r.startsWith(RAIZ + path.sep) ? r : null;
};
const desdeAqui = (req) => /^(127\.|::1$|::ffff:127\.)/.test(String(req.socket?.remoteAddress || '')) && !req.headers['x-forwarded-for'];

export async function atenderGenerar(req, res) {
  const t = String(req.headers['x-kads-flow'] || '');
  const ok = t.length === TOKEN.length && crypto.timingSafeEqual(Buffer.from(t), Buffer.from(TOKEN));
  if (!ok || !desdeAqui(req)) return res.status(404).json({ error: 'No existe esa ruta.' });
  const b = req.body || {};
  const rutaDestino = dentro(b.rutaDestino);
  const referencias = Array.isArray(b.referencias) ? b.referencias.map(dentro) : [];
  if (!rutaDestino || referencias.some((r) => !r) || typeof b.prompt !== 'string' || !b.prompt.trim()) {
    return res.status(400).json({ error: 'Pedido inválido para Google Flow.' });
  }
  res.status(200).set({ 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.flushHeaders?.();
  const latido = setInterval(() => res.write(' '), Number(process.env.KADS_FLOW_LATIDO_MS) || 20000);
  const control = new AbortController();
  res.on('close', () => {
    if (!res.writableEnded) control.abort();
  });
  try {
    const { generarConFlow } = await import('./generar.js');
    const r = await generarConFlow({ prompt: b.prompt, referencias, aspecto: String(b.aspecto || '1:1'), rutaDestino, modelo: b.modelo === '2.1' ? '2.1' : 'pro', senal: control.signal });
    res.end(JSON.stringify({ ok: true, ...r }));
  } catch (e) {
    const marcas = Object.fromEntries(['sinSesion', 'limite', 'bloqueo', 'contenido', 'costo', 'cancelado', 'esFalloDeModelo', 'cambioFlow'].filter((k) => e?.[k]).map((k) => [k, true]));
    res.end(JSON.stringify({ ok: false, error: String(e?.message || e), ...marcas }));
  } finally {
    clearInterval(latido);
  }
}
