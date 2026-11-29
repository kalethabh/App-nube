// Ajustes → Cuentas y accesos (2026-11-28d). El ingreso con Google (o correo) y el panel de Usuarios venían apagados
// y no había cómo verlos: solo se prendían en un servidor. Aquí se prenden en tres pasos, en tu computador o en el
// servidor: (1) la dirección y la clave PÚBLICA del Supabase de Kads, (2) la base preparada con el SQL y (3) Google en
// Supabase. El primer administrador usa Google con su correo reservado; los siguientes solicitan acceso.
// Servidor: lib/cuentas-config.js y rutas/acceso.js (/api/cuentas/*). La clave nunca vuelve al navegador.
import { useEffect, useState } from 'react';
import { Check, Copy, Download, KeyRound, LogOut, Power, RefreshCw, ShieldCheck, Users } from 'lucide-react';
import { Boton, CampoTexto, Insignia, Seccion, useAvisos } from '../../componentes/index.js';
import { pedirNuevo, useDatos } from '../../datos/api.js';
import { useCuenta } from '../../datos/cuenta.js';

function Paso({ n, titulo, estado, children }) {
  return (
    <li className={`cuentas__paso cuentas__paso--${estado}`}>
      <span className="cuentas__n" aria-hidden="true">{estado === 'listo' ? <Check size={15} strokeWidth={3} /> : n}</span>
      <div className="cuentas__cuerpo">
        <div className="cuentas__titulo">
          <h3>{titulo}</h3>
          {estado === 'listo' ? <Insignia estado="listo" tamano="chico" /> : estado === 'falta' ? <Insignia tono="aviso" tamano="chico">Falta</Insignia> : estado === 'opcional' ? <Insignia tono="neutro" tamano="chico">Opcional</Insignia> : null}
        </div>
        {children}
      </div>
    </li>
  );
}

