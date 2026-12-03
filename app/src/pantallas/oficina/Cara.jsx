// (2026-12-03) La cara de cada agente: un recorte de su hoja de personaje (el mismo estilo realista de la torre), en
// círculo. Los recortes están en public/oficina/caras/<id>.webp (diseno/herramientas/caras-agentes.py). Si un agente no
// tiene hoja (uno nuevo), queda su emoji de antes.
import { useState } from 'react';

const RUTA = `${import.meta.env?.BASE_URL || '/'}oficina/caras/`;

export function Cara({ a, className = '' }) {
  const [sinFoto, setSinFoto] = useState(false);
  if (sinFoto || !a?.id) return <span className={`of-cara of-cara--emoji ${className}`}>{a?.avatar}</span>;
  return <img className={`of-cara ${className}`} src={`${RUTA}${a.id}.webp`} alt="" loading="lazy" draggable="false" onError={() => setSinFoto(true)} />;
}
