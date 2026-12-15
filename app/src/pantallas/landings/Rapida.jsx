// (2026-12-05d, AG-ventas) LANDINGS · LAS DOS PESTAÑAS. Kaleth: «PESTAÑAS: solo dos» (Clonar tal cual · Plantilla
// ganadora). Las dos piden lo mismo: producto y precios de 1, 2 y 3 unidades («Tratamiento completo x3»); clonar pide
// además la URL. (2026-12-06) Ya no piden WhatsApp ni fin de la oferta: el WhatsApp sale de Ajustes › Ventas según el
// país del producto (sin número, la landing sale sin botón y se avisa) y la oferta dura 7 días, que se cambian después
// en la landing hecha (CambiarFin). Sin preguntas en el camino: textos con agentes en paralelo y un revisor, fotos a la
// vez, avance por partes y el tiempo real al final.
// Servidor: POST /api/landings/rapida (lib/landings/index.js crearRapida).
import { useEffect, useState } from 'react';
import { CalendarClock, Check, CircleAlert, Clock, Copy, ExternalLink, LoaderCircle, MessageCircle, Monitor, ShoppingBag, Smartphone, Trophy } from 'lucide-react';
import { Boton, CampoTexto, useAvisos } from '../../componentes/index.js';
import { pedirNuevo, useDatos } from '../../datos/api.js';
import { ir } from '../../datos/rutas.js';

const n = (v) => Number(String(v || '').replace(/[^\d]/g, '')) || 0;
const cop = (v) => `$${Math.round(v).toLocaleString('es-CO').replace(/,/g, '.')}`;
export const duracion = (s) => (s >= 60 ? `${Math.floor(s / 60)} min ${s % 60} s` : `${s} s`);

