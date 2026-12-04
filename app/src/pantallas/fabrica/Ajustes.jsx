// #/fabrica/ajustes — AJUSTES DE LA FÁBRICA (2026-12-04): «Tus reglas» (K1-K14, editables) arriba y, aparte, las 20
// reglas de Juan Diego Libreros con su cita (solo lectura). Las dos nunca se mezclan. Servidor: lib/fabrica/reglas.js.
import { useEffect, useState } from 'react';
import { ArrowLeft, BookOpen, Save, UserRound } from 'lucide-react';
import { Boton, CabeceraPagina, Esqueleto, Interruptor } from '../../componentes/index.js';
import { pedirNuevo, useDatos } from '../../datos/api.js';
import { enlace } from '../../datos/rutas.js';
import './fabrica.css';

const SITUACIONES = [
  ['S1', 'S1 · Nuevo o sin ventas (de Juan Diego)'],
  ['S2', 'S2 · Te ven pero no te creen'],
  ['S3', 'S3 · Te quieren pero dudan'],
  ['S4', 'S4 · Se está cansando'],
  ['S5', 'S5 · Temporada de oferta'],
  ['estable', 'Vende estable'],
];

function Numero({ etiqueta, valor, onCambio, min, max, paso = 1, sufijo }) {
  return (
    <label className="fab-num">
      <span>{etiqueta}</span>
      <span className="fab-num__control">
        <input type="number" inputMode="decimal" min={min} max={max} step={paso} value={valor} onChange={(e) => onCambio(e.target.value)} />
        {sufijo ? <small>{sufijo}</small> : null}
      </span>
    </label>
  );
}

function EstilosElegidos({ etiqueta, valor, estilos, onCambio, varios = true }) {
  const opciones = Object.entries(estilos || {}).filter(([k]) => k !== 'estatico');
  return (
    <fieldset className="fab-estilos">
      <legend>{etiqueta}</legend>
      {opciones.map(([k, nombre]) => (
        <label key={k} className="fab-check">
          <input type={varios ? 'checkbox' : 'radio'} checked={varios ? valor.includes(k) : valor === k} onChange={(e) => onCambio(varios ? (e.target.checked ? [...valor, k] : valor.filter((x) => x !== k)) : k)} />
          <span>{nombre}</span>
        </label>
      ))}
    </fieldset>
  );
}

