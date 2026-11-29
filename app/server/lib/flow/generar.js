// (2026-11-29d) Una imagen con Nano Banana en GOOGLE FLOW, con tu cuenta de Google (navegador.js). Misma firma y mismo
// resultado que generarConChatGPT (produccion/chatgpt-imagen.js), así los anuncios de imagen y las landings la usan igual.
// Sigue los pasos de .claude/skills/anuncios-sketch/references/google-flow.md: proyecto «Kads» → Imagen → Nano Banana
// Pro → proporción → 1 salida → referencias → prompt → Generar → descargar. Busca cada control por su TEXTO y su ROL
// (en inglés o en español), no por posición: Flow cambia seguido.
//
// Reglas que no se rompen: nunca escribe contraseñas, nunca resuelve un CAPTCHA ni una verificación, nunca cambia la
// cuenta ni compra créditos, nunca usa el «Agent» de Flow. Si Flow muestra un COSTO en créditos para la imagen, se
// detiene sin generar. Si algo falla deja una captura en temp/_flow/fallos/ para ver qué cambió.
//
// Errores marcados (como los de ChatGPT): sinSesion · limite (tope diario) · bloqueo (actividad inusual, CAPTCHA,
// verificación) · contenido (filtro) · costo (pide créditos) · cancelado · esFalloDeModelo (cualquier otro).
//
//   generarConFlow({ prompt, referencias, aspecto, rutaDestino, modelo: 'pro'|'2.1', senal, plazoMs })
//     -> { ruta, segundos, modeloReal, creditos: 0, taskId }
//   revisarSesionFlow() -> { sesion: 'ok'|'sin-sesion', detalle? }
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { conPagina, URL_FLOW, DIR_FLOW } from './navegador.js';

const PLAZO_MS = 5 * 60000;
export const MODELOS_FLOW = Object.freeze({
  pro: { id: 'pro', nombre: 'Nano Banana Pro', re: /nano\s*banana\s*pro/i },
  '2.1': { id: '2.1', nombre: 'Nano Banana 2.1', re: /nano\s*banana\s*2(\.1)?(?!\s*lite)/i },
});
// las proporciones que ofrece Flow para imágenes; las demás se piden en la más cercana y se recortan al final
const EN_FLOW = { '1:1': '1:1', '9:16': '9:16', '16:9': '16:9', '3:4': '3:4', '4:3': '4:3', '4:5': '3:4', '2:3': '9:16', '3:2': '16:9' };

