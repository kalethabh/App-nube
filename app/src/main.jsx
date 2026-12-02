import './datos/tema.js';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';

// Fuentes incluidas en la app (sin internet): títulos, interfaz y números del editor.
// Marca A «Corte»: Bricolage Grotesque (títulos) y Geist (texto), las dos SIL OFL 1.1 e instaladas en la app.
// Inter queda solo como letra para elegir en el editor de imágenes (no es la voz de la marca).
import '@fontsource-variable/bricolage-grotesque';
import '@fontsource-variable/geist';
import '@fontsource-variable/geist-mono';
import '@fontsource-variable/inter';

import './estilos/tokens.css';
import './estilos/base.css';

import { ProveedorAvisos } from './componentes/Avisos.jsx';
import App from './App.jsx';

createRoot(document.getElementById('raiz')).render(
  <StrictMode>
    <ProveedorAvisos>
      <App />
    </ProveedorAvisos>
  </StrictMode>
);
