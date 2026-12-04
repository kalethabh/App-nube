import './datos/tema.js';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';

// Fuentes incluidas en la app (sin internet): títulos, interfaz y números del editor.
import '@fontsource-variable/jost'; // texto de la interfaz (marca Gala)
import '@fontsource-variable/bodoni-moda/opsz.css'; // títulos (marca Gala), con su eje de tamaño óptico
import '@fontsource-variable/geist'; // solo para la hoja de impresión de Investigación (modos.css)
import '@fontsource-variable/inter'; // solo como fuente elegible en el editor de imágenes, no es la letra de la app
import '@fontsource-variable/bricolage-grotesque'; // solo como fuente elegible en el editor de imágenes
import '@fontsource-variable/geist-mono';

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
