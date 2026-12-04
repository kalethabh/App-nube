// S.E.P › Ajustes (2026-12-04, AG-sep): las cifras del método de Juan Diego (todas editables), tus productos (precio,
// costo, campañas y avatares para el ROI y el escalado horizontal) y el interruptor «Modo anterior» (las reglas del
// 2 de diciembre), apagado. Servidor: GET/POST /api/sep/ajustes (lib/sep-ajustes.js). Todo local, en mis_archivos/sep/.
import { useEffect, useState } from 'react';
import { Plus, RotateCcw, Save, Trash2 } from 'lucide-react';
import { Boton, Esqueleto, Interruptor } from '../../componentes/index.js';
import { pedirNuevo, refrescar, useDatos } from '../../datos/api.js';

/** Un número de los ajustes: `ruta` es 'escalar.sube' o 'diasLectura'. */
function Numero({ a, set, ruta, etiqueta, sufijo, paso = 1, ayuda }) {
  const partes = ruta.split('.');
  const valor = partes.reduce((o, k) => o?.[k], a);
  const cambiar = (v) => {
    const n = { ...a };
    let o = n;
    for (const k of partes.slice(0, -1)) {
      o[k] = { ...o[k] };
      o = o[k];
    }
    o[partes.at(-1)] = v === '' ? '' : Number(v);
    set(n);
  };
  return (
    <label className="sep-campo sep-aj__campo" title={ayuda || ''}>
      <span>{etiqueta}</span>
      <span className="sep-aj__entrada">
        <input type="number" step={paso} value={valor ?? ''} onChange={(e) => cambiar(e.target.value)} />
        {sufijo ? <small>{sufijo}</small> : null}
      </span>
    </label>
  );
}

const lista = (t) => String(t || '').split(',').map((x) => x.trim()).filter(Boolean);