export default function AjustesFabrica() {
  const { datos, recargar } = useDatos('fabrica:reglas', () => pedirNuevo('/api/fabrica/reglas'));
  const [a, setA] = useState(null);
  const [guardando, setGuardando] = useState(false);
  const [mensaje, setMensaje] = useState(null);
  useEffect(() => {
    if (datos?.ajustes && !a) setA(datos.ajustes);
  }, [datos, a]);
  const cambiar = (k, v) => setA((x) => ({ ...x, [k]: v }));
  const cambiarMezcla = (s, i, v) => setA((x) => ({ ...x, mezcla: { ...x.mezcla, [s]: x.mezcla[s].map((n, j) => (j === i ? Number(v) : n)) } }));
  const guardar = async () => {
    setGuardando(true);
    setMensaje(null);
    try {
      const r = await pedirNuevo('/api/fabrica/ajustes', { metodo: 'POST', cuerpo: { ...a, fatigaFrecuencia: Number(a.fatigaFrecuencia), fatigaDias: Number(a.fatigaDias), diasNuevo: Number(a.diasNuevo), creativosSemana: Number(a.creativosSemana), topeSemanaUsd: Number(a.topeSemanaUsd), carritosACompra: Number(a.carritosACompra) } });
      setA(r.ajustes);
      await recargar();
      setMensaje({ ok: true, texto: 'Guardado. El próximo plan usa tus reglas nuevas.' });
    } catch (e) {
      setMensaje({ ok: false, texto: e.message || 'No pude guardar.' });
    } finally {
      setGuardando(false);
    }
  };

  return (
    <div className="pagina fabrica pila" style={{ '--hueco': 'var(--e-5)' }}>
      <CabeceraPagina
        sobretitulo="Fábrica"
        titulo="Ajustes de la Fábrica"
        descripcion="Tus reglas, separadas de las de Juan Diego. Las tuyas las cambias aquí; las de él son las del documento, con su cita."
        acciones={
          <Boton variante="fantasma" icono={ArrowLeft} href={enlace.fabrica()}>
            Volver a la Fábrica
          </Boton>
        }
      />
      {!datos || !a ? (
        <Esqueleto alto={400} />
      ) : (
        <>
          <section className="fab-panel fab-tuyas" aria-labelledby="fab-tuyas-t">
            <h2 id="fab-tuyas-t">
              <UserRound size={18} aria-hidden="true" /> Tus reglas
            </h2>
            <div className="fab-tuyas__grid">
              <div className="fab-bloque">
                <h3>K1 · Fatiga</h3>
                <Numero etiqueta="Frecuencia mayor a" valor={a.fatigaFrecuencia} min={1} max={10} paso={0.1} onCambio={(v) => cambiar('fatigaFrecuencia', v)} />
                <Numero etiqueta="En los últimos" valor={a.fatigaDias} min={3} max={30} sufijo="días" onCambio={(v) => cambiar('fatigaDias', v)} />
              </div>
              <div className="fab-bloque">
                <h3>K2 · Ventanas</h3>
                <p className="fab-ayuda">3 días solo avisan; deciden 5 y 14 días (las del S.E.P).</p>
                <Numero etiqueta="Lo nuevo no se toca en sus primeros" valor={a.diasNuevo} min={0} max={14} sufijo="días" onCambio={(v) => cambiar('diasNuevo', v)} />
              </div>
              <div className="fab-bloque">
                <h3>K4 · Cantidad y tope</h3>
                <p className="fab-ayuda">Por producto activo y por semana.</p>
                <Numero etiqueta="Creativos (videos + estáticos)" valor={a.creativosSemana} min={1} max={40} onCambio={(v) => cambiar('creativosSemana', v)} />
                <Numero etiqueta="Tope de gasto en generación" valor={a.topeSemanaUsd} min={1} max={1000} sufijo="US$" onCambio={(v) => cambiar('topeSemanaUsd', v)} />
              </div>
              <div className="fab-bloque">
                <h3>K13 · Muchos carritos y pocas compras</h3>
                <Numero etiqueta="Situación 3 si las compras son menos del" valor={Math.round(a.carritosACompra * 100)} min={5} max={95} sufijo="% de los carritos" onCambio={(v) => cambiar('carritosACompra', Number(v) / 100)} />
              </div>
              <div className="fab-bloque">
                <h3>K9 · Datos de conversión</h3>
                <Interruptor activado={Boolean(a.sumarIcomfly)} onCambio={(v) => cambiar('sumarIcomfly', v)} etiqueta="Sumar los pedidos confirmados de iComfly" descripcion="Cuando iComfly esté conectado. Las vistas, carritos y compras salen de Meta." tamano="chico" />
              </div>
            </div>

            <div className="fab-bloque">
              <h3>K3 y K14 · Mezcla TOFU / MOFU / BOFU de cada situación</h3>
              <table className="fab-tabla-mezcla">
                <thead>
                  <tr>
                    <th scope="col">Situación</th>
                    <th scope="col">TOFU %</th>
                    <th scope="col">MOFU %</th>
                    <th scope="col">BOFU %</th>
                  </tr>
                </thead>
                <tbody>
                  {SITUACIONES.map(([s, t]) => {
                    const suma = a.mezcla[s].reduce((x, y) => x + Number(y), 0);
                    return (
                      <tr key={s} className={suma !== 100 ? 'mal' : ''}>
                        <th scope="row">
                          {t}
                          {suma !== 100 ? <small> · suma {suma} %</small> : null}
                        </th>
                        {[0, 1, 2].map((i) => (
                          <td key={i}>
                            <input type="number" min={0} max={100} value={a.mezcla[s][i]} onChange={(e) => cambiarMezcla(s, i, e.target.value)} aria-label={`${s} ${['TOFU', 'MOFU', 'BOFU'][i]}`} />
                          </td>
                        ))}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="fab-tuyas__grid">
              <div className="fab-bloque">
                <h3>K5 · «Demostración»</h3>
                <EstilosElegidos etiqueta="Con el producto en mano, en" valor={a.demostracion} estilos={datos.estilos} onCambio={(v) => cambiar('demostracion', v)} />
              </div>
              <div className="fab-bloque">
                <h3>K5 · «Autoridad médica»</h3>
                <EstilosElegidos etiqueta="El mecanismo con un experto como personaje, en" valor={a.autoridad} estilos={datos.estilos} onCambio={(v) => cambiar('autoridad', v)} />
              </div>
              <div className="fab-bloque">
                <h3>K6 · Testimonios</h3>
                <EstilosElegidos etiqueta="En" varios={false} valor={a.testimonios} estilos={datos.estilos} onCambio={(v) => cambiar('testimonios', v)} />
              </div>
              <div className="fab-bloque">
                <h3>K6 · Antes y después</h3>
                <EstilosElegidos etiqueta="En" varios={false} valor={a.antesDespues} estilos={datos.estilos} onCambio={(v) => cambiar('antesDespues', v)} />
              </div>
            </div>

            <div className="fab-guardar">
              <Boton variante="primario" icono={Save} disabled={guardando} onClick={guardar}>
                {guardando ? 'Guardando…' : 'Guardar tus reglas'}
              </Boton>
              {mensaje ? <span className={mensaje.ok ? 'fab-ok' : 'fab-error'}>{mensaje.texto}</span> : null}
            </div>

            <h3 className="fab-subtitulo">Las demás reglas tuyas</h3>
            <ul className="fab-lista-reglas">
              {datos.kaleth
                .filter((k) => !k.editable)
                .map((k) => (
                  <li key={k.id}>
                    <span className="fab-regla__id fab-regla__id--tuya">{k.id}</span>
                    <div>
                      <b>{k.titulo}</b>
                      {k.pendiente ? <em> · pendiente</em> : null}
                      <p>{k.texto}</p>
                    </div>
                  </li>
                ))}
            </ul>
          </section>

          <section className="fab-panel" aria-labelledby="fab-jd-t">
            <h2 id="fab-jd-t">
              <BookOpen size={18} aria-hidden="true" /> Las reglas de Juan Diego Libreros
            </h2>
            <p className="fab-ayuda">Sacadas del documento de su método, con la cita exacta. No se editan: la Fábrica solo las aplica.</p>
            {[...new Set(datos.juanDiego.reglas.map((r) => r.grupo))].map((g) => (
              <div key={g} className="fab-grupo">
                <h3>{g}</h3>
                <ul className="fab-lista-reglas">
                  {datos.juanDiego.reglas
                    .filter((r) => r.grupo === g)
                    .map((r) => (
                      <li key={r.id}>
                        <span className="fab-regla__id">{r.id}</span>
                        <div>
                          <b>{r.sit}</b>
                          <p>{r.hacer}</p>
                          {r.citas?.[0] ? <q>{r.citas[0]}</q> : null}
                        </div>
                      </li>
                    ))}
                </ul>
              </div>
            ))}
          </section>
        </>
      )}
    </div>
  );
}
