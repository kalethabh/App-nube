// #/fabrica — LA FÁBRICA (2026-12-04): por producto, en qué situación está (con las reglas de Juan Diego Libreros y las
// tuyas), el plan de la semana con el porqué y la cita de cada recomendación, y «Producir» (siempre con tu sí y el
// costo). Servidor: lib/fabrica/ y rutas/fabrica.js. Solo lee Meta: nunca cambia nada en tu cuenta.
import { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, BookOpen, Check, Factory, Info, Play, RefreshCw, Settings, Telescope } from 'lucide-react';
import { Boton, CabeceraPagina, EstadoVacio, Esqueleto, Insignia, Interruptor, Modal, Selector } from '../../componentes/index.js';
import { pedirNuevo, useDatos, refrescar } from '../../datos/api.js';
import { enlace, ir, rutas } from '../../datos/rutas.js';
import './fabrica.css';

const usd = (n) => `US$${(Number(n) || 0).toLocaleString('es-CO', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const coma = (n) => (n === null || n === undefined ? '—' : String(n).replace('.', ','));
const ETAPA_TEXTO = { TOFU: 'No te conocen', MOFU: 'Que te crean', BOFU: 'Cerrar la venta' };

/** Lo que dice «Listo.» después de producir: solo lo que de verdad pasó (videos, ganchos, lotes de imagen, escalar). */
function textoListo(hechos, recs) {
  const bien = hechos.filter((h) => !h.error);
  const accion = (h) => recs.find((x) => x.id === h.id)?.accion;
  const partes = [];
  if (bien.some((h) => h.slug || h.slugs || h.completar)) partes.push(`Cada anuncio nuevo está escribiendo su guion y te pedirá el sí con su costo antes de gastar${bien.some((h) => accion(h) === 'mas-ganchos') ? '; los ganchos nuevos ya se están produciendo' : ''}.`);
  if (bien.some((h) => h.lote && !h.escalar)) partes.push('Los lotes de imagen esperan a que los arranques: ahí ves el costo y confirmas.');
  if (bien.some((h) => h.escalar)) partes.push('Abre «Escalar la imagen ganadora»: la ventana para escalarla te espera en su lote, con el costo antes de tu sí.');
  return partes.join(' ') || 'Revisa abajo qué se pudo crear.';
}
const FUENTE_COSTO = { motor: 'calculado', 'tus-anuncios': 'según tus anuncios', referencia: 'referencia', imagenes: 'por imagen' };
const ACCION_TEXTO = { nuevo: 'Anuncio nuevo', sketch: 'Sketch nuevo', escalar: 'Escalar ganador', 'mas-ganchos': 'Más ganchos', reciclar: 'Reciclar el ganador', estatico: 'Anuncios de imagen', 'variar-estatico': 'Escalar el estático ganador' };
const escenario = () => new URLSearchParams(window.location.hash.split('?')[1] || '').get('escenario');
const conEscenario = (url) => (escenario() ? `${url}${url.includes('?') ? '&' : '?'}escenario=${encodeURIComponent(escenario())}` : url);

/** La regla con su cita, que se abre al tocarla. */
function Regla({ id, reglas }) {
  const [abierta, setAbierta] = useState(false);
  const jd = reglas?.juanDiego?.reglas?.find((r) => r.id === id);
  const k = reglas?.kaleth?.find((r) => r.id === id);
  if (!jd && !k) return null;
  return (
    <span className="fab-regla">
      <button type="button" className={`fab-regla__id${k ? ' fab-regla__id--tuya' : ''}`} onClick={() => setAbierta((x) => !x)} aria-expanded={abierta} title={k ? 'Tu regla' : 'Regla de Juan Diego'}>
        {id}
      </button>
      {abierta ? (
        <span className="fab-regla__cita" role="note">
          {jd ? (
            <>
              <b>{jd.sit}</b> {jd.hacer}
              {jd.citas?.[0] ? <q>{jd.citas[0]}</q> : null}
            </>
          ) : (
            <>
              <b>Tu regla · {k.titulo}.</b> {k.texto}
            </>
          )}
        </span>
      ) : null}
    </span>
  );
}

function Mezcla({ mezcla, cuenta }) {
  if (!mezcla) return null;
  return (
    <div className="fab-mezcla" role="img" aria-label={`Mezcla de la semana: TOFU ${mezcla[0]} %, MOFU ${mezcla[1]} %, BOFU ${mezcla[2]} %`}>
      {['TOFU', 'MOFU', 'BOFU'].map((e, i) =>
        mezcla[i] ? (
          <div key={e} className={`fab-mezcla__parte fab-mezcla__parte--${e.toLowerCase()}`} style={{ flexGrow: mezcla[i] }}>
            <b>{e}</b>
            <span>
              {mezcla[i]} %{cuenta ? ` · ${cuenta[e]}` : ''}
            </span>
          </div>
        ) : null
      )}
    </div>
  );
}

// K2: con la lectura del S.E.P decide la columna de 2 días (desde el último cambio); 3, 5 y 14 días son contexto.
// Sin ella (modo anterior del S.E.P) deciden 5 y 14 días, como antes.
function Senales({ d }) {
  const s = d.senales;
  if (!s) return null;
  const cols = s.v2 ? ['v2', 'v3', 'v5', 'v14'] : ['v3', 'v5', 'v14'];
  const decide = (k) => (s.v2 ? k === 'v2' : k === 'v5' || k === 'v14');
  const titulo = { v2: '2 días', v3: '3 días', v5: '5 días', v14: '14 días' };
  const ayuda = (k) => (decide(k) ? (k === 'v2' ? 'Decide: los 2 días completos desde el último cambio' : 'Decide') : 'Contexto');
  const fila = (t, campo, formato = (x) => x) => (
    <tr>
      <th scope="row">{t}</th>
      {cols.map((k) => (
        <td key={k} className={`t-num${decide(k) ? ' fab-senales__decide' : ''}`}>
          {formato(s[k]?.[campo])}
        </td>
      ))}
    </tr>
  );
  return (
    <>
      <table className="fab-senales">
        <thead>
          <tr>
            <th scope="col">Señal</th>
            {cols.map((k) => (
              <th key={k} scope="col" title={ayuda(k)} className={decide(k) ? 'fab-senales__decide' : ''}>
                {titulo[k]}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {fila('Compras', 'compras')}
          {fila('Costo por compra', 'cpa', coma)}
          {fila('CTR %', 'ctr', coma)}
          {fila('Conversión %', 'conversion', coma)}
          {fila('Compras por carrito', 'carritoACompra', coma)}
        </tbody>
      </table>
      <p className="fab-ayuda">{s.v2 ? 'Decide la columna resaltada: los 2 días completos desde el último cambio (como el S.E.P). 3, 5 y 14 días son contexto.' : 'Deciden 5 y 14 días (el S.E.P está en su modo anterior); 3 días solo avisa.'}</p>
    </>
  );
}

/** Cuenta y campañas de este producto (K7), «todavía no tiene campañas» y la temporada de oferta (K10). */
function Conexion({ productoId, det, alGuardar }) {
  const { datos: cuentas } = useDatos('sep:cuentas', () => pedirNuevo('/api/sep/cuentas'));
  const [guardando, setGuardando] = useState(false);
  const [elegidas, setElegidas] = useState(det.fabrica.campanas || []);
  useEffect(() => setElegidas(det.fabrica.campanas?.length ? det.fabrica.campanas : det.sugeridas || []), [det.fabrica.campanas, det.sugeridas]);
  const guardar = async (cuerpo) => {
    setGuardando(true);
    try {
      await pedirNuevo(`/api/fabrica/${encodeURIComponent(productoId)}`, { metodo: 'POST', cuerpo });
      await alGuardar();
    } finally {
      setGuardando(false);
    }
  };
  const lista = cuentas?.cuentas || [];
  const sinCambios = JSON.stringify([...elegidas].sort()) === JSON.stringify([...(det.fabrica.campanas || [])].sort());
  return (
    <section className="fab-panel fab-conexion" aria-labelledby="fab-conexion-t">
      <h2 id="fab-conexion-t">Campañas de este producto</h2>
      {cuentas?.sinToken ? (
        <p className="fab-ayuda">
          Conecta tu cuenta de Meta en <a href={enlace.ajustes()}>Ajustes › Conexiones</a> para leer tus campañas.
        </p>
      ) : (
        <Selector
          etiqueta="Cuenta publicitaria"
          value={det.fabrica.cuenta || ''}
          onChange={(e) => guardar({ cuenta: e.target.value || null })}
          opciones={[{ valor: '', etiqueta: 'Elige la cuenta' }, ...lista.map((c) => ({ valor: c.id, etiqueta: c.nombre }))]}
        />
      )}
      {det.campanas?.length ? (
        <fieldset className="fab-campanas">
          <legend>¿Qué campañas son de este producto?</legend>
          {det.campanas.map((c) => (
            <label key={c.id} className="fab-check">
              <input type="checkbox" checked={elegidas.includes(c.id)} onChange={(e) => setElegidas((l) => (e.target.checked ? [...l, c.id] : l.filter((x) => x !== c.id)))} />
              <span>{c.nombre}</span>
              {det.sugeridas?.includes(c.id) && !det.fabrica.campanas?.length ? <Insignia tono="acento" tamano="chico">Sugerida por el nombre</Insignia> : null}
            </label>
          ))}
          <Boton variante="secundario" tamano="chico" icono={Check} disabled={guardando || sinCambios || !elegidas.length} onClick={() => guardar({ campanas: elegidas })}>
            Guardar campañas
          </Boton>
        </fieldset>
      ) : null}
      <div className="fab-interruptores">
        <Interruptor activado={Boolean(det.fabrica.sinCampanas)} deshabilitado={guardando} onCambio={(v) => guardar({ sinCampanas: v })} etiqueta="Todavía no tiene campañas" descripcion="Producto nuevo: la Fábrica arranca con la situación 1." tamano="chico" />
        <Interruptor activado={Boolean(det.fabrica.temporada)} deshabilitado={guardando} onCambio={(v) => guardar({ temporada: v })} etiqueta="Temporada de oferta" descripcion="Black Friday, diciembre… La semana se concentra en cerrar la venta (S5)." tamano="chico" />
      </div>
    </section>
  );
}

function TarjetaRecomendacion({ r, reglas, elegida, onElegir }) {
  const hecha = Boolean(r.producida);
  return (
    <article className={`fab-rec${r.fueraDeTope ? ' fab-rec--fuera' : ''}${hecha ? ' fab-rec--hecha' : ''}`}>
      <label className="fab-rec__elegir">
        <input type="checkbox" checked={elegida} disabled={hecha} onChange={(e) => onElegir(e.target.checked)} aria-label={`Elegir ${r.estiloNombre}: ${r.formato}`} />
      </label>
      <div className="fab-rec__cuerpo">
        <div className="fab-rec__arriba">
          <span className={`fab-etapa fab-etapa--${r.etapa.toLowerCase()}`} title={ETAPA_TEXTO[r.etapa]}>
            {r.etapa}
          </span>
          <span className="fab-rec__titulo">
            <strong className="fab-rec__estilo">{r.estiloNombre}</strong> <span className="fab-rec__accion">{ACCION_TEXTO[r.accion] || r.accion}</span>
            {r.cantidad > 1 ? <span className="fab-rec__cantidad t-num"> × {r.cantidad}</span> : null}
          </span>
          <span className="fab-rec__costo t-num" title={FUENTE_COSTO[r.costo?.fuente] || ''}>
            ≈ {usd(r.costo?.usd)}
          </span>
        </div>
        <p className="fab-rec__formato">{r.formato}</p>
        {r.origenTitulo ? <p className="fab-rec__dato">De: {r.origenTitulo}</p> : null}
        <dl className="fab-rec__datos">
          <div>
            <dt>Ángulo</dt>
            <dd>{r.angulo}</dd>
          </div>
          {r.gancho ? (
            <div>
              <dt>Gancho</dt>
              <dd>{r.gancho}</dd>
            </div>
          ) : null}
          {r.avatar ? (
            <div>
              <dt>Avatar</dt>
              <dd>{r.avatar}</dd>
            </div>
          ) : null}
        </dl>
        <p className="fab-rec__porque">
          <span>{r.porque}</span> <Regla id={r.regla} reglas={reglas} />
          {(r.reglasExtra || []).map((x) => (
            <Regla key={x} id={x} reglas={reglas} />
          ))}
        </p>
        {r.nota ? <p className="fab-rec__dato">{r.nota}</p> : null}
        {r.fueraDeTope ? <p className="fab-rec__aviso">Se pasa de tu tope semanal.</p> : null}
        {hecha ? (
          <p className="fab-rec__hecha">
            <Check size={14} aria-hidden="true" /> Mandada a producir
          </p>
        ) : null}
      </div>
    </article>
  );
}

function Plan({ productoId, plan, reglas, alCambiar }) {
  const [elegidas, setElegidas] = useState([]);
  const [confirmar, setConfirmar] = useState(null);
  const [trabajando, setTrabajando] = useState(false);
  const [resultado, setResultado] = useState(null);
  const [error, setError] = useState('');
  const recs = plan?.recomendaciones || [];
  useEffect(() => setElegidas(recs.filter((r) => !r.fueraDeTope && !r.producida).map((r) => r.id)), [plan?.fecha]); // eslint-disable-line react-hooks/exhaustive-deps
  const delPlan = recs.filter((r) => elegidas.includes(r.id) && !r.producida);
  const total = Math.round(delPlan.reduce((s, r) => s + (Number(r.costo?.usd) || 0), 0) * 100) / 100;

  const producir = async () => {
    setTrabajando(true);
    setError('');
    try {
      const r = await pedirNuevo(`/api/fabrica/${encodeURIComponent(productoId)}/producir`, { metodo: 'POST', cuerpo: { ids: confirmar.map((x) => x.id), confirmo: true, costoVisto: total } });
      setResultado(r);
      setConfirmar(null);
      await alCambiar();
    } catch (e) {
      setError(e.message || 'No se pudo producir.');
    } finally {
      setTrabajando(false);
    }
  };

  return (
    <section className="fab-plan" aria-labelledby="fab-plan-t">
      <div className="fab-plan__cabeza">
        <div>
          <h2 id="fab-plan-t">Plan de la semana</h2>
          <p className="fab-ayuda">
            {recs.reduce((s, r) => s + (r.cantidad || 1), 0)} creativos · {usd(plan.total)} de tu tope de {usd(plan.tope)}
            {plan.fuera ? ` · ${plan.fuera} se pasa${plan.fuera === 1 ? '' : 'n'} del tope` : ''}
          </p>
        </div>
        <div className="fab-plan__acciones">
          <Boton variante="secundario" icono={Play} disabled={!delPlan.length} onClick={() => setConfirmar(delPlan)}>
            Producir {delPlan.length === 1 ? 'la elegida' : `las ${delPlan.length} elegidas`}
          </Boton>
          <Boton
            variante="primario"
            icono={Factory}
            disabled={!recs.some((r) => !r.fueraDeTope && !r.producida)}
            onClick={() => {
              const todo = recs.filter((r) => !r.fueraDeTope && !r.producida);
              setElegidas(todo.map((r) => r.id));
              setConfirmar(todo);
            }}
          >
            Producir todo el plan
          </Boton>
        </div>
      </div>
      <Mezcla mezcla={plan.mezcla} cuenta={plan.cuenta} />
      <div className="fab-recs">
        {recs.map((r) => (
          <TarjetaRecomendacion key={r.id} r={r} reglas={reglas} elegida={elegidas.includes(r.id)} onElegir={(v) => setElegidas((l) => (v ? [...l, r.id] : l.filter((x) => x !== r.id)))} />
        ))}
      </div>
      {resultado ? (
        <div className="fab-resultado" role="status">
          <b>Listo.</b> {textoListo(resultado.hechos, recs)}
          <ul>
            {resultado.hechos.map((h) => {
              const r = recs.find((x) => x.id === h.id);
              const destino = h.error ? null : h.ir ? `#${h.ir}` : h.slugs?.length ? enlace.anuncios() : h.slug ? (r?.accion === 'sketch' ? enlace.sketch(h.slug) : enlace.anuncio(h.slug)) : null;
              return (
                <li key={h.id}>
                  {r?.estiloNombre} · {r?.formato}: {h.error ? <span className="fab-error">{h.error}</span> : destino ? <a href={destino}>{h.ir ? (h.completar ? 'Completar en Nuevo anuncio' : h.escalar ? `Escalar la imagen ganadora (${h.escalar})` : h.lote ? 'Abrir el lote' : 'Abrir') : 'Ver'}</a> : 'creado'}
                </li>
              );
            })}
          </ul>
        </div>
      ) : null}
      <Modal
        abierto={Boolean(confirmar)}
        onCerrar={() => setConfirmar(null)}
        titulo={`¿Producir ${confirmar?.length === 1 ? 'esta recomendación' : `estas ${confirmar?.length || 0} recomendaciones`}?`}
        descripcion={confirmar?.some((r) => r.accion === 'mas-ganchos') ? 'Los ganchos nuevos al ganador se producen directo con este sí (las 2 versiones, con el costo de abajo). Los anuncios nuevos escriben su guion y te piden el sí con su costo real antes de generar.' : 'Ahora no se cobra nada: cada anuncio escribe su guion y te pide el sí con su costo real antes de generar.'}
        icono={Factory}
        pie={
          <>
            <Boton variante="fantasma" onClick={() => setConfirmar(null)}>
              Cancelar
            </Boton>
            <Boton variante="primario" disabled={trabajando} onClick={producir} data-autofocus>
              {trabajando ? 'Creando…' : `Sí, producir (≈ ${usd(total)})`}
            </Boton>
          </>
        }
      >
        <ul className="fab-confirmar">
          {(confirmar || []).map((r) => (
            <li key={r.id}>
              <span>
                <span className={`fab-etapa fab-etapa--${r.etapa.toLowerCase()}`}>{r.etapa}</span> {r.estiloNombre} · {r.formato}
                {r.cantidad > 1 ? ` × ${r.cantidad}` : ''}
              </span>
              <span className="t-num">≈ {usd(r.costo?.usd)}</span>
            </li>
          ))}
          <li className="fab-confirmar__total">
            <span>Costo estimado</span>
            <span className="t-num">≈ {usd(total)}</span>
          </li>
        </ul>
        {error ? <p className="fab-error">{error}</p> : null}
      </Modal>
    </section>
  );
}

