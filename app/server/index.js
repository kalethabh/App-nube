// Servidor local de "Anuncios con IA": http://127.0.0.1:4455
//
//   npm run dev    -> API + interfaz con recarga al guardar (Vite en modo middleware, mismo puerto)
//   npm run build  -> arma la interfaz en dist/
//   npm start      -> API + la interfaz ya armada (dist/)
//
// Para las pruebas: PUERTO=4471 levanta otra app en ese puerto (cada probador la suya, en modo prueba).
//
// Cada archivo de server/rutas/*.js se carga solo al arrancar, en orden alfabetico.
// Para agregar rutas no hace falta tocar este archivo: se crea server/rutas/<algo>.js con
//
//   export default function (app) { app.get('/api/algo', (req, res) => res.json({...})); }
//
// (o con `export default router` si es un express.Router). Usa Express 5: los comodines se
// escriben con nombre ('/archivos/:slug/*ruta') y un error en una ruta async llega solo al
// manejador de errores de abajo.
//
// Al arrancar, antes de las rutas: la IA elegida (migrarMotor, lib/motor-ia.js). Ya escuchando, en segundo plano:
// lo de Codex (su config.toml, la carpeta de trabajo vacia y las conversaciones viejas), si se usa o esta instalado.
import http from 'node:http';
import dns from 'node:dns';
import net from 'node:net';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import express from 'express';
import { APP, DIST, RUTAS_API, HOST, PUERTO } from './lib/rutas.js';
import { hostsPermitidos, origenesPermitidos } from './lib/servidor.js';
import { migrarMotor, motorElegido } from './lib/motor-ia.js';
import { vigilarInterfaz } from './lib/interfaz.js';
import { porteroImportar } from './lib/desde-chrome.js';
import { porteroAcceso } from './lib/acceso.js';
import {porteroAcciones,negacionDeEntradaLibre} from './lib/permisos.js';
import { normalizarRuta } from '../compartido/ruta-normal.js';
import { middlewareCabeceras } from '../compartido/cabeceras.js';
import { programarPortadas } from './lib/portadas-estilos.js';
import { prepararTareasAutomaticas } from './lib/tareas-automaticas.js';

// IPv4 primero (2026-11-18): con una red con IPv6 a medias, Node intenta primero la dirección IPv6 de ElevenLabs o kie y
// se queda esperando (Chrome cambia solo a IPv4 y anda). Con esto la app conecta como el navegador.
dns.setDefaultResultOrder('ipv4first');
// y si una dirección no contesta, que pruebe la otra enseguida (como el navegador)
net.setDefaultAutoSelectFamily?.(true);

const DEV = process.argv.includes('--dev');

// En la nube (T52): antes de que arranque cualquier tarea sola, se anota qué llegó a medias de la Mac (lib/tareas-automaticas.js). En la Mac no hace nada.
try {
  prepararTareasAutomaticas();
} catch (e) {
  console.error(`  [tareas] no pude anotar lo que llegó de la Mac: ${e?.message || e}`); // sin la lista, esImportado() la vuelve a intentar y, si no puede, pausa
}

// ---------------------------------------------------------------- la IA elegida
// Antes solo existia Claude: quien ya paso la bienvenida queda con Claude, una sola vez (lo mismo hace
// app/inicio/preparar-motor.mjs, que corre antes). Con AIA_MOTOR (solo pruebas) la IA ya esta fijada y no se toca
// config.json.
if (!process.env.AIA_MOTOR) {
  const m = migrarMotor();
  if (m.error) console.error(`  [motor-ia] no pude guardar la IA: ${m.error}`);
}

/**
 * Codex (ChatGPT), solo si es la IA elegida o esta instalado: su config.toml propio, la carpeta de trabajo vacia y las
 * conversaciones de mas de 30 dias. Cada paso por su lado: si uno falla se avisa en la consola y la app sigue. Si el
 * CODEX_HOME de la app fuera la sesion del propio usuario (~/.codex, solo en pruebas), ahi no se escribe ni se borra.
 */
