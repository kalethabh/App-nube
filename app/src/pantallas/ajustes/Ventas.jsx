// Ajustes · Ventas (2026-12-05c, AG-ventas). Lo que usan las landings «Reto · 29 bloques» para el margen y el WhatsApp:
// la comisión de recaudo contraentrega, las devoluciones (o la tasa de entrega real de cada producto, la que muestra
// iComfly), el margen mínimo y el WhatsApp de cada país. Servidor: lib/landings/ajustes-ventas.js (/api/landings/ajustes).
import { useEffect, useState } from 'react';
import { Boton, CampoTexto, Esqueleto, Seccion, Tarjeta, useAvisos } from '../../componentes/index.js';
import { pedirNuevo, useDatos } from '../../datos/api.js';

const PAISES = [['COP', 'Colombia'], ['USD', 'Ecuador'], ['GTQ', 'Guatemala']];
const rejilla = { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 12, marginBottom: 16 };
const solo = (v) => String(v ?? '').replace(/[^\d.,]/g, '').replace(',', '.');

export function Ventas() {
  const { aviso } = useAvisos();
  const { datos, cargando, recargar } = useDatos('landings:ajustes', () => pedirNuevo('/api/landings/ajustes'));
  const { datos: prods } = useDatos('productos:lista-ajustes-ventas', () => pedirNuevo('/api/productos'));
  const [f, setF] = useState(null);
  const [ocupado, setOcupado] = useState(false);
  useEffect(() => {
    if (!datos?.ajustes) return;
    const a = datos.ajustes;
    setF({ recaudo: String(a.recaudo), devoluciones: String(a.devoluciones), margenMinimo: String(a.margenMinimo), whatsapp: { ...a.whatsapp }, entregaReal: Object.fromEntries(Object.entries(a.entregaReal || {}).map(([k, v]) => [k, String(v)])) });
  }, [datos]);
  if (cargando && !f) return <Esqueleto alto={120} />;
  if (!f) return null;
  // un campo por nombre (dos productos con el mismo nombre comparten la tasa)
  const productos = (prods?.productos || []).filter((p, i, t) => String(p.nombre || '').trim() && t.findIndex((x) => String(x.nombre || '').trim().toLowerCase() === String(p.nombre || '').trim().toLowerCase()) === i);
  const guardar = async () => {
    setOcupado(true);
    try {
      await pedirNuevo('/api/landings/ajustes', { metodo: 'POST', cuerpo: { cambios: f } });
      await recargar?.();
      aviso({ tipo: 'exito', titulo: 'Guardado' });
    } catch (e) {
      aviso({ tipo: 'error', titulo: 'No pude guardarlo', texto: e.message });
    } finally {
      setOcupado(false);
    }
  };
  const pon = (k) => (e) => setF((x) => ({ ...x, [k]: solo(e.target.value) }));
  return (
    <Seccion id="ventas" className="ajustes__seccion" titulo="Ventas" descripcion="Lo que usan tus landings para calcular el margen de cada paquete y para el botón de WhatsApp. El margen se calcula sobre lo que de verdad cobras con contraentrega: se restan los pedidos devueltos y la comisión de recaudo.">
      <Tarjeta>
        <div style={rejilla}>
          <CampoTexto etiqueta="Comisión de recaudo contraentrega (%)" ayuda="Lo que te cobra la transportadora por recoger el pago." inputMode="decimal" value={f.recaudo} onChange={pon('recaudo')} />
          <CampoTexto etiqueta="Devoluciones (%)" ayuda="Pedidos que no se entregan. Se usa cuando el producto no tiene su tasa real abajo." inputMode="decimal" value={f.devoluciones} onChange={pon('devoluciones')} />
          <CampoTexto etiqueta="Margen mínimo por paquete (%)" ayuda="Si un paquete deja menos, la landing te avisa." inputMode="decimal" value={f.margenMinimo} onChange={pon('margenMinimo')} />
        </div>
        <strong>WhatsApp de cada país</strong>
        <p style={{ margin: '4px 0 8px', opacity: 0.8 }}>Cada landing toma solo el número del país de su moneda. Al crear una puedes poner otro para esa landing.</p>
        <div style={rejilla}>
          {PAISES.map(([m, pais]) => (
            <CampoTexto key={m} etiqueta={pais} inputMode="tel" placeholder={m === 'COP' ? '573001234567' : m === 'USD' ? '593991234567' : '50231234567'} value={f.whatsapp[m] || ''} onChange={(e) => setF((x) => ({ ...x, whatsapp: { ...x.whatsapp, [m]: e.target.value.replace(/[^\d+ ]/g, '') } }))} />
          ))}
        </div>
        {productos.length ? (
          <>
            <strong>Tasa de entrega real por producto (opcional)</strong>
            <p style={{ margin: '4px 0 8px', opacity: 0.8 }}>Si iComfly ya te muestra qué % de pedidos de un producto se entregan, escríbelo aquí: se usa en vez del % fijo de devoluciones. Vacío = el % fijo.</p>
            <div style={rejilla}>
              {productos.map((p) => {
                const k = String(p.nombre || '').trim().toLowerCase();
                return <CampoTexto key={p.id} etiqueta={`${p.nombre} · entregados (%)`} inputMode="decimal" placeholder={String(100 - (Number(f.devoluciones) || 0))} value={f.entregaReal[k] || ''} onChange={(e) => setF((x) => ({ ...x, entregaReal: { ...x.entregaReal, [k]: solo(e.target.value) } }))} />;
              })}
            </div>
          </>
        ) : null}
        <Boton variante="primario" cargando={ocupado} onClick={guardar}>Guardar</Boton>
      </Tarjeta>
    </Seccion>
  );
}
