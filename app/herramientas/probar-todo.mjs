// Una sola orden para las pruebas que ya existen (BASE-001, parte «correr pruebas»; T01 del plano de la nube).
//
//   npm run probar -- <grupo>            (o: node app/herramientas/probar-todo.mjs <grupo>)
//
// Grupos:
//   rapido      pocos minutos, sin navegador ni Docker; es lo que se corre antes de cada cambio
//   seguridad   acceso, cuentas, permisos, claves y aislamiento
//   nube        guardado en la nube, archivado y el motor en contenedor
//   completo    todas las pruebas, tengan el grupo que tengan (las que no declaran grupo van solo aquí)
//
// Opciones:
//   --lista               solo muestra qué pruebas entran, sin correrlas
//   --solo a,b            solo las pruebas cuyo nombre contenga alguno de esos textos (la corrida queda FILTRADA)
//   --excluir a,b         saca las pruebas cuyo nombre contenga alguno de esos textos (la corrida queda FILTRADA)
//   --limite <segundos>   tiempo máximo de cada prueba (por defecto el de su fila, o 180)
//   --detalle             muestra la salida completa de cada prueba (por defecto, solo la de las que fallan)
//   --informe <archivo>   deja el resultado en JSON
//   --carpeta <dir>       busca también pruebas en otra carpeta
//   --solo-carpeta <dir>  busca solo en esa carpeta (la usa probar-corredor.mjs, la prueba de este archivo)
//
// Cómo se decide qué entra a cada grupo:
//   · Cada prueba nueva declara su grupo en un comentario en su PRIMERA línea, por ejemplo
//         // grupos: rapido seguridad
//     y entra sola, sin tocar este archivo. Sin ese comentario (y sin fila en TABLA) va solo a «completo».
//   · Las pruebas que ya existían no se editaron: su grupo, sus argumentos y su variable de entorno están en TABLA.
//   · Se buscan probar-*.mjs/.cjs/.js y prueba-humo.mjs en app/herramientas, probar-*.js en produccion/pruebas y
//     probar-*.cjs/.mjs/.js en diseno/herramientas. En las dos últimas carpetas solo corre lo que tiene fila en TABLA o
//     declara su grupo; el resto, y lo de NO_SE_CORRE, se nombra en un aviso («no sé correr …»).
//
// Cómo corre cada prueba (sin gastar nada):
//   · ANUNCIOS_MODO_PRUEBA=1 y el puerto PUERTO=4471 (rango 4471-4479). Una a una, nunca en paralelo.
//   · Una GUARDIA DE RED en cada proceso de Node de la prueba y en sus hijos de Node: solo deja conectar a esta misma
//     computadora (127.x, ::1, localhost, sockets de archivo). Si algo intenta salir a internet (un proveedor real),
//     la conexión se corta en el acto y la prueba cuenta como fallada aunque ella misma haya atrapado el error.
//     LÍMITE: la guardia vive dentro de Node. NO cubre programas que no son Node (curl, git, python, ffmpeg…) que una
//     prueba lance: esos pueden salir a internet sin que nada los detenga.
//   · No lee ni crea .env: las pruebas que necesitan claves usan las falsas que ellas mismas ponen.
//   · Antes de empezar se copia el contenido de los archivos que git sigue en temp/ y output/ (con lo que tengan en ese
//     momento, aunque no estén guardados en git). Después de cada prueba se comparan POR CONTENIDO y, si una prueba
//     cambió o borró alguno, se devuelve desde la copia (nunca con git checkout). También se devuelven si el corredor se
//     interrumpe (Ctrl+C, cierre de la terminal, error). Si alguno no se pudo devolver, sale con 1. Lo que no cubre: un
//     corte brusco (kill -9, apagón) no deja ejecutar nada; la copia queda en la carpeta temporal del sistema y su
//     ruta se imprime al empezar.
//
// Resultado de cada prueba:
//   OK        pasó
//   FALLA     falló, venció por tiempo, intentó salir a internet o se comportó distinto de lo anotado
//   CONOCIDA  falla exactamente como dice su fila de CONOCIDAS (ver más abajo); no hace salir 1
//   OMITIDA   no corrió. En rapido, seguridad y nube cualquier OMITIDA hace salir 1, salvo las que IMPOSIBLES declara por
//             nombre y motivo como imposibles en este equipo (por ejemplo Docker). Se listan siempre en el resumen y en la
//             última línea.
// Sale con 0 si nada falló, con 1 si algo falló (o no corrió sin estar declarado, o no se pudo devolver un archivo) y con
// 2 si la orden o las tablas de este archivo están mal escritas.
import { spawn, spawnSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import { createRequire } from 'node:module';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const AQUI = path.dirname(fileURLToPath(import.meta.url));
const RAIZ = path.resolve(AQUI, '..', '..');
const GRUPOS = ['rapido', 'seguridad', 'nube'];
const TODOS = [...GRUPOS, 'completo'];
const PUERTO = 4471; // rango permitido para estas pruebas: 4471-4479 (el humo usa también PUERTO + 1)
const LIMITE_POR_DEFECTO = 180;

// ---------------------------------------------------------------- lo que hay que declarar a mano

// Las pruebas que ya existían, sin editarlas. Una lista de pares (no un objeto) para poder detectar una clave repetida:
// en un objeto la segunda pisaría a la primera sin avisar. La clave es el nombre del archivo en app/herramientas o su
// ruta desde la raíz en las otras carpetas. Campos de cada fila (todos opcionales):
//   grupos   los grupos a los que además pertenece (completo es de todas)
//   args     argumentos para el archivo (los que hacen la prueba sin cuenta y sin gastar)
//   env      variables de entorno extra
//   limite   segundos máximos
//   requiere 'docker' (solo dentro de un contenedor) | 'navegador' (el paquete playwright) | 'navegador-de-la-app'
//            (playwright-core, el de la app) | 'navegador+app' (playwright y además la app arrancada en modo prueba: el
//            corredor la arranca en PUERTO y le pasa PUERTO_PANTALLAS) | 'pglite' (el paquete PGlite, con PGLITE_PACKAGE_PATH)
//   puertoFijo  el puerto que la prueba trae escrito y no se puede cambiar sin editarla (si cae fuera de 4471-4479)
// Una fila de aquí no manda sobre el comentario `// grupos:` del archivo, si lo trae.
const FILAS_TABLA = [
  // --- sin servidor, de unidad ---
  ['probar-permisos.mjs', { grupos: ['rapido', 'seguridad'] }],
  ['probar-permisos-sql.mjs', { grupos: ['seguridad'], requiere: 'pglite' }],
  ['probar-costo-imagen.mjs', { grupos: ['rapido'] }],
  ['probar-precios-resolucion.mjs', { grupos: ['rapido'] }],
  ['probar-embudo-textos.mjs', { grupos: ['rapido'] }],
  ['probar-medir-landing.mjs', { grupos: ['rapido'] }],
  ['probar-personas-landings.mjs', { grupos: ['rapido'] }],
  ['probar-capturas-landing.mjs', { grupos: ['rapido'] }],
  ['probar-shopify-carpetas.mjs', { grupos: ['rapido'] }],
  ['probar-notificaciones-landings.mjs', { grupos: ['rapido'] }],
  ['probar-titulos-imagen.mjs', { grupos: ['rapido'] }],
  ['probar-copy.mjs', { grupos: ['rapido'] }],
  ['probar-plantilla-copy.mjs', { grupos: ['rapido'] }],
  ['probar-sep.mjs', { grupos: ['rapido'] }],
  ['probar-sep-metodo.mjs', { grupos: ['rapido'] }],
  ['probar-sep-ventanas.mjs', { grupos: ['rapido'] }],
  ['probar-oficina.mjs', { grupos: ['rapido'] }],
  ['probar-oficina-aprobaciones.mjs', { grupos: ['rapido'] }],
  ['probar-oficina-produccion.mjs', { grupos: ['rapido'] }],
  ['probar-causas-fallo.mjs', { grupos: ['rapido'] }],
  ['probar-salud.mjs', { grupos: ['rapido'] }],
  ['probar-estado-ia.mjs', { grupos: ['rapido'] }],
  ['probar-interfaz-firma.mjs', { grupos: ['rapido'] }],
  ['probar-logo-producto.mjs', { grupos: ['rapido'] }],
  ['probar-carpetas-producto.mjs', { grupos: ['rapido'] }],
  ['probar-unir-productos.mjs', { grupos: ['rapido'] }],
  ['probar-borrar-generaciones.mjs', { grupos: ['rapido'] }],
  ['probar-material.mjs', { grupos: ['rapido'] }],
  ['probar-portadas.mjs', { grupos: ['rapido'] }],
  ['probar-voces-hosts.mjs', { grupos: ['rapido'] }],
  ['probar-skills-recortadas.mjs', { grupos: ['rapido'] }],
  ['probar-plantillas-referencia.mjs', { grupos: ['rapido'] }],
  ['probar-investigacion-andromeda.mjs', { grupos: ['rapido'] }],
  ['probar-investigacion-costo.mjs', { grupos: ['rapido'] }],
  ['probar-investigacion-para-copy.mjs', { grupos: ['rapido'] }],
  ['probar-ia-con-internet.mjs', { grupos: ['rapido', 'seguridad'] }],
  ['probar-funciona-subir.mjs', { grupos: ['rapido'] }],
  ['probar-apify-clave.mjs', { grupos: ['rapido', 'seguridad'] }],
  ['probar-cambiar-cuenta.mjs', { grupos: ['rapido', 'seguridad'] }],
  ['probar-clonar-aislado.mjs', { grupos: ['seguridad'], requiere: 'navegador-de-la-app' }],
  ['probar-almacenamiento.mjs', { grupos: ['rapido', 'nube'] }],
  ['probar-archivo-nube.mjs', { grupos: ['nube'] }],
  ['probar-nube.mjs', { grupos: ['nube'] }],
  ['probar-papelera.mjs', { grupos: ['nube'] }],
  ['probar-papelera-limpieza.mjs', { grupos: ['nube'] }],
  // --- con la app en modo prueba (la arrancan ellas) ---
  ['probar-acceso.mjs', { grupos: ['seguridad'] }],
  ['probar-cuentas.mjs', { grupos: ['seguridad'] }],
  ['probar-cuentas-locales.mjs', { grupos: ['seguridad'] }],
  ['probar-conector.mjs', { grupos: ['seguridad'] }],
  ['probar-fuentes-entrar.mjs', { grupos: ['seguridad'] }],
  ['probar-extension-chrome.mjs', { grupos: ['seguridad'], requiere: 'navegador', args: [String(PUERTO)] }],
  ['probar-nube-ver.mjs', { grupos: ['nube'], puertoFijo: 4482 }],
  ['probar-nube-motor.mjs', { grupos: ['nube'], requiere: 'docker' }],
  ['probar-ia-contenedor.mjs', { grupos: ['nube'], requiere: 'docker' }],
  ['probar-nube-cliente.mjs', { grupos: ['nube'], requiere: 'navegador' }],
  ['probar-papelera-app.mjs', { grupos: ['nube'] }],
  ['probar-inspiracion.mjs', { puertoFijo: 4493 }],
  // --- con navegador (necesitan el paquete playwright) ---
  ['probar-embudo-ui.mjs', { requiere: 'navegador', env: { EMBUDO_UI: '1' } }],
  ['probar-avisos-actualizaciones-ui.mjs', { requiere: 'navegador' }],
  ['probar-carpetas-generacion.mjs', { requiere: 'navegador' }],
  ['probar-embudo-landing.mjs', { requiere: 'navegador' }],
  ['probar-embudo-medios.mjs', { requiere: 'navegador' }],
  ['probar-flow.mjs', { requiere: 'navegador' }],
  ['probar-landings.mjs', { requiere: 'navegador' }],
  ['probar-landings-rapidas.mjs', { requiere: 'navegador' }],
  ['probar-carpetas-productos-ui.cjs', { requiere: 'navegador+app' }],
  ['probar-conexiones-faltantes.cjs', { requiere: 'navegador+app' }],
  ['probar-diseno.cjs', { requiere: 'navegador+app' }],
  ['probar-escalar-video.cjs', { requiere: 'navegador+app' }],
  ['probar-estilo-como-paso.cjs', { requiere: 'navegador+app' }],
  ['probar-logo-producto-ui.cjs', { requiere: 'navegador+app' }],
  ['probar-oficina-v3.cjs', { requiere: 'navegador+app' }],
  // --- pesadas: producen medios con ffmpeg o Remotion ---
  ['probar-agregar.mjs', { limite: 600 }],
  ['probar-plan-gratis.mjs', { limite: 900 }],
  ['probar-video-imagenes.mjs', { limite: 300 }],
  ['probar-exportar-tramos.mjs', { limite: 300 }],
  ['probar-imagen-ads.mjs', { limite: 600 }],
  ['probar-imagen-por-revisar.mjs', { limite: 600 }],
  // --- el motor (produccion/pruebas): sin red, contra el kie simulado; sin grupo, solo en completo ---
  ['produccion/pruebas/probar-creacion-incierta.js', { limite: 300 }],
  ['produccion/pruebas/probar-estimar-costo.js', { limite: 300 }],
  ['produccion/pruebas/probar-imagen-ads.js', { limite: 600 }],
  ['produccion/pruebas/probar-imagenes-chatgpt.js', { limite: 300 }],
  ['produccion/pruebas/probar-integracion-kads.js', { limite: 300 }],
  ['produccion/pruebas/probar-modelos-parecidos.js', { limite: 300 }],
  ['produccion/pruebas/probar-modelos.js', { limite: 300 }],
  // --- Codex: solo lo que no usa cuenta ni gasta (--contrato y --tareas --home-usuario usan la cuenta de ChatGPT) ---
  ['probar-codex.mjs', { args: ['--unidad'], limite: 300 }],
  // --- el humo, sin producir el anuncio (el completo hace un MP4 y ocupa disco) ---
  ['prueba-humo.mjs', { env: { HUMO_SIN_ANUNCIO: '1' }, limite: 600 }],
];

// Lo que NO se corre y por qué (se nombra en un aviso en cada corrida).
const FILAS_NO_SE_CORRE = [
  ['produccion/pruebas/probar-velocidad.js', 'pide como argumento el nombre de un anuncio real (zenme-triptofano…) y mide el motor sobre él'],
  ['diseno/herramientas/probar-maquetas.cjs', 'abre las maquetas en un navegador y reescribe las capturas de diseno/propuestas/'],
];

// Pruebas que en este equipo NO pueden correr y así lo declara este archivo, por nombre y por qué. Es lo único que deja
// que una OMITIDA no haga salir 1 en rapido, seguridad y nube. El motivo tiene que coincidir con el `requiere` de su fila
// de TABLA: una prueba que no corre por otra razón (por ejemplo, falta app/dist) sigue haciendo salir 1.
const FILAS_IMPOSIBLES = [
  ['probar-nube-motor.mjs', 'docker'],
  ['probar-ia-contenedor.mjs', 'docker'],
  ['probar-nube-cliente.mjs', 'navegador'],
  ['probar-extension-chrome.mjs', 'navegador'],
  ['probar-clonar-aislado.mjs', 'navegador-de-la-app'],
  ['probar-permisos-sql.mjs', 'pglite'],
];

// Las que ya fallan sin este corredor, cada una con su motivo COMPROBADO (2026-12-15, en esta misma carpeta de trabajo,
// corriendo el archivo a mano con `node <archivo>`). No se arreglan aquí: solo se anotan para que no tapen una falla
// nueva. Una conocida solo vale si TODO coincide; si no, es una FALLA nueva:
//   codigo     el código de salida exacto de la prueba (0 si pasa sus comprobaciones y solo la corta la guardia)
//   evidencia  líneas que tienen que aparecer, cada una ANCLADA con ^ y $ (la línea exacta, no un pedazo)
//   fallas     TODAS las líneas de falla que la prueba puede imprimir (FALLA…, MAL…, ✖…, «Error:» al inicio), ancladas;
//              una línea de falla que no esté aquí es otra comprobación que falló
//   destinos   el conjunto de destinos que la guardia puede cortar (lista permitida exacta, «host:puerto»); uno que no
//              esté aquí es una salida nueva a internet
// Nunca vale si la prueba venció por tiempo. Una conocida que pasa se avisa («ahora pasa») para quitarla de aquí.
// Lo que la oficina consulta de verdad (páginas de estado y saldos) cada vez que se arma; la guardia lo corta. Según el
// momento sale un pedazo distinto de la lista, por eso se compara contra la lista permitida y no contra una cantidad.
const DESTINOS_ESTADO = ['status.claude.com:443', 'status.openai.com:443', 'status.elevenlabs.io:443', 'metastatus.com:443', 'api.elevenlabs.io:443', 'api.kie.ai:443'];
const FILAS_CONOCIDAS = [
  ['probar-funciona-subir.mjs', {
    codigo: 1,
    evidencia: [/^\s*"Error: ENOENT: no such file or directory, open '[^']*[\\/]temp[\\/]\.prueba-funciona-[A-Za-z0-9]+[\\/]b\.webp'.*$/],
    fallas: [/^FALLA La prueba corre entera$/],
    motivo: 'el ffmpeg de esta Mac (Homebrew 9.0.2) no trae el codificador WEBP («Default encoder for format webp is probably disabled»), así que la prueba no puede fabricar su imagen b.webp y se cae al leerla. De paso, la app descarta de temp/_funcionan/lista.json lo que no tiene imagen: por eso el corredor devuelve ese archivo desde su copia.',
  }],
  ['probar-skills-recortadas.mjs', {
    codigo: 1,
    evidencia: [/^Error: ENOENT: no such file or directory, open '[^']*[\\/]temp[\\/]aguaje-complex-10x-podcast-20261113-1712[\\/]app[\\/]brief\.json'$/],
    fallas: [/^Error: ENOENT: no such file or directory, open '[^']*[\\/]temp[\\/]aguaje-complex-10x-podcast-20261113-1712[\\/]app[\\/]brief\.json'$/],
    motivo: 'lee el anuncio real temp/aguaje-complex-10x-podcast-20261113-1712/app/brief.json, que no existe en esta carpeta ni en la principal (es un dato de otro computador).',
  }],
  ['probar-voces-hosts.mjs', {
    codigo: 1,
    evidencia: [/^\s*"Error: vdevice\.dylib' \(no such file\), .*libavdevice\.dylib' \(no such file\).*$/],
    fallas: [/^FALLA La prueba corre entera$/],
    motivo: 'voces-hosts.js llama al ffmpeg que trae Remotion (remotion/node_modules/@remotion/compositor-darwin-arm64/ffmpeg) sin su carpeta de trabajo, y ese programa no encuentra libavdevice.dylib («Library not loaded»); pasa igual al lanzarlo a mano desde la carpeta principal.',
  }],
  ['probar-nube-ver.mjs', {
    codigo: 1,
    evidencia: [/^FALLA la miniatura del video sale de la copia de la nube$/, /^\s*404$/, /^7\/8 OK$/],
    fallas: [/^FALLA la miniatura del video sale de la copia de la nube$/],
    motivo: 'miniaturas.js usa el ffmpeg que trae Remotion sin su carpeta de trabajo y en esta Mac ese programa no encuentra libavdevice.dylib (la misma causa de probar-voces-hosts). Las otras 7 comprobaciones pasan.',
  }],
  ['probar-oficina.mjs', {
    codigo: 0,
    destinos: DESTINOS_ESTADO,
    motivo: 'sus 22 comprobaciones pasan (sale 0), pero armar la oficina consulta de verdad las páginas de estado y los saldos de kie.ai y ElevenLabs sin simularlos; la guardia de modo prueba corta esas llamadas (según el momento, 4 a 6 de esos destinos) y por eso cuenta como falla. Sin guardia, esta prueba habla con proveedores reales.',
  }],
  ['probar-conector.mjs', {
    codigo: 0,
    destinos: ['medias.trendtrack.io:443', ...DESTINOS_ESTADO],
    motivo: 'sus 32 comprobaciones pasan (sale 0), pero la app trata de bajar de medias.trendtrack.io (un proveedor real) la imagen de referencia de una estructura que no está en disco (imagen-ads/estructuras.js, asegurarReferencia) y, al armar la oficina, consulta las páginas de estado y los saldos (api.elevenlabs.io, api.kie.ai…); esta carpeta no trae esas imágenes (mis_archivos/ no se versiona) y la guardia corta la llamada, que además tarda unos 35 s.',
  }],
  ['probar-fabrica.mjs', {
    codigo: 1,
    evidencia: [/^ErrorApp: No encuentro ese producto\.$/],
    fallas: [/^ErrorApp: No encuentro ese producto\.$/],
    motivo: 'la parte «Producir» usa el producto real vitaldrops-d183, que no existe en temp/_productos de esta carpeta ni de la principal (idValido pide su producto.json): es un dato de otro computador.',
  }],
  ['probar-imagen-ads.mjs', {
    codigo: 1,
    evidencia: [/^\s+→ Error: ENOENT: no such file or directory, copyfile '[^']*[\\/]app[\\/]muestras[\\/]plantillas[\\/]producto-muestra\.png' -> '[^']*'$/],
    fallas: [/^FALLA La sección 11 corre entera$/],
    destinos: ['medias.trendtrack.io:443', ...DESTINOS_ESTADO],
    motivo: 'su sección 11 copia app/muestras/plantillas/producto-muestra.png, que no está en git ni en la carpeta principal; además la app trata de bajar de medias.trendtrack.io (proveedor real) una imagen de referencia que falta en disco y la guardia la corta. El resto (155 de 156) pasa.',
  }],
  ['probar-codex.mjs', {
    codigo: 1,
    evidencia: [
      /^\s+FALLA cada tarea-\*\.md de app\/server\/claude tiene su entrada$/,
      /^\s+→ \["tarea-investigacion-andromeda\.md","tarea-investigacion-chat\.md","tarea-investigacion-mercado\.md","tarea-investigacion-trendtrack\.md","tarea-investigacion-voz\.md","tarea-modo-investigacion\.md","tarea-reddit-plan\.md"\]$/,
    ],
    fallas: [/^\s+FALLA cada tarea-\*\.md de app\/server\/claude tiene su entrada$/, /^\s+MAL\s+unidad-falso\.mjs: exit 1$/],
    motivo: 'el desfase está en unidad-falso.mjs: material-esperado.json no tiene entrada para 7 tarea-*.md de investigación (4 de 5 pruebas de unidad bien, 473 casos bien y 1 mal).',
  }],
];

// ---------------------------------------------------------------- tablas con claves únicas

function mapaUnico(nombre, pares) {
  const mapa = new Map();
  const repetidas = [];
  for (const [clave, valor] of pares) {
    if (mapa.has(clave)) repetidas.push(clave);
    mapa.set(clave, valor);
  }
  if (repetidas.length) throw new Error(`${nombre}: clave repetida (la segunda pisaría a la primera): ${[...new Set(repetidas)].join(', ')}`);
  return mapa;
}

const anclada = (re) => re instanceof RegExp && re.source.startsWith('^') && re.source.endsWith('$');

function validarConocidas(mapa) {
  for (const [clave, c] of mapa) {
    for (const campo of ['evidencia', 'fallas']) {
      for (const re of c[campo] || []) {
        if (!anclada(re)) throw new Error(`CONOCIDAS «${clave}»: el patrón de ${campo} ${re} tiene que empezar con ^ y terminar con $ (la línea exacta).`);
      }
    }
    if (!Number.isInteger(c.codigo)) throw new Error(`CONOCIDAS «${clave}»: falta el código de salida exacto (codigo).`);
    if (!c.motivo) throw new Error(`CONOCIDAS «${clave}»: falta el motivo.`);
    if (!(c.evidencia?.length || c.destinos?.length)) throw new Error(`CONOCIDAS «${clave}»: falta la evidencia (una línea exacta o los destinos cortados).`);
  }
}

function cargarTablas(extras = {}) {
  const tabla = mapaUnico('TABLA', [...FILAS_TABLA, ...(extras.tabla || [])]);
  const noSeCorre = mapaUnico('NO_SE_CORRE', [...FILAS_NO_SE_CORRE, ...(extras.noSeCorre || [])]);
  const imposibles = mapaUnico('IMPOSIBLES', [...FILAS_IMPOSIBLES, ...(extras.imposibles || [])]);
  const conocidas = mapaUnico('CONOCIDAS', [...FILAS_CONOCIDAS, ...(extras.conocidas || [])]);
  validarConocidas(conocidas);
  return { tabla, noSeCorre, imposibles, conocidas };
}

// ---------------------------------------------------------------- guardia de red

// Se carga en cada proceso de Node de la prueba (NODE_OPTIONS=--import=data:...), también en los que ella lance.
const CODIGO_GUARDIA = `
import net from 'node:net';
import fs from 'node:fs';
const registro = process.env.PROBAR_BLOQUEOS;
const local = (h) => !h || /^(localhost|.*\\.localhost|127\\.\\d+\\.\\d+\\.\\d+|\\[?::1\\]?|0\\.0\\.0\\.0|::|\\[::\\]|::ffff:127\\.\\d+\\.\\d+\\.\\d+)$/i.test(String(h));
const bloquear = (destino) => {
  try { if (registro) fs.appendFileSync(registro, destino + '\\n'); } catch {}
  return new Error('[probar] Salida bloqueada a ' + destino + ': las pruebas corren en modo prueba y no llaman a proveedores reales.');
};
const original = net.Socket.prototype.connect;
net.Socket.prototype.connect = function (...args) {
  const viene = Array.isArray(args[0]);
  let o = viene ? args[0][0] : args[0];
  let host, ruta, puerto;
  if (o && typeof o === 'object') { host = o.host; ruta = o.path; puerto = o.port; }
  else if (typeof o === 'number' || (typeof o === 'string' && /^\\d+$/.test(o))) { puerto = o; host = typeof args[1] === 'string' ? args[1] : undefined; }
  else ruta = o;
  if (ruta || local(host)) return original.apply(this, args);
  const destino = host + (puerto ? ':' + puerto : '');
  // Un nombre inventado que la prueba resuelve ella misma (opción lookup) vale si lo que resuelve es esta computadora.
  if (o && typeof o === 'object' && typeof o.lookup === 'function') {
    const resolver = o.lookup;
    const nuevo = { ...o, lookup: (nombre, opciones, cb) => {
      if (typeof opciones === 'function') { cb = opciones; opciones = {}; }
      resolver(nombre, opciones, (err, dir, fam) => {
        if (err) return cb(err, dir, fam);
        const dirs = Array.isArray(dir) ? dir.map((d) => d.address) : [dir];
        if (dirs.every(local)) return cb(err, dir, fam);
        cb(bloquear(destino + ' (' + dirs.join(',') + ')'));
      });
    } };
    if (viene) args[0][0] = nuevo; else args[0] = nuevo; // (la lista normalizada de Node lleva una marca interna: se cambia en su sitio)
    return original.apply(this, args);
  }
  throw bloquear(destino);
};
`;

function opcionesDeNode(registro) {
  const guardia = `--import=data:text/javascript,${encodeURIComponent(CODIGO_GUARDIA)}`;
  return { NODE_OPTIONS: [process.env.NODE_OPTIONS, guardia].filter(Boolean).join(' '), PROBAR_BLOQUEOS: registro };
}

// ---------------------------------------------------------------- descubrir pruebas

function grupoDeclarado(archivo) {
  let primera = '';
  try {
    const lineas = fs.readFileSync(archivo, 'utf8').split(/\r?\n/, 2);
    primera = lineas[0].startsWith('#!') ? lineas[1] || '' : lineas[0]; // la primera línea (o la segunda si la primera es #!)
  } catch { /* se informa al correrla */ }
  const m = /^\s*\/\/\s*grupos?\s*:\s*(.*?)\s*$/i.exec(primera);
  if (!m) return null;
  return m[1].split(/[\s,]+/).filter(Boolean).map((g) => g.toLowerCase());
}

// Dónde se buscan pruebas y cómo se llaman allí. `propia` = en esa carpeta todo lo que cuadra es prueba y, sin grupo, va a completo.
const BUSQUEDAS = [
  { dir: AQUI, patron: /^(probar-.+|prueba-humo)\.(mjs|cjs|js)$/, propia: true },
  { dir: path.join(RAIZ, 'produccion', 'pruebas'), patron: /^probar-.+\.js$/, propia: false },
  { dir: path.join(RAIZ, 'diseno', 'herramientas'), patron: /^probar-.+\.(cjs|mjs|js)$/, propia: false },
];

export function descubrir(busquedas, tablas) {
  const pruebas = [];
  const errores = [];
  const sinCorrer = [];
  for (const { dir, patron, propia } of busquedas) {
    let nombres = [];
    try { nombres = fs.readdirSync(dir); } catch { continue; }
    for (const nombre of nombres.sort()) {
      if (!patron.test(nombre)) continue;
      if (path.join(dir, nombre) === fileURLToPath(import.meta.url)) continue;
      const archivo = path.join(dir, nombre);
      const id = propia ? nombre : path.relative(RAIZ, archivo).split(path.sep).join('/'); // en las carpetas «ajenas» el nombre lleva su ruta
      if (tablas.noSeCorre.has(id)) { sinCorrer.push(`${id}: ${tablas.noSeCorre.get(id)}`); continue; }
      const fila = tablas.tabla.get(id);
      const declarados = grupoDeclarado(archivo);
      if (!propia && !fila && !declarados) { sinCorrer.push(`${id}: no sé si es una prueba ni cómo correrla (ponle en la primera línea «// grupos: completo» o una fila en TABLA)`); continue; }
      const grupos = declarados ?? fila?.grupos ?? [];
      for (const g of grupos) {
        if (!TODOS.includes(g)) errores.push(`${id}: el grupo «${g}» no existe (hay: ${TODOS.join(', ')}).`);
      }
      pruebas.push({
        id, nombre: id, archivo,
        grupos: [...new Set([...grupos.filter((g) => TODOS.includes(g)), 'completo'])],
        declarado: Boolean(declarados),
        args: fila?.args || [], env: fila?.env || {}, limite: fila?.limite, requiere: fila?.requiere || '', puertoFijo: fila?.puertoFijo,
      });
    }
  }
  return { pruebas, errores, sinCorrer };
}

// ---------------------------------------------------------------- entorno

function resolverPlaywright() {
  const rutas = [path.join(RAIZ, 'app'), path.join(RAIZ, 'remotion'), RAIZ];
  if (process.env.PLAYWRIGHT_PACKAGE_PATH && fs.existsSync(process.env.PLAYWRIGHT_PACKAGE_PATH)) return process.env.PLAYWRIGHT_PACKAGE_PATH;
  for (const r of rutas) {
    try { return path.dirname(createRequire(path.join(r, 'x.js')).resolve('playwright/package.json')); } catch { /* sigue */ }
  }
  return '';
}

// Por qué no se puede correr (o '' si se puede). La interfaz armada (app/dist) NO se revisa aquí: si falta, la app lo dice
// al arrancar y solo entonces la prueba cuenta como omitida (ver clasificar).
function faltante(p) {
  const req = p.requiere;
  if (req === 'docker' && !fs.existsSync('/.dockerenv')) return 'solo corre dentro de un contenedor (Docker); aquí no hay /.dockerenv';
  if (req === 'navegador-de-la-app') return fs.existsSync(path.join(RAIZ, 'app', 'node_modules', 'playwright-core')) ? '' : 'falta playwright-core, el navegador de la app';
  if (req.startsWith('navegador') && !resolverPlaywright()) return 'falta el paquete «playwright» (ni PLAYWRIGHT_PACKAGE_PATH ni app/node_modules lo tienen) y no se instala nada desde aquí';
  if (req === 'pglite' && !(process.env.PGLITE_PACKAGE_PATH && fs.existsSync(path.join(process.env.PGLITE_PACKAGE_PATH, 'dist', 'index.js')))) return 'falta el paquete PGlite (PGLITE_PACKAGE_PATH no apunta a uno) y no se instala nada desde aquí';
  return '';
}

// ¿La prueba arranca la app (y por eso lee PUERTO)? Se ve en su código, así una prueba nueva no necesita declararlo.
function usaPuerto(p) {
  if (p.requiere.endsWith('+app')) return true;
  try {
    return /process\.env\.PUERTO\)?\s*\|\||['"\/]server['"\/][^\n]{0,30}index\.js|arrancar\.mjs|process\.argv\[2\]/.test(fs.readFileSync(p.archivo, 'utf8'));
  } catch { return false; }
}

// Procesos que lanzó este corredor y siguen vivos (para cortarlos si se interrumpe).
const VIVOS = new Set();
// Carpetas temporales de las pruebas en curso (se borran también si el corredor se interrumpe).
const TEMPORALES = new Set();

function matarArbol(hijo) {
  if (!hijo || !hijo.pid) return;
  try {
    if (process.platform === 'win32') spawnSync('taskkill', ['/pid', String(hijo.pid), '/T', '/F'], { stdio: 'ignore' });
    else process.kill(-hijo.pid, 'SIGKILL'); // el grupo que creó esta prueba, nada más
  } catch { /* ya terminó */ }
}

function puertoLibre(puerto) {
  return new Promise((resolve) => {
    const s = net.createServer();
    s.once('error', () => resolve(false));
    s.listen(puerto, '127.0.0.1', () => s.close(() => resolve(true)));
  });
}

// Espera a que la app conteste 200 en /api/salud (no cualquier cosa que esté escuchando).
function esperarApp(puerto, tope = 60000) {
  const hasta = Date.now() + tope;
  return new Promise((resolve) => {
    const intento = () => {
      const otra = () => (Date.now() > hasta ? resolve(false) : setTimeout(intento, 500));
      const r = http.get({ host: '127.0.0.1', port: puerto, path: '/api/salud', timeout: 2000 }, (res) => {
        res.resume();
        if (res.statusCode === 200) resolve(true); else otra();
      });
      r.on('error', otra);
      r.on('timeout', () => r.destroy());
    };
    intento();
  });
}

// ---------------------------------------------------------------- clasificar (puro: lo prueba probar-corredor.mjs)

const MENSAJE_SIN_INTERFAZ = /Falta armar la interfaz\. Corre primero:\s+npm run build/;
const SIN_INTERFAZ = 'la app no arranca sin la interfaz armada (falta app/dist): corre «npm run build» dentro de app/ y vuelve a probar';

const lineasDe = (texto) => String(texto || '').replace(/\r/g, '').split('\n');

/** Líneas que son una comprobación fallida o un error sin atrapar. */
export function lineasMalas(salida) {
  return lineasDe(salida).filter((l) => /^\s*(FALLA|MAL|✖|not ok)\b/.test(l) || /^\w*Error\w*(\s*\[[^\]]*\])?:/.test(l));
}

/**
 * ¿Falla esta prueba EXACTAMENTE como dice su fila de CONOCIDAS? Devuelve { ok, por } (por: lo que no coincide).
 * r = { codigo, salida, vencida, bloqueos }
 */
export function coincideConocida(c, r) {
  if (r.vencida) return { ok: false, por: 'venció por tiempo' };
  if (r.codigo !== c.codigo) return { ok: false, por: `salió con código ${r.codigo} y lo anotado es ${c.codigo}` };
  const permitidos = new Set(c.destinos || []);
  const ajenos = (r.bloqueos || []).filter((d) => !permitidos.has(d));
  if (ajenos.length) return { ok: false, por: `intentó salir a destinos que no están en la lista permitida: ${ajenos.join(', ')}` };
  const lineas = lineasDe(r.salida);
  const permitidas = c.fallas || [];
  const otras = lineasMalas(r.salida).filter((l) => !permitidas.some((re) => re.test(l)));
  if (otras.length) return { ok: false, por: `falló además otra comprobación: «${otras[0].trim().slice(0, 160)}»` };
  for (const re of c.evidencia || []) {
    if (!lineas.some((l) => re.test(l))) return { ok: false, por: `no aparece la línea de evidencia ${re}` };
  }
  return { ok: true, por: '' };
}

/**
 * Decide el estado de una prueba que corrió. r = { codigo, salida, vencida, bloqueos, noLanzo }.
 * Devuelve { estado, motivo, aviso? }.
 */
export function clasificar(r, conocida) {
  if (r.noLanzo) return { estado: 'FALLA', motivo: `no se pudo lanzar: ${r.noLanzo}` };
  const bloqueos = r.bloqueos || [];
  // OMITIDA solo con el mensaje exacto de la app, sin tiempo vencido y sin nada más raro.
  if (r.codigo !== 0 && !r.vencida && !bloqueos.length && MENSAJE_SIN_INTERFAZ.test(r.salida || '')) return { estado: 'OMITIDA', motivo: SIN_INTERFAZ };
  const motivos = [];
  if (bloqueos.length) motivos.push(`intentó llamar fuera de esta computadora (${bloqueos.join(', ')}); la guardia de modo prueba lo cortó`);
  if (r.vencida) motivos.push('pasó del tiempo máximo y se cortó');
  else if (r.codigo !== 0) motivos.push(`salió con código ${r.codigo}`);
  if (!motivos.length) return conocida ? { estado: 'OK', motivo: '', aviso: 'ahora pasa: quítala de CONOCIDAS' } : { estado: 'OK', motivo: '' };
  const motivo = motivos.join('; ');
  if (!conocida) return { estado: 'FALLA', motivo };
  const c = coincideConocida(conocida, r);
  if (c.ok) return { estado: 'CONOCIDA', motivo: `${motivo}. Conocida: ${conocida.motivo}` };
  return { estado: 'FALLA', motivo: `${motivo} (está entre las conocidas, pero ya no falla igual: ${c.por})` };
}

// ---------------------------------------------------------------- copia de los archivos de datos

const sha = (archivo) => crypto.createHash('sha256').update(fs.readFileSync(archivo)).digest('hex');

/** Los archivos que git sigue en temp/ y output/ y existen ahora, más los que pida `extras`. */
function archivosProtegidos(extras = []) {
  const lista = new Set(extras.map((f) => path.resolve(f)));
  const r = spawnSync('git', ['ls-files', '-z', '--', 'temp', 'output'], { cwd: RAIZ, encoding: 'utf8', windowsHide: true, maxBuffer: 64 * 1024 * 1024 });
  if (r.status === 0) for (const rel of r.stdout.split('\0').filter(Boolean)) lista.add(path.join(RAIZ, rel));
  return [...lista].filter((f) => { try { return fs.lstatSync(f).isFile(); } catch { return false; } });
}

/** Copia el contenido de cada archivo a una carpeta temporal y apunta su huella. */
export function crearRespaldo(archivos) {
  const dir = fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()), 'probar-respaldo-'));
  const items = [];
  let bytes = 0;
  archivos.forEach((archivo, i) => {
    const copia = path.join(dir, String(i));
    fs.copyFileSync(archivo, copia);
    const modo = fs.statSync(archivo).mode;
    bytes += fs.statSync(copia).size;
    items.push({ archivo, copia, huella: sha(copia), modo });
  });
  return { dir, items, bytes };
}

