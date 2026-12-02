// La papelera de la Biblioteca y de Carpetas (server/lib/papelera-recuperable.js): lo borrado espera aquí y se puede
// devolver a su lugar. Solo «Borrar para siempre» (con confirmación) lo quita de verdad.
import { useState } from 'react';
import { ArchiveRestore, Film, Folder, Image as ImageIcon, Music, Trash2, Users } from 'lucide-react';
import { Boton, EstadoVacio, Modal, Tarjeta, useAvisos } from '../../componentes/index.js';
import { useDatos } from '../../datos/api.js';
import { papelera } from './datos.js';

const TIPOS = {
  avatar: { nombre: 'Avatar', icono: Users },
  audio: { nombre: 'Música', icono: Music },
  imagen: { nombre: 'Imagen de la biblioteca', icono: ImageIcon },
  clip: { nombre: 'Clip', icono: Film },
  carpeta: { nombre: 'Carpeta', icono: Folder },
  'imagen-de-carpeta': { nombre: 'Imagen de una carpeta', icono: ImageIcon },
  'video-de-carpeta': { nombre: 'Video de una carpeta', icono: Film },
};
const tam = (b) => (b >= 1048576 ? `${(b / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(b / 1024))} KB`);
const fecha = (iso) => {
  try {
    return new Date(iso).toLocaleString('es', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  } catch {
    return '';
  }
};

export function usePapelera() {
  return useDatos('biblioteca:papelera', papelera.listar, { cadaMs: 30000 });
}

export function Papelera({ alCambiar }) {
  const { datos, recargar } = usePapelera();
  const [ocupado, setOcupado] = useState(null);
  const [aBorrar, setABorrar] = useState(null);
  const { aviso } = useAvisos();
  const elementos = datos?.elementos || [];

  const restaurar = async (e) => {
    setOcupado(e.id);
    try {
      await papelera.restaurar(e.id);
      aviso({ tipo: 'ok', titulo: 'De vuelta en su lugar', texto: `«${e.nombre}» volvió a ${e.tipo.includes('carpeta') ? 'Carpetas' : 'la Biblioteca'}.` });
      await Promise.all([recargar?.(), alCambiar?.()]);
    } catch (err) {
      aviso({ tipo: 'error', titulo: 'No pude devolverlo', texto: err.message, duracion: 0 });
    } finally {
      setOcupado(null);
    }
  };
  const borrar = async () => {
    setOcupado(aBorrar.id);
    try {
      await papelera.borrarParaSiempre(aBorrar.id);
      setABorrar(null);
      await recargar?.();
    } catch (err) {
      aviso({ tipo: 'error', titulo: 'No pude borrarlo', texto: err.message });
    } finally {
      setOcupado(null);
    }
  };

  if (!elementos.length) {
    return <EstadoVacio icono={Trash2} titulo="La papelera está vacía" descripcion="Lo que borres de la Biblioteca o de Carpetas espera aquí, y puedes devolverlo a su lugar cuando quieras." />;
  }
  return (
    <div className="bib-lista">
      <p className="bib-nota">
        {elementos.length} {elementos.length === 1 ? 'cosa' : 'cosas'} · {tam(datos.bytes)} en este computador. Nada se borra solo: solo lo que borres aquí para siempre.
      </p>
      {elementos.map((e) => {
        const t = TIPOS[e.tipo] || { nombre: 'Archivo', icono: Trash2 };
        const Icono = t.icono;
        return (
          <Tarjeta key={e.id} className="bib-pista" relleno="chico">
            <span className="bib-pista__icono" aria-hidden="true">
              <Icono size={16} strokeWidth={2} />
            </span>
            <div className="bib-pista__textos">
              <strong>{e.nombre}</strong>
              <span className="bib-nota">{[t.nombre, e.detalle, `borrado el ${fecha(e.fecha)}`, tam(e.bytes)].filter(Boolean).join(' · ')}</span>
            </div>
            <Boton variante="secundario" tamano="chico" icono={ArchiveRestore} cargando={ocupado === e.id && !aBorrar} disabled={Boolean(ocupado)} onClick={() => restaurar(e)}>
              Devolver
            </Boton>
            <Boton variante="fantasma" tamano="chico" soloIcono icono={Trash2} etiqueta={`Borrar para siempre ${e.nombre}`} disabled={Boolean(ocupado)} onClick={() => setABorrar(e)} />
          </Tarjeta>
        );
      })}
      <Modal
        abierto={Boolean(aBorrar)}
        onCerrar={() => setABorrar(null)}
        titulo="¿Borrarlo para siempre?"
        descripcion={`«${aBorrar?.nombre || ''}» se borra de este computador y ya no se puede devolver.`}
        icono={Trash2}
        tono="error"
        tamano="chico"
        pie={
          <>
            <Boton variante="fantasma" onClick={() => setABorrar(null)}>
              No
            </Boton>
            <Boton variante="peligro" onClick={borrar} cargando={Boolean(ocupado)}>
              Sí, para siempre
            </Boton>
          </>
        }
      />
    </div>
  );
}
