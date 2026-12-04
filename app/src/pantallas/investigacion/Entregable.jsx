// EL ENTREGABLE DE UN MODO NUEVO DE LA INVESTIGACIÓN (#/investigacion/corrida/:cid, 2026-12-03). Lleva la marca Kads
// Corte (logo de Kads arriba y, si el producto tiene el suyo, al lado): oscuro en la pantalla, claro al imprimir.
// Además del informe por etapas (los mismos bloques de la investigación con TrendTrack), cada modo suma su panel:
//   Mecanismo y oferta   la promesa y lo que se puede y no se puede decir
//   Nombre y empaque     elegir nombre y título, y generar el mockup en kie.ai (con el costo antes)
//   Vigilancia           aprobar las marcas, la hora y activar la revisión diaria (con el costo antes), y sus alertas
//   Voz del cliente      el dolor y el deseo masivo, lo que más se repite y las palabras de la gente, cada cita con su link
import { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, BellRing, CircleAlert, FileDown, ImagePlus, LoaderCircle, Pause, Play, Printer, RotateCcw, Search } from 'lucide-react';
import { Boton, CampoTexto, Esqueleto, EstadoVacio, Interruptor, Logo, Modal, PuntoEstado, useAvisos } from '../../componentes/index.js';
import { invalidar } from '../../datos/api.js';
import { apiModos, useCorrida } from '../../datos/investigacion-modos.js';
import { enlace } from '../../datos/rutas.js';
import { Bloque, Chip, Cobertura, Rico, Traspaso } from './Competencia.jsx';
import './competencia.css';
import './modos.css';
import { VozResultado } from './VozCliente.jsx';

const lista = (x) => (Array.isArray(x) ? x.filter((v) => v != null && String(v).trim() !== '') : []);
const fecha = (iso) => {
  try {
    return new Date(iso).toLocaleDateString('es-CO', { day: 'numeric', month: 'long', year: 'numeric' });
  } catch {
    return '';
  }
};
const clave = (cid) => `investigacion-modos:corrida:${cid}`;

/** La ventana de «¿gastar?» que usan los tres paneles. */
function Confirmar({ pedido, onCerrar, onSi, ocupado }) {
  return (
    <Modal
      abierto={Boolean(pedido)}
      onCerrar={onCerrar}
      titulo={pedido?.titulo || ''}
      descripcion={pedido?.texto || ''}
      icono={CircleAlert}
      tamano="chico"
      pie={
        <>
          <Boton variante="fantasma" onClick={onCerrar}>Cancelar</Boton>
          <Boton variante="primario" onClick={onSi} cargando={ocupado}>{pedido?.si || 'Sí'}</Boton>
        </>
      }
    />
  );
}

// ---------------------------------------------------------------- Mecanismo y oferta

function Promesas({ p }) {
  if (!p?.promesa) return null;
  return (
    <section className="ent-panel">
      <h2 className="ent-h2">La promesa</h2>
      <p className="ent-promesa">{p.promesa}</p>
      <div className="ent-dos">
        <div>
          <h3 className="tt-h3">Se puede decir</h3>
          <ul className="tt-lista">{lista(p.se_puede).map((x, i) => <li key={i}><Rico>{x}</Rico></li>)}</ul>
        </div>
        <div>
          <h3 className="tt-h3">No se dice</h3>
          <ul className="tt-lista ent-no">{lista(p.no_se_dice).map((x, i) => <li key={i}><Rico>{x}</Rico></li>)}</ul>
        </div>
      </div>
    </section>
  );
}

// ---------------------------------------------------------------- Nombre y empaque

const FICHA_EMPAQUE = [['formato', 'Formato'], ['unidades', 'Unidades'], ['cantidad', 'Contenido'], ['variante', 'Variante'], ['credibilidad', 'Dato de credibilidad'], ['simbolo', 'Símbolo'], ['color_fondo', 'Color de fondo'], ['color_texto', 'Color del texto']];

