// «Tu cuenta» (2026-11-29a), arriba a la derecha y siempre a la vista. El usuario no encontraba dónde iniciar o cerrar
// sesión, su perfil ni su acceso de administrador: con el ingreso apagado no aparecía nada.
//   · apagado: «Activar cuentas» → Ajustes › Cuentas y accesos (ahí se prende el ingreso con Google);
//   · prendido: tu inicial (y «Admin» si eres el administrador) → tu nombre, correo y rol, Mi perfil, Usuarios (con
//     las cuentas que esperan tu aprobación), Cuentas y accesos y Cerrar sesión.
import { useEffect, useRef, useState } from 'react';
import { LockOpen, LogOut, Settings, ShieldCheck, UserRound, Users, Wallet, ShoppingBag, GraduationCap } from 'lucide-react';
import { pedirNuevo, useDatos } from '../datos/api.js';
import { useAvisos } from '../componentes/index.js';
import { useCuenta, tienePermiso } from '../datos/cuenta.js';

export const NOMBRE_ROL = { owner: 'Administrador', socio: 'Socio', empleado: 'Empleado', pendiente: 'Pendiente', rechazado: 'Rechazado' };
export const inicialDe = (c) => String(c?.nombre || c?.correo || '?').trim().slice(0, 1).toUpperCase() || '?';

/** Cierra la sesión y lleva a la página de entrar. */
export async function cerrarSesion() {
  try {
    await fetch('/api/acceso/salir', { method: 'POST', headers: { Accept: 'application/json' } });
  } finally {
    window.location.href = '/entrar';
  }
}

