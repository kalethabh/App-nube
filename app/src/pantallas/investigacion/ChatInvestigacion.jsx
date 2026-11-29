// «Pregúntale a tu investigación» (2026-11-29e), al final de #/investigacion/:id. El usuario pidió «un chat al cual pueda
// seguir preguntándole, subiéndole imágenes de referencia, para que me dé los titulares (títulos, subtítulos y contenido
// para los ads)». La IA conoce la investigación (con lo resaltado primero), la competencia y sus ganchos validados, la
// ficha y las reglas de titulares de la app. Las propuestas llegan en tarjetas: ángulo, título, subtítulo y contenido,
// cada parte con «Copiar»; «Me gusta» / «No me gusta, porque…» se anota como aprendizaje de los textos.
// Servidor: lib/investigacion-chat.js (rutas en rutas/investigacion.js).
import { useEffect, useRef, useState } from 'react';
import { Copy, Download, Eraser, ImagePlus, Loader2, MessagesSquare, Mic, Paperclip, Send, Square, ThumbsDown, ThumbsUp } from 'lucide-react';
import { useAvisos } from '../../componentes/index.js';
import { invalidar, useDatos } from '../../datos/api.js';
import { apiInvestigacion, claveChatInvestigacion } from '../../datos/investigacion.js';
import { Adjunto, useDictado } from '../oficina/chat-comun.jsx';
import './chat-investigacion.css';

const MAX_ADJ = 6;
const LARGO = 4000;
const IDEAS = [
  { texto: 'Dame 5 titulares para Meta, con título, subtítulo y contenido' },
  { texto: 'Hazme titulares con la misma estructura de esta imagen', imagen: true },
  { texto: 'Dame 5 subtítulos para el dolor más fuerte del avatar' },
  { texto: 'Escríbeme un contenido largo (texto principal) para el anuncio' },
  { texto: '¿Qué ángulo me recomiendas probar primero y por qué?' },
];

const propuestaATexto = (p, n) => [`${n ? `${n}. ` : ''}${p.angulo ? `[${p.angulo}]` : ''}`.trim(), `TÍTULO: ${p.titulo}`, p.subtitulo ? `SUBTÍTULO: ${p.subtitulo}` : '', p.contenido ? `CONTENIDO:\n${p.contenido}` : ''].filter(Boolean).join('\n');
const todasATexto = (lista) => lista.map((p, i) => propuestaATexto(p, i + 1)).join('\n\n---\n\n');

function useCopiar() {
  const { aviso } = useAvisos();
  return async (texto, que = 'Copiado') => {
    try {
      await navigator.clipboard.writeText(texto);
      aviso({ tipo: 'exito', titulo: que });
    } catch {
      aviso({ tipo: 'error', titulo: 'No pude copiarlo', texto: 'Selecciónalo y cópialo a mano.' });
    }
  };
}

