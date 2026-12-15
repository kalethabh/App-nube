// El navegador sin ventana para las landings (2026-11-20q): carga una página con su JavaScript y devuelve el HTML ya
// armado (--dump-dom). Usa el mismo Chrome que la app ya trae para el editor de video (el de Remotion:
// remotion/node_modules/.remotion/chrome-headless-shell), o CHROME_PATH, o el Chrome instalado en el computador.
//
//   rutaDelNavegador()                      -> ruta | null
//   htmlArmado(url, { espera, ancho, alto }) -> el HTML después de correr su JavaScript (o null si no hay navegador)
//   (2026-12-15, PRE-009) sin --no-sandbox y con su red filtrada por un proxy local (proxy-navegador.js).
import fs from 'node:fs';
import http from 'node:http';
import crypto from 'node:crypto';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { RAIZ } from '../rutas.js';
import { iniciarProxy } from './proxy-navegador.js';

const AGENTE = 'Mozilla/5.0 (Linux; Android 11; Pixel 5) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Mobile Safari/537.36';

function buscarEn(dir, nombres, prof = 0) {
  if (prof > 4 || !fs.existsSync(dir)) return null;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isFile() && nombres.includes(e.name)) return p;
    if (e.isDirectory()) {
      const r = buscarEn(p, nombres, prof + 1);
      if (r) return r;
    }
  }
  return null;
}

let cache;
export function rutaDelNavegador() {
  if (cache !== undefined) return cache;
  const candidatos = [
    process.env.CHROME_PATH,
    buscarEn(path.join(RAIZ, 'remotion', 'node_modules', '.remotion', 'chrome-headless-shell'), ['chrome-headless-shell', 'chrome-headless-shell.exe', 'headless_shell'] /* (headless_shell: el de Linux ARM, p. ej. Oracle gratis) */),
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
    '/usr/bin/google-chrome',
    '/usr/bin/chromium',
  ].filter(Boolean);
  cache = candidatos.find((c) => {
    try {
      return fs.statSync(c).isFile();
    } catch {
      return false;
    }
  }) || null;
  return cache;
}

/**
 * (PRE-009) Los argumentos de arranque de un Chrome que abre una página ajena, según el sistema. Nunca llevan
 * --no-sandbox: Chrome corre con su protección encendida. Toda su red pasa por el proxy local (`puertoProxy`), sin la
 * excepción que Chrome hace para direcciones de la propia máquina, sin resolver nombres por su cuenta y sin QUIC ni
 * WebRTC (que irían directo, sin pasar por el proxy).
 */
export function argumentosDeArranque({ plataforma = process.platform, puertoProxy, ancho = 412, alto = 915, espera = 15000, extra = [], url } = {}) {
  const a = [
    '--headless', '--disable-gpu', '--hide-scrollbars', '--mute-audio',
    `--user-agent=${AGENTE}`, `--window-size=${ancho},${alto}`, `--virtual-time-budget=${espera}`,
    `--proxy-server=http://127.0.0.1:${puertoProxy}`, '--proxy-bypass-list=<-loopback>',
    '--host-resolver-rules=MAP * ~NOTFOUND , EXCLUDE 127.0.0.1',
    '--disable-quic', '--force-webrtc-ip-handling-policy=disable_non_proxied_udp', '--enforce-webrtc-ip-permission-check',
    '--disable-background-networking', '--disable-component-update', '--disable-sync', '--no-pings', '--no-first-run',
  ];
  if (plataforma === 'linux') a.push('--disable-dev-shm-usage'); // (los contenedores traen /dev/shm muy chico)
  // lo extra nunca puede apagar la protección ni cambiar la red
  a.push(...extra.filter((x) => !/^--(no-sandbox|disable-setuid-sandbox|proxy|host-resolver|disable-web-security|remote-debugging|enable-features|js-flags)/.test(x)));
  a.push('--dump-dom', url);
  return a;
}

/**
 * El HTML de la página después de correr su JavaScript (carruseles armados, imágenes perezosas con su src).
 * Toda su red pasa por un proxy local que rechaza direcciones internas (también en redirecciones y subrecursos).
 *   locales: ['127.0.0.1:puerto'] direcciones de la propia app a las que SÍ puede llegar (la página ya bajada).
 *   proxy:   { resolver, prueba } solo para pruebas (ver proxy-navegador.js).
 */
export async function htmlArmado(url, { espera = 15000, ancho = 412, alto = 915, plazoMs = 90000, extra = [], locales = [], proxy = {}, minimo = 500 } = {}) {
  const bin = rutaDelNavegador();
  if (!bin) return null;
  const px = await iniciarProxy({ permitidos: locales, ...proxy });
  try {
    const args = argumentosDeArranque({ puertoProxy: px.puerto, ancho, alto, espera, extra, url });
    return await new Promise((ok) => {
      const p = spawn(bin, args, { windowsHide: true });
      const partes = [];
      const t = setTimeout(() => p.kill('SIGKILL'), plazoMs);
      p.stdout.on('data', (d) => partes.push(d));
      p.stderr.on('data', () => {});
      p.on('error', () => {
        clearTimeout(t);
        ok(null);
      });
      p.on('close', () => {
        clearTimeout(t);
        const html = Buffer.concat(partes).toString('utf8');
        ok(html.length > minimo ? html : null);
      });
    });
  } finally {
    px.cerrar();
  }
}

