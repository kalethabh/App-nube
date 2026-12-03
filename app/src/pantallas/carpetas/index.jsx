// #/carpetas y #/carpetas/<id> — CARPETAS DE PRODUCTO (2026-11-21): tus carpetas (por ejemplo «Aguaje»), cada una con
// «Imágenes» y «Videos». Guardas ahí lo que te gusta desde Anuncios de imagen («Guardar en carpeta» en cada imagen) o
// desde la entrega de un video, subes tus propios archivos y descargas la carpeta entera en un zip.
// Servidor: /api/carpetas (lib/carpetas.js).
import { useRef, useState } from 'react';
import { Check, Download, Film, FolderOpen, FolderPlus, Image as ImageIcon, Pencil, Trash2, Upload, X } from 'lucide-react';
import { Boton, CabeceraPagina, CampoTexto, EstadoVacio, Pestanas, Selector, useAvisos } from '../../componentes/index.js';
import { invalidar, pedirNuevo, useDatos } from '../../datos/api.js';
import { enlace } from '../../datos/rutas.js';
import './carpetas.css';

const tam = (b) => (b >= 1024 * 1024 ? `${(b / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(b / 1024))} KB`);
const url = (id, tipo, nombre) => `/api/carpetas/${encodeURIComponent(id)}/archivo/${tipo}/${encodeURIComponent(nombre)}`;

/** El producto al que se liga una carpeta (el filtro «Carpeta» de Mis anuncios y de Biblioteca lo usa). */
const useProductosDeCarpeta = () => {
  const { datos } = useDatos('productos:lista', () => pedirNuevo('/api/productos'));
  return [{ valor: '', etiqueta: 'Sin producto' }, ...(datos?.productos || []).map((p) => ({ valor: p.id, etiqueta: p.nombre || p.id }))];
};

function NuevaCarpeta({ alCrear }) {
  const { aviso } = useAvisos();
  const productos = useProductosDeCarpeta();
  const [productoId, setProductoId] = useState('');
  const [nombre, setNombre] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const crear = async (e) => {
    e.preventDefault();
    setOcupado(true);
    try {
      const c = await pedirNuevo('/api/carpetas', { metodo: 'POST', cuerpo: { nombre, productoId: productoId || null } });
      setNombre('');
      invalidar('carpetas');
      alCrear?.(c);
    } catch (err) {
      aviso({ tipo: 'error', titulo: 'No pude crearla', texto: err.message });
    } finally {
      setOcupado(false);
    }
  };
  return (
    <form className="cp-nueva" onSubmit={crear}>
      <CampoTexto placeholder="Nombre de la carpeta (por ejemplo, Aguaje)" value={nombre} onChange={(e) => setNombre(e.target.value)} maxLength={60} aria-label="Nombre de la carpeta nueva" />
      <Selector value={productoId} onChange={(e) => setProductoId(e.target.value)} opciones={productos} aria-label="Producto de la carpeta" />
      <Boton variante="primario" icono={FolderPlus} cargando={ocupado} disabled={!nombre.trim()} type="submit">
        Crear carpeta
      </Boton>
    </form>
  );
}

function Lista() {
  const { datos, cargando } = useDatos('carpetas', () => pedirNuevo('/api/carpetas'));
  const carpetas = datos?.carpetas || [];
  return (
    <div className="pagina cp pila" style={{ '--hueco': 'var(--e-5)' }}>
      <CabeceraPagina titulo="Carpetas" descripcion="Junta tus imágenes y videos por producto y descarga la carpeta entera cuando la necesites." />
      <NuevaCarpeta alCrear={(c) => (window.location.hash = enlace.carpeta(c.id))} />
      {!carpetas.length && !cargando ? (
        <EstadoVacio icono={FolderOpen} titulo="Todavía no tienes carpetas" descripcion="Ponle nombre arriba y créala. Después, en cada imagen o video, toca «Guardar en carpeta»." />
      ) : (
        <div className="cp-grilla">
          {carpetas.map((c) => (
            <a key={c.id} className="cp-tarjeta" href={enlace.carpeta(c.id)}>
              <span className="cp-tarjeta__portada">{c.portada ? <img src={url(c.id, 'imagenes', c.portada)} alt="" loading="lazy" /> : <FolderOpen size={34} aria-hidden="true" />}</span>
              <strong>{c.nombre}</strong>
              <span className="cp-tarjeta__cuenta">
                <ImageIcon size={13} aria-hidden="true" /> {c.imagenes} · <Film size={13} aria-hidden="true" /> {c.videos}
              </span>
            </a>
          ))}
        </div>
      )}
    </div>
  );
}

