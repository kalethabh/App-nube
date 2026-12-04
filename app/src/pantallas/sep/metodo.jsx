// S.E.P › el método de Juan Diego Libreros (2026-12-04, AG-sep). Lo que decide el método de abajo arriba:
//   - Conjuntos y campañas: la decisión de cada unidad de presupuesto (conjunto en ABO, campaña en CBO) con su lectura
//     de 2 días, el presupuesto de hoy → el nuevo, cuándo aplicarlo, el link a Meta y «Lo apliqué» (bitácora).
//   - Por producto: escalar en horizontal (Pedir a la Fábrica), cost cap, tasa de acierto, ROI y avisos de estructura.
//   - Qué pasó con lo que aplicaste (a los 2 días).
// El S.E.P solo lee Meta: tú aplicas cada cambio en Meta y lo marcas aquí. Servidor: GET /api/sep/informe (metodo),
// POST /api/sep/aplique (lib/sep-plan.js), lib/sep-metodo.js.
import { useState } from 'react';
import { ArrowUpRight, Check, Clock, Factory, Layers, MoonStar, PackageSearch, Scale, TriangleAlert } from 'lucide-react';
import { Boton } from '../../componentes/index.js';
import { pedirNuevo, refrescar } from '../../datos/api.js';
import { fechaRelativa } from '../../datos/formato.js';
import { DECISION } from './decisiones.js';

const FAMILIA = { buena: 'buena', mala: 'mala', 'sin-datos': 'sin datos' };
const PROBLEMA = { creativo: 'Problema de creativo', oferta: 'Problema de oferta', ambos: 'Creativo y oferta' };

function LoAplique({ u, f }) {
  const [estado, setEstado] = useState('listo');
  const d = u.decision;
  if (!['escalar-vertical', 'bajar-50', 'apagar', 'renovar', 'revisar-oferta'].includes(d.tipo)) return null;
  const aplicar = async () => {
    setEstado('guardando');
    try {
      await pedirNuevo('/api/sep/aplique', {
        metodo: 'POST',
        cuerpo: { tipo: d.tipo, nivel: u.nivel, entidadId: u.id, nombre: u.nombre, sube: d.sube, antes: { cpa: u.lectura?.v2?.cpa ?? null, presupuestoDia: u.presupuestoDia }, despues: { presupuestoDia: d.presupuestoNuevo ?? null } },
      });
      setEstado('hecho');
      refrescar('sep:');
    } catch {
      setEstado('error');
    }
  };
  if (estado === 'hecho') return <span className="sep-jd__hecho"><Check size={14} aria-hidden="true" /> Anotado en tu bitácora. En {u.lectura?.dias || 2} días te digo qué pasó.</span>;
  return (
    <Boton variante="secundario" tamano="chico" icono={Check} cargando={estado === 'guardando'} onClick={aplicar} title={`Márcalo cuando lo hayas hecho en Meta (${f.dinero(u.presupuestoDia)} → ${Array.isArray(d.presupuestoNuevo) ? d.presupuestoNuevo.map(f.dinero).join('-') : f.dinero(d.presupuestoNuevo)})`}>
      {estado === 'error' ? 'No se guardó · reintentar' : 'Lo apliqué'}
    </Boton>
  );
}