/**
 * (PRE-009) ¿Chrome abre con su protección encendida en esta máquina? En la nube (KADS_NUBE=1) se comprueba una sola vez
 * abriendo una página propia; en la Mac y Windows basta con que haya navegador. Si no abre, las funciones que abren
 * páginas ajenas quedan cerradas allí (409 FUNCION_CERRADA_EN_NUBE) y el resto de Landings sigue.
 */
let comprobacion = null;
let falsoDesde = 0;
const REINTENTO_MS = 5 * 60000; // si la comprobación dio que no, se vuelve a intentar pasados unos minutos
export function navegadorProtegido() {
  if (!rutaDelNavegador()) return Promise.resolve(false);
  if (process.env.KADS_NUBE !== '1') return Promise.resolve(true);
  if (comprobacion && falsoDesde && Date.now() - falsoDesde > REINTENTO_MS) reiniciarComprobacion();
  comprobacion ||= (async () => {
    const marca = crypto.randomBytes(8).toString('hex');
    const s = http.createServer((_q, r) => r.writeHead(200, { 'Content-Type': 'text/html' }).end(`<!doctype html><title>${marca}</title><p>${marca}</p><!--${'.'.repeat(600)}-->`));
    let bien = false;
    try {
      await new Promise((ok, mal) => s.once('error', mal).listen(0, '127.0.0.1', ok));
      const html = await htmlArmado(`http://127.0.0.1:${s.address().port}/`, { espera: 3000, plazoMs: 30000, locales: [`127.0.0.1:${s.address().port}`] });
      bien = Boolean(html && html.includes(marca));
    } catch {
      bien = false;
    } finally {
      s.closeAllConnections();
      s.close();
    }
    falsoDesde = bien ? 0 : Date.now();
    return bien;
  })();
  return comprobacion;
}
export function reiniciarComprobacion() {
  comprobacion = null;
  falsoDesde = 0;
}

/** Lanza 409 FUNCION_CERRADA_EN_NUBE si en la nube Chrome no abre protegido (para las funciones que abren páginas ajenas). */
export async function exigirNavegadorProtegido() {
  if (process.env.KADS_NUBE !== '1') return;
  if (await navegadorProtegido()) return;
  throw Object.assign(new Error('Esta función está cerrada en la nube: aquí el navegador no puede abrir páginas ajenas con su protección. Úsala en la app de tu computador.'), { status: 409, codigo: 'FUNCION_CERRADA_EN_NUBE' });
}
if (process.env.KADS_NUBE === '1') navegadorProtegido().catch(() => {}); // se comprueba al arrancar

const TIPOS_AISLADA = { '.css': 'text/css', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.gif': 'image/gif', '.avif': 'image/avif', '.mp4': 'video/mp4', '.webm': 'video/webm', '.woff2': 'font/woff2', '.woff': 'font/woff', '.ttf': 'font/ttf', '.otf': 'font/otf' };

/**
 * (2026-12-14) Como htmlArmado, pero para una página AJENA que ya se bajó: nunca se abre como archivo (file://), porque su
 * código podría leer los archivos del computador. La sirve un servidor de un solo uso (solo esa página y sus assets/), con
 * un CSP que no deja correr nada de ella; solo corre el script nuestro que lleve `nonce`.
 *   ver = true: también carga imágenes, estilos y fuentes (para medir); si no, solo se arma el árbol del HTML.
 */
export async function htmlArmadoAislado(original, { carpeta, nonce = null, ver = false, ...opciones } = {}) {
  // (una página puede mandar el navegador a otra dirección sin usar código)
  const html = original.replace(/<meta\b[^>]*http-equiv\s*=\s*["']?\s*refresh[^>]*>/gi, '');
  const csp = [
    'sandbox allow-scripts',
    "default-src 'none'",
    `script-src ${nonce ? `'nonce-${nonce}'` : "'none'"}`,
    "base-uri 'none'",
    "form-action 'none'",
    ...(ver ? ["style-src * 'unsafe-inline'", 'img-src * data:', 'font-src * data:', 'media-src * data:'] : []),
  ].join('; ');
  const clave = crypto.randomBytes(16).toString('hex');
  const assets = path.resolve(carpeta, 'assets');
  const servidor = http.createServer((req, res) => {
    let ruta = '';
    try {
      ruta = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    } catch {
      /* queda vacía: 404 */
    }
    if (ruta === `/${clave}/`) return res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Content-Security-Policy': csp, 'X-Content-Type-Options': 'nosniff' }).end(html);
    const f = path.resolve(carpeta, ruta.slice(clave.length + 2));
    const tipo = TIPOS_AISLADA[path.extname(f).toLowerCase()];
    if (!ver || !tipo || !ruta.startsWith(`/${clave}/assets/`) || !f.startsWith(assets + path.sep) || !fs.existsSync(f)) return res.writeHead(404).end();
    res.writeHead(200, { 'Content-Type': tipo, 'Content-Security-Policy': csp, 'X-Content-Type-Options': 'nosniff', 'Access-Control-Allow-Origin': '*' });
    fs.createReadStream(f).on('error', () => res.destroy()).pipe(res);
  });
  try {
    await new Promise((ok, mal) => servidor.once('error', mal).listen(0, '127.0.0.1', ok));
    // (PRE-009) su red pasa por el proxy: solo este servidor propio es alcanzable de la propia máquina; lo demás, solo internet
    return await htmlArmado(`http://127.0.0.1:${servidor.address().port}/${clave}/`, { ...opciones, locales: [`127.0.0.1:${servidor.address().port}`] });
  } catch {
    return null;
  } finally {
    servidor.closeAllConnections();
    servidor.close();
  }
}

export { AGENTE };
