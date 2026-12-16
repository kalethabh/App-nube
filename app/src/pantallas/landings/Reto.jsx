// (2026-12-05, AG-ventas) LANDING CON LA PLANTILLA DEL RETO (eCom Society). Kaleth: «quiero hacerlo tal cuál como lo
// hace la skill», «seguir viendo la previsual y generar las imágenes con gpt». La skill `reto:tienda` en 4 pasos, y tú
// apruebas cada uno: 1 estructura (29 bloques y 3 paquetes con su margen) · 2 copy (con la previsual, fotos en gris) ·
// 3 fotos (primero ves cuántas y su costo; nada se hace sin tu sí) y el prototipo con su previsual · 4 lista.
// Servidor: lib/landings/plantilla-reto.js (rutas /api/landings/reto y /api/landings/:id/reto).
// (2026-12-05b) «Reto · 29 bloques», la base por defecto: pesos colombianos (o USD Ecuador, GTQ Guatemala), los paquetes
// 1 unidad · 2 unidades · «Tratamiento completo x3» destacado con el margen de tus costos, contraentrega y WhatsApp,
// 2 opciones en los títulos importantes y el paso 4: Shopify en un tema sin publicar (publicar solo con tu sí).
import { useEffect, useState } from 'react';
import { CircleAlert, Check, ExternalLink, ImagePlus, LoaderCircle, Monitor, RotateCcw, ShoppingBag, Smartphone } from 'lucide-react';
import { AreaTexto, Boton, useAvisos } from '../../componentes/index.js';
import { pedirNuevo, useDatos } from '../../datos/api.js';
import { MENSAJE_FUNCION_SIN_ABRIR, abiertaEnNube, useCuenta } from '../../datos/cuenta.js';
import { ir } from '../../datos/rutas.js';
import { AvisoWhatsapp, CambiarFin, PartesRapida } from './Rapida.jsx';

const PASOS = ['Estructura', 'Copy', 'Fotos y prototipo', 'Shopify'];
const MONEDAS = [['COP', 'Pesos (Colombia)'], ['USD', 'Dólares (Ecuador)'], ['GTQ', 'Quetzales (Guatemala)']];
const fmt = (moneda, v) => (v === null || v === undefined ? '—' : moneda === 'COP' ? `$${Math.round(v).toLocaleString('es-CO').replace(/,/g, '.')}` : `${moneda === 'GTQ' ? 'Q' : '$'}${Number(v).toFixed(2)}`);
const n = (v) => Number(String(v || '').replace(/[^\d.]/g, '')) || 0;

