# Relevo · Fase 2 · Recortar (cierra el tramo Definir)

**Proyecto:** Kads Studio · **Tipo:** saas (con IA) · **Perfil:** por definir en la fase 3 · **Fecha:** 2026-12-15

## Estado (lo escribe `masterplan.mjs relevo`; no lo edites)
- Evidencia: 7 archivo(s) en masterplan/evidencia/
- Decisiones nuevas (16):
  - D-005: APIMart reemplaza a kie.ai; ElevenLabs sigue para voz (aún sin implementar)
  - D-006: En la nube la generación va incluida en Kads; no se usa la cuenta de ChatGPT del cliente
  - D-007: Textos por el AI Gateway de Vercel (aún sin implementar)
  - D-008: Rigor alto, porque habrá cobros y datos de clientes (propuesto por Claude; el usuario puede cambiarlo)
  - D-009: El plano se versiona en git; auditoria/ y evidencia/ no, porque describen fallas
  - D-010: Kads se vende abierta: cualquiera se registra y paga solo, sin aprobación previa
  - D-011: Tipo SaaS con IA, con un espacio separado por negocio (supuesto, por confirmar)
  - D-012: Primera versión de pago: anuncios de imagen y video, versión recomendada
  - D-013: Los 3 estilos iniciales para clientes: Realista con narrador, Claymation y UGC; ya se usaron en anuncios del usuario y sus nombres no son de
  - D-014: Plan mensual con saldo incluido y recargas aparte (supuesto, por confirmar)
  - D-015: El equipo propio conserva todas las secciones; el recorte es solo para clientes
  - D-016: El espacio por negocio se diseña en la fase 3 aunque se construya después de las olas 2 y 3
  - … y 4 anteriores en decisiones.log

## Fase cerrada
Fases 0, 1 y 2. Alcance elegido por el usuario: venta abierta, con imagen y video. Hay 8 límites de alcance, los módulos de entonces y
`PLAN.md`. Los supuestos D-011, D-013 y D-014, la escala y la métrica se le mostraron y no los corrigió; no son un «sí» expreso.

## Contexto que el script no sabe
- **Hoy la nube es de un solo negocio:** un dueño (`kads_un_solo_admin`), un motor líder y datos en carpetas (`temp/`,
  `mis_archivos/`). Fuera del ingreso no se encontró código que use `req.cuenta`. Separar por negocio es lo más grande.
- **El motor usa las claves y las sesiones de Claude/Codex del usuario.** Para clientes hace falta la IA de textos por API.
- **Memoria:** un video usó 5,0 GB de pico y con 4 GB falló. Un motor de 8 GB encendido todo el mes cuesta unos 124 USD.
- **Límites del cobro:** saldo reservado antes de generar, tope por negocio y tope global. Sin eso no se abre la venta.
- El tiempo que muestra `PLAN.md` para construir es genérico: aún no hay tareas. No usarlo como promesa.

## Qué sigue
Fase 3 (diseñar), solo lo que cambia. Primer paso: decidir cómo se separa cada negocio (todo en una app con `org_id`, o
un espacio de trabajo aislado por negocio con motores que se encienden por pedido), con costo y riesgo de cada una.
Orden de construcción pedido por el usuario:
1. Pendientes antes de la nube: SEG-003, SEG-005, SEG-010, SEG-011, SEG-012 y SEG-020.
2. Ola 2: bases técnicas (BAS-001 a BAS-009). 3. Ola 3: experiencia (FE-001 a FE-010).
4. Espacios por negocio, proveedores de la nube, saldo y pagos.

Por ubicar en el plan: SEG-007, SEG-008, SEG-009 y SEG-013; el usuario no los nombró. SEG-008 (Chrome sin su protección)
conviene antes de recibir clientes.

## Qué leer primero (máx. 5)
1. `masterplan/proyecto.json` y `masterplan/PLAN.md`
2. `masterplan/auditoria/INFORME.md` y `masterplan/auditoria/procesados/` — hallazgos; solo en esta Mac, no están en git
3. `contexto/plataforma.md` — estado y decisiones de la nube
4. `deploy/VERCEL-PRO-PASO-A-PASO.md` — costos, etapas y límites medidos
5. `deploy/supabase-kads.sql` y `deploy/nube/` — cuentas y motor actuales

## Preguntas abiertas
- País y moneda del cobro — bloquea la pasarela de pago — recomendación: empezar por el país donde el usuario factura.
- Cuánto puede costar al mes la nube antes de tener ventas — bloquea el diseño de motores — recomendación: seguir con lo ya
  pagado y encender motores solo cuando haya trabajo, si la plataforma lo permite (verificar).

Reglas del usuario: conservar lo que ya funciona y preguntar antes de cambiar `CLAUDE.md` o `AGENTS.md`.

## Para seguir
Con autonomía continua (`/masterplan:seguir auto`) la sesión siguiente se lanza sola. Si no, abre una sesión nueva en esta carpeta y escribe:

```
/masterplan:seguir
```
