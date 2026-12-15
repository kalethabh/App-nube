# Experiencia · Kads Studio para clientes (y mejoras de la app actual)

<!-- masterplan/EXPERIENCE.md · Fase 3 · lo escribe masterplan:disenador.
     masterplan:auditor-frontend verifica los estados de este documento en la fase 7.
     Marca: «Gala» (DISENO.md). Componentes nuevos y «No usar»: masterplan/DESIGN.md.
     Los requisitos citados son los de masterplan/specs/. -->

## Personas
- **Dueña o dueño de una tienda en línea de Latinoamérica** (principal). Se registra sola, paga con su dinero y mira cada costo. Usa el celular casi siempre; sube fotos desde la galería o la cámara. Quiere un anuncio descargable sin aprender herramientas.
- **Persona del equipo.** Entra por invitación a un solo negocio, crea y descarga anuncios. Celular o computador.
- **Dueño de Kads** (Operación). Mira ingresos, costos, errores y puede apagar la generación. Computador.

## Flujo principal
Es la prueba de punta a punta de la fase 7. Cada paso tiene su pantalla.

| # | La persona… | Pantalla | Éxito visible |
|---|---|---|---|
| 1 | Se registra con Google y acepta términos | `/entrar`, `/terminos` | Ve «Elige tu plan»; su negocio ya existe y se ve su nombre en la barra |
| 2 | Elige un plan, paga y recibe su saldo | `/planes`, `/planes/pago` | «Tu pago quedó confirmado» y el saldo del mes en la barra |
| 3 | Crea su primer producto con fotos y datos | `/productos/nuevo` | El producto sale en la lista con su foto ya revisada |
| 4 | Pide un anuncio de imagen, ve el costo, acepta y descarga | `/imagenes/nueva`, `/trabajos/:id` | La imagen lista, «Descargar» y «Costó {n} créditos» |
| 5 | Elige un estilo de video, revisa el guion y ve el costo | `/video/nuevo`, `/video/:id/guion`, `/trabajos/:id/revision` | El guion editado, las imágenes aprobadas y la cotización aceptada |
| 6 | Sigue el avance y descarga el MP4 | `/trabajos/:id` | «Tu anuncio está listo» con reproductor y «Descargar MP4» |
| 7 | Invita a alguien de su equipo | `/equipo`, `/invitacion` | La invitación sale como «Pendiente»; quien acepta entra solo a ese negocio |
| 8 | Recarga saldo o cambia de plan | `/saldo`, `/saldo/recargar`, `/planes` | El saldo sube y aparece el movimiento |

## Mapa de pantallas

```mermaid
flowchart TD
  entrar[/entrar] --> terminos[/terminos]
  terminos --> planes[/planes]
  planes --> pago[/planes/pago]
  pago --> inicio[/ Inicio]
  inicio --> prod[/productos] --> pnuevo[/productos/nuevo]
  inicio --> inew[/imagenes/nueva] --> trab[/trabajos/:id]
  inicio --> vnew[/video/nuevo] --> guion[/video/:id/guion] --> trab
  trab --> rev[/trabajos/:id/revision] --> trab
  inicio --> lista[/trabajos] --> trab
  inicio --> equipo[/equipo] --> inv[/invitacion]
  inicio --> saldo[/saldo] --> rec[/saldo/recargar] --> pago
  inicio --> cuenta[/cuenta] --> papelera[/papelera]
  inicio -.solo dueño de Kads.-> op[/operacion]
```