function Bloqueo({ d, productoId }) {
  const b = d.bloqueo;
  return (
    <div className={`fab-bloqueo fab-bloqueo--${b.tipo}`} role="status">
      <AlertTriangle size={20} aria-hidden="true" />
      <div>
        <p>{b.texto}</p>
        {b.tipo === 'sin-investigacion' ? (
          <Boton variante="primario" tamano="chico" icono={Telescope} href={enlace.investigacion(productoId)}>
            Hacer la investigación
          </Boton>
        ) : null}
      </div>
    </div>
  );
}

function Producto({ productoId, reglas, pedido = null }) {
  const clave = `fabrica:${productoId}:${escenario() || ''}`;
  const { datos: det, error, recargar } = useDatos(clave, () => pedirNuevo(conEscenario(`/api/fabrica/${encodeURIComponent(productoId)}`)));
  const [armando, setArmando] = useState(false);
  const [errorPlan, setErrorPlan] = useState('');
  const armar = async (conPedido = null) => {
    setArmando(true);
    setErrorPlan('');
    try {
      await pedirNuevo(conEscenario(`/api/fabrica/${encodeURIComponent(productoId)}/plan`), { metodo: 'POST', cuerpo: conPedido ? { pedido: conPedido } : {} });
      await recargar();
      refrescar('fabrica:lista');
    } catch (e) {
      setErrorPlan(e.message || 'No pude armar el plan.');
    } finally {
      setArmando(false);
    }
  };
  if (error) return <p className="fab-error">{error.message || 'No pude leer este producto.'}</p>;
  if (!det) return <Esqueleto alto={320} />;
  const d = det.diagnostico;
  const planVigente = det.plan && !d.bloqueo;
  return (
    <div className="fab-producto">
      <div className="fab-columna">
        <section className="fab-panel fab-estado" aria-labelledby="fab-estado-t">
          <h2 id="fab-estado-t">Cómo va</h2>
          {d.bloqueo ? (
            <Bloqueo d={d} productoId={productoId} />
          ) : (
            <>
              <div className="fab-situacion">
                <span className="fab-situacion__id">{d.situacion === 'estable' ? '—' : d.situacion}</span>
                <div>
                  <strong>{d.situacionTexto}</strong>
                  <p className="fab-ayuda">
                    Etapa principal: {d.etapa} ({ETAPA_TEXTO[d.etapa].toLowerCase()}) <Regla id={d.reglaSituacion} reglas={reglas} />
                  </p>
                </div>
              </div>
              {d.citaSituacion ? <q className="fab-cita">{d.citaSituacion}</q> : null}
              <Mezcla mezcla={d.mezcla} />
              {d.simulado ? <span className="fab-simulado"><Insignia tono="aviso" tamano="chico">Datos de Meta simulados (modo prueba)</Insignia></span> : null}
              <Senales d={d} />
              {d.avisos?.length ? (
                <ul className="fab-avisos">
                  {d.avisos.map((a, i) => (
                    <li key={i}>
                      <Info size={14} aria-hidden="true" /> <span>{a.texto}</span> <Regla id={a.regla} reglas={reglas} />
                    </li>
                  ))}
                </ul>
              ) : null}
              <ul className="fab-toca">
                <li className={d.toca?.nuevosGanchos ? 'si' : ''}>{d.toca?.nuevosGanchos ? 'Toca' : 'No toca'}: ganchos nuevos</li>
                <li className={d.toca?.nuevoFormato ? 'si' : ''}>{d.toca?.nuevoFormato ? 'Toca' : 'No toca'}: un formato nuevo</li>
                <li className={d.toca?.reciclar ? 'si' : ''}>{d.toca?.reciclar ? 'Toca' : 'No toca'}: reciclar un guion ganador</li>
              </ul>
            </>
          )}
          <div className="fab-leido">
            <span>
              Investigación: {d.investigacion?.tiene ? `sí${d.investigacion.nivel ? ` · sofisticación nivel ${d.investigacion.nivel}` : ' · sin nivel de sofisticación'}` : 'no'}
            </span>
            {d.investigacion?.avatar?.nombre ? <span>Avatar: {d.investigacion.avatar.nombre}</span> : null}
            <span>
              Ya hecho:{' '}
              {Object.entries(d.hechos?.porEstilo || {})
                .map(([e, n]) => `${reglas?.estilos?.[e] || e} ${n}`)
                .join(' · ') || 'nada todavía'}
            </span>
          </div>
        </section>
        <Conexion productoId={productoId} det={det} alGuardar={recargar} />
      </div>
      <div className="fab-columna fab-columna--ancha">
        {!d.bloqueo ? (
          <div className="fab-armar">
            <Boton variante={planVigente ? 'fantasma' : 'primario'} icono={planVigente ? RefreshCw : Factory} disabled={armando} onClick={() => armar()}>
              {armando ? 'Armando…' : planVigente ? 'Volver a armar el plan' : 'Armar el plan de la semana'}
            </Boton>
            {det.plan?.fecha ? <span className="fab-ayuda">Semana del {new Date(`${det.plan.semana}T12:00:00`).toLocaleDateString('es', { day: 'numeric', month: 'long' })}</span> : null}
          </div>
        ) : null}
        {pedido?.avatar && !d.bloqueo && det.plan?.pedido?.avatar !== pedido.avatar ? (
          <div className="fab-pedido" role="status">
            <p>
              <b>El S.E.P pide un conjunto nuevo para «{pedido.avatar}».</b> La Fábrica arma 3 videos nuevos para ese público (TOFU, MOFU y BOFU), en su propio conjunto.
            </p>
            <Boton variante="primario" icono={Factory} disabled={armando} onClick={() => armar(pedido)}>
              Armar el plan con ese público
            </Boton>
          </div>
        ) : null}
        {errorPlan ? <p className="fab-error">{errorPlan}</p> : null}
        {planVigente ? <Plan productoId={productoId} plan={det.plan} reglas={reglas} alCambiar={recargar} /> : !d.bloqueo ? <EstadoVacio icono={Factory} titulo="Todavía no hay plan esta semana" descripcion="Ármalo: la Fábrica decide cuántos videos y estáticos, de qué tipo y por qué, con las reglas del método." /> : null}
      </div>
    </div>
  );
}

