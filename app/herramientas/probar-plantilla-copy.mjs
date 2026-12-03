// Prueba de la plantilla de landing del método de copy (lib/landings/plantilla-copy.js). Sin IA, sin cobro.
//   ANUNCIOS_MODO_PRUEBA=1 node app/herramientas/probar-plantilla-copy.mjs
import assert from 'node:assert/strict';
import { SECCIONES, armarPlantillaCopy, conectarCerebro, briefParaIA, bloqueOferta, FALTA_DATO } from '../server/lib/landings/plantilla-copy.js';

process.env.ANUNCIOS_MODO_PRUEBA = '1';
let ok = 0;
const prueba = (nombre, fn) => {
  fn();
  ok++;
  console.log(`✓ ${nombre}`);
};

// el bloque «para el copy» resuelto, como lo devuelve paraCopyDe (lib/investigacion-para-copy.js)
const pc = {
  avatar: { nombre: 'Marcela', apodo: 'la que se siente inflada todo el día' },
  deseo_central: { texto: 'volver a ponerse sus jeans sin pena' },
  dolores: [{ id: 'D1', texto: 'la barriga hinchada después de almorzar' }],
  deseos: [{ id: 'S1', texto: 'sentirse liviana' }],
  frases: [
    { id: 'F1', texto: 'Ya no me desabrocho el pantalón después de comer', fuente: 'Reseña en Amazon', estado: 'respaldado' },
    { id: 'F2', texto: 'me siento rara', fuente: '', estado: 'hipotesis' },
  ],
  tiempos: [
    { id: 'T1', resultado: 'Barriga menos hinchada', tiempo: '14 días' },
    { id: 'T2', resultado: 'Digestión más ligera', tiempo: '7 días' },
  ],
};
const producto = { nombre: 'Flora Digest', dosis: '2 cápsulas al día' };

prueba('las 6 secciones en orden, alineadas con el agente de copy', () => {
  assert.deepEqual(SECCIONES.map((s) => s.id), ['hero', 'dolor', 'beneficios', 'uso', 'resenas', 'oferta']);
});

prueba('cada título sigue beneficio + tiempo + deseo, con el beneficio en negrita', () => {
  const pl = armarPlantillaCopy({ producto, pc, precio: '189900' });
  const hero = pl.secciones.find((s) => s.id === 'hero');
  assert.equal(hero.titulo, '**Barriga menos hinchada** en 14 días: volver a ponerse sus jeans sin pena');
  assert.deepEqual(hero.partes, { beneficio: 'Barriga menos hinchada', tiempo: '14 días', deseo: 'volver a ponerse sus jeans sin pena' });
  assert.match(pl.secciones.find((s) => s.id === 'beneficios').titulo, /Digestión más ligera\*\* en 7 días/);
  assert.equal(pl.origen, 'plantilla');
});

prueba('cada sección trae la instrucción de su imagen, que muestra su título y nunca antes y después', () => {
  const pl = armarPlantillaCopy({ producto, pc, precio: '189900' });
  for (const s of pl.secciones) {
    for (const k of ['quien', 'que_se_ve', 'donde', 'emocion', 'texto']) assert.ok(s.imagen[k], `${s.id}: falta imagen.${k}`);
    assert.match(s.imagen.texto, /Sin antes y después/);
    assert.doesNotMatch(JSON.stringify(s.imagen), /\{\w+\}/, `${s.id}: quedó una marca sin llenar`);
  }
  const hero = pl.secciones.find((s) => s.id === 'hero');
  assert.match(hero.imagen.texto, /Barriga menos hinchada en 14 días/);
  assert.match(hero.imagen.quien, /Marcela/);
  assert.match(pl.secciones.find((s) => s.id === 'uso').imagen.que_se_ve, /2 cápsulas al día/);
});

prueba('el bloque de oferta va solo en portada y oferta, con el precio real', () => {
  const pl = armarPlantillaCopy({ producto, pc, precio: '189900' });
  const con = pl.secciones.filter((s) => s.bloque_oferta).map((s) => s.id);
  assert.deepEqual(con, ['hero', 'oferta']);
  assert.equal(pl.secciones[0].bloque_oferta, 'Tratamiento completo x3 $189.900');
});

prueba('reseñas: solo frases reales con fuente, palabra por palabra', () => {
  const pl = armarPlantillaCopy({ producto, pc });
  const r = pl.secciones.find((s) => s.id === 'resenas');
  assert.deepEqual(r.resenas, [{ texto: 'Ya no me desabrocho el pantalón después de comer', fuente: 'Reseña en Amazon' }]);
});