/** El formulario de «Crear desde cero › Reto · 29 bloques». */
export function FormularioReto({ productos }) {
  const { aviso } = useAvisos();
  const [productoId, setProductoId] = useState('');
  const { datos: info } = useDatos(`landings:reto-info:${productoId}`, () => pedirNuevo(`/api/landings/reto/info${productoId ? `?productoId=${encodeURIComponent(productoId)}` : ''}`));
  const [moneda, setMoneda] = useState('COP');
  const [p, setP] = useState({ uno: '', dos: '', tres: '', antes: '' });
  const [c, setC] = useState({ costoUnidad: '', envio: '', recaudo: '', devoluciones: '' });
  const [whatsapp, setWhatsapp] = useState('');
  const [fin, setFin] = useState('');
  const [prompt, setPrompt] = useState('');
  const [ocupado, setOcupado] = useState(false);
  // el costo de S.E.P › Ajustes › productos (si el producto está ahí), editable
  useEffect(() => {
    if (info?.costo?.costo && !c.costoUnidad) setC((x) => ({ ...x, costoUnidad: String(info.costo.costo) }));
  }, [info?.costo?.costo]); // eslint-disable-line react-hooks/exhaustive-deps
  // (2026-12-05c) recaudo y devoluciones (o la entrega real del producto) de Ajustes › Ventas, editables aquí
  useEffect(() => {
    if (!info) return;
    setC((x) => ({ ...x, recaudo: x.recaudo === '' ? String(info.recaudo ?? 3) : x.recaudo, devoluciones: String(info.devoluciones ?? 20) }));
  }, [info?.recaudo, info?.devoluciones]); // eslint-disable-line react-hooks/exhaustive-deps
  const whatsappPais = info?.whatsapp?.[moneda] || '';
  if (info && !info.disponible) return <p className="ld-ayuda"><CircleAlert size={13} aria-hidden="true" /> La plantilla del Reto no está en esta instalación.</p>;
  const num = (v) => v.replace(moneda === 'COP' ? /[^\d]/g : /[^\d.]/g, '');
  const minimo = info?.margenMinimo || 60;
  const margenes = [1, 2, 3].map((u, i) => {
    const precio = n([p.uno, p.dos, p.tres][i]);
    if (!precio || !n(c.costoUnidad)) return null;
    // sobre lo que de verdad se cobra: el producto devuelto vuelve; el envío se paga en todos los pedidos
    const entrega = 1 - n(c.devoluciones) / 100;
    const cobrado = precio * entrega;
    if (cobrado <= 0) return null;
    return Math.round(((cobrado - (cobrado * n(c.recaudo)) / 100 - n(c.costoUnidad) * u * entrega - n(c.envio)) / cobrado) * 1000) / 10;
  });
  const crear = async () => {
    setOcupado(true);
    try {
      const creada = await pedirNuevo('/api/landings/reto', { metodo: 'POST', cuerpo: { productoId, precios: { moneda, ...p, ...c, recaudo: n(c.recaudo), devoluciones: n(c.devoluciones), whatsapp: whatsapp || whatsappPais }, fin, prompt: prompt.trim() } });
      ir(`/landings?proyecto=${encodeURIComponent(creada.id)}`);
    } catch (e) {
      aviso({ tipo: 'error', titulo: 'No pude empezar', texto: e.message });
    } finally {
      setOcupado(false);
    }
  };
  const campo = (estado, set, k, t, ej, extra = null) => (
    <label key={k}>
      <small>{t}</small>
      <input inputMode="decimal" placeholder={ej} value={estado[k]} onChange={(e) => set((x) => ({ ...x, [k]: num(e.target.value) }))} />
      {extra}
    </label>
  );
  const ej = { COP: ['89900', '149900', '199900', '99900', '25000', '12000'], USD: ['29.99', '49.99', '64.99', '34.99', '7', '4'], GTQ: ['229', '389', '499', '269', '55', '35'] }[moneda];
  const margen = (i) => (margenes[i] === null ? null : <small className={margenes[i] >= minimo ? 'ld-reto__margen' : 'ld-reto__margen ld-reto__margen--bajo'}>{`Margen ${margenes[i]} %${margenes[i] >= minimo ? '' : ' · no da'}`}</small>);
  return (
    <>
      <p className="ld-ayuda">La página exacta de la skill del Reto: 29 bloques y un carrusel de 7 piezas, siempre con el mismo diseño. Solo cambian tus textos, colores y fotos. Vas en 4 pasos y apruebas cada uno: la estructura, el copy (ya con la previsual), las fotos y el prototipo (te digo cuántas fotos y su costo antes de hacerlas) y Shopify (en un tema sin publicar).</p>
      <label className="ld-grupo">
        <span className="ld-grupo__etiqueta">Producto</span>
        <select value={productoId} onChange={(e) => setProductoId(e.target.value)}>
          <option value="">Elige el producto…</option>
          {productos.map((x) => <option key={x.id} value={x.id}>{x.nombre}</option>)}
        </select>
      </label>
      <div className="ld-precios">
        <span className="ld-grupo__etiqueta">Los 3 paquetes</span>
        <div className="ld-segmento" role="group" aria-label="Moneda">
          {MONEDAS.map(([m, t]) => <button key={m} type="button" className={moneda === m ? 'activo' : ''} aria-pressed={moneda === m} onClick={() => setMoneda(m)}>{t}</button>)}
        </div>
        <div className="ld-precios__campos">
          {campo(p, setP, 'uno', '1 unidad', ej[0], margen(0))}
          {campo(p, setP, 'dos', '2 unidades', ej[1], margen(1))}
          {campo(p, setP, 'tres', 'Tratamiento completo x3 (el destacado)', ej[2], margen(2))}
          {campo(p, setP, 'antes', 'Precio normal de 1 (tachado)', ej[3])}
        </div>
        <span className="ld-grupo__etiqueta">Tus costos (para el margen)</span>
        <div className="ld-precios__campos">
          {campo(c, setC, 'costoUnidad', 'Costo de 1 unidad', ej[4])}
          {campo(c, setC, 'envio', 'Envío por pedido', ej[5])}
          {campo(c, setC, 'recaudo', 'Comisión de recaudo contraentrega (%)', '3')}
          {campo(c, setC, 'devoluciones', info?.fuenteDevoluciones === 'real' ? 'Devoluciones (%) · de tu entrega real' : 'Devoluciones (%)', '20')}
        </div>
        {info?.costo?.costo ? <small className="ld-ayuda">{`El costo de 1 unidad sale de S.E.P › Ajustes › productos («${info.costo.nombre}»). Cámbialo aquí si hace falta.`}</small> : null}
        <small className="ld-ayuda">{`El margen se calcula sobre lo que de verdad cobras: se restan los pedidos devueltos y la comisión de recaudo. El producto devuelto vuelve a tu bodega; el envío se paga en todos los pedidos. Cada paquete tiene que dejar al menos ${minimo} % de margen: si alguno no da, te aviso aquí y en el paso 1. Los valores de siempre se cambian en Ajustes › Ventas.`}</small>
        <div className="ld-precios__campos">
          <label><small>{whatsappPais ? 'WhatsApp de la página (vacío = el de Ajustes › Ventas)' : 'WhatsApp de la página (con el código del país)'}</small><input inputMode="tel" placeholder={whatsappPais || '573001234567'} value={whatsapp} onChange={(e) => setWhatsapp(e.target.value.replace(/[^\d+ ]/g, ''))} /></label>
          <label><small>Fin de la oferta (cuenta regresiva)</small><input type="date" value={fin} onChange={(e) => setFin(e.target.value)} /></label>
        </div>
        <small className="ld-ayuda">Pago contraentrega: la página lo dice y lleva el botón de WhatsApp además del de compra. Sin fecha, la oferta termina en 7 días.</small>
      </div>
      <AreaTexto etiqueta="Qué quieres (opcional)" placeholder={'Por ejemplo: «le habla a mujeres de 45 años», «regalo: guía de uso».'} value={prompt} onChange={(e) => setPrompt(e.target.value)} rows={3} maxLength={4000} />
      <div className="ld-opciones">
        <Boton variante="primario" cargando={ocupado} disabled={!productoId || !p.uno || !p.dos || !p.tres} onClick={crear}>Empezar: paso 1, la estructura</Boton>
      </div>
    </>
  );
}

