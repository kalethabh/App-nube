// (2026-12-05, AG-ventas) LANDING CON LA PLANTILLA DEL RETO (eCom Society). Kaleth: «quiero hacerlo tal cuál como lo
// hace la skill», «seguir viendo la previsual y generar las imágenes con gpt». La skill `reto:tienda` en 4 pasos, y tú
// apruebas cada uno: 1 estructura (29 bloques y 3 paquetes con su margen) · 2 copy (con la previsual, fotos en gris) ·
// 3 fotos (primero ves cuántas y su costo; nada se hace sin tu sí) y el prototipo con su previsual · 4 lista.
// Servidor: lib/landings/plantilla-reto.js (rutas /api/landings/reto y /api/landings/:id/reto).
import { useState } from 'react';
import { CircleAlert, Check, ImagePlus, LoaderCircle, Monitor, RotateCcw, Smartphone } from 'lucide-react';
import { AreaTexto, Boton, useAvisos } from '../../componentes/index.js';
import { pedirNuevo, useDatos } from '../../datos/api.js';
import { ir } from '../../datos/rutas.js';

const PASOS = ['Estructura', 'Copy', 'Fotos y prototipo', 'Lista'];
const fmt = (moneda, v) => (v === null || v === undefined ? '—' : moneda === 'COP' ? `$${Math.round(v).toLocaleString('es-CO').replace(/,/g, '.')}` : `$${Number(v).toFixed(2)}`);

