// Prueba de «aprobar antes de gastar» de la oficina (lib/oficina-aprobaciones.js), SIN LA APP Y SIN GASTAR NADA:
//   node app/herramientas/probar-oficina-aprobaciones.mjs
// El chat, producir y el costo de hoy son de mentira (en memoria): se cuenta cuántas veces se habría producido.
//   · cada acción del chat con lo obligatorio completo (y la que no, no se hace);
//   · un «dale» con dos costos pendientes pide elegir (y nombrando uno, aprueba ese);
//   · la aprobación amarrada a la versión y al costo máximo (si cambió o subió, no produce y muestra el nuevo);
//   · la misma acción enviada dos veces (a la vez o después) produce UNA vez;
//   · un reinicio a mitad de un lote: no repite lo que ya arrancó ni produce solo lo que no.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import cp from 'node:child_process';
import * as ap from '../server/lib/oficina-aprobaciones.js';

let pasan = 0;
let fallas = 0;
const check = (que, ok, detalle) => {
  if (ok) pasan++;
  else fallas++;
  console.log(`${ok ? 'OK   ' : 'FALLA'} ${que}${ok || detalle === undefined ? '' : `\n      ${JSON.stringify(detalle)?.slice(0, 600)}`}`);
};
const dormir = (ms) => new Promise((ok) => setTimeout(ok, ms));

/** Un chat en memoria con sus encargos, un «hoy» (huella y costo de cada uno) y un contador de producciones. */
function mundo(encargos, { hoy = {}, demora = 30, falla = null } = {}) {
  let chat = { mensajes: [], encargos: structuredClone(encargos) };
  const producidos = [];
  const registro = [];
  const enProduccion = new Set();
  const d = {
    leerChat: () => structuredClone(chat),
    guardarChat: (c) => {
      chat = structuredClone(c);
    },
    cambiar: (id, cambios) => {
      const e = chat.encargos.find((x) => x.id === id);
      if (e) Object.assign(e, cambios);
      return e;
    },
    actual: async (e) => {
      await dormir(demora); // como el cálculo real: tarda, y en ese rato puede llegar otro «dale»
      return hoy[e.id] || { huella: e.huella, costo: e.costoMax ?? e.costo };
    },
    producir: async (e) => {
      await dormir(demora);
      if (falla) throw new Error(falla);
      producidos.push(e.id);
      enProduccion.add(e.id);
    },
    hayProduccion: (e) => enProduccion.has(e.id),
    registrar: (x) => registro.push(x),
  };
  return { d, producidos, registro, enProduccion, chat: () => chat, encargo: (id) => chat.encargos.find((x) => x.id === id) };
}
const pendiente = (id, titulo, costo, huella = `h-${id}`) => ({ id, tipo: 'imagenes', lote: id, titulo, ...ap.oferta({ huella, costo }) });

// ------------------------------------------------------------ cada acción, con lo obligatorio
check('Una acción completa pasa', ap.validarAccion({ tipo: 'imagenes', productoId: 'p1', cantidad: 3 }) === null && ap.validarAccion({ tipo: 'producir', id: 'x' }) === null);
check('…a la que le falta algo obligatorio, no (y dice qué)', /el producto/.test(ap.validarAccion({ tipo: 'crear-anuncio', estilo: 'ugc' }) || '') && /qué producir/.test(ap.validarAccion({ tipo: 'producir' }) || ''));
check('…un dato con el tipo equivocado tampoco (cantidad que no es número)', /la cantidad/.test(ap.validarAccion({ tipo: 'imagenes', productoId: 'p1', cantidad: 'muchas' }) || ''));
check('…ni una acción que no existe', /no sé hacer «borrar-todo»/.test(ap.validarAccion({ tipo: 'borrar-todo' }) || '') && ap.validarAccion(null) !== null);
check('…Shopify acepta una tienda o varias; copiar exige qué copiar', ap.validarAccion({ tipo: 'shopify', pedido: 'botón verde', tiendas: ['a', 'b'] }) === null && /qué copiar/.test(ap.validarAccion({ tipo: 'copiar-tienda', origen: 'a', destinos: 'todas', que: 'todo' }) || ''));

