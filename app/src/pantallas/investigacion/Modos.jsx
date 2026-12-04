// LOS MODOS NUEVOS DE LA INVESTIGACIÓN (2026-12-03): radares (Radar de marcas de laboratorio, Radar Temu), la Voz del
// cliente (2026-12-04: dolores y deseos que más se repiten y las palabras de la gente, con Reddit leído con Apify) y los pasos de
// una marca propia de cada producto (Mecanismo y oferta, Nombre y empaque, Vigilancia de competidores). Cada uno se lanza
// con su formulario, muestra su costo en créditos de TrendTrack y pide el sí antes de gastar; su resultado es un
// entregable con la marca Kads (Entregable.jsx).
//
//   <ModosGenerales />                        tarjetas en la portada de Investigación
//   <PaginaModo />                            #/investigacion/modo/:modo  (formulario y corridas anteriores)
//   <PasosMarcaPropia id={productoId} />      en el informe de un producto
import { useEffect, useState } from 'react';
import { ArrowRight, CircleAlert, CircleCheck, LoaderCircle, Lock, MessagesSquare, Play, Radar } from 'lucide-react';
import { Boton, CabeceraPagina, CampoTexto, Esqueleto, EstadoVacio, Interruptor, Modal, Selector, useAvisos } from '../../componentes/index.js';
import { invalidar } from '../../datos/api.js';
import { apiModos, claveModos, useModos } from '../../datos/investigacion-modos.js';
import { fechaRelativa } from '../../datos/formato.js';
import { enlace, ir, rutas } from '../../datos/rutas.js';
import './modos.css';

// Los campos de cada modo (las mismas claves que OPCIONES en lib/modos-investigacion/index.js)
const FORMULARIOS = {
  'radar-laboratorio': [
    { k: 'paises', etiqueta: 'Países de destino', placeholder: 'Colombia, México', ayuda: 'Se mide cada país por separado, nunca un promedio.' },
    { k: 'categorias', etiqueta: 'Categorías a priorizar', opcional: true, placeholder: 'Suplementos, belleza…' },
    { k: 'excluir', etiqueta: 'Excluir', opcional: true, placeholder: 'Lo que no quieres ver' },
    { k: 'reddit', etiqueta: 'Palabras para leer en Reddit con Apify', opcional: true, placeholder: 'bloating, barriga inflada', ayuda: 'Para traer la voz del cliente real (gasta saldo de Apify; te muestro el costo antes). Vacío = sin Reddit.' },
  ],
  'radar-temu': [
    { k: 'paises', etiqueta: 'Países donde vendes', placeholder: 'CO, MX, GT', ayuda: 'Competencia en español, país por país.' },
    { k: 'exclusiones', etiqueta: 'Excluir', opcional: true, placeholder: 'Solo ropa (por defecto)' },
    { k: 'presupuesto', etiqueta: 'Presupuesto de créditos de TrendTrack', tipo: 'number', placeholder: '150', ayuda: 'Entre 50 y 400. Con 150 alcanza para unos 120 anuncios y la competencia de los 10 productos principales.' },
    { k: 'ruta', etiqueta: 'Ruta', opciones: [['ambas', 'Dropshipping e importación'], ['dropshipping', 'Dropshipping'], ['importacion', 'Importación desde Alibaba']] },
    { k: 'catalogo', etiqueta: 'Catálogo de tu proveedor', opciones: [['ninguno', 'Ninguno'], ['effi', 'Effi (deja el enlace de búsqueda)']] },
    { k: 'brandtracker', etiqueta: 'Agregar Temu a mi brandtracker si no está', tipo: 'interruptor', ayuda: 'Gasta créditos de TrendTrack. Sin eso, la primera corrida trae menos datos.' },
    { k: 'reddit', etiqueta: 'Palabras para leer en Reddit con Apify', opcional: true, placeholder: 'bloating, barriga inflada', ayuda: 'Para traer la voz del cliente real (gasta saldo de Apify; te muestro el costo antes). Vacío = sin Reddit.' },
  ],
  // (2026-12-04) Voz del cliente: Reddit con Apify (opcional, con su costo antes) y la búsqueda web
  'voz-cliente': [
    { k: 'tema', etiqueta: 'El problema o deseo a escuchar', placeholder: 'Barriga inflada después de comer', ayuda: 'Como lo diría la gente, no el nombre del producto.' },
    { k: 'publico', etiqueta: 'Quién lo vive', opcional: true, placeholder: 'Mujeres de 30 a 55' },
    { k: 'paises', etiqueta: 'Países', placeholder: 'Colombia', ayuda: 'Se busca en español y en inglés.' },
    { k: 'reddit', etiqueta: 'Palabras para leer en Reddit con Apify', opcional: true, placeholder: 'bloating, barriga inflada, me siento hinchada', ayuda: 'Separadas por coma, en español o inglés. Gasta saldo de Apify y te muestro el costo antes. Vacío = solo búsqueda web.' },
    { k: 'subreddits', etiqueta: 'Subreddits', opcional: true, placeholder: 'Bloating, GutHealth', ayuda: 'Sin «r/». Vacío = en todo Reddit.' },
  ],
  'mecanismo-oferta': [
    { k: 'pais', etiqueta: 'País de lanzamiento', placeholder: 'Colombia' },
    { k: 'precio', etiqueta: 'Precio objetivo', opcional: true, placeholder: 'Si no lo pones, se propone como supuesto' },
    { k: 'carril', etiqueta: 'Carril', opciones: [['', 'Que lo recomiende la IA'], ['A: validar primero con un genérico', 'A · Validar primero con un genérico'], ['B: fabricar el producto propio', 'B · Fabricar mi producto propio']] },
  ],
  'nombre-empaque': [
    { k: 'referencia', etiqueta: 'Marca de referencia', opcional: true, placeholder: 'Un líder de EE. UU. o Reino Unido', ayuda: 'Si la dejas vacía, la IA propone 2 o 3 líderes.' },
    { k: 'pais', etiqueta: 'País', placeholder: 'Colombia' },
  ],
  vigilancia: [{ k: 'paises', etiqueta: 'Países a vigilar', placeholder: 'Colombia', ayuda: 'Además de EE. UU. y Reino Unido.' }],
};

