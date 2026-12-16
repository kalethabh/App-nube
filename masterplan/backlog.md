# Fase futura

## Necesita gastar más que lo ya pagado
No se diseña ni se investiga hasta que el usuario lo pida (D-045).

| Qué | Qué permitiría |
|---|---|
| Motor siempre encendido | Kads abierta todo el día; el cálculo del 2026-12-15 fue de 156 a 182 USD al mes en total |
| Clave de pago por uso para textos, o AI Gateway (D-007) | Que el equipo escriba guiones y haga imágenes en la nube |
| Cambiar kie.ai por APIMart (D-005) | Un solo proveedor de imagen, video y música |
| Más de 3 personas haciendo videos | Necesita la licencia de pago de Remotion |
| Más de una máquina a la vez | Armar varios videos en paralelo |
| Servidor alquilado de respaldo (Contabo) | Otra salida si Vercel falla |
| Cobros y clientes | Vender Kads. Lo ya escrito está en el commit `13563f12` |

## No cuesta más, pero no hace falta ahora

| Qué | Por qué espera |
|---|---|
| Bajar el motor a 4 GB | **Duplicaría las horas incluidas, a unas 180 o 200 al mes.** El video no pasó con 4 GB; primero hay que arreglar el armado y repetir la prueba. Imagen y landing sí caben (una landing usó 0,8 GB). Conviene verlo al terminar la etapa 4 |
| Encender y apagar el motor desde Kads | Vercel tiene una API, pero exige guardar una llave con mucho poder sobre la cuenta |
| Biblioteca sincronizada con IA-VID-AUTOMATIC desde la nube | Necesita guardar una llave de GitHub en el motor |

## Detalles menores de las revisiones

