// (2026-12-03) LA OFICINA EN TORRE CON ARTE: el edificio dibujado (kie.ai, gastos aprobados por Kaleth) con una capa viva
// encima que lee lo mismo que la Oficina 3D (GET /api/oficina, que ya trae la pantalla): cada piso es un departamento,
// late en rojo si te necesita y respira en lima si trabaja; los encargos nuevos suben por el ascensor como una cápsula
// lima. Al tocar un piso se entra en él: el dibujo del piso por dentro (y su bucle de video mientras trabaja) con la
// etiqueta de cada agente sobre su persona. Los paneles de la derecha (departamento, agente, chat) son los de siempre.
// El original está en diseno/herramientas/torre-arte/ (la página de muestra); las medidas, en torre/geometria.js.
import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, ChevronDown, ChevronUp } from 'lucide-react';
import { aEscena } from './torre/datos.js';
import { ASPECTO, ORDEN_ARTE, PISOS_ARTE, RUTA, X_ASCENSOR, pisoEnTorre } from './torre/geometria.js';
import './torre.css';

const TRABAJA = (a) => a.estado === 'trabajando' || a.estado === 'revisando';
const SUBIR = ['lobby', 'video', 'imagen', 'investigacion', 'landing', 'whatsapp', 'analisis', 'coordinacion'];

/** El tamaño del contenedor (para encajar el dibujo 16:9). */
function useTamano(ref) {
  const [t, setT] = useState({ w: 0, h: 0 });
  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    const ro = new ResizeObserver(([e]) => setT({ w: e.contentRect.width, h: e.contentRect.height }));
    ro.observe(el);
    return () => ro.disconnect();
  }, [ref]);
  return t;
}

