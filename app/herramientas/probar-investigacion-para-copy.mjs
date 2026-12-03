// Prueba del bloque «para el copy» de la investigación (AG-investigacion, 2026-12-02), SIN llamar a la IA ni a TrendTrack:
//   ANUNCIOS_MODO_PRUEBA=1 node app/herramientas/probar-investigacion-para-copy.mjs
// Revisa: que el bloque se resuelve con los textos, fuentes y fechas de los hallazgos; que los dolores salen en orden de
// prioridad; que una fuente de más de 2 años o sin fecha queda como hipótesis; que la revisión pide lo que falta; que
// una investigación vieja sigue dando un respaldo (todo hipótesis); que el esquema lo acepta; y que la tarea y la
// skill lo piden.
import fs from 'node:fs';

process.env.ANUNCIOS_MODO_PRUEBA = '1';
const PC = await import('../server/lib/investigacion-para-copy.js');
const P = await import('../server/lib/investigacion-politica.js');
const { validarEsquema } = await import('../server/lib/claude.js');

const resultados = [];
const check = (nombre, ok, detalle) => {
  resultados.push({ nombre, ok: Boolean(ok) });
  console.log(`${ok ? 'OK   ' : 'FALLA'} ${nombre}${ok ? '' : `\n      ${JSON.stringify(detalle)?.slice(0, 700)}`}`);
};

const HOY = Date.parse('2026-12-02T12:00:00Z');
const f = (tipo, n, extra = {}) => ({ id: `${{ dolor: 'D', deseo: 'S', objecion: 'O', frase: 'F' }[tipo]}${n}`, tipo, texto: `${tipo} ${n}`, fuente: `https://ej.com/${tipo}${n}`, fecha: '2026-10-1' + n, ...extra });
const hallazgos = [f('dolor', 1), f('dolor', 2), f('dolor', 3), f('dolor', 4, { fecha: '2022-01-01' }), f('deseo', 1), f('deseo', 2), f('deseo', 3), f('objecion', 1), f('objecion', 2), f('objecion', 3), f('frase', 1, { texto: '«Me siento como un globo»' }), f('frase', 2), f('frase', 3), f('frase', 4), f('frase', 5)];
const fuente = { fuente: 'https://ej.com/x', fecha: '2026-11-01' };
const buena = {
  pais: 'Colombia',
  claves: { deseo_central: 'Volver a cerrar el jean sin aguantar la respiración', puntos_dolor: ['a', 'b', 'c'] },
  portada: { avatar: 'Diana Marcela, la que se siente inflada todo el día' },
  hallazgos,
  para_el_copy: {
    avatar: { nombre: 'Diana Marcela', apodo: 'la que se siente inflada todo el día', edad: '35 a 50', ciudades: 'Bogotá', ...fuente },
    deseo_central: { texto: 'Volver a cerrar el jean sin aguantar la respiración', hallazgos: ['S1', 'F1', 'NO1'] },
    dolores: [
      { id: 'D3', prioridad: 3, menciones: 'varias', intensidad: 6 },
      { id: 'D1', prioridad: 1, menciones: 'muchas', intensidad: 9, por_que: 'lo dice casi todo el mundo' },
      { id: 'D2', prioridad: 2, menciones: 'muchas', intensidad: 7 },
      { id: 'D4', prioridad: 4, menciones: 'pocas', intensidad: 8 },
    ],
    deseos: ['S1', 'S2', 'S3', 'S1'],
    frases: ['F1', 'F2', 'F3'],
    tiempos: [{ id: 'T1', resultado: 'menos hinchazón', tiempo: '2 semanas', origen: 'cliente', ...fuente }, { id: 'T2', resultado: 'jean que cierra', tiempo: '21 días', origen: 'competencia' }],
    jerga: ['estar maluco', 'echar barriga', 'el jean no me cierra', 'llenura', 'pesadez'].map((dice) => ({ dice, significa: 'x', ...fuente })),
    angulos: [
      { id: 'A1', nombre: 'Jean que vuelve a cerrar', tipo: 'resultado', dolor: 'D1', deseo: 'S1', frase: 'F1', tiempo: 'T1' },
      { id: 'A2', nombre: 'El enemigo', tipo: 'mecanismo', dolor: 'D2' },
      { id: 'A3', nombre: 'Verse bien en diciembre', tipo: 'emocion', deseo: 'S2' },
      { id: 'A4', nombre: 'Combo x3', tipo: 'oferta', deseo: 'S3' },
      { id: 'A5', nombre: 'Mamá ocupada', tipo: 'segmento', dolor: 'D3' },
    ],
    evitar: [{ no_decir: 'cura el colon', decir: 'ayuda a la sensación de pesadez' }],
  },
};

