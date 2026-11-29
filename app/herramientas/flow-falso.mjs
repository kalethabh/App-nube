// (2026-11-29d) Un GOOGLE FLOW FALSO para las pruebas (probar-flow.mjs): una página local con los mismos textos y
// controles que usa app/server/lib/flow/generar.js (New project, pestaña Image, selector de modelo Nano Banana Pro/2.1,
// proporción, salidas, subir referencias, caja del prompt, Generate, imagen nueva y Download). Nunca toca Google.
//
//   const f = await arrancarFlowFalso({ dir });   f.url · f.escenario('ok'|'sinsesion'|'limite'|'bloqueo'|'filtro'|'costo')
//   f.pedidos -> [{ prompt, modelo, ratio, salidas, archivos }]   ·   await f.cerrar()
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const TAMANOS = { '1:1': [1024, 1024], '9:16': [768, 1365], '16:9': [1365, 768], '3:4': [896, 1195], '4:3': [1195, 896] };

const pagina = (cuerpo) => `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Flow</title>
<style>body{font-family:sans-serif;padding:20px}[role=listbox]{border:1px solid #999;padding:6px;display:inline-block}img{display:block;margin:8px 0;max-width:300px}</style></head><body>${cuerpo}</body></html>`;

const INICIO = pagina(`<h1>Flow</h1><p>Your projects</p><button id="nuevo">New project</button>
<script>document.getElementById('nuevo').onclick=()=>{location.href='/project/abc123';};</script>`);

const SIN_SESION = pagina(`<h1>Flow</h1><p>Create with Google's best models.</p><a href="/accounts">Sign in</a>`);

const PROYECTO = (escenario) => pagina(`
<div role="tablist"><button role="tab" aria-selected="true" id="tVideo">Video</button><button role="tab" id="tImagen">Image</button></div>
<div id="controles" hidden>
  <button id="modelo" aria-haspopup="listbox">Model: Imagen 4</button>
  <div role="listbox" id="listaModelo" hidden><div role="option" tabindex="0">Nano Banana Pro</div><div role="option" tabindex="0">Nano Banana 2.1</div><div role="option" tabindex="0">Nano Banana 2 Lite</div></div>
  <button id="ratio" aria-haspopup="listbox">Aspect ratio 16:9</button>
  <div role="listbox" id="listaRatio" hidden>${Object.keys(TAMANOS).map((r) => `<div role="option" tabindex="0">${r}</div>`).join('')}</div>
  <button id="salidas" aria-haspopup="listbox">Outputs per prompt 4</button>
  <div role="listbox" id="listaSalidas" hidden><div role="option" tabindex="0">1</div><div role="option" tabindex="0">2</div><div role="option" tabindex="0">4</div></div>
  ${escenario === 'costo' ? '<p>This generation costs 20 credits</p>' : ''}
</div>
<input type="file" id="archivo" multiple hidden>
<div id="miniaturas"></div>
<textarea aria-label="Prompt" placeholder="What do you want to create?"></textarea>
<button id="generar">Generate</button>
<div id="resultados"></div><div id="avisos"></div>
<script>
const $=(i)=>document.getElementById(i);const est={modelo:'Imagen 4',ratio:'16:9',salidas:'4',archivos:[]};
$('tImagen').onclick=()=>{$('controles').hidden=false;$('tImagen').setAttribute('aria-selected','true');$('tVideo').setAttribute('aria-selected','false');};
const menu=(b,l,clave,prefijo)=>{$(b).onclick=()=>{$(l).hidden=!$(l).hidden;};$(l).querySelectorAll('[role=option]').forEach(o=>o.onclick=()=>{est[clave]=o.textContent;$(b).textContent=prefijo+o.textContent;$(l).hidden=true;});};
menu('modelo','listaModelo','modelo','Model: ');menu('ratio','listaRatio','ratio','Aspect ratio ');menu('salidas','listaSalidas','salidas','Outputs per prompt ');
document.addEventListener('keydown',e=>{if(e.key==='Escape')document.querySelectorAll('[role=listbox]').forEach(l=>l.hidden=true);});
$('archivo').onchange=()=>{est.archivos=[...$('archivo').files].map(f=>f.name);$('miniaturas').textContent=est.archivos.length+' reference(s)';};
$('generar').onclick=async()=>{
  const prompt=document.querySelector('textarea').value;
  const r=await fetch('/__generar',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({prompt,...est})});
  const d=await r.json();
  setTimeout(()=>{
    if(d.aviso){$('avisos').textContent=d.aviso;return;}
    const card=document.createElement('div');const img=document.createElement('img');img.src=d.url;img.alt='Generated image';
    const a=document.createElement('a');a.href=d.url;a.download='flow.png';a.textContent='Download';a.setAttribute('role','button');
    card.append(img,a);$('resultados').append(card);
  },1200);
};
</script>`);

export async function arrancarFlowFalso({ dir }) {
  fs.mkdirSync(dir, { recursive: true });
  for (const [r, [w, h]] of Object.entries(TAMANOS)) {
    const f = path.join(dir, `${r.replace(':', 'x')}.png`);
    if (!fs.existsSync(f)) execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', '-f', 'lavfi', '-i', `color=c=0x3366cc:s=${w}x${h}`, '-frames:v', '1', f]);
  }
  let escenario = 'ok';
  const pedidos = [];
  const servidor = http.createServer(async (req, res) => {
    const u = new URL(req.url, 'http://x');
    let cuerpo = '';
    for await (const p of req) cuerpo += p;
    const html = (h) => res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }).end(h);
    if (u.pathname === '/') return html(escenario === 'sinsesion' ? SIN_SESION : INICIO);
    if (u.pathname.startsWith('/project/')) return escenario === 'sinsesion' ? html(SIN_SESION) : html(PROYECTO(escenario));
    if (u.pathname === '/__generar') {
      const b = JSON.parse(cuerpo || '{}');
      pedidos.push(b);
      const aviso = { limite: "You've reached your daily limit for Nano Banana Pro. Try again tomorrow.", bloqueo: 'We noticed some unusual activity. Please verify it’s you.', filtro: "We couldn't generate this image. It may violate our policies." }[escenario];
      res.writeHead(200, { 'Content-Type': 'application/json' });
      return res.end(JSON.stringify(aviso ? { aviso } : { url: `/resultado/${(b.ratio || '1:1').replace(':', 'x')}.png?n=${pedidos.length}` }));
    }
    if (u.pathname.startsWith('/resultado/')) {
      const f = path.join(dir, path.basename(u.pathname));
      if (!fs.existsSync(f)) return res.writeHead(404).end();
      res.writeHead(200, { 'Content-Type': 'image/png' });
      return res.end(fs.readFileSync(f));
    }
    res.writeHead(404).end();
  });
  await new Promise((ok) => servidor.listen(0, '127.0.0.1', ok));
  return {
    url: `http://127.0.0.1:${servidor.address().port}/`,
    escenario: (e) => {
      escenario = e;
    },
    pedidos,
    cerrar: () => new Promise((ok) => servidor.close(ok)),
  };
}
