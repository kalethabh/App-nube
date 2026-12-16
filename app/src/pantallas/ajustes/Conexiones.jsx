// Ajustes · Conexiones: tu IA (Claude o ChatGPT: guiones y anuncios de imagen con la cuenta del alumno), kie.ai
// (imágenes, videos y música) con su clave y su saldo real, y ElevenLabs para la voz.
// Las claves solo dicen "Guardada" o "Falta". Fuera de la entrega, el único dinero que se ve es el saldo de kie
// y el costo aproximado de cada modelo en Ajustes › Modelos.
// Tu IA: sin elegir, las dos tarjetas ("Conectar con Claude" / "Conectar con ChatGPT"); elegida, sus dos filas (el
// programa, con "Instalar", y la cuenta, con "Iniciar sesión") y "Cambiar de IA". Sin logos: solo iconos de lucide.
import { useState } from 'react';
import {
  ArrowLeftRight,
  ArrowUpRight,
  AudioLines,
  Check,
  Clapperboard,
  Copy,
  Download,
  Library,
  LogIn,
  MessageCircle,
  MessagesSquare,
  PenLine,
  PlugZap,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  TerminalSquare,
  TriangleAlert,
  UserRound,
  Wallet,
} from 'lucide-react';
import { BarraDeProgreso, Boton, CampoTexto, Esqueleto, Insignia, Modal, PuntoEstado, Seccion, Tarjeta, Tooltip, useAvisos } from '../../componentes/index.js';
import { invalidar, miniatura, refrescar, useDatos } from '../../datos/api.js';
import { useMuestras } from '../../datos/muestras.js';
import { dinero, fechaRelativa, numero } from '../../datos/formato.js';
import {
  ENLACES_CLAVE,
  ENLACE_INSTALAR_CLAUDE,
  ENLACE_RECARGA_KIE,
  ESTILOS_DE_MUESTRA,
  MOTORES,
  apiAjustes,
  avisarConexiones,
  copiarTexto,
  mayuscula,
  otraIA,
  useMotor,
  useSaldo,
} from './datos.js';
import { CampoClave, EstadoClave, Marca } from './piezas.jsx';
import { ErrorDeCarga } from '../../componentes/ErrorDeCarga.jsx';
import { TarjetaChatGPTImagenes, ImagenesDeVideos } from './ChatGPTImagenes.jsx';
import { TarjetaGeminiFlow } from './GeminiFlow.jsx';

/**
 * Los modelos elegidos en Ajustes › Modelos (vienen de /api/estado: el catálogo + tu elección): la imagen, el video
 * de la voz en off, su respaldo y la música. Sin repetir: el mismo nombre va una sola vez.
 */
function modelosDe(estado) {
  const m = estado?.modelos || { imagen: 'GPT Image 2.5', video: 'Omni Flash 1.2', respaldo: 'Kling 3.0', musica: 'Suno' };
  return [...new Set([m.imagen, m.video, m.respaldo, m.musica].filter(Boolean))];
}

// ---------------------------------------------------------------- dónde viven las claves (Mac o nube)

/**
 * GET /api/claves: qué claves hay (sí o no, nunca su valor) y, solo en la nube, `nube: true`.
 * Una respuesta que no es lo esperado (por ejemplo la página de entrar) cuenta como error: nunca se adivina el lugar.
 */
async function leerLugarDeClaves() {
  let r;
  try {
    r = await fetch('/api/claves', { headers: { Accept: 'application/json' }, cache: 'no-store' });
  } catch {
    throw new Error('No pude conectar con la app.');
  }
  const datos = r.ok ? await r.json().catch(() => null) : null;
  if (!datos || typeof datos !== 'object') throw new Error('No pude leer tus claves.');
  return datos;
}

/** { nube, claves, error, reintentar, reintentando }: `error` solo si no hay ninguna respuesta (ni guardada). */
export function useLugarDeClaves() {
  const { datos, error, recargar } = useDatos('claves-lugar', leerLugarDeClaves);
  const [reintentando, setReintentando] = useState(false);
  const reintentar = async () => {
    setReintentando(true);
    try {
      // varias claves (y Telegram, y Guardado) leen lo mismo: todas se actualizan juntas con un solo pedido
      refrescar('claves-lugar');
      await recargar();
    } finally {
      setReintentando(false);
    }
  };
  return { nube: datos?.nube === true, claves: datos, error: !datos && error ? error : null, reintentar, reintentando };
}

/** Una clave en la nube: dice si existe (nunca su valor), dónde se cambia, y deja probarla (gratis). Sin campo para escribir. */
function ClaveEnVercel({ id, nombre, para, icono, tono, guardada, enlace, compacto = false }) {
  const [probando, setProbando] = useState(false);
  const [resultado, setResultado] = useState(null); // { tono: 'ok' | 'aviso' | 'error', texto }
  const probar = async () => {
    setProbando(true);
    setResultado(null);
    try {
      const r = await apiAjustes.probarClave(id);
      setResultado({ tono: r.ok ? 'ok' : r.motivo === 'sin-conexion' || r.motivo === 'servicio' ? 'aviso' : 'error', texto: r.mensaje });
    } catch (err) {
      setResultado({ tono: 'error', texto: err.message });
    } finally {
      setProbando(false);
    }
  };
  const IconoResultado = resultado?.tono === 'ok' ? Check : TriangleAlert;
  return (
    <div className={`clave clave--en-vercel${compacto ? ' clave--compacta' : ''}`}>
      <div className="clave__cabecera">
        <Marca icono={icono} tono={tono} tamano={compacto ? 'chico' : 'normal'} />
        <div className="clave__textos">
          <span className="clave__nombre">Clave de {nombre}</span>
          {para ? <span className="clave__para">{para}</span> : null}
        </div>
        <EstadoClave guardada={guardada} />
      </div>
      <p className="ajustes__nota">
        En la nube, las claves se cambian en Vercel.
        {guardada === false ? ' Esta todavía no está puesta.' : ''}
      </p>
      <div className="clave__pie">
        {enlace ? (
          <a className="clave__enlace" href={enlace} target="_blank" rel="noopener noreferrer">
            ¿Dónde la consigo?
            <ArrowUpRight size={13} strokeWidth={2.2} aria-hidden="true" />
          </a>
        ) : null}
        <span className="clave__separador" aria-hidden="true" />
        <Tooltip texto={guardada ? 'Hace una consulta gratis para ver que la clave funcione' : 'Esta clave todavía no está puesta'}>
          <Boton variante="fantasma" tamano="chico" icono={PlugZap} cargando={probando} disabled={!guardada} onClick={probar}>
            {probando ? 'Probando…' : 'Probar'}
          </Boton>
        </Tooltip>
      </div>
      <div className="clave__resultado-zona" role="status" aria-live="polite">
        {resultado ? (
          <span className={`clave__resultado clave__resultado--${resultado.tono}`}>
            <IconoResultado size={14} strokeWidth={2.6} aria-hidden="true" />
            <span>{resultado.texto}</span>
          </span>
        ) : null}
      </div>
    </div>
  );
}

