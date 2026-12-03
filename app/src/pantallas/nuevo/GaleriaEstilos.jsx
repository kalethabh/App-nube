// (2026-12-02) EL PASO 2 «ESTILO» DE NUEVO ANUNCIO: la galería que antes vivía en su propia pestaña (#/estilos). Los
// 13 estilos y Agregar, la continuidad y los especiales, con sus filtros por familia. Cada tarjeta reproduce su anuncio
// de muestra al pasar el mouse; al tocarla se elige (uno o varios) y con «Ver» se abre su detalle: el video grande,
// para qué sirve y sus subestilos, que se pueden elegir desde ahí.
// Los especiales no se eligen como un estilo más: «Clonar un video» vuelve al paso 1 para subir el video, la
// continuidad marca el Estilo Pixar con continuidad, el Sketch abre su pantalla y Más ganchos lleva a Mis anuncios.
// Los especiales no tienen muestra propia: usan un anuncio que ya hiciste, de tu GitHub, o la portada de la app.
import { useMemo, useState } from 'react';
import { ArrowRight, Check, Clapperboard, Copy, Eye, Hourglass, Laugh, Layers, Mic, Music, Repeat2, Sparkles, Target, Users, X } from 'lucide-react';
import { Boton, Chip, EsqueletoMiniaturas, MiniaturaVideo, Modal } from '../../componentes/index.js';
import { miniatura, useDatos, useEstilos } from '../../datos/api.js';
import { ir, rutas } from '../../datos/rutas.js';
import { CON_CONTINUIDAD, DETALLES, SUBESTILOS, disponible, iconoDe } from '../estilos/catalogo.js';
import '../estilos/estilos2.css';
import './galeria-estilos.css';

const FILTROS = [
  { id: 'todos', nombre: 'Todos', icono: Sparkles },
  { id: 'voz-en-off', nombre: 'Con narrador', icono: Mic },
  { id: 'hablado', nombre: 'Alguien habla', icono: Users },
  { id: 'cantado', nombre: 'Cantados', icono: Music },
  { id: 'referencia', nombre: 'Desde tu video', icono: Clapperboard },
  { id: 'especiales', nombre: 'Especiales', icono: Layers },
];

const ESPECIALES = [
  {
    clave: 'clonacion',
    nombre: 'Clonar un video',
    lema: 'La estructura de un anuncio que ya vende, con tu producto',
    icono: Copy,
    buscar: (a) => a.estilo === 'entrevista' && a.referencias?.length,
    comparar: true,
    // va con «Desde tu video», junto a Agregar
    familia: 'referencia',
    familiaNombre: 'Desde tu video',
    como: 'Subes el video (tuyo, de la competencia o uno ganador): la app copia cómo está armado, toma por toma, y lo rehace para tu producto en el estilo que elijas. Elige varios estilos para tener variaciones.',
    boton: 'Subir el video a clonar',
  },
  { clave: 'ganchos', nombre: 'Más ganchos', lema: 'El mismo anuncio con otros inicios', icono: Repeat2, buscar: (a) => a.estilo === 'zack-d-films', como: 'En la entrega de un anuncio con narrador que ya hiciste: «Más ganchos».', boton: 'Ir a Mis anuncios', href: () => rutas.anuncios() },
  { clave: 'sketch', nombre: 'Sketch de comedia', lema: 'Telenovela que no parece anuncio', icono: Laugh, buscar: (a) => a.estilo === 'sketch', como: 'Una telenovela de 1 minuto con diálogo: se burlan del problema y alguien le pasa tu producto como un secreto.', boton: 'Ir al Sketch de comedia', href: () => rutas.sketch() },
];

async function leerGithub() {
  const r = await fetch('/api/anuncios-github', { headers: { Accept: 'application/json' } });
  if (!r.ok) return { productos: [] };
  return r.json();
}

