// #/sep — S.E.P (2026-11-20k): tus anuncios de Meta que más venden, en tarjetas, con sus métricas y lo que el sistema
// S.E.P sugiere para cada uno. Desde el 2026-12-04 decide con el método de Juan Diego (metodo.jsx: subir presupuesto,
// renovar, revisar la oferta, bajar 50 %, apagar, esperando lectura, sostener; por conjunto y campaña, con «Lo apliqué»)
// y las reglas del 2026-12-02 (escalar duplicando, variar, sostener, pausar, probando) quedan como «Modo anterior» en
// la pestaña Ajustes (ajustes.jsx). Arriba, las cifras del rango y dos gráficas (compras por día; ingresos y gasto
// por día). Servidor: GET /api/sep/cuentas, /api/sep/informe, /api/sep/imagen/:id (lib/sep.js). Solo lee tu cuenta.
//
// Gráficas (guía dataviz): una sola escala por gráfica (nunca doble eje: las compras van aparte de los dólares),
// marcas finas con extremos redondeados, leyenda con dos series, tooltip al pasar, y la tabla como alternativa.
// Colores validados (validate_palette.js): ingresos/compras #65a30d, gasto #2563eb (claro) / #3b82f6 (oscuro).
import { lazy, Suspense, useEffect, useMemo, useState } from 'react';
import { ArrowUpRight, Bot, ImagePlus, LayoutGrid, Megaphone, RefreshCw, Rocket, Settings, SlidersHorizontal, Table2, Target } from 'lucide-react';
import { Boton, CabeceraPagina, Esqueleto, EstadoVacio, Pestanas } from '../../componentes/index.js';

const SepPlan = lazy(() => import('./plan.jsx'));
const SepCopiloto = lazy(() => import('./copiloto.jsx'));
const SepAjustes = lazy(() => import('./ajustes.jsx'));
const MetodoJD = lazy(() => import('./metodo.jsx'));
import { pedirNuevo, useDatos } from '../../datos/api.js';
import { enlace } from '../../datos/rutas.js';
import { fechaRelativa } from '../../datos/formato.js';
import { DECISION, ORDEN_ANTERIOR, ORDEN_JD } from './decisiones.js';
import './sep.css';

const RANGOS = [['7d', '7 días'], ['14d', '14 días'], ['30d', '30 días'], ['90d', '90 días']];
const PREF = 'sep:preferencias';
const leerPref = () => {
  try {
    return JSON.parse(localStorage.getItem(PREF) || '{}');
  } catch {
    return {};
  }
};
const guardarPref = (p) => {
  try {
    localStorage.setItem(PREF, JSON.stringify(p));
  } catch {
    /* sin almacenamiento */
  }
};

const fmt = (moneda) => {
  const m = new Intl.NumberFormat('es-CO', { style: 'currency', currency: moneda || 'USD', maximumFractionDigits: 2 });
  const corto = new Intl.NumberFormat('es-CO', { style: 'currency', currency: moneda || 'USD', notation: 'compact', maximumFractionDigits: 1 });
  return { dinero: (n) => (n === null || n === undefined ? '—' : m.format(n)), corto: (n) => corto.format(n || 0) };
};
const entero = (n) => new Intl.NumberFormat('es').format(Math.round(n || 0));
const dia = (f) => new Date(`${f}T12:00:00`).toLocaleDateString('es', { day: 'numeric', month: 'short' });

// ---------------------------------------------------------------- gráficas (SVG a mano)

function useTooltip() {
  const [t, setT] = useState(null);
  return [t, setT];
}

