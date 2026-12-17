# Plan de trabajo · Kads Studio

Generado por `masterplan.mjs plan` · 2026-12-17 · fase 6 (construir) · rigor alto · perfil react-vite-supabase-vercel

## Objetivo
Dejar Kads Studio funcionando 100 % en la nube (Vercel + Supabase) para el usuario y su equipo, con la seguridad pendiente cerrada, y después mejorar sus bases técnicas y su experiencia. Métrica de éxito: Las 5 etapas pasan su prueba real y durante 30 días los anuncios se hacen solo en la nube, sin perder uno ni pagar dos veces.
Para: El usuario y su equipo · Un equipo de hasta 10 personas, 3 de ellas haciendo videos, unas 90 a 100 horas de motor al mes.
Versión elegida: recomendada.

## Flujo principal (prueba de punta a punta)
1. Entra a Kads en la nube con Google
2. Encuentra allí los productos y anuncios que tenía en la Mac
3. Hace un anuncio de imagen: ve el costo, acepta y lo descarga
4. Hace una landing para un producto y la descarga
5. Hace un video: revisa el guion y el costo, y sigue el avance
6. Descarga el MP4 terminado
7. Abre una sección a alguien de su equipo
8. Actualiza Kads y todo sigue en su lugar

## Fuera de alcance
- Cobros, planes, tarjetas y suscripciones: fase futura, cuando el usuario lo pida
- Abrir Kads a clientes y separar datos por negocio: junto con los cobros
- Reescribir la app o pasarla a otra base de datos: si una sola máquina no alcanza
- Que el equipo use la IA de textos en la nube: cuando haya una clave de pago por uso (backlog)
- Cambiar a APIMart o AI Gateway: fase futura, porque cobran aparte
- Motor siempre encendido: fase futura, porque supera el uso incluido
- Sincronizar la Mac y la nube al mismo tiempo: no está previsto
- Varios motores a la vez: si hay espera por videos casi todos los días
- App móvil nativa: no está prevista; la web debe servir en celular
- Quitar la app de la Mac o las copias instaladas: no está previsto

## Módulos
| Módulo | Para qué | Tareas | Olas |
|---|---|---|---|
| seguridad | Cerrar los pendientes de la auditoría antes de la nube | 7/8 | 1, 2, 3, 5, 12 |
| nube | Encender la misma Kads en Vercel y Supabase, por etapas y sin perder datos | 23/32 | 4, 5, 6, 7, 8, 9, 10, 11, 12, 13 |
| bases | Pruebas, errores, respaldos y versiones (ola 2) | 0/10 | 14, 15, 16 |
| experiencia | Accesibilidad, errores claros y carga (ola 3) | 0/6 | 17, 18 |
| landings | Landings hechas en local con los agentes que el usuario entrena en Hermes | 0/5 | 19, 20, 21, 22, 23 |
| investigacion | Pantalla de Investigación de mercado rehecha en local | 0/6 | 24, 25, 26, 27, 28, 29 |
| general | — | 1/1 | 1 |

## Hoja de ruta
| Tramo | Fases | Estado | Tiempo |
|---|---|---|---|
| definir | 0, 1, 2 | hecho | — |
| disenar-y-aprobar | 3, 4, 5 | hecho | 1 h 47 |
| construir | 6 | en curso | ~17.5 h (lleva 45 h 45) |
| publicar | 7 | pendiente | ~45 min |
| operar | 8 | pendiente | ~0 min |

Tiempo restante estimado: ~18.3 h de trabajo con Claude (sin contar esperas de la persona).

## Olas
### Ola 1 · hito esqueleto · 4/4
- [x] T01 · Una sola orden para las pruebas que ya existen
- [x] T02 · Permisos iguales con cualquier forma de la ruta · seguridad
- [x] T03 · Descargas de páginas ajenas sin llegar a la red interna · seguridad
- [x] T04 · La investigación solo lee su propio producto · seguridad

### Ola 2 · 2/2
- [x] T05 · Sin la migración de permisos, se cierra · seguridad
- [x] T06 · Cabeceras de protección en la app y en la puerta · seguridad

### Ola 3 · 1/1
- [x] T07 · Límite de intentos por persona · seguridad

### Ola 4 · 5/5
- [x] T08 · Generar en la nube sin archivo .env · nube
- [x] T09 · Ajustes dice la verdad en la nube · nube
- [x] T10 · La IA de textos recibe solo lo que necesita · nube
- [x] T11 · Respaldo que baja una vez y sube primero lo liviano · nube
- [x] T12 · SQL nuevo para el estado del motor · nube

### Ola 5 · 5/5
- [x] T13 · Páginas ajenas en un navegador protegido · nube
- [x] T14 · Marca antes de cada imagen de pago · nube
- [x] T15 · Copia en disco, comprobada · nube
- [x] T16 · Secciones apagadas hasta que llegue su etapa · nube
- [x] T17 · Descargas seguras en imágenes y tiendas · seguridad

