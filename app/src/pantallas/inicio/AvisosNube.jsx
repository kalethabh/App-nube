// (NUBE-010 y NUBE-015, T22 y T54) Avisos de la nube en Inicio, solo para el dueño: más de 7 días sin copia en tu disco y más de 700 MB de datos
// activos (Supabase gratis guarda 1 GB). Son avisos, no bloqueos. En la Mac, en un servidor propio y para el equipo no se pide nada y no se ve nada.
// Si el estado no carga, lo dice aquí mismo y el resto de Inicio sigue a la vista. Usa el aviso de siempre de Inicio (.ini-cuentas).
import { useState } from 'react';
import { Database, HardDriveDownload, TriangleAlert } from 'lucide-react';
import { ErrorDeCarga } from '../../componentes/ErrorDeCarga.jsx';
import { descripcionDelError, useEstadoNube } from '../../datos/nube.js';

const ICONO = { copia: HardDriveDownload, peso: Database };

export function AvisosNube() {
  const { fase, avisos, error, recargar } = useEstadoNube();
  const [reintentando, setReintentando] = useState(false);
  const reintentar = async () => {
    setReintentando(true);
    try {
      await recargar();
    } finally {
      setReintentando(false);
    }
  };

  if (fase === 'error') {
    const d = descripcionDelError(error);
    if (d.tipo !== 'general') {
      return (
        <div className="ini-cuentas" role="note" data-aviso-nube="error">
          <TriangleAlert size={20} aria-hidden="true" />
          <p>{d.texto}</p>
        </div>
      );
    }
    return <ErrorDeCarga que="el estado de tus copias" alReintentar={reintentar} reintentando={reintentando} variante="compacto" />;
  }
  if (fase !== 'listo' || !avisos.length) return null;
  return avisos.map((a) => {
    const Icono = ICONO[a.id];
    return (
      <div key={a.id} className="ini-cuentas" role="note" data-aviso-nube={a.id}>
        <Icono size={20} aria-hidden="true" />
        <p>
          <strong>{a.texto}</strong>
          {a.ayuda ? ` ${a.ayuda}` : ''}
        </p>
      </div>
    );
  });
}
