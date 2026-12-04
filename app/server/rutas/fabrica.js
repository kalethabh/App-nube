// LA FÁBRICA (lib/fabrica/). Solo el dueño (lib/permisos.js: lo desconocido es solo del dueño). Solo lee Meta.
//   GET  /api/fabrica                         -> { productos }
//   GET  /api/fabrica/reglas                  -> { juanDiego, kaleth, ajustes, estilos }
//   POST /api/fabrica/ajustes { ... }         -> las reglas de Kaleth guardadas (Ajustes de la Fábrica)
//   GET  /api/fabrica/:id                     -> { diagnostico, plan, fabrica, campanas, sugeridas, meta }
//   POST /api/fabrica/:id { cuenta?, campanas?, sinCampanas?, temporada? }  -> lo que eligió (K7, K10)
//   POST /api/fabrica/:id/plan                -> arma el plan de la semana
//   POST /api/fabrica/:id/producir { ids, confirmo, costoVisto }  -> sin el sí: 428 con el costo
//   POST /api/fabrica/:id/revisar             -> la revisión de hoy (avisa solo si algo cambió)
// En modo prueba, `?escenario=s1|s2|s3|s4|ganador` simula Meta (pruebas y capturas).
import { soloDesdeLaApp } from '../lib/productos.js';
import { modoPrueba } from '../lib/procesos.js';
import { resumen, reglas, detalle, armar } from '../lib/fabrica/index.js';
import { guardarAjustes } from '../lib/fabrica/reglas.js';
import { guardarProductoFabrica } from '../lib/fabrica/datos.js';
import { producir } from '../lib/fabrica/producir.js';
import { SIMULADOS } from '../lib/fabrica/meta.js';
import { revisarProducto, programarRevision } from '../lib/fabrica/revision-diaria.js';

const escenarioDe = (req) => (modoPrueba() && Object.hasOwn(SIMULADOS, String(req.query.escenario || '')) ? String(req.query.escenario) : null);

// El botón «Pedir a la Fábrica» del S.E.P (escalar horizontal): ?pedido=horizontal&avatar=… o en el cuerpo.
const pedidoDe = (req) => {
  const p = req.body?.pedido || {};
  const tipo = String(p.tipo || req.query?.pedido || '');
  const avatar = String(p.avatar || req.query?.avatar || '').trim().slice(0, 80);
  return tipo === 'horizontal' ? { tipo, avatar: avatar || null } : null;
};

export default function rutasFabrica(app) {
  const conErrores = (fn) => async (req, res) => {
    try {
      res.set('Cache-Control', 'no-store').json(await fn(req));
    } catch (e) {
      if (e?.status) return res.status(e.status).json({ error: e.message, ...(e.costo !== undefined ? { costo: e.costo, cuantas: e.cuantas } : {}), motivo: e.motivo || null });
      console.error('[fabrica]', e);
      res.status(500).json({ error: 'Algo falló en la Fábrica. Vuelve a intentar.' });
    }
  };
  app.get('/api/fabrica', conErrores(() => resumen()));
  app.get('/api/fabrica/reglas', conErrores(() => reglas()));
  app.post('/api/fabrica/ajustes', soloDesdeLaApp, conErrores((req) => ({ ajustes: guardarAjustes(req.body || {}), ...reglas() })));
  app.get('/api/fabrica/:id', conErrores((req) => detalle(String(req.params.id), { escenario: escenarioDe(req) })));
  app.post('/api/fabrica/:id', soloDesdeLaApp, conErrores((req) => guardarProductoFabrica(String(req.params.id), req.body || {})));
  app.post('/api/fabrica/:id/plan', soloDesdeLaApp, conErrores((req) => armar(String(req.params.id), { escenario: escenarioDe(req), pedido: pedidoDe(req) })));
  app.post('/api/fabrica/:id/producir', soloDesdeLaApp, conErrores((req) => producir(String(req.params.id), req.body?.ids, { confirmo: req.body?.confirmo === true, costoVisto: req.body?.costoVisto })));
  app.post('/api/fabrica/:id/revisar', soloDesdeLaApp, conErrores((req) => revisarProducto(String(req.params.id), { escenario: escenarioDe(req) })));
  programarRevision();
}
