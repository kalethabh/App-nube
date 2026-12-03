// «Nuevo producto» (2026-12-03, pedido del usuario): crear un producto desde #/productos sin pasar por un anuncio.
// Usa lo que ya existía: POST /api/productos (nombre, tipo, link) y PUT /api/productos/:id/fotos/1 (la foto principal).
// No lanza la ficha de la IA: eso se hace, como siempre, en el paso «Tu producto» de Nuevo anuncio (#/nuevo?producto=<id>).
import { useEffect, useMemo, useRef, useState } from 'react';
import { ImagePlus, Link as LinkIcon, Package, Plus, X } from 'lucide-react';
import { Boton, Campo, CampoTexto, Modal, Selector, useAvisos } from '../../componentes/index.js';
import { apiNuevo, invalidar } from '../../datos/api.js';
import { enlace } from '../../datos/rutas.js';

const TIPOS = [
  { valor: 'fisico', etiqueta: 'Producto físico' },
  { valor: 'digital', etiqueta: 'Producto digital' },
  { valor: 'servicio', etiqueta: 'Servicio' },
];

export function NuevoProducto({ abierto, onCerrar, onCreado }) {
  const { aviso } = useAvisos();
  const [nombre, setNombre] = useState('');
  const [tipo, setTipo] = useState('fisico');
  const [url, setUrl] = useState('');
  const [foto, setFoto] = useState(null);
  const [ocupado, setOcupado] = useState(false);
  const elegir = useRef(null);
  const vista = useMemo(() => (foto ? URL.createObjectURL(foto) : null), [foto]);
  useEffect(() => () => vista && URL.revokeObjectURL(vista), [vista]);
  const limpiar = () => (setNombre(''), setTipo('fisico'), setUrl(''), setFoto(null));
  const cerrar = () => {
    if (ocupado) return;
    limpiar();
    onCerrar();
  };
  const crear = async (e) => {
    e?.preventDefault();
    if (!nombre.trim()) return;
    setOcupado(true);
    try {
      const { id, producto } = await apiNuevo.crearProducto({ nombre, tipo, url: url.trim() || undefined });
      let sinFoto = false;
      if (foto) {
        try {
          await apiNuevo.subirFoto(id, 1, foto);
        } catch (err) {
          sinFoto = err.message;
        }
      }
      invalidar('productos:');
      aviso({
        tipo: sinFoto ? 'aviso' : 'ok',
        titulo: `Producto «${producto?.nombre || nombre.trim()}» creado`,
        texto: sinFoto ? `No pude subir la foto (${sinFoto}). Se la puedes poner al hacerle un anuncio.` : 'Ya puedes hacerle anuncios, carpetas e investigación.',
        duracion: 8000,
        accion: { etiqueta: 'Hacerle un anuncio', alHacer: () => (window.location.hash = enlace.nuevo({ producto: id })) },
      });
      limpiar();
      onCreado?.(id);
    } catch (err) {
      aviso({ tipo: 'error', titulo: 'No pude crearlo', texto: err.message });
    } finally {
      setOcupado(false);
    }
  };
  return (
    <Modal
      abierto={abierto}
      onCerrar={cerrar}
      titulo="Nuevo producto"
      descripcion="Solo el nombre es obligatorio. La ficha con la IA se arma después, al hacerle su primer anuncio."
      icono={Package}
      pie={
        <>
          <Boton variante="secundario" onClick={cerrar} disabled={ocupado}>
            Cancelar
          </Boton>
          <Boton variante="primario" icono={Plus} onClick={crear} cargando={ocupado} disabled={!nombre.trim() || ocupado}>
            Crear producto
          </Boton>
        </>
      }
    >
      <form className="pr-nuevo" onSubmit={crear}>
        <CampoTexto etiqueta="Nombre" placeholder="Por ejemplo, Aguaje" value={nombre} onChange={(e) => setNombre(e.target.value)} maxLength={120} data-autofocus />
        <Selector etiqueta="¿Qué es?" value={tipo} onChange={(e) => setTipo(e.target.value)} opciones={TIPOS} />
        <CampoTexto etiqueta="Link de su página" opcional icono={LinkIcon} placeholder="https://…" value={url} onChange={(e) => setUrl(e.target.value)} inputMode="url" />
        <Campo etiqueta="Foto principal" opcional>
          <input ref={elegir} type="file" hidden accept="image/png,image/jpeg,image/webp" onChange={(e) => (setFoto(e.target.files?.[0] || null), (e.target.value = ''))} />
          {foto ? (
            <span className="pr-nuevo__foto">
              <img src={vista} alt="" />
              <span className="pr-nuevo__foto-nombre" title={foto.name}>{foto.name}</span>
              <Boton variante="fantasma" tamano="chico" soloIcono icono={X} etiqueta="Quitar la foto" onClick={() => setFoto(null)} />
            </span>
          ) : (
            <Boton variante="secundario" tamano="chico" icono={ImagePlus} onClick={() => elegir.current?.click()}>
              Elegir foto
            </Boton>
          )}
        </Campo>
        <button type="submit" hidden />
      </form>
    </Modal>
  );
}
