// La columna de la derecha: lo que te necesita, la voz y la música, y el registro en frases simples.
import { useEffect, useRef, useState } from 'react';
import { AudioLines, CirclePause, EighthNotes, Hand, ImageIcon, ListChecks, Music, Pause, Play, RefreshCw, RotateCcw, ScanEye, ScrollText, Sparkles, TriangleAlert, Wallet, WifiOff } from 'lucide-react';
import { Boton, PuntoEstado, Tarjeta, TarjetaCabecera, VistaPrevia } from '../../componentes/index.js';
import { fechaRelativa } from '../../datos/formato.js';
import { pedirNuevo, useDatos } from '../../datos/api.js';
import { claveRegistro, haceSim } from './simulacion.js';
import { BotonDespues } from '../tablero/TeNecesitan.jsx';

// ---------------------------------------------------------------- te necesita

/** El porqué de un error: en palabras, lo que respondió el servicio tal cual y lo que se puede hacer. */
export function Causa({ causa }) {
  return (
    <div className="prod-causa">
      <p className="prod-causa__porque">
        <strong>Motivo:</strong> {causa.porque}
      </p>
      {causa.dijo ? (
        <p className="prod-causa__dijo">
          kie.ai respondió: <q>{causa.dijo}</q>
        </p>
      ) : null}
      {causa.hacer?.length ? (
        <>
          <strong className="prod-causa__titulo">Qué podemos hacer</strong>
          <ul className="prod-causa__hacer">
            {causa.hacer.map((h) => (
              <li key={h}>{h}</li>
            ))}
          </ul>
        </>
      ) : null}
    </div>
  );
}

/**
 * Una imagen que el modelo rechazó por su contenido (rutas/rechazo-imagen.js): la descripción que rechazó, para
 * cambiarla a mano o pedirle a la IA una versión que sí pase, y seguir. alSeguir: el «Continuar» de la tarjeta.
 */
export function RechazoImagen({ slug, alSeguir }) {
  const { datos } = useDatos(`rechazo-imagen:${slug}`, () => pedirNuevo(`/api/anuncios/${encodeURIComponent(slug)}/rechazo-imagen`));
  const pieza = datos?.pieza || null;
  const [texto, setTexto] = useState(null);
  const [ocupado, setOcupado] = useState(null); // 'ia' | 'guardar'
  const [nota, setNota] = useState(null); // { tono: 'ok' | 'error', texto }
  const clave = pieza?.clave || null;
  useEffect(() => {
    setTexto(null);
    setNota(null);
  }, [clave]);
  if (!pieza) return null;
  const valor = texto ?? pieza.prompt;
  const url = `/api/anuncios/${encodeURIComponent(slug)}/rechazo-imagen`;
  const sugerir = async () => {
    setOcupado('ia');
    setNota(null);
    try {
      const r = await pedirNuevo(`${url}/sugerir`, { metodo: 'POST', cuerpo: { clave, prompt: valor } });
      setTexto(r.prompt);
      setNota({ tono: 'ok', texto: r.motivo || 'Te dejé una versión nueva: revísala y toca «Guardar y continuar».' });
    } catch (e) {
      setNota({ tono: 'error', texto: e.message });
    }
    setOcupado(null);
  };
  const guardar = async () => {
    setOcupado('guardar');
    setNota(null);
    try {
      await pedirNuevo(url, { metodo: 'POST', cuerpo: { clave, prompt: valor } });
      await alSeguir?.();
    } catch (e) {
      setNota({ tono: 'error', texto: e.message });
    }
    setOcupado(null);
  };
  const igual = valor.trim() === pieza.prompt.trim();
  return (
    <div className="prod-rechazo">
      <strong className="prod-causa__titulo">Cambia la descripción de {pieza.que}</strong>
      {pieza.linea ? (
        <p className="prod-rechazo__linea">
          La voz dice: <q>{pieza.linea}</q>
        </p>
      ) : null}
      <textarea
        className="prod-rechazo__texto"
        rows={7}
        maxLength={6000}
        value={valor}
        disabled={Boolean(ocupado)}
        onChange={(e) => setTexto(e.target.value)}
        aria-label={`La descripción de ${pieza.que}`}
      />
      {nota ? (
        <p className={`prod-rechazo__nota prod-rechazo__nota--${nota.tono}`} role={nota.tono === 'error' ? 'alert' : 'status'}>
          {nota.texto}
        </p>
      ) : (
        <p className="prod-rechazo__nota">Así como está, el modelo la vuelve a rechazar. Cámbiala tú o pide una versión que sí pase.</p>
      )}
      <div className="prod-rechazo__acciones">
        <Boton variante="secundario" tamano="chico" icono={Sparkles} onClick={sugerir} cargando={ocupado === 'ia'} disabled={ocupado === 'guardar'}>
          Sugerir una versión que pase
        </Boton>
        <Boton variante="primario" tamano="chico" icono={RotateCcw} onClick={guardar} cargando={ocupado === 'guardar'} disabled={igual || ocupado === 'ia'}>
          Guardar y continuar
        </Boton>
      </div>
    </div>
  );
}

