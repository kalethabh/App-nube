// ESTADO DE LA IA (2026-12-01a, pedido: «un Estado de la IA en tiempo real, con opción de otro modelo cuando uno falla
// varias veces»). Junta en un solo lugar lo que la Oficina necesita para saber si sus agentes pueden trabajar:
//
//   - la IA que escribe (Claude o ChatGPT): su página de estado (lib/salud.js) y las sesiones que fallaron seguidas en
//     esta app (lib/ia/fallas.js). Si la elegida falla VARIAS veces seguidas (o su página la da caída), propone la otra.
//   - los modelos de imágenes, videos y música (kie.ai): cuántas piezas recientes necesitaron reintentos o respaldo
//     (lib/salud.js modelosDeKie). Si el modelo que elegiste en Ajustes › Modelos es uno de los que vienen fallando,
//     propone otra opción de la misma categoría que no esté fallando (la recomendada primero).
//   - la voz (ElevenLabs).
//
//   estadoDeLaIA({ fresco }) -> { general, revisado, escribe: [{ id, nombre, elegido, estado, detalle, seguidas }],
//                                 modelos: [{ nombre, estado, detalle, piezas, enUso }], kie, voz,
//                                 sugerencias: [{ id, tipo, titulo, detalle, boton, accion, listo, nota }] }
//   cambiar({ tipo: 'motor', motor } | { tipo: 'modelo', categoria, opcion }) -> estadoDeLaIA()
//   escucharEstadoIA(fn)     fn(valor) con cada cambio (salud cada 30 s y cada sesión que termina); devuelve dejar()
//
// Nada se cambia solo: la Oficina muestra la propuesta y el usuario la toca. Cambiar el modelo vale para lo que empiece
// desde ahora (un anuncio empezado sigue con los suyos: lib/modelos.js copiarModelosAlAnuncio).
import { salud, escuchar, modelosDeKie } from './salud.js';
import { fallasDeIA, alCambiarFallas, VARIAS } from './ia/fallas.js';
import { motorElegido, elegirMotor, estadoIA, MOTORES } from './motor-ia.js';
import { catalogo, eleccionDeAjustes, aplicarCambios, nombreDeModelo, costoTexto, costoDeOpcion } from './modelos.js';
import { guardarConfig } from './config.js';
import { ErrorApp } from './productos.js';

const ORDEN = { operativo: 0, desconocido: 1, lento: 2, degradado: 3, caido: 4 };
const peor = (...xs) => xs.filter(Boolean).sort((a, b) => ORDEN[b] - ORDEN[a])[0] || 'desconocido';
const DE_SALUD = { claude: 'claude', codex: 'chatgpt' };
const otroMotor = (m) => (m === 'claude' ? 'codex' : 'claude');
const conTiempo = (p, ms, siNo) => Promise.race([Promise.resolve(p).catch(() => siNo), new Promise((ok) => setTimeout(() => ok(siNo), ms))]);

/** El primer modelo que prueba una opción del catálogo (el que «es» esa opción). */
const principalDe = (o) => o?.cascadas?.frames?.[0] || o?.cascadas?.referencias?.[0] || o?.cascada?.[0] || null;

function laIAQueEscribe(servicios, fallas) {
  const elegido = motorElegido();
  return Object.keys(MOTORES).map((id) => {
    const svc = servicios.find((x) => x.id === DE_SALUD[id]);
    const f = fallas[id] || { seguidas: 0 };
    const propio = f.seguidas >= VARIAS ? 'caido' : f.seguidas >= 2 ? 'degradado' : null;
    const estado = peor(svc?.estado || 'desconocido', propio);
    const detalle = f.seguidas >= 2 ? `${f.seguidas} sesiones seguidas fallaron${f.limite ? ' por el límite de tu plan' : ''}${f.ultimoError ? `: ${f.ultimoError}` : ''}` : svc?.detalle || (f.sesiones ? `${f.sesiones} ${f.sesiones === 1 ? 'sesión' : 'sesiones'} en la última media hora` : '');
    return { id, nombre: MOTORES[id].nombre, elegido: id === elegido, estado, detalle, seguidas: f.seguidas || 0, enlace: svc?.enlace || null };
  });
}

async function sugerirMotor(escribe) {
  const actual = escribe.find((x) => x.elegido);
  if (!actual) return null;
  if (!(actual.seguidas >= VARIAS || actual.estado === 'caido')) return null;
  const otro = escribe.find((x) => x.id === otroMotor(actual.id));
  if (!otro || otro.estado === 'caido') return null;
  const est = await conTiempo(estadoIA({ todos: true }), 2500, null);
  const m = est?.motores?.[otro.id];
  const listo = Boolean(m?.instalado && m?.sesion === 'ok');
  return {
    id: `motor-${otro.id}`,
    tipo: 'motor',
    titulo: `${actual.nombre} ${actual.seguidas >= VARIAS ? `falló ${actual.seguidas} veces seguidas` : 'reporta una caída'}`,
    detalle: actual.detalle,
    boton: `Usar ${otro.nombre}`,
    accion: { tipo: 'motor', motor: otro.id },
    listo,
    nota: listo ? `Los guiones, la coordinadora y las revisiones seguirán con ${otro.nombre}. Puedes volver cuando quieras.` : `${otro.nombre} todavía no está conectado en esta computadora: conéctalo en Ajustes › Conexiones.`,
  };
}

