# Auditoría de diseño · Kads Studio (fase 1)

Fecha: 2026-12-01 · Versión revisada: `2026-12-01h` (`main` en c47a05b) · App en modo prueba, 1440 px de ancho.
Capturas: `diseno/capturas/antes/` (`oscuro-*` = tema «juego», el predeterminado; `claro-*`; `oscuro-clasico-*` = el negro con lima, solo como referencia para la dirección A).

Prioridad: **alta** = confunde o hace perder tiempo a quien usa la app; **media** = se ve poco profesional o rompe la marca; **baja** = detalle.

## Lo que se repite en toda la app (el marco)

| # | Problema | Prioridad |
|---|---|---|
| 1 | El menú tiene 20 entradas en 4 grupos y los nombres no coinciden con lo que abren: «Progreso» abre «Mis anuncios», «Nuevo anuncio» abre «Anuncios de video» (que no está en el menú), «Carpetas» repite lo que ya hay dentro de cada sección. | alta |
| 2 | El botón flotante de Valentina tapa contenido: el enlace «Ajustes › Conexiones» en Investigación, la duración de los videos en Anuncios, la última columna en varias pantallas. | alta |
| 3 | La barra de arriba tiene 5 controles siempre visibles del mismo peso (en producción, salud, tema, Actualizar, Activar cuentas): ninguno destaca y compiten con el título de la pantalla. | media |
| 4 | Dos marcas conviviendo: la ilustración de juego (rosa, tinta, sombra corrida) y el panel de datos (Inter, tarjetas finas). El tema «oscuro» clásico es otra marca distinta (negro y lima). Hay unos 443 colores escritos a mano en las pantallas en vez de usar los tokens. | media |
| 5 | Todos los títulos van en mayúsculas gruesas y el texto en Inter, la tipografía más genérica del mercado: la app se reconoce por la ilustración, no por su letra. | media |

## Por pantalla

### Inicio (`/inicio`)
| Problema | Prioridad |
|---|---|
| La portada ilustrada ocupa unos 300 px y empuja las cifras del mes debajo del primer vistazo. | media |
| La fecha de arriba a la derecha queda encima de la ilustración y casi no se lee. | baja |
| «Anuncios 0 · -15 vs. noviembre» junto a «Últimos 14 días US$ 78,39» se lee como una contradicción (no explica que son meses distintos). | media |
| El aviso «Activa el inicio de sesión» cae entre «Tu actividad» y las cifras y corta la lectura. | baja |
| En claro, el selector «Gasto / Anuncios / Imágenes» queda como un bloque negro, fuera de tema. | media |

### Oficina virtual (`/oficina`)
| Problema | Prioridad |
|---|---|
| Los controles están en 4 sitios (arriba a la derecha, debajo de la escena, la planta y el panel de la empresa): no hay un lugar obvio para empezar. | alta |
| Los nombres de la planta (minimapa) y de las mesas son ilegibles a 1440. | media |
| «Hablar con Valentina» y el botón flotante de Valentina hacen lo mismo en dos sitios. | media |
| El registro «En vivo» corta los textos a la mitad. | baja |

### Productos (`/productos`)
| Problema | Prioridad |
|---|---|
| La fila solo se abre con una flecha pequeña a la derecha; no se ve qué pasa al tocar el nombre. | media |
| Miniaturas de 30 px: no ayudan a reconocer el producto. | baja |
| Dos productos casi iguales («AGUAJE COMPLEX 3 EN 1» y «Aguaje Complex 3 en 1») sin ninguna sugerencia de unirlos, aunque el botón existe. | media |

### Embudo (`/embudo-whatsapp`), Landings (`/landings`) y Anuncios de imagen (`/imagenes`)
| Problema | Prioridad |
|---|---|
| Las tres usan el mismo texto genérico («Tus productos y proyectos, cada uno en su carpeta…»): no explican qué es un embudo, una landing ni qué sale de cada una. | alta |
| El mismo botón «Crear…» aparece dos veces en la pantalla vacía (cabecera y centro). | baja |
| La ruta de arriba dice «Crear / Carpetas», que no es un lugar al que se pueda volver. | baja |
| La barra superior dice «Generador de Landings» y el título «Landings»: dos nombres para lo mismo. | baja |

### Shopify (`/shopify`)
| Problema | Prioridad |
|---|---|
| La ruta dice «Conexiones / Shopify», pero en el menú está dentro de «Tu contenido». | media |
| El contador «0 carpetas · 0 tiendas conectadas» va en letra de máquina, distinta al resto. | baja |

