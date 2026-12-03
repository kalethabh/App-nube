// LAS PESTAÑAS DE CADA SECCIÓN (2026-12-02, fase 3 del rediseño). El menú quedó en 11 entradas; lo que salió de él
// sigue a un toque, como pestaña de la sección a la que pertenece:
//   Anuncio de video   -> Nuevo anuncio · Sketch de comedia (2026-12-02: Estilos es el paso 2 de Nuevo anuncio)
//   Anuncios de imagen -> Tus lotes · Chat de imágenes
//   Mis anuncios       -> Todos · En marcha (el antiguo «Progreso») · Editor · Carpetas
//   Ajustes            -> Ajustes · Saldo y costos · Shopify · Aprendizajes
// Solo cambia de pantalla (cada una sigue siendo la misma, con su lógica): las pestañas salen arriba de las pantallas
// de primer nivel de la sección y no en las de detalle (un anuncio, un lote, un informe).
import { useCuenta, tienePermiso, seccionesDePantalla } from '../datos/cuenta.js';
import { Pestanas } from '../componentes/Pestanas.jsx';
import { ir } from '../datos/rutas.js';

export const SECCIONES_CON_PESTANAS = [
  {
    id: 'video',
    etiqueta: 'Anuncio de video',
    pestanas: [
      { id: 'nuevo', etiqueta: 'Nuevo anuncio', ruta: '/nuevo', tambien: ['/estilos'] },
      { id: 'sketch', etiqueta: 'Sketch de comedia', ruta: '/sketch' },
    ],
  },
  {
    id: 'imagenes',
    etiqueta: 'Anuncios de imagen',
    pestanas: [
      { id: 'lotes', etiqueta: 'Tus lotes', ruta: '/imagenes' },
      { id: 'chat', etiqueta: 'Chat de imágenes', ruta: '/chat-imagenes', tambien: ['/chat-imagenes/:id'] },
    ],
  },
  {
    id: 'anuncios',
    etiqueta: 'Mis anuncios',
    pestanas: [
      { id: 'todos', etiqueta: 'Todos', ruta: '/anuncios' },
      { id: 'en-marcha', etiqueta: 'En marcha', ruta: '/anuncios/en-marcha', secciones: ['anuncios', 'tablero'] },
      { id: 'editor', etiqueta: 'Editor', ruta: '/editor', tambien: ['/cambiar'] },
      { id: 'carpetas', etiqueta: 'Carpetas', ruta: '/carpetas' },
    ],
  },
  {
    id: 'ajustes',
    etiqueta: 'Ajustes',
    pestanas: [
      { id: 'ajustes', etiqueta: 'Ajustes', ruta: '/ajustes' },
      { id: 'saldo', etiqueta: 'Saldo y costos', ruta: '/saldo' },
      { id: 'shopify', etiqueta: 'Shopify', ruta: '/shopify' },
      { id: 'aprendizajes', etiqueta: 'Aprendizajes', ruta: '/aprendizajes' },
    ],
  },
];

/** Qué permisos abren una pestaña (En marcha también la abre quien tenía «Progreso», la sección `tablero`). */
export const seccionesDePestana = (p) => p.secciones || seccionesDePantalla(p.ruta);
export const pestanaPermitida = (cuenta, p) => tienePermiso(cuenta, ...seccionesDePestana(p));

/** La primera pestaña que esta cuenta puede abrir de una sección (para la entrada del menú), o null. */
export function primeraPermitida(seccionId, cuenta) {
  const s = SECCIONES_CON_PESTANAS.find((x) => x.id === seccionId);
  return s?.pestanas.find((p) => pestanaPermitida(cuenta, p)) || null;
}

/** La sección y la pestaña de esta ruta (por su patrón, p. ej. '/chat-imagenes/:id'), o null. */
export function pestanaDeRuta(patron) {
  for (const s of SECCIONES_CON_PESTANAS) {
    const p = s.pestanas.find((x) => x.ruta === patron || x.tambien?.includes(patron));
    if (p) return { seccion: s, pestana: p };
  }
  return null;
}

export function PestanasSeccion({ patron }) {
  const cuenta = useCuenta();
  const donde = pestanaDeRuta(patron);
  if (!donde) return null;
  const visibles = donde.seccion.pestanas.filter((p) => pestanaPermitida(cuenta, p));
  if (visibles.length < 2) return null;
  return (
    <div className="subsecciones">
      <Pestanas
        etiqueta={donde.seccion.etiqueta}
        items={visibles.map((p) => ({ id: p.id, etiqueta: p.etiqueta }))}
        activa={donde.pestana.id}
        onCambio={(id) => {
          const p = visibles.find((x) => x.id === id);
          if (p && p.id !== donde.pestana.id) ir(p.ruta);
        }}
      />
    </div>
  );
}
