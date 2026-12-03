# Una sola imagen con todo el arte de la Oficina en torre: la torre de noche y de día, los 8 pisos y las hojas de
# personaje vigentes (las -v2 donde se rehicieron). No genera ni cobra nada: solo junta lo que ya está en muestra/.
#   python3 diseno/herramientas/todo-junto-torre.py  →  diseno/capturas/oficina-torre/arte/todo-junto.jpg
import os, re
from PIL import Image, ImageDraw, ImageFont

RAIZ = os.path.join(os.path.dirname(__file__), '../..')
M = os.path.join(RAIZ, 'diseno/capturas/oficina-torre/arte/muestra')
FS = os.path.join(RAIZ, 'app/node_modules/@fontsource-variable')
fuente = lambda t: next((ImageFont.truetype(p, t) for p in ['/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'] if os.path.exists(p)), ImageFont.load_default())
def abrir(n):
    for e in ('jpg', 'png'):
        p = os.path.join(M, f'{n}.{e}')
        if os.path.exists(p): return Image.open(p).convert('RGB')
    raise SystemExit(f'falta {n}')

src = open(os.path.join(RAIZ, 'diseno/herramientas/arte-torre.mjs'), encoding='utf8').read()
bloque = src[src.index('const AGENTES = ['):]
bloque = bloque[:bloque.index('\n];')]
nombres = {**dict(re.findall(r"\['([a-z-]+)', '([^']+)', '", bloque)), 'video': 'Andrés'}
PISOS = [('coordinacion', 'Coordinación', ['coordinacion']),
         ('video-v3', 'Video', ['guion', 'v-plan', 'arte', 'video', 'edicion', 'calidad']),
         ('imagen-v2', 'Imagen', ['i-investigacion', 'i-estrategia', 'i-prompts', 'i-generacion', 'i-revision', 'i-entrega']),
         ('investigacion', 'Investigación', ['investigacion', 'r-competencia', 'r-publico', 'r-oportunidades', 'r-sintesis']),
         ('landing', 'Landings', ['l-investigacion', 'l-copy', 'l-conversion', 'l-diseno', 'l-desarrollo', 'l-pruebas']),
         ('whatsapp-v2', 'WhatsApp', ['w-estrategia', 'w-mensajes', 'w-flujos', 'w-automatizacion', 'w-pruebas', 'w-optimizacion']),
         ('analisis-v2', 'Análisis', ['a-metricas', 'a-rendimiento', 'a-problemas', 'a-propuestas', 'a-reporte']),
         ('lobby', 'Lobby', [])]
def hoja(id):
    if id == 'video': return 'personaje-andres'
    return next(f'personaje-{id}{v}' for v in ('-v3', '-v2', '') if os.path.exists(os.path.join(M, f'personaje-{id}{v}.jpg')))

W, PAD, FONDO, TXT, LIMA = 3000, 40, (14, 14, 14), (235, 235, 235), (157, 246, 38)
bloques = []
def titulo(t, tam=44):
    im = Image.new('RGB', (W, tam + 30), FONDO); ImageDraw.Draw(im).text((PAD, 10), t, font=fuente(tam), fill=LIMA); return im
def fila(imgs, rotulos, cols, extra=None):
    w = (W - PAD * (cols + 1)) // cols
    filas = []
    for i in range(0, len(imgs), cols):
        h = max(int(im.height * w / im.width) for im in imgs[i:i + cols])
        f = Image.new('RGB', (W, h + 54), FONDO); d = ImageDraw.Draw(f)
        for j, (im, r) in enumerate(zip(imgs[i:i + cols], rotulos[i:i + cols])):
            x = PAD + j * (w + PAD)
            f.paste(im.resize((w, int(im.height * w / im.width)), Image.LANCZOS), (x, 0))
            d.text((x, h + 10), r, font=fuente(30), fill=TXT)
        filas.append(f)
    return filas

bloques += [titulo('Oficina en torre · todo junto'), titulo('La torre de noche y de día', 32)]
bloques += fila([abrir('torre-noche'), abrir('torre-dia')], ['Noche (tema oscuro)', 'Día (tema claro)'], 2)
bloques += [titulo('Los 8 pisos por dentro', 32)]
bloques += fila([abrir(f'piso-{a}') for a, _, _ in PISOS], [t for _, t, _ in PISOS], 2)
bloques += [titulo('Los 35 personajes (los rehechos llevan *)', 32)]
ids = [g for _, _, gs in PISOS for g in gs]
bloques += fila([abrir(hoja(g)) for g in ids], [f"{nombres.get(g, g)} · {t}{' *' if hoja(g)[-3:] in ('-v2', '-v3') else ''}" for _, t, gs in PISOS for g in gs], 5)
H = sum(b.height for b in bloques) + PAD
lienzo = Image.new('RGB', (W, H), FONDO); y = 0
for b in bloques: lienzo.paste(b, (0, y)); y += b.height
out = os.path.join(RAIZ, 'diseno/capturas/oficina-torre/arte/todo-junto.jpg')
lienzo.save(out, quality=86, optimize=True, progressive=True)
print('ok', os.path.relpath(out, RAIZ), lienzo.size, round(os.path.getsize(out) / 1e6, 1), 'MB')
