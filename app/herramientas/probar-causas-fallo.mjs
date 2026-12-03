// Prueba de las causas de fallo del motor (sin gastar nada: servidor local que no contesta, claves falsas).
//   node app/herramientas/probar-causas-fallo.mjs
import http from 'node:http';
import assert from 'node:assert/strict';

process.env.ANUNCIOS_MODO_PRUEBA = '1';
process.env.KIE_API_KEY = 'clave-falsa-de-prueba';
process.env.KIE_TOPE_CONSULTA_MS = '300';

let ok = 0;
const prueba = async (nombre, fn) => {
  await fn();
  ok++;
  console.log(`  ok  ${nombre}`);
};

// Un servidor que acepta la conexion y nunca contesta (una conexion muerta).
const mudo = http.createServer(() => {});
await new Promise((r) => mudo.listen(0, '127.0.0.1', r));
process.env.KIE_BASE_URL = `http://127.0.0.1:${mudo.address().port}`;

const { clasificarFallo, causaDeFallo } = await import('../server/lib/procesos.js');
const { consultarTarea } = await import('../../produccion/kie-client.js');

const CIERRE = `
=== Produccion — x: resumen ===
  Imagenes:    SE DETUVO (codigo 1), nada nuevo, en 51 s
  Algo no salio. El detalle esta arriba, en las lineas [img], [voz] o [vid] que dicen que paso.
  Lo ya hecho no se paga otra vez, y las tareas que seguian en kie se retoman.
  Si lo frenó el filtro de contenido de kie, volver a correr no alcanza: el mensaje de arriba dice qué hacer.`;

await prueba('el cierre fijo de producir.js no se lee como rechazo por contenido', () => {
  assert.equal(clasificarFallo(CIERRE), 'otro');
  assert.equal(clasificarFallo('  Si el motivo es un rechazo por contenido, volver a correr no alcanza: ese mensaje dice que hacer.'), 'otro');
  assert.equal(causaDeFallo(CIERRE), null);
});

await prueba('un rechazo por contenido de verdad se sigue leyendo como tal', () => {
  assert.equal(clasificarFallo(`  !  toma 3 fallo con los dos modelos (x). El modelo rechazo por contenido.${CIERRE}`), 'contenido');
});

await prueba('un corte de red o un tiempo agotado se leen como red (se reintentan solos)', () => {
  assert.equal(clasificarFallo(`ECONNRESET${CIERRE}`), 'red');
  assert.equal(clasificarFallo(`TimeoutError: The operation was aborted due to timeout${CIERRE}`), 'red');
});

await prueba('consultar una tarea a una conexion muerta se corta a los 300 ms como error pasajero', async () => {
  const t0 = Date.now();
  await assert.rejects(consultarTarea('abc'), (e) => e.pasajero === true);
  assert.ok(Date.now() - t0 < 5000, 'tardo demasiado en cortar');
});

mudo.closeAllConnections?.();
mudo.close();
console.log(`\n${ok}/4 pruebas pasaron.`);
process.exit(0);
