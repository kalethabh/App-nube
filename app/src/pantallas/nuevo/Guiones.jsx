// El guion de cada anuncio: "Escribir el guion" -> tu IA (Claude o ChatGPT) lo escribe con la cuenta del usuario
// (POST /api/anuncios lanza la sesión "guion") -> se ve el avance real, frase por frase -> aparece el
// guion real (GET /api/anuncios/:slug/guion): lo que se dice, parte por parte, y lo que decidió la IA.
// Dos salidas: "Me gusta, producir" (POST …/producir y a la producción de ese anuncio) o "Pedir cambios"
// con palabras normales (POST …/guion/cambios: la misma sesión de tu IA, y vuelve el avance).
// Prompts, imágenes y el manifiesto van por dentro: nunca se muestran.
//
// Cada estilo se lee a su manera:
//   voz en off      lo que dice el narrador y lo que se ve, toma por toma
//   objeto parlante quién habla en cada toma
//   UGC             bloque por bloque, y los 2 arranques para probar (si los pidió)
//   podcast         la conversación en el orden en que se oye, con quién dice cada línea
//   entrevista      clip por clip, con su diálogo y el llamado a la acción del final
//   musical         las 2 o 3 letras: el usuario elige una (POST …/guion/letra) y la produce, o pide cambios
//   historia        la historia que se canta, acto por acto, y cómo va a sonar
import { Fragment, useEffect, useRef, useState } from 'react';
import { Check, ChevronDown, Eye, FileText, Film, Lightbulb, LoaderCircle, MessageSquareText, Mic, Music, PenLine, Plus, Send, Sparkles, Users, X } from 'lucide-react';
import { AreaTexto, Boton, Chip, Esqueleto, Pestanas, Seccion, Tarjeta, useAvisos } from '../../componentes/index.js';
import { apiNuevo, invalidar, useGuion, useSaldoKie } from '../../datos/api.js';
import { duracionEnPalabras } from '../../datos/formato.js';
import { ir, rutas } from '../../datos/rutas.js';
import { DETALLES, faltaDe, queDiceElGuion } from '../estilos/catalogo.js';
import { conDuracion, duracionAprox, duracionDeAjuste } from '../../datos/duracion.js';
import { leerGuion, tipoDeFalla } from './datos.js';
import { AvisoMotor, Progreso, TarjetaFalla } from './piezas.jsx';
import { useMotor } from '../ajustes/datos.js';
import { Producir } from './Producir.jsx';
import { BotonDescartar } from './Descartar.jsx';
import { SelloEstilo } from './SelloEstilo.jsx';
import { VozDelGuion } from './VozDelGuion.jsx';

/** Sugerencias para pedir cambios en palabras normales, según lo que se lee. */
const CAMBIOS_RAPIDOS = {
  guion: ['Haz el gancho más corto', 'Que suene más cercano', 'Menciona la oferta', 'Cambia el cierre'],
  musical: ['Haz el coro más pegadizo', 'Que sea más corta', 'Menciona la oferta', 'Dame otra opción distinta'],
  historia: ['Haz el gancho más fuerte', 'Que sea más corta', 'Cambia el villano', 'Menciona la garantía'],
};
const EJEMPLO_CAMBIO = {
  guion: 'Ej.: que el gancho sea más corto y que diga que el envío es gratis.',
  musical: 'Ej.: en la opción 2, que el coro diga que el envío es gratis.',
  historia: 'Ej.: que la suegra sea la que la humilla y que el cierre mencione la garantía.',
};
// Lo que suele tardar, por IA. Claude, medido: 2,6 min el guion de un claymation de 30 s (cuenta Max, 2026-10-25); los
// demás, a estimar. ChatGPT, medido en las pruebas reales del 2026-11-09 (esfuerzo alto, 2 corridas de los 13 estilos):
// los guiones con manifiesto, de 4,3 a 11,1 min (Lego, el más largo); las letras del musical, 2,3 y 2,4; la historia
// musical, 3,5 y 4,0.
const SUELE = {
  claude: { guion: 'suele tardar de 3 a 10 min', musical: 'suele tardar de 3 a 8 min', historia: 'suele tardar de 5 a 15 min' },
  codex: { guion: 'suele tardar de 5 a 12 min', musical: 'suele tardar de 2 a 6 min', historia: 'suele tardar de 4 a 10 min' },
};
// (2026-11-30a) con un video que mirar (Agregar, Clonar): medido en los «Agregar» del usuario (Claude, 2026-11-18 a 21),
// de 6,3 a 17,1 min según lo largo del video (antes de mirarlo en tandas)
const SUELE_CON_VIDEO = 'suele tardar de 6 a 18 min: mira tu video toma por toma';
const conVideo = (brief, clave) => clave === 'agregar' || Boolean(brief?.agregar) || Boolean(String(brief?.respuestas?.clonar || '').trim());
/** El "suele tardar" de esa IA (sin elegir, el de Claude). */
const sueleDe = (motor, tipo) => (SUELE[motor] || SUELE.claude)[tipo];
// Los guiones largos se muestran hasta la parte 14 y el resto con un botón.
const LARGO_SIN_PLEGAR = 20;
const VISIBLES = 14;

const palabrasDe = (t) => String(t || '').trim().split(/\s+/).filter(Boolean).length;
const MARCA = /^\s*\[[^\]]*\]\s*$/; // [Verso 1], [Coro]…

/** Cómo se lee el guion de cada estilo. */
function tipoDeHoja(clave) {
  if (clave === 'musical') return 'musical';
  if (clave === 'historias-musicales') return 'historia';
  return 'guion';
}

const mayuscula = (t) => (t ? t.charAt(0).toUpperCase() + t.slice(1) : t);

/**
 * El largo que se ve arriba del guion: el que estima el guion ("≈ 52 s"; duracionEstimada puede venir en segundos o ya
 * escrita) o, mientras se escribe, la duración elegida: "Duración: la decide la IA" o "Unos 2 min".
 */
function largoDe(guion, ajuste, clave) {
  const d = guion?.duracionEstimada ?? guion?.duracion_s;
  if (typeof d === 'number' && d > 0) return `≈ ${duracionEnPalabras(d)}`;
  if (typeof d === 'string' && d.trim()) return `≈ ${d.trim()}`;
  if (!conDuracion(clave)) return null;
  const a = duracionDeAjuste(ajuste?.duracion);
  if (a.decide === 'ia') return 'Duración: la decide la IA';
  return a.segundos ? mayuscula(duracionAprox(a.segundos)) : null;
}

/** La pestaña de cada estilo: "Claymation · unos 2 min" o "Claymation · duración: la decide la IA" (el musical, solo el nombre). */
function etiquetaPestana(estilo, ajuste) {
  if (!conDuracion(estilo.clave)) return estilo.nombre;
  const a = duracionDeAjuste(ajuste?.duracion);
  if (a.decide === 'ia') return `${estilo.nombre} · duración: la decide la IA`;
  return a.segundos ? `${estilo.nombre} · ${duracionAprox(a.segundos)}` : estilo.nombre;
}

const NOMBRE_PARTES = { podcast: ['línea', 'líneas'], entrevista: ['clip', 'clips'], ugc: ['bloque', 'bloques'], 'historias-musicales': ['línea', 'líneas'] };
const cuantas = (clave, n) => `${n} ${(NOMBRE_PARTES[clave] || ['parte', 'partes'])[n === 1 ? 0 : 1]}`;
const ENCABEZADO = { podcast: 'La conversación, en el orden en que se oye', entrevista: 'La entrevista, clip por clip', ugc: 'Lo que dice la persona a cámara', 'talking-object-pixar': 'Lo que dice cada personaje' };
const VISUAL = { crochet: 'Crochet', claymation: 'Claymation', 'zack-d-films': 'Zack D Films' };
const VOZ = { f: 'Voz femenina', m: 'Voz masculina' };

const textos = (lista) => (Array.isArray(lista) ? lista : []).map((d) => (typeof d === 'string' ? d : d?.texto || '')).filter(Boolean);

// ---------------------------------------------------------------- piezas de la hoja

