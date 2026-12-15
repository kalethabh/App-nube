# Spec · Generación

**Capacidad:** trabajos, ia-media · **Kit:** `masterplan:kit-trabajos`, `masterplan:kit-ia-media` · **Actualizado:** 2026-12-15

## Propósito
Correr cada trabajo en su propia máquina temporal, sin mezclar negocios, sin cobrar dos veces y sin gastar más de lo aceptado.

## Fuera de alcance
Trabajos de las secciones que los clientes no reciben en la primera versión; el motor del equipo propio, que sigue igual.

## Requisitos

### GEN-001 · Cotizar antes
CUANDO una persona pide generar, EL SISTEMA DEBE mostrar el precio final en créditos, calculado en el servidor, y no iniciar nada hasta que acepte esa cotización.
Verifica: sin cotización, vencida (15 minutos) o de otro negocio responde 409 o 404 y no crea trabajo.

### GEN-002 · Reservar y crear juntos
CUANDO la persona acepta, EL SISTEMA DEBE reservar los créditos y crear el trabajo en la misma operación.
Verifica: 20 aceptaciones a la vez con saldo para una crean un solo trabajo.

### GEN-003 · Doble clic, un solo trabajo
SI llega dos veces la misma aceptación ENTONCES EL SISTEMA DEBE devolver el mismo trabajo.
Verifica: prueba con la misma clave de idempotencia, en paralelo.

### GEN-004 · Máquina propia y vacía
CUANDO empieza un trabajo, EL SISTEMA DEBE abrir una máquina nueva que reciba solo los archivos de ese trabajo, y borrarla al terminar.
Verifica: dos trabajos de negocios distintos a la vez; dentro de cada máquina no existe ningún archivo ni identificador del otro.

### GEN-005 · La máquina no conoce las claves
EL SISTEMA DEBE correr los trabajos sin claves de proveedores, de la base ni de pagos dentro de la máquina, con salida a internet solo a direcciones permitidas.
Verifica: prueba que lista variables y archivos de la máquina y busca claves marcadas; y que una conexión a un sitio no permitido falla.

### GEN-006 · Tope de gasto por trabajo
CUANDO la máquina pide algo que cobra, EL SISTEMA DEBE pasarlo por la puerta de proveedores, que lo rechaza si supera el presupuesto interno del trabajo: el 70 % de lo reservado.
Verifica: un trabajo alterado que pide 10 veces más recibe `PRESUPUESTO_AGOTADO` y el proveedor simulado registra 0 pedidos extra.

### GEN-007 · No pagar dos veces al proveedor
SI se corta la conexión después de enviar un pedido que cobra ENTONCES EL SISTEMA DEBE buscar ese pedido antes de repetirlo; si no puede saber qué pasó, marcarlo `incierto` y no repetirlo solo.
Verifica: prueba que corta la conexión en cada punto; el proveedor simulado cobra una vez; un pedido incierto por 24 horas devuelve sus créditos y avisa al dueño de Kads.

### GEN-008 · Retomar tras una caída
SI la máquina deja de dar señales durante 3 minutos ENTONCES EL SISTEMA DEBE abrir otra y seguir desde lo ya guardado, hasta 2 veces.
Verifica: prueba que mata la máquina con 4 de 6 clips listos; solo se piden los 2 que faltan. Segundo caso: muere con un clip en camino; la máquina nueva encuentra ese pedido y el proveedor simulado cobra 6.

### GEN-009 · Cobrar lo entregado
CUANDO termina un trabajo, EL SISTEMA DEBE cobrar la reserva si entregó, o devolverla completa si falló por causa de Kads o del proveedor. «Intentar de nuevo» reutiliza las piezas listas, hasta 3 veces por trabajo.
Verifica: para todo trabajo terminado, reserva = cobro + devolución.

### GEN-010 · Cancelar
CUANDO la persona cancela, EL SISTEMA DEBE dejar de pedir cosas nuevas, cobrar solo las partes ya pagadas al proveedor y devolver el resto.
Verifica: cancelar con 3 de 6 clips pedidos cobra 3 partes.

### GEN-011 · Turnos justos
MIENTRAS haya más trabajos que máquinas disponibles, EL SISTEMA DEBE repartir por negocio, con máximo 2 trabajos de video a la vez por negocio y un tope total ajustable por el dueño.
Verifica: un negocio con 50 pedidos no deja esperando más de un turno a otro con 1.

### GEN-012 · Interruptor general
CUANDO el dueño apaga la generación o se llega al tope diario total, EL SISTEMA DEBE dejar de iniciar trabajos en menos de 1 minuto, sin cortar los que ya corren, y avisar en pantalla.
Verifica: prueba con tope de 1 USD.

### GEN-013 · Contenido no permitido
CUANDO el texto o la foto piden algo prohibido por los términos, EL SISTEMA DEBE rechazarlo antes de reservar créditos y decir la razón. Lo revisa un modelo barato (`claude-haiku-5.5`) contra la lista de los términos: las fotos al subirlas y los textos al cotizar; si no responde, no cotiza.
Verifica: lista de 20 casos de prueba, con cero pedidos al proveedor.

### GEN-014 · Avance real
MIENTRAS un trabajo corre, EL SISTEMA DEBE mostrar la etapa y cuántas piezas lleva, con un retraso máximo de 10 segundos, y seguir aunque la persona cierre la página.
Verifica: prueba de punta a punta que cierra y reabre el navegador.

### GEN-015 · Rechazo del proveedor a mitad
SI el proveedor rechaza el contenido de una toma ENTONCES EL SISTEMA DEBE guardar las demás, cerrar la máquina y pedir a la persona que cambie esa toma, hasta 2 veces sin costo, o que cancele según GEN-010.
Verifica: rechazo en el clip 9 de 10; tras cambiarlo se piden 2 clips, no 10.

## Preguntas abiertas
Ninguna.
