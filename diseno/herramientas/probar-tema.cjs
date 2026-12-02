// Prueba que el tema se migra bien al retirar la Ciudad creativa: «juego» o un valor viejo pasa a oscuro sin error.
//   ANUNCIOS_MODO_PRUEBA=1 PUERTO=4471 node app/server/index.js   (en otra terminal)
//   node diseno/herramientas/probar-tema.cjs
const { chromium } = require('playwright');
(async()=>{const b=await chromium.launch(); let mal=0;
for (const [guardado, esperado] of [['juego','oscuro'],['oscuro','oscuro'],['claro','claro'],['basura','oscuro'],[null,'oscuro']]) {
 const ctx=await b.newContext(); await ctx.addInitScript((v)=>{ if(!sessionStorage.getItem('x')){sessionStorage.setItem('x','1'); if(v===null) localStorage.removeItem('kads:tema'); else localStorage.setItem('kads:tema',v); localStorage.setItem('kads:tema-juego','1');}}, guardado);
 const p=await ctx.newPage(); const err=[]; p.on('pageerror',e=>err.push(String(e)));
 await p.goto('http://127.0.0.1:4471/#/ajustes'); await p.waitForTimeout(2500);
 const r=await p.evaluate(()=>({tema:document.documentElement.dataset.tema, guardado:localStorage.getItem('kads:tema'), marca:localStorage.getItem('kads:tema-juego')}));
 const ok = r.tema===esperado && !err.length && r.marca===null; if(!ok) mal++;
 console.log(ok?'OK ':'MAL', guardado,'->',JSON.stringify(r), err.join('|'));
 await ctx.close(); }
await b.close(); process.exit(mal?1:0);})();