/** El formulario de las dos pestañas. */
export function FormularioRapido({ productos }) {
  const { aviso } = useAvisos();
  const [tipo, setTipo] = useState('reto');
  const [productoId, setProductoId] = useState('');
  const [url, setUrl] = useState('');
  const [p, setP] = useState({ uno: '', dos: '', tres: '' });
  const [ocupado, setOcupado] = useState(false);
  const { datos: info } = useDatos(`landings:reto-info:${productoId}`, () => pedirNuevo(`/api/landings/reto/info${productoId ? `?productoId=${encodeURIComponent(productoId)}` : ''}`));
  // si en S.E.P › Ajustes está el costo del producto: solo un aviso cuando un paquete queda con poco margen (no frena)
  const costo = info?.costo?.costo || 0;
  const minimo = info?.margenMinimo || 60;
  const bajos = costo
    ? [['1 unidad', p.uno, 1], ['2 unidades', p.dos, 2], ['Tratamiento completo x3', p.tres, 3]].filter(([, precio]) => n(precio)).map(([nombre, precio, u]) => {
        const entrega = 1 - (info?.devoluciones ?? 20) / 100;
        const cobrado = n(precio) * entrega;
        return { nombre, margen: Math.round(((cobrado - (cobrado * (info?.recaudo ?? 3)) / 100 - costo * u * entrega) / cobrado) * 1000) / 10 };
      }).filter((x) => x.margen < minimo)
    : [];
  const sinInvestigacion = productoId && info && info.investigacion === false;
  const listo = productoId && n(p.uno) && n(p.dos) && n(p.tres) && !sinInvestigacion && (tipo === 'reto' || /^https?:\/\/\S+\.\S+/.test(url.trim()));
  const crear = async () => {
    setOcupado(true);
    try {
      const creada = await pedirNuevo('/api/landings/rapida', { metodo: 'POST', cuerpo: { tipo, productoId, url: url.trim(), precios: { uno: n(p.uno), dos: n(p.dos), tres: n(p.tres) } } });
      ir(`/landings?proyecto=${encodeURIComponent(creada.id)}`);
    } catch (e) {
      aviso({ tipo: 'error', titulo: 'No pude empezar', texto: e.message });
    } finally {
      setOcupado(false);
    }
  };
  const precio = (k, t) => (
    <label key={k}>
      <small>{t}</small>
      <input inputMode="numeric" placeholder={{ uno: '89900', dos: '149900', tres: '199900' }[k]} value={p[k]} onChange={(e) => setP((x) => ({ ...x, [k]: e.target.value.replace(/[^\d]/g, '') }))} />
    </label>
  );
  return (
    <>
      <div className="ld-segmento ld-pestanas" role="tablist" aria-label="Cómo hacer la landing">
        <button type="button" role="tab" className={tipo === 'clon' ? 'activo' : ''} aria-selected={tipo === 'clon'} onClick={() => setTipo('clon')}><Copy size={13} aria-hidden="true" /> Clonar tal cual</button>
        <button type="button" role="tab" className={tipo === 'reto' ? 'activo' : ''} aria-selected={tipo === 'reto'} onClick={() => setTipo('reto')}><Trophy size={13} aria-hidden="true" /> Plantilla ganadora</button>
      </div>
      <p className="ld-ayuda">
        {tipo === 'clon'
          ? 'Copia la landing de la dirección con el mismo diseño, estructura y orden, y cambia todos sus textos, precios e imágenes por los de tu producto, con tu WhatsApp de Ajustes › Ventas.'
          : 'La página ganadora del Reto tal cual: 29 bloques y un carrusel de 7 piezas, siempre con el mismo diseño, con los textos, colores y fotos de tu producto.'}
      </p>
      {tipo === 'clon' ? <CampoTexto etiqueta="Dirección de la landing a clonar" placeholder="https://tienda.com/products/…" value={url} onChange={(e) => setUrl(e.target.value)} maxLength={2000} /> : null}
      <label className="ld-grupo">
        <span className="ld-grupo__etiqueta">Producto</span>
        <select value={productoId} onChange={(e) => setProductoId(e.target.value)}>
          <option value="">Elige el producto…</option>
          {productos.map((x) => <option key={x.id} value={x.id}>{x.nombre}</option>)}
        </select>
      </label>
      {sinInvestigacion ? <p className="ld-error"><CircleAlert size={14} aria-hidden="true" /> Este producto no tiene investigación de mercado. Hazla primero en Investigación: sin ella los textos serían inventados.</p> : null}
      <div className="ld-precios">
        <span className="ld-grupo__etiqueta">Precios en pesos</span>
        <div className="ld-precios__campos">
          {precio('uno', '1 unidad')}
          {precio('dos', '2 unidades')}
          {precio('tres', 'Tratamiento completo x3')}
        </div>
        {bajos.length ? <small className="ld-ayuda ld-reto__margen--bajo"><CircleAlert size={12} aria-hidden="true" /> {`Poco margen (menos de ${minimo} %): ${bajos.map((b) => `${b.nombre} ${b.margen} %`).join(' · ')}. Puedes seguir igual.`}</small> : null}
      </div>
      {productoId && info?.whatsappProducto ? <AvisoWhatsapp pais={info.whatsappProducto.pais} numero={info.whatsappProducto.whatsapp} antes /> : null}
      <small className="ld-ayuda"><CalendarClock size={12} aria-hidden="true" /> La oferta dura 7 días desde hoy. Cuando la landing esté lista puedes cambiar la fecha.</small>
      <div className="ld-opciones">
        <Boton variante="primario" icono={tipo === 'clon' ? Copy : Trophy} cargando={ocupado} disabled={!listo} onClick={crear}>{tipo === 'clon' ? 'Clonar para mi producto' : 'Crear con la plantilla ganadora'}</Boton>
      </div>
      <small className="ld-ayuda">Textos con varios agentes a la vez y un revisor al final, con las reglas de la skill copy del Reto. Las imágenes las hace tu ChatGPT (sin costo), todas a la vez, con tu producto de referencia. Al final revisas el prototipo en celular y escritorio; Shopify, solo cuando tú digas.</small>
    </>
  );
}

/** (2026-12-06) De dónde sale el WhatsApp: el de Ajustes › Ventas del país del producto. Sin número no frena: la landing
 *  sale sin botón de WhatsApp y este aviso lleva a Ajustes › Ventas. */
export function AvisoWhatsapp({ pais, numero, antes = false }) {
  if (numero) return <small className="ld-ayuda"><MessageCircle size={12} aria-hidden="true" /> {`WhatsApp de ${pais}: +${numero} (de Ajustes › Ventas).`} <a className="ld-enlace" href="#/ajustes?seccion=ventas">Cambiarlo</a></small>;
  return (
    <p className="ld-reto__muestra" role="note">
      <CircleAlert size={14} aria-hidden="true" />
      <span>{antes ? `No tienes WhatsApp de ${pais} en Ajustes › Ventas: la landing saldrá sin botón de WhatsApp. Puedes crearla igual.` : `Esta landing salió sin botón de WhatsApp: no tenías número de ${pais} en Ajustes › Ventas.`}</span>
      <a className="ld-enlace" href="#/ajustes?seccion=ventas">Ir a Ajustes › Ventas</a>
    </p>
  );
}

