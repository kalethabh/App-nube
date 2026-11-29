// (2026-11-29d) GOOGLE FLOW CON TU CUENTA DE GOOGLE: el navegador. El usuario pidió «que las imágenes las cree con mi
// cuenta de Gemini». Google no da una conexión oficial para usar la suscripción (la API de Gemini cobra cada imagen),
// así que la app usa Google Flow (Nano Banana) en un Chrome propio con tu sesión guardada, como lo haría una persona.
// El usuario aceptó que no es oficial: va de a una imagen, tiene tope diario y Google puede pedir verificación.
//
//   · el perfil de Chrome vive en temp/_flow/perfil (tu sesión de Google queda ahí, nunca en el repositorio);
//   · INICIAR SESIÓN lo haces tú en una ventana normal de Chrome (abrirParaIniciarSesion): la app nunca escribe
//     contraseñas ni resuelve verificaciones; Google suele bloquear el inicio de sesión en un navegador automatizado;
//   · después, la app abre ese mismo perfil con playwright-core y hace las imágenes de a una (enCola).
//
//   rutaChrome() · perfilFlow() · enCola(fn) · conPagina(fn) · abrirParaIniciarSesion() · cerrarNavegador()
//   estadoNavegador() -> { chrome, perfil, abierto, ventanaLogin }
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { TEMP, PUERTO_DE_PRUEBA } from '../rutas.js';

export const URL_FLOW = () => process.env.KADS_FLOW_URL || 'https://flow.google.com';
export const DIR_FLOW = PUERTO_DE_PRUEBA ? path.join(TEMP, `_modo-prueba-${PUERTO_DE_PRUEBA}`, 'flow') : path.join(TEMP, '_flow');
export const perfilFlow = () => path.join(DIR_FLOW, 'perfil');
const CIERRE_OCIOSO_MS = 5 * 60000;

/** El Chrome de verdad (con ventana): el de Remotion no sirve, no tiene ventana para iniciar sesión. */
export function rutaChrome() {
  const candidatos = [
    process.env.KADS_FLOW_CHROME,
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    path.join(process.env.HOME || '', 'Applications/Google Chrome.app/Contents/MacOS/Google Chrome'),
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
    path.join(process.env.LOCALAPPDATA || '', 'Google\\Chrome\\Application\\chrome.exe'),
    '/usr/bin/google-chrome',
    '/usr/bin/google-chrome-stable',
    '/usr/bin/chromium',
    '/usr/bin/chromium-browser',
  ].filter(Boolean);
  return candidatos.find((c) => {
    try {
      return fs.statSync(c).isFile();
    } catch {
      return false;
    }
  }) || null;
}

// ---------------------------------------------------------------- una imagen a la vez
let cola = Promise.resolve();
export function enCola(fn) {
  const tarea = cola.then(fn, fn);
  cola = tarea.catch(() => {});
  return tarea;
}

// ---------------------------------------------------------------- el navegador automatizado
let contexto = null;
let abriendo = null;
let ocioso = null;
let ventanaLogin = null; // el Chrome normal que se abrió para iniciar sesión

function errorCon(mensaje, marcas = {}) {
  return Object.assign(new Error(mensaje), marcas);
}

async function abrirContexto() {
  if (contexto) return contexto;
  if (abriendo) return abriendo;
  abriendo = (async () => {
    const chrome = rutaChrome();
    if (!chrome) throw errorCon('No encontré Google Chrome en este computador. Instálalo (google.com/chrome) para usar tu cuenta de Gemini.', { sinChrome: true, sinSesion: true });
    if (ventanaLogin && ventanaLogin.exitCode === null) throw errorCon('Cierra la ventana de Chrome donde iniciaste sesión en Google Flow: la app la necesita para hacer las imágenes.', { ventanaAbierta: true, sinSesion: true });
    fs.mkdirSync(perfilFlow(), { recursive: true });
    const { chromium } = await import('playwright-core');
    try {
      contexto = await chromium.launchPersistentContext(perfilFlow(), {
        executablePath: chrome,
        headless: process.env.KADS_FLOW_HEADLESS === '1',
        acceptDownloads: true,
        viewport: null,
        args: ['--no-first-run', '--no-default-browser-check'],
      });
    } catch (e) {
      const msg = String(e?.message || e);
      if (/ProcessSingleton|already in use|SingletonLock|profile.*in use/i.test(msg)) {
        throw errorCon('La ventana de Chrome de Google Flow está abierta: ciérrala para que la app la use.', { ventanaAbierta: true, sinSesion: true });
      }
      throw errorCon(`No pude abrir Chrome para Google Flow: ${msg.split('\n')[0]}`, { esFalloDeModelo: true });
    }
    contexto.on('close', () => {
      contexto = null;
    });
    return contexto;
  })();
  try {
    return await abriendo;
  } finally {
    abriendo = null;
  }
}

function programarCierre() {
  clearTimeout(ocioso);
  ocioso = setTimeout(() => cerrarNavegador().catch(() => {}), CIERRE_OCIOSO_MS);
  ocioso.unref?.();
}

/** Corre fn(page) con la pestaña de Flow (siempre en la cola: una cosa a la vez). */
export function conPagina(fn) {
  return enCola(async () => {
    clearTimeout(ocioso);
    const ctx = await abrirContexto();
    const page = ctx.pages()[0] || (await ctx.newPage());
    try {
      return await fn(page);
    } finally {
      programarCierre();
    }
  });
}

export async function cerrarNavegador() {
  clearTimeout(ocioso);
  const c = contexto;
  contexto = null;
  if (c) await c.close().catch(() => {});
}

/**
 * Abre un Chrome NORMAL (sin automatizar) con el perfil de la app en Google Flow, para que inicies sesión tú. Cuando la
 * cierras, la app ya puede usar tu sesión.
 */
export async function abrirParaIniciarSesion() {
  const chrome = rutaChrome();
  if (!chrome) throw errorCon('No encontré Google Chrome en este computador. Instálalo (google.com/chrome) y vuelve a intentarlo.', { sinChrome: true });
  await enCola(() => cerrarNavegador());
  if (ventanaLogin && ventanaLogin.exitCode === null) return { yaAbierta: true };
  fs.mkdirSync(perfilFlow(), { recursive: true });
  ventanaLogin = spawn(chrome, [`--user-data-dir=${perfilFlow()}`, '--no-first-run', '--no-default-browser-check', '--new-window', URL_FLOW()], { detached: true, stdio: 'ignore', windowsHide: false });
  ventanaLogin.on('error', () => {
    ventanaLogin = null;
  });
  ventanaLogin.unref();
  return { abierta: true };
}

export function estadoNavegador() {
  return {
    chrome: Boolean(rutaChrome()),
    perfil: fs.existsSync(perfilFlow()),
    abierto: Boolean(contexto),
    ventanaLogin: Boolean(ventanaLogin && ventanaLogin.exitCode === null),
  };
}