function Unidad({ u, f }) {
  const d = u.decision;
  const def = DECISION[d.tipo] || DECISION.sostener;
  const Icono = def.icono;
  const v = u.lectura?.v2 || {};
  const nuevo = d.presupuestoNuevo;
  return (
    <article className={`sep-jd__unidad sep-jd__unidad--${def.tono}`}>
      <header className="sep-jd__cabeza">
        <span className={`sep-badge sep-badge--${def.tono}`}><Icono size={13} aria-hidden="true" /> {def.texto}{d.paso ? ` · paso ${d.paso}` : ''}</span>
        <span className="sep-jd__regla" title="La regla del método que lo decide">{d.regla}</span>
        {d.cuando === 'esta-noche' ? <span className="sep-jd__cuando"><MoonStar size={13} aria-hidden="true" /> Esta noche, 00:00-05:00</span> : null}
        {d.tipo === 'esperando' ? <span className="sep-jd__cuando"><Clock size={13} aria-hidden="true" /> Faltan {u.lectura?.faltan} día{u.lectura?.faltan === 1 ? '' : 's'}</span> : null}
      </header>
      <h3 className="sep-jd__nombre">{u.nombre}</h3>
      <p className="sep-jd__donde">{u.nivel === 'campana' ? 'Campaña CBO' : 'Conjunto'}{u.campana && u.nivel !== 'campana' ? ` · ${u.campana}` : ''}{u.pais ? ` · ${u.pais}` : ''}</p>
      <dl className="sep-jd__cifras">
        <div><dt>Presupuesto</dt><dd>{u.presupuestoDia ? `${f.dinero(u.presupuestoDia)}/día` : '—'}{nuevo ? <b> → {Array.isArray(nuevo) ? nuevo.map(f.dinero).join('-') : f.dinero(nuevo)}</b> : null}</dd></div>
        <div><dt>CPA 2 días</dt><dd>{f.dinero(v.cpa)}</dd></div>
        <div><dt>Compras 2 días</dt><dd>{v.compras ?? 0}</dd></div>
        <div><dt>CPA esperado</dt><dd title={u.cpaEsperado?.base ? `${u.cpaEsperado.costoPagoIniciado} × ${u.cpaEsperado.factor} (${u.cpaEsperado.base})` : ''}>{u.cpaEsperado?.valor !== null && u.cpaEsperado?.valor !== undefined ? f.dinero(u.cpaEsperado.valor) : '—'}</dd></div>
      </dl>
      <p className="sep-jd__familias">
        Interacción <b className={u.familias?.interaccion === 'mala' ? 'sep-bajo' : u.familias?.interaccion === 'buena' ? 'sep-ok' : ''}>{FAMILIA[u.familias?.interaccion] || '—'}</b> · Intención <b className={u.familias?.intencion === 'mala' ? 'sep-bajo' : u.familias?.intencion === 'buena' ? 'sep-ok' : ''}>{FAMILIA[u.familias?.intencion] || '—'}</b>
        {u.familias?.problema ? <span className="sep-jd__problema"> · {PROBLEMA[u.familias.problema]}</span> : null}
      </p>
      <ul className="sep-card__razones">{d.razones.map((r, i) => <li key={i}>{r}</li>)}</ul>
      <ol className="sep-card__acciones">{d.acciones.map((r, i) => <li key={i}>{r}</li>)}</ol>
      <div className="sep-card__botones">
        {d.tipo === 'renovar' ? <Boton variante="primario" tamano="chico" icono={Factory} href="#/fabrica">Pedir a la Fábrica</Boton> : null}
        <LoAplique u={u} f={f} />
        {u.link ? <a className="sep-card__meta" href={u.link} target="_blank" rel="noopener noreferrer">Abrir en Meta <ArrowUpRight size={13} aria-hidden="true" /></a> : null}
      </div>
    </article>
  );
}

