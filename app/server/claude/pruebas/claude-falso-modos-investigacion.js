// El claude falso de los modos nuevos de la Investigación (TAREA: modo de investigación · <modo>, 2026-12-03). Escribe
// un resultado válido para cada modo (con sus bloques, cobertura y traspaso), así se prueban la pantalla y el
// servidor sin TrendTrack ni gasto. Si el pedido dice «json roto», la primera vez deja el archivo incompleto (para
// probar las correcciones) y en la corrección lo completa.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import readline from 'node:readline';
import { spawn } from 'node:child_process';

const FALSO = path.join(path.dirname(fileURLToPath(import.meta.url)), 'claude-falso.js');
const args = process.argv.slice(2);
const val = (f) => (args.indexOf(f) >= 0 ? args[args.indexOf(f) + 1] : null);
const delegar = (primeras = []) => {
  const h = spawn(process.execPath, [FALSO, ...args], { stdio: ['pipe', 'inherit', 'inherit'], env: { ...process.env, FALSO_DESPACHADO: '1' } });
  for (const l of primeras) h.stdin.write(l + '\n');
  process.stdin.pipe(h.stdin);
  h.on('close', (c) => process.exit(c ?? 0));
};

const etapa = (titulo, bloques) => ({
  titulo,
  contexto: `Dato: etapa de prueba «${titulo}». Inferencia: sirve para ver la pantalla.`,
  bloques,
  cobertura: 'Revisé Meta en EE. UU. y Colombia (search_ads con keyword_mode=all). No revisé TikTok Shop: Kalodata no está conectado.',
  limitaciones: ['La búsqueda lee el copy, no el video.'],
  riesgos: [],
});
const TRASPASO = '## Resumen de traspaso (prueba)\n\n**Datos**\n- Dato: 3 competidores consolidados en Colombia (más de 90 días al aire).\n- Dato: saturación del ángulo «dormir mejor» alta en EE. UU. y baja en Colombia.\n\n**Inferencias**\n- Inferencia: hay espacio para un mecanismo nuevo en Colombia.\n\n**Siguiente paso**: Mecanismo y oferta.';

function candidato(i, extra = {}) {
  const estados = ['azul', 'meca', 'comp', 'sin'];
  return {
    id: `c${i}`,
    nombre: ['Magnesio en gomitas para dormir', 'Parche de colágeno nocturno', 'Té de ashwagandha en sobres', 'Spray de melatonina'][i % 4],
    puntaje: 9 - i,
    maximo: 10,
    estado: estados[i % 4],
    top: i === 0,
    formato: ['gomitas', 'parche', 'sobres', 'spray'][i % 4],
    precio: `US$${29 + i * 5}`,
    lider: ['Marca Uno', 'Marca Dos', 'Marca Tres', 'Marca Cuatro'][i % 4],
    sofisticacion: `Etapa ${3 + (i % 2)}`,
    desglose: [['Demanda', '3/3'], ['Margen', '2/3'], ['Diferencia', `${2 - (i % 2)}/2`]],
    dato: `Dato: ${40 + i * 10} anuncios activos, el más viejo con ${90 - i * 10} días.`,
    inferencia: 'Inferencia: el mercado de habla hispana todavía no lo tiene.',
    por_que: 'Escala en EE. UU. con varios ganchos sobre el mismo cuerpo.',
    saturacion_paises: { US: 'alta', CO: i === 0 ? 'baja' : 'media' },
    enlaces: [{ texto: 'Anuncio de referencia', url: 'https://www.facebook.com/ads/library/?id=1' }],
    competencia: [{ quien: 'Tienda de prueba', meta: '12 anuncios · 45 días', url: 'https://www.facebook.com/ads/library/?id=2', landing: 'https://ejemplo.com' }],
    ...extra,
  };
}