/**
 * La clave de cada servicio, según dónde corre la app: en la Mac, el campo de siempre; en la nube, solo el estado y dónde
 * se cambia. Mientras no se sabe dónde corre no se muestra ningún campo, y si no se pudo saber, un error con «Reintentar».
 */
export function ClaveConexion(props) {
  const lugar = useLugarDeClaves();
  if (lugar.error) return <ErrorDeCarga que={`la clave de ${props.nombre}`} alReintentar={lugar.reintentar} reintentando={lugar.reintentando} variante="sin-borde" />;
  if (!lugar.claves) return <Esqueleto alto={props.compacto ? 64 : 120} />;
  if (!lugar.nube) return <CampoClave {...props} />;
  return <ClaveEnVercel {...props} guardada={props.id in lugar.claves ? Boolean(lugar.claves[props.id]) : props.guardada} />;
}

/** La clave de kie.ai (imágenes, videos y la música de fondo). */
export function ClaveKie({ estado, compacto = false, alCambiar }) {
  return (
    <ClaveConexion
      id="kie"
      nombre="kie.ai"
      para={compacto ? undefined : 'Imágenes, videos y la música de fondo'}
      icono={Clapperboard}
      tono="acento"
      guardada={estado ? Boolean(estado.claves?.kie) : null}
      enlace={ENLACES_CLAVE.kie}
      compacto={compacto}
      alCambiar={alCambiar}
    />
  );
}

/** La clave de ElevenLabs (la voz). */
export function ClaveElevenLabs({ estado, compacto = false, alCambiar }) {
  return (
    <ClaveConexion
      id="elevenlabs"
      nombre="ElevenLabs"
      para={compacto ? undefined : 'La voz de tus anuncios'}
      icono={AudioLines}
      tono="ok"
      guardada={estado ? Boolean(estado.claves?.elevenlabs) : null}
      enlace={ENLACES_CLAVE.elevenlabs}
      compacto={compacto}
      alCambiar={alCambiar}
    />
  );
}

/** El token de la Biblioteca de anuncios de Meta (Inspiración › «Meta (oficial)»). */
export function ClaveMeta({ estado, compacto = false, alCambiar }) {
  return (
    <ClaveConexion
      id="meta"
      nombre="Meta (Biblioteca de anuncios)"
      para={compacto ? undefined : 'Los anuncios de Inspiración, directo de Meta'}
      icono={Library}
      tono="cian"
      guardada={estado ? Boolean(estado.claves?.meta) : null}
      enlace={ENLACES_CLAVE.meta}
      compacto={compacto}
      alCambiar={alCambiar}
    />
  );
}

/** El token de tu cuenta publicitaria de Meta (S.E.P: tus anuncios con sus compras y métricas). */
export function ClaveMetaAds({ estado, compacto = false, alCambiar }) {
  return (
    <ClaveConexion
      id="metaAds"
      nombre="Meta (tu cuenta publicitaria)"
      para={compacto ? undefined : 'S.E.P: tus anuncios que más venden'}
      icono={Library}
      tono="cian"
      guardada={estado ? Boolean(estado.claves?.metaAds) : null}
      enlace={ENLACES_CLAVE.meta}
      compacto={compacto}
      alCambiar={alCambiar}
    />
  );
}

/**
 * (2026-12-04) El token de Apify: con él, la Investigación lee Reddit de verdad (la voz del cliente). Va al .env
 * (APIFY_TOKEN) y nunca vuelve al navegador. Probar y el saldo son consultas gratis: no corren nada.
 */
export function ClaveApify({ estado, compacto = false, alCambiar }) {
  return (
    <ClaveConexion
      id="apify"
      nombre="Apify"
      para={compacto ? undefined : 'Investigación: lo que dice la gente en Reddit'}
      icono={MessagesSquare}
      tono="cian"
      guardada={estado ? Boolean(estado.claves?.apify) : null}
      enlace={ENLACES_CLAVE.apify}
      compacto={compacto}
      alCambiar={async () => {
        refrescar('saldo-apify');
        await alCambiar?.();
      }}
    />
  );
}

/** Lo que queda de Apify este mes (GET /api/apify/saldo, gratis). Sin dato del saldo, solo el estado. */
export function SaldoApify({ guardada }) {
  const { datos, cargando, recargar } = useDatos(guardada === true ? 'saldo-apify' : null, () => apiAjustes.saldoApify());
  const [actualizando, setActualizando] = useState(false);
  const tiene = datos?.ok && typeof datos.restanteUsd === 'number';
  const revisando = guardada === null || (guardada && cargando && !datos);

  const actualizar = async () => {
    setActualizando(true);
    try {
      await apiAjustes.saldoApify({ fresco: true });
      invalidar('saldo-apify');
      await recargar?.();
    } finally {
      setActualizando(false);
    }
  };

  const detalle = revisando
    ? 'Revisando…'
    : !guardada
      ? 'Guarda tu token de Apify y aquí vas a ver lo que te queda este mes.'
      : tiene
        ? [`Usaste ${dinero(datos.usadoUsd)} de ${dinero(datos.limiteUsd)}`, datos.plan ? `plan ${datos.plan}` : null, datos.renueva ? `se renueva ${fechaRelativa(datos.renueva)}` : null, datos.simulado ? 'simulado' : null]
            .filter(Boolean)
            .join(' · ')
        : datos?.ok
          ? 'Tu token funciona, pero Apify no dejó ver el saldo.'
          : datos?.error || 'No pude consultar tu saldo de Apify.';

  return (
    <div className={`saldo${tiene ? ' saldo--con-dato' : ''}${guardada && datos && !tiene ? ' saldo--sin-dato' : ''}`}>
      <span className="saldo__icono" aria-hidden="true">
        <Wallet size={17} strokeWidth={2} />
      </span>
      <span className="saldo__textos">
        <span className="saldo__titulo">Tu saldo de Apify este mes</span>
        <span className="saldo__detalle">{detalle}</span>
      </span>
      {revisando ? (
        <Esqueleto ancho={110} alto={28} />
      ) : tiene ? (
        <span className="saldo__valor t-num">
          {dinero(datos.restanteUsd)}
          <span className="saldo__unidad">quedan</span>
        </span>
      ) : (
        <span className="saldo__pendiente">{!guardada ? 'Sin token' : datos?.motivo === 'clave-invalida' ? 'Revisa el token' : datos?.motivo === 'sin-conexion' ? 'Sin conexión' : datos?.ok ? 'Conectado' : 'Sin consultar'}</span>
      )}
      {guardada ? (
        <Tooltip texto="Volver a consultar (gratis)">
          <Boton variante="fantasma" tamano="chico" soloIcono icono={RefreshCw} etiqueta="Volver a consultar el saldo de Apify" cargando={actualizando} onClick={actualizar} />
        </Tooltip>
      ) : null}
    </div>
  );
}

