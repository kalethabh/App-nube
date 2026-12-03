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
  'logo-de-producto': { nombre: 'Logo de un producto', icono: ImageIcon },
};
const tam = (b) => (b >= 1073741824 ? `${(b / 1073741824).toFixed(1)} GB` : b >= 1048576 ? `${(b / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(b / 1024))} KB`);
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
  const [verVaciado, setVerVaciado] = useState(false);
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

  const vaciar = async () => {
    setOcupado('vaciar');
    try {
      const r = await papelera.vaciar(datos.aVaciar);
      setVerVaciado(false);
      aviso({ tipo: 'ok', titulo: 'Papelera vaciada', texto: `${r.vaciados} ${r.vaciados === 1 ? 'cosa borrada' : 'cosas borradas'} (ya tenían copia en la nube).` });
      await recargar?.();
    } catch (err) {
      aviso({ tipo: 'error', titulo: 'No pude vaciarla', texto: err.message });
    } finally {
      setOcupado(null);
    }
  };
  const propuestos = elementos.filter((e) => e.aVaciar);
  const cuando = (e) => (e.venceEn > 0 ? `se puede vaciar en ${e.venceEn} ${e.venceEn === 1 ? 'día' : 'días'}` : 'ya cumplió los 30 días');

  if (!elementos.length) {
    return <EstadoVacio icono={Trash2} titulo="La papelera está vacía" descripcion="Lo que borres de la Biblioteca o de Carpetas espera aquí, y puedes devolverlo a su lugar cuando quieras." />;
  }
  return (
    <div className="bib-lista">
      <p className="bib-nota">
        {elementos.length} {elementos.length === 1 ? 'cosa' : 'cosas'} · {tam(datos.bytes)} de {tam(datos.tope)} en este computador. Se guardan {datos.dias} días; después, o si se pasa del tope, se puede vaciar lo más viejo que ya tenga copia en la nube, y siempre te lo muestro antes. Lo que no tiene copia nunca se borra solo.
      </p>
      {datos.casiLlena && (
        <p className="bib-nota" role="alert">
          La papelera va por más del 80 % de su tope ({tam(datos.bytes)} de {tam(datos.tope)}). Vacíala cuando quieras: nunca se vacía sola.
        </p>
      )}
      {propuestos.length > 0 && (
        <Tarjeta relleno="chico" className="bib-pista">
          <div className="bib-pista__textos">
            <strong>
              {propuestos.length} {propuestos.length === 1 ? 'cosa lista' : 'cosas listas'} para vaciar · {tam(datos.bytesAVaciar)}
            </strong>
            <span className="bib-nota">Ya tienen copia en la nube. No se borra nada hasta que lo confirmes.</span>
          </div>
          <Boton variante="secundario" tamano="chico" icono={Trash2} disabled={Boolean(ocupado)} onClick={() => setVerVaciado(true)}>
            Revisar y vaciar
          </Boton>
        </Tarjeta>
      )}
      {(datos.sinCopiaVencidos > 0 || datos.pasadoDelTope) && (
        <p className="bib-nota" role="alert">
          {datos.sinCopiaVencidos > 0 && `${datos.sinCopiaVencidos} ${datos.sinCopiaVencidos === 1 ? 'cosa cumplió' : 'cosas cumplieron'} los ${datos.dias} días pero no ${datos.sinCopiaVencidos === 1 ? 'tiene' : 'tienen'} copia en la nube, así que no se ${datos.sinCopiaVencidos === 1 ? 'vacía sola' : 'vacían solas'}. `}
          {datos.pasadoDelTope && `La papelera pasa del tope de ${tam(datos.tope)} y no hay más con copia para vaciar: revisa lo que no tiene copia y devuélvelo o bórralo tú.`}
          {!datos.nube && ' No hay una carpeta de nube elegida (Ajustes → Guardado).'}
        </p>
      )}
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
              <span className="bib-nota">{[t.nombre, e.detalle, `borrado el ${fecha(e.fecha)}`, tam(e.bytes), e.copia ? 'con copia en la nube' : 'sin copia en la nube', cuando(e)].filter(Boolean).join(' · ')}</span>
            </div>
            <Boton variante="secundario" tamano="chico" icono={ArchiveRestore} cargando={ocupado === e.id && !aBorrar} disabled={Boolean(ocupado)} onClick={() => restaurar(e)}>
              Devolver
            </Boton>
            <Boton variante="fantasma" tamano="chico" soloIcono icono={Trash2} etiqueta={`Borrar para siempre ${e.nombre}`} disabled={Boolean(ocupado)} onClick={() => setABorrar(e)} />
          </Tarjeta>
        );
      })}
      <Modal
        abierto={verVaciado}
        onCerrar={() => setVerVaciado(false)}
        titulo="¿Vaciar esto de la papelera?"
        descripcion={`Se borran para siempre ${propuestos.length} ${propuestos.length === 1 ? 'cosa' : 'cosas'} (${tam(datos?.bytesAVaciar || 0)}). Todas tienen copia en la nube: ${propuestos.map((e) => `«${e.nombre}» (${e.aVaciar === 'tope' ? 'por el tope' : '30 días'})`).join(', ')}.`}
        icono={Trash2}
        tono="error"
        tamano="chico"
        pie={
          <>
            <Boton variante="fantasma" onClick={() => setVerVaciado(false)}>
              No
            </Boton>
            <Boton variante="peligro" onClick={vaciar} cargando={ocupado === 'vaciar'}>
              Sí, vaciar
            </Boton>
          </>
        }
      />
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
