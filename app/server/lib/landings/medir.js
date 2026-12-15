// La VELOCIDAD de una landing (2026-11-20q): Lighthouse, lo mismo que mide PageSpeed Insights, en celular (con la
// conexión y el procesador lentos que simula). Corre con `npx lighthouse` (la primera vez lo baja, unos minutos; después
// queda guardado) y el navegador que ya trae la app (navegador.js). En modo prueba no corre: devuelve un puntaje simulado.
//
//   puntaje(url) -> { puntaje (0-100), fcp, lcp, tbt, cls, peso (KB) } | { error }
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawn } from 'node:child_process';
import { rutaDelNavegador, exigirNavegadorProtegido } from './navegador.js';
import { iniciarProxy } from './proxy-navegador.js';
import { PUERTO } from '../rutas.js';
import { modoPrueba } from '../procesos.js';

const VERSION = '12.6.0';

/**
 * Cómo correr npx: { cmd, previos }. Siempre SIN consola (shell): la dirección que se mide la escribe otra persona y en
 * la consola de Windows un & o un | dentro de ella correría otro comando. En Windows npx es un .cmd (no abre sin consola),
 * así que se corre con Node el npx-cli.js que trae npm. null = no está.
 */
export function lanzadorNpx({ plataforma = process.platform, node = process.execPath, existe = fs.existsSync } = {}) {
  const ruta = plataforma === 'win32' ? path.win32 : path.posix;
  const dir = ruta.dirname(node);
  const carpetas = plataforma === 'win32' ? [dir, process.env.APPDATA && ruta.join(process.env.APPDATA, 'npm')].filter(Boolean) : [ruta.join(dir, '..', 'lib')];
  for (const c of carpetas) {
    const cli = ruta.join(c, 'node_modules', 'npm', 'bin', 'npx-cli.js');
    if (existe(cli)) return { cmd: node, previos: [cli] };
  }
  if (plataforma === 'win32') return null;
  const suelto = ruta.join(dir, 'npx');
  return { cmd: existe(suelto) ? suelto : 'npx', previos: [] };
}

/** Solo direcciones web, y ya normalizadas (espacios y comillas codificados). null = no se puede medir. */
export function direccionMedible(url) {
  try {
    const u = new URL(String(url));
    return /^https?:$/.test(u.protocol) ? u.href : null;
  } catch {
    return null;
  }
}

/**
 * (PRE-009) Los argumentos de Chrome para Lighthouse: con su protección encendida y la red por el proxy local que rechaza
 * direcciones internas (sin la excepción de Chrome para la propia máquina, sin QUIC ni WebRTC directos).
 */
export function banderasDeChrome({ puertoProxy }) {
  return ['--headless', '--disable-gpu', `--proxy-server=http://127.0.0.1:${puertoProxy}`, '--proxy-bypass-list=<-loopback>', '--disable-quic', '--force-webrtc-ip-handling-policy=disable_non_proxied_udp', '--enforce-webrtc-ip-permission-check', '--disable-background-networking', ...(process.platform === 'linux' ? ['--disable-dev-shm-usage'] : [])].join(' ');
}

/** Los argumentos completos de npx lighthouse. */
export function argumentosLighthouse({ previos = [], direccion, salida, puertoProxy }) {
  return [...previos, '-y', `lighthouse@${VERSION}`, direccion, '--only-categories=performance', '--output=json', `--output-path=${salida}`, `--chrome-flags=${banderasDeChrome({ puertoProxy })}`, '--quiet', '--max-wait-for-load=60000'];
}

/** La copia propia de una landing en la app (http://127.0.0.1:PUERTO/landing/<id>/…) -> su id; si no lo es, null. */
export function landingPropia(url) {
  try {
    const u = new URL(String(url));
    const m = /^\/landing\/([a-z0-9-]{3,80})\/index\.html$/.exec(u.pathname);
    return u.protocol === 'http:' && u.hostname === '127.0.0.1' && Number(u.port) === PUERTO && !u.search && m ? m[1] : null;
  } catch {
    return null;
  }
}

export async function puntaje(url) {
  await exigirNavegadorProtegido(); // (PRE-009) en la nube, sin Chrome protegido: 409 FUNCION_CERRADA_EN_NUBE
  if (modoPrueba() && !process.env.LANDINGS_LIGHTHOUSE) return { puntaje: /127\.0\.0\.1|localhost/.test(url) ? 95 : 62, fcp: '0,9 s', lcp: '2,1 s', tbt: '40 ms', cls: '0', peso: 600, simulado: true };
  const chrome = rutaDelNavegador();
  if (!chrome) return { error: 'No encontré el navegador para medir.' };
  const direccion = direccionMedible(url);
  if (!direccion) return { error: 'Esa dirección no se puede medir.' };
  const npx = lanzadorNpx();
  if (!npx) return { error: 'No pude correr Lighthouse (falta npm/npx).' };
  const salida = path.join(os.tmpdir(), `kads-lh-${crypto.randomBytes(4).toString('hex')}.json`);
  // de la propia máquina, Chrome solo llega a la copia local que se mide y a los archivos de ESA landing; nada más
  const propia = landingPropia(direccion);
  const px = await iniciarProxy(propia ? { permitidos: [`127.0.0.1:${PUERTO}`], rutasPropias: [`/landing/${propia}/`] } : {});
  let codigo;
  try {
    const args = argumentosLighthouse({ previos: npx.previos, direccion, salida, puertoProxy: px.puerto });
    codigo = await new Promise((ok) => {
      const p = spawn(npx.cmd, args, { env: { ...process.env, CHROME_PATH: chrome }, windowsHide: true });
      const t = setTimeout(() => { p.kill('SIGKILL'); ok(-2); }, 8 * 60000);
      p.on('close', (c) => {
        clearTimeout(t);
        ok(c);
      });
      p.on('error', () => {
        clearTimeout(t);
        ok(-1);
      });
    });
  } finally {
    px.cerrar();
  }
  try {
    const r = JSON.parse(fs.readFileSync(salida, 'utf8'));
    const a = r.audits;
    const sc = r.categories?.performance?.score;
    if (sc === null || sc === undefined) return { error: r.runtimeError?.message || 'Lighthouse no pudo medirla.' };
    return { puntaje: Math.round(sc * 100), fcp: a['first-contentful-paint']?.displayValue, lcp: a['largest-contentful-paint']?.displayValue, tbt: a['total-blocking-time']?.displayValue, cls: a['cumulative-layout-shift']?.displayValue, peso: Math.round((a['total-byte-weight']?.numericValue || 0) / 1024) };
  } catch {
    return { error: codigo === -1 ? 'No pude correr Lighthouse (falta npm/npx).' : 'Lighthouse no pudo medirla (¿la página está en línea?).' };
  } finally {
    fs.rmSync(salida, { force: true });
  }
}
