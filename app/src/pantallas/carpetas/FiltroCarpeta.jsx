// «Carpeta: todas / <nombre>» (2026-12-02): el filtro por carpeta de Mis anuncios y de Biblioteca. Una carpeta se liga a un
// producto (en la pestaña Carpetas); el filtro muestra lo de ese producto. La elección se recuerda mientras la app esté abierta.
import { useEffect, useMemo, useState } from 'react';
import { Selector } from '../../componentes/index.js';
import { pedirNuevo, useDatos } from '../../datos/api.js';

const CLAVE = 'kads:filtro-carpeta';
const leer = () => {
  try {
    return window.sessionStorage.getItem(CLAVE) || '';
  } catch {
    return '';
  }
};
const normalizar = (t) =>
  String(t || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();

/** La carpeta elegida y sus productos. `delAnuncio` y `delNombre` dicen si algo pertenece a esa carpeta (todo si no hay filtro). */
export function useFiltroCarpeta() {
  const { datos } = useDatos('carpetas', () => pedirNuevo('/api/carpetas'));
  const { datos: prod } = useDatos('productos:lista', () => pedirNuevo('/api/productos'));
  const [id, setId] = useState(leer);
  useEffect(() => {
    try {
      if (id) window.sessionStorage.setItem(CLAVE, id);
      else window.sessionStorage.removeItem(CLAVE);
    } catch {
      /* sin almacenamiento: el filtro vale solo en esta pantalla */
    }
  }, [id]);
  const carpetas = datos?.carpetas || [];
  const carpeta = carpetas.find((c) => c.id === id) || null; // una carpeta borrada deja de filtrar
  const producto = carpeta?.productoId ? (prod?.productos || []).find((p) => p.id === carpeta.productoId) || null : null;
  const nombreProducto = normalizar(producto?.nombre);
  // con la carpeta sin producto no se filtra nada (y la pantalla avisa): mejor ver todo que una lista vacía sin explicación
  const filtra = Boolean(carpeta?.productoId);
  return useMemo(
    () => ({
      id: carpeta ? id : '',
      setId,
      carpetas,
      carpeta,
      sinProducto: Boolean(carpeta) && !carpeta.productoId,
      delAnuncio: (a) => !filtra || a.productoId === carpeta.productoId,
      // clips e imágenes de la biblioteca guardan el nombre del producto, no su id
      delNombre: (nombre) => {
        if (!filtra) return true;
        const n = normalizar(nombre);
        return Boolean(n && nombreProducto && (n.includes(nombreProducto) || nombreProducto.includes(n)));
      },
    }),
    [carpetas, carpeta, id, filtra, nombreProducto],
  );
}

export function FiltroCarpeta({ filtro, className }) {
  if (!filtro.carpetas.length) return null;
  return (
    <Selector
      className={className}
      value={filtro.id}
      onChange={(e) => filtro.setId(e.target.value)}
      opciones={[{ valor: '', etiqueta: 'Carpeta: todas' }, ...filtro.carpetas.map((c) => ({ valor: c.id, etiqueta: `Carpeta: ${c.nombre}` }))]}
      aria-label="Filtrar por carpeta"
    />
  );
}

/** Una línea bajo el filtro cuando la carpeta elegida todavía no tiene producto. */
export function AvisoCarpetaSinProducto({ filtro }) {
  if (!filtro.sinProducto) return null;
  return (
    <p className="bib-nota" role="status">
      La carpeta «{filtro.carpeta.nombre}» todavía no tiene un producto, así que no filtra. Elígelo en Carpetas.
    </p>
  );
}