/** Compras por día: barras finas, una serie. */
function Barras({ serie, campo, titulo, formato }) {
  const [tip, setTip] = useTooltip();
  const W = 640;
  const H = 200;
  const pad = { l: 34, r: 8, t: 10, b: 26 };
  const max = Math.max(1, ...serie.map((d) => d[campo]));
  const n = serie.length || 1;
  const paso = (W - pad.l - pad.r) / n;
  const ancho = Math.max(2, Math.min(18, paso - 2));
  const y = (v) => pad.t + (H - pad.t - pad.b) * (1 - v / max);
  const marcas = [0, Math.round(max / 2), max];
  const cadaEtiqueta = Math.ceil(n / 6);
  return (
    <figure className="sep-graf">
      <figcaption className="sep-graf__titulo">{titulo}</figcaption>
      <div className="sep-graf__caja" onMouseLeave={() => setTip(null)}>
        <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={titulo}>
          {marcas.map((m) => (
            <g key={m}>
              <line className="sep-graf__grilla" x1={pad.l} x2={W - pad.r} y1={y(m)} y2={y(m)} />
              <text className="sep-graf__eje" x={pad.l - 6} y={y(m) + 4} textAnchor="end">{formato(m)}</text>
            </g>
          ))}
          {serie.map((d, i) => {
            const x = pad.l + i * paso + (paso - ancho) / 2;
            const alto = Math.max(d[campo] ? 2 : 0, H - pad.b - y(d[campo]));
            return (
              <g key={d.fecha}>
                <rect className="sep-graf__hit" x={pad.l + i * paso} y={pad.t} width={paso} height={H - pad.t - pad.b} onMouseEnter={() => setTip({ x: ((pad.l + i * paso + paso / 2) / W) * 100, d })} />
                <path className={`sep-graf__barra${tip?.d === d ? ' sep-graf__barra--sobre' : ''}`} d={barraRedonda(x, H - pad.b - alto, ancho, alto, Math.min(4, ancho / 2))} />
                {i % cadaEtiqueta === 0 ? <text className="sep-graf__eje" x={x + ancho / 2} y={H - 8} textAnchor="middle">{dia(d.fecha)}</text> : null}
              </g>
            );
          })}
        </svg>
        {tip ? (
          <div className="sep-graf__tip" style={{ left: `${tip.x}%` }}>
            <strong>{dia(tip.d.fecha)}</strong>
            <span>{formato(tip.d[campo])} {campo === 'compras' ? (tip.d[campo] === 1 ? 'compra' : 'compras') : ''}</span>
          </div>
        ) : null}
      </div>
    </figure>
  );
}
/** Una barra con las esquinas de arriba redondeadas y la base recta (apoyada en el eje). */
function barraRedonda(x, y, w, h, r) {
  if (h <= 0) return '';
  const rr = Math.min(r, h);
  return `M${x},${y + h}V${y + rr}Q${x},${y} ${x + rr},${y}H${x + w - rr}Q${x + w},${y} ${x + w},${y + rr}V${y + h}Z`;
}