export default function Fabrica({ consulta }) {
  const { datos, error } = useDatos('fabrica:lista', () => pedirNuevo('/api/fabrica'));
  const { datos: reglas } = useDatos('fabrica:reglas', () => pedirNuevo('/api/fabrica/reglas'));
  const productos = datos?.productos || [];
  const pedido = consulta?.get?.('producto');
  const elegido = useMemo(() => (productos.some((p) => p.id === pedido) ? pedido : productos.find((p) => p.atendido)?.id || productos[0]?.id || null), [productos, pedido]);
  return (
    <div className="pagina fabrica pila" style={{ '--hueco': 'var(--e-5)' }}>
      <CabeceraPagina
        sobretitulo="Resultados"
        titulo="Fábrica"
        descripcion="El plan de la semana de cada producto: qué videos y estáticos hacer y por qué, con las reglas de Juan Diego Libreros y las tuyas. No cambia nada en tu cuenta de Meta."
        acciones={
          <Boton variante="secundario" icono={Settings} href={enlace.fabricaAjustes()}>
            Ajustes de la Fábrica
          </Boton>
        }
      />
      {error ? <p className="fab-error">{error.message}</p> : null}
      {!datos ? (
        <Esqueleto alto={60} />
      ) : !productos.length ? (
        <EstadoVacio icono={Factory} titulo="Todavía no tienes productos" descripcion="Crea tu producto en Nuevo anuncio y vuelve aquí." />
      ) : (
        <>
          <nav className="fab-productos" aria-label="Productos">
            {productos.map((p) => (
              <button key={p.id} type="button" className={`fab-chip${p.id === elegido ? ' activo' : ''}`} aria-pressed={p.id === elegido} onClick={() => ir(rutas.fabrica(p.id), { reemplazar: true })}>
                {p.foto ? <img src={p.foto} alt="" /> : null}
                <span>{p.nombre}</span>
                {p.situacion ? <small>{p.situacion === 'estable' ? 'estable' : p.situacion}</small> : null}
              </button>
            ))}
          </nav>
          {consulta?.get?.('pedido') === 'horizontal' && pedido !== elegido ? (
            <p className="fab-pedido fab-pedido--sin-producto" role="status">
              El S.E.P pidió un conjunto nuevo{consulta.get('avatar') ? ` para «${consulta.get('avatar')}»` : ''}, pero no sé de qué producto es. Elige el producto y arma su plan desde aquí.
            </p>
          ) : null}
          {elegido ? <Producto key={elegido} productoId={elegido} reglas={reglas} pedido={consulta?.get?.('pedido') === 'horizontal' && pedido === elegido ? { tipo: 'horizontal', avatar: consulta.get('avatar') || '' } : null} /> : null}
        </>
      )}
      <p className="fab-pie">
        <BookOpen size={14} aria-hidden="true" /> Toca un código (S4, E2, K1…) para ver la regla y su cita.
      </p>
    </div>
  );
}