async function prepararCodex() {
  const rutas = await import('./lib/codex-rutas.js');
  if (motorElegido() !== 'codex' && !rutas.resolverCodex()) return;
  const { home } = rutas.carpetasCodex();
  const delUsuario = rutas.esHomeDelUsuario(home);
  const paso = async (nombre, fn) => {
    try {
      await fn();
    } catch (e) {
      console.error(`  [codex] ${nombre}: ${e?.message || e}`);
    }
  };
  if (!delUsuario) await paso('config.toml', () => rutas.asegurarConfigCodex(home));
  await paso('carpeta de trabajo', () => rutas.vaciarTrabajo());
  if (!delUsuario && fs.existsSync(path.join(APP, 'server', 'lib', 'codex.js'))) {
    await paso('conversaciones viejas', async () => (await import('./lib/codex.js')).limpiarHilosViejos?.());
  }
}

const app = express();
app.disable('x-powered-by');

// (PRE-004) LAS CABECERAS DE PROTECCION en toda respuesta, tambien en los errores y en el 403 de abajo: la politica de
// contenido (con frame-ancestors 'self': ninguna otra pagina puede mostrar Kads adentro), nosniff, Referrer-Policy y, solo
// por HTTPS, Strict-Transport-Security. Una ruta con su propia politica (landings aisladas, adjuntos HTML/SVG) la cambia
// con su setHeader y gana la suya. La lista vive en compartido/cabeceras.js (la usa tambien la puerta de la nube).
app.use(middlewareCabeceras({ indice: DEV ? null : path.join(DIST, 'index.html'), desarrollo: DEV }));

// Solo se atiende a este equipo: nada de otros nombres de host (evita que una pagina web
// cualquiera le hable a la app haciendose pasar por localhost).
const HOSTS = hostsPermitidos(PUERTO); // + el dominio del servidor, si la app corre en uno (lib/servidor.js)
app.use((req, res, next) => {
  if (!HOSTS.has(String(req.headers.host || '').toLowerCase())) return res.status(403).send('Solo desde este equipo.');
  next();
});

// (PRE-001) UNA SOLA FORMA DE CADA RUTA, antes de cualquier portero: Express enruta sin distinguir mayusculas y acepta
// la barra final, y los porteros comparaban el texto tal cual. Aqui se resuelven «//», «/./», «/../» y las letras
// escritas con %XX, se pasan a minuscula solo las partes fijas del comienzo (/api/<modulo>, /archivos/<medio>) y una
// codificacion invalida (%zz, %5C, doble codificacion…) responde 400; %2F pasa sin descodificar. Ids, nombres de archivo, claves y la consulta
// conservan sus mayusculas. El permiso de cada seccion ademas se decide sobre la ruta en minusculas (lib/permisos.js).
app.use(normalizarRuta);

