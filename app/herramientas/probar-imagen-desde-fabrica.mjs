// Prueba de los estáticos de la Fábrica (lib/imagen-ads/desde-fabrica.js, 2026-12-04). Modo prueba, sin gastar, sin
// la IA ni kie.ai:
//   node app/herramientas/probar-imagen-desde-fabrica.mjs
// Comprueba: el pedido lleva etapa, formato, ángulo, gancho y avatar; «Producir» un estático crea un lote BORRADOR
// (no arranca, no cobra) con lo de la Fábrica en el brief y en la vista del lote; un estático ganador se escala solo si
// se puede (marcado, empezado, sin plantillas) y abre su lote con la ventana de escalar; si ya no se puede, hace un
// lote nuevo; y nunca acepta una recomendación de video. Usa un producto de prueba en un puerto de prueba y lo borra.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

process.env.ANUNCIOS_MODO_PRUEBA = '1';
process.env.ANUNCIOS_NO_RETOMAR = '1';
process.env.PUERTO = '4479'; // app de prueba: sus lotes y productos no se mezclan con los tuyos
const APP = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const RAIZ = path.resolve(APP, '..');
const L = (f) => import(path.join(APP, 'server', 'lib', 'imagen-ads', f));
const F = await L('desde-fabrica.js');
const { leerBrief } = await L('lotes.js');
const { carpetaDe } = await L('disco.js');
const { vistaDelLote } = await L('estado.js');
const { leerConductor } = await import(path.join(APP, 'server', 'lib', 'conductor.js'));

let fallas = 0;
let pasan = 0;
const ok = (c, que, x) => {
  if (c) pasan++;
  else fallas++;
  console.log(`${c ? '  ok ' : '  MAL'}  ${que}${c || x === undefined ? '' : `\n        ${JSON.stringify(x).slice(0, 500)}`}`);
};
const lanza = async (fn) => {
  try {
    await fn();
    return null;
  } catch (e) {
    return e;
  }
};

