// «Escalar este ganador» (2026-12-03). Pedido: «En un anuncio de imagen ganador, un botón que crea N variaciones con el
// mismo ángulo de venta pero cambiando modelo, escenario, pose y composición, con el bloque "Tratamiento completo x3
// $[precio]" resaltado sin exagerar. Muestra el costo antes de generar». La ventana enseña el ganador, su ángulo, el
// bloque de oferta tal como saldrá y qué cambia en cada variación (lo arma el servidor sin gastar:
// GET /api/imagen-ads/:lote/escalar). El costo se confirma otra vez antes de generar, como en «Más imágenes».
import { useEffect, useState } from 'react';
import { Minus, Plus, TrendingUp } from 'lucide-react';
import { Boton, Modal } from '../../componentes/index.js';
import { apiImagenes, costoDelLote } from '../../datos/imagenes.js';
import { dinero } from '../../datos/formato.js';

export const MAXIMO_ESCALAR = 10;

export function ModalEscalar({ lote, ganador = null, precio, ocupado = false, onCerrar, onConfirmar }) {
  const abierto = Boolean(ganador);
  const [cantidad, setCantidad] = useState(3);
  const [plan, setPlan] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    // (2026-12-04) desde la Fábrica llega con la cantidad del plan
    if (abierto) setCantidad(Math.max(1, Math.min(MAXIMO_ESCALAR, Number(ganador?.cantidad) || 3)));
  }, [abierto, ganador?.v, ganador?.cantidad]);

  useEffect(() => {
    if (!abierto || !lote) return undefined;
    let vivo = true;
    setError('');
    apiImagenes
      .planEscalar(lote, ganador.v, cantidad)
      .then((r) => vivo && setPlan(r))
      .catch((e) => vivo && (setPlan(null), setError(e?.message || 'No pude preparar las variaciones.')));
    return () => {
      vivo = false;
    };
  }, [abierto, lote, ganador?.v, cantidad]);

  const imagenes = plan?.imagenes || 0;
  const costo = imagenes ? costoDelLote(precio, imagenes) : null;
  const textoCosto = !plan ? 'Calculando…' : !costo ? 'Calculando el costo…' : costo.gratis || costo.max === 0 ? 'Sin costo por imagen (con tu ChatGPT)' : `Hasta ${dinero(costo.max)} · ${imagenes} ${imagenes === 1 ? 'imagen' : 'imágenes'}`;
  const listo = Boolean(plan && costo && plan.base === ganador?.v && plan.variaciones?.length === cantidad);

  return (
    <Modal
      abierto={abierto}
      onCerrar={() => (ocupado ? null : onCerrar())}
      icono={TrendingUp}
      titulo={`Escalar ${ganador?.v || 'este ganador'}`}
      descripcion="El mismo ángulo de venta, con otra modelo, otro escenario, otra pose y otra composición."
      pie={
        <>
          <Boton variante="fantasma" onClick={onCerrar} disabled={ocupado}>
            Cancelar
          </Boton>
          <Boton variante="primario" icono={TrendingUp} cargando={ocupado} disabled={!listo} onClick={() => onConfirmar({ v: ganador.v, cantidad, imagenes })}>
            {`Crear ${cantidad} ${cantidad === 1 ? 'variación' : 'variaciones'}`}
          </Boton>
        </>
      }
    >
      <div className="lote-escalar">
        <div className="lote-escalar__ganador">
          {ganador?.url ? <img src={ganador.url} alt={`Tu ganador ${ganador.v}`} /> : null}
          <div className="lote-escalar__datos">
            <span className="t-mini t-3">Se queda igual</span>
            {plan?.titular ? <p className="lote-escalar__titular">{plan.titular}</p> : null}
            {plan?.angulo ? <p className="t-chico t-2">Ángulo: {plan.angulo}</p> : null}
            {plan?.bloque ? (
              <div className="lote-escalar__oferta">
                <span className="t-mini t-3">Bloque de oferta</span>
                <span className="lote-escalar__bloque">{plan.bloque}</span>
              </div>
            ) : plan?.sinOferta ? (
              <p className="t-chico t-3">Este producto no tiene precio en «Lo de venta»: la oferta queda como está en el ganador (no te invento un precio).</p>
            ) : null}
          </div>
        </div>

        <div className="lote-mas__cantidad">
          <span className="t-chico">
            <strong>¿Cuántas variaciones?</strong> De 1 a {MAXIMO_ESCALAR}
          </span>
          <div className="fila" style={{ '--hueco': '6px' }}>
            <Boton variante="secundario" tamano="chico" soloIcono icono={Minus} etiqueta="Una menos" onClick={() => setCantidad((n) => Math.max(1, n - 1))} disabled={cantidad <= 1 || ocupado} />
            <span className="lote-mas__numero t-num" aria-live="polite">
              {cantidad}
            </span>
            <Boton variante="secundario" tamano="chico" soloIcono icono={Plus} etiqueta="Una más" onClick={() => setCantidad((n) => Math.min(MAXIMO_ESCALAR, n + 1))} disabled={cantidad >= MAXIMO_ESCALAR || ocupado} />
          </div>
        </div>

        {error ? <p className="t-chico lote-escalar__error">{error}</p> : null}
        {plan?.variaciones?.length ? (
          <ol className="lote-escalar__lista" aria-label="Qué cambia en cada variación">
            {plan.variaciones.map((x, i) => (
              <li key={i}>
                <span className="lote-escalar__n t-num">{i + 1}</span>
                <span className="t-chico">
                  {x.modelo} · {x.escenario} · {x.pose}
                  <span className="t-3"> · {x.composicion}</span>
                </span>
              </li>
            ))}
          </ol>
        ) : null}

        <p className="lote-mas__costo t-chico">{textoCosto}</p>
      </div>
    </Modal>
  );
}
