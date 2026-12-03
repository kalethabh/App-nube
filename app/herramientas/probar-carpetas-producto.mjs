// Pruebas de «Carpeta ligada a un producto» (lib/carpetas.js: crear con productoId, ligarProducto). Crea un producto y
// carpetas de mentira en temp/ con nombres propios y los quita al terminar.   node --test app/herramientas/probar-carpetas-producto.mjs
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { crear, ligarProducto, leer, listar, renombrar } from '../server/lib/carpetas.js';
import { PRODUCTOS, crearProducto, listarProductos } from '../server/lib/productos.js';
import { TEMP } from '../server/lib/rutas.js';

const sufijo = Math.random().toString(16).slice(2, 8);
const producto = `zz-prueba-${sufijo}`;
const creadas = [];
fs.mkdirSync(path.join(PRODUCTOS, producto), { recursive: true });
fs.writeFileSync(path.join(PRODUCTOS, producto, 'producto.json'), JSON.stringify({ id: producto, nombre: 'Producto de prueba' }));
after(() => {
  fs.rmSync(path.join(PRODUCTOS, producto), { recursive: true, force: true });
  for (const id of creadas) fs.rmSync(path.join(TEMP, '_carpetas', id), { recursive: true, force: true });
});

test('una carpeta nueva puede nacer ligada a un producto que existe', () => {
  const c = crear({ nombre: `Prueba ${sufijo} A`, productoId: producto });
  creadas.push(c.id);
  assert.equal(c.productoId, producto);
  assert.equal(listar().carpetas.find((x) => x.id === c.id).productoId, producto);
});

test('un producto que no existe se rechaza (404), al crear y al ligar', () => {
  assert.throws(() => crear({ nombre: `Prueba ${sufijo} B`, productoId: 'no-existe-nunca' }), { status: 404 });
  const c = crear({ nombre: `Prueba ${sufijo} C` });
  creadas.push(c.id);
  assert.equal(c.productoId, null);
  assert.throws(() => ligarProducto(c.id, '../../etc'), { status: 404 });
  assert.equal(leer(c.id).productoId, null);
});

test('ligar y soltar el producto no toca el nombre ni los archivos', () => {
  const c = crear({ nombre: `Prueba ${sufijo} D` });
  creadas.push(c.id);
  assert.equal(ligarProducto(c.id, producto).productoId, producto);
  assert.equal(leer(c.id).nombre, `Prueba ${sufijo} D`);
  assert.equal(ligarProducto(c.id, null).productoId, null);
  assert.equal(ligarProducto(c.id, '').productoId, null);
});

test('renombrar cambia solo el nombre: mismo id, mismo producto, y no deja repetir el de otra carpeta', () => {
  const a = crear({ nombre: `Prueba ${sufijo} E`, productoId: producto });
  const b = crear({ nombre: `Prueba ${sufijo} F` });
  creadas.push(a.id, b.id);
  const r = renombrar(a.id, `  Prueba   ${sufijo} G `);
  assert.equal(r.id, a.id);
  assert.equal(r.nombre, `Prueba ${sufijo} G`);
  assert.equal(r.productoId, producto);
  assert.ok(fs.existsSync(path.join(TEMP, '_carpetas', a.id, 'carpeta.json')));
  assert.throws(() => renombrar(b.id, `prueba ${sufijo} g`), { status: 409 });
  assert.equal(renombrar(a.id, `PRUEBA ${sufijo} G`).nombre, `PRUEBA ${sufijo} G`); // la misma, con otras mayúsculas, sí
  assert.throws(() => renombrar(a.id, '   '), { status: 400 });
});

test('un producto se crea sin anuncio (solo nombre) y sale en la lista de Productos', () => {
  const p = crearProducto({ nombre: `Producto suelto ${sufijo}` });
  try {
    assert.equal(p.tipo, 'fisico');
    const l = listarProductos().find((x) => x.id === p.id);
    assert.equal(l?.nombre, `Producto suelto ${sufijo}`);
    assert.equal(l.fichaLista, false);
    const c = crear({ nombre: `Prueba ${sufijo} H`, productoId: p.id });
    creadas.push(c.id);
    assert.equal(c.productoId, p.id);
  } finally {
    fs.rmSync(path.join(PRODUCTOS, p.id), { recursive: true, force: true });
  }
});
