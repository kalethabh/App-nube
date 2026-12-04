# WhatsApp con wacli (Kads Studio)

Conecta tu WhatsApp personal con Claude y con la app, usando [wacli](https://github.com/openclaw/wacli)
(cliente no oficial: úsalo uno a uno, nada de envíos masivos, para no arriesgar un baneo).

## Archivos

| Archivo | Qué hace |
| --- | --- |
| `wacli.mjs` | Puente para la app: `buscarMensajes`, `listarChats`, `listarMensajes`, `buscarContactos`, `enviarTexto`, `enviarArchivo`. Las lecturas corren en modo solo lectura. |
| `mcp-servidor.mjs` | Servidor MCP local (sin dependencias) con 6 herramientas para Claude. |
| `registrar-en-claude.mjs` | Lo registra en la app de Claude de escritorio (con respaldo de tu configuración). |

## Requisitos

1. wacli instalado y vinculado (`wacli auth`).
2. `wacli sync --follow` abierto en una pestaña de la Terminal para que el historial esté al día.
   Los envíos funcionan igual con el sync abierto (wacli se los pasa al sync).

## Conectarlo a Claude (una vez)

```sh
cd "$HOME/Anuncios con IA" && node whatsapp/registrar-en-claude.mjs
```
Cierra Claude con Cmd+Q y ábrelo. Pide, por ejemplo: «busca en mi WhatsApp los mensajes que digan pedido esta semana».

## Herramientas

| Herramienta | Qué hace | ¿Cambia algo? |
| --- | --- | --- |
| `whatsapp_buscar_mensajes` | Busca texto, con filtros de chat, remitente, tipo, fechas y contexto | No |
| `whatsapp_listar_chats` | Chats y grupos con su JID (filtro y no leídos) | No |
| `whatsapp_leer_chat` | Mensajes de un chat o los más recientes | No |
| `whatsapp_buscar_contacto` | Teléfono y JID de un contacto | No |
| `whatsapp_enviar_texto` | Envía un texto | **Sí, envía** |
| `whatsapp_enviar_archivo` | Envía imagen, video, audio o documento de la Mac | **Sí, envía** |

Las dos de envío están marcadas como acciones con efecto: Claude debe mostrarte destinatario y texto y esperar tu sí.

## Usarlo desde la app

```js
import { buscarMensajes, enviarTexto } from '../../whatsapp/wacli.mjs';
const r = await buscarMensajes({ consulta: 'pedido', desde: '2026-12-01', limite: 20 });
```

Prueba sin WhatsApp real: `WACLI_BIN=/ruta/a/un/wacli-falso node whatsapp/mcp-servidor.mjs`.
