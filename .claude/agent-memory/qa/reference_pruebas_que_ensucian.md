---
name: pruebas-que-ensucian
description: Qué archivos versionados de temp/_oficina dejan modificados las pruebas de la oficina y Telegram, para devolverlos con git checkout tras correrlas
metadata:
  type: reference
---

Después de correr las pruebas de la oficina y Telegram en modo prueba, revisa `git status`:

- `probar-oficina-chat.mjs` deja `temp/_oficina/registro/chat.log` modificado.
- `probar-telegram.mjs` agrega una regla de prueba («los ganchos de telegram duran menos de 2 segundos») a `temp/_oficina/aprendido.json`. La fuga ya existía antes del PR «dale con huella» (2026-12-02); no la culpes al cambio que revisas.

Devuélvelos con `git checkout -- <archivo>`. Son efectos de tu corrida, no trabajo del usuario. Relacionado: [[pruebas-con-forma-real]].
