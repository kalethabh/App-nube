// EL DETECTOR DE TEXTO GENÉRICO (2026-12-02, encargo E9 de AG-copy).
//
// Revisa cada opción que escribe el cerebro de copy y la rechaza si:
//   generico   el título podría servir para cualquier producto (no dice nada propio del producto ni de la investigación)
//   deseo      no nombra un deseo concreto (lo que la persona quiere sentir o lograr)
//   respaldo   no se apoya en un hallazgo real de la investigación (o cita uno que no existe o que no tiene que ver)
//   pregunta   es una pregunta (el usuario pide titulares afirmativos)
//   largo      es muy largo para leerlo en un celular
//   tiempo     (imagen y landing) no dice el tiempo de transformación
//   promesa    promete lo que Meta o la ley rechazan (cura, para siempre, garantizado sin garantía, kilos)
//   visual     la instrucción visual no muestra lo que promete el título
//   oferta     (imagen, landing hero u oferta) falta el bloque «Tratamiento completo x3 $[precio]» con el precio real
//   dolor      (imagen de pauta) el título no nace de un punto de dolor de la investigación (regla 1 del usuario, 2026-12-02)
//   angulo     no es un ángulo válido, o (imagen con angulo_campana) no va directo al ángulo de la campaña
//   deseo_central (imagen de landing) no trabaja el deseo central del avatar (regla 2)
//   negrita    (título de landing) no marca en **negrita** lo más destacado (regla 3)
//   congruencia (hero de landing, con promesa_anuncio) no repite la promesa del anuncio que trajo a la persona
//   Además (respuestas del usuario 2026-12-02): nunca «elimina», «quema grasa», «adiós a» ni «nalga»; nunca antes y
//   después de la misma persona; cifras (cm, tallas, %) solo si están en la investigación; en WhatsApp solo preguntas
//   de cierre (ciudad, dirección, unidades) en el paso de cierre.
//   resena     (reseña) no usa, palabra por palabra, una frase real de cliente con fuente pública (regla 4)
// Y en el lote: títulos repetidos, un solo ángulo para todo (salvo con angulo_campana), o sin el mecanismo fijo.
// El método completo: .claude/skills/anuncios-imagen-ads/estructuras/metodo-copy-usuario.md
//
//   revisarOpcion(opcion, entrada)  → [{ regla, mensaje }]
//   revisarSalida(salida, entrada)  → { ok, errores: ['C2 · generico: …'], avisos: [] }
import { cargarEsquema, validarEsquema } from '../claude.js';
import { ANGULOS, LIMITES, bloqueOferta, llevaOferta, frasesParaResena, FALTA_DATO, conFaltaDato } from './contrato.js';