/** (2026-12-06) Cambiar la fecha de fin de la oferta de una landing ya hecha (al crearla son 7 días). */
export function CambiarFin({ l, onCambio }) {
  const { aviso } = useAvisos();
  const actual = String((l.modo === 'reto' ? l.reto?.fin : l.rapida?.fin) || '').slice(0, 10);
  const [fecha, setFecha] = useState(actual);
  const [ocupado, setOcupado] = useState(false);
  useEffect(() => setFecha(actual), [actual]);
  const hoy = new Date();
  const minimo = `${hoy.getFullYear()}-${String(hoy.getMonth() + 1).padStart(2, '0')}-${String(hoy.getDate()).padStart(2, '0')}`;
  const enShopify = ['sin-publicar', 'publicado'].includes(l.modo === 'reto' ? l.reto?.shopify?.estado : l.shopify?.estado);
  const guardarFecha = async () => {
    setOcupado(true);
    try {
      await pedirNuevo(`/api/landings/${l.id}/${l.modo === 'reto' ? 'reto' : 'rapida'}`, { metodo: 'POST', cuerpo: { accion: 'fin', fin: fecha } });
      aviso({ tipo: 'exito', titulo: 'Fecha de la oferta cambiada', texto: enShopify ? 'En Shopify sigue la anterior hasta que la subas otra vez.' : undefined });
      await onCambio?.();
    } catch (e) {
      aviso({ tipo: 'error', titulo: 'No se pudo', texto: e.message });
    } finally {
      setOcupado(false);
    }
  };
  return (
    <div className="ld-fin" role="group" aria-label="Fin de la oferta">
      <label>
        <small><CalendarClock size={12} aria-hidden="true" /> La oferta termina el</small>
        <input type="date" min={minimo} value={fecha} onChange={(e) => setFecha(e.target.value)} disabled={ocupado} />
      </label>
      <Boton variante="secundario" tamano="chico" cargando={ocupado} disabled={ocupado || !fecha || fecha === actual || fecha < minimo} onClick={guardarFecha}>Cambiar fecha</Boton>
    </div>
  );
}

/** El avance por partes y el tiempo real. */
/** (2026-12-05e) «Cómo va tu landing»: una línea por paso en palabras simples, el tiempo que lleva y lo que falta, y al
 *  terminar un resumen de 3 líneas. Lo arma el servidor (como-va.js) y lo lee también la coordinadora de la Oficina. */
export function PartesRapida({ l }) {
  const c = l.comoVa;
  const [ahora, setAhora] = useState(() => Date.now());
  useEffect(() => {
    if (!c || c.terminada) return undefined;
    const t = setInterval(() => setAhora(Date.now()), 1000);
    return () => clearInterval(t);
  }, [c?.terminada]);
  if (!c) return null;
  const lleva = c.terminada ? c.segundos : Math.max(c.segundos, Math.round((ahora - Date.parse(c.inicio)) / 1000));
  const falta = Math.max(0, c.estimado - lleva);
  return (
    <section className="ld-comova" aria-label="Cómo va tu landing">
      <header className="ld-comova__cabeza">
        <h3>{c.terminada ? (l.estado === 'error' ? 'Tu landing se detuvo' : 'Tu landing está lista') : 'Cómo va tu landing'}</h3>
        <p className="ld-comova__tiempo" aria-live="off">
          <Clock size={14} aria-hidden="true" />
          {c.terminada ? <span>{`Tardó ${duracion(lleva)}`}</span> : <><span>{`Lleva ${duracion(lleva)}`}</span><span className="ld-comova__falta">{falta >= 60 ? `faltan unos ${Math.round(falta / 60)} min` : falta > 0 ? 'falta menos de 1 min' : 'ya casi'}</span></>}
        </p>
      </header>
      {c.terminada && c.resumen ? (
        <ul className="ld-comova__resumen" aria-live="polite">
          {c.resumen.map((t, k) => <li key={k}>{t}</li>)}
        </ul>
      ) : null}
      <ol className="ld-comova__pasos" aria-live="polite">
        {c.lineas.map((x) => (
          <li key={x.id} data-estado={x.estado}>
            <span className="ld-comova__icono" aria-hidden="true">{x.estado === 'trabajando' ? <LoaderCircle size={14} className="girando" /> : x.estado === 'lista' ? <Check size={14} /> : x.estado === 'error' ? <CircleAlert size={14} /> : <span className="ld-comova__punto" />}</span>
            <span className="ld-comova__texto">{x.texto}</span>
            <span className="sr-only">{{ lista: '(listo)', trabajando: '(en curso)', error: '(no salió)', espera: '(en espera)' }[x.estado]}</span>
          </li>
        ))}
      </ol>
    </section>
  );
}