/** El formulario de «Crear desde cero › Reto (eCom Society)». */
export function FormularioReto({ productos }) {
  const { aviso } = useAvisos();
  const { datos: info } = useDatos('landings:reto-info', () => pedirNuevo('/api/landings/reto/info'));
  const [productoId, setProductoId] = useState('');
  const [moneda, setMoneda] = useState('USD');
  const [p, setP] = useState({ uno: '', dos: '', tres: '', antes: '' });
  const [c, setC] = useState({ uno: '', dos: '', tres: '' });
  const [pasarela, setPasarela] = useState('4');
  const [fin, setFin] = useState('');
  const [prompt, setPrompt] = useState('');
  const [ocupado, setOcupado] = useState(false);
  if (info && !info.disponible) return <p className="ld-ayuda"><CircleAlert size={13} aria-hidden="true" /> La plantilla del Reto no está en esta instalación.</p>;
  const num = (v) => v.replace(moneda === 'COP' ? /[^\d]/g : /[^\d.]/g, '');
  const crear = async () => {
    setOcupado(true);
    try {
      const costos = ['uno', 'dos', 'tres'].every((k) => c[k]) ? c : null;
      const creada = await pedirNuevo('/api/landings/reto', { metodo: 'POST', cuerpo: { productoId, precios: { moneda, ...p, costos, pasarela: Number(pasarela) || 0 }, fin, prompt: prompt.trim() } });
      ir(`/landings?proyecto=${encodeURIComponent(creada.id)}`);
    } catch (e) {
      aviso({ tipo: 'error', titulo: 'No pude empezar', texto: e.message });
    } finally {
      setOcupado(false);
    }
  };
  const fila = (estado, set, campos, ejemplos) => (
    <div className="ld-precios__campos">
      {campos.map(([k, t]) => (
        <label key={k}>
          <small>{t}</small>
          <input inputMode="decimal" placeholder={ejemplos[moneda][k]} value={estado[k]} onChange={(e) => set((x) => ({ ...x, [k]: num(e.target.value) }))} />
        </label>
      ))}
    </div>
  );
  return (
    <>
      <p className="ld-ayuda">La plantilla fija de la skill del Reto: 29 bloques y un carrusel de 7 piezas, siempre con el mismo diseño. Solo cambian tus textos, colores y fotos. Vas en 4 pasos y apruebas cada uno: la estructura, el copy (ya con la previsual), las fotos (te digo cuántas y su costo antes de hacerlas) y el prototipo.</p>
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
          <button type="button" className={moneda === 'USD' ? 'activo' : ''} aria-pressed={moneda === 'USD'} onClick={() => setMoneda('USD')}>Dólares (USD)</button>
          <button type="button" className={moneda === 'COP' ? 'activo' : ''} aria-pressed={moneda === 'COP'} onClick={() => setMoneda('COP')}>Pesos (COP)</button>
        </div>
        {fila(p, setP, [['uno', 'Compra 1'], ['dos', 'Compra 1 y el 2.º al 50 %'], ['tres', 'Compra 2 y llévate 1'], ['antes', 'Precio normal de 1 (tachado)']], { USD: { uno: '34.99', dos: '52.49', tres: '69.98', antes: '39.99' }, COP: { uno: '89900', dos: '139900', tres: '179900', antes: '99900' } })}
        <span className="ld-grupo__etiqueta">Lo que te cuesta cada paquete puesto en casa del cliente (para el margen)</span>
        {fila(c, setC, [['uno', '1 unidad'], ['dos', '2 unidades'], ['tres', '3 unidades']], { USD: { uno: '9', dos: '16', tres: '22' }, COP: { uno: '28000', dos: '50000', tres: '68000' } })}
        <div className="ld-precios__campos">
          <label><small>Pasarela de pago (%)</small><input inputMode="decimal" value={pasarela} onChange={(e) => setPasarela(e.target.value.replace(/[^\d.]/g, ''))} /></label>
          <label><small>Fin de la oferta (cuenta regresiva)</small><input type="date" value={fin} onChange={(e) => setFin(e.target.value)} /></label>
        </div>
        <small className="ld-ayuda">{`Cada paquete tiene que dejar al menos ${info?.margenMinimo || 60} % de margen, como pide la skill: en el paso 1 te muestro la cuenta. Sin fecha, la oferta termina en 7 días.`}</small>
      </div>
      <AreaTexto etiqueta="Qué quieres (opcional)" placeholder={'Por ejemplo: «le habla a hombres de 50 años», «regalo: pastillero».'} value={prompt} onChange={(e) => setPrompt(e.target.value)} rows={3} maxLength={4000} />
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
        <iframe key={version} title="Previsual de tu landing" src={`/landing/${id}/index.html?v=${encodeURIComponent(version || '')}`} />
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
      <small className="ld-ayuda">Los videos de clientes no se hacen aquí (cobrarían en kie.ai): ese bloque queda escondido.</small>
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
  const moneda = l.precios?.moneda || 'USD';
  return (
    <section className="ld-reto" aria-label="Pasos de la landing del Reto">
      <ol className="ld-reto__pasos">
        {PASOS.map((t, i) => {
          const n = i + 1;
          const estado = n < paso || (n === 4 && l.estado === 'lista') ? 'hecho' : n === paso ? 'ahora' : 'luego';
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
      {r.muestras && paso >= 2 ? (
        <p className="ld-reto__muestra">
          <CircleAlert size={14} aria-hidden="true" /> Las reseñas, el testimonio y el número de clientes son de muestra, como en la skill. Antes de prender anuncios cámbialos por reales o quítalos.
          <Boton variante="fantasma" tamano="chico" disabled={ocupado || trabajando} onClick={() => accion({ accion: 'quitar-muestras' }, 'Quité las de muestra')}>Quitar las de muestra</Boton>
        </p>
      ) : null}

      {confirmar ? <ConfirmarFotos l={l} ocupado={ocupado} alHacer={() => accion({ accion: 'fotos', confirmo: true }, 'Haciendo las fotos')} /> : null}

      {paso >= 2 && !trabajando && l.estado !== 'error' ? <Previsual id={l.id} version={l.actualizado} /> : null}

      {esperando && !confirmar ? (
        <div className="ld-reto__aprobar">
          <AreaTexto etiqueta={paso === 1 ? '¿Cambias algo de la estructura?' : '¿Cambias algo del copy o de la página?'} placeholder={paso === 1 ? 'Por ejemplo: «los regalos: guía y envío gratis».' : 'Por ejemplo: «el título más corto», «otra pregunta sobre el envío».'} value={pedido} onChange={(e) => setPedido(e.target.value)} rows={2} maxLength={3000} />
          <div className="ld-reto__acciones">
            <Boton variante="secundario" tamano="chico" disabled={!pedido.trim()} cargando={ocupado} onClick={() => accion({ accion: 'cambios', pedido }, 'Haciendo tus cambios')}>Pedir estos cambios</Boton>
            <Boton variante="primario" tamano="chico" icono={Check} cargando={ocupado} onClick={() => accion({ accion: 'aprobar' }, paso === 3 ? 'Landing lista' : `Paso ${paso} aprobado`)}>{paso === 1 ? 'Aprobar la estructura' : paso === 2 ? 'Aprobar el copy' : 'Aprobar el prototipo'}</Boton>
          </div>
        </div>
      ) : null}
    </section>
  );
}