/** Ingresos y gasto por día: dos líneas en la MISMA escala (dinero), leyenda y cruz al pasar. */
function Lineas({ serie, f }) {
  const [tip, setTip] = useTooltip();
  const W = 640;
  const H = 200;
  const pad = { l: 46, r: 10, t: 10, b: 26 };
  const max = Math.max(1, ...serie.flatMap((d) => [d.ingresos, d.gasto]));
  const n = serie.length;
  const x = (i) => pad.l + (n <= 1 ? 0 : (i / (n - 1)) * (W - pad.l - pad.r));
  const y = (v) => pad.t + (H - pad.t - pad.b) * (1 - v / max);
  const linea = (k) => serie.map((d, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(d[k]).toFixed(1)}`).join('');
  const cadaEtiqueta = Math.ceil(n / 6);
  return (
    <figure className="sep-graf">
      <figcaption className="sep-graf__titulo">
        Ingresos y gasto por día
        <span className="sep-leyenda">
          <i className="sep-leyenda__ingresos" /> Ingresos <i className="sep-leyenda__gasto" /> Gasto
        </span>
      </figcaption>
      <div
        className="sep-graf__caja"
        onMouseLeave={() => setTip(null)}
        onMouseMove={(e) => {
          const r = e.currentTarget.getBoundingClientRect();
          const px = ((e.clientX - r.left) / r.width) * W;
          const i = Math.max(0, Math.min(n - 1, Math.round(((px - pad.l) / (W - pad.l - pad.r)) * (n - 1))));
          if (serie[i]) setTip({ i, d: serie[i] });
        }}
      >
        <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Ingresos y gasto por día">
          {[0, max / 2, max].map((m) => (
            <g key={m}>
              <line className="sep-graf__grilla" x1={pad.l} x2={W - pad.r} y1={y(m)} y2={y(m)} />
              <text className="sep-graf__eje" x={pad.l - 6} y={y(m) + 4} textAnchor="end">{f.corto(m)}</text>
            </g>
          ))}
          {serie.map((d, i) => (i % cadaEtiqueta === 0 ? <text key={d.fecha} className="sep-graf__eje" x={x(i)} y={H - 8} textAnchor="middle">{dia(d.fecha)}</text> : null))}
          <path className="sep-graf__linea sep-graf__linea--gasto" d={linea('gasto')} />
          <path className="sep-graf__linea sep-graf__linea--ingresos" d={linea('ingresos')} />
          {tip ? (
            <g>
              <line className="sep-graf__cruz" x1={x(tip.i)} x2={x(tip.i)} y1={pad.t} y2={H - pad.b} />
              <circle className="sep-graf__punto sep-graf__punto--gasto" cx={x(tip.i)} cy={y(tip.d.gasto)} r="4.5" />
              <circle className="sep-graf__punto sep-graf__punto--ingresos" cx={x(tip.i)} cy={y(tip.d.ingresos)} r="4.5" />
            </g>
          ) : null}
        </svg>
        {tip ? (
          <div className="sep-graf__tip" style={{ left: `${(x(tip.i) / W) * 100}%` }}>
            <strong>{dia(tip.d.fecha)}</strong>
            <span><i className="sep-leyenda__ingresos" /> {f.dinero(tip.d.ingresos)}</span>
            <span><i className="sep-leyenda__gasto" /> {f.dinero(tip.d.gasto)}</span>
            <span>ROAS {tip.d.gasto ? (tip.d.ingresos / tip.d.gasto).toFixed(2) : '—'}</span>
          </div>
        ) : null}
      </div>
    </figure>
  );
}

/** La mini gráfica de compras por día en cada tarjeta. */
function Chispa({ serie }) {
  const max = Math.max(1, ...serie.map((d) => d.compras));
  const n = serie.length || 1;
  const W = 120;
  const H = 30;
  const paso = W / n;
  const w = Math.max(1.5, paso - 1.5);
  return (
    <svg className="sep-chispa" viewBox={`0 0 ${W} ${H}`} aria-hidden="true" preserveAspectRatio="none">
      {serie.map((d, i) => {
        const h = d.compras ? Math.max(2, (d.compras / max) * (H - 2)) : 1;
        return <rect key={d.fecha} x={i * paso} y={H - h} width={w} height={h} rx={Math.min(1.5, w / 2)} className={d.compras ? 'sep-chispa__barra' : 'sep-chispa__cero'} />;
      })}
    </svg>
  );
}

// ---------------------------------------------------------------- la tarjeta de un anuncio

function Tarjeta({ a, f: fGeneral, objetivo, conCuenta = false }) {
  const f = a.moneda ? fmt(a.moneda) : fGeneral;
  const d = DECISION[a.decision.tipo] || DECISION.sostener;
  const Icono = d.icono;
  const [abierta, setAbierta] = useState(['escalar', 'variar', 'renovar', 'revisar-oferta'].includes(a.decision.tipo));
  const v2 = a.lectura?.v2;
  const roasBien = a.roas >= objetivo;
  return (
    <article className={`sep-card sep-card--${d.tono}`}>
      <div className="sep-card__media">
        {a.miniatura ? <img src={a.miniatura} alt="" loading="lazy" referrerPolicy="no-referrer" /> : <span className="sep-card__sin">Sin imagen</span>}
        <span className={`sep-badge sep-badge--${d.tono}`}>
          <Icono size={13} aria-hidden="true" /> {d.texto}
        </span>
        {a.estado && a.estado !== 'ACTIVE' ? <span className="sep-card__estado">{a.estado === 'PAUSED' ? 'Pausado' : a.estado.toLowerCase()}</span> : null}
      </div>
      <div className="sep-card__cuerpo">
        <h3 className="sep-card__nombre" title={a.nombre}>{a.nombre}</h3>
        <p className="sep-card__campana" title={`${a.cuentaNombre ? `${a.cuentaNombre} · ` : ''}${a.campana} · ${a.conjunto}`}>
          {conCuenta && a.cuentaNombre ? <b>{a.cuentaNombre} · </b> : null}
          {a.campana}
        </p>
        <dl className="sep-card__grandes">
          <div>
            <dt>Compras</dt>
            <dd>{entero(a.compras)}</dd>
          </div>
          <div>
            <dt>ROAS</dt>
            <dd className={roasBien ? 'sep-ok' : 'sep-bajo'}>{a.roas.toFixed(2)}</dd>
          </div>
          <div>
            <dt>CPA</dt>
            <dd>{f.dinero(a.cpa)}</dd>
          </div>
        </dl>
        <div className="sep-card__chispa">
          <Chispa serie={a.serie || []} />
          <small>compras por día</small>
        </div>
        <dl className="sep-card__chicas">
          <div><dt>Gasto</dt><dd>{f.dinero(a.gasto)}</dd></div>
          <div><dt>Ingresos</dt><dd>{f.dinero(a.ingresos)}</dd></div>
          <div><dt>CTR</dt><dd>{a.ctr.toFixed(2)} %</dd></div>
          <div><dt>CPM</dt><dd>{f.dinero(a.cpm)}</dd></div>
          <div><dt>Frecuencia</dt><dd className={a.frecuencia >= 2.5 ? 'sep-bajo' : ''}>{a.frecuencia.toFixed(2)}</dd></div>
          <div><dt>Impresiones</dt><dd>{new Intl.NumberFormat('es', { notation: 'compact' }).format(a.impresiones)}</dd></div>
        </dl>
        {v2 ? (
          <div className="sep-card__jd">
            <span>2 días: <b>{v2.compras} compra{v2.compras === 1 ? '' : 's'}</b> · CPA <b>{f.dinero(v2.cpa)}</b>{a.cpaEsperado?.valor !== null && a.cpaEsperado?.valor !== undefined ? <> · esperado <b>{f.dinero(a.cpaEsperado.valor)}</b></> : null}</span>
            {a.contexto ? <small title="Las ventanas de 3, 5 y 14 días quedan solo de contexto">Contexto CPA · 3 d {f.dinero(a.contexto.v3.cpa)} · 5 d {f.dinero(a.contexto.v5.cpa)} · 14 d {f.dinero(a.contexto.v14.cpa)}</small> : null}
            {a.decision.heredada ? <small>Decisión de su {a.decision.heredada === 'campana' ? 'campaña (CBO)' : 'conjunto'}</small> : null}
          </div>
        ) : null}
        <button type="button" className="sep-card__plan" onClick={() => setAbierta((x) => !x)} aria-expanded={abierta}>
          {abierta ? 'Ocultar' : 'Ver'} por qué y qué hacer
        </button>
        {abierta ? (
          <div className="sep-card__sistema">
            <ul className="sep-card__razones">{a.decision.razones.map((r, i) => <li key={i}>{r}</li>)}</ul>
            <p className="sep-card__que">Qué hacer</p>
            <ol className="sep-card__acciones">{a.decision.acciones.map((r, i) => <li key={i}>{r}</li>)}</ol>
          </div>
        ) : null}
        <div className="sep-card__botones">
          {a.miniatura && ['escalar', 'variar', 'sostener', 'escalar-vertical', 'renovar'].includes(a.decision.tipo) ? (
            <Boton variante={a.decision.tipo === 'variar' ? 'primario' : 'secundario'} tamano="chico" icono={ImagePlus} href={enlace.crearImagenes({ referencia: `/api/sep/imagen/${a.id}` })}>
              Hacer variaciones
            </Boton>
          ) : null}
          <a className="sep-card__meta" href={a.decision.nivel === 'anuncio' && a.decision.link ? a.decision.link : `https://adsmanager.facebook.com/adsmanager/manage/ads?selected_ad_ids=${a.id}`} target="_blank" rel="noopener noreferrer">
            Abrir en Meta <ArrowUpRight size={13} aria-hidden="true" />
          </a>
        </div>
      </div>
    </article>
  );
}

