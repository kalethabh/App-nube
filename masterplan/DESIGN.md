---
# masterplan/DESIGN.md · Fase 3 · lo escribe masterplan:disenador.
# Es el DELTA sobre DISENO.md (marca «Gala», vigente, no se cambia). Los valores salen de app/src/estilos/tokens.css.
# Contraste WCAG 2.x calculado por programa el 2026-12-15 con la fórmula de luminancia relativa sobre los hex de DISENO.md (se redondea hacia abajo).
# Umbrales: texto normal >= 4.5, texto grande y componentes de interfaz >= 3. "X" marca lo que NO llega y qué se decidió.
version: 1
base: "DISENO.md (Gala)"
color:
  oscuro:               # tema predeterminado
    fondos: { fondo-1: "#121214", superficie-1: "#18181b", superficie-2: "#1f1f23", superficie-3: "#2b2b30" }
    pares:              # fondos en el orden fondo-1 / superficie-1 / superficie-2 / superficie-3
      - { token: texto-1, texto: "#f3eee3", contraste: [16.1, 15.3, 14.1, 12.1] }
      - { token: texto-2, texto: "#bdb6a8", contraste: [9.2, 8.7, 8.1, 6.9] }
      - { token: texto-3, texto: "#9e978a", contraste: [6.4, 6.1, 5.6, 4.8] }
      - { token: acento (oro como texto o icono), texto: "#d4b47c", contraste: [9.4, 8.9, 8.3, 7.1] }
      - { token: ok, texto: "#74c69d", contraste: [9.1, 8.6, 8.0, 6.9] }
      - { token: aviso, texto: "#f28c4b", contraste: [7.6, 7.2, 6.7, 5.7] }
      - { token: error, texto: "#f2716a", contraste: [6.5, 6.1, 5.7, 4.9] }
      - { token: cian (generando), texto: "#93a6cc", contraste: [7.6, 7.2, 6.7, 5.7] }
      - { token: texto-sobre-acento sobre acento-boton, texto: "#16161a", fondo: "#c9a66b", contraste: 7.8 }
    foco: { color: "#d4b47c", contra_fondo-1: 9.4 }
    borde_de_campo: { token: texto-3, color: "#9e978a", contra_superficie-2: 5.6 }
    boton_principal_contra_fondo-1: 8.1     # componente de interfaz
  claro:
    fondos: { fondo-1: "#fffdf8", superficie-1: "#fffefb", superficie-2: "#f4efe4", superficie-3: "#ece5d7" }
    pares:
      - { token: texto-1, texto: "#16161a", contraste: [17.7, 17.8, 15.7, 14.4] }
      - { token: texto-2, texto: "#4a463f", contraste: [9.2, 9.2, 8.1, 7.4] }
      - { token: texto-3, texto: "#6e6658", contraste: [5.5, 5.6, 4.9, 4.5] }       # en superficie-3 queda justo: solo para ayudas cortas
      - { token: acento (oro), texto: "#8a6a35", contraste: [4.9, 4.9, "4.3 X", "3.9 X"] }
      - { token: ok, texto: "#2f7a4f", contraste: [5.1, 5.1, 4.5, "4.1 X"] }
      - { token: aviso, texto: "#b5530e", contraste: [4.9, 4.9, "4.3 X", "3.9 X"] }
      - { token: error, texto: "#b3261e", contraste: [6.4, 6.4, 5.6, 5.2] }
      - { token: cian, texto: "#2b3a55", contraste: [11.2, 11.3, 9.9, 9.1] }
      - { token: texto-sobre-acento sobre acento-boton, texto: "#fffdf8", fondo: "#8a6a35", contraste: 4.9 }
    foco: { color: "#8a6a35", contra_fondo-1: 4.9 }
    borde_de_campo: { token: texto-3, color: "#6e6658", contra_superficie-2: 4.9 }
    boton_principal_contra_fondo-1: 4.9
  hallazgos_bajo_4_5:
    - "Claro: oro, aviso y ok como TEXTO sobre superficie-2 y superficie-3 no llegan a 4,5 (entre 3,9 y 4,3; ok sobre superficie-3 4,1). Regla nueva: en esas superficies el texto va en texto-1 y el color solo en el icono y el punto (>= 3, componente)."
    - "Los dos temas: borde-2 y borde-4 como único límite de un campo dan 2,1 a 2,6 contra superficie-2 (< 3). Regla nueva: los campos llevan el borde en texto-3 (4,9 a 5,6)."