| Ruta | Pantalla | Acceso | Propósito (requisitos) |
|---|---|---|---|
| `/entrar` | Entrada | Pública | Continuar con Google y entender qué pasa después (AUTH-001, UI-005) |
| `/terminos` | Términos y datos | Con sesión, sin términos aceptados | Aceptar versión vigente; sin esto no se crea nada (AUTH-002) |
| `/planes` | Elegir plan | Con términos; cambiar plan solo dueño | Comparar, elegir y cancelar (PAY-001, 007, 008) |
| `/planes/pago` | Resultado del pago | Dueño | Procesando, aprobado, rechazado o incierto (PAY-002, 003) |
| `/` | Inicio | Miembros | Siguiente paso, saldo y trabajos en marcha (GEN-014) |
| `/productos` | Productos | Miembros | Lista del negocio (FILE-001) |
| `/productos/nuevo` | Nuevo producto | Miembros | Nombre, descripción y fotos (FILE-001, 002, 003) |
| `/productos/:id` | Producto | Miembros | Editar, ver anuncios hechos, borrar (FILE-005) |
| `/imagenes/nueva` | Anuncio de imagen | Miembros | Producto, formato, cantidad de 1 a 4 y costo (IMG-001, 002, GEN-001) |
| `/video/nuevo` | Anuncio de video | Miembros | Elegir producto y uno de los 3 estilos abiertos, y aceptar el costo del guion (VID-001, VID-007, GEN-001) |
| `/video/:id/guion` | Guion | Miembros | Editar el guion y ver el costo antes de aceptar (VID-001, GEN-001, 002) |
| `/trabajos` | Mis anuncios | Miembros | Lista de trabajos y piezas con su estado (GEN-014, FILE-004) |
| `/trabajos/:id` | Avance y entrega | Miembros del negocio | Seguir, cancelar, ver y descargar (GEN-009, 010, 014, IMG-003, 004, VID-005, 006) |
| `/trabajos/:id/revision` | Revisar imágenes | Miembros | Aprobar o rehacer tomas antes de pagar los clips (VID-003, 006) |
| `/equipo` | Equipo | Dueño gestiona; miembros ven | Invitar y quitar (AUTH-005, 006, 007) |
| `/invitacion` | Aceptar invitación | Con sesión y correo invitado | Entrar a un negocio; el código va después de `#` para no quedar en registros (AUTH-005) |
| `/saldo` | Saldo y movimientos | Miembros ven el saldo; historial y recarga solo dueño | Créditos del plan, recargas e historial (PAY-004, 006, GEN-009) |
| `/saldo/recargar` | Recargar | Dueño | Elegir un paquete y pagar (PAY-001, 002) |
| `/cuenta` | Cuenta | Cada persona; cierre solo dueño | Datos, términos aceptados, salir, cerrar el negocio (AUTH-008) |
| `/papelera` | Papelera | Miembros | Recuperar durante 30 días (FILE-005) |
| `/operacion` | Operación | Solo dueño de Kads; otros reciben 404 | Panel, interruptor, avisos y ayuda con motivo (OBS-001, 004, 005, GEN-012) |

Solo quien es dueño del negocio paga; cualquier miembro puede gastar el saldo pidiendo anuncios. Quien es miembro ve el saldo, no el historial.

## Estados por pantalla
Un error de carga nunca se muestra como vacío (UI-002). «Código» es el identificador del error (OBS-003). «Sin permiso» de otro negocio es 404: «No encontramos esto.» (AUTH-004).