/** Compara por contenido y devuelve lo que no coincide a su estado original. { devueltos, fallidos }. Con `soloMirar` (Kads está
 * abierta: el cambio puede ser un avance real de la persona) no escribe nada y lo cuenta como no devuelto. */
export function devolverCambios(respaldo, { soloMirar = false } = {}) {
  const devueltos = [];
  const fallidos = [];
  if (!respaldo) return { devueltos, fallidos };
  for (const it of respaldo.items) {
    let igual = false;
    try { igual = fs.lstatSync(it.archivo).isFile() && sha(it.archivo) === it.huella; } catch { igual = false; }
    if (igual) continue;
    if (soloMirar) { fallidos.push(`${it.archivo}: cambió con Kads abierta, no se tocó`); continue; }
    try {
      fs.mkdirSync(path.dirname(it.archivo), { recursive: true });
      fs.rmSync(it.archivo, { recursive: true, force: true });
      fs.copyFileSync(it.copia, it.archivo);
      try { fs.chmodSync(it.archivo, it.modo); } catch { /* algunos sistemas no dejan */ }
      if (sha(it.archivo) !== it.huella) throw new Error('después de copiarlo no coincide');
      devueltos.push(it.archivo);
    } catch (e) {
      fallidos.push(`${it.archivo}: ${e.message}`);
    }
  }
  return { devueltos, fallidos };
}

