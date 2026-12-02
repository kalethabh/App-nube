// Pruebas de «Carpeta ligada a un producto» (lib/carpetas.js: crear con productoId, ligarProducto). Crea un producto y
// carpetas de mentira en temp/ con nombres propios y los quita al terminar.   node --test app/herramientas/probar-carpetas-producto.mjs
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { crear, ligarProducto, leer, listar } from '../server/lib/carpetas.js';
import { PRODUCTOS } from '../server/lib/productos.js';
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