function resultadoDe(modo) {
  const base = { titulo: `Hallazgo de prueba: ${modo}`, resumen: 'Dato: resultado de prueba del claude falso. Inferencia: la pantalla lo pinta entero.', fecha: new Date().toISOString().slice(0, 10), paises: ['CO'], advertencias: ['Datos de prueba: no salen de TrendTrack.'], creditos: { antes: 1000, despues: 1000 }, traspaso: TRASPASO };
  if (modo === 'radar-laboratorio') return { ...base, titulo: '3 marcas de laboratorio escalando en EE. UU. y libres en Colombia', etapas: [etapa('Candidatos', [{ tipo: 'candidatos', items: [0, 1, 2, 3].map((i) => candidato(i)) }])] };
  if (modo === 'radar-temu')
    return {
      ...base,
      titulo: 'Temu está probando 4 productos nuevos: 1 sin competencia en español',
      anuncios: [
        { goods: '601', media: 'm1', page: 'Temu', mercado: 'US', dias: 2, tipo: 'propio', rank_delta: 350, duplicados: 6, crec_ue: 1, copy: 'Magnetic phone holder' },
        { goods: '601', media: 'm2', page: 'Temu ES', mercado: 'ES', dias: 15, tipo: 'propio', copy: 'Soporte magnético' },
        { goods: '602', media: 'm3', page: 'Temu', mercado: 'US', dias: 9, copy: 'Summer dress floral' },
      ],
      etapas: [etapa('Productos que Temu está probando', [{ tipo: 'candidatos', items: [candidato(0, { id: '601', nombre: 'Soporte magnético para el carro', alibaba: { texto: 'US$1,20 a US$2,10 en Alibaba', url: 'https://www.alibaba.com/trade/search?SearchText=magnetic+phone+holder' }, catalogo: { estado: 'parecido', nota: 'Hay uno parecido en Effi', url: 'https://effi.com.co/buscar?q=soporte' } }), candidato(1, { id: '602', nombre: 'Vestido de verano' })] }])],
    };
  if (modo === 'mecanismo-oferta')
    return {
      ...base,
      titulo: 'El mecanismo: magnesio de liberación lenta para no despertarse a las 3 a. m.',
      promesas: { promesa: 'Ayuda a conciliar el sueño de forma natural', se_puede: ['Contribuye a la relajación muscular', 'Con 4 plantas y 300 mg de magnesio'], no_se_dice: ['Cura el insomnio', 'Elimina la ansiedad'] },
      etapas: [etapa('El brief para el laboratorio', [{ tipo: 'tabla', columnas: ['Ingrediente', 'Dosis', 'Por qué'], filas: [['Magnesio bisglicinato', '300 mg', 'Dato: el más usado por los líderes'], ['L-teanina', '200 mg', 'Inferencia: diferencia frente a la competencia']] }, { tipo: 'caja', estilo: 'clave', titulo: 'La oferta', texto: 'Pack de 3 con envío gratis.' }])],
    };
  if (modo === 'nombre-empaque')
    return {
      ...base,
      titulo: 'Nombre recomendado: Nocturna (corto, fácil de decir y libre en Colombia)',
      nombres: ['Nocturna', 'Calmea', 'Duerma', 'Somnia', 'Lunaria', 'Reposa', 'Quietta', 'Alba'].map((nombre, i) => ({ nombre, idea: 'Evoca la noche y la calma.', pronunciacion: nombre.toLowerCase(), personalidad: 'Cálida y confiable', riesgo: i === 3 ? 'Hay una marca parecida en México.' : '', favorito: i < 2, busqueda: 'Sin marcas iguales en Colombia (búsqueda web).' })),
      titulos: { Nocturna: ['Magnesio para dormir', 'Gomitas de magnesio', 'Sueño profundo'], Calmea: ['Magnesio en gomitas', 'Noche tranquila'] },
      empaque: { formato: 'matte stand-up zip pouch', unidades: '1', color_fondo: '#1E2A4A', color_texto: '#F4F4F2', credibilidad: '4 plantas · 300 mg por gomita', variante: 'Sabor frutos rojos', cantidad: '60 gomitas', simbolo: 'una luna creciente' },
      etapas: [etapa('Los nombres', [{ tipo: 'vinetas', items: ['Dato: ninguno está registrado en Colombia (búsqueda pública).', 'Inferencia: Nocturna se recuerda mejor.'] }])],
    };
  if (modo === 'vigilancia')
    return {
      ...base,
      titulo: '6 marcas a vigilar en Colombia y EE. UU.',
      marcas: ['Marca Uno', 'Marca Dos', 'Marca Tres', 'Marca Cuatro', 'Marca Cinco', 'Marca Seis'].map((nombre, i) => ({ nombre, dominio: `marca${i + 1}.com`, por_que: 'Escala con el mismo ángulo que el tuyo.', en_brandtracker: i < 2, pais: i % 2 ? 'US' : 'CO' })),
      busquedas: [{ pais: 'CO', palabras: ['magnesio dormir', 'gomitas sueño'] }, { pais: 'US', palabras: ['magnesium sleep gummies'] }],
      etapas: [etapa('El montaje', [{ tipo: 'vinetas', items: ['Dato: 2 de las 6 marcas ya están en tu brandtracker.'] }])],
    };
  if (modo === 'vigilancia-diaria')
    return { resumen: 'Una marca nueva empezó a pautar en Colombia.', alertas: [{ tipo: 'nuevo-entrante', titulo: 'Marca Siete entró a Colombia', que_paso: 'Dato: 4 anuncios nuevos con el ángulo «dormir sin pastillas».', evidencia: { id: 'facebook_123', fecha: base.fecha, dias: 2, url: 'https://www.facebook.com/ads/library/?id=123', landing: 'https://marca7.com' }, por_que_importa: 'Usa tu mismo mecanismo.', que_hacer: 'Mira su landing y prepara un gancho que la diferencie.', pais: 'CO' }], vistos: ['facebook_123'] };
  return base;
}

