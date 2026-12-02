// LA PRUEBA DEL CEREBRO DE COPY Y SU DETECTOR DE TEXTO GENÉRICO (2026-12-02, AG-copy, encargo E9; método del usuario
// con sus reglas 1–4 del 2026-12-02: pauta desde un dolor, imágenes de landing, negrita en landing, reseñas reales).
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
const buena = tabla.imagen[0].despues;
const paquete = await import('../server/lib/copy/paquete.js');
// Una investigación SIN tiempo, SIN precio y SIN frases reales: el agente marca «falta dato», no inventa.
const sinDatos = { ...ejemplo, deseo_central: undefined, producto: { ...ejemplo.producto, tiempo: '' }, oferta: { ...ejemplo.oferta, precio: '' },
  investigacion: { hallazgos: ejemplo.investigacion.hallazgos.map((h) => (h.tipo === 'frase' ? { ...h, estado: 'hipotesis', fuente: '' } : h)) } };
// Lo que salía antes de imagen-ads en modo prueba y en sus pruebas: genérico.
const HOY_GENERICOS = ['Una forma de cuidar tu rutina: 1', 'Una forma de cuidar tu rutina: 2', 'Tu rutina más sencilla', 'Cuida tu rutina', 'Conoce el producto'];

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
  for (const titulo of HOY_GENERICOS) {
    const r = reglas({ titulo, subtitulo: '', deseo: '', respaldo: { hallazgos: [] }, instruccion_visual: {} }, e);
    assert.ok(r.includes('generico'), `«${titulo}» debería ser genérico; reglas: ${r}`);
    assert.ok(r.includes('deseo') && r.includes('respaldo') && r.includes('dolor'), `«${titulo}»: ${r}`);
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
  assert.ok(con({ respaldo: { hallazgos: ['O1', 'D1'], explicacion: 'x' } }).length === 0, 'O1 + D1: sirve');
  assert.ok(con({ respaldo: { hallazgos: ['S1'], explicacion: 'x' } }).includes('dolor'), 'regla 1: sin dolor no hay título de pauta');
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

test('tabla: los 5 títulos de pauta nacen de un dolor y van al ángulo de la campaña (regla 1)', () => {
  const e = entradaDe('imagen', { angulo_campana: tabla.angulo_campana });
  const opciones = tabla.imagen.map((f) => f.despues);
  const salida = { destino: 'imagen', mecanismo: 'el glúteo se aplana por falta de proteína y colágeno', bloque_oferta: 'Tratamiento completo x3 $189.900', opciones };
  const r = revisarSalida(salida, e);
  assert.equal(r.ok, true, r.errores.join('\n'));
  assert.equal(new Set(opciones.map((o) => o.respaldo.hallazgos.find((id) => id.startsWith('D')))).size, 5, 'cada título sale de un dolor distinto');
  assert.equal(revisarSalida({ ...salida, bloque_oferta: 'Oferta especial' }, e).ok, false, 'el bloque de oferta es fijo');
  assert.ok(reglas({ ...buena, angulo: 'oferta' }, e).includes('angulo'), 'fuera del ángulo de la campaña');
  // sin ángulo de campaña vuelve la mezcla de Mayaverra: 5 opciones con un solo ángulo no pasan
  const sinCampana = entradaDe('imagen');
  assert.equal(revisarSalida(salida, sinCampana).ok, false);
  assert.equal(revisarSalida({ ...salida, opciones: [opciones[0], { ...opciones[1], titulo: opciones[0].titulo }] }, { ...e, cantidad: 2 }).ok, false, 'títulos repetidos');
  // los de antes sin dolor citado fallan ahora
  assert.ok(tabla.imagen.some((f) => reglas(f.antes, e).includes('dolor')));
  // sin dolores en la investigación, la pauta se bloquea
  assert.match(normalizarEntrada({ ...ejemplo, destino: 'imagen', investigacion: { hallazgos: ejemplo.investigacion.hallazgos.filter((h) => h.tipo !== 'dolor') } }).faltan.join(), /dolor/);
});

test('tabla: títulos de landing con negrita en lo destacado (regla 3); los de antes fallan', () => {
  for (const fila of tabla.landing) {
    const e = entradaDe('landing', { seccion: fila.seccion, cantidad: 1 });
    assert.ok(reglas(fila.antes, e).includes('negrita'), `${fila.seccion} antes debería fallar por negrita`);
    const salida = { destino: 'landing', mecanismo: 'proteína y colágeno', bloque_oferta: ['hero', 'oferta'].includes(fila.seccion) ? 'Tratamiento completo x3 $189.900' : null, opciones: [fila.despues] };
    const r = revisarSalida(salida, e);
    assert.equal(r.ok, true, `${fila.seccion}: ${r.errores.join('\n')}`);
  }
  const e = entradaDe('landing', { seccion: 'hero' });
  const t = tabla.landing[0].despues;
  assert.ok(reglas({ ...t, titulo: '**Glúteos redondos y firmes en 4 semanas**' }, e).includes('negrita'), 'todo en negrita');
  assert.ok(reglas({ ...t, titulo: '**Glúteos redondos y firmes en 4 semanas' }, e).includes('negrita'), 'negrita sin cerrar');
  assert.ok(reglas({ ...t, titulo: '¿**Glúteos** planos?' }, e).includes('pregunta'));
});

test('tabla: los 5 mensajes de WhatsApp pasan y salen de la investigación', () => {
  for (const fila of tabla.whatsapp) {
    const e = entradaDe('embudo', { seccion: fila.seccion, cantidad: 1 });
    const r = revisarSalida({ destino: 'embudo', mecanismo: 'proteína y colágeno', bloque_oferta: null, opciones: [fila.despues] }, e);
    assert.equal(r.ok, true, `${fila.seccion}: ${r.errores.join('\n')}`);
    assert.ok(fila.usa && fila.regla, `${fila.seccion}: falta el dolor/deseo o la regla en la tabla`);
  }
  // los de antes eran el mismo título repetido
  assert.ok(new Set(tabla.whatsapp.map((f) => f.antes.titulo.split(' ').slice(0, 7).join(' '))).size === 1);
});

test('imágenes de landing: beneficio + tiempo + deseo central del avatar (regla 2)', () => {
  const e = entradaDe('imagen_landing', { cantidad: 1 });
  assert.equal(e.deseo_central, ejemplo.deseo_central);
  const op = { ...buena, titulo: 'Glúteos redondos y firmes', subtitulo: 'En 4 semanas, para lucir tus jeans y vestidos ajustados con seguridad', respaldo: { hallazgos: ['S1', 'D1'], explicacion: 'S1 y D1' } };
  assert.deepEqual(reglas(op, e), []);
  assert.ok(reglas({ ...op, subtitulo: 'Para lucir tus jeans y vestidos ajustados con seguridad' }, e).includes('tiempo'));
  assert.ok(reglas({ ...op, subtitulo: 'En 4 semanas y sin dietas raras ni batidos', deseo: 'dormir tranquila toda la noche' }, e).includes('deseo_central'));
  assert.equal(revisarSalida({ destino: 'imagen_landing', mecanismo: 'proteína', bloque_oferta: null, opciones: [op] }, e).ok, true, 'no lleva oferta');
});

test('reseñas: solo con frases reales de clientes de fuentes públicas (regla 4)', () => {
  const e = entradaDe('resena', { cantidad: 5 });
  assert.equal(e.cantidad, 3, 'tantas reseñas como frases reales (F1 TikTok, F3 Amazon, F4 eBay; F2 no tiene fuente)');
  const op = { ...buena, titulo: 'Desde que lo tomo el jean me queda lleno atrás. Lo recomiendo', subtitulo: 'Reseña en Amazon', angulo: 'emocion', deseo: 'que el jean le quede lleno atrás', respaldo: { hallazgos: ['F3'], explicacion: 'frase real' } };
  assert.deepEqual(reglas(op, e), []);
  assert.ok(reglas({ ...op, titulo: 'Desde que lo tomo el jean me queda bien lleno atrás' }, e).includes('resena'), 'cambiada');
  assert.ok(reglas({ ...op, titulo: 'Me da pena ponerme vestido, se me ve todo caído', respaldo: { hallazgos: ['F2'], explicacion: 'x' } }, e).includes('resena'), 'F2 es hipótesis sin fuente');
  assert.ok(reglas({ ...op, respaldo: { hallazgos: ['S1'], explicacion: 'x' } }, e).includes('resena'), 'inventada');
  const sin = normalizarEntrada({ ...ejemplo, destino: 'resena', investigacion: { hallazgos: ejemplo.investigacion.hallazgos.filter((h) => h.tipo !== 'frase') } });
  assert.match(sin.faltan.join(), /frases reales/);
  const r = revisarSalida(simularCopy(e), e);
  assert.equal(r.ok, true, r.errores.join('\n'));
});

test('contrato: lee directo el bloque «para el copy» de AG-investigacion', () => {
  const H = ejemplo.investigacion.hallazgos;
  const bloque = {
    origen: 'investigacion', pais: 'Colombia',
    avatar: { nombre: 'Daniela', apodo: 'Dani', edad: '32', ocupacion: 'contadora', momento: 'se prueba el jean' },
    deseo_central: { texto: 'Volver a lucir sus jeans con seguridad', hallazgos: ['S1'] },
    dolores: H.filter((h) => h.tipo === 'dolor').map((h, i) => ({ ...h, prioridad: i + 1 })),
    deseos: H.filter((h) => h.tipo === 'deseo'), frases: H.filter((h) => h.tipo === 'frase'), objeciones: H.filter((h) => h.tipo === 'objecion'),
    tiempos: [{ id: 'T1', resultado: 'glúteos firmes', tiempo: '4 semanas', origen: 'cliente', estado: 'respaldado' }],
    jerga: [{ dice: 'la cola', significa: 'los glúteos' }], angulos: [], evitar: [{ no_decir: 'nalgas', decir: 'cola' }],
  };
  const { entrada, faltan } = normalizarEntrada({ ...ejemplo, deseo_central: undefined, destino: 'imagen', investigacion: bloque });
  assert.deepEqual(faltan, []);
  assert.equal(entrada.investigacion.hallazgos.length, H.length);
  assert.equal(entrada.investigacion.hallazgos[0].id, 'D1', 'los dolores llegan ya ordenados por prioridad');
  assert.equal(entrada.avatar.nombre, 'Daniela');
  assert.equal(entrada.deseo_central, 'Volver a lucir sus jeans con seguridad');
  assert.equal(entrada.tiempos[0].tiempo, '4 semanas');
  assert.equal(entrada.evitar[0].no_decir, 'nalgas');
  assert.deepEqual(revisarOpcion(buena, entrada), []);
  // los tiempos del bloque (T1…) se pueden citar como respaldo
  assert.deepEqual(revisarOpcion({ ...buena, respaldo: { hallazgos: ['D1', 'S1', 'T1'], explicacion: 'T1: 4 semanas' } }, entrada), []);
  assert.ok(revisarOpcion({ ...buena, respaldo: { hallazgos: ['D1', 'T9'], explicacion: 'x y' } }, entrada).some((x) => x.regla === 'respaldo'));
  // tiempos como los dice la investigación
  for (const t of ['las primeras semanas', 'semanas 1 y 2', 'desde la semana 3', 'los primeros días']) assert.match(t, copy.TIEMPO, t);
});

test('respuestas del usuario: palabras prohibidas, nada de antes/después, cifras con dato y preguntas solo de cierre', () => {
  const e = entradaDe('imagen');
  const con = (cambio) => reglas({ ...buena, ...cambio }, e);
  for (const sub of ['Elimina el jean flojo en 4 semanas para lucir tus jeans con seguridad', 'Quema grasa y luce tus jeans con seguridad en solo 4 semanas', 'Adiós a los jeans flojos: glúteos firmes en 4 semanas con seguridad', 'Nalgas redondas en 4 semanas para lucir tus jeans con seguridad']) {
    assert.ok(con({ subtitulo: sub }).includes('promesa'), sub);
  }
  assert.ok(con({ instruccion_visual: { ...buena.instruccion_visual, texto: 'Antes y después de la misma mujer con el jean lleno atrás' } }).includes('visual'));
  assert.ok(con({ subtitulo: '3 cm más de glúteos en 4 semanas para lucir tus jeans con seguridad' }).includes('promesa'), 'cifra sin dato');
  const conDato = entradaDe('imagen', { investigacion: { hallazgos: [...ejemplo.investigacion.hallazgos, { id: 'D9', tipo: 'dolor', texto: 'Clientas cuentan 3 cm más de glúteos en el jean', fuente: 'reseñas de Amazon', fecha: '2026-11-20', estado: 'respaldado' }] } });
  assert.ok(!reglas({ ...buena, subtitulo: '3 cm más de glúteos en 4 semanas para lucir tus jeans con seguridad' }, conDato).includes('promesa'), 'cifra con dato');
  const con13 = entradaDe('imagen', { investigacion: { hallazgos: [...ejemplo.investigacion.hallazgos, { id: 'D9', tipo: 'dolor', texto: 'Una clienta cuenta 13 cm más', fuente: 'reseñas de Amazon', fecha: '2026-11-20', estado: 'respaldado' }] } });
  assert.ok(reglas({ ...buena, subtitulo: '3 cm más de glúteos en 4 semanas para lucir tus jeans con seguridad' }, con13).includes('promesa'), '13 cm no respalda 3 cm');
  const conGarantia = entradaDe('imagen', { oferta: { ...ejemplo.oferta, garantia: 'Garantía 100 % de devolución de tu dinero' } });
  assert.ok(!reglas({ ...buena, subtitulo: 'Garantía 100 % de devolución para lucir tus jeans con seguridad en 4 semanas' }, conGarantia).includes('promesa'), 'el 100 % de una garantía real');
  assert.ok(!con({ instruccion_visual: { ...buena.instruccion_visual, que_se_ve: buena.instruccion_visual.que_se_ve + ', antes de salir se mira al espejo y después sonríe' } }).includes('visual'), 'una escena con antes y después en la frase no es un antes/después');
  // WhatsApp: pregunta de cierre sí (en el cierre); cualquier otra no
  const w = { ...tabla.whatsapp[4].despues, titulo: '¿Para qué ciudad te envío tus gomitas para lucir tus jeans?' };
  const eW = (seccion) => entradaDe('embudo', { seccion, cantidad: 1 });
  assert.deepEqual(reglas(w, eW('cierre')), []);
  assert.ok(reglas(w, eW('dolor')).includes('pregunta'), 'fuera del cierre');
  assert.ok(reglas({ ...w, titulo: '¿Quieres lucir tus jeans con seguridad?' }, eW('cierre')).includes('pregunta'), 'pregunta que no es de cierre');
  // landing hero: misma promesa del anuncio
  const h = tabla.landing[0].despues;
  const hero = (promesa_anuncio) => entradaDe('landing', { seccion: 'hero', cantidad: 1, promesa_anuncio });
  assert.ok(!reglas(h, hero('LEVANTA TUS GLÚTEOS')).includes('congruencia'));
  assert.ok(reglas(h, hero('DEJA DE COMPARARTE CON LAS DE INSTAGRAM')).includes('congruencia'));
});

test('falta dato: sin tiempo ni precio no se inventan, se marcan', () => {
  const e = normalizarEntrada({ ...sinDatos, destino: 'landing', seccion: 'hero', cantidad: 1 });
  assert.deepEqual(e.faltan, [], 'la landing no se bloquea por falta de precio');
  assert.deepEqual(e.entrada.faltan_datos, ['precio', 'tiempo']);
  const op = { ...tabla.landing[0].despues, titulo: '**Glúteos redondos y firmes** en [falta dato: tiempo]', subtitulo: 'En 4 semanas, para volver a lucir tus jeans con seguridad' };
  assert.deepEqual(reglas(op, e.entrada).filter((r) => r !== 'deseo_central'), ['inventado'], 'el subtítulo no puede decir «4 semanas»');
  const bien = { ...op, subtitulo: 'Para volver a lucir tus jeans con seguridad, sin vivir en el gym', tiempo: '[falta dato: tiempo]' };
  assert.deepEqual(reglas(bien, e.entrada), []);
  assert.ok(reglas({ ...bien, subtitulo: 'Tu tratamiento por $189.900 para lucir tus jeans con seguridad' }, e.entrada).includes('inventado'), 'precio inventado');
  const r = revisarSalida({ destino: 'landing', mecanismo: 'proteína', bloque_oferta: 'Tratamiento completo x3 [falta dato: precio]', opciones: [bien] }, e.entrada);
  assert.equal(r.ok, true, r.errores.join('\n'));
  // la pauta de Meta sí se bloquea sin precio (la imagen sale publicada tal cual)
  assert.match(normalizarEntrada({ ...sinDatos, destino: 'imagen' }).faltan.join(), /precio real/);
});

test('agente de copy: con cualquier investigación entrega landing, imágenes, reseñas y WhatsApp', async (t) => {
  // con todos los datos
  const lleno = paquete.simularPaquete(ejemplo);
  assert.equal(lleno.partes.length, paquete.PARTES.length);
  assert.deepEqual(lleno.faltan_datos, []);
  let r = paquete.revisarPaquete(lleno, ejemplo);
  assert.equal(r.ok, true, r.errores.join('\n'));
  assert.ok(lleno.partes.find((p) => p.destino === 'resena').opciones.length > 0, 'con frases reales hay reseñas');
  // sin tiempo, sin precio y sin frases reales
  const vacio = paquete.simularPaquete(sinDatos);
  assert.deepEqual(vacio.faltan_datos, ['precio', 'tiempo', paquete.FALTA_FRASES]);
  r = paquete.revisarPaquete(vacio, sinDatos);
  assert.equal(r.ok, true, r.errores.join('\n'));
  const res = vacio.partes.find((p) => p.destino === 'resena');
  assert.deepEqual(res.opciones, []);
  assert.match(res.falta_dato, /falta dato: frases reales/);
  // una reseña inventada no pasa
  const inventada = { ...vacio, partes: vacio.partes.map((p) => (p.destino === 'resena' ? { ...p, opciones: [buena], falta_dato: undefined } : p)) };
  assert.equal(paquete.revisarPaquete(inventada, sinDatos).ok, false);
  // falta una parte
  assert.equal(paquete.revisarPaquete({ ...lleno, partes: lleno.partes.slice(1) }, ejemplo).ok, false);
  // la tarea no deja marcas sueltas y nombra las reglas fijas
  const tarea = paquete.textoTareaPaquete(sinDatos, 'temp/_copy/app/copy-paquete');
  assert.doesNotMatch(tarea, /\{\{\w+\}\}/);
  assert.match(tarea, /falta dato: tiempo/);
  assert.match(tarea, /guia-maestra-landing-joaquin-buelvas\.html/);
  assert.match(tarea, /«precio», «tiempo», «frases reales de clientes»/);
  // corre de punta a punta en modo prueba, sin IA
  const lote = `_probar-copy-paquete-${process.pid}`;
  t.after(() => fs.rmSync(path.join(RAIZ, 'temp', lote), { recursive: true, force: true }));
  const corrida = await paquete.escribirPaquete({ entrada: sinDatos, lote });
  assert.equal(corrida.ok, true, corrida.errores.join('\n'));
  assert.ok(fs.existsSync(path.join(RAIZ, 'temp', lote, 'app/copy-paquete/salida.json')));
});

test('tarea: el texto sale sin marcas sueltas y con las reglas del usuario', () => {
  for (const [destino, extra] of [['imagen', {}], ['imagen_landing', {}], ['landing', { seccion: 'hero' }], ['embudo', { seccion: 'bienvenida' }], ['gancho', {}], ['resena', {}]]) {
    const t = textoTarea(entradaDe(destino, extra), 'temp/_copy/app/copy');
    assert.doesNotMatch(t, /\{\{\w+\}\}/, destino);
    assert.match(t, /Afirmativo/);
    assert.match(t, /mayaverra-manual\.md/);
    assert.match(t, /metodo-copy-usuario\.md/);
    assert.match(t, /guia-maestra-landing-joaquin-buelvas\.html/);
    assert.match(t, /deseo_basico/);
    if (destino === 'imagen') assert.match(t, /punto de dolor/);
    if (destino === 'landing') assert.match(t, /negrita/);
    if (destino === 'resena') assert.match(t, /PALABRA POR PALABRA/);
    assert.match(t, /temp\/_copy\/app\/copy\/salida\.json/);
    if (destino === 'imagen' || extra.seccion === 'hero') assert.match(t, /Tratamiento completo x3 \$189\.900/);
    else assert.match(t, /no lleva el bloque de oferta/);
  }
});

test('modo prueba: la salida simulada sale de la investigación y pasa su propio detector', async (t) => {
  for (const [destino, extra] of [['imagen', {}], ['imagen', { angulo_campana: 'emocion' }], ['imagen_landing', {}], ['landing', { seccion: 'hero' }], ['embudo', { seccion: 'bienvenida' }], ['gancho', {}], ['resena', {}]]) {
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