function Previsual({ id, version }) {
  const [vista, setVista] = useState('celular');
  return (
    <div className="ld-reto__previsual">
      <div className="ld-segmento" role="group" aria-label="Vista">
        <button type="button" className={vista === 'celular' ? 'activo' : ''} aria-pressed={vista === 'celular'} onClick={() => setVista('celular')}><Smartphone size={13} aria-hidden="true" /> Celular</button>
        <button type="button" className={vista === 'escritorio' ? 'activo' : ''} aria-pressed={vista === 'escritorio'} onClick={() => setVista('escritorio')}><Monitor size={13} aria-hidden="true" /> Escritorio</button>
      </div>
      <div className={vista === 'celular' ? 'ld-celular' : 'ld-reto__escritorio'}>
        <iframe key={version} sandbox="allow-scripts allow-forms allow-popups allow-popups-to-escape-sandbox" title="Previsual de tu landing" src={`/landing/${id}/index.html?v=${encodeURIComponent(version || '')}`} />
      </div>
    </div>
  );
}

function ConfirmarFotos({ l, alHacer, ocupado }) {
  const { datos: costo, error } = useDatos(`landings:reto-costo:${l.id}:${l.actualizado}`, () => pedirNuevo(`/api/landings/${l.id}/reto/costo`));
  if (error) return <p className="ld-error"><CircleAlert size={14} aria-hidden="true" /> {error.message}</p>;
  if (!costo) return <p className="ld-ayuda"><LoaderCircle size={13} className="girando" aria-hidden="true" /> Calculo cuántas fotos faltan…</p>;
  return (
    <div className="ld-reto__costo" role="group" aria-label="Confirmar las fotos">
      <strong>{`${costo.total} foto${costo.total === 1 ? '' : 's'} con ${costo.motor}`}</strong>
      <dl>
        <div><dt>Costo</dt><dd>{costo.costo === 0 ? `$0 · ${costo.costoTexto}` : costo.costoTexto}</dd></div>
        <div><dt>Tiempo</dt><dd>{`unos ${costo.minutos} min`}</dd></div>
        <div><dt>Referencia</dt><dd>La foto de tu producto, en todas. El logo y el frasco sin fondo salen de tu producto.</dd></div>
      </dl>
      {costo.sinLogo ? <small className="ld-ayuda">Tu producto no tiene logo en Productos: incluyo uno con el nombre de la marca (o súbelo antes).</small> : null}
      {!costo.listo ? <p className="ld-error"><CircleAlert size={14} aria-hidden="true" /> {costo.mensaje}</p> : null}
      <small className="ld-ayuda">Los 3 videos de clientes de muestra salen gratis de sus fotos (un video corto sin voz). Después, Renata revisa cada foto contra la de tu producto y rehace una vez las que no sirvan.</small>
      <Boton variante="primario" tamano="chico" icono={ImagePlus} cargando={ocupado} disabled={!costo.listo || !costo.total} onClick={alHacer}>{`Sí, hacer las ${costo.total} fotos`}</Boton>
    </div>
  );
}

