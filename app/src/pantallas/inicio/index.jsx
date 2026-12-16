// INICIO (#/inicio, 2026-11-18): el dashboard principal. Lo primero que se ve al abrir la app.
//   1. Saludo y las acciones de siempre (nuevo anuncio, anuncios de imagen, investigar).
//   2. Cuatro cifras del mes: anuncios listos (contra el mes anterior), imágenes, lo que está en marcha y lo invertido.
//   3. Los últimos 14 días en un gráfico (gasto, anuncios o imágenes) y «Ahora»: lo que te necesita y lo que se produce.
//   4. Saldo, salud de las plataformas y los modelos más usados de la semana.
//   5. Por producto (anuncios, lotes, investigación e inversión) y lo último que terminó.
// (NUBE-012, T19) En la nube, lo de una sección que no ha llegado a su etapa no se arma: ni su cifra, ni su columna, ni su tarjeta, y lo
// que queda ocupa el espacio. En la Mac `ve` siempre contesta sí y la pantalla es la de siempre.
// Todo sale de datos reales: /api/dashboard (lib/dashboard.js) y las mismas consultas del resto de la app.
import { useState } from 'react';
import { Clapperboard, Images, Plus, ShieldCheck, Telescope, X } from 'lucide-react';
import { Boton, CabeceraPagina } from '../../componentes/index.js';
import { pedirNuevo, useAnuncios, useDatos } from '../../datos/api.js';
import { enlace } from '../../datos/rutas.js';
import { useEnProduccion } from '../../datos/produccion.js';
import { useSaldo } from '../../datos/saldo.js';
import { useLotes } from '../../datos/imagenes.js';
import { useInvestigaciones } from '../../datos/investigacion.js';
import { fechaDeHoy, saludo } from '../tablero/datos.js';
import { Cifras } from './Cifras.jsx';
import { Grafico } from './Grafico.jsx';
import { Ahora } from './Ahora.jsx';
import { Saldo, Plataformas, Modelos } from './Paneles.jsx';
import { PorProducto, Recientes } from './Listas.jsx';
import { abiertaEnNube, tienePermiso, useCuenta } from '../../datos/cuenta.js';
import { ConexionesFaltantes } from './ConexionesFaltantes.jsx';
import { AvisosNube } from './AvisosNube.jsx';
import './inicio.css';

// (2026-11-29a) con el inicio de sesión apagado, un aviso pequeño para activarlo (se puede cerrar: «Ahora no»)
const CLAVE_AVISO = 'kads:aviso-cuentas-cerrado';
function AvisoCuentas() {
  const cuenta = useCuenta();
  const [cerrado, setCerrado] = useState(() => {
    try {
      return window.localStorage.getItem(CLAVE_AVISO) === '1';
    } catch {
      return false;
    }
  });
  if (!cuenta || cuenta.activo !== false || cerrado) return null;
  const cerrar = () => {
    setCerrado(true);
    try {
      window.localStorage.setItem(CLAVE_AVISO, '1');
    } catch {
      /* sin almacenamiento: vuelve a salir la próxima vez */
    }
  };
  return (
    <div className="ini-cuentas" role="note">
      <ShieldCheck size={20} aria-hidden="true" />
      <p>
        <strong>Activa el inicio de sesión</strong> para entrar con Google y dar acceso a tu equipo.
      </p>
      <Boton variante="secundario" tamano="chico" href="#/ajustes?seccion=cuentas">Activar</Boton>
      <Boton variante="fantasma" tamano="chico" soloIcono icono={X} etiqueta="Ocultar este aviso" onClick={cerrar} />
    </div>
  );
}

const useDashboard = () => useDatos('dashboard', () => pedirNuevo('/api/dashboard'), { cadaMs: 60000 });
const useInversion = () => useDatos('inversion', () => pedirNuevo('/api/inversion'), { cadaMs: 120000 });
const useSalud = () => useDatos('salud:inicio', () => pedirNuevo('/api/salud'), { cadaMs: 120000 });

/** Lo que ya se puede usar en la etapa 1, con sus nombres del menú: «Productos, Biblioteca y Carpetas». */
function loAbierto(cuenta) {
  const nombres = [['productos', 'Productos'], ['biblioteca', 'Biblioteca'], ['carpetas', 'Carpetas']].filter(([id]) => tienePermiso(cuenta, id)).map(([, nombre]) => nombre);
  return nombres.length ? `En la nube ya puedes usar ${new Intl.ListFormat('es', { type: 'conjunction' }).format(nombres)}. ` : '';
}