if (args[0] === '--version' || args[0] === 'auth') delegar();
else {
  const sesion = val('--resume') || val('--session-id') || '00000000-0000-0000-0000-000000000000';
  const emitir = (o) => process.stdout.write(JSON.stringify({ session_id: sesion, ...o }) + '\n');
  const rl = readline.createInterface({ input: process.stdin });
  let primera = true;
  let recordado = null; // { modo, salida } del primer mensaje: las correcciones llegan sin la TAREA
  rl.on('line', (linea) => {
    let texto = '';
    try {
      const ev = JSON.parse(linea);
      const c = ev.message?.content;
      texto = typeof c === 'string' ? c : Array.isArray(c) ? c.map((x) => x?.text || '').join('\n') : '';
    } catch {
      return;
    }
    const modo = (/TAREA: modo de investigaci[oó]n · ([a-z-]+)/.exec(texto) || [])[1];
    const archivo = (/UN archivo: `([^`]+)`/.exec(texto) || [])[1];
    if (primera && (!modo || !archivo)) {
      rl.close();
      return delegar([linea]);
    }
    if (primera) recordado = { modo, salida: path.resolve(process.cwd(), archivo) };
    const { salida } = recordado;
    // la primera vez, «json roto» deja el archivo a medias; la corrección lo completa
    const roto = primera && /json roto/i.test(texto);
    primera = false;
    fs.mkdirSync(path.dirname(salida), { recursive: true });
    fs.writeFileSync(salida, JSON.stringify(roto ? { titulo: 'a medias' } : resultadoDe(recordado.modo), null, 2), 'utf8');
    emitir({ type: 'system', subtype: 'init', cwd: process.cwd(), tools: String(val('--tools') || '').split(','), model: 'claude-falso', permissionMode: val('--permission-mode'), apiKeySource: 'none', claude_code_version: '2.1.288', mcp_servers: [] });
    emitir({ type: 'assistant', message: { role: 'assistant', content: [{ type: 'tool_use', id: 'toolu_1', name: 'Write', input: { file_path: salida, content: '...' } }] } });
    emitir({ type: 'user', message: { role: 'user', content: [{ type: 'tool_result', tool_use_id: 'toolu_1', content: 'ok' }] } });
    emitir({ type: 'result', subtype: 'success', is_error: false, result: 'LISTO', num_turns: 2, total_cost_usd: 0, duration_ms: 50, usage: { input_tokens: 10, output_tokens: 10 }, permission_denials: [] });
  });
  rl.on('close', () => setTimeout(() => process.exit(0), 50));
}