/** Las tarjetas de la galería: los estilos (con su muestra o uno tuyo de GitHub), la continuidad y los especiales. */
function useTarjetas() {
  const { datos, cargando, error, recargar } = useEstilos();
  const { datos: gh } = useDatos('anuncios-github', leerGithub, { cadaMs: 300000 });
  const tarjetas = useMemo(() => {
    const deGithub = (gh?.productos || []).flatMap((p) => p.anuncios);
    const videoDe = (a) => (a ? { video: a.versiones?.[0]?.url || null, imagen: a.portada || null, referencia: a.referencias?.[0]?.url || null } : {});
    const estilos = (datos?.estilos || []).map((e) => {
      const propio = !e.muestra?.video ? videoDe(deGithub.find((a) => a.estilo === e.clave)) : {};
      const continuidad = e.clave === 'continuidad';
      return {
        clave: e.clave,
        nombre: e.nombre,
        lema: e.lema,
        descripcion: e.descripcion,
        familia: continuidad ? 'especiales' : e.familia,
        familiaNombre: e.familiaNombre,
        video: e.muestra?.video || propio.video || null,
        imagen: e.muestra?.imagen || propio.imagen || null,
        listo: continuidad || disponible(e.clave),
        especial: continuidad,
        boton: continuidad ? 'Elegir Estilo Pixar con continuidad' : undefined,
      };
    });
    const especiales = ESPECIALES.map((x) => {
      const propio = videoDe(deGithub.find(x.buscar));
      return { familia: 'especiales', familiaNombre: 'Especial', ...x, especial: true, listo: true, ...propio, imagen: propio.imagen || datos?.especiales?.[x.clave]?.imagen || null };
    });
    // «Clonar un video» va justo después de «Agregar» (los dos parten de un video tuyo)
    const clonar = especiales.filter((x) => x.clave === 'clonacion');
    const i = estilos.findIndex((x) => x.clave === 'agregar');
    const lista = i >= 0 ? [...estilos.slice(0, i + 1), ...clonar, ...estilos.slice(i + 1)] : [...clonar, ...estilos];
    return [...lista, ...especiales.filter((x) => x.clave !== 'clonacion')];
  }, [datos, gh]);
  return { tarjetas, cargando: cargando && !datos, error, recargar };
}

/** Los subestilos de un estilo, para elegir uno (o «Que decida la IA») desde el detalle. */
function Subestilos({ clave, valor, onElegir, bloqueado }) {
  const subs = SUBESTILOS[clave] || [];
  if (!subs.length) return null;
  return (
    <div className="es2-subs">
      <span className="es2-subs__titulo">Subestilo · sacado de anuncios reales que venden</span>
      <div className="eg-subs" role="radiogroup" aria-label="Subestilo">
        <button type="button" role="radio" aria-checked={!valor} className="eg-sub eg-sub--ia" disabled={bloqueado} onClick={() => onElegir(null)}>
          <span className="eg-sub__icono" aria-hidden="true">
            <Sparkles size={14} strokeWidth={2.2} />
          </span>
          Que decida la IA
        </button>
        {subs.map((s) => (
          <button key={s.id} type="button" role="radio" aria-checked={valor === s.nombre} className="eg-sub" disabled={bloqueado} onClick={() => onElegir(s.nombre)}>
            <img src={`/subestilos/${clave}/${s.id}/vista.jpg`} alt="" loading="lazy" />
            {s.nombre}
          </button>
        ))}
      </div>
    </div>
  );
}

