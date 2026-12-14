import fs from 'node:fs/promises';
import path from 'node:path';
import {spawn} from 'node:child_process';
const raiz=process.env.KADS_RAIZ || '/srv/kads',hogar=process.env.KADS_HOME || '/srv/home';
await fs.mkdir(raiz,{recursive:true});await fs.mkdir(hogar,{recursive:true,mode:0o700});
// Los programas y el código vienen de la imagen; los datos del volumen/restauración nunca se pisan.
for(const n of await fs.readdir('/opt/kads')) {
 if(['temp','output','mis_archivos','.env'].includes(n))continue;
 // Skills y agentes siempre de la imagen nueva; la memoria de los agentes (dato del usuario) no se pisa.
 if(n==='.claude') {await fs.cp('/opt/kads/.claude',path.join(raiz,n),{recursive:true,force:true,filter:f=>f!=='/opt/kads/.claude/agent-memory' && !f.startsWith('/opt/kads/.claude/agent-memory/')});
  try{await fs.access(path.join(raiz,n,'agent-memory'));}catch{await fs.cp('/opt/kads/.claude/agent-memory',path.join(raiz,n,'agent-memory'),{recursive:true}).catch(()=>{});}
  continue;}
 if(n==='app') {
  await fs.mkdir(path.join(raiz,n),{recursive:true});
  for(const f of await fs.readdir('/opt/kads/app'))if(f!=='config.json' && (!f.startsWith('.') || f==='.npmrc'))await fs.cp(`/opt/kads/app/${f}`,path.join(raiz,'app',f),{recursive:true,force:true});
 }else await fs.cp(`/opt/kads/${n}`,path.join(raiz,n),{recursive:true,force:true});
}
// Sketch busca su entorno propio. Los paquetes ya están en la imagen: no reinstalarlos en cada arranque.
try{await fs.lstat(path.join(raiz,'.venv-sketch'));}catch(e){if(e.code!=='ENOENT')throw e;await fs.symlink('/opt/python',path.join(raiz,'.venv-sketch'));}
const nube=process.env.KADS_MODO!=='contabo';
if(nube)await (await import('./motor.mjs')).iniciarMotor();
else {
 if(process.getuid?.()===0){const {execFileSync}=await import('node:child_process');execFileSync('chown',['-R','10001:10001',raiz,hogar]);}
 const hijo=spawn(process.execPath,['app/server/index.js'],{cwd:raiz,stdio:'inherit',...(process.getuid?.()===0?{uid:10001,gid:10001}:{}),env:{...process.env,KADS_BIND_HOST:'0.0.0.0'}});
 for(const s of ['SIGTERM','SIGINT'])process.once(s,()=>hijo.kill(s));hijo.once('exit',c=>process.exit(c || 0));
}