export default function SepAjustes() {
  const { datos, error } = useDatos('sep:ajustes', () => pedirNuevo('/api/sep/ajustes'));
  const [a, setA] = useState(null);
  const [estado, setEstado] = useState('');
  useEffect(() => {
    if (datos?.ajustes) setA(datos.ajustes);
  }, [datos]);
  if (error) return <p className="sep-error" role="alert">{error.message}</p>;
  if (!a) return <Esqueleto alto={420} />;
  const guardar = async (cambios = a) => {
    setEstado('guardando');
    try {
      const r = await pedirNuevo('/api/sep/ajustes', { metodo: 'POST', cuerpo: { cambios } });
      setA(r.ajustes);
      setEstado('guardado');
      refrescar('sep:');
    } catch (e) {
      setEstado(e.message || 'No se guardó');
    }
  };
  const p = (i, campo, valor) => setA({ ...a, productos: a.productos.map((x, k) => (k === i ? { ...x, [campo]: valor } : x)) });
  const setNumero = (i, campo, valor) => setA({ ...a, canales: { ...a.canales, numeros: a.canales.numeros.map((x, k) => (k === i ? { ...x, [campo]: valor } : x)) } });
  const setCanal = (i, campo, valor) => setA({ ...a, canales: { ...a.canales, reglas: a.canales.reglas.map((x, k) => (k === i ? { ...x, [campo]: valor } : x)) } });
  const props = { a, set: setA };
  return (
    <div className="sep-aj pila" style={{ '--hueco': 'var(--e-5)' }}>
      <section className="sep-aj__grupo">
        <h2>Cómo decide el S.E.P</h2>
        <p className="sep-jd__ayuda">Por defecto decide con el método de Juan Diego Libreros (desde el 4 de diciembre). Tus reglas del 2 de diciembre quedan guardadas aquí por si quieres volver.</p>
        <Interruptor
          activado={a.modo === 'anterior'}
          onCambio={(si) => guardar({ ...a, modo: si ? 'anterior' : 'jd' })}
          etiqueta="Modo anterior (reglas del 2 de diciembre)"
          descripcion="Decide con 3, 5 y 14 días, escala duplicando el conjunto (nunca +20 %) y no toca lo nuevo en sus primeros 3 días. Apagado: el método de Juan Diego."
        />
      </section>

      <fieldset className="sep-aj__grupo" disabled={a.modo === 'anterior'}>
        <h2>El método de Juan Diego</h2>
        <h3>Lectura y escalado vertical</h3>
        <div className="sep-aj__fila">
          <Numero {...props} ruta="diasLectura" etiqueta="Días de lectura" sufijo="días" ayuda="Se decide con el promedio de estos días desde el último cambio." />
          <Numero {...props} ruta="escalar.bajoMaximo" etiqueta="Subir si el CPA está" sufijo="% bajo el máximo" />
          <Numero {...props} ruta="escalar.sube" etiqueta="Cuánto subir" sufijo="%" />
          <Numero {...props} ruta="escalar.muyBajo" etiqueta="«Muy por debajo» desde" sufijo="% bajo el máximo" />
          <Numero {...props} ruta="escalar.subeMuyBajo" etiqueta="Subir muy por debajo" sufijo="%" />
          <Numero {...props} ruta="escalar.tramo.USD" etiqueta="Tramo (USD por día)" sufijo="USD" />
          <Numero {...props} ruta="escalar.tramo.COP" etiqueta="Tramo (COP por día)" sufijo="COP" paso={1000} />
          <Numero {...props} ruta="escalar.subeTramoMin" etiqueta="En el tramo, subir desde" sufijo="%" />
          <Numero {...props} ruta="escalar.subeTramoMax" etiqueta="hasta" sufijo="%" />
          <Numero {...props} ruta="escalar.horaDesde" etiqueta="Aplicar desde las" sufijo=":00" />
          <Numero {...props} ruta="escalar.horaHasta" etiqueta="hasta las" sufijo=":00" />
        </div>
        <h3>Cuando empeora, regla del tercio y dos familias</h3>
        <div className="sep-aj__fila">
          <Numero {...props} ruta="empeora.bajar" etiqueta="Bajar presupuesto" sufijo="%" />
          <Numero {...props} ruta="tercio.factor" etiqueta="Tercio: costo por pago iniciado ×" paso={0.5} />
          <Numero {...props} ruta="tercio.factorBarato" etiqueta="× en países baratos" paso={0.5} />
          <label className="sep-campo sep-aj__campo">
            <span>Países baratos</span>
            <input type="text" value={a.tercio.paisesBaratos.join(', ')} onChange={(e) => setA({ ...a, tercio: { ...a.tercio, paisesBaratos: lista(e.target.value) } })} />
          </label>
          <Numero {...props} ruta="familias.ctrMin" etiqueta="CTR mínimo" sufijo="%" paso={0.1} />
          <Numero {...props} ruta="familias.retencionMin" etiqueta="Retención 3 s mínima" sufijo="%" />
          <Numero {...props} ruta="familias.cpcVeces" etiqueta="CPC caro desde" sufijo="× el de la cuenta" paso={0.1} />
        </div>
        <h3>Cost cap, tasa de acierto y seguimiento</h3>
        <div className="sep-aj__fila">
          <Numero {...props} ruta="costCap.diasEstables" etiqueta="Días estables" sufijo="días" />
          <Numero {...props} ruta="costCap.tolerancia" etiqueta="Estable si el CPA varía menos de" sufijo="%" />
          <Numero {...props} ruta="costCap.puja" etiqueta="Puja = CPA promedio +" sufijo="%" />
          <Numero {...props} ruta="acierto.comprasMin" etiqueta="Ganador desde" sufijo="compras en 30 días" />
          <Numero {...props} ruta="acierto.alerta" etiqueta="Alerta de acierto bajo" sufijo="%" />
          <Numero {...props} ruta="seguimiento.tolerancia" etiqueta="El CPA subió de más si pasa" sufijo="%" />
          <Numero {...props} ruta="horizontal.videosPorConjunto" etiqueta="Videos por conjunto nuevo" />
        </div>
        <h3>Estructura por país y canales</h3>
        <div className="sep-aj__fila">
          <label className="sep-campo sep-aj__campo">
            <span>ABO (una campaña por producto)</span>
            <input type="text" value={a.estructura.abo.join(', ')} onChange={(e) => setA({ ...a, estructura: { ...a.estructura, abo: lista(e.target.value) } })} />
          </label>
          <label className="sep-campo sep-aj__campo">
            <span>CBO (muchos productos)</span>
            <input type="text" value={a.estructura.cbo.join(', ')} onChange={(e) => setA({ ...a, estructura: { ...a.estructura, cbo: lista(e.target.value) } })} />
          </label>
          <label className="sep-campo sep-aj__campo sep-aj__campo--ancho">
            <span>Tus columnas en el link a Meta</span>
            <input type="text" placeholder="por ejemplo columns=…" value={a.columnasMeta} onChange={(e) => setA({ ...a, columnasMeta: e.target.value })} />
          </label>
        </div>

        <h3>Canal de cada anuncio (para el ROI)</h3>
        <p className="sep-jd__ayuda">Primero manda el número de WhatsApp al que lleva el anuncio (el de su conjunto en Meta). Si no lleva a ninguno de estos números, se mira el nombre de la campaña, en orden y sin importar mayúsculas.</p>
        {(a.canales.numeros || []).map((r, i) => (
          <div key={`n${i}`} className="sep-aj__canal">
            <label className="sep-campo"><span>Si lleva al WhatsApp</span><input type="tel" value={r.numero} onChange={(e) => setNumero(i, 'numero', e.target.value)} /></label>
            <label className="sep-campo"><span>el canal es</span><input type="text" value={r.canal} onChange={(e) => setNumero(i, 'canal', e.target.value)} /></label>
            <Boton variante="fantasma" tamano="chico" soloIcono icono={Trash2} etiqueta="Quitar este número" onClick={() => setA({ ...a, canales: { ...a.canales, numeros: a.canales.numeros.filter((_, k) => k !== i) } })} />
          </div>
        ))}
        <div>
          <Boton variante="secundario" tamano="chico" icono={Plus} onClick={() => setA({ ...a, canales: { ...a.canales, numeros: [...(a.canales.numeros || []), { numero: '', canal: '' }] } })}>
            Agregar número
          </Boton>
        </div>
        {a.canales.reglas.map((r, i) => (
          <div key={i} className="sep-aj__canal">
            <label className="sep-campo"><span>Si el nombre tiene</span><input type="text" value={r.contiene} onChange={(e) => setCanal(i, 'contiene', e.target.value)} /></label>
            <label className="sep-campo"><span>el canal es</span><input type="text" value={r.canal} onChange={(e) => setCanal(i, 'canal', e.target.value)} /></label>
            <Boton variante="fantasma" tamano="chico" soloIcono icono={Trash2} etiqueta="Quitar esta regla" onClick={() => setA({ ...a, canales: { ...a.canales, reglas: a.canales.reglas.filter((_, k) => k !== i) } })} />
          </div>
        ))}
        <div className="sep-aj__canal">
          <label className="sep-campo"><span>Lo demás va a</span><input type="text" value={a.canales.otro} onChange={(e) => setA({ ...a, canales: { ...a.canales, otro: e.target.value } })} /></label>
          <Boton variante="secundario" tamano="chico" icono={Plus} onClick={() => setA({ ...a, canales: { ...a.canales, reglas: [...a.canales.reglas, { contiene: '', canal: '' }] } })}>
            Agregar regla
          </Boton>
        </div>

        <h3>Tus productos (ROI y escalado horizontal)</h3>
        <p className="sep-jd__ayuda">El precio y el costo (producto + envío) sirven para repartir el presupuesto por ROI. Las campañas se ligan por su número o porque su nombre contiene el del producto. Los avatares son los públicos de la investigación.</p>
        {a.productos.map((x, i) => (
          <div key={x.id} className="sep-aj__producto">
            <label className="sep-campo"><span>Producto</span><input type="text" value={x.nombre} onChange={(e) => p(i, 'nombre', e.target.value)} /></label>
            <label className="sep-campo sep-campo--chico"><span>Precio</span><input type="number" value={x.precio ?? ''} onChange={(e) => p(i, 'precio', e.target.value === '' ? null : Number(e.target.value))} /></label>
            <label className="sep-campo sep-campo--chico"><span>Costo</span><input type="number" value={x.costo ?? ''} onChange={(e) => p(i, 'costo', e.target.value === '' ? null : Number(e.target.value))} /></label>
            <label className="sep-campo"><span>Campañas (números)</span><input type="text" value={x.campanas.join(', ')} onChange={(e) => p(i, 'campanas', lista(e.target.value))} /></label>
            <label className="sep-campo sep-aj__campo--ancho"><span>Avatares</span><input type="text" value={x.avatares.join(', ')} onChange={(e) => p(i, 'avatares', lista(e.target.value))} /></label>
            <label className="sep-campo"><span>Avatares ya usados</span><input type="text" value={x.avataresUsados.join(', ')} onChange={(e) => p(i, 'avataresUsados', lista(e.target.value))} /></label>
            <Boton variante="fantasma" tamano="chico" soloIcono icono={Trash2} etiqueta="Quitar producto" onClick={() => setA({ ...a, productos: a.productos.filter((_, k) => k !== i) })} />
          </div>
        ))}
        <Boton variante="secundario" tamano="chico" icono={Plus} onClick={() => setA({ ...a, productos: [...a.productos, { id: `p${Date.now().toString(36)}`, nombre: '', precio: null, costo: null, campanas: [], avatares: [], avataresUsados: [] }] })}>
          Agregar producto
        </Boton>
      </fieldset>

      <div className="sep-controles">
        <Boton variante="primario" icono={Save} cargando={estado === 'guardando'} onClick={() => guardar()}>Guardar ajustes</Boton>
        <Boton variante="secundario" icono={RotateCcw} onClick={() => setA({ ...datos.porDefecto, productos: a.productos, modo: a.modo })}>Volver a los valores del método</Boton>
        {estado && estado !== 'guardando' ? <span className="sep-fecha">{estado === 'guardado' ? 'Guardado.' : estado}</span> : null}
      </div>
    </div>
  );
}