// ---------------------------------------------------------------- la pantalla

export default function Sep() {
  const pref = useMemo(leerPref, []);
  // (2026-11-24) tres secciones: tus anuncios de Meta (lo de siempre), Objetivos y avance, y el Copiloto
  const [seccion, setSeccion] = useState(pref.seccion || 'anuncios');
  const [rango, setRango] = useState(pref.rango || '30d');
  const [roas, setRoas] = useState(pref.roas || '2');
  const [cpa, setCpa] = useState(pref.cpa || '');
  const [cuenta, setCuenta] = useState(pref.cuenta || '');
  // (2026-11-20l) qué ver: el BM completo (todas sus cuentas), una cuenta o una campaña
  const [alcance, setAlcance] = useState(pref.alcance || 'cuenta');
  const [bm, setBm] = useState(pref.bm || '');
  const [campana, setCampana] = useState(pref.campana || '');
  const [filtro, setFiltro] = useState('todos');
  const [tabla, setTabla] = useState(false);
  const [forzar, setForzar] = useState(0);
  const { datos: lasCuentas, error: errorCuentas } = useDatos('sep:cuentas', () => pedirNuevo('/api/sep/cuentas'));
  const todasLasCuentas = lasCuentas?.cuentas || [];
  const bms = lasCuentas?.bms || [];
  // las cuentas del BM elegido (si hay más de un BM)
  const cuentas = bm && bms.length > 1 ? todasLasCuentas.filter((c) => (c.bm?.id || 'sin-bm') === bm) : todasLasCuentas;
  useEffect(() => {
    if (bms.length && !bms.some((b) => b.id === bm)) setBm(bms[0].id);
  }, [bms, bm]);
  useEffect(() => {
    if (cuentas.length && !cuentas.some((c) => c.id === cuenta)) setCuenta((cuentas.find((c) => c.activa) || cuentas[0]).id);
  }, [cuentas, cuenta]);
  const { datos: lasCampanas } = useDatos(alcance === 'campana' && cuenta ? `sep:campanas:${cuenta}:${rango}` : 'sep:campanas:nada', () => (alcance === 'campana' && cuenta ? pedirNuevo(`/api/sep/campanas?${new URLSearchParams({ cuenta, rango })}`) : Promise.resolve(null)));
  const campanas = lasCampanas?.campanas || [];
  useEffect(() => {
    if (alcance === 'campana' && campanas.length && !campanas.some((c) => c.id === campana)) setCampana(campanas[0].id);
  }, [alcance, campanas, campana]);
  useEffect(() => guardarPref({ seccion, rango, roas, cpa, cuenta, alcance, bm, campana }), [seccion, rango, roas, cpa, cuenta, alcance, bm, campana]);
  const listo = alcance === 'bm' ? Boolean(bm) : alcance === 'campana' ? Boolean(cuenta && campana && campanas.some((c) => c.id === campana)) : Boolean(cuenta);
  const consulta = listo ? `/api/sep/informe?${new URLSearchParams({ alcance, bm, cuenta, ...(alcance === 'campana' ? { campana } : {}), rango, roas: String(Number(roas) || 2), cpa: String(Number(cpa) || ''), ...(forzar ? { forzar: '1' } : {}) })}` : null;
  const { datos, cargando, error } = useDatos(consulta ? `sep:${consulta}` : 'sep:nada', () => (consulta ? pedirNuevo(consulta) : Promise.resolve(null)));
  // «Traer de Meta» pide datos frescos una vez; después vuelve a la consulta normal (que ya los encuentra guardados)
  useEffect(() => {
    if (forzar && datos && !cargando) setForzar(0);
  }, [forzar, datos, cargando]);
  const f = fmt(datos?.moneda);
  const objetivo = Number(roas) || 2;
  const lista = (datos?.anuncios || []).filter((a) => filtro === 'todos' || a.decision.tipo === filtro);
  const jd = datos?.modo !== 'anterior';
  const ORDEN = jd ? ORDEN_JD : ORDEN_ANTERIOR;

  const cabecera = <CabeceraPagina sobretitulo="Leer · Escalar · Optimizar" titulo="Sistema S.E.P" descripcion="Tus objetivos, el avance del día y tus anuncios de Meta que más venden, con el copiloto que te asesora con tu método. Solo lee tu cuenta: nunca cambia nada." />;
  const pestanas = (
    <Pestanas
      items={[
        { id: 'anuncios', etiqueta: 'Anuncios de Meta', icono: Megaphone },
        { id: 'plan', etiqueta: 'Objetivos y avance', icono: Target },
        { id: 'copiloto', etiqueta: 'Copiloto', icono: Bot },
        { id: 'ajustes', etiqueta: 'Ajustes', icono: SlidersHorizontal },
      ]}
      activa={seccion}
      onCambio={setSeccion}
    />
  );

  if (seccion === 'plan' || seccion === 'copiloto' || seccion === 'ajustes') {
    return (
      <div className="pagina sep pila" style={{ '--hueco': 'var(--e-5)' }}>
        {cabecera}
        {pestanas}
        <Suspense fallback={<Esqueleto alto={420} />}>{seccion === 'plan' ? <SepPlan /> : seccion === 'ajustes' ? <SepAjustes /> : <SepCopiloto />}</Suspense>
      </div>
    );
  }

  if (lasCuentas?.sinToken) {
    return (
      <div className="pagina sep pila" style={{ '--hueco': 'var(--e-6)' }}>
        {cabecera}
        {pestanas}
        <EstadoVacio icono={Rocket} titulo="Conecta tu cuenta publicitaria de Meta" descripcion="Pega un token de Meta con el permiso ads_read en Ajustes › Conexiones (Meta, tu cuenta publicitaria). Es gratis y solo lee: S.E.P nunca cambia nada en tus anuncios." acciones={<Boton variante="primario" icono={Settings} href="#/ajustes?seccion=conexiones">Ir a Conexiones</Boton>} />
      </div>
    );
  }
  const errorVisible = errorCuentas || error;
  return (
    <div className="pagina sep pila" style={{ '--hueco': 'var(--e-5)' }}>
      {cabecera}
      {pestanas}
      <div className="sep-controles">
        <div className="sep-alcance">
          <span className="sep-alcance__etiqueta">Ver</span>
          <div className="sep-segmento" role="group" aria-label="Qué ver">
            {[['bm', 'BM completo'], ['cuenta', 'Cuenta publicitaria'], ['campana', 'Campaña']].map(([k, t]) => (
              <button key={k} type="button" className={alcance === k ? 'activo' : ''} aria-pressed={alcance === k} onClick={() => setAlcance(k)}>{t}</button>
            ))}
          </div>
        </div>
        {bms.length > 1 || alcance === 'bm' ? (
          <label className="sep-campo">
            <span>Business Manager</span>
            <select value={bm} onChange={(e) => setBm(e.target.value)}>
              {bms.map((b) => <option key={b.id} value={b.id}>{b.nombre} ({b.cuentas.length} {b.cuentas.length === 1 ? 'cuenta' : 'cuentas'})</option>)}
            </select>
          </label>
        ) : null}
        {alcance !== 'bm' ? (
          <label className="sep-campo">
            <span>Cuenta publicitaria</span>
            <select value={cuenta} onChange={(e) => setCuenta(e.target.value)}>
              {cuentas.map((c) => <option key={c.id} value={c.id}>{c.nombre}{c.activa ? '' : ' (inactiva)'}</option>)}
            </select>
          </label>
        ) : null}
        {alcance === 'campana' ? (
          <label className="sep-campo sep-campo--ancho">
            <span>Campaña</span>
            <select value={campana} onChange={(e) => setCampana(e.target.value)} disabled={!campanas.length}>
              {!campanas.length ? <option value="">{lasCampanas ? 'Sin campañas con gasto en este rango' : 'Cargando campañas…'}</option> : null}
              {campanas.map((c) => <option key={c.id} value={c.id}>{c.nombre} · {c.compras} compras</option>)}
            </select>
          </label>
        ) : null}
      </div>
      <div className="sep-controles">
        <div className="sep-segmento" role="group" aria-label="Rango de fechas">
          {RANGOS.map(([k, t]) => (
            <button key={k} type="button" className={rango === k ? 'activo' : ''} aria-pressed={rango === k} onClick={() => setRango(k)}>{t}</button>
          ))}
        </div>
        <label className="sep-campo sep-campo--chico">
          <span>ROAS objetivo</span>
          <input type="number" min="0.1" step="0.1" value={roas} onChange={(e) => setRoas(e.target.value)} />
        </label>
        <label className="sep-campo sep-campo--chico">
          <span>CPA máximo</span>
          <input type="number" min="0" step="0.5" placeholder="opcional" value={cpa} onChange={(e) => setCpa(e.target.value)} />
        </label>
        <Boton variante="secundario" tamano="chico" icono={RefreshCw} cargando={cargando && Boolean(datos)} onClick={() => setForzar((x) => x + 1)}>
          Traer de Meta
        </Boton>
        {datos?.fecha ? <span className="sep-fecha">{datos.simulado ? 'Datos de prueba · ' : ''}actualizado {fechaRelativa(datos.fecha)}</span> : null}
      </div>

      {errorVisible ? <p className="sep-error" role="alert">{errorVisible.message}</p> : null}
      {!datos && (cargando || !lasCuentas) && !errorVisible ? <Esqueleto alto={420} /> : null}

      {datos ? (
        <>
          <section className="sep-kpis" aria-label="Resumen del rango">
            {[
              ['Gasto', f.dinero(datos.totales.gasto), null],
              ['Compras', entero(datos.totales.compras), null],
              ['Ingresos', f.dinero(datos.totales.ingresos), null],
              ['ROAS', datos.totales.roas === null ? '—' : datos.totales.roas.toFixed(2), datos.totales.roas === null ? null : datos.totales.roas >= objetivo ? `sobre tu objetivo (${objetivo})` : `bajo tu objetivo (${objetivo})`],
              ['CPA', f.dinero(datos.totales.cpa), Number(cpa) && datos.totales.cpa !== null ? (datos.totales.cpa <= Number(cpa) ? `dentro de tu máximo` : 'sobre tu máximo') : null],
            ].map(([k, v, nota]) => (
              <div key={k} className="sep-kpi">
                <span className="sep-kpi__etiqueta">{k}</span>
                <strong className="sep-kpi__valor">{v}</strong>
                {nota ? <span className={`sep-kpi__nota ${/sobre tu objetivo|dentro/.test(nota) ? 'sep-ok' : 'sep-bajo'}`}>{nota}</span> : null}
              </div>
            ))}
          </section>

          {datos.mezclaDeMonedas ? <p className="sep-aviso">Las cuentas de este BM usan monedas distintas ({datos.mezclaDeMonedas.join(', ')}): el dinero no se suma entre ellas. Las compras sí; para ver gasto, ingresos y ROAS juntos, elige una cuenta.</p> : null}
          {datos.serie.length ? (
            <section className="sep-graficas">
              <Barras serie={datos.serie} campo="compras" titulo="Compras por día" formato={(v) => entero(v)} />
              {datos.mezclaDeMonedas ? null : <Lineas serie={datos.serie} f={f} />}
            </section>
          ) : null}

          {jd ? (
            <>
              {!Number(cpa) ? <p className="sep-aviso">Escribe tu CPA máximo arriba: el método de Juan Diego decide con él.</p> : null}
              <Suspense fallback={<Esqueleto alto={240} />}><MetodoJD datos={datos} f={f} /></Suspense>
            </>
          ) : null}

          <section className="sep-sistema" aria-label="El sistema S.E.P">
            <div className="sep-sistema__cabeza">
              <h2>{jd ? 'Tus anuncios' : 'Qué sugiere S.E.P'}<small className="sep-modo">{jd ? 'Método de Juan Diego' : 'Modo anterior'}</small></h2>
              <div className="sep-segmento" role="group" aria-label="Cómo verlos">
                <button type="button" className={!tabla ? 'activo' : ''} aria-pressed={!tabla} onClick={() => setTabla(false)}><LayoutGrid size={14} aria-hidden="true" /> Tarjetas</button>
                <button type="button" className={tabla ? 'activo' : ''} aria-pressed={tabla} onClick={() => setTabla(true)}><Table2 size={14} aria-hidden="true" /> Tabla</button>
              </div>
            </div>
            <div className="sep-filtros" role="group" aria-label="Filtrar por sugerencia">
              <button type="button" className={filtro === 'todos' ? 'activo' : ''} onClick={() => setFiltro('todos')}>Todos <b>{datos.anuncios.length}</b></button>
              {ORDEN.filter((k) => datos.cuantos[k]).map((k) => {
                const d = DECISION[k];
                const Icono = d.icono;
                return (
                  <button key={k} type="button" className={`sep-filtro--${d.tono}${filtro === k ? ' activo' : ''}`} onClick={() => setFiltro(k)} title={d.ayuda}>
                    <Icono size={14} aria-hidden="true" /> {d.texto} <b>{datos.cuantos[k]}</b>
                  </button>
                );
              })}
            </div>
          </section>

          {!lista.length ? (
            <EstadoVacio variante="compacto" icono={Rocket} titulo="Nada por aquí" descripcion={datos.anuncios.length ? 'Ningún anuncio con esa sugerencia en este rango.' : 'No hay anuncios con gasto en este rango.'} />
          ) : tabla ? (
            <div className="sep-tabla__caja">
              <table className="sep-tabla">
                <thead>
                  <tr><th>Anuncio</th><th>Sugerencia</th><th>Compras</th><th>ROAS</th><th>CPA</th><th>Gasto</th><th>Ingresos</th><th>CTR</th><th>Frec.</th></tr>
                </thead>
                <tbody>
                  {lista.map((a) => (
                    <tr key={a.id}>
                      <td><strong>{a.nombre}</strong><small>{datos.alcance === 'bm' && a.cuentaNombre ? `${a.cuentaNombre} · ` : ''}{a.campana}</small></td>
                      <td><span className={`sep-badge sep-badge--${(DECISION[a.decision.tipo] || DECISION.sostener).tono}`}>{(DECISION[a.decision.tipo] || DECISION.sostener).texto}</span></td>
                      <td>{entero(a.compras)}</td>
                      <td className={a.roas >= objetivo ? 'sep-ok' : 'sep-bajo'}>{a.roas.toFixed(2)}</td>
                      <td>{fmt(a.moneda || datos.moneda).dinero(a.cpa)}</td>
                      <td>{fmt(a.moneda || datos.moneda).dinero(a.gasto)}</td>
                      <td>{fmt(a.moneda || datos.moneda).dinero(a.ingresos)}</td>
                      <td>{a.ctr.toFixed(2)} %</td>
                      <td>{a.frecuencia.toFixed(2)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="sep-grid">
              {lista.map((a) => <Tarjeta key={a.id} a={a} f={f} objetivo={objetivo} conCuenta={datos.alcance === 'bm'} />)}
            </div>
          )}
          {jd ? (
            <p className="sep-nota">Cómo decide S.E.P (método de Juan Diego): con el promedio de <b>2 días desde el último cambio</b>, nunca por un día suelto, de abajo arriba. <b>Subir presupuesto</b> si el CPA de 2 días está 20 % o más bajo tu máximo (+50 %; +100 % si está 40 % o más por debajo; +25-30 % sobre US$200/día), esta noche entre las 00:00 y las 05:00. Si empeora: <b>renovar creativos</b>, a los 2 días <b>bajar 50 %</b> y 2 días después <b>apagar</b>. Lo nuevo con un CPA esperado (pago iniciado × 3) sobre tu máximo baja 50 % de una (regla del tercio). Interacción mala con intención buena es problema de creativo; al revés, <b>revisar la oferta</b>. Las ventanas de 3, 5 y 14 días quedan de contexto. Todas las cifras se cambian en Ajustes.</p>
          ) : null}
          <p className="sep-nota" hidden={jd}>Cómo decide S.E.P: <b>Escalar</b> si el ROAS supera tu objetivo en 20 % o más, con 5 compras o más, frecuencia bajo 2,5 y ventas en los últimos 3 días. <b>Hacer variaciones</b> si rinde pero la frecuencia pasa de 2,5 o el CTR cayó más de 25 %. <b>Pausar</b> si gastó sin vender o el ROAS está bajo el 60 % de tu objetivo. <b>Probando</b> si tiene menos de 3 compras y poco gasto. El resto, <b>Sostener</b>. Las compras son las de tu píxel o tu API de conversiones (sin contarlas dos veces).</p>
        </>
      ) : null}
    </div>
  );
}