export function borrarRespaldo(respaldo) {
  if (respaldo) try { fs.rmSync(respaldo.dir, { recursive: true, force: true }); } catch { /* temporal propio */ }
}

// ---------------------------------------------------------------- correr una prueba

function cola(texto, n = 25) {
  const lineas = lineasDe(texto).map((l) => (l.includes('data:text/javascript,') ? '    at <guardia de red>' : l));
  while (lineas.length && !lineas[lineas.length - 1].trim()) lineas.pop();
  return lineas.slice(-n).join('\n');
}

function correrArchivo(p, { limiteS, entorno, detalle }) {
  return new Promise((resolve) => {
    const t0 = Date.now();
    let hijo;
    try {
      hijo = spawn(process.execPath, [p.archivo, ...p.args], {
        cwd: RAIZ, env: entorno, stdio: ['ignore', 'pipe', 'pipe'], detached: process.platform !== 'win32', windowsHide: true,
      });
    } catch (e) { resolve({ codigo: -1, salida: '', vencida: false, noLanzo: e.message, ms: 0 }); return; }
    VIVOS.add(hijo);
    let salida = '';
    const juntar = (b) => {
      salida += b;
      if (salida.length > 4_000_000) salida = salida.slice(-2_000_000);
      if (detalle) process.stdout.write(String(b));
    };
    hijo.stdout.on('data', juntar);
    hijo.stderr.on('data', juntar);
    let vencida = false;
    let terminado = false;
    const fin = (r) => { if (terminado) return; terminado = true; clearTimeout(reloj); VIVOS.delete(hijo); resolve({ salida, vencida, ms: Date.now() - t0, ...r }); };
    const reloj = setTimeout(() => { vencida = true; matarArbol(hijo); }, limiteS * 1000);
    hijo.on('error', (e) => fin({ codigo: -1, noLanzo: e.message }));
    hijo.on('close', (codigo, senal) => {
      matarArbol(hijo); // por si dejó la app de prueba viva
      fin({ codigo: codigo ?? (senal ? 128 : -1) });
    });
  });
}

