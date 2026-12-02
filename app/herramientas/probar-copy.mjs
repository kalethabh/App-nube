// LA PRUEBA DEL CEREBRO DE COPY Y SU DETECTOR DE TEXTO GENÉRICO (2026-12-02, AG-copy, encargo E9).
//   ANUNCIOS_MODO_PRUEBA=1 node app/herramientas/probar-copy.mjs     (o: node --test app/herramientas/probar-copy.mjs)
// No llama a ninguna IA ni cobra nada. Casos reales: los títulos que hoy salen (titulos.js en modo prueba, los de las
// pruebas de imagen) tienen que FALLAR; los de la tabla nueva tienen que PASAR.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
process.env.ANUNCIOS_MODO_PRUEBA = '1';
const AQUI = path.dirname(fileURLToPath(import.meta.url));
const copy = await import('../server/lib/copy/index.js');
const { normalizarEntrada, revisarOpcion, revisarSalida, simularCopy, textoTarea, hallazgosDeInvestigacion, bloqueOferta, escribirCopy } = copy;
const { RAIZ } = await import('../server/lib/rutas.js');
const ejemplo = JSON.parse(fs.readFileSync(path.join(AQUI, 'datos-prueba/copy-ejemplo.json'), 'utf8'));
const tabla = JSON.parse(fs.readFileSync(path.join(AQUI, 'datos-prueba/copy-tabla.json'), 'utf8'));
const entradaDe = (destino, extra = {}) => normalizarEntrada({ ...ejemplo, destino, cantidad: 5, ...extra }).entrada;
const reglas = (op, e) => revisarOpcion(op, e).map((x) => x.regla);
const buena = tabla.imagen[0].nuevo;

test('contrato: la entrada se limpia y pide lo que no se puede inventar', () => {
  const { entrada, faltan } = normalizarEntrada({ ...ejemplo, destino: 'imagen' });
  assert.deepEqual(faltan, []);
  assert.equal(entrada.oferta.precio, '$189.900');
  assert.equal(bloqueOferta(entrada.oferta), 'Tratamiento completo x3 $189.900');
  assert.equal(entrada.investigacion.hallazgos.find((h) => h.id === 'F2').estado, 'hipotesis');
  const sin = normalizarEntrada({ producto: { nombre: 'X' }, destino: 'imagen' }).faltan.join(' | ');
  assert.match(sin, /investigación/);
  assert.match(sin, /precio real/);
  assert.match(normalizarEntrada({ ...ejemplo, destino: 'landing' }).faltan.join(), /sección/);
  assert.match(normalizarEntrada({ ...ejemplo, destino: 'otro' }).faltan.join(), /destino/);
});

test('contrato: una investigación vieja se convierte en hallazgos con ids estables, todos hipótesis', () => {
  const h = hallazgosDeInvestigacion({ deseo_central: { frase: 'Volver a lucir mis jeans' }, beneficio_principal: 'Glúteos firmes', puntos_dolor: [{ dolor: 'El jean me queda grande', sentimiento: 'Me da pena' }], lenguaje: [{ patron: 'se me cayó la cola' }] });
  assert.deepEqual(h.map((x) => x.id), ['S1', 'S2', 'D1', 'F1', 'F2']);
  assert.ok(h.every((x) => x.estado === 'hipotesis'));
  // un «respaldado» sin fuente o sin fecha baja a hipótesis (como hace AG-investigacion)
  assert.equal(hallazgosDeInvestigacion({ hallazgos: [{ id: 'D1', tipo: 'dolor', texto: 'x y z', estado: 'respaldado' }] })[0].estado, 'hipotesis');
});

test('detector: los títulos que salen hoy fallan por genéricos', () => {
  const e = entradaDe('imagen');
  for (const fila of tabla.imagen) {
    const r = reglas({ ...fila.hoy, subtitulo: '', deseo: '', respaldo: { hallazgos: [] }, instruccion_visual: {} }, e);
    assert.ok(r.includes('generico'), `«${fila.hoy.titulo}» debería ser genérico; reglas: ${r}`);
    assert.ok(r.includes('deseo') && r.includes('respaldo'), `«${fila.hoy.titulo}»: ${r}`);
  }
});

