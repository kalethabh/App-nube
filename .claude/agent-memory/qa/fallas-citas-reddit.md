---
name: fallas-citas-reddit
description: Validar citas de Reddit leído con Apify — probar m./new./np./redd.it, citas sin fecha y votos puestos por la IA sin Apify
metadata:
  type: feedback
---

Cuando un modo comprueba que «una cita de Reddit tiene que estar en lo leído con Apify», prueba los links con otros hosts
(m.reddit.com, new., np., redd.it): en voz-cliente (2026-12-04) la regex solo cubría www./old. y un link inventado pasaba.
También prueba una cita sin fecha o con fecha en texto (no se marcaba como hipótesis) y votos que pone la IA cuando no
hubo Apify (se mostraban igual que los reales).

**Why:** el usuario usa estas frases como dato real para ganchos y copy; una inventada o vieja sin marcar llega a un anuncio.
**How to apply:** con node -e llamar erroresVoz/sellarVoz (o erroresConVoz/sellarConVoz) con esos casos antes de dar «listo».
Ojo: otro agente puede estar editando el árbol y corriendo capturas en paralelo (puerto 4481); usa otro puerto.
