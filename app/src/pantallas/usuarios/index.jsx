// Usuarios (#/usuarios, 2026-11-28d): el panel del administrador, ahora dentro de la app y con su diseño (antes era una
// página suelta del servidor). Cada cuenta con su estado, su rol y las secciones que puede usar; aprobar, rechazar y
// guardar. Solo el administrador (rol owner) la ve. Usa GET /api/acceso/usuarios y PUT /api/acceso/usuarios/:id
// (lib/acceso.js, que revisa además la base con funciones que exigen ser administrador).
import { useEffect, useMemo, useState } from 'react';
import { Check, Download, Search, Settings, ShieldCheck, Trash2, UserCheck, UserX } from 'lucide-react';
import { Boton, CabeceraPagina, EstadoVacio, Insignia, useAvisos } from '../../componentes/index.js';
import { pedirNuevo, refrescar, useDatos } from '../../datos/api.js';
import { entornoDe, esSoloDuenoEnNube, etapaDeSeccion, useCuenta, SECCIONES } from '../../datos/cuenta.js';
import { fechaRelativa } from '../../datos/formato.js';
import './usuarios.css';

const ROLES = [
  { id: 'socio', nombre: 'Socio' },
  { id: 'empleado', nombre: 'Empleado' },
  { id: 'pendiente', nombre: 'Pendiente' },
  { id: 'rechazado', nombre: 'Rechazado' },
];
const CON_ACCESO = new Set(['socio', 'empleado']);

function InsigniaRol({ rol }) {
  if (rol === 'owner') return <Insignia tono="acento" icono={ShieldCheck} tamano="chico">Administrador</Insignia>;
  if (rol === 'pendiente') return <Insignia estado="te-necesita" tamano="chico" texto="Pendiente" />;
  if (rol === 'rechazado') return <Insignia tono="error" icono={UserX} tamano="chico">Rechazado</Insignia>;
  return <Insignia estado="listo" tamano="chico" texto={rol === 'socio' ? 'Socio' : 'Empleado'} />;
}

/**
 * En la nube, lo que todavía no puede usar el equipo aunque lo marques (NUBE-012 y NUBE-014): «Etapa 3» si la sección no ha
 * llegado a su etapa y «Solo tú» si usa la IA de textos con tu sesión. En la Mac no sale ninguna marca.
 */
function MarcaNube({ id, entorno }) {
  if (!entorno.nube) return null;
  const etapa = etapaDeSeccion(id);
  const marcas = [etapa > entorno.etapa ? `Etapa ${etapa}` : null, esSoloDuenoEnNube(id) ? 'Solo tú' : null].filter(Boolean);
  if (!marcas.length) return null;
  return (
    <Insignia tono="neutro" tamano="chico" sinIcono>
      {marcas.join(' · ')}
    </Insignia>
  );
}

