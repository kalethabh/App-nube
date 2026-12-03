// PROMESAS DEFENDIBLES (regla del encargo: «nada de curar ni eliminar»). Lo que la app NO deja salir como promesa
// propia (la promesa del brief, lo que «se puede decir», los títulos del empaque y los textos del mockup). Las promesas
// de la competencia sí se citan (son dato del mercado): por eso esto solo revisa los campos propios.
//   prohibidas(texto) -> ['curar', …]  (vacío si está bien)
const REGLAS = [
  [/\bcur(a|ar|an|ará|ación|ativ[oa]s?)\b/i, 'curar'],
  [/\btrat(a|ar|amiento)\b/i, 'tratar'],
  [/\belimin(a|ar|an|ación)\b/i, 'eliminar'],
  [/\bquem(a|ar|an)\b/i, 'quemar'],
  [/\b(desintoxic\w*|detox|toxinas?)\b/i, 'toxinas'],
  [/\b(kilos?|kg|tallas?)\b/i, 'kilos o tallas'],
  [/\bmedicament\w*|\bf[aá]rmaco\w*/i, 'medicamentos'],
  [/\bgarantizad[oa]s?\b|\b100\s*%\s*efectiv/i, 'resultado garantizado'],
  [/\badi[oó]s\s+a\b/i, '«adiós a…»'],
  [/\bpiernas livianas\b/i, '«piernas livianas»'],
  [/\b(revierte|revertir|sana|sanar)\b/i, 'revertir o sanar'],
];

export function prohibidas(texto) {
  const t = String(texto || '');
  return [...new Set(REGLAS.filter(([re]) => re.test(t)).map(([, n]) => n))];
}

/** Revisa varios textos propios y devuelve los errores para pedir corrección: ['"…": dice curar'] */
export function revisarPropios(textos, donde) {
  const errores = [];
  for (const t of textos) {
    const p = prohibidas(t);
    if (p.length) errores.push(`${donde}: «${String(t).slice(0, 80)}» promete ${p.join(', ')}. Cámbialo por una versión defendible («ayuda a la sensación de…», «apoya…») o, si es un título, por qué es el producto.`);
  }
  return errores;
}