async function correr(p, opciones, conocida) {
  const dirRegistro = fs.mkdtempSync(path.join(os.tmpdir(), 'probar-'));
  const registro = path.join(dirRegistro, 'bloqueos.txt');
  TEMPORALES.add(dirRegistro);
  let app = null;
  try {
    // PUERTO solo para las pruebas que arrancan la app: en las de un solo proceso, un PUERTO distinto de 4455 le cambia a
    // lib/rutas.js la carpeta de ajustes y qué anuncios son «de esta app», y la prueba ya no ve lo que ella misma crea.
    const entorno = { ...process.env, ANUNCIOS_MODO_PRUEBA: '1', AIA_PRUEBAS_TRABAJO: opciones.trabajo, ...p.env, ...opcionesDeNode(registro) };
    if (usaPuerto(p)) entorno.PUERTO = String(PUERTO);
    else delete entorno.PUERTO;
    if (p.requiere.endsWith('+app')) {
      if (!(await puertoLibre(PUERTO))) return { estado: 'FALLA', motivo: `el puerto ${PUERTO} ya está ocupado: no se arranca la app de prueba encima de otra cosa`, ms: 0, salida: '' };
      let falloApp = '';
      try {
        app = spawn(process.execPath, [path.join(RAIZ, 'app', 'server', 'index.js')], {
          cwd: RAIZ, env: { ...entorno, ANUNCIOS_SIN_GUARDADO: '1', OFICINA_SIN_SEGUIMIENTO: '1' }, stdio: 'ignore',
          detached: process.platform !== 'win32', windowsHide: true,
        });
        VIVOS.add(app);
        app.on('error', (e) => { falloApp = e.message; });
      } catch (e) { falloApp = e.message; }
      if (falloApp || !(await esperarApp(PUERTO)) || falloApp) {
        return { estado: 'FALLA', motivo: falloApp ? `no se pudo lanzar la app de prueba: ${falloApp}` : `la app de prueba no contestó 200 en /api/salud (puerto ${PUERTO})`, ms: 0, salida: '' };
      }
      entorno.PUERTO_PANTALLAS = String(PUERTO);
      entorno.NODE_PATH = [resolverPlaywright() && path.dirname(resolverPlaywright()), process.env.NODE_PATH].filter(Boolean).join(path.delimiter);
    } else if (p.requiere === 'navegador') {
      entorno.PLAYWRIGHT_PACKAGE_PATH = resolverPlaywright();
    }
    const r = await correrArchivo(p, { limiteS: opciones.limiteS ?? p.limite ?? LIMITE_POR_DEFECTO, entorno, detalle: opciones.detalle });
    let bloqueos = [];
    try { bloqueos = [...new Set(fs.readFileSync(registro, 'utf8').split('\n').filter(Boolean))].sort(); } catch { /* no hubo */ }
    return { ...r, bloqueos, ...clasificar({ ...r, bloqueos }, conocida) };
  } finally {
    if (app) { matarArbol(app); VIVOS.delete(app); }
    try { fs.rmSync(dirRegistro, { recursive: true, force: true }); } catch { /* temporal propio */ }
    TEMPORALES.delete(dirRegistro);
  }
}

