// LA VOZ DEL CLIENTE (2026-12-04, AG-investigacion): la pestaña de Investigación (#/investigacion?pestana=voz) y su
// resultado (dentro del entregable con la marca Kads, #/investigacion/corrida/:cid).
//
//   <PestanaVoz />                   el formulario (producto o problema, país, idiomas, periodo, fuentes y tope), el costo
//                                    por fuente antes de gastar y las voces anteriores
//   <VozResultado cid r c producto/> el dolor y el deseo masivo, el ranking por frecuencia × intensidad, el mapa de
//                                    lenguaje, las frases reales con su link y «Mandar a Para el copy»
//
// Lee Reddit, Amazon, YouTube y TikTok con Apify (lib/apify-fuentes.js); nada se gasta sin el sí del usuario.
import { useEffect, useMemo, useState } from 'react';
import { ArrowRight, ArrowUp, CircleAlert, CircleCheck, CircleX, ExternalLink, Globe, Heart, LoaderCircle, Play, Send, ThumbsUp } from 'lucide-react';
import { Boton, CampoTexto, Esqueleto, Modal, Selector, useAvisos } from '../../componentes/index.js';
import { invalidar, pedirNuevo, refrescar, useDatos } from '../../datos/api.js';
import { apiModos } from '../../datos/investigacion-modos.js';
import { fechaRelativa } from '../../datos/formato.js';
import { enlace, ir, rutas } from '../../datos/rutas.js';
import { Chip, Rico } from './Competencia.jsx';
import './voz.css';

export const FUENTES = [
  ['reddit', 'Reddit', 'hilos', 'comentarios'],
  ['amazon', 'Amazon', 'productos', 'reseñas'],
  ['youtube', 'YouTube', 'videos', 'comentarios'],
  ['tiktok', 'TikTok', 'videos', 'comentarios'],
];
// (2026-12-04, Kaleth) Amazon, YouTube y TikTok no se usan por ahora: ocultos en el formulario, sin borrar su código.
// Para volver a ofrecerlos, vacía esta lista.
export const FUENTES_OCULTAS = ['amazon', 'youtube', 'tiktok'];
const FUENTES_VISIBLES = FUENTES.filter(([k]) => !FUENTES_OCULTAS.includes(k));
const NOMBRE = Object.fromEntries(FUENTES.map(([k, n]) => [k, n]));
const useProductos = () => useDatos('productos:lista', () => pedirNuevo('/api/productos'));
const CLAVE_VOZ = 'investigacion-modos:voz-cliente';
const usd = (n) => `US$${(Math.round(Number(n || 0) * 100) / 100).toFixed(2).replace('.', ',')}`;
const lista = (x) => (Array.isArray(x) ? x.filter(Boolean) : []);
const num = (n) => Number(n) || 0;
const intensidad = (x) => {
  const n = Math.round(Number(x?.intensidad));
  if (n >= 1 && n <= 10) return n;
  return { alta: 8, media: 5, baja: 2 }[String(x?.intensidad || '').toLowerCase()] || null;
};
const puntaje = (x) => num(x?.menciones) * (intensidad(x) || 5);

// ---------------------------------------------------------------- la pestaña

/** El costo por fuente antes de gastar: cuántos resultados y cuánto, y si cabe en el tope. */
function CostoFuentes({ a, cargando, soloTotal = false }) {
  if (!a) return cargando ? <Esqueleto alto={64} /> : null;
  if (a.sinClave || a.sinFuentes) {
    return (
      <p className="vc-costo vc-costo--web">
        <Globe size={14} strokeWidth={2} aria-hidden="true" /> {a.sinClave ? 'Sin clave de Apify: busco en la web y marco lo que no pude revisar.' : 'Sin fuentes de Apify: solo búsqueda web.'} No cuesta nada.
      </p>
    );
  }
  const filas = FUENTES.filter(([k]) => a.fuentes?.[k]);
  return (
    <div className={`vc-costo${a.pasaTope ? ' vc-costo--pasa' : ''}`}>
      {soloTotal ? null : <ul className="vc-costo__filas">
        {filas.map(([k, n]) => (
          <li key={k}>
            <span className={`vc-red vc-red--${k}`}>{n}</span>
            <span className="vc-costo__detalle">hasta {a.fuentes[k].resultados} resultados</span>
            <b>{usd(a.fuentes[k].costoUsd)}</b>
          </li>
        ))}
      </ul>}
      <p className="vc-costo__total">
        <span>{soloTotal ? `${filas.map(([, n]) => n).join(', ')}: hasta ${a.resultados} comentarios y reseñas, como máximo` : 'Como máximo'}</span>
        <b>{usd(a.costoUsd)}</b>
        <span className={a.pasaTope ? 'vc-pasa' : 'vc-cabe'}>{a.pasaTope ? `Pasa tu tope de ${usd(a.topeUsd)}` : `Cabe en tu tope de ${usd(a.topeUsd)}`}</span>
      </p>
    </div>
  );
}

