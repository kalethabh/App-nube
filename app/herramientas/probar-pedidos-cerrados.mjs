// grupos: nube
// Prueba de T51 (NUBE-012): en la nube, las pantallas abiertas no piden los datos de las secciones cerradas (ni una vez ni en bucle), las
// funciones cerradas no muestran su botón o dicen que aún no están abiertas, y un error de verdad se sigue viendo. En la Mac se pide todo.
//   node app/herramientas/probar-pedidos-cerrados.mjs
//   CAPTURAS=<carpeta> y APP_FUENTE=<app>: como en probar-menu-etapas.mjs, que trae el banco de pruebas (sin internet, sin .env, sin app/dist).
// El banco niega con la misma función del servidor: cada 403 SECCION_SIN_ABRIR o SOLO_DUENO_EN_NUBE es un pedido que no debió salir.
import fs from 'node:fs';
import path from 'node:path';
import { MENSAJE_FUNCION_SIN_ABRIR } from '../compartido/permisos.js';
import { check, dormir, dueno, empleado, LANDING, MAC, preparar, terminar, titulo } from './probar-menu-etapas.mjs';

const banco = await preparar({ puerto: Number(process.env.PUERTO) || 4552 });
const negados = () => Object.entries(Object.groupBy(banco.pedidos.filter((p) => p.codigo), (p) => `${p.metodo} ${p.ruta} ${p.codigo}`)).map(([r, l]) => `${l.length}x ${r}`);
const pidio = (ruta, metodo = 'GET') => banco.pedidos.filter((p) => p.metodo === metodo && p.ruta.split('?')[0] === ruta).length;

/** Abre cada pantalla, toca sus pestañas y se queda el tiempo de varias consultas repetidas. */
async function recorrer(pag, rutas) {
  const rotas = [];
  for (const ruta of rutas) {
    const t = await pag.abrir(ruta, 500);
    if (/tuvo un problema/.test(t)) rotas.push(ruta);
    if (ruta === '/productos') await pag.locator('.pr-producto__cabeza').first().click();
    if (['/biblioteca', '/imagenes/nuevo', '/landings?crear=1'].includes(ruta)) {
      const pestanas = pag.locator('#contenido').locator('[role="tab"], .enc-modos [role="radio"]');
      for (let i = 0; i < (await pestanas.count()); i++) {
        await pestanas.nth(i).click({ timeout: 2000 }).catch(() => {});
        await dormir(250);
      }
    }
    await dormir(1300);
    if (/tuvo un problema/.test(await pag.locator('#contenido').innerText())) rotas.push(ruta);
  }
  return rotas;
}
const UNO = ['/inicio', '/productos', '/biblioteca', '/carpetas', '/saldo', '/aprendizajes', '/ajustes', '/usuarios', '/perfil'];
const DOS = [...UNO, '/imagenes', '/imagenes/nuevo'];
const TRES = [...DOS, '/landings', '/landings?crear=1', '/landings?proyecto=ld-1'];
// otra landing terminada, de las que traen su propio paso de Shopify (pantallas/landings/Reto.jsx)
const RETO = { ...LANDING, id: 'ld-2', titulo: 'Con la plantilla ganadora', modo: 'reto', reto: { paso: 4, rapida: true } };