// ---------------------------------------------------------------- principal

function leerOrden(argv) {
  const o = { grupo: '', lista: false, solo: [], excluir: [], limiteS: undefined, detalle: false, informe: '', carpetas: [], soloCarpeta: '' };
  const lista = (v) => String(v || '').split(',').map((s) => s.trim()).filter(Boolean);
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--lista') o.lista = true;
    else if (a === '--detalle') o.detalle = true;
    else if (a === '--solo') o.solo = lista(argv[++i]);
    else if (a === '--excluir') o.excluir = lista(argv[++i]);
    else if (a === '--limite') o.limiteS = Number(argv[++i]) || undefined;
    else if (a === '--informe') o.informe = argv[++i] || '';
    else if (a === '--carpeta') o.carpetas.push(path.resolve(argv[++i] || '.'));
    else if (a === '--solo-carpeta') o.soloCarpeta = path.resolve(argv[++i] || '.');
    else if (a === '--ayuda' || a === '-h') o.ayuda = true;
    else if (a.startsWith('--')) o.error = `No conozco la opción ${a}.`;
    else if (!o.grupo) o.grupo = a.toLowerCase();
    else o.error = `Sobra «${a}»: se pide un solo grupo.`;
  }
  return o;
}

const seg = (ms) => `${(ms / 1000).toFixed(1)} s`;

