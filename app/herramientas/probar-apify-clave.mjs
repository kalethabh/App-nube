// Prueba la tarjeta «Apify» de Ajustes (2026-12-04): el token APIFY_TOKEN se guarda en un .env de prueba, se comprueba
// contra un Apify simulado (con saldo, sin saldo legible, token malo, sin conexión) y nunca sale hacia el navegador.
// No toca el .env de verdad ni llama a Apify.
//
//   node app/herramientas/probar-apify-clave.mjs
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';

process.env.ANUNCIOS_MODO_PRUEBA = '1';
delete process.env.APIFY_API_BASE;
delete process.env.APIFY_TOKEN;

const claves = await import('../server/lib/claves.js');
const { _paraPruebas, guardarClaves, limpiarClave, clavesGuardadas, probarClave, saldoApify, leerClave, CLAVES } = claves;

let fallas = 0;
let total = 0;
const ok = (cond, texto) => {
  total++;
  if (cond) console.log(`  ✓ ${texto}`);
  else {
    fallas++;
    console.log(`  ✗ ${texto}`);
  }
};

const TOKEN_BUENO = 'apify_api_PRUEBAbuena1234567890abcdefghijkl';
const TOKEN_SIN_SALDO = 'apify_api_PRUEBAsinsaldo1234567890abcdefgh';
let pedidos = [];