export const TIEMPO = /\b(\d+\s*(d[ií]as?|semanas?|meses|mes|horas?)|(un|una|dos|tres|cuatro)\s+(d[ií]as?|semanas?|mes(es)?)|semanas?\s*\d+|d[ií]as?\s*\d+|mes(es)?\s*\d+|en solo|24 horas|desde la (primera|segunda) semana|(los |las )?primer(os|as|a|o)? (d[ií]as|semanas?|mes))\b/i;
/** Dice el tiempo, o marca que falta el dato del tiempo. */
const tieneTiempo = (s) => TIEMPO.test(s) || /\[falta dato: tiempo/i.test(s);
const sinFaltaDato = (s) => String(s || '').replace(new RegExp(FALTA_DATO.source, 'gi'), ' ');
const PROMESA = [
  [/\bcura(r|n|s)?\b|\bsana(r)? (para siempre|del todo)/i, 'promete curar'],
  [/para siempre|definitivamente|de por vida/i, 'promete un resultado para siempre'],
  [/milagr/i, 'habla de milagros'],
  [/\b\d+\s?(kg|kilos?|libras?)\b/i, 'pone kilos que no salen de la investigación'],
  [/\btu (grasa|flacidez|celulitis|gordura|papada)\b/i, 'señala el cuerpo de quien mira'],
  // palabras que el usuario nunca usa (respuestas del 2026-12-02)
  [/\belimin/i, 'dice «elimina» (el usuario nunca lo usa)'],
  [/quem\w* (la )?grasa/i, 'dice «quema grasa» (el usuario nunca lo usa)'],
  [/\badi[oó]s a\b/i, 'dice «adiós a» (el usuario nunca lo usa)'],
  [/\bnalgas?\b/i, 'dice «nalga»: el usuario dice «cola»'],
];
/** Antes y después de la misma persona: el usuario no lo usa nunca (Meta lo rechaza). */
const ANTES_DESPUES = /antes\s*(y|\/|vs\.?|e|-)\s*despu[eé]s|before\s*(and|\/|&|-)?\s*after/i;
/** Una cifra de medida (cm, tallas, %) solo vale si sale de la investigación (4b); si no, promesa suave (4c). */
const CIFRA = /[-+]?\d+([.,]\d+)?\s?(cm|cent[ií]metros?|tallas?|%|por ciento)/gi;
/** En WhatsApp solo se pregunta para cerrar: ciudad, dirección, unidades. */
const PREGUNTA_CIERRE = /ciudad|direcci[oó]n|cu[aá]nt[oa]s|unidades|frascos|env[ií]o|te lo (env[ií]o|mando|despacho)|a d[oó]nde/i;
// frases que salen en cualquier anuncio de cualquier cosa
const FRASE_GENERICA = /\b(mejora tu (bienestar|vida|salud|rutina)|cuida(r)? tu (rutina|cuerpo|salud|bienestar)|una forma de|tu (mejor )?aliad[oa]|cambia(r)? tu vida|transforma(r)? tu vida|lo que (tu cuerpo )?necesitas|descubre (el|la|los|las|nuestro|nuestra)|conoce (el|la|nuestro|nuestra)|calidad (premium|garantizada)|el mejor producto|resultados incre[ií]bles|siente la diferencia|tu rutina m[aá]s|siente(te)? (bien|mejor))\b/i;
const DESEO_VAGO = /^(el |la |tu |su )?(bienestar|salud|calidad de vida|sentirse (bien|mejor)|sentirte (bien|mejor)|verse bien|verte bien|mejor versi[oó]n|felicidad|belleza)\.?$/i;

const VACIAS = new Set(('a al algo ante antes asi aun aunque bajo cada como con contra cual cuando de del desde donde dos durante e el ella ellas ellos en entre era es esa ese eso esta este esto estos estas fue ha hace hacia hasta hay la las le les lo los mas me mi mis mucho muy nada ni no nos nuestra nuestro o os otra otro para pero poco por porque que quien se sea segun ser si sin sobre solo son su sus tambien tan tanto te ti toda todo todos tras tu tus un una uno unos unas y ya yo vez veces cada vuelve volver ahora hoy dia dias semana semanas mes meses hora horas ' +
  // palabras que no hacen específico un título por sí solas
  'rutina bienestar cuida cuidar cuidado mejor mejora mejorar calidad vida producto productos natural naturales descubre conoce forma increible ideal aliado aliada salud sentir siente sientete bien nuevo nueva transforma cambia cambio resultado resultados solucion perfecto perfecta unico unica secreto poder potencia belleza diferencia necesitas tratamiento completo programa frasco frascos gotas capsulas gomitas oferta precio solo cuerpo persona personas mujer mujeres hombre hombres gente').split(/\s+/));

const normal = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const palabras = (s) => String(s || '').trim().split(/\s+/).filter(Boolean);
/** Las raíces (5 letras) de las palabras con contenido de un texto. */
export function raices(s) {
  return new Set(normal(s).split(/[^a-zñ0-9]+/).map((w) => (w.length > 4 ? w.replace(/s$/, '') : w)).filter((w) => w.length >= 4 && !VACIAS.has(w)).map((w) => w.slice(0, 5)));
}
const comparten = (a, b) => [...a].some((x) => b.has(x));
const sinNegrita = (s) => String(s || '').replace(/\*\*/g, '').replace(/\s+/g, ' ').trim();
/** Texto para buscar una frase dentro de otra: sin tildes, sin signos, espacios simples. */
const plano = (s) => normal(sinNegrita(s)).replace(/[^a-z0-9ñ]+/g, ' ').trim();

/** Las palabras propias del producto y de su investigación: lo que hace que un título no sirva para otro producto. */
export function vocabulario(entrada) {
  const p = entrada?.producto || {};
  const v = raices([p.nombre, p.que_es, p.zona, p.resultado, p.mecanismo].join(' '));
  for (const h of entrada?.investigacion?.hallazgos || []) for (const r of raices(h.texto)) v.add(r);
  return v;
}

function largo(campo, texto, lim) {
  const n = palabras(texto).length;
  const errores = [];
  if (n > lim.palabras || String(texto || '').length > lim.letras) errores.push({ regla: 'largo', mensaje: `el ${campo} «${texto}» tiene ${n} palabras: máximo ${lim.palabras} (${lim.letras} letras) para leerse en un celular` });
  if (lim.min && n < lim.min) errores.push({ regla: 'largo', mensaje: `el ${campo} «${texto}» es muy corto: mínimo ${lim.min} palabras` });
  return errores;
}

/** Los problemas de una opción. [] = la opción pasa. */
export function revisarOpcion(op, entrada) {
  const e = [];
  const destino = entrada.destino;
  const tituloCrudo = String(op?.titulo || '').trim();
  const titulo = sinNegrita(tituloCrudo);
  const subtitulo = sinNegrita(op?.subtitulo);
  const deseo = String(op?.deseo || '').trim();
  const promesa = `${titulo} ${subtitulo}`;
  const rPromesa = raices(promesa);

  // genérico: el título (con su subtítulo, que es el mismo bloque en pantalla) tiene que decir algo propio
  const rTitulo = raices(titulo);
  if (FRASE_GENERICA.test(titulo) || FRASE_GENERICA.test(subtitulo)) e.push({ regla: 'generico', mensaje: `«${titulo}» usa una frase que sirve para cualquier producto` });
  else if (!comparten(rTitulo, vocabulario(entrada))) e.push({ regla: 'generico', mensaje: `«${titulo}» podría servir para cualquier producto: no nombra la zona, el resultado, el mecanismo ni nada de la investigación` });

  // deseo concreto
  const rDeseo = raices(deseo);
  if (!deseo || DESEO_VAGO.test(deseo) || rDeseo.size < 2) e.push({ regla: 'deseo', mensaje: `el deseo «${deseo || '(vacío)'}» no es concreto: di qué quiere sentir o lograr la persona (p. ej. «volver a ponerse sus jeans sin taparse con la blusa»)` });
  else if (!comparten(rDeseo, rPromesa)) e.push({ regla: 'deseo', mensaje: `el título y el subtítulo no nombran el deseo «${deseo}»` });

  // respaldo en la investigación
  const ids = Array.isArray(op?.respaldo?.hallazgos) ? op.respaldo.hallazgos : [];
  // los tiempos de transformación del bloque «para el copy» (T1, T2…) también se pueden citar
  const tiempos = (entrada.tiempos || []).filter((t) => t.id).map((t) => ({ id: t.id, tipo: 'tiempo', texto: `${t.resultado} ${t.tiempo}`, estado: t.estado }));
  const todos = new Map([...(entrada.investigacion?.hallazgos || []), ...tiempos].map((h) => [h.id, h]));
  const citados = ids.map((id) => todos.get(id)).filter(Boolean);
  const inventados = ids.filter((id) => !todos.has(id));
  if (!ids.length) e.push({ regla: 'respaldo', mensaje: 'no dice qué hallazgo de la investigación lo sostiene' });
  else if (inventados.length) e.push({ regla: 'respaldo', mensaje: `cita hallazgos que no están en la investigación: ${inventados.join(', ')}` });
  else if (!comparten(raices(`${promesa} ${deseo}`), raices(citados.map((h) => h.texto).join(' ')))) e.push({ regla: 'respaldo', mensaje: `el texto no tiene que ver con lo que dicen ${ids.join(', ')}` });

  // afirmativo
  const preguntaDeCierre = destino === 'embudo' && /cierre|cerrar|pedido|datos/i.test(entrada.seccion || '') && [titulo, subtitulo].filter((x) => /[¿?]/.test(x)).every((x) => PREGUNTA_CIERRE.test(x));
  if (!preguntaDeCierre && (/[¿?]/.test(titulo) || /[¿?]/.test(subtitulo))) e.push({ regla: 'pregunta', mensaje: `«${/[¿?]/.test(titulo) ? titulo : subtitulo}» es una pregunta: escríbelo afirmativo, hacia el deseo` });

  // corto para celular
  const lim = LIMITES[destino];
  if (lim) e.push(...largo('título', titulo, lim.titulo), ...(subtitulo || lim.subtitulo.min ? largo('subtítulo', subtitulo, lim.subtitulo) : []));

  // tiempo de transformación
  if (destino === 'imagen' && !tieneTiempo(subtitulo)) e.push({ regla: 'tiempo', mensaje: `el subtítulo «${subtitulo}» no dice el tiempo de transformación (deseo principal + tiempo + deseo central)` });
  if (destino === 'landing' && !tieneTiempo(promesa)) e.push({ regla: 'tiempo', mensaje: `«${titulo}» + «${subtitulo}» no dice el tiempo: en la landing va beneficio principal + tiempo de transformación + deseo central` });
  if (['imagen', 'landing'].includes(destino) && !String(op?.tiempo || '').trim()) e.push({ regla: 'tiempo', mensaje: 'falta el campo «tiempo»' });

  // promesas que Meta o la ley rechazan
  const todo = `${promesa} ${op?.instruccion_visual?.texto || ''}`;
  for (const [re, porque] of PROMESA) if (re.test(todo)) e.push({ regla: 'promesa', mensaje: `${porque}: «${todo.match(re)[0]}»` });
  const o = entrada.oferta || {};
  const datos = ` ${normal([...(entrada.investigacion?.hallazgos || []).map((h) => h.texto), JSON.stringify(entrada.producto || {}), o.garantia, o.texto, ...(o.sellos || [])].join(' ')).replace(/\s+/g, '')} `;
  for (const c of todo.match(CIFRA) || []) {
    const cifra = normal(c).replace(/^[-+]/, '').replace(/\s+/g, '');
    if (!new RegExp(`(^|[^0-9.,])${cifra.replace(/[.*+?^${}()|[\]\\%]/g, '\\$&')}`).test(datos)) e.push({ regla: 'promesa', mensaje: `la cifra «${c.trim()}» no sale de la investigación: sin dato, promesa suave («desde la semana 3 muchas notan…»)` });
  }
  // falta dato: lo que la investigación no trae no se inventa
  const faltanDatos = entrada.faltan_datos || [];
  if (faltanDatos.includes('tiempo') && TIEMPO.test(sinFaltaDato(promesa))) e.push({ regla: 'inventado', mensaje: `la investigación no trae el tiempo de transformación: escribe «[falta dato: tiempo]» en vez de «${sinFaltaDato(promesa).match(TIEMPO)[0]}»` });
  if (faltanDatos.includes('precio') && /\$\s?\d/.test(todo)) e.push({ regla: 'inventado', mensaje: 'no hay precio en la oferta: escribe «[falta dato: precio]»' });
  const conGarantia = /garant/i.test(`${entrada.oferta?.garantia || ''} ${(entrada.oferta?.sellos || []).join(' ')}`);
  if (!conGarantia && /garantiz|100\s?%/i.test(todo)) e.push({ regla: 'promesa', mensaje: '«garantizado» o «100 %» solo con una garantía real en la oferta' });

  // la imagen muestra literalmente lo que promete
  const iv = op?.instruccion_visual || {};
  const faltan = ['quien', 'que_se_ve', 'donde', 'emocion'].filter((k) => !String(iv[k] || '').trim());
  if (faltan.length) e.push({ regla: 'visual', mensaje: `a la instrucción visual le falta: ${faltan.join(', ')}` });
  else if (ANTES_DESPUES.test(`${iv.que_se_ve} ${iv.texto || ''}`)) e.push({ regla: 'visual', mensaje: 'nunca antes y después de la misma persona (Meta lo rechaza): muestra el momento del dolor o la emoción' });
  else if (!comparten(raices(iv.que_se_ve), raices(`${promesa} ${deseo}`))) e.push({ regla: 'visual', mensaje: `lo que se ve («${iv.que_se_ve}») no muestra lo que promete «${titulo}»` });

  if (!ANGULOS.includes(op?.angulo)) e.push({ regla: 'angulo', mensaje: `el ángulo tiene que ser uno de: ${ANGULOS.join(', ')}` });

  // REGLAS DEL USUARIO (2026-12-02), por encima de las anteriores
  const rTodo = raices(`${promesa} ${deseo} ${iv.que_se_ve || ''}`);
  if (destino === 'imagen') {
    // 1. pauta de Meta: nace de un punto de dolor específico y va directo al ángulo de la campaña
    const dolores = citados.filter((h) => h.tipo === 'dolor');
    if (!dolores.length) e.push({ regla: 'dolor', mensaje: `«${titulo}» no nace de un punto de dolor: cita en el respaldo el dolor (D) del que sale` });
    else if (!comparten(rTodo, raices(dolores.map((h) => h.texto).join(' ')))) e.push({ regla: 'dolor', mensaje: `«${titulo}» no se nota que sale de ${dolores.map((h) => h.id).join(', ')} («${dolores[0].texto}»)` });
    if (entrada.angulo_campana && op?.angulo !== entrada.angulo_campana) e.push({ regla: 'angulo', mensaje: `la campaña es de ángulo «${entrada.angulo_campana}»: este título va por «${op?.angulo}»` });
  }
  if (destino === 'imagen_landing') {
    // 2. imagen de landing: beneficio principal + tiempo de transformación + deseo central del avatar
    if (!tieneTiempo(promesa)) e.push({ regla: 'tiempo', mensaje: `«${titulo}» + «${subtitulo}» no dice el tiempo de transformación (o «[falta dato: tiempo]»)` });
    const central = entrada.deseo_central || (entrada.investigacion?.hallazgos || []).filter((h) => h.tipo === 'deseo').map((h) => h.texto).join(' ');
    if (central && !comparten(raices(`${promesa} ${deseo}`), raices(central))) e.push({ regla: 'deseo_central', mensaje: `no trabaja el deseo central del avatar («${central.slice(0, 90)}»)` });
  }
  if (destino === 'landing') {
    // 3. título de landing: propuesta de valor + deseo del avatar, lo más destacado en **negrita**
    const negritas = [...tituloCrudo.matchAll(/\*\*([^*]+)\*\*/g)].map((m) => m[1].trim()).filter(Boolean);
    const sueltos = (tituloCrudo.match(/\*\*/g) || []).length % 2;
    if (!negritas.length || sueltos) e.push({ regla: 'negrita', mensaje: `«${tituloCrudo}» no marca lo más destacado en **negrita**` });
    else if (palabras(negritas.join(' ')).length >= palabras(titulo).length) e.push({ regla: 'negrita', mensaje: `«${tituloCrudo}» pone todo en negrita: resalta solo lo más destacado` });
  }
  if (destino === 'landing' && entrada.seccion === 'hero' && entrada.promesa_anuncio && !comparten(raices(promesa), raices(entrada.promesa_anuncio))) {
    // 7a: el hero repite la promesa del anuncio que trajo a la persona
    e.push({ regla: 'congruencia', mensaje: `el hero no repite la promesa del anuncio («${entrada.promesa_anuncio}»)` });
  }
  if (destino === 'resena') {
    // 4. reseñas con frases reales de clientes (Reddit, Amazon, TikTok, eBay…), nunca inventadas
    const reales = new Map(frasesParaResena(entrada.investigacion?.hallazgos).map((h) => [h.id, h]));
    const usadas = ids.map((id) => reales.get(id)).filter(Boolean);
    if (!usadas.length) e.push({ regla: 'resena', mensaje: 'la reseña no cita una frase real de cliente (F) con fuente pública (Reddit, Amazon, TikTok, eBay…)' });
    else if (!usadas.some((h) => plano(titulo).includes(plano(h.texto)))) e.push({ regla: 'resena', mensaje: `la reseña no trae palabra por palabra la frase real («${usadas[0].texto}»): se puede recortar alrededor, no cambiar` });
  }
  return e;
}

/** Revisa la salida entera (esquema, cada opción y el lote). */
export function revisarSalida(salida, entrada) {
  const errores = [];
  const avisos = [];
  if (salida?.bloqueo) return { ok: false, bloqueado: true, errores: [`bloqueo: ${salida.bloqueo.motivo || 'faltan datos'}`], avisos };
  errores.push(...validarEsquema(salida, cargarEsquema('copy')));
  if (errores.length) return { ok: false, errores: errores.slice(0, 20), avisos };
  const ops = salida.opciones;
  if (salida.destino !== entrada.destino) errores.push(`destino: tiene que ser «${entrada.destino}»`);
  if (ops.length < entrada.cantidad) errores.push(`opciones: pidieron ${entrada.cantidad} y hay ${ops.length}`);
  if (llevaOferta(entrada)) {
    const esperado = bloqueOferta(entrada.oferta, { conFaltaDato: conFaltaDato(entrada) });
    if (String(salida.bloque_oferta || '').trim() !== esperado) errores.push(`bloque_oferta: tiene que decir exactamente «${esperado}»`);
  }
  const ids = new Set(), titulos = new Set();
  for (const op of ops) {
    if (ids.has(op.id)) errores.push(`${op.id}: id repetido`);
    ids.add(op.id);
    const t = normal(op.titulo).replace(/[^a-z0-9ñ]+/g, ' ').trim();
    if (titulos.has(t)) errores.push(`${op.id} · repetido: el título «${op.titulo}» ya está en otra opción`);
    titulos.add(t);
    for (const x of revisarOpcion(op, entrada)) errores.push(`${op.id} · ${x.regla}: ${x.mensaje}`);
    const citados = (entrada.investigacion?.hallazgos || []).filter((h) => op.respaldo?.hallazgos?.includes(h.id));
    if (citados.length && citados.every((h) => h.estado !== 'respaldado')) avisos.push(`${op.id}: se apoya solo en hipótesis (hallazgos sin fuente o sin fecha)`);
  }
  // método Mayaverra: un mecanismo fijo, ángulos que cambian
  const angulos = new Set(ops.map((o) => o.angulo));
  if (!entrada.angulo_campana && ops.length >= 4 && angulos.size < 3) errores.push(`lote: ${ops.length} opciones con solo ${angulos.size} ángulo(s); varía el gancho (resultado, mecanismo, emoción, oferta, urgencia, segmento)`);
  return { ok: !errores.length, errores: errores.slice(0, 40), avisos };
}
