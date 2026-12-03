// Sirve las propuestas 3D de la Oficina en torre conectadas a la app EN VIVO (paso 1, fuera de la app).
//   node diseno/herramientas/servir-torre3d.mjs [--app http://127.0.0.1:4455] [--puerto 4480] [--escenario]
//   → http://127.0.0.1:4480/vidrio   y   http://127.0.0.1:4480/industrial
// La página lee GET /api/oficina cada 3 s desde la app (que debe correr en modo prueba). Con --escenario, encima de la
// respuesta real se ponen los trabajos de prueba de torre3d/escenario.js, para ver la torre en marcha sin gastar nada.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { aplicarEscenario } from './torre3d/escenario.js';
const AQUI = path.dirname(fileURLToPath(import.meta.url));
const BASE = path.join(AQUI, '../capturas/oficina-torre/propuestas-3d');
const arg = process.argv.slice(2);
const val = (k, d) => (arg.includes(k) ? arg[arg.indexOf(k) + 1] : d);
const APP = val('--app', 'http://127.0.0.1:4455');
const PUERTO = Number(val('--puerto', 4480));
const ESCENARIO = arg.includes('--escenario');
const t0 = Date.now();

http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x');
  const v = url.pathname.match(/^\/(vidrio|industrial)\/?$/)?.[1];
  if (v || url.pathname === '/') {
    res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
    return fs.createReadStream(path.join(BASE, v || 'vidrio', 'torre.html')).pipe(res);
  }
  if (req.method === 'GET' && (url.pathname.startsWith('/api/oficina') || url.pathname.startsWith('/archivos/'))) {
    try {
      const r = await fetch(`${APP}${url.pathname}${url.search}`);
      if (ESCENARIO && url.pathname === '/api/oficina' && r.ok) {
        const j = aplicarEscenario(await r.json(), (Date.now() - t0) / 1000);
        res.writeHead(200, { 'content-type': 'application/json' });
        return res.end(JSON.stringify(j));
      }
      res.writeHead(r.status, { 'content-type': r.headers.get('content-type') || 'application/octet-stream' });
      return res.end(Buffer.from(await r.arrayBuffer()));
    } catch {
      res.writeHead(502); return res.end('La app no responde');
    }
  }
  res.writeHead(404); res.end();
}).listen(PUERTO, '127.0.0.1', () => console.log(`Torre 3D en http://127.0.0.1:${PUERTO}/vidrio y /industrial · datos de ${APP}${ESCENARIO ? ' + escenario de prueba' : ''}`));