test('detector: cada regla falla sola sobre una opción buena', () => {
  const e = entradaDe('imagen');
  assert.deepEqual(revisarOpcion(buena, e), []);
  const con = (cambio) => reglas({ ...buena, ...cambio }, e);
  assert.ok(con({ titulo: 'MEJORA TU BIENESTAR' }).includes('generico'));
  assert.ok(con({ titulo: 'TU NUEVA RUTINA DIARIA' }).includes('generico'), 'sin nada del producto');
  assert.ok(con({ deseo: 'bienestar' }).includes('deseo'));
  assert.ok(con({ deseo: 'dormir tranquila toda la noche' }).includes('deseo'), 'deseo que el texto no nombra');
  assert.ok(con({ respaldo: { hallazgos: [], explicacion: 'x' } }).includes('respaldo'));
  assert.ok(con({ respaldo: { hallazgos: ['D9'], explicacion: 'x' } }).includes('respaldo'), 'hallazgo inventado');
  assert.ok(con({ respaldo: { hallazgos: ['O1'], explicacion: 'x' } }).length === 0, 'O1 habla de glúteos: sirve');
  assert.ok(con({ titulo: '¿GLÚTEOS PLANOS?' }).includes('pregunta'));
  assert.ok(con({ titulo: 'LEVANTA TUS GLÚTEOS Y LUCE TUS JEANS ESTA MISMA NAVIDAD' }).includes('largo'));
  assert.ok(con({ subtitulo: 'Más redondos y firmes en solo 4 semanas, para volver a lucir tus jeans con seguridad en la playa y en todas partes con tus amigas' }).includes('largo'));
  assert.ok(con({ subtitulo: 'Más redondos y firmes para volver a lucir tus jeans con seguridad' }).includes('tiempo'));
  assert.ok(con({ subtitulo: 'Cura la flacidez en 4 semanas para lucir tus jeans con seguridad' }).includes('promesa'));
  assert.ok(con({ subtitulo: 'Glúteos firmes garantizados en 4 semanas para lucir tus jeans con seguridad' }).includes('promesa'));
  assert.ok(con({ subtitulo: 'Baja 5 kilos en 4 semanas para lucir tus jeans con seguridad otra vez' }).includes('promesa'));
  assert.ok(con({ instruccion_visual: { ...buena.instruccion_visual, que_se_ve: 'un paisaje de montaña al atardecer' } }).includes('visual'));
  assert.ok(con({ instruccion_visual: { texto: 'algo' } }).includes('visual'));
  assert.ok(con({ angulo: 'beneficio' }).includes('angulo'));
});

test('tabla: los 5 títulos nuevos de imagen pasan el detector como lote', () => {
  const e = entradaDe('imagen');
  const salida = { destino: 'imagen', mecanismo: 'el glúteo se aplana por falta de proteína y colágeno', bloque_oferta: 'Tratamiento completo x3 $189.900', opciones: tabla.imagen.map((f) => f.nuevo) };
  const r = revisarSalida(salida, e);
  assert.equal(r.ok, true, r.errores.join('\n'));
  assert.equal(revisarSalida({ ...salida, bloque_oferta: 'Oferta especial' }, e).ok, false, 'el bloque de oferta es fijo');
  assert.equal(revisarSalida({ ...salida, opciones: salida.opciones.map((o) => ({ ...o, angulo: 'resultado' })) }, e).ok, false, 'un solo ángulo');
  assert.equal(revisarSalida({ ...salida, opciones: [salida.opciones[0], { ...salida.opciones[1], titulo: salida.opciones[0].titulo }] }, { ...e, cantidad: 2 }).ok, false, 'títulos repetidos');
});

