# Spec · Bases técnicas (ola 2)

**Capacidad:** observabilidad · **Kit:** `masterplan:kit-ci`, `masterplan:kit-observabilidad` · **Actualizado:** 2026-12-15

## Propósito
Que un cambio dañado no llegue a las copias instaladas, que un fallo se note y que un anuncio pagado no se pierda. Vale para la Mac, las copias instaladas y la nube.

## Fuera de alcance
Reescribir la app actual en TypeScript o en módulos nuevos. Lo nuevo nace con esas reglas; lo viejo se parte cuando se toca.

## Requisitos

### BASE-001 · Todo cambio pasa por pruebas antes de publicarse (cierra BAS-001)
CUANDO se abre o actualiza un cambio hacia `main`, EL SISTEMA DEBE correr lint, la prueba de humo en modo prueba y el armado de la interfaz, y publicar el resultado en el cambio.
Verifica: el flujo de GitHub aparece en un cambio de prueba; uno con una falla a propósito queda en rojo y `publicar-version.mjs` se niega a publicarlo.

### BASE-002 · Un error suelto se registra y la app vuelve sola (cierra BAS-002 y BAS-008)
SI ocurre un error que nadie atrapó ENTONCES EL SISTEMA DEBE guardarlo con fecha, versión e identificador, sin claves ni textos de clientes, y reiniciar el servidor una vez terminada la escritura en curso.
Verifica: prueba que lanza un error suelto; el registro existe y `/api/salud` vuelve a responder en menos de 15 segundos.

### BASE-003 · Aviso de anuncios sin copia (cierra BAS-003)
MIENTRAS haya anuncios terminados sin copia de respaldo, EL SISTEMA DEBE mostrar un aviso con la cantidad y un botón para elegir dónde guardarlos.
Verifica: prueba con un anuncio terminado y guardado local; el aviso aparece y desaparece al respaldar.

### BASE-004 · Un corte a mitad no daña un archivo importante (cierra BAS-004 y BAS-005)
CUANDO la app guarda manifiestos, planes o ajustes, EL SISTEMA DEBE escribir en un archivo temporal y reemplazar el anterior en un solo paso, conservando copia del archivo si lo encontró ilegible.
Verifica: prueba que corta el proceso a mitad de 100 escrituras; el archivo siempre se lee completo.

### BASE-005 · Reglas automáticas de código (cierra BAS-006)
EL SISTEMA DEBE tener un lint que falle ante un `catch` vacío o una importación prohibida que no estén en la lista de excepciones del día en que se instaló; esa lista solo se puede acortar.
Prohibido: `app/compartido` importa de `app/server` o `app/src` · `app/server/lib` de `app/server/rutas` · `app/src` de `app/server` · `produccion` de `app`.
Verifica: `npm run lint` sale 0 en el repositorio y 1 con un archivo de ejemplo que rompe cada regla.

### BASE-006 · La base de datos cambia solo con migraciones numeradas (cierra BAS-007)
EL SISTEMA DEBE crear todo su esquema desde `supabase/migrations/`, partiendo de los cuatro SQL en uso (los tres actuales y `supabase-motor-2.sql`) sin cambiar su efecto.
Verifica: una base vacía migrada desde cero tiene las mismas tablas, funciones y permisos que la creada con esos cuatro.

### BASE-007 · Remotion en una sola versión (cierra BAS-009)
EL SISTEMA DEBE declarar todos los paquetes de Remotion con la misma versión exacta.
Verifica: prueba que lee los `package.json` y falla si hay dos versiones o un rango.

### BASE-008 · El paquete público no lleva lo interno
EL SISTEMA DEBE dejar `masterplan/` y `supabase/` fuera del paquete de las copias instaladas.
Verifica: prueba que arma el paquete y falla si encuentra esas carpetas.

## Preguntas abiertas
Ninguna.