// Apify simulado: /v2/users/me y /v2/users/me/limits
const servidor = http.createServer((req, res) => {
  const token = String(req.headers.authorization || '').replace(/^Bearer /, '');
  pedidos.push({ url: req.url, metodo: req.method });
  res.setHeader('Content-Type', 'application/json');
  if (token !== TOKEN_BUENO && token !== TOKEN_SIN_SALDO) {
    res.statusCode = 401;
    return res.end(JSON.stringify({ error: { type: 'token-not-valid', message: 'Authentication token is not valid.' } }));
  }
  if (req.url === '/v2/users/me') return res.end(JSON.stringify({ data: { id: 'x', username: 'secreto-usuario', email: 'secreto@correo.com', plan: { id: 'FREE' } } }));
  if (req.url === '/v2/users/me/limits') {
    if (token === TOKEN_SIN_SALDO) {
      res.statusCode = 403;
      return res.end(JSON.stringify({ error: { type: 'insufficient-permissions' } }));
    }
    return res.end(JSON.stringify({ data: { monthlyUsageCycle: { startAt: '2026-12-01T00:00:00.000Z', endAt: '2026-12-31T23:59:59.999Z' }, limits: { maxMonthlyUsageUsd: 5 }, current: { monthlyUsageUsd: 1.25 } } }));
  }
  res.statusCode = 404;
  res.end('{}');
});
await new Promise((r) => servidor.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${servidor.address().port}`;

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'kads-apify-'));
const env = path.join(dir, '.env');
fs.writeFileSync(env, '# mi .env\r\nKIE_API_KEY=abcdefgh12345678\r\nELEVENLABS_VOICE_ID=voz\r\n');

try {
  console.log('\nLa clave');
  ok(CLAVES.apify?.variable === 'APIFY_TOKEN', 'Apify está en la lista de claves con la variable APIFY_TOKEN');
  ok(limpiarClave('apify', `  Bearer ${TOKEN_BUENO} `) === TOKEN_BUENO, 'limpia espacios y «Bearer» delante');
  ok(limpiarClave('apify', `APIFY_TOKEN=${TOKEN_BUENO}`) === TOKEN_BUENO, 'limpia «APIFY_TOKEN=» delante');
  ok(limpiarClave('apify', 'pega tu clave aqui') === null, 'rechaza el texto de ejemplo');
  ok(limpiarClave('apify', 'apify_api_abc\nKIE_API_KEY=x') === null, 'rechaza un salto de línea (no puede meter otra variable al .env)');

  console.log('\nSin token');
  _paraPruebas({ archivo: env, apify: 'http://127.0.0.1:9' });
  ok(clavesGuardadas().apify === false, 'sin token, la tarjeta dice «Falta»');
  const sin = await probarClave('apify');
  ok(!sin.ok && sin.motivo === 'sin-clave', 'Probar sin token: «Todavía no guardaste tu token de Apify»');
  const saldoSin = await saldoApify({ fresco: true });
  ok(!saldoSin.ok && saldoSin.motivo === 'sin-clave', 'el saldo sin token dice que falta (no llama a nadie)');

  console.log('\nModo prueba sin Apify simulado (no se llama a Apify)');
  _paraPruebas({ apify: 'https://api.apify.com' });
  pedidos = [];
  const sim = await probarClave('apify', { valor: TOKEN_BUENO });
  ok(sim.ok && sim.saldoApify?.simulado === true && /Simulado/.test(sim.mensaje), 'responde simulado y lo dice');

  console.log('\nCon el Apify simulado');
  _paraPruebas({ apify: base });
  pedidos = [];
  const malo = await probarClave('apify', { valor: 'apify_api_TOKENMALO000000000000000000000' });
  ok(!malo.ok && malo.motivo === 'clave-invalida', 'un token malo vuelve «clave-invalida» (la ruta no lo guarda)');

  await guardarClaves({ apify: TOKEN_BUENO });
  const texto = fs.readFileSync(env, 'utf8');
  ok(texto.includes(`APIFY_TOKEN=${TOKEN_BUENO}\r\n`), 'se guardó en el .env, con sus fines de línea');
  ok(texto.startsWith('# mi .env\r\nKIE_API_KEY=abcdefgh12345678\r\nELEVENLABS_VOICE_ID=voz\r\n'), 'el resto del .env quedó igual');
  ok(clavesGuardadas().apify === true, 'la tarjeta dice «Guardada»');
  ok(leerClave('APIFY_TOKEN') === TOKEN_BUENO, 'el servidor la puede leer');

  const prueba = await probarClave('apify');
  ok(prueba.ok, 'Probar conexión funciona');
  ok(/plan Free/.test(prueba.mensaje) && /US\$ 3,75 de US\$ 5,00/.test(prueba.mensaje), `el mensaje trae el plan y lo que queda: «${prueba.mensaje}»`);
  ok(prueba.saldoApify?.restanteUsd === 3.75 && prueba.saldoApify?.usadoUsd === 1.25 && prueba.saldoApify?.limiteUsd === 5, 'el saldo: usado 1,25, tope 5, quedan 3,75');
  const crudo = JSON.stringify(prueba);
  ok(!crudo.includes(TOKEN_BUENO) && !crudo.includes('secreto'), 'la respuesta no trae el token, el usuario ni el correo');
  ok(pedidos.every((p) => p.metodo === 'GET' && /^\/v2\/users\/me(\/limits)?$/.test(p.url)), 'solo consultas gratis (GET de la cuenta): no corre ningún actor');

  pedidos = [];
  const s1 = await saldoApify();
  const s2 = await saldoApify();
  ok(s1.ok && s1.restanteUsd === 3.75 && s1.renueva === '2026-12-31T23:59:59.999Z', 'el saldo trae cuándo se renueva');
  ok(pedidos.length === 0, 'el saldo se reutiliza 60 s (Probar ya lo había consultado)');
  ok(!JSON.stringify(s2).includes(TOKEN_BUENO), 'el saldo nunca trae el token');

  console.log('\nToken que no deja ver el saldo');
  await guardarClaves({ apify: TOKEN_SIN_SALDO });
  const sinSaldo = await saldoApify({ fresco: true });
  ok(sinSaldo.ok && sinSaldo.restanteUsd === null && sinSaldo.plan === 'Free', 'el token funciona y el saldo queda «sin dato» (no es un error)');

  console.log('\nSin conexión');
  _paraPruebas({ apify: 'http://127.0.0.1:9' });
  const caida = await probarClave('apify');
  ok(!caida.ok && caida.motivo === 'sin-conexion', 'sin conexión: «No pude conectar con Apify»');
} finally {
  servidor.close();
  fs.rmSync(dir, { recursive: true, force: true });
}

console.log(`\n${total - fallas}/${total} pasaron`);
process.exit(fallas ? 1 : 0);