export function MenuCuenta() {
  const cuenta = useCuenta();
  const [abierto, setAbierto] = useState(false);
  const caja = useRef(null);
  const boton = useRef(null);
  const activo = cuenta?.activo === true;
  const dueno = activo && cuenta.rol === 'owner';
  const { datos: lista } = useDatos(`usuarios-lista-${dueno ? 1 : 0}`, () => (dueno ? pedirNuevo('/api/acceso/usuarios') : Promise.resolve(null)), { cadaMs: 30000 });
  const pendientesLista = (lista?.usuarios || []).filter((u) => u.rol === 'pendiente');
  const pendientes = pendientesLista.length;
  const { aviso } = useAvisos();
  // (2026-11-29b) cada solicitud NUEVA te avisa una vez (en este navegador): «Ana pidió acceso a Kads»
  const idsPendientes = pendientesLista.map((u) => u.id).join(',');
  useEffect(() => {
    if (!dueno || !pendientesLista.length) return;
    let vistas = [];
    try {
      vistas = JSON.parse(window.localStorage.getItem('kads:solicitudes-vistas') || '[]');
    } catch {
      vistas = [];
    }
    const nuevas = pendientesLista.filter((u) => !vistas.includes(u.id));
    if (!nuevas.length) return;
    const quien = (u) => u.nombre || u.correo;
    aviso({
      tipo: 'info',
      titulo: nuevas.length === 1 ? `${quien(nuevas[0])} pidió acceso a Kads` : `${nuevas.length} personas pidieron acceso a Kads`,
      texto: nuevas.length === 1 ? 'Revisa su solicitud y elige qué secciones puede usar.' : 'Revisa sus solicitudes y elige qué secciones pueden usar.',
      accion: { etiqueta: 'Revisar', alHacer: () => { window.location.hash = '#/usuarios'; } },
      duracion: 12000,
    });
    try {
      window.localStorage.setItem('kads:solicitudes-vistas', JSON.stringify([...vistas, ...nuevas.map((u) => u.id)].slice(-300)));
    } catch {
      /* sin almacenamiento: puede repetirse */
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dueno, idsPendientes]);

  useEffect(() => {
    if (!abierto) return undefined;
    const fuera = (e) => {
      if (caja.current && !caja.current.contains(e.target)) setAbierto(false);
    };
    const tecla = (e) => {
      if (e.key === 'Escape') {
        setAbierto(false);
        boton.current?.focus();
      }
    };
    document.addEventListener('mousedown', fuera);
    document.addEventListener('keydown', tecla);
    // el primer elemento del menú recibe el foco (teclado)
    setTimeout(() => caja.current?.querySelector('.cuenta-menu__caja a, .cuenta-menu__caja button')?.focus(), 0);
    return () => {
      document.removeEventListener('mousedown', fuera);
      document.removeEventListener('keydown', tecla);
    };
  }, [abierto]);
  // al cambiar de pantalla, se cierra
  useEffect(() => {
    const cerrar = () => setAbierto(false);
    window.addEventListener('hashchange', cerrar);
    return () => window.removeEventListener('hashchange', cerrar);
  }, []);

  if (!cuenta) return null;
  const ir = () => setAbierto(false);
  // (fase 3, 2026-12-02) Ajustes y Saldo salieron del menú lateral: viven aquí, en tu cuenta
  const generales = (
    <>
      {tienePermiso(cuenta) ? (
        <a role="menuitem" className="cuenta-menu__item" href="#/ajustes" onClick={ir}>
          <Settings size={16} aria-hidden="true" /> Ajustes
        </a>
      ) : null}
      {tienePermiso(cuenta, 'saldo') ? (
        <a role="menuitem" className="cuenta-menu__item" href="#/saldo" onClick={ir}>
          <Wallet size={16} aria-hidden="true" /> Saldo y costos
        </a>
      ) : null}
      {/* quien no abre Ajustes (un empleado) llega aquí a Shopify y Aprendizajes, que antes estaban en el menú */}
      {!tienePermiso(cuenta) && tienePermiso(cuenta, 'shopify') ? (
        <a role="menuitem" className="cuenta-menu__item" href="#/shopify" onClick={ir}>
          <ShoppingBag size={16} aria-hidden="true" /> Shopify
        </a>
      ) : null}
      {!tienePermiso(cuenta) && tienePermiso(cuenta, 'aprendizajes') ? (
        <a role="menuitem" className="cuenta-menu__item" href="#/aprendizajes" onClick={ir}>
          <GraduationCap size={16} aria-hidden="true" /> Aprendizajes
        </a>
      ) : null}
    </>
  );

  return (
    <div className="cuenta-menu" ref={caja}>
      {activo ? (
        <button ref={boton} type="button" className="cuenta-menu__boton" aria-haspopup="menu" aria-expanded={abierto} onClick={() => setAbierto((v) => !v)} title={cuenta.correo || 'Tu cuenta'} aria-label={`Tu cuenta: ${cuenta.nombre || cuenta.correo || ''} (${NOMBRE_ROL[cuenta.rol] || cuenta.rol})`}>
          <span className="cuenta-menu__inicial" aria-hidden="true">{inicialDe(cuenta)}</span>
          <span className="cuenta-menu__texto">{dueno ? 'Admin' : NOMBRE_ROL[cuenta.rol] || 'Tu cuenta'}</span>
          {pendientes ? <span className="cuenta-menu__cuenta" aria-label={`${pendientes} por aprobar`}>{pendientes}</span> : null}
        </button>
      ) : (
        <button ref={boton} type="button" className="cuenta-menu__boton cuenta-menu__boton--apagado" aria-haspopup="menu" aria-expanded={abierto} onClick={() => setAbierto((v) => !v)} title="Tu cuenta: el inicio de sesión está apagado">
          <LockOpen size={15} strokeWidth={2.2} aria-hidden="true" />
          <span className="cuenta-menu__texto">Activar cuentas</span>
        </button>
      )}
      {abierto ? (
        <div className="cuenta-menu__caja" role="menu" aria-label="Tu cuenta">
          {activo ? (
            <>
              <div className="cuenta-menu__quien">
                <span className="cuenta-menu__inicial cuenta-menu__inicial--grande" aria-hidden="true">{inicialDe(cuenta)}</span>
                <div>
                  <strong>{cuenta.nombre || cuenta.correo}</strong>
                  {cuenta.nombre && cuenta.correo ? <span>{cuenta.correo}</span> : null}
                  <span className={`cuenta-menu__rol${dueno ? ' cuenta-menu__rol--admin' : ''}`}>
                    {dueno ? <ShieldCheck size={12} aria-hidden="true" /> : null}
                    {NOMBRE_ROL[cuenta.rol] || cuenta.rol}
                  </span>
                </div>
              </div>
              <a role="menuitem" className="cuenta-menu__item" href="#/perfil" onClick={ir}>
                <UserRound size={16} aria-hidden="true" /> Mi perfil
              </a>
              {generales}
              {dueno ? (
                <>
                  <a role="menuitem" className="cuenta-menu__item" href="#/usuarios" onClick={ir}>
                    <Users size={16} aria-hidden="true" /> Usuarios y accesos
                    {pendientes ? <span className="cuenta-menu__cuenta">{pendientes}</span> : null}
                  </a>
                  <a role="menuitem" className="cuenta-menu__item" href="#/ajustes?seccion=cuentas" onClick={ir}>
                    <Settings size={16} aria-hidden="true" /> Cuentas y Google
                  </a>
                </>
              ) : null}
              <button role="menuitem" type="button" className="cuenta-menu__item cuenta-menu__item--salir" onClick={cerrarSesion}>
                <LogOut size={16} aria-hidden="true" /> Cerrar sesión
              </button>
            </>
          ) : (
            <>
              <div className="cuenta-menu__apagado">
                <strong>El inicio de sesión está apagado</strong>
                <span>Hoy la app abre sin pedir cuenta. Actívalo para entrar con Google, tener tu perfil de administrador y dar acceso a tu equipo por secciones.</span>
              </div>
              <a role="menuitem" className="cuenta-menu__item cuenta-menu__item--principal" href="#/ajustes?seccion=cuentas" onClick={ir}>
                <ShieldCheck size={16} aria-hidden="true" /> Activar inicio de sesión
              </a>
              <a role="menuitem" className="cuenta-menu__item" href="#/perfil" onClick={ir}>
                <UserRound size={16} aria-hidden="true" /> Mi perfil
              </a>
              {generales}
            </>
          )}
        </div>
      ) : null}
    </div>
  );
}
