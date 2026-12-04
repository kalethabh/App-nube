// LA FÁBRICA · LA REVISIÓN DIARIA. Al abrir la app (un minuto después) y cada 24 h mientras esté abierta (Kads es
// local: con la Mac apagada no corre), revisa cada producto que la Fábrica atiende. Solo avisa si algo CAMBIÓ desde la
// revisión anterior: un anuncio nuevo con fatiga, un ganador nuevo o un cambio de situación (etapa). La primera
// revisión de un producto solo guarda cómo está, sin aviso. Solo lee Meta; nunca escribe ni gasta.
//
//   cambiosEntre(antes, ahora)        -> [{ tipo: 'fatiga'|'ganador'|'situacion', texto }]   (PURO)
//   revisarProducto(id, opciones)     -> { cambios, revision }
//   revisarTodo(opciones)             -> [{ productoId, cambios }]
//   programarRevision()               arranca el reloj (una sola vez)
import fs from 'node:fs';
import path from 'node:path';
import { listar } from '../archivos.js';
import { idValido } from '../productos.js';
import { notificar } from '../notificaciones.js';
import { dirFabrica, leerAjustes } from './reglas.js';
import { leerProductoFabrica, anotar } from './datos.js';
import { juntarDatos, diagnosticar } from './diagnostico.js';

const DIA_MS = 24 * 3600000;

/** Lo que se compara de un día al otro. */
export function firmaDe(diag) {
  return {
    situacion: diag.situacion || null,
    situacionTexto: diag.situacionTexto || null,
    fatigados: (diag.fatigados || []).map((f) => ({ id: f.id, nombre: f.nombre })).sort((a, b) => a.id.localeCompare(b.id)),
    ganadores: (diag.ganadores || []).map((g) => ({ id: g.id, nombre: g.nombre })).sort((a, b) => a.id.localeCompare(b.id)),
  };
}

export function cambiosEntre(antes, ahora) {
  if (!antes) return [];
  const out = [];
  const ids = (l) => new Set((l || []).map((x) => x.id));
  const fatAntes = ids(antes.fatigados);
  for (const f of ahora.fatigados || []) if (!fatAntes.has(f.id)) out.push({ tipo: 'fatiga', texto: `«${f.nombre}» se está cansando (frecuencia alta).` });
  const ganAntes = ids(antes.ganadores);
  for (const g of ahora.ganadores || []) if (!ganAntes.has(g.id)) out.push({ tipo: 'ganador', texto: `«${g.nombre}» es un ganador nuevo.` });
  if (antes.situacion && ahora.situacion && antes.situacion !== ahora.situacion) out.push({ tipo: 'situacion', texto: `Pasó de «${antes.situacionTexto || antes.situacion}» a «${ahora.situacionTexto || ahora.situacion}»: toca cambiar el plan.` });
  return out;
}

/** Los productos que la Fábrica atiende: los que tienen campañas elegidas, son nuevos o están en temporada. */
export function productosAtendidos() {
  const dir = path.join(dirFabrica(), 'productos');
  return listar(dir)
    .map((f) => f.replace(/\.json$/, ''))
    .filter((id) => idValido(id))
    .filter((id) => {
      const d = leerProductoFabrica(id);
      return d.campanas.length || d.sinCampanas || d.temporada;
    });
}

export async function revisarProducto(productoId, { escenario = null, avisar = true, juntar = juntarDatos } = {}) {
  const diag = diagnosticar(await juntar(productoId, { escenario }), leerAjustes());
  if (diag.bloqueo) return { cambios: [], revision: null };
  const antes = leerProductoFabrica(productoId).ultimaRevision;
  const ahora = { ...firmaDe(diag), fecha: new Date().toISOString() };
  const cambios = cambiosEntre(antes, ahora);
  anotar(productoId, 'ultimaRevision', ahora);
  if (avisar && cambios.length) {
    const clave = `fabrica:${productoId}:${ahora.fecha.slice(0, 10)}:${cambios.map((c) => c.texto).join('|')}`;
    notificar(clave, {
      tipo: 'fabrica',
      titulo: `Fábrica · ${diag.producto?.nombre || 'tu producto'}`,
      texto: cambios.map((c) => c.texto).join(' '),
      destino: `#/fabrica?producto=${encodeURIComponent(productoId)}`,
      boton: 'Ver en la Fábrica',
    });
  }
  return { cambios, revision: ahora };
}

export async function revisarTodo(opciones = {}) {
  const out = [];
  for (const id of productosAtendidos()) {
    try {
      out.push({ productoId: id, ...(await revisarProducto(id, opciones)) });
    } catch (e) {
      console.error(`[fabrica] revisión de ${id}: ${e?.message || e}`);
    }
  }
  try {
    fs.mkdirSync(dirFabrica(), { recursive: true });
    fs.writeFileSync(path.join(dirFabrica(), 'ultima-revision.txt'), `${new Date().toISOString()}\n`);
  } catch {
    /* sin disco */
  }
  return out;
}

function ultimaVez() {
  try {
    return Date.parse(fs.readFileSync(path.join(dirFabrica(), 'ultima-revision.txt'), 'utf8').trim()) || 0;
  } catch {
    return 0;
  }
}

let programada = false;
/** Al abrir la app (1 minuto después, si pasó un día) y después se fija cada hora si ya pasó un día. */
export function programarRevision() {
  if (programada || process.env.FABRICA_SIN_REVISION === '1') return;
  programada = true;
  const tocar = () => {
    if (Date.now() - ultimaVez() < DIA_MS) return;
    revisarTodo().catch((e) => console.error('[fabrica] revisión diaria:', e?.message || e));
  };
  setTimeout(tocar, 60000).unref?.();
  setInterval(tocar, 3600000).unref?.();
}