function Parte({ p, edicion = null }) {
  const dialogo = Array.isArray(p.dialogo) ? p.dialogo.filter((d) => d && String(d.dice || '').trim()) : [];
  const editando = Boolean(edicion) && !dialogo.length;
  return (
    <li className="nv-linea">
      <div className="nv-linea__marca">
        <span className="nv-linea__n t-mono">{String(p.n ?? '').padStart(2, '0')}</span>
      </div>
      <div className="nv-linea__dice">
        {p.momento ? <span className="nv-linea__momento">{p.momento}</span> : null}
        {dialogo.length ? (
          <ul className="nv-dialogo">
            {dialogo.map((d, i) => (
              <li key={i} className={`nv-dialogo__linea${d.lado === 'B' ? ' nv-dialogo__linea--b' : ''}`}>
                <span className="nv-quien">{d.quien}</span>
                {d.dice}
                {d.como ? <span className="nv-actuacion">{d.como}</span> : null}
              </li>
            ))}
          </ul>
        ) : editando ? (
          <div className="nv-linea__editar">
            {p.quien ? <span className={`nv-quien${p.lado === 'B' ? ' nv-quien--b' : ''}`}>{p.quien}</span> : null}
            {edicion.regenerar ? (
              <button
                type="button"
                className={`nv-linea__regenerar${edicion.regenerando === p.n ? ' nv-linea__regenerar--girando' : ''}`}
                onClick={() => edicion.regenerar(p.n, edicion.valor(p))}
                disabled={edicion.guardando || edicion.regenerando !== null}
                title="Regenerar con IA: otra versión de esta parte"
                aria-label={`Regenerar con IA la parte ${p.n}`}
              >
                {edicion.regenerando === p.n ? <LoaderCircle size={15} strokeWidth={2.2} aria-hidden="true" /> : <Sparkles size={15} strokeWidth={2.2} aria-hidden="true" />}
              </button>
            ) : null}
            <AreaTexto
              aria-label={`Lo que se dice en la parte ${p.n}`}
              filas={Math.min(6, Math.max(2, Math.ceil(String(edicion.valor(p) || '').length / 70)))}
              maxLength={600}
              value={edicion.valor(p)}
              onChange={(e) => edicion.cambiar(p.n, e.target.value)}
              onBlur={() => edicion.alTerminar(p.n)}
              disabled={edicion.guardando || edicion.regenerando === p.n}
            />
            <SeVeEditable
              n={p.n}
              valor={edicion.vista(p)}
              generando={edicion.generandoVista(p.n)}
              onCambiar={(v) => edicion.cambiarVista(p.n, v)}
              onGenerar={() => edicion.generarVista(p.n)}
              bloqueado={edicion.guardando}
            />
          </div>
        ) : (
          <p className="nv-linea__texto">
            {p.quien ? <span className={`nv-quien${p.lado === 'B' ? ' nv-quien--b' : ''}`}>{p.quien}</span> : null}
            {p.dice}
          </p>
        )}
        {!editando && p.actuacion ? <p className="nv-actuacion">{p.actuacion}</p> : null}
        {!editando && (p.se_ve || p.seVe) ? <p className="nv-linea__se-ve">{p.se_ve || p.seVe}</p> : null}
        {edicion?.agregar && !dialogo.length ? (
          <button type="button" className="nv-linea__agregar" onClick={() => edicion.agregar(p.n)} disabled={edicion.guardando}>
            <Plus size={13} strokeWidth={2.4} aria-hidden="true" /> Agregar parte aquí
          </button>
        ) : null}
      </div>
    </li>
  );
}

/**
 * «Lo que se ve» al editar a mano (2026-11-18z): la app lo escribe sola cuando terminas de escribir lo que se dice
 * (o con el ✨), y lo puedes cambiar. Al guardar, la IA rehace esa escena para mostrar eso.
 */
function SeVeEditable({ n, valor, generando, onCambiar, onGenerar, bloqueado }) {
  return (
    <div className="nv-se-ve">
      <span className="nv-se-ve__etiqueta">
        <Eye size={12} strokeWidth={2.2} aria-hidden="true" /> Lo que se ve
        <button type="button" className="nv-se-ve__generar" onClick={onGenerar} disabled={bloqueado || generando} title="Escribirlo con IA según lo que se dice" aria-label={`Escribir con IA lo que se ve en la parte ${n}`}>
          {generando ? <LoaderCircle size={13} strokeWidth={2.2} aria-hidden="true" className="nv-se-ve__girando" /> : <Sparkles size={13} strokeWidth={2.2} aria-hidden="true" />}
        </button>
      </span>
      <AreaTexto
        aria-label={`Lo que se ve en la parte ${n}`}
        filas={3}
        maxLength={600}
        value={generando && !valor ? '' : valor}
        placeholder={generando ? 'Escribiendo lo que se ve…' : 'Se escribe solo cuando terminas de escribir lo que se dice.'}
        onChange={(e) => onCambiar(e.target.value)}
        disabled={bloqueado || generando}
      />
    </div>
  );
}

function Lista({ titulo, icono: Icono, items, clase = '' }) {
  if (!items.length) return null;
  return (
    <div className={`nv-decisiones ${clase}`}>
      <h4 className="nv-decisiones__titulo">
        <Icono size={14} strokeWidth={2.2} aria-hidden="true" /> {titulo}
      </h4>
      <ul>
        {items.map((d, i) => (
          <li key={i}>{d}</li>
        ))}
      </ul>
    </div>
  );
}

/** «Agregar»: lo que entendió la IA de tu video y tu pedido (el estilo, la duración y lo que se conserva). */
function PlanDelPedido({ plan }) {
  const datos = [
    plan.estiloNombre ? `Estilo: ${plan.estiloNombre}${plan.formato ? ` (${plan.formato.toLowerCase()})` : ''}` : null,
    `Duración: ${plan.duracion || 'la de tu video'}`,
    plan.idioma ? `Idioma: ${plan.idioma}` : null,
  ].filter(Boolean);
  return (
    <div className="nv-decisiones nv-decisiones--plan">
      <h4 className="nv-decisiones__titulo">
        <Sparkles size={14} strokeWidth={2.2} aria-hidden="true" /> Lo que entendió de tu video y tu pedido
      </h4>
      {plan.pedido ? <p className="nv-decisiones__nota">Pediste: «{plan.pedido}»</p> : null}
      {plan.resumen ? <p className="nv-decisiones__nota">{plan.resumen}</p> : null}
      <ul>
        {datos.map((d) => (
          <li key={d}>{d}</li>
        ))}
        {(plan.conserva || []).map((d, i) => (
          <li key={`c${i}`}>Se mantiene: {d}</li>
        ))}
        {(plan.cambia || []).map((d, i) => (
          <li key={`x${i}`}>Cambia: {d}</li>
        ))}
      </ul>
    </div>
  );
}

// ---------------------------------------------------------------- las imágenes de apoyo (B-roll), con su escena
// (2026-11-19k) «así como el podcast, las escenas B-roll también deben ser detalladas»: cada imagen de apoyo con lo que
// se ve (2 o 3 frases, muy visual), la cámara y dónde entra. Va debajo de su escena (o al final, en el podcast).

// (2026-11-19s) «que me permita regenerar y poder editar las escenas de apoyo»: en «Editar a mano» cada una tiene su
// cuadro y su ✨ (otra escena de la IA); fuera de él, «Editar» y «Otra escena» la abren ahí. Al guardar, la IA rehace
// los prompts de imagen y de video de ese B-roll para mostrar la escena nueva (sin cambiar dónde entra ni su duración).
function BrollDelGuion({ b, conDonde = false, edicion = null, acciones = null }) {
  const donde = b.encima ? `encima de la parte ${b.encima}` : b.despues ? `después de la parte ${b.despues}` : '';
  const editable = Boolean(edicion) && !b.tuyo;
  const generando = editable && edicion.generando(b.n);
  return (
    <div className={`nv-broll${editable ? ' nv-broll--editando' : ''}`}>
      <span className="nv-broll__etiqueta">
        <Film size={12} strokeWidth={2.2} aria-hidden="true" /> Imagen de apoyo {b.n}
        {b.tuyo ? ' · tu video' : ''}
        {conDonde && donde ? ` · ${donde}` : ''}
        {b.segundos ? ` · ${String(b.segundos).replace('.', ',')} s` : ''}
        {acciones && !b.tuyo && !edicion ? (
          <span className="nv-broll__acciones">
            <button type="button" className="nv-broll__boton" onClick={() => acciones.editar(b.n)} aria-label={`Editar la imagen de apoyo ${b.n}`}>
              <PenLine size={12} strokeWidth={2.2} aria-hidden="true" /> Editar
            </button>
            <button type="button" className="nv-broll__boton" onClick={() => acciones.regenerar(b.n)} aria-label={`Otra escena para la imagen de apoyo ${b.n}`}>
              <Sparkles size={12} strokeWidth={2.2} aria-hidden="true" /> Otra escena
            </button>
          </span>
        ) : null}
      </span>
      {b.con ? <span className="nv-broll__con">Con «{b.con}»</span> : null}
      {editable ? (
        <div className="nv-broll__editar">
          <AreaTexto
            aria-label={`Lo que se ve en la imagen de apoyo ${b.n}`}
            filas={3}
            maxLength={700}
            value={edicion.valor(b)}
            placeholder="Escribe la escena: qué se ve, quién, dónde, la luz y lo que pasa…"
            onChange={(e) => edicion.cambiar(b.n, e.target.value)}
            disabled={edicion.guardando || generando}
          />
          <button
            type="button"
            className={`nv-linea__regenerar${generando ? ' nv-linea__regenerar--girando' : ''}`}
            onClick={() => edicion.generar(b.n)}
            disabled={edicion.guardando || generando}
            title="Regenerar con IA: otra escena para esta imagen de apoyo"
            aria-label={`Regenerar con IA la imagen de apoyo ${b.n}`}
          >
            {generando ? <LoaderCircle size={15} strokeWidth={2.2} aria-hidden="true" /> : <Sparkles size={15} strokeWidth={2.2} aria-hidden="true" />}
          </button>
        </div>
      ) : b.se_ve ? (
        <p className="nv-broll__se-ve">{b.se_ve}</p>
      ) : (
        <p className="nv-broll__se-ve nv-broll__se-ve--sin">La escena la arma la IA al producir.</p>
      )}
      {editable && edicion.camara(b) ? <span className="nv-broll__camara">🎥 {edicion.camara(b)}</span> : !editable && b.camara ? <span className="nv-broll__camara">🎥 {b.camara}</span> : null}
    </div>
  );
}

// ---------------------------------------------------------------- el guion de cada persona (podcast y entrevista)
// (2026-11-19j) «cuando hay persona A y persona B, los guiones deben darse diferentes para cada una, también el
// detalle, expresiones y demás»: además de la conversación, una pestaña por persona con SOLO sus líneas, cómo dice
// cada una (emoción, tono, expresión, gesto), a qué responde y cómo es y habla esa persona; y «Copiar su guion».

/** Las líneas de la conversación en orden: [{ n, quien, lado, dice, como }] (podcast: una por parte; entrevista: su diálogo). */
export function lineasDeLaConversacion(partes) {
  const salida = [];
  for (const p of partes) {
    const dialogo = Array.isArray(p.dialogo) ? p.dialogo.filter((d) => d && String(d.dice || '').trim()) : [];
    if (dialogo.length) for (const d of dialogo) salida.push({ n: p.n, quien: d.quien, lado: d.lado, dice: d.dice, como: d.como || '' });
    else if (p.quien) salida.push({ n: p.n, quien: p.quien, lado: p.lado, dice: p.dice, como: p.actuacion || '' });
  }
  return salida;
}

