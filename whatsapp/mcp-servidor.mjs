#!/usr/bin/env node
// Servidor MCP local (stdio) para que Claude lea, busque y envíe por WhatsApp a través de wacli.
// Sin dependencias. Se registra en la app de Claude de escritorio (ver whatsapp/LEEME.md).
// Lectura: modo solo lectura de wacli. Envío: marcado como acción con efecto para que Claude pida permiso.
import { createInterface } from 'node:readline';
import * as wa from './wacli.mjs';

const MAX_CARACTERES = 60_000;

const lectura = { readOnlyHint: true, openWorldHint: false };
const envio = { readOnlyHint: false, destructiveHint: true, idempotentHint: false, openWorldHint: true };

const HERRAMIENTAS = [
  {
    name: 'whatsapp_buscar_mensajes',
    title: 'Buscar mensajes de WhatsApp',
    description: 'Busca texto en el historial de WhatsApp sincronizado por wacli (copia local, no necesita conexión). Puede filtrar por chat, remitente, tipo y fechas (YYYY-MM-DD).',
    annotations: lectura,
    inputSchema: {
      type: 'object',
      properties: {
        consulta: { type: 'string', description: 'Texto a buscar' },
        chat: { type: 'string', description: 'Número, JID o nombre exacto del chat' },
        de: { type: 'string', description: 'Remitente: número, JID o nombre exacto' },
        tipo: { type: 'string', enum: ['text', 'image', 'video', 'audio', 'document'] },
        desde: { type: 'string', description: 'Fecha inicial YYYY-MM-DD' },
        hasta: { type: 'string', description: 'Fecha final YYYY-MM-DD' },
        limite: { type: 'number', description: 'Máximo de resultados (por defecto 30)' },
        contexto: { type: 'number', description: 'Mensajes vecinos a incluir antes y después de cada resultado (0-20)' },
        cursor: { type: 'string', description: 'next_cursor de una respuesta anterior para la siguiente página' },
      },
      required: ['consulta'],
    },
    correr: (a) => wa.buscarMensajes(a),
  },
  {
    name: 'whatsapp_listar_chats',
    title: 'Listar chats de WhatsApp',
    description: 'Lista los chats sincronizados (personas y grupos) con su JID. Úsalo para encontrar el JID de un chat antes de leerlo.',
    annotations: lectura,
    inputSchema: {
      type: 'object',
      properties: {
        consulta: { type: 'string', description: 'Filtra por nombre o JID' },
        no_leidos: { type: 'boolean', description: 'Solo chats con mensajes sin leer' },
        limite: { type: 'number' },
      },
    },
    correr: (a) => wa.listarChats({ consulta: a.consulta, limite: a.limite, noLeidos: a.no_leidos }),
  },
  {
    name: 'whatsapp_leer_chat',
    title: 'Leer mensajes de un chat',
    description: 'Trae los mensajes de un chat (por JID, ej. 573001234567@s.whatsapp.net) o los más recientes de todos si no se da chat. Más nuevos primero salvo ascendente=true.',
    annotations: lectura,
    inputSchema: {
      type: 'object',
      properties: {
        chat: { type: 'string', description: 'JID del chat (usa whatsapp_listar_chats para encontrarlo)' },
        desde: { type: 'string' },
        hasta: { type: 'string' },
        limite: { type: 'number' },
        solo_mios: { type: 'boolean' },
        solo_de_ellos: { type: 'boolean' },
        ascendente: { type: 'boolean' },
        cursor: { type: 'string' },
      },
    },
    correr: (a) => wa.listarMensajes({
      chat: a.chat, desde: a.desde, hasta: a.hasta, limite: a.limite, cursor: a.cursor,
      soloMios: a.solo_mios, soloDeEllos: a.solo_de_ellos, ascendente: a.ascendente,
    }),
  },
  {
    name: 'whatsapp_buscar_contacto',
    title: 'Buscar contacto de WhatsApp',
    description: 'Busca un contacto por nombre o número y devuelve su teléfono y JID.',
    annotations: lectura,
    inputSchema: {
      type: 'object',
      properties: { texto: { type: 'string', description: 'Nombre o número' } },
      required: ['texto'],
    },
    correr: (a) => wa.buscarContactos(a.texto),
  },
  {
    name: 'whatsapp_enviar_texto',
    title: 'Enviar mensaje de WhatsApp',
    description: 'ENVÍA DE VERDAD un mensaje de texto desde el WhatsApp personal del usuario. Antes de usarlo, muestra al usuario el destinatario y el texto exactos y espera su sí. Nunca para envíos masivos.',
    annotations: envio,
    inputSchema: {
      type: 'object',
      properties: {
        para: { type: 'string', description: 'Número con indicativo (+57...), JID o nombre de chat sincronizado' },
        mensaje: { type: 'string' },
        elegir: { type: 'number', description: 'Si el nombre coincide con varios chats, cuál (1, 2...)' },
        responder_a: { type: 'string', description: 'ID del mensaje a citar' },
      },
      required: ['para', 'mensaje'],
    },
    correr: (a) => wa.enviarTexto({ para: a.para, mensaje: a.mensaje, elegir: a.elegir, responderA: a.responder_a }),
  },
  {
    name: 'whatsapp_enviar_archivo',
    title: 'Enviar archivo por WhatsApp',
    description: 'ENVÍA DE VERDAD una imagen, video, audio o documento del computador del usuario. Antes de usarlo, confirma con el usuario destinatario, archivo y texto.',
    annotations: envio,
    inputSchema: {
      type: 'object',
      properties: {
        para: { type: 'string' },
        ruta: { type: 'string', description: 'Ruta absoluta del archivo en la Mac' },
        texto: { type: 'string', description: 'Pie de foto o texto que acompaña' },
        elegir: { type: 'number' },
        como_documento: { type: 'boolean', description: 'Enviar como documento en vez de imagen/video' },
      },
      required: ['para', 'ruta'],
    },
    correr: (a) => wa.enviarArchivo({ para: a.para, ruta: a.ruta, texto: a.texto, elegir: a.elegir, comoDocumento: a.como_documento }),
  },
];

