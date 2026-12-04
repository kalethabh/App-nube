// Página de muestra de la Oficina v3 tal como está en la app: la misma escena (app/src/pantallas/oficina/torre3d/escena.js)
// y el mismo adaptador (aEscena de torre/datos.js), con un encargo simulado que el usuario mueve con botones.
// Se arma con:  node diseno/herramientas/oficina-v3/armar.mjs  → oficina-v3.html (un solo archivo, sin CDN)
import { crearEscena } from '../../../app/src/pantallas/oficina/torre3d/escena.js';
import { aEscena } from '../../../app/src/pantallas/oficina/torre/datos.js';
import BASE from './base.json';

const $ = (id) => document.getElementById(id);
const CADENA = ['guion', 'v-plan', 'arte', 'video', 'edicion', 'calidad'];
const datos = JSON.parse(JSON.stringify(BASE));
const ag = (id) => datos.agentes.find((a) => a.id === id);
const poner = (id, cambios) => Object.assign(ag(id), cambios);
const trabajar = (id, titulo, detalle, en = 'trabajando') => poner(id, { enEstacion: en, estado: 'trabajando', ahora: [{ titulo, detalle }] });
const soltar = (id) => poner(id, { enEstacion: 'libre', estado: 'libre', ahora: [] });
const terminar = (id) => {
  ag(id).hechos = [...(ag(id).hechos || []), { titulo: 'Pieza', cuando: new Date().toISOString() }];
  soltar(id);
};
// ambiente: Imagen y Landing con algo en marcha
trabajar('i-generacion', 'Lote de 6 imágenes', 'Imagen 3 de 6');
trabajar('i-revision', 'Lote de 6 imágenes', 'Revisando', 'revisando');
trabajar('l-copy', 'Landing Sérum', 'Cambió 8 textos');

let escena;
let paso = null; // índice en CADENA del que trabaja, o 'revision'
let t = 0;
const DUR = [3.4, 3.0, 3.6, 4.0, 3.8, 2.8];
const pintar = () => {
  const m = aEscena(datos);
  escena?.datos(m);
  const v = ag('coordinacion');
  $('dale').hidden = !v.necesita.length;
  $('aprobar').hidden = paso !== 'revision';
  $('encargo').disabled = paso !== null || v.necesita.length > 0;
  $('estado').textContent =
    v.necesita.length ? 'Valentina espera tu «Dale» (Coordinación en rojo)'
    : paso === 'revision' ? 'Tomás pide tu revisión (Video en rojo)'
    : paso !== null ? `${ag(CADENA[paso]).nombre} trabaja · etapa ${paso + 1} de 6`
    : 'Sin encargos de video en marcha';
};
$('encargo').onclick = () => {
  poner('coordinacion', { estado: 'te-necesita', necesita: [{ titulo: 'Anuncio Pixar de la crema', detalle: 'Cuesta $1,20. ¿Lo produzco?' }] });
  pintar();
};
$('dale').onclick = () => {
  poner('coordinacion', { estado: 'libre', necesita: [] });
  paso = 0;
  t = 0;
  trabajar(CADENA[0], 'Crema de colágeno · Pixar', 'Escena 1 de 5');
  pintar();
};
$('aprobar').onclick = () => {
  poner('calidad', { necesita: [], estado: 'libre' });
  terminar('calidad');
  paso = null;
  pintar();
};
$('bien').onclick = () => window.dispatchEvent(new CustomEvent('kads:oficina-voto', { detail: { voto: 'bien' } }));
$('mal').onclick = () => window.dispatchEvent(new CustomEvent('kads:oficina-voto', { detail: { voto: 'mal' } }));
for (const b of document.querySelectorAll('[data-ver]')) b.onclick = () => escena?.ver(b.dataset.ver);
$('mas').onclick = () => escena?.acercar(0.82);
$('menos').onclick = () => escena?.acercar(1.22);
$('dia').onclick = () => {
  const si = document.body.dataset.dia !== '1';
  document.body.dataset.dia = si ? '1' : '0';
  escena?.dia(si);
};
setInterval(() => {
  if (typeof paso !== 'number') return;
  t += 0.25;
  const id = CADENA[paso];
  if (paso < 5) {
    if (t >= DUR[paso]) {
      terminar(id);
      paso++;
      t = 0;
      trabajar(CADENA[paso], 'Crema de colágeno · Pixar', `Paso ${paso + 1} de 6`, paso === 5 ? 'revisando' : 'trabajando');
      pintar();
    }
  } else if (t >= DUR[5]) {
    soltar(id);
    poner('calidad', { estado: 'te-necesita', enEstacion: 'esperando', necesita: [{ titulo: 'Revisa el anuncio' }] });
    paso = 'revision';
    pintar();
  }
}, 250);

crearEscena($('escena'), {
  modelo: aEscena(datos),
  alElegir: (x) => {
    if (x.tipo === 'piso') escena.ver(x.id === 'video' ? 'video' : x.id);
    else escena.agente(x.id, ag(x.id)?.dep);
    $('elegido').textContent = x.tipo === 'agente' ? `${ag(x.id)?.nombre} · ${ag(x.id)?.rol}` : '';
  },
  alPasar: (x) => {
    const e = $('encima');
    e.hidden = !x;
    if (!x) return;
    e.textContent = x.tipo === 'agente' ? `${ag(x.id)?.nombre || x.id} · ${ag(x.id)?.rol || ''}` : x.id;
    e.style.left = `${x.x + 14}px`;
    e.style.top = `${x.y - 30}px`;
  },
}).then((e) => {
  escena = e;
  window.__oficinaV3 = e;
  e.margen({ derecha: 0, arriba: 0, abajo: 0 });
  pintar();
});