/** «12 créditos más» / «5 créditos menos» / «el mismo precio», con su equivalente en dólares. */
function diferenciaTexto(p) {
  if (p.diferencia === null || p.diferencia === undefined) return null;
  if (Math.abs(p.diferencia) < 0.005) return 'el mismo precio';
  const usd = Math.abs(p.diferenciaUsd ?? 0);
  return `${Math.abs(p.diferencia)} créditos ${p.diferencia > 0 ? 'más' : 'menos'} (US$${usd.toFixed(2)})`;
}

/**
 * Un clip cuyo modelo de video falló varias veces (lib/modelos-parecidos.js): dos modelos parecidos con lo que cuesta
 * ese clip con cada uno y la diferencia con el que falló. Elegir pide un sí con el precio a la vista y solo cambia el
 * modelo de ESE clip; el clip se pide (y se cobra) al seguir, con «Sí, usar … y continuar». Si no eliges nada, todo
 * sigue igual: «Continuar» lo intenta otra vez con el mismo modelo. alSeguir: el «Continuar» de la tarjeta.
 */
export function ModelosParecidos({ slug, alSeguir }) {
  const url = `/api/anuncios/${encodeURIComponent(slug)}/modelos-parecidos`;
  const { datos } = useDatos(`modelos-parecidos:${slug}`, () => pedirNuevo(url), { cadaMs: 15000 });
  const [eleccion, setEleccion] = useState(null); // { archivo, modelo }
  const [ocupado, setOcupado] = useState(false);
  const [nota, setNota] = useState(null); // { tono, texto }
  const ofertas = datos?.ofertas || [];
  if (!ofertas.length) return null;
  const elegir = async (o, p) => {
    setOcupado(true);
    setNota(null);
    try {
      await pedirNuevo(url, { metodo: 'POST', cuerpo: { archivo: o.archivo, modelo: p.modelo, creditos: p.creditos } });
      setEleccion(null);
      await alSeguir?.();
    } catch (e) {
      setNota({ tono: 'error', texto: e.message });
    }
    setOcupado(false);
  };
  return (
    <div className="prod-rechazo prod-parecidos">
      {ofertas.map((o) => {
        const abierta = eleccion?.archivo === o.archivo ? o.parecidos.find((p) => p.modelo === eleccion.modelo) : null;
        const difAbierta = abierta ? diferenciaTexto(abierta) : null;
        return (
          <div key={o.archivo} className="prod-parecidos__clip">
            <strong className="prod-causa__titulo">
              {o.que.charAt(0).toUpperCase() + o.que.slice(1)}: falló {o.veces} veces
            </strong>
            <p className="prod-rechazo__linea">
              Fallaron: {o.probados.map((x) => `${x.nombre} (${x.veces} ${x.veces === 1 ? 'vez' : 'veces'})`).join(', ')}. «Continuar» lo vuelve a pedir con {o.fallo.nombre}
              {o.fallo.creditos !== null ? `, que cuesta ${o.fallo.creditos} créditos` : ''}; o prueba uno parecido. No se cambia nada sin tu sí.
            </p>
            <ul className="prod-parecidos__lista">
              {o.parecidos.map((p) => {
                const dif = diferenciaTexto(p);
                return (
                  <li key={p.modelo} className="prod-parecidos__opcion">
                    <span className="prod-parecidos__nombre">
                      <strong>{p.nombre}</strong> · {p.creditos} créditos (US${p.usd.toFixed(2)}){dif ? ` · ${dif}` : ''}
                      {o.clase === 'toma' && !p.dialogo ? ' · sin voz propia' : ''}
                    </span>
                    <Boton
                      variante="secundario"
                      tamano="chico"
                      onClick={() => {
                        setNota(null);
                        setEleccion({ archivo: o.archivo, modelo: p.modelo });
                      }}
                      disabled={ocupado}
                    >
                      Usar este
                    </Boton>
                  </li>
                );
              })}
            </ul>
            {abierta ? (
              <div className="prod-parecidos__confirmar" role="group" aria-label="Confirmar el cambio de modelo">
                <p>
                  ¿Cambias {o.que} a <strong>{abierta.nombre}</strong>? Al seguir se pide de nuevo ese clip y se cobra a tu cuenta de kie.ai: unos{' '}
                  <strong>
                    {abierta.creditos} créditos (US${abierta.usd.toFixed(2)})
                  </strong>
                  {difAbierta ? `, ${difAbierta} que con ${o.fallo.nombre}` : ''}. Puede verse un poco distinto al resto de los clips; lo demás del anuncio no cambia.
                </p>
                <div className="prod-rechazo__acciones">
                  <Boton variante="fantasma" tamano="chico" onClick={() => setEleccion(null)} disabled={ocupado}>
                    Cancelar
                  </Boton>
                  <Boton variante="primario" tamano="chico" icono={RotateCcw} onClick={() => elegir(o, abierta)} cargando={ocupado}>
                    Sí, usar {abierta.nombre} y continuar
                  </Boton>
                </div>
              </div>
            ) : null}
          </div>
        );
      })}
      {nota ? (
        <p className={`prod-rechazo__nota prod-rechazo__nota--${nota.tono}`} role="alert">
          {nota.texto}
        </p>
      ) : null}
    </div>
  );
}

