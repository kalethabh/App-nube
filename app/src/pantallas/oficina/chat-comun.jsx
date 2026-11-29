// Lo que comparten los chats de la app (la oficina y el de la investigación de mercado, 2026-11-29e): el dictado por voz
// y la ficha de un archivo adjunto (sus estilos: .of-adj, en oficina.css y en chat-investigacion.css).
import { useEffect, useRef, useState } from 'react';
import { FileText, Film, Loader2, X } from 'lucide-react';
import { pedirNuevo } from '../../datos/api.js';

// (2026-11-20h) DICTAR POR VOZ: el dictado del navegador (Chrome, Edge, Safari) escribe mientras hablas; si no lo trae,
// se graba y se pasa a texto con ElevenLabs (POST /api/oficina/chat/voz, o la que pase cada chat en urlVoz). El texto queda en la caja para revisarlo.
const Dictado = typeof window !== 'undefined' ? window.SpeechRecognition || window.webkitSpeechRecognition : null;
const idiomaVoz = () => (typeof navigator !== 'undefined' && /^es/i.test(navigator.language || '') ? navigator.language : 'es-CO');

export function useDictado({ texto, setTexto, aviso, urlVoz = '/api/oficina/chat/voz' }) {
  const [estado, setEstado] = useState('quieto'); // quieto | escuchando | grabando | transcribiendo
  const rec = useRef(null);
  const grab = useRef(null);
  const juntar = (base, dicho) => `${base}${base && dicho && !/\s$/.test(base) ? ' ' : ''}${dicho}`;
  useEffect(() => () => {
    rec.current?.abort?.();
    grab.current?.stream?.getTracks().forEach((t) => t.stop());
  }, []);
  const grabar = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mr = new MediaRecorder(stream);
      const partes = [];
      const base = texto;
      mr.ondataavailable = (e) => e.data.size && partes.push(e.data);
      mr.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        setEstado('transcribiendo');
        try {
          const blob = new Blob(partes, { type: mr.mimeType || 'audio/webm' });
          const r = await pedirNuevo(urlVoz, { metodo: 'POST', binario: blob });
          setTexto(juntar(base, r.texto));
        } catch (e) {
          aviso({ tipo: 'error', titulo: 'No pude pasar tu voz a texto', texto: e.message });
        } finally {
          setEstado('quieto');
        }
      };
      grab.current = { mr, stream };
      mr.start();
      setEstado('grabando');
    } catch {
      aviso({ tipo: 'error', titulo: 'No tengo permiso para el micrófono', texto: 'Permítelo en el candado de la barra de direcciones y vuelve a tocar el micrófono.' });
      setEstado('quieto');
    }
  };
  const empezar = () => {
    if (!Dictado) return grabar();
    const r = new Dictado();
    r.lang = idiomaVoz();
    r.continuous = true;
    r.interimResults = true;
    const base = texto;
    r.onresult = (e) => {
      let dicho = '';
      for (let i = 0; i < e.results.length; i++) dicho += e.results[i][0].transcript;
      setTexto(juntar(base, dicho.trim()));
    };
    r.onerror = (e) => {
      if (e.error === 'not-allowed' || e.error === 'service-not-allowed') aviso({ tipo: 'error', titulo: 'No tengo permiso para el micrófono', texto: 'Permítelo en el candado de la barra de direcciones y vuelve a tocar el micrófono.' });
      else if (e.error === 'network') {
        // el dictado del navegador necesita internet de su lado: se graba y se transcribe en la app
        rec.current = null;
        grabar();
        return;
      } else if (e.error !== 'no-speech' && e.error !== 'aborted') aviso({ tipo: 'error', titulo: 'Se cortó el dictado', texto: 'Vuelve a tocar el micrófono.' });
    };
    r.onend = () => setEstado((x) => (x === 'escuchando' ? 'quieto' : x));
    rec.current = r;
    try {
      r.start();
      setEstado('escuchando');
    } catch {
      grabar();
    }
  };
  const parar = () => {
    if (estado === 'escuchando') rec.current?.stop();
    if (estado === 'grabando') grab.current?.mr?.stop();
    if (estado === 'escuchando') setEstado('quieto');
  };
  return { estado, alternar: () => (estado === 'quieto' ? empezar() : parar()) };
}

export function Adjunto({ a, onQuitar }) {
  const Icono = a.tipo === 'video' ? Film : FileText;
  return (
    <span className={`of-adj${a.subiendo ? ' of-adj--subiendo' : ''}`} title={a.nombre}>
      {a.tipo === 'imagen' && a.url ? <img src={a.url} alt="" /> : a.subiendo ? <Loader2 size={14} className="girando" aria-hidden="true" /> : <Icono size={14} aria-hidden="true" />}
      <span>{a.nombre}</span>
      {onQuitar ? (
        <button type="button" onClick={onQuitar} aria-label={`Quitar ${a.nombre}`}>
          <X size={12} />
        </button>
      ) : null}
    </span>
  );
}