| Pantalla | Cargando | Vacío | Error | Sin permiso | Propios |
|---|---|---|---|---|---|
| Entrada | Botón «Continuar con Google» con giro | No aplica | «No pudimos entrar con Google. Inténtalo de nuevo.» + «Reintentar» | No aplica | Cuenta en cierre: «Este negocio está en proceso de cierre. Tienes hasta el {fecha} para recuperarlo.» |
| Términos | Esqueleto del texto | No aplica | «No pudimos guardar tu aceptación. Código {id}.» + «Reintentar» | No aplica | Términos nuevos: «Actualizamos los términos. Acéptalos para seguir creando.» |
| Planes | Esqueleto de la lista | «Aún no hay planes disponibles. Vuelve en un rato.» | «No pudimos cargar los planes.» + «Reintentar» | Miembro: «Solo la persona dueña del negocio cambia el plan. Pídeselo a {dueño}.» | Plan actual; sin saldo |
| Resultado del pago | «Confirmando tu pago…» | No aplica | «Tu pago no pasó. No se cobró nada.» + «Probar otra vez» | Como Planes | **Incierto:** «Todavía no sabemos si tu pago pasó. No pagues otra vez: te avisamos por correo apenas lo confirmemos. Código {id}.» |
| Inicio | Esqueleto del saldo y la lista | «Empieza por tu primer producto.» + «Crear producto» | «No pudimos cargar tu inicio.» + «Reintentar» | No aplica | Sin saldo; generación pausada; saldo bajo |
| Productos | Esqueleto de filas | «Aún no tienes productos. Sube las fotos de uno y arma tu primer anuncio.» | «No pudimos cargar tus productos.» + «Reintentar» | No aplica | Foto «Revisando…» o «No se pudo usar» |
| Nuevo producto | Foto subiendo con barra | No aplica | Error por campo (ver Formularios); «No pudimos subir esta foto. Reintenta.» | No aplica | Foto rechazada; términos pendientes (403 `TERMINOS_PENDIENTES`) lleva a `/terminos` |
| Producto | Esqueleto | «Este producto aún no tiene anuncios.» + «Crear anuncio» | «No pudimos cargar este producto.» + «Reintentar» | «No encontramos esto.» | En papelera |
| Anuncio de imagen | Esqueleto del costo | Sin productos: «Primero crea un producto.» | «No pudimos calcular el costo.» + «Reintentar» | No aplica | **Sin saldo**; **pausada**; contenido no permitido; cotización vencida |
| Anuncio de video | Esqueleto de estilos | Sin productos: «Primero crea un producto.» | «No pudimos cargar los estilos.» + «Reintentar» | No aplica | Estilo no abierto no se muestra; sin saldo |
| Guion | «Escribiendo tu guion…» | No aplica | «No pudimos escribir el guion. Te devolvimos {n} créditos.» + «Probar otra vez» | «No encontramos esto.» | Cotización vencida; **sin saldo**; **pausada** |
| Mis anuncios | Esqueleto de filas | «Aún no has hecho anuncios.» + «Crear anuncio» | «No pudimos cargar tus anuncios.» + «Reintentar» | No aplica | Todos los estados de trabajo (abajo) |
| Avance y entrega | Esqueleto del avance | No aplica | «No pudimos leer el avance. Tu trabajo sigue en marcha.» + «Reintentar» | «No encontramos esto.» | Ver «Estados de trabajo» |
| Revisar imágenes | Tomas con esqueleto | No aplica | «No pudimos cargar las imágenes.» + «Reintentar» | «No encontramos esto.» | **Esperando tu revisión**; toma rechazada; toma devuelta |
| Equipo | Esqueleto | «Aún estás solo en este negocio. Invita a alguien de tu equipo.» | «No pudimos cargar el equipo.» + «Reintentar» | Miembro: «Solo la persona dueña puede invitar o quitar gente.» | `ULTIMO_DUENO`; invitación pendiente |
| Invitación | «Comprobando tu invitación…» | No aplica | «No pudimos abrir la invitación.» + «Reintentar» | Otro correo (403): «Esta invitación es para otro correo. Cierra sesión y entra con el correo invitado.» | Usada o vencida (410): «Esta invitación ya no sirve. Pide que te envíen otra.» |
| Saldo | Esqueleto de cifras | «Aún no hay movimientos.» | «No pudimos leer tu saldo.» + «Reintentar» (nunca 0) | Miembro ve saldo; «Recargar» no aparece | Saldo bajo, en cero, **sin saldo**; **devolución** |
| Recargar | Esqueleto | No aplica | «No pudimos preparar la recarga.» + «Reintentar» | «Solo la persona dueña puede recargar.» | Incierto (igual que el pago) |
| Cuenta | Esqueleto | No aplica | «No pudimos cargar tu cuenta.» + «Reintentar» | Miembro: sin bloque «Cerrar negocio» | Negocio en cierre con cuenta atrás |
| Papelera | Esqueleto | «La papelera está vacía.» | «No pudimos cargar la papelera.» + «Reintentar» | No aplica | «Se borra para siempre el {fecha}» |
| Operación | Esqueleto del panel | «Aún no hay clientes.» | «No pudimos cargar el panel. Código {id}.» | 404 para cuentas de cliente | Generación apagada; alerta de costo > 80 % (OBS-002); piezas sin copia > 24 h (FILE-006) |