// un producto de prueba con su foto (PNG de 1×1), solo para esta app de prueba
const productoId = `fabrica-img-${crypto.randomBytes(3).toString('hex')}`;
const dirProducto = path.join(RAIZ, 'temp', '_productos', productoId);
fs.mkdirSync(path.join(dirProducto, 'fotos'), { recursive: true });
fs.writeFileSync(path.join(dirProducto, 'fotos', '1.png'), Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8DwHwAFBQIAX8jx0gAAAABJRU5ErkJggg==', 'base64'));
fs.writeFileSync(path.join(dirProducto, 'producto.json'), JSON.stringify({ id: productoId, nombre: 'Gotas de prueba', tipo: 'fisico', fotos: ['fotos/1.png'], creado: new Date().toISOString(), puerto: 4479 }));
const creados = [];

const rec = {
  id: 'rec-prueba-1',
  producto: productoId,
  tipo: 'estatico',
  accion: 'estatico',
  estilo: 'estatico',
  etapa: 'BOFU',
  formato: 'Estático de precio, regalo, fecha límite y urgencia',
  angulo: 'Mecanismo de absorción',
  gancho: 'Por qué las gotas sí llegan',
  avatar: 'Yuliana',
  cantidad: 3,
  regla: 'E3',
  porque: 'Para cerrar la venta: darles una razón para comprar ahora.',
};

try {
  console.log('El pedido');
  const t = F.pedidoFabrica(rec);
  ok(/BOFU/.test(t) && /precio, regalo/.test(t) && /Mecanismo de absorción/.test(t) && /gotas sí llegan/.test(t) && /Yuliana/.test(t), 'Lleva etapa, formato, ángulo, gancho y avatar de la Fábrica', t);
  ok(F.pedidoFabrica({ formato: 'x'.repeat(5000), angulo: 'y'.repeat(5000) }).length <= 1500, 'Tiene tope de largo');

  console.log('Lote nuevo');
  ok((await lanza(() => F.producirEstatico({ ...rec, tipo: 'video', accion: 'nuevo' })))?.status === 400, 'Una recomendación de video no entra acá');
  const r1 = await F.producirEstatico(rec);
  creados.push(r1.lote);
  const b1 = leerBrief(carpetaDe(r1.lote));
  ok(r1.ir === `/imagenes/${encodeURIComponent(r1.lote)}` && !r1.escalar, 'Crea un lote y lo abre', r1);
  ok(!leerConductor(r1.lote), 'Queda en borrador: no arranca ni cobra hasta que lo arranques con su costo');
  ok(b1.productoId === productoId && b1.cantidad === 3 && JSON.stringify(b1.formatos) === '["1:1"]', 'Con el producto, la cantidad del plan y solo cuadrado (el costo que mostró la Fábrica)', { cantidad: b1.cantidad, formatos: b1.formatos });
  ok(b1.fabrica?.id === 'rec-prueba-1' && b1.fabrica.etapa === 'BOFU' && b1.fabrica.angulo === 'Mecanismo de absorción' && b1.fabrica.regla === 'E3', 'El brief guarda lo de la Fábrica', b1.fabrica);
  ok(/Pedido de la Fábrica/.test(b1.datos.adicional) && b1.datos.pais === 'Colombia' && b1.datos.nombre === 'Gotas de prueba', 'La estrategia lo lee en «Información adicional»', b1.datos);
  ok(b1.intencion?.tipo === 'explorar_ideas' || b1.intencion === 'explorar_ideas', 'Intención: explorar ideas (conceptos nuevos)', b1.intencion);
  ok(b1.desde0 && !b1.agente, 'Sin investigación del producto va por «Desde 0» (con investigación, por el agente)', { desde0: b1.desde0, agente: b1.agente });
  const vista = vistaDelLote({ lote: r1.lote, carpeta: carpetaDe(r1.lote), brief: b1, modoPrueba: true });
  ok(vista.brief.fabrica?.formato === rec.formato && vista.conductor.estado === 'borrador', 'La pantalla del lote recibe lo de la Fábrica y lo ve como borrador', vista.brief);
  const muchas = await F.producirEstatico({ ...rec, id: 'rec-prueba-2', cantidad: 500 });
  creados.push(muchas.lote);
  ok(leerBrief(carpetaDe(muchas.lote)).cantidad === 100, 'La cantidad no pasa el máximo de un lote');
  ok((await lanza(() => F.producirEstatico({ ...rec, producto: 'no-existe-xx' })))?.status === 409, 'Sin producto con foto, avisa y no crea nada');

  console.log('Escalar un estático ganador');
  const base = r1.lote;
  const funciona = [{ origen: { lote: base, pieza: 'V01_1x1' }, titulo: 'Mi ganador' }];
  const deps = (x = {}) => ({ listarFunciona: () => funciona, leerConductor: () => ({ estado: 'listo' }), esLoteDeEstaApp: () => true, planEscalar: () => ({}), ...x });
  const g = await F.ganadorEstatico(productoId, deps());
  ok(g?.lote === base && g.v === 'V01' && g.titulo === 'Mi ganador', 'Encuentra el estático marcado con «Me funciona»', g);
  ok((await F.ganadorEstatico(productoId, deps({ leerConductor: () => null }))) === null, 'Un lote que no empezó no se escala');
  ok((await F.ganadorEstatico(productoId, deps({ planEscalar: () => { throw new Error('no lista'); } }))) === null, 'Si la imagen no está lista (o el lote se está creando), no se escala');
  ok((await F.ganadorEstatico(productoId, deps({ esLoteDeEstaApp: () => false }))) === null, 'Un lote de otra app no se escala');
  ok((await F.ganadorEstatico(productoId, deps({ listarFunciona: () => [{ origen: { lote: base, pieza: 'nada' } }] }))) === null, 'Una pieza rara no se escala');
  const recG = { ...rec, id: 'rec-prueba-3', accion: 'variar-estatico', regla: 'G1', origen: base, origenV: 'V01', cantidad: 4 };
  const r2 = await F.producirEstatico(recG, deps());
  ok(r2.lote === base && r2.escalar === 'V01' && /\?escalar=V01&cantidad=4&fabrica=rec-prueba-3$/.test(r2.ir), 'Abre su lote con «Escalar este ganador» lista (el costo se confirma ahí)', r2);
  const r3 = await F.producirEstatico({ ...recG, cantidad: 50 }, deps());
  ok(/cantidad=10&/.test(r3.ir), 'Escalar no pasa de 10 variaciones', r3.ir);
  const r4 = await F.producirEstatico(recG, deps({ planEscalar: () => { throw new Error('ya no'); } }));
  creados.push(r4.lote);
  ok(r4.lote !== base && !r4.escalar && leerBrief(carpetaDe(r4.lote))?.fabrica?.id === 'rec-prueba-3', 'Si el ganador ya no se puede escalar, hace un lote nuevo con lo mismo', r4);
} finally {
  for (const l of creados) if (l && l.startsWith('_img-')) fs.rmSync(carpetaDe(l), { recursive: true, force: true });
  fs.rmSync(dirProducto, { recursive: true, force: true });
}

console.log(`\n${pasan} pasan, ${fallas} fallan`);
process.exit(fallas ? 1 : 0);