/**
 * El saldo real de kie, junto a su clave (GET /api/saldo, una consulta gratis).
 * Junto con el costo aproximado de cada modelo (Ajustes › Modelos), es el único dinero fuera del informe de la entrega.
 */
export function SaldoKie({ guardada }) {
  const { datos, cargando, recargar } = useSaldo(guardada === true);
  const [actualizando, setActualizando] = useState(false);
  const s = datos?.kie || null;
  const tiene = typeof s?.creditos === 'number';

  const actualizar = async () => {
    setActualizando(true);
    try {
      await apiAjustes.saldo({ fresco: true });
    } catch {
      /* el error se ve al recargar */
    }
    invalidar('saldo');
    await recargar();
    setActualizando(false);
  };

  const revisando = guardada === null || (guardada && cargando && !datos);
  const detalle = revisando
    ? 'Revisando…'
    : !guardada
      ? 'Guarda tu clave de kie.ai y aquí vas a ver tu saldo.'
      : tiene
        ? [typeof s.dolares === 'number' ? `Unos ${dinero(s.dolares)}` : null, s.consultado ? `consultado ${fechaRelativa(s.consultado)}` : 'recién consultado'].filter(Boolean).join(' · ')
        : s?.error || 'No pude consultar tu saldo.';

  return (
    <div className={`saldo${tiene ? ' saldo--con-dato' : ''}${guardada && s && !tiene ? ' saldo--sin-dato' : ''}`}>
      <span className="saldo__icono" aria-hidden="true">
        <Wallet size={17} strokeWidth={2} />
      </span>
      <span className="saldo__textos">
        <span className="saldo__titulo">Tu saldo de kie.ai</span>
        <span className="saldo__detalle">{detalle}</span>
      </span>
      {revisando ? (
        <Esqueleto ancho={110} alto={28} />
      ) : tiene ? (
        <span className="saldo__valor t-num">
          {numero(s.creditos)}
          <span className="saldo__unidad">créditos</span>
        </span>
      ) : (
        <span className="saldo__pendiente">{!guardada ? 'Sin clave' : s?.motivo === 'clave-invalida' ? 'Revisa la clave' : s?.motivo === 'sin-conexion' ? 'Sin conexión' : 'Sin consultar'}</span>
      )}
      {guardada ? (
        <Tooltip texto="Volver a consultar (gratis)">
          <Boton variante="fantasma" tamano="chico" soloIcono icono={RefreshCw} etiqueta="Volver a consultar el saldo" cargando={actualizando} onClick={actualizar} />
        </Tooltip>
      ) : null}
      <a className="saldo__recargar" href={ENLACE_RECARGA_KIE} target="_blank" rel="noopener noreferrer">
        Recargar
        <ArrowUpRight size={13} strokeWidth={2.2} aria-hidden="true" />
      </a>
    </div>
  );
}

