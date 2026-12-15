// #/landings — LANDINGS (2026-11-20q): pegas la URL de una landing y la app la CLONA tal cual (textos, imágenes,
// colores, estructura, carruseles…) y la deja lo más rápida posible (meta: 80+ de velocidad en celular, como PageSpeed).
// O la adapta a tu producto: la IA que elijas (Claude Code o Codex) reescribe los textos y ChatGPT hace las imágenes con
// tu producto. Cada landing se ve (en un celular de muestra), se mide y se descarga en zip.
// (2026-11-24) ANALIZAR: tu IA lee la landing y explica cómo vende (ángulo, gancho, oferta, secciones en orden, prueba
// social, objeciones, lo fuerte, lo flojo e ideas). Y «Subir a Shopify» escribe el código en tu tema con Shopify CLI y
// primero te da la VISTA PREVIA en tu tienda: la página se crea recién con «Publicar la página» (menú Shopify).
// Servidor: /api/landings (lib/landings/).
import { useEffect, useState } from 'react';
import { BookmarkPlus, CircleAlert, Copy, Download, ExternalLink, Eye, Gauge, LayoutTemplate, LoaderCircle, RefreshCw, ScanSearch, ShieldCheck, ShoppingBag, Smartphone, Trash2 } from 'lucide-react';
import { AreaTexto, Boton, CabeceraPagina, CampoTexto, EstadoVacio, Interruptor, Selector, useAvisos } from '../../componentes/index.js';
import { enlace, ir } from '../../datos/rutas.js';
import { bandera } from '../../datos/paises.js';
import { resenasPegadas } from '../../datos/resenas-pegadas.js';
import { pedirNuevo, useDatos } from '../../datos/api.js';
import { abiertaEnNube, useCuenta } from '../../datos/cuenta.js';
import { fechaRelativa } from '../../datos/formato.js';
import ConMiPlantilla from './MisPlantillas.jsx';
import { FormularioReto, PasosReto } from './Reto.jsx';
import { AvisoWhatsapp, CambiarFin, FormularioRapido, PartesRapida, PrevisualDoble, ShopifyClon } from './Rapida.jsx';

// (2026-12-05d) Kaleth: «PESTAÑAS: solo dos» (Clonar tal cual · Plantilla ganadora). «Crear desde cero», «Con mi
// plantilla» y el selector de bases (SCION, Reto, AMUNA, CEN) quedan ocultos, no borrados: ANTIGUAS = true los vuelve a mostrar.
const ANTIGUAS = false;
import './landings.css';

const kb = (n) => (n >= 1024 * 1024 ? `${(n / 1024 / 1024).toFixed(1)} MB` : `${Math.round(n / 1024)} KB`);

function Medidor({ titulo, p, meta = 80 }) {
  if (!p) return null;
  if (p.error) return <div className="ld-medidor ld-medidor--error"><span>{titulo}</span><small>{p.error}</small></div>;
  const tono = p.puntaje >= 90 ? 'bien' : p.puntaje >= 50 ? 'medio' : 'mal';
  return (
    <div className={`ld-medidor ld-medidor--${tono}`}>
      <span className="ld-medidor__titulo">{titulo}</span>
      <svg viewBox="0 0 36 36" className="ld-medidor__aro" aria-hidden="true">
        <circle cx="18" cy="18" r="15.5" className="ld-medidor__fondo" />
        <circle cx="18" cy="18" r="15.5" className="ld-medidor__valor" strokeDasharray={`${(p.puntaje / 100) * 97.4} 97.4`} />
      </svg>
      <strong className="ld-medidor__numero">{p.puntaje}</strong>
      <small>
        LCP {p.lcp} · bloqueo {p.tbt} · {p.peso ? kb(p.peso * 1024) : ''}
        {p.simulado ? ' · simulado' : ''}
      </small>
      {titulo === 'La copia' ? <small className={p.puntaje >= meta ? 'ld-ok' : 'ld-bajo'}>{p.puntaje >= meta ? `Cumple la meta (${meta}+)` : `Bajo la meta de ${meta}`}</small> : null}
    </div>
  );
}

const FILAS_ANALISIS = [
  ['producto', 'Qué vende'],
  ['publico', 'A quién le habla'],
  ['angulo', 'Ángulo'],
  ['gancho', 'Gancho'],
  ['oferta', 'Oferta'],
  ['prueba_social', 'Prueba social'],
  ['garantia', 'Garantía'],
  ['urgencia', 'Urgencia'],
  ['cta', 'Llamadas a comprar'],
];

/** (2026-11-24) El análisis de la IA: cómo vende esta landing. */
function Analisis({ a }) {
  return (
    <details className="ld-analisis" open>
      <summary>
        <ScanSearch size={15} aria-hidden="true" /> Análisis de la landing
      </summary>
      <p className="ld-analisis__resumen">{a.resumen}</p>
      <dl className="ld-analisis__datos">
        {FILAS_ANALISIS.filter(([k]) => a[k]).map(([k, t]) => (
          <div key={k}>
            <dt>{t}</dt>
            <dd>{a[k]}</dd>
          </div>
        ))}
      </dl>
      {a.secciones?.length ? (
        <>
          <h4>Sus secciones, en orden</h4>
          <div className="ld-analisis__secciones-visuales">
            {a.secciones.map((x,i) => <article className="ld-seccion-analizada" key={x.n || i}>
              <div className="ld-seccion-analizada__imagen">{x.captura?.url ? <a href={x.captura.url} target="_blank" rel="noopener noreferrer" aria-label={`Ampliar captura de ${x.titulo}`}><img src={x.captura.url} alt={`Captura real: ${x.captura.titulo || x.titulo}`} loading="lazy"/><span>Ampliar captura{x.captura.parcial?' · parcial':''}</span></a> : <div className="ld-seccion-analizada__sin-captura"><LayoutTemplate size={30}/><span>Sin captura vinculada</span><small>Actualiza el análisis para incluir la vista real de la sección.</small></div>}</div>
              <div className="ld-seccion-analizada__texto"><div className="ld-seccion-analizada__orden">{String(i+1).padStart(2,'0')} <span className="ld-analisis__tipo">{x.tipo || 'sección'}</span></div><h3>{x.titulo || `Sección ${i+1}`}</h3>
                {x.objetivo?<div><h4>Qué busca comunicar</h4><p>{x.objetivo}</p></div>:null}
                {x.analisis?<div><h4>Análisis de la sección</h4><p>{x.analisis}</p></div>:null}
                {x.porQueFunciona?<div><h4>Por qué podría funcionar</h4><p>{x.porQueFunciona}</p></div>:null}
                {x.mejora?<div className="ld-seccion-analizada__mejora"><h4>Qué mejoraría</h4><p>{x.mejora}</p></div>:null}
                {x.captura?<small className="ld-ayuda">{x.captura.fuente || 'Captura de la copia al momento del análisis'}{x.captura.parcial?' · se muestra el inicio de la sección':''}</small>:null}
              </div>
            </article>)}
          </div>
          {a.capturasError?<p className="ld-ayuda">{a.capturasError}</p>:null}
        </>
      ) : null}
      <div className="ld-analisis__listas">
        {[['objeciones', 'Objeciones que resuelve'], ['fortalezas', 'Lo que mejor hace'], ['debilidades', 'Lo que le falta'], ['ideas', 'Ideas para tu producto']].map(([k, t]) =>
          a[k]?.length ? (
            <div key={k}>
              <h4>{t}</h4>
              <ul>{a[k].map((x, i) => <li key={i}>{x}</li>)}</ul>
            </div>
          ) : null
        )}
      </div>
    </details>
  );
}