// ------------------------------------------------------------ la huella
check('La huella no depende del orden de las claves', ap.huellaDe({ a: 1, b: [1, { c: 2, d: 3 }] }) === ap.huellaDe({ b: [1, { d: 3, c: 2 }], a: 1 }));
check('…y cambia si cambia el pedido', ap.huellaDeLote({ cantidad: 3, formatos: ['1:1'] }) !== ap.huellaDeLote({ cantidad: 4, formatos: ['1:1'] }));

// ------------------------------------------------------------ «dale» con dos costos pendientes
{
  const dos = [pendiente('L1', '3 imágenes de Aguaje', 0.36), pendiente('L2', '2 imágenes de Colágeno', 0.24)];
  const r = ap.decideElDale({ texto: 'dale', pendientes: dos, id: 'L1' });
  check('«dale» con dos costos pendientes NO aprueba: pide elegir y nombra los dos con su costo', !r.ok && /2 cosas esperando/.test(r.texto) && /Aguaje · US\$0\.36/.test(r.texto) && /Colágeno · US\$0\.24/.test(r.texto), r);
  check('…nombrando uno (por su título, sin tildes ni mayúsculas) aprueba ese y no el otro', ap.decideElDale({ texto: 'Dale, produce 3 IMAGENES de aguaje (US$0.36)', pendientes: dos, id: 'L1' }).ok && !ap.decideElDale({ texto: 'Dale, produce 3 imágenes de Aguaje', pendientes: dos, id: 'L2' }).ok);
  check('…con uno solo esperando, «dale» basta', ap.decideElDale({ texto: 'dale', pendientes: [dos[0], { ...dos[1], estado: 'produciendo' }], id: 'L1' }).ok);
  const iguales = [pendiente('L1', '3 imágenes de Aguaje', 0.36), pendiente('L3', '3 imágenes de Aguaje', 0.36)];
  check('…dos con el mismo título: nombrarlo no alcanza, pide elegir', !ap.decideElDale({ texto: 'Dale, produce 3 imágenes de Aguaje', pendientes: iguales, id: 'L1' }).ok);
}

// ------------------------------------------------------------ aprobar: versión y costo máximo
{
  const m = mundo([pendiente('L1', 'el lote', 0.36)]);
  const vista = ap.pendientesDe(m.chat().encargos)[0].huella;
  const r = await ap.aprobar('L1', { origen: 'boton', mensajeId: 'm1', huella: vista }, m.d);
  const e = m.encargo('L1');
  check('Aprobado: produce una vez y queda «produciendo»', r.ok && m.producidos.length === 1 && e.estado === 'produciendo', { r, e });
  check('…y la aprobación guarda qué, qué oferta y versión, el costo máximo, de dónde y con qué mensaje', e.aprobacion?.huella === vista && e.aprobacion.version === 'h-L1' && e.aprobacion.costoMax === 0.36 && e.aprobacion.origen === 'boton' && e.aprobacion.mensajeId === 'm1' && m.registro.length === 1, e.aprobacion);
}
{
  const m = mundo([pendiente('L1', 'el lote', 0.36)], { hoy: { L1: { huella: 'h-otra', costo: 0.36 } } });
  const r = await ap.aprobar('L1', {}, m.d);
  const e = m.encargo('L1');
  check('Si el encargo cambió desde que viste el costo: no produce y vuelve a preguntar con la versión nueva', !r.ok && r.motivo === 'cambio' && !m.producidos.length && e.estado === 'espera-si' && e.huella === 'h-otra' && /cambió/.test(r.texto), { r, e });
  const r2 = await ap.aprobar('L1', {}, m.d);
  check('…y con tu sí a la versión nueva, sí produce', r2.ok && m.producidos.length === 1);
}
{
  const m = mundo([pendiente('L1', 'el lote', 0.36)], { hoy: { L1: { huella: 'h-L1', costo: 0.5 } } });
  const r = await ap.aprobar('L1', {}, m.d);
  check('Si el precio subió: no produce, te dice el nuevo y el que te había dicho', !r.ok && r.motivo === 'precio' && !m.producidos.length && m.encargo('L1').costoMax === 0.5 && /US\$0\.50/.test(r.texto) && /US\$0\.36/.test(r.texto), r);
}
{
  const m = mundo([pendiente('L1', 'el lote', 0.36)], { hoy: { L1: { huella: 'h-L1', costo: 0.3 } } });
  check('Si bajó, produce (no pasa del máximo que aprobaste)', (await ap.aprobar('L1', {}, m.d)).ok && m.producidos.length === 1);
}
{
  const m = mundo([pendiente('L1', 'el lote', 0.36)]);
  const r = await ap.aprobar('L1', { huella: 'h-vieja' }, m.d);
  check('El botón de una versión vieja (la pantalla no se había actualizado) no produce', !r.ok && r.motivo === 'cambio' && !m.producidos.length && m.encargo('L1').estado === 'espera-si');
}
{
  const m = mundo([pendiente('L1', 'el lote', 0.36)], { hoy: { L1: { huella: 'h-L1', costo: null } } });
  const r = await ap.aprobar('L1', {}, m.d);
  check('Sin poder confirmar el costo de hoy, no produce', !r.ok && r.motivo === 'no-se-pudo' && !m.producidos.length && m.encargo('L1').estado === 'espera-si');
}
{
  const m = mundo([{ ...pendiente('L1', 'el lote', 0.36), huella: undefined }], { hoy: { L1: { huella: 'h-L1', costo: 0.36 } } });
  const r = await ap.aprobar('L1', {}, m.d);
  check('Un pendiente de antes (sin huella) se confirma otra vez antes de producir', !r.ok && r.motivo === 'cambio' && !m.producidos.length && m.encargo('L1').huella === 'h-L1');
}
{
  const m = mundo([pendiente('L1', 'el lote', 0.36)], { falla: 'kie no responde' });
  const r = await ap.aprobar('L1', {}, m.d);
  check('Si no pudo arrancar, vuelve a esperar tu sí (sin aprobación anotada)', !r.ok && r.motivo === 'error' && m.encargo('L1').estado === 'espera-si' && !m.encargo('L1').aprobacion && !m.registro.length, r);
}
{
  const m = mundo([{ ...pendiente('L1', 'el lote', 0.36), estado: 'escribiendo' }]);
  check('Lo que todavía no te dijo su costo no se produce', (await ap.aprobar('L1', {}, m.d)).motivo === 'sin-costo' && !m.producidos.length);
  check('…ni lo que no existe', (await ap.aprobar('NO', {}, m.d)).motivo === 'no-existe');
}

