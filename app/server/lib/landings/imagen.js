// (2026-11-29d) La imagen de una LANDING, con el motor elegido en Ajustes › Conexiones: tu ChatGPT (como siempre) o tu
// cuenta de Google en Google Flow (Nano Banana, lib/flow/). Si Flow se cae (tope diario, verificación de Google, sesión
// o un costo en créditos), sigue con ChatGPT si está conectado; si no, explica qué falta.
//
//   motorLandingListo() -> { listo, motor: 'chatgpt'|'flow', nombre, mensaje? }
//   generarImagenLanding({ prompt, referencias, aspecto, rutaDestino }) -> { ...resultado, motor }
const CAIDA_MS = { limite: 6 * 3600000, bloqueo: 30 * 60000, sinSesion: 10 * 60000, costo: 6 * 3600000 };
let flowCaidoHasta = 0;
let porQue = null;

export async function motorLandingListo() {
  const { motorImagenesLandings, codexParaImagenes } = await import('../motor-imagenes.js');
  const motor = motorImagenesLandings();
  if (motor === 'flow') return { listo: true, motor, nombre: 'Gemini (Google Flow)' };
  return codexParaImagenes() ? { listo: true, motor, nombre: 'ChatGPT' } : { listo: false, motor, nombre: 'ChatGPT', mensaje: 'Las imágenes se hacen con tu ChatGPT: conéctalo en Ajustes › Conexiones (o elige tu cuenta de Gemini).' };
}

export async function generarImagenLanding({ prompt, referencias = [], aspecto = '1:1', rutaDestino }) {
  const { motorImagenesLandings, codexParaImagenes, modeloFlow } = await import('../motor-imagenes.js');
  if (motorImagenesLandings() === 'flow' && Date.now() >= flowCaidoHasta) {
    try {
      const { generarConFlow } = await import('../flow/generar.js');
      return { ...(await generarConFlow({ prompt, referencias, aspecto, rutaDestino, modelo: modeloFlow() })), motor: 'flow' };
    } catch (e) {
      const clave = ['limite', 'bloqueo', 'sinSesion', 'costo'].find((k) => e?.[k]);
      if (!clave) throw e;
      flowCaidoHasta = Date.now() + CAIDA_MS[clave];
      porQue = e.message;
      if (!codexParaImagenes()) throw e;
      console.log(`[landings] Google Flow no disponible (${clave}): sigo con ChatGPT. ${e.message}`);
    }
  }
  const codex = codexParaImagenes();
  if (!codex) throw new Error(porQue && Date.now() < flowCaidoHasta ? porQue : 'Conecta ChatGPT en Ajustes para generar las imágenes.');
  const { generarConChatGPT } = await import('../../../../produccion/chatgpt-imagen.js');
  return { ...(await generarConChatGPT({ prompt, referencias, aspecto, rutaDestino, codex })), motor: 'chatgpt' };
}
