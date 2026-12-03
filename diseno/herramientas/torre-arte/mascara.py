# Máscara del fondo de estudio (gris claro liso) de la ilustración de un piso, para verla sobre el tema oscuro.
# Quita solo el fondo que toca los bordes de la imagen (no el vidrio de adentro) y suaviza el borde.
#   python3 mascara.py <piso.png> <salida-mascara.png>
import sys
import numpy as np
from PIL import Image, ImageFilter
from scipy import ndimage

im = Image.open(sys.argv[1]).convert('RGB')
a = np.asarray(im).astype(int)
lum, sat = a.mean(2), a.max(2) - a.min(2)
# el fondo puede tener viñeta (esquinas más oscuras): el umbral sale de la luz real del borde de la imagen
anillo = np.concatenate([lum[:8].ravel(), lum[-8:].ravel(), lum[:, :8].ravel(), lum[:, -8:].ravel()])
umbral = min(200, np.percentile(anillo, 5) - 12)
fondo = (lum > umbral) & (sat < 16)
lab, _ = ndimage.label(fondo)
borde = set(np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]]))) - {0}
fuera = np.isin(lab, list(borde))
m = Image.fromarray(np.where(fuera, 0, 255).astype(np.uint8)).filter(ImageFilter.MinFilter(3)).filter(ImageFilter.GaussianBlur(1.5))
m = m.resize((1280, 720), Image.LANCZOS)
rgba = Image.new('RGBA', m.size, (0, 0, 0, 0))
rgba.putalpha(m)  # el navegador usa el canal alfa como máscara
rgba.save(sys.argv[2], optimize=True)
print('máscara: fondo quitado', round(fuera.mean() * 100, 1), '%')