// ------------------------------------------------------------ (2026-12-02) «Dale» con huella: aprueba exactamente lo que se mostró
{
  const e1 = pendiente('L1', '3 imágenes de Aguaje', 0.36);
  const e2 = pendiente('L2', '2 imágenes de Colágeno', 0.24);
  const solo = ap.huellaDeOferta(e1, [e1]);
  check('La huella de la oferta es de 16 letras y cambia con la versión, con el costo y con los otros pendientes', /^[a-f0-9]{16}$/.test(solo) && solo !== ap.huellaDeOferta({ ...e1, huella: 'h-otra' }, [e1]) && solo !== ap.huellaDeOferta({ ...e1, costoMax: 0.5 }, [e1]) && solo !== ap.huellaDeOferta(e1, [e1, e2]));
  check('…y no cambia por el orden de los otros', ap.huellaDeOferta(e1, [e1, e2, pendiente('L3', 'x', 1)]) === ap.huellaDeOferta(e1, [pendiente('L3', 'x', 1), e2, e1]));

  // un «dale» con dos pendientes: el que viste cuando había uno solo ya no aprueba (apareció otro)
  const m = mundo([e1, e2]);
  const r = await ap.aprobar('L1', { origen: 'boton', huella: solo, exigir: true }, m.d);
  check('«Dale» con dos pendientes y la huella de cuando había uno: no produce y pregunta cuál (los dos, con su costo)', !r.ok && r.motivo === 'cambio' && !m.producidos.length && /2 cosas esperando/.test(r.texto) && /Aguaje · US\$0\.36/.test(r.texto) && /Colágeno · US\$0\.24/.test(r.texto) && m.encargo('L1').estado === 'espera-si', r);
  const [p1, p2] = ap.pendientesDe(m.chat().encargos);
  const r2 = await ap.aprobar('L1', { origen: 'boton', huella: p1.huella, exigir: true }, m.d);
  check('…con la huella de lo que se ve ahora (los dos), aprueba ESE y el otro sigue esperando', r2.ok && m.producidos.join() === 'L1' && m.encargo('L2').estado === 'espera-si', r2);
  const r3 = await ap.aprobar('L2', { origen: 'boton', huella: p2.huella, exigir: true }, m.d);
  check('…el «Dale» del otro, de la pantalla de antes, no produce: ya no es la misma oferta y vuelve a preguntar con su costo', !r3.ok && r3.motivo === 'cambio' && m.producidos.length === 1 && /Colágeno sale US\$0\.24\. ¿Le doy\?/.test(r3.texto), r3);
}
{
  // un «dale» después de que cambió el costo (te lo volvió a ofrecer más caro y el botón es de antes)
  const e1 = pendiente('L1', 'el lote', 0.36);
  const m = mundo([e1]);
  const vieja = ap.pendientesDe(m.chat().encargos)[0].huella;
  m.d.cambiar('L1', ap.oferta({ huella: 'h-L1', costo: 0.5 })); // misma versión, costo nuevo
  const r = await ap.aprobar('L1', { origen: 'boton', huella: vieja, exigir: true }, m.d);
  check('«Dale» después de que cambió el costo: no produce y vuelve a preguntar con el costo de ahora', !r.ok && r.motivo === 'cambio' && !m.producidos.length && /US\$0\.50\. ¿Le doy\?/.test(r.texto), r);
  const r2 = await ap.aprobar('L1', { origen: 'boton', huella: ap.pendientesDe(m.chat().encargos)[0].huella, exigir: true }, m.d);
  check('…con el «Dale» del costo nuevo, sí (y queda anotado ese máximo)', r2.ok && m.producidos.length === 1 && m.encargo('L1').aprobacion.costoMax === 0.5, r2);
  // un «dale» repetido: no cobra dos veces
  const r3 = await ap.aprobar('L1', { origen: 'boton', huella: ap.huellaDeOferta({ ...m.encargo('L1'), estado: 'espera-si' }, []), exigir: true }, m.d);
  const r4 = await ap.aprobar('L1', { origen: 'chat', huella: null, exigir: true }, m.d);
  check('«Dale» repetido (botón y chat): «ya se está produciendo», sin producir ni anotar otra vez', !r3.ok && r3.motivo === 'ya' && !r4.ok && r4.motivo === 'ya' && m.producidos.length === 1 && m.registro.length === 1, { r3, r4 });
}
{
  // sin huella, con «exigir» (un «dale» escrito de algo que no esperaba tu sí cuando lo mandaste): no produce
  const m = mundo([pendiente('L1', 'el lote', 0.36)]);
  const r = await ap.aprobar('L1', { origen: 'chat', huella: null, exigir: true }, m.d);
  check('Un «dale» escrito sin la huella de lo que viste no produce y vuelve a preguntar', !r.ok && r.motivo === 'cambio' && !m.producidos.length && /¿Le doy\?/.test(r.texto), r);
  check('huellasVistas guarda la huella de cada pendiente', ap.huellasVistas(m.chat().encargos).L1 === ap.pendientesDe(m.chat().encargos)[0].huella);
}