export default function Inicio() {
  const cuenta = useCuenta();
  const ve = (id) => abiertaEnNube(cuenta, id);
  const dash = useDashboard();
  const anuncios = useAnuncios({ cadaMs: 15000 });
  const produccion = useEnProduccion({ cadaMs: 10000 });
  const saldo = useSaldo();
  const lotes = useLotes({ cadaMs: 30000 });
  const investigaciones = useInvestigaciones();
  const inversion = useInversion();
  const salud = useSalud();

  const d = dash.datos;
  const listaAnuncios = (anuncios.datos?.anuncios || []).filter((a) => !a.modoPrueba);
  const listaLotes = lotes.datos?.lotes || [];
  const necesitan = produccion.cargando ? null : produccion.necesitan.length + produccion.guiones.length;
  const enMarcha = produccion.cargando ? null : produccion.cantidad;
  const creaVideos = ve('videos');
  const creaImagenes = ve('imagenes');
  const investiga = ve('investigacion');
  const conAhora = ve('anuncios'); // «Ahora» solo habla de los anuncios de video
  const unaCifra = !conAhora && !creaImagenes; // queda «Invertido»: va junto al gráfico, no sola en una fila de cuatro
  const recientes = d?.recientes?.filter((r) => ve(r.tipo === 'lote' ? 'imagenes' : 'anuncios'));
  // si todavía no hay nada terminado y los videos están cerrados, la frase del final ya dice qué hacer
  const conRecientes = conAhora || (creaImagenes && recientes?.length > 0);
  const cifras = <Cifras d={d} necesitan={necesitan} enMarcha={enMarcha} ve={ve} />;
  const tarjetaSaldo = <Saldo s={saldo.datos} cargando={saldo.cargando && !saldo.datos} />;

  return (
    <div className="pagina ini">
      {/* (2026-12-02) se retiró la portada ilustrada de la Ciudad creativa: la cabecera es la misma en los dos temas */}
      <CabeceraPagina
        sobretitulo={`${saludo()} · ${fechaDeHoy()}`}
        titulo="Inicio"
        descripcion={creaVideos || creaImagenes ? null : `${loAbierto(cuenta)}Por ahora, los anuncios se crean en la Mac.`}
        acciones={creaVideos || creaImagenes || investiga ? (
          <div className="ini-acciones">
            {/* (fase 4) una sola acción principal: crear un anuncio de video; las otras dos, en silencio */}
            {investiga ? (
              <Boton variante="fantasma" icono={Telescope} href={enlace.investigacion()}>
                Investigar
              </Boton>
            ) : null}
            {creaImagenes ? (
              <Boton variante={creaVideos ? 'fantasma' : 'primario'} icono={Images} href={enlace.imagenes()}>
                Anuncios de imagen
              </Boton>
            ) : null}
            {creaVideos ? (
              <Boton variante="primario" icono={Plus} href={enlace.nuevo()}>
                Nuevo anuncio
              </Boton>
            ) : null}
          </div>
        ) : null}
      />

      {/* (2026-12-03) lo que le falta a este computador (kie.ai, ElevenLabs, tu IA), con el botón de cada una */}
      <ConexionesFaltantes />

      <AvisoCuentas />

      {/* (T22) solo en la nube y solo para el dueño: más de 7 días sin copia en su disco y más de 4 GB activos */}
      <AvisosNube />

      {unaCifra ? null : cifras}

      <div className="ini-fila ini-fila--grafico">
        <Grafico dias={d?.dias} ve={ve} />
        {conAhora ? (
          <Ahora p={produccion} />
        ) : (
          // sin «Ahora», el saldo sube a su lugar (y la única cifra, encima)
          <div className="ini-fila" style={{ gridTemplateRows: unaCifra ? 'auto 1fr' : '1fr' }}>
            {unaCifra ? cifras : null}
            {tarjetaSaldo}
          </div>
        )}
      </div>

      <div className={`ini-fila${conAhora ? ' ini-fila--tres' : ''}`} style={conAhora ? undefined : { gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 280px), 1fr))' }}>
        {conAhora ? tarjetaSaldo : null}
        <Plataformas s={salud.datos} />
        <Modelos modelos={d?.modelos} />
      </div>

      <div className={`ini-fila${conRecientes ? ' ini-fila--listas' : ''}`}>
        <PorProducto ve={ve} anuncios={listaAnuncios} lotes={listaLotes} investigaciones={investigaciones.datos?.productos} inversion={inversion.datos} cargando={!anuncios.datos || !inversion.datos} />
        {conRecientes ? <Recientes recientes={recientes} anuncios={listaAnuncios} lotes={listaLotes} verTodo={conAhora ? enlace.anuncios() : enlace.imagenes()} /> : null}
      </div>

      {creaVideos && !anuncios.cargando && !listaAnuncios.length && !listaLotes.length ? (
        <p className="ini-pie">
          <Clapperboard size={14} aria-hidden="true" /> Aún no hay anuncios. Toca «Nuevo anuncio» para crear el primero.
        </p>
      ) : null}
      {!creaVideos && creaImagenes && lotes.datos && !listaLotes.length && recientes && !recientes.length ? (
        <p className="ini-pie">
          <Images size={14} aria-hidden="true" style={{ flex: 'none' }} /> Aún no hay anuncios de imagen. Toca «Anuncios de imagen» para crear el primero.
        </p>
      ) : null}
    </div>
  );
}
