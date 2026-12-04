---
name: fallas-contrato-sep-fabrica
description: Al revisar la Fábrica contra resumenParaFabrica del S.E.P, traer la rama de AG-sep y comparar parámetros; el avatar de siempre salía como "público nuevo"
metadata:
  type: feedback
---

Cuando un agente integra con el contrato de otro (Fábrica ↔ S.E.P), sus simulados propios pasan aunque falten parámetros.
Trae la rama del otro (`git fetch origin ag/sep/<rama>`, solo lectura) y compara la firma real.

**Why:** 2026-12-04 la Fábrica (método JD) mandaba `avatares` con el avatar ya en uso y sin `avataresUsados` ni `producto`;
el S.E.P proponía como "público nuevo" el mismo avatar, y el link `#/fabrica?producto=…&pedido=horizontal` con id
desconocido o ausente mostraba el pedido sobre otro producto (la pantalla cae al primer producto atendido).

**How to apply:** en escalado horizontal, mirar que el público propuesto no sea `investigacion.avatar`; probar el link
del S.E.P con producto inexistente y sin producto. Ver [[feedback_pruebas_con_forma_real]].
