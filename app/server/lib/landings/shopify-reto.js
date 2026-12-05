// PASO 4 DE LA SKILL «tienda» DEL RETO: LA PÁGINA EN SHOPIFY (2026-12-05, AG-ventas).
// Pedido de Kaleth: «Shopify: producto con 3 variantes, plantilla product.reto en un tema sin publicar y link de vista
// previa; publicar solo cuando yo diga». Como la skill (Paso 4):
//   1 · el producto ACTIVO con la opción «Paquete» y 3 variantes (precio y precio de antes de cada oferta, sin controlar
//       inventario) y la plantilla «reto»; publicado en la tienda online (si no, el link da 404).
//   2 · el tema publicado se baja, armar.py le agrega la plantilla (sections/pdp-reto.liquid, snippets/pdp-reto-datos,
//       layout/reto, templates/product.reto.json y las fotos en assets/) y se sube como un tema NUEVO SIN PUBLICAR.
//       Nunca se escribe en el tema publicado (sin --allow-live).
//   3 · el link de vista previa: https://<tienda>.myshopify.com/products/<handle>?preview_theme_id=<tema>.
//   publicar = `shopify theme publish` de ese tema, solo con el sí del dueño (accion «publicar» con confirmo).
// Lo de muestra (reseñas, videos, número de clientes) NO sube: la tienda recibe datos.json sin lo marcado en el prototipo.
import fs from 'node:fs';
import path from 'node:path';
import * as api from '../shopify/api.js';
import { tiendaConClave } from '../shopify/tiendas.js';

const handleDe = (t) => String(t || 'producto').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60) || 'producto';
const precioShopify = (moneda, v) => (moneda === 'COP' ? String(Math.round(v)) : (Math.round(v * 100) / 100).toFixed(2));

/** Sube una imagen a Shopify (para la foto del producto) y devuelve el resourceUrl que acepta productSet. */
async function subirImagen(tienda, ruta) {
  const nombre = path.basename(ruta);
  const mime = /\.png$/i.test(nombre) ? 'image/png' : 'image/jpeg';
  const bytes = fs.readFileSync(ruta);
  const d = await api.admin(tienda, 'mutation($i:[StagedUploadInput!]!){ stagedUploadsCreate(input:$i){ stagedTargets{ url resourceUrl parameters{ name value } } userErrors{ message } } }', { i: [{ filename: nombre, mimeType: mime, resource: 'IMAGE', fileSize: String(bytes.length), httpMethod: 'POST' }] });
  const t = d?.stagedUploadsCreate?.stagedTargets?.[0];
  if (!t) throw new Error('Shopify no dio dónde subir la foto.');
  const fd = new FormData();
  for (const p of t.parameters) fd.append(p.name, p.value);
  fd.append('file', new Blob([bytes], { type: mime }), nombre);
  const up = await fetch(t.url, { method: 'POST', body: fd, signal: AbortSignal.timeout(2 * 60000) });
  if (!up.ok) throw new Error(`No se pudo subir la foto (${up.status}).`);
  return t.resourceUrl;
}

/**
 * { tiendaId, carpeta, datos (sin lo de muestra), titulo, paquetes, moneda, fotoProducto, armar, avanzar, sufijo?, nombreTema? }
 * (2026-12-05d) `sufijo`: la plantilla del producto (product.<sufijo>); la clonada usa la suya («kads-<id>»).
 * -> { tienda: {id,nombre,dominio}, tema: {id,nombre,vista,editor}, producto: {id,handle,admin}, vista, aviso }
 */
