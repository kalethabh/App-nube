// LAS FALLAS DE LA IA QUE ESCRIBE (2026-12-01a, «un Estado de la IA en tiempo real, con la opción de otro modelo cuando
// uno falla varias veces»). motor-ia.js anota aquí cómo terminó cada sesión de Claude o ChatGPT; lib/estado-ia.js lo
// lee para decir si la IA que elegiste viene fallando y proponerte la otra.
//
// Solo en memoria (se reinicia con la app, igual que la fila de sesiones): lo que importa es lo que pasa AHORA.
// No cuenta lo que no es culpa de la IA: una sesión cancelada, la IA ocupada o sin IA elegida.
//
//   anotarSesion(motor, r)   r = el resultado de lanzarSesion (el contrato de claude.js)
//   fallasDeIA()             -> { claude: { seguidas, fallas, sesiones, ultimoError, limite, cuando }, codex: {...} }
//   alCambiarFallas(fn)      fn() en cada anotación (el «en vivo» de la Oficina); devuelve la función para dejar de oír
//   VARIAS                   cuántas fallas seguidas son «varias» (desde ahí se propone la otra IA)

export const VARIAS = 3;
const VENTANA = 30 * 60000; // solo lo de la última media hora
const porMotor = new Map(); // motor -> [{ t, ok, error, limite }]
const oyentes = new Set();

const noCuenta = (r) => !r || r.cancelado || r.ocupada || r.sinMotor;

export function anotarSesion(motor, r) {
  if (!motor || noCuenta(r)) return;
  const ahora = Date.now();
  const lista = (porMotor.get(motor) || []).filter((x) => ahora - x.t <= VENTANA);
  lista.push({ t: ahora, ok: Boolean(r.ok), error: r.ok ? null : String(r.error || r.detalle || 'La sesión no terminó.').slice(0, 200), limite: Boolean(r.limite) });
  porMotor.set(motor, lista.slice(-30));
  for (const fn of oyentes) {
    try {
      fn();
    } catch {
      /* una pantalla cerrada no frena a las otras */
    }
  }
}

export function fallasDeIA() {
  const ahora = Date.now();
  const out = {};
  for (const [motor, todas] of porMotor) {
    const lista = todas.filter((x) => ahora - x.t <= VENTANA);
    let seguidas = 0;
    for (let i = lista.length - 1; i >= 0 && !lista[i].ok; i--) seguidas++;
    const ultimaMala = [...lista].reverse().find((x) => !x.ok) || null;
    out[motor] = {
      seguidas,
      fallas: lista.filter((x) => !x.ok).length,
      sesiones: lista.length,
      ultimoError: seguidas ? ultimaMala?.error || null : null,
      limite: Boolean(seguidas && ultimaMala?.limite),
      cuando: lista.at(-1) ? new Date(lista.at(-1).t).toISOString() : null,
    };
  }
  return out;
}

export function alCambiarFallas(fn) {
  oyentes.add(fn);
  return () => oyentes.delete(fn);
}

export function _paraPruebas() {
  porMotor.clear();
}
