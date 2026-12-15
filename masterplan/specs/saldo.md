# Spec · Saldo y pagos

**Capacidad:** pagos · **Kit:** `masterplan:kit-pagos` · **Actualizado:** 2026-12-15

## Propósito
Que el cliente pague solo, sepa cuánto tiene y nunca pague algo que no recibió.

## Fuera de alcance
Facturación electrónica e impuestos (los define el usuario con su contador), cupones, referidos, pagos a terceros y saldo gratis automático.

## Requisitos

### PAY-001 · Comprar un plan
CUANDO el dueño del negocio elige un plan, EL SISTEMA DEBE crear el cobro con el precio y la moneda guardados en el servidor y pedir los datos de pago solo en la página segura de Wompi, con la firma de integridad calculada en el servidor.
Verifica: enviar otro monto desde el navegador no cambia el cobro; un miembro sin permiso recibe 403.

### PAY-002 · Solo un aviso firmado activa
CUANDO llega un aviso de la pasarela, EL SISTEMA DEBE comprobar su firma, consultar el pago en Wompi y abonar solo si está aprobado y coinciden referencia, monto y moneda.
Verifica: aviso sin firma o alterado responde 401 y no cambia nada; un aviso bien firmado con un campo no cubierto alterado tampoco cambia el abono; si nunca llega el aviso, la revisión propia confirma el pago en menos de 15 minutos; volver de la pasarela sin aviso muestra «Estamos confirmando tu pago».

### PAY-003 · El mismo pago abona una vez
SI un aviso llega repetido o en desorden ENTONCES EL SISTEMA DEBE abonar una sola vez y no devolver el estado a uno anterior.
Verifica: 10 copias a la vez del mismo aviso; un solo abono.

### PAY-004 · El saldo es la suma de movimientos
EL SISTEMA DEBE calcular el saldo desde un libro de movimientos que no se edita ni se borra.
Verifica: cambiar o borrar un movimiento falla incluso para el servidor; una corrección es un movimiento nuevo con motivo.

### PAY-005 · El saldo nunca queda negativo
SI el saldo disponible no alcanza ENTONCES EL SISTEMA DEBE rechazar la reserva con `SALDO_INSUFICIENTE` y ofrecer recargar.
Verifica: 20 reservas a la vez con saldo para 3; se aceptan 3.

### PAY-006 · Saldo del plan y recargas
CUANDO se gasta, EL SISTEMA DEBE usar primero el saldo del plan, que vence al terminar el periodo, y después las recargas, que no vencen mientras la cuenta esté activa.
Verifica: prueba con reloj adelantado; una reserva abierta al cambiar de periodo se respeta, y lo devuelto del plan vencido se puede usar 7 días más.

### PAY-007 · Cobro mensual
CUANDO termina el periodo, EL SISTEMA DEBE cobrar el siguiente una sola vez a la tarjeta guardada, con la autorización que la persona dio al comprar; si falla, reintentar a los 2 y 5 días, avisar y luego pausar el plan sin borrar nada.
Verifica: prueba con reloj adelantado y la tarea ejecutada dos veces; un solo cobro por periodo.

### PAY-008 · Cancelar sin pedir ayuda
CUANDO el dueño del negocio cancela, EL SISTEMA DEBE parar la renovación, conservar el plan hasta el fin del periodo y confirmarlo por correo.
Verifica: después de cancelar no hay cobro al cumplirse el periodo.

### PAY-009 · Devolver dinero
CUANDO el dueño de Kads devuelve un pago, EL SISTEMA DEBE anularlo en Wompi si es con tarjeta y Wompi lo permite, o registrar la transferencia hecha por fuera con su comprobante, y en los dos casos retirar los créditos no usados y guardar quién y por qué.
Verifica: devolver más de lo pagado, o dos veces, se rechaza.

### PAY-010 · Contracargo
CUANDO el dueño de Kads marca un pago como reclamado, EL SISTEMA DEBE pausar trabajos nuevos del negocio sin borrar contenido y reanudarlos si el reclamo se gana.
Verifica: marcar y resolver en Operación; no se encontró un aviso automático de Wompi.

### PAY-011 · Precio de cada pieza
EL SISTEMA DEBE tomar los precios en créditos de una tarifa con versión y fecha, y guardar en cada cotización la versión usada. Cada tarifa guarda la tasa de dólar con que se calculó.
Verifica: cambiar la tarifa no cambia una cotización ya aceptada; una tasa 6 % distinta deja un aviso en Operación.

### PAY-012 · Autorizar y guardar la tarjeta
CUANDO alguien compra un plan, EL SISTEMA DEBE mostrar los dos contratos de Wompi y la autorización de cobro mensual sin marcar, guardar fecha, versión, monto y persona, y recibir de Wompi solo un código, nunca los datos de la tarjeta.
Verifica: sin una de las aceptaciones no se crea el cobro; ningún número de tarjeta simulado aparece en registros ni en la base.

### PAY-013 · Cambiar la tarjeta
CUANDO el dueño del negocio cambia la tarjeta, EL SISTEMA DEBE usarla desde ese momento y, si hay un cobro vencido, intentarlo enseguida.
Verifica: plan pausado, tarjeta nueva válida; un cobro y plan activo.

### PAY-014 · Cambiar de plan
CUANDO el dueño del negocio cambia de plan, EL SISTEMA DEBE aplicarlo al empezar el siguiente periodo, con nueva autorización si sube el precio; si necesita saldo antes, recarga.
Verifica: el cambio a mitad de mes no cobra ni toca el saldo; al renovar cobra el plan nuevo una vez.

### PAY-015 · Plan pausado
MIENTRAS el plan está pausado por falta de pago, EL SISTEMA DEBE dejar ver y descargar todo y gastar recargas, y mostrar cómo reactivarlo.
Verifica: con plan pausado y 500 créditos de recarga se puede pedir un anuncio.

## Preguntas abiertas
Ninguna que bloquee el diseño. Antes de abrir: persona o empresa, IVA y factura electrónica con el contador, y aprobación de la cuenta en Wompi.