function SubirAShopify({ l, tiendas, alCerrar }) {
  const { aviso } = useAvisos();
  // (2026-11-24) a una o a varias tiendas a la vez (cada una con su vista previa)
  const [tiendaIds, setTiendaIds] = useState(tiendas[0]?.id ? [tiendas[0].id] : []);
  const tiendaId = tiendaIds[0] || '';
  const [titulo, setTitulo] = useState(l.titulo || '');
  const [producto, setProducto] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const tienda = tiendas.find((t) => t.id === tiendaId);
  const algunaCompleta = tiendas.some((t) => tiendaIds.includes(t.id) && t.tipo === 'completo');
  if (!tiendas.length) {
    return (
      <div className="ld-shopify">
        <p className="ld-ayuda">Primero conecta tu tienda en el menú <a href={enlace.shopify()}>Shopify</a> (puedes conectar varias).</p>
      </div>
    );
  }
  const subir = async () => {
    setOcupado(true);
    try {
      for (const t of tiendaIds) await pedirNuevo('/api/shopify/landing', { metodo: 'POST', cuerpo: { landingId: l.id, tiendaId: t, titulo, direccion: titulo, producto: producto.trim() || null } });
      aviso({ tipo: 'exito', titulo: 'Escribiéndola en tu tema', texto: 'En Landings › Cambios en tiendas verás su vista previa y el botón «Publicar la página».' });
      alCerrar();
    } catch (e) {
      aviso({ tipo: 'error', titulo: 'No pude subirla', texto: e.message });
    } finally {
      setOcupado(false);
    }
  };
  return (
    <div className="ld-shopify">
      <div className="ld-shopify__campos">
        <div className="ld-tiendas" role="group" aria-label="A qué tiendas">
          <span className="ld-grupo__etiqueta">Tiendas</span>
          {tiendas.map((t) => (
            <label key={t.id} className="ld-tienda">
              <input type="checkbox" checked={tiendaIds.includes(t.id)} onChange={() => setTiendaIds(tiendaIds.includes(t.id) ? tiendaIds.filter((x) => x !== t.id) : [...tiendaIds, t.id])} /> {bandera(t.pais)} {t.nombre} <small>{t.cuenta}</small>
            </label>
          ))}
        </div>
        <CampoTexto etiqueta="Título de la página" value={titulo} onChange={(e) => setTitulo(e.target.value)} maxLength={120} />
        {algunaCompleta ? <CampoTexto etiqueta="Producto de tu tienda (su dirección)" opcional placeholder="mi-producto" value={producto} onChange={(e) => setProducto(e.target.value)} ayuda="Los botones de comprar irán a ese producto." /> : null}
      </div>
      <p className="ld-ayuda">
        {tienda?.tipo === 'completo'
          ? 'Se escribe en el código de tu tema con Shopify CLI (solo archivos nuevos: no cambia nada de lo que ya tienes). Primero te queda la VISTA PREVIA en tu tienda; la página se crea y se publica recién cuando tocas «Publicar la página» en Landings › Cambios en tiendas.'
          : 'Se escribe en el código de tu tema con Shopify CLI (solo archivos nuevos) y te queda la VISTA PREVIA en tu tienda. Con «solo temas», la página la creas tú en Shopify eligiendo esa plantilla.'}
      </p>
      <div className="ld-botones">
        <Boton variante="primario" tamano="chico" icono={ShoppingBag} cargando={ocupado} disabled={!tiendaIds.length || !titulo.trim()} onClick={subir}>{tiendaIds.length > 1 ? `Subir a ${tiendaIds.length} tiendas con vista previa` : 'Subir con vista previa'}</Boton>
        <Boton variante="fantasma" tamano="chico" onClick={alCerrar}>Cancelar</Boton>
      </div>
    </div>
  );
}

/** (2026-11-25f) Cómo la armó el equipo: cada agente, qué decidió y por qué. */
function Equipo({ agentes }) {
  if (!agentes?.length) return null;
  const marca = { esperando: '·', trabajando: '…', listo: '✓' };
  return (
    <details className="ld-equipo" open>
      <summary>Cómo la armó el equipo</summary>
      <ol>
        {agentes.map((a) => (
          <li key={a.id} className={`ld-equipo__agente ld-equipo__agente--${a.estado}`}>
            <strong>{marca[a.estado] || ''} {a.nombre} · {a.rol}</strong>
            {a.resumen ? <p>{a.resumen}</p> : <p className="ld-ayuda">{a.estado === 'trabajando' ? 'Trabajando…' : 'Esperando su turno.'}</p>}
            {a.pendientes?.length ? (
              <ul className="ld-equipo__pendientes">
                {a.pendientes.map((x, i) => <li key={i}>{x}</li>)}
              </ul>
            ) : null}
          </li>
        ))}
      </ol>
    </details>
  );
}

