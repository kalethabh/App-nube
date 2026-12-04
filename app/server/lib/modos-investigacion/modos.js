// LOS MODOS NUEVOS DE LA INVESTIGACIÓN (2026-12-03). El método lo pone el material privado de un
// curso (autor y origen en el README de .claude/skills/_externo/), guardado sin cambios; aquí
// van las reglas de Kads que mandan encima: los proveedores de la app (kie.ai para el mockup, la tarea programada de la
// app para la vigilancia, el catálogo de Effi por enlace), los costos anunciados antes de gastar y el resultado en la
// pantalla de la app (no las páginas HTML del material). Si el material no está (el paquete público no lo lleva), el modo
// aparece «no disponible» y nada se rompe.
//
//   MODOS                     las definiciones (título, paso, si va por producto, costo de referencia…)
//   disponible(modo)          ¿está el material del método en la carpeta?
//   aPublico(modo)            lo que ve la pantalla
import fs from 'node:fs';
import path from 'node:path';
import { RAIZ } from '../rutas.js';

export const EXTERNO = path.join('.claude', 'skills', '_externo', 'ecomm-x');
const LAB = `${EXTERNO}/marcas-laboratorio/skills`;
const REGLAS = `${LAB}/paso-0-ecosistema-marcas/SKILL.md`;
const AUDITORIA = `${LAB}/paso-0-ecosistema-marcas/references/auditoria.md`;

// Reglas comunes de Kads (van en todas las tareas, después del método)
export const REGLAS_KADS = [
  'Te ejecuta la app Kads Studio, sin chat: nadie te contesta. No preguntes ni pidas aprobaciones: lo que el método deja para «la aprobación del usuario» lo dejas listo para que el usuario lo apruebe EN LA PANTALLA (opciones marcadas, recomendación y el porqué).',
  'El resultado lleva la marca de Kads y del usuario: NUNCA nombres en lo que escribes el curso, su autor, su marca ni su método (los que aparezcan en esos archivos), ni lo cites como fuente. Ignora del método todo lo de su apariencia (colores bronce y ámbar, plantillas HTML, artifacts, `estilo-entregables.md`, `plantilla-entregable.html`): la app dibuja tu resultado con su propia marca a partir del JSON que escribes.',
  'Los proveedores son los de la app: las imágenes (mockups) las genera la app con kie.ai cuando el usuario lo confirma (tú NO generas imágenes ni usas Higgsfield); la tarea programada la monta la app; los catálogos de proveedor se dejan como enlace de búsqueda.',
  'Créditos: consulta `check_credits` de TrendTrack al empezar y al terminar y anótalo en "creditos". No pases el presupuesto que dice la tarea: si no alcanza, termina con lo que tengas y dilo en "advertencias". `keyword_mode=all` siempre con varias palabras; conteos con `limit=1`; no repitas búsquedas que se pisan.',
  'Kalodata es opcional: si sus herramientas aparecen (búscalas con ToolSearch "kalodata"), úsalas para la criba barata de TikTok Shop; si no aparecen, sigue solo con TrendTrack y dilo en "advertencias". Nunca inventes datos de Kalodata.',
  'Saturación y fatiga por CADA país por separado, nunca un promedio regional. Cada punto relevante empieza con "Dato:" (sale de una herramienta o fuente) o "Inferencia:" (tu lectura).',
  'Promesas defendibles: nada de curar, tratar enfermedades, eliminar, quemar grasa, bajar kilos o tallas, aliviar o prevenir, avales clínicos o del INVIMA, ni comparar con medicamentos (Ozempic incluido). «Tratamiento completo x3» como nombre de la oferta sí se puede. Usa «ayuda a la sensación de…», «apoya…», «mejora la apariencia de…». Las promesas de la competencia se citan como dato del mercado, nunca como plantilla.',
  'Agregar marcas al brandtracker (`add_to_brandtracker`) solo si la tarea dice que el usuario dio permiso. Si no, sigue sin eso y dilo.',
  'Al cerrar, pasa el checklist de auditoría del método y escribe la "cobertura" de cada etapa: canales, países y búsquedas revisadas, y las que no.',
];

// (2026-12-04) Las reglas de un modo propio de Kads (sin el curso ni TrendTrack)
export const REGLAS_PROPIAS = [
  REGLAS_KADS[0],
  'El resultado lleva la marca de Kads y del usuario: la app lo dibuja con su propia marca a partir del JSON que escribes.',
  REGLAS_KADS[6],
  'Cada punto relevante empieza con "Dato:" (sale de una fuente con link) o "Inferencia:" (tu lectura). Lo de hace más de 2 años es hipótesis.',
  'Al cerrar, escribe la "cobertura" de cada etapa: fuentes, idiomas, países y búsquedas revisadas, y las que no.',
];

