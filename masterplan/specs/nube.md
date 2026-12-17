# Spec · Kads completa en la nube

**Capacidad:** deploy, trabajos, archivos · **Kit:** `masterplan:kit-deploy`, `masterplan:kit-trabajos` · **Actualizado:** 2026-12-15

## Propósito
Que el usuario y su equipo hagan en la nube todo lo que hoy hacen en la Mac, sin perder anuncios ni pagar dos veces.
La nube ya está construida (`vercel.json`, `api/`, `deploy/nube/`) y probada solo en simulación. Aquí va lo que falta.

## Fuera de alcance
Cobrar, abrir Kads a clientes, reescribir la app, cambiar de proveedor y todo lo que cueste más que lo ya pagado (D-045).

## Requisitos · antes de encender

### NUBE-001 · Generar con las claves de Vercel
MIENTRAS la app corre en la nube, EL SISTEMA DEBE generar imágenes, voz y video con las claves puestas en Vercel, sin necesitar un archivo `.env`; en la Mac todo sigue igual.
Verifica: el anuncio completo de `probar-nube.yml` termina en MP4 en una máquina sin `.env`; hoy esa prueba escribe uno falso. En la Mac, sin `.env`, sigue el mensaje actual.

### NUBE-002 · Ajustes dice la verdad en la nube
MIENTRAS la app corre en la nube, EL SISTEMA DEBE mostrar en Conexiones qué claves existen y que se cambian en Vercel, sin campo para escribirlas, y en Guardado la fecha del último respaldo.
Verifica: guardar una clave por la API en modo nube responde 409 y no crea `.env`; la pantalla no muestra ningún valor de clave.

### NUBE-003 · La IA de textos no recibe claves ajenas
CUANDO la app abre una sesión de Claude o Codex, EL SISTEMA DEBE pasarle solo una lista permitida de variables.
Verifica: prueba con claves marcadas de kie, ElevenLabs, Apify, Shopify y Supabase; ninguna llega al proceso de la IA.

### NUBE-004 · Encender sin descargar dos veces
CUANDO el motor arranca, EL SISTEMA DEBE bajar cada bloque del respaldo una sola vez, comprobarlo antes de reemplazar datos y anotar cuántos GB bajó y cuánto tardó.
Verifica: almacén simulado que cuenta descargas; una por bloque. Con un bloque dañado no se cambia ningún archivo.

### NUBE-005 · Un corte no hace pagar dos veces
CUANDO el motor de la nube va a hacer un pedido de pago, EL SISTEMA DEBE guardar antes en la nube la marca de ese intento, y su número en 10 segundos o menos después de recibirlo, aunque a la vez se respalde un archivo grande. Si la marca no queda guardada en 30 segundos, no pide nada.
Verifica: cerrar el motor a la fuerza con un clip en camino y un video de 500 MB subiendo; al volver retoma el pedido y el proveedor simulado cobra uno. Si al volver hay marca sin número, queda «Por revisar» y no se repite solo. En la Mac todo sigue como hoy.

### NUBE-006 · Un video a la vez y sin quedarse colgado
MIENTRAS la app corre en la nube, EL SISTEMA DEBE armar un solo video a la vez; si el navegador que lo arma se cierra, reintentar una vez y después mostrar el error.
Verifica: dos videos pedidos juntos se arman en fila; cerrar el navegador a mitad termina en menos de 5 minutos en MP4 o en error visible.

### NUBE-007 · Saber si el motor está apagado o falló
CUANDO alguien abre Kads y el motor no responde, EL SISTEMA DEBE decir si está apagado, preparándose o con una falla, y qué hacer.
Verifica: apagado en orden, arranque y cierre a la fuerza muestran tres mensajes distintos; apagado, la página no vuelve a consultar sola.

### NUBE-008 · El motor trabado se reinicia solo
SI el motor deja de atender durante 4 minutos ENTONCES EL SISTEMA DEBE reiniciarlo; esperar turno o restaurar datos no cuenta como trabado.
Verifica: motor congelado a propósito se reinicia; una restauración simulada de 20 minutos no.

### NUBE-009 · La nube se actualiza sola desde main
CUANDO se fusiona un cambio en `main`, EL SISTEMA DEBE publicar la nube sin que nadie pulse nada, y CUANDO se sube cualquier otra rama, EL SISTEMA DEBE no compilar nada. En la nube no hay botón «Actualizar» ni Deploy Hook (D-075; reemplaza a D-041).
CUANDO la versión nueva llega con generaciones en curso, EL MOTOR VIEJO DEBE seguir atendiendo hasta 59 minutos: deja leer, guardar y cancelar, rechaza solo las generaciones nuevas diciendo cuántos trabajos faltan, y la pantalla lo muestra sin tapar nada. Al terminar el último trabajo (o a los 59 minutos) cierra toda escritura, espera las que iban en camino, guarda todo y suelta el turno: nada aceptado se pierde.
Un trabajo pagado que no alcanzó a terminar (los 59 minutos, o el motor muere) NUNCA se pide dos veces: el motor nuevo lo retoma por su número o lo deja «Por revisar».
Verifica: una fusión de prueba en `main` crea un despliegue y una rama AG no; con un video en marcha, el motor viejo lo espera y el nuevo no lo vuelve a pedir; con un proveedor falso que cuenta pedidos, un corte a los 59 minutos y una muerte brusca dejan exactamente uno; Kads en la nube no muestra «Actualizar» y la Mac y las copias instaladas sí. No verificado hasta la etapa 1: que Vercel respete `git.deploymentEnabled` con nombres de rama que llevan `/` y que apague el motor con SIGTERM esperando su hora; hasta entonces el panel sigue en «Don't build anything» (D-073) y la etapa 1 se publica a mano.

