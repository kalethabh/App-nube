// (NUBE-007) Qué estado tiene el motor y la página que lo dice. Lo usa la puerta de Vercel: no depende del motor, así que
// funciona aunque esté apagado. Sin scripts ni archivos externos: una sola página ligera con los colores y letras de Gala.
const FASES=['apagado','preparando','listo'];
const iso=v=>{const t=Date.parse(v);return Number.isFinite(t)?new Date(t).toISOString():null;};
// La fila de kads_motor_lider -> { estado, desde, legado }.
//  turno vencido y apagado -> apagado · turno vencido y preparando o listo -> falla (se cerró a la fuerza)
//  turno vigente y preparando o apagado (acaba de tomarlo) -> preparando · turno vigente y listo -> listo
//  2 o más fallas seguidas -> falla, aunque otro motor lo esté intentando (salvo que ya esté listo o que se haya apagado en orden después).
// `legado`: la fila no trae la fase (falta pegar supabase-motor-2.sql); entonces no se sabe nada: un turno vigente se atiende
// como siempre y uno vencido se muestra «preparando», que es lo que la puerta decía antes.
export function estadoDelMotor(fila,ahora=Date.now()) {
 const vence=Date.parse(fila?.vence),vigente=Number.isFinite(vence) && vence>ahora;
 if(!FASES.includes(fila?.fase))return vigente?{estado:'listo',desde:null,legado:true}:{estado:'preparando',desde:null,legado:true};
 const fase=fila.fase,fallas=Number(fila.fallas) || 0,desdeFase=iso(fila.fase_desde),desdeVence=iso(fila.vence);
 if(vigente && fase==='listo')return {estado:'listo',desde:desdeFase,legado:false};
 // Apagado en orden DESPUÉS de la última falla (la fase se dejó en «apagado» más tarde que la falla, y el turno ya venció): es apagado, no falla.
 const enOrden=!vigente && fase==='apagado' && Date.parse(fila.fase_desde)>Date.parse(fila.ultima_falla);
 if(fallas>=2 && !enOrden)return {estado:'falla',desde:iso(fila.ultima_falla) || desdeVence,legado:false};
 if(!vigente)return fase==='apagado'?{estado:'apagado',desde:desdeFase,legado:false}:{estado:'falla',desde:desdeVence,legado:false};
 return {estado:'preparando',desde:desdeFase,legado:false};
}
// Los textos de EXPERIENCE.md. La frase de cada estado se arma con `titulo` + `ayuda`.
export const TEXTOS={
 apagado:{etiqueta:'Apagada',titulo:'Kads está apagada',ayuda:'Quien administra puede encenderla en Vercel. La app de la Mac sigue disponible.',codigo:'MOTOR_APAGADO'},
 preparando:{etiqueta:'Preparándose',titulo:'Preparando Kads',ayuda:'Estamos trayendo tus datos. Suele tardar unos minutos.',codigo:'MOTOR_PREPARANDO'},
 falla:{etiqueta:'Con una falla',titulo:'Kads se detuvo',ayuda:'Se reinicia sola; si sigue igual en 10 minutos, revisa Vercel.',codigo:'MOTOR_FALLA'},
};
export const mensajeDe=estado=>{const t=TEXTOS[estado];return t?`${t.titulo}. ${t.ayuda}`:'';};
const ICONOS={
 apagado:'<path d="M12 2v10"/><path d="M18.4 6.6a9 9 0 1 1-12.77.04"/>',
 preparando:'<path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/><path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16"/><path d="M8 16H3v5"/>',
 falla:'<path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3"/><path d="M12 9v4"/><path d="M12 17h.01"/>',
};
// Color del icono por estado en cada tema (oscuro, claro): del DESIGN.md. En el tema claro el color va solo en el icono.
const COLORES={apagado:['#9e978a','#6e6658'],preparando:['#93a6cc','#2b3a55'],falla:['#f2716a','#b3261e']};
const ESTILO=`
:root{color-scheme:dark light;--fondo:#121214;--superficie:#18181b;--filete:#2b2b30;--t1:#f3eee3;--t2:#bdb6a8;--t3:#9e978a;--oro:#d4b47c;--boton:#c9a66b;--sobre:#16161a}
@media (prefers-color-scheme:light){:root{--fondo:#fffdf8;--superficie:#fffefb;--filete:#ece5d7;--t1:#16161a;--t2:#4a463f;--t3:#6e6658;--oro:#8a6a35;--boton:#8a6a35;--sobre:#fffdf8}}
*{box-sizing:border-box}
body{margin:0;min-height:100vh;display:grid;place-items:center;background:var(--fondo);color:var(--t1);font:400 15px/1.55 Jost,system-ui,sans-serif}
main{width:100%;max-width:520px;margin:24px;padding:32px;background:var(--superficie);border:1px solid var(--filete);border-radius:2px}
.marca{margin:0 0 24px;font-size:13px;letter-spacing:.08em;text-transform:uppercase;color:var(--t3)}
.estado{display:flex;align-items:center;gap:8px;margin:0 0 12px;font-size:14px;font-weight:600;color:var(--t1)}
.estado svg{width:24px;height:24px;flex:none;fill:none;stroke:var(--e-oscuro);stroke-width:2;stroke-linecap:round;stroke-linejoin:round}
@media (prefers-color-scheme:light){.estado svg{stroke:var(--e-claro)}}
h1{margin:0 0 12px;font:500 30px/1.15 'Bodoni Moda',Georgia,serif}
p{margin:0 0 24px;max-width:68ch;color:var(--t2)}
.nota{margin:-8px 0 24px;font-size:13px;color:var(--t3)}
a.boton{display:inline-flex;align-items:center;min-height:44px;padding:0 24px;background:var(--boton);color:var(--sobre);font-weight:600;text-decoration:none;border-radius:0}
a.boton:focus-visible{outline:2px solid var(--oro);outline-offset:2px}
@media (max-width:420px){main{margin:16px;padding:24px}h1{font-size:24px}}
`;
// La página de un estado que no es «listo». Solo «preparando» se vuelve a pedir sola, cada 10 segundos; apagado y falla no consultan
// nada: la persona decide con «Revisar de nuevo» (un enlace a la misma dirección, sin script).
export function paginaEstado(estado) {
 const t=TEXTOS[estado] || TEXTOS.preparando,e=TEXTOS[estado]?estado:'preparando',[oscuro,claro]=COLORES[e];
 const sola=e==='preparando';
 return `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="dark light">${sola?'<meta http-equiv="refresh" content="10">':''}<title>Kads Studio · ${t.etiqueta}</title><style>${ESTILO}</style></head><body><main style="--e-oscuro:${oscuro};--e-claro:${claro}"><p class="marca">Kads Studio</p><p class="estado" role="status"><svg viewBox="0 0 24 24" aria-hidden="true">${ICONOS[e]}</svg><span>${t.etiqueta}</span></p><h1>${t.titulo}</h1><p>${t.ayuda}</p>${sola?'<p class="nota">Esta página se revisa sola cada 10 segundos.</p>':''}<a class="boton" href="">Revisar de nuevo</a></main></body></html>`;
}
