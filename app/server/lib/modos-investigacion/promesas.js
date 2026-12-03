// PROMESAS DEFENDIBLES (regla del encargo: «nada de curar ni eliminar»). Lo que la app NO deja salir como promesa
// propia (la promesa del brief, lo que «se puede decir», los títulos del empaque y los textos del mockup). Las promesas
// de la competencia sí se citan (son dato del mercado): por eso esto solo revisa los campos propios.
//   prohibidas(texto) -> ['curar', …]  (vacío si está bien)
// (\b de JS no ve las tildes: por eso los finales con tilde llevan (?![a-záéíóúñ]))
const FIN = '(?![a-záéíóúñ])';
const re = (x) => new RegExp(x, 'i');
const REGLAS = [
  [re(`\\bcur(a|ar|an|ará|aci[oó]n|ativ[oa]s?)${FIN}`), 'curar'],
  // «Tratamiento completo x3» (la oferta) sí se puede; «trata la celulitis» o «tratamiento para…» no
  [re(`\\btrat(a|ar|ará|an)\\s+(la|el|las|los|tu|tus|su|sus)\\b|\\btratamiento\\s+(para|contra)\\b`), 'tratar'],
  [re(`\\belimin(a|ar|an|aci[oó]n)${FIN}`), 'eliminar'],
  [re(`\\bacab(a|ar)\\s+con\\b|\\bdesp[ií]de(te)?\\s+de\\b|\\bolv[ií]date\\s+de\\b|\\bpara\\s+siempre\\b|\\bdefinitiv\\w+`), 'eliminar'],
  [/\bquem(a|ar|an)\b/i, 'quemar'],
  [/\b(desintoxic\w*|detox|toxinas?)\b/i, 'toxinas'],
  [re(`\\b(bajar|perder|pierde|pierdes|baja|bajas|reduce|menos)\\s+(\\d+\\s*)?(kilos?|kg|tallas?)\\b|\\b\\d+\\s*(kilos?|kg)\\s+(menos|en\\s+\\d+)`), 'kilos o tallas'],
  [re(`\\badelgaz\\w*|\\b(bajar|perder|pierde|baja)\\s+(de\\s+)?peso\\b|\\breduce\\w*\\s+medidas\\b|\\babdomen\\s+plano\\b|\\bgrasa\\s+(abdominal|localizada)\\b`), 'adelgazar'],
  [/\b(ozempic|semaglutida|glp-?1|mounjaro)\b/i, 'comparar con medicamentos'],
  [/\bmedicament\w*|\bf[aá]rmaco\w*/i, 'medicamentos'],
  [re(`\\b(diabet\\w+|colesterol|hipertensi\\w+|c[aá]ncer|artritis)`), 'enfermedades'],
  [re(`\\b(alivia\\w*|previene\\w*|combate\\w*)`), 'aliviar o prevenir'],
  [re(`\\bcl[ií]nicamente|\\bcient[ií]ficamente\\s+(comprobad|probad)\\w*|\\baprobado\\s+por\\s+(el\\s+)?(invima|fda)\\b`), 'aval clínico o del INVIMA'],
  [/\bmilagro\w*/i, 'milagro'],
  [re(`\\bsin\\s+(dieta|ejercicio|esfuerzo|efectos\\s+secundarios)\\b`), '«sin dieta ni esfuerzo»'],
  [/\bgarantizad[oa]s?\b|\b100\s*%\s*efectiv/i, 'resultado garantizado'],
  [re(`\\badi[oó]s\\s+a\\b`), '«adiós a…»'],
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