try {
  titulo('1) Recorrer lo abierto en cada etapa: ningún pedido a una sección cerrada');
  for (const [etapa, rutas] of [[1, UNO], [2, DOS], [3, TRES], [4, ['/inicio', '/productos', '/imagenes/nuevo', '/landings?proyecto=ld-1']]]) {
    const pag = await banco.entrar(dueno(etapa), { acelerar: true });
    const rotas = await recorrer(pag, rutas);
    check(`Etapa ${etapa} (dueño): ${rutas.length} pantallas, ${banco.pedidos.length} pedidos y ningún 403 por sección cerrada`, banco.pedidos.length > 20 && !negados().length, negados());
    check(`Etapa ${etapa}: ninguna pantalla se rompe ni falla por la política de seguridad`, !rotas.length && !pag.errores.length, [rotas, pag.errores]);
    await pag.cerrar();
  }
  let pag = await banco.entrar(empleado(4), { acelerar: true });
  let rotas = await recorrer(pag, ['/inicio', '/productos', '/biblioteca', '/carpetas', '/saldo', '/aprendizajes']);
  check('Empleado con todo marcado (etapa 4): tampoco pide lo que allá solo usa el dueño', !negados().length && !rotas.length, [negados(), rotas]);
  await pag.cerrar();

  titulo('2) Las funciones cerradas no muestran su botón o dicen que aún no están abiertas');
  pag = await banco.entrar(dueno(3));
  banco.otros['/api/landings'] = { landings: [LANDING, RETO] };
  await pag.abrir('/imagenes/nuevo');
  await pag.getByRole('radio', { name: 'Desde la investigación' }).click();
  await pag.getByLabel('Tu producto').selectOption('prod-2');
  let t = await pag.locator('#contenido').innerText();
  check('Anuncios de imagen, producto sin investigación: no está «Hacer la investigación» y dice que aún no está abierta', !t.includes('Hacer la investigación') && t.includes(MENSAJE_FUNCION_SIN_ABRIR), t.slice(0, 500));
  await pag.getByLabel('Tu producto').selectOption('prod-1');
  t = await pag.locator('#contenido').innerText();
  check('...y con la investigación que vino de la Mac, la usa (sin el enlace «Verla»)', t.includes('tiene su investigación') && !t.includes('Verla'), t.slice(0, 500));
  check('...«De un video» no se ofrece', !t.includes('De un video'));
  t = await pag.abrir('/landings?proyecto=ld-1');
  check('Landings: sin «Subir a Shopify», «Tus tiendas», ni «Cambios en tiendas»; lo demás sigue', !/shopify|tiendas/i.test(t) && t.includes('Descargar (.zip)') && t.includes('Analizar'), t.slice(0, 900));
  t = await pag.abrir('/landings/tiendas');
  check('El enlace a Cambios en tiendas lo dice y no consulta sus trabajos', t.includes(MENSAJE_FUNCION_SIN_ABRIR) && !pidio('/api/shopify/trabajos'), t);
  await pag.abrir('/landings?proyecto=ld-2');
  const paso = pag.locator('.ld-reto__shopify');
  check('El paso de Shopify de la plantilla ganadora dice que aún no está abierto, sin nada que tocar', (await paso.innerText()).includes(MENSAJE_FUNCION_SIN_ABRIR) && !(await paso.locator('button, select, input').count()), await paso.innerText());
  check('...y no se piden las tiendas', !pidio('/api/shopify/tiendas'), pidio('/api/shopify/tiendas'));
  banco.otros['/api/landings'] = { landings: [{ ...RETO, reto: { paso: 4, rapida: true, shopify: { estado: 'sin-publicar', vista: 'https://ejemplo.test/vista', tienda: { id: 't1', nombre: 'Tienda de ejemplo' }, tema: { nombre: 'Tema nuevo' } } } }] };
  await dormir(3600);
  t = await paso.innerText();
  check('...si la landing ya estaba subida desde la Mac: se ve su vista previa, sin el botón de publicar', t.includes('Vista previa') && t.includes(MENSAJE_FUNCION_SIN_ABRIR) && !(await paso.locator('button, select, input').count()), t);
  check('Nada de eso llegó a una ruta cerrada', !negados().length, negados());
  await pag.cerrar();
  if (process.env.CAPTURAS) await capturas();

  titulo('3) Un pedido abierto que falla de verdad muestra el error, no un vacío');
  for (const [cuenta, quien] of [[dueno(3), 'en la nube'], [MAC, 'en la Mac']]) {
    pag = await banco.entrar(cuenta);
    banco.fallas = { '/api/imagen-ads': 500, '/api/landings': 403, '/api/carpetas/c1': 500 };
    for (const [ruta, que] of [['/imagenes', 'Anuncios de imagen (500)'], ['/landings', 'Landings (403 que no es de una etapa)'], ['/carpetas/c1', 'Una carpeta (500)']]) check(`${que}, ${quien}: se ve «Falló de verdad.»`, (await pag.abrir(ruta, 900)).includes('Falló de verdad.'));
    await pag.cerrar();
  }

  titulo('4) Si se abre otra etapa con la app abierta, lo que estaba cerrado se pide');
  pag = await banco.entrar(dueno(1));
  await pag.abrir('/inicio');
  const antes = pidio('/api/imagen-ads');
  await pag.cambiarCuenta(dueno(2));
  check('De la 1 a la 2: Inicio pasa a pedir los lotes de imágenes y sigue sin pedir los anuncios de video', antes === 0 && pidio('/api/imagen-ads') > 0 && !pidio('/api/anuncios') && !negados().length, [antes, pidio('/api/imagen-ads'), negados()]);
  await pag.cerrar();

  titulo('5) En la Mac se pide todo como hoy');
  pag = await banco.entrar(MAC, { acelerar: true });
  rotas = await recorrer(pag, ['/inicio', '/productos', '/biblioteca', '/imagenes/nuevo', '/landings?proyecto=ld-1', '/landings/tiendas']);
  await dormir(2500);
  const deSiempre = ['/api/anuncios', '/api/tablero', '/api/imagen-ads', '/api/investigacion', '/api/imagen-ads/productos', '/api/landings', '/api/shopify/tiendas', '/api/shopify/trabajos', '/api/oficina/chat', '/api/notificaciones'];
  check('Salen los mismos pedidos de siempre (anuncios, lotes, investigaciones, tiendas, trabajos, oficina…)', deSiempre.every((r) => pidio(r) > 0) && !rotas.length, deSiempre.map((r) => [r, pidio(r)]));
  check('...y los que se repiten se siguen repitiendo (trabajos de Shopify)', pidio('/api/shopify/trabajos') >= 2, pidio('/api/shopify/trabajos'));
  await pag.abrir('/imagenes/nuevo');
  await pag.getByRole('radio', { name: 'Desde la investigación' }).click();
  await pag.getByLabel('Tu producto').selectOption('prod-2');
  await pag.getByRole('button', { name: 'Hacer la investigación' }).click();
  await dormir(400);
  check('«Hacer la investigación» está y manda su pedido', pidio('/api/investigacion/prod-2', 'POST') === 1);
  t = await pag.abrir('/landings?proyecto=ld-1');
  check('Landings conserva «Subir a Shopify» y «Tus tiendas de Shopify»', t.includes('Subir a Shopify') && /tus tiendas de shopify/i.test(t), t.slice(0, 700));
  banco.otros['/api/landings'] = { landings: [RETO] };
  await dormir(3600);
  await pag.abrir('/landings?proyecto=ld-2');
  t = await pag.locator('.ld-reto__shopify').innerText();
  await pag.locator('.ld-reto__shopify button').first().click();
  await dormir(400);
  check('El paso de Shopify de la plantilla ganadora conserva su botón y manda su pedido', t.includes('Subir a Shopify sin publicar') && !t.includes(MENSAJE_FUNCION_SIN_ABRIR) && pidio('/api/landings/ld-2/reto', 'POST') === 1, t);
  await pag.cerrar();
} finally {
  await banco.cerrar();
}
terminar();