prueba('sin datos no inventa: marca «[falta dato: …]» y lo lista', () => {
  const pl = armarPlantillaCopy({ producto: { nombre: 'X' }, pc: { avatar: {}, deseo_central: {}, dolores: [], frases: [], tiempos: [] } });
  assert.match(pl.secciones[0].titulo, /\[falta dato: beneficio principal\]\*\* en \[falta dato: tiempo\]: \[falta dato: deseo central\]/);
  assert.equal(pl.secciones[0].bloque_oferta, 'Tratamiento completo x3 [falta dato: precio]');
  for (const f of ['beneficio principal', 'tiempo', 'deseo central', 'precio', 'frases reales de clientes', 'dolor principal']) assert.ok(pl.faltan_datos.includes(f), `falta listar ${f}`);
  assert.doesNotMatch(JSON.stringify(pl), /\$\d/);
});

prueba('investigación de antes del método (sin tiempos): usa su beneficio principal y marca el tiempo', () => {
  const pl = armarPlantillaCopy({ producto, pc: { avatar: {}, deseo_central: { texto: 'sentirse segura' }, beneficio_principal: 'Digestión ligera', dolores: [], frases: [], tiempos: [] } });
  assert.equal(pl.secciones[0].titulo, '**Digestión ligera** en [falta dato: tiempo]: sentirse segura');
  assert.match(pl.secciones.find((s) => s.id === 'beneficios').titulo, /falta dato: beneficio principal/);
});

prueba('conectarCerebro pone los textos del paquete de la cuenta B y guarda las alternativas', () => {
  const pl = armarPlantillaCopy({ producto, pc, precio: '189900' });
  const vis = (que) => ({ quien: 'Marcela', que_se_ve: que, donde: 'su cocina', emocion: 'alivio', texto: `Muestra ${que}` });
  const paquete = {
    faltan_datos: [],
    partes: [
      { destino: 'landing', seccion: 'hero', bloque_oferta: 'Tratamiento completo x3 $189.900', opciones: [
        { titulo: '**Barriga desinflada** en 14 días', subtitulo: 'y tus jeans otra vez', tiempo: '14 días', deseo: 'jeans', instruccion_visual: vis('su barriga plana con el jean abrochado') },
        { titulo: 'Otra opción **B**', subtitulo: '', instruccion_visual: vis('b') },
      ] },
      { destino: 'landing', seccion: 'dolor', opciones: [{ titulo: '**Sin hinchazón** después de almorzar en 7 días', instruccion_visual: vis('la mesa del almuerzo') }] },
      { destino: 'imagen_landing', seccion: null, opciones: [{ titulo: 'Barriga desinflada', subtitulo: 'en 14 días, jeans' }] },
      { destino: 'resena', seccion: null, opciones: [], falta_dato: '[falta dato: frases reales de clientes]' },
      { destino: 'embudo', seccion: 'bienvenida', opciones: [{ titulo: 'Hola' }] },
    ],
  };
  const c = conectarCerebro(pl, paquete);
  assert.equal(c.origen, 'cerebro');
  const hero = c.secciones.find((s) => s.id === 'hero');
  assert.equal(hero.titulo, '**Barriga desinflada** en 14 días');
  assert.equal(hero.subtitulo, 'y tus jeans otra vez');
  assert.deepEqual(hero.alternativas, ['Otra opción **B**']);
  assert.equal(hero.imagen.que_se_ve, 'su barriga plana con el jean abrochado');
  assert.deepEqual(hero.imagen_con_texto, { titulo: 'Barriga desinflada', subtitulo: 'en 14 días, jeans' });
  // lo que el paquete no trae queda de la plantilla
  assert.equal(c.secciones.find((s) => s.id === 'uso').origen, 'plantilla');
  // reseñas sin frases reales en el paquete: se queda con las de la investigación y anota la falta
  const r = c.secciones.find((s) => s.id === 'resenas');
  assert.equal(r.falta_dato, '[falta dato: frases reales de clientes]');
  // la plantilla original no cambió
  assert.equal(pl.origen, 'plantilla');
  // un paquete vacío no cambia nada
  assert.equal(conectarCerebro(pl, { partes: [] }), pl);
});

prueba('briefParaIA le pasa a la IA la fórmula, cada título y cada imagen', () => {
  const b = briefParaIA(armarPlantillaCopy({ producto, pc, precio: '189900' }));
  assert.match(b, /beneficio principal \+ tiempo de transformación \+ deseo central/);
  assert.match(b, /Portada: \*\*Barriga menos hinchada\*\* en 14 días/);
  assert.match(b, /Imagen: .*Marcela/);
  assert.match(b, /NO inventes/);
  assert.match(b, /Reseñas reales .*Reseña en Amazon/);
  assert.equal(briefParaIA(null), '');
});

prueba('bloqueOferta y la marca de falta dato', () => {
  assert.equal(bloqueOferta(''), 'Tratamiento completo x3 [falta dato: precio]');
  assert.equal(bloqueOferta('$199.900'), 'Tratamiento completo x3 $199.900');
  assert.ok(FALTA_DATO.test('[falta dato: tiempo]'));
});

console.log(`\n${ok}/${ok} pruebas de la plantilla del método de copy pasaron.`);