function sugerirModelos(modelos) {
  const fallando = new Set(modelos.filter((m) => m.estado !== 'operativo').map((m) => m.nombre));
  if (!fallando.size) return [];
  const eleccion = eleccionDeAjustes();
  const out = [];
  for (const c of catalogo().categorias) {
    const o = c.opciones.find((x) => x.id === eleccion[c.id]);
    const nombre = nombreDeModelo(principalDe(o));
    if (!o || !fallando.has(nombre)) continue;
    const alt = c.opciones
      .filter((x) => x.id !== o.id && !fallando.has(nombreDeModelo(principalDe(x))))
      .sort((a, b) => Number(b.recomendado === true) - Number(a.recomendado === true))[0];
    if (!alt) continue;
    const m = modelos.find((x) => x.nombre === nombre);
    let costo = '';
    try {
      costo = costoTexto(costoDeOpcion(c, alt)) || '';
    } catch {
      costo = '';
    }
    out.push({
      id: `modelo-${c.id}-${alt.id}`,
      tipo: 'modelo',
      titulo: `${nombre} viene fallando (${c.nombre})`,
      detalle: m?.detalle || '',
      boton: `Usar ${alt.nombre}`,
      accion: { tipo: 'modelo', categoria: c.id, opcion: alt.id },
      listo: true,
      nota: `Vale para lo que empiece desde ahora; lo ya empezado sigue con su modelo.${costo ? ` Costo: ${costo}.` : ''}`,
    });
  }
  return out;
}

export async function estadoDeLaIA({ fresco = false } = {}) {
  const s = await conTiempo(salud({ fresco }), fresco ? 15000 : 4000, null);
  const servicios = (s?.grupos || []).flatMap((g) => g.servicios || []);
  const escribe = laIAQueEscribe(servicios, fallasDeIA());
  const kie = servicios.find((x) => x.id === 'kie') || null;
  const voz = servicios.find((x) => x.id === 'elevenlabs') || null;
  // los modelos que usa lo que elegiste en Ajustes › Modelos van marcados (son los que importan ahora)
  const eleccion = eleccionDeAjustes();
  const enUso = new Set(catalogo().categorias.map((c) => nombreDeModelo(principalDe(c.opciones.find((o) => o.id === eleccion[c.id])))).filter(Boolean));
  // (los modelos se leen al momento: es leer tus registros de los últimos 7 días, sin red)
  let deKie = kie?.modelos || [];
  try {
    deKie = modelosDeKie();
  } catch {
    /* lo de la última revisión */
  }
  const modelos = deKie.map(({ ids, ...m }) => ({ ...m, enUso: enUso.has(m.nombre) }));
  const sugerencias = [await sugerirMotor(escribe), ...sugerirModelos(deKie)].filter(Boolean);
  const elegida = escribe.find((x) => x.elegido);
  const cuenta = (x) => (x && x.estado !== 'desconocido' ? x.estado : 'operativo');
  return {
    general: peor(cuenta(elegida), cuenta(kie), cuenta(voz), ...modelos.filter((m) => m.enUso).map(cuenta)),
    revisado: s?.revisado || new Date().toISOString(),
    escribe,
    kie: kie ? { estado: kie.estado, detalle: kie.detalle || '', enlace: kie.enlace } : null,
    voz: voz ? { estado: voz.estado, detalle: voz.detalle || '', enlace: voz.enlace } : null,
    modelos,
    sugerencias,
    varias: VARIAS,
  };
}

export async function cambiar(cuerpo = {}) {
  if (cuerpo.tipo === 'motor') {
    if (!Object.hasOwn(MOTORES, String(cuerpo.motor || ''))) throw new ErrorApp(400, 'Elige Claude o ChatGPT.');
    await elegirMotor(cuerpo.motor); // (tira 409 si la IA está escribiendo algo ahora)
  } else if (cuerpo.tipo === 'modelo') {
    const r = aplicarCambios(eleccionDeAjustes(), { [String(cuerpo.categoria || '')]: cuerpo.opcion });
    if (!r.ok) throw new ErrorApp(400, r.error);
    guardarConfig({ modelos: r.eleccion });
  } else throw new ErrorApp(400, 'No sé qué cambiar.');
  const valor = await estadoDeLaIA();
  avisar(valor);
  return valor;
}

// ---------------------------------------------------------------- en vivo

const oyentes = new Set();
let dejarSalud = null;
let dejarFallas = null;
let pendiente = null;
function avisar(valor) {
  for (const fn of oyentes) {
    try {
      fn(valor);
    } catch {
      /* una pantalla cerrada no frena a las otras */
    }
  }
}
function recalcular() {
  if (pendiente) return;
  pendiente = setTimeout(async () => {
    pendiente = null;
    try {
      avisar(await estadoDeLaIA());
    } catch {
      /* la próxima vuelta */
    }
  }, 250);
}

export function escucharEstadoIA(fn) {
  oyentes.add(fn);
  if (!dejarSalud) dejarSalud = escuchar(() => recalcular());
  if (!dejarFallas) dejarFallas = alCambiarFallas(() => recalcular());
  estadoDeLaIA().then((v) => oyentes.has(fn) && fn(v)).catch(() => {});
  return () => {
    oyentes.delete(fn);
    if (!oyentes.size) {
      dejarSalud?.();
      dejarFallas?.();
      dejarSalud = dejarFallas = null;
      if (pendiente) clearTimeout(pendiente);
      pendiente = null;
    }
  };
}
