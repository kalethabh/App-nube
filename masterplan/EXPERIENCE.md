# Experiencia · Kads Studio en la nube

Fases 3 y 4 · 2026-12-15 · Solo lo que cambia. Las pantallas actuales y su orden siguen igual.

## Personas
- **Usuario (dueño).** Crea anuncios, decide qué gasta y abre las secciones. Usa computador y a veces celular. No es programador.
- **Persona de su equipo.** Entra con Google y ve solo lo que el dueño le marcó.

## Flujo principal

| # | La persona… | Pantalla | Éxito visible |
|---|---|---|---|
| 1 | Entra con Google | `/entrar` | Llega a Inicio con su nombre |
| 2 | Encuentra sus productos y anuncios de la Mac | `#/productos`, `#/anuncios` | La misma cantidad que en la Mac |
| 3 | Hace un anuncio de imagen | `#/imagenes` | Ve el costo, acepta y lo descarga |
| 4 | Hace una landing | `#/landings` | La ve completa y la descarga |
| 5 | Hace un video | `#/nuevo`, `#/produccion` | Revisa guion y costo, y sigue el avance |
| 6 | Descarga el video | `#/entrega` | El MP4 abre en el celular |
| 7 | Abre una sección a su equipo | `#/usuarios` | La otra persona la ve al recargar |
| 8 | Actualiza Kads | Ventana de Actualizar | Versión nueva y todo sigue en su lugar |

## Pantallas que cambian

| Pantalla | Cambio | Requisito |
|---|---|---|
| Página del motor (antes de Inicio) | Tres mensajes distintos | NUBE-007 |
| `/entrar` | Marca Gala y límite de intentos con el tiempo que falta | UI-005, PRE-003 |
| Inicio | Avisos de motor sin uso (NUBE-013), de tamaño (NUBE-015), de copia pendiente y de anuncios sin respaldo | NUBE-010, BASE-003 |
| Ajustes › Conexiones | En la nube, qué claves hay y dónde se cambian | NUBE-002 |
| Ajustes › Guardado | Último respaldo y última copia al disco | NUBE-002, NUBE-010 |
| Producción y Progreso | «Por revisar» cuando un corte dejó dudas | NUBE-005 |
| Landings | Función cerrada, si la nube no puede proteger el navegador | PRE-009 |
| Mis anuncios, Usuarios y la cuenta | Error con «Reintentar» | UI-002 |
| Usuarios | «Solo tú» en las secciones con IA de textos, «Etapa {n}» en las cerradas y aviso del SQL que falta | NUBE-014, PRE-005 |
| Aviso de actualización en la nube (sin botón) | «Faltan {n} trabajos. Kads se actualiza sola al terminar.»; «Recargar» si la pestaña quedó vieja | NUBE-009 |
| Menú e Inicio | En la nube, solo lo de las etapas abiertas | NUBE-012 |
| Imágenes del lote | «Por revisar» con sus dos opciones | NUBE-005 |
| Todas | Foco, contraste, título y pestañas | UI-001, 003, 004, 007 |

## Textos

| Situación | Texto |
|---|---|
| Apagado, dueño o equipo | «Kads está apagada. Quien administra puede encenderla en Vercel. La app de la Mac sigue disponible.» |
| Preparando | «Estamos trayendo tus datos. Suele tardar unos minutos.» |
| Falla | «Kads se detuvo. Se reinicia sola; si sigue igual en 10 minutos, revisa Vercel.» |
| Claves en la nube | «En la nube, las claves se cambian en Vercel.» |
| Pedido en duda | «No sabemos si este pedido alcanzó a salir. Revísalo antes de repetirlo para no pagar dos veces.» |
| Motor sin uso | «Kads lleva 2 horas encendida sin uso. Apágala en Vercel para guardar tus horas del mes.» |
| Copia atrasada | «Hace {n} días que no guardas una copia en tu disco.» |
| Sección sin marcar | «No tienes acceso a esta sección. Pídeselo a quien administra.» |
| Sección que no ha llegado a su etapa | «Esta sección todavía no está abierta en la nube. Puedes usarla en la Mac.» |
| Función cerrada en la nube | «Esta función todavía no está abierta en la nube. Puedes usarla en la Mac.» |
| IA de textos, equipo | «En la nube, esta sección solo la usa quien administra.» |
| Falta un SQL | «Falta preparar la base de datos: corre {archivo} en Supabase.» |
| Datos pesados | «Tus anuncios activos pesan {n} GB y Kads tarda más en encender.» |
| Error de carga | «No pudimos cargar {qué}. Revisa tu conexión y vuelve a intentar.» |
| Muchos intentos | «Demasiados intentos. Prueba de nuevo en {n} minutos.» |

## Estados obligatorios
Solo para lo que cambia; las demás pantallas quedan como están.

| Pantalla | Cargando | Vacío | Error | Otros |
|---|---|---|---|---|
| Mis anuncios | Esqueleto | Texto actual | `ErrorDeCarga` | Por revisar |
| Usuarios | Esqueleto | No ocurre: siempre está el dueño | `ErrorDeCarga` | Falta un SQL |
| La cuenta (menú) | Nombre en esqueleto | No ocurre | `ErrorDeCarga` corto | — |
| Conexiones y Guardado en la nube | Esqueleto | «Sin respaldo todavía» | `ErrorDeCarga` | — |
| Página del motor | Preparando | No ocurre | Falla | Apagado |
| Entrada | Botón ocupado | No ocurre | Texto junto al campo | Muchos intentos, falta un SQL |

Vacío y error nunca se confunden.

## Celular y accesibilidad
Los ocho pasos funcionan en 375 px de ancho y se completan con teclado. Se revisan con axe y Playwright en los dos temas.
