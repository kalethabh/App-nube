// «Logo» de un producto (2026-12-03): se sube en Productos y queda en temp/_productos/<id>/logo.png, donde lo leen los
// entregables de Investigación (va junto al de Kads). Servidor: PUT/GET/DELETE /api/productos/:id/logo.
// Cambiarlo o quitarlo manda el anterior a la papelera (Biblioteca → Papelera), con «Deshacer» en el aviso.
import { useRef, useState } from 'react';
import { ImagePlus, Trash2 } from 'lucide-react';
import { Boton, useAvisos } from '../../componentes/index.js';
import { invalidar, pedirNuevo } from '../../datos/api.js';

const enc = encodeURIComponent;

export function LogoProducto({ id, nombre, logo, alCambiar }) {
  const { aviso } = useAvisos();
  const [ocupado, setOcupado] = useState(false);
  const elegir = useRef(null);
  const listo = async () => {
    invalidar('productos:');
    await alCambiar?.();
  };
  const subir = async (archivo) => {
    if (!archivo) return;
    setOcupado(true);
    try {
      await pedirNuevo(`/api/productos/${enc(id)}/logo`, { metodo: 'PUT', binario: archivo });
      await listo();
      aviso({ tipo: 'ok', titulo: logo ? 'Logo cambiado' : 'Logo guardado', texto: `Sale en los entregables de Investigación de «${nombre}».${logo ? ' El anterior quedó en la papelera.' : ''}` });
    } catch (e) {
      aviso({ tipo: 'error', titulo: 'No pude guardar el logo', texto: e.message });
    } finally {
      setOcupado(false);
    }
  };
  const quitar = async () => {
    setOcupado(true);
    try {
      const r = await pedirNuevo(`/api/productos/${enc(id)}/logo`, { metodo: 'DELETE' });
      await listo();
      aviso({
        tipo: 'ok',
        titulo: 'Logo enviado a la papelera',
        texto: 'Lo puedes devolver desde Biblioteca → Papelera.',
        duracion: 8000,
        accion: r?.papelera
          ? {
              etiqueta: 'Deshacer',
              alHacer: () =>
                pedirNuevo(`/api/papelera/${enc(r.papelera)}/restaurar`, { metodo: 'POST' })
                  .then(listo)
                  .catch((e) => aviso({ tipo: 'error', titulo: 'No pude devolverlo', texto: e.message })),
            }
          : undefined,
      });
    } catch (e) {
      aviso({ tipo: 'error', titulo: 'No pude quitar el logo', texto: e.message });
    } finally {
      setOcupado(false);
    }
  };
  return (
    <div className="pr-logo">
      <span className="pr-logo__vista">{logo ? <img src={logo} alt={`Logo de ${nombre}`} /> : <span className="pr-logo__vacio">Sin logo</span>}</span>
      <span className="pr-logo__textos">
        <strong>Logo</strong>
        <span>Sale junto al de Kads en los entregables de Investigación. Mejor un PNG con fondo transparente.</span>
      </span>
      <input ref={elegir} type="file" hidden accept="image/png,image/jpeg,image/webp" onChange={(e) => (subir(e.target.files?.[0]), (e.target.value = ''))} />
      <span className="pr-logo__botones">
        <Boton variante="secundario" tamano="chico" icono={ImagePlus} cargando={ocupado} onClick={() => elegir.current?.click()}>
          {logo ? 'Cambiar logo' : 'Subir logo'}
        </Boton>
        {logo ? <Boton variante="fantasma" tamano="chico" soloIcono icono={Trash2} etiqueta="Quitar el logo" disabled={ocupado} onClick={quitar} /> : null}
      </span>
    </div>
  );
}