### Estados de trabajo (`AvanceTrabajo`, en `/trabajos`, `/trabajos/:id` e Inicio)

| Estado | Texto exacto | Acción |
|---|---|---|
| Sin saldo | «Te faltan {n} créditos. Esto cuesta {c} y tienes {s}.» | «Recargar», «Cambiar de plan»; no se crea trabajo |
| En fila | «En fila. Empiezas cuando termine un trabajo de los que van antes. Puedes cerrar la página.» | «Cancelar» |
| Preparando | «Preparando tu trabajo. Puede tardar hasta 2 minutos en empezar. Puedes cerrar la página: seguimos y te avisamos por correo.» | «Cancelar» |
| En marcha | «{etapa}: {n} de {total} piezas.» | «Cancelar» |
| Esperando tu revisión | «Revisa las imágenes. Hasta que las apruebes no pedimos los videos y no gastas más. Tienes hasta el {fecha}; después cancelamos y te devolvemos lo que no se usó.» | «Revisar imágenes» |
| Listo | «Tu anuncio está listo. Costó {n} créditos.» | «Descargar», «Rehacer una toma» |
| Falló con devolución | «No pudimos terminar este trabajo. Te devolvimos {n} créditos. Código {id}.» | «Intentar de nuevo» (nueva cotización) |
| Falla parcial de imágenes | «Entregamos {a} de {b} imágenes. Devolvimos {n} créditos por las que no salieron. Motivo: {razón}.» | «Descargar» |
| Incierto | «Estamos confirmando si esta pieza se cobró. No la repetimos sola para no cobrarte dos veces. Tus {n} créditos siguen reservados. Si en 24 horas no lo sabemos, te los devolvemos. Código {id}.» | «Ver el estado»; sin botón de repetir |
| Cancelado | «Cancelaste este trabajo. Cobramos {a} créditos por lo ya pagado al proveedor y devolvimos {d}.» | «Crear otro» |
| Generación pausada | «Pausamos las generaciones nuevas por un rato. Lo que ya estaba en marcha sigue.» | Aceptar deshabilitado con el motivo |
| Contenido no permitido | «No podemos hacer este anuncio: {razón}. No se cobró nada.» | «Cambiar el pedido» |
| Cotización vencida | «Esta cotización venció. Los precios se confirman cada 15 minutos.» | «Cotizar de nuevo» |

## Primera vez
Tras Google y términos, la persona elige plan; sin plan no hay saldo. En Inicio vacío ve una sola guía de tres pasos en filas (no tarjetas): producto, anuncio de imagen, anuncio de video, con el primero en oro y el resto en gris hasta que toque. Sin datos de ejemplo ni créditos regalados (no hay prueba gratis en la apertura). Primera acción con valor: «Crear producto», con ayuda al lado de cada campo: «Una foto clara, de frente y con buena luz sirve mejor.» Al guardar la primera foto, el botón siguiente es «Crear anuncio de imagen».

## Acciones destructivas
| Acción | Protección |
|---|---|
| Borrar producto o pieza | Sin confirmación previa; va a la papelera, aviso «Movido a la papelera. Se borra para siempre en 30 días.» + «Deshacer» (FILE-005) |
| Cancelar un trabajo | Modal con lo que se cobra y lo que se devuelve antes de confirmar (GEN-010) |
| Rehacer una toma | `CostoYAceptacion` con el costo de esa toma; no pisa las demás (VID-006) |
| Quitar a alguien del equipo | Modal: «{nombre} perderá el acceso enseguida.» + «Quitar» en peligro (AUTH-007) |
| Salir del negocio | Modal; si eres la única persona dueña: «Nombra a otra persona dueña antes de salir.» (AUTH-006) |
| Cerrar el negocio | Escribir el nombre del negocio para habilitar el botón; «Se bloquean los trabajos nuevos hoy. Tienes 30 días para arrepentirte.» (AUTH-008) |
| Apagar la generación (Operación) | Modal que dice a cuántos trabajos nuevos afecta; los que corren siguen (GEN-012) |
| Abrir el contenido de un cliente (Operación) | Motivo obligatorio, queda en registro (OBS-005) |