const ICONOS_NECESITA = { revision: ListChecks, cancion: EighthNotes, imagen: ImageIcon, error: TriangleAlert, saldo: Wallet, pausa: CirclePause, conexion: WifiOff, reintento: RefreshCw, aviso: ScanEye };

/**
 * Las tarjetas de lo que frena al anuncio. Cada una: { id, icono, titulo, texto, accion, alHacer,
 * iconoBoton, cargando?, secundaria?: { texto, href?, alHacer?, icono? }, tono?: 'aviso' (solo espera),
 * sobre? (el texto chico de arriba), despues?: { slug, titulo } (el botón «Terminar después») }.
 */
export function TeNecesita({ tarjetas }) {
  if (!tarjetas.length) return null;
  return (
    <div className="prod-necesita pila" style={{ '--hueco': '12px' }}>
      {tarjetas.map((t) => {
        const Icono = ICONOS_NECESITA[t.icono] || Hand;
        const suave = t.tono === 'aviso';
        return (
          <div key={t.id} className={`prod-necesita__tarjeta${suave ? ' prod-necesita__tarjeta--aviso' : ''}`} role={suave ? 'status' : 'alert'}>
            <span className="prod-necesita__icono" aria-hidden="true">
              <Icono size={18} strokeWidth={2.2} />
            </span>
            <div className="prod-necesita__textos">
              <span className="prod-necesita__sobre">
                {suave ? <PuntoEstado tono="aviso" /> : <PuntoEstado estado={t.icono === 'error' ? 'error' : 'te-necesita'} />} {t.sobre || (t.icono === 'error' ? 'Algo falló' : 'Te necesita')}
              </span>
              <strong className="prod-necesita__titulo">{t.titulo}</strong>
              <p className="prod-necesita__texto">{t.texto}</p>
              {t.causa ? <Causa causa={t.causa} /> : null}
              {t.rechazoImagen ? <RechazoImagen slug={t.rechazoImagen} alSeguir={t.alHacer} /> : null}
              {t.modelosParecidos ? <ModelosParecidos slug={t.modelosParecidos} alSeguir={t.alHacer} /> : null}
            </div>
            <div className="prod-necesita__acciones">
              {t.nota ? <span className="t-mini">{t.nota}</span> : null}
              {/* «Terminar después» (2026-11-21g): ya no te avisa, queda en «Para después» del tablero */}
              {t.despues ? <BotonDespues slug={t.despues.slug} titulo={t.despues.titulo} tamano="normal" /> : null}
              {t.secundaria ? (
                <Boton variante="fantasma" href={t.secundaria.href} onClick={t.secundaria.alHacer} icono={t.secundaria.icono}>
                  {t.secundaria.texto}
                </Boton>
              ) : null}
              <Boton variante={suave ? 'secundario' : 'primario'} onClick={t.alHacer} iconoDerecha={t.iconoBoton} cargando={t.cargando}>
                {t.accion}
              </Boton>
            </div>
          </div>
        );
      })}
    </div>
  );
}

