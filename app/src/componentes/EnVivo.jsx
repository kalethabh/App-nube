// El punto «en vivo» de la marca: un punto (lima por defecto, cian para lo que se genera) que emite ondas que se
// abren mientras algo se está produciendo. Es el único movimiento que se repite en bucle, y solo cuando `activo`;
// con «reducir movimiento» queda el punto quieto.
//   <EnVivo>3 en producción</EnVivo>   <EnVivo tono="cian" activo={false} />
import './EnVivo.css';

export function EnVivo({ tono = 'acento', activo = true, children, etiqueta, className = '' }) {
  return (
    <span className={`en-vivo en-vivo--${tono}${activo ? ' en-vivo--activo' : ''} ${className}`}>
      <span className="en-vivo__punto" role={children ? undefined : 'img'} aria-label={children ? undefined : etiqueta || (activo ? 'En vivo' : 'En pausa')}>
        <span className="en-vivo__onda" aria-hidden="true" />
        <span className="en-vivo__onda en-vivo__onda--2" aria-hidden="true" />
      </span>
      {children ? <span className="en-vivo__texto">{children}</span> : null}
    </span>
  );
}
