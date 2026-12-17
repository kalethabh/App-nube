# Spec · Kads en local (landings con tus agentes e Investigación nueva)

**Capacidad:** local · **Actualizado:** 2026-12-17 · **Estado:** borrador, sin aprobar por el usuario

## Propósito
Dejar lo local listo antes de volver a la nube (D-080): landings hechas con los agentes que el usuario entrena en Hermes, y la pantalla de Investigación de mercado rehecha.

## Fuera de alcance
Publicar, fusionar en `main`, conectar pedidos reales al formulario de la landing, cambiar el PDF de la investigación, rediseñar otras pantallas, escribir en Hermes o en `~/Proyectos/estratega`.

## Asumido, por confirmar
- SCION con agentes es una tercera forma de crear landings; Clonar y la plantilla ganadora siguen igual.
- Los agentes se guardan en `mis_archivos/agentes-hermes/`, fuera del paquete público.
- Los títulos siguen a Hermes: beneficio + propuesta + tiempo, 10 palabras como máximo.
- «Plana» queda prohibida: `copywriter.md` la prohíbe y también la pone de ejemplo. Se usa la regla más estricta.
- Testimonios: solo reales y autorizados; sin ellos la sección no sale.

## Requisitos
### LOCAL-001 · Un video archivado no congela la app
CUANDO un video está en la nube y no en el disco, EL SISTEMA DEBE listar los anuncios sin abrirlo y sin dejar de responder.
### LOCAL-002 · Traer mejoras de Hermes
CUANDO el usuario corre el comando, EL SISTEMA DEBE mostrar qué cambió en cada agente y no copiar nada hasta recibir su sí; y DEBE permitir volver a la versión anterior.
### LOCAL-003 · Lectura limitada
EL SISTEMA DEBE leer solo una lista fija de archivos de agentes, nunca claves, sesiones ni memorias, y avisar si el SOUL vivo de Hermes difiere del de `estratega/agentes`.
### LOCAL-004 · Plantilla SCION neutra y completa
EL SISTEMA DEBE entregar la landing sin marca, personas, reseñas, cifras ni enlaces de la plantilla original, y el ZIP DEBE abrir igual que la vista previa, con su CSS y su JS.
### LOCAL-005 · Landing hecha por los agentes
CUANDO el usuario acepta el plan, EL SISTEMA DEBE pasar por estratega, copy, voces, imágenes y revisor con la versión de agentes guardada, y anotar cuál usó.
### LOCAL-006 · Nada inventado
SI falta un dato ENTONCES EL SISTEMA DEBE marcarlo y no dejar descargar la landing como terminada.
### LOCAL-007 · Estilos aislados
CUANDO se abre Investigación y después otra pantalla sin recargar, EL SISTEMA DEBE mostrar esa otra pantalla igual que antes del cambio, en claro y oscuro.
### LOCAL-008 · Investigación completa
EL SISTEMA DEBE conservar todas las funciones actuales de Investigación: avisos de gasto, informe, resaltados, PDF, competencia, voz del cliente, radares y chat, con los estados vacío, cargando, en curso y error.
