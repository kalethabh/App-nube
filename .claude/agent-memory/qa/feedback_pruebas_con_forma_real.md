---
name: pruebas-con-forma-real
description: Falla repetida - las pruebas arman datos simplificados (un clip solo .mp4) que no coinciden con lo que la app guarda de verdad (clip = .mp4 + .png + .json)
metadata:
  type: feedback
---

Comprueba que los datos de las pruebas tengan la misma forma que lo que la app produce de verdad. Busca a quien crea esos datos (p. ej. `papelera.enviar(...)` en biblioteca.js/carpetas.js) y repite el caso real en un script del scratchpad.

**Why:** en el PR #289 (papelera 30 días, 2026-12-02), las pruebas mandaban a la papelera un clip con solo su .mp4. Un clip real lleva también .png y .json, y el .png nunca se copia a la nube. Resultado: los clips reales nunca contaban «con copia» y la función no hacía nada, aunque pasaban 7 de 7 pruebas.

**How to apply:** cuando una función decide algo según los archivos (copia, tamaño, tipo), arma el caso con los archivos que deja el código que los crea, no con los del archivo de prueba.

Segunda vuelta del mismo PR: el arreglo exigía copia solo a videos y audios porque «las imágenes van por GitHub». Eso vale para los clips de la biblioteca, pero no para `temp/_carpetas/*/imagenes/`, que están en .gitignore y no se copian a la nube. Una carpeta entera con un video copiado se vaciaba y sus fotos se perdían. Cuando un cambio dice «eso ya está en X», compruébalo con `git check-ignore -v` y con el código de guardado, para cada tipo de elemento.

Tercera vuelta: «la biblioteca va por GitHub» solo vale si hay repositorio. En las instalaciones desde zip o el instalador público, `repoBiblioteca()` devuelve null: no hay remoto `origin` y la biblioteca queda solo en el computador. Cuando algo da por hecha una copia en GitHub, revisa también el caso sin repositorio.

Tip de Playwright en modo prueba: aparece una bienvenida («Conecta tu IA») que tapa la pantalla. Ciérrala con «Ahora no» antes de hacer clic. Playwright está en /opt/node-tools/node_modules/playwright.
