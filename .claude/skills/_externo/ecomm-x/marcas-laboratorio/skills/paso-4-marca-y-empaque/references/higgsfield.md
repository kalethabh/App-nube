# Mockups en Higgsfield

## Modelo y ajustes

- Modelo: `gpt_image_2_6` (el que mejor escribe texto exacto en empaques). Cárgalo con la búsqueda de herramientas junto con `generate_image_batch`, `jobs_wait` y `show_generation_by_ids`.
- Ajustes: `quality: "high"`, `resolution: "2k"`, `aspect_ratio: "4:5"` para el mockup principal. Cuesta unos 2 créditos de Higgsfield por imagen; confírmalo con `estimate_image_cost` la primera vez.
- Antes de la primera generación, lee la preferencia de proyecto (`get_preferences`) y no crees proyectos si no la piden.
- Varias imágenes distintas: `generate_image_batch` (hasta 12), espera con `jobs_wait` (en grupos, 15 s por llamada) y muestra todo junto con una sola llamada a `show_generation_by_ids`.

## Cómo escribir el prompt del mockup

1. Formato y material: "front-facing product photograph of a matte stand-up zip pouch" o "tall rectangular carton box", con las unidades delante ("three slim stick-pack sachets").
2. Color de fondo del empaque con HEX y el color de contraste para todo el texto.
3. Cada texto entre comillas, exacto y en español, con tildes: `wordmark "nubi"`, `"Fórmula Linfática"`, `"BEBIDA HERBAL EN POLVO"`, `"1.500 mg por sobre"`, `"30 sobres"`. Indica tamaño relativo (gigante, grande, pequeño) para fijar la jerarquía.
4. Mascota o símbolo, si existe, descrito de forma original (nunca "como el oso de…").
5. Cierre fijo: "Clean flat graphic print, crisp legible typography, no other text", fondo de estudio, luz suave, "photorealistic packaging photography".
6. Nunca nombres otra marca dentro del prompt ni le pases imágenes de competidores como referencia.

## Revisión obligatoria de cada imagen

Las imágenes generadas suelen traer errores: claims que nadie pidió ("apoya la eliminación de toxinas"), ingredientes cambiados, textos en inglés, letras deformes. Antes de mostrar una imagen:

1. Ábrela y mírala. Si el entorno no puede descargar la URL (la red del espacio de trabajo suele bloquearla), ábrela en el navegador disponible y toma una captura.
2. Compara cada texto con lo aprobado: nombre, título, dato de credibilidad, sabor, cantidad, ortografía y tildes.
3. Busca claims, sellos o certificaciones inventadas, y cualquier parecido con el logo o la mascota de otra marca.
4. Si falla, regenérala corrigiendo el prompt (2 créditos) o muéstrala señalando el error y cómo se corrige. Nunca la presentes como correcta.

## Cómo presentar

- Galería con todas las imágenes del lote.
- Una línea crítica por imagen (qué funciona, qué riesgo tiene) y una recomendación.
- Créditos de Higgsfield usados.
- La pregunta de aprobación concreta: qué opción, y si cambia algo.
