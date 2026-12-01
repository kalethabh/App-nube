// (2026-12-01) «Con mi plantilla»: subes (o pegas) el HTML de una landing que te gusta, la app lo guarda TAL CUAL y la IA
// aprende cómo están escritos sus textos (la fórmula de cada sección, el estilo, el vocabulario) y sus estrategias. Con
// esa plantilla creas landings para tus productos: el HTML queda idéntico y solo cambian los textos y las fotos del
// producto. Lo aprendido de todas tus plantillas se usa también al adaptar cualquier otra landing.
// Servidor: /api/landings/plantillas y /api/landings/crear-con-plantilla (lib/landings/mis-plantillas.js).
import { useEffect, useState } from 'react';
import { CircleAlert, ExternalLink, FileUp, FolderUp, LayoutTemplate, LoaderCircle, ScanSearch, Sparkles, Trash2 } from 'lucide-react';
import { AreaTexto, Boton, CampoTexto, useAvisos } from '../../componentes/index.js';
import { ir } from '../../datos/rutas.js';
import { pedirNuevo, useDatos } from '../../datos/api.js';
import { fechaRelativa } from '../../datos/formato.js';

const MAX = 3 * 1024 * 1024;
const MAX_ARCHIVO = 15 * 1024 * 1024;
const EXT_OK = /\.(html?|css|js|mjs|json|svg|webp|png|jpe?g|gif|avif|ico|woff2?|ttf|otf|mp4|webm)$/i;