function NombreEmpaque({ cid, r, mockups }) {
  const { aviso } = useAvisos();
  const nombres = (r.nombres || []).filter((x) => x?.nombre);
  const [nombre, setNombre] = useState(() => (nombres.find((x) => x.favorito) || nombres[0])?.nombre || '');
  const titulos = lista(r.titulos?.[nombre]);
  const [titulo, setTitulo] = useState('');
  const [propio, setPropio] = useState('');
  const [pedido, setPedido] = useState(null);
  const [ocupado, setOcupado] = useState(false);
  useEffect(() => setTitulo(titulos[0] || ''), [nombre]); // eslint-disable-line react-hooks/exhaustive-deps
  const elegido = (propio || titulo).trim();

  const generar = async (confirmo) => {
    setOcupado(true);
    try {
      await apiModos.mockup(cid, nombre, elegido, confirmo);
      setPedido(null);
      invalidar(clave(cid));
      aviso({ tipo: 'exito', titulo: 'Mockup listo', texto: `${nombre} · ${elegido}` });
    } catch (e) {
      if ((e?.estado ?? e?.status) === 428 && e.datos?.costo) {
        const c = e.datos.costo;
        setPedido({ titulo: '¿Generar el mockup?', texto: `Cuesta ${c.creditos} créditos de kie.ai (unos US$${c.dolares}), con ${c.modelo}. Sin tu sí no se genera nada.`, si: 'Sí, generarlo' });
      } else aviso({ tipo: 'error', titulo: 'No pude generar el mockup', texto: e?.message || 'Vuelve a intentarlo.' });
    } finally {
      setOcupado(false);
    }
  };

  return (
    <section className="ent-panel">
      <h2 className="ent-h2">Elige el nombre</h2>
      <div className="ent-nombres" role="radiogroup" aria-label="Nombres propuestos">
        {nombres.map((x) => (
          <button key={x.nombre} type="button" role="radio" aria-checked={nombre === x.nombre} className={`ent-nombre${nombre === x.nombre ? ' ent-nombre--elegido' : ''}`} onClick={() => setNombre(x.nombre)}>
            <span className="ent-nombre__cabeza">
              <strong>{x.nombre}</strong>
              {x.favorito ? <Chip tono="verde">Recomendado</Chip> : null}
            </span>
            {x.idea ? <span>{x.idea}</span> : null}
            {x.pronunciacion ? <span className="t-mini t-3">Se dice: {x.pronunciacion}</span> : null}
            {x.personalidad ? <span className="t-mini t-3">{x.personalidad}</span> : null}
            {x.riesgo ? <span className="t-mini ent-riesgo">Riesgo: {x.riesgo}</span> : null}
            {x.busqueda ? <span className="t-mini t-3">Búsqueda: {x.busqueda}</span> : null}
          </button>
        ))}
      </div>

      <h2 className="ent-h2">El título del frente</h2>
      <p className="t-3 t-mini">Dice qué es el producto en 2 a 4 palabras. Nada de curar, eliminar ni quemar.</p>
      {titulos.length ? (
        <div className="ent-titulos" role="radiogroup" aria-label="Títulos">
          {titulos.map((t) => (
            <button key={t} type="button" role="radio" aria-checked={!propio && titulo === t} className={`ent-titulo${!propio && titulo === t ? ' ent-titulo--elegido' : ''}`} onClick={() => { setTitulo(t); setPropio(''); }}>
              {t}
            </button>
          ))}
        </div>
      ) : null}
      <CampoTexto etiqueta="O escribe el tuyo" opcional maxLength={60} value={propio} onChange={(e) => setPropio(e.target.value)} placeholder="Colágeno con magnesio" />

      {r.empaque ? (
        <>
          <h2 className="ent-h2">El empaque</h2>
          <div className="tt-tabla__caja">
            <table className="tt-tabla tt-tabla--ficha">
              <tbody>
                {FICHA_EMPAQUE.filter(([k]) => r.empaque[k]).map(([k, etiqueta]) => (
                  <tr key={k}>
                    <th>{etiqueta}</th>
                    <td>
                      {/^#[0-9a-f]{6}$/i.test(r.empaque[k]) ? <span className="ent-color" style={{ background: r.empaque[k] }} aria-hidden="true" /> : null}
                      {r.empaque[k]}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      ) : null}

      <div className="ent-acciones solo-pantalla">
        <Boton variante="primario" icono={ImagePlus} onClick={() => generar(false)} cargando={ocupado} disabled={!nombre || !elegido}>
          Generar el mockup
        </Boton>
        <span className="t-mini t-3">Se genera con kie.ai y te muestro el costo antes.</span>
      </div>

      {mockups.length ? (
        <div className="ent-mockups">
          {mockups.map((m) => (
            <figure key={m.archivo} className="ent-mockup">
              <img src={apiModos.urlMockup(cid, m.archivo)} alt={`Mockup de ${m.nombre}: ${m.titulo}`} loading="lazy" />
              <figcaption>
                <strong>{m.nombre}</strong> · {m.titulo}
                <span className="t-mini t-3"> {m.prueba ? '· modo prueba, sin costo' : m.costo ? `· US$${m.costo}` : ''}</span>
              </figcaption>
            </figure>
          ))}
        </div>
      ) : null}
      <Confirmar pedido={pedido} onCerrar={() => setPedido(null)} onSi={() => generar(true)} ocupado={ocupado} />
    </section>
  );
}

// ---------------------------------------------------------------- Vigilancia de competidores

const TIPO_ALERTA = { 'nuevo-entrante': ['Nuevo competidor', 'azul'], 'se-consolida': ['Se consolida', 'ambar'], 'angulo-nuevo': ['Ángulo nuevo', 'verde'], clon: ['Te copian', 'rojo'], escala: ['Está escalando', 'rojo'] };

function Vigilancia({ cid, r, v, alertas, modoInfo }) {
  const { aviso } = useAvisos();
  const marcas = (r.marcas || []).filter((m) => m?.nombre);
  const [elegidas, setElegidas] = useState(() => new Set(v?.marcas?.length ? v.marcas : marcas.map((m) => m.nombre)));
  const [hora, setHora] = useState(v?.hora || '08:00');
  const [brandtracker, setBrandtracker] = useState(Boolean(v?.brandtracker));
  const [pedido, setPedido] = useState(null);
  const [ocupado, setOcupado] = useState(false);
  const diario = modoInfo?.diario;

  const guardar = async (activa, confirmo = false) => {
    setOcupado(true);
    try {
      await apiModos.vigilancia(cid, { activa, hora, marcas: [...elegidas], brandtracker, confirmoCreditos: confirmo });
      setPedido(null);
      invalidar(clave(cid));
      aviso({ tipo: 'exito', titulo: activa ? `Vigilancia activa: cada día a las ${hora}` : 'Vigilancia en pausa' });
    } catch (e) {
      if ((e?.estado ?? e?.status) === 428 && e.datos?.creditos) {
        const c = e.datos.creditos;
        setPedido({ accion: () => guardar(true, true), titulo: '¿Activar la revisión diaria?', texto: `Cada día gasta de ${c.min} a ${c.max} créditos de TrendTrack (de ${c.mes?.min ?? c.min * 30} a ${c.mes?.max ?? c.max * 30} al mes). Puedes pausarla cuando quieras.`, si: 'Sí, activarla' });
      } else aviso({ tipo: 'error', titulo: 'No pude guardar la vigilancia', texto: e?.message || 'Vuelve a intentarlo.' });
    } finally {
      setOcupado(false);
    }
  };
  const revisarAhora = async () => {
    setOcupado(true);
    try {
      await apiModos.vigilarAhora(cid);
      setPedido(null);
      invalidar(clave(cid));
      aviso({ tipo: 'exito', titulo: 'Revisando a tus competidores', texto: 'Las alertas aparecen aquí cuando termine.' });
    } catch (e) {
      aviso({ tipo: 'error', titulo: 'No pude empezar la revisión', texto: e?.message || 'Vuelve a intentarlo.' });
    } finally {
      setOcupado(false);
    }
  };
  const cambiar = (n) => setElegidas((s) => { const x = new Set(s); x.has(n) ? x.delete(n) : x.add(n); return x; });

  return (
    <section className="ent-panel">
      <div className="ent-vig-estado">
        <span className={`mod-chip ${v?.activa ? 'mod-chip--vivo' : ''}`}>
          {v?.activa ? <><PuntoEstado tono="vivo" latido /> Activa · cada día a las {v.hora}</> : 'En pausa'}
        </span>
        {v?.ultimoDia ? <span className="t-mini t-3">Última revisión automática: {fecha(`${v.ultimoDia}T12:00:00`)}</span> : null}
      </div>

      <h2 className="ent-h2">Marcas a vigilar</h2>
      <ul className="ent-marcas-lista">
        {marcas.map((m) => (
          <li key={m.nombre}>
            <label className="ent-marca-vig">
              <input type="checkbox" checked={elegidas.has(m.nombre)} onChange={() => cambiar(m.nombre)} />
              <span>
                <strong>{m.nombre}</strong>
                {m.dominio ? <span className="t-mini t-3"> · {m.dominio}</span> : null}
                {m.pais ? <span className="t-mini t-3"> · {m.pais}</span> : null}
                {m.en_brandtracker ? <> <Chip tono="verde">En tu brandtracker</Chip></> : null}
                {m.por_que ? <span className="ent-marca-vig__por">{m.por_que}</span> : null}
              </span>
            </label>
          </li>
        ))}
      </ul>
      {lista(r.busquedas).length ? (
        <>
          <h3 className="tt-h3">Búsquedas por país</h3>
          <ul className="tt-lista">
            {r.busquedas.filter((b) => b?.pais).map((b, i) => <li key={i}><strong>{b.pais}:</strong> {lista(b.palabras).join(' · ')}</li>)}
          </ul>
        </>
      ) : null}

      <div className="ent-vig-ajustes solo-pantalla">
        <CampoTexto etiqueta="Hora de la revisión" type="time" value={hora} onChange={(e) => setHora(e.target.value)} ayuda="Hora de Colombia. La app tiene que estar abierta." />
        <Interruptor activado={brandtracker} onCambio={setBrandtracker} etiqueta="Agregar a mi brandtracker las que no estén" descripcion="Gasta créditos de TrendTrack, pero trae más datos." />
      </div>
      <p className="mod-costo solo-pantalla">
        <CircleAlert size={14} strokeWidth={2} aria-hidden="true" />
        Cada día que esté activa: de {diario?.min ?? 1} a {diario?.max ?? 15} créditos de TrendTrack.
      </p>
      <div className="ent-acciones solo-pantalla">
        {v?.activa ? (
          <>
            <Boton variante="primario" icono={Play} onClick={() => guardar(true)} cargando={ocupado} disabled={!elegidas.size}>Guardar cambios</Boton>
            <Boton icono={Pause} onClick={() => guardar(false)} cargando={ocupado}>Pausar</Boton>
          </>
        ) : (
          <Boton variante="primario" icono={BellRing} onClick={() => guardar(true)} cargando={ocupado} disabled={!elegidas.size}>Activar la revisión diaria</Boton>
        )}
        <Boton
          icono={Search}
          disabled={!v?.marcas?.length || ocupado}
          onClick={() => setPedido({ accion: revisarAhora, titulo: '¿Revisar ahora?', texto: `Una revisión gasta de ${diario?.min ?? 1} a ${diario?.max ?? 15} créditos de TrendTrack.`, si: 'Sí, revisar' })}
        >
          Revisar ahora
        </Boton>
      </div>

      <h2 className="ent-h2">Alertas</h2>
      {!alertas?.length ? (
        <p className="t-3">Todavía no hay revisiones. Cuando la actives, cada día aparece aquí lo que cambió.</p>
      ) : (
        <ol className="ent-dias">
          {alertas.map((d) => (
            <li key={d.corrida} className="ent-dia">
              <div className="ent-dia__cabeza">
                <strong>{d.dia ? fecha(`${d.dia}T12:00:00`) : fecha(d.fecha)}</strong>
                {d.creditos != null ? <span className="t-mini t-3">{d.creditos} créditos</span> : null}
                {d.error ? <Chip tono="rojo">No terminó</Chip> : !d.alertas?.length ? <Chip>Sin cambios</Chip> : <Chip tono="ambar">{d.alertas.length} alerta{d.alertas.length > 1 ? 's' : ''}</Chip>}
              </div>
              {d.resumen ? <p className="tt-p">{d.resumen}</p> : null}
              {d.error ? <p className="t-mini ent-riesgo">{d.error}</p> : null}
              {(d.alertas || []).map((a, i) => {
                const [et, tono] = TIPO_ALERTA[a.tipo] || [a.tipo || 'Alerta', 'neutro'];
                return (
                  <div key={i} className={`ent-alerta ent-alerta--${tono}`}>
                    <div className="ent-alerta__cabeza"><Chip tono={tono}>{et}</Chip>{a.pais ? <Chip>{a.pais}</Chip> : null}<strong>{a.titulo}</strong></div>
                    {a.que_paso ? <p><Rico>{a.que_paso}</Rico></p> : null}
                    {a.por_que_importa ? <p><b>Por qué importa:</b> {a.por_que_importa}</p> : null}
                    {a.que_hacer ? <p><b>Qué hacer:</b> {a.que_hacer}</p> : null}
                    {a.evidencia?.url ? (
                      <p className="t-mini">
                        <a href={a.evidencia.url} target="_blank" rel="noreferrer noopener">Ver el anuncio</a>
                        {a.evidencia.dias ? ` · ${a.evidencia.dias} días al aire` : ''}
                        {a.evidencia.landing ? <> · <a href={a.evidencia.landing} target="_blank" rel="noreferrer noopener">su landing</a></> : null}
                      </p>
                    ) : null}
                  </div>
                );
              })}
            </li>
          ))}
        </ol>
      )}
      <Confirmar pedido={pedido} onCerrar={() => setPedido(null)} onSi={() => pedido?.accion?.()} ocupado={ocupado} />
    </section>
  );
}

// ---------------------------------------------------------------- la página

export function PaginaCorrida({ params }) {
  const cid = params?.cid;
  const { aviso } = useAvisos();
  const [vivo, setVivo] = useState(true);
  const { datos, cargando, error } = useCorrida(cid, { cadaMs: vivo ? 5000 : 30000 });
  const [pedido, setPedido] = useState(null);
  const [ocupado, setOcupado] = useState(false);
  const c = datos?.corrida;
  const r = datos?.resultado;
  useEffect(() => setVivo(!c || c.estado === 'investigando' || Boolean(datos?.vigilancia?.activa)), [c, datos?.vigilancia?.activa]);
  const paises = useMemo(() => lista(r?.paises).join(', '), [r]);

  if (cargando && !datos) return <div className="pagina"><Esqueleto alto={260} /></div>;
  if (error || !c) return <div className="pagina"><EstadoVacio titulo="No encuentro este resultado" descripcion={error?.message || 'Vuelve a Investigación de mercado.'} /></div>;

  const m = c.modoInfo || {};
  const volver = c.modo === 'voz-cliente' ? enlace.vozCliente() : c.producto ? enlace.investigacion(c.producto) : enlace.modoInvestigacion(c.modo);
  const reintentar = async () => {
    setOcupado(true);
    try {
      await apiModos.reintentar(cid);
      setPedido(null);
      invalidar(clave(cid));
    } catch (e) {
      aviso({ tipo: 'error', titulo: 'No pude volver a empezar', texto: e?.message || 'Vuelve a intentarlo.' });
    } finally {
      setOcupado(false);
    }
  };

  return (
    <div className="pagina inv ent-pagina">
      <div className="ent-barra solo-pantalla">
        <a href={volver} className="ent-volver"><ArrowLeft size={16} strokeWidth={2} aria-hidden="true" /> Volver</a>
        {r ? <Boton icono={c.modo === 'voz-cliente' ? FileDown : Printer} tamano="chico" onClick={() => window.print()}>{c.modo === 'voz-cliente' ? 'Exportar PDF' : 'Imprimir o guardar en PDF'}</Boton> : null}
      </div>

      <article className="tt ent">
        <header className="ent-cabeza">
          <div className="ent-marcas">
            <span className="ent-marca"><Logo tamano={30} /> <b>Kads</b></span>
            {datos.producto?.logo ? <img className="ent-logo-producto" src={datos.producto.logo} alt={`Logo de ${datos.producto.nombre}`} /> : null}
          </div>
          <p className="ent-sobre">{m.paso ? `Paso ${m.paso} · ` : ''}{m.titulo || c.titulo}{datos.producto?.nombre ? ` · ${datos.producto.nombre}` : ''}</p>
          <h1 className="ent-titulo-principal">{r?.titulo || c.titulo}</h1>
          {r?.resumen ? <p className="ent-resumen"><Rico>{r.resumen}</Rico></p> : null}
          <p className="ent-meta">
            {fecha(c.fin || c.inicio)}
            {paises ? ` · ${paises}` : ''}
            {m.trendtrack !== false && r?.creditos?.antes != null && r?.creditos?.despues != null && r.creditos.antes >= r.creditos.despues ? ` · ${r.creditos.antes - r.creditos.despues} créditos de TrendTrack` : ''}
            {r?.apify?.costoUsd != null ? ` · Apify: US$${Number(r.apify.costoUsd).toFixed(2).replace('.', ',')}` : r?.reddit?.costoUsd != null ? ` · Reddit con Apify: hasta US$${Number(r.reddit.costoUsd).toFixed(2).replace('.', ',')}` : ''}
          </p>
        </header>

        {c.estado === 'investigando' ? (
          <div className="tt-espera">
            <LoaderCircle size={22} strokeWidth={2} className="girando" aria-hidden="true" />
            <div>
              <strong>Trabajando en «{m.titulo || c.titulo}»</strong>
              <p>Tarda {m.tarda || 'unos minutos'}. Puedes salir de esta pantalla: sigue sola.</p>
              <ul>{(c.progreso || []).map((x, i, a) => <li key={i} className={i === a.length - 1 ? 'tt-espera__ahora' : ''}>{x.texto || x}</li>)}</ul>
            </div>
          </div>
        ) : null}

        {c.estado === 'error' ? (
          <div className="ent-error">
            <p className="tt-aviso"><CircleAlert size={14} strokeWidth={2} aria-hidden="true" /> {c.error?.mensaje || c.error || 'Se cortó antes de terminar.'}</p>
            <Boton icono={RotateCcw} onClick={() => setPedido({ titulo: '¿Volver a intentarlo?', texto: `${m.creditos?.texto || 'Gasta créditos de TrendTrack'}. Retoma lo que ya estaba hecho.`, si: 'Sí, volver a intentarlo' })}>
              Volver a intentarlo
            </Boton>
          </div>
        ) : null}

        {r?.incompleta ? <p className="tt-aviso"><CircleAlert size={14} strokeWidth={2} aria-hidden="true" /> Este resultado quedó incompleto: lo que ves es lo que alcanzó a hacer.</p> : null}
        {lista(r?.advertencias).length ? (
          <div className="tt-caja tt-caja--limite">
            <p className="tt-caja__titulo">Para leer bien estos datos</p>
            <ul className="tt-lista">{lista(r.advertencias).map((x, i) => <li key={i}><Rico>{x}</Rico></li>)}</ul>
          </div>
        ) : null}

        {r && c.modo === 'mecanismo-oferta' ? <Promesas p={r.promesas} /> : null}
        {r && c.modo === 'nombre-empaque' ? <NombreEmpaque cid={cid} r={r} mockups={datos.mockups || []} /> : null}
        {r && c.modo === 'voz-cliente' ? <VozResultado cid={cid} r={r} c={c} producto={datos.producto} /> : null}
        {r && c.modo === 'vigilancia' ? <Vigilancia cid={cid} r={r} v={datos.vigilancia} alertas={datos.alertas} modoInfo={m} /> : null}

        {(r?.etapas || []).map((e, i) => (
          <section key={i} className="ent-etapa">
            <h2 className="ent-h2">{e.titulo}</h2>
            {e.contexto ? <p className="tt-contexto"><Rico>{e.contexto}</Rico></p> : null}
            {(e.bloques || []).map((b, k) => <Bloque key={k} b={b} />)}
            {lista(e.limitaciones).length ? <div className="tt-caja tt-caja--limite"><p className="tt-caja__titulo">Límites</p><ul className="tt-lista">{lista(e.limitaciones).map((x, j) => <li key={j}>{x}</li>)}</ul></div> : null}
            {lista(e.riesgos).length ? <div className="tt-caja tt-caja--riesgo"><p className="tt-caja__titulo">Riesgos</p><ul className="tt-lista">{lista(e.riesgos).map((x, j) => <li key={j}>{x}</li>)}</ul></div> : null}
            <Cobertura texto={e.cobertura} />
          </section>
        ))}

        {r?.traspaso ? <Traspaso texto={r.traspaso} nombre={`traspaso-${c.modo}`} /> : null}

        <footer className="ent-pie">
          <Logo tamano={16} /> Hecho con Kads Studio · {fecha(c.fin || c.inicio)}
        </footer>
      </article>
      <Confirmar pedido={pedido} onCerrar={() => setPedido(null)} onSi={reintentar} ocupado={ocupado} />
    </div>
  );
}