export async function subirRetoAShopify({ tiendaId, carpeta, datos, titulo, paquetes, moneda, fotoProducto, armar, avanzar = () => {}, sufijo = 'reto', nombreTema = 'Reto' }) {
  const tienda = tiendaConClave(tiendaId);
  if (tienda.tipo !== 'completo') throw Object.assign(new Error('tienda'), { publico: `«${tienda.nombre}» está conectada solo para temas: para crear el producto conéctala con acceso completo en Shopify.` });
  await api.asegurarCli();
  // 1 · el producto con sus 3 variantes y la plantilla «reto»
  avanzar(`Creando el producto en «${tienda.nombre}» con sus 3 paquetes…`);
  let foto = null;
  if (fotoProducto && fs.existsSync(fotoProducto)) {
    try {
      foto = await subirImagen(tienda, fotoProducto);
    } catch (e) {
      avanzar(`La foto del producto no subió (${String(e?.message || e).slice(0, 80)}): agrégala en Shopify.`);
    }
  }
  const input = {
    title: String(titulo || datos?.nombre_producto || 'Producto').slice(0, 200),
    handle: handleDe(titulo || datos?.nombre_producto),
    descriptionHtml: `<p>${String(datos?.frase || '').replace(/[<>]/g, '')}</p>`,
    status: 'ACTIVE',
    templateSuffix: sufijo,
    productOptions: [{ name: 'Paquete', values: paquetes.map((p) => ({ name: p.nombre })) }],
    variants: paquetes.map((p) => ({
      price: precioShopify(moneda, p.precio),
      ...(p.antes && p.antes > p.precio ? { compareAtPrice: precioShopify(moneda, p.antes) } : {}),
      inventoryItem: { tracked: false },
      inventoryPolicy: 'CONTINUE',
      optionValues: [{ optionName: 'Paquete', name: p.nombre }],
    })),
    ...(foto ? { files: [{ originalSource: foto, contentType: 'IMAGE' }] } : {}),
  };
  const d = await api.admin(tienda, 'mutation($i:ProductSetInput!){ productSet(input:$i, synchronous:true){ product{ id handle } userErrors{ field message } } }', { i: input });
  const e = d?.productSet?.userErrors?.[0];
  if (e) throw Object.assign(new Error(e.message), { publico: `Shopify no creó el producto: ${e.message}` });
  const prod = d?.productSet?.product;
  try {
    const pubs = await api.admin(tienda, '{ publications(first: 20) { nodes { id name } } }');
    const online = (pubs?.publications?.nodes || []).find((x) => /online store|tienda online/i.test(x.name));
    if (online) await api.admin(tienda, 'mutation($id:ID!,$p:[PublicationInput!]!){ publishablePublish(id:$id, input:$p){ userErrors{ message } } }', { id: prod.id, p: [{ publicationId: online.id }] });
  } catch {
    avanzar('No pude ponerlo en la tienda online: hazlo en Shopify (si no, el link da error).');
  }
  // 2 · el tema publicado + la plantilla de la skill, como tema NUEVO sin publicar
  avanzar('Bajando tu tema publicado para agregarle la plantilla…');
  const vivo = (await api.temas(tienda)).find((x) => x.rol === 'live' || x.rol === 'main');
  if (!vivo) throw Object.assign(new Error('sin tema'), { publico: `«${tienda.nombre}» no tiene un tema publicado.` });
  const dir = path.join(carpeta, '_tema');
  fs.rmSync(dir, { recursive: true, force: true });
  try {
    await api.bajarTema(tienda, vivo.id, dir);
    await armar(datos, carpeta, { tema: dir, archivo: 'datos-shopify.json' });
    avanzar('Subiendo la página como un tema NUEVO sin publicar…');
    const tema = await api.subirTema(tienda, dir, { nombre: `${nombreTema} · ${String(titulo || '').slice(0, 30)}` });
    if (!tema.id || String(tema.id) === String(vivo.id)) throw new Error('El tema no quedó aparte del publicado.');
    const numero = String(prod?.id || '').split('/').pop();
    const vista = `https://${tienda.dominio}/products/${prod?.handle}?preview_theme_id=${tema.id}`;
    const aviso = tienda.moneda && tienda.moneda !== moneda ? `Tu tienda está en ${tienda.moneda} y los precios en ${moneda}: revísalos en las variantes.` : null;
    return { tienda: { id: tienda.id, nombre: tienda.nombre, dominio: tienda.dominio }, temaPublicado: { id: vivo.id, nombre: vivo.nombre }, tema, producto: { id: prod?.id, handle: prod?.handle, admin: `https://admin.shopify.com/store/${tienda.dominio.split('.')[0]}/products/${numero}` }, vista, aviso, subido: new Date().toISOString() };
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

/** Publica el tema de la página (solo con el sí del dueño). */
export async function publicarRetoEnShopify({ tiendaId, temaId }) {
  const tienda = tiendaConClave(tiendaId);
  await api.publicarTema(tienda, temaId);
}