### NUBE-010 · Una copia fuera de Supabase
CUANDO el dueño corre el comando de copia, EL SISTEMA DEBE bajar a un disco el último respaldo, comprobar que abre y anotar la fecha; con más de 7 días sin copia, avisar en Inicio.
Verifica: restaurar esa copia en una carpeta vacía sin internet; los archivos coinciden uno a uno.

## Requisitos · al encender y abrir por etapas

### NUBE-011 · Pasar los datos de la Mac
CUANDO el dueño importa su carpeta, EL SISTEMA DEBE subir productos, biblioteca, anuncios y terminados, comparar cantidad y tamaño, y no pisar datos que ya estén en la nube.
Verifica: importación real con recuento igual en los dos lados; repetirla sin `--reemplazar` se rechaza.

### NUBE-012 · Cada sección aparece cuando llega su etapa
MIENTRAS no llegue su etapa, EL SISTEMA DEBE ocultar la sección en la nube y negarla a todos, también al dueño. La etapa abierta se pone en Vercel con `KADS_ETAPA`; sin valor, solo la 1. Después, el dueño marca a quién se la abre.
Verifica: por cada etapa, el menú y la API muestran solo lo abierto; un enlace a una sección cerrada responde 403 y su texto. En la Mac se ve todo, como hoy.

| Etapa | Secciones que se abren |
|---|---|
| 1. Encender y entrar | Inicio, Productos, Biblioteca, Carpetas, Saldo, Aprendizajes; Ajustes y Usuarios para el dueño |
| 2. Anuncio de imagen | Anuncios de imagen |
| 3. Landing | Landings, sin publicar en Shopify |
| 4. Video | Nuevo anuncio, Anuncios, Producción, Entrega, Editor, Progreso |
| 5. Las demás | Investigación, Embudo, Shopify, Chat de imágenes, Inspiración, S.E.P, Oficina, Sketch, Clonar video y el conector de Claude |

«Cambiar producto» abre con Video y la Fábrica en la 5. En la etapa 2, crear un anuncio «De un video» espera al video, y «Desde la investigación» usa las que vinieron de la Mac.

El embudo va en la 5: usa las fotos de una landing, pero es otra sección, con su propio generador de imágenes de pago.

### NUBE-013 · Avisar si el motor quedó encendido sin uso
CUANDO el motor lleva 2 horas sin generaciones ni cambios, EL SISTEMA DEBE avisar al dueño en pantalla y por su Gmail, si está configurado, que sigue gastando horas incluidas; una vez por rato sin uso.
Verifica: con reloj simulado sale un aviso a las 2 horas y otro solo después de volver a usarse; sin Gmail, solo en pantalla.

### NUBE-014 · La IA de textos es solo del dueño en la nube
MIENTRAS la IA de textos use la sesión personal del dueño, EL SISTEMA DEBE negar en la nube a las demás personas las secciones que la usan, aunque estén marcadas.
Verifica: un empleado con Nuevo anuncio marcado recibe 403 en la nube y entra en la Mac; Usuarios muestra esas secciones como «Solo tú».

### NUBE-015 · Saber cuánto pesa lo que se descarga al encender
CUANDO los datos activos pasan de 700 MB, EL SISTEMA DEBE avisar al dueño en Inicio con el tamaño; es un aviso, no un bloqueo (Supabase gratis guarda 1 GB; D-072).
Verifica: con 710 MB simulados aparece y con 690 MB no. La etapa 4 anota cuánto tarda en encender; si pasa de 10 minutos, se corrige antes de seguir.

### NUBE-016 · Nunca gastar más de lo ya pagado
CUANDO el uso de Kads en Vercel llega a su tope del mes, EL SISTEMA DEBE quedar pausado por Vercel antes de agotar los 20 USD incluidos, que son de toda la cuenta. El tope es 18 USD menos lo que gastan al mes los otros proyectos; si queda por debajo de 10, no se enciende y se avisa; en Supabase, Kads usa un solo proyecto en una organización gratis aparte, que al pasarse limita y no cobra (D-071, D-072).
Verifica: captura del tope de Vercel y del plan Free de Supabase antes del primer encendido; consulta semanal del uso en la etapa abierta. Ningún archivo del repositorio pide más de 8 GB, otra región, complementos ni servicios nuevos.

### NUBE-017 · Conectar Claude y ChatGPT en la nube
CUANDO el dueño inicia sesión en Claude o en ChatGPT desde la nube, EL SISTEMA DEBE mostrarle el enlace oficial y usar un código (el de ChatGPT se escribe en su página; el de Claude se pega en Kads), sin guardarlo ni escribirlo en la consola y sin darlo a quien no administra. Codex es el que trae la imagen: no se instala otro. Al encender no se vuelve a armar la interfaz.
Verifica: `probar-cuentas-nube.mjs` con programas de mentira; en la etapa 2, con las cuentas reales y tras apagar y encender.

## Preguntas abiertas
Ninguna.
