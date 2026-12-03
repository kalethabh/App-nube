// Pruebas del «Logo» de cada producto (lib/productos.js: guardarLogo, rutaLogo, urlLogo). Crea un producto de mentira
// en temp/_productos y lo quita al terminar, con lo que haya mandado a la papelera.
//   ANUNCIOS_MODO_PRUEBA=1 node --test app/herramientas/probar-logo-producto.mjs
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { crearProducto, guardarLogo, rutaLogo, urlLogo, listarProductos, PRODUCTOS } from '../server/lib/productos.js';
import { rutaLogoProducto } from '../server/lib/modos-investigacion/index.js';
import { papelera } from '../server/lib/papelera-recuperable.js';

const AQUI = path.dirname(fileURLToPath(import.meta.url));
const sufijo = Math.random().toString(16).slice(2, 8);
const p = crearProducto({ nombre: `Zz logo ${sufijo}` });
const tmp = fs.mkdtempSync(path.join(PRODUCTOS, '..', `.zz-logo-${sufijo}-`));
const dims = (f) => execFileSync('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height', '-of', 'csv=p=0:s=x', f]).toString().trim();
after(() => {
  fs.rmSync(path.join(PRODUCTOS, p.id), { recursive: true, force: true });
  fs.rmSync(tmp, { recursive: true, force: true });
  for (const e of papelera.listar().elementos || []) if (e.detalle === `Zz logo ${sufijo}`) papelera.borrarParaSiempre(e.id);
});

test('sin logo: no hay ruta ni url', () => {
  assert.equal(rutaLogo(p.id), null);
  assert.equal(urlLogo(p.id), null);
  assert.equal(listarProductos().find((x) => x.id === p.id).logo, null);
});

test('un PNG chico queda tal cual en logo.png y lo ve Investigación', async () => {
  const bytes = fs.readFileSync(path.join(AQUI, '../public/kads-icono-180.png'));
  const r = await guardarLogo(p.id, bytes);
  assert.match(r.url, new RegExp(`^/api/productos/${p.id}/logo\\?v=\\d+$`));
  assert.deepEqual(fs.readFileSync(path.join(PRODUCTOS, p.id, 'logo.png')), bytes);
  assert.equal(rutaLogoProducto(p.id), path.join(PRODUCTOS, p.id, 'logo.png'));
  assert.equal(listarProductos().find((x) => x.id === p.id).logo, r.url);
});

test('un JPG grande se pasa a PNG de 800 px y el anterior va a la papelera', async () => {
  const jpg = path.join(tmp, 'grande.jpg');
  execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', '-f', 'lavfi', '-i', 'color=c=red:s=1600x400', '-frames:v', '1', jpg]);
  await guardarLogo(p.id, fs.readFileSync(jpg));
  const f = rutaLogo(p.id);
  assert.equal(fs.readFileSync(f).subarray(1, 4).toString('latin1'), 'PNG');
  assert.equal(dims(f), '800x200');
  const enPapelera = (papelera.listar().elementos || []).filter((e) => e.detalle === `Zz logo ${sufijo}` && e.tipo === 'logo-de-producto');
  assert.equal(enPapelera.length, 1);
  assert.deepEqual(fs.readdirSync(path.join(PRODUCTOS, p.id)).filter((n) => n.startsWith('.logo-')), []); // sin temporales
});

test('lo que no es una imagen se rechaza y no toca el logo que había', async () => {
  const antes = fs.readFileSync(rutaLogo(p.id));
  await assert.rejects(() => guardarLogo(p.id, Buffer.from('no soy un logo')), { status: 400 });
  await assert.rejects(() => guardarLogo(p.id, Buffer.alloc(0)), { status: 400 });
  await assert.rejects(() => guardarLogo('no-existe-nunca', antes), { status: 404 });
  assert.deepEqual(fs.readFileSync(rutaLogo(p.id)), antes);
});