| Dónde | Qué | Severidad |
|---|---|---|
| `productos.js`, `bajarPagina` | Muestra el mensaje técnico de Node cuando una página no responde | baja |
| `clonar.js` | Tiendas que solo aceptan un navegador real ya no se clonan; se reconsidera con el proxy de T13 | baja |
| `aislada.js` | Rutas largas en Windows, cerca de 200 caracteres; probar allí | baja |
| `probar-oficina.mjs` | Consulta páginas de estado y saldos reales; conviene simularlos | baja |
| `material-esperado.json` | Faltan las entradas de investigación; `probar-codex --unidad` marca 1 falla desde antes | baja |
| «Cambiar solo el audio: cantado» | La prueba grande no pudo recortar la canción en esta Mac; el código es el publicado. Pista: el ffmpeg de Remotion no encuentra sus librerías si se lanza fuera de su carpeta (igual que `probar-voces-hosts`). Revisar antes de la etapa de video | media |
| Comandos que lanza Claude en modo prueba | No heredan la protección de modo prueba, como antes; hoy los contiene la lista de comandos permitidos | media |
| `aislada.js` | Fijar la IA elegida al empezar, por si cambia de ChatGPT a Claude justo en ese instante | baja |
| `probar-inspiracion.mjs` | Falla en «Desde Chrome» desde antes de la ola 1; revisar antes de la etapa 5 | media |
| Cuentas locales | Al pedir código o registrarse, dar la misma respuesta exista o no el correo; y un tope total de envíos en un servidor sin dirección real | baja |
| Registro | Mostrar «Demasiados intentos» si Supabase frena, igual que al entrar | baja |
| Capturas de landings | Tomarlas con el navegador protegido en vez del de Remotion, para cumplir PRE-009 también ahí y recuperarlas en la nube | media |
| Lanzador de IA | Segundo candado: que el propio lanzador rechace en la nube las sesiones que no pidió el dueño; la prueba de rutas no ve nombres calculados | media |
| Marca de pago | Pasar la huella también en `cambiar-producto.js`, `editar-imagen.js` (antes de la etapa 4) y en el mockup de investigación (antes de la 5) | alta |
| Botones con IA | En la nube, esconder a quien no es dueño los botones de `RUTAS_CON_IA_DE_TEXTOS`; hoy el servidor los niega con su texto | media |
| Texto de error de kie | Sin clave o con un pedido que no se puede armar dice «Se perdió la respuesta»; decir que falta la clave y que nada se pidió | media |
| Espera del respaldo | Con el respaldo caído, cada pieza reintenta hasta 30 s por intento; cortar al primer aviso (no cobra, solo tarda) | baja |
| Trabajo que frena la app | `oficina-chat.js:127`, `ganchos.js:90`, `clonar.js:121` y `material-propio.js:64` y `:75` trabajan sin dejar responder a la app; pasarlos a procesos aparte o con tope de 1 minuto antes de la etapa 4 | media |
| Estado tras apagar | Si el guardado final falla, la página dice «apagado» y no «falla»; `kads_motor_soltar` debería recibir el resultado | baja |
| «Por revisar» en otras pantallas | Poner la misma guarda en `editar-ia.js` y `chat-imagenes.js`, y permitir recuperar por número una imagen que se estaba rehaciendo | media |
| Editor al importar | Pedir una pieza (`rutas/editor.js:1459`) libera todo el anuncio y su cola vieja; preguntar antes, en la etapa 4. Telegram: volver a activarlo en la nube, en la etapa 5 | media |
| Guía técnica vieja | `deploy/VERCEL-SUPABASE.md` aún habla de «modo pruebas» y de 730 horas; ponerla de acuerdo con la guía paso a paso | baja |
| Google Flow en la nube | Comprobar si Gemini (Google Flow) abre en el motor; si no, ocultar esa opción en la nube antes de la etapa 2 | media |
| Botón en el editor de imágenes | `imagenes-editor/index.jsx`: cuando un cambio queda «Por revisar», ofrecer pedirlo otra vez con su costo; hoy solo importa si vuelve el camino de kie | baja |
| Marcas del editor sin limpiar | `imagen-ads/editor/marcas/`: borrar las abandonadas con la misma regla de limpieza de `temp` | baja |
| Lote terminado con pedido pendiente | «Continuar» no lo retoma si vino de la Mac: hace falta «Regenerar»; que la pantalla del lote lo ofrezca, antes de la etapa 2 | media |
| Video propio importado | Falta el botón «Continuar» en la pantalla (la ruta ya existe), antes de la etapa 4 | media |
| Restaurar a mano | `restaurar-copia` y `exportar-nube` dejan las sesiones de IA abiertas en la carpeta: que el mensaje final pida borrarla, y que `exportar-nube` explique `KADS_HOME` | media |
| ffmpeg de Remotion en la Mac | `miniaturas.js` y `voces-hosts.js` lo lanzan fuera de su carpeta y no encuentra sus librerías: faltan miniaturas de video. Comprobar en la app instalada y lanzarlo desde su carpeta | media |
| Rechazo al actualizar | `motor.mjs`, `respuestaDeRechazo`: pasar las cookies renovadas al 409 para no cerrar la sesión, y no frenar a los demás pedidos mientras consulta | media |
| Ventana de actualización | `Actualizaciones.jsx`: no se puede cerrar mientras Vercel construye, hasta 20 minutos | baja |
| Cambiar producto y Sketch al apagar | Corren como procesos aparte y `matar()` no los cierra; antes de las etapas 4 y 5 | media |
| Espera al entregar | `deploy/nube/puerta.mjs`, `soltarEntrega`: hace dos o tres llamadas a Supabase antes de cerrar la respuesta; si Supabase se cuelga, la respuesta espera | baja |
| Entregas de más de 50 MB | El motor responde 413 y no las parte: resolver antes de la etapa 4 (videos), junto con el plan de Supabase | media |
| Conector y Chrome con cuerpos grandes | Al no llevar cuenta, les aplicaría el tope de 16 KB: decidirlo antes de la etapa 5 | media |
| El 413 a veces se pierde | `deploy/nube/puerta.mjs`, `cuerpoSinCuenta`: con cuerpos de 1 MB el cliente puede ver un corte en vez del mensaje. No encola nada; comprobar en el navegador en la etapa 1 | baja |
| Afinar el límite de la puerta: tamaño total del sobre | `deploy/nube/puerta.mjs`: contar también las cabeceras. Mirar el uso de Supabase cada semana desde la etapa 1 | baja |
| Afinar el límite de la puerta: agrupar direcciones | `deploy/nube/puerta.mjs`: usar `bloqueDeDireccion`, como ya hace la app | baja |
| Administrar usuarios en el celular se sale 16 px | `probar-acceso.mjs`, «sin desborde de la página» (406 de 390 px). Ya pasaba antes de T54. Lo toma `diseno` | baja |
| `produccion/pruebas/probar-imagen-ads.js` desactualizada | 23 de 173 comprobaciones fallan, las mismas con el código de `main`: compara los prompts con un texto anterior y espera código 2 en una orden inválida. Solo se ve en una copia con `app/muestras/`. Lo toma `imagenes` | media |
| `probar-todo.mjs`: dos notas viejas | `probar-conector.mjs` y `probar-imagen-ads.mjs` ya pasan: actualizar sus filas de CONOCIDAS | baja |
| Avisos graves de dependencias de Remotion | 1 crítico (solo Windows) y 9 altos. Es T41, en la ola 15: conviene adelantarla a antes de la etapa 4 (videos) | media |