/** El título de la carpeta con «Renombrar»: el nombre cambia en la pantalla; el id y los archivos se quedan donde están. */
function NombreCarpeta({ id, nombre, alCambiar }) {
  const { aviso } = useAvisos();
  const [editando, setEditando] = useState(false);
  const [texto, setTexto] = useState('');
  const [ocupado, setOcupado] = useState(false);
  if (!editando) {
    return (
      <span className="cp-nombre">
        {nombre || '…'}
        {nombre ? <Boton variante="fantasma" tamano="chico" soloIcono icono={Pencil} etiqueta="Renombrar la carpeta" onClick={() => (setTexto(nombre), setEditando(true))} /> : null}
      </span>
    );
  }
  const guardar = async (e) => {
    e.preventDefault();
    if (texto.trim() === nombre) return setEditando(false);
    setOcupado(true);
    try {
      await pedirNuevo(`/api/carpetas/${encodeURIComponent(id)}`, { metodo: 'PUT', cuerpo: { nombre: texto } });
      invalidar('carpetas');
      await alCambiar?.();
      setEditando(false);
      aviso({ tipo: 'ok', titulo: 'Carpeta renombrada', texto: `Ahora se llama «${texto.replace(/\s+/g, ' ').trim()}».` });
    } catch (err) {
      aviso({ tipo: 'error', titulo: 'No pude renombrarla', texto: err.message });
    } finally {
      setOcupado(false);
    }
  };
  return (
    <form className="cp-renombrar" onSubmit={guardar} onKeyDown={(e) => e.key === 'Escape' && setEditando(false)}>
      <CampoTexto value={texto} onChange={(e) => setTexto(e.target.value)} maxLength={60} aria-label="Nombre nuevo de la carpeta" autoFocus />
      <Boton variante="primario" tamano="chico" icono={Check} cargando={ocupado} disabled={!texto.trim()} type="submit">
        Guardar
      </Boton>
      <Boton variante="fantasma" tamano="chico" icono={X} onClick={() => setEditando(false)} disabled={ocupado}>
        Cancelar
      </Boton>
    </form>
  );
}