### Ola 6 · 5/5
- [x] T18 · Saber si el motor está apagado, preparándose o falló · nube
- [x] T19 · El menú muestra solo lo abierto · nube
- [x] T20 · Ver y resolver imágenes «Por revisar» · nube
- [x] T51 · Las pantallas abiertas no piden lo que está cerrado · nube
- [x] T52 · Nada corre solo en la nube antes de su etapa · nube

### Ola 7 · 6/6
- [x] T21 · La nube se actualiza solo cuando se pide · nube
- [x] T22 · Avisos de la nube en Inicio y Guardado · nube
- [x] T23 · Guía al día con el límite de gasto · nube
- [x] T53 · El editor de imágenes tampoco paga dos veces · nube
- [x] T54 · Kads cabe en el plan gratis de Supabase · nube
- [x] T55 · La nube se actualiza sola desde main, sin botón · nube

### Ola 8 · hito visible · 3/3
- [x] T24 · Etapa 1: encender y entrar a Kads en la nube · nube
- [x] T56 · Conectar Claude y ChatGPT en la nube · nube
- [x] T57 · El respaldo no se detiene por los temporales de Codex y Claude · nube

### Ola 9 · 0/1
- [ ] T25 · Etapa 2: un anuncio de imagen real en la nube · nube · bloqueada

### Ola 10 · 0/1
- [ ] T26 · Etapa 3: una landing real en la nube · nube · bloqueada

### Ola 11 · 0/5
- [ ] T27 · Un video a la vez, sin quedarse colgado · nube
- [ ] T28 · Marca de pago también para la voz · nube
- [ ] T29 · Marca de pago también para la música · nube
- [ ] T30 · Ver y resolver tomas de video «Por revisar» · nube
- [ ] T31 · Aviso de motor encendido sin uso · nube

### Ola 12 · 0/2
- [ ] T32 · Etapa 4: un video real en la nube · nube
- [ ] T33 · Descargas seguras en ganadores, conector y S.E.P · seguridad

### Ola 13 · 0/1
- [ ] T34 · Etapa 5: las demás secciones, una por una · nube

### Ola 14 · 0/6
- [ ] T35 · Revisión automática y reglas de código · bases
- [ ] T36 · Errores sueltos registrados y reinicio solo · bases
- [ ] T37 · Manifiestos que no quedan a medias · bases
- [ ] T38 · Ajustes que no se borran si el archivo se daña · bases
- [ ] T39 · Cambios de base de datos numerados · bases
- [ ] T40 · Aviso de anuncios sin copia · bases

### Ola 15 · 0/2
- [ ] T41 · Remotion y dependencias sin avisos graves · bases
- [ ] T42 · La app comprueba la firma de cada versión · bases

### Ola 16 · 0/2
- [ ] T43 · Publicar solo paquetes firmados y sin lo interno · bases
- [ ] T44 · Instaladores que comprueban la firma · bases

### Ola 17 · 0/4
- [ ] T45 · Un error no se disfraza de vacío · experiencia
- [ ] T46 · Foco visible y textos legibles · experiencia
- [ ] T47 · La entrada con la marca vigente · experiencia
- [ ] T48 · Pestañas e iconos accesibles · experiencia

### Ola 18 · 0/2
- [ ] T49 · Carga inicial más ligera · experiencia
- [ ] T50 · Saltar al contenido y prueba de accesibilidad · experiencia

### Ola 19 · 0/1
- [ ] T58 · Los videos archivados en Drive no congelan Kads · landings

### Ola 20 · 0/1
- [ ] T59 · Comando para traer las mejoras de Hermes · landings

### Ola 21 · 0/1
- [ ] T60 · Plantilla SCION neutra y descarga completa · landings

### Ola 22 · 0/1
- [ ] T61 · Landings escritas por tus agentes · landings

### Ola 23 · 0/1
- [ ] T62 · Crear una landing real con tus agentes · landings

### Ola 24 · 0/1
- [ ] T63 · Estilos nuevos aislados del resto de Kads · investigacion

### Ola 25 · 0/1
- [ ] T64 · Portada nueva de Investigación · investigacion

### Ola 26 · 0/1
- [ ] T65 · Informe nuevo de Investigación · investigacion

### Ola 27 · 0/1
- [ ] T66 · Competencia y voz del cliente nuevas · investigacion

### Ola 28 · 0/1
- [ ] T67 · Radares y chat nuevos · investigacion

### Ola 29 · 0/1
- [ ] T68 · Revisión final de lo local · investigacion

## Siguiente paso
T58 (Los videos archivados en Drive no congelan Kads). Meta lista para pegar: `masterplan.mjs goal`.

## Cómo se verifica
Gate rápido: `npm run probar`. Cada tarea deja su evidencia en `masterplan/evidencia/<id>.txt`.
Límites de módulos: `masterplan.mjs modulo revisar`. Instrucciones a agentes: `masterplan.mjs instruccion revisar`.