// ---- resolver
const pc = PC.paraCopyDe(buena, { ahora: HOY });
check('Origen «investigacion» cuando trae el bloque', pc.origen === 'investigacion', pc.origen);
check('Los dolores salen en orden de prioridad', pc.dolores.map((d) => d.id).join() === 'D1,D2,D3,D4', pc.dolores.map((d) => d.id));
check('Cada dolor trae su texto, fuente y fecha del hallazgo', pc.dolores[0].texto === 'dolor 1' && pc.dolores[0].fuente === 'https://ej.com/dolor1' && pc.dolores[0].fecha === '2026-10-11', pc.dolores[0]);
check('Un dolor con fuente de más de 2 años queda como hipótesis', pc.dolores[3].estado === 'hipotesis' && pc.dolores[0].estado === 'respaldado', pc.dolores.map((d) => d.estado));
check('Deseos sin repetir y en su orden', pc.deseos.map((d) => d.id).join() === 'S1,S2,S3', pc.deseos.map((d) => d.id));
check('Las frases textuales traen el texto tal cual', pc.frases[0].texto === '«Me siento como un globo»', pc.frases[0]);
check('El deseo central ignora ids que no existen', pc.deseo_central.hallazgos.join() === 'S1,F1', pc.deseo_central);
check('Un tiempo sin fuente queda como hipótesis y guarda su origen', pc.tiempos[1].estado === 'hipotesis' && pc.tiempos[1].origen === 'competencia' && pc.tiempos[0].estado === 'respaldado', pc.tiempos);
check('El ángulo trae resueltos su dolor, deseo, frase y tiempo', pc.angulos[0].dolor?.id === 'D1' && pc.angulos[0].frase?.texto === '«Me siento como un globo»' && pc.angulos[0].tiempo?.id === 'T1' && pc.angulos[0].estado === 'respaldado', pc.angulos[0]);
check('Las objeciones vienen de los hallazgos', pc.objeciones.length === 3, pc.objeciones);
check('Un bloque completo no tiene errores', PC.erroresParaCopy(buena).length === 0, PC.erroresParaCopy(buena));

// ---- la revisión
check('Sin el bloque, la revisión lo pide', PC.erroresParaCopy({ hallazgos }).some((e) => /Falta "para_el_copy"/.test(e)));
const sinJerga = { ...buena, para_el_copy: { ...buena.para_el_copy, jerga: buena.para_el_copy.jerga.slice(0, 2) } };
check('Con poca jerga la revisión la pide', PC.erroresParaCopy(sinJerga).some((e) => /jerga/.test(e)), PC.erroresParaCopy(sinJerga));
const doloresMalos = { ...buena, para_el_copy: { ...buena.para_el_copy, dolores: [...buena.para_el_copy.dolores, { id: 'D9', prioridad: 5 }] } };
check('Un dolor que no está en hallazgos se señala', PC.erroresParaCopy(doloresMalos).some((e) => /no apuntan a un dolor/.test(e)), PC.erroresParaCopy(doloresMalos));
const prioRepetida = { ...buena, para_el_copy: { ...buena.para_el_copy, dolores: buena.para_el_copy.dolores.map((d) => ({ ...d, prioridad: 1 })) } };
check('Dos dolores con la misma prioridad se rechazan', PC.erroresParaCopy(prioRepetida).some((e) => /prioridad/.test(e)), PC.erroresParaCopy(prioRepetida));
const angSueltos = { ...buena, para_el_copy: { ...buena.para_el_copy, angulos: buena.para_el_copy.angulos.map((g) => ({ ...g, dolor: 'X', deseo: '' })) } };
check('Ángulos sin dolor ni deseo real se rechazan', PC.erroresParaCopy(angSueltos).some((e) => /no se apoyan/.test(e)), PC.erroresParaCopy(angSueltos));
const unTipo = { ...buena, para_el_copy: { ...buena.para_el_copy, angulos: buena.para_el_copy.angulos.map((g) => ({ ...g, tipo: 'resultado' })) } };
check('Ángulos todos del mismo tipo se rechazan', PC.erroresParaCopy(unTipo).some((e) => /3 tipos/.test(e)), PC.erroresParaCopy(unTipo));
const sinAvatar = { ...buena, para_el_copy: { ...buena.para_el_copy, avatar: { nombre: 'Diana' } } };
check('El avatar sin apodo se pide', PC.erroresParaCopy(sinAvatar).some((e) => /apodo/.test(e)));

