import { RotateCw, TriangleAlert } from 'lucide-react';
import { Boton } from './Boton.jsx';
import { EstadoVacio } from './EstadoVacio.jsx';

/**
 * Lo que se ve cuando algo no pudo cargar. Dice qué no cargó y deja volver a intentar.
 * Nunca se pone junto al texto de «lista vacía»: si hubo un error, se muestra esto y nada más.
 *   <ErrorDeCarga que="tus claves" alReintentar={recargar} reintentando={cargando} />
 * Estados: con reintento (el botón) y reintentando (el botón dice «Reintentando…» y no se puede tocar de nuevo).
 * Sin `alReintentar` no hay botón. Se arma con EstadoVacio y Boton: no tiene estilos propios.
 */
export function ErrorDeCarga({ que = 'esto', alReintentar, reintentando = false, variante = 'compacto', className = '' }) {
  return (
    <div role="alert" className={`error-de-carga ${className}`.trim()}>
      <EstadoVacio
        icono={TriangleAlert}
        tono="error"
        variante={variante}
        descripcion={`No pudimos cargar ${que}. Revisa tu conexión y vuelve a intentar.`}
        acciones={
          alReintentar ? (
            <Boton variante="secundario" tamano="chico" icono={RotateCw} cargando={reintentando} disabled={reintentando} onClick={alReintentar}>
              {reintentando ? 'Reintentando…' : 'Reintentar'}
            </Boton>
          ) : null
        }
      />
    </div>
  );
}