tipografia:             # sin cambios
  titulos: { familia: "Bodoni Moda", respaldo: "Georgia, serif", pesos: [500], uso: "títulos y cifras de 20 px o más" }
  texto: { familia: "Jost", respaldo: "system-ui, sans-serif", pesos: [400, 500, 600] }
  mono: "Geist Mono (solo el editor)"
  escala_px: [11, 12, 13, 14, 15, 17, 20, 24, 30, 42, 58]
  interlineado: { titulos: 1.15, texto: 1.55 }
  medidaMaxima: "68ch"
  cifras: "font-variant-numeric: tabular-nums en costos, cantidades y tiempos"
espacio: { base: 4, pasos: [4, 8, 12, 16, 20, 24, 32, 40, 48, 64], entre_bloques_min: 24 }
radio: { control: 0, tarjeta: 2, circulo: "50%" }
sombra: { usar: "--sombra-1 a --sombra-3 y --sombra-flotante de tokens.css; la profundidad sale del filete" }
motion:
  duracion: { rapido: 150, medio: 260, lento: 400, escalon: 60 }
  curva: { salida: "cubic-bezier(0.22, 0.61, 0.36, 1)", entrada: "cubic-bezier(0.64, 0, 0.78, 0)", suave: "cubic-bezier(0.4, 0, 0.2, 1)" }
  reducido: "prefers-reduced-motion: duraciones de 1 ms, sin latido ni barrido; el avance se dice con texto y cifra"
rendimiento:           # medido en Inicio, con el motor encendido
  LCP_ms: 2500
  INP_ms: 200
  CLS: 0.1
  jsInicial: "menos que hoy; se anotan las dos cifras (UI-006)"
---

# Sistema visual · Kads Studio (delta sobre «Gala»)

## Dirección
Se conserva «Gala» tal cual (`DISENO.md`): marfil y grafito, oro viejo, filetes y esquinas rectas. No se rediseña ninguna pantalla. Este documento solo corrige lo que hoy no se lee o no se entiende, y agrega lo que pide la nube.

## Cambios de regla
1. Los campos llevan el borde en `--texto-3`.
2. En tema claro, oro, aviso y ok no se usan como texto sobre `--superficie-2` ni `--superficie-3`: el texto va en `--texto-1` y el color en el icono.
3. El foco de teclado es un anillo de 2 px con el color `foco` de cada tema, siempre visible.
4. Todo estado va con icono y palabra, nunca solo con color.

## Componentes
Se reutilizan los de `app/src/componentes/`. Solo hay dos piezas nuevas:

| Pieza | Estados | Notas |
|---|---|---|
| `EstadoMotor` (página de la puerta) | apagado, preparando, falla | Página ligera con los colores y letras de Gala. Una frase, qué hacer y un botón «Revisar de nuevo». Solo «preparando» consulta sola, cada 10 segundos |
| `ErrorDeCarga` | con reintento, reintentando | Dice qué no cargó. Nunca aparece junto al texto de lista vacía |

## Movimiento
Sin cambios. Con movimiento reducido, los avances se entienden por el texto.

## No usar
- Emojis como iconos; van los de Lucide, con nombre legible.
- Una lista vacía o un cero cuando lo que hubo fue un error.
- Un porcentaje inventado mientras el motor se prepara.
- Un spinner sin decir qué se espera.
- Palabras técnicas en pantalla: daemon, scale, lease, deploy.

## Rendimiento
| Métrica | Meta | Cómo se mide |
|---|---|---|
| LCP | menos de 2,5 s | Lighthouse móvil en Inicio |
| INP | menos de 200 ms | Lighthouse y uso real |
| CLS | menos de 0,1 | Lighthouse |
| Código inicial | menos que hoy | Reporte del armado, antes y después |

En la nube cada pedido pasa por la fila: la etapa 1 anota cuánto tardan Inicio, Productos y Biblioteca. Si Inicio pasa de 4 segundos, se corrige antes de la etapa 2.