function responder(id, result) { process.stdout.write(JSON.stringify({ jsonrpc: '2.0', id, result }) + '\n'); }
function fallar(id, code, message) { process.stdout.write(JSON.stringify({ jsonrpc: '2.0', id, error: { code, message } }) + '\n'); }

function aTexto(datos) {
  let texto = typeof datos === 'string' ? datos : JSON.stringify(wa.compactar(datos));
  if (texto.length > MAX_CARACTERES) {
    texto = texto.slice(0, MAX_CARACTERES) + '\n…[recortado: pide menos resultados o usa el cursor]';
  }
  return texto;
}

async function atender(msg) {
  const { id, method, params } = msg;
  if (method === 'initialize') {
    return responder(id, {
      protocolVersion: params?.protocolVersion || '2025-06-18',
      capabilities: { tools: {} },
      serverInfo: { name: 'whatsapp-wacli', version: '1.0.0' },
      instructions: 'WhatsApp personal del usuario vía wacli. Lee y busca libremente; para enviar, muestra destinatario y texto y espera un sí explícito. Nada de envíos masivos ni a desconocidos.',
    });
  }
  if (method === 'ping') return responder(id, {});
  if (method === 'tools/list') {
    return responder(id, { tools: HERRAMIENTAS.map(({ correr, ...t }) => t) });
  }
  if (method === 'tools/call') {
    const h = HERRAMIENTAS.find((t) => t.name === params?.name);
    if (!h) return fallar(id, -32602, `Herramienta desconocida: ${params?.name}`);
    try {
      const datos = await h.correr(params?.arguments || {});
      return responder(id, { content: [{ type: 'text', text: aTexto(datos) }] });
    } catch (e) {
      return responder(id, { isError: true, content: [{ type: 'text', text: `Error de wacli: ${e.message}` }] });
    }
  }
  if (id !== undefined) fallar(id, -32601, `Método no soportado: ${method}`);
}

createInterface({ input: process.stdin }).on('line', (linea) => {
  if (!linea.trim()) return;
  let msg;
  try { msg = JSON.parse(linea); } catch { return fallar(null, -32700, 'JSON inválido'); }
  atender(msg).catch((e) => fallar(msg.id ?? null, -32603, e.message));
});
