# Spec · Saldo y pagos

**Capacidad:** pagos · **Kit:** `masterplan:kit-pagos` · **Actualizado:** 2026-12-15

## Propósito
Que el cliente pague solo, sepa cuánto tiene y nunca pague algo que no recibió.

## Fuera de alcance
Facturación electrónica e impuestos (los define el usuario con su contador), cupones, referidos, pagos a terceros y saldo gratis automático.

## Requisitos

### PAY-001 · Comprar un plan
CUANDO el dueño del negocio elige un plan, EL SISTEMA DEBE crear el cobro con el precio y la moneda guardados en el servidor y llevarlo a la página segura de la pasarela.
Verifica: enviar otro monto desde el navegador no cambia el cobro; un miembro sin permiso recibe 403.

### PAY-002 · Solo un aviso firmado activa
CUANDO llega un aviso de la pasarela, EL SISTEMA DEBE comprobar su firma sobre el contenido original antes de leerlo, y solo entonces activar el plan o abonar saldo.
Verifica: aviso sin firma o alterado responde 401 y no cambia nada; volver de la pasarela sin aviso muestra «Estamos confirmando tu pago».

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
CUANDO termina el periodo, EL SISTEMA DEBE cobrar el siguiente una sola vez; si falla, reintentar a los 2 y 5 días, avisar y luego pausar el plan sin borrar nada.
Verifica: prueba con reloj adelantado y la tarea ejecutada dos veces; un solo cobro por periodo.

### PAY-008 · Cancelar sin pedir ayuda
CUANDO el dueño del negocio cancela, EL SISTEMA DEBE parar la renovación, conservar el plan hasta el fin del periodo y confirmarlo por correo.
Verifica: después de cancelar no hay cobro al cumplirse el periodo.

### PAY-009 · Devolver dinero
CUANDO el dueño de Kads devuelve un pago, EL SISTEMA DEBE hacerlo por la pasarela, retirar los créditos no usados y guardar quién y por qué.
Verifica: devolver más de lo pagado, o dos veces, se rechaza.

### PAY-010 · Contracargo
SI la pasarela avisa de un pago reclamado ENTONCES EL SISTEMA DEBE pausar trabajos nuevos del negocio y avisar al dueño de Kads, sin borrar contenido.
Verifica: prueba con aviso simulado.

### PAY-011 · Precio de cada pieza
EL SISTEMA DEBE tomar los precios en créditos de una tarifa con versión y fecha, y guardar en cada cotización la versión usada.
Verifica: cambiar la tarifa no cambia una cotización ya aceptada.

## Preguntas abiertas
[ABIERTA: ¿en qué país y con qué persona o empresa se factura, y en qué moneda? — bloquea PAY-001]
