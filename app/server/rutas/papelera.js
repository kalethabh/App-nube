// ELIMINAR UN ANUNCIO (lib/papelera.js): no se borra nada, va a temp/_descartados/.
// PAPELERA RECUPERABLE (lib/papelera-recuperable.js, 2026-12-02): lo borrado de la Biblioteca y de Carpetas.
//
//   POST   /api/anuncios/:slug/eliminar      -> { ok, eliminado, papelera }
//   GET    /api/papelera                     -> { elementos: [{ ..., copia, venceEn, aVaciar }], bytes, dias, tope, aVaciar, sinCopiaVencidos, pasadoDelTope }
//   POST   /api/papelera/:id/restaurar       -> { ok, tipo, nombre }   (409 si ya hay algo con el mismo nombre en su lugar)
//   POST   /api/papelera/vaciar             -> { ok, vaciados, omitidos }  { confirmar: true, ids } solo lo propuesto con copia
//   DELETE /api/papelera/:id                 -> { ok }  borrar para siempre (pide { confirmar: true })
import express from 'express';
import { soloDesdeLaApp } from '../lib/productos.js';
import { eliminarAnuncio } from '../lib/papelera.js';
import { papelera } from '../lib/papelera-recuperable.js';
import { pedirSincronizacion, DIR_BIBLIOTECA } from '../lib/biblioteca.js';
import { crearLimpieza, crearCopiaEnGit } from '../lib/papelera-limpieza.js';
import { configuracionAlmacenamiento } from '../lib/almacenamiento.js';

// 30 días y tope de 5 GB: solo se propone vaciar lo que ya tiene copia en la nube (lib/papelera-limpieza.js).
const limpieza = crearLimpieza({ papelera, carpetaNube: () => configuracionAlmacenamiento().carpetaEfectiva, copiaEnGit: crearCopiaEnGit({ dirBiblioteca: DIR_BIBLIOTECA }) });

const json = express.json({ limit: '2kb' });

export default function rutasPapelera(app) {
  app.post('/api/anuncios/:slug/eliminar', soloDesdeLaApp, (req, res) => {
    try {
      res.json(eliminarAnuncio(req.params.slug));
    } catch (e) {
      const status = Number.isInteger(e?.status) ? e.status : 500;
      if (!e?.status) console.error('[papelera]', e);
      res.status(status).json({ error: e?.status ? e.message : 'No pude eliminar el anuncio. Vuelve a intentarlo.' });
    }
  });

  const r = (fn) => (req, res) => {
    try {
      res.set('Cache-Control', 'no-store').json(fn(req));
    } catch (e) {
      if (Number.isInteger(e?.status)) return res.status(e.status).json({ error: e.message });
      console.error('[papelera]', e);
      res.status(500).json({ error: 'Algo falló con la papelera. Vuelve a intentarlo.' });
    }
  };
  const ra = (fn) => async (req, res) => {
    try {
      res.set('Cache-Control', 'no-store').json(await fn(req));
    } catch (e) {
      if (Number.isInteger(e?.status)) return res.status(e.status).json({ error: e.message });
      console.error('[papelera]', e);
      res.status(500).json({ error: 'Algo falló con la papelera. Vuelve a intentarlo.' });
    }
  };
  app.get('/api/papelera', ra(() => limpieza.plan()));
  // Vacía lo propuesto que el usuario vio y confirmó en la pantalla; el servidor vuelve a calcular qué se puede.
  app.post(
    '/api/papelera/vaciar',
    soloDesdeLaApp,
    json,
    ra((req) => {
      if (req.body?.confirmar !== true || !Array.isArray(req.body?.ids) || req.body.ids.length > 500) throw Object.assign(new Error('Falta confirmar qué quieres vaciar.'), { status: 400 });
      return limpieza.vaciar(req.body.ids.map(String));
    }),
  );
  app.post(
    '/api/papelera/:id/restaurar',
    soloDesdeLaApp,
    r((req) => {
      const hecho = papelera.restaurar(req.params.id);
      // lo que vuelve a la biblioteca se sube otra vez a su repositorio (y llega a la otra app)
      if (hecho.origen.some((o) => o.includes('/biblioteca/'))) pedirSincronizacion();
      return hecho;
    }),
  );
  app.delete(
    '/api/papelera/:id',
    soloDesdeLaApp,
    json,
    r((req) => {
      if (req.body?.confirmar !== true) throw Object.assign(new Error('Falta confirmar que quieres borrarlo para siempre.'), { status: 400 });
      return papelera.borrarParaSiempre(req.params.id);
    }),
  );
}