function Landing({ l, abierta, onAbrir, onCambio, tiendas, conShopify }) {
  const { aviso } = useAvisos();
  const [subiendo, setSubiendo] = useState(false);
  const vista = `/landing/${l.id}/index.html`;
  const ocupado = l.trabajando || l.estado === 'trabajando' || l.estado === 'midiendo' || l.estado === 'analizando';
  const accion = async (fn, ok) => {
    try {
      await fn();
      if (ok) aviso({ tipo: 'exito', titulo: ok });
      await onCambio();
    } catch (e) {
      aviso({ tipo: 'error', titulo: 'No se pudo', texto: e.message });
    }
  };
  const p = l.informe?.pesos;
  return (
    <article className={`ld-item${abierta ? ' ld-item--abierta' : ''}`}>
      <header className="ld-item__cabeza">
        <div className="ld-item__textos">
          <strong>{l.titulo}</strong>
          {l.url ? (
            <a href={l.url} target="_blank" rel="noopener noreferrer" className="ld-item__url">
              {l.url} <ExternalLink size={12} aria-hidden="true" />
            </a>
          ) : null}
          <span className="ld-item__meta">
            {l.rapida ? `${l.modo === 'reto' ? 'Plantilla ganadora' : 'Clonada tal cual para tu producto'}${l.tiempo ? ` · lista en ${Math.floor(l.tiempo.segundos / 60)} min ${l.tiempo.segundos % 60} s` : ''}` : l.modo === 'reto' ? `Reto · 29 bloques · ${l.reto?.shopify?.estado === 'publicado' ? 'publicada en Shopify' : l.reto?.shopify?.estado === 'sin-publicar' ? 'en Shopify sin publicar' : `paso ${Math.min(l.reto?.paso || 1, 4)} de 4`}` : l.modo === 'plantilla' ? `${l.clonadaDe ? 'Clonada tal cual para tu producto' : l.desdeCero ? 'Creada desde cero con tu base SCION' : `Creada con tu plantilla «${l.plantillaPropia?.nombre || ''}»`}${l.prompt ? ` · «${l.prompt.length > 60 ? `${l.prompt.slice(0, 60)}…` : l.prompt}»` : ''}` : l.modo === 'crear' ? `Creada desde la plantilla con el equipo${l.prompt ? ` · «${l.prompt.length > 60 ? `${l.prompt.slice(0, 60)}…` : l.prompt}»` : ''}` : l.modo === 'adaptar' ? (l.prompt ? `Con tu pedido: «${l.prompt.length > 70 ? `${l.prompt.slice(0, 70)}…` : l.prompt}»` : `Adaptada a tu producto · textos con ${l.motor === 'codex' ? 'Codex' : 'Claude Code'}, imágenes con ChatGPT`) : 'Clon tal cual'} · {fechaRelativa(l.creado)}
          </span>
        </div>
        <span className={`ld-estado ld-estado--${l.estado}`}>
          {ocupado ? <LoaderCircle size={13} className="girando" aria-hidden="true" /> : null}
          {{ trabajando: ['crear', 'plantilla', 'reto'].includes(l.modo) ? 'Creando…' : l.modo === 'clon-producto' ? 'Clonando para tu producto…' : 'Clonando…', midiendo: 'Midiendo…', analizando: 'Analizando…', esperando: 'Espera tu aprobación', lista: (l.creada?.faltantes?.length || l.adaptada?.faltantes?.length)?(l.imagenesEstado || []).some(i=>i.estado==='revisar')?'Revisa las imágenes':'Faltan imágenes':'Lista', error: 'No salió' }[l.estado] || l.estado}
        </span>
      </header>
      {ocupado ? (
        <ul className="ld-progreso">{(l.progreso || []).slice(-4).map((x, i, a) => <li key={i} className={i === a.length - 1 ? 'ld-progreso__ahora' : ''}>{x}</li>)}</ul>
      ) : null}
      {l.estado === 'error' ? (
        <p className="ld-error"><CircleAlert size={14} aria-hidden="true" /> {l.error}</p>
      ) : null}
      {l.modo === 'reto' ? <PasosReto l={l} onCambio={onCambio} /> : null}
      {l.rapida && l.modo !== 'reto' ? <PartesRapida l={l} /> : null}
      {l.rapida && l.modo !== 'reto' && l.estado === 'error' ? (
        <div><Boton variante="secundario" tamano="chico" icono={RefreshCw} onClick={() => accion(() => pedirNuevo(`/api/landings/${l.id}/rapida`, { metodo: 'POST', cuerpo: { accion: 'reintentar' } }), 'Reintentando')}>Reintentar</Boton></div>
      ) : null}
      {l.rapida && l.modo !== 'reto' && l.estado === 'lista' && l.whatsappInfo && !l.whatsappInfo.numero ? <AvisoWhatsapp pais={l.whatsappInfo.pais} /> : null}
      {l.rapida && l.modo !== 'reto' && l.estado === 'lista' ? <CambiarFin l={l} onCambio={onCambio} /> : null}
      {l.rapida && l.modo !== 'reto' && l.estado === 'lista' ? <PrevisualDoble id={l.id} version={l.actualizado} /> : null}
      {l.rapida && l.modo !== 'reto' && l.estado === 'lista' && conShopify ? <ShopifyClon l={l} onCambio={onCambio} /> : null}
      {l.puntajes || p ? (
        <div className="ld-datos">
          {l.url ? <Medidor titulo="La original" p={l.puntajes?.original} /> : null}
          <Medidor titulo={l.url ? 'La copia' : 'Tu landing'} p={l.puntajes?.copia} />
          {p ? (
            <dl className="ld-pesos">
              <div><dt>HTML</dt><dd>{kb(p.html)}</dd></div>
              <div><dt>CSS</dt><dd>{kb(p.css)} <small>de {kb(l.informe.cssAntes || 0)}</small></dd></div>
              <div><dt>Imágenes</dt><dd>{l.informe.imagenes} en WebP</dd></div>
              <div><dt>JavaScript</dt><dd>{l.informe.scripts} scripts fuera</dd></div>
              <div><dt>Carruseles</dt><dd>{l.informe.carruseles}</dd></div>
              {l.adaptada ? <div><dt>Adaptada</dt><dd>{l.adaptada.textos} textos · {l.adaptada.imagenes}/{l.adaptada.pedidas} imágenes</dd></div> : null}
            </dl>
          ) : null}
        </div>
      ) : null}
      {l.imagenesEstado?.length?<details className="ld-imagenes" open={ocupado || l.imagenesEstado.some(i=>i.estado==='error' || i.estado==='revisar')}><summary>Imágenes: {l.imagenesEstado.filter(i=>i.estado==='lista').length} de {l.imagenesEstado.length} listas</summary><ul>{l.imagenesEstado.map((i,k)=><li key={i.id} data-estado={i.estado}><span>{i.estado==='generando'?<LoaderCircle size={14} className="girando"/>:i.estado==='error'?<CircleAlert size={14}/>:null}{i.id.startsWith('resena-')?'Escena para opinión':i.id==='cuidado'?'Profesional':i.id.startsWith('combo-')?'Combo':i.id.startsWith('historia-')?'Historia':i.id.startsWith('paso-')?'Modo de uso':`Imagen ${k+1}`}</span><small>{{'en-cola':'En cola',generando:'Generando…',lista:'Lista',revisar:i.error || 'Revisar',error:i.error || 'No salió'}[i.estado] || i.estado}</small></li>)}</ul>{l.imagenesEstado.some(i=>i.estado==='error' || i.estado==='revisar')?<p>Hay imágenes pendientes. Revisa tu conexión con ChatGPT antes de volver a generar; las fotos de otra marca no se usan para completarlas.</p>:null}</details>:null}
      {l.fidelidad ? (
        <p className={`ld-fidelidad${l.fidelidad.identica ? '' : ' ld-fidelidad--mal'}`}>
          {l.fidelidad.identica ? <ShieldCheck size={14} aria-hidden="true" /> : <CircleAlert size={14} aria-hidden="true" />}
          {l.fidelidad.identica ? `Estructura idéntica a tu plantilla (${l.fidelidad.elementos} elementos comprobados): solo cambiaron textos e imágenes.` : `${l.fidelidad.distintos} de ${l.fidelidad.elementos} elementos quedaron distintos a tu plantilla: revísala antes de publicar.`}
          {l.adaptada ? ` Cambió ${l.adaptada.textos} textos${l.adaptada.datos?.precios ? `, ${l.adaptada.datos.precios} precios` : ''} y ${l.adaptada.imagenes} de ${l.adaptada.pedidas} imágenes${l.adaptada.datos?.archivos?.length ? ` (también en ${l.adaptada.datos.archivos.join(', ')})` : ''}.` : ''}
          {l.adaptada?.datos?.invalidos?.length ? ` Ojo: ${l.adaptada.datos.invalidos.join(', ')} no se cambió porque quedaba con un error.` : ''}
        </p>
      ) : null}
      <Equipo agentes={l.agentes} />
      {l.analisis ? <Analisis a={l.analisis} /> : null}
      {!l.analisis && l.analisisError && !ocupado ? <p className="ld-ayuda"><CircleAlert size={13} aria-hidden="true" /> {l.analisisError}</p> : null}
      {l.informe?.avisos?.length ? (
        <details className="ld-avisos">
          <summary>{l.informe.avisos.length} avisos</summary>
          <ul>{l.informe.avisos.map((a, i) => <li key={i}>{a}</li>)}</ul>
        </details>
      ) : null}
      {l.estado === 'lista' || (p && !ocupado) ? (
        <div className="ld-botones">
          <Boton variante="primario" tamano="chico" icono={Smartphone} onClick={onAbrir}>{abierta ? 'Cerrar la vista' : 'Ver en celular'}</Boton>
          <Boton variante="secundario" tamano="chico" icono={ExternalLink} href={vista} target="_blank">Abrir</Boton>
          <Boton variante="secundario" tamano="chico" icono={Download} href={`/api/landings/${l.id}/descargar`}>Descargar (.zip)</Boton>
          {conShopify ? <Boton variante="secundario" tamano="chico" icono={ShoppingBag} onClick={() => setSubiendo(!subiendo)}>Subir a Shopify</Boton> : null}
          <Boton variante="secundario" tamano="chico" icono={ScanSearch} onClick={() => accion(() => pedirNuevo(`/api/landings/${l.id}/analizar`, { metodo: 'POST', cuerpo: {} }), 'Analizándola')}>{l.analisis ? 'Analizar otra vez' : 'Analizar'}</Boton>
          <Boton variante="fantasma" tamano="chico" icono={BookmarkPlus} onClick={() => accion(() => pedirNuevo('/api/landings/plantillas/desde-landing', { metodo: 'POST', cuerpo: { landingId: l.id } }), 'Guardada en tus plantillas (Landings › Con mi plantilla)')}>Guardar como plantilla</Boton>
          <Boton variante="fantasma" tamano="chico" icono={Gauge} onClick={() => accion(() => pedirNuevo(`/api/landings/${l.id}/medir`, { metodo: 'POST' }))}>Medir otra vez</Boton>
          <Boton variante="fantasma" tamano="chico" icono={Trash2} onClick={() => accion(() => pedirNuevo(`/api/landings/${l.id}`, { metodo: 'DELETE' }), 'Borrada')}>Borrar</Boton>
        </div>
      ) : null}
      {subiendo && conShopify ? <SubirAShopify l={l} tiendas={tiendas} alCerrar={() => setSubiendo(false)} /> : null}
      {abierta ? (
        <div className="ld-celular">
          <iframe sandbox="allow-scripts allow-forms allow-popups allow-popups-to-escape-sandbox" title={`Vista de ${l.titulo}`} src={vista} loading="lazy" />
        </div>
      ) : null}
    </article>
  );
}

