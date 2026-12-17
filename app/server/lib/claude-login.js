// (NUBE-017) Iniciar sesion en Claude cuando la app corre en la nube: alla no hay pantalla donde abrir la ventana de
// Claude Code. Se corre el mismo `claude auth login` oficial, la app muestra el enlace que da, la persona entra en su
// navegador y pega aca el codigo que le muestra Claude. En la Mac y en Windows sigue igual (claude.js: abrirLogin).
//
// La app no toca tokens: el codigo pasa a Claude Code por su entrada y no se guarda. Ni el enlace ni el codigo se
// escriben en la consola, en un archivo o en un error.
//
//   abrirLoginClaude({ cambiar }) -> { ok, login } | { ok:false, error? }   un login nuevo corta el anterior
//   enviarCodigoClaude(codigo)    -> { ok } | { ok:false, error, status }
//   estadoLoginClaude()           -> { enCurso, modo:'pegar', enlace?, enviado?, desde, ok?, error? } | null
//     error: 'codigo' (Claude no lo acepto), 'tiempo', 'fallo' o 'cancelado'
//   cancelarLoginClaude()         -> true si habia uno
import { spawn } from 'node:child_process';
import os from 'node:os';
import { entornoHijo, matar, olvidarEstadoClaude, resolverClaude } from './claude.js';

// solo una pagina oficial de Anthropic, completa (seguida de un espacio: el enlace puede llegar en dos trozos)
const ENLACE = /(https:\/\/(?:claude\.ai|claude\.com|platform\.claude\.com|console\.anthropic\.com)\/[^\s"'<>]+)\s/;
const CODIGO = /^[\x21-\x7e]{8,2000}$/; // una sola linea, sin espacios ni caracteres de control
const PLAZO_MS = 10 * 60000; // para entrar y pegar el codigo
const PLAZO_ENLACE_MS = 45000; // si en ese rato Claude no dio el enlace, no lo va a dar
const PLAZO_CODIGO_MS = 60000; // lo que se espera a Claude despues de pegarlo
const PLAZO_SALIR_MS = 20000;

// (solo en modo prueba se pueden acortar)
const plazo = (nombre, normal) => (process.env.ANUNCIOS_MODO_PRUEBA === '1' && Number(process.env[nombre]) > 0 ? Number(process.env[nombre]) : normal);
const sinColores = (t) => t.replace(/\x1b\[[0-9;?]*[ -/]*[@-~]/g, '').replace(/\x1b\][^\x07\x1b]*(?:\x07|\x1b\\)/g, '');

let login = null;

export function estadoLoginClaude() {
  if (!login) return null;
  const { hijo, reloj, ...visible } = login;
  return { ...visible };
}

function terminar(este, error = null) {
  if (!este.enCurso) return;
  este.enCurso = false;
  clearTimeout(este.reloj);
  este.hijo = null;
  delete este.enlace; // ya no sirve
  if (error) este.error = error;
  else este.ok = true;
  olvidarEstadoClaude();
}

export function cancelarLoginClaude() {
  const este = login;
  login = null;
  if (!este?.enCurso) return false;
  const { hijo } = este;
  terminar(este, 'cancelado');
  matar(hijo);
  return true;
}

function ponerReloj(este, ms, error = 'tiempo') {
  clearTimeout(este.reloj);
  este.reloj = setTimeout(() => {
    const { hijo } = este;
    terminar(este, error);
    matar(hijo);
  }, ms);
  este.reloj.unref?.();
}

const lanzar = (bin, args, stdio) => spawn(bin.cmd, [...bin.pre, 'auth', ...args], { cwd: os.tmpdir(), env: entornoHijo(), stdio, windowsHide: true });

/** Cierra la sesion que tiene Claude Code. Si falla o tarda, el login sigue igual: la cuenta nueva reemplaza a la otra. */
function cerrarLaAnterior(bin, este) {
  return new Promise((listo) => {
    let h;
    try {
      h = lanzar(bin, ['logout'], 'ignore');
    } catch {
      return listo();
    }
    este.hijo = h;
    const t = setTimeout(() => matar(h), PLAZO_SALIR_MS);
    const fin = () => {
      clearTimeout(t);
      listo();
    };
    h.on('error', fin);
    h.on('close', fin);
  });
}

export async function abrirLoginClaude({ cambiar = false } = {}) {
  const bin = resolverClaude();
  if (!bin) return { ok: false };
  cancelarLoginClaude();
  const este = { enCurso: true, modo: 'pegar', desde: new Date().toISOString(), hijo: null, reloj: null };
  login = este;
  if (cambiar) {
    await cerrarLaAnterior(bin, este);
    if (!este.enCurso) return { ok: false, cancelado: true };
  }
  olvidarEstadoClaude();
  let hijo;
  try {
    hijo = lanzar(bin, ['login'], ['pipe', 'pipe', 'pipe']);
  } catch {
    terminar(este, 'fallo');
    return { ok: false };
  }
  este.hijo = hijo;
  ponerReloj(este, plazo('AIA_CLAUDE_PLAZO_ENLACE_MS', PLAZO_ENLACE_MS), 'fallo');
  let avisar;
  const conEnlace = new Promise((listo) => (avisar = listo));
  let texto = '';
  const leer = (d) => {
    if (!este.enCurso || este.enlace) return;
    texto = (texto + d).slice(-20000);
    const enlace = (sinColores(texto).match(ENLACE) || [])[1];
    if (!enlace) return;
    este.enlace = enlace;
    ponerReloj(este, plazo('AIA_CLAUDE_PLAZO_LOGIN_MS', PLAZO_MS));
    texto = '';
    avisar();
  };
  for (const salida of [hijo.stdout, hijo.stderr]) {
    salida.setEncoding('utf8');
    salida.on('data', leer);
  }
  hijo.stdin.on('error', () => {}); // ya se habia cerrado: lo cuenta 'close'
  const fin = (codigo) => {
    terminar(este, codigo === 0 ? null : este.enviado ? 'codigo' : 'fallo');
    avisar();
  };
  hijo.on('error', () => fin(null));
  hijo.on('close', fin);
  // un momento, para que la primera respuesta ya traiga el enlace
  const t = setTimeout(avisar, 8000);
  await conEnlace;
  clearTimeout(t);
  return { ok: true, login: login === este ? estadoLoginClaude() : null };
}

export function enviarCodigoClaude(codigo) {
  const este = login;
  if (!este?.enCurso || !este.enlace || !este.hijo) return { ok: false, status: 409, error: 'Ese inicio de sesión ya se cerró. Toca «Iniciar sesión» y usa el enlace nuevo.' };
  if (este.enviado) return { ok: false, status: 409, error: 'Claude ya está revisando tu código. Espera un momento.' };
  const limpio = typeof codigo === 'string' ? codigo.trim() : '';
  if (!CODIGO.test(limpio)) return { ok: false, status: 400, error: 'Ese código no está completo. Cópialo entero de la página de Claude y pégalo otra vez.' };
  este.enviado = true;
  ponerReloj(este, plazo('AIA_CLAUDE_PLAZO_CODIGO_MS', PLAZO_CODIGO_MS));
  este.hijo.stdin.write(`${limpio}\n`);
  return { ok: true };
}
