#!/usr/bin/env node
// Registra el servidor MCP de WhatsApp en la app de Claude de escritorio (Mac).
// Uso: node whatsapp/registrar-en-claude.mjs   (después, cierra y vuelve a abrir Claude)
import { readFileSync, writeFileSync, existsSync, mkdirSync, copyFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { rutaWacli } from './wacli.mjs';

const carpetaConfig = join(homedir(), 'Library/Application Support/Claude');
const archivo = join(carpetaConfig, 'claude_desktop_config.json');
const servidor = resolve(dirname(fileURLToPath(import.meta.url)), 'mcp-servidor.mjs');

const wacli = rutaWacli();
if (wacli === 'wacli') {
  console.error('No encontré wacli. Instálalo primero: brew install openclaw/tap/wacli');
  process.exit(1);
}

mkdirSync(carpetaConfig, { recursive: true });
let config = {};
if (existsSync(archivo)) {
  try { config = JSON.parse(readFileSync(archivo, 'utf8')); }
  catch { console.error(`No pude leer ${archivo}: tiene un error de formato. No toqué nada.`); process.exit(1); }
  copyFileSync(archivo, archivo + '.respaldo');
}
config.mcpServers ||= {};
config.mcpServers['whatsapp-wacli'] = {
  command: process.execPath,            // la ruta exacta de node: la app de Claude no carga el PATH de la Terminal
  args: [servidor],
  env: { WACLI_BIN: wacli },
};
writeFileSync(archivo, JSON.stringify(config, null, 2) + '\n');
console.log('Listo: «whatsapp-wacli» quedó registrado en la app de Claude.');
console.log(`  node:  ${process.execPath}\n  wacli: ${wacli}\n  config: ${archivo}`);
console.log('Cierra Claude por completo (Cmd+Q) y ábrelo de nuevo.');