// ---- investigación vieja
const vieja = PC.paraCopyDe({ pais: 'Colombia', portada: { avatar: 'Don Hernando, el de la tos de las mañanas' }, claves: { deseo_central: 'Respirar tranquilo', puntos_dolor: ['Tos al despertar'] } });
check('Una investigación vieja da un respaldo con el avatar de la portada, todo hipótesis', vieja.origen === 'respaldo' && vieja.avatar.nombre === 'Don Hernando' && vieja.dolores.length === 1 && vieja.dolores.every((d) => d.estado === 'hipotesis'), vieja);
check('Sin investigación, no hay bloque', PC.paraCopyDe(null) === null);

// ---- la antigüedad también corre en los hallazgos que lee copy
check('Un hallazgo con fecha de hace 3 años queda hipótesis', P.limpiarHallazgo({ tipo: 'dolor', texto: 'x', fuente: 'https://a', fecha: '2023-01-01' }, 0, HOY).estado === 'hipotesis');
check('Un hallazgo con fecha del futuro queda hipótesis', P.limpiarHallazgo({ tipo: 'dolor', texto: 'x', fuente: 'https://a', fecha: '2027-06-01' }, 0, HOY).estado === 'hipotesis');
check('La prioridad de un dolor se conserva en la evidencia', P.limpiarHallazgo({ tipo: 'dolor', texto: 'x', prioridad: 2 }).prioridad === 2);

// ---- texto y esquema
const texto = PC.paraCopyATexto(pc);
check('El texto para los lotes lista dolores en orden, jerga y ángulos', /1\. \[D1\]/.test(texto) && /Jerga del país/.test(texto) && /\[A1\] Jean que vuelve a cerrar \(resultado\) ← D1, S1, F1, T1/.test(texto) && /\(hipótesis\)/.test(texto), texto);
const esquema = JSON.parse(fs.readFileSync(new URL('../server/claude/esquemas/investigacion-documento.json', import.meta.url), 'utf8'));
const e1 = validarEsquema(buena.para_el_copy, esquema.properties.para_el_copy, 'para_el_copy');
check('El esquema acepta un bloque bien hecho', e1.length === 0, e1);
const e2 = validarEsquema({ ...buena.para_el_copy, angulos: [{ nombre: 'x', tipo: 'otro' }] }, esquema.properties.para_el_copy, 'para_el_copy');
check('El esquema rechaza un tipo de ángulo que no existe', e2.some((e) => /angulos\[0\]\.tipo/.test(e)), e2);
check('El esquema no exige el bloque (las investigaciones viejas siguen abriendo)', !esquema.required.includes('para_el_copy') && !esquema.required.includes('hallazgos'));

// ---- la tarea y la skill lo piden
const tarea = fs.readFileSync(new URL('../server/claude/tarea-investigacion-mercado.md', import.meta.url), 'utf8');
check('La tarea pide «para_el_copy» con avatar, prioridad, tiempos, jerga y ángulos', /"para_el_copy"/.test(tarea) && /"prioridad"/.test(tarea) && /"jerga"/.test(tarea) && /"angulos"/.test(tarea) && /"origen"/.test(tarea));
const skill = fs.readFileSync(new URL('../../.claude/skills/investigacion-mercado/SKILL.md', import.meta.url), 'utf8');
check('La skill explica fuente y fecha en cada afirmación y el bloque «Para el copy»', /2b\. Fuente y fecha/.test(skill) && /Para el copy/.test(skill));
const inv = fs.readFileSync(new URL('../server/lib/investigacion.js', import.meta.url), 'utf8');
check('La revisión de la investigación nueva exige el bloque', /erroresParaCopy\(v\.datos\)/.test(inv));

const mal = resultados.filter((r) => !r.ok).length;
console.log(`\n${resultados.length - mal}/${resultados.length} OK`);
process.exit(mal ? 1 : 0);