const tt = (...x) => x;
const BASE_TT = tt('check_credits', 'search_ads', 'scan_ad', 'search_shops', 'search_products', 'search_advertisers', 'lookup', 'lookup_filter_ids', 'list_tracked_brands', 'brief_competitor', 'get_brandtracker_transcripts', 'find_similar_shops', 'get_landing_page');

export const MODOS = {
  'radar-laboratorio': {
    titulo: 'Radar de marcas de laboratorio',
    paso: 1,
    corto: 'Suplementos y belleza fabricables que escalan en EE. UU. y Reino Unido, con espacio en tu país.',
    porProducto: false,
    metodo: [REGLAS, `${LAB}/paso-1-radar-productos/SKILL.md`, AUDITORIA],
    herramientas: [...BASE_TT, 'product_launch_radar'],
    creditos: { min: 150, max: 450, texto: 'Entre 150 y 450 créditos de TrendTrack' },
    tarda: 'de 20 a 60 minutos',
    adaptacion: [
      'Entrega 8 a 12 candidatos en un bloque "candidatos" (puntaje 0 a 10 con su desglose: demanda 0-3, aceleración 0-3, validación cruzada 0-2, espacio en el país 0-2), ordenados por puntaje, y los aparatos o ropa aparte sin puntaje.',
      'Agrega una tabla de marcas consolidadas de referencia y una caja "clave" con la recomendación de 1 a 3 productos para el paso 2 (la investigación de la competencia de Kads, que se lanza desde el informe de un producto).',
    ],
  },
  'mecanismo-oferta': {
    titulo: 'Mecanismo y oferta',
    paso: 3,
    corto: 'El brief para el laboratorio: formato, fórmula, mecanismo, promesas defendibles, oferta, precio y preguntas.',
    porProducto: true,
    requiere: 'competencia',
    metodo: [REGLAS, `${LAB}/paso-3-mecanismo-y-oferta/SKILL.md`, AUDITORIA],
    herramientas: [...BASE_TT],
    creditos: { min: 20, max: 40, texto: 'Entre 20 y 40 créditos de TrendTrack (la medición en tu país)' },
    tarda: 'de 10 a 30 minutos',
    imprimible: true,
    adaptacion: [
      'Tu entrada es el resumen de traspaso y la investigación de la competencia de este producto (las rutas van abajo). No repitas búsquedas que ya están ahí.',
      'Las 9 secciones del brief son las etapas, en su orden. Las dosis son objetivos que fija el laboratorio: márcalo en cada tabla. El precio, si no lo dio el usuario, va como **Supuesto**.',
      'Llena "promesas": { "promesa": "", "se_puede": [""], "no_se_dice": [""] }. En "se_puede" y "promesa" NUNCA curar, tratar la/el…, eliminar, acabar con, quemar, desintoxicar, bajar kilos o tallas, adelgazar, aliviar, prevenir, clínicamente comprobado, garantizado ni medicamentos: la app las rechaza. El bloque de oferta sí puede llamarse «Tratamiento completo x3 $[precio]».',
      'Pregunta del carril (A: validar con genérico; B: producto propio): déjala como caja "clave" con tu recomendación; el usuario la decide en pantalla.',
    ],
  },
  'nombre-empaque': {
    titulo: 'Nombre y empaque',
    paso: 4,
    corto: 'Nombres para aprobar, el título premium del frente y el mockup del empaque con kie.ai (te muestra el costo antes).',
    porProducto: true,
    metodo: [REGLAS, `${LAB}/paso-4-marca-y-empaque/SKILL.md`, `${LAB}/paso-4-marca-y-empaque/references/prompt-maestro.md`, `${LAB}/paso-4-marca-y-empaque/references/higgsfield.md`, AUDITORIA],
    herramientas: [],
    web: true,
    creditos: { min: 0, max: 0, texto: 'Sin créditos de TrendTrack (busca en internet). El mockup se paga aparte en kie.ai, con tu sí' },
    tarda: 'de 10 a 25 minutos',
    adaptacion: [
      'Haz las partes A (referencia y análisis), B (8 a 12 nombres con búsqueda web de cada finalista, 3 favoritos) y C (3 títulos premium para cada favorito). NO hagas la D: el mockup lo genera la app con kie.ai cuando el usuario elige nombre y título en pantalla.',
      'De higgsfield.md toma SOLO «Cómo escribir el prompt del mockup» y «Revisión obligatoria»: tú dejas los datos del mockup en "empaque" y la app arma el prompt para kie.ai.',
      'Llena "nombres": [{ "nombre", "idea", "pronunciacion", "personalidad", "riesgo", "favorito": true|false, "busqueda": "qué encontraste al buscarlo" }], "titulos": { "<nombre favorito>": ["", "", ""] } y "empaque": { "formato": "matte stand-up zip pouch | tall rectangular carton box | …", "unidades": "", "color_fondo": "#HEX", "color_texto": "#HEX", "credibilidad": "dato de credibilidad (ej. 4 plantas · 1.500 mg por sobre)", "variante": "sabor o variante", "cantidad": "30 sobres", "simbolo": "mascota o símbolo original, o vacío" }.',
      'Los títulos del frente dicen qué es el producto en 2 a 4 palabras, sin claims, slogans ni beneficios (la app rechaza "adiós", "elimina", "quema", "piernas livianas"…). Aclara que falta la verificación oficial de marca (SIC clases 5 y 32 en Colombia, dominios, Instagram).',
    ],
  },
  vigilancia: {
    titulo: 'Vigilancia de competidores',
    paso: 5,
    corto: 'Una revisión diaria de tus competidores en TrendTrack con alertas, como tarea programada de la app.',
    porProducto: true,
    requiere: 'competencia',
    metodo: [REGLAS, `${LAB}/paso-5-vigilancia-competidores/SKILL.md`],
    herramientas: [...BASE_TT, 'daily_radar'],
    creditos: { min: 5, max: 20, texto: 'Montarla: entre 5 y 20 créditos de TrendTrack. Después, cada día que la actives: de 1 a 15' },
    tarda: 'de 5 a 15 minutos',
    diario: { min: 1, max: 15 },
    adaptacion: [
      'Ahora solo haces el MONTAJE: propón 5 a 10 marcas a vigilar en "marcas": [{ "nombre", "dominio", "por_que", "en_brandtracker": true|false, "pais" }] y 3 a 6 búsquedas por país en "busquedas": [{ "pais": "CO", "palabras": ["", ""] }] (en el idioma local, con keyword_mode=all). La app las muestra para que el usuario las apruebe y elija la hora.',
      'No crees tareas programadas: la app tiene la suya. No agregues marcas al brandtracker en el montaje.',
    ],
  },
  'vigilancia-diaria': {
    titulo: 'Vigilancia de competidores · corrida del día',
    oculto: true,
    porProducto: true,
    metodo: [`${LAB}/paso-5-vigilancia-competidores/SKILL.md`],
    herramientas: [...BASE_TT, 'daily_radar'],
    creditos: { min: 1, max: 15, texto: 'De 1 a 15 créditos de TrendTrack' },
    tarda: 'de 2 a 10 minutos',
    adaptacion: [
      'Es UNA corrida diaria («Qué hace cada corrida diaria» del método). Compara con los IDs ya vistos del archivo de estado que dice la tarea; solo alerta lo nuevo.',
      'Llena "alertas": [{ "tipo": "nuevo-entrante|se-consolida|angulo-nuevo|clon|escala", "titulo", "que_paso", "evidencia": { "id", "fecha", "dias", "url", "landing" }, "por_que_importa", "que_hacer", "pais" }] y "vistos": ["facebook_…"] (todos los IDs que viste hoy). Sin alertas: "alertas": [] y un "resumen" de una línea.',
    ],
  },
  // (2026-12-04) Propio de Kads (no del curso): la voz del cliente, con Reddit, Amazon, YouTube y TikTok leídos con Apify
  // y la web como respaldo. Vive en su pestaña de Investigación (pestana: true), no en la lista de radares.
  'voz-cliente': {
    titulo: 'Voz del cliente',
    paso: null,
    corto: 'El dolor y el deseo masivo, lo que más se repite y las palabras exactas con que la gente cuenta su problema.',
    porProducto: false,
    pestana: true,
    propio: true,
    metodo: ['app/server/claude/metodo-voz-cliente.md'],
    herramientas: [],
    web: true,
    creditos: { min: 0, max: 0, texto: 'Sin créditos de TrendTrack (lee con Apify y busca en internet)' },
    tarda: 'de 10 a 25 minutos',
    adaptacion: [
      'El producto o problema, el país, los idiomas, el periodo y las fuentes están en «Lo que pidió el usuario». Lo leído con Apify (abajo) es tu fuente principal: cuenta ahí las menciones. Completa con la búsqueda web solo lo que falte o no se pudo leer, y nunca cites algo de fuera del periodo pedido como si fuera de ahora.',
      '"menciones" = cuántas personas distintas lo dicen en lo leído (no cuántas veces lo dice una). "intensidad" = qué tan fuerte lo dicen, de 1 (lo mencionan de pasada) a 10 (desesperación, vergüenza, rabia, lágrimas). La app ordena el ranking por menciones × intensidad.',
      'Agrupa dolores, deseos y objeciones por "tema" (3 a 6 temas cortos, como «Cómo se ve», «Comer afuera», «Dinero», «Confianza»), con el mismo nombre de tema en cada uno que va junto.',
      'El mapa de lenguaje sale tal cual de lo leído: "lenguaje" (8 a 20 palabras o expresiones exactas, con sus menciones), "antes_despues" (cómo describen su vida con el problema y cómo quieren verse o sentirse), "emociones", "jerga" por país (solo si de verdad cambia entre países) y "no_usan" (palabras de marca que la gente NO dice, como «inflamación abdominal» o «bienestar digestivo», con lo que dice en su lugar).',
      'Llena "voz" (el formato va abajo). Cada cita lleva la frase tal cual, su link exacto y su fecha. La app comprueba los links contra lo leído y pone ella la fecha y los votos o likes.',
      'Etapas: 1) Fuentes y cobertura (qué se leyó y qué no, con cifras por fuente), 2) Para el copy: 5 a 8 ganchos o títulos escritos con las palabras de la gente (caja "clave"), con promesas defendibles. Lo demás ya lo dibuja la app desde "voz": no lo repitas en etapas.',
      'En "traspaso" deja en markdown lo que necesita quien escriba los anuncios: dolor masivo, deseo masivo, las 10 frases más fuertes con su link, la jerga, lo que no hay que decir y las objeciones a responder.',
    ],
  },
  'radar-temu': {
    titulo: 'Radar Temu',
    paso: null,
    corto: 'Los productos que Temu testea y escala en Meta, su competencia en español por país y su precio en Alibaba y en Effi.',
    porProducto: false,
    metodo: [`${EXTERNO}/radar-temu/radar-temu/SKILL.md`],
    herramientas: [...BASE_TT, 'get_brandtracker_scaling_ads'],
    web: true,
    creditos: { min: 50, max: 400, texto: 'El presupuesto que elijas (por defecto 150 créditos de TrendTrack)' },
    tarda: 'de 20 a 60 minutos',
    adaptacion: [
      'Sigue los pasos 1 a 7 del método. No corras scripts ni crees carpetas: el puntaje lo calcula la app con la misma fórmula de score.py a partir de "anuncios".',
      'No hay Chrome: no abras miniaturas ni resuelvas CAPTCHAs. Para Alibaba intenta WebFetch de la búsqueda; si no se puede leer, deja el enlace de búsqueda. Para el catálogo del proveedor (Effi) deja SOLO el enlace de búsqueda (https://effi.com.co/app/articulo_dropshipping?descripcion=<palabra>) con 2 a 4 sinónimos: la app no inicia sesión ni lee el catálogo.',
      'Escribe "anuncios": [{ "goods", "ad", "page", "tipo": "propio|catalogo", "dias", "rank_delta", "duplicados", "mercado", "alcance_ue", "crec_ue", "media", "thumb", "copy" }] (cada anuncio traído) y un bloque "candidatos" con una tarjeta por producto (los campos de «Formato de cada producto» del método: grp azul|meca|comp|sin, competencia por país, alibaba, catálogo con estado igual|parecido|no|sinid).',
    ],
  },
};

export const LISTA = Object.keys(MODOS).filter((m) => !MODOS[m].oculto);

export function disponible(modo) {
  const d = MODOS[modo];
  return Boolean(d && d.metodo.every((f) => fs.existsSync(path.join(RAIZ, f))));
}

export const aPublico = (modo) => {
  const d = MODOS[modo];
  return { modo, titulo: d.titulo, paso: d.paso, corto: d.corto, porProducto: d.porProducto, pestana: Boolean(d.pestana), trendtrack: d.herramientas.length > 0, propio: Boolean(d.propio), requiere: d.requiere || null, creditos: d.creditos, tarda: d.tarda, imprimible: Boolean(d.imprimible), diario: d.diario || null, disponible: disponible(modo) };
};