## Formularios
- **Cuándo se valida:** al salir del campo y al enviar; nunca mientras se escribe. Error debajo del campo, en `--error` con icono, y el foco va al primer campo con error. Un resumen arriba solo si hay más de dos.
- **Producto:** nombre («Escribe el nombre del producto.»), descripción («Cuéntanos qué es y para quién; sin esto el anuncio queda genérico.»), al menos una foto («Sube al menos una foto.»). Fotos JPG, PNG o WebP de hasta 20 MB: «Esta foto pesa más de 20 MB. Usa una más liviana.» y «Solo aceptamos JPG, PNG o WebP.» (FILE-002).
- **Invitación:** correo válido («Revisa el correo: parece incompleto.»); duplicado: «Esa persona ya está en tu equipo.»
- **Recarga:** paquetes de monto fijo que el dueño de Kads define en Operación; sin campo libre.
- **Doble envío:** el botón pasa a cargando y se deshabilita al primer toque; el servidor devuelve el mismo trabajo si llega dos veces (GEN-003). Ningún pedido que cobra se envía sin aceptar la cotización vista (GEN-001).
- **Autoguardado:** el guion guarda borrador al salir del campo, con «Guardado» discreto.

## Móvil
Se diseña primero para 360 px de ancho. Navegación inferior fija: Inicio, Crear, Mis anuncios, Saldo; «Más» abre Productos, Equipo, Cuenta y Papelera. El saldo va en la barra de arriba como cifra compacta y abre `/saldo`. `CostoYAceptacion` pasa a una barra fija sobre la navegación con la cifra y el botón. Las listas son filas de una columna con miniatura de 64 px; las tablas del dueño de Kads se vuelven filas apiladas. Subir foto ofrece cámara y galería. La revisión de imágenes se hace una toma por pantalla con deslizar o botones (los botones siempre están). En tablet y computador, menú lateral de Gala, y cotización junto al formulario, no encima. Todo objetivo táctil mide 44 px o más.

## Accesibilidad
- **Objetivo:** WCAG 2.2 AA en los dos temas; contraste en `DESIGN.md`. Aplican UI-001 a UI-004 y UI-007 (foco, error con «Reintentar», saltar al contenido, textos legibles, pestañas).
- **Flujo principal con teclado**, de punta a punta. Orden de foco: «Saltar al contenido», menú, título de la pantalla, contenido, acción principal. Al cambiar de pantalla el foco va al título (UI-003). Los modales atrapan el foco y vuelven al botón que los abrió; Escape cierra.
- **Atajos:** sin atajos de una sola tecla. En la revisión de imágenes, flechas izquierda y derecha cambian de toma, Enter aprueba. Pestañas con flechas, Inicio y Fin (UI-007).
- **Lectores de pantalla:** el costo, el saldo antes y después y la vigencia se leen como un solo grupo con título. `aria-live="polite"` para cambios de etapa y de saldo; `role="alert"` para error y sin saldo. La miniatura lleva descripción del producto y número de toma; los iconos llevan nombre legible o `aria-hidden` si el texto ya lo dice.
- **Estado nunca solo con color:** icono y texto. Movimiento reducido: sin latido ni barrido; el avance se dice con texto.
- **Verificación:** axe y recorrido con Playwright de las rutas del flujo, en claro y oscuro, en móvil y computador.