function Detalle({ id }) {
  const { aviso } = useAvisos();
  const { datos, recargar, error } = useDatos(`carpeta:${id}`, () => pedirNuevo(`/api/carpetas/${encodeURIComponent(id)}`));
  const [tab, setTab] = useState('imagenes');
  const [subiendo, setSubiendo] = useState(0);
  const [encima, setEncima] = useState(false);
  const elegir = useRef(null);
  const productosOpc = useProductosDeCarpeta(); // (antes del «return» del error: los hooks van siempre en el mismo orden)
  if (error) return <div className="pagina"><EstadoVacio tono="error" titulo="No encuentro esa carpeta" descripcion={error.message} acciones={<Boton href={enlace.carpetas()}>Ver tus carpetas</Boton>} /></div>;
  const lista = datos?.[tab] || [];
  const subir = async (archivos) => {
    const l = [...archivos];
    if (!l.length) return;
    setSubiendo(l.length);
    let ok = 0;
    for (const f of l) {
      try {
        await pedirNuevo(`/api/carpetas/${encodeURIComponent(id)}/archivos`, { metodo: 'POST', binario: f, encabezados: { 'x-nombre': encodeURIComponent(f.name) } });
        ok++;
      } catch (e) {
        aviso({ tipo: 'error', titulo: `No pude subir «${f.name}»`, texto: e.message });
      }
      setSubiendo((n) => n - 1);
    }
    if (ok) aviso({ tipo: 'ok', titulo: ok === 1 ? 'Guardado en la carpeta' : `${ok} archivos guardados` });
    invalidar('carpetas');
    await recargar?.();
  };
  // Lo quitado va a la papelera (Biblioteca → Papelera): el aviso ofrece deshacerlo al momento.
  const deshacer = (idPapelera, alVolver) => ({
    etiqueta: 'Deshacer',
    alHacer: () =>
      pedirNuevo(`/api/papelera/${encodeURIComponent(idPapelera)}/restaurar`, { metodo: 'POST' })
        .then(() => {
          invalidar('carpetas');
          invalidar('biblioteca');
          return alVolver?.();
        })
        .catch((e) => aviso({ tipo: 'error', titulo: 'No pude devolverlo', texto: e.message })),
  });
  const ligar = async (productoId) => {
    try {
      await pedirNuevo(`/api/carpetas/${encodeURIComponent(id)}`, { metodo: 'PUT', cuerpo: { productoId: productoId || null } });
      invalidar('carpetas');
      await recargar?.();
      aviso({ tipo: 'ok', titulo: productoId ? 'Carpeta ligada al producto' : 'Carpeta sin producto', texto: productoId ? 'Ahora «Carpeta» filtra Mis anuncios y la Biblioteca por ese producto.' : 'Ya no filtra por producto.' });
    } catch (e) {
      aviso({ tipo: 'error', titulo: 'No pude ligar la carpeta', texto: e.message });
    }
  };
  const quitar = async (nombre) => {
    if (!window.confirm(`¿Quitar «${nombre}» de la carpeta? Va a la papelera (Biblioteca → Papelera) y lo puedes devolver.`)) return;
    try {
      const r = await pedirNuevo(`/api/carpetas/${encodeURIComponent(id)}/archivo/${tab}/${encodeURIComponent(nombre)}`, { metodo: 'DELETE' });
      invalidar('carpetas');
      invalidar('biblioteca');
      await recargar?.();
      if (r?.papelera) aviso({ tipo: 'ok', titulo: 'Enviado a la papelera', texto: `«${nombre}»`, duracion: 8000, accion: deshacer(r.papelera, recargar) });
    } catch (e) {
      aviso({ tipo: 'error', titulo: 'No pude quitarlo', texto: e.message });
    }
  };
  const borrarCarpeta = async () => {
    if (!window.confirm(`¿Borrar la carpeta «${datos?.nombre}» con todo lo que tiene? Va a la papelera (Biblioteca → Papelera) y la puedes devolver. Lo original (tus anuncios y lotes) no se toca.`)) return;
    try {
      const r = await pedirNuevo(`/api/carpetas/${encodeURIComponent(id)}`, { metodo: 'DELETE' });
      invalidar('carpetas');
      invalidar('biblioteca');
      window.location.hash = enlace.carpetas();
      if (r?.papelera) aviso({ tipo: 'ok', titulo: 'Carpeta enviada a la papelera', texto: `«${datos?.nombre}» se puede devolver desde Biblioteca → Papelera.`, duracion: 8000, accion: deshacer(r.papelera) });
    } catch (e) {
      aviso({ tipo: 'error', titulo: 'No pude borrarla', texto: e.message });
    }
  };
  const total = (datos?.imagenes?.length || 0) + (datos?.videos?.length || 0);
  return (
    <div
      className={`pagina cp pila${encima ? ' cp--encima' : ''}`}
      style={{ '--hueco': 'var(--e-5)' }}
      onDragOver={(e) => {
        if (![...e.dataTransfer.types].includes('Files')) return;
        e.preventDefault();
        setEncima(true);
      }}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) setEncima(false);
      }}
      onDrop={(e) => {
        e.preventDefault();
        setEncima(false);
        subir(e.dataTransfer.files);
      }}
    >
      <CabeceraPagina
        titulo={<NombreCarpeta id={id} nombre={datos?.nombre} alCambiar={recargar} />}
        descripcion="Arrastra aquí imágenes o videos, o súbelos con el botón."
        acciones={
          <div className="cp-acciones">
            <input ref={elegir} type="file" multiple hidden accept="image/*,video/*" onChange={(e) => { subir(e.target.files); e.target.value = ''; }} />
            <Selector value={datos?.productoId || ''} onChange={(e) => ligar(e.target.value)} opciones={productosOpc} aria-label="Producto de la carpeta" />
            <Boton variante="secundario" icono={Upload} cargando={subiendo > 0} onClick={() => elegir.current?.click()}>
              Subir archivos
            </Boton>
            <Boton variante="primario" icono={Download} href={total ? `/api/carpetas/${encodeURIComponent(id)}/zip` : undefined} disabled={!total}>
              Descargar carpeta (.zip)
            </Boton>
          </div>
        }
      />
      <Pestanas
        etiqueta="Contenido de la carpeta"
        activa={tab}
        onCambio={setTab}
        items={[
          { id: 'imagenes', etiqueta: `Imágenes (${datos?.imagenes?.length || 0})` },
          { id: 'videos', etiqueta: `Videos (${datos?.videos?.length || 0})` },
        ]}
      />
      {!lista.length ? (
        <EstadoVacio icono={tab === 'imagenes' ? ImageIcon : Film} titulo={tab === 'imagenes' ? 'Sin imágenes todavía' : 'Sin videos todavía'} descripcion={tab === 'imagenes' ? 'En Anuncios de imagen, toca «Guardar en carpeta» en una imagen, o súbelas aquí.' : 'En la entrega de un anuncio, toca «Guardar en carpeta», o súbelos aquí.'} />
      ) : (
        <div className="cp-archivos">
          {lista.map((x) => (
            <figure key={x.nombre} className="cp-archivo">
              <a href={url(id, tab, x.nombre)} target="_blank" rel="noreferrer" className="cp-archivo__vista">
                {tab === 'imagenes' ? <img src={url(id, tab, x.nombre)} alt={x.nombre} loading="lazy" /> : <video src={url(id, tab, x.nombre)} preload="metadata" muted playsInline />}
              </a>
              <figcaption>
                <span className="cp-archivo__nombre" title={x.nombre}>{x.nombre}</span>
                <span className="cp-archivo__meta">{tam(x.bytes)}</span>
                <span className="cp-archivo__botones">
                  <Boton variante="fantasma" tamano="chico" soloIcono icono={Download} etiqueta={`Descargar ${x.nombre}`} href={url(id, tab, x.nombre)} download={x.nombre} />
                  <Boton variante="fantasma" tamano="chico" soloIcono icono={Trash2} etiqueta={`Quitar ${x.nombre}`} onClick={() => quitar(x.nombre)} />
                </span>
              </figcaption>
            </figure>
          ))}
        </div>
      )}
      <div>
        <Boton variante="fantasma" tamano="chico" icono={Trash2} onClick={borrarCarpeta}>
          Borrar la carpeta
        </Boton>
      </div>
    </div>
  );
}

export default function Carpetas({ params }) {
  return params?.id ? <Detalle id={params.id} /> : <Lista />;
}
