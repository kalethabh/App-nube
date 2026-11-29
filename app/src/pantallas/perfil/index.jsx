// Mi perfil (#/perfil, 2026-11-29a): quién eres en Kads, tu rol y a qué secciones tienes acceso, y cerrar sesión. Con el
// inicio de sesión apagado, explica qué falta y lleva a Ajustes › Cuentas y accesos. La abre cualquiera con sesión.
import { LogOut, Settings, ShieldCheck, Users } from 'lucide-react';
import { Boton, CabeceraPagina, EstadoVacio, Insignia } from '../../componentes/index.js';
import { useCuenta, tienePermiso, SECCIONES } from '../../datos/cuenta.js';
import { NOMBRE_ROL, cerrarSesion, inicialDe } from '../../marco/MenuCuenta.jsx';
import './perfil.css';

const PASOS = [
  'Pega la dirección y la clave pública (anon) de tu Supabase de Kads y pulsa «Probar».',
  'Escribe el correo de Google del administrador, descarga el SQL y córrelo en Supabase (SQL Editor → Run).',
  'Para el primer administrador, activa Google en Supabase con la dirección de retorno que te muestra la app.',
  '«Prender el ingreso» y entra con Google usando el correo reservado.',
];

export default function Perfil() {
  const cuenta = useCuenta();
  if (!cuenta) return null;
  if (!cuenta.activo) {
    return (
      <div className="pagina perfil">
        <CabeceraPagina sobretitulo="Tu cuenta" titulo="Mi perfil" descripcion="Tu nombre, tu rol y a qué secciones tienes acceso." />
        <EstadoVacio
          icono={ShieldCheck}
          titulo="El inicio de sesión está apagado"
          descripcion="Hoy la app abre sin pedir cuenta, así que todavía no tienes perfil. Actívalo para entrar con Google, quedar como administrador y dar acceso a tu equipo por secciones."
          acciones={<Boton variante="primario" icono={Settings} href="#/ajustes?seccion=cuentas">Activar inicio de sesión</Boton>}
        >
          <ol className="perfil__pasos">
            {PASOS.map((p) => (
              <li key={p}>{p}</li>
            ))}
          </ol>
        </EstadoVacio>
      </div>
    );
  }
  const dueno = cuenta.rol === 'owner';
  const mias = SECCIONES.filter((s) => tienePermiso(cuenta, s.id));
  return (
    <div className="pagina perfil">
      <CabeceraPagina sobretitulo="Tu cuenta" titulo="Mi perfil" descripcion="Quién eres en Kads, tu rol y a qué secciones tienes acceso." />
      <section className="perfil__tarjeta">
        <span className="perfil__inicial" aria-hidden="true">{inicialDe(cuenta)}</span>
        <div className="perfil__quien">
          <strong>{cuenta.nombre || cuenta.correo}</strong>
          {cuenta.correo ? <span>{cuenta.correo}</span> : null}
          {dueno ? <Insignia tono="acento" icono={ShieldCheck}>Administrador</Insignia> : <Insignia estado="listo" texto={NOMBRE_ROL[cuenta.rol] || cuenta.rol} />}
        </div>
        <div className="perfil__acciones">
          {dueno ? <Boton variante="primario" tamano="chico" icono={Users} href="#/usuarios">Usuarios y accesos</Boton> : null}
          {dueno ? <Boton variante="secundario" tamano="chico" icono={Settings} href="#/ajustes?seccion=cuentas">Cuentas y Google</Boton> : null}
          <Boton variante="secundario" tamano="chico" icono={LogOut} onClick={cerrarSesion}>Cerrar sesión</Boton>
        </div>
      </section>
      <section className="perfil__accesos">
        <h2>Tus accesos</h2>
        {dueno ? (
          <p className="perfil__texto">Como administrador tienes acceso a <strong>todo</strong>: todas las secciones, Ajustes, claves y conexiones, y el panel de Usuarios, donde apruebas a cada persona y eliges sus secciones.</p>
        ) : mias.length ? (
          <>
            <p className="perfil__texto">El administrador te dio acceso a {mias.length === 1 ? 'esta sección' : `estas ${mias.length} secciones`}. Si necesitas otra, pídesela.</p>
            <ul className="perfil__secciones">
              {mias.map((s) => (
                <li key={s.id}>
                  <a href={`#${s.ruta}`}>{s.nombre}</a>
                </li>
              ))}
            </ul>
          </>
        ) : (
          <p className="perfil__texto">Todavía no tienes secciones asignadas. Pídele al administrador que te dé acceso.</p>
        )}
      </section>
    </div>
  );
}