export function PestanaVoz() {
  const { aviso } = useAvisos();
  const { datos } = useDatos(CLAVE_VOZ, () => apiModos.lista(null, 'voz-cliente'), { cadaMs: 10000 });
  const { datos: inv } = useProductos();
  const productos = inv?.productos || [];
  const [f, setF] = useState({ tema: '', producto: '', paises: 'Colombia', es: true, en: false, enTexto: '', meses: '12', tope: '2', fuentes: Object.fromEntries(FUENTES.map(([k]) => [k, !FUENTES_OCULTAS.includes(k)])) });
  const [costo, setCosto] = useState(null);
  const [calculando, setCalculando] = useState(false);
  const [pidiendo, setPidiendo] = useState(null);
  const [ocupado, setOcupado] = useState(false);
  const poner = (k, v) => setF((x) => ({ ...x, [k]: v }));
  const m = (datos?.modos || []).find((x) => x.modo === 'voz-cliente');
  const corridas = (datos?.corridas || []).filter((c) => c.modo === 'voz-cliente');

  const opciones = useMemo(
    () => ({
      tema: f.tema.trim(),
      en: f.en ? f.enTexto.trim() : '',
      idiomas: [f.es && 'es', f.en && 'en'].filter(Boolean).join(',') || 'es',
      paises: f.paises.trim() || 'Colombia',
      meses: f.meses,
      tope: f.tope,
      fuentes: FUENTES.map(([k]) => k).filter((k) => f.fuentes[k]).join(',') || 'ninguna',
    }),
    [f],
  );

  // el costo, cada vez que cambia algo (sin gastar)
  useEffect(() => {
    if (!opciones.tema) return setCosto(null);
    let vivo = true;
    setCalculando(true);
    const t = setTimeout(async () => {
      try {
        const r = await apiModos.costo('voz-cliente', opciones);
        if (vivo) setCosto(r.apify || null);
      } catch {
        if (vivo) setCosto(null);
      } finally {
        if (vivo) setCalculando(false);
      }
    }, 450);
    return () => {
      vivo = false;
      clearTimeout(t);
    };
  }, [opciones]);

  const lanzar = async (confirmoCreditos) => {
    setOcupado(true);
    try {
      const r = await apiModos.lanzar('voz-cliente', { producto: f.producto || null, opciones, confirmoCreditos });
      setPidiendo(null);
      invalidar(CLAVE_VOZ);
      ir(rutas.corridaInvestigacion(r.corrida));
    } catch (e) {
      if ((e?.estado ?? e?.status) === 428) setPidiendo(e.datos?.apify || { texto: e.datos?.creditos?.texto });
      else aviso({ tipo: 'error', titulo: 'No pude empezar', texto: e?.message || 'Vuelve a intentarlo.' });
    } finally {
      setOcupado(false);
    }
  };

  const falta = !opciones.tema ? 'Escribe el producto o el problema.' : f.en && !f.enTexto.trim() ? 'Escribe cómo lo dice la gente en inglés.' : costo?.pasaTope ? 'Pasa tu tope: quita una fuente o sube el tope.' : '';

  return (
    <div className="vc pila" style={{ '--hueco': 'var(--e-6)' }}>
      <section className="vc-nueva">
        <header className="vc-nueva__cabeza">
          <h2 className="inv-h2">Escuchar a la gente</h2>
          <p className="t-3">El dolor y el deseo que más se repiten, y las palabras exactas con que los cuentan.</p>
        </header>
        <div className="vc-form">
          <CampoTexto etiqueta="¿Qué problema o producto?" placeholder="Barriga inflada después de comer" ayuda="Como lo diría la gente." maxLength={160} value={f.tema} onChange={(e) => poner('tema', e.target.value)} disabled={ocupado} />
          <Selector etiqueta="Para qué producto (opcional)" value={f.producto} onChange={(e) => poner('producto', e.target.value)} opciones={[{ valor: '', etiqueta: 'Ninguno por ahora' }, ...productos.map((p) => ({ valor: p.id, etiqueta: p.nombre }))]} disabled={ocupado} />
          <CampoTexto etiqueta="País" placeholder="Colombia" maxLength={80} value={f.paises} onChange={(e) => poner('paises', e.target.value)} disabled={ocupado} />
          <Selector etiqueta="Periodo" value={f.meses} onChange={(e) => poner('meses', e.target.value)} opciones={[{ valor: '6', etiqueta: 'Últimos 6 meses' }, { valor: '12', etiqueta: 'Últimos 12 meses' }, { valor: '24', etiqueta: 'Últimos 2 años' }]} disabled={ocupado} />
          <fieldset className="vc-grupo">
            <legend>Idioma</legend>
            <div className="vc-pildoras">
              <button type="button" className="vc-pildora" aria-pressed={f.es} onClick={() => (f.en || !f.es) && poner('es', !f.es)} disabled={ocupado}>Español</button>
              <button type="button" className="vc-pildora" aria-pressed={f.en} onClick={() => (f.es || !f.en) && poner('en', !f.en)} disabled={ocupado}>Inglés</button>
            </div>
          </fieldset>
          {f.en ? <CampoTexto etiqueta="Cómo lo dice la gente en inglés" placeholder="bloated belly after eating" maxLength={120} value={f.enTexto} onChange={(e) => poner('enTexto', e.target.value)} disabled={ocupado} /> : null}
          <fieldset className="vc-grupo vc-grupo--ancho">
            <legend>Dónde escuchar</legend>
            <div className="vc-pildoras">
              {FUENTES_VISIBLES.map(([k, n]) => (
                <button key={k} type="button" className={`vc-pildora vc-pildora--${k}`} aria-pressed={f.fuentes[k]} onClick={() => poner('fuentes', { ...f.fuentes, [k]: !f.fuentes[k] })} disabled={ocupado}>
                  <span className={`vc-punto vc-punto--${k}`} aria-hidden="true" /> {n}
                </button>
              ))}
            </div>
          </fieldset>
          <CampoTexto etiqueta="Gasto máximo en Apify (US$)" type="number" min="0.1" max="20" step="0.5" value={f.tope} onChange={(e) => poner('tope', e.target.value)} disabled={ocupado} />
        </div>
        <CostoFuentes a={opciones.tema ? costo : null} cargando={calculando} soloTotal />
        <div className="vc-nueva__pie">
          <Boton variante="primario" icono={Play} onClick={() => lanzar(false)} cargando={ocupado} disabled={Boolean(falta) || !m?.disponible}>
            Escuchar
          </Boton>
          <span className="t-mini t-3">{falta || `Tarda ${m?.tarda || 'de 10 a 25 minutos'}. Sin tu sí no se gasta nada.`}</span>
        </div>
      </section>

      {corridas.length ? (
        <section className="pila" style={{ '--hueco': 'var(--e-3)' }}>
          <h2 className="inv-h2">Lo que ya escuchaste</h2>
          <ul className="mod-corridas">
            {corridas.map((c) => (
              <li key={c.id}>
                <a className="mod-corrida" href={enlace.corridaInvestigacion(c.id)}>
                  <span className="mod-corrida__textos">
                    <strong className="t-recortar">{c.hallazgo || c.entrada?.tema || 'Voz del cliente'}</strong>
                    <span className="t-mini t-3">{[c.entrada?.tema, c.entrada?.paises, c.inicio ? fechaRelativa(c.inicio) : ''].filter(Boolean).join(' · ')}</span>
                  </span>
                  <span className={`mod-chip ${c.estado === 'lista' ? 'mod-chip--ok' : c.estado === 'investigando' ? 'mod-chip--vivo' : 'mod-chip--error'}`}>
                    {c.estado === 'investigando' ? <LoaderCircle size={12} strokeWidth={2.4} className="girando" aria-hidden="true" /> : c.estado === 'lista' ? <CircleCheck size={12} strokeWidth={2.4} aria-hidden="true" /> : <CircleAlert size={12} strokeWidth={2.4} aria-hidden="true" />}
                    {c.estado === 'lista' ? 'Lista' : c.estado === 'investigando' ? 'Escuchando…' : 'No terminó'}
                  </span>
                  <ArrowRight size={16} strokeWidth={2} aria-hidden="true" />
                </a>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <Modal
        abierto={Boolean(pidiendo)}
        onCerrar={() => setPidiendo(null)}
        titulo="¿Gastar saldo de Apify?"
        descripcion={pidiendo?.costoUsd != null ? `Leo hasta ${pidiendo.resultados} resultados y gasto como máximo ${usd(pidiendo.costoUsd)} (tu tope es ${usd(pidiendo.topeUsd)}). Sin tu sí no consulto Apify.` : `${String(pidiendo?.texto || '').replace(/\.$/, '')}. Sin tu sí no consulto Apify.`}
        icono={CircleAlert}
        tamano="chico"
        pie={
          <>
            <Boton variante="fantasma" onClick={() => setPidiendo(null)}>Cancelar</Boton>
            <Boton variante="primario" onClick={() => lanzar(true)} cargando={ocupado}>{pidiendo?.costoUsd != null ? `Sí, gastar hasta ${usd(pidiendo.costoUsd)}` : 'Sí, empezar'}</Boton>
          </>
        }
      >
        {pidiendo?.fuentes ? <CostoFuentes a={pidiendo} /> : null}
      </Modal>
    </div>
  );
}

// ---------------------------------------------------------------- el resultado

const ICONO_VOTOS = { reddit: ArrowUp, amazon: ThumbsUp, youtube: ThumbsUp, tiktok: Heart };
const textoVotos = (red, n) => (red === 'reddit' ? `${n} votos` : red === 'amazon' ? `${n} útil` : `${n} likes`);
const dominio = (u) => {
  try {
    return new URL(u).hostname.replace(/^www\./, '');
  } catch {
    return '';
  }
};

/** Una frase de la gente, tal cual, con su red, su fecha, sus votos o likes (los sella la app) y su link. */
export function Cita({ c, corta = false }) {
  if (!c?.frase) return null;
  const Icono = ICONO_VOTOS[c.red];
  return (
    <blockquote className={`vc-cita${corta ? ' vc-cita--corta' : ''}`}>
      <p className="vc-cita__frase">«{c.frase}»</p>
      {c.traduccion ? <p className="vc-cita__traduccion">{c.traduccion}</p> : null}
      <footer className="vc-cita__meta">
        <span className={`vc-red vc-red--${c.red || 'web'}`}>{NOMBRE[c.red] || c.donde || dominio(c.fuente) || 'Web'}</span>
        {c.fecha ? <span title={c.fechaAprox ? 'Fecha aproximada (YouTube solo dice «hace N meses»)' : undefined}>{c.fechaAprox ? `≈ ${c.fecha.slice(0, 7)}` : c.fecha}</span> : null}
        {Number.isInteger(c.votos) && Icono ? <span className="vc-cita__votos"><Icono size={12} strokeWidth={2.4} aria-hidden="true" />{textoVotos(c.red, c.votos)}</span> : null}
        {c.hipotesis ? <span title="Tiene más de 2 años o no se pudo comprobar la fecha: no la uses como dato firme"><Chip tono="ambar">Hipótesis</Chip></span> : null}
        {c.fuente ? <a href={c.fuente} target="_blank" rel="noreferrer noopener" aria-label="Ver la fuente">Ver <ExternalLink size={11} strokeWidth={2} aria-hidden="true" /></a> : null}
      </footer>
    </blockquote>
  );
}

/** Intensidad de 1 a 10 como 10 rayas. */
function Intensidad({ n }) {
  if (!n) return null;
  return (
    <span className="vc-intensidad" role="img" aria-label={`Intensidad ${n} de 10`}>
      {Array.from({ length: 10 }, (_, i) => <i key={i} className={i < n ? 'si' : ''} />)}
    </span>
  );
}

function Masivo({ etiqueta, sub, x, tono }) {
  if (!x?.texto) return null;
  return (
    <article className={`vc-masivo vc-masivo--${tono}`}>
      <p className="vc-masivo__etiqueta">{etiqueta} <span>· {sub}</span></p>
      <p className="vc-masivo__texto">{x.texto}</p>
      <div className="vc-masivo__datos">
        <div>
          <b>{num(x.menciones)}</b>
          <span>{num(x.menciones) === 1 ? 'persona lo dice' : 'personas lo dicen'}</span>
        </div>
        <div>
          <b>{intensidad(x) || '–'}<small>/10</small></b>
          <span>intensidad</span>
          <Intensidad n={intensidad(x)} />
        </div>
      </div>
      <div className="vc-masivo__citas">{lista(x.citas).slice(0, 3).map((c, i) => <Cita key={i} c={c} corta />)}</div>
    </article>
  );
}

/** Un ranking (dolores, deseos, objeciones o lo que ya probó), agrupado por tema, con barras de frecuencia × intensidad. */
function Ranking({ titulo, tipo, items, max, nota }) {
  const l = lista(items).filter((x) => x?.texto);
  if (!l.length) return null;
  const temas = [];
  for (const x of [...l].sort((a, b) => puntaje(b) - puntaje(a))) {
    const t = x.tema || 'Otros';
    let g = temas.find((y) => y.tema === t);
    if (!g) temas.push((g = { tema: t, items: [] }));
    g.items.push(x);
  }
  temas.sort((a, b) => b.items.reduce((s, x) => s + puntaje(x), 0) - a.items.reduce((s, x) => s + puntaje(x), 0));
  return (
    <section className={`vc-ranking vc-ranking--${tipo}`}>
      <h3 className="vc-h3">{titulo}</h3>
      {temas.map((g) => (
        <div key={g.tema} className="vc-tema">
          {temas.length > 1 || g.tema !== 'Otros' ? <p className="vc-tema__nombre">{g.tema}</p> : null}
          <ol className="vc-filas">
            {g.items.map((x, i) => (
              <li key={i} className="vc-fila">
                <div className="vc-fila__cabeza">
                  <strong>{x.texto}</strong>
                  <span className="vc-fila__cifra" title={`${num(x.menciones)} personas lo dicen, con intensidad ${intensidad(x) || '–'} de 10`}>{num(x.menciones)} · {intensidad(x) || '–'}/10</span>
                </div>
                <span className="vc-barra" aria-hidden="true"><span style={{ width: `${Math.max(4, Math.round((puntaje(x) / max) * 100))}%` }} /></span>
                {x[nota] ? <p className="vc-fila__nota">{x[nota]}</p> : null}
                {lista(x.citas).length ? (
                  <details className="vc-fila__citas">
                    <summary>{lista(x.citas).length === 1 ? '1 frase' : `${lista(x.citas).length} frases`}</summary>
                    {lista(x.citas).slice(0, 3).map((c, k) => <Cita key={k} c={c} corta />)}
                  </details>
                ) : null}
              </li>
            ))}
          </ol>
        </div>
      ))}
    </section>
  );
}

function MapaLenguaje({ v }) {
  const palabras = lista(v.lenguaje).filter((x) => x?.palabra);
  const maxP = Math.max(1, ...palabras.map((x) => num(x.menciones)));
  const antes = lista(v.antes_despues?.antes).filter((x) => x?.expresion);
  const despues = lista(v.antes_despues?.despues).filter((x) => x?.expresion);
  const emociones = lista(v.emociones).filter((x) => x?.emocion);
  const maxE = Math.max(1, ...emociones.map((x) => num(x.menciones)));
  const jerga = lista(v.jerga).filter((x) => x?.palabra);
  const paises = [...new Set(jerga.map((x) => x.pais || '—'))];
  const noUsan = lista(v.no_usan).filter((x) => x?.palabra);
  if (!palabras.length && !antes.length && !emociones.length) return null;
  return (
    <section className="ent-panel vc-mapa">
      <h2 className="ent-h2">Cómo lo dice la gente</h2>
      {palabras.length ? (
        <ul className="vc-nube" aria-label="Palabras y expresiones más repetidas">
          {palabras.map((x, i) => (
            <li key={i} style={{ '--peso': Math.max(0.15, num(x.menciones) / maxP) }} title={[x.significado, x.ejemplo?.frase ? `«${x.ejemplo.frase}»` : ''].filter(Boolean).join(' — ')}>
              {x.palabra}
              <small title={`${num(x.menciones)} personas`}>{num(x.menciones)}</small>
            </li>
          ))}
        </ul>
      ) : null}
      {antes.length || despues.length ? (
        <div className="vc-antes-despues">
          <div className="vc-ad vc-ad--antes">
            <p className="vc-ad__titulo">Antes</p>
            <ul>{antes.map((x, i) => <li key={i}>«{x.expresion}»{x.menciones ? <small>{x.menciones}</small> : null}</li>)}</ul>
          </div>
          <ArrowRight className="vc-ad__flecha" size={22} strokeWidth={2.2} aria-hidden="true" />
          <div className="vc-ad vc-ad--despues">
            <p className="vc-ad__titulo">Después</p>
            <ul>{despues.map((x, i) => <li key={i}>«{x.expresion}»{x.menciones ? <small>{x.menciones}</small> : null}</li>)}</ul>
          </div>
        </div>
      ) : null}
      <div className="vc-mapa__fila">
        {emociones.length ? (
          <div className="vc-bloque">
            <h3 className="vc-h3">Emociones</h3>
            <ul className="vc-emociones">
              {emociones.map((x, i) => (
                <li key={i}>
                  <span>{x.emocion}</span>
                  <span className="vc-barra vc-barra--fina" aria-hidden="true"><span style={{ width: `${Math.round((num(x.menciones) / maxE) * 100)}%` }} /></span>
                  <b>{num(x.menciones)}</b>
                </li>
              ))}
            </ul>
          </div>
        ) : null}
        {noUsan.length ? (
          <div className="vc-bloque">
            <h3 className="vc-h3">No lo dicen así</h3>
            <ul className="vc-no-usan">
              {noUsan.map((x, i) => (
                <li key={i}>
                  <s>{x.palabra}</s>
                  <ArrowRight size={13} strokeWidth={2.2} aria-hidden="true" />
                  <b>{x.dicen}</b>
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </div>
      {jerga.length ? (
        <div className="vc-bloque">
          <h3 className="vc-h3">Jerga por país</h3>
          <div className="vc-jerga">
            {paises.map((p) => (
              <div key={p} className="vc-jerga__pais">
                <span className="vc-jerga__codigo">{p}</span>
                <ul>{jerga.filter((x) => (x.pais || '—') === p).map((x, i) => <li key={i}><b>{x.palabra}</b>{x.significa ? ` · ${x.significa}` : ''}</li>)}</ul>
              </div>
            ))}
          </div>
        </div>
      ) : null}
    </section>
  );
}

/** Todas las frases reales, sin repetir: primero las que no son hipótesis y las más votadas. */
function frasesDe(v) {
  const todas = [];
  const una = (c) => c?.frase && todas.push(c);
  for (const k of ['dolor_masivo', 'deseo_masivo']) lista(v?.[k]?.citas).forEach(una);
  for (const k of ['dolores', 'deseos', 'objeciones', 'ya_probo']) lista(v?.[k]).forEach((x) => lista(x?.citas).forEach(una));
  lista(v?.lenguaje).forEach((x) => una(x?.ejemplo));
  for (const k of ['antes', 'despues']) lista(v?.antes_despues?.[k]).forEach((x) => una(x?.ejemplo));
  lista(v?.emociones).forEach((x) => una(x?.ejemplo));
  lista(v?.jerga).forEach((x) => una(x?.ejemplo));
  const vistas = new Map();
  for (const c of todas) {
    const k = String(c.frase).trim().toLowerCase();
    if (!vistas.has(k)) vistas.set(k, c);
  }
  return [...vistas.values()].sort((a, b) => Number(Boolean(a.hipotesis)) - Number(Boolean(b.hipotesis)) || (b.votos ?? -1) - (a.votos ?? -1));
}

function Frases({ v }) {
  const todas = useMemo(() => frasesDe(v), [v]);
  const [red, setRed] = useState('todas');
  const [todasVisibles, setTodasVisibles] = useState(false);
  const redes = ['todas', ...FUENTES.map(([k]) => k).filter((k) => todas.some((c) => c.red === k)), ...(todas.some((c) => !c.red) ? ['web'] : [])];
  const l = todas.filter((c) => red === 'todas' || (red === 'web' ? !c.red : c.red === red));
  const vistas = todasVisibles ? l : l.slice(0, 12);
  if (!todas.length) return null;
  return (
    <section className="ent-panel vc-frases">
      <h2 className="ent-h2">Frases reales <small>{todas.length}</small></h2>
      <div className="vc-pildoras solo-pantalla" role="group" aria-label="Filtrar por fuente">
        {redes.map((k) => (
          <button key={k} type="button" className="vc-pildora vc-pildora--chica" aria-pressed={red === k} onClick={() => setRed(k)}>
            {k === 'todas' ? 'Todas' : k === 'web' ? 'Web' : NOMBRE[k]} <small>{k === 'todas' ? todas.length : todas.filter((c) => (k === 'web' ? !c.red : c.red === k)).length}</small>
          </button>
        ))}
      </div>
      <div className="vc-frases__lista">{vistas.map((c, i) => <Cita key={i} c={c} />)}</div>
      {l.length > 12 && !todasVisibles ? <Boton variante="fantasma" tamano="chico" className="solo-pantalla" onClick={() => setTodasVisibles(true)}>Ver las {l.length}</Boton> : null}
    </section>
  );
}

/** Qué se leyó con Apify (por fuente) y qué no se pudo revisar. */
function Cobertura({ r }) {
  const fu = r?.apify?.fuentes || {};
  const v = r?.voz || {};
  const pedidas = FUENTES.filter(([k]) => fu[k]);
  const noRevisado = lista(v.no_revisado).filter((x) => typeof x === 'string' && x.trim());
  return (
    <div className="vc-cobertura">
      <ul className="vc-cobertura__redes">
        {pedidas.map(([k, n, hilos, coms]) => {
          const x = fu[k];
          const ok = x.estado === 'ok';
          return (
            <li key={k} className={ok ? 'ok' : 'no'} title={ok ? '' : x.motivo || ''}>
              {ok ? <CircleCheck size={14} strokeWidth={2.4} aria-hidden="true" /> : <CircleX size={14} strokeWidth={2.4} aria-hidden="true" />}
              <b>{n}</b>
              <span>{ok ? `${x.hilos} ${hilos} · ${x.comentarios} ${coms}` : x.estado === 'sin-saldo' ? 'sin saldo' : 'no se pudo'}</span>
            </li>
          );
        })}
        <li className="web"><Globe size={14} strokeWidth={2.4} aria-hidden="true" /><b>Web</b><span>{pedidas.some(([k]) => fu[k].estado !== 'ok') || !pedidas.length ? 'completa lo que faltó' : 'para completar'}</span></li>
      </ul>
      <p className="vc-cobertura__total">
        <b>{num(v.citas?.total)}</b> frases reales · <b>{num(v.citas?.apify ?? v.citas?.reddit_apify)}</b> leídas con Apify
        {r?.apify?.costoUsd ? ` · ${usd(r.apify.costoUsd)} de Apify` : ''}
      </p>
      {noRevisado.length || pedidas.some(([k]) => fu[k].estado !== 'ok') ? (
        <div className="tt-caja tt-caja--limite">
          <p className="tt-caja__titulo">Lo que no se pudo revisar</p>
          <ul className="tt-lista">
            {pedidas.filter(([k]) => fu[k].estado !== 'ok').map(([k, n]) => <li key={k}>{n} con Apify: {fu[k].motivo || fu[k].estado}.</li>)}
            {noRevisado.map((x, i) => <li key={`n${i}`}><Rico>{x}</Rico></li>)}
          </ul>
        </div>
      ) : null}
    </div>
  );
}

/** «Mandar a Para el copy»: con el producto de la corrida o eligiendo uno. */
function MandarAlCopy({ cid, c, producto }) {
  const { aviso } = useAvisos();
  const { datos: inv } = useProductos();
  const productos = inv?.productos || [];
  const [eligiendo, setEligiendo] = useState(false);
  const [elegido, setElegido] = useState(c?.producto || '');
  const [ocupado, setOcupado] = useState(false);
  const enviado = c?.paraCopy;
  const nombreDe = (id) => productos.find((p) => p.id === id)?.nombre || (id === c?.producto ? producto?.nombre : '') || 'tu producto';
  const mandar = async (id) => {
    setOcupado(true);
    try {
      await apiModos.paraCopy(cid, id);
      setEligiendo(false);
      refrescar(`investigacion-modos:corrida:${cid}`);
      aviso({ tipo: 'ok', titulo: 'Mandado a «Para el copy»', texto: `Quedó guardado para que los anuncios de imagen, las landings, el embudo y los ganchos de ${nombreDe(id)} usen estas palabras.` });
    } catch (e) {
      aviso({ tipo: 'error', titulo: 'No pude mandarlo', texto: e?.message || 'Vuelve a intentarlo.' });
    } finally {
      setOcupado(false);
    }
  };
  return (
    <div className="vc-copy solo-pantalla">
      <Boton variante="primario" icono={Send} cargando={ocupado} onClick={() => (c?.producto ? mandar(c.producto) : setEligiendo(true))}>
        {enviado ? 'Mandar otra vez (reemplaza lo anterior)' : 'Mandar a «Para el copy»'}
      </Boton>
      {enviado ? <span className="vc-copy__hecho"><CircleCheck size={14} strokeWidth={2.4} aria-hidden="true" /> En «Para el copy» de {nombreDe(enviado.producto)}</span> : <span className="t-mini t-3">Imágenes, landings, embudo y ganchos de tu producto usarán estas palabras{String(c?.entrada?.paises || '').split(',')[0].trim() ? `, para ${String(c.entrada.paises).split(',')[0].trim()}` : ''}.</span>}
      <Modal
        abierto={eligiendo}
        onCerrar={() => setEligiendo(false)}
        titulo="¿A qué producto va?"
        descripcion="Sus anuncios de imagen, landings, embudo y ganchos van a usar estas palabras."
        icono={Send}
        tamano="chico"
        pie={
          <>
            <Boton variante="fantasma" onClick={() => setEligiendo(false)}>Cancelar</Boton>
            <Boton variante="primario" onClick={() => mandar(elegido)} cargando={ocupado} disabled={!elegido}>Mandar</Boton>
          </>
        }
      >
        {productos.length ? (
          <Selector etiqueta="Producto" value={elegido} onChange={(e) => setElegido(e.target.value)} opciones={[{ valor: '', etiqueta: 'Elige uno' }, ...productos.map((p) => ({ valor: p.id, etiqueta: p.nombre }))]} />
        ) : (
          <p className="t-3">Todavía no tienes productos. Crea uno en Productos y vuelve.</p>
        )}
      </Modal>
    </div>
  );
}

/** `sinCopy`: dentro de la investigación de un producto no va «Mandar a «Para el copy»» (sus hallazgos ya van solos). */
export function VozResultado({ cid, r, c, producto, sinCopy = false }) {
  const v = r?.voz;
  // al imprimir, las frases de cada fila se ven abiertas
  useEffect(() => {
    const abrir = () => document.querySelectorAll('.vc-fila__citas').forEach((d) => d.setAttribute('open', ''));
    window.addEventListener('beforeprint', abrir);
    return () => window.removeEventListener('beforeprint', abrir);
  }, []);
  if (!v) return null;
  const listas = ['dolores', 'deseos', 'objeciones', 'ya_probo'].flatMap((k) => lista(v[k]));
  const max = Math.max(1, ...listas.map(puntaje));
  return (
    <>
      {sinCopy ? null : <MandarAlCopy cid={cid} c={c} producto={producto} />}
      <Cobertura r={r} />
      <section className="vc-masivos" aria-label="Dolor y deseo masivo">
        <Masivo etiqueta="Dolor masivo" sub="el problema que más gente tiene" x={v.dolor_masivo} tono="dolor" />
        <Masivo etiqueta="Deseo masivo" sub="lo que más gente quiere lograr" x={v.deseo_masivo} tono="deseo" />
      </section>
      <section className="ent-panel">
        <h2 className="ent-h2">Lo que más se repite</h2>
        <p className="vc-leyenda">Personas que lo dicen · qué tan fuerte lo sienten (1 de pasada, 10 desesperación)</p>
        <div className="vc-rankings">
          <Ranking titulo="Dolores" tipo="dolores" items={v.dolores} max={max} />
          <Ranking titulo="Deseos" tipo="deseos" items={v.deseos} max={max} />
          <Ranking titulo="Objeciones" tipo="objeciones" items={v.objeciones} max={max} nota="responder" />
          <Ranking titulo="Lo que ya probó" tipo="ya-probo" items={v.ya_probo} max={max} nota="por_que_no_sirvio" />
        </div>
      </section>
      <MapaLenguaje v={v} />
      <Frases v={v} />
    </>
  );
}

