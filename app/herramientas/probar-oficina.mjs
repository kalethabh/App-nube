// Prueba de la oficina virtual (lib/oficina.js): qué agente hace cada paso y lo que arma para la pantalla.
//   node app/herramientas/probar-oficina.mjs
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { agenteDelPaso, oficina, AGENTES, LUGARES, _ultimoMedio } from '../server/lib/oficina.js';

const resultados = [];
const check = (nombre, ok, detalle) => {
  resultados.push(Boolean(ok));
  console.log(`${ok ? 'OK   ' : 'FALLA'} ${nombre}${ok ? '' : `\n      ${JSON.stringify(detalle)?.slice(0, 300)}`}`);
};
const casos = { imagenes: 'arte', persona: 'arte', 'revision-imagenes': 'calidad', 'revision-bloques': 'calidad', 'control-final': 'calidad', videos: 'video', bloques: 'video', 'voces-hosts': 'video', musica: 'video', voz: 'video', montaje: 'edicion', render: 'edicion', informe: 'edicion', 'recorte-host': 'edicion', validar: 'coordinacion', saldo: 'coordinacion', null: 'coordinacion' };
const mal = Object.entries(casos).filter(([p, a]) => agenteDelPaso(p === 'null' ? null : p) !== a);
check('Cada paso de producción va a su agente', !mal.length, mal.map(([p, a]) => `${p}: ${agenteDelPaso(p)} (esperaba ${a})`));
const d = await oficina();
check('La oficina trae todos sus agentes con su nombre, personaje, color, estado y listas', d.agentes.length === AGENTES.length && d.agentes.every((a) => a.nombre && a.avatar && /^#/.test(a.color) && ['libre', 'trabajando', 'te-necesita'].includes(a.estado) && Array.isArray(a.ahora) && Array.isArray(a.necesita) && Array.isArray(a.hechos)), d.agentes.map((a) => [a.id, a.estado]));
check('El estado sale de su trabajo: «te necesita» manda sobre «trabajando»', d.agentes.every((a) => (a.necesita.length ? a.estado === 'te-necesita' : a.ahora.length ? a.estado === 'trabajando' : a.estado === 'libre')));
check('El resumen cuenta lo mismo que los agentes', d.resumen.trabajando === d.agentes.filter((a) => a.estado === 'trabajando').length && typeof d.resumen.aprendizajes === 'number', d.resumen);
check('Cada agente trae si se ve como mujer u hombre (por defecto: Valentina, Lucía, Camila y Sofía mujer)', d.agentes.every((a) => ['mujer', 'hombre'].includes(a.genero)) && d.agentes.find((a) => a.id === 'guion').genero === 'hombre' || Boolean(d.configurada), d.agentes.map((a) => [a.id, a.genero]));
const lugares = d.zonas.map((z) => z.lugar);
check('Las salas traen su lugar (sin repetir), la de «Próximamente» (Landings y WhatsApp ya no) y los tipos para crear', d.zonas.length >= 8 && new Set(lugares).size === lugares.length && lugares.every((n) => n >= 0 && n < LUGARES) && d.zonas.filter((z) => z.pronto).map((z) => z.id).sort().join() === 'analisis' && d.tipos?.creativos && Array.isArray(d.ias), d.zonas.filter((z) => z.pronto));
check('Cada agente está en un departamento de la planta, con su estación y su aviso de IA caída (o null)', d.agentes.every((a) => d.zonas.some((z) => z.id === a.dep) && (a.dep === 'coordinacion' || a.estacion) && 'caida' in a && a.enEstacion), d.agentes.filter((a) => !d.zonas.some((z) => z.id === a.dep)).map((a) => a.id));
check('Las cadenas de producción: seis departamentos y cada estación con su agente', d.produccion.departamentos.length === 6 && d.produccion.departamentos.every((dep) => dep.estaciones.every((e) => d.agentes.some((a) => a.id === e.agente))));
check('Los departamentos en construcción tienen a sus agentes quietos («pronto»)', d.agentes.filter((a) => ['analisis'].includes(a.dep)).every((a) => a.enEstacion === 'pronto'));
check('Los agentes de Landings ya no dicen «Próximamente» ni están quietos', d.agentes.filter((a) => a.dep === 'landing').every((a) => a.enEstacion !== 'pronto' && !/próximamente/i.test(a.hace || '')) && !d.produccion.departamentos.find((x) => x.id === 'landing').pronto, d.agentes.filter((a) => a.dep === 'landing').map((a) => [a.id, a.enEstacion, a.hace]));
{
  // (2026-12-01a) una landing pasa por su cadena según su estado y su progreso
  const { _paraPruebas: pp, estacionDeLanding } = await import('../server/lib/oficina-produccion.js');
  const t1 = pp.trabajoDeLanding({ id: 'l1', modo: 'adaptar', estado: 'trabajando', progreso: ['Leyendo la página…', 'Cambió 12 textos.', 'Imagen 1 de 3 lista.'], imagenesEstado: [{ estado: 'error' }] });
  check('Landing adaptándose: diseño trabajando, lo anterior hecho y la imagen que faltó como corrección', t1.actual === 'l-diseno' && t1.estaciones['l-diseno'] === 'trabajando' && t1.estaciones['l-copy'] === 'hecho' && t1.estaciones['l-desarrollo'] === 'pendiente' && t1.correcciones['l-diseno'] === 1 && t1.estado === 'activo', t1);
  const t2 = pp.trabajoDeLanding({ id: 'l2', modo: 'tal-cual', estado: 'midiendo', progreso: [], analizar: false });
  check('Copia tal cual midiendo: pruebas revisando y sin pasar por textos ni imágenes', t2.estaciones['l-pruebas'] === 'revisando' && t2.estaciones['l-desarrollo'] === 'hecho' && t2.estaciones['l-copy'] === 'pendiente' && t2.estaciones['l-diseno'] === 'pendiente', t2);
  const t3 = pp.trabajoDeLanding({ id: 'l3', modo: 'crear', estado: 'error', error: 'Sin saldo', progreso: ['Cambió 5 textos.'] });
  check('Landing con error: la estación donde se frenó en rojo con su mensaje', t3.estado === 'error' && t3.estaciones['l-copy'] === 'error' && t3.error.mensaje === 'Sin saldo', t3);
  const t4 = pp.trabajoDeLanding({ id: 'l4', modo: 'adaptar', estado: 'lista', progreso: ['Lista.'] });
  check('Landing lista: toda la cadena hecha y el enlace a su proyecto', t4.estado === 'listo' && Object.values(t4.estaciones).every((v) => v === 'hecho') && t4.href === '#/landings?proyecto=l4', t4);
  check('Sin progreso: la copia empieza armando y las demás leyendo el producto', estacionDeLanding({ modo: 'tal-cual' }) === 'l-desarrollo' && estacionDeLanding({ modo: 'crear' }) === 'l-investigacion' && estacionDeLanding({ estado: 'analizando' }) === 'l-conversion');
}
{
  // (2026-12-01a) los votos del semáforo: las referencias del MISMO producto van arriba, cada grupo de la más nueva a la más vieja
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'votos-'));
  const { TEMP } = await import('../server/lib/rutas.js');
  const archivo = path.join(TEMP, '_oficina', 'votos-imagenes.json');
  const antes = fs.existsSync(archivo) ? fs.readFileSync(archivo) : null;
  fs.mkdirSync(path.dirname(archivo), { recursive: true });
  const votos = [
    { id: 'a', productoId: 'otro', voto: 'bien', titular: 'Otro viejo' },
    { id: 'b', productoId: 'mio', voto: 'bien', titular: 'Mío viejo' },
    { id: 'c', productoId: 'otro', voto: 'bien', titular: 'Otro nuevo' },
    { id: 'd', productoId: 'mio', voto: 'bien', titular: 'Mío nuevo' },
  ];
  fs.writeFileSync(archivo, JSON.stringify({ votos }));
  try {
    const { _paraPruebas: pv, leccionesParaElModelo } = await import('../server/lib/oficina-votos.js');
    const orden = pv.deEste('mio').map((x) => x.id).join('');
    check('Votos: primero los de este producto (nuevo → viejo), después los de otros', orden === 'dbca', orden);
    const texto = leccionesParaElModelo('mio');
    check('Las lecciones para el modelo nombran primero los titulares propios', texto.indexOf('Mío nuevo') > -1 && texto.indexOf('Mío nuevo') < texto.indexOf('Otro nuevo'), texto);
  } finally {
    if (antes) fs.writeFileSync(archivo, antes);
    else fs.rmSync(archivo, { force: true });
    fs.rmSync(tmp, { recursive: true, force: true });
  }
}
// (2026-11-28a) la oficina usa el diseño de la app: sin el lima de la marca vieja en sus archivos de pantalla
{
  const carpeta = new URL('../src/pantallas/oficina/', import.meta.url);
  const limas = /#(a3e635|a3ff12|9df626|bef264|84cc16)\b|163,\s*(255,\s*18|230,\s*53)/i;
  const conLima = fs.readdirSync(carpeta).filter((f) => /\.(jsx?|css)$/.test(f) && limas.test(fs.readFileSync(new URL(f, carpeta), 'utf8')));
  check('Los archivos de la oficina no traen el lima de la marca vieja (todo sale del tema)', !conLima.length, conLima);
  const css = fs.readFileSync(new URL('oficina.css', carpeta), 'utf8');
  check('Los paneles ya no se fuerzan a oscuro y la escena lee su paleta del tema', !/color-scheme:\s*dark/.test(css) && /--of-panel/.test(css) && fs.readFileSync(new URL('Oficina3D.jsx', carpeta), 'utf8').includes('paletaDeEscena'), null);
  // (2026-12-02) tema-juego.css se retiró con la Ciudad creativa: la oficina toma todo de tokens.css y oficina.css
  check('La oficina ya no depende de tema-juego.css (se retiró)', !fs.existsSync(new URL('../src/estilos/tema-juego.css', import.meta.url)), null);
}
// la pantalla grande: el último clip o imagen (el más nuevo, sin los vacíos)
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'oficina-'));
fs.mkdirSync(path.join(dir, 'img'));
fs.mkdirSync(path.join(dir, 'video'));
fs.writeFileSync(path.join(dir, 'img', 'toma-1.png'), Buffer.alloc(5000));
fs.writeFileSync(path.join(dir, 'video', 'vacio.mp4'), Buffer.alloc(10));
const ahora = Date.now() / 1000;
fs.utimesSync(path.join(dir, 'img', 'toma-1.png'), ahora - 60, ahora - 60);
let v = _ultimoMedio(dir, ['video', 'img'], '/archivos/anuncio/x');
check('La pantalla muestra la última imagen (un archivo vacío no cuenta)', v?.tipo === 'imagen' && /\/img\/toma-1\.png\?v=/.test(v.url), v);
fs.writeFileSync(path.join(dir, 'video', 'clip-2.mp4'), Buffer.alloc(5000));
v = _ultimoMedio(dir, ['video', 'img'], '/archivos/anuncio/x');
check('…y el clip cuando hay uno más nuevo', v?.tipo === 'video' && /clip-2\.mp4/.test(v.url), v);
fs.rmSync(dir, { recursive: true, force: true });
const ok = resultados.filter(Boolean).length;
console.log(`\n${ok}/${resultados.length} OK`);
process.exit(ok === resultados.length ? 0 : 1);