function Persona({ u, entorno, permisosPreparados, alGuardar, alQuitar = null }) {
  const [rol, setRol] = useState(u.rol);
  const [secciones, setSecciones] = useState(() => new Set(u.secciones || []));
  const [guardando, setGuardando] = useState(false);
  useEffect(() => {
    setRol(u.rol);
    setSecciones(new Set(u.secciones || []));
  }, [u.rol, (u.secciones || []).join(',')]);
  const cambio = rol !== u.rol || [...secciones].sort().join(',') !== [...(u.secciones || [])].sort().join(',');
  const alternar = (id) =>
    setSecciones((s) => {
      const n = new Set(s);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });
  const guardar = async (rolFinal = rol, secs = secciones) => {
    setGuardando(true);
    try {
      await alGuardar(u, rolFinal, [...secs]);
    } finally {
      setGuardando(false);
    }
  };
  if (u.rol === 'owner') {
    return (
      <li className="us-persona us-persona--admin">
        <div className="us-persona__cabeza">
          <span className="us-persona__inicial" aria-hidden="true">{(u.nombre || u.correo || '?').slice(0, 1).toUpperCase()}</span>
          <div className="us-persona__quien">
            <strong>{u.nombre || u.correo}</strong>
            <span>{u.correo}</span>
          </div>
          <InsigniaRol rol="owner" />
        </div>
        <p className="us-persona__nota">Tiene acceso a todo, incluidos Ajustes, claves, conexiones y este panel.</p>
      </li>
    );
  }
  const conAcceso = CON_ACCESO.has(rol);
  return (
    <li className={`us-persona us-persona--${u.rol}`}>
      <div className="us-persona__cabeza">
        <span className="us-persona__inicial" aria-hidden="true">{(u.nombre || u.correo || '?').slice(0, 1).toUpperCase()}</span>
        <div className="us-persona__quien">
          <strong>{u.nombre || u.correo}</strong>
          <span>
            {u.correo}
            {u.creado ? ` · se registró ${fechaRelativa(u.creado)}` : ''}
          </span>
        </div>
        <InsigniaRol rol={u.rol} />
      </div>
      {u.rol === 'pendiente' ? (
        <div className="us-persona__rapido">
          <span>{rol === 'pendiente' ? 'Pidió entrar a Kads.' : 'Elige sus secciones y pulsa «Guardar acceso».'}</span>
          <Boton variante="primario" tamano="chico" icono={UserCheck} disabled={guardando || rol !== 'pendiente'} onClick={() => setRol('empleado')}>Aprobar</Boton>
          <Boton variante="secundario" tamano="chico" icono={UserX} disabled={guardando} onClick={() => guardar('rechazado', new Set())}>Rechazar</Boton>
        </div>
      ) : null}
      <div className="us-persona__rol">
        <label htmlFor={`rol-${u.id}`}>Rol</label>
        <select id={`rol-${u.id}`} className="campo__select" value={rol} onChange={(e) => setRol(e.target.value)}>
          {ROLES.map((r) => (
            <option key={r.id} value={r.id}>{r.nombre}</option>
          ))}
        </select>
      </div>
      {conAcceso ? (
        <fieldset className="us-secciones" disabled={!permisosPreparados}>
          <legend>
            Secciones que puede usar <small>{secciones.size} de {SECCIONES.length}</small>
          </legend>
          <div className="us-secciones__todas">
            <button type="button" onClick={() => setSecciones(new Set(SECCIONES.map((s) => s.id)))}>Todas</button>
            <button type="button" onClick={() => setSecciones(new Set())}>Ninguna</button>
          </div>
          <div className="us-secciones__lista">
            {SECCIONES.map((s) => (
              <label key={s.id} className={`us-seccion${secciones.has(s.id) ? ' us-seccion--si' : ''}`}>
                <input type="checkbox" checked={secciones.has(s.id)} onChange={() => alternar(s.id)} />
                <span style={{ flex: 1 }}>{s.nombre}</span>
                <MarcaNube id={s.id} entorno={entorno} />
              </label>
            ))}
          </div>
          {!permisosPreparados ? <p className="us-persona__nota">Para elegir secciones falta preparar la base (arriba).</p> : null}
        </fieldset>
      ) : (
        <p className="us-persona__nota">{rol === 'rechazado' ? 'No puede entrar a Kads.' : 'Mientras esté pendiente no ve nada de la app.'}</p>
      )}
      <div className="us-persona__pie">
        {cambio && conAcceso && secciones.size === 0 && permisosPreparados ? <span className="us-persona__ojo">Sin secciones solo verá un aviso.</span> : null}
        {alQuitar ? (
          <Boton variante="fantasma" tamano="chico" icono={Trash2} disabled={guardando} onClick={() => alQuitar(u)}>
            Quitar
          </Boton>
        ) : null}
        <Boton variante={cambio ? 'primario' : 'secundario'} tamano="chico" icono={Check} disabled={!cambio} cargando={guardando} onClick={() => guardar()}>
          Guardar acceso
        </Boton>
      </div>
    </li>
  );
}