const ESTADO = {
  lista: ['Lista', CircleCheck, 'mod-chip--ok'],
  investigando: ['Trabajando…', LoaderCircle, 'mod-chip--vivo'],
  error: ['No terminó', CircleAlert, 'mod-chip--error'],
};

function ChipEstado({ estado }) {
  const [texto, Icono, clase] = ESTADO[estado] || ESTADO.error;
  return (
    <span className={`mod-chip ${clase}`}>
      <Icono size={12} strokeWidth={2.4} className={estado === 'investigando' ? 'girando' : ''} aria-hidden="true" /> {texto}
    </span>
  );
}

/** El formulario de un modo, con la ventana del costo antes de gastar. */
export function LanzarModo({ m, producto = null, alLanzar }) {
  const { aviso } = useAvisos();
  const campos = FORMULARIOS[m.modo] || [];
  const [valores, setValores] = useState(() => Object.fromEntries(campos.map((c) => [c.k, c.tipo === 'interruptor' ? false : c.opciones ? c.opciones[0][0] : ''])));
  const [pidiendo, setPidiendo] = useState(null); // el costo, mientras se espera el sí
  const [ocupado, setOcupado] = useState(false);
  const poner = (k, v) => setValores((x) => ({ ...x, [k]: v }));

  const lanzar = async (confirmoCreditos) => {
    setOcupado(true);
    try {
      const r = await apiModos.lanzar(m.modo, { producto, opciones: valores, confirmoCreditos });
      setPidiendo(null);
      invalidar(claveModos(producto));
      await alLanzar?.(r.corrida);
    } catch (e) {
      if ((e?.estado ?? e?.status) === 428 && e.datos?.creditos) setPidiendo(e.datos.creditos);
      else aviso({ tipo: 'error', titulo: `No pude empezar «${m.titulo}»`, texto: e?.message || 'Vuelve a intentarlo.' });
    } finally {
      setOcupado(false);
    }
  };

  return (
    <div className="mod-lanzar">
      <div className="mod-lanzar__campos">
        {campos.map((c) =>
          c.tipo === 'interruptor' ? (
            <Interruptor key={c.k} activado={Boolean(valores[c.k])} onCambio={(v) => poner(c.k, v)} etiqueta={c.etiqueta} descripcion={c.ayuda} deshabilitado={ocupado} />
          ) : c.opciones ? (
            <Selector key={c.k} etiqueta={c.etiqueta} value={valores[c.k]} onChange={(e) => poner(c.k, e.target.value)} opciones={c.opciones.map(([valor, etiqueta]) => ({ valor, etiqueta }))} disabled={ocupado} />
          ) : (
            <CampoTexto key={c.k} etiqueta={c.etiqueta} opcional={c.opcional} placeholder={c.placeholder} ayuda={c.ayuda} type={c.tipo || 'text'} maxLength={200} value={valores[c.k]} onChange={(e) => poner(c.k, e.target.value)} disabled={ocupado} />
          ),
        )}
      </div>
      <p className="mod-costo">
        <CircleAlert size={14} strokeWidth={2} aria-hidden="true" />
        {m.creditos?.texto}. Tarda {m.tarda}. Sin tu sí no se gasta nada.
      </p>
      <div>
        <Boton variante="primario" icono={Play} onClick={() => lanzar(false)} cargando={ocupado}>
          Empezar
        </Boton>
      </div>
      <Modal
        abierto={Boolean(pidiendo)}
        onCerrar={() => setPidiendo(null)}
        titulo={valores.reddit?.trim() ? (m.trendtrack === false ? '¿Gastar saldo de Apify?' : '¿Gastar créditos y saldo de Apify?') : '¿Gastar créditos de TrendTrack?'}
        descripcion={`${String(pidiendo?.texto || '').replace(/\.$/, '')}. Tarda ${m.tarda}. Sin tu sí no consulto ${m.trendtrack === false ? 'Apify' : valores.reddit?.trim() ? 'TrendTrack ni Apify' : 'TrendTrack'}.`}
        icono={CircleAlert}
        tamano="chico"
        pie={
          <>
            <Boton variante="fantasma" onClick={() => setPidiendo(null)}>
              Cancelar
            </Boton>
            <Boton variante="primario" onClick={() => lanzar(true)} cargando={ocupado}>
              {valores.reddit?.trim() ? 'Sí, gastar' : 'Sí, gastar los créditos'}
            </Boton>
          </>
        }
      />
    </div>
  );
}