### Sistema S.E.P (`/sep`)
| Problema | Prioridad |
|---|---|
| Ocho controles en dos filas antes de ver un dato (vista, BM, cuenta, días, ROAS, CPA, Traer de Meta). | alta |
| Las barras de «Compras por día» son verde lima sobre el tema rosa: color fuera de la marca. | media |
| Las tarjetas de sugerencias muestran un recuadro grande «Sin imagen» que ocupa media tarjeta. | media |
| «S.E.P» en el menú no dice qué es. | media |

### Progreso / Mis anuncios (`/tablero`)
| Problema | Prioridad |
|---|---|
| Tres nombres para la misma pantalla: «Progreso» (menú), «Mis anuncios» (título), «tablero» (dirección). | alta |
| La imagen semitransparente «Estilo Pixar» en la cabecera parece un error de carga. | media |
| «Elige tu IA» aparece en medio de la lista, entre las cifras y «Para después». | media |

### Nuevo anuncio (`/nuevo`)
| Problema | Prioridad |
|---|---|
| Se llama «Nuevo anuncio» pero muestra una lista de carpetas («Anuncios de video»); hay que buscar el botón para crear. | alta |
| «Borrar carpeta» va suelto debajo de cada tarjeta, con el mismo peso que «Abrir carpeta»: fácil de tocar sin querer. | alta |
| Las tarjetas tienen alturas distintas según el largo del nombre y los nombres en mayúsculas se parten en 3 líneas. | media |

### Crear anuncios de imagen (`/imagenes/nuevo`)
| Problema | Prioridad |
|---|---|
| Callejón: el botón final está apagado con «Elige tu producto», pero no hay dónde elegirlo; solo una línea que manda a otra sección. | alta |
| El formulario ocupa 650 px y deja vacía la mitad derecha a 1440, donde cabría la vista previa o el resumen. | media |
| Los tres modos («Con referencia», «Desde la investigación», «Estructuras ganadoras») parecen pestañas pequeñas, no tres caminos distintos. | media |
| Las opciones «Fieles / Vecinas / Conceptos nuevos» se explican en un párrafo largo debajo. | baja |

### Investigación de mercado (`/investigacion`)
| Problema | Prioridad |
|---|---|
| El botón «Investigar» apagado tiene un rosa que parece activo. | media |
| La columna izquierda (foto) queda corta y la derecha (campos) larga: el bloque se ve desequilibrado. | baja |
| El aviso de que solo funciona con Claude queda debajo del botón y lo tapa Valentina. | alta |

### Inspiración (`/inspiracion`)
| Problema | Prioridad |
|---|---|
| El aviso de la API de Meta va en un recuadro cian, fuera de la paleta. | baja |
| «Botón de Chrome» arriba sin explicar qué es. | media |
| Tres fuentes de anuncios y dos listas de marcas en la columna izquierda: mucho que entender antes de buscar. | media |

### Anuncios (`/anuncios`)
| Problema | Prioridad |
|---|---|
| Sin miniatura, cada tarjeta es un rectángulo morado de 9:16: la pantalla es una pared de recuadros vacíos. | alta |
| Varios anuncios se llaman igual («AGUAJE COMPLEX 3 EN 1») sin fecha ni estilo visible para distinguirlos. | media |
| La papelera sin texto va debajo de cada tarjeta, lejos de las otras acciones. | media |

### Editor (`/editor`)
| Problema | Prioridad |
|---|---|
| «Cambiar el producto» y «Editar un video tuyo» se ven del mismo peso, sin decir cuál es el camino principal. | baja |
| La papelera suelta debajo de cada video (mismo problema que Anuncios). | media |

### Biblioteca (`/biblioteca`)
| Problema | Prioridad |
|---|---|
| La descripción habla de «IA-VID-AUTOMATIC» y «GitHub»: palabras técnicas para quien no programa. | media |
| Cinco pestañas con contador 0: la pantalla vacía no dice por dónde empezar. | baja |

### Ajustes (`/ajustes`)
| Problema | Prioridad |
|---|---|
| El título de la página es un estado («Te faltan 3 conexiones») en vez de «Ajustes». | media |
| La página de Conexiones es muy larga y mezcla tres proveedores con bloques casi iguales. | media |

### Aprendizajes (`/aprendizajes`)
| Problema | Prioridad |
|---|---|
| Un bloque largo de texto sin separar por regla; cuesta encontrar una. | baja |
| «Bitácora» al lado de «Reglas» no dice qué contiene. | baja |