/** Las personas que hablan (en el orden en que aparecen), con lo que se sabe de cada una. */
export function personasDelGuion(lineas, personajes = []) {
  const vistas = [];
  for (const l of lineas) if (l.quien && !vistas.includes(l.quien)) vistas.push(l.quien);
  return vistas.map((quien) => {
    const lado = lineas.find((l) => l.quien === quien)?.lado || 'A';
    const ficha = personajes.find((x) => x?.nombre === quien) || personajes.find((x) => String(x?.id || '').toUpperCase() === lado && !/entrevistador/i.test(x?.nombre || '')) || (/entrevistador/i.test(quien) ? personajes.find((x) => /entrevistador/i.test(`${x?.id || ''} ${x?.nombre || ''}`)) : null);
    return { quien, lado, como_es: ficha?.como_es || '', habla_asi: ficha?.habla_asi || '' };
  });
}

/** El texto para copiar el guion de una persona: sus líneas numeradas, cada una con cómo la dice. */
export function textoDelGuionDe(persona, lineas) {
  const suyas = lineas.filter((l) => l.quien === persona.quien);
  return [
    `Guion de ${persona.quien}`,
    persona.habla_asi ? `Cómo habla: ${persona.habla_asi}` : null,
    '',
    ...suyas.map((l, i) => `${i + 1}. ${l.dice}${l.como ? `\n   (${l.como})` : ''}`),
  ]
    .filter((x) => x !== null)
    .join('\n');
}

function GuionDePersona({ persona, lineas }) {
  const { aviso } = useAvisos();
  // sus líneas y, si justo antes habló el otro, a qué responde
  const suyas = lineas.map((l, i) => ({ ...l, responde: i > 0 && lineas[i - 1].quien !== persona.quien ? lineas[i - 1] : null })).filter((l) => l.quien === persona.quien);
  const copiar = async () => {
    try {
      await navigator.clipboard.writeText(textoDelGuionDe(persona, lineas));
      aviso({ tipo: 'ok', titulo: `Copiado el guion de ${persona.quien}` });
    } catch {
      aviso({ tipo: 'aviso', titulo: 'No pude copiarlo', texto: 'Selecciona el texto y cópialo a mano.' });
    }
  };
  return (
    <div className="nv-persona">
      <div className={`nv-persona__ficha${persona.lado === 'B' ? ' nv-persona__ficha--b' : ''}`}>
        <div>
          <strong>{persona.quien}</strong>
          <span className="t-chico t-3"> · {suyas.length} {suyas.length === 1 ? 'línea' : 'líneas'}</span>
          {persona.como_es ? <p className="nv-persona__dato">{persona.como_es}</p> : null}
          {persona.habla_asi ? (
            <p className="nv-persona__dato">
              <span className="nv-persona__etiqueta">Cómo habla</span> {persona.habla_asi}
            </p>
          ) : null}
        </div>
        <Boton variante="secundario" tamano="chico" icono={FileText} onClick={copiar}>
          Copiar su guion
        </Boton>
      </div>
      <ol className="nv-persona__lineas">
        {suyas.map((l, i) => (
          <li key={i} className="nv-persona__linea">
            {l.responde ? <p className="nv-persona__responde">Responde a {l.responde.quien}: «{l.responde.dice}»</p> : null}
            <p className="nv-persona__dice">{l.dice}</p>
            {l.como ? <p className="nv-actuacion">{l.como}</p> : null}
          </li>
        ))}
      </ol>
    </div>
  );
}

/** Lo que va debajo de toda hoja: quién aparece, lo que cambió y lo que decidió la IA. */
function Pie({ guion, letras }) {
  const personajes = (Array.isArray(guion?.personajes) ? guion.personajes : [])
    .filter((x) => x?.nombre)
    .map((x) => `${x.nombre}${x.como_es ? `: ${x.como_es}` : ''}${x.habla_asi ? `${x.como_es ? '.' : ':'} Habla así: ${x.habla_asi}` : ''}`);
  const cambios = textos(letras?.cambios_hechos?.length ? letras.cambios_hechos : guion?.cambiosHechos || guion?.cambios_hechos);
  const decisiones = textos(letras?.decisiones?.length ? letras.decisiones : guion?.decisiones);
  // «Agregar»: qué modelo hace cada escena y por qué (lo arma el servidor desde el manifiesto)
  const modelos = (Array.isArray(guion?.modelos) ? guion.modelos : [])
    .filter((x) => x?.modelo && x?.para)
    .map((x) => `${x.modelo} · ${x.para}${x.porque ? `: ${x.porque}` : ''}`);
  return (
    <>
      <Lista titulo="Quién aparece" icono={Users} items={personajes} clase="nv-decisiones--personajes" />
      <Lista titulo="El modelo de cada escena" icono={Sparkles} items={modelos} clase="nv-decisiones--modelos" />
      <Lista titulo="Lo que cambió" icono={PenLine} items={cambios} clase="nv-decisiones--cambios" />
      <Lista titulo="Lo que decidió la IA" icono={Lightbulb} items={decisiones} />
    </>
  );
}

