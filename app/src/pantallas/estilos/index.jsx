// ESTILOS (#/estilos): desde el 2026-12-02 ya no es una pantalla aparte. Elegir el estilo es el paso 2 de Nuevo anuncio
// (nuevo/GaleriaEstilos.jsx), así que un enlace viejo a #/estilos (o #/estilos?estilo=<clave>) lleva a ese paso, con el
// estilo ya marcado si venía uno. Lo que se elige se queda al ir y volver entre los pasos.
import { useEffect } from 'react';
import { ir, partirRuta, rutas } from '../../datos/rutas.js';

/** A dónde lleva un enlace viejo a Estilos (la consulta de #/estilos). */
export function destinoDeEstilos(consulta) {
  const estilo = consulta?.get('estilo');
  return rutas.nuevo({ paso: 'estilo', ...(estilo ? { estilo } : {}) });
}

export default function Estilos() {
  useEffect(() => {
    const { consulta } = partirRuta(window.location.hash.replace(/^#/, '') || '/');
    ir(destinoDeEstilos(consulta), { reemplazar: true });
  }, []);
  return null;
}