/** La ilustración de la tarjeta de tu IA: anuncios reales y un guion escribiéndose. */
function ArteGuion() {
  // las muestras de los estilos (GET /api/estilos)
  const { muestras } = useMuestras(ESTILOS_DE_MUESTRA);
  // (ninguna línea de otro anuncio: lo que se escribe es siempre de tu producto)
  const lineas = ['El gancho, escrito para tu producto.', 'La prueba y el cierre, en tu idioma.'];
  const fotos = muestras.filter((a) => a.miniatura).slice(0, 3);
  return (
    <div className="conexion-claude__arte" aria-hidden="true">
      <div className="arte-guion__abanico">
        {fotos.map((a, i) => (
          <span key={a.slug || a.clave} className={`arte-guion__carta arte-guion__carta--${i}`}>
            <img src={miniatura(a.miniatura, 200)} alt="" draggable="false" />
          </span>
        ))}
      </div>
      <div className="arte-guion__hoja">
        <div className="arte-guion__cabecera">
          <span className="arte-guion__pluma">
            <PenLine size={12} strokeWidth={2.4} />
          </span>
          Guion
          <span className="arte-guion__vivo">
            <PuntoEstado estado="generando" />
            Escribiendo
          </span>
        </div>
        <ol className="arte-guion__lineas">
          {lineas.map((l, i, todas) => (
            <li key={i} style={{ '--i': i }} className={i === todas.length - 1 ? 'es-ultima' : undefined}>
              {l}
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- elegir tu IA

const OPCIONES_IA = [
  { id: 'claude', icono: Sparkles, titulo: 'Claude', texto: 'Con tu cuenta de Claude (Pro o Max).', boton: 'Conectar con Claude' },
  { id: 'codex', icono: MessageCircle, titulo: 'ChatGPT', texto: 'Con tu cuenta de ChatGPT. Usa Codex, el programa de OpenAI.', boton: 'Conectar con ChatGPT' },
];

/**
 * Las dos tarjetas iguales para elegir tu IA (una al lado de la otra; una debajo de la otra en el celular).
 * "Conectar con …" la elige y, si le falta su programa, lo empieza a instalar.
 */
export function TarjetasIA({ motor, nota = 'Las dos hacen lo mismo en la app. Puedes cambiar cuando quieras en Ajustes › Conexiones.' }) {
  const [eligiendo, setEligiendo] = useState(null);
  const conectar = async (id) => {
    setEligiendo(id);
    try {
      await motor.conectarCon(id);
    } finally {
      setEligiendo(null);
    }
  };
  return (
    <div className="ia-eleccion">
      <div className="ia-eleccion__tarjetas">
        {OPCIONES_IA.map((o) => {
          const Icono = o.icono;
          return (
            <div key={o.id} className="ia-opcion">
              <span className="ia-opcion__icono" aria-hidden="true">
                <Icono size={20} strokeWidth={2} />
              </span>
              <span className="ia-opcion__titulo">{o.titulo}</span>
              <span className="ia-opcion__texto">{o.texto}</span>
              <Boton variante="secundario" bloque cargando={eligiendo === o.id} disabled={Boolean(eligiendo) && eligiendo !== o.id} onClick={() => conectar(o.id)}>
                {o.boton}
              </Boton>
            </div>
          );
        })}
      </div>
      {nota ? <p className="ia-eleccion__nota">{nota}</p> : null}
    </div>
  );
}

// ---------------------------------------------------------------- el inicio de sesión de ChatGPT

// solo se enlaza a la página oficial de OpenAI (lo demás que llegara no se convierte en un enlace)
const DE_OPENAI = /^https:\/\/auth\.openai\.com\//;
const ENLACE_CODIGO = 'https://auth.openai.com/codex/device';
const DE_ANTHROPIC = /^https:\/\/(claude\.ai|claude\.com|platform\.claude\.com|console\.anthropic\.com)\//;

/** Qué hacer mientras se inicia sesión en ChatGPT: el navegador (con sus enlaces) o el código para escribir. */
export function DetalleLoginCodex({ motor }) {
  const l = motor.login;
  if (!l?.enCurso) return null;
  const antes = motor.porPuerto ? 'No pude abrir el inicio de sesión en el navegador. Entra con un código: ' : '';
  if (l.codigo) {
    const enlace = DE_OPENAI.test(l.enlace || '') ? l.enlace : ENLACE_CODIGO;
    return (
      <span className="ia-login">
        {antes}Abre{' '}
        <a href={enlace} target="_blank" rel="noopener noreferrer" className="ia-login__enlace">
          <strong>auth.openai.com/codex/device</strong>
        </a>{' '}
        y escribe este código: <strong className="ia-login__codigo t-mono">{l.codigo}</strong>. Vence en 15 minutos.
      </span>
    );
  }
  if (motor.porPuerto || /c[oó]digo/i.test(String(l.modo || ''))) return <span className="ia-login">{antes || ''}Pidiendo tu código…</span>;
  return (
    <span className="ia-login">
      Se abrió tu navegador. Entra con tu cuenta de ChatGPT y vuelve aquí.
      <span className="ia-login__enlaces">
        {DE_OPENAI.test(l.url || '') ? (
          <a href={l.url} target="_blank" rel="noopener noreferrer" className="ia-enlace">
            ¿No se abrió? Ábrelo aquí
          </a>
        ) : null}
        {!motor.sinCodigo ? (
          <button type="button" className="ia-enlace" onClick={() => motor.iniciarSesion({ conCodigo: true })}>
            Entrar con un código
          </button>
        ) : null}
      </span>
    </span>
  );
}

/**
 * Por qué no se pudo iniciar sesión en ChatGPT (el último intento ya terminó), en palabras simples; null si no hay
 * nada que explicar. login.error lo deja el servidor: 'puerto', 'sin-codigo', 'tiempo', 'fallo' o 'sin-codex'.
 */
export function textoErrorLogin(motor) {
  const l = motor?.login;
  if (!l || l.enCurso || typeof l.error !== 'string' || !l.error) return null;
  switch (l.error) {
    case 'codigo':
      return 'Claude no aceptó ese código: puede estar incompleto o vencido. Inicia sesión otra vez y usa el código nuevo.';
    case 'sin-codigo-nube':
      return 'Tu cuenta no deja entrar con un código. En ChatGPT, abre Configuración › Seguridad, activa el inicio de sesión con código de dispositivo para Codex y vuelve a intentarlo.';
    case 'fallo':
    case 'sin-codex':
      return `No pude abrir el inicio de sesión de ${motor.id === 'claude' ? 'Claude' : 'ChatGPT'}. Vuelve a intentarlo.`;
    case 'tiempo':
      return 'El inicio de sesión venció. Vuelve a intentarlo.';
    case 'sin-codigo':
      return motor.porPuerto ? 'No pude abrir tu navegador y tu cuenta no deja entrar con un código. Vuelve a intentarlo en un momento.' : 'Tu cuenta no deja entrar con un código. Entra con el navegador.';
    case 'puerto':
      // (la pantalla que lo pidió pasa sola al código; esto lo ve otra que no lo pidió)
      return 'No pude abrir el inicio de sesión en el navegador. Vuelve a intentarlo.';
    default:
      return /\s/.test(l.error) ? l.error : null;
  }
}

/** Los botones mientras se inicia sesión en ChatGPT: «Copiar código» (si hay) y «Cancelar». */
export function AccionesLoginCodex({ motor, tamano = 'chico' }) {
  const { aviso } = useAvisos();
  const [cancelando, setCancelando] = useState(false);
  const codigo = motor.login?.codigo;
  const copiar = async () => {
    const ok = await copiarTexto(codigo);
    aviso(ok ? { tipo: 'ok', titulo: 'Código copiado' } : { tipo: 'aviso', titulo: 'No pude copiarlo', texto: 'Escríbelo tal cual lo ves.' });
  };
  const cancelar = async () => {
    setCancelando(true);
    await motor.cancelarLogin();
    setCancelando(false);
  };
  return (
    <>
      {codigo ? (
        <Boton variante="primario" tamano={tamano} icono={Copy} onClick={copiar}>
          Copiar código
        </Boton>
      ) : null}
      <Boton variante={codigo ? 'fantasma' : 'secundario'} tamano={tamano} cargando={cancelando} onClick={cancelar}>
        Cancelar
      </Boton>
    </>
  );
}

// ---------------------------------------------------------------- el inicio de sesión de Claude en la nube (NUBE-017)

/** Qué hacer mientras se inicia sesión en Claude desde la nube: abrir su página y traer el código. */
function DetalleLoginClaude({ motor }) {
  const l = motor.login;
  if (l.enviado) return <span className="ia-login">Claude está revisando tu código…</span>;
  if (!DE_ANTHROPIC.test(l.enlace || '')) return <span className="ia-login">Pidiendo tu enlace a Claude…</span>;
  return (
    <span className="ia-login">
      <a href={l.enlace} target="_blank" rel="noopener noreferrer" className="ia-login__enlace">
        <strong>Abre la página de Claude</strong>
      </a>{' '}
      y entra con tu cuenta Pro o Max. Al final te muestra un código: cópialo y pégalo aquí. Tienes 10 minutos.
    </span>
  );
}

/** El campo para pegar el código de Claude, con «Enviar código» y «Cancelar». */
function AccionesLoginClaude({ motor, tamano = 'chico' }) {
  const [codigo, setCodigo] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [cancelando, setCancelando] = useState(false);
  const revisando = Boolean(motor.login.enviado);
  const listo = DE_ANTHROPIC.test(motor.login.enlace || '') && !revisando;
  const enviar = async () => {
    if (!codigo.trim() || enviando || !listo) return;
    setEnviando(true);
    if (await motor.enviarCodigo(codigo)) setCodigo('');
    setEnviando(false);
  };
  const cancelar = async () => {
    setCancelando(true);
    await motor.cancelarLogin();
    setCancelando(false);
  };
  return (
    <>
      {listo ? (
        <CampoTexto
          aria-label="Código de Claude"
          placeholder="Pega aquí el código"
          value={codigo}
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
          onChange={(e) => setCodigo(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              enviar();
            }
          }}
        />
      ) : null}
      {listo || revisando ? (
        <Boton variante="primario" tamano={tamano} cargando={enviando || revisando} disabled={listo && !codigo.trim()} onClick={enviar}>
          {revisando ? 'Revisando…' : 'Enviar código'}
        </Boton>
      ) : null}
      <Boton variante="fantasma" tamano={tamano} cargando={cancelando} onClick={cancelar}>
        Cancelar
      </Boton>
    </>
  );
}

/** Lo de la IA elegida mientras se inicia sesión (motor.login.enCurso): ChatGPT o, en la nube, Claude. */
export const DetalleLogin = ({ motor }) => (motor.id === 'claude' ? <DetalleLoginClaude motor={motor} /> : <DetalleLoginCodex motor={motor} />);
export const AccionesLogin = ({ motor, tamano }) => (motor.id === 'claude' ? <AccionesLoginClaude motor={motor} tamano={tamano} /> : <AccionesLoginCodex motor={motor} tamano={tamano} />);

// ---------------------------------------------------------------- las filas de tu IA

// Codex pesa unos 180 MB en Windows y unos 150 MB en la Mac
const MB_CODEX = typeof navigator !== 'undefined' && /Mac/i.test(navigator.userAgent || '') ? 150 : 180;
export const NO_PUDE_INSTALAR = 'No pude instalarlo. Revisa tu internet y que tengas al menos 1 GB libre, y vuelve a intentarlo.';
/** Lo que se dice mientras se instala el programa de esa IA. */
export const textoInstalando = (id) =>
  id === 'codex' ? `Bajando Codex (unos ${MB_CODEX} MB). La primera vez tarda unos minutos.` : 'Instalando Claude Code con el instalador oficial…';

/** La barra del avance de la instalación (con la frase del momento y el porcentaje, si se sabe). */
export function BarraInstalando({ instalando, className = 'ia-fila__barra' }) {
  const ins = instalando || {};
  const porcentaje = Number(ins.porcentaje);
  const sabe = Number.isFinite(porcentaje) && porcentaje > 0;
  // (la frase de "Bajando…" / "Instalando…" ya está arriba de la barra: solo se suman las que siguen)
  const fase = typeof ins.fase === 'string' && ins.fase.trim() && !/^(Bajando|Instalando)\b/.test(ins.fase.trim()) ? ins.fase : undefined;
  return (
    <BarraDeProgreso
      className={className}
      tono="cian"
      grosor="fina"
      valor={sabe ? porcentaje : 0}
      indeterminada={!sabe}
      animada
      etiqueta={fase}
      mostrarValor={sabe}
    />
  );
}

/** La fila del programa de tu IA: «{programa} en esta PC», con «Instalar» y su avance. */
function FilaPrograma({ motor, revisar, revisando }) {
  const [pidiendo, setPidiendo] = useState(false);
  const esCodex = motor.id === 'codex';
  const instalar = async () => {
    setPidiendo(true);
    await motor.instalar();
    setPidiendo(false);
  };
  const botonInstalar = (texto = 'Instalar', { apagado = false, icono = Download } = {}) => (
    <Boton variante="primario" tamano="chico" icono={icono} cargando={pidiendo} disabled={apagado} onClick={instalar}>
      {texto}
    </Boton>
  );
  const aMano = !esCodex ? (
    <Boton variante="fantasma" tamano="chico" iconoDerecha={ArrowUpRight} href={ENLACE_INSTALAR_CLAUDE} target="_blank" rel="noopener noreferrer">
      Cómo instalarlo a mano
    </Boton>
  ) : null;
  // Claude Code se puede instalar a mano: "volver a revisar" lo encuentra
  const revisarClaude = !esCodex ? (
    <Tooltip texto="Ya lo instalé: volver a revisar">
      <Boton variante="fantasma" tamano="chico" soloIcono icono={RefreshCw} etiqueta="Volver a revisar si está instalado" cargando={revisando} onClick={revisar} />
    </Tooltip>
  ) : null;

  let detalle;
  let acciones;
  const ok = Boolean(motor.instalado && !motor.otraVersion && !motor.instalandoAhora);
  if (motor.instalandoAhora) {
    detalle = (
      <>
        {textoInstalando(motor.id)}
        <BarraInstalando instalando={motor.instalando} />
      </>
    );
    acciones = <Insignia estado="generando" texto="Instalando" />;
  } else if (motor.instalado === null) {
    detalle = 'Revisando…';
    acciones = <Esqueleto ancho={86} alto={24} />;
  } else if (ok) {
    detalle = `Instalado${motor.version ? ` · versión ${motor.version}` : ''}`;
    acciones = <Insignia estado="listo" texto="Instalado" />;
  } else if (esCodex && motor.enUso) {
    detalle = 'ChatGPT está trabajando: espera a que termine para reinstalar Codex.';
    acciones = botonInstalar('Instalar', { apagado: true });
  } else if (motor.respaldo) {
    // un servidor de antes: Claude Code lo instala el lanzador
    detalle = 'No lo encuentro en esta PC. Cierra la ventana negra y vuelve a abrir Anuncios con IA: lo instala solo.';
    acciones = (
      <>
        {revisarClaude}
        {aMano}
      </>
    );
  } else if (motor.falloInstalar) {
    detalle = NO_PUDE_INSTALAR;
    acciones = (
      <>
        {aMano}
        {botonInstalar('Reintentar', { icono: RotateCcw })}
      </>
    );
  } else if (motor.otraVersion) {
    detalle = 'Hay que dejar la versión que usa la app.';
    acciones = botonInstalar();
  } else {
    detalle = motor.nube ? 'No lo encuentro en la nube.' : 'No está en esta PC.';
    acciones = (
      <>
        {revisarClaude}
        {botonInstalar()}
      </>
    );
  }

  return (
    <div className="claude-fila">
      <span className={`claude-fila__icono${ok ? ' claude-fila__icono--ok' : ''}`} aria-hidden="true">
        <TerminalSquare size={17} strokeWidth={2} />
      </span>
      <span className="claude-fila__textos">
        <span className="claude-fila__titulo">{motor.nube ? motor.programa : `${motor.programa} en esta PC`}</span>
        <span className="claude-fila__detalle">{detalle}</span>
      </span>
      <span className="claude-fila__acciones">{acciones}</span>
    </div>
  );
}

/** La fila de la cuenta: «Tu cuenta de Claude» / «Tu cuenta de ChatGPT», con «Iniciar sesión». */
function FilaCuenta({ motor, revisar, revisando }) {
  const [abriendo, setAbriendo] = useState(false);
  const [saliendo, setSaliendo] = useState(false);
  const esCodex = motor.id === 'codex';
  const iniciar = async () => {
    setAbriendo(true);
    await motor.iniciarSesion();
    setAbriendo(false);
  };
  const salir = async () => {
    setSaliendo(true);
    await motor.salir();
    setSaliendo(false);
  };
  const [cambiando, setCambiando] = useState(false);
  const cambiar = async () => {
    setCambiando(true);
    await motor.cambiarCuenta();
    setCambiando(false);
  };
  const sinPrograma = !motor.instalado || motor.otraVersion || motor.instalandoAhora;
  const botonIniciar = (variante = 'primario') => (
    <Boton variante={variante} tamano="chico" icono={LogIn} cargando={abriendo} disabled={sinPrograma} onClick={iniciar}>
      Iniciar sesión
    </Boton>
  );
  const conPlanes = `${motor.cuenta}${motor.planes ? ` (${motor.planes})` : ''}`;

  let detalle;
  let acciones;
  let notas = null;
  if (sinPrograma) {
    detalle = `Primero instala ${motor.programa}${motor.nube ? '' : ' en esta PC'}`;
    acciones = botonIniciar('secundario');
  } else if (motor.sesion === null) {
    detalle = 'Revisando…';
    acciones = <Esqueleto ancho={110} alto={32} />;
  } else if (motor.cambiandoCuenta) {
    detalle = 'Se abrió la ventana de Claude: primero se cierra la cuenta anterior y después entras con la otra (Pro o Max). Vuelve aquí cuando termines.';
    acciones = (
      <Boton variante="primario" tamano="chico" icono={LogIn} cargando onClick={() => motor.cambiarCuenta()}>
        Esperando…
      </Boton>
    );
  } else if (motor.conectado) {
    detalle = `Sesión iniciada con ${motor.cuenta}${motor.email ? ` (${motor.email})` : ''}${esCodex && motor.plan ? ` · plan ${motor.plan}${motor.espacio ? ` en el espacio «${motor.espacio}»` : ''}` : ''}.`;
    acciones = <Insignia estado="listo" texto="Conectada" />;
    if (!esCodex) {
      // (2026-11-19g) otra cuenta de Claude: la del programa de escritorio de Claude es aparte, Claude Code tiene la suya
      notas = (
        <>
          <button type="button" className="ia-enlace ia-enlace--chico" disabled={cambiando} onClick={cambiar} title="¿Se acabó el uso de esta cuenta? Entra con otra: lo que esperaba por el límite sigue solo.">
            Cambiar de cuenta
          </button>
        </>
      );
    }
    if (esCodex) {
      notas = (
        <>
          {motor.avisoPlan ? (
            <span className="claude-fila__nota claude-fila__nota--aviso">
              Tu plan de ChatGPT ({motor.avisoPlan}) puede no incluir Codex o traer muy poco uso. Si la app te avisa que no le queda uso, revisa tu plan en chatgpt.com.
            </span>
          ) : null}
          <span className="claude-fila__nota">¿Pagaste otro plan (Plus, Pro, Business) o quieres usar otro espacio de trabajo? La app ya lo revisa sola; si no aparece aquí, toca «Cerrar sesión en la app», vuelve a iniciar y en la página de ChatGPT elige ese espacio.</span>
          <button type="button" className="ia-enlace ia-enlace--chico" disabled={saliendo} onClick={salir}>
            Cerrar sesión en la app
          </button>
        </>
      );
    }
  } else if (motor.login?.enCurso) {
    detalle = <DetalleLogin motor={motor} />;
    acciones = <AccionesLogin motor={motor} />;
  } else if (motor.esperandoClaude) {
    detalle = 'Se abrió la ventana de Claude. Entra con tu cuenta Pro o Max y vuelve aquí.';
    acciones = (
      <Boton variante="primario" tamano="chico" icono={LogIn} cargando onClick={iniciar}>
        Esperando…
      </Boton>
    );
  } else if (motor.otraCuenta) {
    detalle = esCodex
      ? 'Codex entró con una clave de API, no con tu cuenta de ChatGPT. Inicia sesión con tu cuenta.'
      : motor.motivo || 'Tu Claude Code entró con una clave de API, no con tu cuenta de Claude. Inicia sesión con tu cuenta (Pro o Max).';
    acciones = botonIniciar();
  } else if (motor.sesion === 'desconocido') {
    detalle = 'No pude comprobar tu sesión todavía';
    acciones = (
      <>
        <Tooltip texto="Volver a revisar tu sesión">
          <Boton variante="fantasma" tamano="chico" soloIcono icono={RefreshCw} etiqueta="Volver a revisar tu sesión" cargando={revisando} onClick={revisar} />
        </Tooltip>
        {botonIniciar('secundario')}
      </>
    );
  } else {
    detalle = textoErrorLogin(motor) || `Inicia sesión con ${conPlanes}.`;
    acciones = botonIniciar();
  }

  return (
    <div className="claude-fila">
      <span className={`claude-fila__icono${motor.conectado ? ' claude-fila__icono--ok' : ''}`} aria-hidden="true">
        <UserRound size={17} strokeWidth={2} />
      </span>
      <span className="claude-fila__textos">
        <span className="claude-fila__titulo">{mayuscula(motor.cuenta)}</span>
        <span className="claude-fila__detalle">{detalle}</span>
        {notas}
      </span>
      <span className="claude-fila__acciones">{acciones}</span>
    </div>
  );
}

/**
 * Tu IA elegida en dos filas: su programa en esta PC («Instalar», con el avance) y tu cuenta («Iniciar sesión»).
 * Sin IA elegida no muestra nada (van las dos tarjetas de TarjetasIA).
 */
export function FilasMotor({ compacto = false }) {
  const motor = useMotor();
  const [revisando, setRevisando] = useState(false);
  if (!motor.elegido) return null;
  const revisar = async () => {
    setRevisando(true);
    avisarConexiones();
    await motor.recargar();
    setRevisando(false);
  };
  return (
    <div className={`claude-filas${compacto ? ' claude-filas--compacto' : ''}`}>
      <FilaPrograma motor={motor} revisar={revisar} revisando={revisando} />
      <FilaCuenta motor={motor} revisar={revisar} revisando={revisando} />
    </div>
  );
}

/** «Volver a Claude» / «Volver a ChatGPT»: deshace en un clic el cambio de IA, mientras la nueva no está lista. */
export function VolverAIA({ motor }) {
  const { aviso } = useAvisos();
  const [volviendo, setVolviendo] = useState(false);
  if (!motor.anterior || !MOTORES[motor.anterior]) return null;
  const volver = async () => {
    setVolviendo(true);
    try {
      await motor.volverA(motor.anterior);
    } catch (e) {
      aviso({ tipo: 'error', titulo: 'No pude volver', texto: e.message });
    } finally {
      setVolviendo(false);
    }
  };
  return (
    <button type="button" className="ia-enlace" disabled={volviendo} onClick={volver}>
      Volver a {MOTORES[motor.anterior].nombre}
    </button>
  );
}

/** «Cambiar de IA»: se confirma y se elige la otra. Lo ya escrito no se pierde. */
function CambiarIA({ motor }) {
  const [abierto, setAbierto] = useState(false);
  const [cambiando, setCambiando] = useState(false);
  const [error, setError] = useState(null);
  const otra = MOTORES[otraIA(motor.id)].nombre;
  const cambiar = async () => {
    setCambiando(true);
    setError(null);
    try {
      await motor.elegir(otraIA(motor.id), { recordar: true });
      setAbierto(false);
    } catch (e) {
      setError(e.estado === 409 ? 'Tu IA está escribiendo algo ahora. Espera a que termine y vuelve a intentarlo.' : e.message);
    } finally {
      setCambiando(false);
    }
  };
  return (
    <>
      <Boton
        variante="secundario"
        tamano="chico"
        icono={ArrowLeftRight}
        onClick={() => {
          setError(null);
          setAbierto(true);
        }}
      >
        Cambiar de IA
      </Boton>
      <Modal
        abierto={abierto}
        onCerrar={() => setAbierto(false)}
        tamano="chico"
        icono={ArrowLeftRight}
        titulo={`¿Cambiar a ${otra}?`}
        descripcion={`Lo que ya está escrito no se pierde. Lo nuevo lo escribe ${otra} con tu cuenta.`}
        pie={
          <>
            <Boton variante="fantasma" onClick={() => setAbierto(false)}>
              Cancelar
            </Boton>
            <Boton variante="primario" cargando={cambiando} onClick={cambiar}>
              Cambiar a {otra}
            </Boton>
          </>
        }
      >
        {error ? (
          <p className="ia-cambio__error" role="alert">
            {error}
          </p>
        ) : null}
      </Modal>
    </>
  );
}

/** `alElegirModelos`: lleva a la sección Modelos de Ajustes (sin él, el botón no aparece). */
export function Conexiones({ estado, recargar, alElegirModelos }) {
  const e = estado;
  const motor = useMotor();
  const lugar = useLugarDeClaves();

  return (
    <Seccion
      id="conexiones"
      className="ajustes__seccion"
      titulo="Conexiones"
      descripcion="Quién escribe tus guiones, quién hace las imágenes y los videos, y quién pone la voz."
    >
      {/* Tu IA */}
      <Tarjeta variante="elevada" relleno="ninguno" className="conexion-claude">
        <ArteGuion />
        <div className="conexion-claude__cuerpo">
          <div className="conexion-claude__cabecera">
            <div className="pila" style={{ '--hueco': '6px' }}>
              <span className="t-etiqueta">Guiones y textos</span>
              <h3 className="conexion-claude__titulo">{motor.elegido ? `Tu IA: ${motor.nombre}` : 'Tu IA'}</h3>
              <p className="conexion-claude__lema">
                {motor.elegido
                  ? `Los guiones y los anuncios de imagen los escribe ${motor.nombre} con tu cuenta.`
                  : 'Tus guiones y tus anuncios de imagen los escribe una IA con tu propia cuenta. Elige la que ya usas: no necesitas ninguna clave.'}
              </p>
            </div>
            {motor.elegido && !motor.respaldo ? <CambiarIA motor={motor} /> : null}
          </div>
          {motor.revisando && !motor.elegido ? <Esqueleto alto={124} /> : motor.elegido ? <FilasMotor /> : <TarjetasIA motor={motor} nota="Las dos hacen lo mismo en la app." />}
          {motor.anterior ? (
            <p className="ia-volver">
              <VolverAIA motor={motor} />
            </p>
          ) : null}
          <p className="conexion-claude__nota">
            <ShieldCheck size={14} strokeWidth={2} aria-hidden="true" />
            {motor.elegido ? `Nunca te pedimos una clave: usa tu cuenta de ${motor.nombre}.` : 'Nunca te pedimos una clave: usa tu cuenta.'}
          </p>
        </div>
      </Tarjeta>

      {/* Las imágenes de los anuncios de imagen: tu ChatGPT (sin costo por imagen) o kie.ai */}
      <TarjetaChatGPTImagenes />

      {/* (2026-11-29d) o tu cuenta de Gemini: Nano Banana en Google Flow (anuncios de imagen y landings) */}
      <TarjetaGeminiFlow />

      {/* Imágenes, videos y música: kie.ai, su clave y su saldo */}
      <Tarjeta className="conexion-bloque">
        <div className="conexion-bloque__cabecera">
          <div className="pila" style={{ '--hueco': '4px' }}>
            <h3 className="conexion-bloque__titulo">Videos, música e imágenes de los videos</h3>
            <p className="conexion-bloque__texto">Los hace kie.ai con tu cuenta, con los modelos de IA que elegiste:</p>
          </div>
          <div className="modelos-kie__fila">
            <span className="modelos-kie" aria-label="Modelos de IA">
              {modelosDe(e).map((m) => (
                <span key={m} className="modelos-kie__modelo">
                  {m}
                </span>
              ))}
            </span>
            {alElegirModelos ? (
              <Boton variante="fantasma" tamano="chico" icono={SlidersHorizontal} onClick={alElegirModelos}>
                Cambiar modelos
              </Boton>
            ) : null}
          </div>
        </div>
        <ImagenesDeVideos />
        <ClaveKie estado={e} alCambiar={recargar} />
        <SaldoKie guardada={e ? Boolean(e.claves?.kie) : null} />
      </Tarjeta>

      {/* Voz */}
      <Tarjeta className="conexion-bloque">
        <div className="conexion-bloque__cabecera">
          <div className="pila" style={{ '--hueco': '4px' }}>
            <h3 className="conexion-bloque__titulo">Voz</h3>
            <p className="conexion-bloque__texto">ElevenLabs pone la voz del narrador y saca los tiempos de cada palabra para los subtítulos.</p>
          </div>
        </div>
        <ClaveElevenLabs estado={e} alCambiar={recargar} />
      </Tarjeta>

      {/* Investigación: Apify lee Reddit (opcional) */}
      <Tarjeta className="conexion-bloque">
        <div className="conexion-bloque__cabecera">
          <div className="pila" style={{ '--hueco': '4px' }}>
            <h3 className="conexion-bloque__titulo">Investigación: Apify (Reddit)</h3>
            <p className="conexion-bloque__texto">
              Opcional. Con tu token, la Investigación de mercado lee lo que la gente dice de verdad en Reddit: sus dolores, deseos y frases, cada una con su link. Antes de cada búsqueda te muestra cuánto cuesta y espera tu sí. Sin token, sigue con la búsqueda web.
            </p>
          </div>
        </div>
        <ClaveApify estado={e} alCambiar={recargar} />
        <SaldoApify guardada={e ? Boolean(e.claves?.apify) : null} />
        {/* la guía de «pega aquí» solo cuando ya se sabe que no es la nube (ni un instante antes) */}
        {lugar.claves && !lugar.nube ? (
          <details className="conexion-ayuda">
            <summary>Cómo saco mi token de Apify (3 pasos)</summary>
            <ol>
              <li>
                Crea tu cuenta gratis en{' '}
                <a href="https://console.apify.com/sign-up" target="_blank" rel="noopener noreferrer">
                  apify.com
                </a>
                . El plan gratis trae un poco de saldo cada mes.
              </li>
              <li>
                Abre{' '}
                <a href={ENLACES_CLAVE.apify} target="_blank" rel="noopener noreferrer">
                  Settings › API &amp; Integrations
                </a>{' '}
                y copia tu «Personal API token» (empieza con apify_api_).
              </li>
              <li>Pégalo aquí y toca Guardar. La app lo comprueba antes de guardarlo.</li>
            </ol>
            <p>Tu token queda solo en este computador (en el archivo .env) y nunca se muestra en la app.</p>
          </details>
        ) : null}
      </Tarjeta>

      {/* Inspiración: la Biblioteca de anuncios de Meta (opcional) */}
      <Tarjeta className="conexion-bloque">
        <div className="conexion-bloque__cabecera">
          <div className="pila" style={{ '--hueco': '4px' }}>
            <h3 className="conexion-bloque__titulo">Inspiración: Biblioteca de anuncios de Meta</h3>
            <p className="conexion-bloque__texto">
              Opcional y gratis. Con tu token, Inspiración trae los anuncios directo de Meta. Ojo: la API oficial solo entrega anuncios que se mostraron en Europa (Unión Europea y Reino Unido); los de
              Latinoamérica se guardan con el botón de Chrome.
            </p>
          </div>
        </div>
        <ClaveMeta estado={e} alCambiar={recargar} />
        {/* la guía de «pega aquí» solo cuando ya se sabe que no es la nube (ni un instante antes) */}
        {lugar.claves && !lugar.nube ? (
          <details className="conexion-ayuda">
            <summary>Cómo saco mi token de Meta (5 pasos)</summary>
            <ol>
              <li>
                Verifica tu identidad en{' '}
                <a href="https://www.facebook.com/ID" target="_blank" rel="noopener noreferrer">
                  facebook.com/ID
                </a>
                . Meta lo pide una sola vez para usar la Biblioteca de anuncios y puede tardar uno o dos días.
              </li>
              <li>
                Acepta las condiciones en{' '}
                <a href="https://www.facebook.com/ads/library/api" target="_blank" rel="noopener noreferrer">
                  facebook.com/ads/library/api
                </a>{' '}
                (botón «Comenzar»).
              </li>
              <li>
                En{' '}
                <a href="https://developers.facebook.com/apps" target="_blank" rel="noopener noreferrer">
                  Meta for Developers
                </a>{' '}
                crea una app gratis (tipo «Otro» y luego «Empresa»).
              </li>
              <li>
                Abre el{' '}
                <a href={ENLACES_CLAVE.meta} target="_blank" rel="noopener noreferrer">
                  Explorador de la Graph API
                </a>
                , elige tu app y toca «Generate Access Token». Copia el token (empieza con EAA).
              </li>
              <li>
                Ese token vence en una o dos horas. Para uno de unos 60 días, pégalo en el{' '}
                <a href="https://developers.facebook.com/tools/debug/accesstoken/" target="_blank" rel="noopener noreferrer">
                  Depurador de tokens
                </a>{' '}
                y toca «Extender token de acceso». Pega aquí el largo y toca Guardar. Cuando venza, Inspiración te avisa: repite los pasos 4 y 5.
              </li>
            </ol>
            <p>Tu token queda solo en este computador (en el archivo .env) y nunca se muestra en la app.</p>
          </details>
        ) : null}
        <div className="pila" style={{ '--hueco': '4px', marginTop: 'var(--e-4)' }}>
          <h3 className="conexion-bloque__titulo">S.E.P: tu cuenta publicitaria de Meta</h3>
          <p className="conexion-bloque__texto">Opcional y gratis. Con este token, S.E.P lee tus anuncios con sus compras y métricas, y te dice cuáles escalar y a cuáles hacerles variaciones. Solo lee: nunca cambia nada en tu cuenta. Si tu token de arriba ya tiene el permiso ads_read, no hace falta.</p>
        </div>
        <ClaveMetaAds estado={e} alCambiar={recargar} />
        {/* la guía de «pega aquí» solo cuando ya se sabe que no es la nube (ni un instante antes) */}
        {lugar.claves && !lugar.nube ? (
          <details className="conexion-ayuda">
            <summary>Cómo saco el token de mi cuenta publicitaria (3 pasos)</summary>
            <ol>
              <li>
                En el{' '}
                <a href={ENLACES_CLAVE.meta} target="_blank" rel="noopener noreferrer">
                  Explorador de la Graph API
                </a>
                , elige tu app (la misma de arriba sirve) y en «Permissions» agrega <strong>ads_read</strong> (y read_insights).
              </li>
              <li>Toca «Generate Access Token», entra con la cuenta que administra tus anuncios y acepta. Copia el token (empieza con EAA).</li>
              <li>
                Para que dure unos 60 días, extiéndelo en el{' '}
                <a href="https://developers.facebook.com/tools/debug/accesstoken/" target="_blank" rel="noopener noreferrer">
                  Depurador de tokens
                </a>{' '}
                y pega aquí el largo. Cuando venza, S.E.P te avisa.
              </li>
            </ol>
          </details>
        ) : null}
      </Tarjeta>
    </Seccion>
  );
}