// ------------------------------------------------------------ (2026-12-02) el costo del video viene como rango { min, max }
check('El costo del video en rango { min, max } se toma por su máximo', ap.dolaresMaximos({ dolares: { min: 1.2, max: 1.87 } }) === 1.87);
check('…un número sigue sirviendo tal cual', ap.dolaresMaximos({ dolares: 2.5 }) === 2.5 && ap.dolaresMaximos({ dolares: 0 }) === 0);
check('…y sin máximo válido es «todavía calculando» (null), nunca NaN', [{}, { dolares: { min: 1 } }, { dolares: { max: 'x' } }, { dolares: -1 }, { dolares: null }, null].every((c) => ap.dolaresMaximos(c) === null));
{
  // un video que te ofreció su máximo: aprobar lo compara con el máximo de hoy
  const v = { id: 'V1', tipo: 'video', slug: 'V1', titulo: 'el video', ...ap.oferta({ huella: 'h-V1', costo: ap.dolaresMaximos({ dolares: { min: 1.2, max: 1.87 } }) }) };
  const m = mundo([v], { hoy: { V1: { huella: 'h-V1', costo: ap.dolaresMaximos({ dolares: { min: 1.3, max: 1.87 } }) } } });
  const r = await ap.aprobar('V1', { origen: 'boton', huella: ap.pendientesDe(m.chat().encargos)[0].huella, exigir: true }, m.d);
  check('…y un video ofrecido por su máximo se aprueba con ese máximo (sin US$NaN)', r.ok && m.encargo('V1').aprobacion.costoMax === 1.87 && !/NaN/.test(ap.textoElegir([m.encargo('V1'), v])), r);
}