/**
 * La orden completa. `extras` es solo para probar-corredor.mjs: { tabla, noSeCorre, imposibles, conocidas } (listas de
 * pares que se suman a las de este archivo) y { protegidos } (archivos que además se respaldan).
 * Devuelve el código de salida; no llama a process.exit.
 */
export async function principal(argv, extras = {}) {
  const orden = leerOrden(argv);
  if (orden.ayuda) {
    console.log(`Uso: npm run probar -- <grupo> [--lista] [--solo a,b] [--excluir a,b] [--limite s] [--detalle] [--informe archivo.json]\nGrupos: ${TODOS.join(', ')}`);
    return 0;
  }
  if (orden.error) { console.error(`${orden.error} Grupos: ${TODOS.join(', ')}.`); return 2; }
  const grupo = orden.grupo || 'rapido';
  if (!TODOS.includes(grupo)) { console.error(`No existe el grupo «${grupo}». Los grupos son: ${TODOS.join(', ')}.`); return 2; }

  let tablas;
  try { tablas = cargarTablas(extras); } catch (e) { console.error(e.message); return 2; }

  const busquedas = orden.soloCarpeta
    ? [{ dir: orden.soloCarpeta, patron: /^(probar-.+|prueba-.+)\.(mjs|cjs|js)$/, propia: true }]
    : [...BUSQUEDAS, ...orden.carpetas.map((dir) => ({ dir, patron: /^(probar-.+|prueba-humo)\.(mjs|cjs|js)$/, propia: true }))];
  const { pruebas, errores, sinCorrer } = descubrir(busquedas, tablas);
  if (errores.length) { for (const e of errores) console.error(e); return 2; }
  const filtrada = Boolean(orden.solo.length || orden.excluir.length);
  const coincide = (n, textos) => textos.some((t) => n.includes(t));
  const elegidas = pruebas.filter((p) => p.grupos.includes(grupo) && (!orden.solo.length || coincide(p.id, orden.solo)) && !coincide(p.id, orden.excluir));
  // Una fila de TABLA, IMPOSIBLES o CONOCIDAS que ya no apunta a una prueba se avisa: se quedó vieja.
  const existentes = new Set(pruebas.map((p) => p.id));
  const viejas = [...tablas.tabla.keys(), ...tablas.imposibles.keys(), ...tablas.conocidas.keys()].filter((n) => !existentes.has(n) && !tablas.noSeCorre.has(n));

  if (!elegidas.length) { console.error(`El grupo «${grupo}» no tiene pruebas${filtrada ? ' con ese filtro' : ''}.`); return 2; }

  console.log(`Grupo «${grupo}»: ${elegidas.length} pruebas, una tras otra, en modo prueba (sin gastar nada), puerto ${PUERTO}.`);
  if (filtrada) console.log(`  AVISO: corrida FILTRADA (${orden.solo.length ? `--solo ${orden.solo.join(',')}` : ''}${orden.solo.length && orden.excluir.length ? ' ' : ''}${orden.excluir.length ? `--excluir ${orden.excluir.join(',')}` : ''}): no vale como el grupo «${grupo}» entero.`);
  for (const s of sinCorrer) console.log(`  Aviso: no sé correr ${s}`);
  if (orden.lista) {
    for (const p of elegidas) {
      const nota = [p.declarado ? 'grupo declarado en el archivo' : '', p.requiere && `requiere ${p.requiere}`, p.puertoFijo && `puerto fijo ${p.puertoFijo}`, tablas.conocidas.has(p.id) && 'falla conocida', tablas.imposibles.has(p.id) && 'imposible aquí si falta su requisito'].filter(Boolean).join('; ');
      console.log(`  ${p.nombre.padEnd(44)} [${p.grupos.filter((g) => g !== 'completo').join(' ') || '-'}]${nota ? `  (${nota})` : ''}`);
    }
    return 0;
  }

  const resultados = [];
  const t0 = Date.now();
  let respaldo = null;
  let trabajo = '';
  let interrumpido = false;
  const devueltosTodos = [];
  const noDevueltos = [];
  // Con Kads abierta nunca se devuelve nada: pisaría lo que la app esté guardando. Se mira antes de cada devolución.
  let kadsAbierta = false;
  const mirarKads = async () => { if (!kadsAbierta) kadsAbierta = !(await puertoLibre(Number(process.env.PROBAR_PUERTO_KADS) || 4455)); return kadsAbierta; };
  const devolver = (quien) => {
    const { devueltos, fallidos } = devolverCambios(respaldo, { soloMirar: kadsAbierta });
    for (const f of devueltos) { devueltosTodos.push({ quien, archivo: f }); console.log(`  Aviso: ${quien} cambió ${path.relative(RAIZ, f).startsWith('..') ? f : path.relative(RAIZ, f)}; se devolvió desde la copia hecha al empezar.`); }
    for (const f of fallidos) if (!noDevueltos.includes(f)) noDevueltos.push(f);
  };
  const limpiar = () => {
    if (trabajo) try { fs.rmSync(trabajo, { recursive: true, force: true }); } catch { /* temporal propio */ }
    trabajo = '';
  };
  // Si algo interrumpe el corredor: cortar lo que lanzó, devolver los archivos y limpiar. (Un kill -9 no deja hacer nada.)
  const alInterrumpir = (senal) => () => {
    if (interrumpido) return;
    interrumpido = true;
    for (const h of VIVOS) matarArbol(h);
    for (const t of TEMPORALES) try { fs.rmSync(t, { recursive: true, force: true }); } catch { /* temporal propio */ }
    try { devolver('la corrida interrumpida'); } catch (e) { noDevueltos.push(String(e.message)); }
    limpiar();
    borrarRespaldo(noDevueltos.length ? null : respaldo);
    console.error(`\nInterrumpido (${senal}).${noDevueltos.length ? ` NO se pudo devolver: ${noDevueltos.join('; ')}. La copia sigue en ${respaldo?.dir}.` : ''}`);
    process.exit(noDevueltos.length ? 1 : 130);
  };
  const manejadores = { SIGINT: alInterrumpir('SIGINT'), SIGTERM: alInterrumpir('SIGTERM'), SIGHUP: alInterrumpir('SIGHUP') };
  for (const [s, f] of Object.entries(manejadores)) process.on(s, f);
  const alSalir = () => { if (!interrumpido && respaldo) { try { devolverCambios(respaldo, { soloMirar: kadsAbierta }); } catch { /* ya se avisó */ } } };
  process.on('exit', alSalir);

  if (await mirarKads()) console.log('  AVISO: Kads está abierta. Si una prueba cambia un archivo de datos, no se devuelve (podría ser un avance tuyo) y la corrida sale con 1. Para una corrida limpia, cierra Kads.');
  try {
    respaldo = crearRespaldo(archivosProtegidos(extras.protegidos));
    console.log(`  Copia de ${respaldo.items.length} archivos de temp/ y output/ que git sigue (${(respaldo.bytes / 1048576).toFixed(1)} MB) en ${respaldo.dir}; se devuelven por contenido si una prueba los cambia.`);
    // Carpeta de trabajo propia para las pruebas que piden una (probar-archivo-nube usaba /workspace/work, de un contenedor).
    trabajo = fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()), 'probar-trabajo-')); // ruta real: en Mac /var es un enlace a /private/var y probar-archivo-nube se confunde con él
    orden.trabajo = trabajo;
    for (const p of elegidas) {
      const motivoFalta = faltante(p);
      let res;
      if (motivoFalta) {
        const declarada = tablas.imposibles.get(p.id) === p.requiere && Boolean(p.requiere);
        res = { estado: 'OMITIDA', motivo: motivoFalta, declarada, ms: 0, salida: '' };
      } else {
        if (orden.detalle) console.log(`\n=== ${p.nombre} ===`);
        res = await correr(p, orden, tablas.conocidas.get(p.id));
      }
      await mirarKads();
      devolver(p.nombre);
      resultados.push({ nombre: p.nombre, ...res });
      const etiqueta = { OK: 'OK      ', FALLA: 'FALLA   ', CONOCIDA: 'CONOCIDA', OMITIDA: 'OMITIDA' }[res.estado].padEnd(8);
      console.log(`  ${etiqueta} ${p.nombre}${res.ms ? `  (${seg(res.ms)})` : ''}${res.motivo ? `  - ${res.motivo}` : ''}${res.aviso ? `  - ${res.aviso}` : ''}`);
      if (res.estado === 'FALLA' && !orden.detalle && res.salida) console.log(cola(res.salida).split('\n').map((l) => `      | ${l}`).join('\n'));
    }
  } finally {
    limpiar();
    for (const [s, f] of Object.entries(manejadores)) process.off(s, f);
    process.off('exit', alSalir);
    if (!interrumpido) {
      await mirarKads();
      try { devolver('el final de la corrida'); } catch (e) { noDevueltos.push(String(e.message)); }
      borrarRespaldo(noDevueltos.length ? null : respaldo);
    }
  }

  const cuenta = (e) => resultados.filter((r) => r.estado === e).length;
  const fallas = resultados.filter((r) => r.estado === 'FALLA');
  const omitidas = resultados.filter((r) => r.estado === 'OMITIDA');
  const omitidasQueFallan = GRUPOS.includes(grupo) ? omitidas.filter((o) => !o.declarada) : [];
  console.log(`\nResumen del grupo «${grupo}» (${seg(Date.now() - t0)}): ${cuenta('OK')} bien, ${fallas.length} fallan, ${cuenta('CONOCIDA')} conocidas, ${omitidas.length} omitidas, de ${resultados.length}.`);
  for (const r of resultados.filter((x) => x.aviso)) console.log(`  Aviso: ${r.nombre} ${r.aviso}.`);
  for (const n of viejas) console.log(`  Aviso: «${n}» está en TABLA, IMPOSIBLES o CONOCIDAS pero ya no existe como prueba.`);
  if (omitidas.length) {
    console.log('  NO CORRIERON (OMITIDAS):');
    for (const o of omitidas) console.log(`    ${o.nombre}: ${o.motivo} [${o.declarada ? 'declarada como imposible en este equipo' : GRUPOS.includes(grupo) ? 'NO declarada: hace salir 1' : 'no hace salir 1 en completo'}]`);
  }
  if (fallas.length) console.log(`  Fallan sin estar entre las conocidas: ${fallas.map((f) => f.nombre).join(', ')}`);
  if (noDevueltos.length) console.log(`  NO SE PUDO DEVOLVER a su estado: ${noDevueltos.join('; ')}`);
  if (orden.informe) fs.writeFileSync(orden.informe, JSON.stringify({ grupo, filtrada, resultados: resultados.map(({ salida, ...r }) => ({ ...r, cola: cola(salida || '', 10) })), devueltos: devueltosTodos, noDevueltos }, null, 2));
  const codigo = fallas.length || omitidasQueFallan.length || noDevueltos.length ? 1 : 0;
  console.log(`RESULTADO ${grupo}${filtrada ? ' (FILTRADA: no vale como el grupo entero)' : ''}: sale ${codigo} · ${cuenta('OK')} bien, ${fallas.length} fallan, ${cuenta('CONOCIDA')} conocidas, ${omitidas.length} omitidas${omitidas.length ? ` (${omitidas.map((o) => `${o.nombre}${o.declarada ? ' [declarada]' : ''}`).join(', ')})` : ''}${noDevueltos.length ? `, ${noDevueltos.length} archivos sin devolver` : ''}`);
  return codigo;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  principal(process.argv.slice(2)).then((c) => { process.exitCode = c; }, (e) => { console.error(e); process.exitCode = 1; });
}