const RE = {
  sinSesion: /\b(sign in|iniciar sesi[oó]n|acceder|inicia sesi[oó]n|choose an account|elige una cuenta)\b/i,
  bloqueo: /(unusual activity|actividad inusual|not a robot|no soy un robot|verify it'?s you|verifica que eres t[uú]|captcha|suspicious|sospechosa)/i,
  rapido: /(too quickly|demasiado r[aá]pido|demasiadas solicitudes|too many requests)/i,
  limite: /(daily limit|l[ií]mite diario|limit reached|alcanzaste el l[ií]mite|has alcanzado|out of (free )?generations|try again tomorrow|vuelve a intentarlo ma[ñn]ana|quota)/i,
  contenido: /(violat|policy|pol[ií]tica|couldn'?t generate|no se pudo generar|no pudimos generar|blocked|bloquead|safety|seguridad)/i,
  nuevoProyecto: /^(\+\s*)?(new project|nuevo proyecto|crear proyecto|create project)$/i,
  imagen: /^(image|images|imagen|im[aá]genes|create image|crear imagen)$/i,
  generar: /^(generate|generar|create|crear|send|enviar|submit)$/i,
  descargar: /(download|descargar)/i,
  agregar: /(add|agregar|a[ñn]adir|upload|subir|attach|adjuntar|ingredients|ingredientes|\+)/i,
};

function errorCon(mensaje, marcas = {}) {
  return Object.assign(new Error(mensaje), marcas);
}
const texto = async (page) => {
  try {
    return await page.evaluate(() => document.body?.innerText || '');
  } catch {
    return '';
  }
};
const visible = async (loc) => {
  try {
    return (await loc.count()) > 0 && (await loc.first().isVisible());
  } catch {
    return false;
  }
};
/** El primer control visible (botón, opción, pestaña…) cuyo nombre encaje con re. */
async function control(page, re, roles = ['button', 'menuitem', 'option', 'menuitemradio', 'radio', 'tab', 'link', 'combobox']) {
  for (const role of roles) {
    const loc = page.getByRole(role, { name: re });
    const n = await loc.count().catch(() => 0);
    for (let i = 0; i < n; i++) {
      const l = loc.nth(i);
      if (await l.isVisible().catch(() => false)) return l;
    }
  }
  const t = page.getByText(re);
  const n = await t.count().catch(() => 0);
  for (let i = 0; i < n; i++) if (await t.nth(i).isVisible().catch(() => false)) return t.nth(i);
  return null;
}

async function captura(page, motivo) {
  try {
    const dir = path.join(DIR_FLOW, 'fallos');
    fs.mkdirSync(dir, { recursive: true });
    const nombre = `${new Date().toISOString().replace(/[:.]/g, '-')}-${String(motivo).replace(/[^a-z0-9-]/gi, '').slice(0, 30)}.png`;
    await page.screenshot({ path: path.join(dir, nombre), fullPage: false });
    const viejas = fs.readdirSync(dir).filter((f) => f.endsWith('.png')).sort();
    for (const f of viejas.slice(0, Math.max(0, viejas.length - 20))) fs.rmSync(path.join(dir, f), { force: true });
    return path.join(dir, nombre);
  } catch {
    return null;
  }
}

/** Lo que dice la página que impide seguir (verificación, tope, filtro, sesión), como error marcado; o null. */
async function problemaDeLaPagina(page, { despuesDe = '' } = {}) {
  const url = page.url();
  if (/accounts\.google\.com/.test(url)) return errorCon('Tu sesión de Google en Flow no está iniciada. Ve a Ajustes › Conexiones › Gemini y toca «Conectar mi cuenta de Google».', { sinSesion: true });
  if ((await page.locator('iframe[src*="recaptcha"], iframe[title*="reCAPTCHA" i]').count().catch(() => 0)) > 0) {
    return errorCon('Google pidió una verificación (CAPTCHA) en Flow. La app no la resuelve: ábrela tú en Ajustes › Gemini › «Conectar mi cuenta de Google», complétala y vuelve a intentar.', { bloqueo: true });
  }
  const t = (await texto(page)).replace(despuesDe, '');
  if (RE.bloqueo.test(t)) return errorCon('Google marcó «actividad inusual» en Flow y pidió verificar. La app se detuvo: espera unos minutos o verifica tu cuenta en la ventana de Flow.', { bloqueo: true });
  if (RE.limite.test(t)) return errorCon('Llegaste al tope diario de imágenes en Google Flow. Se renueva mañana.', { limite: true });
  if (RE.rapido.test(t)) return errorCon('Google Flow pidió ir más despacio («too quickly»).', { rapido: true, esFalloDeModelo: true });
  return null;
}

async function asegurarSesion(page) {
  // siempre la página recién cargada (sin avisos viejos): la de inicio de Flow, o el proyecto abierto
  try {
    if (/\/project\//.test(page.url())) await page.reload({ waitUntil: 'domcontentloaded', timeout: 60000 });
    else await page.goto(URL_FLOW(), { waitUntil: 'domcontentloaded', timeout: 60000 });
  } catch {
    throw errorCon('No pude abrir Google Flow. Revisa tu conexión a internet y vuelve a intentar.', { esFalloDeModelo: true, sinRed: true });
  }
  await page.waitForTimeout(1500);
  const p = await problemaDeLaPagina(page);
  if (p) throw p;
  // sin sesión: Flow muestra «Sign in»/«Iniciar sesión» y no hay proyectos ni caja de prompt
  const hayTrabajo = (await control(page, RE.nuevoProyecto)) || (await visible(page.getByRole('textbox')));
  if (!hayTrabajo && RE.sinSesion.test(await texto(page))) {
    throw errorCon('Tu sesión de Google en Flow no está iniciada. Ve a Ajustes › Conexiones › Gemini y toca «Conectar mi cuenta de Google».', { sinSesion: true });
  }
}

const ESTADO = () => path.join(DIR_FLOW, 'estado.json');
function leerEstado() {
  try {
    return JSON.parse(fs.readFileSync(ESTADO(), 'utf8'));
  } catch {
    return {};
  }
}
function guardarEstado(cambios) {
  fs.mkdirSync(DIR_FLOW, { recursive: true });
  fs.writeFileSync(ESTADO(), JSON.stringify({ ...leerEstado(), ...cambios }, null, 2));
}

/** El proyecto «Kads» de Flow: el que ya usó (guardado) o uno nuevo. */
async function abrirProyecto(page) {
  if (/\/project\//.test(page.url())) return;
  const guardado = leerEstado().proyecto;
  if (guardado && guardado.startsWith(new URL(URL_FLOW()).origin)) {
    await page.goto(guardado, { waitUntil: 'domcontentloaded', timeout: 60000 }).catch(() => {});
    await page.waitForTimeout(2000);
    if (/\/project\//.test(page.url()) && (await visible(page.getByRole('textbox')))) return;
  }
  const nuevo = await control(page, RE.nuevoProyecto);
  if (!nuevo) throw errorCon('No encontré «New project» en Google Flow: puede que Google cambió la página.', { esFalloDeModelo: true, cambioFlow: true });
  await nuevo.click();
  await page.waitForTimeout(2500);
  if (/\/project\//.test(page.url())) guardarEstado({ proyecto: page.url() });
}

/** Imagen + Nano Banana (Pro o 2.1) + proporción + 1 salida. Abre el selector del modelo si hace falta. */
async function prepararModo(page, modelo, aspecto) {
  const m = MODELOS_FLOW[modelo] || MODELOS_FLOW.pro;
  const ratio = EN_FLOW[aspecto] || '1:1';
  const yaListo = async () => m.re.test(await texto(page));
  // 1) modo Imagen: una pestaña o una opción del selector
  let img = await control(page, RE.imagen, ['tab', 'radio', 'menuitemradio', 'option', 'button']);
  if (!img) {
    const chip = await control(page, /(video|imagen|image|nano\s*banana|veo|omni|flash|model|modelo)/i, ['button', 'combobox']);
    if (chip) {
      await chip.click();
      await page.waitForTimeout(500);
      img = await control(page, RE.imagen, ['tab', 'radio', 'menuitemradio', 'option', 'menuitem', 'button']);
    }
  }
  if (img) {
    await img.click().catch(() => {});
    await page.waitForTimeout(500);
  }
  // 2) el modelo: la opción visible o, si no, abriendo su selector
  let opcion = await control(page, m.re, ['option', 'menuitemradio', 'radio', 'menuitem']);
  if (!opcion && !(await control(page, m.re, ['button', 'combobox']))) {
    const selector = await control(page, /(nano\s*banana|imagen\s*\d|modelo|model)/i, ['combobox', 'button']);
    if (selector) {
      await selector.click().catch(() => {});
      await page.waitForTimeout(500);
      opcion = await control(page, m.re, ['option', 'menuitemradio', 'radio', 'menuitem', 'button']);
    }
  }
  if (opcion) {
    await opcion.click().catch(() => {});
    await page.waitForTimeout(500);
  }
  await page.keyboard.press('Escape').catch(() => {});
  if (!(await yaListo())) throw errorCon(`No pude elegir ${m.nombre} en Google Flow: puede que Google cambió la página o que tu cuenta no lo tiene.`, { esFalloDeModelo: true, cambioFlow: true });
  // 3) la proporción y 4) una sola salida (si el control existe; si no, se recorta al final)
  for (const [re, abrir] of [
    [new RegExp(`^\\s*${ratio.replace(':', '\\s*:\\s*')}\\s*$`), /(aspect|proporci[oó]n|ratio|\d+\s*:\s*\d+)/i],
    [/^\s*1\s*$/, /(outputs|salidas|resultados|cantidad|number of)/i],
  ]) {
    let o = await control(page, re, ['option', 'menuitemradio', 'radio']);
    if (!o) {
      const ab = await control(page, abrir, ['combobox', 'button']);
      if (ab) {
        await ab.click().catch(() => {});
        await page.waitForTimeout(400);
        o = await control(page, re, ['option', 'menuitemradio', 'radio', 'menuitem']);
      }
    }
    if (o) {
      await o.click().catch(() => {});
      await page.waitForTimeout(300);
    }
    await page.keyboard.press('Escape').catch(() => {});
  }
  // 5) el costo: las imágenes de Flow no gastan créditos; si muestra un costo, no se genera nada
  const costo = (await texto(page)).match(/(\d+)\s*(credits?|cr[eé]ditos)/i);
  if (costo && Number(costo[1]) > 0) {
    throw errorCon(`Google Flow muestra un costo de ${costo[1]} créditos para esta imagen. La app no gasta créditos sin tu sí: no generé nada.`, { costo: true });
  }
  return m;
}

async function subirReferencias(page, refs) {
  if (!refs.length) return;
  let input = page.locator('input[type="file"]');
  if (!(await input.count().catch(() => 0))) {
    const boton = await control(page, RE.agregar, ['button']);
    if (!boton) throw errorCon('No encontré dónde subir las imágenes de referencia en Google Flow.', { esFalloDeModelo: true, cambioFlow: true });
    const [selector] = await Promise.all([page.waitForEvent('filechooser', { timeout: 10000 }).catch(() => null), boton.click()]);
    if (!selector) throw errorCon('Google Flow no abrió el selector de archivos para las referencias.', { esFalloDeModelo: true, cambioFlow: true });
    await selector.setFiles(refs);
  } else {
    await input.first().setInputFiles(refs);
  }
  await page.waitForTimeout(1500 + 700 * refs.length);
}

async function escribirPrompt(page, prompt) {
  const cajas = page.getByRole('textbox');
  const n = await cajas.count().catch(() => 0);
  for (let i = n - 1; i >= 0; i--) {
    const c = cajas.nth(i);
    if (await c.isVisible().catch(() => false)) {
      await c.click().catch(() => {});
      await c.fill(prompt);
      return;
    }
  }
  throw errorCon('No encontré la caja del prompt en Google Flow.', { esFalloDeModelo: true, cambioFlow: true });
}

const fuentesDeImagenes = (page) =>
  page.evaluate(() => [...document.images].filter((i) => i.naturalWidth >= 256 && i.naturalHeight >= 256).map((i) => i.currentSrc || i.src));

/** Baja la imagen nueva: con «Download» del menú y, si no, desde su dirección (con la sesión de la página). */
async function bajar(page, src, tmp) {
  const img = page.locator(`img[src="${src.replace(/"/g, '\\"')}"]`).first();
  try {
    await img.hover({ timeout: 3000 });
    let d = await control(page, RE.descargar, ['button', 'menuitem', 'link']);
    if (!d) {
      const mas = await control(page, /(more|m[aá]s|opciones|options|⋮)/i, ['button']);
      if (mas) {
        await mas.click().catch(() => {});
        await page.waitForTimeout(400);
        d = await control(page, RE.descargar, ['menuitem', 'button', 'link']);
      }
    }
    if (d) {
      const [descarga] = await Promise.all([page.waitForEvent('download', { timeout: 30000 }), d.click()]);
      await descarga.saveAs(tmp);
      if (fs.statSync(tmp).size > 1000) return;
    }
  } catch {
    /* sigue con la dirección de la imagen */
  }
  await page.keyboard.press('Escape').catch(() => {});
  if (/^https?:/.test(src)) {
    const r = await page.request.get(src, { timeout: 60000 });
    if (!r.ok()) throw errorCon(`No pude bajar la imagen de Flow (${r.status()}).`, { esFalloDeModelo: true });
    fs.writeFileSync(tmp, await r.body());
    return;
  }
  const b64 = await page.evaluate(async (s) => {
    const r = await fetch(s);
    const b = new Uint8Array(await r.arrayBuffer());
    let bin = '';
    for (let i = 0; i < b.length; i += 0x8000) bin += String.fromCharCode(...b.subarray(i, i + 0x8000));
    return btoa(bin);
  }, src);
  fs.writeFileSync(tmp, Buffer.from(b64, 'base64'));
}

/** ¿La sesión de Google en Flow sirve? (para Ajustes) */
export async function revisarSesionFlow() {
  try {
    await conPagina(async (page) => {
      await asegurarSesion(page);
    });
    return { sesion: 'ok' };
  } catch (e) {
    // (solo la primera línea y sin los códigos de color de la terminal: lo lee una persona en Ajustes)
    const detalle = String(e?.message || e).split('\n')[0].replace(/\u001b\[[0-9;]*m/g, '').slice(0, 240);
    return { sesion: e?.sinSesion ? 'sin-sesion' : e?.bloqueo ? 'bloqueo' : 'desconocido', detalle, ventanaAbierta: Boolean(e?.ventanaAbierta), sinChrome: Boolean(e?.sinChrome) };
  }
}

export async function generarConFlow({ prompt, referencias = [], aspecto = '1:1', rutaDestino, modelo = 'pro', senal = null, plazoMs = PLAZO_MS }) {
  if (!prompt || !rutaDestino) throw errorCon('Falta el prompt o el destino de la imagen.', { esFalloDeModelo: true });
  const refs = referencias.map((r) => path.resolve(String(r)));
  for (const r of refs) if (!fs.existsSync(r)) throw errorCon(`Falta la imagen de referencia: ${r}`, { esFalloDeModelo: true });
  const t0 = Date.now();
  return conPagina(async (page) => {
    if (senal?.aborted) throw errorCon('Cancelado.', { cancelado: true });
    try {
      await asegurarSesion(page);
      await abrirProyecto(page);
      const m = await prepararModo(page, modelo, aspecto);
      await subirReferencias(page, refs);
      await escribirPrompt(page, prompt);
      const antesTexto = await texto(page);
      const antes = new Set(await fuentesDeImagenes(page));
      const boton = await control(page, RE.generar, ['button']);
      if (!boton) throw errorCon('No encontré el botón «Generar» en Google Flow.', { esFalloDeModelo: true, cambioFlow: true });
      await boton.click();
      let nueva = null;
      for (;;) {
        if (senal?.aborted) throw errorCon('Cancelado.', { cancelado: true });
        if (Date.now() - t0 > plazoMs) throw errorCon('Google Flow no terminó la imagen a tiempo.', { esFalloDeModelo: true });
        await page.waitForTimeout(2000);
        const p = await problemaDeLaPagina(page, { despuesDe: antesTexto });
        if (p) throw p;
        const ahora = (await texto(page)).replace(antesTexto, '');
        if (RE.contenido.test(ahora) && !(await fuentesDeImagenes(page)).some((s) => !antes.has(s))) {
          throw errorCon('Google Flow no hizo la imagen: su filtro la bloqueó. Cambia el prompt o la referencia.', { contenido: true, esFalloDeModelo: true });
        }
        nueva = (await fuentesDeImagenes(page)).find((s) => !antes.has(s));
        if (nueva) break;
      }
      const tmp = path.join(path.dirname(rutaDestino), `.flow-${process.pid}-${crypto.randomBytes(3).toString('hex')}.png`);
      fs.mkdirSync(path.dirname(rutaDestino), { recursive: true });
      try {
        await bajar(page, nueva, tmp);
        const { dejarEnDestino } = await import('../../../../produccion/chatgpt-imagen.js');
        await dejarEnDestino(tmp, rutaDestino, aspecto);
      } finally {
        fs.rmSync(tmp, { force: true });
      }
      return { ruta: rutaDestino, segundos: Math.round((Date.now() - t0) / 1000), modeloReal: `${m.nombre} (Google Flow)`, creditos: 0, taskId: `flow-${Date.now().toString(36)}` };
    } catch (e) {
      if (!e?.cancelado) e.captura = await captura(page, e?.sinSesion ? 'sesion' : e?.limite ? 'limite' : e?.bloqueo ? 'bloqueo' : e?.costo ? 'costo' : 'fallo');
      if (!(e?.sinSesion || e?.limite || e?.bloqueo || e?.contenido || e?.costo || e?.cancelado)) e.esFalloDeModelo = true;
      throw e;
    }
  });
}