// Ninguna pagina de otro sitio puede cambiar nada (CSRF): todo pedido que no sea de lectura tiene que venir de la app
// misma (su origen o el dominio del servidor) o de este equipo sin navegador (sin Origin). Antes cada ruta lo revisaba
// por su cuenta, con listas copiadas que olvidaban el dominio del servidor; ahora hay un solo filtro para todas.
const ORIGENES = origenesPermitidos(PUERTO);
// (NUBE-009) ¿El pedido trae el código de control de este arranque, desde este mismo equipo y en la nube? Lo usan /__kads_motor y el sondeo.
function esControlDelMotor(req) {
  const a = Buffer.from(String(req.headers['x-kads-control'] || '')), b = Buffer.from(process.env.KADS_CONTROL_MOTOR || '');
  return process.env.KADS_NUBE === '1' && ['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(req.socket.remoteAddress) && b.length === 64 && a.length === b.length && crypto.timingSafeEqual(a, b);
}
// Solo estado operativo, por loopback y con un código efímero. No concede acceso a ninguna API de la app.
app.get('/__kads_motor',async(req,res)=>{
 if(!esControlDelMotor(req))return res.status(404).end();
 const {motivoParaNoReiniciar,contarFaltan}=await import('./lib/version.js');const {estadoDeLaFila}=await import('./lib/conductor.js');const f=estadoDeLaFila();
 // (NUBE-009) `faltan`: cuántos trabajos siguen (version.js:contarFaltan). `ocupado` sigue como antes.
 const otro=motivoParaNoReiniciar(),{unicos,faltan}=contarFaltan(f,otro);
 res.set('Cache-Control','no-store').json({ocupado:Boolean(otro || unicos),faltan});
});
// (NUBE-012, segundo candado) Estas dos entradas llevan su propia llave y no pasan por el ingreso con cuenta: en la nube, antes de la etapa 5,
// el conector (/mcp/…) no existe y la importación desde Chrome está cerrada. La puerta ya lo hace; aquí se repite por si algo llega sin ella.
// En la Mac, en un servidor propio y en las copias instaladas (sin KADS_NUBE) no hace nada.
app.use((req, res, next) => {
  const cierre = negacionDeEntradaLibre(req.path);
  if (!cierre) return next();
  res.status(cierre.status).json({ error: cierre.error, ...(cierre.codigo ? { codigo: cierre.codigo } : {}) });
});
// La ÚNICA excepción: el botón de Chrome (extension-chrome/) guarda anuncios con POST /api/inspiracion/importar desde
// su propio origen (chrome-extension://…), con el código de emparejamiento, tope de tamaño y de pedidos por minuto
// (lib/desde-chrome.js). Lo que pasa ese portero queda marcado y el filtro de abajo lo deja seguir.
app.use('/api/inspiracion/importar', porteroImportar);
// (2026-11-20e) EL CONECTOR PARA CLAUDE (lib/conector.js): un servidor MCP en /mcp/<clave>. Lo llama Claude desde sus
// servidores (sin Origin de la app), así que se atiende ANTES del filtro de abajo, solo con la clave secreta correcta y
// el conector prendido en Ajustes. Con cualquier otra cosa: 404, como si no existiera.
// (2026-11-29d) GOOGLE FLOW: el motor de los anuncios de imagen (otro proceso) le pide aquí cada imagen al Chrome con tu
// sesión de Google (lib/flow/interno.js). Solo desde este computador y con el token de este proceso: va antes del ingreso.
app.post('/api/flow/generar', express.json({ limit: '1mb' }), async (req, res) => (await import('./lib/flow/interno.js')).atenderGenerar(req, res));
app.all('/mcp/:clave', async (req, res, next) => {
  const conector = await import('./lib/conector.js');
  if (!conector.claveValida(req.params.clave)) return res.status(404).json({ error: 'No existe esa ruta.' });
  if (req.headers['x-kads-sondeo'] === '1' && esControlDelMotor(req)) return res.status(204).end(); // (NUBE-009) el sondeo del motor: con la clave buena, sin ejecutar nada
  if (req.method !== 'POST') return res.status(405).set('Allow', 'POST').json({ error: 'Usa POST (MCP por HTTP).' });
  express.json({ limit: '25mb' })(req, res, async (err) => {
    if (err) return res.status(400).json({ jsonrpc: '2.0', id: null, error: { code: -32700, message: 'JSON inválido' } });
    try {
      const r = await conector.atender(req.body);
      if (r === null) return res.status(202).end();
      res.set('Cache-Control', 'no-store').json(r);
    } catch (e) {
      next(e);
    }
  });
});
// (2026-11-25a) EL INGRESO CON CUENTA (lib/acceso.js): solo en un servidor con KADS_SUPABASE_URL y KADS_SUPABASE_ANON
// (el Supabase PROPIO de Kads, aparte de cualquier otra app). Sin ellas (la app en tu Mac), no hace nada.
app.use(porteroAcceso);
app.use((req, res, next) => {
  if (req.method === 'GET' || req.method === 'HEAD' || req.method === 'OPTIONS') return next();
  if (req.desdeExtension === true) return next();
  const origen = req.headers.origin;
  const sitio = String(req.headers['sec-fetch-site'] || '');
  if ((origen && !ORIGENES.has(String(origen).toLowerCase())) || sitio === 'cross-site') {
    return res.status(403).json({ error: 'Solo desde la app.' });
  }
  next();
});

app.use(express.json({ limit: '2mb' }));
app.use(porteroAcciones);
// (NUBE-009) Sondeo del motor: pregunta «¿esta persona pasaría el ingreso y el permiso de esta ruta?». Va DESPUÉS de los porteros (si no pasa, ya
// contestaron 401/403) y ANTES de cualquier ruta: con el código de control del arranque y desde este mismo equipo contesta 204 y no hace nada más.
app.use((req, res, next) => (req.headers['x-kads-sondeo'] === '1' && esControlDelMotor(req) ? res.status(204).set('Cache-Control', 'no-store').end() : next()));

// ---------------------------------------------------------------- rutas (server/rutas/*.js)
const cargadas = [];
for (const archivo of fs.readdirSync(RUTAS_API).filter((f) => f.endsWith('.js')).sort()) {
  const modulo = await import(pathToFileURL(path.join(RUTAS_API, archivo)).href);
  const r = modulo.default;
  if (typeof r === 'function' && Array.isArray(r.stack)) app.use(r); // un express.Router
  else if (typeof r === 'function') await r(app);
  else continue;
  cargadas.push(archivo.replace(/\.js$/, ''));
}

// Lo que no existe en la API o en los archivos responde 404 en JSON (nunca la interfaz).
app.use(['/api', '/archivos'], (req, res) => res.status(404).json({ error: 'No existe esa ruta.' }));

// ---------------------------------------------------------------- interfaz
const servidor = http.createServer(app);

if (DEV) {
  const { createServer } = await import('vite');
  const vite = await createServer({
    configFile: path.join(APP, 'vite.config.js'),
    root: APP,
    appType: 'spa',
    server: { middlewareMode: true, hmr: { server: servidor } },
  });
  app.use(vite.middlewares);
} else {
  if (!fs.existsSync(path.join(DIST, 'index.html'))) {
    console.error('\n  Falta armar la interfaz. Corre primero:  npm run build\n');
    process.exit(1);
  }
  app.use(express.static(DIST, { index: false, maxAge: '1h' }));
  // index.html sin cache: despues de actualizar la app, el navegador pide la interfaz nueva (los assets llevan su huella)
  app.get('/{*todo}', (req, res) => res.sendFile(path.join(DIST, 'index.html'), { headers: { 'Cache-Control': 'no-cache' } }));
}

// ---------------------------------------------------------------- errores
// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  console.error('[error]', req.method, req.url, err?.stack || err);
  if (res.headersSent) return;
  res.status(err?.status || 500).json({ error: 'Algo salió mal en la app. Vuelve a intentarlo.' });
});

servidor.on('error', (err) => {
  if (err.code === 'EADDRINUSE') {
    console.error(`\n  El puerto ${PUERTO} ya está ocupado: la app ya está abierta en otra ventana.\n  Ábrela en http://${HOST}:${PUERTO}\n`);
    process.exit(1);
  }
  throw err;
});

servidor.listen(PUERTO, HOST, () => {
  console.log(`\n  Kads Studio by Kalethabh ${DEV ? '(desarrollo)' : ''}`);
  console.log(`  Abre http://${HOST}:${PUERTO}`);
  console.log(`  Rutas cargadas: ${cargadas.join(', ')}\n`);
  prepararCodex().catch((e) => console.error(`  [codex] ${e?.message || e}`));
  if (!DEV) vigilarInterfaz(); // pantallas nuevas sin armar (p. ej. traídas por el guardado automático)
  programarPortadas(); // las portadas que faltan en Estilos, con ChatGPT Imágenes (lib/portadas-estilos.js)
});
