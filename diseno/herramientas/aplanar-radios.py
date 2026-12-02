"""Pasa las esquinas escritas a mano de las hojas de estilo de la app a la escala de la marca «Corte» (0 · 2 · 4 px).

    python3 diseno/herramientas/aplanar-radios.py            # muestra lo que cambiaría
    python3 diseno/herramientas/aplanar-radios.py --escribir # lo cambia

Reglas (fase 2, 2026-12-02):
- 5 a 7 px          -> var(--r-2)
- 8 a 40 px         -> var(--r-4)
- 99px / 999px / 9999px y var(--r-pill):
    avatares y puntos de estado (por nombre de la clase, o cuadrados de 14 px o menos) -> var(--r-circulo)
    el resto (chips, contadores, botones) -> var(--r-pill), que ahora vale 2 px
- 0 a 4 px, porcentajes (50 %), valores con varias esquinas y variables: no se tocan.
- Fuera: estilos/tokens.css y pantallas/oficina/ (la oficina va en la fase 4).
"""
import re
import sys
from pathlib import Path

RAIZ = Path(__file__).resolve().parents[2] / 'app' / 'src'
FUERA = ('estilos/tokens.css', 'pantallas/oficina/')
REDONDO = re.compile(r'avatar|retrato|foto-perfil|iniciales|cara|punto|dot\b|bolita|__luz|semaforo|latido|vivo', re.I)
PILDORA = re.compile(r'^(99|999|9999)px$')
PX = re.compile(r'^(\d+(?:\.\d+)?)px$')


def medida(cuerpo, prop):
    m = re.search(r'(?<![-\w])' + prop + r'\s*:\s*(\d+(?:\.\d+)?)px', cuerpo)
    return float(m.group(1)) if m else None


def nuevo_valor(selector, cuerpo, valor):
    v = valor.strip()
    redondo = bool(REDONDO.search(selector))
    ancho, alto = medida(cuerpo, 'width'), medida(cuerpo, 'height')
    if ancho and alto and ancho == alto and ancho <= 14:
        redondo = True
    if PILDORA.match(v) or v.startswith('var(--r-pill'):
        if redondo:
            return 'var(--r-circulo)'
        return None if v.startswith('var(--r-pill') else 'var(--r-pill)'
    m = PX.match(v)
    if m:
        n = float(m.group(1))
        if 5 <= n <= 7:
            return 'var(--r-2)'
        if 8 <= n <= 40:
            return 'var(--r-4)'
    return None


def procesar(texto):
    cambios = []

    def bloque(m):
        selector, cuerpo = m.group(1), m.group(2)

        def radio(r):
            antes = r.group(2)
            despues = nuevo_valor(selector, cuerpo, antes)
            if not despues:
                return r.group(0)
            cambios.append((selector.strip()[:70], antes.strip(), despues))
            return f'{r.group(1)}{despues}'

        cuerpo2 = re.sub(r'(border-radius\s*:\s*)([^;}!]+?)(?=\s*(?:!important)?\s*[;}])', radio, cuerpo)
        return f'{selector}{{{cuerpo2}}}'

    salida = re.sub(r'([^{}]+)\{([^{}]*)\}', bloque, texto)
    return salida, cambios


def main():
    escribir = '--escribir' in sys.argv
    total = 0
    redondos = []
    for ruta in sorted(RAIZ.rglob('*.css')):
        rel = ruta.relative_to(RAIZ).as_posix()
        if any(rel.startswith(f) or rel == f for f in FUERA):
            continue
        with open(ruta, encoding='utf-8', newline='') as f:  # newline='': respeta CRLF de Windows
            texto = f.read()
        salida, cambios = procesar(texto)
        if not cambios:
            continue
        total += len(cambios)
        redondos += [(rel, s) for s, _, d in cambios if d == 'var(--r-circulo)']
        print(f'{len(cambios):4d}  {rel}')
        if escribir:
            with open(ruta, 'w', encoding='utf-8', newline='') as f:
                f.write(salida)
    print(f'\n{total} esquinas {"cambiadas" if escribir else "por cambiar"}; quedan redondas ({len(redondos)}):')
    for rel, s in redondos:
        print(f'   {rel}: {s}')


if __name__ == '__main__':
    main()
