// (2026-11-29d) Pedirle una imagen a GOOGLE FLOW desde el motor (otro proceso): el Chrome con tu sesión de Google vive en
// el servidor de la app (app/server/lib/flow/), así que el motor le manda cada imagen por la puerta interna
// (POST /api/flow/generar con el token que la app pone en AIA_FLOW). Mismo resultado y mismos errores marcados que
// generarConChatGPT: { ruta, segundos, modeloReal, creditos: 0, taskId }.
//
//   flowDesdeEntorno(env) -> { url, token, modelo } | null
//   generarConFlowRemoto(flow, { prompt, referencias, aspecto, rutaDestino, senal })
import path from 'node:path';

export function flowDesdeEntorno(env = process.env) {
  try {
    const d = JSON.parse(env.AIA_FLOW || 'null');
    return d && typeof d.url === 'string' && typeof d.token === 'string' ? { url: d.url, token: d.token, modelo: d.modelo === '2.1' ? '2.1' : 'pro' } : null;
  } catch {
    return null;
  }
}

export async function generarConFlowRemoto(flow, { prompt, referencias = [], aspecto = '1:1', rutaDestino, senal = null }) {
  let r;
  try {
    r = await fetch(flow.url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-kads-flow': flow.token },
      body: JSON.stringify({ prompt, referencias: referencias.map((x) => path.resolve(String(x))), aspecto, rutaDestino: path.resolve(rutaDestino), modelo: flow.modelo }),
      signal: senal || undefined,
    });
  } catch (e) {
    throw Object.assign(new Error(`No pude hablar con la app para usar Google Flow: ${e?.message || e}`), { esFalloDeModelo: true });
  }
  const texto = await r.text();
  let d = null;
  try {
    d = JSON.parse(texto);
  } catch {
    d = null;
  }
  if (!d) throw Object.assign(new Error(`Google Flow no respondió bien (${r.status}).`), { esFalloDeModelo: true });
  if (!d.ok) {
    const { ok, error, ...marcas } = d;
    throw Object.assign(new Error(error || 'Google Flow no hizo la imagen.'), marcas);
  }
  const { ok, ...res } = d;
  return res;
}