export function Cuentas() {
  const { aviso } = useAvisos();
  const cuenta = useCuenta();
  const { datos: estado, recargar } = useDatos('cuentas-estado', () => pedirNuevo('/api/cuentas/estado'), { cadaMs: 20000 });
  const [url, setUrl] = useState('');
  const [anon, setAnon] = useState('');
  const [correoAdmin, setCorreoAdmin] = useState('');
  useEffect(()=>{if(cuenta?.rol==='owner' && cuenta.correo)setCorreoAdmin(v=>v || cuenta.correo);},[cuenta?.rol,cuenta?.correo]);
  const [prueba, setPrueba] = useState(null);
  const [ocupado, setOcupado] = useState(null);

  const copiar = async (t) => {
    try {
      await navigator.clipboard.writeText(t);
      aviso({ tipo: 'exito', titulo: 'Copiado' });
    } catch {
      /* se copia a mano */
    }
  };
  const probar = async () => {
    setOcupado('probar');
    try {
      const r = await pedirNuevo('/api/cuentas/probar', { metodo: 'POST', cuerpo: { url, anon } });
      setPrueba(r);
      if (!r.ok) aviso({ tipo: 'error', titulo: 'No funcionó', texto: r.motivo });
    } catch (e) {
      aviso({ tipo: 'error', titulo: 'No pude probarlo', texto: e.message });
    } finally {
      setOcupado(null);
    }
  };
  const descargarSql = async () => {
    setOcupado('sql');
    try {
      const r=await fetch('/api/cuentas/sql',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({correoAdmin})});
      if(!r.ok){const d=await r.json();throw new Error(d.error || 'No pude preparar el SQL.');}
      const enlace=URL.createObjectURL(await r.blob()),a=document.createElement('a');a.href=enlace;a.download='kads-accesos.sql';a.click();URL.revokeObjectURL(enlace);
    }catch(e){aviso({tipo:'error',titulo:'No pude preparar el SQL',texto:e.message});}finally{setOcupado(null);}
  };
  const encender = async () => {
    if (!window.confirm('Al prender el ingreso, la app te pide entrar con tu cuenta. El primer administrador debe entrar con Google usando el correo reservado en el SQL. Las demás cuentas solicitan acceso. ¿Prenderlo ahora?')) return;
    setOcupado('encender');
    try {
      await pedirNuevo('/api/cuentas', { metodo: 'PUT', cuerpo: { url, anon } });
      window.location.href = '/entrar?volver=%2F%23%2Fajustes%3Fseccion%3Dcuentas';
    } catch (e) {
      aviso({ tipo: 'error', titulo: 'No lo prendí', texto: e.message });
      setOcupado(null);
    }
  };
  const apagar = async () => {
    if (!window.confirm('¿Apagar el ingreso con cuenta en este computador? La app local vuelve a abrir sin pedir cuenta. Las cuentas y sus permisos quedan guardados en Supabase.')) return;
    setOcupado('apagar');
    try {
      await pedirNuevo('/api/cuentas', { metodo: 'DELETE' });
      window.location.reload();
    } catch (e) {
      aviso({ tipo: 'error', titulo: 'No lo apagué', texto: e.message });
      setOcupado(null);
    }
  };

  if (!estado) return <Seccion id="cuentas" className="ajustes__seccion" titulo="Cuentas y accesos" descripcion="Cargando…" />;

  // lo que se muestra: con el ingreso prendido, lo que hay; si no, lo que dio la prueba
  const activo = estado.activo;
  const datos = activo ? estado : prueba?.ok ? prueba : null;
  const conectado = Boolean(datos);
  const base = datos?.base === true;
  const permisos = datos?.permisos === true;
  const google = datos?.google === true;
  const administradorPreparado=datos?.administradorPreparado===true;

  return (
    <Seccion
      id="cuentas"
      className="ajustes__seccion"
      titulo="Cuentas y accesos"
      descripcion="Que cada persona entre con su cuenta (Google o correo) y tú decidas qué secciones puede usar. Usa el Supabase propio de Kads, aparte de cualquier otra app. Funciona en tu computador y en el servidor."
    >
      <div className="cuentas">
        <div className={`cuentas__estado${activo ? ' cuentas__estado--on' : ''}`}>
          <ShieldCheck size={20} aria-hidden="true" />
          <div>
            <strong>{activo ? 'El ingreso con cuenta está prendido' : 'El ingreso con cuenta está apagado'}</strong>
            <span>
              {activo
                ? cuenta?.correo
                  ? `Entraste como ${cuenta.correo}${cuenta.rol === 'owner' ? ' (administrador)' : ''}.`
                  : 'Cada persona entra con su cuenta.'
                : 'Hoy la app abre sin pedir cuenta. Sigue los pasos para prenderlo.'}
            </span>
          </div>
          {activo ? (
            <div className="cuentas__acciones">
              <Boton variante="primario" tamano="chico" icono={Users} href="#/usuarios">Usuarios</Boton>
              <form method="post" action="/api/acceso/salir">
                <Boton variante="secundario" tamano="chico" icono={LogOut} type="submit">Salir</Boton>
              </form>
            </div>
          ) : null}
        </div>
        {estado.problema ? <p className="cuentas__aviso">{estado.problema}</p> : null}

        <ol className="cuentas__pasos">
          <Paso n={1} titulo="Tu Supabase de Kads" estado={conectado ? 'listo' : 'falta'}>
            {activo ? (
              <p className="cuentas__texto">
                Conectado a <code>{estado.url}</code>
                {estado.origen === 'servidor' ? ' (lo configuró la instalación del servidor).' : '.'}
              </p>
            ) : (
              <>
                <p className="cuentas__texto">
                  En <a href="https://supabase.com/dashboard" target="_blank" rel="noopener noreferrer">supabase.com</a>, abre el proyecto de Kads → <strong>Project Settings → API</strong> y copia la <strong>URL</strong> y la clave <strong>anon public</strong> (la pública; nunca la «service_role»).
                </p>
                <div className="cuentas__campos">
                  <CampoTexto etiqueta="Dirección (Project URL)" placeholder="https://xxxxxxxx.supabase.co" value={url} onChange={(e) => { setUrl(e.target.value); setPrueba(null); }} autoComplete="off" spellCheck={false} />
                  <CampoTexto etiqueta="Clave pública (anon public)" icono={KeyRound} placeholder="eyJhbGciOi…" value={anon} onChange={(e) => { setAnon(e.target.value); setPrueba(null); }} autoComplete="off" spellCheck={false} />
                </div>
                <div className="cuentas__fila">
                  <Boton variante="secundario" tamano="chico" icono={RefreshCw} cargando={ocupado === 'probar'} disabled={!url || !anon} onClick={probar}>
                    {prueba ? 'Probar de nuevo' : 'Probar'}
                  </Boton>
                  {prueba && !prueba.ok ? <span className="cuentas__mal">{prueba.motivo}</span> : null}
                  {prueba?.ok ? <span className="cuentas__bien">Conectó bien.</span> : null}
                </div>
              </>
            )}
          </Paso>

          <Paso n={2} titulo="La base de Kads preparada" estado={!conectado ? 'pendiente' : base && permisos && administradorPreparado ? 'listo' : 'falta'}>
            <p className="cuentas__texto">
              Escribe el correo de Google que tendrá el acceso de administrador. Descarga el SQL y, en Supabase, abre <strong>SQL Editor</strong>, pégalo y pulsa <strong>Run</strong>. Crea los roles y los permisos por sección; se puede correr otra vez sin borrar nada.
              {conectado && base && !permisos ? ' Falta la parte de permisos por sección: vuelve a correrlo.' : ''}
            </p>
            <CampoTexto etiqueta="Correo de Google del administrador" type="email" value={correoAdmin} onChange={e=>setCorreoAdmin(e.target.value)} autoComplete="email" placeholder="tu-cuenta@gmail.com" />
            <p className="cuentas__ayuda">Entrar primero no concede administración. Para crear el primer administrador, Google debe verificar este correo. Si ya existe uno, se conserva.</p>
            <div className="cuentas__fila">
              <Boton variante="secundario" tamano="chico" icono={Download} disabled={!correoAdmin.trim()} cargando={ocupado==='sql'} onClick={descargarSql}>Descargar el SQL</Boton>
              {conectado && !activo ? <Boton variante="fantasma" tamano="chico" icono={RefreshCw} cargando={ocupado === 'probar'} onClick={probar}>Ya lo corrí: revisar</Boton> : null}
              {activo ? <Boton variante="fantasma" tamano="chico" icono={RefreshCw} onClick={() => recargar?.()}>Revisar</Boton> : null}
            </div>
          </Paso>

          <Paso n={3} titulo="Entrar con Google" estado={!conectado ? 'pendiente' : google ? 'listo' : datos?.administradorCreado ? 'opcional' : 'falta'}>
            <p className="cuentas__texto">
              En Supabase → <strong>Authentication → Sign In / Providers → Google</strong>, actívalo con el ID y el secreto de tu cliente OAuth de Google Cloud (se guardan allá, nunca aquí). Después, en <strong>Authentication → URL Configuration</strong>, agrega esta dirección de retorno:
            </p>
            {estado.callback ? (
              <div className="cuentas__fila">
                <input className="conector__url" readOnly value={`${estado.callback}**`} onFocus={(e) => e.target.select()} aria-label="Dirección de retorno para Supabase" />
                <Boton variante="secundario" tamano="chico" icono={Copy} onClick={() => copiar(`${estado.callback}**`)}>Copiar</Boton>
              </div>
            ) : null}
            <p className="cuentas__ayuda">
              Después de crear el primer administrador, también se entra con correo y clave si la cuenta tiene contraseña. {estado.local ? 'En tu computador la dirección es la de la app (127.0.0.1); en el servidor será la suya. ' : ''}
              En Google Cloud, el cliente OAuth es de tipo «Aplicación web» y su URI de redirección es la que muestra el proveedor Google de Supabase (termina en <code>/auth/v1/callback</code>). La guía completa está en la carpeta de la app: <code>deploy/GOOGLE-Y-PERMISOS.md</code>.
            </p>
          </Paso>

          <Paso n={4} titulo={activo ? 'Prendido' : 'Prender el ingreso'} estado={activo ? 'listo' : 'pendiente'}>
            {activo ? (
              <>
                <p className="cuentas__texto">
                  Las cuentas nuevas quedan <strong>pendientes</strong> hasta que las apruebes en <a href="#/usuarios">Usuarios</a>, donde eliges su rol y sus secciones.
                </p>
                {estado.puedeApagar ? (
                  <div className="cuentas__fila">
                    <Boton variante="peligro" tamano="chico" icono={Power} cargando={ocupado === 'apagar'} onClick={apagar}>Apagar el ingreso</Boton>
                  </div>
                ) : null}
              </>
            ) : (
              <>
                <p className="cuentas__texto">
                  Al prenderlo la app te pide entrar. <strong>Solo el correo de Google reservado puede crear el primer administrador; las otras personas quedan pendientes.</strong> En tu computador, si algo falla, la página de entrar trae un botón para apagarlo.
                </p>
                <div className="cuentas__fila">
                  <Boton variante="primario" tamano="chico" icono={Power} cargando={ocupado === 'encender'} disabled={!prueba?.ok || !prueba.base || !prueba.permisos || !prueba.administradorPreparado || (!prueba.administradorCreado && !prueba.google)} onClick={encender}>Prender el ingreso</Boton>
                  {prueba?.ok && prueba.administradorPreparado && !prueba.administradorCreado && !prueba.google ? <span className="cuentas__mal">Activa Google para el primer administrador (paso 3).</span> : null}
                  {prueba?.ok && (!prueba.base || !prueba.permisos || !prueba.administradorPreparado) ? <span className="cuentas__mal">Primero corre el SQL (paso 2).</span> : null}
                </div>
              </>
            )}
          </Paso>
        </ol>
      </div>
    </Seccion>
  );
}
