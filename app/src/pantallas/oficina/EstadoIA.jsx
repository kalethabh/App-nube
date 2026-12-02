// ESTADO DE LA IA (2026-12-01a, pedido: «un Estado de la IA en tiempo real, con la opción de otro modelo cuando uno
// falla varias veces»). Un chip arriba en la Oficina con el estado general y, al tocarlo, un panel con la IA que
// escribe (Claude o ChatGPT), los modelos de imagen y video (kie.ai) y la voz. Si algo falla varias veces seguidas, el
// servidor propone pasarse a otro y aquí aparece con un botón: nada se cambia sin que lo toques.
// Servidor: GET /api/oficina/estado-ia · GET /api/oficina/estado-ia/en-vivo (SSE) · POST /api/oficina/estado-ia/cambiar
// (lib/estado-ia.js). Si la conexión en vivo no se puede, pregunta cada 30 s.
import { useEffect, useState } from 'react';
import { Cpu, ExternalLink, RefreshCw, Shuffle, X } from 'lucide-react';
import { Boton, useAvisos } from '../../componentes/index.js';
import { pedirNuevo } from '../../datos/api.js';
import { fechaRelativa } from '../../datos/formato.js';

const URL = '/api/oficina/estado-ia';
const TEXTO = { operativo: 'Funciona', lento: 'Lento', degradado: 'Con fallas', caido: 'Sin respuesta', desconocido: 'Sin revisar' };
const GENERAL = { operativo: 'IA funcionando', lento: 'IA lenta', degradado: 'IA con fallas', caido: 'IA caída', desconocido: 'IA: revisando…' };
const TONO = { operativo: 'ok', lento: 'aviso', degradado: 'aviso', caido: 'error', desconocido: 'neutro' };

/** El estado de la IA, en vivo. -> { datos, enVivo, recargar } */
export function useEstadoIA() {
  const [datos, setDatos] = useState(null);
  const [enVivo, setEnVivo] = useState(false);
  const recargar = async (fresco = false) => {
    try {
      setDatos(await pedirNuevo(`${URL}${fresco ? '?fresco=1' : ''}`));
    } catch {
      /* se ve lo de antes; la próxima vuelta lo intenta de nuevo */
    }
  };
  useEffect(() => {
    let t = null;
    let fuente = null;
    const preguntar = () => {
      if (t) return;
      recargar();
      t = setInterval(() => recargar(), 30000);
    };
    if (typeof EventSource === 'function') {
      fuente = new EventSource(`${URL}/en-vivo`);
      fuente.onmessage = (e) => {
        try {
          setDatos(JSON.parse(e.data));
          setEnVivo(true);
        } catch {
          /* un mensaje roto: llega el siguiente */
        }
      };
      fuente.onopen = () => {
        setEnVivo(true);
        if (t) clearInterval(t);
        t = null;
      };
      fuente.onerror = () => {
        setEnVivo(false);
        preguntar();
      };
    } else preguntar();
    return () => {
      fuente?.close();
      if (t) clearInterval(t);
    };
  }, []);
  return { datos, setDatos, enVivo, recargar };
}

/** El chip de arriba: el estado general y cuántas propuestas hay. */
export function ChipEstadoIA({ datos, onAbrir }) {
  const g = datos?.general || 'desconocido';
  const n = datos?.sugerencias?.length || 0;
  return (
    <button type="button" className={`of-chip of-chip--boton of-ia-chip of-ia-chip--${TONO[g]}`} onClick={onAbrir} title="Estado de la IA en tiempo real">
      <i className={`of-ia-punto of-ia-punto--${TONO[g]}`} aria-hidden="true" />
      {GENERAL[g]}
      {n ? <span className="of-ia-chip__cuenta">{n === 1 ? '1 propuesta' : `${n} propuestas`}</span> : null}
    </button>
  );
}

function Fila({ nombre, estado, detalle, extra, enlace }) {
  return (
    <li className="of-ia-fila">
      <i className={`of-ia-punto of-ia-punto--${TONO[estado] || 'neutro'}`} aria-hidden="true" />
      <div className="of-ia-fila__textos">
        <strong>
          {nombre} {extra}
        </strong>
        {detalle ? <span>{detalle}</span> : null}
      </div>
      <span className={`of-ia-fila__estado of-ia-fila__estado--${TONO[estado] || 'neutro'}`}>{TEXTO[estado] || estado}</span>
      {enlace ? (
        <a className="of-ia-fila__enlace" href={enlace} target="_blank" rel="noreferrer" aria-label={`Página de estado de ${nombre}`}>
          <ExternalLink size={13} aria-hidden="true" />
        </a>
      ) : null}
    </li>
  );
}

