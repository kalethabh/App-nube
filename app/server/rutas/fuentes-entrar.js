// (2026-12-02) GET /entrar-fuentes/<archivo>.woff2: las letras de la marca para las páginas sin sesión (lib/fuentes-entrar.js).
// Libre en el portero (LIBRES de lib/acceso.js); solo sirve los woff2 de la lista, nunca otra ruta del disco.
import express from 'express';
import { RUTA_FUENTES, archivoFuente } from '../lib/fuentes-entrar.js';

const router = express.Router();

router.get(`${RUTA_FUENTES}/:nombre`, (req, res) => {
  const ruta = archivoFuente(req.params.nombre);
  if (!ruta) return res.status(404).type('text/plain').send('No existe.');
  res.sendFile(ruta, { headers: { 'Content-Type': 'font/woff2', 'Cache-Control': 'public, max-age=604800' } });
});

export default router;