/** El prototipo en celular y en escritorio. */
export function PrevisualDoble({ id, version }) {
  const [vista, setVista] = useState('celular');
  return (
    <div className="ld-reto__previsual">
      <div className="ld-segmento" role="group" aria-label="Vista">
        <button type="button" className={vista === 'celular' ? 'activo' : ''} aria-pressed={vista === 'celular'} onClick={() => setVista('celular')}><Smartphone size={13} aria-hidden="true" /> Celular</button>
        <button type="button" className={vista === 'escritorio' ? 'activo' : ''} aria-pressed={vista === 'escritorio'} onClick={() => setVista('escritorio')}><Monitor size={13} aria-hidden="true" /> Escritorio</button>
      </div>
      <div className={vista === 'celular' ? 'ld-celular' : 'ld-reto__escritorio'}>
        <iframe key={version} sandbox="allow-scripts allow-forms allow-popups allow-popups-to-escape-sandbox" title="Prototipo de tu landing" src={`/landing/${id}/index.html?v=${encodeURIComponent(version || '')}`} />
      </div>
    </div>
  );
}

/** Shopify de una landing clonada: producto con 3 paquetes y la página en un tema nuevo sin publicar; publicar con «publícalo». */
export function ShopifyClon({ l, onCambio }) {
  const { aviso } = useAvisos();
  const s = l.shopify || {};
  const { datos } = useDatos('shopify:tiendas', () => pedirNuevo('/api/shopify/tiendas'));
  const tiendas = (datos?.tiendas || []).filter((t) => t.tipo === 'completo');
  const [tiendaId, setTiendaId] = useState('');
  const [seguro, setSeguro] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  const elegida = tiendaId || s.tienda?.id || tiendas[0]?.id || '';
  const accion = async (cuerpo, ok) => {
    setOcupado(true);
    try {
      await pedirNuevo(`/api/landings/${l.id}/rapida`, { metodo: 'POST', cuerpo });
      aviso({ tipo: 'exito', titulo: ok });
      await onCambio?.();
    } catch (e) {
      aviso({ tipo: 'error', titulo: 'No se pudo', texto: e.message });
    } finally {
      setOcupado(false);
    }
  };
  return (
    <div className="ld-reto__shopify" role="group" aria-label="Shopify">
      <strong><ShoppingBag size={14} aria-hidden="true" /> Shopify, cuando tú digas</strong>
      {s.estado === 'subiendo' ? <p className="ld-ayuda"><LoaderCircle size={13} className="girando" aria-hidden="true" /> Subiendo a Shopify…</p> : null}
      {s.estado === 'error' ? <p className="ld-error"><CircleAlert size={14} aria-hidden="true" /> {s.error}</p> : null}
      {s.estado === 'sin-publicar' || s.estado === 'publicado' ? (
        <>
          <p className="ld-ayuda">{s.estado === 'publicado' ? `Publicado en «${s.tienda?.nombre}».` : `En «${s.tienda?.nombre}» quedó el tema «${s.tema?.nombre}» SIN publicar, y el producto con sus 3 paquetes (sin colecciones ni menú).`}</p>
          <div className="ld-reto__acciones">
            <a className="ld-enlace" href={s.vista} target="_blank" rel="noreferrer"><ExternalLink size={13} aria-hidden="true" /> Vista previa</a>
            {s.producto?.admin ? <a className="ld-enlace" href={s.producto.admin} target="_blank" rel="noreferrer"><ExternalLink size={13} aria-hidden="true" /> El producto en Shopify</a> : null}
          </div>
        </>
      ) : null}
      {s.estado !== 'publicado' ? (
        tiendas.length ? (
          <div className="ld-reto__acciones">
            <select aria-label="Tienda" value={elegida} onChange={(e) => setTiendaId(e.target.value)} disabled={ocupado}>
              {tiendas.map((t) => <option key={t.id} value={t.id}>{t.nombre}</option>)}
            </select>
            <Boton variante={s.estado === 'sin-publicar' ? 'secundario' : 'primario'} tamano="chico" icono={ShoppingBag} cargando={ocupado} disabled={ocupado || !elegida || s.estado === 'subiendo'} onClick={() => accion({ accion: 'shopify', tiendaId: elegida }, 'Subiendo a Shopify')}>{s.estado === 'sin-publicar' ? 'Subirla otra vez (otro tema sin publicar)' : 'Subir a Shopify sin publicar'}</Boton>
          </div>
        ) : <p className="ld-ayuda">Conecta una tienda con acceso completo en Shopify (menú Shopify) para crear el producto y el tema.</p>
      ) : null}
      {s.estado === 'sin-publicar' ? (
        <div className="ld-reto__publicar">
          <label><input type="checkbox" checked={seguro} onChange={(e) => setSeguro(e.target.checked)} /> Revisé la vista previa: este tema reemplaza al que tiene mi tienda hoy.</label>
          <Boton variante="primario" tamano="chico" disabled={!seguro || ocupado} onClick={() => accion({ accion: 'publicar', confirmo: true }, 'Publicado')}>Publícalo</Boton>
        </div>
      ) : null}
    </div>
  );
}