function ListaCorridas({ corridas }) {
  if (!corridas.length) return null;
  return (
    <ul className="mod-corridas">
      {corridas.map((c) => (
        <li key={c.id}>
          <a className="mod-corrida" href={enlace.corridaInvestigacion(c.id)}>
            <span className="mod-corrida__textos">
              <strong className="t-recortar">{c.hallazgo || c.titulo}</strong>
              <span className="t-mini t-3">
                {c.titulo} · {c.inicio ? fechaRelativa(c.inicio) : ''}
              </span>
            </span>
            <ChipEstado estado={c.estado} />
            <ArrowRight size={16} strokeWidth={2} aria-hidden="true" />
          </a>
        </li>
      ))}
    </ul>
  );
}

/** En la portada de Investigación: los radares (no dependen de un producto). */
export function ModosGenerales() {
  const { datos } = useModos(null, { cadaMs: 10000 });
  const modos = (datos?.modos || []).filter((m) => m.disponible && !m.pestana);
  if (!modos.length) return null;
  return (
    <section className="pila" style={{ '--hueco': 'var(--e-4)' }}>
      <h2 className="inv-h2">Radares</h2>
      <div className="mod-tarjetas">
        {modos.map((m) => {
          const ultimas = (datos.corridas || []).filter((c) => c.modo === m.modo);
          return (
            <a key={m.modo} className="mod-tarjeta" href={enlace.modoInvestigacion(m.modo)}>
              <span className="mod-tarjeta__icono">{m.modo === 'voz-cliente' ? <MessagesSquare size={18} strokeWidth={2} aria-hidden="true" /> : <Radar size={18} strokeWidth={2} aria-hidden="true" />}</span>
              <strong>{m.titulo}</strong>
              <span className="mod-tarjeta__texto">{m.corto}</span>
              <span className="t-mini t-3">{ultimas.length ? `${ultimas.length} hecho${ultimas.length > 1 ? 's' : ''} · el último ${fechaRelativa(ultimas[0].inicio)}` : m.creditos?.texto}</span>
            </a>
          );
        })}
      </div>
    </section>
  );
}

