// (2026-12-03) «Te falta conectar»: una sola tarjeta en Inicio con lo que le falta a este computador para crear
// (la clave de kie.ai, la de ElevenLabs y tu IA), cada una con el botón que la arregla. Si no falta nada, no se ve.
//
// Usa lo mismo que ya mira la app (nunca lee una clave): /api/estado dice si cada clave está guardada (sí o no) y
// useMotor() dice si tu IA está elegida, instalada y con la sesión iniciada. Mientras algo se revisa no se muestra
// como «falta» (para no asustar al abrir).
import { Bot, Clapperboard, AudioLines, PlugZap } from 'lucide-react';
import { Boton } from '../../componentes/index.js';
import { PuntoEstado } from '../../componentes/Insignia.jsx';
import { useEstado } from '../../datos/api.js';
import { useCuenta, tienePermiso } from '../../datos/cuenta.js';
import { useAlCambiarConexiones, useMotor } from '../ajustes/datos.js';

const A_CONEXIONES = '#/ajustes?seccion=conexiones';

/**
 * Lo que falta, en orden: [{ id, nombre, para, que, icono, boton: { texto, href? | onClick?, cargando? } }].
 * `estado` es /api/estado y `motor` lo de useMotor(). Exportada para la prueba.
 */
export function conexionesQueFaltan(estado, motor) {
  const faltan = [];
  if (estado && estado.claves) {
    if (!estado.claves.kie) {
      faltan.push({ id: 'kie', nombre: 'kie.ai', para: 'Imágenes, videos y música', que: 'Falta la clave', icono: Clapperboard, boton: { texto: 'Poner la clave', href: A_CONEXIONES } });
    }
    if (!estado.claves.elevenlabs) {
      faltan.push({ id: 'elevenlabs', nombre: 'ElevenLabs', para: 'La voz de tus anuncios', que: 'Falta la clave', icono: AudioLines, boton: { texto: 'Poner la clave', href: A_CONEXIONES } });
    }
  }
  if (motor && !motor.revisando) {
    const nombre = motor.elegido ? motor.nombre : 'Tu IA';
    const fila = { id: 'ia', nombre, para: 'Guiones y textos', icono: Bot };
    if (!motor.elegido) {
      faltan.push({ ...fila, que: 'Elige Claude o ChatGPT', boton: { texto: 'Elegir mi IA', href: A_CONEXIONES } });
    } else if (motor.instalandoAhora) {
      faltan.push({ ...fila, que: `Instalando ${motor.programa}…`, boton: { texto: 'Instalando', cargando: true } });
    } else if (!motor.instalado || motor.otraVersion) {
      faltan.push({ ...fila, que: motor.otraVersion ? `Hay que actualizar ${motor.programa}` : `Falta instalar ${motor.programa}`, boton: { texto: motor.otraVersion ? 'Actualizar' : 'Instalar', onClick: () => motor.instalar() } });
    } else if (motor.sesion === 'sin-sesion') {
      faltan.push({ ...fila, que: `Inicia sesión con ${motor.cuenta}`, boton: { texto: 'Iniciar sesión', onClick: () => motor.iniciarSesion(), cargando: motor.esperando } });
    }
  }
  return faltan;
}

export function ConexionesFaltantes() {
  const cuenta = useCuenta();
  const { datos: estado, recargar } = useEstado();
  useAlCambiarConexiones(recargar); // guardaste una clave en Ajustes: la tarjeta se pone al día sola
  const motor = useMotor();
  // las mismas personas que ven las conexiones en el pie del menú (el servidor igual protege las claves)
  if (cuenta && !tienePermiso(cuenta, 'saldo')) return null;
  const faltan = conexionesQueFaltan(estado, motor);
  if (!faltan.length) return null;

  return (
    <section className="ini-faltan" aria-labelledby="ini-faltan-titulo">
      <div className="ini-faltan__cabecera">
        <PlugZap size={18} strokeWidth={2} aria-hidden="true" />
        <h2 id="ini-faltan-titulo" className="ini-faltan__titulo">
          {faltan.length === 1 ? 'Te falta 1 conexión para crear' : `Te faltan ${faltan.length} conexiones para crear`}
        </h2>
      </div>
      <ul className="ini-faltan__lista">
        {faltan.map((f) => {
          const Icono = f.icono;
          return (
            <li key={f.id} className="ini-faltan__fila">
              <span className="ini-faltan__icono" aria-hidden="true">
                <Icono size={16} strokeWidth={2} />
              </span>
              <span className="ini-faltan__textos">
                <span className="ini-faltan__nombre">{f.nombre}</span>
                <span className="ini-faltan__para">{f.para}</span>
              </span>
              <span className="ini-faltan__que">
                <PuntoEstado tono={f.boton.cargando ? 'neutro' : 'error'} etiqueta={`${f.nombre}: ${f.que}`} />
                {f.que}
              </span>
              <Boton variante={f.boton.cargando ? 'secundario' : 'primario'} tamano="chico" href={f.boton.href} onClick={f.boton.onClick} cargando={f.boton.cargando} disabled={f.boton.cargando && !f.boton.onClick}>
                {f.boton.texto}
              </Boton>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
