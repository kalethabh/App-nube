# Relevo · Fase 3 · Diseñar

**Proyecto:** Kads Studio · **Tipo:** saas · **Perfil:** react-vite-supabase-vercel · **Fecha:** 2026-12-15

## Estado (lo escribe `masterplan.mjs relevo`; no lo edites)
- Evidencia: 7 archivo(s) en masterplan/evidencia/
- Decisiones nuevas (15):
  - D-020: ADR-003: la fila de trabajos vive en Postgres; no se usan Vercel Queues ni Daemons, en beta
  - D-021: ADR-004: proyecto de Supabase aparte para clientes; crearlo y pagarlo requiere el sí del usuario
  - D-022: ADR-005: cobro detrás de un adaptador; Paddle, Lemon Squeezy y Stripe desde Colombia no sirven; pasarela abierta hasta saber quién factura
  - D-023: ADR-006: APIMart se mantiene (D-005) con permiso por escrito, medición y segundo proveedor antes de vender
  - D-024: ADR-007: textos de clientes por AI Gateway, nunca con sesiones personales
  - D-025: Dos roles por negocio: dueño (paga, invita, cierra) y miembro (crea y gasta saldo)
  - D-026: 1 crédito = 0,01 USD de venta; el saldo del plan vence con el mes, las recargas no mientras la cuenta esté activa; paquetes de monto fijo; s
  - D-027: El guion se cotiza aparte; editarlo a mano es gratis
  - D-028: 7 días para aprobar imágenes; un pedido incierto se devuelve a las 24 horas; papelera y cierre de cuenta de 30 días
  - D-029: Respaldo diario de la base, libro de saldo cada hora y copia nocturna de archivos en R2; recuperación minuto a minuto al llegar a 20 cliente
  - D-030: SEG-009 y SEG-013 con las bases, SEG-007 al tocar la publicación, SEG-008 antes del primer cliente
  - D-031: Sin Docker en la Mac: las pruebas de base corren en GitHub Actions y las tareas de base van una por una
  - … y 3 anteriores en decisiones.log

## Fase cerrada
Los 7 documentos de diseño y los requisitos están escritos. Al cerrar la fase 3, `validar` dio 0 bloqueos con una pregunta abierta. Solo documentos: no cambió la app.

## Contexto que el script no sabe
- Separación elegida: datos comunes con la base cuidando quién ve qué, y una máquina nueva por cada anuncio. 100 clientes: unos 153 USD al mes de máquinas, frente a 248 (app única) o 416 (copia por negocio, por pedido).
- El costo grande no son las máquinas sino los proveedores: 15 a 26 USD por cliente al mes con 8 videos y 40 imágenes. Es cálculo, no medición.
- El «sí» expreso a la separación y a los supuestos (D-013, D-014, D-017 a D-031) se pide en la fase 4.
- Sin verificar: reglas de salida de Sandbox en el plan Pro, tokens por guion, precio de APIMart para cuenta nueva, si ElevenLabs exige Scale y cuántas personas cuentan para Remotion.
- Esta Mac no tiene Docker: las pruebas de base correrán en GitHub Actions.

## Qué sigue
Fase 4: primero la pregunta de facturación. Con la respuesta, elegir la pasarela (volver a verificar precios) y cerrar ADR-005 y PAY-001. Después, crítico y revisor del plano en paralelo, y el «sí» del usuario.

## Qué leer primero (máx. 5)
1. `masterplan/proyecto.json`
2. `masterplan/arquitectura.md`: decisiones, costos, riesgos y orden
3. `masterplan/datos.md` y `masterplan/seguridad.md`: quién ve y cambia qué
4. `masterplan/specs/saldo.md`: lo que bloquea la pregunta

## Preguntas abiertas
- ¿En qué país y con qué persona o empresa se factura, y en qué moneda? Bloquea la pasarela, PAY-001 y el plazo contable. Recomendación: Wompi si es Colombia; Stripe si hay empresa en Estados Unidos o México.

## Para seguir
```
/masterplan:seguir
```