/** #/investigacion/modo/:modo — el formulario de un radar (o de la voz del cliente) y sus corridas anteriores. */
export function PaginaModo({ params }) {
  const modo = params?.modo;
  const { datos, cargando } = useModos(null, { cadaMs: 8000 });
  // (2026-12-04) la voz del cliente vive en la investigación de cada producto: el modo suelto vuelve a Investigación
  useEffect(() => {
    if (modo === 'voz-cliente') ir(rutas.vozCliente(), { reemplazar: true });
  }, [modo]);
  const m = (datos?.modos || []).find((x) => x.modo === modo);
  if (cargando && !datos) return <div className="pagina"><Esqueleto alto={200} /></div>;
  if (!m) return <div className="pagina"><EstadoVacio titulo="Este modo no existe" descripcion="Vuelve a Investigación de mercado." /></div>;
  const corridas = (datos.corridas || []).filter((c) => c.modo === modo);
  return (
    <div className="pagina inv pila" style={{ '--hueco': 'var(--e-6)' }}>
      <CabeceraPagina titulo={m.titulo} descripcion={m.corto} />
      {!m.disponible ? (
        <EstadoVacio icono={Lock} titulo="No disponible en esta copia" descripcion="Este modo necesita material que solo está en la copia del dueño de la app." />
      ) : datos.motor !== 'claude' && m.trendtrack !== false ? (
        <p className="img-nota img-nota--aviso">
          <CircleAlert size={14} strokeWidth={2} aria-hidden="true" /> Usa el conector de TrendTrack de tu cuenta de Claude. Elige Claude en <a href={enlace.ajustes()}>Ajustes › Conexiones</a>.
        </p>
      ) : (
        <section className="mod-panel">
          <h2 className="inv-h2">Nuevo</h2>
          <LanzarModo m={m} alLanzar={(cid) => ir(rutas.corridaInvestigacion(cid))} />
        </section>
      )}
      {corridas.length ? (
        <section className="pila" style={{ '--hueco': 'var(--e-3)' }}>
          <h2 className="inv-h2">Anteriores</h2>
          <ListaCorridas corridas={corridas} />
        </section>
      ) : null}
    </div>
  );
}

/** En el informe de un producto: los pasos 3, 4 y 5 de una marca propia. */
export function PasosMarcaPropia({ id }) {
  const { datos } = useModos(id, { cadaMs: 10000 });
  const [abierto, setAbierto] = useState(null);
  const modos = (datos?.modos || []).filter((m) => m.disponible);
  if (!modos.length) return null;
  return (
    <section className="mod-pasos" aria-label="Pasos de una marca propia">
      <header className="mod-pasos__cabeza">
        <h2 className="inv-h2">Pasos de tu marca propia</h2>
        <p className="t-3">Después de la investigación de la competencia: el brief para el laboratorio, el nombre y el empaque, y la vigilancia diaria.</p>
      </header>
      <ol className="mod-pasos__lista">
        {modos.map((m) => {
          const corridas = (datos.corridas || []).filter((c) => c.modo === m.modo);
          const bloqueado = m.requiere === 'competencia' && !datos.conCompetencia;
          return (
            <li key={m.modo} className="mod-paso">
              <div className="mod-paso__cabeza">
                <span className="mod-paso__n">{m.paso}</span>
                <div>
                  <strong>{m.titulo}</strong>
                  <p className="t-mini t-3">{m.corto}</p>
                </div>
                {bloqueado ? (
                  <span className="mod-chip"><Lock size={12} strokeWidth={2.4} aria-hidden="true" /> Primero la competencia</span>
                ) : (
                  <Boton variante={corridas.length ? 'secundario' : 'primario'} tamano="chico" onClick={() => setAbierto(abierto === m.modo ? null : m.modo)}>
                    {abierto === m.modo ? 'Cerrar' : corridas.length ? 'Hacer otro' : 'Empezar'}
                  </Boton>
                )}
              </div>
              {abierto === m.modo ? <LanzarModo m={m} producto={id} alLanzar={(cid) => ir(rutas.corridaInvestigacion(cid))} /> : null}
              <ListaCorridas corridas={corridas.slice(0, 3)} />
            </li>
          );
        })}
      </ol>
    </section>
  );
}
