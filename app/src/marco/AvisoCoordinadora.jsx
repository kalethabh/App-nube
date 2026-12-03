// LA COORDINADORA EN CUALQUIER PANTALLA (2026-11-20j, «algo flotante o una notificación en cualquier parte donde la
// coordinadora me escriba o necesite alguna aprobación»): una burbuja abajo a la derecha con su cara y un número (sus
// mensajes que no has leído + lo que espera tu sí). Cuando te escribe sola (un guion listo con su costo, algo que
// terminó o se frenó) sale una tarjeta con lo que dice; si es una aprobación, con «Dale» ahí mismo. Tocar la burbuja
// abre su chat, el mismo de la oficina (Chat.jsx): le respondes sin salir de donde estás. Desde la fase 3 del
// rediseño (2026-12-02) vive en la barra de arriba (BarraArriba.jsx) en vez de flotar abajo a la derecha tapando botones.
// En la oficina no sale (allí está su chat). Lo leído se recuerda en este navegador (coordinadora:visto).
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { pedirNuevo, useDatos } from '../datos/api.js';
import { Chat } from '../pantallas/oficina/Chat.jsx';
import { Cara } from '../pantallas/oficina/Cara.jsx';
import '../pantallas/oficina/caras.css';
import '../pantallas/oficina/oficina.css';
import './aviso-coordinadora.css';

const VISTO = 'coordinadora:visto';
const leer = () => {
  try {
    return localStorage.getItem(VISTO) || '';
  } catch {
    return '';
  }
};
const guardar = (v) => {
  try {
    localStorage.setItem(VISTO, v);
  } catch {
    /* sin almacenamiento */
  }
};
const dinero = (n) => `US$${(Math.round(Number(n) * 100) / 100).toFixed(2)}`;

export function AvisoCoordinadora({ oculto = false }) {
  // (fase 3) vive en la barra de arriba; su aviso y su chat bajan desde su botón
  const { datos, recargar } = useDatos('oficina:chat', () => pedirNuevo('/api/oficina/chat'), { cadaMs: 8000 });
  const [abierto, setAbierto] = useState(false);
  const [visto, setVisto] = useState(leer);
  const [tarjeta, setTarjeta] = useState(null); // el último mensaje que llegó solo
  const [enviando, setEnviando] = useState(false);
  const ultimoAvisado = useRef(null);
  const mensajes = datos?.mensajes || [];
  const pendientes = datos?.pendientes || [];
  const quien = datos?.coordinadora || { nombre: 'Coordinadora', avatar: '👩‍💼', color: '#b08a45' };
  const ultimo = mensajes.at(-1) || null;

  // sus mensajes que no leíste (después del último que viste)
  const k = visto ? mensajes.findIndex((m) => m.id === visto) : -1;
  const sinLeer = (k >= 0 ? mensajes.slice(k + 1) : visto ? [] : mensajes).filter((m) => m.de === 'coordinadora').length;
  const numero = sinLeer + pendientes.length;

  // la primera vez: lo que ya había se da por leído (no aparece una tarjeta de mensajes viejos)
  useEffect(() => {
    if (!visto && ultimo) {
      guardar(ultimo.id);
      setVisto(ultimo.id);
    }
  }, [visto, ultimo]);
  // abierto: todo leído
  useEffect(() => {
    if (abierto && ultimo && ultimo.id !== visto) {
      guardar(ultimo.id);
      setVisto(ultimo.id);
    }
  }, [abierto, ultimo, visto]);
  // llegó un mensaje suyo nuevo: la tarjeta, unos segundos (las aprobaciones se quedan hasta que respondas)
  useEffect(() => {
    if (!ultimo || ultimo.de !== 'coordinadora' || abierto || oculto || !visto || ultimo.id === visto || ultimoAvisado.current === ultimo.id) return undefined;
    ultimoAvisado.current = ultimo.id;
    setTarjeta(ultimo);
    if (pendientes.length) return undefined;
    const t = setTimeout(() => setTarjeta(null), 12000);
    return () => clearTimeout(t);
  }, [ultimo, abierto, oculto, visto, pendientes.length]);

  if (oculto) return null;
  const abrir = () => {
    setTarjeta(null);
    setAbierto(true);
  };
  // (2026-12-02) el «Dale» aprueba exactamente lo que muestra: su id y la huella de esa oferta (versión, costo y los
  // otros pendientes). Si algo cambió, la app no lo produce y la coordinadora te vuelve a preguntar.
  const dale = async (p) => {
    setEnviando(true);
    try {
      await pedirNuevo('/api/oficina/chat', { metodo: 'POST', cuerpo: { texto: `Dale, produce ${p.titulo} (${dinero(p.costo)})`, aprobar: { id: p.id, huella: p.huella } } });
      setTarjeta(null);
      setAbierto(true);
      await recargar?.();
    } finally {
      setEnviando(false);
    }
  };
  // con uno solo esperando, su «Dale» va en la tarjeta; con varios, no se adivina cuál: abres el chat y eliges
  const pend = pendientes.length === 1 ? pendientes[0] : null;
  const varios = pendientes.length > 1;

  return (
    <div className="avc">
      {/* el aviso y el chat van al body: así nada (el menú lateral, la barra) los tapa en una ventana angosta */}
      {abierto || (tarjeta && !abierto)
        ? createPortal(
      <div className="avc__flota">
      {abierto ? (
        <div className="avc__panel of--pro" role="dialog" aria-label={`Chat con ${quien.nombre}`}>
          <Chat coordinadora={quien} onCerrar={() => setAbierto(false)} />
        </div>
      ) : null}
      {tarjeta && !abierto ? (
        <div className="avc__tarjeta" role="status" aria-live="polite">
          <button type="button" className="avc__cerrar" onClick={() => setTarjeta(null)} aria-label="Cerrar el aviso">
            <X size={14} />
          </button>
          <span className="avc__quien">
            <span className="avc__mini" aria-hidden="true"><Cara a={{ ...quien, id: 'coordinacion' }} /></span> {quien.nombre} {pend || varios ? 'necesita tu aprobación' : 'te escribió'}
          </span>
          <p>{tarjeta.texto.length > 220 ? `${tarjeta.texto.slice(0, 220)}…` : tarjeta.texto}</p>
          <div className="avc__botones">
            {pend ? (
              <button type="button" className="avc__dale" onClick={() => dale(pend)} disabled={enviando}>
                Dale · {dinero(pend.costo)}
              </button>
            ) : null}
            <button type="button" className="avc__responder" onClick={abrir}>
              {pend ? 'Ver primero' : varios ? `Elegir (${pendientes.length} esperan tu sí)` : 'Responder'}
            </button>
          </div>
        </div>
      ) : null}
      </div>,
            document.body
          )
        : null}
      <button type="button" className={`avc__burbuja${abierto ? ' avc__burbuja--abierta' : ''}`} aria-expanded={abierto} onClick={() => (abierto ? setAbierto(false) : abrir())} aria-label={abierto ? `Cerrar el chat con ${quien.nombre}` : `Hablar con ${quien.nombre}${numero ? ` (${numero} sin ver)` : ''}`} title={`Hablar con ${quien.nombre}`}>
        {abierto ? <X size={18} /> : <span className="avc__cara" aria-hidden="true"><Cara a={{ ...quien, id: 'coordinacion' }} /></span>}
        {numero && !abierto ? <b className="avc__numero">{numero > 9 ? '9+' : numero}</b> : null}
        {datos?.pensando && !abierto ? <i className="avc__pensando" aria-hidden="true" /> : null}
      </button>
    </div>
  );
}