function descargar(nombre, texto) {
  const url = URL.createObjectURL(new Blob([texto], { type: 'text/plain;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = `${nombre.replace(/[\\/:*?"<>|]+/g, ' ').trim() || 'titulares'}.txt`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function Parte({ etiqueta, texto, clase, onCopiar }) {
  if (!texto) return null;
  return (
    <div className={`ic-parte ${clase}`}>
      <div className="ic-parte__cabeza">
        <span>{etiqueta}</span>
        <button type="button" onClick={() => onCopiar(texto, `${etiqueta} copiado`)} aria-label={`Copiar ${etiqueta.toLowerCase()}`} title={`Copiar ${etiqueta.toLowerCase()}`}>
          <Copy size={13} />
        </button>
      </div>
      <p>{texto}</p>
    </div>
  );
}

function Propuesta({ p, n, onCopiar, onCalificar }) {
  const [porque, setPorque] = useState(null); // null = cerrado
  const [ocupado, setOcupado] = useState(false);
  const calificar = async (gusta, motivo = '') => {
    setOcupado(true);
    try {
      await onCalificar(gusta, motivo);
      setPorque(null);
    } finally {
      setOcupado(false);
    }
  };
  return (
    <article className={`ic-prop${p.voto ? ` ic-prop--${p.voto}` : ''}`}>
      <header className="ic-prop__cabeza">
        <span className="ic-prop__n">{n}</span>
        {p.angulo ? <span className="ic-prop__angulo">{p.angulo}</span> : null}
      </header>
      <Parte etiqueta="Título" texto={p.titulo} clase="ic-parte--titulo" onCopiar={onCopiar} />
      <Parte etiqueta="Subtítulo" texto={p.subtitulo} clase="ic-parte--subtitulo" onCopiar={onCopiar} />
      <Parte etiqueta="Contenido" texto={p.contenido} clase="ic-parte--contenido" onCopiar={onCopiar} />
      <footer className="ic-prop__pie">
        <button type="button" className="ic-chico" onClick={() => onCopiar(propuestaATexto(p), 'Propuesta copiada')}>
          <Copy size={13} aria-hidden="true" /> Copiar todo
        </button>
        <span className="ic-prop__votos">
          <button type="button" className={`ic-voto${p.voto === 'si' ? ' ic-voto--activo' : ''}`} onClick={() => calificar(true)} disabled={ocupado} aria-pressed={p.voto === 'si'} aria-label="Me gusta" title="Me gusta (la app aprende)">
            <ThumbsUp size={14} />
          </button>
          <button type="button" className={`ic-voto ic-voto--no${p.voto === 'no' ? ' ic-voto--activo' : ''}`} onClick={() => setPorque(porque === null ? p.porque || '' : null)} disabled={ocupado} aria-pressed={p.voto === 'no'} aria-label="No me gusta" title="No me gusta (dime por qué y la app aprende)">
            <ThumbsDown size={14} />
          </button>
        </span>
      </footer>
      {p.voto === 'no' && p.porque && porque === null ? <p className="ic-prop__porque">No te gustó: {p.porque}</p> : null}
      {porque !== null ? (
        <form
          className="ic-prop__motivo"
          onSubmit={(e) => {
            e.preventDefault();
            if (porque.trim()) calificar(false, porque.trim());
          }}
        >
          <input autoFocus value={porque} maxLength={300} onChange={(e) => setPorque(e.target.value)} placeholder="¿Por qué no te gusta? (así aprendo)" aria-label="Por qué no te gusta" />
          <button type="submit" disabled={!porque.trim() || ocupado}>
            Listo
          </button>
        </form>
      ) : null}
    </article>
  );
}

/** id del producto · nombre (para el .txt) */
export function ChatInvestigacion({ id, nombre = '' }) {
  const { aviso } = useAvisos();
  const copiar = useCopiar();
  const clave = claveChatInvestigacion(id);
  const [texto, setTexto] = useState('');
  const [adjuntos, setAdjuntos] = useState([]);
  const [enviando, setEnviando] = useState(false);
  const [rapido, setRapido] = useState(false);
  const [encima, setEncima] = useState(false);
  const { datos, recargar } = useDatos(clave, () => apiInvestigacion.chat(id), { cadaMs: rapido ? 1500 : 20000 });
  const pensando = Boolean(datos?.pensando);
  const mensajes = datos?.mensajes || [];
  const lista = useRef(null);
  const elegir = useRef(null);
  const caja = useRef(null);
  const subiendo = adjuntos.some((a) => a.subiendo);
  const voz = useDictado({ texto, setTexto, aviso, urlVoz: `/api/investigacion/${encodeURIComponent(id)}/chat/voz` });
  const hablando = voz.estado !== 'quieto';
  useEffect(() => setRapido(pensando), [pensando]);
  useEffect(() => {
    // baja dentro del chat (no mueve la página)
    const el = lista.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [mensajes.length, pensando]);

  const agregar = async (archivos) => {
    const lista2 = [...archivos].slice(0, MAX_ADJ - adjuntos.length);
    for (const f of lista2) {
      const tmp = `t${Math.random().toString(36).slice(2)}`;
      setAdjuntos((x) => [...x, { id: tmp, nombre: f.name || 'archivo', tipo: f.type.startsWith('image/') ? 'imagen' : 'documento', subiendo: true }]);
      try {
        const r = await apiInvestigacion.adjuntarChat(id, f);
        setAdjuntos((x) => x.map((a) => (a.id === tmp ? r : a)));
      } catch (e) {
        setAdjuntos((x) => x.filter((a) => a.id !== tmp));
        aviso({ tipo: 'error', titulo: `No pude subir «${f.name}»`, texto: e.message });
      }
    }
  };
  const pegar = (e) => {
    const archivos = [...(e.clipboardData?.files || [])];
    if (!archivos.length) for (const it of e.clipboardData?.items || []) if (it.kind === 'file') {
      const f = it.getAsFile();
      if (f) archivos.push(f);
    }
    if (!archivos.length) return;
    e.preventDefault();
    agregar(archivos.map((f, i) => (f.name && f.name !== 'image.png' ? f : new File([f], `referencia-${Date.now()}-${i + 1}.${(f.type.split('/')[1] || 'png').replace('jpeg', 'jpg')}`, { type: f.type }))));
  };
  const enviar = async () => {
    const t = texto.trim();
    if ((!t && !adjuntos.length) || enviando || pensando || subiendo) return;
    setEnviando(true);
    try {
      if (voz.estado === 'escuchando' || voz.estado === 'grabando') voz.alternar();
      await apiInvestigacion.enviarChat(id, t, adjuntos.map((a) => a.id));
      setTexto('');
      setAdjuntos([]);
      setRapido(true);
      invalidar(clave);
      await recargar?.();
    } catch (e) {
      aviso({ tipo: 'error', titulo: 'No pude enviarlo', texto: e.message });
    } finally {
      setEnviando(false);
    }
  };
  const borrar = async () => {
    if (!window.confirm('¿Empezar de nuevo? Se borra esta conversación (lo que aprendió de tus «Me gusta» se queda).')) return;
    try {
      await apiInvestigacion.borrarChat(id);
      invalidar(clave);
      await recargar?.();
    } catch (e) {
      aviso({ tipo: 'error', titulo: 'No pude borrarla', texto: e.message });
    }
  };
  const calificar = async (m, i, gusta, porque) => {
    try {
      await apiInvestigacion.calificarChat(id, m.id, i, gusta, porque);
      invalidar(clave);
      await recargar?.();
      aviso({ tipo: 'exito', titulo: gusta ? 'Anotado: te gustó' : 'Anotado', texto: 'Los próximos textos lo tienen en cuenta.' });
    } catch (e) {
      aviso({ tipo: 'error', titulo: 'No pude guardarlo', texto: e.message });
    }
  };
  const idea = (i) => {
    setTexto(i.texto);
    if (i.imagen) elegir.current?.click();
    else caja.current?.focus();
  };

  return (
    <section
      className={`ic inv-solo-pantalla${encima ? ' ic--encima' : ''}`}
      aria-labelledby="ic-titulo"
      onDragOver={(e) => {
        if (![...e.dataTransfer.types].includes('Files')) return;
        e.preventDefault();
        setEncima(true);
      }}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) setEncima(false);
      }}
      onDrop={(e) => {
        e.preventDefault();
        setEncima(false);
        agregar(e.dataTransfer.files);
      }}
    >
      <header className="ic__cabeza">
        <span className="ic__icono" aria-hidden="true">
          <MessagesSquare size={20} strokeWidth={2} />
        </span>
        <div className="ic__textos">
          <h2 id="ic-titulo" className="ic__titulo">Pregúntale a tu investigación</h2>
          <p className="t-chico t-2">Pídele titulares, subtítulos y el contenido para tus anuncios, o pregúntale lo que quieras del avatar y la competencia. Súbele imágenes de anuncios que te gusten y te los arma con la misma estructura para tu producto.</p>
        </div>
        {mensajes.length ? (
          <button type="button" className="ic-chico" onClick={borrar} disabled={pensando}>
            <Eraser size={14} aria-hidden="true" /> Empezar de nuevo
          </button>
        ) : null}
      </header>

      <div ref={lista} className="ic__mensajes" role="log" aria-live="polite">
        {!mensajes.length && !pensando ? (
          <div className="ic__vacio">
            <p>Ya leí tu investigación y la de la competencia. ¿Qué te escribo?</p>
            <div className="ic__ideas">
              {IDEAS.map((i) => (
                <button key={i.texto} type="button" onClick={() => idea(i)} disabled={enviando}>
                  {i.imagen ? <ImagePlus size={14} aria-hidden="true" /> : null}
                  {i.texto}
                </button>
              ))}
            </div>
          </div>
        ) : null}
        {mensajes.map((m) => (
          <div key={m.id} className={`ic-msg ic-msg--${m.de === 'tu' ? 'tu' : 'ia'}`}>
            {m.adjuntos?.length ? (
              <div className="ic-msg__adjuntos">
                {m.adjuntos.map((a) =>
                  a.tipo === 'imagen' ? (
                    <a key={a.id} href={a.url} target="_blank" rel="noreferrer" className="ic-msg__foto">
                      <img src={a.url} alt={a.nombre} />
                    </a>
                  ) : (
                    <a key={a.id} href={a.url} target="_blank" rel="noreferrer">
                      <Adjunto a={a} />
                    </a>
                  ),
                )}
              </div>
            ) : null}
            {m.texto ? <p className="ic-msg__texto">{m.texto}</p> : null}
            {m.propuestas?.length ? (
              <div className="ic-props">
                <div className="ic-props__barra">
                  <strong>{m.propuestas.length} propuesta{m.propuestas.length > 1 ? 's' : ''}</strong>
                  <button type="button" className="ic-chico" onClick={() => copiar(todasATexto(m.propuestas), 'Todas copiadas')}>
                    <Copy size={13} aria-hidden="true" /> Copiar todas
                  </button>
                  <button type="button" className="ic-chico" onClick={() => descargar(`Titulares ${nombre} ${String(m.fecha || '').slice(0, 10)}`, todasATexto(m.propuestas))}>
                    <Download size={13} aria-hidden="true" /> Descargar .txt
                  </button>
                </div>
                <div className="ic-props__rejilla">
                  {m.propuestas.map((p, i) => (
                    <Propuesta key={i} p={p} n={i + 1} onCopiar={copiar} onCalificar={(gusta, porque) => calificar(m, i, gusta, porque)} />
                  ))}
                </div>
              </div>
            ) : null}
          </div>
        ))}
        {pensando ? (
          <div className="ic-msg ic-msg--ia ic-msg--pensando" aria-label="Escribiendo">
            <span /> <span /> <span /> <em>Leyendo tu investigación y escribiendo…</em>
          </div>
        ) : null}
      </div>

      {encima ? <div className="ic__soltar">Suelta aquí tu imagen de referencia</div> : null}
      <form
        className="ic__escribir"
        onSubmit={(e) => {
          e.preventDefault();
          enviar();
        }}
      >
        {adjuntos.length ? (
          <div className="ic__adjuntos">
            {adjuntos.map((a) => (
              <Adjunto key={a.id} a={a} onQuitar={a.subiendo ? null : () => setAdjuntos((x) => x.filter((y) => y.id !== a.id))} />
            ))}
          </div>
        ) : null}
        <div className="ic__fila">
          <input
            ref={elegir}
            type="file"
            multiple
            hidden
            accept="image/*,.pdf,.doc,.docx,.txt,.md,.csv"
            onChange={(e) => {
              agregar(e.target.files);
              e.target.value = '';
            }}
          />
          <button type="button" className="ic__boton" onClick={() => elegir.current?.click()} disabled={adjuntos.length >= MAX_ADJ} aria-label="Adjuntar una imagen de referencia o un documento" title="Adjuntar imagen de referencia, PDF o documento">
            <Paperclip size={16} />
          </button>
          <button
            type="button"
            className={`ic__boton${hablando ? ' ic__boton--activo' : ''}`}
            onClick={voz.alternar}
            disabled={voz.estado === 'transcribiendo'}
            aria-pressed={hablando}
            aria-label={hablando ? 'Terminar de dictar' : 'Dictar por voz'}
            title={hablando ? 'Terminar de dictar' : 'Dictar por voz'}
          >
            {voz.estado === 'transcribiendo' ? <Loader2 size={16} className="girando" /> : hablando ? <Square size={14} /> : <Mic size={16} />}
          </button>
          <textarea
            ref={caja}
            rows={2}
            maxLength={LARGO}
            value={texto}
            placeholder={hablando ? 'Te escucho… toca el cuadrado al terminar' : 'Pídele titulares o pregúntale algo… (puedes pegar una imagen)'}
            onChange={(e) => setTexto(e.target.value)}
            onPaste={pegar}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                enviar();
              }
            }}
            aria-label="Mensaje para tu investigación"
          />
          <button type="submit" className="ic__enviar" disabled={(!texto.trim() && !adjuntos.length) || enviando || pensando || subiendo} aria-label="Enviar">
            {enviando ? <Loader2 size={16} className="girando" /> : <Send size={16} />}
          </button>
        </div>
      </form>
    </section>
  );
}