// ---------------------------------------------------------------- voz y música

function FilaAudio({ icono: Icono, nombre, detalle, src, lista, tono, espera = 'Se está haciendo…' }) {
  const ref = useRef(null);
  const [sonando, setSonando] = useState(false);
  const [avance, setAvance] = useState(0);
  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    const alAvanzar = () => setAvance(el.duration ? el.currentTime / el.duration : 0);
    const alParar = () => setSonando(false);
    el.addEventListener('timeupdate', alAvanzar);
    el.addEventListener('pause', alParar);
    el.addEventListener('ended', alParar);
    return () => {
      el.removeEventListener('timeupdate', alAvanzar);
      el.removeEventListener('pause', alParar);
      el.removeEventListener('ended', alParar);
    };
  }, [src, lista]);
  const alternar = () => {
    const el = ref.current;
    if (!el) return;
    if (el.paused) {
      document.querySelectorAll('.prod-audio audio').forEach((x) => x !== el && x.pause());
      el.play().then(() => setSonando(true), () => setSonando(false));
    } else el.pause();
  };
  return (
    <div className={`prod-audio__fila${lista ? '' : ' prod-audio__fila--espera'}`} style={{ '--c-pista': tono }}>
      <span className="prod-audio__icono" aria-hidden="true">
        <Icono size={15} strokeWidth={2.2} />
      </span>
      <div className="prod-audio__textos">
        <span className="prod-audio__nombre">{nombre}</span>
        <span className="prod-audio__detalle">{lista ? detalle : espera}</span>
        <span className="prod-audio__onda" aria-hidden="true">
          {Array.from({ length: 34 }, (_, i) => (
            <i key={i} style={{ '--h': `${28 + Math.abs(Math.sin(i * 1.7 + nombre.length)) * 72}%`, '--on': i / 34 < avance ? 1 : 0 }} />
          ))}
        </span>
      </div>
      {lista && src ? (
        <>
          <Boton variante="secundario" tamano="chico" soloIcono icono={sonando ? Pause : Play} etiqueta={sonando ? `Pausar ${nombre}` : `Escuchar ${nombre}`} onClick={alternar} />
          <audio ref={ref} src={src} preload="none" />
        </>
      ) : (
        <PuntoEstado estado={lista ? 'listo' : espera === 'Se está haciendo…' ? 'generando' : 'en-cola'} />
      )}
    </div>
  );
}