/** Lo que la IA aprendió de una plantilla. */
function Aprendido({ a }) {
  const e = a.estilo || {};
  return (
    <details className="ld-analisis">
      <summary>
        <ScanSearch size={15} aria-hidden="true" /> Lo que aprendió de esta plantilla
      </summary>
      <p className="ld-analisis__resumen">{a.resumen}</p>
      <dl className="ld-analisis__datos">
        {[['angulo', 'Ángulo'], ['gancho', 'Gancho'], ['oferta', 'Oferta'], ['publico', 'A quién le habla']].filter(([k]) => a[k]).map(([k, t]) => (
          <div key={k}><dt>{t}</dt><dd>{a[k]}</dd></div>
        ))}
        {e.tono ? <div><dt>Tono</dt><dd>{e.tono}{e.persona ? ` · ${e.persona}` : ''}</dd></div> : null}
        {e.titulares ? <div><dt>Titulares</dt><dd>{e.titulares}</dd></div> : null}
        {e.frases ? <div><dt>Frases</dt><dd>{e.frases}</dd></div> : null}
      </dl>
      {a.secciones?.some((s) => s.formula) ? (
        <>
          <h4>La fórmula de cada sección</h4>
          <ol className="ld-analisis__secciones">
            {a.secciones.map((s, i) => (
              <li key={i}>
                <strong>{s.titulo || `Sección ${i + 1}`}</strong>
                {s.formula ? ` · ${s.formula}` : ''}
                {s.ejemplo ? <small className="ld-plantilla__ejemplo">«{s.ejemplo}»</small> : null}
              </li>
            ))}
          </ol>
        </>
      ) : null}
      <div className="ld-analisis__listas">
        {[['estrategias', 'Estrategias que reutiliza la app'], ['vocabulario', 'Palabras de venta'], ['fortalezas', 'Lo que mejor hace'], ['debilidades', 'Lo que le falta'], ['ideas', 'Ideas para mejorarla']].map(([k, t]) =>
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

function Plantilla({ p, elegida, onElegir, onCambio }) {
  const { aviso } = useAvisos();
  const ocupada = p.trabajando || p.estado === 'analizando';
  const accion = async (fn, ok) => {
    try {
      await fn();
      if (ok) aviso({ tipo: 'exito', titulo: ok });
      await onCambio();
    } catch (e) {
      aviso({ tipo: 'error', titulo: 'No se pudo', texto: e.message });
    }
  };
  return (
    <article className={`ld-plantilla${elegida ? ' ld-plantilla--elegida' : ''}`}>
      <header className="ld-item__cabeza">
        <div className="ld-item__textos">
          <strong>{p.nombre}</strong>
          <span className="ld-item__meta">
            {p.origen?.tipo === 'landing' ? 'Desde una landing tuya' : p.origen?.tipo === 'carpeta' ? 'Carpeta subida' : 'HTML subido'} · {p.piezas?.textos || 0} textos{p.piezas?.datos?.length ? ` (${p.piezas.textos - (p.piezas.textosHtml || 0)} desde su JavaScript)` : ''} · {p.piezas?.imagenes || 0} imágenes · {fechaRelativa(p.creado)}
          </span>
        </div>
        <span className={`ld-estado ld-estado--${ocupada ? 'trabajando' : p.analisis ? 'lista' : 'sin'}`}>
          {ocupada ? <LoaderCircle size={13} className="girando" aria-hidden="true" /> : null}
          {ocupada ? 'Aprendiendo…' : p.analisis ? 'Aprendida' : 'Sin analizar'}
        </span>
      </header>
      {ocupada && p.progreso?.length ? <p className="ld-ayuda">{p.progreso[p.progreso.length - 1]}</p> : null}
      {p.analisisError && !ocupada ? <p className="ld-ayuda"><CircleAlert size={13} aria-hidden="true" /> {p.analisisError}</p> : null}
      {p.avisos?.length ? (
        <details className="ld-avisos">
          <summary>{p.avisos.length} avisos</summary>
          <ul>{p.avisos.map((a, i) => <li key={i}>{a}</li>)}</ul>
        </details>
      ) : null}
      {p.analisis ? <Aprendido a={p.analisis} /> : null}
      <div className="ld-botones">
        <Boton variante={elegida ? 'primario' : 'secundario'} tamano="chico" icono={LayoutTemplate} disabled={ocupada} onClick={onElegir}>{elegida ? 'Elegida' : 'Usar esta'}</Boton>
        <Boton variante="secundario" tamano="chico" icono={ExternalLink} href={`/landing/plantilla/${p.id}/index.html`} target="_blank">Ver</Boton>
        <Boton variante="fantasma" tamano="chico" icono={ScanSearch} disabled={ocupada} onClick={() => accion(() => pedirNuevo(`/api/landings/plantillas/${p.id}/analizar`, { metodo: 'POST', cuerpo: {} }), 'Analizándola')}>{p.analisis ? 'Aprender otra vez' : 'Analizar'}</Boton>
        <Boton variante="fantasma" tamano="chico" icono={Trash2} disabled={ocupada} onClick={() => accion(() => pedirNuevo(`/api/landings/plantillas/${p.id}`, { metodo: 'DELETE' }), 'Plantilla borrada')}>Borrar</Boton>
      </div>
    </article>
  );
}

/** El formulario «Con mi plantilla»: subir plantillas, elegir una y crear la landing. */
export default function ConMiPlantilla({ productos }) {
  const { aviso } = useAvisos();
  const { datos, recargar } = useDatos('landings:plantillas', () => pedirNuevo('/api/landings/plantillas'), { cadaMs: 3000 });
  const plantillas = datos?.plantillas || [];
  const [elegida, setElegida] = useState('');
  const [nombre, setNombre] = useState('');
  const [pegado, setPegado] = useState('');
  const [subiendo, setSubiendo] = useState(false);
  const [productoId, setProductoId] = useState('');
  const [precios, setPrecios] = useState({ uno: '', dos: '', tres: '', antes: '' });
  const [prompt, setPrompt] = useState('');
  const [ocupado, setOcupado] = useState(false);
  useEffect(() => {
    if (!elegida && plantillas[0]) setElegida(plantillas[0].id);
    if (elegida && datos && !plantillas.some((p) => p.id === elegida)) setElegida(plantillas[0]?.id || '');
  }, [datos]); // eslint-disable-line react-hooks/exhaustive-deps

  const subir = async (contenido, nombreArchivo = '') => {
    if (!contenido) return;
    if (contenido.size > MAX || (typeof contenido === 'string' && new Blob([contenido]).size > MAX)) {
      aviso({ tipo: 'error', titulo: 'Pesa más de 3 MB', texto: 'Quita las imágenes incrustadas (base64) del HTML, o clona la landing por su URL y guárdala como plantilla.' });
      return;
    }
    setSubiendo(true);
    try {
      const binario = new Blob([contenido], { type: 'text/html' }); // (un archivo .html puede venir sin tipo)
      const n = nombre.trim() || nombreArchivo.replace(/\.html?$/i, '') || 'Mi plantilla';
      const p = await pedirNuevo(`/api/landings/plantillas?nombre=${encodeURIComponent(n)}`, { metodo: 'POST', binario });
      setNombre('');
      setPegado('');
      setElegida(p.id);
      aviso({ tipo: 'exito', titulo: 'Plantilla guardada tal cual', texto: 'Tu IA la está analizando para aprender sus textos y estrategias.' });
      await recargar?.();
    } catch (e) {
      aviso({ tipo: 'error', titulo: 'No pude guardar la plantilla', texto: e.message });
    } finally {
      setSubiendo(false);
    }
  };
  // (2026-12-01) la carpeta entera de la landing (su HTML, CSS, scripts, archivo de datos e imágenes), cada archivo en su ruta
  const [avance, setAvance] = useState('');
  const subirCarpeta = async (lista) => {
    const archivos = [...(lista || [])].map((f) => ({ f, ruta: (f.webkitRelativePath || f.name).replace(/\\/g, '/') }));
    const htmls = archivos.filter((x) => /\.html?$/i.test(x.ruta)).sort((a, b) => (/(^|\/)index\.html?$/i.test(b.ruta) - /(^|\/)index\.html?$/i.test(a.ruta)) || a.ruta.split('/').length - b.ruta.split('/').length);
    if (!htmls.length) {
      aviso({ tipo: 'error', titulo: 'No encuentro el HTML', texto: 'La carpeta tiene que traer el index.html de la landing.' });
      return;
    }
    const principal = htmls[0];
    const base = principal.ruta.includes('/') ? principal.ruta.slice(0, principal.ruta.lastIndexOf('/') + 1) : '';
    const resto = archivos.filter((x) => x !== principal && x.ruta.startsWith(base) && EXT_OK.test(x.ruta) && !x.ruta.slice(base.length).split('/').some((y) => y.startsWith('.')) && x.f.size <= MAX_ARCHIVO).slice(0, 399);
    setSubiendo(true);
    try {
      const n = nombre.trim() || base.replace(/\/$/, '').split('/').pop() || 'Mi plantilla';
      const pl = await pedirNuevo(`/api/landings/plantillas?nombre=${encodeURIComponent(n)}&carpeta=1&analizar=no`, { metodo: 'POST', binario: new Blob([principal.f], { type: 'text/html' }) });
      for (const [k, x] of resto.entries()) {
        setAvance(`Subiendo ${k + 1} de ${resto.length}…`);
        await pedirNuevo(`/api/landings/plantillas/${pl.id}/archivos?ruta=${encodeURIComponent(x.ruta.slice(base.length))}`, { metodo: 'PUT', binario: new Blob([x.f], { type: 'application/octet-stream' }) });
      }
      setAvance('');
      await pedirNuevo(`/api/landings/plantillas/${pl.id}/analizar`, { metodo: 'POST', cuerpo: {} });
      setNombre('');
      setElegida(pl.id);
      aviso({ tipo: 'exito', titulo: `Plantilla guardada con ${resto.length + 1} archivos`, texto: 'Tu IA la está analizando para aprender sus textos y estrategias.' });
      await recargar?.();
    } catch (e) {
      aviso({ tipo: 'error', titulo: 'No pude subir la carpeta', texto: e.message });
    } finally {
      setSubiendo(false);
      setAvance('');
    }
  };
  const p = plantillas.find((x) => x.id === elegida);
  const preciosAMedias = ['uno', 'dos', 'tres'].some((k) => precios[k]) && !['uno', 'dos', 'tres'].every((k) => precios[k]);
  const crear = async () => {
    setOcupado(true);
    try {
      const algun = ['uno', 'dos', 'tres'].some((k) => precios[k]);
      const creada = await pedirNuevo('/api/landings/crear-con-plantilla', { metodo: 'POST', cuerpo: { plantillaId: elegida, productoId, prompt: prompt.trim(), precios: algun ? precios : null } });
      setPrompt('');
      ir(`/landings?proyecto=${encodeURIComponent(creada.id)}`);
    } catch (e) {
      aviso({ tipo: 'error', titulo: 'No pude empezar', texto: e.message });
    } finally {
      setOcupado(false);
    }
  };

  return (
    <>
      <div className="ld-grupo">
        <span className="ld-grupo__etiqueta">Agregar una plantilla</span>
        <div className="ld-plantilla__subir">
          <CampoTexto etiqueta="Nombre (opcional)" placeholder="Ej.: Landing ganadora de colágeno" value={nombre} onChange={(e) => setNombre(e.target.value)} maxLength={80} />
          <label className="ld-resenas__foto">
            <FolderUp size={15} aria-hidden="true" />
            <span>{subiendo ? avance || 'Guardando…' : 'Subir la carpeta de la landing'}</span>
            <input type="file" webkitdirectory="" directory="" multiple hidden disabled={subiendo} onChange={(e) => { const l = e.target.files; subirCarpeta(l); e.target.value = ''; }} />
          </label>
          <label className="ld-resenas__foto">
            <FileUp size={15} aria-hidden="true" />
            <span>Solo el .html</span>
            <input type="file" accept=".html,.htm,text/html" hidden disabled={subiendo} onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) subir(f, f.name); }} />
          </label>
        </div>
        <details className="ld-pegar">
          <summary>O pegar el código HTML</summary>
          <textarea rows={5} value={pegado} onChange={(e) => setPegado(e.target.value)} placeholder="<!doctype html><html>…</html>" aria-label="Código HTML de la plantilla" />
          <Boton variante="secundario" tamano="chico" cargando={subiendo} disabled={!pegado.trim()} onClick={() => subir(pegado)}>Guardar como plantilla</Boton>
        </details>
        <small className="ld-ayuda">Se guarda exactamente como lo das. Lo mejor es subir la <strong>carpeta entera</strong> (con su CSS, sus scripts, su archivo de datos y sus imágenes): si la página dibuja su contenido con JavaScript, la IA reescribe también esos textos, precios e imágenes. Si la landing está publicada, también puedes clonarla por su URL y tocar «Guardar como plantilla».</small>
      </div>

      {plantillas.length ? (
        <div className="ld-plantillas">
          {plantillas.map((x) => <Plantilla key={x.id} p={x} elegida={x.id === elegida} onElegir={() => setElegida(x.id)} onCambio={recargar} />)}
        </div>
      ) : (
        <p className="ld-ayuda">Todavía no tienes plantillas. Sube el HTML de una landing que te guste.</p>
      )}

      {plantillas.length ? (
        <>
          <label className="ld-grupo">
            <span className="ld-grupo__etiqueta">Tu producto</span>
            <select value={productoId} onChange={(e) => setProductoId(e.target.value)}>
              <option value="">Elige el producto…</option>
              {productos.map((x) => <option key={x.id} value={x.id}>{x.nombre}</option>)}
            </select>
          </label>
          <div className="ld-precios">
            <span className="ld-grupo__etiqueta">Tus precios en pesos (opcional)</span>
            <div className="ld-precios__campos">
              {[['uno', '1 unidad'], ['dos', '2 unidades'], ['tres', '3 unidades'], ['antes', 'Precio normal (tachado)']].map(([k, t]) => (
                <label key={k}>
                  <small>{t}</small>
                  <input inputMode="numeric" value={precios[k]} onChange={(e) => setPrecios((x) => ({ ...x, [k]: e.target.value.replace(/[^\d.]/g, '') }))} />
                </label>
              ))}
            </div>
            <small className="ld-ayuda">{preciosAMedias ? 'Pon los tres (1, 2 y 3 unidades) o deja los tres vacíos.' : 'Si los pones, la IA los escribe en los textos de precio y ofertas de la plantilla.'}</small>
          </div>
          <AreaTexto etiqueta="Qué quieres (opcional)" placeholder={'Por ejemplo: «enfócala en hombres de 40 a 60», «tono más cercano».'} value={prompt} onChange={(e) => setPrompt(e.target.value)} rows={3} maxLength={4000} />
          <div className="ld-opciones">
            <Boton variante="primario" icono={Sparkles} onClick={crear} cargando={ocupado} disabled={!p || !productoId || preciosAMedias || p.trabajando || p.estado === 'analizando'}>
              Crear con mi plantilla
            </Boton>
          </div>
          <p className="ld-ayuda">
            {p && !p.analisis && !(p.trabajando || p.estado === 'analizando') ? 'Esta plantilla todavía no está analizada: la landing sale igual, pero sin lo aprendido de sus textos. Mejor tocar «Analizar» primero. ' : ''}
            La landing es tu plantilla tal cual (el mismo HTML, su letra y su diseño); tu IA reescribe solo los textos con la fórmula y el estilo de cada uno, la ficha y la investigación de tu producto, y ChatGPT hace las fotos donde se ve el producto o personas. Al final la app comprueba que la estructura quedó idéntica.
          </p>
        </>
      ) : null}
    </>
  );
}
