# Spec · Operación

**Capacidad:** observabilidad · **Kit:** `masterplan:kit-observabilidad` · **Actualizado:** 2026-12-15

## Propósito
Que el dueño sepa cuánto gana, cuánto gasta y qué falló, sin entrar a mirar el contenido de los clientes.

## Fuera de alcance
Contabilidad, facturación legal y soporte por chat dentro de la app.

## Requisitos

### OBS-001 · Panel del dueño
CUANDO el dueño de Kads abre Operación, EL SISTEMA DEBE mostrar clientes activos, ingresos, costo real de proveedores y margen por día y por estilo.
Verifica: datos de prueba con totales conocidos; una cuenta de cliente recibe 404 en esa ruta; sin segundo paso de verificación, el dueño tampoco entra.

### OBS-002 · Costo real contra lo cobrado
CUANDO termina un trabajo, EL SISTEMA DEBE guardar lo que cobró el proveedor, la máquina y la IA de textos, y avisar si el costo supera el 80 % de lo cobrado.
Verifica: prueba con un trabajo caro simulado.

### OBS-003 · Errores con identificador
SI algo falla ENTONCES EL SISTEMA DEBE registrar el error con su identificador y mostrar ese mismo identificador a la persona, sin claves, fotos ni textos del cliente.
Verifica: prueba que provoca un fallo con datos marcados; el registro no los contiene.

### OBS-004 · Avisos
SI el sistema deja de responder, la cola lleva más de 15 minutos quieta, falla más del 20 % de los trabajos en una hora o el gasto diario pasa del 80 % del tope ENTONCES EL SISTEMA DEBE avisar al dueño por correo en menos de 5 minutos. Una revisión externa de Sentry vigila que el sistema responda, para que el aviso no dependa de lo que se cayó.
Verifica: prueba que provoca cada caso.

### OBS-005 · Entrar a ayudar deja huella
CUANDO el dueño de Kads abre el contenido de un cliente para ayudarlo, EL SISTEMA DEBE exigir un motivo y guardarlo con fecha en un registro que no se puede editar.
Verifica: sin motivo responde 422; con motivo queda el registro.

### OBS-006 · Restauración probada
EL SISTEMA DEBE tener una restauración de prueba de base y archivos hecha en los 30 días anteriores a abrir la venta, y repetirla cada trimestre.
Verifica: `docs/restauracion.md` con fecha, tiempo que tomó y conteos iguales.

### OBS-007 · Cuadre diario
EL SISTEMA DEBE consultar cada día en Wompi los pagos del día anterior y compararlos con los movimientos de saldo, y avisar de cualquier diferencia.
Verifica: prueba con un pago sin movimiento y un movimiento sin pago.

### OBS-008 · Correos una sola vez
CUANDO hay que avisar por correo, EL SISTEMA DEBE enviarlo una sola vez por hecho y reintentar si el servicio de correo falla, sin frenar el trabajo.
Verifica: dos ejecuciones a la vez con el correo caído; al volver llega uno.

## Preguntas abiertas
Ninguna.