/**
 * La voz y la música. Con `enVivo` (hay conductor) también se ven antes de existir: "Se está haciendo…"
 * mientras su paso corre; si todavía no le toca, cuándo llega ("Va primero", "Después de los videos").
 */
export function Audio({ a, vozLista, musicaLista, cantado, hablado, enVivo = null }) {
  const filas = [];
  const voz = a.audio?.voz;
  const musica = a.audio?.musica;
  if (cantado && a.audio?.cancion) filas.push({ icono: Music, nombre: a.audio.cancionTitulo ? `«${a.audio.cancionTitulo}»` : 'Tu canción', detalle: 'La canción que elegiste', src: a.audio.cancion, lista: true, tono: 'var(--pista-musica)' });
  if (!hablado && !cantado && (voz || enVivo))
    filas.push({
      icono: AudioLines,
      nombre: 'Voz en off',
      detalle: 'ElevenLabs · lista',
      src: voz,
      lista: Boolean(voz) && vozLista,
      tono: 'var(--pista-voz)',
      espera: enVivo?.vozHaciendo ? 'Se está haciendo…' : 'Va primero',
    });
  if (!cantado && (musica || (enVivo && !hablado)))
    filas.push({
      icono: Music,
      nombre: 'Música de fondo',
      detalle: 'Lista',
      src: musica,
      lista: Boolean(musica) && musicaLista,
      tono: 'var(--pista-musica)',
      espera: enVivo?.musicaHaciendo ? 'Se está haciendo…' : 'Después de los videos',
    });
  if (!filas.length) return null;
  return (
    <Tarjeta relleno="compacto" className="prod-audio">
      <TarjetaCabecera
        icono={AudioLines}
        tono="ok"
        titulo={hablado ? 'Música' : 'Voz y música'}
        subtitulo={enVivo ? 'La voz va primero: de ella salen los tiempos de cada toma.' : 'Van primero: no dependen de las imágenes.'}
      />
      <div className="pila" style={{ '--hueco': '10px' }}>
        {filas.map((f) => (
          <FilaAudio key={f.nombre} {...f} />
        ))}
      </div>
    </Tarjeta>
  );
}

// ---------------------------------------------------------------- registro

export function Registro({ entradas, simulando, tAhora, onAbrir, ejemplo, enVivo = false }) {
  return (
    <Tarjeta relleno="ninguno" className="prod-registro">
      <div className="prod-registro__cabecera">
        <TarjetaCabecera
          icono={ScrollText}
          tono="neutro"
          titulo="Registro"
          subtitulo={simulando || enVivo ? 'Lo que va pasando, en palabras simples.' : 'Lo que pasó con este anuncio, según sus archivos.'}
          acciones={ejemplo ? <VistaPrevia texto="Ejemplo" /> : null}
        />
      </div>
      {entradas.length ? (
        <ol className="prod-registro__lista" aria-live="polite">
          {entradas.map((e) => {
            const clave = claveRegistro(e);
            const cuando = simulando ? haceSim(tAhora - e.en) : fechaRelativa(e.fecha);
            const contenido = (
              <>
                <PuntoEstado estado={e.estado} />
                <span className="prod-registro__texto">{e.texto}</span>
                <span className="prod-registro__cuando t-num">{cuando}</span>
              </>
            );
            return (
              <li key={clave} className={`prod-registro__item prod-registro__item--${e.estado}${e.destacado ? ' prod-registro__item--destacado' : ''}${e.semaforo ? ` prod-registro__item--saldo-${e.semaforo}` : ''}`}>
                {e.pieza && onAbrir ? (
                  <button type="button" className="prod-registro__boton" onClick={() => onAbrir(e.pieza)}>
                    {contenido}
                  </button>
                ) : (
                  <div className="prod-registro__boton prod-registro__boton--quieto">{contenido}</div>
                )}
              </li>
            );
          })}
        </ol>
      ) : (
        <p className="prod-registro__vacio t-chico">Todavía no pasó nada. Las primeras líneas llegan en segundos.</p>
      )}
    </Tarjeta>
  );
}
