# Relevo · Fase 4 · Puertas

**Proyecto:** Kads Studio · **Fecha:** 2026-12-15 · Reemplaza a `03-disenar.md`, que describe el alcance anterior.

## Dónde va
El usuario cambió el alcance (D-035): solo la herramienta en la nube, sin cobros ni clientes. Documentos reescritos, dos vueltas
de revisión hechas, `validar` sin hallazgos. **Falta su «sí» al diseño.** No empezar la fase 5 ni tocar código antes.

## Lo que hay que saber
- La nube ya está construida; el plano la corrige y la enciende. No hay app nueva.
- Sin NUBE-001 no se genera nada en la nube: el motor exige `.env` y allí no existe. Las pruebas no lo notan porque crean uno falso.
- Mientras no haya clave de pago por uso, la IA de textos en la nube es solo del dueño (D-042).
- El diseño con clientes y cobros está en el commit `13563f12`.

## Al recibir el «sí»
1. Anotarlo en `decisiones.log`, poner `aprobaciones.diseno` y correr `masterplan.mjs fase 5`.
2. Planear los 4 pasos de `arquitectura.md` › Orden de construcción.

## Qué leer primero
`masterplan/arquitectura.md`, `masterplan/specs/`, `contexto/plataforma.md` y `deploy/VERCEL-PRO-PASO-A-PASO.md`.

## Sin verificar
Tiempo real de encendido, minutos de construcción por actualización, si el enlace de despliegue funciona con los automáticos
apagados, si la máquina de Vercel admite Chrome con su protección, y cuántas personas hacen videos (licencia de Remotion).
