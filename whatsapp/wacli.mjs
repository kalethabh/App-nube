// Puente de Kads Studio con wacli (WhatsApp CLI, https://github.com/openclaw/wacli).
// Sin dependencias: llama al binario con --json y devuelve objetos de JavaScript.
// Lo usan el servidor MCP (whatsapp/mcp-servidor.mjs) y cualquier parte de la app.
import { execFile } from 'node:child_process';
import { existsSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';

// La app de Claude y los lanzadores no siempre cargan el PATH de la Terminal: buscamos wacli a mano.
export function rutaWacli() {
  if (process.env.WACLI_BIN && existsSync(process.env.WACLI_BIN)) return process.env.WACLI_BIN;
  const candidatos = [
    join(homedir(), '.homebrew/bin/wacli'),
    '/opt/homebrew/bin/wacli',
    '/usr/local/bin/wacli',
    join(homedir(), 'go/bin/wacli'),
    '/usr/bin/wacli',
  ];
  return candidatos.find((r) => existsSync(r)) || 'wacli';
}

const FECHA_VACIA = '0001-01-01T00:00:00Z';

// Quita campos vacíos para que las respuestas pesen menos (menos tokens, más mensajes por respuesta).
export function compactar(valor) {
  if (Array.isArray(valor)) return valor.map(compactar);
  if (valor && typeof valor === 'object') {
    const salida = {};
    for (const [k, v] of Object.entries(valor)) {
      if (v === '' || v === null || v === false || v === 0 || v === FECHA_VACIA) continue;
      const c = compactar(v);
      if (c && typeof c === 'object' && !Array.isArray(c) && Object.keys(c).length === 0) continue;
      salida[k] = c;
    }
    return salida;
  }
  return valor;
}

/**
 * Corre wacli con --json. `soloLectura: true` agrega --read-only (no cambia nada en WhatsApp ni en la base local).
 * Devuelve el JSON ya leído (o el texto si wacli no respondió JSON).
 */
export function correr(args, { soloLectura = false, tiempoMs = 60_000 } = {}) {
  const globales = ['--json'];
  if (soloLectura) globales.unshift('--read-only');
  return new Promise((resolve, reject) => {
    execFile(rutaWacli(), [...globales, ...args], {
      timeout: tiempoMs,
      maxBuffer: 64 * 1024 * 1024,
      env: { ...process.env, ...(soloLectura ? { WACLI_READONLY: '1' } : {}) },
    }, (error, stdout, stderr) => {
      const texto = String(stdout || '').trim();
      let datos = null;
      try { datos = texto ? JSON.parse(texto) : null; } catch { /* no era JSON */ }
      if (error) {
        if (error.code === 'ENOENT') {
          return reject(new Error('No encuentro wacli. Instálalo con «brew install openclaw/tap/wacli» o pon su ruta en WACLI_BIN.'));
        }
        const detalle = (datos && datos.error) || String(stderr || '').trim().split('\n').slice(-3).join(' ') || error.message;
        return reject(new Error(detalle));
      }
      if (datos && datos.error) return reject(new Error(typeof datos.error === 'string' ? datos.error : JSON.stringify(datos.error)));
      resolve(datos ?? texto);
    });
  });
}

const n = (v, porDefecto) => String(Number.isFinite(Number(v)) && Number(v) > 0 ? Math.min(Number(v), 500) : porDefecto);
const opcional = (bandera, valor) => (valor === undefined || valor === null || valor === '' ? [] : [bandera, String(valor)]);

// ---------- Lectura (siempre en modo solo lectura) ----------

export function buscarMensajes({ consulta, chat, de, tipo, desde, hasta, limite, cursor, contexto } = {}) {
  if (!consulta) throw new Error('Falta qué buscar.');
  return correr(['messages', 'search', consulta,
    ...opcional('--chat', chat), ...opcional('--from', de), ...opcional('--type', tipo),
    ...opcional('--after', desde), ...opcional('--before', hasta), ...opcional('--cursor', cursor),
    ...(contexto ? ['--context-before', String(Math.min(contexto, 20)), '--context-after', String(Math.min(contexto, 20))] : []),
    '--limit', n(limite, 30)], { soloLectura: true });
}

export function listarChats({ consulta, limite, noLeidos } = {}) {
  return correr(['chats', 'list', ...opcional('--query', consulta), ...(noLeidos ? ['--unread'] : []),
    '--limit', n(limite, 30)], { soloLectura: true });
}

export function listarMensajes({ chat, desde, hasta, limite, cursor, soloMios, soloDeEllos, ascendente } = {}) {
  return correr(['messages', 'list', ...opcional('--chat', chat),
    ...opcional('--after', desde), ...opcional('--before', hasta), ...opcional('--cursor', cursor),
    ...(soloMios ? ['--from-me'] : []), ...(soloDeEllos ? ['--from-them'] : []), ...(ascendente ? ['--asc'] : []),
    '--limit', n(limite, 30)], { soloLectura: true });
}

export function buscarContactos(texto) {
  if (!texto) throw new Error('Falta el nombre o número a buscar.');
  return correr(['contacts', 'search', texto], { soloLectura: true });
}

// ---------- Escritura (envía de verdad por WhatsApp) ----------

export function enviarTexto({ para, mensaje, elegir, responderA } = {}) {
  if (!para || !mensaje) throw new Error('Faltan el destinatario o el mensaje.');
  return correr(['send', 'text', '--to', String(para), '--message', String(mensaje),
    ...opcional('--pick', elegir), ...opcional('--reply-to', responderA)], { tiempoMs: 90_000 });
}

export function enviarArchivo({ para, ruta, texto, elegir, comoDocumento } = {}) {
  if (!para || !ruta) throw new Error('Faltan el destinatario o la ruta del archivo.');
  if (!existsSync(ruta)) throw new Error(`No existe el archivo: ${ruta}`);
  return correr(['send', 'file', '--to', String(para), '--file', ruta,
    ...opcional('--caption', texto), ...opcional('--pick', elegir),
    ...(comoDocumento ? ['--as', 'document'] : [])], { tiempoMs: 180_000 });
}