function Cabecera({ estilo, datos }) {
  return (
    <div className="nv-guion__cabecera">
      <div className="nv-guion__meta">
        <span className="nv-guion__dato nv-guion__dato--estilo">
          <SelloEstilo clave={estilo.clave} familia={estilo.familia} tamano="chico" />
          {estilo.nombre}
        </span>
        {datos.filter(Boolean).map((d, i) => (
          <span key={i} className="nv-guion__dato">
            {d}
          </span>
        ))}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- la hoja de un guion hablado o con narrador

/** Una parte NUEVA al editar a mano: lo que se dice y, debajo, lo que se ve (se escribe solo). */
function ParteNueva({ x, guardando, generando, escribiendo = false, onCambiar, onTerminar, onGenerar, onEscribirConIA = null, onQuitar }) {
  return (
    <li className="nv-linea nv-linea--nueva">
      <div className="nv-linea__marca">
        <span className="nv-linea__n t-mono">+</span>
      </div>
      <div className="nv-linea__dice">
        <span className="nv-linea__momento">
          Parte nueva
          <button type="button" className="nv-linea__quitar" onClick={onQuitar} disabled={guardando} aria-label="Quitar esta parte nueva">
            <X size={12} strokeWidth={2.4} aria-hidden="true" />
          </button>
        </span>
        <div className="nv-linea__editar">
          {onEscribirConIA ? (
            <button
              type="button"
              className={`nv-linea__regenerar${escribiendo ? ' nv-linea__regenerar--girando' : ''}`}
              onClick={onEscribirConIA}
              disabled={guardando || escribiendo}
              title="Generar con IA lo que se dice en esta parte"
              aria-label="Generar con IA la parte nueva"
            >
              {escribiendo ? <LoaderCircle size={15} strokeWidth={2.2} aria-hidden="true" /> : <Sparkles size={15} strokeWidth={2.2} aria-hidden="true" />}
            </button>
          ) : null}
          <AreaTexto aria-label="Lo que se dice en la parte nueva" filas={2} maxLength={600} value={x.dice} placeholder="Escribe lo que se dice, o tócale ✨ para que lo escriba la IA…" onChange={(e) => onCambiar({ dice: e.target.value })} onBlur={onTerminar} disabled={guardando || escribiendo} autoFocus />
          <SeVeEditable n="nueva" valor={x.se_ve} generando={generando} onCambiar={(v) => onCambiar({ se_ve: v })} onGenerar={onGenerar} bloqueado={guardando || !x.dice.trim()} />
        </div>
      </div>
    </li>
  );
}

function HojaGuion({ estilo, ajuste, guion, encima, cambiando = false, continuidad = false, onGuardarLineas = null, onRegenerarLinea = null, onSeVe = null, onLineaNueva = null, onEscenaBroll = null }) {
  const [todas, setTodas] = useState(false);
  // editar a mano lo que se dice (cada parte en su cuadro); se guarda todo junto
  const [editando, setEditando] = useState(false);
  const [valores, setValores] = useState({});
  const [guardando, setGuardando] = useState(false);
  const [regenerando, setRegenerando] = useState(null); // la parte que la IA está reescribiendo
  // lo que se ve, por parte (lo escribe la IA al terminar de escribir, o el usuario) y las partes nuevas
  const [vistas, setVistas] = useState({});
  const [generandoVistas, setGenerandoVistas] = useState({});
  const [nuevas, setNuevas] = useState([]); // [{ id, despuesDe, dice, se_ve }]
  // las imágenes de apoyo (B-roll): lo que se ve (y la cámara que trae la ✨), por número
  const [brollVals, setBrollVals] = useState({});
  const [brollCamaras, setBrollCamaras] = useState({});
  const [generandoBroll, setGenerandoBroll] = useState({});
  const pedidoVista = useRef({});
  const original = (n) => (guion?.partes || []).find((x) => String(x.n) === String(n));
  const generarVista = async (clave, donde, dice) => {
    const texto = String(dice || '').trim();
    if (!texto || !onSeVe) return;
    const turno = (pedidoVista.current[clave] || 0) + 1;
    pedidoVista.current[clave] = turno;
    setGenerandoVistas((x) => ({ ...x, [clave]: true }));
    try {
      const seVe = await onSeVe(donde, texto);
      // (si mientras tanto se pidió otra, gana la última)
      if (seVe && pedidoVista.current[clave] === turno) {
        if (String(clave).startsWith('nueva-')) setNuevas((l) => l.map((x) => (`nueva-${x.id}` === clave ? { ...x, se_ve: seVe } : x)));
        else setVistas((x) => ({ ...x, [clave]: seVe }));
      }
    } finally {
      if (pedidoVista.current[clave] === turno) setGenerandoVistas((x) => ({ ...x, [clave]: false }));
    }
  };
  // al terminar de escribir una parte (sale del cuadro) con un texto distinto: lo que se ve, solo
  const alTerminar = (n) => {
    const v = valores[n];
    if (v === undefined || v.trim() === String(original(n)?.dice || '').trim() || vistas[n] !== undefined) return;
    generarVista(n, { n }, v);
  };
  // ✨ en una parte nueva: la IA escribe lo que se dice y, en seguida, lo que se ve
  const [escribiendoNueva, setEscribiendoNueva] = useState(null);
  const escribirNueva = async (x) => {
    setEscribiendoNueva(x.id);
    try {
      const dice = await onLineaNueva?.(x.despuesDe, x.dice);
      if (dice) {
        setNuevas((l) => l.map((y) => (y.id === x.id ? { ...y, dice, se_ve: '' } : y)));
        generarVista(`nueva-${x.id}`, { despuesDe: x.despuesDe }, dice);
      }
    } finally {
      setEscribiendoNueva(null);
    }
  };
  const agregar = (despuesDe) => setNuevas((l) => [...l, { id: `${Date.now()}${Math.random().toString(36).slice(2, 5)}`, despuesDe, dice: '', se_ve: '' }]);
  const regenerar = async (n, actual) => {
    setRegenerando(n);
    try {
      const dice = await onRegenerarLinea?.(n, actual);
      if (dice) setValores((x) => ({ ...x, [n]: dice }));
    } finally {
      setRegenerando(null);
    }
  };
  const empezar = () => {
    setValores({});
    setVistas({});
    setNuevas([]);
    setBrollVals({});
    setBrollCamaras({});
    setEditando(true);
    setTodas(true);
  };
  const brollOriginal = (n) => (Array.isArray(guion?.broll) ? guion.broll : []).find((b) => b?.n === n);
  const generarBroll = async (n) => {
    if (!onEscenaBroll || generandoBroll[n]) return;
    setGenerandoBroll((x) => ({ ...x, [n]: true }));
    try {
      const r = await onEscenaBroll(n, brollVals[n] ?? brollOriginal(n)?.se_ve ?? '');
      if (r?.se_ve) {
        setBrollVals((x) => ({ ...x, [n]: r.se_ve }));
        if (r.camara) setBrollCamaras((x) => ({ ...x, [n]: r.camara }));
      }
    } finally {
      setGenerandoBroll((x) => ({ ...x, [n]: false }));
    }
  };
  // fuera de «Editar a mano»: «Editar» y «Otra escena» abren la edición (y la ✨ pide la escena enseguida)
  const accionesBroll = onGuardarLineas && !cambiando && !editando ? { editar: () => empezar(), regenerar: (n) => { empezar(); generarBroll(n); } } : null;
  const brollCambiados = Object.entries(brollVals).filter(([n, v]) => v.trim() && v.trim() !== String(brollOriginal(Number(n))?.se_ve || '').trim());
  const edicionBroll = editando
    ? {
        valor: (b) => brollVals[b.n] ?? b.se_ve ?? '',
        cambiar: (n, v) => setBrollVals((x) => ({ ...x, [n]: v })),
        camara: (b) => brollCamaras[b.n] ?? b.camara ?? '',
        generar: onEscenaBroll ? generarBroll : () => {},
        generando: (n) => Boolean(generandoBroll[n]),
        guardando,
      }
    : null;
  const guardar = async () => {
    const lineas = [
      ...[...new Set([...Object.keys(valores), ...Object.keys(vistas)])].map((n) => ({ n: Number(n), dice: valores[n] ?? original(n)?.dice ?? '', ...(vistas[n] !== undefined ? { se_ve: vistas[n] } : {}) })),
      ...nuevas.filter((x) => x.dice.trim()).map((x) => ({ nueva: true, despuesDe: x.despuesDe, dice: x.dice, se_ve: x.se_ve })),
    ];
    setGuardando(true);
    try {
      const ok = await onGuardarLineas?.(lineas, brollCambiados.map(([n, v]) => ({ n: Number(n), se_ve: v.trim() })));
      if (ok !== false) setEditando(false);
    } finally {
      setGuardando(false);
    }
  };
  const edicion = editando
    ? {
        valor: (p) => valores[p.n] ?? p.dice ?? '',
        cambiar: (n, v) => setValores((x) => ({ ...x, [n]: v })),
        guardando,
        regenerar: onRegenerarLinea ? regenerar : null,
        regenerando,
        vista: (p) => vistas[p.n] ?? p.se_ve ?? p.seVe ?? '',
        cambiarVista: (n, v) => setVistas((x) => ({ ...x, [n]: v })),
        generarVista: (n) => generarVista(n, { n }, valores[n] ?? original(n)?.dice),
        generandoVista: (n) => Boolean(generandoVistas[n]),
        alTerminar,
        agregar: onSeVe ? agregar : null,
      }
    : null;
  const tocadas =
    new Set([
      ...Object.entries(valores).filter(([n, v]) => v !== original(n)?.dice).map(([n]) => n),
      ...Object.entries(vistas).filter(([n, v]) => v.trim() && v.trim() !== String(original(n)?.se_ve || '').trim()).map(([n]) => n),
    ]).size + nuevas.filter((x) => x.dice.trim()).length + brollCambiados.length;
  const partes = Array.isArray(guion?.partes) ? guion.partes.filter((p) => p && String(p.dice || '').trim()) : [];
  const mostradas = todas || partes.length <= LARGO_SIN_PLEGAR ? partes : partes.slice(0, VISIBLES);
  const faltan = partes.length - mostradas.length;
  const palabras = partes.reduce((s, p) => s + palabrasDe(p.dice), 0);
  const largo = largoDe(guion, ajuste, estilo.clave);
  const ganchos = Array.isArray(guion?.extras?.ganchos) ? guion.extras.ganchos.filter((g) => g?.dice) : [];
  const cta = guion?.extras?.cta || null;
  const variante = guion?.variante ? `Variante ${guion.variante === 'A' ? 'A · Gancho callejero' : 'B · Entrevista completa'}` : null;
  // las imágenes de apoyo con su escena: debajo de su parte (el podcast numera por línea, no por toma: van al final)
  const brolls = Array.isArray(guion?.broll) ? guion.broll.filter((b) => b && Number.isInteger(b.n)) : [];
  const brollEnLinea = estilo.clave !== 'podcast';
  const numerosPartes = new Set(partes.map((p) => p.n));
  const brollSuelto = brolls.filter((b) => !brollEnLinea || !numerosPartes.has(b.encima ?? b.despues));
  // el guion de cada persona (podcast y entrevista): una pestaña por persona además de la conversación
  const lineasConv = lineasDeLaConversacion(partes);
  const personas = personasDelGuion(lineasConv, Array.isArray(guion?.personajes) ? guion.personajes : []);
  const porPersona = personas.length >= 2 && !editando;
  const [vista, setVista] = useState('todo');
  const personaVista = porPersona ? personas.find((x) => x.quien === vista) || null : null;

  return (
    <div className={`nv-guion__hoja${cambiando ? ' nv-guion__hoja--cambiando' : ''}`}>
      <Cabecera
        estilo={estilo}
        datos={[
          continuidad ? 'Sin cortes' : null,
          guion ? (
            <>
              <FileText size={14} strokeWidth={2} aria-hidden="true" /> {palabras} palabras
            </>
          ) : null,
          largo ? <span className="t-num">{largo}</span> : null,
          guion ? cuantas(estilo.clave, partes.length) : null,
          variante,
        ]}
      />
      {encima}
      {guion ? (
        <>
          {guion.titulo ? <h3 className="nv-guion__titulo">{guion.titulo}</h3> : null}
          {guion.de_que_va ? <p className="nv-guion__de-que-va">{guion.de_que_va}</p> : null}
          <div className="nv-guion__columnas" aria-hidden="true">
            <span />
            <span>
              <Mic size={13} strokeWidth={2.2} /> {ENCABEZADO[estilo.clave] || 'Lo que se dice'}
            </span>
          </div>
          {onGuardarLineas && !cambiando ? (
            <div className="nv-editar-mano">
              {editando ? (
                <>
                  <span className="t-chico t-2">{tocadas ? `${tocadas} ${tocadas === 1 ? 'cambio' : 'cambios'}` : 'Toca un texto o una escena de apoyo y escríbelo como lo quieres.'}</span>
                  <div className="fila" style={{ '--hueco': '6px' }}>
                    <Boton variante="fantasma" tamano="chico" onClick={() => setEditando(false)} disabled={guardando}>
                      Cancelar
                    </Boton>
                    <Boton variante="primario" tamano="chico" icono={Check} onClick={guardar} cargando={guardando} disabled={!tocadas}>
                      Guardar
                    </Boton>
                  </div>
                </>
              ) : (
                <Boton variante="secundario" tamano="chico" icono={PenLine} onClick={empezar}>
                  Editar a mano
                </Boton>
              )}
            </div>
          ) : null}
          {porPersona ? (
            <Pestanas
              variante="segmentado"
              etiqueta="Ver el guion"
              items={[{ id: 'todo', etiqueta: 'La conversación' }, ...personas.map((x) => ({ id: x.quien, etiqueta: `Guion de ${x.quien}` }))]}
              activa={personaVista ? vista : 'todo'}
              onCambio={setVista}
            />
          ) : null}
          {personaVista ? <GuionDePersona persona={personaVista} lineas={lineasConv} /> : null}
          <ol className="nv-lineas" hidden={Boolean(personaVista)}>
            {mostradas.map((p, i) => (
              <Fragment key={`${p.n}-${i}`}>
                <Parte p={p} edicion={edicion} />
                {brollEnLinea
                  ? brolls
                      .filter((b) => (b.encima ?? b.despues) === p.n)
                      .map((b) => (
                        <li key={`broll-${b.n}`} className="nv-linea nv-linea--broll">
                          <div className="nv-linea__marca" />
                          <div className="nv-linea__dice">
                            <BrollDelGuion b={b} edicion={edicionBroll} acciones={accionesBroll} />
                          </div>
                        </li>
                      ))
                  : null}
                {editando
                  ? nuevas
                      .filter((x) => x.despuesDe === p.n)
                      .map((x) => (
                        <ParteNueva
                          key={x.id}
                          x={x}
                          guardando={guardando}
                          generando={Boolean(generandoVistas[`nueva-${x.id}`])}
                          escribiendo={escribiendoNueva === x.id}
                          onEscribirConIA={onLineaNueva ? () => escribirNueva(x) : null}
                          onCambiar={(cambio) => setNuevas((l) => l.map((y) => (y.id === x.id ? { ...y, ...cambio } : y)))}
                          onTerminar={() => x.dice.trim() && !x.se_ve && generarVista(`nueva-${x.id}`, { despuesDe: x.despuesDe }, x.dice)}
                          onGenerar={() => generarVista(`nueva-${x.id}`, { despuesDe: x.despuesDe }, x.dice)}
                          onQuitar={() => setNuevas((l) => l.filter((y) => y.id !== x.id))}
                        />
                      ))
                  : null}
              </Fragment>
            ))}
          </ol>
          {faltan > 0 ? (
            <button type="button" className="nv-guion__mas" onClick={() => setTodas(true)}>
              <ChevronDown size={16} strokeWidth={2.2} aria-hidden="true" /> Ver {cuantas(estilo.clave, faltan)} más
            </button>
          ) : null}
          {brollSuelto.length && !personaVista ? (
            <div className="nv-decisiones nv-decisiones--broll">
              <h4 className="nv-decisiones__titulo">
                <Film size={14} strokeWidth={2.2} aria-hidden="true" /> {brollSuelto.length === 1 ? 'La imagen de apoyo' : `Las ${brollSuelto.length} imágenes de apoyo`}
              </h4>
              {brollSuelto.map((b) => (
                <BrollDelGuion key={b.n} b={b} conDonde={brollEnLinea} edicion={edicionBroll} acciones={accionesBroll} />
              ))}
            </div>
          ) : null}
          {cta ? (
            <p className="nv-guion__extra">
              <Eye size={14} strokeWidth={2.2} aria-hidden="true" /> Al final, en pantalla: <strong>«{cta}»</strong>
            </p>
          ) : null}
          {ganchos.length ? (
            <div className="nv-decisiones nv-decisiones--ganchos">
              <h4 className="nv-decisiones__titulo">
                <Sparkles size={14} strokeWidth={2.2} aria-hidden="true" /> {ganchos.length === 1 ? 'Un arranque más para probar' : `${ganchos.length} arranques más para probar`}
              </h4>
              <p className="nv-decisiones__nota">El mismo anuncio con otro comienzo: sale como una versión aparte.</p>
              <ul>
                {ganchos.map((g, i) => (
                  <li key={g.id || i}>
                    {g.idea ? <strong>{g.idea}: </strong> : null}«{g.dice}»
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
          <Pie guion={guion} />
        </>
      ) : null}
    </div>
  );
}

// ---------------------------------------------------------------- la letra (musical): elegir una

function Letra({ letra }) {
  const bloques = [];
  for (const l of String(letra || '').split(/\r?\n/)) {
    const t = l.trim();
    if (!t) continue;
    if (MARCA.test(t)) bloques.push({ marca: t.replace(/^\[|\]$/g, '').trim(), lineas: [] });
    else {
      if (!bloques.length) bloques.push({ marca: null, lineas: [] });
      bloques[bloques.length - 1].lineas.push(t);
    }
  }
  return (
    <div className="nv-letra">
      {bloques.map((b, i) => (
        <div key={i} className="nv-letra__bloque">
          {b.marca ? <span className="nv-letra__marca">{b.marca}</span> : null}
          {b.lineas.map((l, j) => (
            <p key={j} className="nv-letra__linea">
              {l}
            </p>
          ))}
        </div>
      ))}
    </div>
  );
}

function HojaLetras({ estilo, letras, encima, cambiando = false, elegida, onElegir, puedeElegir }) {
  const opciones = Array.isArray(letras?.opciones) ? letras.opciones : [];
  const [activa, setActiva] = useState(elegida || 1);
  useEffect(() => {
    if (elegida) setActiva(elegida);
  }, [elegida]);
  const o = opciones.find((x) => x.n === activa) || opciones[0];
  return (
    <div className={`nv-guion__hoja${cambiando ? ' nv-guion__hoja--cambiando' : ''}`}>
      <Cabecera
        estilo={estilo}
        datos={[
          opciones.length ? `${opciones.length} letras para elegir` : null,
          letras?.visual ? `Se ve en ${VISUAL[letras.visual] || letras.visual}` : null,
          VOZ[letras?.vocalGender] || (letras ? 'La voz la elige la canción' : null),
        ]}
      />
      {encima}
      {letras && o ? (
        <>
          {letras.angulo ? <p className="nv-guion__de-que-va">{letras.angulo}</p> : null}
          {opciones.length > 1 ? (
            <div className="nv-letras__pestanas">
              <Pestanas
                etiqueta="Las letras"
                activa={o.n}
                onCambio={setActiva}
                items={opciones.map((x) => ({ id: x.n, icono: elegida === x.n ? Check : undefined, etiqueta: `Opción ${x.n}${x.titulo ? ` · ${x.titulo}` : ''}` }))}
              />
            </div>
          ) : null}
          <div className={`nv-opcion${elegida === o.n ? ' nv-opcion--elegida' : ''}`}>
            <div className="nv-opcion__cabecera">
              <div>
                <h3 className="nv-guion__titulo">{o.titulo || `Opción ${o.n}`}</h3>
                {o.concepto ? <p className="nv-opcion__concepto">{o.concepto}</p> : null}
              </div>
              {opciones.length > 1 ? (
                <Boton
                  variante={elegida === o.n ? 'secundario' : 'primario'}
                  tamano="chico"
                  icono={elegida === o.n ? Check : undefined}
                  disabled={!puedeElegir || elegida === o.n}
                  onClick={() => onElegir(o.n)}
                >
                  {elegida === o.n ? 'Elegida' : 'Elegir esta letra'}
                </Boton>
              ) : null}
            </div>
            <Letra letra={o.letra} />
            {o.ideaVisual ? (
              <p className="nv-opcion__visual">
                <Eye size={14} strokeWidth={2.2} aria-hidden="true" /> <span>{o.ideaVisual}</span>
              </p>
            ) : null}
          </div>
          <Pie letras={letras} />
        </>
      ) : null}
    </div>
  );
}

// ---------------------------------------------------------------- la historia musical: acto por acto

function HojaHistoria({ estilo, ajuste, guion, encima, cambiando = false }) {
  const [todas, setTodas] = useState(false);
  const partes = Array.isArray(guion?.partes) ? guion.partes.filter((p) => p && String(p.dice || '').trim()) : [];
  const mostradas = todas || partes.length <= LARGO_SIN_PLEGAR ? partes : partes.slice(0, VISIBLES);
  const faltan = partes.length - mostradas.length;
  const largo = largoDe(guion, ajuste, estilo.clave);
  const estilos = textos(guion?.estilos_cancion || guion?.cancion?.estilos);
  // los actos: "Acto 1 · Dolor", "Acto 1 · gancho"… se agrupan por su número. Si todas las líneas del acto dicen
  // lo mismo después del acto, va en el título; si no, cada línea muestra su parte ("gancho", "declive"…)
  const grupos = [];
  for (const p of mostradas) {
    const m = String(p.momento || '').match(/^\s*(acto\s*\d+)\s*(?:[·:\-–—]\s*(.*))?$/i);
    const acto = m?.[1] || null;
    const resto = (m ? m[2] : p.momento) || null;
    const ultimo = grupos[grupos.length - 1];
    if (!ultimo || (acto && ultimo.acto?.toLowerCase() !== acto.toLowerCase())) grupos.push({ acto, partes: [{ ...p, resto }] });
    else ultimo.partes.push({ ...p, resto });
  }
  for (const g of grupos) {
    const distintos = new Set(g.partes.map((x) => x.resto || ''));
    g.unaSola = distintos.size === 1;
    g.titulo = g.acto ? (g.unaSola && g.partes[0].resto ? `${g.acto} · ${g.partes[0].resto}` : g.acto) : null;
  }
  return (
    <div className={`nv-guion__hoja${cambiando ? ' nv-guion__hoja--cambiando' : ''}`}>
      <Cabecera
        estilo={estilo}
        datos={[
          guion ? (
            <>
              <FileText size={14} strokeWidth={2} aria-hidden="true" /> {partes.reduce((s, p) => s + palabrasDe(p.dice), 0)} palabras
            </>
          ) : null,
          largo ? <span className="t-num">{largo}</span> : null,
          guion ? cuantas(estilo.clave, partes.length) : null,
        ]}
      />
      {encima}
      {guion ? (
        <>
          {guion.titulo ? <h3 className="nv-guion__titulo">{guion.titulo}</h3> : null}
          {guion.de_que_va ? <p className="nv-guion__de-que-va">{guion.de_que_va}</p> : null}
          {estilos.length ? (
            <div className="nv-guion__extra nv-guion__extra--bloque">
              <Music size={14} strokeWidth={2.2} aria-hidden="true" />
              <div>
                <strong>Cómo va a sonar.</strong> Se hacen las dos versiones y eliges de oído:
                <ul>
                  {estilos.map((e, i) => (
                    <li key={i}>{e}</li>
                  ))}
                </ul>
              </div>
            </div>
          ) : null}
          <div className="nv-guion__columnas" aria-hidden="true">
            <span />
            <span>
              <Music size={13} strokeWidth={2.2} /> Lo que se canta, línea por línea
            </span>
          </div>
          {grupos.map((g, i) => (
            <div key={i} className="nv-acto">
              {g.titulo ? <h4 className="nv-acto__titulo">{g.titulo}</h4> : null}
              <ol className="nv-lineas">
                {g.partes.map(({ resto, ...p }, j) => (
                  <Parte key={`${p.n}-${j}`} p={{ ...p, momento: g.acto ? (g.unaSola ? null : resto) : p.momento }} />
                ))}
              </ol>
            </div>
          ))}
          {faltan > 0 ? (
            <button type="button" className="nv-guion__mas" onClick={() => setTodas(true)}>
              <ChevronDown size={16} strokeWidth={2.2} aria-hidden="true" /> Ver {cuantas(estilo.clave, faltan)} más
            </button>
          ) : null}
          <Pie guion={guion} />
        </>
      ) : null}
    </div>
  );
}

// ---------------------------------------------------------------- pedir cambios

function PedirCambios({ estilo, activo, enviando, onPedir, aprobado = false, terminado = false }) {
  const { nombre } = useMotor();
  const [texto, setTexto] = useState('');
  const tipo = tipoDeHoja(estilo.clave);
  const que = tipo === 'musical' ? 'tus letras estén escritas' : tipo === 'historia' ? 'tu historia esté escrita' : 'tu guion esté escrito';
  const enviar = async () => {
    const t = texto.trim();
    if (!t) return;
    if (await onPedir(t)) setTexto('');
  };
  return (
    <div className={`nv-cambios${activo ? '' : ' nv-cambios--espera'}`}>
      <div className="nv-cambios__cabecera">
        <MessageSquareText size={16} strokeWidth={2} aria-hidden="true" />
        <h4>Pedir cambios</h4>
      </div>
      <AreaTexto
        filas={3}
        disabled={!activo || enviando}
        placeholder={
          activo
            ? EJEMPLO_CAMBIO[tipo]
            : terminado
              ? 'Este anuncio ya se produjo: los cambios se hacen en el editor.'
              : aprobado
                ? 'Este anuncio ya se está produciendo: cuando termine, los cambios se hacen en el editor.'
                : `Cuando ${que}, aquí le pides a ${nombre} los cambios con tus palabras.`
        }
        value={texto}
        onChange={(e) => setTexto(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) enviar();
        }}
        aria-label={`Cambios para el guion de ${estilo.nombre}`}
      />
      <div className="fila fila--envolver" style={{ '--hueco': '6px' }}>
        {CAMBIOS_RAPIDOS[tipo].map((c) => (
          <Chip key={c} tamano="chico" disabled={!activo || enviando} onClick={() => setTexto((t) => (t.trim() ? `${t.trim()} ${c}.` : `${c}.`))}>
            {c}
          </Chip>
        ))}
      </div>
      <Boton variante="secundario" icono={Send} bloque cargando={enviando} disabled={!activo || !texto.trim()} onClick={enviar}>
        Pedir el cambio
      </Boton>
    </div>
  );
}

// ---------------------------------------------------------------- el guion de un anuncio, en vivo

/**
 * El lateral (pedir cambios, «Me gusta, producir» con su costo estimado) queda pegado arriba mientras bajas por el
 * guion. Si es más alto que la ventana (por ejemplo con «Con otro modelo» abierto), se pega por abajo: así el botón
 * de producir siempre se puede ver sin llegar al final del guion. (En una columna, debajo de 1180 px, no se pega.)
 */
function useLateralPegado() {
  const ref = useRef(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof ResizeObserver === 'undefined') return undefined;
    const ajustar = () => {
      const raiz = getComputedStyle(document.documentElement);
      const arriba = (parseFloat(raiz.getPropertyValue('--alto-barra')) || 60) + (parseFloat(raiz.getPropertyValue('--e-5')) || 20);
      const top = Math.min(arriba, window.innerHeight - el.offsetHeight - 20);
      el.style.top = top < arriba ? `${Math.round(top)}px` : '';
    };
    const ro = new ResizeObserver(ajustar);
    ro.observe(el);
    window.addEventListener('resize', ajustar);
    ajustar();
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', ajustar);
    };
  }, []);
  return ref;
}

function GuionVivo({ estilo: estiloPestana, ajuste, slug, motor, onEscribirDeNuevo, onVolverAlProducto, onBrief }) {
  const { aviso } = useAvisos();
  const [sondear, setSondear] = useState(true);
  const g = useGuion(slug, { cadaMs: sondear ? 2000 : undefined });
  const leido = leerGuion(g.datos);
  // «Agregar» que tu pedido pasó a otro estilo (Pixar, musical…): la hoja es la de ese estilo
  const destino = leido.brief?.estilo;
  const estilo = destino && destino !== estiloPestana.clave ? { ...estiloPestana, clave: destino } : estiloPestana;
  const tipo = tipoDeHoja(estilo.clave);

  // después de pedir un cambio, el servidor tarda un instante en marcarlo: se sigue mirando unos segundos
  const [lanzadoEn, setLanzadoEn] = useState(0);
  const vio = useRef(false);
  const corre = leido.estado === 'escribiendo';
  if (corre && g.datos) vio.current = true;
  const enGracia = lanzadoEn > 0 && !vio.current && Date.now() - lanzadoEn < 15000;
  const sinRuta = g.error?.estado === 404 && !g.datos; // el anuncio no existe (o el servidor no tiene la ruta)
  const escribiendo = !sinRuta && (corre || enGracia);
  // (también mientras la app elige la voz del narrador, para mostrarla apenas la tiene)
  const eligiendoVoz = Boolean(leido.voz?.eligiendo);
  useEffect(() => setSondear(escribiendo || eligiendoVoz), [escribiendo, eligiendoVoz]);
  // al volver a abrir, los ajustes de la tarjeta son los del anuncio (duración, voz y lo que eligió)
  useEffect(() => {
    if (leido.brief) onBrief?.(leido.brief);
  }, [Boolean(leido.brief)]); // eslint-disable-line react-hooks/exhaustive-deps

  const [ultimoPedido, setUltimoPedido] = useState(null);
  const [enviando, setEnviando] = useState(false);
  const [reintentando, setReintentando] = useState(false);
  const [produciendo, setProduciendo] = useState(false);
  const [sinSaldo, setSinSaldo] = useState(false);

  // la letra elegida (musical): la del servidor, o la que se acaba de tocar
  const [elegidaAqui, setElegidaAqui] = useState(null);
  const opciones = leido.letras?.opciones?.length || 0;
  const elegida = elegidaAqui ?? leido.letras?.elegida ?? (opciones === 1 ? 1 : null);
  const faltaElegir = tipo === 'musical' && opciones > 1 && !elegida;
  useEffect(() => {
    // otras letras (un cambio): se vuelve a elegir
    if (leido.cambiando) setElegidaAqui(null);
  }, [leido.cambiando]);

  // lo que pidió el usuario: el del servidor (sobrevive a cerrar la pantalla) o el que se acaba de mandar
  const pedido = leido.pedido || ultimoPedido;
  const hay = Boolean(leido.guion) || Boolean(leido.letras);
  const enCambio = hay && Boolean(leido.cambiando || pedido);
  const listo = !escribiendo && leido.estado === 'listo' && hay && !leido.aprobado;
  // el saldo de kie (gratis, sin números a la vista). Si no alcanza, se vuelve a mirar cada 10 s:
  // apenas recargas, el botón se enciende solo.
  const [vigilarSaldo, setVigilarSaldo] = useState(false);
  const saldo = useSaldoKie(listo ? slug : null, { cadaMs: vigilarSaldo ? 10000 : undefined });
  const alcanza = saldo.datos?.kie?.alcanza;
  const noAlcanza = alcanza === false || sinSaldo;
  useEffect(() => setVigilarSaldo(noAlcanza), [noAlcanza]);
  useEffect(() => {
    if (alcanza === true && vigilarSaldo) setSinSaldo(false); // una consulta nueva dice que ya alcanza
  }, [saldo.datos]); // eslint-disable-line react-hooks/exhaustive-deps

  const seguirMirando = () => {
    vio.current = false;
    setLanzadoEn(Date.now());
    setSondear(true);
    invalidar(`guion:${slug}`);
    g.recargar();
  };

  // el ícono ✨ de cada cuadro: otra versión de esa parte, de la IA (no guarda: la guarda el usuario con «Guardar»)
  const regenerarLinea = async (n, actual) => {
    try {
      const r = await apiNuevo.regenerarLinea(slug, n, actual);
      return r?.dice || null;
    } catch (e) {
      aviso({ tipo: 'error', titulo: 'No pude regenerar esa parte', texto: e?.message || 'Vuelve a intentarlo.', duracion: 9000 });
      return null;
    }
  };

  // ✨ en una parte nueva: lo que se dice, de la IA (no guarda: se guarda con «Guardar»)
  const lineaNueva = async (despuesDe, actual) => {
    try {
      const r = await apiNuevo.lineaNueva(slug, despuesDe, actual);
      return r?.dice || null;
    } catch (e) {
      aviso({ tipo: 'error', titulo: 'No pude escribir la parte nueva', texto: e?.message || 'Escríbela tú o vuelve a intentarlo.', duracion: 9000 });
      return null;
    }
  };

  // ✨ otra escena para una imagen de apoyo (no guarda: se guarda con «Guardar»)
  const escenaBroll = async (n, actual) => {
    try {
      return await apiNuevo.escenaBroll(slug, n, actual);
    } catch (e) {
      aviso({ tipo: 'error', titulo: 'No pude escribir otra escena', texto: e?.message || 'Escríbela tú o vuelve a intentarlo.', duracion: 9000 });
      return null;
    }
  };

  // lo que se ve (debajo de lo que escribiste): lo escribe la IA en segundos; no guarda (se guarda con «Guardar»)
  const seVe = async (donde, dice) => {
    try {
      const r = await apiNuevo.contextoVisual(slug, donde, dice);
      return r?.se_ve || null;
    } catch (e) {
      aviso({ tipo: 'error', titulo: 'No pude escribir lo que se ve', texto: e?.message || 'Escríbelo tú o vuelve a intentarlo.', duracion: 9000 });
      return null;
    }
  };

  // editar a mano: con narrador se aplica al instante (gratis); si alguien habla en el video, lo ajusta la IA
  const guardarLineas = async (lineas, broll = []) => {
    try {
      const r = await apiNuevo.editarLineas(slug, lineas, broll);
      if (r?.conIA) {
        setUltimoPedido('Tus textos, tal cual: ajustando las escenas, los tiempos y el video de esas partes');
        seguirMirando();
        aviso({ tipo: 'info', titulo: 'Aplicando tus cambios', texto: `${mayuscula(motor.nombre)} pone tus frases tal cual y ajusta lo que se ve, los tiempos y el video de esas partes.` });
      } else {
        invalidar(`guion:${slug}`);
        await g.recargar();
        if (r?.cambiadas) aviso({ tipo: 'exito', titulo: 'Guion actualizado', texto: 'Tus textos ya son los que lee la voz. Sin costo.' });
      }
      return true;
    } catch (e) {
      aviso({ tipo: 'error', titulo: 'No pude guardar tus textos', texto: e?.message || 'Vuelve a intentarlo.', duracion: 9000 });
      return false;
    }
  };

  const pedirCambio = async (pedidoNuevo) => {
    setEnviando(true);
    try {
      await apiNuevo.pedirCambios(slug, pedidoNuevo);
      setUltimoPedido(pedidoNuevo);
      setElegidaAqui(null);
      seguirMirando();
      return true;
    } catch (e) {
      const t = tipoDeFalla(e.datos?.error || e.message, { limite: e.datos?.limite });
      const nombre = mayuscula(motor.nombre);
      aviso({
        tipo: 'error',
        titulo:
          t === 'limite'
            ? `Tu plan de ${nombre} llegó a su límite de uso`
            : t === 'plan-sin-codex'
              ? 'Tu plan de ChatGPT no incluye Codex o ya no le queda uso'
              : t === 'sin-sesion'
                ? `Falta tu sesión de ${nombre}`
                : 'No pude pedir el cambio',
        texto: t === 'limite' ? 'Se libera solo en unas horas. Tu pedido no se perdió: vuelve a enviarlo después.' : e.message,
        accion: t === 'sin-sesion' && motor.elegido ? { etiqueta: 'Iniciar sesión', alHacer: () => motor.iniciarSesion() } : undefined,
        duracion: 9000,
      });
      return false;
    } finally {
      setEnviando(false);
    }
  };

  /** Musical: elegir una letra. Queda en el servidor (si todavía no tiene la ruta, se manda al producir). */
  const elegirLetra = async (n) => {
    setElegidaAqui(n);
    try {
      await apiNuevo.elegirLetra(slug, n);
      invalidar(`guion:${slug}`);
    } catch (e) {
      if (e.estado !== 404) aviso({ tipo: 'error', titulo: 'No pude guardar la letra que elegiste', texto: e.message });
    }
  };

  /**
   * Lo que falló vuelve a correr en el mismo anuncio (el servidor sabe si fue el guion o un cambio, y sigue
   * desde donde quedó). Si el servidor no tiene esa ruta: el cambio se vuelve a pedir, o el guion se
   * escribe en un anuncio nuevo con los mismos ajustes.
   */
  const reintentar = async () => {
    setReintentando(true);
    try {
      try {
        await apiNuevo.reintentarGuion(slug);
        seguirMirando();
      } catch (e) {
        if (e.estado !== 404) throw e;
        if (pedido && hay) {
          await apiNuevo.pedirCambios(slug, pedido);
          seguirMirando();
        } else await onEscribirDeNuevo();
      }
    } catch (e) {
      aviso({ tipo: 'error', titulo: 'No pude volver a intentarlo', texto: e.message });
    } finally {
      setReintentando(false);
    }
  };

  const producir = async () => {
    setProduciendo(true);
    try {
      await apiNuevo.producir(slug, tipo === 'musical' && elegida ? { letra: elegida } : undefined);
      invalidar('anuncios');
      invalidar(`guion:${slug}`); // al volver aquí, ya dice "Ya se está produciendo"
      ir(rutas.produccion(slug));
    } catch (e) {
      if (e.estado === 402 || e.datos?.saldo === false || e.datos?.alcanza === false || /saldo/i.test(e.message)) setSinSaldo(true);
      else aviso({ tipo: 'error', titulo: 'No pude arrancar la producción', texto: e.message, duracion: 9000 });
    } finally {
      setProduciendo(false);
    }
  };

  // ---- lo que va en la hoja: el avance, la falla o el guion
  let encima = null;
  const falla = sinRuta ? g.error : leido.estado === 'error' && !escribiendo ? leido.error : null;
  const queEs = tipo === 'musical' ? 'las letras' : tipo === 'historia' ? 'la historia' : 'el guion';
  const cargando = leido.estado === 'cargando' && !sinRuta;
  if (cargando) {
    encima = (
      <div className="nv-guion__vivo" aria-busy="true" aria-label="Cargando">
        <Esqueleto forma="texto" lineas={4} />
      </div>
    );
  } else if (escribiendo) {
    encima = (
      <div className="nv-guion__vivo">
        <Progreso
          titulo={`${mayuscula(motor.nombre)} ${enCambio ? 'está haciendo tu cambio' : tipo === 'musical' ? 'está escribiendo tus letras' : tipo === 'historia' ? 'está escribiendo tu historia' : 'está escribiendo tu guion'}`}
          frases={leido.progreso}
          inicio={leido.inicio}
          suele={enCambio ? 'un cambio tarda unos minutos' : tipo === 'guion' && conVideo(leido.brief, estiloPestana.clave) ? SUELE_CON_VIDEO : sueleDe(motor.id, tipo)}
          nota={
            enCambio && pedido ? (
              <>
                Tu pedido: <q>{pedido}</q>
              </>
            ) : (
              `Puedes salir de esta pantalla: ${queEs === 'las letras' ? 'las letras se siguen escribiendo y las encuentras' : `${queEs} se sigue escribiendo y lo encuentras`} en Mis anuncios.`
            )
          }
        />
      </div>
    );
  } else if (falla) {
    encima = (
      <div className={`nv-guion__falla${hay ? '' : ' nv-guion__falla--sola'}`}>
        <TarjetaFalla
          error={falla}
          limite={leido.limite}
          reinicio={leido.reinicio}
          que={enCambio ? 'el cambio' : queEs}
          motor={motor}
          onReintentar={reintentar}
          reintentando={reintentando}
          onVolver={onVolverAlProducto}
        />
      </div>
    );
  }

  const mostrarHoja = !(escribiendo && !enCambio);
  const continuidad = Boolean(leido.brief?.continuidad ?? ajuste?.continuidad);
  const lateral = useLateralPegado();
  return (
    <div className="nv-guion nv-aparece">
      {leido.plan && mostrarHoja ? <PlanDelPedido plan={leido.plan} /> : null}
      {tipo === 'musical' ? (
        <HojaLetras
          estilo={estilo}
          letras={mostrarHoja ? leido.letras : null}
          encima={encima}
          cambiando={escribiendo && enCambio}
          elegida={elegida}
          onElegir={elegirLetra}
          puedeElegir={listo}
        />
      ) : tipo === 'historia' ? (
        <HojaHistoria estilo={estilo} ajuste={ajuste} guion={mostrarHoja ? leido.guion : null} encima={encima} cambiando={escribiendo && enCambio} />
      ) : (
        <HojaGuion estilo={estilo} ajuste={ajuste} guion={mostrarHoja ? leido.guion : null} encima={encima} cambiando={escribiendo && enCambio} continuidad={continuidad} onGuardarLineas={listo ? guardarLineas : null} onRegenerarLinea={listo ? regenerarLinea : null} onSeVe={listo ? seVe : null} onLineaNueva={listo ? lineaNueva : null} onEscenaBroll={listo ? escenaBroll : null} />
      )}
      <aside className="nv-guion__lado" ref={lateral}>
        {leido.aprobado || cargando ? null : (
          <Tarjeta relleno="compacto">
            <PedirCambios estilo={estilo} activo={listo} enviando={enviando} onPedir={pedirCambio} aprobado={leido.aprobado} terminado={leido.terminado} />
          </Tarjeta>
        )}
        {leido.voz && !leido.aprobado && hay ? (
          <VozDelGuion
            slug={slug}
            estilo={estilo.clave}
            voz={leido.voz}
            onCambio={async () => {
              invalidar(`guion:${slug}`);
              await g.recargar();
            }}
          />
        ) : null}
        <Producir
          estilo={estilo}
          ajuste={ajuste}
          slug={slug}
          listo={listo && leido.puedeAprobar && !enviando}
          aprobado={leido.aprobado}
          terminado={leido.terminado}
          piezas={leido.piezas}
          produciendo={produciendo}
          sinSaldo={noAlcanza}
          bloqueado={alcanza === false}
          faltaElegir={faltaElegir}
          continuidad={continuidad}
          firmaCosto={tipo === 'musical' ? elegida || '' : ''}
          alCambiarModelo={saldo.recargar}
          onProducir={producir}
        />
        {!leido.aprobado && !escribiendo && !sinRuta && (listo || falla) ? (
          <div className="nv-guion__descartar">
            <BotonDescartar slug={slug} titulo={leido.guion?.titulo || leido.letras?.titulo || `tu anuncio ${estilo.nombre}`} texto="Descartar este anuncio" alDescartar={() => ir(rutas.tablero())} />
          </div>
        ) : null}
      </aside>
    </div>
  );
}

// ---------------------------------------------------------------- antes de escribir

/** (2026-12-02) Si se puede escribir el guion y, si no, el motivo corto (para la nota de la barra fija del paso 3). */
export function estadoEscribir({ estilos, ajustes, sinProducto, motor }) {
  const falta = estilos.map((e) => ({ e, p: faltaDe(e.clave, ajustes[e.clave]?.preguntas) })).find((x) => x.p);
  const largo = estilos.filter((e) => conDuracion(e.clave)).map((e) => ({ e, d: duracionDeAjuste(ajustes[e.clave]?.duracion) })).find((x) => x.d.decide === 'usuario' && !x.d.segundos);
  const motivo = sinProducto ? 'Falta tu producto' : motor.falta ? 'Falta tu IA' : falta ? `Falta «${falta.p.texto}»` : largo ? 'Revisa la duración' : null;
  return { puede: !motivo, motivo };
}

/** enBarra: el botón «Escribir el guion» va en la barra fija de abajo (PasoAnuncio), no en la tarjeta. */
export function Escribir({ estilos, ajustes, creando, sinProducto, motor, onEscribir, onVolverAlProducto, enBarra = false }) {
  const n = estilos.length;
  // (sin voz elegida la elige la app: ya no frena el guion)
  const sinVoz = [];
  const faltan = estilos.map((e) => ({ e, p: faltaDe(e.clave, ajustes[e.clave]?.preguntas) })).filter((x) => x.p);
  // "Yo digo cuánto" con el campo vacío o con algo que no se entiende ("45": ¿segundos o minutos?)
  const largos = estilos
    .filter((e) => conDuracion(e.clave))
    .map((e) => ({ e, d: duracionDeAjuste(ajustes[e.clave]?.duracion) }))
    .filter((x) => x.d.decide === 'usuario' && !x.d.segundos);
  const puede = !sinProducto && !sinVoz.length && !faltan.length && !largos.length && !motor.falta;

  if (motor.falta) {
    return (
      <Tarjeta variante="contorno" relleno="amplio">
        <AvisoMotor motor={motor} para="escribir tu guion" />
      </Tarjeta>
    );
  }

  const falta = faltan[0];
  const largo = largos[0];
  return (
    <Tarjeta variante="contorno" relleno="amplio" className="nv-escribir">
      <div className="nv-escribir__sellos" aria-hidden="true">
        {estilos.slice(0, 4).map((e, i) => (
          <SelloEstilo key={e.clave} clave={e.clave} familia={e.familia} tamano="grande" style={{ '--i': i }} />
        ))}
      </div>
      <div className="nv-escribir__textos">
        <h3 className="nv-escribir__titulo">{n === 1 ? `Listo para escribir el guion de ${estilos[0].nombre}` : `Listo para escribir ${n} guiones`}</h3>
        <p className="nv-escribir__texto">
          {sinProducto
            ? 'Primero cuéntame tu producto: sin su ficha no hay guion.'
            : sinVoz.length
              ? `Elige arriba la voz del narrador${n > 1 ? ` de ${sinVoz.map((e) => e.nombre).join(' y ')}` : ''} y lo escribo.`
              : falta
                ? `Falta un dato${n > 1 ? ` en ${falta.e.nombre}` : ''}: «${falta.p.texto}». ${falta.p.escribir ? 'Escríbelo arriba' : 'Complétalo arriba'} y lo escribo.`
                : largo
                  ? largo.d.texto.trim()
                    ? `Revisa la duración${n > 1 ? ` de ${largo.e.nombre}` : ''}. ${largo.d.motivo}`
                    : `Escribe arriba cuánto quieres que dure${n > 1 ? ` ${largo.e.nombre}` : ''} (por ejemplo, 45 s o 2 minutos) o deja que decida la IA.`
                  : `Con la ficha de tu producto y lo que elegiste arriba, con ${queDiceElGuion(estilos[0].clave)}. Después lo lees y pides cambios.`}
        </p>
      </div>
      {enBarra ? null : sinProducto ? (
        <Boton variante="primario" tamano="grande" onClick={onVolverAlProducto}>
          Ir a tu producto
        </Boton>
      ) : (
        <Boton variante="primario" tamano="grande" icono={Sparkles} cargando={creando} disabled={!puede} onClick={() => onEscribir()}>
          Escribir {n === 1 ? 'el guion' : 'los guiones'}
        </Boton>
      )}
    </Tarjeta>
  );
}

// ---------------------------------------------------------------- el brief de las pestañas cerradas

/**
 * Lee una vez el brief de un anuncio ya creado cuya pestaña no está abierta (la abierta lo lee en GuionVivo): así su
 * pestaña y su tarjeta de ajustes dicen la duración y la voz que se eligieron, también en un navegador que no los guardó.
 */
function LeerBrief({ slug, onBrief }) {
  const { datos } = useGuion(slug);
  const brief = leerGuion(datos).brief;
  useEffect(() => {
    if (brief) onBrief?.(brief);
  }, [Boolean(brief)]); // eslint-disable-line react-hooks/exhaustive-deps
  return null;
}

// ---------------------------------------------------------------- la sección

export function Guiones({ id, estilos, ajustes, anuncios, creando, sinProducto, motor, onEscribir, onVolverAlProducto, onBrief, enfoque = null }) {
  const [activa, setActiva] = useState(enfoque?.clave && estilos.some((e) => e.clave === enfoque.clave) ? enfoque.clave : estilos[0]?.clave);
  useEffect(() => {
    if (!estilos.some((e) => e.clave === activa)) setActiva(estilos[0]?.clave);
  }, [estilos, activa]);
  // un enlace al guion de un anuncio (la barra lateral, Te necesitan): su pestaña queda elegida
  useEffect(() => {
    if (enfoque?.clave && estilos.some((e) => e.clave === enfoque.clave)) setActiva(enfoque.clave);
  }, [enfoque]); // eslint-disable-line react-hooks/exhaustive-deps

  const conGuion = estilos.filter((e) => anuncios[e.clave]);
  const sinGuion = estilos.filter((e) => !anuncios[e.clave]);
  const n = estilos.length;
  const soloCantados = estilos.every((e) => tipoDeHoja(e.clave) !== 'guion');
  const suele = n === 1 && estilos[0].clave === 'agregar' ? SUELE_CON_VIDEO : sueleDe(motor.id, n === 1 ? tipoDeHoja(estilos[0].clave) : 'guion');

  return (
    <Seccion
      id={id}
      titulo={conGuion.length ? (n === 1 ? 'Lee tu guion' : 'Lee tus guiones') : n === 1 ? 'Tu guion' : 'Tus guiones'}
      icono={FileText}
      contador={n > 1 ? n : undefined}
      descripcion={
        conGuion.length
          ? soloCantados
            ? 'Lees solo lo que se canta: lo demás lo arma la app por dentro. Pide los cambios que quieras y, cuando te guste, se produce solo hasta el video.'
            : 'Lees solo lo que se dice: lo demás lo arma la app por dentro. Pide los cambios que quieras y, cuando te guste, se produce solo hasta el video.'
          : `${mayuscula(motor.nombre)} ${n === 1 ? 'lo escribe' : 'los escribe'} con tu cuenta y la ficha de tu producto. ${suele.charAt(0).toUpperCase()}${suele.slice(1)}.`
      }
      className="nv-guiones"
    >
      {!conGuion.length ? (
        <Escribir
          estilos={estilos}
          ajustes={ajustes}
          creando={creando}
          sinProducto={sinProducto}
          motor={motor}
          onEscribir={onEscribir}
          onVolverAlProducto={onVolverAlProducto}
        />
      ) : (
        <div className="pila" style={{ '--hueco': '20px' }}>
          {n > 1 ? (
            <Pestanas
              etiqueta="Guiones"
              activa={activa}
              onCambio={setActiva}
              items={estilos.map((e) => ({ id: e.clave, etiqueta: etiquetaPestana(e, ajustes[e.clave]) }))}
            />
          ) : null}
          {n > 1
            ? estilos
                .filter((e) => anuncios[e.clave] && e.clave !== activa)
                .map((e) => <LeerBrief key={anuncios[e.clave]} slug={anuncios[e.clave]} onBrief={(b) => onBrief?.(e.clave, b)} />)
            : null}
          {estilos
            .filter((e) => n === 1 || e.clave === activa)
            .map((e) =>
              anuncios[e.clave] ? (
                <GuionVivo
                  key={anuncios[e.clave]}
                  estilo={e}
                  ajuste={ajustes[e.clave]}
                  slug={anuncios[e.clave]}
                  motor={motor}
                  onEscribirDeNuevo={() => onEscribir(e.clave)}
                  onVolverAlProducto={onVolverAlProducto}
                  onBrief={(b) => onBrief?.(e.clave, b)}
                />
              ) : (
                <Escribir
                  key={e.clave}
                  estilos={sinGuion.filter((x) => x.clave === e.clave)}
                  ajustes={ajustes}
                  creando={creando}
                  sinProducto={sinProducto}
                  motor={motor}
                  onEscribir={() => onEscribir(e.clave)}
                  onVolverAlProducto={onVolverAlProducto}
                />
              )
            )}
        </div>
      )}
    </Seccion>
  );
}