/** Los pasos de una landing del Reto, dentro de su tarjeta. */
export function PasosReto({ l, onCambio }) {
  const { aviso } = useAvisos();
  const [pedido, setPedido] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const r = l.reto || {};
  const paso = r.paso || 1;
  const trabajando = l.trabajando || l.estado === 'trabajando';
  const esperando = l.estado === 'esperando' && !trabajando;
  const confirmar = esperando && (r.estado === 'confirmar' || (paso === 3 && (r.fotos?.faltan || 0) > 0));
  const accion = async (cuerpo, ok) => {
    setOcupado(true);
    try {
      await pedirNuevo(`/api/landings/${l.id}/reto`, { metodo: 'POST', cuerpo });
      if (ok) aviso({ tipo: 'exito', titulo: ok });
      setPedido('');
      await onCambio?.();
    } catch (e) {
      aviso({ tipo: 'error', titulo: 'No se pudo', texto: e.message });
    } finally {
      setOcupado(false);
    }
  };
  const moneda = l.precios?.moneda || 'COP';
  const revisar = (l.imagenesEstado || []).filter((x) => x.estado === 'revisar');
  // (2026-12-05d) la «Plantilla ganadora» de una vez: el avance por partes y una sola revisión al final
  if (l.rapida || r.rapida) {
    return (
      <section className="ld-reto" aria-label="La landing con la plantilla ganadora">
        <PartesRapida l={l} />
        {l.estado === 'error' ? <div className="ld-reto__acciones"><Boton variante="secundario" tamano="chico" icono={RotateCcw} cargando={ocupado} onClick={() => accion({ accion: 'reintentar' })}>Reintentar</Boton></div> : null}
        {revisar.length ? <ul className="ld-reto__avisos">{revisar.map((x) => <li key={x.id}>{`${x.id}: ${x.error || 'revísala'}`}</li>)}</ul> : null}
        {r.muestras && l.estado === 'lista' ? (
          <p className="ld-reto__muestra">
            <CircleAlert size={14} aria-hidden="true" /> Las reseñas, los videos de clientes y el número de clientes son de muestra: en el prototipo salen marcados y a Shopify no suben. Antes de prender anuncios cámbialos por reales o quítalos.
            <Boton variante="fantasma" tamano="chico" disabled={ocupado || trabajando} onClick={() => accion({ accion: 'quitar-muestras' }, 'Quité las de muestra')}>Quitar las de muestra</Boton>
          </p>
        ) : null}
        {l.estado === 'lista' && l.whatsappInfo && !l.whatsappInfo.numero ? <AvisoWhatsapp pais={l.whatsappInfo.pais} /> : null}
        {l.estado === 'lista' && !trabajando ? <CambiarFin l={l} onCambio={onCambio} /> : null}
        {l.estado === 'lista' || (l.estado !== 'error' && !trabajando && paso >= 4) ? <Previsual id={l.id} version={l.actualizado} /> : null}
        {paso === 4 && !trabajando ? <PasoShopify l={l} ocupado={ocupado || trabajando} accion={accion} rapida /> : null}
      </section>
    );
  }
  return (
    <section className="ld-reto" aria-label="Pasos de la landing del Reto">
      <ol className="ld-reto__pasos">
        {PASOS.map((t, i) => {
          const n = i + 1;
          const estado = n < paso || (n === 4 && r.shopify?.estado === 'publicado') ? 'hecho' : n === paso ? 'ahora' : 'luego';
          return <li key={t} data-estado={estado}><span>{estado === 'hecho' ? <Check size={12} aria-hidden="true" /> : n}</span>{t}</li>;
        })}
      </ol>

      {l.estado === 'error' ? (
        <div className="ld-reto__acciones">
          <Boton variante="secundario" tamano="chico" icono={RotateCcw} cargando={ocupado} onClick={() => accion({ accion: 'reintentar' })}>Reintentar este paso</Boton>
        </div>
      ) : null}

      {r.estructura && paso === 1 ? (
        <div className="ld-reto__bloque">
          <p className="ld-reto__resumen">{r.estructura.resumen}</p>
          <table className="ld-reto__paquetes">
            <thead><tr><th>Paquete</th><th>Precio</th><th>Antes</th><th>Te cuesta</th><th>Margen</th></tr></thead>
            <tbody>
              {(r.paquetes || []).map((q) => (
                <tr key={q.nombre} data-ok={q.ok === null ? 'sin' : String(q.ok)}>
                  <td>{q.nombre}</td><td>{fmt(moneda, q.precio)}</td><td>{q.antes ? fmt(moneda, q.antes) : '—'}</td><td>{q.costo === null ? '—' : fmt(moneda, q.costo)}</td>
                  <td>{q.margen === null ? 'Sin costo' : `${q.margen} %${q.ok ? '' : ' · bajo'}`}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {(r.paquetes || []).some((q) => q.ok === false) ? <p className="ld-ayuda"><CircleAlert size={13} aria-hidden="true" /> Un paquete deja menos de 60 % de margen: súbele el precio o cambia esa oferta (crea la landing otra vez con otros precios).</p> : null}
          {(r.paquetes || []).every((q) => q.ok === null) ? <p className="ld-ayuda">Sin el costo de cada paquete no puedo revisar el margen.</p> : null}
          <ol className="ld-reto__bloques">
            {r.estructura.bloques.map((b) => <li key={b.n}><strong>{b.bloque}</strong><span>{b.que_va}</span></li>)}
          </ol>
          {r.estructura.avisos?.length ? <ul className="ld-reto__avisos">{r.estructura.avisos.map((a) => <li key={a}>{a}</li>)}</ul> : null}
        </div>
      ) : null}

      {paso >= 2 && r.copy ? <p className="ld-reto__resumen">{r.copy.resumen}</p> : null}
      {paso >= 2 && paso <= 3 && r.copy?.titulos?.length ? (
        <div className="ld-reto__titulos" role="group" aria-label="Los titulares importantes">
          <span className="ld-grupo__etiqueta">Los titulares importantes: 2 opciones (la marcada es la recomendada)</span>
          {r.copy.titulos.map((t) => (
            <div key={t.ruta} className="ld-reto__titulo">
              {t.opciones.map((o, i) => (
                <button key={o} type="button" className={t.elegida === i ? 'activo' : ''} aria-pressed={t.elegida === i} disabled={ocupado || trabajando || !esperando} onClick={() => t.elegida !== i && accion({ accion: 'elegir', ruta: t.ruta, opcion: i }, 'Cambié el título')}>
                  {o}{t.recomendada === i ? <small> · recomendada</small> : null}
                </button>
              ))}
              {t.porque ? <small className="ld-ayuda">{t.porque}</small> : null}
            </div>
          ))}
        </div>
      ) : null}
      {revisar.length ? <ul className="ld-reto__avisos">{revisar.map((x) => <li key={x.id}>{`${x.id}: ${x.error || 'revísala'}`}</li>)}</ul> : null}
      {r.muestras && paso >= 2 ? (
        <p className="ld-reto__muestra">
          <CircleAlert size={14} aria-hidden="true" /> Las reseñas, los videos de clientes y el número de clientes son de muestra: en la previsual salen marcados y a Shopify no suben. Antes de prender anuncios cámbialos por reales o quítalos.
          <Boton variante="fantasma" tamano="chico" disabled={ocupado || trabajando} onClick={() => accion({ accion: 'quitar-muestras' }, 'Quité las de muestra')}>Quitar las de muestra</Boton>
        </p>
      ) : null}

      {confirmar ? <ConfirmarFotos l={l} ocupado={ocupado} alHacer={() => accion({ accion: 'fotos', confirmo: true }, 'Haciendo las fotos')} /> : null}

      {paso >= 2 && !trabajando && l.estado !== 'error' ? <Previsual id={l.id} version={l.actualizado} /> : null}

      {paso === 4 ? <PasoShopify l={l} ocupado={ocupado || trabajando} accion={accion} /> : null}

      {esperando && !confirmar ? (
        <div className="ld-reto__aprobar">
          <AreaTexto etiqueta={paso === 1 ? '¿Cambias algo de la estructura?' : '¿Cambias algo del copy o de la página?'} placeholder={paso === 1 ? 'Por ejemplo: «los regalos: guía y envío gratis».' : 'Por ejemplo: «el título más corto», «otra pregunta sobre el envío».'} value={pedido} onChange={(e) => setPedido(e.target.value)} rows={2} maxLength={3000} />
          <div className="ld-reto__acciones">
            <Boton variante="secundario" tamano="chico" disabled={!pedido.trim()} cargando={ocupado} onClick={() => accion({ accion: 'cambios', pedido }, 'Haciendo tus cambios')}>Pedir estos cambios</Boton>
            <Boton variante="primario" tamano="chico" icono={Check} cargando={ocupado} onClick={() => accion({ accion: 'aprobar' }, paso === 3 ? 'Prototipo aprobado' : `Paso ${paso} aprobado`)}>{paso === 1 ? 'Aprobar la estructura' : paso === 2 ? 'Aprobar el copy' : 'Aprobar el prototipo'}</Boton>
          </div>
        </div>
      ) : null}
    </section>
  );
}

/** Paso 4: Shopify. El producto con sus 3 paquetes y la página en un tema NUEVO sin publicar; publicar solo con tu sí. */
function PasoShopify({ l, ocupado, accion, rapida = false }) {
  const s = l.reto?.shopify || {};
  // (NUBE-012) en la nube, publicar en Shopify espera a su etapa: se dice antes de tocar nada. En la Mac, siempre está.
  const puede = abiertaEnNube(useCuenta(), 'publicar-shopify');
  const { datos } = useDatos(puede ? 'shopify:tiendas' : null, () => pedirNuevo('/api/shopify/tiendas'));
  const tiendas = (datos?.tiendas || []).filter((t) => t.tipo === 'completo');
  const [tiendaId, setTiendaId] = useState('');
  const [seguro, setSeguro] = useState(false);
  const elegida = tiendaId || s.tienda?.id || tiendas[0]?.id || '';
  return (
    <div className="ld-reto__shopify" role="group" aria-label="Shopify">
      <strong><ShoppingBag size={14} aria-hidden="true" /> {rapida ? (puede ? 'Shopify, cuando tú digas' : 'Publicar en Shopify') : 'Paso 4 · tu página en Shopify'}</strong>
      {s.estado === 'subiendo' ? <p className="ld-ayuda"><LoaderCircle size={13} className="girando" aria-hidden="true" /> Subiendo a Shopify…</p> : null}
      {s.estado === 'error' ? <p className="ld-error"><CircleAlert size={14} aria-hidden="true" /> {s.error}</p> : null}
      {s.estado === 'sin-publicar' || s.estado === 'publicado' ? (
        <>
          <p className="ld-ayuda">{s.estado === 'publicado' ? `Publicado en «${s.tienda?.nombre}».` : `En «${s.tienda?.nombre}» quedó el tema «${s.tema?.nombre}» SIN publicar, y el producto con sus 3 paquetes. Revísalo en el celular: que se vea igual al prototipo, que las tarjetas cambien el precio y que el botón lleve al pago con el paquete elegido.`}</p>
          <div className="ld-reto__acciones">
            <a className="ld-enlace" href={s.vista} target="_blank" rel="noreferrer"><ExternalLink size={13} aria-hidden="true" /> Vista previa del producto</a>
            {s.producto?.admin ? <a className="ld-enlace" href={s.producto.admin} target="_blank" rel="noreferrer"><ExternalLink size={13} aria-hidden="true" /> El producto en Shopify</a> : null}
          </div>
          {s.aviso ? <p className="ld-ayuda"><CircleAlert size={13} aria-hidden="true" /> {s.aviso}</p> : null}
        </>
      ) : null}
      {!puede ? <p className="ld-ayuda">{MENSAJE_FUNCION_SIN_ABRIR}</p> : null}
      {puede && s.estado !== 'publicado' ? (
        tiendas.length ? (
          <div className="ld-reto__acciones">
            <select aria-label="Tienda" value={elegida} onChange={(e) => setTiendaId(e.target.value)} disabled={ocupado}>
              {tiendas.map((t) => <option key={t.id} value={t.id}>{t.nombre}</option>)}
            </select>
            <Boton variante={s.estado === 'sin-publicar' ? 'secundario' : 'primario'} tamano="chico" icono={ShoppingBag} cargando={ocupado && s.estado === 'subiendo'} disabled={ocupado || !elegida} onClick={() => accion({ accion: 'shopify', tiendaId: elegida }, 'Subiendo a Shopify')}>{s.estado === 'sin-publicar' ? 'Subirla otra vez (otro tema sin publicar)' : 'Subir a Shopify sin publicar'}</Boton>
          </div>
        ) : <p className="ld-ayuda">Conecta una tienda con acceso completo en Shopify (menú Shopify) para crear el producto y el tema.</p>
      ) : null}
      {puede && s.estado === 'sin-publicar' ? (
        <div className="ld-reto__publicar">
          <label><input type="checkbox" checked={seguro} onChange={(e) => setSeguro(e.target.checked)} /> Revisé la vista previa: este tema reemplaza al que tiene mi tienda hoy.</label>
          <Boton variante="primario" tamano="chico" disabled={!seguro || ocupado} onClick={() => accion({ accion: 'publicar', confirmo: true }, 'Publicado')}>{rapida ? 'Publícalo' : 'Publicar en mi tienda'}</Boton>
        </div>
      ) : null}
    </div>
  );
}
