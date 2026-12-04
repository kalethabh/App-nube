// Prueba que la app no se vuelva a armar (ni pida recargar) en bucle cuando hay archivos con fecha «del futuro»
// (2026-12-04, lib/interfaz.js). Trabaja en una carpeta temporal con un «npm run build» de mentira: no toca app/.
//
//   node app/herramientas/probar-interfaz-firma.mjs
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { _paraPruebas, interfazVieja, rearmarInterfaz, estadoInterfaz } from '../server/lib/interfaz.js';

let fallas = 0;
let total = 0;
const ok = (cond, texto) => {
  total++;
  console.log(`  ${cond ? '✓' : '✗'} ${texto}`);
  if (!cond) fallas++;
};
const dormir = (ms) => new Promise((r) => setTimeout(r, ms));

const raiz = fs.mkdtempSync(path.join(os.tmpdir(), 'kads-interfaz-'));
fs.mkdirSync(path.join(raiz, 'src'));
fs.mkdirSync(path.join(raiz, 'dist'));
// el «armado» de mentira: vuelve a escribir dist/index.html (vite también vacía dist)
fs.writeFileSync(
  path.join(raiz, 'package.json'),
  JSON.stringify({ name: 'prueba', private: true, scripts: { build: `node -e "const fs=require('fs');fs.rmSync('dist',{recursive:true,force:true});fs.mkdirSync('dist');fs.writeFileSync('dist/index.html','<div id=root></div>')"` } })
);
const futuro = new Date(Date.now() + 5 * 3600 * 1000); // 5 horas adelante: como un zip de otro huso horario
const pasado = new Date(Date.now() - 3600 * 1000);
const archivo = path.join(raiz, 'src', 'App.jsx');
fs.writeFileSync(archivo, 'export default 1;');
fs.writeFileSync(path.join(raiz, 'index.html'), '<html></html>');
fs.utimesSync(archivo, futuro, futuro);
fs.utimesSync(path.join(raiz, 'index.html'), pasado, pasado);
fs.writeFileSync(path.join(raiz, 'dist', 'index.html'), '<div id=root></div>'); // la armó el lanzador, ahora
_paraPruebas(raiz);

try {
  console.log('\nArchivos con fecha del futuro, interfaz recién armada por el lanzador');
  ok(interfazVieja() === false, 'no la da por vieja (antes: sí, cada 30 s, para siempre)');
  ok(fs.existsSync(path.join(raiz, 'dist', '.firma-fuentes.json')), 'anota la firma de los archivos de ese momento');
  ok(interfazVieja() === false, 'a la siguiente mirada sigue al día');

  console.log('\nLlega una pantalla nueva (cambia un archivo, aunque su fecha siga en el futuro)');
  fs.writeFileSync(archivo, 'export default 2; // nueva');
  fs.utimesSync(archivo, futuro, futuro);
  ok(interfazVieja() === true, 'la nota como vieja');
  const armadaAntes = estadoInterfaz().armada;
  await dormir(20);
  const bien = await rearmarInterfaz();
  ok(bien === true, 'se vuelve a armar');
  ok(estadoInterfaz().armada !== armadaAntes || fs.existsSync(path.join(raiz, 'dist', '.firma-fuentes.json')), 'queda la firma del armado nuevo');
  ok(interfazVieja() === false, 'después de armar queda al día (sin bucle)');
  ok(interfazVieja() === false, 'y sigue al día en la mirada siguiente');

  console.log('\nArchivos con fechas normales (lo de siempre)');
  const otro = path.join(raiz, 'src', 'Otra.jsx');
  fs.writeFileSync(otro, 'export const x = 1;');
  ok(interfazVieja() === true, 'un archivo nuevo se nota');
  await rearmarInterfaz();
  ok(interfazVieja() === false, 'armada otra vez, queda al día');

  console.log('\nEl lanzador vuelve a armar (dist sin firma) y después llega un cambio con fecha normal');
  fs.rmSync(path.join(raiz, 'dist'), { recursive: true, force: true });
  fs.mkdirSync(path.join(raiz, 'dist'));
  fs.writeFileSync(path.join(raiz, 'dist', 'index.html'), '<div id=root></div>');
  ok(interfazVieja() === false, 'recién armada: al día');
  await dormir(1200);
  fs.writeFileSync(otro, 'export const x = 2;');
  ok(interfazVieja() === true, 'el cambio se nota por la firma');

  console.log('\nSin dist armada');
  fs.rmSync(path.join(raiz, 'dist'), { recursive: true, force: true });
  ok(interfazVieja() === false, 'sin interfaz armada no dice nada (como antes)');
} finally {
  fs.rmSync(raiz, { recursive: true, force: true });
}

console.log(`\n${total - fallas}/${total} pasaron`);
process.exit(fallas ? 1 : 0);
