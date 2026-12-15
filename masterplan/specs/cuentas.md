# Spec · Cuentas y negocios

**Capacidad:** auth · **Kit:** `masterplan:kit-auth` · **Actualizado:** 2026-12-15

## Propósito
Cada cliente entra a un espacio propio. Nadie ve, ni por error, lo de otro negocio.

## Fuera de alcance
Roles intermedios entre dueño y miembro; entrar con Microsoft o con el sistema de una empresa; mover productos entre negocios; las cuentas del equipo propio, que siguen en la app actual.

## Requisitos

### AUTH-001 · Registro con Google
CUANDO una persona entra con Google por primera vez y acepta los términos, EL SISTEMA DEBE crear en una sola operación su cuenta y, si no llega con una invitación, un negocio con su membresía de dueño; si llega con invitación, solo la une a ese negocio.
Verifica: prueba que repite el primer ingreso dos veces a la vez; queda un solo negocio. Con invitación no queda ningún negocio propio.

### AUTH-002 · Aceptación de términos y datos
CUANDO una persona se registra, EL SISTEMA DEBE pedir que acepte los términos y la política de datos, y guardar versión, fecha y cuenta antes de dejarla crear contenido.
Verifica: sin aceptación, crear un producto responde 403 `TERMINOS_PENDIENTES`.

### AUTH-003 · Separación en la base de datos
EL SISTEMA DEBE impedir en la propia base que una cuenta lea, cree, cambie o borre filas de un negocio al que no pertenece.
Verifica: prueba pgTAP por tabla con persona A, persona B y sin sesión, incluida en el flujo de cada cambio.

### AUTH-004 · Separación de archivos
CUANDO alguien pide un archivo, EL SISTEMA DEBE entregarlo con un enlace temporal de máximo 10 minutos y solo si pertenece a su negocio.
Verifica: la persona B recibe 404 al pedir el archivo de A por su identificador y por su ruta.

### AUTH-005 · Invitar al equipo
CUANDO el dueño invita un correo, EL SISTEMA DEBE crear una invitación de un solo uso que vence en 7 días y que solo acepta ese correo verificado.
Verifica: invitación usada, vencida o abierta con otro correo responde 410 o 403 y no crea membresía.

### AUTH-006 · Un negocio nunca queda sin dueño
SI el último dueño intenta salir o bajarse de rol ENTONCES EL SISTEMA DEBE rechazarlo con `ULTIMO_DUENO`.
Verifica: prueba con dos salidas simultáneas.

### AUTH-007 · Quitar a alguien surte efecto enseguida
CUANDO el dueño quita a una persona, EL SISTEMA DEBE negar su siguiente petición a ese negocio aunque su sesión siga abierta.
Verifica: prueba con sesión vigente; responde 404 en la siguiente llamada.

### AUTH-008 · Cerrar la cuenta
CUANDO el dueño pide borrar el negocio, EL SISTEMA DEBE bloquear trabajos nuevos de inmediato, dar 30 días para arrepentirse y después borrar contenido y datos personales de quien no pertenezca a otro negocio, conservando solo los registros contables exigidos.
Verifica: prueba con reloj adelantado; no quedan archivos en `<org_id>/` ni nombres o correos en las tablas.

### AUTH-009 · Saber en qué negocio estoy
MIENTRAS una persona pertenece a varios negocios, EL SISTEMA DEBE mostrar el nombre del activo en la barra, dejar cambiarlo y llevarlo en la dirección de cada pantalla.
Verifica: dos pestañas con negocios distintos; cada pedido gasta el saldo del negocio que muestra su pestaña.

## Preguntas abiertas
Ninguna.
