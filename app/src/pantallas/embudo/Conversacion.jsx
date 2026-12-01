// La conversación de venta por WhatsApp del embudo (2026-12-01): la escriben los agentes con la investigación,
// se revisa sola, se edita mensaje por mensaje, se reescribe por etapa y se exporta para la herramienta de WhatsApp.
import { useState } from 'react';
import { CircleAlert, Check, Copy, Download, LoaderCircle, MessageCircle, Pencil, Plus, RefreshCw, Sparkles, Trash2, X } from 'lucide-react';
import { AreaTexto, Boton, Selector, useAvisos } from '../../componentes/index.js';
import { pedirNuevo } from '../../datos/api.js';

const NOMBRE_IMAGEN = { hero: 'Hero', dolor: 'Punto de dolor', beneficios: 'Beneficios', ingredientes: 'Ingredientes', uso: 'Modo de uso' };
const OPC_IMAGEN = [{ valor: '', etiqueta: 'Sin imagen' }, ...Object.entries(NOMBRE_IMAGEN).map(([valor, etiqueta]) => ({ valor, etiqueta: `Imagen · ${etiqueta}` }))];

// *negrita* y _cursiva_ como en WhatsApp
function TextoWhatsApp({ texto }) {
  const partes = texto.split(/(\*[^*\n]+\*|_[^_\n]+_)/g);
  return <p className="wa-texto">{partes.map((p, i) => (/^\*.+\*$/.test(p) ? <strong key={i}>{p.slice(1, -1)}</strong> : /^_.+_$/.test(p) ? <em key={i}>{p.slice(1, -1)}</em> : p))}</p>;
}

function Mensaje({ m, n, c, imagenes, bloqueada, alGuardar, alBorrar }) {
  const { aviso } = useAvisos();
  const [editando, setEditando] = useState(false);
  const [borrador, setBorrador] = useState(m);
  const img = m.imagen ? imagenes[m.imagen] : null;
  const cuando = m.etapa === 'seguimiento' ? `Si no responde en ${m.horas} h` : c.cuando[m.cuando];
  const copiar = async () => {
    try { await navigator.clipboard.writeText(m.texto); aviso({ tipo: 'ok', titulo: 'Mensaje copiado' }); }
    catch { aviso({ tipo: 'error', titulo: 'No pude copiar', texto: 'Selecciona el texto y cópialo a mano.' }); }
  };
  if (editando) {
    return (
      <div className="wa-mensaje wa-mensaje--editando">
        <AreaTexto etiqueta={`Mensaje ${n}`} value={borrador.texto} onChange={(x) => setBorrador({ ...borrador, texto: x.target.value })} filas={6} maxLength={4000} />
        <div className="wa-editar__campos">
          <Selector etiqueta="Imagen que acompaña" value={borrador.imagen || ''} onChange={(x) => setBorrador({ ...borrador, imagen: x.target.value || null })} opciones={OPC_IMAGEN} />
          {m.etapa === 'seguimiento' ? (
            <label className="campo wa-horas">Horas sin respuesta<input type="number" min="1" max="240" value={borrador.horas} onChange={(x) => setBorrador({ ...borrador, horas: Number(x.target.value) })} /></label>
          ) : (
            <Selector etiqueta="Cuándo se envía" value={borrador.cuando} onChange={(x) => setBorrador({ ...borrador, cuando: x.target.value })} opciones={Object.entries(c.cuando).filter(([k]) => k !== 'sin-respuesta').map(([valor, etiqueta]) => ({ valor, etiqueta }))} />
          )}
        </div>
        <p className="em-ayuda">Variables: {'{nombre}'} (cliente) y {'{asesora}'} (quien atiende). Lo que va [entre corchetes] es un dato que falta completar. *Así* sale en negrita en WhatsApp.</p>
        <div className="em-seccion__acciones">
          <Boton variante="primario" icono={Check} disabled={bloqueada || !borrador.texto.trim()} onClick={async () => { if (await alGuardar(borrador)) setEditando(false); }}>Guardar</Boton>
          <Boton variante="fantasma" icono={X} onClick={() => { setBorrador(m); setEditando(false); }}>Cancelar</Boton>
        </div>
      </div>
    );
  }
  return (
    <div className="wa-mensaje" data-mensaje={m.id}>
      <span className="wa-cuando">{n}. {cuando}</span>
      <div className="wa-burbuja">
        {m.imagen ? (img ? <a href={img} target="_blank" rel="noopener noreferrer"><img src={img} alt={`Imagen ${NOMBRE_IMAGEN[m.imagen]}`} loading="lazy" /></a> : <span className="wa-sin-imagen">🖼 {NOMBRE_IMAGEN[m.imagen]} · genérala en la pestaña Imágenes</span>) : null}
        <TextoWhatsApp texto={m.texto} />
      </div>
      {m.objetivo ? <span className="wa-objetivo">{m.objetivo}</span> : null}
      <div className="wa-acciones">
        <button type="button" onClick={copiar} aria-label={`Copiar mensaje ${n}`}><Copy size={14} /> Copiar</button>
        <button type="button" disabled={bloqueada} onClick={() => { setBorrador(m); setEditando(true); }} aria-label={`Editar mensaje ${n}`}><Pencil size={14} /> Editar</button>
        <button type="button" disabled={bloqueada} onClick={alBorrar} aria-label={`Borrar mensaje ${n}`}><Trash2 size={14} /> Borrar</button>
      </div>
    </div>
  );
}