// (2026-12-01h) los precios de los combos, opcionales: sin ellos quedan los de la plantilla para que los cambies
function PreciosOpcionales({ precios, setPrecios }) {
  return (
    <div className="ld-precios">
      <span className="ld-grupo__etiqueta">Tus precios en pesos (opcional)</span>
      <div className="ld-precios__campos">
        {[['uno', '1 unidad'], ['dos', '2 unidades'], ['tres', '3 unidades'], ['antes', 'Precio normal (tachado)']].map(([k, t]) => (
          <label key={k}>
            <small>{t}</small>
            <input inputMode="numeric" placeholder={{ uno: '89900', dos: '152900', tres: '199900', antes: '99900' }[k]} value={precios[k]} onChange={(e) => setPrecios((x) => ({ ...x, [k]: e.target.value.replace(/[^\d.]/g, '') }))} />
          </label>
        ))}
      </div>
      <small className="ld-ayuda">Pon los de 1, 2 y 3 unidades. Si los dejas vacíos, quedan los precios de la plantilla y los cambias después.</small>
    </div>
  );
}

// (2026-12-03, AG-ventas) MÉTODO DE COPY: cómo se arma la landing antes de crearla. Cada sección con su título
// «beneficio principal + tiempo de transformación + deseo central» y la imagen que muestra ese título. Sale de la
// investigación del producto; cuando el cerebro de copy (cuenta B) deje sus textos, aparecen aquí solos.
const conNegrita = (t) => String(t || '').split(/(\*\*[^*]+\*\*)/g).map((p, i) => (/^\*\*[^*]+\*\*$/.test(p) ? <strong key={i}>{p.slice(2, -2)}</strong> : p.split(/(\[falta dato: [^\]]+\])/g).map((q, j) => (/^\[falta dato/.test(q) ? <mark key={`${i}-${j}`} className="ld-plan__falta">{q.slice(1, -1)}</mark> : q))));