// ------------------------------------------------------------ la misma acción enviada dos veces
{
  const m = mundo([pendiente('L1', 'el lote', 0.36)], { demora: 80 });
  const [a, b] = await Promise.all([ap.aprobar('L1', { origen: 'boton' }, m.d), ap.aprobar('L1', { origen: 'chat' }, m.d)]);
  check('Dos «dale» al mismo tiempo: produce UNA vez y el segundo dice que ya lo está arrancando', m.producidos.length === 1 && [a, b].filter((x) => x.ok).length === 1 && [a, b].some((x) => x.motivo === 'ya' && /Ya estoy arrancando/.test(x.texto)), { a, b, producidos: m.producidos });
  const c = await ap.aprobar('L1', {}, m.d);
  check('…y repetirlo después tampoco cobra otra vez', !c.ok && c.motivo === 'ya' && m.producidos.length === 1 && m.registro.length === 1);
}

// ------------------------------------------------------------ reinicio a mitad de un lote
{
  // un proceso que ya no existe (un hijo que termina) dejó dos encargos «aprobando»
  const muerto = `${cp.spawnSync(process.execPath, ['-e', '0']).pid}@viejo`;
  const hace = new Date(Date.now() - 60000).toISOString();
  const m = mundo([
    { ...pendiente('L1', 'el lote a medias', 0.36), estado: 'aprobando', aprobandoDesde: hace, aprobandoPor: muerto },
    { ...pendiente('L2', 'el lote que no arrancó', 0.24), estado: 'aprobando', aprobandoDesde: hace, aprobandoPor: muerto },
    { ...pendiente('L3', 'el que este proceso está aprobando', 0.1), estado: 'aprobando', aprobandoDesde: new Date().toISOString(), aprobandoPor: ap.ESTE_PROCESO },
  ]);
  m.enProduccion.add('L1'); // L1 ya había arrancado (parte de sus imágenes hechas y aceptadas)
  const hechos = ap.recuperar(m.d);
  check('Tras un reinicio, el lote que ya había arrancado sigue «produciendo» (no se repite)', m.encargo('L1').estado === 'produciendo' && !m.producidos.length, hechos);
  check('…el que no llegó a arrancar vuelve a esperar tu sí y te avisa (nunca se produce solo)', m.encargo('L2').estado === 'espera-si' && hechos.some((h) => h.id === 'L2' && /no arrancó nada ni se cobró/.test(h.aviso || '')) && !m.producidos.length);
  check('…y lo que este proceso está aprobando ahora mismo no se toca', m.encargo('L3').estado === 'aprobando' && !hechos.some((h) => h.id === 'L3'));
  const otra = await ap.aprobar('L1', {}, m.d);
  check('…un «dale» al lote a medias no lo arranca otra vez', !otra.ok && otra.motivo === 'ya' && !m.producidos.length);
  check('…y si vuelve a revisar, no cambia nada', ap.recuperar(m.d).length === 0);
}
check('Un proceso vivo es el propio; uno que terminó, no', ap.sigueVivo(ap.ESTE_PROCESO) && !ap.sigueVivo(`${cp.spawnSync(process.execPath, ['-e', '0']).pid}@x`) && !ap.sigueVivo(null));

// ------------------------------------------------------------ el registro
{
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'aprobaciones-'));
  const f = path.join(dir, 'aprobaciones.json');
  ap.registrar({ encargoId: 'L1', huella: 'h', costoMax: 1 }, f);
  ap.registrar({ encargoId: 'L2', huella: 'h2', costoMax: 2 }, f);
  const r = JSON.parse(fs.readFileSync(f, 'utf8'));
  check('El registro de aprobaciones guarda cada una, en orden', r.aprobaciones.length === 2 && r.aprobaciones[1].encargoId === 'L2');
  fs.rmSync(dir, { recursive: true, force: true });
}

console.log(`\n${pasan}/${pasan + fallas} OK`);
process.exit(fallas ? 1 : 0);