function Objecion({ o, bloqueada, alGuardar, alBorrar }) {
  const [editando, setEditando] = useState(!o.respuesta);
  const [b, setB] = useState(o);
  if (editando) return (
    <div className="wa-objecion wa-mensaje--editando">
      <AreaTexto etiqueta="Lo que dice el cliente" value={b.objecion} onChange={(x) => setB({ ...b, objecion: x.target.value })} filas={1} maxLength={200} />
      <AreaTexto etiqueta="Cómo responder" value={b.respuesta} onChange={(x) => setB({ ...b, respuesta: x.target.value })} filas={4} maxLength={1500} />
      <div className="em-seccion__acciones"><Boton variante="primario" icono={Check} disabled={bloqueada || !b.objecion.trim() || !b.respuesta.trim()} onClick={async () => { if (await alGuardar(b)) setEditando(false); }}>Guardar</Boton><Boton variante="fantasma" icono={X} onClick={() => (o.respuesta ? (setB(o), setEditando(false)) : alBorrar())}>Cancelar</Boton></div>
    </div>
  );
  return (
    <div className="wa-objecion">
      <strong>«{o.objecion}»</strong>
      <TextoWhatsApp texto={o.respuesta} />
      <div className="wa-acciones"><button type="button" disabled={bloqueada} onClick={() => { setB(o); setEditando(true); }}><Pencil size={14} /> Editar</button><button type="button" disabled={bloqueada} onClick={alBorrar}><Trash2 size={14} /> Borrar</button></div>
    </div>
  );
}

