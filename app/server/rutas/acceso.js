// El ingreso con cuenta (lib/acceso.js): solo con KADS_SUPABASE_URL y KADS_SUPABASE_ANON en el servidor.
//   GET  /entrar                           la página para entrar o crear la cuenta
//   POST /api/acceso/entrar { correo, clave }
//   POST /api/acceso/registro { nombre, correo, clave }
//   POST /api/acceso/salir
//   GET  /api/acceso/yo                    -> { activo, correo, nombre, rol }
//   GET  /usuarios · GET /api/acceso/usuarios · PUT /api/acceso/usuarios/:id { rol }   (solo el dueño)
// (2026-11-28d) Ajustes › Cuentas y accesos (lib/cuentas-config.js); con el ingreso prendido, cambiarlo es del dueño:
//   GET    /api/cuentas/estado
//   POST   /api/cuentas/probar { url, anon }    prueba gratis, no cambia nada
//   PUT    /api/cuentas { url, anon }           lo prende (en vivo)
//   DELETE /api/cuentas                         lo apaga
// (2026-11-30b) cuentas locales y el Gmail de los avisos:
//   PUT    /api/cuentas/local { correoAdmin }   prende las cuentas locales (sin Supabase)
//   PUT    /api/cuentas/gmail { correo, clave } · DELETE /api/cuentas/gmail · POST /api/cuentas/gmail/probar
import express from 'express';
import {sqlCuentas} from '../lib/cuentas-sql.js';
import { rutasAcceso } from '../lib/acceso.js';
import { apagarCuentas, encenderCuentas, encenderLocal, estadoCuentas, probarSupabase } from '../lib/cuentas-config.js';
import { guardarGmail, probarGmail, quitarGmail } from '../lib/correo.js';

export default function (app) {
  const json = express.json({ limit: '20kb' });
  rutasAcceso(app, json);
  const sinCache = (res) => res.set('Cache-Control', 'no-store');
  app.get('/api/cuentas/estado', async (req, res) => sinCache(res).json(await estadoCuentas(req)));
  app.post('/api/cuentas/sql', json, (req,res)=>{try{sinCache(res).type('application/sql').attachment('kads-accesos.sql').send(sqlCuentas(req.body?.correoAdmin));}catch(e){sinCache(res).status(400).json({error:e.message});}});
  app.post('/api/cuentas/probar', json, async (req, res) => sinCache(res).json(await probarSupabase(req.body?.url, req.body?.anon)));
  app.put('/api/cuentas', json, async (req, res) => {
    const r = await encenderCuentas(req.body?.url, req.body?.anon);
    sinCache(res).status(r.ok ? 200 : r.status || 400).json(r.ok ? r : { ...r, error: r.motivo });
  });
  app.put('/api/cuentas/local', json, async (req, res) => {
    const r = await encenderLocal(req.body?.correoAdmin);
    sinCache(res).status(r.ok ? 200 : r.status || 400).json(r.ok ? r : { ...r, error: r.motivo });
  });
  app.put('/api/cuentas/gmail', json, async (req, res) => {
    const r = await guardarGmail(req.body?.correo, req.body?.clave);
    sinCache(res).status(r.ok ? 200 : 400).json(r.ok ? r : { error: r.motivo });
  });
  app.delete('/api/cuentas/gmail', async (req, res) => sinCache(res).json(await quitarGmail()));
  app.post('/api/cuentas/gmail/probar', json, async (req, res) => {
    const r = await probarGmail(req.body?.para || null);
    sinCache(res).status(r.ok ? 200 : 502).json(r.ok ? { ok: true } : { error: r.error });
  });
  app.delete('/api/cuentas', async (req, res) => {
    const r = await apagarCuentas(req);
    sinCache(res).status(r.ok ? 200 : r.status || 400).json(r.ok ? r : { ...r, error: r.motivo });
  });
}