export default function MetodoJD({ datos, f }) {
  const m = datos.metodo;
  const [ver, setVer] = useState('accion');
  if (!m) return null;
  const orden = ['apagar', 'bajar-50', 'renovar', 'revisar-oferta', 'escalar-vertical', 'esperando', 'sostener'];
  const accion = (u) => !['sostener', 'esperando'].includes(u.decision.tipo);
  const unidades = [...m.conjuntos].sort((a, b) => orden.indexOf(a.decision.tipo) - orden.indexOf(b.decision.tipo)).filter((u) => ver === 'todos' || accion(u));
  const productos = m.productos.filter((p) => p.horizontal || p.costCap?.length || p.tasaAcierto?.alerta);
  return (
    <section className="sep-jd" aria-label="El método de Juan Diego">
      <div className="sep-sistema__cabeza">
        <h2><Layers size={18} aria-hidden="true" /> Conjuntos y campañas</h2>
        <div className="sep-segmento" role="group" aria-label="Qué conjuntos ver">
          <button type="button" className={ver === 'accion' ? 'activo' : ''} aria-pressed={ver === 'accion'} onClick={() => setVer('accion')}>Para hacer <b>{m.conjuntos.filter(accion).length}</b></button>
          <button type="button" className={ver === 'todos' ? 'activo' : ''} aria-pressed={ver === 'todos'} onClick={() => setVer('todos')}>Todos <b>{m.conjuntos.length}</b></button>
        </div>
      </div>
      <p className="sep-jd__ayuda">Se decide con el promedio de 2 días desde el último cambio, de abajo arriba. El S.E.P no toca Meta: aplica tú el cambio con «Abrir en Meta» y márcalo con «Lo apliqué».</p>

      {m.avisos?.length ? (
        <div className="sep-jd__avisos">
          {m.avisos.map((a, i) => <p key={i} className="sep-aviso"><TriangleAlert size={14} aria-hidden="true" /> {a.texto} <span className="sep-jd__regla">{a.regla}</span></p>)}
        </div>
      ) : null}

      {m.seguimiento?.length ? (
        <div className="sep-jd__seguimiento">
          <h3>Qué pasó con lo que aplicaste</h3>
          <ul>
            {m.seguimiento.slice(0, 8).map((s) => (
              <li key={s.id} className={s.tono ? `sep-jd__seg--${s.tono}` : ''}>
                <b>{s.nombre}</b> <small>({fechaRelativa(s.fecha)})</small>: {s.texto}
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {unidades.length ? <div className="sep-jd__grid">{unidades.map((u) => <Unidad key={`${u.nivel}${u.id}`} u={u} f={f} />)}</div> : <p className="sep-jd__ayuda">Nada para hacer hoy: todo sigue igual o espera su lectura de 2 días.</p>}

      {productos.length || m.roi?.filas?.length ? (
        <>
          <h2 className="sep-jd__titulo"><PackageSearch size={18} aria-hidden="true" /> Por producto</h2>
          <div className="sep-jd__grid">
            {productos.map((p) => (
              <article key={p.nombre} className="sep-jd__unidad">
                <h3 className="sep-jd__nombre">{p.nombre}</h3>
                {p.horizontal ? (
                  <div className="sep-jd__bloque">
                    <p><span className="sep-jd__regla">SEP3</span> <b>Escalar en horizontal.</b> {p.horizontal.texto}</p>
                    {p.horizontal.proponer ? (
                      <div className="sep-card__botones">
                        {p.horizontal.conjuntos.map((c) => <Boton key={c.avatar} variante="secundario" tamano="chico" icono={Factory} href={c.link}>{c.videos} videos · {c.avatar}</Boton>)}
                      </div>
                    ) : null}
                  </div>
                ) : null}
                {p.costCap?.map((c, i) => (
                  <div key={i} className="sep-jd__bloque"><p><span className="sep-jd__regla">SEP7</span> <b>Cost cap.</b> {c.texto}</p>{c.postIds?.length ? <p className="sep-jd__chico">Post IDs: {c.postIds.join(', ')}</p> : null}</div>
                ))}
                {p.tasaAcierto ? <div className="sep-jd__bloque"><p className={p.tasaAcierto.alerta ? 'sep-bajo' : ''}><span className="sep-jd__regla">SEP10</span> <b>Tasa de acierto.</b> {p.tasaAcierto.texto}</p></div> : null}
              </article>
            ))}
          </div>
          {m.roi?.filas?.length ? (
            <div className="sep-tabla__caja">
              <table className="sep-tabla">
                <caption className="sep-jd__caption"><Scale size={15} aria-hidden="true" /> Presupuesto por ROI (SEP9){m.roi.recomendacion ? ` · ${m.roi.recomendacion}` : ''}</caption>
                <thead><tr><th>Producto</th><th>País</th><th>Canal</th><th>Ventas</th><th>Pauta</th><th>CPA</th><th>Utilidad</th><th>ROI</th></tr></thead>
                <tbody>
                  {m.roi.filas.map((x, i) => (
                    <tr key={i}>
                      <td><strong>{x.producto}</strong>{x.falta ? <small>Falta {x.falta}: ponlo en Ajustes</small> : <small>{x.fuente}</small>}</td>
                      <td>{x.pais || '—'}</td><td>{x.canal || '—'}</td><td>{x.ventas ?? '—'}</td><td>{x.pauta !== undefined ? f.dinero(x.pauta) : '—'}</td><td>{x.cpa !== undefined ? f.dinero(x.cpa) : '—'}</td><td>{x.utilidad !== undefined ? f.dinero(x.utilidad) : '—'}</td>
                      <td className={x.roi > 0 ? 'sep-ok' : x.roi !== undefined && x.roi !== null ? 'sep-bajo' : ''}>{x.roi ?? '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : null}
        </>
      ) : null}
    </section>
  );
}