function PlanDeSecciones({ productoId, precio }) {
  const { datos, cargando } = useDatos(productoId ? `landings:plantilla-copy:${productoId}:${precio || ''}` : null, () => pedirNuevo(`/api/landings/plantilla-copy?productoId=${encodeURIComponent(productoId)}&precio=${encodeURIComponent(precio || '')}`));
  const pl = datos?.plantilla;
  if (!productoId) return null;
  if (cargando && !pl) return <p className="ld-ayuda"><LoaderCircle size={13} className="girando" aria-hidden="true" /> Armando las secciones…</p>;
  if (!pl) return null;
  return (
    <details className="ld-plan">
      <summary>
        <span className="ld-plan__titulo">Cómo se arma tu landing · {pl.secciones.length} secciones</span>
        <span className="ld-plan__origen">{pl.origen === 'cerebro' ? 'Textos del cerebro de copy' : 'Títulos: beneficio + tiempo + deseo'}</span>
      </summary>
      <ol className="ld-plan__lista">
        {pl.secciones.map((s) => (
          <li key={s.id} className="ld-plan__seccion">
            <span className="ld-plan__nombre">{s.nombre}</span>
            <p className="ld-plan__frase">{conNegrita(s.titulo)}</p>
            {s.subtitulo ? <p className="ld-plan__sub">{conNegrita(s.subtitulo)}</p> : null}
            {s.bloque_oferta ? <p className="ld-plan__oferta">{conNegrita(s.bloque_oferta)}</p> : null}
            <p className="ld-plan__imagen"><span>Imagen</span>{conNegrita(`${s.imagen.quien}: ${s.imagen.que_se_ve} · ${s.imagen.donde} · ${s.imagen.emocion}`)}</p>
          </li>
        ))}
      </ol>
      <p className="ld-ayuda">{pl.faltan_datos?.length ? `Le falta a tu investigación: ${pl.faltan_datos.join(', ')}. Tu IA no lo inventa: escribe ese título sin esa parte.` : 'Tu IA escribe cada título con esta fórmula y cada imagen muestra lo que dice su título.'}</p>
    </details>
  );
}

