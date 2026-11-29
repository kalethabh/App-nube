import fs from 'node:fs';
import path from 'node:path';
import { RAIZ } from './rutas.js';
export function correoAdmin(valor) {
 const correo=String(valor || '').trim().toLowerCase();
 return correo.length<=254 && /^[a-z0-9._+%-]+@[a-z0-9.-]+\.[a-z]{2,}$/i.test(correo)?correo:null;
}
export function sqlCuentas(valor) {
 const correo=correoAdmin(valor);if(!correo)throw Object.assign(new Error('Escribe el correo de Google del administrador.'),{status:400});
 const base=['supabase-kads.sql','supabase-permisos-google.sql'].map(f=>fs.readFileSync(path.join(RAIZ,'deploy',f),'utf8')).join('\n\n');
 return `begin;\n${base}\nselect set_config('kads.correo_admin', '${correo}', true);\ndo $kads_reserva$\nbegin\n if exists(select 1 from public.kads_usuarios k join auth.users u on u.id=k.id where k.rol='owner' and lower(coalesce(u.email,k.correo,''))<>current_setting('kads.correo_admin')) then\n  raise exception 'Ya hay un administrador diferente. No se modificó su acceso.';\n end if;\n update public.kads_admin_reserva set correo=current_setting('kads.correo_admin') where id=1;\nend;\n$kads_reserva$;\ncommit;\n`;
}
