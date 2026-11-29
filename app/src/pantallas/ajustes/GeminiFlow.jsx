// Ajustes › Conexiones › «Gemini · Google Flow (imágenes)» (2026-11-29d). El usuario pidió «que las imágenes las cree con
// mi cuenta de Gemini». Google no da una conexión oficial para la suscripción: la app usa Google Flow (Nano Banana) en un
// Chrome propio con tu sesión. Aquí: conectar tu cuenta (inicias sesión tú en una ventana de Chrome), revisarla, el
// modelo (Pro o 2.1) y para qué se usa (anuncios de imagen y landings). Servidor: rutas/flow.js y lib/flow/.
import { useState } from 'react';
import { CheckCircle2, LogIn, RefreshCw, Sparkles, TriangleAlert } from 'lucide-react';
import { Boton, Insignia, Tarjeta, useAvisos } from '../../componentes/index.js';
import { invalidar, pedirNuevo, useDatos } from '../../datos/api.js';
import { avisarConexiones } from './datos.js';

const CLAVE = 'flow-estado';

function Eleccion({ titulo, actual, opciones, alElegir, ocupado }) {
  return (
    <div className="imagenes-video" role="radiogroup" aria-label={titulo}>
      <p className="imagenes-video__titulo">{titulo}</p>
      <div className="imagenes-video__opciones">
        {opciones.map((o) => {
          const activa = actual === o.id;
          return (
            <button key={o.id} type="button" role="radio" aria-checked={activa} className={`imagenes-video__opcion${activa ? ' imagenes-video__opcion--activa' : ''}`} onClick={() => !activa && alElegir(o.id)} disabled={ocupado}>
              <span className="imagenes-video__nombre">{o.titulo}</span>
              <span className="imagenes-video__texto">{o.texto}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function TarjetaGeminiFlow() {
  const { aviso } = useAvisos();
  const { datos, recargar } = useDatos(CLAVE, () => pedirNuevo('/api/flow/estado'), { cadaMs: 15000 });
  const [ocupado, setOcupado] = useState(null);
  if (!datos) return null;

  const hacer = async (que, fn, exito) => {
    setOcupado(que);
    try {
      await fn();
      if (exito) aviso({ tipo: 'ok', titulo: exito.titulo, texto: exito.texto });
    } catch (e) {
      aviso({ tipo: 'error', titulo: 'No se pudo', texto: e.message });
    } finally {
      setOcupado(null);
      invalidar(CLAVE);
      invalidar('imagenes-motor');
      invalidar('costo');
      avisarConexiones();
      recargar?.();
    }
  };
  const conectar = () => hacer('conectar', () => pedirNuevo('/api/flow/conectar', { metodo: 'POST', cuerpo: {} }), { titulo: 'Se abrió Chrome en Google Flow', texto: 'Inicia sesión con tu cuenta de Google ahí. Cuando termines, CIERRA esa ventana y toca «Ya inicié sesión».' });
  const revisar = () => hacer('revisar', () => pedirNuevo('/api/flow/revisar', { metodo: 'POST', cuerpo: {} }));
  const guardar = (cambios, texto) => hacer('guardar', () => pedirNuevo('/api/flow/ajustes', { metodo: 'PUT', cuerpo: cambios }), { titulo: 'Guardado', texto });

  const nav = datos.navegador || {};
  const ok = datos.sesion === 'ok';
  let detalle;
  let acciones;
  if (!nav.chrome) {
    detalle = 'Falta Google Chrome en este computador. Instálalo desde google.com/chrome y vuelve aquí.';
    acciones = <Insignia tono="aviso" icono={TriangleAlert}>Falta Chrome</Insignia>;
  } else if (datos.sesion === 'ventana-abierta') {
    detalle = 'Inicia sesión con tu cuenta de Google en la ventana de Chrome que se abrió. Cuando termines, ciérrala y toca «Ya inicié sesión».';
    acciones = <Boton variante="primario" tamano="chico" icono={CheckCircle2} cargando={ocupado === 'revisar'} onClick={revisar}>Ya inicié sesión</Boton>;
  } else if (ok) {
    detalle = `Conectada. Revisada ${datos.revisada ? new Date(datos.revisada).toLocaleString('es') : 'hace poco'}.`;
    acciones = (
      <>
        <Insignia estado="listo" texto="Conectada" />
        <Boton variante="fantasma" tamano="chico" soloIcono icono={RefreshCw} etiqueta="Volver a revisar" cargando={ocupado === 'revisar'} onClick={revisar} />
      </>
    );
  } else {
    detalle = datos.sesion === 'sin-revisar' ? 'Conecta tu cuenta de Google (la que tiene tu plan de Gemini) para usar Nano Banana en Google Flow.' : datos.detalle || 'No pude comprobar tu sesión.';
    acciones = (
      <>
        {datos.sesion !== 'sin-revisar' || nav.perfil ? <Boton variante="secundario" tamano="chico" icono={RefreshCw} cargando={ocupado === 'revisar'} onClick={revisar}>Revisar</Boton> : null}
        <Boton variante="primario" tamano="chico" icono={LogIn} cargando={ocupado === 'conectar'} onClick={conectar}>Conectar mi cuenta de Google</Boton>
      </>
    );
  }

  const usar = (id) => [
    { id: 'chatgpt', titulo: 'Mi ChatGPT', texto: 'Sin costo por imagen. Varias a la vez.' },
    { id: 'flow', titulo: 'Mi cuenta de Gemini', texto: `${datos.modelos?.find((m) => m.id === datos.modelo)?.nombre || 'Nano Banana Pro'} en Google Flow: sin costo, una a la vez, con tope diario. Si se acaba, sigue con ChatGPT.` },
  ];

  return (
    <Tarjeta className="conexion-bloque">
      <div className="conexion-bloque__cabecera">
        <div className="pila" style={{ '--hueco': '4px' }}>
          <span className="t-etiqueta">Imágenes</span>
          <h3 className="conexion-bloque__titulo">Gemini · Google Flow (Nano Banana)</h3>
          <p className="conexion-bloque__texto">
            Las imágenes de tus anuncios de imagen y de tus landings con <strong>tu cuenta de Google</strong>, en Google Flow: sin costo por imagen, con un tope diario.
          </p>
        </div>
      </div>
      <div className="claude-fila">
        <span className={`claude-fila__icono${ok ? ' claude-fila__icono--ok' : ''}`} aria-hidden="true">
          <Sparkles size={17} strokeWidth={2} />
        </span>
        <span className="claude-fila__textos">
          <span className="claude-fila__titulo">Tu cuenta de Google</span>
          <span className="claude-fila__detalle">{detalle}</span>
        </span>
        <span className="claude-fila__acciones">{acciones}</span>
      </div>
      <Eleccion
        titulo="Modelo"
        actual={datos.modelo}
        ocupado={Boolean(ocupado)}
        opciones={[
          { id: 'pro', titulo: 'Nano Banana Pro', texto: 'La mejor calidad, sobre todo con texto en la imagen. Menos imágenes al día.' },
          { id: '2.1', titulo: 'Nano Banana 2.1', texto: 'Rápido y bueno. Más imágenes al día.' },
        ]}
        alElegir={(id) => guardar({ modelo: id }, `Usaré ${id === 'pro' ? 'Nano Banana Pro' : 'Nano Banana 2.1'} en Google Flow.`)}
      />
      <Eleccion titulo="Anuncios de imagen" actual={datos.motores?.imagenes === 'flow' ? 'flow' : 'chatgpt'} ocupado={Boolean(ocupado)} opciones={usar()} alElegir={(id) => guardar({ imagenes: id }, id === 'flow' ? 'Tus anuncios de imagen se hacen con tu cuenta de Gemini (Google Flow).' : 'Tus anuncios de imagen se hacen con tu ChatGPT.')} />
      <Eleccion titulo="Landings" actual={datos.motores?.landings === 'flow' ? 'flow' : 'chatgpt'} ocupado={Boolean(ocupado)} opciones={usar()} alElegir={(id) => guardar({ landings: id }, id === 'flow' ? 'Las imágenes de tus landings se hacen con tu cuenta de Gemini (Google Flow).' : 'Las imágenes de tus landings se hacen con tu ChatGPT.')} />
      <p className="imagenes-video__aviso">
        Ojo: Google no tiene una conexión oficial para esto. La app maneja Google Flow como lo harías tú, en una ventana de Chrome: va de a una imagen, puede dejar de funcionar si Google cambia la página, y si Google pide verificar tu cuenta («actividad inusual» o CAPTCHA) la app se detiene y te avisa. Nunca escribe tu contraseña ni gasta créditos.
      </p>
    </Tarjeta>
  );
}
