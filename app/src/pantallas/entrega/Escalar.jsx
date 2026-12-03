// «Escalar este video ganador» (2026-12-03): de un anuncio terminado (o hecho desde un video subido con Clonar o
// Agregar), de 1 a 5 variaciones con la misma estructura y el mismo ángulo, cambiando la persona, el lugar y el gancho
// (de las fórmulas de Más ganchos). Antes de crear muestra el costo estimado; crear no cobra: cada variación escribe su
// guion y espera tu aprobación con su costo exacto, como cualquier anuncio.
// Servidor: GET/POST /api/anuncios/:slug/escalar (lib/escalar-video.js y escalarAnuncio en lib/anuncios-nuevos.js).
import { useEffect, useState } from 'react';
import { Minus, Plus, TrendingUp } from 'lucide-react';
import { Boton, Modal, useAvisos } from '../../componentes/index.js';
import { pedirNuevo } from '../../datos/api.js';
import { dinero } from '../../datos/formato.js';
import { enlace, ir, rutas } from '../../datos/rutas.js';

const ruta = (slug) => `/api/anuncios/${encodeURIComponent(slug)}/escalar`;

export function Escalar({ slug }) {
  const [e, setE] = useState(null);
  const [abierto, setAbierto] = useState(false);
  const [cantidad, setCantidad] = useState(3);
  const [ocupado, setOcupado] = useState(false);
  const { aviso } = useAvisos();

  useEffect(() => {
    let vivo = true;
    pedirNuevo(ruta(slug))
      .then((d) => vivo && setE(d))
      .catch(() => vivo && setE(null));
    return () => {
      vivo = false;
    };
  }, [slug, abierto]);

  if (!e?.sePuede && !e?.variaciones?.length) return null;
  const maximo = e.maximo || 5;
  const costo = e.costo?.disponible ? e.costo : null;
  const textoCosto = !e.costo
    ? 'Calculando el costo…'
    : !costo
      ? 'No pude calcular el costo ahora: lo ves al aprobar el guion de cada variación.'
      : costo.dolares === 0
        ? 'Sin costo en kie.ai (en modo prueba o con tu ChatGPT)'
        : `≈ ${dinero(costo.dolares)} por variación · ${cantidad} ${cantidad === 1 ? 'variación' : 'variaciones'} ≈ ${dinero(costo.dolares * cantidad)}`;

  const crear = async () => {
    setOcupado(true);
    try {
      const r = await pedirNuevo(ruta(slug), { metodo: 'POST', cuerpo: { cuantos: cantidad } });
      aviso({ tipo: 'ok', titulo: `Tu IA está escribiendo ${r.slugs.length} ${r.slugs.length === 1 ? 'variación' : 'variaciones'}`, texto: 'Están en Mis anuncios. Cada una espera tu aprobación, con su costo, antes de producirse.' });
      setAbierto(false);
      ir(rutas.anuncios());
    } catch (x) {
      aviso({ tipo: 'error', titulo: 'No pude crear las variaciones', texto: x.message });
    } finally {
      setOcupado(false);
    }
  };

  return (
    <>
      {e.sePuede ? (
        <Boton variante="secundario" icono={TrendingUp} onClick={() => setAbierto(true)} bloque>
          Escalar este video ganador
        </Boton>
      ) : null}
      {e.variaciones?.length ? (
        <ul className="ent-escalar__hechas" aria-label="Variaciones que ya hiciste">
          <li className="t-3">Ya escalaste:</li>
          {e.variaciones.map((v, i) => (
            <li key={v}>
              <a href={enlace.anuncio(v)}>Variación {i + 1}</a>
            </li>
          ))}
        </ul>
      ) : null}
      <Modal
        abierto={abierto}
        onCerrar={() => (ocupado ? null : setAbierto(false))}
        icono={TrendingUp}
        titulo="Escalar este video ganador"
        descripcion="Más anuncios como este: la misma estructura y el mismo ángulo de venta, con otra persona, otro lugar y otro gancho."
        pie={
          <>
            <Boton variante="fantasma" onClick={() => setAbierto(false)} disabled={ocupado}>
              Cancelar
            </Boton>
            <Boton variante="primario" icono={TrendingUp} cargando={ocupado} onClick={crear}>
              {`Crear ${cantidad} ${cantidad === 1 ? 'variación' : 'variaciones'}`}
            </Boton>
          </>
        }
      >
        <div className="ent-escalar">
          <div className="ent-escalar__igual">
            <span className="t-mini t-3">Se queda igual</span>
            <p className="t-chico">
              Las tomas, sus duraciones y su orden, el ángulo de venta, el ritmo, el estilo y el cierre
              {e.desdeVideoSubido ? ', y lo que se sacó del video que subiste (no se vuelve a analizar)' : ''}.
            </p>
          </div>

          <div className="ent-escalar__cantidad">
            <span className="t-chico">
              <strong>¿Cuántas variaciones?</strong> De 1 a {maximo}
            </span>
            <div className="fila" style={{ '--hueco': 'var(--e-2)' }}>
              <Boton variante="secundario" tamano="chico" soloIcono icono={Minus} etiqueta="Una menos" onClick={() => setCantidad((n) => Math.max(1, n - 1))} disabled={cantidad <= 1 || ocupado} />
              <span className="ent-escalar__numero t-num" aria-live="polite">
                {cantidad}
              </span>
              <Boton variante="secundario" tamano="chico" soloIcono icono={Plus} etiqueta="Una más" onClick={() => setCantidad((n) => Math.min(maximo, n + 1))} disabled={cantidad >= maximo || ocupado} />
            </div>
          </div>

          <span className="ent-escalar__cada t-mini t-3">Cada una con otro gancho</span>
          <ol className="ent-escalar__lista" aria-label="Qué cambia en cada variación (cada una con otro gancho)">
            {(e.ejes || []).slice(0, cantidad).map((x, i) => (
              <li key={i}>
                <span className="ent-escalar__n t-num">{i + 1}</span>
                <span className="t-chico">
                  {x.persona} · {x.lugar}
                </span>
              </li>
            ))}
          </ol>

          <p className="ent-escalar__costo t-chico">{textoCosto}</p>
          <p className="t-mini t-3">Crear las variaciones no cobra. Tu IA escribe el guion de cada una y nada se genera hasta que lo apruebes, con su costo exacto.</p>
        </div>
      </Modal>
    </>
  );
}