export default function Usuarios() {
  const cuenta = useCuenta();
  const { aviso } = useAvisos();
  const activo = cuenta?.activo === true;
  const entorno = entornoDe(cuenta);
  const { datos, error, recargar } = useDatos(`usuarios-lista-${activo ? 1 : 0}`, () => (activo ? pedirNuevo('/api/acceso/usuarios') : Promise.resolve(null)), { cadaMs: 30000 });
  const [filtro, setFiltro] = useState('');
  // al abrir, el contador de pendientes del menú se pone al día con la lista
  useEffect(() => {
    if (activo) refrescar('usuarios-lista');
  }, [activo]);
  const lista = useMemo(() => {
    const t = filtro.trim().toLowerCase();
    return (datos?.usuarios || []).filter((u) => !t || `${u.nombre} ${u.correo}`.toLowerCase().includes(t));
  }, [datos, filtro]);
  const pendientes = (datos?.usuarios || []).filter((u) => u.rol === 'pendiente').length;

  const guardar = async (u, rol, secciones) => {
    try {
      const r = await pedirNuevo(`/api/acceso/usuarios/${encodeURIComponent(u.id)}`, { metodo: 'PUT', cuerpo: { rol, ...(datos?.permisosPreparados === false ? {} : { secciones }) } });
      const correo = r?.correo ? (r.correo.ok ? ' Le llegó un correo.' : ` (El correo no salió: ${r.correo.error})`) : '';
      aviso({ tipo: 'exito', titulo: 'Acceso guardado', texto: `${u.nombre || u.correo} lo ve en unos segundos, sin hacer nada.${correo}` });
      refrescar('usuarios-lista'); // esta pantalla y el contador del menú
    } catch (e) {
      aviso({ tipo: 'error', titulo: 'No se guardó', texto: e.message });
    }
  };

  const local = datos?.modo === 'local';
  const quitar = async (u) => {
    if (!window.confirm(`¿Quitar a ${u.nombre || u.correo}? Se cierra su sesión. Si vuelve a entrar, queda pendiente otra vez.`)) return;
    try {
      await pedirNuevo(`/api/acceso/usuarios/${encodeURIComponent(u.id)}`, { metodo: 'DELETE' });
      aviso({ tipo: 'exito', titulo: 'Quitada', texto: `${u.nombre || u.correo} ya no puede entrar.` });
      refrescar('usuarios-lista');
    } catch (e) {
      aviso({ tipo: 'error', titulo: 'No se quitó', texto: e.message });
    }
  };

  return (
    <div className="pagina usuarios">
      <CabeceraPagina sobretitulo="Tu cuenta" titulo="Usuarios" descripcion="Aprueba a cada persona y marca las secciones que puede usar. Quien pide acceso queda pendiente hasta que lo apruebes (te llega un correo y un aviso en el chat); al aprobarlo, le llega un correo y su pantalla entra sola. Ajustes, claves, conexiones y este panel son solo tuyos." />
      {!activo ? (
        <EstadoVacio
          icono={ShieldCheck}
          titulo="El ingreso con cuenta está apagado"
          descripcion="Préndelo en Ajustes › Cuentas y accesos: conectas tu Gmail para los avisos y escribes tu correo de administrador. Después aquí apruebas a cada persona."
          acciones={<Boton variante="primario" icono={Settings} href="#/ajustes?seccion=cuentas">Ir a Cuentas y accesos</Boton>}
        />
      ) : (
        <>
          {datos?.permisosPreparados === false ? (
            <div className="us-aviso" role="status">
              <p>
                <strong>Falta preparar la base de datos: corre {datos.falta || 'deploy/supabase-permisos-google.sql'} en Supabase.</strong> Descarga el SQL, pégalo en el SQL Editor de tu proyecto y pulsa Run. Mientras tanto, solo tú entras: las demás personas ven un aviso en cada sección.
              </p>
              <Boton variante="secundario" tamano="chico" icono={Download} href="/api/acceso/permisos.sql" download="kads-permisos.sql">Descargar el SQL</Boton>
            </div>
          ) : null}
          <div className="us-barra">
            <div className="us-buscar">
              <Search size={16} aria-hidden="true" />
              <input type="search" placeholder="Buscar por nombre o correo" value={filtro} onChange={(e) => setFiltro(e.target.value)} aria-label="Buscar personas" />
            </div>
            <span className="us-cuenta">
              {(datos?.usuarios || []).length} {(datos?.usuarios || []).length === 1 ? 'cuenta' : 'cuentas'}
              {pendientes ? ` · ${pendientes} ${pendientes === 1 ? 'pendiente' : 'pendientes'}` : ''}
            </span>
            {local ? <Boton variante="secundario" tamano="chico" icono={Download} href="/api/acceso/usuarios.csv" download="kads-usuarios.csv">Descargar CSV</Boton> : null}
            <Boton variante="fantasma" tamano="chico" icono={Settings} href="#/ajustes?seccion=cuentas">Cuentas y accesos</Boton>
          </div>
          {entorno.nube ? (
            <p className="us-persona__nota">
              En la nube, «Etapa» y su número marcan las secciones que todavía no están abiertas, y «Solo tú», las que allá solo usa quien administra. En la Mac, cada persona usa lo que le marques.
            </p>
          ) : null}
          {error ? <p className="us-error">{error.message}</p> : null}
          {datos && !lista.length ? <EstadoVacio icono={UserCheck} titulo={filtro ? 'Nadie con ese nombre o correo' : 'Todavía no hay más cuentas'} descripcion={local ? 'Comparte la dirección de la app: cada persona escribe su nombre y su correo, le llega un código y aparece aquí para que la apruebes.' : 'Comparte la dirección de la app: cada persona entra con Google o crea su cuenta, y aparece aquí para que la apruebes.'} /> : null}
          <ul className="us-lista">
            {lista.map((u) => (
              <Persona key={u.id} u={u} entorno={entorno} permisosPreparados={datos?.permisosPreparados !== false} alGuardar={guardar} alQuitar={local ? quitar : null} />
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