export default function Landings({ consulta }) {
  const proyecto=consulta?.get('proyecto');
  const { aviso } = useAvisos();
  const [url, setUrl] = useState('');
  const [prompt, setPrompt] = useState('');
  const [forma, setForma] = useState('clonar'); // (2026-11-25f) clonar una landing o crearla con el equipo
  const [productoId, setProductoId] = useState('');
  const [precios, setPrecios] = useState({ uno: '', dos: '', tres: '', antes: '' });
  const [registro, setRegistro] = useState('');
  const [resenas, setResenas] = useState([]); // (2026-11-27d) solo reseñas reales de sus clientas
  const [plantilla, setPlantilla] = useState('reto'); // (2026-12-05b) por defecto «Reto · 29 bloques» (antes: la base gris de SCION) // (2026-11-27f) la estructura de la landing de AMUNA o la de CEN
  const [subiendo, setSubiendo] = useState(null);
  const [pegadas, setPegadas] = useState('');
  const [capturas, setCapturas] = useState([]);
  // (2026-11-27k) el profesional de la salud REAL (con su autorización) para «Tu rutina merece cuidado»
  const [pro, setPro] = useState({ foto: '', vista: '', nombre: '', especialidad: '', autorizado: false });
  const subirPro = async (archivo) => {
    if (!archivo) return;
    setSubiendo('pro');
    try {
      const r = await pedirNuevo('/api/landings/fotos', { metodo: 'POST', binario: archivo });
      setPro((x) => ({ ...x, foto: r.id, vista: URL.createObjectURL(archivo) }));
    } catch (e) {
      aviso({ tipo: 'error', titulo: 'No pude subir la foto', texto: e.message });
    } finally {
      setSubiendo(null);
    }
  }; // (2026-11-27g) capturas reales de clientas: [{ id, vista }]
  const subirCapturas = async (archivos) => {
    setSubiendo('capturas');
    try {
      for (const a of [...(archivos || [])].slice(0, 9 - capturas.length)) {
        const r = await pedirNuevo('/api/landings/fotos', { metodo: 'POST', binario: a });
        setCapturas((l) => [...l, { id: r.id, vista: URL.createObjectURL(a) }].slice(0, 9));
      }
    } catch (e) {
      aviso({ tipo: 'error', titulo: 'No pude subir la captura', texto: e.message });
    } finally {
      setSubiendo(null);
    }
  };
  const cambiarResena = (k, cambios) => setResenas((l) => l.map((x, i) => (i === k ? { ...x, ...cambios } : x)));
  const subirFoto = async (k, archivo) => {
    if (!archivo) return;
    setSubiendo(k);
    try {
      const r = await pedirNuevo('/api/landings/fotos', { metodo: 'POST', binario: archivo });
      cambiarResena(k, { foto: r.id, vista: URL.createObjectURL(archivo) });
    } catch (e) {
      aviso({ tipo: 'error', titulo: 'No pude subir la foto', texto: e.message });
    } finally {
      setSubiendo(null);
    }
  };
  const [analizar, setAnalizar] = useState(true);
  const [paraProducto, setParaProducto] = useState(''); // (2026-12-01h) clonar tal cual PARA un producto
  const [ocupado, setOcupado] = useState(false);
  const [abierta, setAbierta] = useState(null);
  useEffect(()=>setAbierta(null),[proyecto]);
  const { datos, recargar } = useDatos('landings', () => pedirNuevo('/api/landings'), { cadaMs: 3000 });
  const { datos: prods } = useDatos('productos:lista-landings', () => pedirNuevo('/api/productos'));
  const productos = prods?.productos || [];
  // (NUBE-012) en la nube, lo de publicar en Shopify espera a su etapa (ni se ve ni se pide). En la Mac, siempre está.
  const conShopify = abiertaEnNube(useCuenta(), 'shopify');
  const { datos: dt } = useDatos(conShopify ? 'shopify:tiendas' : null, () => pedirNuevo('/api/shopify/tiendas'));
  const tiendas = dt?.tiendas || [];
  const { datos: invs } = useDatos('investigacion:lista-landings', () => pedirNuevo('/api/investigacion'));
  const investigaciones = invs?.productos || [];
  const { datos: base } = useDatos('landings:plantilla-base', () => pedirNuevo('/api/landings/plantilla-base'));
  const preciosListos = (x) => (['uno', 'dos', 'tres'].some((k) => x[k]) ? x : null);
  const crearDesdeCero = async () => {
    setOcupado(true);
    try {
      const creada = await pedirNuevo('/api/landings/crear-desde-cero', { metodo: 'POST', cuerpo: { productoId, prompt: prompt.trim(), precios: preciosListos(precios) } });
      setPrompt('');
      await recargar?.();
      ir(`/landings?proyecto=${encodeURIComponent(creada.id)}`);
    } catch (e) {
      aviso({ tipo: 'error', titulo: 'No pude empezar', texto: e.message });
    } finally {
      setOcupado(false);
    }
  };
  const landings = (datos?.landings || []).filter(l=>l.id===proyecto);
  const crearConEquipo = async () => {
    setOcupado(true);
    try {
      const creada = await pedirNuevo('/api/landings/crear', { metodo: 'POST', cuerpo: { productoId, plantilla, capturas: capturas.map((c) => c.id), profesional: pro.foto && pro.autorizado ? { foto: pro.foto, nombre: pro.nombre.trim(), especialidad: pro.especialidad.trim(), autorizado: true } : null, prompt: prompt.trim(), precios, registro: registro.trim(), resenas: resenas.filter((r) => r.nombre.trim() && r.texto.trim()).map(({ vista, ...r }) => r) } });
      setPrompt('');
      await recargar?.();
      ir(`/landings?proyecto=${encodeURIComponent(creada.id)}`);
    } catch (e) {
      aviso({ tipo: 'error', titulo: 'No pude empezar', texto: e.message });
    } finally {
      setOcupado(false);
    }
  };
  const clonar = async () => {
    setOcupado(true);
    try {
      const creada=await pedirNuevo('/api/landings', { metodo: 'POST', cuerpo: paraProducto ? { url: url.trim(), prompt: prompt.trim(), modo: 'clon-producto', productoId: paraProducto, precios: preciosListos(precios) } : { url: url.trim(), prompt: prompt.trim(), analizar } });
      setUrl('');
      setPrompt('');
      await recargar?.();
      ir(`/landings?proyecto=${encodeURIComponent(creada.id)}`);
    } catch (e) {
      aviso({ tipo: 'error', titulo: 'No pude empezar', texto: e.message });
    } finally {
      setOcupado(false);
    }
  };
  return (
    <div className="pagina ld pila" style={{ '--hueco': 'var(--e-5)' }}>
      <CabeceraPagina titulo={proyecto ? landings[0]?.titulo || "Tu landing" : "Landings"} descripcion={proyecto ? "Cada sección con su captura, su mensaje y cómo mejorarla. La landing completa está abajo." : "Pega la dirección de una landing: la app la clona y te dice qué tan rápido carga."} />
      {!proyecto ? <section className="ld-nueva">
        {!ANTIGUAS ? <FormularioRapido productos={productos} /> : <>
        <div className="ld-segmento" role="group" aria-label="Clonar o crear">
          <button type="button" className={forma === 'clonar' ? 'activo' : ''} aria-pressed={forma === 'clonar'} onClick={() => setForma('clonar')}>Clonar tal cual</button>
          <button type="button" className={forma === 'crear' ? 'activo' : ''} aria-pressed={forma === 'crear'} onClick={() => setForma('crear')}>Crear desde cero</button>
          <button type="button" className={forma === 'plantilla' ? 'activo' : ''} aria-pressed={forma === 'plantilla'} onClick={() => setForma('plantilla')}>Con mi plantilla</button>
        </div>
        {forma === 'plantilla' ? <ConMiPlantilla productos={productos} /> : forma === 'crear' ? (
          <>
            <div className="ld-grupo">
              <span className="ld-grupo__etiqueta">Base</span>
              <div className="ld-segmento" role="group" aria-label="Base">
                <button type="button" className={plantilla === 'reto' ? 'activo' : ''} aria-pressed={plantilla === 'reto'} onClick={() => setPlantilla('reto')}>Reto · 29 bloques</button>
                <button type="button" className={plantilla === 'scion' ? 'activo' : ''} aria-pressed={plantilla === 'scion'} onClick={() => setPlantilla('scion')}>SCION (tu base)</button>
                <button type="button" className={plantilla === 'amuna' ? 'activo' : ''} aria-pressed={plantilla === 'amuna'} onClick={() => setPlantilla('amuna')}>AMUNA</button>
                <button type="button" className={plantilla === 'cen' ? 'activo' : ''} aria-pressed={plantilla === 'cen'} onClick={() => setPlantilla('cen')}>CEN</button>
              </div>
            </div>
            {plantilla === 'reto' ? <FormularioReto productos={productos} /> : plantilla === 'scion' ? (
              <>
                <label className="ld-grupo">
                  <span className="ld-grupo__etiqueta">Investigación de mercado</span>
                  <select value={productoId} onChange={(e) => setProductoId(e.target.value)}>
                    <option value="">Elige la investigación…</option>
                    {investigaciones.filter((p) => p.estado === 'lista').map((p) => <option key={p.id} value={p.id}>{`${p.nombre}${p.pais ? ` · ${p.pais}` : ''}`}</option>)}
                    {investigaciones.filter((p) => p.estado !== 'lista').map((p) => <option key={p.id} value={p.id} disabled>{`${p.nombre} (${p.estado === 'investigando' ? 'investigando…' : 'sin investigación'})`}</option>)}
                  </select>
                </label>
                <PlanDeSecciones productoId={investigaciones.some((p) => p.id === productoId && p.estado === 'lista') ? productoId : ''} precio={precios.tres} />
                <PreciosOpcionales precios={precios} setPrecios={setPrecios} />
                <AreaTexto etiqueta="Qué quieres (opcional)" placeholder={'Por ejemplo: «enfócala en mujeres de 45 a 60», «tono cercano», «combo 2x1».'} value={prompt} onChange={(e) => setPrompt(e.target.value)} rows={3} maxLength={4000} />
                <div className="ld-opciones">
                  <Boton variante="primario" icono={LayoutTemplate} onClick={crearDesdeCero} cargando={ocupado} disabled={!productoId || !investigaciones.some((p) => p.id === productoId && p.estado === 'lista')}>
                    Crear desde cero
                  </Boton>
                </div>
                <p className="ld-ayuda">
                  {`La landing sale de tu plantilla gris de SCION tal cual (mismo diseño, mismas secciones, su archivo de combos, reseñas y preguntas) y tu IA escribe todos sus textos con la investigación de mercado que elijas, como aprendió de SCION. Las fotos del producto y de personas las hace ChatGPT. ${base?.plantilla ? 'La base ya está lista.' : 'La primera vez la app trae SCION de internet y la estudia (unos minutos más).'}`}
                </p>
              </>
            ) : <>
            <label className="ld-grupo">
              <span className="ld-grupo__etiqueta">Tu producto</span>
              <select value={productoId} onChange={(e) => setProductoId(e.target.value)}>
                <option value="">Elige el producto…</option>
                {productos.map((p) => <option key={p.id} value={p.id}>{p.nombre}</option>)}
              </select>
            </label>
            <small className="ld-ayuda">{plantilla === 'amuna' ? 'La estructura de tu landing de AMUNA tal cual: galería, combos, ruta, pasos, comparación, cuidado y preguntas. ChatGPT hace sus 31 imágenes con la medida de cada una. Con tus reseñas reales salen también el testimonio, «Ellas cuentan» (las que tengan foto) y las reseñas con su nota.' : 'La plantilla anterior (CEN): galería, combos, creativos, cómo funciona, cuidado y preguntas.'}</small>
            <div className="ld-precios">
              <span className="ld-grupo__etiqueta">Tus precios en pesos (los combos de la página)</span>
              <div className="ld-precios__campos">
                {[['uno', '1 unidad'], ['dos', '2 unidades'], ['tres', '3 unidades'], ['antes', 'Precio normal (tachado)']].map(([k, t]) => (
                  <label key={k}>
                    <small>{t}</small>
                    <input inputMode="numeric" placeholder={{ uno: '89900', dos: '152900', tres: '199900', antes: '89900' }[k]} value={precios[k]} onChange={(e) => setPrecios((x) => ({ ...x, [k]: e.target.value.replace(/[^\d.]/g, '') }))} />
                  </label>
                ))}
              </div>
              <small className="ld-ayuda">Los de 1, 2 y 3 unidades son obligatorios. El precio normal es opcional: con él se calculan el tachado y el «Ahorras».</small>
            </div>
            <CampoTexto etiqueta="Registro sanitario (opcional)" placeholder="Ej.: RSA-0012345-2024. Sin número, la landing no muestra el sello del registro." value={registro} onChange={(e) => setRegistro(e.target.value)} maxLength={60} />
            <div className="ld-resenas">
              <span className="ld-grupo__etiqueta">Reseñas reales de tus clientas (opcional)</span>
              {resenas.map((r, k) => (
                <div className="ld-resenas__fila" key={k}>
                  <input placeholder="Nombre (ej.: Luz Marina R.)" value={r.nombre} maxLength={60} onChange={(e) => setResenas((l) => l.map((x, i) => (i === k ? { ...x, nombre: e.target.value } : x)))} />
                  <input placeholder="Ciudad" value={r.ciudad} maxLength={40} onChange={(e) => setResenas((l) => l.map((x, i) => (i === k ? { ...x, ciudad: e.target.value } : x)))} />
                  <textarea placeholder="Lo que escribió tu clienta, tal cual" value={r.texto} maxLength={700} rows={2} onChange={(e) => setResenas((l) => l.map((x, i) => (i === k ? { ...x, texto: e.target.value } : x)))} />
                  <Boton variante="fantasma" tamano="chico" onClick={() => setResenas((l) => l.filter((_, i) => i !== k))}>Quitar</Boton>
                  <div className="ld-resenas__extra">
                    <select aria-label="Estrellas" value={r.estrellas || 5} onChange={(e) => cambiarResena(k, { estrellas: Number(e.target.value) })}>
                      {[5, 4, 3, 2, 1].map((n) => <option key={n} value={n}>{'★'.repeat(n)}</option>)}
                    </select>
                    <label className="ld-resenas__foto">
                      {r.vista ? <img src={r.vista} alt="" /> : null}
                      <span>{subiendo === k ? 'Subiendo…' : r.foto ? 'Cambiar foto' : 'Subir su foto (opcional)'}</span>
                      <input type="file" accept="image/png,image/jpeg,image/webp" hidden onChange={(e) => subirFoto(k, e.target.files?.[0])} />
                    </label>
                  </div>
                </div>
              ))}
              {resenas.length < 12 ? (
                <Boton variante="secundario" tamano="chico" onClick={() => setResenas((l) => [...l, { nombre: '', ciudad: '', texto: '', estrellas: 5 }])}>
                  Agregar una reseña real
                </Boton>
              ) : null}
              <details className="ld-pegar">
                <summary>Pegar varias reseñas</summary>
                <textarea rows={4} value={pegadas} onChange={(e) => setPegadas(e.target.value)} placeholder={'Una por línea: Nombre | Ciudad | Estrellas | Texto\nLuz Marina R. | Medellín | 5 | Desde la segunda semana duermo mejor.'} aria-label="Reseñas para pegar" />
                <Boton variante="secundario" tamano="chico" disabled={!resenasPegadas(pegadas).length} onClick={() => { const nuevas = resenasPegadas(pegadas); setResenas((l) => [...l, ...nuevas].slice(0, 12)); setPegadas(''); }}>
                  {`Agregar ${resenasPegadas(pegadas).length || ''} reseñas`}
                </Boton>
              </details>
              {plantilla === 'amuna' ? <small className="ld-ayuda"><strong>{`Para que quede igual a AMUNA: 11 reseñas (5 con foto) y 9 capturas. Llevas ${resenas.filter((r) => r.nombre.trim() && r.texto.trim()).length} reseñas (${resenas.filter((r) => r.foto).length} con foto) y ${capturas.length} capturas.`}</strong></small> : null}
              <small className="ld-ayuda">Salen tal cual en la página. Sin reseñas reales, la landing no lleva reseñas ni opiniones de médicos: inventarlas engaña al comprador y la SIC o Meta lo castigan.</small>
            </div>
            {plantilla === 'amuna' ? (
              <div className="ld-resenas">
                <span className="ld-grupo__etiqueta">Profesional de la salud real (opcional)</span>
                <div className="ld-resenas__fila">
                  <input placeholder="Nombre (ej.: Dra. Laura Gómez)" value={pro.nombre} maxLength={60} onChange={(e) => setPro((x) => ({ ...x, nombre: e.target.value }))} />
                  <input placeholder="Especialidad" value={pro.especialidad} maxLength={60} onChange={(e) => setPro((x) => ({ ...x, especialidad: e.target.value }))} />
                  <label className="ld-resenas__foto">
                    {pro.vista ? <img src={pro.vista} alt="" /> : null}
                    <span>{subiendo === 'pro' ? 'Subiendo…' : pro.foto ? 'Cambiar foto' : 'Subir su foto'}</span>
                    <input type="file" accept="image/png,image/jpeg,image/webp" hidden onChange={(e) => subirPro(e.target.files?.[0])} />
                  </label>
                  <label className="ld-pro__ok">
                    <input type="checkbox" checked={pro.autorizado} onChange={(e) => setPro((x) => ({ ...x, autorizado: e.target.checked }))} />
                    <span>Me autorizó a usar su foto y su nombre en mi tienda</span>
                  </label>
                </div>
                <small className="ld-ayuda">Sale en «Tu rutina merece cuidado» con su nombre. Si no pones uno real, va una imagen ilustrativa de una consulta médica (sin tu producto y sin nombre) con la nota «Imagen ilustrativa. No representa una recomendación médica del producto».</small>
              </div>
            ) : null}
            {plantilla === 'amuna' ? (
              <div className="ld-resenas">
                <span className="ld-grupo__etiqueta">Capturas reales de tus clientas (opcional, hasta 9)</span>
                <div className="ld-capturas">
                  {capturas.map((c, k) => (
                    <button type="button" key={c.id} className="ld-capturas__una" title="Quitar" onClick={() => setCapturas((l) => l.filter((_, i) => i !== k))}>
                      <img src={c.vista} alt={`Captura ${k + 1}`} />
                    </button>
                  ))}
                  {capturas.length < 9 ? (
                    <label className="ld-resenas__foto">
                      <span>{subiendo === 'capturas' ? 'Subiendo…' : 'Subir capturas'}</span>
                      <input type="file" accept="image/png,image/jpeg,image/webp" multiple hidden onChange={(e) => subirCapturas(e.target.files)} />
                    </label>
                  ) : null}
                </div>
                <small className="ld-ayuda">Chats, mensajes o historias que te mandaron tus clientas: salen tal cual en «Experiencias con…», como en AMUNA. Sin capturas, esa parte lleva fotos caseras de tu producto en el día a día (nunca se inventan chats).</small>
              </div>
            ) : null}
            <AreaTexto
              etiqueta="Qué quieres (opcional)"
              placeholder={'Por ejemplo: «enfócala en mujeres de 45 a 60 con sofocos», «tono cercano», «combo 2x1 a 99.900».'}
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              rows={3}
              maxLength={4000}
            />
            <div className="ld-opciones">
              <Boton variante="primario" icono={LayoutTemplate} onClick={crearConEquipo} cargando={ocupado} disabled={!productoId || !precios.uno || !precios.dos || !precios.tres}>
                Crear con el equipo
              </Boton>
            </div>
            <p className="ld-ayuda">
              La landing nace de la plantilla (galería, oferta por combos con pago contra entrega, creativos, reseñas y preguntas) y la arma el equipo con la investigación de mercado de tu producto: Emilio decide la estrategia, Simón entiende qué hace cada sección, título e imagen, Antonia le da la identidad de tu producto (los colores de su empaque; la letra es siempre Inter y el fondo de la página es el mismo de las imágenes), Valeria escribe los textos, Mateo diseña las imágenes (ChatGPT: los creativos con la foto de tu producto y fotos de estilo de vida con mujeres como tu cliente ideal, sin efectos de IA) y Renata revisa que nada esté inventado y después mira la página terminada, sección por sección, contra la base. Usa tu plan de IA: unos 7 trabajos de IA y una imagen por cada foto de la página.
            </p>
            </>}
          </>
        ) : <>
        <CampoTexto etiqueta="Dirección de la landing" placeholder="https://tutienda.com/products/…" value={url} onChange={(e) => setUrl(e.target.value)} maxLength={2000} />
        <label className="ld-grupo">
          <span className="ld-grupo__etiqueta">Para tu producto</span>
          <select value={paraProducto} onChange={(e) => setParaProducto(e.target.value)}>
            <option value="">Ninguno: la copia tal cual</option>
            {productos.map((p) => <option key={p.id} value={p.id}>{p.nombre}</option>)}
          </select>
        </label>
        {paraProducto ? <PreciosOpcionales precios={precios} setPrecios={setPrecios} /> : null}
        <AreaTexto
          etiqueta="Qué quieres (opcional)"
          placeholder={'Vacío: la clona tal cual, funcionando igual que la original.\nO escribe lo que quieres, por ejemplo: «adáptala a mi producto Colágeno Plus», «cambia el precio a 89.900 y el tono a más cercano», «pásala a inglés».'}
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          rows={3}
          maxLength={4000}
        />
        <div className="ld-opciones">
          <div className="ld-grupo">
            <span className="ld-grupo__etiqueta">Analizarla</span>
            <Interruptor activado={paraProducto ? true : analizar} onCambio={setAnalizar} etiqueta={paraProducto ? 'Sí (aprende sus textos para escribir los tuyos)' : analizar ? 'Sí, que la IA explique cómo vende' : 'No'} />
          </div>
          <Boton variante="primario" icono={Copy} onClick={clonar} cargando={ocupado} disabled={!/^https?:\/\/\S+\.\S+/.test(url.trim())}>
            {paraProducto ? 'Clonar para mi producto' : 'Clonar'}
          </Boton>
        </div>
        <p className="ld-ayuda">
          {paraProducto
            ? 'La copia exacta la hace el código (mismo HTML, misma letra, sus scripts y su archivo de datos). Después tu IA aprende cómo están escritos sus textos y los reescribe para tu producto con su ficha y su investigación; ChatGPT hace las fotos del producto y de personas. Al final la app comprueba que la estructura quedó idéntica. También queda guardada en «Con mi plantilla».'
            : prompt.trim()
            ? 'La copia exacta la hace el código; después la IA aplica lo que escribiste (si nombras uno de tus productos, usa su ficha y su investigación, y hace con ChatGPT las imágenes donde se ve el producto, con tu foto). Nada se inventa.'
            : 'La copia exacta la hace el código (sin IA): textos, imágenes, colores y estructura, y todo funciona como en la original (desplegables, pestañas, selectores, variantes). Quita la analítica, los píxeles y los popups de las apps, y deja las imágenes en WebP.'}
        </p>
        </>}
        </>}
      </section>
      : null}
      {/* (2026-11-24) las tiendas a donde se suben: a la vista (se conectan en el menú Shopify) */}
      {conShopify ? <section className="ld-mis-tiendas">
        <span className="ld-grupo__etiqueta">Tus tiendas de Shopify</span>
        {tiendas.length ? tiendas.map((t) => <span key={t.id} className="ld-tienda">{bandera(t.pais)} {t.nombre} <small>{t.cuenta}</small></span>) : <span className="ld-ayuda">Todavía no conectas ninguna. Conéctalas para subir tus landings con vista previa.</span>}
        <Boton variante="secundario" tamano="chico" icono={ShoppingBag} href={enlace.shopify()}>{tiendas.length ? 'Conectar otra tienda' : 'Conectar mis tiendas'}</Boton>
        {tiendas.length ? <Boton variante="secundario" tamano="chico" icono={Eye} href={enlace.trabajosTiendas()}>Cambios en tiendas</Boton> : null}
      </section> : null}
      {proyecto && !landings.length ? (
        <EstadoVacio icono={LayoutTemplate} titulo={datos ? "No encuentro esa landing" : "Cargando landing…"} descripcion={datos ? "Vuelve a tus carpetas para elegir otra." : "Preparando la vista del proyecto."} />
      ) : proyecto ? (
        <div className="ld-lista">
          {landings.map((l) => (
            <Landing key={l.id} l={l} abierta={abierta === l.id} onAbrir={() => setAbierta(abierta === l.id ? null : l.id)} onCambio={recargar} tiendas={tiendas} conShopify={conShopify} />
          ))}
        </div>
      ) : null}
      <p className="ld-ayuda">
        <RefreshCw size={12} aria-hidden="true" /> La velocidad se mide con Lighthouse (lo mismo que PageSpeed) en celular. La primera medición tarda unos minutos más porque baja Lighthouse una sola vez.
      </p>
    </div>
  );
}
