// A qué rama de GitHub sube el guardado automático, y cómo.
//
// La rama publicada (main) publica la nube y llega a las copias instaladas: el guardado de cada 2 minutos NUNCA sube ahí.
// Si la carpeta está en main (o en una rama que sigue a main), sube a `guardado/<rama>`: es una copia en GitHub y no publica
// nada. En cualquier otra rama todo queda como siempre. Los commits siguen en la rama local; «Actualizar» baja main igual.
export const RAMA_PUBLICADA = process.env.KADS_RAMA_PUBLICADA || 'main';
const PUBLICAN = new Set(['main', RAMA_PUBLICADA]);

const TOPE_MS = 10 * 60000;

/** `git(args, ms)` devuelve { ok, salida } y no lanza. */
export function crearDestino(git) {
  /** null: la rama propia, como siempre. Si no, la rama aparte (`guardado/…`) que recibe el guardado. */
  async function ramaAparte() {
    const rama = await git(['symbolic-ref', '-q', '--short', 'HEAD']);
    if (!rama.ok || !rama.salida) return null; // sin rama: git push falla solo y se avisa
    const sigue = await git(['config', '--get', `branch.${rama.salida}.merge`]);
    const remota = sigue.ok ? sigue.salida.replace(/^refs\/heads\//, '') : '';
    return PUBLICAN.has(rama.salida) || PUBLICAN.has(remota) ? `guardado/${rama.salida}` : null;
  }

  /** ¿Quedó algo sin subir de una vuelta anterior? `subido`: { rama, commit } de la última subida a una rama aparte. */
  async function faltaSubir(subido) {
    const aparte = await ramaAparte();
    if (!aparte) {
      const r = await git(['log', '--oneline', '@{u}..HEAD']);
      return Boolean(r.ok && r.salida);
    }
    const aqui = await git(['rev-parse', 'HEAD']);
    return aqui.ok && !(subido?.rama === aparte && subido.commit === aqui.salida);
  }

  /** Sube lo guardado. Si otra máquina subió antes, lo junta y vuelve a subir. -> { ok, conflicto?, salida, subido? } */
  async function subir() {
    const aparte = await ramaAparte();
    const push = aparte ? ['push', '-q', 'origin', `HEAD:refs/heads/${aparte}`] : ['push', '-q'];
    let p = await git(push, TOPE_MS);
    if (!p.ok && /rejected|non-fast-forward|fetch first/i.test(p.salida)) {
      const identidad = (await git(['config', 'user.email'])).ok ? [] : ['-c', 'user.name=Kads Studio', '-c', 'user.email=kads-studio@localhost'];
      const j = await git([...identidad, 'pull', '-q', '--no-rebase', '--no-edit', ...(aparte ? ['origin', `refs/heads/${aparte}`] : [])], TOPE_MS);
      if (!j.ok) {
        await git(['merge', '--abort']);
        return { ok: false, conflicto: true, salida: j.salida };
      }
      p = await git(push, TOPE_MS);
    }
    if (!p.ok || !aparte) return { ok: p.ok, salida: p.salida };
    return { ok: true, salida: p.salida, subido: { rama: aparte, commit: (await git(['rev-parse', 'HEAD'])).salida } };
  }

  return { ramaAparte, faltaSubir, subir };
}