## Textos clave
| Dónde | Texto |
|---|---|
| Entrada, titular | «Anuncios de imagen y video con las fotos de tus productos.» |
| Entrada, apoyo | «Ves el costo en créditos antes de cada pedido. Nada se cobra sin tu sí.» |
| Entrada, botón | «Continuar con Google» |
| Términos | «Acepto los términos y la política de datos (versión {v}).» · botón «Aceptar y continuar» |
| Planes y recargas, pago | «Pagas en pesos, en la página segura de Wompi. Kads no guarda los datos de tu tarjeta.» |
| Plan, autorización | «Autorizo a Kads a cobrar {precio} COP cada mes a esta tarjeta hasta que cancele.» (casilla sin marcar) |
| Planes, titular | «Elige tu plan» · apoyo «Cada mes recibes créditos con tu plan. Los del plan vencen al terminar el mes; las recargas no.» |
| Costo, etiqueta | «Esto cuesta» · «{c} créditos» · «Tu saldo quedaría en {s}» · «Vale hasta las {hora}» |
| Botones de aceptar | «Aceptar y generar» (imagen) · «Aceptar y producir» (video) |
| Guion | «Edita el guion a tu gusto. Cambiarlo no gasta créditos.» |
| Revisión | «Aprobar y producir los videos» · «Rehacer esta toma» |
| Entrega | «Tu anuncio está listo» · «Descargar» · «Descargar MP4» |
| Saldo bajo | «Te quedan {n} créditos. Recarga antes de tu próximo pedido.» |
| Equipo | «Invitar» · «La invitación vence en 7 días.» |
| Cerrar negocio | «Cerrar mi negocio» · «Se borrará todo a los 30 días. Hasta entonces puedes recuperarlo.» |
| Error genérico | «Algo salió mal de nuestro lado. Código {id}. Tu saldo no cambió.» (solo si es cierto; si no, el texto específico) |
| Correo, invitación | Asunto «{nombre} te invitó a Kads Studio» · «Entra con este correo antes de 7 días.» |
| Correo, video listo | Asunto «Tu anuncio está listo» · «Ya puedes verlo y descargarlo.» |
| Correo, pago | Asunto «Recibimos tu pago» · «Tu saldo ya está al día.» |
| Correo, saldo bajo | Asunto «Te quedan pocos créditos» · «Recarga cuando quieras.» |
| Operación, motivo | «¿Por qué vas a abrir el contenido de este cliente?» (obligatorio) |

Ayuda en «Incierto» y «Falló con devolución»: «Escríbenos a {correo de soporte} con este código.» El correo es un ajuste que el usuario completa antes de abrir.

## Legibilidad para buscadores y agentes
Solo `/entrar` y `/terminos` son públicas; el resto lleva `noindex` y exige sesión. `/entrar`: título «Kads Studio · Anuncios de imagen y video para tu tienda», descripción de una línea sin cifras ni precios, un solo `h1`. `/terminos`: `h1` y encabezados en orden. Sin datos estructurados ni `llms.txt` en esta versión.

## App actual
Esta ola mejora la app del equipo sin rediseñarla (Gala no cambia). Dónde cae cada requisito de `specs/experiencia.md`:

| Requisito | Dónde se ve en la app actual | Relación con la app de clientes |
|---|---|---|
| UI-001 foco | Todo control; se prueba en Usuarios, Chat de imágenes, Nuevo anuncio y Editor con `--anillo-foco` | La app de clientes usa el mismo anillo |
| UI-002 error no es vacío | Mis anuncios, Usuarios y la cuenta: «No pudimos cargar {x}» + «Reintentar» | Es el patrón de la columna «Error» de arriba |
| UI-003 saltar y foco al título | El marco de la app: enlace «Saltar al contenido» y foco al título al navegar | Se reutiliza en el marco de clientes |
| UI-004 textos legibles | Todas las pantallas del flujo principal en claro y oscuro | Los pares de `DESIGN.md` y sus dos reglas nuevas |
| UI-005 entrada con Gala | `/entrar` de la app actual, hoy con la marca anterior | Misma base visual que `/entrar` de clientes |
| UI-006 carga ligera | Código dividido por pantalla; chat de la oficina aparte | Presupuesto de JS de `DESIGN.md` |
| UI-007 pestañas e iconos | Pestañas de sección y de Ajustes; iconos con nombre, sin emojis | Mismo componente `Pestanas` |