/** El detalle de un estilo, en una ventana: el video grande, tres datos, sus subestilos y un solo botón. */
function Detalle({ e, elegido, fijo, subestilo, onCerrar, onAlternar, onSubestilo, onEspecial }) {
  if (!e) return null;
  const d = DETALLES[e.clave] || {};
  const Icono = e.icono || iconoDe(e.clave, e.familia);
  let boton;
  if (e.especial) {
    boton = (
      <Boton variante="primario" tamano="grande" iconoDerecha={ArrowRight} onClick={() => onEspecial(e)}>
        {e.boton}
      </Boton>
    );
  } else if (!e.listo) {
    boton = (
      <Boton variante="secundario" tamano="grande" icono={Hourglass} disabled>
        Muy pronto
      </Boton>
    );
  } else if (fijo) {
    boton = <p className="es2-nota">Este estilo ya tiene su guion: lo ves en el paso 3.</p>;
  } else if (elegido) {
    boton = (
      <div className="fila fila--envolver" style={{ '--hueco': '8px' }}>
        <Boton variante="primario" tamano="grande" icono={Check} onClick={onCerrar}>
          Listo
        </Boton>
        <Boton variante="fantasma" tamano="grande" icono={X} onClick={() => onAlternar(e.clave)}>
          Quitar de mi anuncio
        </Boton>
      </div>
    );
  } else {
    boton = (
      <Boton variante="primario" tamano="grande" icono={Check} onClick={() => onAlternar(e.clave)}>
        Elegir este estilo
      </Boton>
    );
  }
  return (
    <Modal abierto={Boolean(e)} onCerrar={onCerrar} titulo={e.nombre} descripcion={e.lema} icono={Icono} tamano="grande">
      <div className="es2-detalle">
        {e.comparar && e.referencia ? (
          <div className="es2-comparar">
            <figure>
              <video src={e.referencia} autoPlay muted loop playsInline controls />
              <figcaption>El original</figcaption>
            </figure>
            <figure>
              <video src={e.video} poster={e.imagen ? miniatura(e.imagen, 480) : undefined} autoPlay muted loop playsInline controls />
              <figcaption>Tu clon</figcaption>
            </figure>
          </div>
        ) : (
          <div className="es2-detalle__video">
            {e.video ? (
              <video key={e.video} src={e.video} poster={e.imagen ? miniatura(e.imagen, 480) : undefined} autoPlay muted loop playsInline controls />
            ) : e.imagen ? (
              <img src={miniatura(e.imagen, 480)} alt="" />
            ) : null}
          </div>
        )}
        <div className="es2-detalle__texto">
          {e.descripcion ? <p className="es2-detalle__descripcion">{e.descripcion}</p> : null}
          <dl className="es2-datos">
            {(e.como
              ? [[e.clave === 'clonacion' ? 'Cómo funciona' : 'Dónde se usa', e.como, Target]]
              : [
                  ['Quién habla', d.quienHabla, Mic],
                  ['Ideal para', d.idealPara, Target],
                  ['Tono', d.tono, Sparkles],
                ]
            )
              .filter(([, v]) => v)
              .map(([k, v, I]) => (
                <div key={k} className="es2-dato">
                  <dt>
                    <I size={14} strokeWidth={2.2} aria-hidden="true" /> {k}
                  </dt>
                  <dd>{v}</dd>
                </div>
              ))}
          </dl>
          {e.listo && !e.especial ? <Subestilos clave={e.clave} valor={subestilo} bloqueado={fijo} onElegir={(nombre) => onSubestilo(e.clave, nombre)} /> : null}
          {CON_CONTINUIDAD.includes(e.clave) ? <p className="es2-nota">Se puede hacer con continuidad: sin un solo corte. Lo activas en el paso 3.</p> : null}
          {boton}
        </div>
      </div>
    </Modal>
  );
}

/**
 * elegidos   claves de los estilos marcados          fijos       los que ya tienen guion (no se pueden quitar)
 * ajustes    { clave: ajuste } (para ver el subestilo elegido)
 * alternar(clave) · elegirSubestilo(clave, nombre|null) · elegirContinuidad() · onClonar()
 */