export function Torre({ datos, tema, depElegido, elegido, onDepartamento, onAgente, onTorre, desplazar = 0, arriba: arribaHud = 120 }) {
  const caja = useRef(null);
  const { w: W, h: H } = useTamano(caja);
  const modelo = useMemo(() => (datos?.agentes ? aEscena(datos) : null), [datos]);
  const pisoDe = (id) => modelo?.pisos.find((p) => p.id === id) || null;
  const [lobby, setLobby] = useState(false);
  const [hover, setHover] = useState(null);

  // el piso que se ve por dentro: el departamento elegido, o el del agente elegido, o el lobby
  const depDelAgente = elegido ? (datos?.agentes || []).find((a) => a.id === elegido)?.dep || 'coordinacion' : null;
  const visto = depElegido && PISOS_ARTE[depElegido] ? depElegido : depDelAgente && PISOS_ARTE[depDelAgente] ? depDelAgente : lobby ? 'lobby' : null;
  useEffect(() => {
    if (depElegido || elegido) setLobby(false);
  }, [depElegido, elegido]);

  // cápsulas: cuando un agente empieza a trabajar, su encargo sube del lobby a su piso (no la primera vez que carga)
  const antes = useRef(null);
  const [capsulas, setCapsulas] = useState([]);
  const [destellos, setDestellos] = useState({});
  useEffect(() => {
    if (!modelo) return;
    const activos = new Set(modelo.pisos.flatMap((p) => p.agentes.filter(TRABAJA).map((a) => `${p.id}:${a.id}`)));
    if (antes.current) {
      const llegan = [...new Set([...activos].filter((k) => !antes.current.has(k)).map((k) => k.split(':')[0]))];
      if (llegan.length) setCapsulas((l) => [...l, ...llegan.map((a, i) => ({ a, n: `${Date.now()}-${a}`, retraso: i * 1.2 }))].slice(-6));
    }
    antes.current = activos;
  }, [modelo]);
  const llego = (c) => {
    setCapsulas((l) => l.filter((x) => x.n !== c.n));
    setDestellos((d) => ({ ...d, [c.a]: Date.now() }));
  };
  const enCamino = capsulas.length;

  // la torre entera cabe entre la barra de arriba y las vistas de abajo, a la izquierda de los paneles de la derecha y,
  // si hay sitio, a la derecha de «En vivo» (abajo a la izquierda). Detrás, el mismo dibujo difuminado llena el fondo.
  const movil = W < 900;
  const libre = Math.max(200, W - desplazar * 2);
  const arribaT = movil ? 10 : arribaHud;
  const abajoT = movil ? 10 : 66;
  const ETIQUETA = movil ? 120 : 222; // ancho de la etiqueta de piso, a la derecha del ascensor
  let th = Math.max(200, (H - arribaT - abajoT) / 0.79);
  let tw = th * ASPECTO;
  const ancho = () => (0.706 - 0.325) * tw + ETIQUETA;
  if (ancho() > libre - 24) {
    tw = (libre - 24 - ETIQUETA) / (0.706 - 0.325);
    th = tw / ASPECTO;
  }
  const izqContenido = Math.min(Math.max((libre - ancho()) / 2, movil ? 0 : 360), libre - ancho() - 12);
  const torre = { w: tw, h: th, x: izqContenido - 0.325 * tw, y: arribaT + (H - arribaT - abajoT - 0.79 * th) / 2 - 0.115 * th };
  // el piso por dentro: entero, debajo de la barra de arriba y al lado del panel
  const arriba = movil ? 56 : arribaHud + 4;
  const abajo = movil ? 12 : 70;
  const pw = Math.min(libre - 28, (H - arriba - abajo) * ASPECTO);
  const piso = { w: pw, h: pw / ASPECTO, x: (libre - pw) / 2, y: arriba + (H - arriba - abajo - pw / ASPECTO) / 2 };
  const px = (b) => ({ left: `${b.x}px`, top: `${b.y}px`, width: `${b.w}px`, height: `${b.h}px` });

  const p = visto && visto !== 'lobby' ? pisoDe(visto) : null;
  const arte = visto ? PISOS_ARTE[visto] : null;
  const enMarcha = p ? p.agentes.filter(TRABAJA) : [];
  const moverse = visto === 'lobby' ? enCamino > 0 : enMarcha.length > 0;
  const video = useRef(null);
  useEffect(() => {
    const v = video.current;
    if (!v) return;
    if (moverse && !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) v.play().catch(() => {});
    else v.pause();
  }, [moverse, visto]);

  const abrir = (id) => {
    if (id === 'lobby') {
      onTorre();
      setLobby(true);
    } else onDepartamento(id);
  };
  const mover = (d) => {
    const i = SUBIR.indexOf(visto);
    const sig = SUBIR[Math.max(0, Math.min(SUBIR.length - 1, i + d))];
    if (sig !== visto) abrir(sig);
  };
  const volver = () => {
    setLobby(false);
    onTorre();
  };
  useEffect(() => {
    const tecla = (e) => {
      if (e.target.closest?.('input, textarea, [contenteditable]')) return;
      if (e.key === 'Escape' && visto) volver();
    };
    window.addEventListener('keydown', tecla);
    return () => window.removeEventListener('keydown', tecla);
  });

  if (!modelo) return null;
  return (
    <div ref={caja} className={`of-torre${visto ? ' of-torre--dentro' : ''}`} data-tema-torre={tema === 'claro' ? 'claro' : 'oscuro'}>
      <img className="of-torre__fondo" src={`${RUTA}${tema === 'claro' ? 'torre-dia' : 'torre-noche'}.webp`} alt="" draggable="false" aria-hidden="true" />
      {/* la torre entera */}
      <div className="of-torre__torre" style={px(torre)} aria-hidden={visto ? 'true' : undefined}>
        <img className="of-torre__arte" src={`${RUTA}${tema === 'claro' ? 'torre-dia' : 'torre-noche'}.webp`} alt="" draggable="false" />
        <svg className="of-torre__contornos" viewBox="0 0 1600 900" preserveAspectRatio="none">
          {ORDEN_ARTE.map((id) => {
            const g = pisoEnTorre(id);
            const pp = pisoDe(id);
            const alerta = pp && (pp.necesita.length || pp.falla);
            const flash = destellos[id] && Date.now() - destellos[id] < 1600;
            const cls = alerta ? 'alerta' : flash ? 'llega' : pp && pp.agentes.some(TRABAJA) ? 'trabaja' : '';
            return (
              <polygon
                key={`${id}-${destellos[id] || 0}`}
                className={`${cls}${hover === id ? ' encima' : ''}`}
                points={g.pts.map(([x, y]) => `${x * 1600},${y * 900}`).join(' ')}
                onClick={() => abrir(id)}
                onPointerEnter={() => setHover(id)}
                onPointerLeave={() => setHover(null)}
              >
                <title>{id === 'lobby' ? 'Lobby' : pp?.nombre}</title>
              </polygon>
            );
          })}
        </svg>
        <div className="of-torre__capsulas">
          {capsulas.map((c) => (
            <span
              key={c.n}
              className="of-torre__capsula"
              style={{ left: `${X_ASCENSOR * 100}%`, '--y0': `${pisoEnTorre('lobby').yAscensor * 100}%`, '--y1': `${pisoEnTorre(c.a).yAscensor * 100}%`, '--dur': `${0.9 + Math.abs(pisoEnTorre(c.a).yAscensor - pisoEnTorre('lobby').yAscensor) * 4.2}s`, animationDelay: `${c.retraso}s` }}
              onAnimationEnd={() => llego(c)}
            />
          ))}
        </div>
        <div className="of-torre__etiquetas">
          {ORDEN_ARTE.map((id) => {
            const g = pisoEnTorre(id);
            if (id === 'lobby')
              return (
                <button key={id} type="button" className={`of-torre__et${hover === id ? ' encima' : ''}`} style={{ '--y': g.yEtiqueta }} onClick={() => abrir(id)} onPointerEnter={() => setHover(id)} onPointerLeave={() => setHover(null)}>
                  <span className="of-torre__et-n">P0</span>
                  <span className="of-torre__et-nom">Lobby</span>
                  <span className="of-torre__et-c">{enCamino ? `${enCamino} en camino` : 'Entran tus encargos'}</span>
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
                className={`of-torre__et${alerta ? ' alerta' : ''}${k.trabajando ? ' activo' : ''}${hover === id ? ' encima' : ''}`}
                style={{ '--y': g.yEtiqueta, '--tono': pp.tono }}
                onClick={() => abrir(id)}
                onPointerEnter={() => setHover(id)}
                onPointerLeave={() => setHover(null)}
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
          })}
        </div>
      </div>

      {/* el piso por dentro */}
      {visto && arte ? (
        <div className={`of-torre__piso${moverse && arte.bucle.length ? ' trabajando' : ''}`} style={{ ...px(piso), '--mascara': `url(${arte.mascara})` }} key={visto}>
          <img className="of-torre__arte" src={arte.imagen} alt={visto === 'lobby' ? 'El lobby de la torre' : `El piso de ${p?.nombre} por dentro`} draggable="false" />
          {arte.bucle.length ? (
            <video ref={video} muted loop playsInline preload="auto" aria-hidden="true">
              {arte.bucle.map((s) => (
                <source key={s} src={s} type={`video/${s.endsWith('.webm') ? 'webm' : 'mp4'}`} />
              ))}
            </video>
          ) : null}
          <div className="of-torre__puestos">
            {p
              ? p.agentes.map((a) => {
                  const pos = arte.puestos[a.id];
                  if (!pos) return null;
                  const trabaja = TRABAJA(a);
                  const nec = a.estado === 'necesita' || a.estado === 'error';
                  const det = trabaja ? a.tarea?.detalle || a.tarea?.titulo : nec ? (a.necesita[0] ? 'Te necesita' : 'Se frenó') : { libre: a.hechos ? `✓ ${a.hechos} listos` : 'Libre', esperando: 'Esperando su turno', pronto: 'Próximamente' }[a.estado] || a.estado;
                  const sel = elegido === a.id ? ' sel' : '';
                  const comun = { type: 'button', onClick: () => onAgente(a.id), title: `${a.nombre} · ${a.paso}: ${det}` };
                  const url = trabaja ? a.tarea?.vista?.url : null;
                  // los monitores del dibujo están de espaldas: la miniatura de lo que hace va en una etiqueta encima de su cabeza
                  if (url)
                    return (
                      <button key={a.id} {...comun} className={`of-torre__pu flota trabaja${sel}`} style={{ left: `${pos[0] * 100}%`, top: `${(pos[1] - 0.075) * 100}%` }}>
                        <img src={url} alt="" />
                        <span className="of-torre__pu-t">
                          <b>{a.nombre}</b>
                          <small>
                            <span className="of-torre__vivo" />
                            {det}
                            {a.pct != null ? ` · ${a.pct}%` : ''}
                          </small>
                          <i>
                            <u style={{ width: `${a.pct ?? 50}%` }} />
                          </i>
                        </span>
                      </button>
                    );
                  return (
                    <button key={a.id} {...comun} className={`of-torre__pu${trabaja ? ' trabaja' : ''}${nec ? ' nec' : ''}${sel}`} style={{ left: `${pos[0] * 100}%`, top: `${pos[1] * 100}%` }}>
                      {trabaja ? <span className="of-torre__vivo" /> : <span className={`of-torre__punto p-${a.estado}`} />}
                      <b>{a.nombre}</b>
                      {trabaja && a.pct != null ? <small className="pct">{a.pct}%</small> : nec ? <small>Te necesita</small> : null}
                    </button>
                  );
                })
              : null}
          </div>
          <div className="of-torre__estado">
            {moverse ? <span className="of-torre__vivo" /> : <span className="of-torre__punto p-libre" />}
            {visto === 'lobby' ? (enCamino ? `${enCamino} ${enCamino === 1 ? 'encargo' : 'encargos'} en camino` : 'Quieto · sin encargos en camino') : moverse ? `Trabajando · ${enMarcha.length} en marcha` : 'Quieto · sin encargos en marcha'}
          </div>
          <div className="of-torre__nav">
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
        </div>
      ) : null}
    </div>
  );
}
