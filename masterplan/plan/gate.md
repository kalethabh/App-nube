# Comprobación final

## Gate rápido (al integrar cada ola)
Hasta la ola 13 solo existe `npm run probar`; lint y typecheck nacen en la ola 14.

```sh
npm run lint
npm run typecheck
npm run probar -- rapido
```

## Gate completo (al cerrar el plan)
```sh
npm ci
npm ci --prefix app && npm ci --prefix remotion
npm run lint
npm run typecheck
npm run probar -- completo          # test: unitarias, de integración y e2e en modo prueba
npm run build --prefix app
node app/herramientas/probar-accesibilidad.mjs
node app/herramientas/probar-presupuesto.mjs
node app/herramientas/probar-versiones.mjs   # incluye npm audit, con las excepciones escritas
node masterplan/bin/masterplan.mjs validar
```
En GitHub, `probar-nube.yml` en verde: arma el motor en Docker y llega al MP4 sin proveedores de pago.

## Límite de gasto (D-045), en cada tarea
- Ninguna tarea contrata, agranda ni activa nada que cobre. Si lo necesita, se detiene, se anota en `backlog.md` y se avisa al usuario.
- Los minutos de GitHub Actions son los incluidos, sin presupuesto adicional. Mac y Windows solo se corren a mano.
- Las pruebas reales usan saldo que ya existe y piden el «sí» con el costo.

## Lista manual del usuario
- [ ] Organización de Supabase sin otro proyecto activo y con el tope de gasto encendido
- [ ] Proyecto «Kads» en tamaño Micro, sin complementos
- [ ] Gasto mensual de los otros proyectos de Vercel anotado
- [ ] Tope con pausa en el proyecto de Kads: 18 USD menos ese gasto, y máquina de construcción Basic
- [ ] Los cuatro SQL, las variables y `KADS_CIFRADO` guardada en el gestor
- [ ] Google y el correo de administrador reservado
- [ ] Copia de la Mac en un disco
- [ ] Clave privada de la firma creada y guardada (antes de la ola 15)
- [ ] «Sí» a cada fusión en `main`: publica a las copias instaladas
