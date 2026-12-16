import { useCuenta,tienePermiso,enLaNube } from '../datos/cuenta.js';
import { ChevronRight, Eye } from 'lucide-react';
import { PuntoEstado } from '../componentes/Insignia.jsx';
import { Tooltip } from '../componentes/Tooltip.jsx';
import { useEnProduccion } from '../datos/produccion.js';
import { enlace } from '../datos/rutas.js';
import { BotonActualizar } from './BotonActualizar.jsx';
import { BotonTema } from './BotonTema.jsx';
import { MenuCuenta } from './MenuCuenta.jsx';
import { AvisoCoordinadora } from './AvisoCoordinadora.jsx';
import { SaludPlataformas } from './SaludPlataformas.jsx';

/**
 * Barra de arriba (fase 3, 2026-12-02): migas a la izquierda; a la derecha UN solo foco, el punto «en vivo» de lo que
 * se está produciendo (con lo que te necesita en la misma píldora), y después, en silencio, la salud de las plataformas,
 * la coordinadora, el tema, Actualizar y tu cuenta. La píldora cuenta lo mismo que el menú (src/datos/produccion.js):
 * las carpetas viejas sin terminar no son "en producción". Si no hay nada andando ni nada que te necesite, no sale.
 */
export function BarraArriba({ migas = [], sinCoordinadora = false }) {
  const cuenta=useCuenta();
  const p = useEnProduccion({habilitado:tienePermiso(cuenta,'videos','anuncios','tablero')});
  // lo que te necesita (saldo, un error o un guion para aprobar) se ve desde cualquier pantalla
  const teNecesitan = p.necesitan.length + (p.guiones || []).length;
  const textoNecesita = `${teNecesitan} te ${teNecesitan === 1 ? 'necesita' : 'necesitan'}`;
  const textoVivo = `${p.cantidad} en producción`;
  const pildora = p.cantidad || teNecesitan ? (
    <a
      href={enlace.enMarcha()}
      className={`barra__vivo${teNecesitan ? ' barra__vivo--necesita' : ''}`}
      aria-label={[p.cantidad ? textoVivo : null, teNecesitan ? textoNecesita : null, 'ver en Mis anuncios'].filter(Boolean).join(', ')}
    >
      {p.cantidad ? (
        <span className="barra__vivo-parte">
          <PuntoEstado tono="vivo" latido />
          <span className="t-num">{p.cantidad}</span>
          <span className="barra__vivo-texto">en producción</span>
          {p.esEjemplo ? <Eye size={13} strokeWidth={2.2} className="barra__produccion-ejemplo" aria-hidden="true" /> : null}
        </span>
      ) : null}
      {teNecesitan ? (
        <span className="barra__vivo-parte barra__vivo-parte--necesita">
          <PuntoEstado tono="error" />
          <span className="t-num">{teNecesitan}</span>
          <span className="barra__vivo-texto">te {teNecesitan === 1 ? 'necesita' : 'necesitan'}</span>
        </span>
      ) : null}
    </a>
  ) : null;

  return (
    <header className="barra">
      <nav className="migas" aria-label="Estás en">
        {migas.map((m, i) => {
          const ultima = i === migas.length - 1;
          return (
            <span key={`${m.texto}-${i}`} className="migas__paso">
              {i > 0 ? <ChevronRight size={14} strokeWidth={2} className="migas__separador" aria-hidden="true" /> : null}
              {m.href && !ultima ? (
                <a href={m.href} className="migas__enlace">
                  {m.texto}
                </a>
              ) : (
                <span className={ultima ? 'migas__actual' : undefined} aria-current={ultima ? 'page' : undefined}>
                  {m.texto}
                </span>
              )}
            </span>
          );
        })}
      </nav>

      <div className="barra__acciones">
        {pildora && p.esEjemplo ? (
          <Tooltip texto="Vista previa del diseño: estos dos anuncios de ejemplo avanzan solos para mostrar cómo se verá." lado="abajo">
            {pildora}
          </Tooltip>
        ) : (
          pildora
        )}
        <div className="barra__silencio">
          <SaludPlataformas />
          {/* la coordinadora vive en la barra (antes flotaba abajo a la derecha y tapaba botones); en la oficina ya está su chat */}
          {tienePermiso(cuenta) && !sinCoordinadora ? <AvisoCoordinadora /> : null}
          <BotonTema />
          {/* en la nube no hay botón: Kads se actualiza sola cuando se fusiona un cambio en main (D-075) */}
          {tienePermiso(cuenta) && !enLaNube(cuenta)?<BotonActualizar />:null}
          {/* (2026-11-29a) tu cuenta, siempre a la vista: perfil, Ajustes, Saldo y costos, administrador y cerrar sesión */}
          <MenuCuenta />
        </div>
      </div>
    </header>
  );
}