async function capturas() {
  const carpeta = path.resolve(process.env.CAPTURAS);
  fs.mkdirSync(carpeta, { recursive: true });
  for (const [nombre, ancho, alto] of [['movil', 390, 844], ['escritorio', 1440, 900]])
    for (const tema of ['claro', 'oscuro']) {
      const foto = (p, etapa, que) => p.screenshot({ path: path.join(carpeta, `T51-etapa${etapa}-${que}-${nombre}-${tema}.png`), fullPage: true });
      for (const etapa of [1, 2, 3]) {
        const p = await banco.entrar(dueno(etapa), { tema, ancho, alto });
        await p.abrir(etapa === 1 ? '/inicio' : '/imagenes/nuevo', 900);
        if (etapa > 1) {
          await p.getByRole('radio', { name: 'Desde la investigación' }).click();
          await p.getByLabel('Tu producto').selectOption('prod-2');
        }
        await foto(p, etapa, etapa === 1 ? 'inicio-completo' : 'imagen-sin-investigar');
        if (etapa === 3) {
          await p.abrir('/landings?proyecto=ld-1', 900);
          await foto(p, 3, 'landing-sin-shopify');
          banco.otros['/api/landings'] = { landings: [RETO] };
          await dormir(3200);
          await p.abrir('/landings?proyecto=ld-2', 900);
          await foto(p, 3, 'landing-paso-shopify');
        }
        await p.cerrar();
      }
    }
}