export function PanelEstadoIA({ datos, enVivo, onDatos, onRecargar, onCerrar }) {
  const { aviso } = useAvisos();
  const [cambiando, setCambiando] = useState(null);
  const [revisando, setRevisando] = useState(false);
  const cambiar = async (s) => {
    setCambiando(s.id);
    try {
      onDatos(await pedirNuevo(`${URL}/cambiar`, { metodo: 'POST', cuerpo: s.accion }));
      aviso({ tipo: 'exito', titulo: 'Listo', texto: s.accion.tipo === 'motor' ? `Desde ahora escribe ${s.boton.replace(/^Usar /, '')}.` : `${s.boton.replace(/^Usar /, '')} queda elegido en Ajustes › Modelos.` });
    } catch (e) {
      aviso({ tipo: 'error', titulo: 'No pude cambiarlo', texto: e.message });
    } finally {
      setCambiando(null);
    }
  };
  const revisar = async () => {
    setRevisando(true);
    await onRecargar(true);
    setRevisando(false);
  };
  const usados = (datos?.modelos || []).filter((m) => m.enUso);
  const otros = (datos?.modelos || []).filter((m) => !m.enUso);
  return (
    <aside className="of-panel of-ia" style={{ '--color': 'var(--acento, #60a5fa)' }}>
      <header className="of-panel__cabeza">
        <div className="of-panel__quien">
          <span className="of-cabeza__sobre">
            <Cpu size={12} aria-hidden="true" /> Estado de la IA
          </span>
          <strong>{GENERAL[datos?.general || 'desconocido']}</strong>
          <span>
            {enVivo ? 'En vivo' : 'Se revisa cada 30 s'}
            {datos?.revisado ? ` · revisado ${fechaRelativa(datos.revisado)}` : ''}
          </span>
        </div>
        <button type="button" className="of-panel__cerrar" onClick={onCerrar} aria-label="Cerrar">
          <X size={16} />
        </button>
      </header>

      {datos?.sugerencias?.length ? (
        <section className="of-panel__seccion">
          <h3 className="of-panel__titulo of-panel__titulo--rojo">Te propongo cambiar</h3>
          {datos.sugerencias.map((s) => (
            <div key={s.id} className="of-ia-propuesta">
              <strong>{s.titulo}</strong>
              {s.detalle ? <span>{s.detalle}</span> : null}
              {s.nota ? <small>{s.nota}</small> : null}
              {s.listo ? (
                <Boton variante="primario" tamano="chico" icono={Shuffle} cargando={cambiando === s.id} disabled={Boolean(cambiando)} onClick={() => cambiar(s)}>
                  {s.boton}
                </Boton>
              ) : (
                <a className="of-chip of-chip--enlace" href="#/ajustes">
                  Ir a Ajustes › Conexiones
                </a>
              )}
            </div>
          ))}
        </section>
      ) : null}

      <section className="of-panel__seccion">
        <h3 className="of-panel__titulo">La IA que escribe</h3>
        <ul className="of-ia-lista">
          {(datos?.escribe || []).map((x) => (
            <Fila key={x.id} nombre={x.nombre} estado={x.estado} detalle={x.detalle} enlace={x.enlace} extra={x.elegido ? <span className="of-chip of-ia-elegida">la tuya</span> : null} />
          ))}
        </ul>
      </section>

      <section className="of-panel__seccion">
        <h3 className="of-panel__titulo">Imágenes, videos y música</h3>
        <ul className="of-ia-lista">
          {datos?.kie ? <Fila nombre="kie.ai" estado={datos.kie.estado} detalle={datos.kie.detalle} enlace={datos.kie.enlace} /> : null}
          {usados.map((m) => (
            <Fila key={m.nombre} nombre={m.nombre} estado={m.estado} detalle={m.detalle} extra={<span className="of-chip of-ia-elegida">elegido</span>} />
          ))}
          {otros.map((m) => (
            <Fila key={m.nombre} nombre={m.nombre} estado={m.estado} detalle={m.detalle} />
          ))}
        </ul>
        {!datos?.modelos?.length ? <p className="of-panel__vacio">Todavía no hay generaciones en los últimos 7 días para medir cada modelo.</p> : null}
      </section>

      {datos?.voz ? (
        <section className="of-panel__seccion">
          <h3 className="of-panel__titulo">Voz</h3>
          <ul className="of-ia-lista">
            <Fila nombre="ElevenLabs" estado={datos.voz.estado} detalle={datos.voz.detalle} enlace={datos.voz.enlace} />
          </ul>
        </section>
      ) : null}

      <p className="of-panel__vacio">
        Si la IA que elegiste falla {datos?.varias || 3} veces seguidas, o un modelo necesita reintentos en la mitad de sus piezas recientes, aquí te propongo otro. Nada se cambia sin que lo toques.
      </p>
      <Boton variante="secundario" tamano="chico" icono={RefreshCw} cargando={revisando} onClick={revisar}>
        Revisar ahora
      </Boton>
    </aside>
  );
}