export function Conversacion({ e, recargar }) {
  const { aviso } = useAvisos();
  const c = e.conversacion;
  const [ocupado, setOcupado] = useState(false);
  const [indicaciones, setIndicaciones] = useState({});
  const [nuevaObjecion, setNuevaObjecion] = useState(false);
  const escribiendo = c.estado === 'escribiendo';
  const bloqueada = ocupado || escribiendo;
  const imagenes = Object.fromEntries(e.secciones.filter((s) => s.imagen?.url).map((s) => [s.id, s.imagen.url]));
  const API = `/api/embudos/${e.id}/conversacion`;

  const escribir = async (etapa = null) => {
    setOcupado(true);
    try { await pedirNuevo(API, { metodo: 'POST', cuerpo: { cv: c.cv, etapa, indicacion: etapa ? indicaciones[etapa] || '' : '' } }); await recargar(); }
    catch (x) { aviso({ tipo: 'error', titulo: 'No pude pedir la conversación', texto: x.message }); }
    finally { setOcupado(false); }
  };
  const guardar = async (mensajes, objeciones = c.objeciones) => {
    setOcupado(true);
    try { await pedirNuevo(API, { metodo: 'PUT', cuerpo: { cv: c.cv, mensajes, objeciones } }); await recargar(); return true; }
    catch (x) { aviso({ tipo: 'error', titulo: 'No se guardó', texto: x.message }); return false; }
    finally { setOcupado(false); }
  };
  const cambiarMensaje = (m) => guardar(c.mensajes.map((x) => (x.id === m.id ? m : x)));
  const borrarMensaje = (id) => guardar(c.mensajes.filter((x) => x.id !== id));
  const agregarMensaje = (etapa) => {
    const ultimo = [...c.mensajes].reverse().find((m) => m.etapa === etapa);
    const nuevo = { id: `m-n${Date.now().toString(36).slice(-8)}`, etapa, texto: 'Escribe aquí tu mensaje.', imagen: null, cuando: 'seguido', horas: etapa === 'seguimiento' ? (ultimo?.horas || 0) + 24 : null };
    const i = c.mensajes.lastIndexOf(ultimo);
    return guardar(i >= 0 ? [...c.mensajes.slice(0, i + 1), nuevo, ...c.mensajes.slice(i + 1)] : [...c.mensajes, nuevo]);
  };

  const cabecera = (
    <section className="em-config wa-cabecera">
      <div className="em-config__titulo"><MessageCircle size={22} /><div><h2>Conversación de venta por WhatsApp</h2><p>Saludo, dolor, prueba, oferta, cierre y seguimientos, escritos por tu equipo de WhatsApp con la investigación de {e.nombre}. Usa tu IA de Ajustes: no cobra en kie.ai ni envía mensajes.</p></div></div>
      {escribiendo ? <p className="em-textos-progreso" role="status"><LoaderCircle size={16} className="girando" /> {c.trabajo?.tipo === 'etapa' ? `Reescribiendo la etapa ${c.etapas.find((x) => x.id === c.trabajo.etapa)?.nombre}…` : 'Tu equipo está escribiendo la conversación (unos minutos)…'}</p> : null}
      {c.trabajo?.estado === 'error' ? <p role="alert" className="em-falta">{c.trabajo.error}</p> : null}
      <div className="em-barra">
        <span className="em-ayuda">{c.mensajes.length ? `${c.mensajes.length} mensajes · ${c.objeciones.length} respuestas a objeciones${c.editado ? ' · con tus cambios' : ''}` : 'Necesita la investigación del producto. Las imágenes del embudo se suman solas a sus mensajes.'}</span>
        <Boton variante={c.mensajes.length ? 'secundario' : 'primario'} icono={c.mensajes.length ? RefreshCw : Sparkles} disabled={bloqueada} cargando={ocupado && !escribiendo} onClick={() => { if (!c.mensajes.length || window.confirm('Se escribe toda la conversación de nuevo. La actual queda en el historial. ¿Seguir?')) escribir(); }}>{c.mensajes.length ? 'Escribir todo de nuevo' : 'Escribir la conversación'}</Boton>
      </div>
    </section>
  );
  if (!c.mensajes.length) return cabecera;

  const p = c.pruebas;
  return (
    <div className="pila wa" style={{ '--hueco': 'var(--e-5)' }}>
      {cabecera}
      <section className="wa-resumen">
        <div className="wa-tarjeta">
          <h3>Estrategia</h3>
          <dl>
            {c.estrategia.avatar ? <><dt>A quién le habla</dt><dd>{c.estrategia.avatar}</dd></> : null}
            {c.estrategia.angulo ? <><dt>Ángulo</dt><dd>{c.estrategia.angulo}</dd></> : null}
            {c.estrategia.tono ? <><dt>Tono</dt><dd>{c.estrategia.tono}</dd></> : null}
            {c.estrategia.oferta ? <><dt>Oferta</dt><dd>{c.estrategia.oferta}</dd></> : null}
          </dl>
          {c.estrategia.supuestos?.length ? <><h4>Supuestos (revísalos)</h4><ul>{c.estrategia.supuestos.map((s, i) => <li key={i}>{s}</li>)}</ul></> : null}
        </div>
        <div className={`wa-tarjeta${p.ok ? '' : ' wa-tarjeta--aviso'}`}>
          <h3>{p.ok ? <><Check size={16} /> Pruebas superadas</> : <><CircleAlert size={16} /> Corrige antes de exportar</>}</h3>
          {p.bloqueos.length ? <ul className="wa-bloqueos">{p.bloqueos.map((b, i) => <li key={i}>{b}</li>)}</ul> : null}
          {p.avisos.length ? <><h4>Para revisar</h4><ul>{p.avisos.map((a, i) => <li key={i}>{a}</li>)}</ul></> : <p className="em-ayuda">Sin avisos de largo, promesas ni imágenes faltantes.</p>}
          {p.pendientes.length ? <><h4>Datos por completar</h4><p className="wa-pendientes">{p.pendientes.map((x) => <code key={x}>{x}</code>)}</p></> : null}
        </div>
      </section>
      <section className="wa-exportar">
        <div><strong>Exportar a tu herramienta de WhatsApp</strong><p className="em-ayuda">Guía para pegar (TXT), flujo con disparadores e imágenes para automatizar (JSON) o respuestas rápidas (CSV). Descarga las imágenes en la pestaña Imágenes.{c.exportado ? ` Última exportación: ${new Date(c.exportado.fecha).toLocaleString('es-CO')}.` : ''}</p></div>
        <div className="em-seccion__acciones">{[['txt', 'Guía TXT'], ['json', 'Flujo JSON'], ['csv', 'Respuestas rápidas CSV']].map(([f, t]) => <Boton key={f} icono={Download} disabled={!p.ok || bloqueada} href={`${API}/exportar?formato=${f}`} download onClick={() => setTimeout(recargar, 800)}>{t}</Boton>)}</div>
      </section>
      {c.etapas.map((et) => {
        const ms = c.mensajes.filter((m) => m.etapa === et.id);
        return (
          <article key={et.id} className="em-seccion wa-etapa" id={`etapa-${et.id}`}>
            <header className="em-seccion__cabecera"><div><span>ETAPA {c.etapas.indexOf(et) + 1} DE {c.etapas.length}</span><h2>{et.nombre}</h2></div>{c.reescrituras[et.id] ? <span className="em-estado">Optimizada {c.reescrituras[et.id]} {c.reescrituras[et.id] === 1 ? 'vez' : 'veces'}</span> : null}</header>
            <div className="wa-etapa__cuerpo">
              <p className="em-objetivo">{et.objetivo}</p>
              <div className="wa-chat">
                {ms.length ? ms.map((m) => <Mensaje key={`${m.id}-${c.cv}`} m={m} n={c.mensajes.indexOf(m) + 1} c={c} imagenes={imagenes} bloqueada={bloqueada} alGuardar={cambiarMensaje} alBorrar={() => borrarMensaje(m.id)} />) : <p className="em-falta">Esta etapa no tiene mensajes.</p>}
              </div>
              <div className="wa-etapa__acciones">
                <Boton variante="fantasma" icono={Plus} disabled={bloqueada} onClick={() => agregarMensaje(et.id)}>Agregar mensaje</Boton>
                <details className="em-manual"><summary>Reescribir esta etapa con IA</summary>
                  <AreaTexto etiqueta={`Qué quieres mejorar · ${et.nombre}`} opcional value={indicaciones[et.id] || ''} onChange={(x) => setIndicaciones({ ...indicaciones, [et.id]: x.target.value })} maxLength={600} filas={2} disabled={bloqueada} placeholder="Ej.: más corto, más cercano, que pregunte por la ciudad antes del precio…" />
                  <Boton icono={Sparkles} disabled={bloqueada} onClick={() => escribir(et.id)}>Reescribir {et.nombre}</Boton>
                  <p className="em-ayuda">Las demás etapas no cambian. La versión anterior queda en el historial.</p>
                </details>
              </div>
            </div>
          </article>
        );
      })}
      <article className="em-seccion wa-etapa" id="etapa-objeciones">
        <header className="em-seccion__cabecera"><div><span>RESPUESTAS RÁPIDAS</span><h2>Objeciones</h2></div></header>
        <div className="wa-etapa__cuerpo">
          <p className="em-objetivo">Lo que suele frenar la compra y cómo responderlo, sacado de tu investigación.</p>
          <div className="wa-objeciones">
            {c.objeciones.map((o, i) => <Objecion key={`${i}-${c.cv}`} o={o} bloqueada={bloqueada} alGuardar={(b) => guardar(c.mensajes, c.objeciones.map((x, k) => (k === i ? b : x)))} alBorrar={() => guardar(c.mensajes, c.objeciones.filter((_, k) => k !== i))} />)}
            {nuevaObjecion ? <Objecion o={{ objecion: '', respuesta: '' }} bloqueada={bloqueada} alGuardar={async (b) => { const ok = await guardar(c.mensajes, [...c.objeciones, b]); if (ok) setNuevaObjecion(false); return ok; }} alBorrar={() => setNuevaObjecion(false)} /> : null}
          </div>
          <Boton variante="fantasma" icono={Plus} disabled={bloqueada || nuevaObjecion || c.objeciones.length >= 12} onClick={() => setNuevaObjecion(true)}>Agregar objeción</Boton>
        </div>
      </article>
    </div>
  );
}