export function GaleriaEstilos({ elegidos, fijos, ajustes, alternar, elegirSubestilo, elegirContinuidad, onClonar }) {
  const { tarjetas, cargando, error, recargar } = useTarjetas();
  const [filtro, setFiltro] = useState('todos');
  const [abiertoClave, setAbiertoClave] = useState(null);
  const abierto = tarjetas.find((t) => t.clave === abiertoClave) || null;

  const especial = (t) => {
    setAbiertoClave(null);
    if (t.clave === 'clonacion') onClonar();
    else if (t.clave === 'continuidad') elegirContinuidad();
    else if (t.href) ir(t.href());
  };

  if (error) {
    return (
      <div className="eg-error" role="alert">
        <p>No pude cargar los estilos. {error.message}</p>
        <Boton variante="secundario" onClick={recargar}>
          Reintentar
        </Boton>
      </div>
    );
  }

  const visibles = tarjetas.filter((t) => filtro === 'todos' || t.familia === filtro);
  return (
    <section className="eg" aria-label="Elige el estilo">
      <div className="eg-cabeza">
        <div className="es2-filtros eg-filtros" role="group" aria-label="Filtrar estilos">
          {FILTROS.map((f) => (
            <Chip key={f.id} activo={filtro === f.id} onClick={() => setFiltro(f.id)} icono={f.icono} contador={f.id === 'todos' ? tarjetas.length : tarjetas.filter((t) => t.familia === f.id).length}>
              {f.nombre}
            </Chip>
          ))}
        </div>
        <p className="eg-ayuda">Toca para elegir uno o varios: cada uno sale como su propio anuncio. Pasa el mouse para verlo en movimiento.</p>
      </div>
      {cargando ? (
        <EsqueletoMiniaturas cantidad={10} min={200} />
      ) : (
        <div className="es2-rejilla" key={filtro}>
          {visibles.map((t, i) => {
            const Icono = t.icono || iconoDe(t.clave, t.familia);
            const sel = elegidos.includes(t.clave);
            const fijo = fijos.includes(t.clave);
            const sub = sel ? ajustes[t.clave]?.preguntas?.subestilo : null;
            const alTocar = t.especial || !t.listo ? () => setAbiertoClave(t.clave) : fijo ? undefined : () => alternar(t.clave);
            return (
              <div key={t.clave} className={`eg-tarjeta${sel ? ' eg-tarjeta--sel' : ''}${t.listo ? '' : ' eg-tarjeta--pronto'}`} style={{ animationDelay: `${Math.min(i, 14) * 30}ms` }}>
                <MiniaturaVideo
                  className="es2-tarjeta"
                  relacion="4 / 5" /* (AG-diseno) más baja: el nombre se ve sin desplazar */
                  imagen={t.imagen ? miniatura(t.imagen, 480) : null}
                  video={t.video}
                  // (AG-diseno) el nombre va sobre la imagen, abajo: se ve sin desplazar
                  etiqueta={
                    <span className="eg-nombre">
                      <strong className="eg-nombre__titulo">{t.nombre}</strong>
                      <span className="eg-nombre__lema">{sub || t.lema}</span>
                    </span>
                  }
                  seleccionada={sel}
                  atenuada={!t.listo}
                  insignia={
                    sel ? (
                      <span className="nv-estilo__check" aria-hidden="true">
                        <Check size={14} strokeWidth={3} />
                      </span>
                    ) : t.listo ? null : (
                      <span className="nv-pronto">
                        <Hourglass size={11} strokeWidth={2.4} aria-hidden="true" /> Muy pronto
                      </span>
                    )
                  }
                  onClick={alTocar}
                  aria-pressed={t.especial || !t.listo ? undefined : sel}
                  aria-label={`${t.nombre}: ${t.lema}. ${t.especial ? 'Ver cómo funciona' : !t.listo ? 'Muy pronto' : fijo ? 'Ya tiene su guion' : sel ? 'Elegido, tocar para quitarlo' : 'Tocar para elegir'}`}
                />
                <button type="button" className="eg-ver" onClick={() => setAbiertoClave(t.clave)} aria-label={`Ver el detalle de ${t.nombre}`} title="Ver el detalle">
                  {t.especial ? <Icono size={14} strokeWidth={2.2} aria-hidden="true" /> : <Eye size={14} strokeWidth={2.2} aria-hidden="true" />}
                </button>
              </div>
            );
          })}
          {!visibles.length ? (
            <p className="es2-vacio">
              <Clapperboard size={16} aria-hidden="true" /> No hay estilos en este grupo.
            </p>
          ) : null}
        </div>
      )}
      <Detalle
        e={abierto}
        elegido={abierto ? elegidos.includes(abierto.clave) : false}
        fijo={abierto ? fijos.includes(abierto.clave) : false}
        subestilo={abierto ? ajustes[abierto.clave]?.preguntas?.subestilo ?? null : null}
        onCerrar={() => setAbiertoClave(null)}
        onAlternar={(c) => {
          alternar(c);
          setAbiertoClave(null);
        }}
        onSubestilo={elegirSubestilo}
        onEspecial={especial}
      />
    </section>
  );
}
