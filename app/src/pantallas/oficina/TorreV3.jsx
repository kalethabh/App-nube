// (2026-12-04) LA OFICINA V3: la torre en Three.js aprobada por Kaleth (paquete de ChatGPT) dentro de la pantalla Oficina.
// Reemplaza a la torre dibujada (#317) con las mismas entradas: lee GET /api/oficina (aEscena) y los paneles de la derecha
// (departamento con su cadena, agente con su hoja, chat de Valentina con el «Dale») siguen siendo los de siempre.
// La escena vive en torre3d/escena.js; aquí solo se conecta con React: qué se ve, qué se eligió y las etiquetas de piso.
import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, ChevronDown, ChevronUp, Maximize2, Minus, Plus } from 'lucide-react';
import { aEscena } from './torre/datos.js';
import './torre.css';
import './torre3d.css';

// los pisos de abajo arriba (los mismos de torre3d/escena.js, que se carga aparte para no pesar en el resto de la app)
const PISOS = ['lobby', 'video', 'imagen', 'investigacion', 'landing', 'whatsapp', 'analisis', 'coordinacion'];
const TRABAJA = (a) => a.estado === 'trabajando' || a.estado === 'revisando';

export function TorreV3({ datos, tema, depElegido, elegido, onDepartamento, onAgente, onTorre, desplazar = 0, arriba = 120 }) {
  const caja = useRef(null);
  const etiquetas = useRef(null);
  const escena = useRef(null);
  const [lista, setLista] = useState(false);
  const [falla, setFalla] = useState(null);
  const [encima, setEncima] = useState(null);
  const [lobby, setLobby] = useState(false);
  const modelo = useMemo(() => (datos?.agentes ? aEscena(datos) : null), [datos]);
  const pisoDe = (id) => modelo?.pisos.find((p) => p.id === id) || null;
  const nombreDe = (id) => (datos?.agentes || []).find((a) => a.id === id)?.nombre || id;

  // las funciones que llama la escena cambian con cada render: se leen por ref
  const llamar = useRef({});
  llamar.current = {
    elegir: (t) => {
      if (t.tipo === 'agente') onAgente(t.id);
      else if (t.id === 'lobby') {
        onTorre();
        setLobby(true);
      } else onDepartamento(t.id);
    },
  };

  // montar la escena una vez (con los nombres de la app); se libera al salir
  useEffect(() => {
    let viva = true;
    let creada = null;
    import('./torre3d/escena.js')
      .then(({ crearEscena }) =>
        crearEscena(caja.current, {
          dia: tema === 'claro',
          etiquetas: etiquetas.current,
          modelo,
          alElegir: (t) => llamar.current.elegir(t),
          alPasar: setEncima,
          alPerder: () => setFalla('La vista 3D perdió la conexión con el navegador. Vuelve a abrir la Oficina.'),
        }),
      )
      .then((e) => {
        if (!viva) return e.destruir();
        creada = e;
        escena.current = e;
        window.__oficinaV3 = e; // para las pruebas
        return setLista(true);
      })
      .catch((err) => {
        console.error('Oficina 3D', err);
        if (viva) setFalla('No se pudo abrir la vista 3D en este navegador.');
      });
    return () => {
      viva = false;
      creada?.destruir();
      escena.current = null;
      if (window.__oficinaV3 === creada) delete window.__oficinaV3;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (lista && modelo) escena.current?.datos(modelo);
  }, [lista, modelo]);
  useEffect(() => {
    if (lista) escena.current?.dia(tema === 'claro');
  }, [lista, tema]);
  const movil = typeof window !== 'undefined' && window.innerWidth < 900;
  useEffect(() => {
    if (lista) escena.current?.margen({ derecha: movil ? 0 : desplazar * 2, arriba: movil ? 0 : arriba, abajo: movil ? 0 : 60 });
  }, [lista, desplazar, arriba, movil]);

  // lo que se ve sigue a lo elegido en los paneles
  const depDelAgente = elegido ? (datos?.agentes || []).find((a) => a.id === elegido)?.dep || 'coordinacion' : null;
  const visto = depElegido || depDelAgente || (lobby ? 'lobby' : null);
  useEffect(() => {
    if (depElegido || elegido) setLobby(false);
  }, [depElegido, elegido]);
  useEffect(() => {
    const e = escena.current;
    if (!lista || !e) return;
    if (elegido) e.agente(elegido, depDelAgente);
    else e.ver(visto || 'torre');
  }, [lista, visto, elegido, depDelAgente]);

  const volver = () => {
    setLobby(false);
    onTorre();
    escena.current?.ver('torre');
  };
  const mover = (d) => {
    const i = PISOS.indexOf(visto);
    const sig = PISOS[Math.max(0, Math.min(PISOS.length - 1, i + d))];
    if (sig === visto) return;
    if (sig === 'lobby') {
      onTorre();
      setLobby(true);
    } else onDepartamento(sig);
  };
  useEffect(() => {
    const tecla = (e) => {
      if (e.target.closest?.('input, textarea, [contenteditable]')) return;
      if (e.key === 'Escape' && visto) volver();
    };
    window.addEventListener('keydown', tecla);
    return () => window.removeEventListener('keydown', tecla);
  });

  const p = visto && visto !== 'lobby' ? pisoDe(visto) : null;
  const enMarcha = p ? p.agentes.filter(TRABAJA) : [];
  const nec = p ? p.necesita.length + (p.falla ? 1 : 0) : 0;

  return (
    <div
      className={`of-torre of-t3${visto ? ' of-t3--dentro' : ''}`}
      data-tema-torre={tema === 'claro' ? 'claro' : 'oscuro'}
      style={{ '--of-alto-hud': `${movil ? 0 : arriba}px`, '--of-lado': `${movil ? 0 : desplazar * 2}px` }}
    >
      <div ref={caja} className="of-t3__escena" data-vista={visto || 'torre'} />

      {/* las etiquetas de piso: la escena las acomoda junto a cada piso en cada cuadro */}
      <div ref={etiquetas} className="of-t3__etiquetas" aria-hidden={visto ? 'true' : undefined}>
        {modelo
          ? [...PISOS].reverse().map((id) => {
              if (id === 'lobby')
                return (
                  <button key={id} type="button" data-piso={id} className="of-torre__et" onClick={() => llamar.current.elegir({ tipo: 'piso', id })}>
                    <span className="of-torre__et-n">P0</span>
                    <span className="of-torre__et-nom">Lobby</span>
                    <span className="of-torre__et-c">Entran tus encargos</span>
                  </button>
                );
              const pp = pisoDe(id);
              if (!pp) return null;
              const k = pp.contadores;
              const alerta = pp.necesita.length || pp.falla;
              const conPct = pp.agentes.find((a) => TRABAJA(a) && a.pct != null);
              return (
                <button
                  key={id}
                  type="button"
                  data-piso={id}
                  className={`of-torre__et${alerta ? ' alerta' : ''}${k.trabajando ? ' activo' : ''}${encima?.tipo === 'piso' && encima.id === id ? ' encima' : ''}`}
                  style={{ '--tono': pp.tono }}
                  onClick={() => onDepartamento(id)}
                  aria-label={`Piso ${pp.n}, ${pp.nombre}: ${k.trabajando} trabajando, ${k.espera} en espera, ${k.listos} listos${alerta ? ', te necesita' : ''}`}
                >
                  <span className="of-torre__et-n">P{pp.n}</span>
                  <span className="of-torre__et-nom">{pp.nombre}</span>
                  <span className="of-torre__et-c">
                    {pp.pronto ? (
                      'Próximamente'
                    ) : (
                      <>
                        {k.trabajando ? <span className="of-torre__vivo" /> : '●'} {k.trabajando} · ◷ {k.espera} · ✓ {k.listos}
                      </>
                    )}
                  </span>
                  {alerta ? <span className="of-torre__et-alerta">Te necesita</span> : null}
                  {conPct ? (
                    <i>
                      <u style={{ width: `${conPct.pct}%` }} />
                    </i>
                  ) : null}
                </button>
              );
            })
          : null}
      </div>

      {encima ? (
        <div className="of-t3__encima" style={{ left: encima.x + 14, top: encima.y - 34 }}>
          {encima.tipo === 'agente' ? `${nombreDe(encima.id)} · ${(datos?.agentes || []).find((a) => a.id === encima.id)?.rol || ''}` : encima.id === 'lobby' ? 'Lobby' : pisoDe(encima.id)?.nombre}
        </div>
      ) : null}

      {/* dentro de un piso: dónde estás y cómo moverte */}
      {visto ? (
        <>
          <div className="of-torre__estado of-t3__estado">
            {enMarcha.length ? <span className="of-torre__vivo" /> : <span className={`of-torre__punto p-${nec ? 'necesita' : 'libre'}`} />}
            {visto === 'lobby' ? 'Lobby · recepción' : `${p?.nombre || ''} · ${enMarcha.length ? `${enMarcha.length} trabajando` : nec ? 'te necesita' : 'quieto'}`}
          </div>
          <div className="of-torre__nav of-t3__nav">
            <button type="button" onClick={volver} title="Volver a la torre (Esc)">
              <ArrowLeft size={14} aria-hidden="true" /> Torre
            </button>
            <button type="button" onClick={() => mover(1)} disabled={visto === 'coordinacion'} aria-label="Piso de arriba" title="Piso de arriba">
              <ChevronUp size={15} aria-hidden="true" />
            </button>
            <button type="button" onClick={() => mover(-1)} disabled={visto === 'lobby'} aria-label="Piso de abajo" title="Piso de abajo">
              <ChevronDown size={15} aria-hidden="true" />
            </button>
          </div>
        </>
      ) : null}
      <div className="of-torre__nav of-t3__zoom">
        <button type="button" onClick={() => escena.current?.acercar(0.82)} aria-label="Acercar" title="Acercar">
          <Plus size={14} aria-hidden="true" />
        </button>
        <button type="button" onClick={() => escena.current?.acercar(1.22)} aria-label="Alejar" title="Alejar">
          <Minus size={14} aria-hidden="true" />
        </button>
        <button type="button" onClick={() => escena.current?.encuadrar()} aria-label="Encuadrar" title="Encuadrar">
          <Maximize2 size={13} aria-hidden="true" />
        </button>
      </div>
      {!lista && !falla ? <div className="of-t3__cargando">Abriendo la torre…</div> : null}
      {falla ? <div className="of-t3__cargando of-t3__cargando--falla">{falla}</div> : null}
    </div>
  );
}