test('tabla: landing de hoy falla y la nueva pasa, sección por sección', () => {
  for (const fila of tabla.landing) {
    const e = entradaDe('landing', { seccion: fila.seccion, cantidad: 1 });
    const hoy = reglas({ ...fila.hoy, deseo: '', respaldo: { hallazgos: [] }, instruccion_visual: {}, angulo: 'resultado', tiempo: '' }, e);
    assert.ok(hoy.length >= 3, `${fila.seccion} hoy: ${hoy}`);
    const salida = { destino: 'landing', mecanismo: 'proteína y colágeno', bloque_oferta: ['hero', 'oferta'].includes(fila.seccion) ? 'Tratamiento completo x3 $189.900' : null, opciones: [fila.nuevo] };
    const r = revisarSalida(salida, e);
    assert.equal(r.ok, true, `${fila.seccion}: ${r.errores.join('\n')}`);
  }
  const dolorHoy = reglas({ ...tabla.landing[1].hoy, deseo: '', respaldo: { hallazgos: [] }, instruccion_visual: {}, angulo: 'emocion', tiempo: '' }, entradaDe('landing', { seccion: 'dolor' }));
  assert.ok(dolorHoy.includes('pregunta'));
});

test('tarea: el texto sale sin marcas sueltas y con las reglas del usuario', () => {
  for (const [destino, extra] of [['imagen', {}], ['landing', { seccion: 'hero' }], ['embudo', { seccion: 'bienvenida' }], ['gancho', {}]]) {
    const t = textoTarea(entradaDe(destino, extra), 'temp/_copy/app/copy');
    assert.doesNotMatch(t, /\{\{\w+\}\}/, destino);
    assert.match(t, /Afirmativo/);
    assert.match(t, /mayaverra-manual\.md/);
    assert.match(t, /temp\/_copy\/app\/copy\/salida\.json/);
    if (destino === 'imagen' || extra.seccion === 'hero') assert.match(t, /Tratamiento completo x3 \$189\.900/);
    else assert.match(t, /no lleva el bloque de oferta/);
  }
});

test('modo prueba: la salida simulada sale de la investigación y pasa su propio detector', async (t) => {
  for (const [destino, extra] of [['imagen', {}], ['landing', { seccion: 'hero' }], ['embudo', { seccion: 'bienvenida' }], ['gancho', {}]]) {
    const e = entradaDe(destino, extra);
    const r = revisarSalida(simularCopy(e), e);
    assert.equal(r.ok, true, `${destino}: ${r.errores.join('\n')}`);
  }
  const lote = `_probar-copy-${process.pid}`;
  t.after(() => fs.rmSync(path.join(RAIZ, 'temp', lote), { recursive: true, force: true }));
  const r = await escribirCopy({ entrada: { ...ejemplo, destino: 'imagen', cantidad: 12 }, lote });
  assert.equal(r.ok, true, r.errores.join('\n'));
  assert.equal(r.salida.opciones.length, 12);
  assert.ok(fs.existsSync(path.join(RAIZ, 'temp', lote, 'app/copy/entrada.json')));
  const sin = await escribirCopy({ entrada: { producto: { nombre: 'X' }, destino: 'imagen' }, lote });
  assert.equal(sin.ok, false);
  assert.ok(sin.faltan.length >= 2);
  // con una IA de mentira: se le pasa la tarea y se revisa lo que escribe
  let prompt = '';
  const mala = await escribirCopy({ entrada: { ...ejemplo, destino: 'imagen', cantidad: 1 }, lote, lanzar: async (o) => {
    prompt = o.prompt;
    fs.writeFileSync(path.join(RAIZ, `temp/${lote}/app/copy/salida.json`), JSON.stringify({ destino: 'imagen', mecanismo: 'x x x', bloque_oferta: 'Tratamiento completo x3 $189.900', opciones: [{ ...buena, titulo: 'CUIDA TU RUTINA' }] }));
    return { ok: true };
  } });
  assert.match(prompt, /TAREA: copy/);
  // si la IA falla en otra vuelta del mismo lote, no se devuelve el copy viejo
  const caida = await escribirCopy({ entrada: { ...ejemplo, destino: 'imagen' }, lote, lanzar: async () => ({ ok: false, error: 'se cayó' }) });
  assert.equal(caida.ok, false);
  assert.equal(caida.salida, undefined);
  await assert.rejects(() => escribirCopy({ entrada: { ...ejemplo, destino: 'imagen' }, lote: '..' }), /inválidos/);
  assert.equal(mala.ok, false);
  assert.ok(mala.errores.some((x) => /generico/.test(x)));
});
